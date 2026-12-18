/**
 * ResourcePriorityGovernor — Priority Allocator, Feature Toggles & Hysteresis Load-Shedder
 *
 * Governs resource allocation across sensory modalities (`attachment`, `screenshot`,
 * `video`, `liveshare`, plus custom registered plugins) and runtime subsystems
 * (`kinematics`, `world_ai`, `swarm_choreography`, `living_light`, `cloud_cognition`).
 *
 * Ships with 5 curated default configurations:
 *   - CLEAN (Default): 24 FPS native sprite cadence, attachment + on-demand screenshot, ultra-lean CPU
 *   - ECO:             30 FPS battery saver, local heuristics only
 *   - BALANCED:        60 FPS desktop companion balance
 *   - TURBO:           90 FPS + rolling video keyframe ring buffer
 *   - ULTRA:           120 FPS + video + delta-gated LiveShare co-presence
 */

const QualityLevel = Object.freeze({
  FULL: 'FULL',
  REDUCED: 'REDUCED',
  MINIMAL: 'MINIMAL',
  SHED: 'SHED'
});

const QUALITY_LADDER = Object.freeze([
  QualityLevel.FULL,
  QualityLevel.REDUCED,
  QualityLevel.MINIMAL,
  QualityLevel.SHED
]);

const GOVERNOR_PROFILES = Object.freeze({
  CLEAN: {
    id: 'CLEAN',
    label: 'Clean (24 FPS Default)',
    targetFps: 24,
    frameBudgetMs: 10.0,
    cpuBudgetPct: 3.0,
    maxRequestsPerHour: 15,
    maxSwarm: 3,
    enabledChannels: {
      kinematics: true,
      attachment: true,
      world_ai: true,
      screenshot: true,
      swarm_choreography: true,
      living_light: true,
      cloud_cognition: true,
      video: false,
      liveshare: false
    }
  },
  ECO: {
    id: 'ECO',
    label: 'Eco (30 FPS Saver)',
    targetFps: 30,
    frameBudgetMs: 8.0,
    cpuBudgetPct: 2.5,
    maxRequestsPerHour: 0,
    maxSwarm: 1,
    enabledChannels: {
      kinematics: true,
      attachment: true,
      world_ai: true,
      screenshot: false,
      swarm_choreography: false,
      living_light: false,
      cloud_cognition: false,
      video: false,
      liveshare: false
    }
  },
  BALANCED: {
    id: 'BALANCED',
    label: 'Balanced (60 FPS)',
    targetFps: 60,
    frameBudgetMs: 11.0,
    cpuBudgetPct: 5.5,
    maxRequestsPerHour: 20,
    maxSwarm: 3,
    enabledChannels: {
      kinematics: true,
      attachment: true,
      world_ai: true,
      screenshot: true,
      swarm_choreography: true,
      living_light: true,
      cloud_cognition: true,
      video: false,
      liveshare: false
    }
  },
  TURBO: {
    id: 'TURBO',
    label: 'Turbo (90 FPS + Video)',
    targetFps: 90,
    frameBudgetMs: 8.5,
    cpuBudgetPct: 8.5,
    maxRequestsPerHour: 40,
    maxSwarm: 4,
    enabledChannels: {
      kinematics: true,
      attachment: true,
      world_ai: true,
      screenshot: true,
      swarm_choreography: true,
      living_light: true,
      cloud_cognition: true,
      video: true,
      liveshare: false
    }
  },
  ULTRA: {
    id: 'ULTRA',
    label: 'Ultra (120 FPS + LiveShare)',
    targetFps: 120,
    frameBudgetMs: 6.8,
    cpuBudgetPct: 12.5,
    maxRequestsPerHour: 60,
    maxSwarm: 6,
    enabledChannels: {
      kinematics: true,
      attachment: true,
      world_ai: true,
      screenshot: true,
      swarm_choreography: true,
      living_light: true,
      cloud_cognition: true,
      video: true,
      liveshare: true
    }
  }
});

