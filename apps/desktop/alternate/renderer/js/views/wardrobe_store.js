/**
 * Home — hero stage + spotlight, companion gallery, add-ons store and profile modal
 * (`wardrobe_store.js`).
 *
 * - Hero: interactive pedestal (`StageComponent`, 1:1 with Android StageObserverScreen) beside a
 *   spotlight panel for the selected companion (send to desktop, chat, profile).
 * - Gallery: every canonical shell with instant search, 5-way sort (quality / popular / newest / name /
 *   theme) + direction, pastel cards with live 24fps strip previews, hover-on-appear actions,
 *   right-click quick menu and a three-face print with a profile shortcut.
 * - Add-ons: the composable store (actions, recipes, behavior packs, character cards) plus
 *   "Create companion" minting via `catalog.create_shell`.
 */

import '../../../../../../shared/desktop/shell_variants.js';
import registry from '../../../../../../shared/shelldex/registry.json' with { type: 'json' };
import stats from '../../../../../../shared/shelldex/stats.json' with { type: 'json' };
import { icon } from '../icons.js';
import { createPrintView } from '../print_view.js';
import {
  callRpc,
  ensureShellAssets,
  escapeHtml,
  getPopcornGifUrl,
  getShellBundle,
  getShellFallbackSvgDataUri,
  getShellSpriteUrl,
  invalidateShellAsset,
  isProceduralRigShell,
  isShellAssetInstalled,
  registerResolvedShellBundle,
  showToast,
} from '../rpc_client.js';
import {
  getCharacterSignatureAction,
  isStrip24FpsUrl,
  renderProceduralVectorRig,
  resolveShellPastelPalette,
} from '../shimeji_catalog.js';
import { DashboardContextMenuController } from '../shell_ui_wings.js';
import { registerStripImage, releaseStripImage } from '../sprite_strip_stepper.js';
import { StageComponent } from '../components/stage.js';
import { setChatTerminalTargetShell } from './chat_terminal.js';

import { byQuality, rating } from '../shell_quality.js';

const viewState = {
  query: '',
  sortField: 'Quality',
  sortOrder: 'Descending',
  selectedShellForRecipe: 'serpent_duelist',
  spotlightShellId: null,
  activeStoreTab: 'generic_actions',
  shellLightingOff: new Set(),
};

const SORT_OPTIONS = [
  ['Quality', 'Best overall'],
  ['DownloadCount', 'Popular'],
  ['Date', 'Newest'],
  ['Name', 'Name'],
  ['Theme', 'Theme'],
];

let dashMenuController = null;

const compactNumber = (n) => {
  const v = Number(n || 0);
  try {
    return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  } catch (_) {
    return String(v);
  }
};

const humanizeId = (raw) =>
  String(raw || '')
    .replace(/_24fps$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

const themeNameOf = (shell) =>
  shell.theme && typeof shell.theme === 'object' ? shell.theme.name || 'Classic' : String(shell.theme || 'Classic');

const releaseYear = (shell) => {
  const d = String(shell.date || '');
  return /^\d{4}/.test(d) ? d.slice(0, 4) : '';
};

async function downloadModularPack(sid, displayName, btnEl) {
  if (!window.ghostHost || typeof window.ghostHost.installShellModule !== 'function') {
    showToast(`Modular pack installer unavailable for ${displayName || sid}`);
    return false;
  }
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = `${icon('download', 13)} Downloading...`;
  }
  try {
    const res = await window.ghostHost.installShellModule(sid);
    if (res && res.ok) {
      invalidateShellAsset(sid);
      if (res.bundle) registerResolvedShellBundle(sid, res.bundle);
      await ensureShellAssets([sid]);
      showToast(`${displayName || sid} downloaded — ready to deploy`);
      return true;
    }
    showToast(res?.error || `Failed to download ${displayName || sid}`);
  } catch (err) {
    showToast(err?.message || `Failed to download ${displayName || sid}`);
  }
  if (btnEl) btnEl.disabled = false;
  return false;
}

/* ------------------------------------------------------------------ Add-ons store */

function storeRow({ title, subtitle, kind, id, cta, ctaIcon }) {
  return `
    <div class="store-item-row">
      <div class="store-item-icon">${icon(ctaIcon, 16)}</div>
      <div class="store-item-text">
        <div class="store-item-title">${escapeHtml(title)}</div>
        <div class="store-item-sub">${subtitle}</div>
      </div>
      <button class="btn btn-apply-store-item" data-kind="${kind}" data-id="${escapeHtml(id)}">
        ${icon('plus', 13)} ${cta}
      </button>
    </div>`;
}

