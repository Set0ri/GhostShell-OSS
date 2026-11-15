/**
 * GhostShell 2.0 — Hub shell (`app.js`)
 *
 * Owns the app chrome only: grouped navigation, page heading, theme popover, living-light
 * toggle, deploy/recall, live companion status, and frameless window controls. Each view
 * renders itself into `#view-stage` and is backed by the shared Rust `host_bridge`.
 */

import { icon } from './icons.js';
import { callRpc, ensureShellAssets, getShellSpriteUrl, showToast } from './rpc_client.js';
import {
  LIQUID_THEMES,
  applyLiquidTheme,
  getStoredLiquidTheme,
  normalizeLiquidThemeId,
  resolveShellPastelPalette,
} from './shimeji_catalog.js';
import { initWindowResizer } from './window_resizer.js';
import { renderOnboardingView } from './views/onboarding.js';
import { renderWardrobeStoreView } from './views/wardrobe_store.js';
import { renderChatTerminalView } from './views/chat_terminal.js';
import { renderAiBudgetView } from './views/ai_budget.js';
import { renderSwarmStudioView } from './views/swarm_studio.js';
import { renderSettingsCascadeView } from './views/settings_cascade.js';
import { renderLabStudioView } from './views/lab_studio.js';
import { renderOverlayControlView } from './overlay_runtime.js';
import { TutorialIntroSvgModal } from './components/tutorial_intro_svg.js';

const tutorialModal = new TutorialIntroSvgModal();

/**
 * View registry. `id`s are stable routing keys (used by tray menus, deep links and tests);
 * `label`/`subtitle` are the human-facing copy; `group` drives sidebar sections.
 */
export const VIEWS = [
  { id: 'wardrobe', label: 'Home', subtitle: 'Meet your companions and deploy them to your desktop.', group: null, iconName: 'grid', render: renderWardrobeStoreView },
  { id: 'chat', label: 'Chat', subtitle: 'Talk with any companion — attach images or just use your voice.', group: null, iconName: 'messageCircle', render: renderChatTerminalView },
  { id: 'swarm', label: 'Behaviors', subtitle: 'Shape how companions act, interact with each other, and remember you.', group: 'Companions', iconName: 'users', render: renderSwarmStudioView },
  { id: 'overlay', label: 'Desktop stage', subtitle: 'A live window onto the companions running on your desktop.', group: 'Companions', iconName: 'layers', render: renderOverlayControlView },
  { id: 'lab', label: 'Studio', subtitle: 'Create new characters, test animations, and inspect performance.', group: 'Create', iconName: 'wand', render: renderLabStudioView },
  { id: 'ai_budget', label: 'AI & models', subtitle: 'Pick models, connect API keys, and set a hard spending cap.', group: 'System', iconName: 'cpu', render: renderAiBudgetView },
  { id: 'settings', label: 'Settings', subtitle: 'Behavior, speech, physics and performance — saved automatically.', group: 'System', iconName: 'sliders', render: renderSettingsCascadeView },
  { id: 'onboarding', label: 'Setup guide', subtitle: 'Get set up in under a minute. You can come back any time.', group: 'hidden', iconName: 'sparkles', render: renderOnboardingView },
];

const VIEW_ALIASES = Object.freeze({
  ai_hub: 'ai_budget',
  genui_mcp: 'lab',
  chat_terminal: 'chat',
  terminal: 'chat',
  home: 'wardrobe',
  stage: 'wardrobe',
});

const STATUS_REFRESH_MS = 4000;

const state = {
  activeTabId: 'wardrobe',
  themeId: getStoredLiquidTheme(),
  themeLockUntil: 0,
  lightingOn: true,
  railCollapsed: false,
  activeCompanions: [],
  catalogCount: 0,
  navGeneration: 0,
};
const activeStageCleanupRef = { current: null };

/* ------------------------------------------------------------------ Theme popover */

function renderThemeSwitcher() {
  const mount = document.getElementById('global-theme-switcher');
  if (!mount) return;
  mount.innerHTML = LIQUID_THEMES.map((t) => `
    <button class="theme-swatch-btn ${t.id === state.themeId ? 'active' : ''}" data-theme-id="${t.id}" role="menuitemradio" aria-checked="${t.id === state.themeId}">
      <span class="color-swatch-dot" style="background:${t.swatch};"></span>
      <span>${t.label}</span>
      ${t.id === state.themeId ? `<span class="theme-swatch-check">${icon('check', 13)}</span>` : ''}
    </button>
  `).join('');

  mount.querySelectorAll('.theme-swatch-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const applied = applyLiquidTheme(btn.dataset.themeId);
      state.themeId = applied.id;
      state.themeLockUntil = Date.now() + 3500;
      renderThemeSwitcher();
      await Promise.allSettled([
        callRpc('theme.set', { theme: applied.id }),
        callRpc('settings.update_cascade', { tier: 'system', theme_id: applied.id }),
      ]);
    });
  });
}

