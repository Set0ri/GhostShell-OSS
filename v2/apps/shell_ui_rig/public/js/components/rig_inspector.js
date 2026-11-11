/**
 * GhostNShell 2.0 — Shell UI Feel & Motion Inspector Workbench (`rig_inspector.js`)
 *
 * Minimal floating top pill + collapsible Feel Lab Drawer for testing and iterating on:
 * - Desktop Full-Screen vs Mobile Portrait (`390x844`) vs Mobile Landscape (`844x390`)
 * - Mobile Soft Keyboard (IME) slide-up simulation (`+286px` bottom lift)
 * - 9-Zone Edge/Corner Teleporter (`TL`, `Ceiling`, `TR`, `Left Wall`, `Center`, `Right Wall`, `BL`, `Floor`, `BR`)
 * - Unread Notification Injector, Exponential Backoff Live Readout, Speech Cloud Triggers, App Blur
 * - Live CSS Custom Property Sliders (`Enter ms`, `Exit ms`, `Tray Morph ms`, `Stagger ms`,
 *   `Spring Overshoot`, `Hover Dwell ms`, `Drag Threshold px`, `Glass Blur px`, `Reply Latency ms`)
 * - Preset CRUD (`Select`, `Save New`, `Update`, `Delete`)
 */

import { icon } from '../icons.js';
import { EDGE_TELEPORT_ZONES, formatChatFreqLabel } from '../types.js';

export class RigInspectorView {
  /**
   * @param {HTMLElement} topBarMount
   * @param {HTMLElement} drawerMount
   * @param {Object} handlers
   */
  constructor(topBarMount, drawerMount, handlers) {
    this.topBarMount = topBarMount;
    this.drawerMount = drawerMount;
    this.handlers = handlers;
    this.drawerOpen = true;
    this.pureStageMode = false;

    this.buildTopBar();
    this.buildDrawer();
  }