function renderStoreTabItems(storeData, activeTab) {
  if (activeTab === 'compose_shell') {
    const recipes = storeData.recipes || [];
    const packs = storeData.behavior_packs || [];
    const cards = storeData.character_cards || [];
    const actions = storeData.generic_actions || [];
    const field = (label, inner, wide = false) => `
      <label class="form-field ${wide ? 'wide' : ''}">
        <span class="form-label">${label}</span>
        ${inner}
      </label>`;
    return `
      <div class="compose-form">
        ${field('Name', '<input id="compose-shell-name" class="glass-input" placeholder="e.g. Nova Starweaver" value="Nova Starweaver" />')}
        ${field('Catchphrase', '<input id="compose-shell-quote" class="glass-input" placeholder="Something they would say" value="Charting constellations right from your taskbar." />')}
        ${field('Short bio', '<input id="compose-shell-bio" class="glass-input" placeholder="Who are they?" value="Custom companion created in the store." />', true)}
        ${field('Personality', '<input id="compose-shell-personality" class="glass-input" placeholder="Warm, observant, concise…" value="Warm, observant coding companion with crisp insights." />', true)}
        ${field('Starting look', `<select id="compose-shell-recipe" class="glass-select">
            <option value="">Default</option>
            ${recipes.map((r) => `<option value="${escapeHtml(r.recipe_id)}">${escapeHtml(r.name || humanizeId(r.recipe_id))}</option>`).join('')}
          </select>`)}
        ${field('Behavior', `<select id="compose-shell-pack" class="glass-select">
            <option value="">Balanced</option>
            ${packs.map((p) => `<option value="${escapeHtml(p.pack_id)}">${escapeHtml(p.name || humanizeId(p.pack_id))}</option>`).join('')}
          </select>`)}
        ${field('Character card', `<select id="compose-shell-card" class="glass-select">
            <option value="">Use the fields above</option>
            ${cards.map((c) => `<option value="${escapeHtml(c.card_id)}">${escapeHtml(c.name || humanizeId(c.card_id))}</option>`).join('')}
          </select>`)}
        ${field('Bonus action', `<select id="compose-shell-action" class="glass-select">
            <option value="">None</option>
            ${actions.map((a) => `<option value="${escapeHtml(a.action_id)}" ${a.action_id === 'eat_popcorn' ? 'selected' : ''}>${escapeHtml(a.name || humanizeId(a.action_id))}</option>`).join('')}
          </select>`)}
        ${field('Card color', '<input id="compose-shell-pastel" class="glass-input" value="#e0f2fe" />')}
        ${field('Accent color', '<input id="compose-shell-accent" class="glass-input" value="#38bdf8" />')}
        <div class="compose-actions">
          <button class="btn shell-deploy" id="btn-mint-composed-shell">${globalThis.HudIcons.renderDeployLabel(false, {label: 'Create &amp; Deploy'})}</button>
        </div>
      </div>`;
  }

  if (activeTab === 'recipes') {
    return (storeData.recipes || []).map((r) => storeRow({
      title: r.name || humanizeId(r.recipe_id),
      subtitle: `${(r.actions_included || []).length} animations · v${escapeHtml(r.version || '1.0.0')}`,
      kind: 'recipe', id: r.recipe_id, cta: 'Apply', ctaIcon: 'layers',
    })).join('');
  }

  if (activeTab === 'behavior_packs') {
    return (storeData.behavior_packs || []).map((p) => storeRow({
      title: p.name || humanizeId(p.pack_id),
      subtitle: `${escapeHtml(p.description || '')}${p.physical_profile ? ` · ${escapeHtml(p.physical_profile)} movement` : ''}${p.speech_cadence ? ` · ${escapeHtml(p.speech_cadence)} speech` : ''}`,
      kind: 'behavior_pack', id: p.pack_id, cta: 'Equip', ctaIcon: 'zap',
    })).join('');
  }

  if (activeTab === 'character_cards') {
    return (storeData.character_cards || []).map((c) => storeRow({
      title: c.name || humanizeId(c.card_id),
      subtitle: `${c.canonical_quote ? `“${escapeHtml(c.canonical_quote)}”` : ''}${(c.likes || []).length ? ` · Likes ${(c.likes || []).map(escapeHtml).join(', ')}` : ''}`,
      kind: 'character_card', id: c.card_id, cta: 'Load', ctaIcon: 'bookOpen',
    })).join('');
  }

  return (storeData.generic_actions || []).map((a) => storeRow({
    title: a.name || humanizeId(a.action_id),
    subtitle: `${escapeHtml(a.description || '')} · ${Number(a.frame_count || 12)} frames`,
    kind: 'generic_action', id: a.action_id, cta: 'Add', ctaIcon: a.action_id === 'eat_popcorn' ? 'popcorn' : 'wand',
  })).join('');
}

/* ------------------------------------------------------------------ Sprites */

function buildSpritePreviewHtml(shellId, shellName, fallbackUri, extraStyle = '', eager = false) {
  const url = getShellSpriteUrl(shellId);
  const strip24 = isStrip24FpsUrl(url, shellId);
  const cls = strip24 ? 'shell-sprite-img sprite-strip-24fps' : 'shell-sprite-img';
  const loadAttr = eager ? 'eager' : 'lazy';
  return `<img class="${cls}" src="${escapeHtml(url)}" style="background-image:none;${extraStyle}" data-fallback="${escapeHtml(fallbackUri)}" alt="${escapeHtml(shellName)}" loading="${loadAttr}" decoding="async" draggable="false" />`;
}

function bindSpriteFallbacks(root) {
  root.querySelectorAll('img.sprite-strip-24fps').forEach((img) => {
    const url = img.getAttribute('src') || '';
    if (url) registerStripImage(img);
  });
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    img.addEventListener('error', () => {
      releaseStripImage(img);
      img.classList.remove('sprite-strip-24fps', 'sprite-strip-24fps-alt', 'strip-24fps');
      img.style.backgroundImage = 'none';
      const fb = img.getAttribute('data-fallback');
      if (fb && img.src !== fb) img.src = fb;
    });
  });
}

