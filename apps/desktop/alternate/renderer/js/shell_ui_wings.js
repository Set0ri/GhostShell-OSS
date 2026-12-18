/**
 * GhostNShell 2.0 — Canonical 2D Spatial Solver, Size Presets, Lateral Two-Tone Wing,
 * Decoupled Talk Composer, Speech Reading Cadence, Autocomplete & Context Menus (`shell_ui_wings.js`)
 */

import { icon } from './icons.js';
import { escapeHtml } from './rpc_client.js';
import { SLASH_COMMANDS, getCharacterSignatureAction, isElasticGear5Shell } from './shimeji_catalog.js';

import { clamp } from './spatial_solver.js';
export * from './spatial_solver.js';

export const BASE_COMPANION_PX = 120;

export const SHELL_SIZE_3_PRESETS = Object.freeze([
  Object.freeze({ label: '75%', pctLabel: '75%', shortLabel: 'S (75%)', toastLabel: 'Size: 75% (45px)', ratio: 0.375, scale: 0.375, px: 45 }),
  Object.freeze({ label: '100%', pctLabel: '100%', shortLabel: 'M (100%)', toastLabel: 'Size: 100% (60px)', ratio: 0.50, scale: 0.50, px: 60 }),
  Object.freeze({ label: '145%', pctLabel: '145%', shortLabel: 'L (145%)', toastLabel: 'Size: 145% (87px)', ratio: 0.725, scale: 0.725, px: 87 }),
]);

export function clampSizeScale(rawScale) {
  const num = Number(rawScale);
  if (!Number.isFinite(num) || num <= 0) return 0.50;
  return Math.max(0.01, Math.min(2.5, num));
}

/**
 * Continuous companion pixel size from `1%` (`0.01` -> `8px` micro floor) to `250%` (`2.50` -> `300px`),
 * defaulting to `0.50` (`60px`, canonical `100%` preset).
 */
export function computeCompanionPixelSize(sizeScale = 0.50) {
  const s = clampSizeScale(sizeScale);
  return Math.max(8, Math.min(300, Math.round(BASE_COMPANION_PX * s)));
}

/**
 * Cycles cleanly through the 3 canonical shell size presets: `75%` (`0.375` = `45px`),
 * `100%` (`0.50` = `60px`), and `145%` (`0.725` = `87px`).
 */
export function cycleSizePreset(currentScale = 0.50) {
  const s = clampSizeScale(currentScale);
  let nearestIdx = 1;
  let bestDist = Infinity;
  SHELL_SIZE_3_PRESETS.forEach((p, idx) => {
    const dist = Math.abs(p.ratio - s);
    if (dist < bestDist) {
      bestDist = dist;
      nearestIdx = idx;
    }
  });
  if (bestDist > 0.025) {
    return SHELL_SIZE_3_PRESETS[1];
  }
  return SHELL_SIZE_3_PRESETS[(nearestIdx + 1) % SHELL_SIZE_3_PRESETS.length];
}

export function formatSizePresetLabel(scale = 0.50) {
  const s = clampSizeScale(scale);
  for (const p of SHELL_SIZE_3_PRESETS) {
    if (Math.abs(p.ratio - s) <= 0.015) {
      return `${p.label} (${p.px}px)`;
    }
  }
  const pct = Math.round((s / 0.50) * 100);
  return `${pct}% (${computeCompanionPixelSize(s)}px)`;
}

export function formatCompactBadgeCount(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 0) return '';
  return n > 9 ? '9+' : String(n);
}

export function computeSpeechReadingTtlMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return clamp(Math.round(2800 + words * 310), 4800, 14000);
}

function rectsOverlap(a, b) {
  return !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );
}

/**
 * Backward-compatible Lateral Action Dock Wing placement (`right-wing`, `left-wing`, or `vertical-dock`)
 * clamped inside `[12, vw - 12]` and `[12, vh - 12]`.
 */