const DEFAULT_CHANNELS = Object.freeze([
  { id: 'kinematics', kind: 'subsystem', label: '24fps Kinematics & Physics', priority: 100, canShed: false, estFrameMs: 1.1, estCpuPct: 0.7 },
  { id: 'attachment', kind: 'modality', label: 'Attachments (File / Image / Clip)', priority: 92, canShed: false, estFrameMs: 0.1, estCpuPct: 0.1 },
  { id: 'world_ai', kind: 'subsystem', label: 'World AI Director', priority: 82, canShed: true, estFrameMs: 0.3, estCpuPct: 0.25 },
  { id: 'screenshot', kind: 'modality', label: 'Screenshot Snapshot', priority: 72, canShed: true, estFrameMs: 0.4, estCpuPct: 0.35 },
  { id: 'swarm_choreography', kind: 'subsystem', label: 'Swarm Roles & Vignettes', priority: 64, canShed: true, estFrameMs: 0.35, estCpuPct: 0.3 },
  { id: 'living_light', kind: 'subsystem', label: 'Living Light & Contact Shadows', priority: 55, canShed: true, estFrameMs: 0.8, estCpuPct: 0.6 },
  { id: 'cloud_cognition', kind: 'subsystem', label: 'Cloud Multimodal Synthesis', priority: 48, canShed: true, estFrameMs: 0.2, estCpuPct: 0.2 },
  { id: 'video', kind: 'modality', label: 'Video Clip Ring Buffer (4s RAM)', priority: 38, canShed: true, estFrameMs: 1.6, estCpuPct: 1.4 },
  { id: 'liveshare', kind: 'modality', label: 'LiveShare Continuous Co-View', priority: 25, canShed: true, estFrameMs: 2.8, estCpuPct: 2.4 }
]);

class ResourceGovernorError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ResourceGovernorError';
    this.code = code;
  }
}

class ResourcePriorityGovernor {
  constructor(options = {}) {
    this._channels = new Map();
    this._listeners = new Map();
    this._highPressureStreak = 0;
    this._lowPressureStreak = 0;
    this.highPressureTicksRequired = options.highPressureTicksRequired || 3;
    this.lowPressureTicksRequired = options.lowPressureTicksRequired || 5;
    this.lastPressureSnapshot = { ratio: 0, overloaded: false };

    for (let i = 0; i < DEFAULT_CHANNELS.length; i++) {
      this.registerChannel(DEFAULT_CHANNELS[i]);
    }

    const initialProfile = options.profileId || 'CLEAN';
    this.applyProfile(initialProfile, { silent: true });
  }

  /**
   * Registers a built-in or extensible third-party modality / subsystem channel (CRUD: Create/Upsert).
   */
  registerChannel(descriptor) {
    if (!descriptor || !descriptor.id || typeof descriptor.id !== 'string') {
      throw new ResourceGovernorError('INVALID_CHANNEL', 'Channel descriptor requires a string id');
    }
    const existing = this._channels.get(descriptor.id);
    const channel = {
      id: descriptor.id,
      kind: descriptor.kind || 'modality',
      label: descriptor.label || descriptor.id,
      priority: descriptor.priority !== undefined ? Math.max(1, Math.min(100, Number(descriptor.priority))) : 50,
      enabled: descriptor.enabled !== undefined ? Boolean(descriptor.enabled) : (existing ? existing.enabled : false),
      canShed: descriptor.canShed !== undefined ? Boolean(descriptor.canShed) : true,
      qualityLevel: existing ? existing.qualityLevel : QualityLevel.FULL,
      estFrameMs: Math.max(0, Number(descriptor.estFrameMs) || 0.2),
      estCpuPct: Math.max(0, Number(descriptor.estCpuPct) || 0.2)
    };
    this._channels.set(channel.id, channel);
    return Object.assign({}, channel);
  }

  getChannel(channelId) {
    const ch = this._channels.get(channelId);
    return ch ? Object.assign({}, ch) : null;
  }