function setThemePopoverOpen(open) {
  const menu = document.getElementById('themeMenu');
  const btn = document.getElementById('themeToggleBtn');
  if (!menu || !btn) return;
  menu.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', String(open));
  btn.classList.toggle('active', open);
}

/* ------------------------------------------------------------------ Header buttons */

function syncHeaderActionButtons() {
  const lightBtn = document.getElementById('lightingToggleBtn');
  if (lightBtn) {
    lightBtn.innerHTML = icon(state.lightingOn ? 'sun' : 'moon', 17);
    lightBtn.classList.toggle('active', state.lightingOn);
    lightBtn.title = state.lightingOn ? 'Living light is on' : 'Living light is off';
  }
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) themeBtn.innerHTML = icon('palette', 17);
  const setupBtn = document.getElementById('btnSetupGuide');
  if (setupBtn) {
    setupBtn.innerHTML = icon('helpCircle', 17);
    setupBtn.classList.toggle('active', state.activeTabId === 'onboarding');
  }
  const introBtn = document.getElementById('btnIntroDemo');
  if (introBtn) introBtn.innerHTML = icon('play', 15);
  const fvBtn = document.getElementById('btnFrameViewerTop');
  if (fvBtn) fvBtn.innerHTML = icon('film', 17);

  const deployBtn = document.getElementById('btnDeployTop');
  if (deployBtn) {
    const n = state.activeCompanions.length;
    deployBtn.classList.toggle('is-recall', n > 0);
    deployBtn.innerHTML = n > 0
      ? `${icon('power', 14)}<span>Recall</span><span class="deploy-count">${n}</span>`
      : `${icon('rocket', 14)}<span>Deploy</span>`;
  }
}

/* ------------------------------------------------------------------ Live status */

function renderLiveStatus(version) {
  const n = state.activeCompanions.length;
  const title = document.getElementById('live-status-title');
  const sub = document.getElementById('engine-status-pill');
  const avatars = document.getElementById('live-status-avatars');
  const card = document.getElementById('live-status-card');
  if (card) card.classList.toggle('is-live', n > 0);
  if (title) title.textContent = n === 0 ? 'No companions out' : n === 1 ? '1 companion out' : `${n} companions out`;
  if (sub) sub.textContent = n === 0 ? 'Deploy one from Home' : `On your desktop · v${version || '2.0'}`;
  const brandSub = document.getElementById('brand-shell-count');
  if (brandSub && state.catalogCount) brandSub.textContent = `${state.catalogCount} companions`;

  if (avatars) {
    const shown = state.activeCompanions.slice(0, 3);
    avatars.innerHTML = shown.length === 0
      ? `<span class="live-avatar empty">${icon('moon', 14)}</span>`
      : shown.map((c) => {
          const pal = resolveShellPastelPalette({ id: c.shell_id });
          const url = getShellSpriteUrl(c.shell_id, 'preview_url');
          return `<span class="live-avatar" style="background:${pal.pastelBgHex};" title="${c.shell_id}">
            <img src="${url}" alt="" data-fallback-remove="true" />
          </span>`;
        }).join('');
  }
}

async function refreshStatusBadge() {
  try {
    const [st, snaps] = await Promise.all([
      callRpc('engine.status', {}),
      callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] })),
    ]);
    state.catalogCount = Number(st.catalog_count || 0);
    state.activeCompanions = (snaps?.companions || []).map((c) => ({ id: c.id, shell_id: c.shell_id }));
    if (state.activeCompanions.length === 0 && Number(st.companion_count || 0) > 0) {
      state.activeCompanions = Array.from({ length: Number(st.companion_count) }, (_, i) => ({ id: i + 1, shell_id: 'ghostshell' }));
    }
    if (Date.now() > state.themeLockUntil && typeof st.theme === 'string' && st.theme.trim()) {
      const backendTheme = normalizeLiquidThemeId(st.theme);
      if (backendTheme !== state.themeId) {
        state.themeId = applyLiquidTheme(backendTheme).id;
        renderThemeSwitcher();
      }
    }
    if (typeof st.performance_config?.lighting_enabled === 'boolean') {
      state.lightingOn = st.performance_config.lighting_enabled;
    }
    await ensureShellAssets(state.activeCompanions.map((c) => c.shell_id)).catch(() => {});
    renderLiveStatus(st.version);
    syncHeaderActionButtons();
  } catch (_) {
    const sub = document.getElementById('engine-status-pill');
    if (sub) sub.textContent = 'Starting engine…';
  }
}