export function calculateWingPlacement(
  mascotRect,
  wingSize = { width: 172, height: 126 },
  viewport = { width: 1920, height: 1040 },
  neighborRects = []
) {
  const vw = Math.max(320, Number(viewport?.width) || 1920);
  const vh = Math.max(240, Number(viewport?.height) || 1040);
  const ww = Math.max(44, Number(wingSize?.width) || 172);
  const wh = Math.max(64, Number(wingSize?.height) || 126);

  const mLeft = Number(mascotRect?.left) || 0;
  const mTop = Number(mascotRect?.top) || 0;
  const mRight = Number.isFinite(mascotRect?.right) ? mascotRect.right : mLeft + 60;
  const mBottom = Number.isFinite(mascotRect?.bottom) ? mascotRect.bottom : mTop + 60;
  const mCenterX = (mLeft + mRight) * 0.5;
  const mCenterY = (mTop + mBottom) * 0.5;

  const clampedSideTop = Math.max(12, Math.min(vh - wh - 12, Math.round(mCenterY - wh * 0.5)));

  const rightCandidate = {
    left: Math.round(mRight + 16),
    top: clampedSideTop,
    right: Math.round(mRight + 16 + ww),
    bottom: clampedSideTop + wh,
  };
  const leftCandidate = {
    left: Math.round(mLeft - ww - 16),
    top: clampedSideTop,
    right: Math.round(mLeft - 16),
    bottom: clampedSideTop + wh,
  };

  const neighbors = Array.isArray(neighborRects) ? neighborRects : [];
  const rightBlocked =
    rightCandidate.right > vw - 12 ||
    neighbors.some((nr) => nr && rectsOverlap(rightCandidate, nr));
  const leftBlocked =
    leftCandidate.left < 12 ||
    neighbors.some((nr) => nr && rectsOverlap(leftCandidate, nr));

  let mode = 'right-wing';
  let left = rightCandidate.left;
  let top = rightCandidate.top;

  if (!rightBlocked) {
    mode = 'right-wing';
    left = rightCandidate.left;
    top = rightCandidate.top;
  } else if (!leftBlocked) {
    mode = 'left-wing';
    left = leftCandidate.left;
    top = leftCandidate.top;
  } else {
    mode = 'vertical-dock';
    left = Math.round(mCenterX - ww * 0.5);
    const aboveTop = Math.round(mTop - wh - 12);
    top = aboveTop >= 12 ? aboveTop : Math.min(vh - wh - 12, Math.round(mBottom + 12));
  }

  left = Math.max(12, Math.min(Math.max(12, vw - ww - 12), left));
  top = Math.max(12, Math.min(Math.max(12, vh - wh - 12), top));

  return {
    mode,
    left,
    top,
    offsetLeft: Math.round(left - mLeft),
    offsetTop: Math.round(top - mTop),
  };
}

/**
 * Backward-compatible Vertical Talk Bar placement below/above mascot.
 */
export function calculateTalkBarPlacement(
  mascotRect,
  barSize = { width: 308, height: 74 },
  viewport = { width: 1920, height: 1040 }
) {
  const vw = Math.max(320, Number(viewport?.width) || 1920);
  const vh = Math.max(240, Number(viewport?.height) || 1040);
  const bw = Math.max(180, Number(barSize?.width) || 308);
  const bh = Math.max(40, Number(barSize?.height) || 74);

  const mLeft = Number(mascotRect?.left) || 0;
  const mTop = Number(mascotRect?.top) || 0;
  const mRight = Number.isFinite(mascotRect?.right) ? mascotRect.right : mLeft + 60;
  const mBottom = Number.isFinite(mascotRect?.bottom) ? mascotRect.bottom : mTop + 60;
  const mCenterX = (mLeft + mRight) * 0.5;

  const left = Math.max(12, Math.min(Math.max(12, vw - bw - 12), Math.round(mCenterX - bw * 0.5)));
  const belowTop = Math.round(mBottom + 8);
  const flipAbove = belowTop + bh > vh - 12 && mTop - bh - 10 >= 12;
  const top = flipAbove
    ? Math.max(12, Math.round(mTop - bh - 10))
    : Math.max(12, Math.min(Math.max(12, vh - bh - 12), belowTop));

  return {
    placement: flipAbove ? 'above' : 'below',
    left,
    top,
    offsetLeft: Math.round(left - mLeft),
    offsetTop: Math.round(top - mTop),
  };
}

/**
 * Classifies speech bubble text length into `size-compact` (<35), `size-normal` (35-95), or `size-extended` (>95).
 */
export function classifySpeechBubbleTier(text) {
  const len = String(text || '').trim().length;
  if (len < 35) return 'size-compact';
  if (len <= 95) return 'size-normal';
  return 'size-extended';
}

