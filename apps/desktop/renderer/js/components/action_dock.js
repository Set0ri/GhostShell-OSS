/**
 * L4/L6 Two-Tone Outward-Expanding 3-Button-High Tray (ActionDockWingComponent)
 * Canonical Shell UI Rig port (1:1 parity with GhostNShell 2.0 rail_and_tray.js & Android MascotActionDockWing.kt).
 *
 * Canonical Geometry & Design Contracts:
 *  - Locked 126px vertical height (border-radius: 23px), strictly zero borders (border: none !important).
 *  - Preferred left-wing (isRightWing = false: row-reverse so Spine hugs shell and Drawer expands leftward;
 *    flips to right-wing near left screen edge).
 *  - Darker Spine (46x126px, --paper-wing-spine): 3 solid filled icons:
 *      [Talk (+ emerald unread count badge), Vision, 8-tooth Gear Settings]
 *  - Slightly Lighter Outward Drawer (--paper-wing-expanded):
 *      - NO Close (x) button in Vision or Settings.
 *      - NO resting icon circles (background: transparent at rest; circle highlight ONLY on :hover, :focus-visible, .is-active).
 *      - Vision (2x3, 132x126px): [Voice Command, Screen Snap, Attach File | Live Share, 8s Clip, Visual Scan]
 *      - Settings (3x3, 172x126px): [Signature, Pin Spot, Snooze | Size (75%/100%/145%), Living Light, Theme | Drop Treat (Meat/Coin/Cake), Air Ride, Dismiss]
 *      - Shared floating .wing-floating-tip (22px) micro-tooltips on hover.
 */