// Translate the reference client's asset bundles into the same print used by Deploy and ShellDex.
function openShellPrint(shell, roster, catalog, deployedIds, select, toggle, profile) {
  if (document.querySelector('.dex-pack-detail[open]')) return;
  const entries = [...registry.included, ...registry.shells];
  const packs = roster.map(item => {
    const bundle = getShellBundle(item.id);
    const key = item.id.replace(/_shimeji$/, '');
    const entry = entries.find(row => row.slug === key || row.id === key + '_shimeji')
      || entries.find(row => row.slug === bundle?.folder_name);
    const slug = entry?.slug || bundle?.folder_name || key;
    const id = entry?.id || key + '_shimeji';
    const installed = isShellAssetInstalled(item.id);
    const included = registry.included.includes(entry);
    const clips = bundle?.card_clips || {};
    const saved = stats.editions[slug];
    const edition = saved && saved.sha256 === entry?.sha256 ? saved : null;
    const name = item.name.split(' (')[0];
    return {
      ...entry, id, slug, name, item, installed, included, shell: {...item, id, shortName: name},
      category: entry?.category || item.category, author: entry?.author || item.author,
      license: entry?.license || item.license, generation: entry?.generation || edition?.generation || item.generation,
      localOnly: installed && !entry, localActions: Object.keys(clips),
      actionCount: edition?.actions,
      formCount: edition?.forms,
      downloads: edition?.downloadUrl === entry?.downloadUrl ? edition?.downloads : undefined,
      downloadsAsOf: stats.asOf,
      clipUrl: key => clips[key]
    };
  });
  const selected = packs.find(p => p.item.id === shell.id);
  if (!selected) return;
  const dex = createPrintView();
  dex.assetRoot = '../../../../desktop_electron/renderer/assets';
  dex.motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  dex._getAllShells = () => packs.map(p => p.shell);
  dex.getHabitat = id => {
    const pack = packs.find(p => p.id === id);
    const index = catalog.findIndex(item => item.id === pack.item.id);
    return {
      number: String(index + 1).padStart(3, '0'),
      island: {id: 'ghostshell', motion: 'firefly', cardFloor: 55, name: 'Still Worlds', accent: '#b3e5df', stageFloor: 54,
        scapeUrl: 'assets/shelldex/still-worlds/ghostshell.webp'}
    };
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'dex-pack-detail dex-local-card';
  document.body.append(dialog);
  let current;
  const card = createPackCard({
    app: {shelldex: dex}, dialog, shellId: pack => pack.id,
    localArt: pack => pack.installed && pack.clipUrl,
    portraitSource: pack => getShellSpriteUrl(pack.item.id),
    action(pack) {
      current = pack.item;
      const label = globalThis.HudIcons.renderDeployLabel(deployedIds.has(current.id), { download: !pack.installed });
      return `${pack.installed ? '<button class="card-deploy-btn" data-select>Select</button>' : ''}
        <button type="button" class="shell-deploy" data-use>${label}</button>
        <button class="card-deploy-btn" data-profile>Profile</button>`;
    }
  });
  dialog.addEventListener('close', () => dialog.remove(), {once: true});
  dialog.querySelector('.pack-install').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    dialog.close();
    if (button.hasAttribute('data-profile')) profile(current);
    else if (button.hasAttribute('data-select')) select(current);
    else toggle(current);
  };
  card.open(selected, packs, packs);
}

/* ------------------------------------------------------------------ Profile modal */