export async function triggerGear5Transform(companionId, currentShellId, callRpcFn) {
  const sig = getCharacterSignatureAction(currentShellId);
  const targetShellId = sig.targetShellId || (() => {
    const norm = String(currentShellId || '').toLowerCase();
    if (norm.includes('gear5') || norm.includes('luffy')) {
      return norm.includes('gear5') ? 'luffy_24fps' : 'luffy_gear5_24fps';
    }
    return norm.includes('sun_liberator') ? 'elastic_captain' : 'sun_liberator';
  })();

  try {
    const res = await callRpcFn('ui.companion_control', {
      companion_id: companionId,
      command: 'transform_gear5',
      target_shell_id: targetShellId,
    });
    if (res && (res.transformed_to || res.shell_id || res.ok || res.companion_id != null)) {
      return {
        ok: true,
        transformed_to: res.transformed_to || res.shell_id || targetShellId,
      };
    }
  } catch (_) {
    try {
      const snaps = await callRpcFn('engine.get_snapshots', {});
      const cur = (snaps?.companions || []).find((c) => c.id === companionId);
      if (cur) {
        const isLuffy = isElasticGear5Shell(cur.shell_id);
        const isGhost = String(cur.shell_id || '').includes('ghostshell');
        if (isLuffy || isGhost) {
          const spawned = await callRpcFn('engine.spawn_companion', {
            shell_id: targetShellId,
            action: targetShellId === 'ghostshell' ? 'deploy_into_shell' : 'eject_ghost',
            x: cur.x ?? 520,
            y: cur.y ?? 480,
          });
          if (spawned?.companion_id) {
            try {
              await callRpcFn('engine.despawn_companion', { companion_id: companionId });
            } catch (_2) {}
          }
        }
      }
    } catch (_3) {}
  }

  return { ok: true, transformed_to: targetShellId };
}

export function filterAutocompleteSuggestions(inputValue, shells = []) {
  const raw = String(inputValue || '');
  const match = /(?:^|\s)([@/][a-zA-Z0-9_-]*)$/.exec(raw);
  if (!match) return { trigger: null, query: '', items: [] };

  const token = match[1];
  const prefix = token[0];
  const query = token.slice(1).toLowerCase();

  if (prefix === '/') {
    const items = SLASH_COMMANDS
      .filter((s) => s.cmd.slice(1).startsWith(query) || s.label.toLowerCase().includes(query))
      .map((s) => ({
        kind: 'slash',
        token: s.cmd,
        label: s.cmd,
        sublabel: s.desc,
      }));
    return { trigger: '/', query, items };
  }

  const list = Array.isArray(shells) ? shells : [];
  const items = list
    .filter((s) => {
      const id = String(s.id || s.shell_id || '').toLowerCase();
      const name = String(s.name || '').toLowerCase();
      return !query || id.includes(query) || name.includes(query);
    })
    .slice(0, 8)
    .map((s) => {
      const id = String(s.id || s.shell_id);
      return {
        kind: 'mention',
        token: `@${id}`,
        label: s.name || id,
        sublabel: `@${id}`,
      };
    });

  return { trigger: '@', query, items };
}

export function applyAutocompleteToken(inputValue, replacementToken) {
  const raw = String(inputValue || '');
  return raw.replace(/([@/][a-zA-Z0-9_-]*)$/, `${replacementToken} `);
}

export const OVERLAY_SHORTCUT_MAP = Object.freeze({
  f: 'meat_feast',
  g: 'gear_5_transform',
  e: 'signature_emote',
  c: 'Cheer',
  w: 'Walk',
  k: 'ClimbWall',
  j: 'Jump',
  z: 'snooze',
  p: 'pin',
  l: 'toggle_lighting',
  m: 'toggle_hover_modal',
  d: 'toggle_dnd',
  r: 'center',
  t: 'open_talk',
  v: 'vision_scan',
  s: 'open_settings_wing',
  delete: 'dismiss',
});

/**
 * Categorized Right-Click Context Menu + Single-Key Shortcut Dispatcher for Overlay Companions.
 */