  removeChannel(channelId) {
    const ch = this._channels.get(channelId);
    if (!ch || !ch.canShed) return false;
    return this._channels.delete(channelId);
  }

  /**
   * Lists channels sorted from highest priority to lowest priority.
   */
  listChannels(filterKind = null) {
    const arr = [];
    for (const ch of this._channels.values()) {
      if (filterKind && ch.kind !== filterKind) continue;
      arr.push(Object.assign({}, ch));
    }
    arr.sort((a, b) => b.priority - a.priority);
    return arr;
  }

  /**
   * Explicitly turns an individual modality or subsystem ON or OFF.
   */
  setChannelEnabled(channelId, enabled) {
    const ch = this._channels.get(channelId);
    if (!ch) {
      throw new ResourceGovernorError('UNKNOWN_CHANNEL', `Unknown resource channel: ${channelId}`);
    }
    if (!ch.canShed && channelId === 'kinematics' && !enabled) {
      throw new ResourceGovernorError('PROTECTED_CHANNEL', 'Core kinematics channel cannot be disabled');
    }
    ch.enabled = Boolean(enabled);
    ch.qualityLevel = ch.enabled ? QualityLevel.FULL : QualityLevel.SHED;
    this._emitChange({ type: 'CHANNEL_TOGGLED', channelId, enabled: ch.enabled, qualityLevel: ch.qualityLevel });
    return Object.assign({}, ch);
  }

  /**
   * Updates priority rank (1..100) for resource allocation & load-shedding order.
   */
  setChannelPriority(channelId, priority) {
    const ch = this._channels.get(channelId);
    if (!ch) {
      throw new ResourceGovernorError('UNKNOWN_CHANNEL', `Unknown resource channel: ${channelId}`);
    }
    const clamped = Math.max(1, Math.min(99, Math.round(Number(priority) || 50)));
    ch.priority = ch.id === 'kinematics' ? 100 : clamped;
    this._emitChange({ type: 'PRIORITY_UPDATED', channelId, priority: ch.priority });
    return Object.assign({}, ch);
  }

  /**
   * Applies one of the 5 curated default configurations (`CLEAN`, `ECO`, `BALANCED`, `TURBO`, `ULTRA`).
   */
  applyProfile(profileId, options = {}) {
    const key = String(profileId || 'CLEAN').toUpperCase();
    const profile = GOVERNOR_PROFILES[key] || GOVERNOR_PROFILES.CLEAN;
    this.activeProfileId = profile.id;
    this.targetFps = profile.targetFps;
    this.frameBudgetMs = profile.frameBudgetMs;
    this.cpuBudgetPct = profile.cpuBudgetPct;
    this.maxRequestsPerHour = profile.maxRequestsPerHour;
    this.maxSwarm = profile.maxSwarm;
    this._highPressureStreak = 0;
    this._lowPressureStreak = 0;

    for (const ch of this._channels.values()) {
      if (Object.prototype.hasOwnProperty.call(profile.enabledChannels, ch.id)) {
        ch.enabled = Boolean(profile.enabledChannels[ch.id]);
      }
      ch.qualityLevel = ch.enabled ? QualityLevel.FULL : QualityLevel.SHED;
    }

    if (!options.silent) {
      this._emitChange({ type: 'PROFILE_APPLIED', profileId: this.activeProfileId, targetFps: this.targetFps });
    }
    return this.getSnapshot();
  }

  isEffectiveActive(channelId) {
    const ch = this._channels.get(channelId);
    if (!ch) return false;
    return Boolean(ch.enabled && ch.qualityLevel !== QualityLevel.SHED);
  }

  isChannelActive(channelId) {
    return this.isEffectiveActive(channelId);
  }

