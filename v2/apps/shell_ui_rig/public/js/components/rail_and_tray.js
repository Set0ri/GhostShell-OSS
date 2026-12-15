/**
 * GhostNShell 2.0 — L4 3-Button Tray <-> L6 Outward 3-Button-High Minimal Tray (`rail_and_tray.js`)
 *
 * Ultra-minimal, outward-expanding two-tone 3-button-high liquid-glass surface (`height: 126px` constant):
 * - Collapsed (`46 x 126px`): 3-Button vertical spine (`Talk`, `Vision`, `Settings`)
 * - Clicking `Vision` or `Settings` keeps the darker 3-Button Spine (`46px`) anchored next to the companion and
 *   smoothly expands a slightly lighter drawer section (`--paper-wing-expanded`) **outwards horizontally**
 *   (rightward on `right-wing`, leftward on `left-wing`) at the **exact 3-button height (`126px`)**:
 *   • `Vision` (`132 x 126px`): `46px` spine + `86px` (`2 cols x 3 rows`) minimal sensory icon matrix
 *   • `Controls` (`172 x 126px`): `46px` spine + `126px` (`3 cols x 3 rows`) curated essential settings matrix:
 *     - Col 0: `Signature`, `Pin Spot`, `Snooze`
 *     - Col 1: `Size` (3 presets: `S 75%` / `M 100%` / `L 145%`), `Living Light`, `Theme`
 *     - Col 2: `Drop Treat` (`Meat` / `Gold Coin` / `Cake`), `Center`, `Dismiss`
 * - Pure filled-icon cells at rest + hover-on-appear floating glass micro-tooltip (`wing-floating-tip`)
 */

import { filledIcon } from '../icons.js';
import { syncMediaIcon } from '../media_icon.js';
import { COLLECTIBLE_DEFS, TREAT_CYCLE_ORDER } from '../collectibles.js';
import { SHELL_SIZE_3_PRESETS, formatCompactBadgeCount } from '../types.js';

const THEME_LABELS = Object.freeze({
  obsidian: 'Obsidian',
  google_light: 'Alabaster',
  aurora: 'Aurora',
  sakura: 'Sakura',
});