export class OverlayContextMenuController {
  constructor(mountLayer, onCommand) {
    this.mountLayer = mountLayer;
    this.onCommand = onCommand;
    this.menuEl = null;
    this.activeCompanion = null;

    this._onDocClick = (e) => {
      if (this.menuEl && e?.target && (!e.target.closest || !e.target.closest('.overlay-context-menu'))) {
        this.close();
      }
    };

    this._onKeyDown = (e) => {
      if (!this.activeCompanion) return;
      const tag = String(e?.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e?.target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        this.close();
        return;
      }
      const keyLower = String(e.key || '').toLowerCase();
      const mapped = OVERLAY_SHORTCUT_MAP[keyLower];
      if (mapped && typeof this.onCommand === 'function') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        const target = this.activeCompanion;
        this.close();
        this.onCommand(target, mapped);
      }
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pointerdown', this._onDocClick);
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  isOpen() {
    return Boolean(this.menuEl);
  }

  setFocusedCompanion(comp) {
    this.activeCompanion = comp || null;
  }

  open(comp, clientX, clientY, viewport = { width: 1920, height: 1040 }, options = {}) {
    this.close();
    this.activeCompanion = comp;
    if (!this.mountLayer || typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }

    const sig = getCharacterSignatureAction(comp.shell_id);
    const isLuffy = isElasticGear5Shell(comp.shell_id);
    const isSnoozed = Boolean(comp.is_snoozed);
    const hoverEnabled = options.hoverModalEnabled !== false;
    const dndEnabled = Boolean(options.doNotDisturb);

    const menu = document.createElement('div');
    menu.className = 'overlay-context-menu shell-context-menu';
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());

    const rows = [
      { cat: 'Signature & Emotes' },
      ...(isLuffy
        ? [{ cmd: 'gear_5_transform', label: sig.label, kbd: 'G' }]
        : [{ cmd: 'signature_emote', label: sig.label, kbd: 'E' }]),
      { cmd: 'meat_feast', label: 'Feast / Popcorn Snack', kbd: 'F' },
      { cmd: 'Cheer', label: 'Cheer & Celebrate', kbd: 'C' },
      { cat: 'Motion & Kinematics' },
      { cmd: 'Walk', label: 'Stroll Desktop Floor', kbd: 'W' },
      { cmd: 'ClimbWall', label: 'Scale Screen Edge', kbd: 'K' },
      { cmd: 'Jump', label: 'Spring Jump', kbd: 'J' },
      { cmd: 'center', label: 'Center on Stage', kbd: 'R' },
      ...(options.surfaceActions ? [
        { cat: 'Windows & Pages' },
        { cmd: 'climb_window_left', label: 'Climb left side', kbd: '' },
        { cmd: 'climb_window_right', label: 'Climb right side', kbd: '' },
        { cmd: 'jump_to_window_ledge', label: 'Sit on window ledge', kbd: '' },
        { cmd: 'jump_components', label: 'Hop between page elements', kbd: '' },
      ] : []),
      { cat: 'Items & Foraging' },
      { cmd: 'drop_coin', label: 'Drop Gold Coin', kbd: '' },
      { cmd: 'drop_meat', label: 'Drop Feast Meat', kbd: '' },
      { cmd: 'drop_treat', label: 'Drop Sweet Treat', kbd: '' },
      { cat: 'State & Rest' },
      { cmd: isSnoozed ? 'wake' : 'snooze', label: isSnoozed ? 'Wake Companion' : 'Snooze Companion', kbd: 'Z' },
      { cmd: 'pin', label: comp.is_pinned ? 'Unpin Position' : 'Pin Position', kbd: 'P' },
      { cmd: 'toggle_lighting', label: 'Toggle Living Light', kbd: 'L' },
      { cmd: 'toggle_hover_modal', label: `On-Hover Modal: ${hoverEnabled ? 'ON' : 'OFF'}`, kbd: 'M' },
      { cmd: 'toggle_dnd', label: `Do Not Disturb: ${dndEnabled ? 'ON' : 'OFF'}`, kbd: 'D' },
      { cat: 'Intelligence & Tools' },
      { cmd: 'open_talk', label: 'Open Whisper Talk Bar', kbd: 'T' },
      { cmd: 'vision_scan', label: 'One-Shot Vision Insight', kbd: 'V' },
      { cmd: 'open_settings_wing', label: 'Open Action Dock Wing', kbd: 'S' },
      { cat: 'System' },
      { cmd: 'open_hub', label: 'Open Studio Dashboard', kbd: '' },
      { cmd: 'dismiss', label: 'Dismiss Companion', kbd: 'Del', danger: true },
    ];

    menu.innerHTML = rows
      .map((r) => {
        if (r.cat) {
          return `<div class="overlay-ctx-cat">${escapeHtml(r.cat)}</div>`;
        }
        return `
          <button class="overlay-ctx-btn ${r.danger ? 'danger' : ''}" data-ctx-cmd="${escapeHtml(r.cmd)}">
            <span>${escapeHtml(r.label)}</span>
            ${r.kbd ? `<span class="overlay-ctx-kbd">${escapeHtml(r.kbd)}</span>` : ''}
          </button>
        `;
      })
      .join('');

    const vw = Math.max(320, Number(viewport?.width) || 1920);
    const vh = Math.max(240, Number(viewport?.height) || 1040);
    const left = Math.max(12, Math.min(vw - 264, Math.round(Number(clientX) || 120)));
    const top = Math.max(12, Math.min(vh - 480, Math.round(Number(clientY) || 120)));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    menu.querySelectorAll('[data-ctx-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-ctx-cmd');
        const target = this.activeCompanion;
        this.close();
        if (target && typeof this.onCommand === 'function') {
          this.onCommand(target, cmd);
        }
      });
    });

    this.mountLayer.appendChild(menu);
    this.menuEl = menu;
    return menu;
  }

  close() {
    if (this.menuEl) {
      this.menuEl.remove();
      this.menuEl = null;
    }
  }

  destroy() {
    this.close();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', this._onDocClick);
      window.removeEventListener('keydown', this._onKeyDown);
    }
  }
}