  /**
   * Evaluates live frame/CPU/token telemetry and degrades or restores channels with hysteresis.
   * Lowest-priority enabled `canShed` channels degrade first; highest-priority degraded channels recover first.
   */
  evaluatePressure(metrics = {}) {
    const measuredFrameMs = Math.max(0, Number(metrics.frameOverheadMs) || 0);
    const measuredCpuPct = Math.max(0, Number(metrics.cpuPct) || 0);
    const requestsThisHour = Math.max(0, Number(metrics.requestsThisHour) || 0);

    // Token cap immediately gates cloud_cognition if exceeded
    const cloudCh = this._channels.get('cloud_cognition');
    if (cloudCh && cloudCh.enabled) {
      if (this.maxRequestsPerHour === 0 || requestsThisHour >= this.maxRequestsPerHour) {
        if (cloudCh.qualityLevel !== QualityLevel.SHED) {
          cloudCh.qualityLevel = QualityLevel.SHED;
          this._emitChange({ type: 'TOKEN_BUDGET_SHED', channelId: 'cloud_cognition' });
        }
      }
    }

    const frameRatio = this.frameBudgetMs > 0 ? measuredFrameMs / this.frameBudgetMs : 0;
    const cpuRatio = this.cpuBudgetPct > 0 ? measuredCpuPct / this.cpuBudgetPct : 0;
    const peakRatio = Math.max(frameRatio, cpuRatio);

    let actionTaken = null;

    if (peakRatio > 0.85) {
      this._highPressureStreak++;
      this._lowPressureStreak = 0;
      if (this._highPressureStreak >= this.highPressureTicksRequired) {
        actionTaken = this._degradeLowestPriorityChannel();
        this._highPressureStreak = 0;
      }
    } else if (peakRatio < 0.65) {
      this._lowPressureStreak++;
      this._highPressureStreak = 0;
      if (this._lowPressureStreak >= this.lowPressureTicksRequired) {
        actionTaken = this._restoreHighestPriorityChannel(requestsThisHour);
        this._lowPressureStreak = 0;
      }
    } else {
      this._highPressureStreak = 0;
      this._lowPressureStreak = 0;
    }

    this.lastPressureSnapshot = {
      ratio: Number(peakRatio.toFixed(3)),
      frameRatio: Number(frameRatio.toFixed(3)),
      cpuRatio: Number(cpuRatio.toFixed(3)),
      overloaded: peakRatio > 0.85,
      actionTaken
    };

    return this.lastPressureSnapshot;
  }

  _degradeLowestPriorityChannel() {
    const candidates = [];
    for (const ch of this._channels.values()) {
      if (ch.enabled && ch.canShed && ch.qualityLevel !== QualityLevel.SHED) {
        candidates.push(ch);
      }
    }
    if (candidates.length === 0) return null;

    // Lowest priority first
    candidates.sort((a, b) => a.priority - b.priority);
    const victim = candidates[0];
    const idx = QUALITY_LADDER.indexOf(victim.qualityLevel);
    const nextLevel = QUALITY_LADDER[Math.min(QUALITY_LADDER.length - 1, idx + 1)];
    victim.qualityLevel = nextLevel;

    const event = { type: 'BUDGET_DEGRADED', channelId: victim.id, qualityLevel: nextLevel, priority: victim.priority };
    this._emitChange(event);
    return event;
  }

  _restoreHighestPriorityChannel(requestsThisHour = 0) {
    const degraded = [];
    for (const ch of this._channels.values()) {
      if (!ch.enabled) continue;
      if (ch.id === 'cloud_cognition' && (this.maxRequestsPerHour === 0 || requestsThisHour >= this.maxRequestsPerHour)) {
        continue;
      }
      if (ch.qualityLevel !== QualityLevel.FULL) {
        degraded.push(ch);
      }
    }
    if (degraded.length === 0) return null;

    // Highest priority recovers first
    degraded.sort((a, b) => b.priority - a.priority);
    const target = degraded[0];
    const idx = QUALITY_LADDER.indexOf(target.qualityLevel);
    const nextLevel = QUALITY_LADDER[Math.max(0, idx - 1)];
    target.qualityLevel = nextLevel;

    const event = { type: 'BUDGET_RESTORED', channelId: target.id, qualityLevel: nextLevel, priority: target.priority };
    this._emitChange(event);
    return event;
  }