export async function openDossierModal(shell, activeCompanions = [], onRefresh = null) {
  const existing = document.getElementById('shell-dossier-modal');
  if (existing) existing.remove();

  const palette = resolveShellPastelPalette(shell);
  const sig = getCharacterSignatureAction(shell.id);
  const actionsList = Object.keys(shell.actions || {});
  const likes = Array.isArray(shell.likes) ? shell.likes : [];
  const dislikes = Array.isArray(shell.dislikes) ? shell.dislikes : [];
  const deployedComp = (activeCompanions || []).find((c) => c.shell_id === shell.id);

  let foragedCount = Number(shell.items_foraged || deployedComp?.items_foraged || 0);
  let wins = Number(shell.scuffle_wins || deployedComp?.scuffle_wins || 0);
  let losses = Number(shell.scuffle_losses || deployedComp?.scuffle_losses || 0);
  try {
    const swarmSt = await callRpc('swarm.get_status', {}).catch(() => callRpc('swarm.get_state', {}));
    const rec = (swarmSt?.leaderboard || []).find((r) => r.shell_id === shell.id);
    if (rec) {
      foragedCount = Number(rec.items_foraged ?? foragedCount);
      wins = Number(rec.wins ?? wins);
      losses = Number(rec.losses ?? losses);
    }
  } catch (_) {}

  const fallbackDossierUri = getShellFallbackSvgDataUri(shell.name, palette.accentHex);
  const idleUrl = getShellSpriteUrl(shell.id);
  const specialUrl = getShellSpriteUrl(shell.id, sig.actionId) || getShellSpriteUrl(shell.id, 'special');
  const isIdleStrip = isStrip24FpsUrl(idleUrl, shell.id);

  const chipList = (items, cls = '') =>
    items.length ? items.map((t) => `<span class="pill-badge ${cls}">${escapeHtml(t)}</span>`).join('') : '<span class="muted-text">—</span>';

  const backdrop = document.createElement('div');
  backdrop.id = 'shell-dossier-modal';
  backdrop.className = 'dossier-modal-card-wrap dossier-modal-backdrop';
  backdrop.innerHTML = `
    <div class="dossier-modal-card profile-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(shell.name)} profile">
      <div class="dossier-hero-banner" style="--dossier-pastel-bg:${escapeHtml(palette.pastelBgHex)};--dossier-accent-soft:${escapeHtml(palette.softAccentRgba)};">
        <div class="profile-hero-sprite">
          <img id="dossier-hero-img" class="${isIdleStrip ? 'sprite-strip-24fps' : ''}" src="${escapeHtml(idleUrl)}" data-fallback="${escapeHtml(fallbackDossierUri)}" alt="${escapeHtml(shell.name)}" style="background-image:none;" />
        </div>
        <div class="profile-hero-text">
          <h2>${escapeHtml(shell.name)}</h2>
          ${rating(shell) ? `<small>Overall #${rating(shell).rank} · ${rating(shell).total}/100 · Actions ${rating(shell).actions}/45 · Animation ${rating(shell).animation}/55</small>` : ''}
          ${shell.quote ? `<p class="profile-quote">“${escapeHtml(shell.quote)}”</p>` : ''}
          <div class="profile-chips">
            <span class="pill-badge">${escapeHtml(themeNameOf(shell))}</span>
            ${releaseYear(shell) ? `<span class="pill-badge amber">${releaseYear(shell)}</span>` : ''}
            ${deployedComp ? '<span class="pill-badge emerald">On your desktop</span>' : ''}
          </div>
        </div>
        <button class="icon-btn profile-close" id="btn-close-dossier" title="Close">${icon('close', 16)}</button>
      </div>

      <div class="profile-stats">
        <div class="stat-tile"><div class="stat-value">${compactNumber(shell.download_count)}</div><div class="stat-label">Downloads</div></div>
        <div class="stat-tile"><div class="stat-value">${foragedCount}</div><div class="stat-label">Treats found</div></div>
        <div class="stat-tile"><div class="stat-value">${wins}–${losses}</div><div class="stat-label">Scuffles won–lost</div></div>
        <div class="stat-tile"><div class="stat-value">${actionsList.length}</div><div class="stat-label">Animations</div></div>
      </div>

      ${shell.bio ? `<section class="profile-section"><h4>About</h4><p>${escapeHtml(shell.bio)}</p></section>` : ''}
      ${shell.personality_prompt ? `<section class="profile-section"><h4>Personality</h4><p class="muted-text">${escapeHtml(shell.personality_prompt)}</p></section>` : ''}
      <section class="profile-section profile-two-col">
        <div><h4>Loves</h4><div class="chip-row">${chipList(likes, 'emerald')}</div></div>
        <div><h4>Avoids</h4><div class="chip-row">${chipList(dislikes, 'rose')}</div></div>
      </section>
      <section class="profile-section">
        <h4>Animations</h4>
        <div class="chip-row">${chipList(actionsList.map(humanizeId))}</div>
      </section>

      <div class="profile-footer">
        <button class="btn" id="btn-dossier-preview-special">${icon('sparkles', 14)} Preview ${escapeHtml(sig.label)}</button>
        <button class="btn shell-deploy" id="btn-dossier-spawn">
          ${globalThis.HudIcons.renderDeployLabel(deployedComp)}
        </button>
      </div>
    </div>
  `;

  bindSpriteFallbacks(backdrop);
  const heroImg = backdrop.querySelector('#dossier-hero-img');

  let previewingSpecial = false;
  backdrop.querySelector('#btn-dossier-preview-special')?.addEventListener('click', (e) => {
    previewingSpecial = !previewingSpecial;
    const nextUrl = previewingSpecial ? specialUrl : idleUrl;
    const nextIsStrip = isStrip24FpsUrl(nextUrl, shell.id);
    heroImg.classList.toggle('sprite-strip-24fps', nextIsStrip);
    heroImg.style.backgroundImage = 'none';
    heroImg.src = nextUrl;
    if (nextIsStrip) registerStripImage(heroImg);
    else releaseStripImage(heroImg);
    e.currentTarget.classList.toggle('btn-primary', previewingSpecial);
  });

  const close = () => {
    releaseStripImage(heroImg);
    backdrop.remove();
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  backdrop.querySelector('#btn-close-dossier').addEventListener('click', close);
  backdrop.querySelector('#btn-dossier-spawn').addEventListener('click', async () => {
    if (deployedComp) {
      await callRpc('engine.despawn_companion', { companion_id: deployedComp.id });
      showToast(`${shell.name} recalled`);
    } else {
      await callRpc('engine.spawn_companion', { shell_id: shell.id });
      showToast(`${shell.name} is on your desktop`);
    }
    close();
    if (typeof onRefresh === 'function') await onRefresh();
  });

  if (document.body) document.body.appendChild(backdrop);
}

/* ------------------------------------------------------------------ Spotlight */

function renderSpotlight(mount, shell, deployedComp) {
  if (!mount || !shell) return;
  const palette = resolveShellPastelPalette(shell);
  if (typeof mount.style?.setProperty === 'function') mount.style.setProperty('--spot-accent', palette.accentHex);
  mount.innerHTML = `
    <div class="spotlight-eyebrow"><span class="spotlight-dot"></span>${deployedComp ? 'On your desktop' : 'Spotlight'}</div>
    <h2 class="spotlight-name">${escapeHtml(shell.name)}</h2>
    <p class="spotlight-bio">${escapeHtml(shell.bio || shell.quote || 'Ready to keep you company.')}</p>
    <div class="spotlight-meta">
      <span>${icon('palette', 13)} ${escapeHtml(themeNameOf(shell))}</span>
      <span>${icon('download', 13)} ${compactNumber(shell.download_count)}</span>
      ${releaseYear(shell) ? `<span>${icon('sparkles', 13)} ${releaseYear(shell)}</span>` : ''}
    </div>
    <div class="spotlight-actions">
      <button class="btn shell-deploy" data-spot="deploy">
        ${globalThis.HudIcons.renderDeployLabel(deployedComp, { download: !isShellAssetInstalled(shell.id) })}
      </button>
      <button class="btn" data-spot="chat">${icon('messageCircle', 14)} Chat</button>
      <button class="icon-btn" data-spot="profile" title="View shell card">${icon('bookOpen', 16)}</button>
    </div>
  `;
}

/* ------------------------------------------------------------------ View */

export async function renderWardrobeStoreView(container, cleanupRef, ctx = {}) {
  const [catalogData, storeData, snapData, cascadeData] = await Promise.all([
    callRpc('catalog.list_shells', {
      // Include display aliases that are not part of a shell's manifest.
      query: '',
      sort_field: viewState.sortField === 'Quality' ? 'Name' : viewState.sortField,
      sort_order: viewState.sortOrder,
    }),
    callRpc('catalog.get_store', {}),
    callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] })),
    callRpc('settings.get_cascade', {}).catch(() => ({})),
  ]);

  const lightingOverrides = cascadeData?.cascade?.per_shell_lighting_overrides;
  const lightingOverridesMap = new Map();
  viewState.shellLightingOff.clear();
  if (lightingOverrides && typeof lightingOverrides === 'object') {
    for (const [sid, enabled] of Object.entries(lightingOverrides)) {
      if (typeof enabled === 'boolean') {
        lightingOverridesMap.set(sid, enabled);
        if (enabled === false) viewState.shellLightingOff.add(sid);
      }
    }
  }
  const globalLightingOn =
    typeof cascadeData?.performance_mode?.lighting_enabled === 'boolean'
      ? cascadeData.performance_mode.lighting_enabled
      : true;
  const isShellLightOn = (sid) =>
    lightingOverridesMap.has(sid) ? Boolean(lightingOverridesMap.get(sid)) : globalLightingOn;

  const styles = globalThis.ShellVariants;
  const terms = viewState.query.trim().toLowerCase().split(/\s+/);
  const matches = (catalogData.shells || []).filter(s => {
    const text = [s.name, s.id, themeNameOf(s), s.category, s.special_action_name, s.quote, s.bio,
      s.personality_prompt, styles.keywords(s.id)].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  const allCatalogShells = viewState.sortField === 'Quality'
    ? byQuality(matches, viewState.sortOrder === 'Descending') : matches;
  await ensureShellAssets(allCatalogShells.map((s) => s.id));
  const shells = ctx.includeUnavailable
    ? allCatalogShells
    : allCatalogShells.filter((s) => {
        if (s.assets_available !== false) return true;
        const b = getShellBundle(s.id);
        return Boolean(b && (b.is_installed || b.is_store_preview || b.preview_url));
      });
  const activeCompanions = snapData?.companions || [];
  const deployedIds = new Set(activeCompanions.map((c) => c.shell_id));
  const shellById = new Map(shells.map((s) => [s.id, s]));

  const rerender = () => renderWardrobeStoreView(container, cleanupRef, ctx);

  if (!dashMenuController) dashMenuController = new DashboardContextMenuController();
  dashMenuController.onAction = async (shell, cmd) => {
    const deployed = activeCompanions.find((c) => c.shell_id === shell.id);
    if (cmd === 'deploy_toggle') {
      if (deployed) {
        await callRpc('engine.despawn_companion', { companion_id: deployed.id });
        showToast(`${shell.name} recalled`);
      } else if (!isShellAssetInstalled(shell.id)) {
        await downloadModularPack(shell.id, shell.name, null);
      } else {
        await callRpc('engine.spawn_companion', { shell_id: shell.id });
        showToast(`${shell.name} is on your desktop`);
      }
      await rerender();
    } else if (cmd === 'toggle_lighting') {
      const nextEnabled = !isShellLightOn(shell.id);
      lightingOverridesMap.set(shell.id, nextEnabled);
      if (!nextEnabled) viewState.shellLightingOff.add(shell.id);
      else viewState.shellLightingOff.delete(shell.id);
      try {
        await callRpc('settings.update_cascade', {
          tier: 'other_shell',
          companion_id: shell.id,
          shell_lighting_override: { shell_id: shell.id, enabled: nextEnabled },
        });
      } catch (_) {}
      showToast(`Lighting ${nextEnabled ? 'on' : 'off'} for ${shell.name}`);
    } else if (cmd === 'dossier') {
      inspect(shell);
    } else if (cmd === 'set_primary') {
      viewState.selectedShellForRecipe = shell.id;
      try {
        await callRpc('settings.update_cascade', { tier: 'main_shell', main_shell_id: shell.id, companion_id: shell.id });
      } catch (_) {}
      showToast(`${shell.name} is now your main companion`);
    } else if (cmd === 'open_chat') {
      setChatTerminalTargetShell(shell.id);
      if (typeof ctx.navigateTo === 'function') await ctx.navigateTo('chat');
    }
  };

  const storeTabs = [
    ['generic_actions', 'Actions', (storeData.generic_actions || []).length],
    ['recipes', 'Recipes', (storeData.recipes || []).length],
    ['behavior_packs', 'Behavior packs', (storeData.behavior_packs || []).length],
    ['character_cards', 'Character cards', (storeData.character_cards || []).length],
  ];
  const isDesc = viewState.sortOrder === 'Descending';
  const activePrimaryId =
    viewState.spotlightShellId || cascadeData?.cascade?.main_shell_id || viewState.selectedShellForRecipe || 'antigravity';

  const groups = styles.group(shells, activePrimaryId, s => deployedIds.has(s.id), s => isShellAssetInstalled(s.id));
  const inspect = shell => {
    const visible = groups.map(group => group.current);
    openShellPrint(shell, visible.includes(shell) ? visible : [shell], catalogData.shells, deployedIds,
      item => {
        viewState.selectedShellForRecipe = viewState.spotlightShellId = item.id;
        const target = container.querySelector('#recipe-target-shell');
        if (target) target.value = item.id;
        stageComp?.setShell(item);
        paintSpotlight(item.id);
      },
      item => dashMenuController.onAction(item, 'deploy_toggle'),
      item => openDossierModal(item, activeCompanions, rerender));
  };
  function renderTile(group, idx) {
    const shell = group.current;
    const palette = resolveShellPastelPalette(shell);
    const installed = Array.isArray(shell.installed_recipes) ? shell.installed_recipes : [];
    const fallbackUri = getShellFallbackSvgDataUri(shell.name, palette.accentHex);
    const isDeployed = deployedIds.has(shell.id);
    const tileAssetInstalled = isShellAssetInstalled(shell.id);
    return `
      <article class="shell-tile pastel-shell-card ${isDeployed ? 'is-deployed' : ''}" data-shell-id="${escapeHtml(shell.id)}" tabindex="0"
        style="--shell-pastel-bg:${escapeHtml(palette.pastelBgHex)};--shell-accent:${escapeHtml(palette.accentHex)};--shell-accent-soft:${escapeHtml(palette.softAccentRgba)};">
        <div class="shell-sprite-stage">
          ${isDeployed ? '<span class="tile-live-badge" title="On your desktop"><span></span>Live</span>' : ''}
          ${isProceduralRigShell(shell.id)
            ? `<canvas class="wardrobe-rig-preview" data-rig-shell="${escapeHtml(shell.id)}" width="96" height="96"></canvas>`
            : buildSpritePreviewHtml(shell.id, shell.name, fallbackUri, '', idx < 18)}
          <div class="tile-actions">
            <button class="btn shell-deploy btn-spawn-shell" data-shell="${escapeHtml(shell.id)}" title="${tileAssetInstalled ? 'Deploy to desktop' : 'Download modular companion pack'}">${globalThis.HudIcons.renderDeployLabel(false, { download: !tileAssetInstalled })}</button>
            <button class="icon-btn btn-dossier-shell" data-shell="${escapeHtml(shell.id)}" title="View shell card">${icon('bookOpen', 15)}</button>
            <button class="icon-btn btn-popcorn-shell" data-shell="${escapeHtml(shell.id)}" title="Add popcorn snack">${icon('popcorn', 15)}</button>
          </div>
        </div>
        <div class="shell-tile-body">
          <div class="shell-tile-name">${escapeHtml(group.members.length > 1 ? styles.lookup(shell.id).name : shell.name)}</div>
          ${styles.controls(group)}
          <div class="shell-tile-meta">
            <span>${escapeHtml(themeNameOf(shell))}</span>
            <span class="dot-sep"></span>
            <span>${compactNumber(shell.download_count)}</span>
            ${releaseYear(shell) ? `<span class="dot-sep"></span><span>${releaseYear(shell)}</span>` : ''}
          </div>
          ${installed.length > 0 ? `<div class="tile-addons">${installed.map((act) => `<span class="tile-addon" title="${escapeHtml(act)}">${icon(act === 'eat_popcorn' ? 'popcorn' : 'wand', 11)} ${escapeHtml(humanizeId(act))}</span>`).join('')}</div>` : ''}
        </div>
      </article>`;
  }
  container.innerHTML = `
    <section class="home-hero glass-card">
      <div class="stage-hero-box" id="stageHeroBox"></div>
      <div class="home-spotlight" id="homeSpotlight"></div>
    </section>

    <section class="home-section">
      <div class="section-header">
        <div>
          <h3 class="section-title">Companions <span class="section-count">${groups.length}</span></h3>
          <p class="section-desc">Click a shell to view its card. Right-click for more actions.</p>
        </div>
        <div class="gallery-controls">
          <label class="search-field">
            ${icon('search', 15)}
            <input id="shell-search-input" placeholder="Search ${catalogData.total_catalog_count} companions" value="${escapeHtml(viewState.query)}" autocomplete="off" />
          </label>
          <div class="segmented" role="radiogroup" aria-label="Sort by">
            ${SORT_OPTIONS.map(([value, label]) => `
              <button class="segmented-btn ${viewState.sortField === value ? 'active' : ''}" data-sort-field="${value}" role="radio" aria-checked="${viewState.sortField === value}">${label}</button>
            `).join('')}
          </div>
          <button class="icon-btn" id="btn-toggle-sort-dir" title="${isDesc ? 'Descending' : 'Ascending'} — click to flip">
            ${icon('arrowUpDown', 16)}
          </button>
        </div>
      </div>

      <div class="shells-grid">
        ${shells.length === 0 ? `<div class="empty-state">${icon('search', 22)}<div>No companions match “${escapeHtml(viewState.query)}”.</div></div>` : ''}
        ${groups.map(renderTile).join('')}
      </div>
    </section>

    <section class="home-section glass-card addons-card">
      <div class="section-header">
        <div class="addons-heading">
          <img src="${escapeHtml(getPopcornGifUrl())}" alt="" class="addons-hero-img" />
          <div>
            <h3 class="section-title">Add-ons</h3>
            <p class="section-desc">Give any companion new moves, a behavior style, or a whole new identity — or create your own.</p>
          </div>
        </div>
        <div class="addons-target">
          <span class="form-label">Apply to</span>
          <select id="recipe-target-shell" class="glass-select">
            ${shells.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === viewState.selectedShellForRecipe ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
          </select>
          <button class="btn" id="btn-install-popcorn" title="Add the eat_popcorn snack action">${icon('popcorn', 14)} Popcorn</button>
        </div>
      </div>

      <div class="store-tab-bar" role="tablist">
        <div class="segmented">
          ${storeTabs.map(([tabKey, tabLabel, count]) => `
            <button class="segmented-btn store-tab-btn ${viewState.activeStoreTab === tabKey ? 'active' : ''}" data-store-tab="${tabKey}" role="tab">
              ${escapeHtml(tabLabel)} <span class="seg-count">${count}</span>
            </button>`).join('')}
        </div>
        <button class="btn ${viewState.activeStoreTab === 'compose_shell' ? 'btn-primary active' : ''}" id="btn-open-compose-shell" data-store-tab="compose_shell" role="tab">
          ${icon('plus', 14)} Create companion
        </button>
      </div>

      <div id="store-tab-panel" class="store-panel">
        ${renderStoreTabItems(storeData, viewState.activeStoreTab)}
      </div>
    </section>
  `;

  /* ---- Hero stage + spotlight ---- */
  const homeHero = container.querySelector('.home-hero');
  const spotlightMount = container.querySelector('#homeSpotlight');
  const paintSpotlight = (sid) => {
    const s = shellById.get(sid) || shells[0];
    if (!s) return;
    const pal = resolveShellPastelPalette(s);
    if (typeof homeHero?.style?.setProperty === 'function') {
      homeHero.style.setProperty('--spot-accent', pal.accentHex);
    }
    if (stageComp && typeof stageComp.setDeployedSolo === 'function') {
      const dep = activeCompanions.find((c) => c.shell_id === s.id);
      const isSoloDeparted = Boolean(dep) && activeCompanions.length <= 1;
      stageComp.setDeployedSolo(isSoloDeparted);
    }
    renderSpotlight(spotlightMount, s, activeCompanions.find((c) => c.shell_id === s.id));
    spotlightMount.querySelector('[data-spot="deploy"]')?.addEventListener('click', async (ev) => {
      const dep = activeCompanions.find((c) => c.shell_id === s.id);
      if (dep) {
        await callRpc('engine.despawn_companion', { companion_id: dep.id });
        showToast(`${s.name} recalled`);
      } else if (!isShellAssetInstalled(s.id)) {
        await downloadModularPack(s.id, s.name, ev.currentTarget);
      } else {
        await callRpc('engine.spawn_companion', { shell_id: s.id });
        showToast(`${s.name} is on your desktop`);
      }
      await rerender();
    });
    spotlightMount.querySelector('[data-spot="chat"]')?.addEventListener('click', async () => {
      setChatTerminalTargetShell(s.id);
      if (typeof ctx.navigateTo === 'function') await ctx.navigateTo('chat');
    });
    spotlightMount.querySelector('[data-spot="profile"]')?.addEventListener('click', () =>
      inspect(s)
    );
  };

  const stageHeroBox = container.querySelector('#stageHeroBox');
  let stageComp = null;
  if (stageHeroBox) {
    stageComp = new StageComponent({
      container: stageHeroBox,
      shells,
      styleGroups: groups,
      currentShellId: activePrimaryId,
      scale: cascadeData?.cascade?.primary_size_scale || 0.58,
      isDeployedSolo: activeCompanions.length === 1 && activeCompanions[0]?.shell_id === activePrimaryId,
      onRecall: async (s) => {
        const dep = activeCompanions.find((c) => c.shell_id === s.id);
        if (dep) {
          await callRpc('engine.despawn_companion', { companion_id: dep.id });
          showToast(`${s.name} recalled`);
          await rerender();
        }
      },
      onSelectShell: (s) => {
        viewState.selectedShellForRecipe = s.id;
        viewState.spotlightShellId = s.id;
        const targetSelect = container.querySelector('#recipe-target-shell');
        if (targetSelect) targetSelect.value = s.id;
        paintSpotlight(s.id);
      },
      onStateChange: () => {},
    });
    stageComp.render();
    paintSpotlight(stageComp.currentShellId);
  }

  bindSpriteFallbacks(container);

  /* ---- Gallery controls ---- */
  let searchTimer = null;
  const searchInput = container.querySelector('#shell-search-input');
  searchInput.addEventListener('input', (e) => {
    viewState.query = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      await rerender();
      const nextInput = container.querySelector('#shell-search-input');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(viewState.query.length, viewState.query.length);
      }
    }, 120);
  });

  container.querySelectorAll('[data-sort-field]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      viewState.sortField = btn.getAttribute('data-sort-field');
      viewState.sortOrder = viewState.sortField === 'Name' || viewState.sortField === 'Theme' ? 'Ascending' : 'Descending';
      await rerender();
    });
  });

  container.querySelector('#btn-toggle-sort-dir').addEventListener('click', async () => {
    viewState.sortOrder = viewState.sortOrder === 'Descending' ? 'Ascending' : 'Descending';
    await rerender();
  });

  /* ---- Add-ons ---- */
  container.querySelector('#recipe-target-shell').addEventListener('change', (e) => {
    viewState.selectedShellForRecipe = e.target.value;
  });

  container.querySelectorAll('.store-tab-btn, #btn-open-compose-shell').forEach((tabBtn) => {
    tabBtn.addEventListener('click', async () => {
      viewState.activeStoreTab = tabBtn.getAttribute('data-store-tab') || 'generic_actions';
      await rerender();
    });
  });

  container.querySelector('#btn-mint-composed-shell')?.addEventListener('click', async () => {
    try {
      const val = (sel, fallback = '') => (container.querySelector(sel)?.value || fallback).trim();
      const name = val('#compose-shell-name') || 'Nova Starweaver';
      const recipeId = val('#compose-shell-recipe');
      const packId = val('#compose-shell-pack');
      const cardId = val('#compose-shell-card');
      const actionId = val('#compose-shell-action');
      const res = await callRpc('catalog.create_shell', {
        name,
        bio: val('#compose-shell-bio'),
        quote: val('#compose-shell-quote'),
        personality_prompt: val('#compose-shell-personality'),
        recipe_ids: recipeId ? [recipeId] : [],
        generic_action_ids: actionId ? [actionId] : [],
        behavior_pack_id: packId || undefined,
        character_card_id: cardId || undefined,
        pastel_bg_hex: val('#compose-shell-pastel', '#e0f2fe'),
        accent_color: val('#compose-shell-accent', '#38bdf8'),
        spawn: true,
      });
      if (res?.shell_id) {
        viewState.selectedShellForRecipe = res.shell_id;
        await ensureShellAssets([res.shell_id]);
      }
      showToast(`${res?.shell?.name || name} created and sent to your desktop`);
      await rerender();
    } catch (err) {
      showToast(err?.message || 'Could not create that companion');
    }
  });

  container.querySelectorAll('.btn-apply-store-item').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.getAttribute('data-kind');
      const itemId = btn.getAttribute('data-id');
      const targetShell = viewState.selectedShellForRecipe;
      const targetName = shellById.get(targetShell)?.name || targetShell;
      try {
        if (kind === 'recipe') {
          await callRpc('catalog.apply_shell_recipe', { shell_id: targetShell, recipe_id: itemId });
        } else if (kind === 'behavior_pack') {
          await callRpc('catalog.apply_behavior_pack', { shell_id: targetShell, pack_id: itemId });
        } else if (kind === 'character_card') {
          await callRpc('catalog.apply_character_card', { shell_id: targetShell, card_id: itemId });
        } else {
          await callRpc('catalog.apply_generic_action', { shell_id: targetShell, action_id: itemId });
        }
        showToast(`${humanizeId(itemId)} added to ${targetName}`);
        await rerender();
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  container.querySelector('#btn-install-popcorn').addEventListener('click', async () => {
    await callRpc('catalog.apply_generic_action', { shell_id: viewState.selectedShellForRecipe, action_id: 'eat_popcorn' });
    showToast(`Popcorn added to ${shellById.get(viewState.selectedShellForRecipe)?.name || viewState.selectedShellForRecipe}`);
    await rerender();
  });

  function bindTile(tile, index) {
    const sid = tile.getAttribute('data-shell-id');
    const shell = shellById.get(sid);
    if (!shell) return;
    tile.querySelectorAll('.wardrobe-rig-preview').forEach((canvas) => {
      const id = canvas.getAttribute('data-rig-shell');
      renderProceduralVectorRig(canvas, id, 'idle', 0.35, false, getShellBundle(id)?.rig_manifest);
    });
    const group = groups[index];
    styles.bind(tile, group, (next, keyboard, direction) => {
      group.current = next;
      const template = document.createElement('template');
      template.innerHTML = renderTile(group, index);
      const replacement = template.content.firstElementChild;
      tile.querySelectorAll('img.sprite-strip-24fps').forEach(releaseStripImage);
      tile.replaceWith(replacement);
      bindTile(replacement, index);
      bindSpriteFallbacks(replacement);
      styles.reveal(replacement, keyboard, direction);
    });
    tile.addEventListener('click', async (e) => {
      const action = e.target.closest('.tile-actions button');
      if (action) {
        e.stopPropagation();
        if (action.matches('.btn-dossier-shell')) return inspect(shell);
        if (action.matches('.btn-popcorn-shell')) {
          await callRpc('catalog.apply_generic_action', { shell_id: sid, action_id: 'eat_popcorn' });
          showToast(`Popcorn added to ${shell.name}`);
        } else if (!isShellAssetInstalled(sid)) {
          await downloadModularPack(sid, shell.name, action);
        } else {
          await callRpc('engine.spawn_companion', { shell_id: sid });
          showToast(`${shell.name} is on your desktop`);
        }
        await rerender();
        return;
      }
      if (e.target.closest('.tile-actions, .shell-styles')) return;
      inspect(shell);
    });
    tile.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target === tile) inspect(shell);
    });
    tile.addEventListener('contextmenu', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      dashMenuController.open(shell, e.clientX, e.clientY, deployedIds.has(sid), !isShellLightOn(sid));
    });
  }
  container.querySelectorAll('.shell-tile').forEach(bindTile);
}