const _DockIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _filledTrayIcon(name, size = 18, extraClass = '') {
  if (_DockIcons && typeof _DockIcons.renderFilledTrayIcon === 'function') {
    return _DockIcons.renderFilledTrayIcon(name, size, extraClass);
  }
  if (_DockIcons && typeof _DockIcons.renderHudIcon === 'function') {
    return _DockIcons.renderHudIcon(name, size, extraClass, 2.0);
  }
  return `<svg class="tray-solid-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

const SHELL_SIZE_PRESETS = [
  { pct: 75, key: '75%', scale: 0.375, px: 45, label: '75%' },
  { pct: 100, key: '100%', scale: 0.50, px: 60, label: '100%' },
  { pct: 145, key: '145%', scale: 0.725, px: 87, label: '145%' }
];

const TREAT_CYCLE_ITEMS = [
  { id: 'meat', spawnType: 'meat', label: 'Meat', icon: 'trayMeat' },
  { id: 'coin', spawnType: 'coin', label: 'Gold Coin', icon: 'trayCoin' },
  { id: 'cake', spawnType: 'cake', label: 'Shortcake', icon: 'trayCake' }
];

function _resolveSizePresetIndex(scale) {
  const num = Number(scale) || 0.50;
  let bestIdx = 1;
  let bestDist = Infinity;
  for (let i = 0; i < SHELL_SIZE_PRESETS.length; i++) {
    const dist = Math.abs(num - SHELL_SIZE_PRESETS[i].scale);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

class ActionDockWingComponent {
  constructor(options = {}) {
    this.container = options.container || (typeof document !== 'undefined' ? document.getElementById('actionDockContainer') : null);
    this.expandedMode = options.expandedMode !== undefined
      ? options.expandedMode
      : (options.isExpanded ? 'controls' : null);
    this.isExpanded = Boolean(this.expandedMode);
    this.isVisible = options.isVisible !== undefined ? Boolean(options.isVisible) : false;

    this.fpsList = [30, 60, 90, 120];
    this.fpsIdx = options.fpsIdx !== undefined ? options.fpsIdx : 2;
    this.cadenceList = options.cadenceList || ['Active', 'Bal', 'Chill', 'Mute'];
    this.cadenceIdx = options.cadenceIdx !== undefined ? options.cadenceIdx : 1;
    this.paceList = [0.2, 0.5, 1.0, 1.5];
    this.paceTitles = ['0.2x Chill', '0.5x Slow', '1.0x Norm', '1.5x Fast'];
    this.paceIdx = options.paceIdx !== undefined ? options.paceIdx : 2;

    this.isPinned = Boolean(options.isPinned);
    this.isSnoozed = Boolean(options.isSnoozed);
    this.isVisionActive = Boolean(options.isVisionActive);
    this.isMicActive = Boolean(options.isMicActive);
    this.isLiveShareActive = Boolean(options.isLiveShareActive);
    this.isClipRecording = Boolean(options.isClipRecording);
    this.unreadCount = Number(options.unreadCount) || (options.hasUnreadDialogue ? 1 : 0);
    this.hasUnreadDialogue = this.unreadCount > 0;
    this.isLightingEnabled = options.isLightingEnabled !== undefined ? Boolean(options.isLightingEnabled) : true;
    this.isZenMode = options.isZenMode !== undefined ? Boolean(options.isZenMode) : false;

    this.currentScale = Number(options.scale) || 0.50;
    this.sizePresetIdx = _resolveSizePresetIndex(this.currentScale);
    this.treatIdx = Number(options.treatIdx) || 0;

    this.showAdvanced = false;
    this.mood = options.mood || null;
    this.consciousnessMood = options.consciousnessMood || null;
    this.worldPhase = options.worldPhase || null;
    this.isClean24Fps = Boolean(options.isClean24Fps);
    this.archetype = options.archetype || null;
    this.kinematicState = options.kinematicState || null;
    this.themeMode = options.themeMode || 'Dark';

    // Canonical default: preferred left-wing (isRightWing = false) so Spine hugs shell and Drawer expands leftward
    this.isRightWing = options.isRightWing !== undefined ? Boolean(options.isRightWing) : false;

    this.activeShell = options.activeShell || null;
    this.getRideButton = options.getRideButton;
    this.onAction = options.onAction || (() => {});
    this.onVisionAction = options.onVisionAction || null;
    this.onScalePresetChange = options.onScalePresetChange || null;
    this.onFpsChange = options.onFpsChange || (() => {});
    this.onCadenceChange = options.onCadenceChange || (() => {});
    this.onPaceChange = options.onPaceChange || (() => {});
    this.onDismiss = options.onDismiss || (() => {});
    this.onToggleChat = options.onToggleChat || (() => {});
    this.onVisionScan = options.onVisionScan || (() => {});
    this.onOpenSettings = options.onOpenSettings || (() => {});
    this.onToggleTrueAi = options.onToggleTrueAi || (() => {});
    this.onToggleTrueAiAdaptive = options.onToggleTrueAiAdaptive || (() => {});
    this.onSetTrueAiCadence = options.onSetTrueAiCadence || (() => {});
    this.onSpawnItem = options.onSpawnItem || (() => {});
    this.isTrueAiActive = Boolean(options.isTrueAiActive);
    this.trueAiTelemetry = options.trueAiTelemetry || null;
    this.onExpandChange = options.onExpandChange || (() => {});
    this.onVisibilityChange = options.onVisibilityChange || (() => {});
    this.onRender = options.onRender || (() => {});

    this.left = options.left !== undefined ? options.left : null;
    this.top = options.top !== undefined ? options.top : null;
    this.tipSide = 'top';
    this.isDragging = false;
  }

  getDimensions() {
    if (this.expandedMode === 'vision') {
      return { w: 132, h: 126 };
    }
    if (this.expandedMode === 'controls') {
      return { w: 172, h: 126 };
    }
    return { w: 46, h: 126 };
  }

  setScale(scale) {
    const num = Number(scale);
    if (!Number.isFinite(num) || num <= 0) return;
    this.currentScale = num;
    this.sizePresetIdx = _resolveSizePresetIndex(num);
    if (this.isVisible) this.render();
  }

  setTrueAiTelemetry(telemetry) {
    this.trueAiTelemetry = telemetry;
    if (telemetry && telemetry.isRunning !== undefined) {
      this.isTrueAiActive = Boolean(telemetry.isRunning);
    }
  }

  setUnreadCount(count) {
    const nextCount = Math.max(0, Math.floor(Number(count) || 0));
    const nextBool = nextCount > 0;
    if (this.unreadCount !== nextCount || this.hasUnreadDialogue !== nextBool) {
      this.unreadCount = nextCount;
      this.hasUnreadDialogue = nextBool;
      if (this.isVisible) this.render();
    }
  }

  setUnreadState(hasUnreadOrCount) {
    if (typeof hasUnreadOrCount === 'number') {
      this.setUnreadCount(hasUnreadOrCount);
      return;
    }
    this.setUnreadCount(hasUnreadOrCount ? Math.max(1, this.unreadCount || 1) : 0);
  }

  setActiveShell(shell) {
    this.activeShell = shell;
    if (this.isVisible) this.render();
  }

  setPosition(left, top, isDragging = false, isRightWing = false, tipSide = 'top') {
    this.left = left;
    this.top = top;
    this.isDragging = Boolean(isDragging);
    if (isRightWing !== undefined) {
      this.isRightWing = Boolean(isRightWing);
    }
    if (tipSide) {
      this.tipSide = tipSide;
    }
    const el = this._getWingEl();
    if (el) {
      if (el.classList) {
        el.classList.toggle('dragging', this.isDragging);
        el.classList.toggle('right-wing', this.isRightWing);
        el.classList.toggle('left-wing', !this.isRightWing);
      }
      if (el.dataset) {
        if (this.isDragging) el.dataset.reveal = 'none';
        el.dataset.wingSide = this.isRightWing ? 'right' : 'left';
        el.dataset.tipSide = this.tipSide;
      }
      if (el.style) {
        el.style.left = `${Math.round(left)}px`;
        el.style.top = `${Math.round(top)}px`;
      }
    }
  }

  _getWingEl() {
    return (this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#actionDockWing')
      : null) || (typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('actionDockWing')
      : null);
  }

  setExpandedMode(mode) {
    const normalized = (mode === 'vision' || mode === 'controls') ? mode : null;
    clearTimeout(this._drawerTimer);
    // Rendering replaces the trigger under the pointer after click or Escape.
    const onTrigger = !normalized && this.container?.querySelector?.('.dock-tab-btn[aria-expanded="true"]:hover');
    this._dismissedMode = onTrigger ? this.expandedMode : null;
    this.expandedMode = normalized;
    this.isExpanded = Boolean(normalized);
    this.render();
    if (this.onExpandChange) this.onExpandChange(this.isExpanded, this.expandedMode);
  }

  toggleExpanded(targetMode = 'controls') {
    const modeToToggle = (targetMode === 'vision' || targetMode === 'controls') ? targetMode : 'controls';
    const next = this.expandedMode === modeToToggle ? null : modeToToggle;
    this.setExpandedMode(next);
    return this.isExpanded;
  }

  render() {
    if (!this.container) return;

    const prevEl = this._getWingEl();
    const prevLeft = this.left !== null ? `${Math.round(this.left)}px` : (prevEl ? prevEl.style.left : '');
    const prevTop = this.top !== null ? `${Math.round(this.top)}px` : (prevEl ? prevEl.style.top : '');
    const isDragging = prevEl && prevEl.classList ? prevEl.classList.contains('dragging') : Boolean(this.isDragging);
    const displayStyle = this.isVisible ? 'flex' : 'none';
    const dims = this.getDimensions();

    const styleParts = [
      `width: ${dims.w}px;`,
      `height: ${dims.h}px;`,
      `display: ${displayStyle};`
    ];
    if (prevLeft) styleParts.unshift(`left: ${prevLeft};`);
    if (prevTop) styleParts.splice(1, 0, `top: ${prevTop};`);
    const styleAttr = `style="${styleParts.join(' ')}"`;

    const shellName = this.activeShell ? (this.activeShell.shortName || this.activeShell.name || 'Companion') : 'Shell';
    const wingClass = this.isRightWing ? 'right-wing' : 'left-wing';
    const wingSideAttr = this.isRightWing ? 'right' : 'left';
    const modeAttr = this.expandedMode || 'rail';
    // Rendering also refreshes unread, size and lighting state. Only animate a change of surface.
    const wasVisible = prevEl?.classList?.contains?.('visible');
    const entering = this.isVisible && !wasVisible;
    const expanding = this.isExpanded && prevEl?.dataset?.expandedMode !== modeAttr;
    const reveal = entering ? 'dock' : expanding ? 'drawer' : 'none';
    const focused = typeof document !== 'undefined' && document.activeElement;
    const focusId = prevEl?.contains?.(focused) ? focused.id : null;

    const unreadCount = this.unreadCount || (this.hasUnreadDialogue ? 1 : 0);
    const unreadBadgeText = unreadCount > 9 ? '9+' : String(unreadCount);
    const visionTip = this.isLiveShareActive ? 'Vision · Sharing' : 'Vision';
    const talkTip = unreadCount > 0 ? `Read ${unreadCount} unread` : 'Talk';

    const sizeLabel = Math.round(this.currentScale * 200) + '%';
    const treat = TREAT_CYCLE_ITEMS[this.treatIdx % TREAT_CYCLE_ITEMS.length];
    const themeLabel = ({
      GOOGLE_LIGHT: 'Light', GOOGLE_DARK: 'Dark', NEON: 'Neon', CATPPUCCIN: 'Catppuccin', DARK_GLASS: 'Glass',
      PORCELAIN: 'Porcelain', CATPPUCCIN_DUSK: 'Dusk'
    })[this.themeMode] || (this.themeMode === 'Light' ? 'Light' : 'Dark');

    const visionActive = this.expandedMode === 'vision';
    const controlsActive = this.expandedMode === 'controls';
    const ride = controlsActive && this.getRideButton?.();
    const rideLabel = ride?.label || (this.isPinned ? 'Unpin to ride' :
      this.isSnoozed ? 'Wake to ride' : 'Air ride unavailable');

    const drawerHtml = visionActive ? `
      <div class="dock-main-area wing-expand-area is-open mode-vision" id="dockMainArea" data-drawer-mode="vision">
        <div class="wing-panel wing-vision-panel is-visible" id="wingVisionPanel">
          <div class="wing-icon-matrix cols-2" id="wingVisionMatrix">
            <button class="dock-quick-card wing-matrix-btn ${this.isMicActive ? 'is-active active' : ''}" id="visionTileVoice" type="button" aria-pressed="${Boolean(this.isMicActive)}" data-vision-act="voice" data-tip="${this.isMicActive ? 'Stop Voice' : 'Voice Command'}" aria-label="Voice Command">
              ${_filledTrayIcon('trayMic', 17)}
            </button>
            <button class="dock-quick-card wing-matrix-btn" id="visionTileSnap" type="button" data-vision-act="snap" data-tip="Screen Snap" aria-label="Screen Snap">
              ${_filledTrayIcon('trayCamera', 17)}
            </button>
            <button class="dock-quick-card wing-matrix-btn" id="visionTileAttach" type="button" data-vision-act="attach" data-tip="Attach File" aria-label="Attach File">
              ${_filledTrayIcon('trayAttach', 17)}
            </button>
            <button class="dock-quick-card wing-matrix-btn ${this.isLiveShareActive ? 'is-active active' : ''}" id="visionTileLive" type="button"${this.shareStarted ? ' data-shell-live="sharing"' : ''} aria-pressed="${Boolean(this.isLiveShareActive)}" data-vision-act="live" data-tip="${this.isLiveShareActive ? 'Stop Live Share' : 'Live Share'}" aria-label="Live Share">
              ${_filledTrayIcon('trayScreen', 17)}
            </button>
            <button class="dock-quick-card wing-matrix-btn ${this.isClipRecording ? 'is-active active' : ''}" id="visionTileClip" type="button"${this.clipStarted ? ' data-shell-live="recording"' : ''} aria-pressed="${Boolean(this.isClipRecording)}" data-vision-act="clip" data-tip="${this.isClipRecording ? 'Cancel 8s Clip' : '8s Clip'}" aria-label="${this.isClipRecording ? 'Cancel 8s Clip' : '8s Clip'}">
              ${_filledTrayIcon('trayVideo', 17)}
            </button>
            <button class="dock-quick-card wing-matrix-btn ${this.isVisionActive ? 'is-active active' : ''}" id="visionTileScan" type="button" aria-pressed="${Boolean(this.isVisionActive)}" data-vision-act="scan" data-tip="Visual Scan" aria-label="Visual Scan">
              ${_filledTrayIcon('trayScan', 17)}
            </button>
          </div>
        </div>
      </div>
    ` : (controlsActive ? `
      <div class="dock-main-area wing-expand-area is-open mode-controls" id="dockMainArea" data-drawer-mode="controls">
        <div class="wing-panel wing-controls-panel is-visible" id="wingControlsPanel">
          <div class="wing-icon-matrix cols-3" id="wingControlsMatrix">
            <button class="dock-quick-card wing-matrix-btn" id="dockQuickSignature" type="button" data-ctrl-act="signature" data-action="signature" data-tip="Signature" aria-label="Signature Reaction">
              ${_filledTrayIcon('signature', 17)}
              <span class="sr-only">Signature</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn ${this.isPinned ? 'is-active active' : ''}" id="dockQuickPin" type="button" aria-pressed="${Boolean(this.isPinned)}" data-ctrl-act="pin" data-action="pin" data-tip="${this.isPinned ? 'Pinned · Unpin' : 'Pin Spot'}" aria-label="${this.isPinned ? 'Pinned · Unpin' : 'Pin Spot'}">
              ${_filledTrayIcon('pin', 17)}
              <span class="sr-only">Pin Spot</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn ${this.isSnoozed ? 'is-active active' : ''}" id="dockQuickSnooze" type="button" aria-pressed="${Boolean(this.isSnoozed)}" data-ctrl-act="snooze" data-action="snooze" data-tip="${this.isSnoozed ? 'Wake Shell' : 'Snooze'}" aria-label="${this.isSnoozed ? 'Wake Shell' : 'Snooze'}">
              ${_filledTrayIcon('snooze', 17)}
              <span class="sr-only">Snooze</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn ${sizeLabel !== '100%' ? 'is-active active' : ''}" id="dockQuickSize" type="button" data-ctrl-act="size" data-action="size" data-tip="Size · ${sizeLabel}" aria-label="Size ${sizeLabel}">
              ${_filledTrayIcon('size', 17)}
              <span class="sr-only">Size ${sizeLabel}</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn ${this.isLightingEnabled ? 'is-active active' : ''}" id="dockQuickLighting" type="button" aria-pressed="${Boolean(this.isLightingEnabled)}" data-ctrl-act="light" data-action="lighting" data-tip="Light · ${this.isLightingEnabled ? 'ON' : 'OFF'}" aria-label="Living Light">
              ${_filledTrayIcon('light', 17)}
              <span class="sr-only">Living Light</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn" id="dockQuickTheme" type="button" data-ctrl-act="theme" data-action="theme" data-tip="Theme · ${themeLabel}" aria-label="Switch Theme">
              ${_filledTrayIcon('theme', 17)}
              <span class="sr-only">Theme</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn dock-drop-item-btn" id="dockQuickTreat" type="button" data-ctrl-act="treat" data-action="treat" data-item-type="${treat.spawnType}" data-tip="Drop ${treat.label} (${(this.treatIdx % 3) + 1}/3)" aria-label="Drop ${treat.label}">
              ${_filledTrayIcon(treat.icon, 17)}
              <span class="sr-only">Drop ${treat.label}</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn ${ride?.active ? 'is-active' : ''}" id="dockBtnRide"
                    type="button" data-ctrl-act="ride" data-action="ride" aria-disabled="${!ride}"
                    data-tip="${rideLabel}" aria-label="${rideLabel}">
              ${_filledTrayIcon('trayCarpet', 19)}
              <span class="sr-only">${rideLabel}</span>
            </button>
            <button class="dock-quick-card wing-matrix-btn dock-dismiss-btn is-danger" id="dockBtnDismiss" type="button" data-ctrl-act="dismiss" data-action="dismiss" data-tip="Recall" aria-label="Recall Shell">
              ${_filledTrayIcon('recall', 17)}
              <span class="sr-only">Recall</span>
            </button>
          </div>
        </div>
      </div>
    ` : '');

    this.container.innerHTML = `
      <div class="action-dock-wing shell-wing-surface vertical ${this.isExpanded ? 'expanded' : 'collapsed'} ${wingClass} ${isDragging ? 'dragging' : ''} ${this.isVisible ? 'visible' : 'hidden'}" id="actionDockWing" ${styleAttr} data-shell-name="${shellName}" data-wing-side="${wingSideAttr}" data-tip-side="${this.tipSide}" data-expanded-mode="${modeAttr}" data-reveal="${reveal}">
        <div class="wing-capsule-clip">
          <div class="dock-primary-bar wing-spine-col vertical wing-spine" id="dockPrimaryBar">
            <button class="dock-tab-btn wing-rail-btn dock-btn-chat ${unreadCount > 0 ? 'has-unread' : ''}" id="dockBtnChat" type="button" data-rail-act="talk" data-tip="${talkTip}" aria-label="${talkTip}">
              ${_filledTrayIcon('trayTalk', 18, 'dock-rail-svg')}
              <span class="dock-unread-dot rail-notif-green-dot ${unreadCount > 0 ? 'is-visible' : ''}" id="railNotifDot" aria-hidden="true">${unreadCount > 0 ? unreadBadgeText : ''}</span>
            </button>

            <button class="dock-tab-btn wing-rail-btn dock-btn-vision ${visionActive || this.isLiveShareActive ? 'is-active active' : ''}" id="dockBtnVision" type="button" data-rail-act="vision" aria-expanded="${visionActive}" data-tip="${visionTip}" aria-label="${visionTip}">
              ${_filledTrayIcon('trayVision', 18, 'dock-rail-svg')}
            </button>

            <button class="dock-tab-btn wing-rail-btn dock-btn-settings ${controlsActive ? 'is-active active' : ''}" id="dockBtnSettings" type="button" data-rail-act="controls" aria-expanded="${controlsActive}" data-tip="Settings" aria-label="Settings">
              ${_filledTrayIcon('trayControls', 18, 'dock-rail-svg')}
            </button>
          </div>
          ${drawerHtml}
        </div>
        <div class="wing-floating-tip" id="wingFloatingTip" role="tooltip" aria-hidden="true"></div>
      </div>
    `;

    this._bindEvents();
    if (this.onRender) this.onRender();
    if (focusId && this.isVisible) {
      document.getElementById(focusId)?.focus({ preventScroll: true });
    }
  }

  _showFloatingTip(btnEl) {
    const wingEl = this._getWingEl();
    if (!wingEl || !btnEl) return;
    const tipEl = wingEl.querySelector ? wingEl.querySelector('#wingFloatingTip') : null;
    if (!tipEl) return;
    const label = btnEl.getAttribute('data-tip') || '';
    if (!label) {
      tipEl.classList.remove('is-visible');
      return;
    }
    tipEl.textContent = label;
    if (typeof wingEl.getBoundingClientRect === 'function' && typeof btnEl.getBoundingClientRect === 'function') {
      const wingRect = wingEl.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();
      if (wingRect.width > 0 && btnRect.width > 0) {
        const relCenter = (btnRect.left - wingRect.left) + btnRect.width * 0.5;
        const viewport = globalThis.window?.ghostShellOverlay?.getMonitorViewportBounds?.(
          wingRect.left, wingRect.top, wingRect.width, wingRect.height);
        const inset = (tipEl.offsetWidth || 0) / 2 + 8;
        const min = (viewport?.minX ?? 0) + inset;
        const max = (viewport?.maxX ?? globalThis.window?.innerWidth ?? Infinity) - inset;
        const center = Math.max(min, Math.min(max, wingRect.left + relCenter));
        tipEl.style.left = `${Math.round(center - wingRect.left)}px`;
      }
    }
    if (tipEl.classList) tipEl.classList.add('is-visible');
  }

  _hideFloatingTip() {
    const wingEl = this._getWingEl();
    if (!wingEl || !wingEl.querySelector) return;
    const tipEl = wingEl.querySelector('#wingFloatingTip');
    if (tipEl && tipEl.classList) {
      tipEl.classList.remove('is-visible');
    }
  }

  _bindDrawerTrigger(selector, mode) {
    const button = this.container.querySelector(selector);
    if (!button) return;
    const cancel = () => clearTimeout(this._drawerTimer);
    button.addEventListener('mouseenter', event => {
      cancel();
      if (event.buttons || this.isDragging || this.expandedMode === mode || this._dismissedMode === mode) return;
      // Allow a pass over Vision on the way to Settings. Only reveal the
      // controls. Scanning and sharing still require an explicit click.
      this._drawerTimer = setTimeout(() => {
        if (this.isVisible && !this.isDragging && !this.isClipRecording) this.setExpandedMode(mode);
      }, 120);
    });
    button.addEventListener('mouseleave', () => {
      cancel();
      this._dismissedMode = null;
    });
    button.addEventListener('mousedown', cancel);
    button.addEventListener('click', event => {
      event.stopPropagation();
      this.toggleExpanded(mode);
    });
  }

  _bindEvents() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;

    const btnChat = this.container.querySelector('#dockBtnChat');
    if (btnChat) {
      btnChat.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.hide();
        this.onToggleChat();
      });
    }

    this._bindDrawerTrigger('#dockBtnVision', 'vision');
    this._bindDrawerTrigger('#dockBtnSettings', 'controls');

    const wing = this._getWingEl();
    wing?.addEventListener?.('keydown', (event) => {
      if (event.key !== 'Escape' || !this.isExpanded) return;
      event.stopPropagation();
      const trigger = this.expandedMode === 'vision' ? '#dockBtnVision' : '#dockBtnSettings';
      this.setExpandedMode(null);
      this.container.querySelector(trigger)?.focus({ preventScroll: true });
    });

    // Hover micro-tooltips across all spine and matrix buttons
    const tipButtons = (typeof this.container.querySelectorAll === 'function')
      ? this.container.querySelectorAll('[data-tip]')
      : [];
    if (tipButtons && tipButtons.forEach) {
      tipButtons.forEach((btn) => {
        btn.addEventListener('mouseenter', () => this._showFloatingTip(btn));
        btn.addEventListener('focus', () => this._showFloatingTip(btn));
        btn.addEventListener('mouseleave', () => this._hideFloatingTip());
        btn.addEventListener('blur', () => this._hideFloatingTip());
      });
    }

    // 2x3 Vision Matrix tiles
    const visionTileMap = [
      ['#visionTileVoice', 'voice'],
      ['#visionTileSnap', 'snap'],
      ['#visionTileAttach', 'attach'],
      ['#visionTileLive', 'live'],
      ['#visionTileClip', 'clip'],
      ['#visionTileScan', 'scan']
    ];
    for (const [sel, vAct] of visionTileMap) {
      const btn = this.container.querySelector(sel);
      if (btn) {
        btn.addEventListener('click', (e) => {
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          if (this.onVisionAction) {
            this.onVisionAction(vAct);
          } else if (vAct === 'scan' || vAct === 'snap') {
            this.onVisionScan(vAct);
          } else {
            this.onAction(`vision_${vAct}`);
          }
        });
      }
    }

    // Keep the ride tile focusable so its availability hint is accessible.
    const btnRide = this.container.querySelector('#dockBtnRide');
    btnRide?.addEventListener('click', (event) => {
      event.stopPropagation();
      if (btnRide.getAttribute('aria-disabled') !== 'true') this.onAction('ride');
    });

    const btnSig = this.container.querySelector('#dockQuickSignature');
    if (btnSig) {
      btnSig.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.onAction('signature');
      });
    }

    const btnPin = this.container.querySelector('#dockQuickPin');
    if (btnPin) {
      btnPin.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.isPinned = !this.isPinned;
        this.render();
        this.onAction('pin');
      });
    }

    const btnSnooze = this.container.querySelector('#dockQuickSnooze');
    if (btnSnooze) {
      btnSnooze.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.isSnoozed = !this.isSnoozed;
        this.onAction('snooze');
      });
    }

    const btnSize = this.container.querySelector('#dockQuickSize');
    if (btnSize) {
      btnSize.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.sizePresetIdx = (this.sizePresetIdx + 1) % SHELL_SIZE_PRESETS.length;
        const nextPreset = SHELL_SIZE_PRESETS[this.sizePresetIdx];
        this.currentScale = nextPreset.scale;
        this.render();
        const refreshed = this.container.querySelector('#dockQuickSize');
        if (refreshed) this._showFloatingTip(refreshed);
        if (this.onScalePresetChange) {
          this.onScalePresetChange(nextPreset.scale, nextPreset);
        } else {
          this.onAction('size', nextPreset);
        }
      });
    }

    const btnLighting = this.container.querySelector('#dockQuickLighting');
    if (btnLighting) {
      btnLighting.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.isLightingEnabled = !this.isLightingEnabled;
        this.render();
        const refreshed = this.container.querySelector('#dockQuickLighting');
        if (refreshed) this._showFloatingTip(refreshed);
        this.onAction('lighting');
      });
    }

    const btnTheme = this.container.querySelector('#dockQuickTheme');
    if (btnTheme) {
      btnTheme.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.onAction('theme');
      });
    }

    const btnTreat = this.container.querySelector('#dockQuickTreat');
    if (btnTreat) {
      btnTreat.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        const currentTreat = TREAT_CYCLE_ITEMS[this.treatIdx % TREAT_CYCLE_ITEMS.length];
        this.treatIdx = (this.treatIdx + 1) % TREAT_CYCLE_ITEMS.length;
        this.onSpawnItem(currentTreat.spawnType);
        this.render();
        const refreshed = this.container.querySelector('#dockQuickTreat');
        if (refreshed) this._showFloatingTip(refreshed);
      });

      btnTreat.addEventListener('wheel', (e) => {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        const dir = (e && e.deltaY < 0) ? -1 : 1;
        this.treatIdx = (this.treatIdx + dir + TREAT_CYCLE_ITEMS.length) % TREAT_CYCLE_ITEMS.length;
        this.render();
        const refreshed = this.container.querySelector('#dockQuickTreat');
        if (refreshed) this._showFloatingTip(refreshed);
      }, { passive: false });
    }

    const btnDismiss = this.container.querySelector('#dockBtnDismiss');
    if (btnDismiss) {
      btnDismiss.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.onDismiss();
      });
    }
  }

  setFps(fps) {
    if (fps === 24) {
      this.isClean24Fps = true;
      if (this.isVisible && this.container) this.render();
      return;
    }
    const idx = this.fpsList.indexOf(fps);
    if (idx !== -1) {
      this.isClean24Fps = false;
      this.fpsIdx = idx;
      if (this.isVisible && this.container) this.render();
    }
  }

  setCadence(cadence) {
    let idx = this.cadenceList.indexOf(cadence);
    if (idx === -1 && cadence === 'Balanced') idx = this.cadenceList.indexOf('Bal');
    if (idx !== -1) this.cadenceIdx = idx;
  }

  setPace(pace) {
    const idx = this.paceList.indexOf(Number(pace));
    if (idx !== -1) {
      this.paceIdx = idx;
      this.isZenMode = (idx === 0);
    }
  }

  setLightingEnabled(enabled) {
    this.isLightingEnabled = Boolean(enabled);
    if (this.isVisible) this.render();
  }

  show(modeOrExpand = false) {
    clearTimeout(this._drawerTimer);
    this._dismissedMode = null;
    this.isVisible = true;
    if (modeOrExpand === 'vision' || modeOrExpand === 'controls') {
      this.expandedMode = modeOrExpand;
    } else if (modeOrExpand === true) {
      this.expandedMode = 'controls';
    } else {
      this.expandedMode = null;
    }
    this.isExpanded = Boolean(this.expandedMode);

    if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
      const cards = document.querySelectorAll('.shimeji-hover-card.visible');
      if (cards && cards.length) {
        for (let i = 0; i < cards.length; i++) {
          if (cards[i].classList && typeof cards[i].classList.remove === 'function') {
            cards[i].classList.remove('visible');
          }
        }
      }
    }

    this.render();
    const el = this._getWingEl();
    if (el) {
      el.style.display = 'flex';
      if (el.classList) {
        el.classList.remove('hidden');
        el.classList.add('visible');
        el.classList.toggle('expanded', this.isExpanded);
        el.classList.toggle('collapsed', !this.isExpanded);
      }
    }
    if (this.onVisibilityChange) this.onVisibilityChange(true);
  }

  hide() {
    clearTimeout(this._drawerTimer);
    this._dismissedMode = null;
    const wasVisible = this.isVisible;
    this.isVisible = false;
    this.expandedMode = null;
    this.isExpanded = false;
    const el = this._getWingEl();
    if (el) {
      el.style.display = 'none';
      if (el.classList) {
        el.classList.add('hidden');
        el.classList.remove('visible');
        el.classList.remove('expanded');
        el.classList.add('collapsed');
      }
    } else {
      this.render();
    }
    if (wasVisible && this.onVisibilityChange) {
      this.onVisibilityChange(false);
    }
  }

  toggle(modeOrExpand = false) {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show(modeOrExpand);
    }
    return this.isVisible;
  }
}

if (typeof window !== 'undefined') {
  window.ActionDockWingComponent = ActionDockWingComponent;
  window.SHELL_SIZE_PRESETS = SHELL_SIZE_PRESETS;
  window.CANONICAL_SIZE_PRESETS = SHELL_SIZE_PRESETS;
}

if (typeof module !== 'undefined') {
  module.exports = {
    ActionDockWingComponent,
    SHELL_SIZE_PRESETS,
    CANONICAL_SIZE_PRESETS: SHELL_SIZE_PRESETS,
    TREAT_CYCLE_ITEMS
  };
}