  onChange(listenerId, callback) {
    if (!listenerId || typeof callback !== 'function') return false;
    this._listeners.set(listenerId, callback);
    return true;
  }

  offChange(listenerId) {
    return this._listeners.delete(listenerId);
  }

  _emitChange(event) {
    for (const cb of this._listeners.values()) {
      try {
        cb(event, this);
      } catch (_) {}
    }
  }

  getEstimatedLoad() {
    let estFrameMs = 0;
    let estCpuPct = 0;
    const scaleMap = {
      [QualityLevel.FULL]: 1.0,
      [QualityLevel.REDUCED]: 0.55,
      [QualityLevel.MINIMAL]: 0.25,
      [QualityLevel.SHED]: 0.0
    };
    for (const ch of this._channels.values()) {
      if (!ch.enabled) continue;
      const mult = scaleMap[ch.qualityLevel] !== undefined ? scaleMap[ch.qualityLevel] : 1.0;
      estFrameMs += ch.estFrameMs * mult;
      estCpuPct += ch.estCpuPct * mult;
    }
    return {
      estFrameMs: Number(estFrameMs.toFixed(2)),
      estCpuPct: Number(estCpuPct.toFixed(2))
    };
  }

  getSnapshot() {
    const load = this.getEstimatedLoad();
    return {
      profileId: this.activeProfileId,
      activeProfileId: this.activeProfileId,
      targetFps: this.targetFps,
      frameBudgetMs: this.frameBudgetMs,
      cpuBudgetPct: this.cpuBudgetPct,
      maxRequestsPerHour: this.maxRequestsPerHour,
      maxSwarm: this.maxSwarm,
      estFrameMs: load.estFrameMs,
      estCpuPct: load.estCpuPct,
      pressure: Object.assign({}, this.lastPressureSnapshot),
      channels: this.listChannels()
    };
  }

  /**
   * Serializes user overrides for persistence in desktop_settings.json.
   */
  toPersistedConfig() {
    const overrides = {};
    for (const ch of this._channels.values()) {
      overrides[ch.id] = {
        enabled: ch.enabled,
        priority: ch.priority
      };
    }
    return {
      profileId: this.activeProfileId,
      channelOverrides: overrides
    };
  }

  hydrateFromConfig(config) {
    if (!config || typeof config !== 'object') return this.getSnapshot();
    if (config.profileId) {
      this.applyProfile(config.profileId, { silent: true });
    }
    if (config.channelOverrides && typeof config.channelOverrides === 'object') {
      for (const [id, ov] of Object.entries(config.channelOverrides)) {
        const ch = this._channels.get(id);
        if (!ch || !ov) continue;
        if (ov.priority !== undefined && ch.id !== 'kinematics') {
          ch.priority = Math.max(1, Math.min(99, Number(ov.priority) || ch.priority));
        }
        if (ov.enabled !== undefined && !(ch.id === 'kinematics' && !ov.enabled)) {
          ch.enabled = Boolean(ov.enabled);
          ch.qualityLevel = ch.enabled ? QualityLevel.FULL : QualityLevel.SHED;
        }
      }
    }
    return this.getSnapshot();
  }
}

if (typeof window !== 'undefined') {
  window.QualityLevel = QualityLevel;
  window.GOVERNOR_PROFILES = GOVERNOR_PROFILES;
  window.ResourcePriorityGovernor = ResourcePriorityGovernor;
  window.ResourceGovernorError = ResourceGovernorError;
  window.ResourceGovernorLib = { QualityLevel, GOVERNOR_PROFILES, ResourcePriorityGovernor, ResourceGovernorError };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    QualityLevel,
    GOVERNOR_PROFILES,
    DEFAULT_CHANNELS,
    ResourcePriorityGovernor,
    ResourceGovernorError
  };
}
