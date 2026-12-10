/**
 * GhostShell 2.0 — Pure Single-Column `Labs` Workspace (`#tab-labs`)
 * Elevated Liquid-Glass Cards with Strictly Zero Borders (`border: none !important;`)
 *
 * Single-Column Sections (Zero 2-Column Grids, Zero Nested Scrollbars):
 *  - SECTION 01: Performance Governor, Frame Budget & Sensory Modalities
 *  - SECTION 02: Internal Homeostatic Drives, Boltzmann Action Sampler & Live Telemetry
 *  - SECTION 03: Spatial Physics, Ambient Light & Item Drop Lab
 *  - SECTION 04: Live Cognitive & Tool Call Simulators
 *  - SECTION 05: XML Behavior Test Bench & Inline Live Event / Consciousness Log
 */

const _LabsHudIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _labsIcon(name, size = 15, extraClass = '') {
  if (_LabsHudIcons && typeof _LabsHudIcons.renderHudIcon === 'function') {
    return _LabsHudIcons.renderHudIcon(name, size, extraClass);
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>`;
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
    this.activeCategory = 'all';
    this.behaviorSearchQuery = '';
    this.physicsFps = 24;
    this.activeMode = 'Clean';
    this.showDevHud = false;
    this.isDocked = false;
    this.lightingEnabled = true;
    this.activeBehavior = 'Stand';
    this.activeQaBehavior = 'walk_left';
    this.activeQaGroup = 'all';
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
    this.eventLog = [
      { time: '12:04:01', type: 'drives', text: 'Homeostatic equilibrium steady — Energy 82%, Curiosity 64%.' },
      { time: '12:04:08', type: 'kinematics', text: 'Boltzmann policy sampled Walk (p=0.38, τ=0.65) along Floor.' },
      { time: '12:04:19', type: 'tools', text: 'ResourcePriorityGovernor locked Clean 24Hz budget (1.4 ms / 41.7 ms).' }
    ];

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
            return await window.ghostShellApi.captureScreenThumbnail(opts);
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
        quickBtn.innerHTML = `${_labsIcon(isLit ? 'sparkles' : 'moonStar', 13)} <span>${isLit ? 'Lighting FX: ON' : 'Lighting FX: OFF'}</span>`;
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
  }

  spawnLabItem(itemType) {
    this._appendLog('tools', `Spawned test desktop item: ${itemType}.`);
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.spawnItem === 'function') {
        window.ghostShellApi.spawnItem(itemType);
      } else if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'spawn-item', itemType });
      }
    }
    if (this.app && this.app.settings && typeof this.app.settings.spawnDesktopItem === 'function') {
      this.app.settings.spawnDesktopItem(itemType);
    }
  }

  /* ========================================================================
     PURE SINGLE-COLUMN LABS SECTION BUILDERS
     ======================================================================== */

  _renderPageHeaderAndNav(curModeData, isLightingOn) {
    const categories = [
      { id: 'all', label: 'All' },
      { id: 'telemetry', label: 'Internal State & Telemetry' },
      { id: 'governor', label: 'Governor & Modalities' },
      { id: 'spatial', label: 'Physics & Drops' },
      { id: 'simulators', label: 'Simulators' },
      { id: 'bench', label: 'Behavior Bench & Logs' }
    ];

    return `
      <div class="labs-header-row">
        <div class="labs-header-titles">
          <span class="labs-main-title">Labs</span>
          <span class="labs-sub-caption">Inspect internal drives, Boltzmann action sampling, resource budgets, kinematic primitives, and live consciousness logs.</span>
        </div>
        <div class="labs-header-actions">
          <button type="button" class="settings-quick-lighting-pill ${isLightingOn ? 'active' : 'off'}" id="btnLabsQuickLighting" title="Toggle Ambient Light &amp; Shadows">
            ${_labsIcon(isLightingOn ? 'sparkles' : 'moonStar', 13)} <span>${isLightingOn ? 'Lighting FX: ON' : 'Lighting FX: OFF'}</span>
          </button>
          <div class="power-tier-pill" style="color: ${curModeData.powerColor}; background: ${curModeData.powerColor}22;" id="labsPowerTier">
            ${_labsIcon('zap', 12)} <span>${curModeData.power}</span>
          </div>
          <div class="dev-hud-chip ${this.showDevHud ? 'active' : ''}" id="toggleDevHud" title="Toggle Developer Telemetry HUD">
            <span>Dev HUD</span>
            <span class="dev-hud-dot"></span>
          </div>
        </div>
      </div>

      <div class="labs-category-filter-bar" role="tablist" aria-label="Labs Sections">
        ${categories.map(cat => `
          <button type="button" class="labs-category-pill ${this.activeCategory === cat.id ? 'active' : ''}" data-labs-category-pill="${cat.id}">
            <span>${cat.label}</span>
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
            <span class="section-head-title">Performance Governor &amp; Frame Budget</span>
          </div>
          <span class="section-meta-pill">${curModeData.targetFps} FPS Target</span>
        </div>

        <div class="perf-selector-box">
          <div class="labs-section-label">Performance Profile</div>
          <div class="mode-chips-row">
            ${Object.keys(this.modes).map(modeKey => {
              const m = this.modes[modeKey];
              const isSel = modeKey === this.activeMode;
              return `
                <button type="button" class="mode-chip ${isSel ? 'active' : ''}" data-mode="${modeKey}">
                  <span class="mode-chip-title">${_labsIcon(m.icon || 'sparkles', 13)} ${modeKey}</span>
                  <span class="mode-chip-fps">${m.targetFps} FPS</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="budget-gauge-card">
          <div class="budget-gauge-top">
            <span class="budget-card-title">Frame Budget Utilization</span>
            <span class="budget-card-metric" id="budgetCardMetric">
              ${curModeData.overhead.toFixed(1)} ms / ${curModeData.frameBudget.toFixed(1)} ms (${utilization}%)
            </span>
          </div>
          <div class="budget-progress-track">
            <div class="budget-progress-bar" id="budgetProgressBar" style="width: ${utilization}%;"></div>
          </div>
          <div class="budget-gauge-footer">
            <span class="budget-status-text">Status: Optimal</span>
            <span class="budget-cpu-text">+${curModeData.cpu.toFixed(1)}% CPU Overhead</span>
          </div>
        </div>

        ${this._renderSensoryModalitiesGovernorBlock()}
      </section>
    `;
  }

  _renderSensoryModalitiesGovernorBlock() {
    const modalities = (this.sensoryRegistry && typeof this.sensoryRegistry.listModalities === 'function')
      ? this.sensoryRegistry.listModalities()
      : [];
    const shieldPaused = Boolean(this.permissionGate && this.permissionGate.privacyShieldPaused);

    return `
      <div class="sensory-governor-panel" id="sensoryGovernorPanel">
        <div class="sensory-governor-header">
          <div class="sensory-governor-titles">
            <span class="labs-section-label">Sensory Modalities &amp; Priority Stack</span>
            <span class="sensory-governor-sub">Single-column channel list — hover any row to adjust resource priority</span>
          </div>
          <button type="button" class="privacy-shutter-pill ${shieldPaused ? 'paused' : 'active'}" id="btnPrivacyShutter" title="Global Privacy Shutter">
            ${_labsIcon(shieldPaused ? 'shieldOff' : 'shieldCheck', 14)}
            <span>${shieldPaused ? 'Privacy Shutter: PAUSED' : 'Privacy Gate: READY'}</span>
          </button>
        </div>

        <div class="modality-cards-grid single-col-stack">
          ${modalities.map((mod) => {
            const isOn = Boolean(mod.enabled) && !shieldPaused;
            const permLabel = String(mod.permission || 'UNASKED').replace(/_/g, ' ');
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
                    <button type="button" class="modality-perm-pill perm-${String(mod.permission || 'UNASKED').toLowerCase()}" data-modality-perm="${mod.id}" title="Click to cycle permission state">
                      ${permLabel}
                    </button>
                    <input type="checkbox" class="styled-checkbox modality-toggle-chk" data-modality-toggle="${mod.id}" ${mod.enabled ? 'checked' : ''} aria-label="Toggle ${mod.displayName}" />
                  </div>
                </div>
                <div class="modality-hover-meta">
                  <span class="modality-meta-badge">Priority P${mod.priority}</span>
                  <span class="modality-meta-badge quality-${String(mod.qualityLevel || 'FULL').toLowerCase()}">${mod.qualityLevel || 'FULL'}</span>
                  <span class="modality-meta-cost">+${estMs}ms · +${estCpu}% CPU</span>
                  <input type="range" min="10" max="100" step="5" value="${mod.priority}" class="modality-priority-slider" data-modality-priority="${mod.id}" title="Adjust resource priority (${mod.priority})" />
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
            <span class="section-head-title">Internal Homeostatic State, Boltzmann Sampler &amp; Telemetry</span>
          </div>
          <span class="sync-status-badge">LIVE</span>
        </div>

        <div class="labs-subcard single-col-stack">
          <div class="settings-label-split">
            <span class="labs-section-label">Internal Homeostatic Drives</span>
            <span class="settings-label-meta">Adjust drives to observe action distribution shifts</span>
          </div>
          ${driveRows.map(dr => `
            <div class="labs-drive-row">
              <div class="labs-drive-header">
                <span class="labs-drive-name">${dr.label}</span>
                <span class="labs-drive-val" id="labsDriveVal_${dr.key}">${Math.round(dr.val * 100)}%</span>
              </div>
              <input type="range" class="styled-range" min="0" max="100" value="${Math.round(dr.val * 100)}" data-labs-drive="${dr.key}" />
            </div>
          `).join('')}
        </div>

        <div class="labs-subcard single-col-stack">
          <div class="settings-label-split">
            <span class="labs-section-label">Boltzmann Action Policy Sampler</span>
            <button type="button" class="ghost-pill-btn" id="btnSampleBoltzmann">Sample Next Action</button>
          </div>
          <div class="labs-drive-row">
            <div class="labs-drive-header">
              <span>Exploration Softmax Temperature (τ)</span>
              <span class="labs-drive-val" id="labsTauVal">${this.boltzmannTau.toFixed(2)}</span>
            </div>
            <input type="range" class="styled-range" id="labsBoltzmannTauSlider" min="15" max="150" step="5" value="${Math.round(this.boltzmannTau * 100)}" />
          </div>
          <div class="boltzmann-bars-stack" id="boltzmannBarsStack">
            ${probs.map(p => `
              <div class="boltzmann-prob-row">
                <span class="boltzmann-act-name">${p.action}</span>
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
            <span class="stat-card-title">Contact Surface</span>
            <span class="stat-card-value" id="telemSurface" style="color: #10B981;">${this.contactSurface}</span>
          </div>
          <div class="telemetry-stat-row">
            <span class="stat-card-title">Active Behavior</span>
            <span class="stat-card-value" id="telemBehavior" style="color: #F59E0B;">${this.activeBehavior}</span>
          </div>
          <div class="telemetry-stat-row">
            <span class="stat-card-title">Physics Loop</span>
            <span class="stat-card-value" id="telemLoop">${this.physicsFps} Hz</span>
          </div>
        </div>

        ${this._renderConsciousnessAndWorldTelemetryRow()}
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
          <span class="stat-card-value" id="telemWorldPhase" style="color: #38BDF8;">${worldSnap.phase}</span>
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
            <span class="section-head-title">Physics Loop Frequency, Ambient Light &amp; Item Drops</span>
          </div>
        </div>

        <div class="settings-highlight-toggle-card">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Ambient Light &amp; Contact Shadows</span>
              <span class="settings-switch-sub">Toggle ambient shell aura, rim light, and floor contact shadow</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkLabsLighting" ${isLightingOn ? 'checked' : ''} />
          </div>
        </div>

        <div class="labs-subsection-label">SPATIAL MOVEMENT MODE</div>
        <div class="segmented-pills-row">
          <button type="button" class="config-toggle-pill ${!this.isDocked ? 'active' : ''}" id="btnAutoPhysics">
            AUTO PHYSICS
          </button>
          <button type="button" class="config-toggle-pill ${this.isDocked ? 'active' : ''}" id="btnDockedPlace">
            DOCKED IN PLACE
          </button>
        </div>

        <div class="labs-subsection-label">PHYSICS LOOP REFRESH FREQUENCY</div>
        <div class="freq-chips-row">
          ${[
            { fps: 24, sub: 'Clean' },
            { fps: 30, sub: 'Eco' },
            { fps: 60, sub: 'Balanced' },
            { fps: 90, sub: 'Turbo' },
            { fps: 120, sub: 'Ultra' }
          ].map(item => `
            <button type="button" class="freq-chip ${this.physicsFps === item.fps ? 'active' : ''}" data-fps="${item.fps}">
              <span class="freq-val">${item.fps}Hz</span>
              <span class="freq-sub">${item.sub}</span>
            </button>
          `).join('')}
        </div>

        <div class="labs-subsection-label">QUICK FORAGING ITEM DROP TEST</div>
        <div class="settings-segmented-row">
          <button type="button" class="settings-item-drop-btn" id="btnLabsSpawnCoin" data-labs-spawn-item="coin">
            ${_labsIcon('coin', 14)} <span>Test Coin Drop</span>
          </button>
          <button type="button" class="settings-item-drop-btn" id="btnLabsSpawnMeat" data-labs-spawn-item="meat">
            ${_labsIcon('meat', 14)} <span>Test Meat Drop</span>
          </button>
          <button type="button" class="settings-item-drop-btn" id="btnLabsSpawnFood" data-labs-spawn-item="food">
            ${_labsIcon('snack', 14)} <span>Test Treat Drop</span>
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
            <span class="section-head-title">One-Shot Speech Stream &amp; Tool Call Simulators</span>
          </div>
        </div>

        <div class="sim-buttons-row">
          <button type="button" class="sim-action-btn primary" id="btnSimulateStream">
            Stream Talk to Shell
          </button>
          <button type="button" class="sim-action-btn secondary" id="btnSimulateTool">
            Simulate Tool Call
          </button>
        </div>

        <div class="sim-output-box" id="simOutputBox" style="display: ${this.streamOutput || this.toolOutput ? 'flex' : 'none'};">
          <div class="sim-output-header">SIMULATION OUTPUT</div>
          <div class="sim-output-stream" id="simStreamText" style="display: ${this.streamOutput ? 'block' : 'none'};">
            Speech Stream: "${this.streamOutput || ''}"
          </div>
          <div class="sim-output-tool" id="simToolText" style="display: ${this.toolOutput ? 'block' : 'none'};">
            Tool Result: ${this.toolOutput || ''}
          </div>
        </div>
      </section>
    `;
  }

  _renderBehaviorBenchSection() {
    const visibleLogs = this.logFilter === 'all'
      ? this.eventLog
      : this.eventLog.filter(entry => entry.type === this.logFilter);

    return `
      <section class="labs-section-card behavior-test-bench single-col-card" data-labs-category="bench">
        <div class="section-head-row">
          <div class="test-bench-header">
            <span class="section-step-badge">SECTION 05 • KINEMATIC SEQUENCES &amp; LOGS</span>
            <span class="test-bench-title">XML Behavior Test Bench</span>
            <span class="test-bench-subtitle">Tap any behavior primitive below to trigger live kinematics on your active shell</span>
          </div>
          <input
            type="text"
            class="settings-text-input labs-search-input"
            id="labsBehaviorSearchInput"
            value="${this.behaviorSearchQuery || ''}"
            placeholder="Filter behaviors (e.g. Climb, Sit, Split)..."
          />
        </div>

        ${this._renderBehaviorCategory('Locomotion', this.locomotion)}
        ${this._renderBehaviorCategory('Rest & Lounging', this.resting)}
        ${this._renderBehaviorCategory('Acrobatics & Climbs', this.acrobatics)}
        ${this._renderBehaviorCategory('Items & Interactions', this.interactive)}
        ${this._renderBehaviorCategory('Composed Sequences', this.composed)}

        <div class="labs-subcard single-col-stack" id="labsLiveEventLog">
          <div class="settings-label-split">
            <span class="labs-section-label">Live Event &amp; Consciousness Log</span>
            <div class="labs-log-filter-pills">
              ${['all', 'kinematics', 'drives', 'tools'].map(f => `
                <button type="button" class="ghost-pill-btn ${this.logFilter === f ? 'active' : ''}" data-labs-log-filter="${f}">
                  ${f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              `).join('')}
              <button type="button" class="ghost-pill-btn" id="btnClearLabsLog">Clear</button>
            </div>
          </div>
          <div class="labs-event-log-rows">
            ${visibleLogs.length === 0 ? `<div class="labs-log-empty">No events recorded for this filter.</div>` : visibleLogs.map(entry => `
              <div class="labs-log-row">
                <span class="labs-log-time">${entry.time}</span>
                <span class="labs-log-tag tag-${entry.type}">${entry.type}</span>
                <span class="labs-log-msg">${entry.text}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    `;
  }

  _renderBehaviorCategory(title, actions) {
    const q = (this.behaviorSearchQuery || '').trim().toLowerCase();
    const visibleActions = q
      ? actions.filter(a => a.toLowerCase().includes(q))
      : actions;

    return `
      <div class="behavior-category-block" data-behavior-group="${title}">
        <div class="settings-label-split">
          <span class="behavior-category-title">${title}</span>
          <span class="settings-label-meta">${visibleActions.length} actions</span>
        </div>
        <div class="behavior-chips-wrap">
          ${visibleActions.map(action => `
            <div class="behavior-action-chip ${action === this.activeBehavior ? 'active' : ''}" data-action="${action}">
              ${action}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  render() {
    if (!this.container) return;

    const curModeData = this.modes[this.activeMode] || this.modes.Balanced;
    const utilization = Math.min(100, Math.round((curModeData.overhead / curModeData.frameBudget) * 100));
    const isLightingOn = this._isLightingActive();
    this.lightingEnabled = isLightingOn;

    const prevScrollTop = this.container.scrollTop || 0;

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

    this._bindEvents();
    if (this.activeCategory !== 'all') {
      this.setCategoryFilter(this.activeCategory);
    }
    if (prevScrollTop > 0) {
      this.container.scrollTop = prevScrollTop;
    }
  }

  _filterBehaviorChipsDom(query) {
    this.behaviorSearchQuery = query || '';
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;
    const q = this.behaviorSearchQuery.trim().toLowerCase();
    this.container.querySelectorAll('.behavior-action-chip[data-action]').forEach(chip => {
      const act = (chip.getAttribute('data-action') || '').toLowerCase();
      chip.style.display = (!q || act.includes(q)) ? '' : 'none';
    });
  }

  _refreshBoltzmannDom() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;
    const stack = this.container.querySelector('#boltzmannBarsStack');
    if (!stack) return;
    const probs = this._computeBoltzmannProbabilities();
    stack.innerHTML = probs.map(p => `
      <div class="boltzmann-prob-row">
        <span class="boltzmann-act-name">${p.action}</span>
        <div class="boltzmann-bar-track">
          <div class="boltzmann-bar-fill" style="width: ${Math.round(p.prob * 100)}%;"></div>
        </div>
        <span class="boltzmann-act-pct">${Math.round(p.prob * 100)}%</span>
      </div>
    `).join('');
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

    this.container.querySelectorAll('[data-labs-category-pill]').forEach(pill => {
      pill.addEventListener('click', () => {
        const cat = pill.getAttribute('data-labs-category-pill');
        this.setCategoryFilter(cat);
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
        this.render();
      });
    }

    // Event log filters
    this.container.querySelectorAll('[data-labs-log-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.logFilter = btn.getAttribute('data-labs-log-filter') || 'all';
        this.render();
      });
    });

    const btnClearLog = byId('btnClearLabsLog');
    if (btnClearLog) {
      btnClearLog.addEventListener('click', () => {
        this.eventLog = [];
        this.render();
      });
    }

    const btnQuickLight = byId('btnLabsQuickLighting');
    if (btnQuickLight) {
      btnQuickLight.addEventListener('click', () => {
        const next = !this._isLightingActive();
        this.setLightingEnabled(next, true);
        this.render();
      });
    }

    const chkLabsLighting = byId('chkLabsLighting');
    if (chkLabsLighting) {
      chkLabsLighting.addEventListener('change', (e) => {
        this.setLightingEnabled(Boolean(e.target.checked), true);
        this.render();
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

    this.container.querySelectorAll('[data-modality-perm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const modId = btn.getAttribute('data-modality-perm');
        this.cycleModalityPermission(modId);
      });
    });

    this.container.querySelectorAll('[data-modality-priority]').forEach(slider => {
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
      });
    }

    const btnAuto = byId('btnAutoPhysics');
    const btnDock = byId('btnDockedPlace');
    if (btnAuto && btnDock) {
      btnAuto.addEventListener('click', () => {
        this.isDocked = false;
        btnAuto.classList.add('active');
        btnDock.classList.remove('active');
        this._notifyCompanionAction('pin', false);
      });
      btnDock.addEventListener('click', () => {
        this.isDocked = true;
        btnDock.classList.add('active');
        btnAuto.classList.remove('active');
        this._notifyCompanionAction('pin', true);
      });
    }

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

    this.container.querySelectorAll('.behavior-action-chip[data-action]').forEach(chip => {
      chip.addEventListener('click', () => {
        const action = chip.getAttribute('data-action');
        this.triggerBehaviorAction(action);
      });
    });
  }

  setMode(modeKey) {
    if (!this.modes[modeKey]) return;
    this.activeMode = modeKey;
    const modeData = this.modes[modeKey];
    this.physicsFps = modeData.targetFps;
    this._appendLog('tools', `Governor profile switched to ${modeKey} (${modeData.targetFps} FPS).`);
    if (this.resourceGovernor && typeof this.resourceGovernor.applyProfile === 'function') {
      this.resourceGovernor.applyProfile(modeKey.toUpperCase());
    }
    if (this.container) this.render();

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ fps: modeData.targetFps, governor_profile: modeKey.toUpperCase() });
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({
          type: 'governor-profile-updated',
          profileId: modeKey.toUpperCase()
        });
        window.ghostShellApi.notifyOverlay({
          type: 'settings-updated',
          settings: { fps: modeData.targetFps }
        });
      }
    }
  }

  setPhysicsFps(fps) {
    this.physicsFps = fps;
    if (fps <= 24) this.activeMode = 'Clean';
    else if (fps <= 30) this.activeMode = 'Eco';
    else if (fps <= 60) this.activeMode = 'Balanced';
    else if (fps <= 90) this.activeMode = 'Turbo';
    else this.activeMode = 'Ultra';
    if (this.resourceGovernor && typeof this.resourceGovernor.applyProfile === 'function') {
      this.resourceGovernor.applyProfile(this.activeMode.toUpperCase());
    }
    if (this.container) this.render();

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ fps, governor_profile: this.activeMode.toUpperCase() });
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({
          type: 'settings-updated',
          settings: { fps }
        });
      }
    }
  }

  setPrivacyShield(paused) {
    const next = Boolean(paused);
    this._appendLog('tools', next ? 'Privacy Shutter engaged — perception paused.' : 'Privacy Gate ready.');
    if (this.permissionGate && typeof this.permissionGate.setPrivacyShield === 'function') {
      this.permissionGate.setPrivacyShield(next);
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.setPrivacyShield === 'function') {
        window.ghostShellApi.setPrivacyShield(next);
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'privacy-shield-updated', paused: next });
      }
    }
    if (this.container) this.render();
  }

  setModalityEnabled(modalityId, enabled) {
    const isOn = Boolean(enabled);
    if (this.resourceGovernor && typeof this.resourceGovernor.setChannelEnabled === 'function') {
      this.resourceGovernor.setChannelEnabled(modalityId, isOn);
    }
    if (isOn && this.permissionGate && typeof this.permissionGate.getPermission === 'function') {
      const curPerm = this.permissionGate.getPermission(modalityId);
      if (curPerm === 'UNASKED' || curPerm === 'IMPLICIT_USER_INTENT') {
        this.permissionGate.setPermission(modalityId, 'SESSION_ONLY');
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.setModalityPermission === 'function') {
          window.ghostShellApi.setModalityPermission(modalityId, 'SESSION_ONLY');
        }
      }
    }
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
      window.ghostShellApi.notifyOverlay({
        type: 'governor-channel-updated',
        channelId: modalityId,
        enabled: isOn
      });
    }
    if (this.container) this.render();
  }

  cycleModalityPermission(modalityId) {
    if (!this.permissionGate) return;
    const order = ['UNASKED', 'SESSION_ONLY', 'GRANTED', 'DENIED'];
    const cur = this.permissionGate.getPermission(modalityId);
    const idx = order.indexOf(cur);
    const nextState = order[(idx + 1) % order.length];
    this.permissionGate.setPermission(modalityId, nextState);

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.setModalityPermission === 'function') {
        window.ghostShellApi.setModalityPermission(modalityId, nextState);
      }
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
      const metricsEl = document.getElementById('telemWorldMetrics');
      if (metricsEl && telemetry.worldAi) {
        metricsEl.textContent = `Flow ${Math.round((telemetry.worldAi.flowStateScore || 0) * 100)}% • Excitement ${Math.round((telemetry.worldAi.excitement || 0) * 100)}%`;
      }
    }
  }

  simulateStreamingSpeech() {
    if (this.isStreaming) return;
    this.isStreaming = true;
    this._appendLog('tools', 'Dispatched streaming speech stimulus to active shell.');

    const streamBox = (typeof document !== 'undefined') ? document.getElementById('simStreamText') : null;
    const outBox = (typeof document !== 'undefined') ? document.getElementById('simOutputBox') : null;
    if (outBox) outBox.style.display = 'flex';
    if (streamBox) streamBox.style.display = 'block';

    const fullMessage = `Streaming tokens from Gemini: Ready and focused! Let's build something extraordinary today.`;
    const words = fullMessage.split(' ');
    let currentIdx = 0;
    this.streamOutput = '';

    const interval = setInterval(() => {
      if (currentIdx < words.length) {
        this.streamOutput += (currentIdx > 0 ? ' ' : '') + words[currentIdx];
        if (streamBox) streamBox.textContent = `Speech Stream: "${this.streamOutput}"`;
        currentIdx++;
      } else {
        clearInterval(interval);
        this.isStreaming = false;
      }
    }, 55);

    if (this.app && this.app.stage && typeof this.app.stage.triggerJump === 'function') {
      this.app.stage.triggerJump();
    }
  }

  simulateToolCall() {
    const testCases = [
      { tool: 'change_pose', param: 'Jumping', action: 'jump', notice: 'Kinematic leap triggered' },
      { tool: 'say_dialogue', param: 'Ready when you are!', action: 'cheer', notice: 'Speech bubble updated' },
      { tool: 'recenter', param: 'center', action: 'center', notice: 'Position aligned to display origin' },
      { tool: 'change_pose', param: 'SitAndDangleLegs', action: 'sit', notice: 'Resting kinematics active' }
    ];

    const currentCase = testCases[this.toolCycleIndex % testCases.length];
    this.toolCycleIndex++;

    const latencyMs = Math.round(12 + Math.random() * 8);
    this.toolOutput = `[PASSED in ${latencyMs}ms] ${currentCase.tool} ➔ ${currentCase.notice}`;
    this._appendLog('tools', this.toolOutput);

    const outBox = (typeof document !== 'undefined') ? document.getElementById('simOutputBox') : null;
    const toolBox = (typeof document !== 'undefined') ? document.getElementById('simToolText') : null;
    if (outBox) outBox.style.display = 'flex';
    if (toolBox) {
      toolBox.style.display = 'block';
      toolBox.textContent = `Tool Result: ${this.toolOutput}`;
    }

    if (currentCase.tool === 'say_dialogue') {
      const bubble = (typeof document !== 'undefined') ? document.getElementById('stageDialogueBubble') : null;
      if (bubble) bubble.textContent = currentCase.param;
      this.triggerBehaviorAction('ThrowIe');
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function') {
        const curShell = this.app ? this.app.getCurrentShell() : { id: 'luffy_shimeji' };
        window.ghostShellApi.triggerAction(curShell.id, 'cheer');
      }
    } else if (currentCase.tool === 'recenter') {
      this.triggerBehaviorAction('center');
    } else {
      this.triggerBehaviorAction(currentCase.param);
    }
  }

  triggerBehaviorAction(actionName) {
    this.activeBehavior = actionName;
    this._appendLog('kinematics', `Triggered XML behavior primitive: ${actionName}.`);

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
        chip.classList.toggle('active', chip.getAttribute('data-action') === actionName);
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
    const solos = (EngineCls && typeof EngineCls.getCharacterSoloActions === 'function')
      ? EngineCls.getCharacterSoloActions(physDir)
      : [];

    const groups = [
      {
        id: 'floor',
        label: 'Floor Locomotion',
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
        label: 'Walls & Climb',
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
          { id: 'jump_to_top_ledge', label: 'Top Ledge Dangle', surface: 'Ceiling', hint: 'Jump to screen top edge and dangle legs' },
          { id: 'jump_to_window_ledge', label: 'Jump Window Ledge', surface: 'Window Ledge', hint: 'Leap onto active window top bezel and perch' },
          { id: 'climb_window_left', label: 'Climb Window Left', surface: 'Window Edge', hint: 'Scale open window left side and mantle onto ledge' }
        ]
      },
      {
        id: 'air',
        label: 'Jumps, Float & Land',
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
        label: 'Poses & Specials',
        actions: [
          { id: 'Stand', label: 'Idle / Stand', surface: 'Floor', hint: 'Baseline idle resting loop' },
          { id: 'Sit', label: 'Sit', surface: 'Floor', hint: 'Seated rest posture' },
          { id: 'SitAndDangleLegs', label: 'Dangle Legs', surface: 'Floor', hint: 'Edge sit / dangle animation' },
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

    return groups;
  }

  _findQaBehaviorDef(behaviorId, shell) {
    const target = String(behaviorId || 'walk_left');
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
      this.qaEngine = new EngineCls({
        width: 440,
        height: 220,
        size: 76,
        scale: 0.65,
        floorY: 220 - 76,
        ceilingY: 0,
        leftWallX: 0,
        rightWallX: 440 - 76,
        hasGravity: true,
        cadenceMode: 'Active',
        characterDir: physDir
      });
      this._qaEngineShellId = shellId;
      this.qaEngine.setQaHoldMode(this.qaHoldMode);
      this.qaEngine.triggerAction(this.activeQaBehavior || 'walk_left', { qaHold: this.qaHoldMode, resetArena: true });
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

  _resolveQaBaseSprite(shell, qaDef, engine) {
    const dataMod = this._getQaDataModule();
    const rawDir = (shell && shell.assetDir) ? shell.assetDir : 'ghostshell';
    const physDir = (dataMod && typeof dataMod.resolvePhysicalCharDir === 'function')
      ? dataMod.resolvePhysicalCharDir(rawDir)
      : rawDir;
    const dir = (dataMod && typeof dataMod.getShellAssetBasePath === 'function')
      ? dataMod.getShellAssetBasePath(shell || physDir)
      : `../../assets/characters/${physDir}`;
    const stageProto = this._getQaStageProto();
    const actId = (qaDef && qaDef.id) ? qaDef.id : (this.activeQaBehavior || 'walk_left');

    if (qaDef && qaDef.gif) {
      return this._toQaStripUrl(shell, `${dir}/${qaDef.gif}`);
    }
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
      : `../../assets/characters/${physDir}`;
    const st = engine.state;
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
    const engine = this._ensureQaEngine();
    const curDef = this._findQaBehaviorDef(this.activeQaBehavior, curShell);
    const baseSrc = this._resolveQaBaseSprite(curShell, curDef, engine);
    const liveSrc = this._resolveQaLiveSprite(curShell, engine);
    const filteredGroups = (this.activeQaGroup === 'all')
      ? groups
      : groups.filter(g => g.id === this.activeQaGroup);

    const groupTabsHtml = [
      { id: 'all', label: 'All' },
      ...groups.map(g => ({ id: g.id, label: g.label }))
    ].map(tab => `
      <button type="button" class="labs-qa-group-tab ${this.activeQaGroup === tab.id ? 'active' : ''}" data-qa-group-id="${tab.id}">
        ${tab.label}
      </button>
    `).join('');

    const groupsHtml = filteredGroups.map(grp => `
      <div class="labs-qa-action-group" data-qa-action-group="${grp.id}">
        <div class="labs-qa-action-group-title">${grp.label}</div>
        <div class="labs-qa-action-pills">
          ${grp.actions.map(act => `
            <button type="button"
              class="labs-qa-action-pill ${this.activeQaBehavior === act.id ? 'active' : ''}"
              data-qa-behavior-id="${act.id}"
              title="${act.hint || act.label}">
              <span>${act.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `).join('');

    const initX = engine ? Math.round(engine.x) : 180;
    const initY = engine ? Math.round(engine.y) : 144;
    const initState = engine ? engine.state : 'walk';
    const scaleFn = (typeof window !== 'undefined' && typeof window.getSpriteFacingScaleX === 'function')
      ? window.getSpriteFacingScaleX
      : ((_d, _s, fr) => (fr ? -1 : 1));
    const initFacing = engine ? scaleFn(curShell.assetDir, initState, engine.isFacingRight, false) : 1;

    return `
      <div class="labs-section-card labs-qa-bench-card" id="labsQaBenchCard" data-labs-category="all bench behaviors">
        <div class="labs-section-header">
          <div class="labs-section-title-group">
            <span class="labs-section-badge">QA TEST BENCH • LIVE BEHAVIOR &amp; ANIMATION LAB</span>
            <h3>Surface Kinematics &amp; Base Animation Verifier</h3>
          </div>
          <div class="labs-qa-header-controls">
            <button type="button" class="labs-mini-btn" id="btnLabsQaShellPrev" title="Previous Companion">&larr;</button>
            <span class="labs-qa-shell-badge" id="labsQaShellBadge">${curShell.shortName || curShell.name || 'GhostShell'}</span>
            <button type="button" class="labs-mini-btn" id="btnLabsQaShellNext" title="Next Companion">&rarr;</button>
            <button type="button" class="labs-mini-btn" id="btnLabsQaDeployOverlay" title="Deploy shell to Desktop Overlay">Deploy Overlay</button>
          </div>
        </div>

        <div class="labs-qa-toolbar">
          <div class="labs-qa-toolbar-left">
            <button type="button" class="labs-qa-toggle-btn ${this.qaHoldMode ? 'active' : ''}" id="btnLabsQaHold">
              ${_labsIcon('activity', 13)} <span>Hold / Loop: ${this.qaHoldMode ? 'ON' : 'OFF'}</span>
            </button>
            <button type="button" class="labs-qa-toggle-btn ${this.qaSyncOverlay ? 'active' : ''}" id="btnLabsQaSyncOverlay">
              ${_labsIcon('globe', 13)} <span>Sync Overlay: ${this.qaSyncOverlay ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <div class="labs-qa-toolbar-right">
            <button type="button" class="labs-qa-toggle-btn ${this.qaAutoRunning ? 'active' : ''}" id="btnLabsQaAutoRun">
              ${_labsIcon('zap', 13)} <span>${this.qaAutoRunning ? 'Stop Cycle' : 'Run All'}</span>
            </button>
            <button type="button" class="labs-mini-btn" id="btnLabsQaPrev">Prev</button>
            <button type="button" class="labs-mini-btn" id="btnLabsQaNext">Next</button>
            <button type="button" class="labs-mini-btn" id="btnLabsQaReset">Reset Center</button>
          </div>
        </div>

        <div class="labs-qa-stage-grid">
          <div class="labs-qa-panel labs-qa-live-panel">
            <div class="labs-qa-panel-header">
              <span>LIVE BOUNDED PHYSICS PREVIEW</span>
              <span class="labs-qa-selected-pill" id="labsQaSelectedLabel">${curDef.label}</span>
            </div>
            <div class="labs-qa-arena" id="labsQaArena">
              <div class="labs-qa-guide labs-qa-guide-ceiling" id="labsQaGuideCeiling">CEILING</div>
              <div class="labs-qa-guide labs-qa-guide-left" id="labsQaGuideLeftWall">L</div>
              <div class="labs-qa-guide labs-qa-guide-right" id="labsQaGuideRightWall">R</div>
              <div class="labs-qa-guide labs-qa-guide-floor" id="labsQaGuideFloor">FLOOR</div>
              <div class="labs-qa-actor" id="labsQaActor" style="left:${initX}px; top:${initY}px; width:76px; height:76px;">
                <img class="labs-qa-actor-img" id="labsQaActorImg" src="${liveSrc}" alt="Live QA Preview" style="transform:scaleX(${initFacing});" />
              </div>
            </div>
            <div class="labs-qa-telem-row">
              <span class="labs-qa-telem-chip">State: <strong id="labsQaTelemState">${initState}</strong></span>
              <span class="labs-qa-telem-chip">Pos: <strong id="labsQaTelemPos">${initX}, ${initY}</strong></span>
              <span class="labs-qa-telem-chip">Vel: <strong id="labsQaTelemVel">0.0, 0.0</strong></span>
              <span class="labs-qa-telem-chip">Surface: <strong id="labsQaTelemSurface">${curDef.surface || 'Floor'}</strong></span>
            </div>
          </div>

          <div class="labs-qa-panel labs-qa-base-panel">
            <div class="labs-qa-panel-header">
              <span>RAW BASE ANIMATION (ZERO MOTION / TRANSFORMS)</span>
              <span class="labs-qa-selected-pill" id="labsQaAssetFile">${String(baseSrc).split('/').pop()}</span>
            </div>
            <div class="labs-qa-base-viewport" id="labsQaBaseViewport">
              <img class="labs-qa-base-img" id="labsQaBaseSpriteImg" src="${baseSrc}" alt="Raw Base Animation" />
            </div>
            <div class="labs-qa-telem-row">
              <span class="labs-qa-telem-chip">Hint: <strong id="labsQaHintText">${curDef.hint || curDef.label}</strong></span>
            </div>
          </div>
        </div>

        <div class="labs-qa-group-tabs" id="labsQaGroupTabs">
          ${groupTabsHtml}
        </div>

        <div class="labs-qa-actions-matrix" id="labsQaActionsMatrix">
          ${groupsHtml}
        </div>
      </div>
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

    const holdBtn = byId('btnLabsQaHold');
    if (holdBtn) {
      holdBtn.addEventListener('click', () => {
        this.qaHoldMode = !this.qaHoldMode;
        if (this.qaEngine) this.qaEngine.setQaHoldMode(this.qaHoldMode);
        holdBtn.classList.toggle('active', this.qaHoldMode);
        holdBtn.innerHTML = `${_labsIcon('activity', 13)} <span>Hold / Loop: ${this.qaHoldMode ? 'ON' : 'OFF'}</span>`;
      });
    }

    const syncBtn = byId('btnLabsQaSyncOverlay');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => {
        this.qaSyncOverlay = !this.qaSyncOverlay;
        syncBtn.classList.toggle('active', this.qaSyncOverlay);
        syncBtn.innerHTML = `${_labsIcon('globe', 13)} <span>Sync Overlay: ${this.qaSyncOverlay ? 'ON' : 'OFF'}</span>`;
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
        const engine = this._ensureQaEngine();
        if (engine) {
          engine.x = Math.round((engine.bounds.width - engine.size) * 0.5);
          engine.y = engine.floorY;
          engine.vx = 0;
          engine.vy = 0;
          engine.triggerAction('Stand', { qaHold: this.qaHoldMode });
        }
        this.activeQaBehavior = 'Stand';
        this._syncQaArenaFrame();
        if (this.qaSyncOverlay) {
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

    bench.querySelectorAll('[data-qa-group-id]').forEach(tab => {
      tab.addEventListener('click', () => {
        this.activeQaGroup = tab.getAttribute('data-qa-group-id') || 'all';
        this.render();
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
    this._startQaLoop();
  }

  _lastSyncReset() {
    this._qaLastActorSrc = '';
    this._qaLastBaseSrc = '';
  }

  _stepQaBehavior(delta) {
    const curShell = this._getQaCurrentShell();
    const list = this._getAllQaBehaviorDefs(curShell);
    if (!list.length) return;
    const idx = list.findIndex(a => a.id === this.activeQaBehavior);
    const nextIdx = (idx < 0) ? 0 : (idx + delta + list.length) % list.length;
    this.runQaBehavior(list[nextIdx].id);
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
    this._appendLog('kinematics', `QA Bench triggered: ${def.label} (${def.id}).`);
    this._syncQaArenaFrame();

    if (this.container && typeof this.container.querySelectorAll === 'function') {
      this.container.querySelectorAll('[data-qa-behavior-id]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-qa-behavior-id') === def.id);
      });
    }

    if (this.qaSyncOverlay && opts.syncOverlay !== false) {
      this._notifyCompanionAction(def.id, { qaHold: this.qaHoldMode });
    }
    return { behavior: def.id, engineState: engine ? engine.state : null };
  }

  toggleQaAutoRun() {
    if (this.qaAutoRunning) {
      this.stopQaAutoRun();
    } else {
      this.qaAutoRunning = true;
      const autoBtn = (this.container && typeof this.container.querySelector === 'function')
        ? this.container.querySelector('#btnLabsQaAutoRun')
        : null;
      if (autoBtn) {
        autoBtn.classList.add('active');
        autoBtn.innerHTML = `${_labsIcon('zap', 13)} <span>Stop Cycle</span>`;
      }
      if (typeof setInterval === 'function' && this.container && typeof this.container.querySelector === 'function' && this.container.querySelector('#labsQaArena')) {
        this._qaAutoTimer = setInterval(() => {
          this._stepQaBehavior(1);
        }, 2600);
      }
    }
  }

  stopQaAutoRun() {
    this.qaAutoRunning = false;
    if (this._qaAutoTimer) {
      clearInterval(this._qaAutoTimer);
      this._qaAutoTimer = null;
    }
    const autoBtn = (this.container && typeof this.container.querySelector === 'function')
      ? this.container.querySelector('#btnLabsQaAutoRun')
      : null;
    if (autoBtn) {
      autoBtn.classList.remove('active');
      autoBtn.innerHTML = `${_labsIcon('zap', 13)} <span>Run All</span>`;
    }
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
      actorEl.style.left = `${Math.round(engine.x)}px`;
      actorEl.style.top = `${Math.round(engine.y)}px`;
      actorEl.style.width = `${engine.size}px`;
      actorEl.style.height = `${engine.size}px`;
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

      const stEl = this.container.querySelector('#labsQaTelemState');
      const posEl = this.container.querySelector('#labsQaTelemPos');
      const velEl = this.container.querySelector('#labsQaTelemVel');
      const surfEl = this.container.querySelector('#labsQaTelemSurface');
      const lblEl = this.container.querySelector('#labsQaSelectedLabel');
      const fileEl = this.container.querySelector('#labsQaAssetFile');
      const hintEl = this.container.querySelector('#labsQaHintText');
      if (stEl) stEl.textContent = st;
      if (posEl) posEl.textContent = `${Math.round(engine.x)}, ${Math.round(engine.y)}`;
      if (velEl) velEl.textContent = `${Number(engine.vx || 0).toFixed(1)}, ${Number(engine.vy || 0).toFixed(1)}`;
      if (surfEl) {
        surfEl.textContent = (st === 'crawl') ? 'Ceiling'
          : (st === 'climb') ? (engine.isFacingRight ? 'Right Wall' : 'Left Wall')
            : (engine.y < engine.floorY - 2 ? 'Air' : 'Floor');
      }
      if (lblEl) lblEl.textContent = def.label;
      if (fileEl) fileEl.textContent = String(baseSrc || liveSrc).split('/').pop();
      if (hintEl) hintEl.textContent = def.hint || def.label;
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
    this.stopQaAutoRun();
    this._cleanupQaLoop();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { LabsComponent };
}