  buildTopBar() {
    this.topBarMount.innerHTML = `
      <div class="rig-top-pill">
        <div class="rig-brand-badge">
          <span class="live-hot-dot" id="rigHotDot" title="Hot-Reload Connected"></span>
          <span>Shell UI Feel Rig</span>
        </div>

        <div class="rig-seg-group" role="group" aria-label="Viewport Mode">
          <button type="button" class="rig-pill-btn is-active" data-vp="desktop" title="Desktop Stage">
            ${icon('monitor', 14)} <span>Desktop</span>
          </button>
          <button type="button" class="rig-pill-btn" data-vp="mobile_portrait" title="Mobile Portrait (390x844)">
            ${icon('smartphone', 14)} <span>Mobile</span>
          </button>
          <button type="button" class="rig-pill-btn" data-vp="mobile_landscape" title="Mobile Landscape (844x390)">
            ${icon('smartphone', 14)} <span>Landscape</span>
          </button>
        </div>

        <button type="button" class="rig-pill-btn" id="rigImeBtn" title="Toggle Mobile Soft Keyboard (IME)">
          ${icon('keyboard', 14)} <span>IME</span>
        </button>

        <button type="button" class="rig-pill-btn" id="rigSizeCycleBtn" title="Click to cycle Shell Size (50%–185%) or scroll wheel for fine ±5% adjustment">
          ${icon('maximize2', 13)} <span id="rigTopSizeLabel">100%</span>
        </button>

        <button type="button" class="rig-pill-btn" id="rigFpsCycleBtn" title="Click to cycle Shell Animation FPS (8 / 12 / 16 / 24 / 30 / 60)">
          ${icon('gauge', 14)} <span id="rigTopFpsLabel">24 FPS</span>
        </button>

        <button type="button" class="rig-pill-btn is-active" id="rigChatFreqBtn" title="Click to cycle auto-message frequency (Off / 4s / 8s / 12s / 25s / 60s)">
          ${icon('bell', 14)} <span id="rigTopFreqLabel">Msg: 25s</span>
        </button>

        <button type="button" class="rig-pill-btn" id="rigPushNotifBtn" title="Inject +1 Unread Notification">
          ${icon('messageCircle', 14)} <span>+1 Msg</span>
        </button>

        <button type="button" class="rig-pill-btn" id="rigBlurSimBtn" title="Simulate Clicking Into Another App (window.blur)">
          ${icon('layers', 14)} <span>Sim Blur</span>
        </button>

        <button type="button" class="rig-pill-btn" id="rigThemeBtn" title="Switch Obsidian / Alabaster / Aurora Theme">
          ${icon('palette', 14)} <span>Theme</span>
        </button>

        <button type="button" class="rig-pill-btn is-active" id="rigDrawerToggleBtn" title="Toggle Feel & Motion Lab">
          ${icon('sliders', 14)} <span>Feel Lab</span>
        </button>

        <button type="button" class="rig-pill-btn" id="rigPureStageBtn" title="Hide Rig HUD (Press H to restore)">
          ${icon('eyeOff', 14)}
        </button>
      </div>
    `;

    this.topBarMount.querySelectorAll('[data-vp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-vp') || 'desktop';
        this.setViewportActivePill(mode);
        this.handlers.onViewportModeChange(mode);
      });
    });

    this.topBarMount.querySelector('#rigImeBtn').addEventListener('click', () => this.handlers.onToggleIme());
    const topSizeBtn = this.topBarMount.querySelector('#rigSizeCycleBtn');
    topSizeBtn.addEventListener('click', () => this.handlers.onCycleShellSize());
    topSizeBtn.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.handlers.onStepShellSize(e.deltaY < 0 ? 0.05 : -0.05);
      },
      { passive: false }
    );
    this.topBarMount.querySelector('#rigFpsCycleBtn').addEventListener('click', () => this.handlers.onCycleShellFps());
    this.topBarMount.querySelector('#rigChatFreqBtn').addEventListener('click', () => this.handlers.onCycleChatFreq());
    this.topBarMount.querySelector('#rigPushNotifBtn').addEventListener('click', () => this.handlers.onPushUnread());
    this.topBarMount.querySelector('#rigBlurSimBtn').addEventListener('click', () => this.handlers.onSimulateAppBlur());
    this.topBarMount.querySelector('#rigThemeBtn').addEventListener('click', () => this.handlers.onCycleTheme());

    this.drawerToggleBtn = this.topBarMount.querySelector('#rigDrawerToggleBtn');
    this.drawerToggleBtn.addEventListener('click', () => {
      this.setDrawerOpen(!this.drawerOpen);
    });

    this.topBarMount.querySelector('#rigPureStageBtn').addEventListener('click', () => {
      this.setPureStageMode(true);
    });
  }

  buildDrawer() {
    const zoneButtonsHtml = EDGE_TELEPORT_ZONES.map(
      (z) => `<button type="button" class="rig-zone-btn" data-zone="${z.id}">${z.label}</button>`
    ).join('');

    this.drawerMount.innerHTML = `
      <aside class="rig-drawer is-open" id="rigLabDrawer">
        <div class="rig-drawer-head">
          <div>
            <h3>Shell UI Feel &amp; Motion Lab</h3>
            <p class="rig-lan-readout" id="rigLanReadout">Desktop + Mobile LAN Active</p>
          </div>
          <button type="button" class="rig-icon-close" id="rigCloseDrawerBtn" title="Collapse Lab">
            ${icon('close', 15)}
          </button>
        </div>

        <!-- Live State & Backoff Telemetry -->
        <section class="rig-card">
          <div class="rig-sec-title">Live FSM &amp; Attention State</div>
          <div class="rig-telemetry-grid">
            <div class="rig-stat">
              <span>Chrome State</span>
              <strong id="telChromeState">AmbientIdle</strong>
            </div>
            <div class="rig-stat">
              <span>Attentive Hold</span>
              <strong id="telHoldState">Released</strong>
            </div>
            <div class="rig-stat">
              <span>Unread / Mode</span>
              <strong id="telUnreadState">0 (Bubble)</strong>
            </div>
            <div class="rig-stat">
              <span>Backoff Snooze</span>
              <strong id="telSnoozeState">k=0 (Ready)</strong>
            </div>
            <div class="rig-stat">
              <span>Chat Frequency</span>
              <strong id="telChatFreq">Every 12s</strong>
            </div>
            <div class="rig-stat">
              <span>Next Auto-Msg</span>
              <strong id="telNextMsg">12.0s</strong>
            </div>
          </div>
        </section>

        <!-- Companion & Scenario Triggers -->
        <section class="rig-card">
          <div class="rig-sec-title">Companions &amp; Interaction Triggers</div>
          <div class="rig-row-inline">
            <select id="rigShellSelect" class="rig-select" aria-label="Active character"></select>
            <button type="button" class="rig-btn" id="rigAddSecondBtn" title="Add/Remove 2nd companion to test exclusivity">
              ${icon('users', 13)} <span>2nd Shell</span>
            </button>
          </div>
          <div class="rig-chip-row">
            <button type="button" class="rig-chip-btn" data-trig="speech_short">Speech: Short</button>
            <button type="button" class="rig-chip-btn" data-trig="speech_med">Speech: Med</button>
            <button type="button" class="rig-chip-btn" data-trig="speech_long">Speech: Long</button>
          </div>
          <div class="rig-chip-row">
            <button type="button" class="rig-chip-btn is-active" id="rigAutoWalkBtn">Auto-Walk: ON</button>
            <button type="button" class="rig-chip-btn is-active" id="rigHoverModalBtn" title="Toggle the shell status &amp; unread modal shown on hover">Hover Modal: ON</button>
            <button type="button" class="rig-chip-btn" id="rigDndBtn" title="Toggle Do Not Disturb (turn off notification bubble &amp; companion messages)">DND: OFF</button>
          </div>
          <div class="rig-chip-row">
            <button type="button" class="rig-chip-btn" id="rigNotifModeBtn">Mode: Bubble</button>
            <button type="button" class="rig-chip-btn" id="rigHideBubbleBtn" title="Completely hide overhead chat notification &amp; speech bubbles">Hide Bubble: OFF</button>
            <button type="button" class="rig-chip-btn" id="rigDebugBoxBtn">Safe-Box Debug</button>
          </div>
        </section>

        <!-- Size & Proportions Settings -->
        <section class="rig-card">
          <div class="rig-row-inline" style="justify-content:space-between;">
            <span class="rig-sec-title">Size &amp; Proportions</span>
            <button type="button" class="rig-btn" id="rigResetSizesBtn" title="Reset Shell, UI & Notification sizes to 100%" style="height:23px;padding:0 8px;font-size:10.5px;">
              1:1 Reset
            </button>
          </div>

          <div class="rig-chip-row" id="rigQuickScaleChips" style="flex-wrap:nowrap;">
            <button type="button" class="rig-chip-btn" data-scale-preset="0.6" style="min-width:0;padding:0 4px;">60%</button>
            <button type="button" class="rig-chip-btn" data-scale-preset="0.8" style="min-width:0;padding:0 4px;">80%</button>
            <button type="button" class="rig-chip-btn is-active" data-scale-preset="1" style="min-width:0;padding:0 4px;">100%</button>
            <button type="button" class="rig-chip-btn" data-scale-preset="1.3" style="min-width:0;padding:0 4px;">130%</button>
            <button type="button" class="rig-chip-btn" data-scale-preset="1.65" style="min-width:0;padding:0 4px;">165%</button>
          </div>

          <div class="rig-sliders-stack">
            ${this.renderSliderRow('shellScale', 'Shell Size', 0.25, 2.2, 0.05, '%')}
            ${this.renderSliderRow('uiScale', 'UI Chrome Size', 0.72, 1.4, 0.02, '%')}
            ${this.renderSliderRow('notifScale', 'Notif Bubble Size', 0.65, 1.6, 0.05, '%')}
          </div>
        </section>

        <!-- 9-Zone Edge & Corner Teleporter -->
        <section class="rig-card">
          <div class="rig-sec-title">9-Zone Edge &amp; Corner Teleporter</div>
          <div class="rig-zone-grid">
            ${zoneButtonsHtml}
          </div>
        </section>

        <!-- Live Transition & Spring Physics Sliders -->
        <section class="rig-card">
          <div class="rig-sec-title">Transitions, Spring &amp; Thresholds</div>

          <div class="rig-preset-bar">
            <select id="rigPresetSelect" class="rig-select" aria-label="Motion preset"></select>
            <button type="button" class="rig-btn" id="rigSavePresetBtn" title="Save as new preset">${icon('plus', 13)} Save</button>
            <button type="button" class="rig-btn" id="rigUpdatePresetBtn" title="Update active preset">${icon('check', 13)}</button>
            <button type="button" class="rig-btn is-danger" id="rigDeletePresetBtn" title="Delete custom preset">${icon('trash', 13)}</button>
          </div>

          <div class="rig-sliders-stack">
            ${this.renderSliderRow('shellFps', 'Shell Animation FPS', 1, 60, 1, 'fps')}
            ${this.renderSliderRow('chatFreqSec', 'Chat Msg Frequency', 0, 90, 1, 's')}
            ${this.renderSliderRow('enterMs', 'Enter Duration', 60, 600, 5, 'ms')}
            ${this.renderSliderRow('exitMs', 'Exit Duration', 40, 450, 5, 'ms')}
            ${this.renderSliderRow('morphMs', 'Tray Expand Morph', 80, 650, 5, 'ms')}
            ${this.renderSliderRow('staggerMs', 'Button Stagger', 0, 80, 2, 'ms')}
            ${this.renderSliderRow('springOvershoot', 'Spring Overshoot', 1.0, 2.0, 0.02, 'x')}
            <div class="rig-toggle-row" id="rigDndSettingRow">
              <div class="rig-toggle-copy">
                <span>Do Not Disturb</span>
                <small>Turn off notification bubble &amp; messages</small>
              </div>
              <button type="button" class="rig-switch-pill" id="rigDndSwitch" role="switch" aria-checked="false" aria-label="Do Not Disturb">
                <span class="rig-switch-thumb"></span>
              </button>
            </div>
            <div class="rig-toggle-row" id="rigHideBubbleSettingRow">
              <div class="rig-toggle-copy">
                <span>Hide Chat Bubble</span>
                <small>Completely hide overhead chat bubbles</small>
              </div>
              <button type="button" class="rig-switch-pill" id="rigHideBubbleSwitch" role="switch" aria-checked="false" aria-label="Hide Chat Bubble">
                <span class="rig-switch-thumb"></span>
              </button>
            </div>
            <div class="rig-toggle-row" id="rigHoverModalSettingRow">
              <div class="rig-toggle-copy">
                <span>Shell On-Hover Modal</span>
                <small>Show status &amp; unread pill on hover</small>
              </div>
              <button type="button" class="rig-switch-pill is-on" id="rigHoverModalSwitch" role="switch" aria-checked="true" aria-label="Shell On-Hover Modal">
                <span class="rig-switch-thumb"></span>
              </button>
            </div>
            ${this.renderSliderRow('hoverDwellMs', 'Hover Dwell', 0, 400, 10, 'ms')}
            ${this.renderSliderRow('dragThresholdPx', 'Grab Threshold', 2, 14, 0.5, 'px')}
            ${this.renderSliderRow('glassBlurPx', 'Background Blur', 8, 64, 1, 'px')}
            ${this.renderSliderRow('surfaceAlpha', 'Surface Opacity', 0.25, 0.96, 0.02, '%')}
            ${this.renderSliderRow('simulatedLatencyMs', 'AI Reply Delay', 0, 2500, 50, 'ms')}
          </div>
        </section>
      </aside>
    `;

    this.drawerEl = this.drawerMount.querySelector('#rigLabDrawer');
    this.shellSelectEl = /** @type {HTMLSelectElement} */ (this.drawerMount.querySelector('#rigShellSelect'));
    this.presetSelectEl = /** @type {HTMLSelectElement} */ (this.drawerMount.querySelector('#rigPresetSelect'));

    this.drawerMount.querySelector('#rigCloseDrawerBtn').addEventListener('click', () => this.setDrawerOpen(false));

    this.shellSelectEl.addEventListener('change', () => {
      this.handlers.onChangePrimaryShell(this.shellSelectEl.value);
    });

    this.drawerMount.querySelector('#rigAddSecondBtn').addEventListener('click', (e) => {
      const active = this.handlers.onToggleSecondCompanion();
      e.currentTarget.classList.toggle('is-active', Boolean(active));
    });

    this.drawerMount.querySelectorAll('[data-trig]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handlers.onScenarioTrigger(btn.getAttribute('data-trig') || '');
      });
    });

    const walkBtn = this.drawerMount.querySelector('#rigAutoWalkBtn');
    walkBtn.addEventListener('click', () => {
      const on = this.handlers.onToggleAutonomousWalk();
      walkBtn.classList.toggle('is-active', on);
      walkBtn.textContent = `Auto-Walk: ${on ? 'ON' : 'OFF'}`;
    });

    this.drawerMount.querySelector('#rigHoverModalBtn')?.addEventListener('click', () => {
      this.handlers.onToggleHoverModal?.();
    });
    this.drawerMount.querySelector('#rigHoverModalSwitch')?.addEventListener('click', () => {
      this.handlers.onToggleHoverModal?.();
    });
    this.drawerMount.querySelector('#rigDndBtn')?.addEventListener('click', () => {
      this.handlers.onToggleDoNotDisturb?.();
    });
    this.drawerMount.querySelector('#rigDndSwitch')?.addEventListener('click', () => {
      this.handlers.onToggleDoNotDisturb?.();
    });
    this.drawerMount.querySelector('#rigHideBubbleBtn')?.addEventListener('click', () => {
      this.handlers.onToggleHideChatBubble?.();
    });
    this.drawerMount.querySelector('#rigHideBubbleSwitch')?.addEventListener('click', () => {
      this.handlers.onToggleHideChatBubble?.();
    });

    const notifModeBtn = this.drawerMount.querySelector('#rigNotifModeBtn');
    notifModeBtn.addEventListener('click', () => {
      const mode = this.handlers.onToggleNotifMode();
      notifModeBtn.classList.toggle('is-active', mode === 'message' || mode === 'hidden' || mode === true);
      notifModeBtn.textContent =
        mode === 'hidden'
          ? 'Mode: Hidden'
          : (mode === 'message' || mode === true)
            ? 'Mode: Show Msg'
            : 'Mode: Bubble';
    });

    const dbgBtn = this.drawerMount.querySelector('#rigDebugBoxBtn');
    dbgBtn.addEventListener('click', () => {
      const on = this.handlers.onToggleDebugOverlay();
      dbgBtn.classList.toggle('is-active', on);
    });

    this.drawerMount.querySelectorAll('[data-zone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const zid = btn.getAttribute('data-zone');
        const zone = EDGE_TELEPORT_ZONES.find((z) => z.id === zid);
        if (zone) this.handlers.onTeleportZone(zone);
      });
    });

    this.drawerMount.querySelector('#rigResetSizesBtn').addEventListener('click', () => {
      this.handlers.onResetSizes();
    });

    this.drawerMount.querySelectorAll('[data-scale-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sc = Number(btn.getAttribute('data-scale-preset')) || 1.0;
        this.handlers.onTokenScrub('shellScale', sc);
      });
    });

    this.drawerMount.querySelectorAll('[data-token-key]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.getAttribute('data-token-key') || '';
        const unit = inp.getAttribute('data-unit') || '';
        const val = Number(inp.value);
        const outEl = this.drawerMount.querySelector(`[data-token-val="${key}"]`);
        if (outEl) {
          outEl.textContent = this.formatTokenReadout(key, val, unit);
        }
        this.handlers.onTokenScrub(key, val);
      });
    });

    this.presetSelectEl.addEventListener('change', () => {
      this.handlers.onPresetSelect(this.presetSelectEl.value);
    });

    this.drawerMount.querySelector('#rigSavePresetBtn').addEventListener('click', () => {
      this.handlers.onPresetSaveNew();
    });
    this.drawerMount.querySelector('#rigUpdatePresetBtn').addEventListener('click', () => {
      this.handlers.onPresetUpdateCurrent();
    });
    this.drawerMount.querySelector('#rigDeletePresetBtn').addEventListener('click', () => {
      this.handlers.onPresetDeleteCurrent();
    });
  }

  renderSliderRow(key, label, min, max, step, unit) {
    return `
      <label class="rig-slider-row" data-slider-row="${key}">
        <span class="rig-slider-head">
          <span>${label}</span>
          <strong data-token-val="${key}">0${unit}</strong>
        </span>
        <input type="range" data-token-key="${key}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" />
      </label>
    `;
  }

  populateShellList(featured, currentId) {
    this.shellSelectEl.innerHTML = (featured || [])
      .map((s) => `<option value="${s.id}" ${s.id === currentId ? 'selected' : ''}>${s.name} (${s.archetype})</option>`)
      .join('');
  }

  populatePresets(store) {
    const presets = store?.presets || [];
    const activeId = store?.activePresetId || presets[0]?.id;
    this.presetSelectEl.innerHTML = presets
      .map((p) => `<option value="${p.id}" ${p.id === activeId ? 'selected' : ''}>${p.name}${p.builtIn ? '' : ' (Custom)'}</option>`)
      .join('');
    const active = presets.find((p) => p.id === activeId);
    const delBtn = /** @type {HTMLButtonElement} */ (this.drawerMount.querySelector('#rigDeletePresetBtn'));
    if (delBtn) delBtn.disabled = Boolean(active?.builtIn);
  }

  formatTokenReadout(key, val, unit) {
    const n = Number(val);
    if (key === 'chatFreqSec') {
      return n <= 0 ? 'Off' : `Every ${Math.round(n)}s`;
    }
    if (key === 'surfaceAlpha' || key === 'shellScale' || key === 'uiScale' || key === 'notifScale') {
      return `${Math.round(n * 100)}%`;
    }
    return `${val}${unit}`;
  }

  syncTokenSliders(tokens) {
    for (const [k, v] of Object.entries(tokens || {})) {
      const inp = /** @type {HTMLInputElement | null} */ (this.drawerMount.querySelector(`[data-token-key="${k}"]`));
      const outEl = this.drawerMount.querySelector(`[data-token-val="${k}"]`);
      if (inp) {
        const clampedVal = k === 'chatFreqSec' ? Math.min(Number(inp.max) || 90, Number(v) || 0) : v;
        inp.value = String(clampedVal);
        const unit = inp.getAttribute('data-unit') || '';
        if (outEl) {
          outEl.textContent = this.formatTokenReadout(k, v, unit);
        }
      }
    }
    if (tokens?.shellScale !== undefined) {
      this.syncTopSizePill(tokens.shellScale);
    }
    if (tokens?.shellFps !== undefined) {
      this.syncTopFpsPill(tokens.shellFps);
    }
    if (tokens?.chatFreqSec !== undefined) {
      this.syncTopFreqPill(tokens.chatFreqSec, Boolean(tokens?.doNotDisturb));
    }
    this.syncDoNotDisturbToggle(Boolean(tokens?.doNotDisturb), tokens?.chatFreqSec);
    this.syncHideChatBubbleToggle(Boolean(tokens?.hideChatBubble));
    this.syncHoverModalToggle(tokens?.hoverModalEnabled !== false, tokens?.hoverDwellMs);
  }

  syncHideChatBubbleToggle(enabled) {
    const isOn = Boolean(enabled);
    const chipBtn = this.drawerMount.querySelector('#rigHideBubbleBtn');
    if (chipBtn) {
      chipBtn.classList.toggle('is-active', isOn);
      chipBtn.textContent = `Hide Bubble: ${isOn ? 'ON' : 'OFF'}`;
    }
    const switchBtn = this.drawerMount.querySelector('#rigHideBubbleSwitch');
    if (switchBtn) {
      switchBtn.classList.toggle('is-on', isOn);
      switchBtn.setAttribute('aria-checked', isOn ? 'true' : 'false');
    }
    const notifModeBtn = this.drawerMount.querySelector('#rigNotifModeBtn');
    if (notifModeBtn && isOn) {
      notifModeBtn.classList.add('is-active');
      notifModeBtn.textContent = 'Mode: Hidden';
    } else if (notifModeBtn && notifModeBtn.textContent === 'Mode: Hidden') {
      notifModeBtn.classList.remove('is-active');
      notifModeBtn.textContent = 'Mode: Bubble';
    }
  }

  syncDoNotDisturbToggle(enabled, chatFreqSec = 12) {
    const isOn = Boolean(enabled);
    const chipBtn = this.drawerMount.querySelector('#rigDndBtn');
    if (chipBtn) {
      chipBtn.classList.toggle('is-active', isOn);
      chipBtn.textContent = `DND: ${isOn ? 'ON' : 'OFF'}`;
    }
    const switchBtn = this.drawerMount.querySelector('#rigDndSwitch');
    if (switchBtn) {
      switchBtn.classList.toggle('is-on', isOn);
      switchBtn.setAttribute('aria-checked', isOn ? 'true' : 'false');
    }
    const freqRow = this.drawerMount.querySelector('[data-slider-row="chatFreqSec"]');
    if (freqRow) {
      freqRow.classList.toggle('is-disabled', isOn);
    }
    const freqValEl = this.drawerMount.querySelector('[data-token-val="chatFreqSec"]');
    if (freqValEl) {
      freqValEl.textContent = isOn ? 'DND' : this.formatTokenReadout('chatFreqSec', chatFreqSec, 's');
    }
    this.syncTopFreqPill(chatFreqSec, isOn);
  }

  syncHoverModalToggle(enabled, hoverDwellMs = 140) {
    const isOn = Boolean(enabled);
    const chipBtn = this.drawerMount.querySelector('#rigHoverModalBtn');
    if (chipBtn) {
      chipBtn.classList.toggle('is-active', isOn);
      chipBtn.textContent = `Hover Modal: ${isOn ? 'ON' : 'OFF'}`;
    }
    const switchBtn = this.drawerMount.querySelector('#rigHoverModalSwitch');
    if (switchBtn) {
      switchBtn.classList.toggle('is-on', isOn);
      switchBtn.setAttribute('aria-checked', isOn ? 'true' : 'false');
    }
    const dwellRow = this.drawerMount.querySelector('[data-slider-row="hoverDwellMs"]');
    if (dwellRow) {
      dwellRow.classList.toggle('is-disabled', !isOn);
    }
    const dwellValEl = this.drawerMount.querySelector('[data-token-val="hoverDwellMs"]');
    if (dwellValEl) {
      dwellValEl.textContent = isOn ? `${Math.round(Number(hoverDwellMs) || 0)}ms` : 'Off';
    }
  }

  syncTopSizePill(scale) {
    const sc = Number(scale) || 1.0;
    const pct = Math.round(sc * 100);
    const lbl = this.topBarMount.querySelector('#rigTopSizeLabel');
    if (lbl) lbl.textContent = `${pct}%`;
    this.drawerMount.querySelectorAll('[data-scale-preset]').forEach((chip) => {
      const preset = Number(chip.getAttribute('data-scale-preset')) || 1.0;
      chip.classList.toggle('is-active', Math.abs(preset - sc) < 0.03);
    });
  }

  syncTopFpsPill(fps) {
    const lbl = this.topBarMount.querySelector('#rigTopFpsLabel');
    if (lbl) lbl.textContent = `${Math.round(Number(fps) || 24)} FPS`;
  }

  syncTopFreqPill(sec, dndOn = false) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const btn = this.topBarMount.querySelector('#rigChatFreqBtn');
    const lbl = this.topBarMount.querySelector('#rigTopFreqLabel');
    if (btn) btn.classList.toggle('is-active', !dndOn && s > 0);
    if (lbl) lbl.textContent = dndOn ? 'Msg: DND' : `Msg: ${formatChatFreqLabel(s)}`;
  }

  setViewportActivePill(mode) {
    this.topBarMount.querySelectorAll('[data-vp]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-vp') === mode);
    });
  }

  setImeButtonActive(active) {
    this.topBarMount.querySelector('#rigImeBtn')?.classList.toggle('is-active', Boolean(active));
  }

  setDrawerOpen(open) {
    this.drawerOpen = Boolean(open);
    this.drawerEl.classList.toggle('is-open', this.drawerOpen);
    this.drawerToggleBtn.classList.toggle('is-active', this.drawerOpen);
  }

  setPureStageMode(pure) {
    this.pureStageMode = Boolean(pure);
    document.body.classList.toggle('pure-stage-mode', this.pureStageMode);
  }

  setConnectionInfo({ connected, lanUrls }) {
    const dot = this.topBarMount.querySelector('#rigHotDot');
    if (dot) dot.classList.toggle('is-offline', !connected);
    const lanEl = this.drawerMount.querySelector('#rigLanReadout');
    if (lanEl && Array.isArray(lanUrls) && lanUrls.length > 0) {
      lanEl.textContent = `Mobile Wi-Fi: ${lanUrls[0]}`;
    }
  }

  updateLiveTelemetry({ fsm, actor = null, nowMs, chatFreqSec = 0, doNotDisturb = false, nextMsgInSec = null }) {
    if (!fsm) return;
    const sleeping = Boolean(actor?.isSnoozed);
    const dndOn = Boolean(doNotDisturb || fsm.doNotDisturb);
    const zzzVisible = Boolean(sleeping && nowMs < (actor?.snoozeZzzUntilMs || 0));
    let stateLabel = 'AmbientIdle';
    if (fsm.isDragging) stateLabel = 'Dragging';
    else if (sleeping) stateLabel = zzzVisible ? 'Sleeping (Zzz)' : 'Sleeping (Quiet)';
    else if (fsm.expandedMode) stateLabel = `Expanded (${fsm.expandedMode})`;
    else if (fsm.buttonTrayOpen && fsm.chatOpen) stateLabel = 'Rail + Talk';
    else if (fsm.buttonTrayOpen) stateLabel = 'RailOnly';
    else if (fsm.chatOpen && fsm.talkCompact) stateLabel = 'CompactTalkPill';
    else if (fsm.chatOpen) stateLabel = 'TalkOnly';
    else if (fsm.isHovered) stateLabel = 'HoverHold';

    const chromeEl = this.drawerMount.querySelector('#telChromeState');
    const holdEl = this.drawerMount.querySelector('#telHoldState');
    const unreadEl = this.drawerMount.querySelector('#telUnreadState');
    const snoozeEl = this.drawerMount.querySelector('#telSnoozeState');
    const freqEl = this.drawerMount.querySelector('#telChatFreq');
    const nextEl = this.drawerMount.querySelector('#telNextMsg');

    if (chromeEl && chromeEl.textContent !== stateLabel) chromeEl.textContent = stateLabel;
    const holdText = sleeping
      ? 'Sleeping (vx=0)'
      : fsm.isAttentiveHoldActive()
        ? 'Active (vx=0)'
        : 'Released';
    if (holdEl && holdEl.textContent !== holdText) {
      holdEl.textContent = holdText;
      holdEl.classList.toggle('is-accent', sleeping || fsm.isAttentiveHoldActive());
    }
    const unreadText = sleeping
      ? '0 (Muted · Sleep)'
      : dndOn
        ? '0 (Muted · DND)'
        : `${fsm.unreadCount} (${fsm.autoOpenChatOnUnread ? 'ShowMsg' : 'Bubble'})`;
    if (unreadEl && unreadEl.textContent !== unreadText) unreadEl.textContent = unreadText;

    const rem = fsm.getRemainingSnoozeSec(nowMs);
    const snoozeText = sleeping
      ? 'Asleep (Click to Wake)'
      : dndOn
        ? 'Do Not Disturb (ON)'
        : rem > 0
          ? `k=${fsm.backoffK} (${rem.toFixed(1)}s)`
          : `k=${fsm.backoffK} (Ready)`;
    if (snoozeEl && snoozeEl.textContent !== snoozeText) snoozeEl.textContent = snoozeText;

    const safeFreq = Math.max(0, Math.round(Number(chatFreqSec) || 0));
    const freqText = dndOn ? 'Muted (DND)' : safeFreq <= 0 ? 'Off (Manual)' : `Every ${safeFreq}s`;
    if (freqEl && freqEl.textContent !== freqText) {
      freqEl.textContent = freqText;
      freqEl.classList.toggle('is-accent', !dndOn && safeFreq > 0);
    }

    const nextText = sleeping
      ? 'Muted (Sleeping)'
      : dndOn
        ? 'Muted (DND)'
        : safeFreq <= 0 || nextMsgInSec === null
          ? 'Paused'
          : `${Math.max(0, nextMsgInSec).toFixed(1)}s`;
    if (nextEl && nextEl.textContent !== nextText) {
      nextEl.textContent = nextText;
    }
  }
}