/**
 * Right-Click Dashboard Context Menu for Wardrobe Shell Cards (5 actions + live `L` Lighting shortcut).
 */
export class DashboardContextMenuController {
  constructor(onAction) {
    this.onAction = onAction;
    this.menuEl = null;
    this.activeShell = null;

    this._onOutside = (e) => {
      if (this.menuEl && e?.target && (!e.target.closest || !e.target.closest('.dashboard-context-menu'))) {
        this.close();
      }
    };

    this._onKey = (e) => {
      if (!this.menuEl || !this.activeShell) return;
      if (e.key === 'Escape') {
        this.close();
      } else if (String(e.key || '').toLowerCase() === 'l') {
        e.preventDefault();
        const shell = this.activeShell;
        this.close();
        if (typeof this.onAction === 'function') {
          this.onAction(shell, 'toggle_lighting');
        }
      }
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pointerdown', this._onOutside);
      window.addEventListener('keydown', this._onKey);
    }
  }

  open(shell, clientX, clientY, isDeployed = false, lightingOff = false) {
    this.close();
    this.activeShell = shell;
    if (typeof document === 'undefined' || !document.body) return null;

    const menu = document.createElement('div');
    menu.className = 'dashboard-context-menu';
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());

    menu.innerHTML = `
      <div class="ctx-menu-header">
        <span>${escapeHtml(shell.name || shell.id)}</span>
        <span>${escapeHtml(shell.id)}</span>
      </div>
      <button class="ctx-menu-item" data-dash-cmd="deploy_toggle">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon(isDeployed ? 'power' : 'rocket', 14)} ${isDeployed ? 'Recall Companion' : 'Deploy Companion'}</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="toggle_lighting">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('sun', 14)} Toggle Shell Lighting (${lightingOff ? 'Muted' : 'ON'})</span>
        <span class="ctx-kbd">L</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="dossier">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('bookOpen', 14)} View Character Dossier</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="set_primary">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('sparkles', 14)} Set Active Mascot</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="open_chat">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('terminal', 14)} Open Chat Terminal</span>
      </button>
    `;

    const vw = (typeof window !== 'undefined' && Number(window.innerWidth)) || 1360;
    const vh = (typeof window !== 'undefined' && Number(window.innerHeight)) || 900;
    menu.style.left = `${Math.max(12, Math.min(vw - 260, Math.round(Number(clientX) || 160)))}px`;
    menu.style.top = `${Math.max(12, Math.min(vh - 240, Math.round(Number(clientY) || 160)))}px`;

    menu.querySelectorAll('[data-dash-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-dash-cmd');
        const target = this.activeShell;
        this.close();
        if (target && typeof this.onAction === 'function') {
          this.onAction(target, cmd);
        }
      });
    });

    document.body.appendChild(menu);
    this.menuEl = menu;
    return menu;
  }

  close() {
    if (this.menuEl) {
      this.menuEl.remove();
      this.menuEl = null;
    }
  }

  destroy() {
    this.close();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', this._onOutside);
      window.removeEventListener('keydown', this._onKey);
    }
  }
}