export class RailAndTrayView {
  /**
   * @param {HTMLElement} overlayLayer
   * @param {Object} handlers
   * @param {(action: 'talk' | 'vision' | 'controls' | 'close') => void} handlers.onRailSelect
   * @param {(cmd: string, payload?: any) => void} handlers.onTrayCommand
   */
  constructor(overlayLayer, handlers) {
    this.overlayLayer = overlayLayer;
    this.handlers = handlers;
    this.lastExpandedKey = '';
    this.lastTrayBadgeCount = 0;
    this.hoveredBtn = null;
    this.currentScalePct = 100;
    this.currentThemeName = 'Obsidian';
    this.currentBadgeLabel = '';
    this.treatIdx = 0;

    this.el = document.createElement('div');
    this.el.className = 'shell-wing-surface is-collapsed';
    this.el.dataset.mode = 'rail';
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.el.innerHTML = `
      <!-- Shared Hover-on-Appear Floating Glass Micro-Tooltip -->
      <div class="wing-floating-tip" aria-hidden="true"></div>

      <!-- Rounded Capsule Clipper for Seamless Two-Tone Spine + Lighter Outward Drawer -->
      <div class="wing-capsule-clip">
        <!-- Inner 3-Button Tray Spine (Always 3 buttons high: Talk, Vision, Settings) -->
        <div class="wing-rail-spine" role="toolbar" aria-label="Companion 3-button tray">
          <button type="button" class="rail-icon-btn" data-rail="talk" data-tip="Talk" aria-label="Talk (T)" style="--stagger-idx:0">
            <span class="rail-btn-icon-wrap">
              ${filledIcon('trayTalk', 17)}
              <span class="rail-notif-green-dot" aria-hidden="true">
                <span class="rail-notif-count"></span>
              </span>
            </span>
          </button>
          <button type="button" class="rail-icon-btn" data-rail="vision" data-tip="Vision" aria-label="Vision & Voice (V)" style="--stagger-idx:1">
            ${filledIcon('trayVision', 17)}
          </button>
          <button type="button" class="rail-icon-btn" data-rail="controls" data-tip="Settings" aria-label="Settings (S)" style="--stagger-idx:2">
            ${filledIcon('trayControls', 17)}
          </button>
        </div>

        <!-- Lighter-Shade Outward-Expanding 3-Button-High Minimal Matrix (126px locked height) -->
        <div class="wing-outward-drawer" aria-hidden="true">
          <!-- Curated 3x3 Settings Matrix: 9 essential high-value companion controls -->
          <div class="wing-outward-grid is-controls-grid" data-tab-body="controls">
            <!-- Column 0: Behavior & State (Signature, Pin, Snooze) -->
            <button type="button" class="tray-mini-btn" data-cmd="signature" data-tip="Signature" aria-label="Signature move" style="--col-idx:0">
              ${filledIcon('traySparkles', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="pin" data-tip="Pin Spot" aria-label="Pin spot" style="--col-idx:0">
              ${filledIcon('trayPin', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="snooze" data-tip="Snooze" aria-label="Snooze" style="--col-idx:0">
              ${filledIcon('trayMoon', 15)}
            </button>

            <!-- Column 1: Look & Atmosphere (Size 3-Presets, Living Light, Theme) -->
            <button type="button" class="tray-mini-btn" data-cmd="cycle_scale" data-tip-kind="scale" data-tip="Size · M (100%)" aria-label="Toggle 3 companion size presets" style="--col-idx:1">
              ${filledIcon('trayScale', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="lighting" data-tip="Living Light" aria-label="Toggle living light" style="--col-idx:1">
              ${filledIcon('traySun', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="cycle_theme" data-tip-kind="theme" data-tip="Theme · Obsidian" aria-label="Switch UI theme" style="--col-idx:1">
              ${filledIcon('trayTheme', 15)}
            </button>

            <!-- Column 2: World Collectibles & Lifecycle (Drop Treat [Meat/Coin/Cake], Center, Dismiss) -->
            <button type="button" class="tray-mini-btn" data-cmd="drop_treat" data-tip-kind="treat" data-tip="Drop Meat" aria-label="Drop Meat, Gold Coin, or Cake treat" style="--col-idx:2">
              ${filledIcon('trayMeat', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="center" data-tip="Center" aria-label="Center stage" style="--col-idx:2">
              ${filledIcon('trayCenter', 15)}
            </button>
            <button type="button" class="tray-mini-btn is-danger" data-cmd="dismiss" data-tip="Dismiss" aria-label="Dismiss companion" style="--col-idx:2">
              ${filledIcon('trayDismiss', 15)}
            </button>
          </div>

          <!-- Vision Matrix: 2 columns x 3 buttons high -->
          <div class="wing-outward-grid is-vision-grid" data-tab-body="vision" style="display:none;">
            <!-- Column 0 -->
            <button type="button" class="tray-mini-btn" data-cmd="toggle_mic" data-tip="Voice Command" aria-label="Voice Command" style="--col-idx:0">
              ${filledIcon('trayMic', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="snap_screen" data-tip="Screen Snap" aria-label="Screen Snap" style="--col-idx:0">
              ${filledIcon('trayCamera', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="attach_photo" data-tip="Attach File" aria-label="Attach File" style="--col-idx:0">
              ${filledIcon('trayAttach', 15)}
            </button>

            <!-- Column 1 -->
            <button type="button" class="tray-mini-btn" data-cmd="toggle_share" data-tip="Live Share" aria-label="Live Screen Share" style="--col-idx:1">
              ${filledIcon('trayScreen', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="record_clip" data-tip="8s Clip" aria-label="Record 8s Clip" style="--col-idx:1">
              ${filledIcon('trayVideo', 15)}
            </button>
            <button type="button" class="tray-mini-btn" data-cmd="scan_screen" data-tip="Visual Scan" aria-label="Visual Stage Scan" style="--col-idx:1">
              ${filledIcon('trayScan', 15)}
            </button>
          </div>
        </div>
      </div>
    `;

    this.tipEl = /** @type {HTMLElement} */ (this.el.querySelector('.wing-floating-tip'));
    this.controlsTab = /** @type {HTMLElement} */ (this.el.querySelector('[data-tab-body="controls"]'));
    this.visionTab = /** @type {HTMLElement} */ (this.el.querySelector('[data-tab-body="vision"]'));
    this.scaleBtn = /** @type {HTMLElement} */ (this.el.querySelector('[data-cmd="cycle_scale"]'));
    this.treatBtn = /** @type {HTMLElement} */ (this.el.querySelector('[data-cmd="drop_treat"]'));

    this.el.querySelectorAll('[data-rail]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = /** @type {any} */ (btn.getAttribute('data-rail'));
        this.handlers.onRailSelect(action);
      });
    });

    this.el.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cmd = btn.getAttribute('data-cmd') || '';
        if (cmd === 'cycle_scale') {
          const curScale = this.currentScalePct / 100;
          let idx = SHELL_SIZE_3_PRESETS.findIndex((p) => Math.abs(p.scale - curScale) < 0.08);
          if (idx === -1) {
            idx = curScale < 0.88 ? 0 : curScale < 1.22 ? 1 : 2;
          }
          const nextPreset = SHELL_SIZE_3_PRESETS[(idx + 1) % SHELL_SIZE_3_PRESETS.length];
          this.currentScalePct = Math.round(nextPreset.scale * 100);
          this.handlers.onTrayCommand('set_scale', {
            scale: nextPreset.scale,
            presetLabel: nextPreset.toastLabel,
          });
          this.refreshActiveTipText();
          return;
        }
        if (cmd === 'drop_treat') {
          const itemType = TREAT_CYCLE_ORDER[this.treatIdx % TREAT_CYCLE_ORDER.length];
          this.handlers.onTrayCommand('drop_treat', { itemType });
          this.treatIdx = (this.treatIdx + 1) % TREAT_CYCLE_ORDER.length;
          this.syncTreatButtonGlyph();
          this.refreshActiveTipText();
          return;
        }
        this.handlers.onTrayCommand(cmd);
        this.refreshActiveTipText();
      });
    });

    // Scroll wheel on Treat button lets you preview/pick Meat, Gold Coin, or Cake before clicking
    this.treatBtn.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const step = e.deltaY < 0 ? -1 : 1;
        this.treatIdx = (this.treatIdx + step + TREAT_CYCLE_ORDER.length) % TREAT_CYCLE_ORDER.length;
        this.syncTreatButtonGlyph();
        this.refreshActiveTipText();
      },
      { passive: false }
    );

    // Bind hover-on-appear floating micro-tooltip for every Spine & Outward button
    this.el.querySelectorAll('button[data-tip]').forEach((btn) => {
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        this.hoveredBtn = /** @type {HTMLElement} */ (btn);
        this.showTipForButton(this.hoveredBtn);
      });
      btn.addEventListener('pointerleave', () => {
        if (this.hoveredBtn === btn) {
          this.hoveredBtn = null;
          this.tipEl.classList.remove('is-visible');
        }
      });
    });

    this.overlayLayer.appendChild(this.el);
  }

  syncTreatButtonGlyph() {
    const key = TREAT_CYCLE_ORDER[this.treatIdx % TREAT_CYCLE_ORDER.length];
    const def = COLLECTIBLE_DEFS[key] || COLLECTIBLE_DEFS.meat;
    this.treatBtn.innerHTML = filledIcon(def.trayIcon, 15);
  }

  resolveSizePresetLabel() {
    const curScale = this.currentScalePct / 100;
    const matched = SHELL_SIZE_3_PRESETS.find((p) => Math.abs(p.scale - curScale) < 0.06);
    if (matched) return `Size · ${matched.shortLabel}`;
    return `Size · ${this.currentScalePct}%`;
  }

  resolveTipLabel(btn) {
    if (!btn) return '';
    if (btn.getAttribute('data-rail') === 'talk') {
      return this.currentBadgeLabel ? `Talk (${this.currentBadgeLabel})` : 'Talk';
    }
    const kind = btn.getAttribute('data-tip-kind');
    if (kind === 'scale') return this.resolveSizePresetLabel();
    if (kind === 'theme') return `Theme · ${this.currentThemeName}`;
    if (kind === 'treat') {
      const key = TREAT_CYCLE_ORDER[this.treatIdx % TREAT_CYCLE_ORDER.length];
      return COLLECTIBLE_DEFS[key]?.tipLabel || 'Drop Meat';
    }
    return btn.getAttribute('data-tip') || '';
  }

  refreshActiveTipText() {
    if (!this.hoveredBtn) return;
    this.tipEl.textContent = this.resolveTipLabel(this.hoveredBtn);
  }

  showTipForButton(btn) {
    const label = this.resolveTipLabel(btn);
    if (!label) return;
    this.tipEl.textContent = label;
    const hostRect = this.el.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    if (hostRect.width > 0) {
      const centerX = Math.round(btnRect.left - hostRect.left + btnRect.width * 0.5);
      const clampedX = Math.max(24, Math.min(hostRect.width - 24, centerX));
      this.tipEl.style.left = `${clampedX}px`;
    }
    this.tipEl.classList.add('is-visible');
  }

  /**
   * Exact geometric footprint of the Two-Tone 3-Button-High Capsule (scaled cleanly by `uiScale`):
   * - Collapsed (`rail`): `46 x 126px` * `uiScale`
   * - Outward `vision`:   `132 x 126px` * `uiScale` (`46px` spine + `86px` lighter `2x3` sensory matrix)
   * - Outward `controls`: `172 x 126px` * `uiScale` (`46px` spine + `126px` lighter `3x3` settings matrix)
   */
  getMeasuredSize(fsm, _viewportMode, uiScale = 1) {
    if (!fsm.buttonTrayOpen && fsm.expandedMode === null) return null;
    const s = Math.max(0.7, Math.min(1.5, Number(uiScale) || 1));
    const baseW = fsm.expandedMode === 'vision' ? 132 : fsm.expandedMode === 'controls' ? 172 : 46;
    return {
      width: Math.round(baseW * s),
      height: Math.round(126 * s),
    };
  }

  update({ fsm, actor, wingLayout }) {
    const isOpen = Boolean(fsm.buttonTrayOpen || fsm.expandedMode !== null);
    const mode = fsm.expandedMode || 'rail';
    const isExpanded = mode !== 'rail';
    if (!isOpen && this.lastExpandedKey === 'false:rail') return;

    if (!isOpen) {
      this.lastTrayBadgeCount = 0;
      this.hoveredBtn = null;
      this.tipEl.classList.remove('is-visible');
    }

    this.el.classList.toggle('is-visible', isOpen);
    this.el.classList.toggle('is-collapsed', !isExpanded);
    this.el.classList.toggle('is-expanded', isExpanded);
    this.el.dataset.mode = mode;

    const stateKey = `${isOpen}:${mode}`;
    if (stateKey !== this.lastExpandedKey) {
      this.lastExpandedKey = stateKey;
      this.hoveredBtn = null;
      this.tipEl.classList.remove('is-visible');
      if (isOpen) {
        this.el.classList.remove('animate-stagger');
        void this.el.offsetWidth;
        this.el.classList.add('animate-stagger');
      }
    }

    if (!isOpen) return;

    this.controlsTab.style.display = mode === 'controls' ? 'grid' : 'none';
    this.visionTab.style.display = mode === 'vision' ? 'grid' : 'none';

    this.el.querySelectorAll('[data-rail="talk"]').forEach((b) => b.classList.toggle('is-active', fsm.chatOpen));
    this.el.querySelectorAll('[data-rail="controls"]').forEach((b) => b.classList.toggle('is-active', mode === 'controls'));
    this.el.querySelectorAll('[data-rail="vision"]').forEach((b) => b.classList.toggle('is-active', mode === 'vision'));

    const trayBadgeCount = typeof fsm.getTrayTalkBadgeCount === 'function' ? fsm.getTrayTalkBadgeCount() : 0;
    const showTrayBadge = trayBadgeCount > 0;
    const badgeLabel = formatCompactBadgeCount(trayBadgeCount);
    this.currentBadgeLabel = showTrayBadge ? String(trayBadgeCount) : '';
    const shouldBump = showTrayBadge && trayBadgeCount > this.lastTrayBadgeCount;
    this.lastTrayBadgeCount = showTrayBadge ? trayBadgeCount : 0;

    this.el.querySelectorAll('.rail-notif-green-dot').forEach((dot) => {
      dot.classList.toggle('is-visible', showTrayBadge);
      dot.classList.toggle('is-nine-plus', badgeLabel === '9+');
      const countSpan = dot.querySelector('.rail-notif-count');
      if (showTrayBadge && countSpan && countSpan.textContent !== badgeLabel) {
        countSpan.textContent = badgeLabel;
      }
      if (shouldBump) {
        dot.classList.remove('is-bumping');
        void /** @type {HTMLElement} */ (dot).offsetWidth;
        dot.classList.add('is-bumping');
      }
    });

    this.el.querySelector('[data-cmd="pin"]')?.classList.toggle('is-active', actor.isPinned);
    this.el.querySelector('[data-cmd="snooze"]')?.classList.toggle('is-active', actor.isSnoozed);
    this.el.querySelector('[data-cmd="lighting"]')?.classList.toggle('is-active', actor.lightingEnabled);
    this.el.querySelector('[data-cmd="toggle_mic"]')?.classList.toggle('is-active', fsm.micActive);
    this.el.querySelector('[data-cmd="toggle_share"]')?.classList.toggle('is-active', fsm.screenShareActive);
    syncMediaIcon(this.el.querySelector('[data-cmd="toggle_mic"]'), 'listening', fsm.micActive);
    syncMediaIcon(this.el.querySelector('[data-cmd="toggle_share"]'), 'sharing', fsm.screenShareActive);
    const clip = this.el.querySelector('[data-cmd="record_clip"]');
    syncMediaIcon(clip, 'recording', fsm.clipPreviewActive);
    const title = fsm.clipPreviewActive ? 'Cancel clip preview' : '8s Clip';
    if (clip && clip.dataset.tip !== title) {
      clip.dataset.tip = title;
      clip.setAttribute('aria-label', title);
    }

    this.currentScalePct = Math.round(actor.scale * 100);
    const themeAttr = document.documentElement.getAttribute('data-theme') || 'obsidian';
    this.currentThemeName = THEME_LABELS[themeAttr] || themeAttr;
    this.refreshActiveTipText();

    if (wingLayout) {
      this.el.style.left = `${wingLayout.left}px`;
      this.el.style.top = `${wingLayout.top}px`;
      this.el.dataset.wingSide = wingLayout.side;
      this.tipEl.classList.toggle('flip-below', wingLayout.top < 42);
    }
  }

  destroy() {
    this.el.remove();
  }
}