/* ------------------------------------------------------------------ Navigation */

function renderNav() {
  const navContainer = document.getElementById('nav-items');
  if (!navContainer) return;
  let html = '';
  for (const v of VIEWS) {
    if (v.group === 'hidden') continue;
    html += `
      <button class="nav-btn ${v.id === state.activeTabId ? 'active' : ''}" data-tab="${v.id}" title="${v.label}" aria-current="${v.id === state.activeTabId ? 'page' : 'false'}">
        <span class="nav-btn-icon">${icon(v.iconName, 18)}</span>
        <span class="nav-btn-label">${v.label}</span>
      </button>`;
  }
  navContainer.innerHTML = html;
  navContainer.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.tab));
  });
}

export async function navigateTo(tabId) {
  const navGen = ++state.navGeneration;
  if (activeStageCleanupRef.current) {
    activeStageCleanupRef.current();
    activeStageCleanupRef.current = null;
  }
  const normalizedTab = VIEW_ALIASES[tabId] || tabId;
  const target = VIEWS.find((v) => v.id === normalizedTab) || VIEWS[0];
  state.activeTabId = target.id;

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const on = btn.dataset.tab === state.activeTabId;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-current', on ? 'page' : 'false');
  });
  document.getElementById('btnSetupGuide')?.classList.toggle('active', state.activeTabId === 'onboarding');

  const titleEl = document.getElementById('topbar-view-title');
  if (titleEl) titleEl.textContent = target.label;
  const subEl = document.getElementById('topbar-view-subtitle');
  if (subEl) subEl.textContent = target.subtitle;

  const stage = document.getElementById('view-stage');
  await target.render(stage, activeStageCleanupRef, { navigateTo });
  if (navGen !== state.navGeneration) return;
  if (stage) {
    stage.classList.remove('view-enter');
    void stage.offsetWidth;
    stage.classList.add('view-enter');
    stage.scrollTop = 0;
    if (stage.parentElement) stage.parentElement.scrollTop = 0;
  }
  await refreshStatusBadge();
}

/* ------------------------------------------------------------------ Actions */

async function toggleDeploy() {
  const snaps = await callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] }));
  const list = snaps?.companions || [];
  if (list.length > 0) {
    for (const c of list) {
      try { await callRpc('engine.despawn_companion', { companion_id: c.id }); } catch (_) {}
    }
    showToast(list.length === 1 ? 'Companion recalled' : `${list.length} companions recalled`);
  } else {
    await callRpc('engine.spawn_companion', { shell_id: 'ghostshell' }).catch(async () => {
      await callRpc('engine.spawn_companion', { shell_id: 'serpent_duelist' });
    });
    if (window.ghostHost?.toggleOverlay) {
      const st = await window.ghostHost.getOverlayState?.();
      if (!st?.visible) await window.ghostHost.toggleOverlay();
    }
    showToast('Sent to your desktop');
  }
  await refreshStatusBadge();
  if (state.activeTabId === 'wardrobe') await navigateTo('wardrobe');
}

function wireWindowControls() {
  const minBtn = document.getElementById('win-btn-min');
  const maxBtn = document.getElementById('win-btn-max');
  const closeBtn = document.getElementById('win-btn-close');
  if (minBtn) {
    minBtn.innerHTML = icon('minus', 14);
    minBtn.addEventListener('click', () => window.ghostHost?.minimizeWindow?.());
  }
  if (maxBtn) {
    maxBtn.innerHTML = icon('maximize', 12);
    maxBtn.addEventListener('click', async () => {
      const r = await window.ghostHost?.maximizeWindow?.();
      maxBtn.innerHTML = icon(r?.maximized ? 'restore' : 'maximize', 12);
    });
    window.ghostHost?.onWindowMaximized?.((payload) => {
      maxBtn.innerHTML = icon(payload?.maximized ? 'restore' : 'maximize', 12);
    });
  }
  if (closeBtn) {
    closeBtn.innerHTML = icon('close', 14);
    closeBtn.addEventListener('click', () => window.ghostHost?.closeWindow?.());
  }
}

