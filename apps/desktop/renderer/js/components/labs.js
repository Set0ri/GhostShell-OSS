const LabsLibrary = typeof ShellLibrary !== 'undefined' ? ShellLibrary
  : (typeof require === 'function' ? require('../shell_library.js') : null);
const LabsScenes = typeof PreviewScenes !== 'undefined' ? PreviewScenes : require('./panel_controls.js').PreviewScenes;
const LABS_IDLE = 'Stand';

/**
 * The Labs preview runs only while visible. Other sections share the active
 * shell and keep their filters and controls mounted across category changes.
 */

const _LabsHudIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _labsIcon(name, size = 15, extraClass = '') {
  if (_LabsHudIcons && typeof _LabsHudIcons.renderHudIcon === 'function') {
    return _LabsHudIcons.renderHudIcon(name, size, extraClass);
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

const _LabsGovernorMod = (typeof window !== 'undefined' && window.ResourceGovernorLib)
  ? window.ResourceGovernorLib
  : (typeof ResourcePriorityGovernor !== 'undefined'
    ? { ResourcePriorityGovernor }
    : (typeof require !== 'undefined' ? require('../core/resource_governor.js') : null));

const _LabsPermMod = (typeof window !== 'undefined' && window.PermissionGateLib)
  ? window.PermissionGateLib
  : (typeof PermissionGate !== 'undefined'
    ? { PermissionGate, PermissionState: (typeof PermissionState !== 'undefined' ? PermissionState : null) }
    : (typeof require !== 'undefined' ? require('../sensory/permission_gate.js') : null));

const _LabsSensoryMod = (typeof window !== 'undefined' && window.SensoryModalityLib)
  ? window.SensoryModalityLib
  : (typeof SensoryModalityRegistry !== 'undefined'
    ? { SensoryModalityRegistry }
    : (typeof require !== 'undefined' ? require('../sensory/sensory_modality_registry.js') : null));

const _LabsConsciousnessMod = (typeof window !== 'undefined' && window.ConsciousnessStreamLib)
  ? window.ConsciousnessStreamLib
  : (typeof WorldBlackboard !== 'undefined'
    ? { WorldBlackboard }
    : (typeof require !== 'undefined' ? require('../core/consciousness_stream.js') : null));

const _LabsWorldAiMod = (typeof window !== 'undefined' && window.WorldAiDirectorLib)
  ? window.WorldAiDirectorLib
  : (typeof WorldAiDirector !== 'undefined'
    ? { WorldAiDirector }
    : (typeof require !== 'undefined' ? require('../world/world_ai_director.js') : null));

class LabsComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined') ? document.getElementById('labsContainer') : null;
    this.activeCategory = 'preview';
    this.behaviorSearchQuery = '';
    this.physicsFps = 24;
    this.activeMode = 'Clean';
    this.showDevHud = false;
    this.isDocked = false;
    this.lightingEnabled = true;
    this.activeBehavior = LABS_IDLE;
    this.activeQaBehavior = LABS_IDLE;
    this.activeQaGroup = 'poses';
    this.qaSearch = '';
    this.qaView = 'live';
    this.qaScene = null;
    this.qaHoldMode = true;
    this.qaSyncOverlay = true;
    this.qaAutoRunning = false;
    this.qaEngine = null;
    this._qaEngineShellId = null;
    this._qaRafId = null;
    this._qaAutoTimer = null;
    this._qaLastTickMs = 0;
    this._qaLastActorSrc = '';
    this._qaLastBaseSrc = '';
    this.contactSurface = 'Floor';
    this.coords = { x: 840, y: 720 };
    this.streamOutput = null;
    this.toolOutput = null;
    this.toolCycleIndex = 0;
    this.isStreaming = false;
    this.engineTelemetry = null;

    this.drives = {
      energy: 0.82,
      curiosity: 0.64,
      social: 0.48,
      playfulness: 0.57
    };
    this.boltzmannTau = 0.65;
    this.logFilter = 'all';
    this.eventLog = [];

    this.modes = {
      Clean: { targetFps: 24, emoji: '✨', icon: 'sparkles', frameBudget: 41.7, overhead: 1.4, cpu: 0.9, power: 'ULTRA-LOW', powerColor: '#10B981' },
      Eco: { targetFps: 30, emoji: '🍃', icon: 'wind', frameBudget: 33.3, overhead: 1.8, cpu: 1.2, power: 'LOW', powerColor: '#34A853' },
      Balanced: { targetFps: 60, emoji: '⚖️', icon: 'gauge', frameBudget: 16.6, overhead: 3.2, cpu: 2.5, power: 'LOW', powerColor: '#34A853' },
      Turbo: { targetFps: 90, emoji: '🚀', icon: 'deploy', frameBudget: 11.1, overhead: 4.8, cpu: 4.6, power: 'BALANCED', powerColor: '#FBBC04' },
      Ultra: { targetFps: 120, emoji: '⚡', icon: 'zap', frameBudget: 8.3, overhead: 6.2, cpu: 7.4, power: 'HIGH', powerColor: '#EA4335' }
    };

    this.worldBlackboard = (_LabsConsciousnessMod && _LabsConsciousnessMod.WorldBlackboard)
      ? new _LabsConsciousnessMod.WorldBlackboard({ eventCapacity: 64 })
      : null;
    this.resourceGovernor = (_LabsGovernorMod && _LabsGovernorMod.ResourcePriorityGovernor)
      ? new _LabsGovernorMod.ResourcePriorityGovernor({ profileId: 'CLEAN' })
      : null;
    this.permissionGate = (_LabsPermMod && _LabsPermMod.PermissionGate)
      ? new _LabsPermMod.PermissionGate()
      : null;
    this.sensoryRegistry = (_LabsSensoryMod && _LabsSensoryMod.SensoryModalityRegistry)
      ? new _LabsSensoryMod.SensoryModalityRegistry({
        permissionGate: this.permissionGate,
        governor: this.resourceGovernor,
        worldBlackboard: this.worldBlackboard,
        captureScreenFn: async (opts) => {
          if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.captureScreenThumbnail === 'function') {
            const res = await window.ghostShellApi.captureScreenThumbnail(opts);
            if (res && typeof res === 'object') {
              if (res.success === false && res.errorCode) {
                const capErr = new Error(res.error || `Capture blocked (${res.errorCode})`);
                capErr.code = res.errorCode;
                throw capErr;
              }
              return typeof res.data === 'string' ? res.data : null;
            }
            return typeof res === 'string' ? res : null;
          }
          return null;
        }
      })
      : null;
    this.worldAiDirector = (_LabsWorldAiMod && _LabsWorldAiMod.WorldAiDirector)
      ? new _LabsWorldAiMod.WorldAiDirector({
        worldBlackboard: this.worldBlackboard,
        governor: this.resourceGovernor
      })
      : null;

    this.locomotion = ["Stand", "Walk", "Run", "Dash", "Creep"];
    this.resting = ["Sit", "SitAndLookUp", "SitAndLookAtMouse", "SitAndSpinHeadAction", "SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs", "Sprawl"];
    this.acrobatics = ["GrabCeiling", "ClimbCeiling", "GrabWall", "ClimbWall", "Jumping", "Falling", "Bouncing", "Tripping"];
    this.interactive = ["Pinched", "Resisting", "FallWithIe", "WalkWithIe", "RunWithIe", "ThrowIe"];
    this.composed = ["PullUpShimeji", "SplitIntoTwo", "HoldOntoWall", "ClimbAlongWall", "ClimbAlongCeiling", "SitWhileDanglingLegs", "ChaseMouse", "SitAndSpinHead", "FallFromWall", "FallFromCeiling"];
  }

  _appendLog(type, text) {
    const stamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.eventLog.unshift({ time: stamp, type, text });
    if (this.eventLog.length > 24) this.eventLog.length = 24;
    this._updateLogRows();
  }

  _computeBoltzmannProbabilities() {
    const d = this.drives;
    const tau = Math.max(0.15, Number(this.boltzmannTau) || 0.65);
    const utilities = [
      { action: 'Walk', u: 0.45 * d.energy + 0.55 * d.curiosity },
      { action: 'SitAndDangleLegs', u: 0.85 * (1 - d.energy) + 0.25 * (1 - d.curiosity) },
      { action: 'ClimbWall', u: 0.50 * d.energy + 0.50 * d.playfulness },
      { action: 'Jumping', u: 0.65 * d.playfulness + 0.35 * d.energy },
      { action: 'SitAndLookAtMouse', u: 0.70 * d.social + 0.30 * d.curiosity }
    ];
    const exps = utilities.map(item => Math.exp(item.u / tau));
    const sumExp = exps.reduce((acc, v) => acc + v, 0) || 1;
    return utilities.map((item, idx) => ({
      action: item.action,
      prob: exps[idx] / sumExp
    }));
  }

  _isLightingActive() {
    if (this.app && this.app.lightingEnabled !== undefined) {
      return this.app.lightingEnabled !== false;
    }
    if (this.app && this.app.settings && this.app.settings.settings && this.app.settings.settings.lighting_enabled !== undefined) {
      return this.app.settings.settings.lighting_enabled !== false;
    }
    return this.lightingEnabled !== false;
  }

  setLightingEnabled(enabled, propagate = true) {
    const isLit = Boolean(enabled);
    this.lightingEnabled = isLit;

    if (propagate) {
      if (this.app && typeof this.app.setLightingEnabled === 'function') {
        this.app.setLightingEnabled(isLit);
      } else if (typeof window !== 'undefined' && window.ghostShellApi) {
        if (typeof window.ghostShellApi.saveSettings === 'function') {
          window.ghostShellApi.saveSettings({ lighting_enabled: isLit });
        }
        if (typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'lighting-updated', lighting_enabled: isLit });
        }
      }
    }

    if (this.container && this.container.innerHTML) {
      const chk = (typeof this.container.querySelector === 'function')
        ? this.container.querySelector('#chkLabsLighting')
        : (typeof document !== 'undefined' ? document.getElementById('chkLabsLighting') : null);
      if (chk && chk.checked !== isLit) {
        chk.checked = isLit;
      }
      const quickBtn = (typeof this.container.querySelector === 'function')
        ? this.container.querySelector('#btnLabsQuickLighting')
        : (typeof document !== 'undefined' ? document.getElementById('btnLabsQuickLighting') : null);
      if (quickBtn) {
        quickBtn.classList.toggle('active', isLit);
        quickBtn.classList.toggle('off', !isLit);
        quickBtn.setAttribute?.('aria-pressed', String(isLit));
        quickBtn.innerHTML = `${_labsIcon(isLit ? 'sparkles' : 'moonStar', 13)} <span>Lighting</span>`;
      }
    }
  }

  setCategoryFilter(category) {
    this.activeCategory = category || 'all';
    const container = this.container || (typeof document !== 'undefined' ? document.getElementById('labsContainer') : null);
    if (!container || typeof container.querySelectorAll !== 'function') return;

    container.querySelectorAll('.labs-category-pill').forEach(pill => {
      const pillCat = pill.getAttribute('data-labs-category-pill');
      pill.classList.toggle('active', pillCat === this.activeCategory);
      pill.setAttribute?.('aria-pressed', String(pillCat === this.activeCategory));
    });

    container.querySelectorAll('.labs-section-card').forEach(card => {
      const cardCat = card.getAttribute('data-labs-category') || 'all';
      const cats = cardCat.split(' ');
      if (this.activeCategory === 'all' || cats.includes(this.activeCategory) || cats.includes('all')) {
        card.style.display = 'flex';
        card.classList.remove('labs-card-hidden');
      } else {
        card.style.display = 'none';
        card.classList.add('labs-card-hidden');
      }
    });
    this.syncPreviewVisibility();
  }

  _releasePackPreview() {
    if (!this._heldPackShellId) return;
    if (typeof window !== 'undefined') {
      window.ghostShellApi?.triggerAction?.(this._heldPackShellId, 'Stand', { qaHold: false, endPackPreview: true });
    }
    this._heldPackShellId = null;
  }

  syncPreviewVisibility() {
    const visible = (!this.app?.currentTab || this.app.currentTab === 'tab-labs') &&
      (this.activeCategory === 'preview' || this.activeCategory === 'all');
    if (visible) {
      if (this._qaRafId === null) this._startQaLoop();
    } else {
      this._cleanupQaLoop();
      this._releasePackPreview();
      if (this.qaAutoRunning) this.stopQaAutoRun();
    }
  }

  spawnLabItem(itemType) {
    this._appendLog('tools', `Drop requested for ${itemType}.`);
    if (this.app?.settings?.spawnDesktopItem) return this.app.settings.spawnDesktopItem(itemType);
    const api = globalThis.window?.ghostShellApi;
    if (api?.spawnItem) return api.spawnItem(itemType);
    api?.notifyOverlay?.({ type: 'spawn-item', itemType });
  }

  /* ========================================================================
     PURE SINGLE-COLUMN LABS SECTION BUILDERS
     ======================================================================== */

  _renderPageHeaderAndNav(curModeData, isLightingOn) {
    const categories = [
      { id: 'preview', icon: 'play', label: 'Preview' },
      { id: 'bench', icon: 'commandLine', label: 'Actions' },
      { id: 'simulators', icon: 'cpu', label: 'Simulators' },
      { id: 'spatial', icon: 'wind', label: 'Physics' },
      { id: 'governor', icon: 'gauge', label: 'Performance' },
      { id: 'telemetry', icon: 'activity', label: 'Telemetry' }
    ];

    return `
      <div class="labs-header-row">
        <h1 class="labs-main-title">Labs</h1>
        <div class="labs-header-actions">
          <button type="button" class="loom-launch" id="btnCreateShell" aria-haspopup="dialog">
            ${_labsIcon('plus', 15)} Create shell
          </button>
          <button type="button" class="settings-quick-lighting-pill" aria-pressed="${isLightingOn}" id="btnLabsQuickLighting" title="Change lighting for all companions and clear individual overrides">
            ${_labsIcon(isLightingOn ? 'sparkles' : 'moonStar', 13)} <span>Lighting</span>
          </button>
          <button type="button" title="Change performance profile" class="power-tier-pill" style="color: ${curModeData.powerColor}; background: ${curModeData.powerColor}22;" id="labsPowerTier">
            ${_labsIcon('zap', 13)} <span>${curModeData.targetFps} fps</span>
          </button>
          <button type="button" aria-pressed="${this.showDevHud}" class="dev-hud-chip ${this.showDevHud ? 'active' : ''}" id="toggleDevHud" title="Show guides, sprite filenames and motion data in the preview">
            <span class="dev-hud-dot"></span> Preview guides
          </button>
        </div>
      </div>

      <div class="labs-category-filter-bar" role="group" aria-label="Labs sections">
        ${categories.map(cat => `
          <button type="button" class="labs-category-pill ${this.activeCategory === cat.id ? 'active' : ''}" data-labs-category-pill="${cat.id}">
            ${_labsIcon(cat.icon, 15)} <span>${cat.label}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  _renderGovernorAndBudgetSection(curModeData, utilization) {
    return `
      <section class="labs-section-card single-col-card" data-labs-category="governor">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 02 • GOVERNOR &amp; BUDGET</span>
            <span class="section-head-title" title="Performance Governor &amp; Frame Budget">Performance</span>
          </div>
          <span class="section-meta-pill">${this.activeMode} · ${curModeData.targetFps} fps</span>
        </div>

        <div class="perf-selector-box">
          <div class="labs-section-label">Power profile</div>
          <div class="mode-chips-row">
            ${Object.keys(this.modes).map(modeKey => {
              const m = this.modes[modeKey];
              const isSel = modeKey === this.activeMode;
              return `
                <button type="button" class="mode-chip ${isSel ? 'active' : ''}" id="labsMode${modeKey}" aria-pressed="${isSel}" data-mode="${modeKey}">
                  <span class="mode-chip-title">${_labsIcon(m.icon || 'sparkles', 13)} ${modeKey}</span>
                  <span class="mode-chip-fps">${m.targetFps} FPS</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="budget-gauge-card">
          <div class="budget-gauge-top">
            <span class="budget-card-title">Frame budget</span>
            <span class="budget-card-metric" id="budgetCardMetric">
              ${curModeData.overhead.toFixed(1)} ms / ${curModeData.frameBudget.toFixed(1)} ms (${utilization}%)
            </span>
          </div>
          <div class="budget-progress-track">
            <div class="budget-progress-bar" id="budgetProgressBar" style="width: ${utilization}%;"></div>
          </div>
          <div class="budget-gauge-footer">
            <span class="budget-status-text">Estimated load</span>
            <span class="budget-cpu-text">+${curModeData.cpu.toFixed(1)}% CPU Overhead</span>
          </div>
        </div>

        ${this._renderSensoryModalitiesGovernorBlock()}
      </section>
    `;
  }

  get permissionLabels() {
    return {
      IMPLICIT_USER_INTENT: 'On request',
      UNASKED: 'Ask first',
      SESSION_ONLY: 'This session',
      GRANTED: 'Allow',
      DENIED: 'Block'
    };
  }

  _renderSensoryModalitiesGovernorBlock() {
    const permissionLabels = this.permissionLabels;
    const modalities = (this.sensoryRegistry && typeof this.sensoryRegistry.listModalities === 'function')
      ? this.sensoryRegistry.listModalities()
      : [];
    const shieldPaused = Boolean(this.permissionGate && this.permissionGate.privacyShieldPaused);
    return `
      <div class="sensory-governor-panel" id="sensoryGovernorPanel">
        <div class="sensory-governor-header">
          <div class="sensory-governor-titles">
            <span class="labs-section-label">Input channels</span>
            <span class="sensory-governor-sub">Choose when each input is allowed. Hover or focus to set priority.</span>
          </div>
          <button type="button" class="privacy-shutter-pill ${shieldPaused ? 'paused' : 'active'}" id="btnPrivacyShutter" aria-pressed="${shieldPaused}" title="Pause or resume screen capture across all channels">
            ${_labsIcon(shieldPaused ? 'shieldOff' : 'shieldCheck', 14)}
            <span>${shieldPaused ? 'Resume capture' : 'Pause capture'}</span>
          </button>
        </div>

        <div role="status" id="labsPermissionStatus" hidden></div>
        <div class="modality-cards-grid single-col-stack">
          ${modalities.map((mod) => {
            const paused = shieldPaused && mod.id !== 'attachment';
            const blocked = mod.permission === 'DENIED';
            const isOn = mod.enabled && !paused && !blocked;
            const permissions = Object.keys(permissionLabels).filter(key =>
              key !== 'IMPLICIT_USER_INTENT' || ['attachment', 'screenshot'].includes(mod.id));
            const estMs = mod.costProfile ? Number(mod.costProfile.estFrameMs || 0).toFixed(1) : '0.4';
            const estCpu = mod.costProfile ? Number(mod.costProfile.estCpuPct || 0).toFixed(1) : '0.3';
            return `
              <div class="modality-glass-card ${isOn ? 'enabled' : 'disabled'}" data-modality-card="${mod.id}">
                <div class="modality-card-top">
                  <div class="modality-card-identity">
                    <span class="modality-icon-wrap">${_labsIcon(mod.icon || 'eye', 15)}</span>
                    <span class="modality-card-name">${mod.displayName}</span>
                  </div>
                  <div class="modality-card-controls">
                    <select id="labsPermission-${mod.id}" class="modality-perm-pill"
                      data-modality-perm="${mod.id}" aria-label="${mod.displayName} access">
                      ${permissions.map(key => `<option value="${key}" ${mod.permission === key ? 'selected' : ''}
                        ${paused && ['GRANTED', 'SESSION_ONLY'].includes(key) ? 'disabled' : ''}>${permissionLabels[key]}</option>`).join('')}
                    </select>
                    <input type="checkbox" class="styled-checkbox modality-toggle-chk" id="labsChannel-${mod.id}"
                      data-modality-toggle="${mod.id}" aria-label="Toggle ${mod.displayName}"
                      ${isOn ? 'checked' : ''} ${paused || blocked ? 'disabled' : ''} />
                  </div>
                </div>
                <div class="modality-hover-meta">
                  <span class="modality-meta-badge">Priority ${mod.priority}</span>
                  <span class="modality-meta-badge quality-${String(mod.qualityLevel || 'FULL').toLowerCase()}">${mod.qualityLevel || 'FULL'}</span>
                  <span class="modality-meta-cost">+${estMs}ms · +${estCpu}% CPU</span>
                  <input type="range" min="10" max="100" step="5" value="${mod.priority}" id="labsPriority-${mod.id}" class="modality-priority-slider" data-modality-priority="${mod.id}" aria-label="${mod.displayName} priority" title="Adjust resource priority (${mod.priority})" />
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  _renderTelemetrySection() {
    const probs = this._computeBoltzmannProbabilities();
    const driveRows = [
      { key: 'energy', label: 'Energy', val: this.drives.energy, color: '#10B981' },
      { key: 'curiosity', label: 'Curiosity', val: this.drives.curiosity, color: '#6366F1' },
      { key: 'social', label: 'Social Drive', val: this.drives.social, color: '#EC4899' },
      { key: 'playfulness', label: 'Playfulness', val: this.drives.playfulness, color: '#F59E0B' }
    ];

    return `
      <section class="labs-section-card telemetry-diagnostics-box single-col-card" data-labs-category="telemetry">
        <div class="telemetry-header-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 01 • LIVE TELEMETRY &amp; INTERNAL DRIVES</span>
            <span class="section-head-title">State and behavior</span>
          </div>
          <span class="sync-status-badge" id="labsTelemetrySource">${this.engineTelemetry ? 'Engine' : 'Preview'}</span>
        </div>

        <div class="labs-subcard single-col-stack">
          <div class="settings-label-split">
            <span class="labs-section-label" title="Internal Homeostatic Drives">Drives</span>
            <span class="settings-label-meta">Adjust to see how actions change.</span>
          </div>
          ${driveRows.map(dr => `
            <div class="labs-drive-row">
              <div class="labs-drive-header">
                <span class="labs-drive-name">${dr.label}</span>
                <span class="labs-drive-val" id="labsDriveVal_${dr.key}">${Math.round(dr.val * 100)}%</span>
              </div>
              <input type="range" class="styled-range" min="0" max="100" value="${Math.round(dr.val * 100)}" aria-label="${dr.label}" data-labs-drive="${dr.key}" />
            </div>
          `).join('')}
        </div>

        <div class="labs-subcard single-col-stack">
          <div class="settings-label-split">
            <span class="labs-section-label" title="Boltzmann Action Policy Sampler">Action probabilities</span>
            <button type="button" class="ghost-pill-btn" id="btnSampleBoltzmann">${_labsIcon('sparkles', 14)} Sample action</button>
          </div>
          <div class="labs-drive-row">
            <div class="labs-drive-header">
              <span>Exploration temperature (τ)</span>
              <span class="labs-drive-val" id="labsTauVal">${this.boltzmannTau.toFixed(2)}</span>
            </div>
            <input type="range" class="styled-range" aria-label="Exploration temperature" id="labsBoltzmannTauSlider" min="15" max="150" step="5" value="${Math.round(this.boltzmannTau * 100)}" />
          </div>
          <div class="boltzmann-bars-stack" id="boltzmannBarsStack">
            ${probs.map(p => `
              <div class="boltzmann-prob-row">
                <span class="boltzmann-act-name">${p.action.replace(/([a-z])([A-Z])/g, '$1 $2')}</span>
                <div class="boltzmann-bar-track">
                  <div class="boltzmann-bar-fill" style="width: ${Math.round(p.prob * 100)}%;"></div>
                </div>
                <span class="boltzmann-act-pct">${Math.round(p.prob * 100)}%</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="telemetry-stat-list single-col-stack">
          <div class="telemetry-stat-row">
            <span class="stat-card-title">Coordinates</span>
            <span class="stat-card-value" id="telemCoords">X: ${this.coords.x} | Y: ${this.coords.y}</span>
          </div>
          <div class="telemetry-stat-row">
            <span class="stat-card-title">Contact surface</span>
            <span class="stat-card-value" id="telemSurface">${this.contactSurface}</span>
          </div>
          <div class="telemetry-stat-row">
            <span class="stat-card-title">Active behavior</span>
            <span class="stat-card-value" id="telemBehavior">${this.activeBehavior}</span>
          </div>
          <div class="telemetry-stat-row">
            <span class="stat-card-title">Physics loop</span>
            <span class="stat-card-value" id="telemLoop">${this.physicsFps} Hz</span>
          </div>
        </div>

        <details class="panel-disclosure" id="labsEngineDetails">
          <summary>Engine details ${_labsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          ${this._renderConsciousnessAndWorldTelemetryRow()}
        </details>
      </section>
    `;
  }

  _renderConsciousnessAndWorldTelemetryRow() {
    const hb = this.engineTelemetry && this.engineTelemetry.heartbeat ? this.engineTelemetry.heartbeat : null;
    const kinHz = (hb && hb.strata && hb.strata.KINEMATICS) ? hb.strata.KINEMATICS.effectiveHz : this.physicsFps;
    const dormantTag = (hb && hb.isDormant) ? 'Dormant 12Hz' : 'Active 4-Strata';
    const cs = this.engineTelemetry && this.engineTelemetry.consciousness ? this.engineTelemetry.consciousness : null;
    const moodText = cs ? cs.moodDescriptor : 'Focused & Calm';
    const drivesSummary = cs && cs.drives
      ? `E:${Math.round(cs.drives.energy * 100)}% • C:${Math.round(cs.drives.curiosity * 100)}% • P:${Math.round(cs.drives.playfulness * 100)}%`
      : `E:${Math.round(this.drives.energy * 100)}% • C:${Math.round(this.drives.curiosity * 100)}% • P:${Math.round(this.drives.playfulness * 100)}%`;
    const worldSnap = (this.engineTelemetry && this.engineTelemetry.worldAi)
      ? this.engineTelemetry.worldAi
      : (this.worldAiDirector ? this.worldAiDirector.getSnapshot() : { phase: 'AMBIENT_WANDER', flowStateScore: 0.25, excitement: 0.3 });

    return `
      <div class="telemetry-engine-row single-col-stack" id="telemEngineRow">
        <details><summary>Physical behavior</summary><div id="physicalTrace" style="white-space:pre-line;overflow-wrap:anywhere">Deploy a shell to see its next decision.</div></details>
        <div class="telemetry-stat-row engine-pulse-card">
          <span class="stat-card-title">${_labsIcon('cpu', 12)} Heartbeat Clock (${dormantTag})</span>
          <span class="stat-card-value" id="telemHeartbeatStrata">${kinHz}Hz • 4Hz • 1Hz • 0.2Hz</span>
        </div>
        <div class="telemetry-stat-row engine-pulse-card">
          <span class="stat-card-title">${_labsIcon('activity', 12)} Consciousness Stream (<span id="telemConsciousnessDrives">${drivesSummary}</span>)</span>
          <span class="stat-card-value" id="telemConsciousnessMood">${moodText}</span>
        </div>
        <div class="telemetry-stat-row engine-pulse-card">
          <span class="stat-card-title">${_labsIcon('globe', 12)} World AI Director (<span id="telemWorldMetrics">Flow ${Math.round((worldSnap.flowStateScore || 0) * 100)}% • Excitement ${Math.round((worldSnap.excitement || 0) * 100)}%</span>)</span>
          <span class="stat-card-value" id="telemWorldPhase">${worldSnap.phase}</span>
        </div>
      </div>
    `;
  }

  _renderSpatialLightingAndItemsSection(isLightingOn) {
    return `
      <section class="labs-section-card desktop-config-card single-col-card" data-labs-category="spatial">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 03 • SPATIAL, LIGHTING &amp; FORAGING</span>
            <span class="section-head-title">Movement and lighting</span>
          </div>
        </div>

        <div class="settings-highlight-toggle-card">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Ambient lighting</span>
              <span class="settings-switch-sub">Show a soft glow and a shadow beneath the shell</span>
            </div>
            <input type="checkbox" class="styled-checkbox" aria-label="Ambient light and contact shadows" id="chkLabsLighting" ${isLightingOn ? 'checked' : ''} />
          </div>
        </div>

        <div class="labs-subsection-label">Movement</div>
        <div class="segmented-pills-row">
          <button type="button" class="config-toggle-pill ${!this.isDocked ? 'active' : ''}" id="btnAutoPhysics" aria-pressed="${!this.isDocked}">
            Free roaming
          </button>
          <button type="button" class="config-toggle-pill ${this.isDocked ? 'active' : ''}" id="btnDockedPlace" aria-pressed="${this.isDocked}">
            Pinned
          </button>
        </div>

        <div class="labs-subsection-label">Physics refresh rate</div>
        <div class="freq-chips-row">
          ${[
            { fps: 24, sub: 'Clean' },
            { fps: 30, sub: 'Eco' },
            { fps: 60, sub: 'Balanced' },
            { fps: 90, sub: 'Turbo' },
            { fps: 120, sub: 'Ultra' }
          ].map(item => `
            <button type="button" id="labsFps${item.fps}" class="freq-chip ${this.modes[this.activeMode].targetFps === item.fps ? 'active' : ''}" aria-pressed="${this.modes[this.activeMode].targetFps === item.fps}" data-fps="${item.fps}">
              <span class="freq-val">${item.fps}Hz</span>
              <span class="freq-sub">${item.sub}</span>
            </button>
          `).join('')}
        </div>

        <div class="labs-subsection-label">Test item drops</div>
        <div class="settings-segmented-row">
          <button type="button" class="settings-item-drop-btn" id="btnLabsSpawnCoin" data-labs-spawn-item="coin">
            ${_labsIcon('coin', 14)} <span>Coin</span>
          </button>
          <button type="button" class="settings-item-drop-btn" id="btnLabsSpawnMeat" data-labs-spawn-item="meat">
            ${_labsIcon('meat', 14)} <span>Meat</span>
          </button>
          <button type="button" class="settings-item-drop-btn" id="btnLabsSpawnFood" data-labs-spawn-item="food">
            ${_labsIcon('snack', 14)} <span>Treat</span>
          </button>
        </div>
      </section>
    `;
  }

  _renderSimulatorsSection() {
    return `
      <section class="labs-section-card simulators-box single-col-card" data-labs-category="simulators">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 04 • COGNITIVE SIMULATORS</span>
            <span class="section-head-title">Test a response</span>
          </div>
        </div>

        <p class="labs-description">Stream a sample reply here or send a test action to your desktop companion.</p>
        <div class="sim-buttons-row">
          <button type="button" class="sim-action-btn primary" id="btnSimulateStream" ${this.isStreaming ? 'disabled' : ''}>
            ${_labsIcon('waveform', 18)} Preview speech
          </button>
          <button type="button" class="sim-action-btn secondary" id="btnSimulateTool">
            ${_labsIcon('commandLine', 18)} Send test action
          </button>
        </div>

        <div class="sim-output-box" id="simOutputBox" ${this.streamOutput || this.toolOutput ? '' : 'hidden'}>
          <div class="sim-output-header">Simulation output</div>
          <div class="sim-output-stream" id="simStreamText" role="status" ${this.streamOutput ? '' : 'hidden'}>${this.streamOutput || ''}</div>
          <div class="sim-output-tool" id="simToolText" role="status" ${this.toolOutput ? '' : 'hidden'}>${this.toolOutput || ''}</div>
        </div>
      </section>
    `;
  }

  _renderBehaviorBenchSection() {
    return `
      <section class="labs-section-card behavior-test-bench single-col-card" data-labs-category="bench">
        <div class="section-head-row">
          <div class="test-bench-header">
            <span class="section-step-badge">SECTION 05 • KINEMATIC SEQUENCES &amp; LOGS</span>
            <span class="test-bench-title">Run an action</span>
            <span class="test-bench-subtitle">Choose a move for your active companion.</span>
          </div>
          <label class="labs-qa-search">
            ${_labsIcon('search', 14)}
            <input type="search" aria-keyshortcuts="Control+f Meta+f"
            id="labsBehaviorSearchInput"
            aria-label="Find an action" value="${this.behaviorSearchQuery.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"
            placeholder="Search actions" />
          </label>
        </div>

        <div class="panel-empty" id="labsNoActions" role="status" hidden>No matching actions.</div>
        <div class="action-groups">
        ${this._renderBehaviorCategory('Locomotion', this.locomotion, true)}
        ${this._renderBehaviorCategory('Rest & Lounging', this.resting)}
        ${this._renderBehaviorCategory('Acrobatics & Climbs', this.acrobatics, true)}
        ${this._renderBehaviorCategory('Items & Interactions', this.interactive)}
        ${this._renderBehaviorCategory('Sequences', this.composed)}
        </div>

        <div class="labs-subcard single-col-stack" id="labsLiveEventLog">
          <div class="settings-label-split">
            <span class="labs-section-label">Event log</span>
            <div class="labs-log-filter-pills">
              ${['all', 'kinematics', 'drives', 'tools'].map(f => `
                <button type="button" class="ghost-pill-btn ${this.logFilter === f ? 'active' : ''}" aria-pressed="${this.logFilter === f}" data-labs-log-filter="${f}">
                  ${f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              `).join('')}
              <button type="button" class="ghost-pill-btn" id="btnClearLabsLog">Clear</button>
            </div>
          </div>
          <div class="labs-event-log-rows">
            ${this._renderLogRows()}
          </div>
        </div>
      </section>
    `;
  }

  _renderLogRows() {
    const visibleLogs = this.logFilter === 'all'
      ? this.eventLog
      : this.eventLog.filter(entry => entry.type === this.logFilter);

    return visibleLogs.length === 0 ? `<div class="labs-log-empty">${this.logFilter === 'all' ? 'Run an action to see it here.' : 'No events for this filter.'}</div>` : visibleLogs.map(entry => `
              <div class="labs-log-row">
                <span class="labs-log-time">${entry.time}</span>
                <span class="labs-log-tag tag-${entry.type}">${entry.type}</span>
                <span class="labs-log-msg">${String(entry.text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</span>
              </div>
            `).join('');
  }

  _updateLogRows() {
    const rows = this.container?.querySelector?.('.labs-event-log-rows');
    if (rows) rows.innerHTML = this._renderLogRows();
  }

  _renderStripToggle(label, count) {
    return `<button type="button" class="panel-strip-toggle">
      ${_labsIcon('chevronRight', 14, 'strip-chevron')}
      <span class="strip-label">${label}</span>
      <span class="panel-strip-count">${count}</span>
    </button>`;
  }

  _renderBehaviorCategory(title, actions, open = false) {
    const key = title.toLowerCase().replace(/[^a-z]+/g, '-');
    return `
      <div class="behavior-category-block" data-behavior-group="${title}"
        data-strip="actions-${key}" data-label="${title}" ${open ? '' : 'data-closed'}>
        ${this._renderStripToggle(title, actions.length)}
        <div class="behavior-chips-wrap panel-strip-list">
          ${actions.map(action => `
            <button type="button" class="behavior-action-chip ${action === this.activeBehavior ? 'active' : ''}" data-action="${action}" aria-pressed="${action === this.activeBehavior}">
              ${action.replace(/([a-z])([A-Z])/g, '$1 $2')}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  onTabActivated() {
    if (this._needsRender || !this.container?.firstElementChild) this.render();
    else this.syncPreviewVisibility();
  }

  render() {
    if (this.container?.closest?.('.tab-pane:not(.active)')) {
      this._needsRender = true;
      return;
    }
    this._needsRender = false;
    if (!this.container) return;

    const curModeData = this.modes[this.activeMode] || this.modes.Balanced;
    const utilization = Math.min(100, Math.round((curModeData.overhead / curModeData.frameBudget) * 100));
    const isLightingOn = this._isLightingActive();
    this.lightingEnabled = isLightingOn;

    const prevScrollTop = this.container.scrollTop || 0;
    const focused = typeof document !== 'undefined' && document.activeElement;
    const focusId = focused && this.container.contains?.(focused) ? focused.id : '';
    const showEngine = this.container.querySelector?.('#labsEngineDetails')?.open;

    this.container.innerHTML = `
      <div class="labs-scroll-stack">
        ${this._renderPageHeaderAndNav(curModeData, isLightingOn)}
        ${this._renderBehaviorQaBenchSection()}
        ${this._renderTelemetrySection()}
        ${this._renderGovernorAndBudgetSection(curModeData, utilization)}
        ${this._renderSpatialLightingAndItemsSection(isLightingOn)}
        ${this._renderSimulatorsSection()}
        ${this._renderBehaviorBenchSection()}
      </div>
    `;

    if (showEngine) this.container.querySelector('#labsEngineDetails').open = true;
    globalThis.bindPanelControls?.(this.container);
    this._bindEvents();
    this.setCategoryFilter(this.activeCategory);
    if (this.behaviorSearchQuery) this._filterBehaviorChipsDom(this.behaviorSearchQuery);
    if (focusId) this.container.querySelector('#' + focusId)?.focus?.({ preventScroll: true });
    if (prevScrollTop > 0) {
      this.container.scrollTop = prevScrollTop;
    }
  }

  _filterBehaviorChipsDom(query) {
    this.behaviorSearchQuery = query || '';
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;
    const q = this.behaviorSearchQuery.trim().toLowerCase();
    const words = q.split(/\s+/);
    let total = 0;
    this.container.querySelectorAll('[data-behavior-group]').forEach(group => {
      let count = 0;
      group.querySelectorAll('[data-action]').forEach(chip => {
        const text = (group.dataset.behaviorGroup + ' ' + chip.dataset.action).toLowerCase();
        chip.hidden = !words.every(word => text.includes(word));
        if (!chip.hidden) count++;
      });
      group.hidden = !count;
      group.filterStrip?.(q, count);
      total += count;
    });
    const empty = this.container.querySelector?.('#labsNoActions');
    if (empty) empty.hidden = total > 0;
  }

  _refreshBoltzmannDom() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;
    const stack = this.container.querySelector('#boltzmannBarsStack');
    if (!stack) return;
    const probs = this._computeBoltzmannProbabilities();
    stack.querySelectorAll('.boltzmann-prob-row').forEach((row, index) => {
      const value = Math.round(probs[index].prob * 100) + '%';
      row.querySelector('.boltzmann-bar-fill').style.width = value;
      row.querySelector('.boltzmann-act-pct').textContent = value;
    });
  }

  _bindEvents() {
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;
    this._bindQaBenchEvents();

    const byId = (id) => {
      if (this.container && typeof this.container.querySelector === 'function') {
        const el = this.container.querySelector(`#${id}`);
        if (el) return el;
      }
      return (typeof document !== 'undefined' && typeof document.getElementById === 'function')
        ? document.getElementById(id)
        : null;
    };

    byId('btnCreateShell')?.addEventListener('click', () => {
      this.creator ||= new ShellCreator(this.app);
      this.creator.open();
    });
    this.container.querySelectorAll('[data-labs-category-pill]').forEach(pill => {
      pill.addEventListener('click', () => {
        const cat = pill.getAttribute('data-labs-category-pill');
        this.setCategoryFilter(cat);
        this.container?.closest?.('#viewportStack')?.scrollTo({ top: 0 });
      });
    });

    // Homeostatic Drive Sliders & Boltzmann Sampler
    this.container.querySelectorAll('[data-labs-drive]').forEach(slider => {
      slider.addEventListener('input', (e) => {
        const key = slider.getAttribute('data-labs-drive');
        const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10))) / 100;
        this.drives[key] = val;
        const lbl = byId(`labsDriveVal_${key}`);
        if (lbl) lbl.textContent = `${Math.round(val * 100)}%`;
        this._refreshBoltzmannDom();
      });
      slider.addEventListener('change', () => {
        const key = slider.getAttribute('data-labs-drive');
        this._appendLog('drives', `Adjusted ${key} drive to ${Math.round(this.drives[key] * 100)}%.`);
      });
    });

    const tauSlider = byId('labsBoltzmannTauSlider');
    if (tauSlider) {
      tauSlider.addEventListener('input', (e) => {
        this.boltzmannTau = Math.max(0.15, parseInt(e.target.value, 10) / 100);
        const tauLbl = byId('labsTauVal');
        if (tauLbl) tauLbl.textContent = this.boltzmannTau.toFixed(2);
        this._refreshBoltzmannDom();
      });
    }

    const btnSampleBoltzmann = byId('btnSampleBoltzmann');
    if (btnSampleBoltzmann) {
      btnSampleBoltzmann.addEventListener('click', () => {
        const probs = this._computeBoltzmannProbabilities();
        let r = Math.random();
        let chosen = probs[0];
        for (const p of probs) {
          r -= p.prob;
          if (r <= 0) {
            chosen = p;
            break;
          }
        }
        this._appendLog('kinematics', `Boltzmann sampled ${chosen.action} (p=${chosen.prob.toFixed(2)}, τ=${this.boltzmannTau.toFixed(2)}).`);
        this.triggerBehaviorAction(chosen.action);
      });
    }

    // Event log filters
    this.container.querySelectorAll('[data-labs-log-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.logFilter = btn.getAttribute('data-labs-log-filter') || 'all';
        this.container.querySelectorAll('[data-labs-log-filter]').forEach(item => {
          item.classList.toggle('active', item === btn);
          item.setAttribute('aria-pressed', String(item === btn));
        });
        this._updateLogRows();
      });
    });

    const btnClearLog = byId('btnClearLabsLog');
    if (btnClearLog) {
      btnClearLog.addEventListener('click', () => {
        this.eventLog = [];
        this._updateLogRows();
      });
    }

    const btnQuickLight = byId('btnLabsQuickLighting');
    if (btnQuickLight) {
      btnQuickLight.addEventListener('click', () => {
        const next = !this._isLightingActive();
        this.setLightingEnabled(next, true);
      });
    }

    const chkLabsLighting = byId('chkLabsLighting');
    if (chkLabsLighting) {
      chkLabsLighting.addEventListener('change', (e) => {
        this.setLightingEnabled(Boolean(e.target.checked), true);
      });
    }

    this.container.querySelectorAll('.mode-chip[data-mode]').forEach(chip => {
      chip.addEventListener('click', () => {
        const mode = chip.getAttribute('data-mode');
        this.setMode(mode);
      });
    });

    const btnShutter = byId('btnPrivacyShutter');
    if (btnShutter) {
      btnShutter.addEventListener('click', () => {
        const nextPaused = !(this.permissionGate && this.permissionGate.privacyShieldPaused);
        this.setPrivacyShield(nextPaused);
      });
    }

    this.container.querySelectorAll('[data-modality-toggle]').forEach(chk => {
      chk.addEventListener('change', (e) => {
        const modId = chk.getAttribute('data-modality-toggle');
        this.setModalityEnabled(modId, Boolean(e.target.checked));
      });
    });

    this.container.querySelectorAll('[data-modality-perm]').forEach(select => {
      select.addEventListener('change', () => {
        this.setModalityPermission(select.dataset.modalityPerm, select.value);
      });
    });

    this.container.querySelectorAll('[data-modality-priority]').forEach(slider => {
      slider.addEventListener('input', () => {
        slider.parentElement.querySelector('.modality-meta-badge').textContent = 'Priority ' + slider.value;
      });
      slider.addEventListener('change', (e) => {
        const modId = slider.getAttribute('data-modality-priority');
        const prio = parseInt(e.target.value, 10);
        this.setModalityPriority(modId, prio);
      });
    });

    const hudBtn = byId('toggleDevHud');
    if (hudBtn) {
      hudBtn.addEventListener('click', () => {
        this.showDevHud = !this.showDevHud;
        hudBtn.classList.toggle('active', this.showDevHud);
        hudBtn.setAttribute('aria-pressed', String(this.showDevHud));
      });
    }

    byId('btnAutoPhysics')?.addEventListener('click', () => this.app.settings.setDocked(false));
    byId('btnDockedPlace')?.addEventListener('click', () => this.app.settings.setDocked(true));

    this.container.querySelectorAll('.freq-chip[data-fps]').forEach(chip => {
      chip.addEventListener('click', () => {
        const fps = parseInt(chip.getAttribute('data-fps'), 10);
        this.setPhysicsFps(fps);
      });
    });

    this.container.querySelectorAll('[data-labs-spawn-item]').forEach(btn => {
      btn.addEventListener('click', () => {
        const itemType = btn.getAttribute('data-labs-spawn-item');
        this.spawnLabItem(itemType);
      });
    });

    const btnStream = byId('btnSimulateStream');
    if (btnStream) {
      btnStream.addEventListener('click', () => this.simulateStreamingSpeech());
    }

    byId('labsPowerTier')?.addEventListener('click', () => {
      this.container.querySelector('[data-labs-category-pill="governor"]')?.click();
    });

    const btnTool = byId('btnSimulateTool');
    if (btnTool) {
      btnTool.addEventListener('click', () => this.simulateToolCall());
    }

    const searchInput = byId('labsBehaviorSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this._filterBehaviorChipsDom(e.target.value);
      });
    }

    searchInput?.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !searchInput.value) return;
      event.preventDefault();
      searchInput.value = '';
      this._filterBehaviorChipsDom('');
    });

    this.container.querySelectorAll('.behavior-action-chip[data-action]').forEach(chip => {
      chip.addEventListener('click', () => {
        const action = chip.getAttribute('data-action');
        this.triggerBehaviorAction(action);
      });
    });
  }

  // Apply saved preferences without writing them back on startup. Live telemetry
  // may report a different tick rate, so only the target drives the selector.
  syncMotionPreferences({ fps, is_docked }) {
    if (is_docked !== undefined) this.isDocked = Boolean(is_docked);
    const mode = Object.keys(this.modes).find(key => this.modes[key].targetFps === Number(fps));
    if (mode) {
      this.activeMode = mode;
      this.physicsFps = Number(fps);
      this.resourceGovernor?.applyProfile?.(mode.toUpperCase());
    }
    if (this.container) this.render();
  }

  setMode(modeKey) {
    if (this.modes[modeKey]) this.setPhysicsFps(this.modes[modeKey].targetFps);
  }

  setPhysicsFps(fps) {
    this.syncMotionPreferences({ fps });
    const profileId = this.activeMode.toUpperCase();
    const update = { fps, governor_profile: profileId };
    this._appendLog('tools', `Governor profile switched to ${this.activeMode} (${fps} FPS).`);
    const settings = this.app?.settings;
    if (settings?.settings) {
      Object.assign(settings.settings, update);
      settings.render();
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      window.ghostShellApi.saveSettings?.(update);
      window.ghostShellApi.notifyOverlay?.({ type: 'governor-profile-updated', profileId });
      window.ghostShellApi.notifyOverlay?.({ type: 'settings-updated', settings: update });
    }
  }

  async setPrivacyShield(paused) {
    const next = Boolean(paused);
    const api = globalThis.window?.ghostShellApi;
    if (api?.setPrivacyShield) {
      let result;
      try {
        result = await api.setPrivacyShield(next);
      } catch {
        result = null;
      }
      if (!result?.success) {
        this._showAccessError('Could not change capture settings. Try again.');
        return;
      }
    }
    this._appendLog('tools', next ? 'Screen capture paused.' : 'Screen capture resumed.');
    this.permissionGate?.setPrivacyShield(next);
    api?.notifyOverlay?.({ type: 'privacy-shield-updated', paused: next });
    this.app?.settings?.syncCaptureControls?.();
    if (this.container) this.render();
  }

  _showAccessError(message) {
    this._appendLog('tools', message);
    if (this.container) this.render();
    this.app?.settings?.syncCaptureControls?.(message);
    const status = this.container?.querySelector?.('#labsPermissionStatus');
    if (status) {
      status.hidden = false;
      status.textContent = message;
    }
  }

  async _requestPermission(modalityId, state) {
    const api = globalThis.window?.ghostShellApi;
    if (api?.setModalityPermission) {
      let result;
      try {
        result = await api.setModalityPermission(modalityId, state);
      } catch {
        result = { success: false };
      }
      if (!result?.success) {
        this._showAccessError(result?.error || 'Access unchanged. Please try again.');
        return false;
      }
    }
    this.permissionGate.setPermission(modalityId, state);
    this.app?.settings?.syncCaptureControls?.();
    return true;
  }

  async setModalityEnabled(modalityId, enabled) {
    const isOn = Boolean(enabled);
    if (isOn && this.permissionGate) {
      const curPerm = this.permissionGate.getPermission(modalityId);
      if (curPerm === 'DENIED') {
        this._appendLog('tools', 'Change this channel’s permission before enabling it.');
        if (this.container) this.render();
        return;
      }
      if ((curPerm === 'UNASKED' || curPerm === 'IMPLICIT_USER_INTENT') &&
          !await this._requestPermission(modalityId, 'SESSION_ONLY')) return;
    }
    this.resourceGovernor?.setChannelEnabled(modalityId, isOn);
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
      window.ghostShellApi.notifyOverlay({
        type: 'governor-channel-updated',
        channelId: modalityId,
        enabled: isOn
      });
    }
    if (this.container) this.render();
  }

  async setModalityPermission(modalityId, nextState) {
    if (!this.permissionGate || nextState === this.permissionGate.getPermission(modalityId)) return;
    if (!await this._requestPermission(modalityId, nextState)) return;

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({
          type: 'sensory-permission-updated',
          modalityId,
          state: nextState
        });
      }
    }
    if (this.container) this.render();
  }

  setModalityPriority(modalityId, priority) {
    const prio = Math.max(1, Math.min(100, Number(priority) || 50));
    if (this.resourceGovernor && typeof this.resourceGovernor.setChannelPriority === 'function') {
      this.resourceGovernor.setChannelPriority(modalityId, prio);
    }
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
      window.ghostShellApi.notifyOverlay({
        type: 'governor-channel-updated',
        channelId: modalityId,
        priority: prio
      });
    }
    if (this.container) this.render();
  }

  updateEngineTelemetry(telemetry) {
    if (!telemetry) return;
    this.engineTelemetry = telemetry;
    if (typeof document !== 'undefined') {
      const source = document.getElementById('labsTelemetrySource');
      if (source && source.textContent !== 'Engine') source.textContent = 'Engine';
      const hbEl = document.getElementById('telemHeartbeatStrata');
      if (hbEl && telemetry.heartbeat && telemetry.heartbeat.strata && telemetry.heartbeat.strata.KINEMATICS) {
        hbEl.textContent = `${telemetry.heartbeat.strata.KINEMATICS.effectiveHz}Hz • 4Hz • 1Hz • 0.2Hz`;
      }
      const moodEl = document.getElementById('telemConsciousnessMood');
      if (moodEl && telemetry.consciousness && telemetry.consciousness.moodDescriptor) {
        moodEl.textContent = telemetry.consciousness.moodDescriptor;
      }
      const drivesEl = document.getElementById('telemConsciousnessDrives');
      if (drivesEl && telemetry.consciousness && telemetry.consciousness.drives) {
        const d = telemetry.consciousness.drives;
        drivesEl.textContent = `E:${Math.round(d.energy * 100)}% • C:${Math.round(d.curiosity * 100)}% • P:${Math.round(d.playfulness * 100)}%`;
      }
      const phaseEl = document.getElementById('telemWorldPhase');
      if (phaseEl && telemetry.worldAi && telemetry.worldAi.phase) {
        phaseEl.textContent = telemetry.worldAi.phase;
      }
      const trace = document.getElementById('physicalTrace'), b = telemetry.behavior;
      if (trace && b) trace.textContent = [
        b.intent + ' · ' + b.sequence.join(' → '), b.surfaces + ' windows',
        b.target && 'Target · ' + b.target,
        b.partner && 'With · ' + b.partner,
        b.play && ['Last play', b.play.kind, b.play.partner, b.play.outcome].filter(Boolean).join(' · '),
        b.hint && 'Visual preference · ' + b.hint,
        b.recent?.length && 'Recent · ' + b.recent.join(', '),
        ...(b.candidates || []).map(r => r.id + ' · ' + (r.wait ? r.wait + 's cooldown' : r.reason || r.chance + '%')),
        b.interrupted && 'Last interruption · ' + b.interrupted
      ].filter(Boolean).join('\n');
      const metricsEl = document.getElementById('telemWorldMetrics');
      if (metricsEl && telemetry.worldAi) {
        metricsEl.textContent = `Flow ${Math.round((telemetry.worldAi.flowStateScore || 0) * 100)}% • Excitement ${Math.round((telemetry.worldAi.excitement || 0) * 100)}%`;
      }
    }
  }

  simulateStreamingSpeech() {
    if (this.isStreaming) return;
    const words = 'Ready when you are. What should we work on first?'.split(' ');
    const instant = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let count = instant ? words.length : 1;
    const tick = () => {
      this.streamOutput = words.slice(0, count).join(' ');
      this.isStreaming = count < words.length;
      const button = this.container?.querySelector?.('#btnSimulateStream');
      const output = this.container?.querySelector?.('#simStreamText');
      if (button && output) {
        button.disabled = this.isStreaming;
        this.container.querySelector('#simOutputBox').hidden = output.hidden = false;
        output.setAttribute('aria-busy', String(this.isStreaming));
        output.textContent = this.streamOutput;
      }
      if (this.isStreaming) {
        count++;
        this.streamTimeout = setTimeout(tick, 95);
      }
    };
    tick();
    this._appendLog('tools', 'Previewed a sample reply.');

    if (this.app && this.app.stage && typeof this.app.stage.triggerJump === 'function') {
      this.app.stage.triggerJump();
    }
  }

  simulateToolCall() {
    const testCases = [
      { tool: 'change_pose', param: 'Jumping', label: 'Jump' },
      { tool: 'say_dialogue', param: 'Ready when you are!', label: 'Cheer' },
      { tool: 'recenter', param: 'center', label: 'Return to center' },
      { tool: 'change_pose', param: 'SitAndDangleLegs', label: 'Sit on an edge' }
    ];

    const currentCase = testCases[this.toolCycleIndex % testCases.length];
    this.toolCycleIndex++;

    this.toolOutput = `${currentCase.tool} · ${currentCase.label}`;
    this._appendLog('tools', 'Simulated ' + this.toolOutput);

    const output = this.container?.querySelector?.('#simToolText');
    if (output) {
      this.container.querySelector('#simOutputBox').hidden = output.hidden = false;
      output.textContent = this.toolOutput;
    }

    if (currentCase.tool === 'say_dialogue') {
      const bubble = (typeof document !== 'undefined') ? document.getElementById('stageDialogueBubble') : null;
      if (bubble) bubble.textContent = currentCase.param;
      this.triggerBehaviorAction('cheer');
    } else {
      this.triggerBehaviorAction(currentCase.param);
    }
  }

  triggerBehaviorAction(actionName) {
    this.activeBehavior = actionName;
    this._appendLog('kinematics', `Requested ${actionName.replace(/([a-z])([A-Z])/g, '$1 $2')}.`);

    const schema = (typeof ShimejiActionSchema !== 'undefined')
      ? ShimejiActionSchema
      : (typeof require !== 'undefined' ? require('../physics/shimeji_action_schema.js') : null);
    const def = schema ? schema.getActionDefinition(actionName) : null;

    if (def && def.borderType) {
      if (def.borderType === 'Wall') {
        this.contactSurface = 'Left Wall';
      } else if (def.borderType === 'Ceiling') {
        this.contactSurface = 'Ceiling';
      } else {
        this.contactSurface = 'Floor';
      }
    } else if (['Jumping', 'Falling', 'Bouncing', 'Tripping', 'Fall', 'Thrown', 'Pinched'].includes(actionName)) {
      this.contactSurface = 'Air';
    } else {
      this.contactSurface = 'Floor';
    }

    if (typeof document !== 'undefined') {
      const bLabel = document.getElementById('telemBehavior');
      if (bLabel) bLabel.textContent = actionName;
      const sLabel = document.getElementById('telemSurface');
      if (sLabel) sLabel.textContent = this.contactSurface;
    }

    if (this.container && typeof this.container.querySelectorAll === 'function') {
      this.container.querySelectorAll('.behavior-action-chip').forEach(chip => {
        const current = chip.getAttribute('data-action') === actionName;
        chip.classList.toggle('active', current);
        chip.setAttribute?.('aria-pressed', String(current));
        if (current) globalThis.revealStripItem?.(chip);
      });
    }

    if (this.app && this.app.stage && typeof this.app.stage.setState === 'function') {
      this.app.stage.setState(actionName);
    }
    this._notifyCompanionAction(actionName);
  }

  updateTelemetry(data) {
    if (!data) return;
    this.coords = { x: Math.round(data.x), y: Math.round(data.y) };
    if (data.fps) this.physicsFps = data.fps;

    switch (data.state) {
      case 'climb':
        this.contactSurface = data.x < 500 ? 'Left Wall' : 'Right Wall';
        break;
      case 'crawl':
        this.contactSurface = 'Ceiling';
        break;
      case 'jump':
      case 'fall':
      case 'balloon':
        this.contactSurface = 'Air';
        break;
      default:
        this.contactSurface = 'Floor';
        break;
    }

    if (data.state) {
      this.activeBehavior = data.state.charAt(0).toUpperCase() + data.state.slice(1);
    }

    if (typeof document !== 'undefined') {
      const cLabel = document.getElementById('telemCoords');
      if (cLabel) cLabel.textContent = `X: ${this.coords.x} | Y: ${this.coords.y}`;
      const sLabel = document.getElementById('telemSurface');
      if (sLabel) sLabel.textContent = this.contactSurface;
      const bLabel = document.getElementById('telemBehavior');
      if (bLabel) bLabel.textContent = this.activeBehavior;
      const lLabel = document.getElementById('telemLoop');
      if (lLabel) lLabel.textContent = `${this.physicsFps} Hz`;
    }
  }

  _notifyCompanionAction(action, options = {}) {
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function') {
      const curShell = this.app ? this.app.getCurrentShell() : { id: 'luffy_shimeji' };
      window.ghostShellApi.triggerAction(curShell.id, action, options);
    }
  }

  _getQaDataModule() {
    if (typeof resolvePhysicalCharDir !== 'undefined') {
      return {
        resolvePhysicalCharDir,
        getShellAssetBasePath: typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : null,
        resolvePackClip: typeof resolvePackClip === 'function' ? resolvePackClip : null,
        packArtwork: typeof packArtwork === 'function' ? packArtwork : null,
        getPackActionNames: typeof getPackActionNames === 'function' ? getPackActionNames : null,
        packActionLabel: typeof packActionLabel === 'function' ? packActionLabel : null,
        uses24FpsSpriteStrips: (typeof uses24FpsSpriteStrips !== 'undefined') ? uses24FpsSpriteStrips : (() => false),
        getStripFrameCount: (typeof getStripFrameCount !== 'undefined') ? getStripFrameCount : null,
        hasShimeFrames: (typeof hasShimeFrames !== 'undefined') ? hasShimeFrames : (() => false)
      };
    }
    if (typeof require !== 'undefined') {
      try {
        return require('../data.js');
      } catch (_e) {}
    }
    return {};
  }

  _getQaPhysicsClass() {
    if (typeof ShimejiPhysicsEngine !== 'undefined') return ShimejiPhysicsEngine;
    if (typeof window !== 'undefined' && window.ShimejiPhysicsEngine) return window.ShimejiPhysicsEngine;
    if (typeof require !== 'undefined') {
      try {
        return require('../physics/shimeji_engine.js').ShimejiPhysicsEngine;
      } catch (_e) {}
    }
    return null;
  }

  _getQaStageProto() {
    if (this.app && this.app.stage && typeof this.app.stage._getAvatarForState === 'function') {
      return this.app.stage;
    }
    if (typeof StageComponent !== 'undefined' && StageComponent.prototype) {
      return StageComponent.prototype;
    }
    if (typeof require !== 'undefined') {
      try {
        const mod = require('./stage.js');
        if (mod && mod.StageComponent && mod.StageComponent.prototype) {
          return mod.StageComponent.prototype;
        }
      } catch (_e) {}
    }
    return null;
  }

  _getQaCurrentShell() {
    if (this.app && typeof this.app.getCurrentShell === 'function') {
      const s = this.app.getCurrentShell();
      if (s) return s;
    }
    return { id: 'ghostshell_shimeji', name: 'GhostShell', shortName: 'GhostShell', assetDir: 'ghostshell' };
  }

  _getQaBehaviorGroups(shell) {
    const dataMod = this._getQaDataModule();
    const curShell = shell || this._getQaCurrentShell();
    const rawDir = (curShell && curShell.assetDir) ? curShell.assetDir : 'ghostshell';
    const physDir = (dataMod && typeof dataMod.resolvePhysicalCharDir === 'function')
      ? dataMod.resolvePhysicalCharDir(rawDir)
      : rawDir;
    const EngineCls = this._getQaPhysicsClass();
    if (this._qaGroupsDir === physDir && this._qaGroupsShell === curShell.id && this._qaGroups) return this._qaGroups;
    const solos = (EngineCls && typeof EngineCls.getCharacterSoloActions === 'function')
      ? EngineCls.getCharacterSoloActions(physDir)
      : [];

    const groups = [
      {
        id: 'floor',
        label: 'Floor',
        actions: [
          { id: 'walk_left', label: 'Walk Left', surface: 'Floor', hint: 'Faces left + left floor stride' },
          { id: 'walk_right', label: 'Walk Right', surface: 'Floor', hint: 'Flipped right + right floor stride' },
          { id: 'move_left', label: 'Move Left', surface: 'Floor', hint: 'Fast sprint left across floor' },
          { id: 'move_right', label: 'Move Right', surface: 'Floor', hint: 'Fast sprint right across floor' },
          { id: 'dash_left', label: 'Dash Left', surface: 'Floor', hint: 'Dash sprite + rapid left burst' },
          { id: 'dash_right', label: 'Dash Right', surface: 'Floor', hint: 'Dash sprite + rapid right burst' },
          { id: 'crawl_floor_left', label: 'Crawl Floor Left', surface: 'Floor', hint: 'Low crawl sprite moving left' },
          { id: 'crawl_floor_right', label: 'Crawl Floor Right', surface: 'Floor', hint: 'Low crawl sprite moving right' }
        ]
      },
      {
        id: 'walls',
        label: 'Walls',
        actions: [
          { id: 'climb_left_wall', label: 'Climb Left Wall', surface: 'Left Wall', hint: 'Locked to x = leftWallX ascending' },
          { id: 'climb_right_wall', label: 'Climb Right Wall', surface: 'Right Wall', hint: 'Locked to x = rightWallX ascending' },
          { id: 'climb_down_left_wall', label: 'Climb Down Left', surface: 'Left Wall', hint: 'Descending along left screen edge' },
          { id: 'climb_down_right_wall', label: 'Climb Down Right', surface: 'Right Wall', hint: 'Descending along right screen edge' },
          { id: 'grab_left_wall', label: 'Grab Left Wall', surface: 'Left Wall', hint: 'Cling idle on left edge' },
          { id: 'grab_right_wall', label: 'Grab Right Wall', surface: 'Right Wall', hint: 'Cling idle on right edge' },
          { id: 'wall_jump_left', label: 'Wall Jump Left', surface: 'Air', hint: 'Launch diagonally off left wall' },
          { id: 'wall_jump_right', label: 'Wall Jump Right', surface: 'Air', hint: 'Launch diagonally off right wall' }
        ]
      },
      {
        id: 'ceiling',
        label: 'Ceiling',
        actions: [
          { id: 'ceiling_crawl_left', label: 'On Ceiling Left', surface: 'Ceiling', hint: 'Locked to y = ceilingY moving left' },
          { id: 'ceiling_crawl_right', label: 'On Ceiling Right', surface: 'Ceiling', hint: 'Locked to y = ceilingY moving right' },
          { id: 'hang_ceiling', label: 'Hang Ceiling', surface: 'Ceiling', hint: 'Stationary ceiling cling check' },
          { id: 'ceiling_drop', label: 'Ceiling Drop', surface: 'Air', hint: 'Detach cleanly into gravity fall' },
          { id: 'jump_to_top_ledge', label: 'Sit on the top edge', surface: 'Ceiling', hint: 'Jump to screen top edge and dangle legs' },
          { id: 'jump_to_window_ledge', label: 'Jump to a window', surface: 'Window Ledge', hint: 'Leap onto active window top bezel and perch' },
          { id: 'climb_window_left', label: 'Climb Window Left', surface: 'Window Edge', hint: 'Scale open window left side and mantle onto ledge' }
        ]
      },
      {
        id: 'air',
        label: 'Air',
        actions: [
          { id: 'jump', label: 'Jump', surface: 'Air', hint: 'Standard upward leap arc' },
          { id: 'jump_very_high', label: 'Jump Very High', surface: 'Air', hint: 'High-impulse vertical leap' },
          { id: 'float_down', label: 'Float All the Way Down', surface: 'Air', hint: 'Gentle sway descent from top to floor' },
          { id: 'fall', label: 'Fall', surface: 'Air', hint: 'Free-fall gravity drop to floor' },
          { id: 'land', label: 'Land', surface: 'Floor', hint: 'Landing impact frame/GIF on floor' },
          { id: 'Bouncing', label: 'Bounce', surface: 'Air', hint: 'Spring rebound test' },
          { id: 'Tripping', label: 'Trip', surface: 'Floor', hint: 'Stumble / trip check' }
        ]
      },
      {
        id: 'poses',
        label: 'Poses',
        actions: [
          { id: LABS_IDLE, label: 'Idle', surface: 'Floor', hint: 'Resting loop' },
          { id: 'Sit', label: 'Sit', surface: 'Floor', hint: 'Seated rest posture' },
          { id: 'SitAndDangleLegs', label: 'Sit on an edge', surface: 'Floor', hint: 'Edge sit / dangle animation' },
          { id: 'SitAndLookUp', label: 'Look Up', surface: 'Floor', hint: 'Upward gaze seated pose' },
          { id: 'Sprawl', label: 'Sprawl', surface: 'Floor', hint: 'Floor lounge / sprawl pose' },
          { id: 'Pinched', label: 'Pinched / Dragged', surface: 'Air', hint: 'Held suspension check' },
          { id: 'cheer', label: 'Cheer', surface: 'Floor', hint: 'Emote celebration loop' },
          { id: 'sleep', label: 'Sleep', surface: 'Floor', hint: 'Deep sleep animation loop' },
          { id: 'special', label: 'Signature Special', surface: 'Floor', hint: 'Primary character showcase' }
        ]
      }
    ];

    if (Array.isArray(solos) && solos.length > 0) {
      groups.push({
        id: 'solo',
        label: `${curShell.shortName || curShell.name || 'Shell'} Solos (${solos.length})`,
        actions: solos.map(s => ({
          id: s.action,
          label: s.label || s.action,
          gif: s.gif || '',
          surface: 'Solo',
          hint: `Character solo GIF: ${s.gif || s.action}`
        }))
      });
    }

    const indexed = LabsLibrary?.keys(curShell) || [];
    const clips = indexed.length ? indexed : (dataMod.getPackActionNames?.(curShell) || []);
    if (clips.length) {
      groups.push({
        id: 'clips',
        label: 'Pack (' + clips.length + ')',
        actions: clips.map(id => ({
          id: 'clip_' + id, label: dataMod.packActionLabel(id, curShell), surface: 'Preview',
          gif: LabsLibrary?.file(curShell, id) || curShell.capabilities?.clips?.[id],
          hint: indexed.length ? LabsLibrary.describe(id).priority + ' · ' + LabsLibrary.role(id).replace(/_/g, ' ') : 'Play the animation in place'
        }))
      });
    }

    this._qaGroupsDir = physDir;
    this._qaGroupsShell = curShell.id;
    this._qaGroups = groups;
    return groups;
  }

  _findQaBehaviorDef(behaviorId, shell) {
    const target = String(behaviorId || LABS_IDLE);
    const norm = target.toLowerCase();
    const groups = this._getQaBehaviorGroups(shell);
    for (const grp of groups) {
      for (const act of grp.actions) {
        if (act.id === target || act.id.toLowerCase() === norm) {
          return { ...act, groupId: grp.id, groupLabel: grp.label };
        }
      }
    }
    return { id: target, label: target, groupId: 'custom', groupLabel: 'Custom', surface: 'Floor', hint: target };
  }

  _getAllQaBehaviorDefs(shell) {
    const out = [];
    for (const grp of this._getQaBehaviorGroups(shell)) {
      for (const act of grp.actions) {
        out.push({ ...act, groupId: grp.id, groupLabel: grp.label });
      }
    }
    return out;
  }

  _ensureQaEngine() {
    const EngineCls = this._getQaPhysicsClass();
    if (!EngineCls) return null;
    const curShell = this._getQaCurrentShell();
    const shellId = (curShell && curShell.id) ? curShell.id : 'ghostshell_shimeji';
    const dataMod = this._getQaDataModule();
    const rawDir = (curShell && curShell.assetDir) ? curShell.assetDir : 'ghostshell';
    const physDir = (dataMod && typeof dataMod.resolvePhysicalCharDir === 'function')
      ? dataMod.resolvePhysicalCharDir(rawDir)
      : rawDir;

    if (!this.qaEngine || this._qaEngineShellId !== shellId) {
      this._releasePackPreview();
      this.qaEngine = new EngineCls({
        windowWidth: 440,
        windowHeight: 220,
        width: 76,
        height: 76,
        scale: 0.65,
        floorY: 220 - 76,
        ceilingY: 0,
        leftWallX: 0,
        rightWallX: 440 - 76,
        hasGravity: true,
        cadenceMode: 'Active',
        characterDir: physDir,
        shell: curShell
      });
      this._qaEngineShellId = shellId;
      this.qaEngine.setQaHoldMode(this.qaHoldMode);
      this.qaEngine.triggerAction(this.activeQaBehavior || LABS_IDLE, { qaHold: this.qaHoldMode, resetArena: true });
    } else {
      this.qaEngine.characterDir = physDir;
      this.qaEngine.setQaHoldMode(this.qaHoldMode);
    }
    return this.qaEngine;
  }

  _toQaStripUrl(shell, rawUrl) {
    if (!rawUrl) return '';
    const stageProto = this._getQaStageProto();
    if (stageProto && typeof stageProto._toStripUrlIfEnabled === 'function') {
      return stageProto._toStripUrlIfEnabled(shell, rawUrl);
    }
    return rawUrl;
  }

  _qaCatalogSource(shell, action) {
    if (!LabsLibrary?.record(shell)) return null;
    // Use the selected action's drawing even after the simulation has landed
    // or moved to another state. The catalog knows each pack's fallbacks.
    const key = action.toLowerCase().replace(/_(?:left|right)(?:_wall)?$/, '');
    const states = {
      move: 'run', crawl_floor: 'floor_crawl', climb_down: 'climb', grab: 'climb',
      wall_jump: 'jump', ceiling_crawl: 'crawl', hang_ceiling: 'crawl', ceiling_drop: 'fall',
      jump_very_high: 'jump', float_down: 'balloon', bouncing: 'jump', tripping: 'fall',
      pinched: 'dragged', stand: 'idle', sitanddanglelegs: 'ledge_dangle',
      sitandlookup: 'sit', sprawl: 'sit', special: 'cheer'
    };
    return LabsLibrary.file(shell, key, true) || LabsLibrary.fromState(shell, states[key] || key, null, true);
  }

  _resolveQaBaseSprite(shell, qaDef, engine) {
    const dataMod = this._getQaDataModule();
    const rawDir = (shell && shell.assetDir) ? shell.assetDir : 'ghostshell';
    const physDir = (dataMod && typeof dataMod.resolvePhysicalCharDir === 'function')
      ? dataMod.resolvePhysicalCharDir(rawDir)
      : rawDir;
    const dir = (dataMod && typeof dataMod.getShellAssetBasePath === 'function')
      ? dataMod.getShellAssetBasePath(shell || physDir)
      : `../../../assets/characters/${physDir}`;
    const stageProto = this._getQaStageProto();
    const actId = (qaDef && qaDef.id) ? qaDef.id : (this.activeQaBehavior || LABS_IDLE);

    // Explicit previews address the drawing itself. During live travel
    // the engine can substitute a controlled descent for the balloon.
    if (actId.startsWith('clip_')) {
      const clip = shell?.capabilities?.clips?.[actId.slice(5)];
      const alternate = dataMod.packArtwork?.(shell, clip) || shell?.capabilities?.motion?.alternates?.[clip];
      if (alternate) return dir + '/' + alternate;
    }
    if (actId.startsWith('clip_') && LabsLibrary?.file(shell, actId.slice(5))) {
      return dir + '/' + LabsLibrary.file(shell, actId.slice(5));
    }
    if (shell?.capabilities?.clips && dataMod.resolvePackClip) {
      const file = actId === 'SitAndDangleLegs'
        ? dataMod.resolvePackClip(shell, 'ledge_dangle', {})
        : dataMod.resolvePackClip(shell, actId.replace(/^clip_/, ''));
      return dir + '/' + file;
    }
    if (qaDef && qaDef.gif) {
      return this._toQaStripUrl(shell, `${dir}/${qaDef.gif}`);
    }
    const catalogSource = this._qaCatalogSource(shell, actId);
    if (catalogSource) return dir + '/' + catalogSource;
    if (engine && engine.currentFallbackGif && String(engine.currentFallbackGif).endsWith('.gif') && actId === (qaDef && qaDef.id)) {
      if (qaDef && qaDef.groupId === 'solo') {
        return this._toQaStripUrl(shell, `${dir}/${engine.currentFallbackGif}`);
      }
    }
    const norm = actId.toLowerCase();
    if (norm === 'float_down' || norm === 'float_all_the_way_down' || norm === 'balloon') {
      const EngineCls = this._getQaPhysicsClass();
      const canBalloon = (EngineCls && typeof EngineCls.hasBalloonCapability === 'function')
        ? EngineCls.hasBalloonCapability(physDir)
        : false;
      return this._toQaStripUrl(shell, `${dir}/${canBalloon ? 'balloon.gif' : 'fall.gif'}`);
    }
    if (norm === 'land' || norm === 'landing') {
      const EngineCls = this._getQaPhysicsClass();
      const hasLand = (EngineCls && typeof EngineCls.hasLandingGif === 'function')
        ? EngineCls.hasLandingGif(physDir)
        : false;
      if (hasLand) return this._toQaStripUrl(shell, `${dir}/landing.gif`);
      return physDir === 'ghostshell' ? `${dir}/shime18.png` : this._toQaStripUrl(shell, `${dir}/idle.gif`);
    }
    if (norm === 'crawl_floor_left' || norm === 'crawl_floor_right' || norm === 'crawl_on_floor' || norm === 'crawl_floor' || norm === 'creep') {
      if (physDir === 'ghostshell' || (dataMod.usesFull24FpsGifs && dataMod.usesFull24FpsGifs(physDir))) {
        return this._toQaStripUrl(shell, `${dir}/crawl.gif`);
      }
      if (dataMod.hasShimeFrames && dataMod.hasShimeFrames(physDir)) {
        return `${dir}/shime20.png`;
      }
    }
    if (norm === 'pinched' || norm === 'resisting' || norm === 'dragged') {
      return (physDir === 'ghostshell')
        ? `${dir}/pinched.png`
        : this._toQaStripUrl(shell, `${dir}/dragged.gif`);
    }
    if (norm === 'tripping') {
      return (physDir === 'ghostshell') ? `${dir}/trip-1.png` : this._toQaStripUrl(shell, `${dir}/fall.gif`);
    }
    if (norm === 'sit' || norm === 'sitting' || norm === 'sitanddanglelegs' || norm === 'sitandlookup' || norm === 'sprawl') {
      return this._toQaStripUrl(shell, `${dir}/sit.gif`);
    }
    if (norm === 'bouncing') {
      return this._toQaStripUrl(shell, `${dir}/jump.gif`);
    }
    if (stageProto && typeof stageProto._getAvatarForState === 'function') {
      const resolved = stageProto._getAvatarForState(shell, actId);
      if (resolved) return resolved;
    }
    return this._toQaStripUrl(shell, `${dir}/idle.gif`);
  }

  _resolveQaLiveSprite(shell, engine) {
    if (!engine) return this._resolveQaBaseSprite(shell, this._findQaBehaviorDef(this.activeQaBehavior, shell), null);
    const dataMod = this._getQaDataModule();
    const rawDir = (shell && shell.assetDir) ? shell.assetDir : 'ghostshell';
    const physDir = (dataMod && typeof dataMod.resolvePhysicalCharDir === 'function')
      ? dataMod.resolvePhysicalCharDir(rawDir)
      : rawDir;
    const dir = (dataMod && typeof dataMod.getShellAssetBasePath === 'function')
      ? dataMod.getShellAssetBasePath(shell || physDir)
      : `../../../assets/characters/${physDir}`;
    const st = engine.state;
    if (!shell?.capabilities?.clips && LabsLibrary) {
      const src = LabsLibrary.fromState(shell, st, engine, true);
      if (src) return dir + '/' + src;
    }
    if (shell?.capabilities?.clips && dataMod.resolvePackClip) {
      return dir + '/' + dataMod.resolvePackClip(shell, st, engine);
    }
    const fallbackGif = engine.currentFallbackGif || '';

    if (st === 'land') {
      const EngineCls = this._getQaPhysicsClass();
      const hasLand = (EngineCls && typeof EngineCls.hasLandingGif === 'function')
        ? EngineCls.hasLandingGif(physDir)
        : false;
      if (hasLand) return this._toQaStripUrl(shell, `${dir}/landing.gif`);
      return physDir === 'ghostshell' ? `${dir}/shime18.png` : this._toQaStripUrl(shell, `${dir}/idle.gif`);
    }
    if (st === 'balloon') {
      const EngineCls = this._getQaPhysicsClass();
      const canBalloon = (EngineCls && typeof EngineCls.hasBalloonCapability === 'function')
        ? EngineCls.hasBalloonCapability(physDir)
        : false;
      return this._toQaStripUrl(shell, `${dir}/${canBalloon ? 'balloon.gif' : 'fall.gif'}`);
    }
    if (st === 'floor_crawl') {
      return this._toQaStripUrl(shell, `${dir}/crawl.gif`);
    }
    if (st === 'run' && fallbackGif === 'dash.gif') {
      return this._toQaStripUrl(shell, `${dir}/dash.gif`);
    }
    if (st === 'cheer' && fallbackGif && fallbackGif.endsWith('.gif')) {
      return this._toQaStripUrl(shell, `${dir}/${fallbackGif}`);
    }
    if (st === 'climb') {
      const stageProto = this._getQaStageProto();
      if (stageProto && typeof stageProto._getAvatarForState === 'function') {
        return stageProto._getAvatarForState(shell, 'climb_left_wall');
      }
      return this._toQaStripUrl(shell, `${dir}/climb.gif`);
    }
    if (st === 'crawl') {
      const stageProto = this._getQaStageProto();
      if (stageProto && typeof stageProto._getAvatarForState === 'function') {
        return stageProto._getAvatarForState(shell, 'ceiling_crawl_left');
      }
      return this._toQaStripUrl(shell, `${dir}/ceiling.gif`);
    }
    if (st === 'fall') return this._toQaStripUrl(shell, `${dir}/fall.gif`);
    if (st === 'jump') {
      const isFull = dataMod && typeof dataMod.usesFull24FpsGifs === 'function' ? dataMod.usesFull24FpsGifs(physDir) : false;
      return this._toQaStripUrl(shell, isFull ? `${dir}/jump.gif` : `${dir}/walk.gif`);
    }
    if (st === 'walk') return this._toQaStripUrl(shell, `${dir}/walk.gif`);
    if (st === 'run') return this._toQaStripUrl(shell, `${dir}/run.gif`);
    if (st === 'sit') return this._toQaStripUrl(shell, `${dir}/sit.gif`);
    if (st === 'sleep') {
      return this._toQaStripUrl(shell, `${dir}/sleep.gif`);
    }
    return this._resolveQaBaseSprite(shell, this._findQaBehaviorDef(this.activeQaBehavior, shell), engine);
  }

  _syncQaStripImage(imgEl, nextSrc, curShell, lastKeyProp) {
    if (!imgEl || !nextSrc) return;
    if (this[lastKeyProp] !== nextSrc) {
      this[lastKeyProp] = nextSrc;
      imgEl.src = nextSrc;
      if (typeof imgEl.removeAttribute === 'function') {
        imgEl.removeAttribute('data-current-frame');
      }
      const dataMod = this._getQaDataModule();
      const normUrl = String(nextSrc).split('?')[0];
      const isStrip = normUrl.includes('/sheets/') && normUrl.endsWith('_strip.png');
      const stripFps = isStrip && typeof dataMod.getStripFrameCount === 'function'
        ? dataMod.getStripFrameCount(curShell, normUrl)
        : 0;
      if (imgEl.classList && typeof imgEl.classList.toggle === 'function') {
        for (const tier of [24, 12, 10, 8]) {
          imgEl.classList.toggle(`sprite-strip-${tier}fps`, stripFps === tier);
          imgEl.classList.remove(`sprite-strip-${tier}fps-alt`);
        }
      }
      if (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function') {
        const ticker = window.getSharedSpriteStripTicker();
        if (ticker) {
          if (stripFps > 0 && typeof ticker.registerElement === 'function') {
            ticker.registerElement(imgEl, { fps: stripFps });
          } else if (typeof ticker.releaseElement === 'function') {
            ticker.releaseElement(imgEl);
          }
        }
      }
    }
  }

  _renderBehaviorQaBenchSection() {
    const curShell = this._getQaCurrentShell();
    const groups = this._getQaBehaviorGroups(curShell);
    if (this._qaEngineShellId !== curShell.id && this._findQaBehaviorDef(this.activeQaBehavior, curShell).groupId === 'custom') {
      this.activeQaBehavior = LABS_IDLE;
      this.activeQaGroup = 'poses';
    }
    const engine = this._ensureQaEngine();
    const curDef = this._findQaBehaviorDef(this.activeQaBehavior, curShell);
    const baseSrc = this._resolveQaBaseSprite(curShell, curDef, engine);
    const liveSrc = this._resolveQaLiveSprite(curShell, engine);
    if (this.activeQaGroup !== 'all' && !groups.some(group => group.id === this.activeQaGroup)) {
      this.activeQaGroup = curDef.groupId;
    }

    const groupTabsHtml = [
      { id: 'all', label: 'All' },
      ...groups.map(g => ({ id: g.id, label: g.label }))
    ].map(tab => `
      <button type="button" class="labs-qa-group-tab ${this.activeQaGroup === tab.id ? 'active' : ''}" data-qa-group-id="${tab.id}" aria-pressed="${this.activeQaGroup === tab.id}">
        ${tab.label}
      </button>
    `).join('');

    const groupsHtml = groups.map(grp => `
      <div class="labs-qa-action-group" data-strip="qa-${grp.id}" data-label="${grp.label}" data-qa-action-group="${grp.id}" ${this.activeQaGroup !== 'all' && this.activeQaGroup !== grp.id ? 'hidden' : ''}>
        ${this._renderStripToggle(grp.id === 'solo' ? 'Solos' : grp.label.replace(/ \(\d+\)$/, ''), grp.actions.length)}
        <div class="labs-qa-action-pills panel-strip-list">
          ${grp.actions.map(act => `
            <button type="button"
              class="labs-qa-action-pill ${this.activeQaBehavior === act.id ? 'active' : ''}"
              data-qa-behavior-id="${act.id}" aria-pressed="${this.activeQaBehavior === act.id}"
              title="${act.hint || act.label}">
              <span>${act.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `).join('');

    const initX = engine ? Math.round(engine.x) : 180;
    const initY = engine ? Math.round(engine.y) : 144;
    const initState = engine ? engine.state : 'idle';
    const scaleFn = (typeof window !== 'undefined' && typeof window.getSpriteFacingScaleX === 'function')
      ? window.getSpriteFacingScaleX
      : ((_d, _s, fr) => (fr ? -1 : 1));
    const initFacing = engine ? scaleFn(curShell.assetDir, initState, engine.isFacingRight, false) : 1;

    const deployed = this.app?.isShellDeployed?.(curShell.id);
    const scene = LabsScenes.resolve(this.qaScene, this.app?.currentTheme);
    const views = [
      ['live', 'Live', 'Follow the companion’s movement'],
      ['source', 'Source', 'Watch the original clip in place'],
      ['compare', 'Compare', 'Show live motion and source animation side by side']
    ];

    return `
      <section class="labs-section-card labs-qa-bench-card" id="labsQaBenchCard" data-labs-category="preview"
        data-view="${this.qaView}" data-scene="${scene}" aria-label="Animation preview">
        <div class="qa-stage-header">
          <div class="qa-views" role="group" aria-label="Preview mode">
            ${views.map(([id, label, title]) => `
              <button type="button" data-qa-view="${id}" aria-pressed="${this.qaView === id}" title="${title}">${label}</button>
            `).join('')}
          </div>
          <div class="qa-scenes" role="group" aria-label="Stage background">
            ${LabsScenes.choices.map(([id, label]) => `
              <button type="button" data-qa-scene="${id}" aria-pressed="${scene === id}"
                aria-label="${label}" title="${label}"><span aria-hidden="true"></span></button>
            `).join('')}
          </div>
          <div class="labs-qa-header-controls">
            <button type="button" class="labs-mini-btn" id="btnLabsQaShellPrev" aria-label="Previous companion" title="Previous companion">${_labsIcon('arrowLeft', 15)}</button>
            <span class="labs-qa-shell-badge" id="labsQaShellBadge"></span>
            <button type="button" class="labs-mini-btn" id="btnLabsQaShellNext" aria-label="Next companion" title="Next companion">${_labsIcon('arrowRight', 15)}</button>
            <button type="button" class="shell-deploy" id="btnLabsQaDeployOverlay" title="${deployed ? 'Recall from desktop' : 'Deploy to desktop'}" aria-label="${deployed ? 'Recall' : 'Deploy'} companion">
              ${_LabsHudIcons.renderDeployLabel(deployed)}
            </button>
          </div>
        </div>

        <div class="qa-stage${curShell.assetDir === 'ghostshell' ? ' qa-stage-ghostshell' : ''}" id="labsQaStage">
          <div class="labs-qa-arena" id="labsQaArena">
            <span class="qa-view-label">Live</span>
            <div class="labs-qa-guide labs-qa-guide-ceiling" id="labsQaGuideCeiling">CEILING</div>
            <div class="labs-qa-guide labs-qa-guide-left" id="labsQaGuideLeftWall">L</div>
            <div class="labs-qa-guide labs-qa-guide-right" id="labsQaGuideRightWall">R</div>
            <div class="labs-qa-guide labs-qa-guide-floor" id="labsQaGuideFloor">FLOOR</div>
            <div class="labs-qa-actor" id="labsQaActor">
              <img class="labs-qa-actor-img" id="labsQaActorImg" src="${liveSrc}" alt="Live motion" style="transform:scaleX(${initFacing});" draggable="false" />
            </div>
          </div>
          <div class="labs-qa-base-viewport" id="labsQaBaseViewport">
            <span class="qa-view-label">Source</span>
            <img class="labs-qa-base-img" id="labsQaBaseSpriteImg" src="${baseSrc}" alt="Source animation" draggable="false" />
          </div>
        </div>

        <div class="labs-qa-telem-row">
          <span class="labs-qa-telem-chip">File <strong id="labsQaAssetFile">${String(baseSrc).split('/').pop()}</strong></span>
          <span class="labs-qa-telem-chip">State <strong id="labsQaTelemState">${initState}</strong></span>
          <span class="labs-qa-telem-chip">Position <strong id="labsQaTelemPos">${initX}, ${initY}</strong></span>
          <span class="labs-qa-telem-chip">Velocity <strong id="labsQaTelemVel">0.0, 0.0</strong></span>
          <span class="labs-qa-telem-chip">Surface <strong id="labsQaTelemSurface">${curDef.surface || 'Floor'}</strong></span>
          <span class="labs-qa-telem-chip" id="labsQaHintText">${curDef.hint || curDef.label}</span>
        </div>

        <div class="labs-qa-toolbar" role="group" aria-label="Playback controls">
          <div class="labs-qa-toolbar-left">
            <button type="button" class="labs-mini-btn" id="btnLabsQaPrev" title="Previous action" aria-label="Previous action">${_labsIcon('chevronLeft', 15)}</button>
            <div class="qa-current-action" role="status">
              <strong id="labsQaSelectedLabel">${curDef.label}</strong>
              <span id="labsQaPosition"></span>
            </div>
            <button type="button" class="labs-mini-btn" id="btnLabsQaNext" title="Next action" aria-label="Next action">${_labsIcon('chevronRight', 15)}</button>
            <button type="button" class="labs-qa-toggle-btn" id="btnLabsQaAutoRun" title="Cycle through the visible actions" aria-pressed="false">
              ${_labsIcon('play', 13)} <span>Cycle</span>
            </button>
          </div>
          <div class="labs-qa-toolbar-right">
            <button type="button" class="labs-qa-toggle-btn ${this.qaHoldMode ? 'active' : ''}" id="btnLabsQaHold" aria-pressed="${this.qaHoldMode}" title="Keep the live action running">
              ${_labsIcon('activity', 13)} <span>Loop</span>
            </button>
            <button type="button" class="labs-qa-toggle-btn ${this.qaSyncOverlay ? 'active' : ''}" id="btnLabsQaSyncOverlay" aria-pressed="${this.qaSyncOverlay}" title="Mirror actions on the desktop shell">
              ${_labsIcon('globe', 13)} <span>Sync desktop</span>
            </button>
            <button type="button" class="labs-mini-btn" id="btnLabsQaReset" title="Reset preview" aria-label="Reset preview">${_labsIcon('refresh', 15)}</button>
          </div>
        </div>

        <div class="labs-qa-filters">
          <div class="labs-qa-group-tabs" id="labsQaGroupTabs" role="group" aria-label="Action groups">
            ${groupTabsHtml}
          </div>
          <label class="labs-qa-search">
            ${_labsIcon('search', 14)}
            <input id="labsQaSearch" type="search" aria-label="Find an action in all groups" placeholder="Find an action" aria-keyshortcuts="Control+f Meta+f" />
          </label>
        </div>
        <div id="labsQaEmpty" class="panel-empty" role="status" hidden>
          No matching actions. <button type="button" id="btnLabsQaClear">Clear search</button>
        </div>

        <div class="labs-qa-actions-matrix" id="labsQaActionsMatrix">
          ${groupsHtml}
        </div>
      </section>
    `;
  }

  _bindQaBenchEvents() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;
    const bench = this.container.querySelector('#labsQaBenchCard');
    if (!bench) {
      this._cleanupQaLoop();
      return;
    }

    const byId = (id) => this.container.querySelector(`#${id}`);

    const shell = this._getQaCurrentShell();
    const card = this.app?.cardStore?.getCard?.(shell);
    const badge = byId('labsQaShellBadge');
    const name = shell.shortName || shell.name || 'GhostShell';
    const clean = name.includes('_') ? name.replace(/_shimeji$/, '').replaceAll('_', ' ')
      .replace(/\b[a-z]/g, letter => letter.toUpperCase()).replace(/\bHd\b/g, 'HD') : name;
    badge.textContent = badge.title = card?.isCustomized ? card.displayName : clean;

    // Change only the presentation. Both views keep their existing image nodes,
    // simulation and playback position throughout the switch.
    const bindChoice = (key, prop) => {
      const choices = bench.querySelectorAll('[data-qa-' + key + ']');
      for (const button of choices) {
        button.addEventListener('click', () => {
          this[prop] = bench.dataset[key] = button.getAttribute('data-qa-' + key);
          for (const item of choices) item.setAttribute('aria-pressed', String(item === button));
        });
      }
    };
    bindChoice('view', 'qaView');
    bindChoice('scene', 'qaScene');

    const holdBtn = byId('btnLabsQaHold');
    if (holdBtn) {
      holdBtn.addEventListener('click', () => {
        this.qaHoldMode = !this.qaHoldMode;
        if (this.qaEngine) this.qaEngine.setQaHoldMode(this.qaHoldMode);
        if (this.activeQaBehavior?.startsWith('clip_')) this.runQaBehavior(this.activeQaBehavior);
        holdBtn.classList.toggle('active', this.qaHoldMode);
        holdBtn.setAttribute('aria-pressed', String(this.qaHoldMode));
      });
    }

    const syncBtn = byId('btnLabsQaSyncOverlay');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => {
        if (this.qaSyncOverlay) this._releasePackPreview();
        this.qaSyncOverlay = !this.qaSyncOverlay;
        syncBtn.classList.toggle('active', this.qaSyncOverlay);
        syncBtn.setAttribute('aria-pressed', String(this.qaSyncOverlay));
      });
    }

    const autoBtn = byId('btnLabsQaAutoRun');
    if (autoBtn) {
      autoBtn.addEventListener('click', () => this.toggleQaAutoRun());
    }

    const prevBtn = byId('btnLabsQaPrev');
    if (prevBtn) prevBtn.addEventListener('click', () => this._stepQaBehavior(-1));

    const nextBtn = byId('btnLabsQaNext');
    if (nextBtn) nextBtn.addEventListener('click', () => this._stepQaBehavior(1));

    const resetBtn = byId('btnLabsQaReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.stopQaAutoRun();
        this.qaSearch = '';
        byId('labsQaSearch').value = '';
        this._setQaGroup(this.activeQaGroup);
        const engine = this._ensureQaEngine();
        if (engine) {
          engine.x = Math.round((engine.leftWallX + engine.rightWallX) / 2);
          engine.y = engine.floorY;
          engine.vx = 0;
          engine.vy = 0;
          engine.triggerAction(LABS_IDLE, { qaHold: this.qaHoldMode });
        }
        this.activeQaBehavior = LABS_IDLE;
        this._syncQaSelection(this._findQaBehaviorDef(LABS_IDLE));
        this._syncQaArenaFrame();
        if (this.qaSyncOverlay) {
          this._heldPackShellId = null;
          this._notifyCompanionAction('Stand', { qaHold: false });
        }
      });
    }

    const shPrev = byId('btnLabsQaShellPrev');
    if (shPrev && this.app && typeof this.app.cycleShell === 'function') {
      shPrev.addEventListener('click', () => this.app.cycleShell(-1));
    }

    const shNext = byId('btnLabsQaShellNext');
    if (shNext && this.app && typeof this.app.cycleShell === 'function') {
      shNext.addEventListener('click', () => this.app.cycleShell(1));
    }

    const deployBtn = byId('btnLabsQaDeployOverlay');
    if (deployBtn) {
      deployBtn.addEventListener('click', () => {
        if (this.app && typeof this.app.toggleCurrentDeployment === 'function') {
          this.app.toggleCurrentDeployment();
        } else if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.deployShell === 'function') {
          const curShell = this._getQaCurrentShell();
          window.ghostShellApi.deployShell(curShell.id);
        }
      });
    }

    const search = byId('labsQaSearch');
    search.value = this.qaSearch;
    const filter = () => {
      this.qaSearch = search.value;
      this._setQaGroup(this.activeQaGroup);
    };
    search.addEventListener('input', filter);
    const clearSearch = () => {
      search.value = '';
      filter();
      search.focus();
    };
    search.addEventListener('keydown', event => {
      if (event.key === 'Escape' && search.value) {
        event.preventDefault();
        clearSearch();
      }
    });
    byId('btnLabsQaClear').addEventListener('click', clearSearch);
    this._setQaGroup(this.activeQaGroup);
    this._updateCycleButton();

    bench.querySelectorAll('[data-qa-group-id]').forEach(tab => {
      tab.addEventListener('click', () => {
        search.value = this.qaSearch = '';
        this._setQaGroup(tab.dataset.qaGroupId);
        if (this.activeQaGroup !== 'all') {
          bench.querySelector('[data-qa-action-group]:not([hidden]) .panel-strip-toggle[aria-expanded=false]')?.click();
        }
      });
    });

    bench.querySelectorAll('[data-qa-behavior-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const bid = btn.getAttribute('data-qa-behavior-id');
        if (bid) this.runQaBehavior(bid);
      });
    });

    this._lastSyncReset();
    this._syncQaArenaFrame();
  }

  _setQaGroup(id) {
    this.activeQaGroup = id;
    if (!this.container?.querySelector?.('#labsQaBenchCard')) return;
    const query = this.qaSearch.trim().toLowerCase();
    const words = query.split(/\s+/);
    this.container.querySelectorAll('[data-qa-group-id]').forEach(item => {
      const selected = item.dataset.qaGroupId === (query ? 'all' : id);
      item.classList.toggle('active', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    // Keep the arena mounted while filtering. The same ordered list drives the
    // counter, keyboard buttons and automatic playback.
    this._visibleQaIds = [];
    this.container.querySelectorAll('[data-qa-action-group]').forEach(group => {
      const include = query || id === 'all' || group.dataset.qaActionGroup === id;
      const name = group.dataset.label;
      const start = this._visibleQaIds.length;
      group.querySelectorAll('[data-qa-behavior-id]').forEach(btn => {
        const text = (name + ' ' + btn.textContent + ' ' + btn.dataset.qaBehaviorId).toLowerCase();
        btn.hidden = !include || !words.every(word => text.includes(word));
        if (!btn.hidden) this._visibleQaIds.push(btn.dataset.qaBehaviorId);
      });
      group.hidden = start === this._visibleQaIds.length;
      group.filterStrip?.(query, this._visibleQaIds.length - start);
      if (!group.hidden && !query) globalThis.revealStripItem?.(group.querySelector('.active'));
    });
    const empty = !this._visibleQaIds.length;
    this.container.querySelector('#labsQaEmpty').hidden = !empty;
    this.container.querySelector('#labsQaActionsMatrix').hidden = empty;
    for (const id of ['btnLabsQaPrev', 'btnLabsQaNext', 'btnLabsQaAutoRun']) {
      this.container.querySelector('#' + id).disabled = empty;
    }
    if (empty && this.qaAutoRunning) this.stopQaAutoRun();
    this._updateQaPosition();
  }

  _updateQaPosition() {
    const label = this.container?.querySelector?.('#labsQaPosition');
    if (!label || !this._visibleQaIds) return;
    const index = this._visibleQaIds.indexOf(this.activeQaBehavior);
    const total = this._visibleQaIds.length;
    label.textContent = index < 0 ? total + (total === 1 ? ' action' : ' actions') : (index + 1) + ' / ' + total;
  }

  _syncQaSelection(def) {
    if (!this.container?.querySelectorAll) return;
    if (!this.qaSearch.trim() && this.activeQaGroup !== 'all' && this.activeQaGroup !== def.groupId && def.groupId !== 'custom') {
      this._setQaGroup(def.groupId);
    }
    this._updateQaPosition();
    this.container.querySelectorAll('[data-qa-behavior-id]').forEach(btn => {
      const current = btn.getAttribute('data-qa-behavior-id') === def.id;
      btn.classList.toggle('active', current);
      btn.setAttribute?.('aria-pressed', String(current));
      if (current) globalThis.revealStripItem?.(btn);
    });
  }

  _lastSyncReset() {
    this._qaLastActorSrc = '';
    this._qaLastBaseSrc = '';
  }

  _stepQaBehavior(delta) {
    const ids = this._visibleQaIds || this._getAllQaBehaviorDefs(this._getQaCurrentShell())
      .filter(def => this.activeQaGroup === 'all' || def.groupId === this.activeQaGroup)
      .map(def => def.id);
    if (!ids.length) return;
    const index = ids.indexOf(this.activeQaBehavior);
    const start = index < 0 && delta < 0 ? 0 : index;
    this.runQaBehavior(ids[(start + delta + ids.length) % ids.length]);
  }

  runQaBehavior(behaviorId, opts = {}) {
    const curShell = this._getQaCurrentShell();
    const def = this._findQaBehaviorDef(behaviorId, curShell);
    this.activeQaBehavior = def.id;
    this.activeBehavior = def.id;
    const engine = this._ensureQaEngine();
    if (engine) {
      engine.setQaHoldMode(this.qaHoldMode);
      engine.triggerAction(def.id, { qaHold: this.qaHoldMode, resetArena: true });
    }
    this._appendLog('kinematics', `Previewed ${def.label}.`);
    this._syncQaArenaFrame();

    this._syncQaSelection(def);

    if (this.qaSyncOverlay && opts.syncOverlay !== false) {
      this._heldPackShellId = this.qaHoldMode && def.id.startsWith('clip_') ? curShell.id : null;
      this._notifyCompanionAction(def.id, { qaHold: this.qaHoldMode });
    }
    return { behavior: def.id, engineState: engine ? engine.state : null };
  }

  _updateCycleButton() {
    const button = this.container?.querySelector?.('#btnLabsQaAutoRun');
    if (!button) return;
    const running = this.qaAutoRunning;
    button.classList.toggle('active', running);
    button.setAttribute('aria-pressed', String(running));
    button.innerHTML = `${_labsIcon(running ? 'stop' : 'play', 13)} <span>${running ? 'Stop' : 'Cycle'}</span>`;
  }

  toggleQaAutoRun() {
    if (this.qaAutoRunning) return this.stopQaAutoRun();
    if (!this._visibleQaIds?.length || !this.container?.querySelector?.('#labsQaArena')) return;
    this.qaAutoRunning = true;
    this._updateCycleButton();
    if (!this._visibleQaIds.includes(this.activeQaBehavior)) this._stepQaBehavior(1);
    this._qaAutoTimer = setInterval(() => this._stepQaBehavior(1), 2600);
  }

  stopQaAutoRun() {
    this.qaAutoRunning = false;
    if (this._qaAutoTimer) {
      clearInterval(this._qaAutoTimer);
      this._qaAutoTimer = null;
    }
    this._updateCycleButton();
  }

  _syncQaArenaFrame() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;
    const arenaEl = this.container.querySelector('#labsQaArena');
    const actorEl = this.container.querySelector('#labsQaActor');
    const actorImgEl = this.container.querySelector('#labsQaActorImg');
    const baseImgEl = this.container.querySelector('#labsQaBaseSpriteImg');
    if (!arenaEl || !actorEl) return;

    const curShell = this._getQaCurrentShell();
    const engine = this._ensureQaEngine();
    const def = this._findQaBehaviorDef(this.activeQaBehavior, curShell);
    const liveSrc = this._resolveQaLiveSprite(curShell, engine);
    const baseSrc = this._resolveQaBaseSprite(curShell, def, engine);

    this._syncQaStripImage(actorImgEl, liveSrc, curShell, '_qaLastActorSrc');
    this._syncQaStripImage(baseImgEl, baseSrc, curShell, '_qaLastBaseSrc');

    if (engine) {
      // Translate by the same fraction of the sprite as of the arena. CSS can
      // resize both at once without measuring layout or resetting the engine.
      const x = Math.max(0, Math.min(1, (engine.x - engine.leftWallX) / (engine.rightWallX - engine.leftWallX)));
      const y = Math.max(0, Math.min(1, (engine.y - engine.ceilingY) / (engine.floorY - engine.ceilingY)));
      actorEl.style.left = x * 100 + '%';
      actorEl.style.top = y * 100 + '%';
      actorEl.style.transform = 'translate(' + (-100 * x) + '%, ' + (-100 * y) + '%)';
      actorEl.style.setProperty?.('--contact', Math.max(0, 1 - (1 - y) * 3));
      if (actorImgEl) {
        const scaleFn = (typeof window !== 'undefined' && typeof window.getSpriteFacingScaleX === 'function')
          ? window.getSpriteFacingScaleX
          : ((_d, _s, fr) => (fr ? -1 : 1));
        const scaleX = scaleFn(curShell.assetDir, engine.state, engine.isFacingRight, false);
        actorImgEl.style.transform = `scaleX(${scaleX})`;
      }

      const st = engine.state;
      const gFloor = this.container.querySelector('#labsQaGuideFloor');
      const gLeft = this.container.querySelector('#labsQaGuideLeftWall');
      const gRight = this.container.querySelector('#labsQaGuideRightWall');
      const gCeil = this.container.querySelector('#labsQaGuideCeiling');
      if (gFloor) gFloor.classList.toggle('surface-active', engine.y >= engine.floorY - 2);
      if (gCeil) gCeil.classList.toggle('surface-active', st === 'crawl' || engine.y <= engine.ceilingY + 2);
      if (gLeft) gLeft.classList.toggle('surface-active', (st === 'climb' && !engine.isFacingRight) || engine.x <= engine.leftWallX + 2);
      if (gRight) gRight.classList.toggle('surface-active', (st === 'climb' && engine.isFacingRight) || engine.x >= engine.rightWallX - 2);

      const surface = st === 'crawl' ? 'Ceiling'
        : st === 'climb' ? (engine.isFacingRight ? 'Right Wall' : 'Left Wall')
          : engine.y < engine.floorY - 2 ? 'Air' : 'Floor';
      const write = (selector, text) => {
        const el = this.container.querySelector(selector);
        if (el && el.textContent !== text) el.textContent = text;
      };
      const selected = this.container.querySelector('#labsQaSelectedLabel');
      if (selected && selected.title !== def.label) selected.textContent = selected.title = def.label;
      if (!this.showDevHud) return;
      write('#labsQaTelemState', st);
      write('#labsQaTelemPos', `${Math.round(engine.x)}, ${Math.round(engine.y)}`);
      write('#labsQaTelemVel', `${Number(engine.vx || 0).toFixed(1)}, ${Number(engine.vy || 0).toFixed(1)}`);
      write('#labsQaTelemSurface', surface);
      write('#labsQaAssetFile', String(baseSrc || liveSrc).split('/').pop());
      write('#labsQaHintText', def.hint || def.label);
    }
  }

  _startQaLoop() {
    this._cleanupQaLoop();
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    if (!this.container || typeof this.container.querySelector !== 'function' || !this.container.querySelector('#labsQaArena')) return;

    this._qaLastTickMs = (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();

    const step = (now) => {
      if (!this.container || !this.container.querySelector('#labsQaArena')) {
        this._qaRafId = null;
        return;
      }
      const curNow = now || Date.now();
      const dt = Math.min(0.05, Math.max(0.008, (curNow - this._qaLastTickMs) / 1000));
      this._qaLastTickMs = curNow;
      if (this.qaEngine) {
        this.qaEngine.tick(dt);
      }
      this._syncQaArenaFrame();
      this._qaRafId = window.requestAnimationFrame(step);
    };

    this._qaRafId = window.requestAnimationFrame(step);
  }

  _cleanupQaLoop() {
    if (this._qaRafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this._qaRafId);
    }
    this._qaRafId = null;
  }

  destroy() {
    clearTimeout(this.streamTimeout);
    this._releasePackPreview();
    this.stopQaAutoRun();
    this._cleanupQaLoop();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { LabsComponent };
}