function wireHeaderActions() {
  document.getElementById('lightingToggleBtn')?.addEventListener('click', async () => {
    state.lightingOn = !state.lightingOn;
    syncHeaderActionButtons();
    await callRpc('engine.set_performance_mode', {
      mode: 'Custom',
      target_fps: 60,
      physics_hz: 60,
      lighting_enabled: state.lightingOn,
    });
    showToast(state.lightingOn ? 'Living light on' : 'Living light off');
  });

  const themeBtn = document.getElementById('themeToggleBtn');
  themeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setThemePopoverOpen(!document.getElementById('themeMenu')?.classList.contains('open'));
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#themeMenu')) setThemePopoverOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setThemePopoverOpen(false);
  });

  document.getElementById('btnIntroDemo')?.addEventListener('click', () => tutorialModal.show());
  document.getElementById('btnFrameViewerTop')?.addEventListener('click', () => {
    if (window.ghostHost?.openFrameViewer) window.ghostHost.openFrameViewer();
    else window.open('./frame_viewer.html', '_blank', 'width=1160,height=820');
  });
  document.getElementById('btnDeployTop')?.addEventListener('click', toggleDeploy);

  const setupBtn = document.getElementById('btnSetupGuide');
  setupBtn?.addEventListener('click', () => navigateTo('onboarding'));

  const collapseBtn = document.getElementById('btnCollapseNavRail');
  const syncRailCollapsed = () => {
    const frameEl = document.getElementById('app-frame');
    const railEl = document.getElementById('nav-rail');
    frameEl?.classList.toggle('is-rail-collapsed', state.railCollapsed);
    railEl?.classList.toggle('collapsed', state.railCollapsed);
    if (collapseBtn) {
      collapseBtn.innerHTML = icon(state.railCollapsed ? 'panelLeftOpen' : 'panelLeftClose', 16);
      collapseBtn.title = state.railCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)';
    }
  };
  syncRailCollapsed();
  collapseBtn?.addEventListener('click', () => {
    state.railCollapsed = !state.railCollapsed;
    syncRailCollapsed();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      state.railCollapsed = !state.railCollapsed;
      syncRailCollapsed();
    }
  });
}

/* ------------------------------------------------------------------ Boot */

async function bootstrap() {
  window.addEventListener('error', (ev) => {
    const target = ev && ev.target;
    if (target && target.tagName === 'IMG' && typeof target.getAttribute === 'function') {
      if (target.getAttribute('data-fallback-remove') === 'true') {
        target.remove();
        return;
      }
      const fb = target.getAttribute('data-fallback-src');
      if (fb) {
        target.removeAttribute('data-fallback-src');
        target.src = fb;
      }
    }
  }, true);
  let hadSavedTheme = false;
  try {
    hadSavedTheme = Boolean(localStorage.getItem('ghostnshell_v2_liquid_theme'));
  } catch (_) {}
  state.themeId = applyLiquidTheme(getStoredLiquidTheme()).id;
  if (!hadSavedTheme) {
    state.themeLockUntil = Date.now() + 3500;
    Promise.allSettled([
      callRpc('theme.set', { theme: state.themeId }),
      callRpc('settings.update_cascade', { tier: 'system', theme_id: state.themeId }),
    ]);
  }
  renderThemeSwitcher();

  initWindowResizer(document.getElementById('window-glass-shell'), window.ghostHost);

  window.addEventListener('storage', (ev) => {
    if (ev.key === 'ghostnshell_v2_liquid_theme' && ev.newValue) {
      state.themeId = applyLiquidTheme(ev.newValue).id;
      renderThemeSwitcher();
    }
  });

  renderNav();
  const brandIcon = document.getElementById('brand-orb-icon');
  if (brandIcon) {
    brandIcon.innerHTML = '<img src="../assets/ghostshell-mark.svg" width="18" height="18" alt="GhostShell" style="display:block;width:18px;height:18px;object-fit:contain;border-radius:4px;" />';
  }

  wireWindowControls();
  wireHeaderActions();
  syncHeaderActionButtons();

  window.ghostHost?.onNavigateTab?.((tabId) => navigateTo(tabId));
  setInterval(refreshStatusBadge, STATUS_REFRESH_MS);

  const onboard = await callRpc('onboarding.get_state', {}).catch(() => ({ onboarding_completed: true }));
  await navigateTo(onboard.onboarding_completed ? 'wardrobe' : 'onboarding');
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('DOMContentLoaded', bootstrap);
}
