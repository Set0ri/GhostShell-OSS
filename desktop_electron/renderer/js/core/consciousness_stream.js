/**
 * ConsciousnessStream & WorldBlackboard — Unified Internal/External State Bus
 *
 * Architecture:
 *  1. CircularRingBuffer: Zero-GC bounded ring buffer for chronological events/thoughts.
 *  2. WorldBlackboard: Shared external reality (spatial bounds, cursor kinematics,
 *     sensory digests, user flow intensity, active items, swarm state, global event ring).
 *  3. ShellConsciousness: Per-companion internal stream combining homeostatic drives,
 *     continuous affect (valence/arousal), location state, episodic ring buffer,
 *     feed() intake, samplePromptContext(), and Boltzmann Utility sampleBehavior().
 */

function _clamp(val, min, max) {
  const n = Number(val);
  if (isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function _nowWallMs() {
  return Date.now();
}

const ConsciousnessOrigin = Object.freeze({
  INTERNAL: 'INTERNAL',
  EXTERNAL: 'EXTERNAL',
  WORLD_AI: 'WORLD_AI',
  USER: 'USER'
});

class ConsciousnessError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ConsciousnessError';
    this.code = code;
  }
}

/**
 * Fixed-capacity circular buffer with zero array shifts on hot writes.
 */
class CircularRingBuffer {
  constructor(capacity = 128) {
    this.capacity = Math.max(4, Math.floor(Number(capacity) || 128));
    this._buffer = new Array(this.capacity);
    this._head = 0;
    this._size = 0;
    this._seq = 0;
  }

  get size() {
    return this._size;
  }

  push(item) {
    const stamped = Object.assign({}, item, {
      seq: ++this._seq,
      timestamp: item && item.timestamp !== undefined ? Number(item.timestamp) : _nowWallMs()
    });
    const writeIdx = (this._head + this._size) % this.capacity;
    if (this._size < this.capacity) {
      this._buffer[writeIdx] = stamped;
      this._size++;
    } else {
      this._buffer[this._head] = stamped;
      this._head = (this._head + 1) % this.capacity;
    }
    return stamped;
  }

  toArray() {
    const out = new Array(this._size);
    for (let i = 0; i < this._size; i++) {
      out[i] = this._buffer[(this._head + i) % this.capacity];
    }
    return out;
  }

  /**
   * Queries recent entries newest-first with optional filters.
   */
  query(filter = {}) {
    const origin = filter.origin || null;
    const modality = filter.modality || null;
    const type = filter.type || null;
    const minSalience = filter.minSalience !== undefined ? Number(filter.minSalience) : -1;
    const sinceMs = filter.sinceMs !== undefined ? Number(filter.sinceMs) : 0;
    const limit = filter.limit !== undefined ? Math.max(1, Number(filter.limit)) : this._size;

    const results = [];
    for (let i = this._size - 1; i >= 0 && results.length < limit; i--) {
      const entry = this._buffer[(this._head + i) % this.capacity];
      if (!entry) continue;
      if (origin && entry.origin !== origin) continue;
      if (modality && entry.modality !== modality) continue;
      if (type && entry.type !== type) continue;
      if (minSalience >= 0 && (Number(entry.salience) || 0) < minSalience) continue;
      if (sinceMs > 0 && entry.timestamp < sinceMs) continue;
      results.push(entry);
    }
    return results;
  }

  clear() {
    this._head = 0;
    this._size = 0;
    this._buffer = new Array(this.capacity);
  }
}

/**
 * Shared external workspace & habitat blackboard observed by all companions and World AI.
 */
class WorldBlackboard {
  constructor(options = {}) {
    const capacity = options.eventCapacity || 256;
    this.globalEvents = new CircularRingBuffer(capacity);
    this._listeners = new Map();
    this.reset();
  }

  reset() {
    this.spatial = {
      screenWidth: 1920,
      screenHeight: 1080,
      floorY: 960,
      cursorX: 960,
      cursorY: 540,
      cursorSpeed: 0,
      cursorIdleMs: 0,
      activeWindowTitle: '',
      isSensitiveWindow: false
    };

    this.sensory = {
      activeModalities: [],
      latestByModality: {},
      saliencyRatio: 0,
      motionIntensity: 0,
      activityType: 'idle', // 'coding' | 'browsing' | 'reading' | 'gaming' | 'media' | 'communication' | 'idle'
      flowStateScore: 0.2,
      privacyShieldPaused: false
    };

    this.world = {
      phase: 'AMBIENT_WANDER', // 'CALM_FOCUS' | 'AMBIENT_WANDER' | 'PLAYFUL_BURST' | 'RESTFUL_SLUMBER'
      excitement: 0.3,
      activeItemCount: 0,
      activeItems: [],
      swarmSize: 0,
      lastSpeechAtMs: 0,
      lastSpeechShellId: null
    };

    this.globalEvents.clear();
  }

  updateSpatial(patch) {
    if (!patch || typeof patch !== 'object') return this.spatial;
    Object.assign(this.spatial, patch);
    return this.spatial;
  }

  updateSensory(patch) {
    if (!patch || typeof patch !== 'object') return this.sensory;
    if (patch.flowStateScore !== undefined) {
      patch.flowStateScore = _clamp(patch.flowStateScore, 0, 1);
    }
    if (patch.saliencyRatio !== undefined) {
      patch.saliencyRatio = _clamp(patch.saliencyRatio, 0, 1);
    }
    Object.assign(this.sensory, patch);
    return this.sensory;
  }

  recordModalityPercept(modalityId, percept) {
    if (!modalityId || !percept) return null;
    const stamped = Object.assign({}, percept, {
      modalityId,
      capturedAtMs: percept.capturedAtMs || _nowWallMs()
    });
    this.sensory.latestByModality[modalityId] = stamped;
    if (percept.saliencyRatio !== undefined) {
      this.sensory.saliencyRatio = _clamp(percept.saliencyRatio, 0, 1);
    }
    if (percept.motionIntensity !== undefined) {
      this.sensory.motionIntensity = _clamp(percept.motionIntensity, 0, 1);
    }
    this.emitEvent('MODALITY_PERCEPT', {
      modalityId,
      summary: percept.summary || `${modalityId} percept captured`,
      saliencyRatio: this.sensory.saliencyRatio
    }, _clamp(percept.salience !== undefined ? percept.salience : 0.45, 0, 1));
    return stamped;
  }

  updateWorld(patch) {
    if (!patch || typeof patch !== 'object') return this.world;
    if (patch.excitement !== undefined) {
      patch.excitement = _clamp(patch.excitement, 0, 1);
    }
    Object.assign(this.world, patch);
    return this.world;
  }

  recordUserActivity(activityType = 'interaction', coords = null) {
    const spatialPatch = { cursorIdleMs: 0 };
    if (coords && typeof coords === 'object') {
      if (typeof coords.cursorX === 'number') spatialPatch.cursorX = coords.cursorX;
      if (typeof coords.cursorY === 'number') spatialPatch.cursorY = coords.cursorY;
      if (typeof coords.x === 'number') spatialPatch.cursorX = coords.x;
      if (typeof coords.y === 'number') spatialPatch.cursorY = coords.y;
    }
    this.updateSpatial(spatialPatch);
    if (activityType && typeof activityType === 'string') {
      this.updateSensory({ activityType });
    }
    return this.spatial;
  }

  emitEvent(type, payload = {}, salience = 0.5) {
    if (!type || typeof type !== 'string') {
      throw new ConsciousnessError('INVALID_EVENT_TYPE', 'Event type must be a non-empty string');
    }
    const event = this.globalEvents.push({
      type,
      origin: payload.origin || ConsciousnessOrigin.EXTERNAL,
      salience: _clamp(salience, 0, 1),
      payload: Object.assign({}, payload)
    });

    for (const cb of this._listeners.values()) {
      try {
        cb(event, this);
      } catch (_) {}
    }
    return event;
  }

  onEvent(listenerId, callback) {
    if (!listenerId || typeof callback !== 'function') return false;
    this._listeners.set(listenerId, callback);
    return true;
  }

  offEvent(listenerId) {
    return this._listeners.delete(listenerId);
  }

  getRecentEvents(filter = {}) {
    return this.globalEvents.query(filter);
  }

  snapshot() {
    return {
      spatial: Object.assign({}, this.spatial),
      sensory: Object.assign({}, this.sensory, {
        latestByModality: Object.assign({}, this.sensory.latestByModality)
      }),
      world: Object.assign({}, this.world, {
        activeItems: Array.isArray(this.world.activeItems) ? this.world.activeItems.slice() : []
      }),
      recentEventCount: this.globalEvents.size
    };
  }
}

// Action trait affinities used by the Boltzmann Utility Sampler
const ACTION_TRAIT_PROFILES = Object.freeze({
  idle: { energyCost: -0.04, playfulness: 0.15, curiosity: 0.25, calm: 0.85, social: 0.2 },
  sit: { energyCost: -0.08, playfulness: 0.1, curiosity: 0.2, calm: 0.95, social: 0.2 },
  sit_dangle: { energyCost: -0.07, playfulness: 0.35, curiosity: 0.3, calm: 0.85, social: 0.25 },
  sprawl: { energyCost: -0.1, playfulness: 0.2, curiosity: 0.1, calm: 0.9, social: 0.1 },
  sleep: { energyCost: -0.18, playfulness: 0.0, curiosity: 0.0, calm: 1.0, social: 0.0 },
  peek: { energyCost: 0.02, playfulness: 0.4, curiosity: 0.95, calm: 0.7, social: 0.45 },
  walk: { energyCost: 0.04, playfulness: 0.45, curiosity: 0.6, calm: 0.55, social: 0.5 },
  run: { energyCost: 0.11, playfulness: 0.8, curiosity: 0.55, calm: 0.15, social: 0.6 },
  dash: { energyCost: 0.15, playfulness: 0.9, curiosity: 0.5, calm: 0.08, social: 0.55 },
  jump: { energyCost: 0.12, playfulness: 0.88, curiosity: 0.45, calm: 0.12, social: 0.5 },
  climb: { energyCost: 0.1, playfulness: 0.7, curiosity: 0.78, calm: 0.3, social: 0.25 },
  ceiling: { energyCost: 0.11, playfulness: 0.75, curiosity: 0.8, calm: 0.25, social: 0.2 },
  cheer: { energyCost: 0.06, playfulness: 0.85, curiosity: 0.4, calm: 0.2, social: 0.9 },
  star_eyes: { energyCost: 0.03, playfulness: 0.65, curiosity: 0.92, calm: 0.45, social: 0.75 },
  blush: { energyCost: 0.02, playfulness: 0.5, curiosity: 0.4, calm: 0.65, social: 0.8 },
  meat_feast: { energyCost: -0.15, playfulness: 0.7, curiosity: 0.3, calm: 0.35, social: 0.6, appetite: 1.0 },
  special: { energyCost: 0.14, playfulness: 0.92, curiosity: 0.6, calm: 0.1, social: 0.7 }
});

function _classifyActionTrait(actionId) {
  const key = String(actionId || 'idle').toLowerCase();
  if (ACTION_TRAIT_PROFILES[key]) return ACTION_TRAIT_PROFILES[key];
  if (key.includes('sit') || key.includes('read') || key.includes('tea') || key.includes('meditat') || key.includes('guard')) {
    return ACTION_TRAIT_PROFILES.sit;
  }
  if (key.includes('sleep') || key.includes('nap') || key.includes('rest')) {
    return ACTION_TRAIT_PROFILES.sleep;
  }
  if (key.includes('peek') || key.includes('gaze') || key.includes('scan') || key.includes('observe')) {
    return ACTION_TRAIT_PROFILES.peek;
  }
  if (key.includes('climb') || key.includes('wall')) {
    return ACTION_TRAIT_PROFILES.climb;
  }
  if (key.includes('ceil') || key.includes('crawl')) {
    return ACTION_TRAIT_PROFILES.ceiling;
  }
  if (key.includes('meat') || key.includes('pizza') || key.includes('feast') || key.includes('snack')) {
    return ACTION_TRAIT_PROFILES.meat_feast;
  }
  if (key.includes('duo_') || key.includes('trio_') || key.includes('cheer') || key.includes('wink')) {
    return ACTION_TRAIT_PROFILES.cheer;
  }
  if (key.includes('dash') || key.includes('rush') || key.includes('slash') || key.includes('jump')) {
    return ACTION_TRAIT_PROFILES.jump;
  }
  return { energyCost: 0.06, playfulness: 0.65, curiosity: 0.6, calm: 0.4, social: 0.5 };
}

/**
 * Per-Companion Stream of Consciousness (Internal Homeostasis + Subjective Experience)
 */
class ShellConsciousness {
  constructor(shellId, options = {}) {
    if (!shellId || typeof shellId !== 'string') {
      throw new ConsciousnessError('INVALID_SHELL_ID', 'ShellConsciousness requires a valid shellId');
    }
    this.shellId = shellId;
    this.archetypeId = options.archetypeId || 'BALANCED';
    this.worldBlackboard = options.worldBlackboard || null;
    this.stream = new CircularRingBuffer(options.capacity || 128);
    this._actionCooldowns = new Map();
    this.reset();
  }

  reset() {
    this.drives = {
      energy: 0.85,
      curiosity: 0.5,
      playfulness: 0.55,
      socialDrive: 0.45,
      appetite: 0.3,
      focusRespect: 0.25
    };

    this.affect = {
      valence: 0.3, // [-1.0 .. +1.0]
      arousal: 0.45 // [0.0 .. 1.0]
    };

    this.location = {
      x: 400,
      y: 800,
      vx: 0,
      vy: 0,
      borderCondition: 'floor',
      state: 'idle',
      isFacingRight: true,
      isPinned: false,
      isSnoozed: false
    };

    this.swarmDirective = {
      role: 'SOLO', // 'SOLO' | 'CHASER' | 'CONTESTANT' | 'SPECTATOR' | 'DUO_SYNC'
      targetItemId: null,
      slotX: null,
      partnerShellId: null,
      expiresAtMs: 0
    };

    this.lastSampledAction = 'idle';
    this._actionCooldowns.clear();
    this.stream.clear();
  }

  /**
   * Feeds an internal or external stimulus packet into the companion's stream of consciousness.
   */
  feed(packetOrType, originArg, metadataArg, optionsArg) {
    let packet = packetOrType;
    if (typeof packetOrType === 'string' && packetOrType.trim()) {
      const opts = (optionsArg && typeof optionsArg === 'object') ? optionsArg : {};
      packet = Object.assign({
        type: packetOrType.trim(),
        origin: originArg || ConsciousnessOrigin.INTERNAL,
        metadata: (metadataArg && typeof metadataArg === 'object') ? metadataArg : {}
      }, opts);
    }
    if (!packet || typeof packet !== 'object') {
      throw new ConsciousnessError('INVALID_PACKET', 'Consciousness packet must be an object');
    }

    const origin = packet.origin || ConsciousnessOrigin.EXTERNAL;
    const salience = _clamp(packet.salience !== undefined ? packet.salience : 0.4, 0, 1);

    const deltas = packet.drivesDelta || packet.driveDeltas;
    if (deltas && typeof deltas === 'object') {
      for (const [k, delta] of Object.entries(deltas)) {
        if (k in this.drives) {
          this.drives[k] = _clamp(this.drives[k] + (Number(delta) || 0), 0, 1);
        }
      }
    }

    if (packet.valenceDelta !== undefined) {
      this.affect.valence = _clamp(this.affect.valence + (Number(packet.valenceDelta) || 0), -1, 1);
    }
    if (packet.arousalDelta !== undefined) {
      this.affect.arousal = _clamp(this.affect.arousal + (Number(packet.arousalDelta) || 0), 0, 1);
    }

    if (packet.swarmDirective && typeof packet.swarmDirective === 'object') {
      Object.assign(this.swarmDirective, packet.swarmDirective);
    }

    return this.stream.push({
      shellId: this.shellId,
      origin,
      type: packet.type || 'PERCEPT',
      modality: packet.modality || 'internal',
      salience,
      summary: String(packet.summary || packet.type || 'state_update').slice(0, 280),
      metadata: packet.metadata ? Object.assign({}, packet.metadata) : {}
    });
  }

  /**
   * Synchronizes spatial location snapshot from the physics engine without allocations.
   */
  updateLocation(loc) {
    if (!loc) return this.location;
    if (loc.x !== undefined) this.location.x = Number(loc.x) || 0;
    if (loc.y !== undefined) this.location.y = Number(loc.y) || 0;
    if (loc.vx !== undefined) this.location.vx = Number(loc.vx) || 0;
    if (loc.vy !== undefined) this.location.vy = Number(loc.vy) || 0;
    if (loc.borderCondition !== undefined) this.location.borderCondition = loc.borderCondition;
    if (loc.state !== undefined) this.location.state = loc.state;
    if (loc.isFacingRight !== undefined) this.location.isFacingRight = Boolean(loc.isFacingRight);
    if (loc.isPinned !== undefined) this.location.isPinned = Boolean(loc.isPinned);
    if (loc.isSnoozed !== undefined) this.location.isSnoozed = Boolean(loc.isSnoozed);
    return this.location;
  }

  /**
   * Stratum-2 (1 Hz) homeostatic drive integration & emotional inertia smoothing.
   */
  integrateHomeostasis(dtSec = 1.0, optionsOrBlackboard = null) {
    const dt = _clamp(dtSec, 0.05, 5.0);
    const isBlackboardInstance = Boolean(
      optionsOrBlackboard &&
      typeof optionsOrBlackboard === 'object' &&
      optionsOrBlackboard.sensory &&
      optionsOrBlackboard.world
    );
    const opts = (!isBlackboardInstance && optionsOrBlackboard && typeof optionsOrBlackboard === 'object')
      ? optionsOrBlackboard
      : {};
    const wb = isBlackboardInstance
      ? optionsOrBlackboard
      : (opts.worldBlackboard || this.worldBlackboard);
    const curTrait = _classifyActionTrait(this.location.state);
    const isRestingOrDormant = Boolean(this.location.isSnoozed || opts.isSnoozed || opts.isDormant);

    // 1. Energy recovery while resting vs gentle expenditure during high locomotion
    this.drives.energy = _clamp(this.drives.energy - curTrait.energyCost * 0.12 * dt, 0.05, 1.0);
    if (isRestingOrDormant) {
      this.drives.energy = _clamp(this.drives.energy + 0.06 * dt, 0.05, 1.0);
    }

    // 2. Appetite & Playfulness drift
    this.drives.appetite = _clamp(this.drives.appetite + 0.004 * dt, 0, 1);
    const isResting = curTrait.calm >= 0.8 || isRestingOrDormant;
    this.drives.playfulness = _clamp(
      this.drives.playfulness + (isResting ? 0.008 : -0.006) * dt,
      0.05,
      1.0
    );

    // 3. External context coupling (flow respect, curiosity, social drive)
    if (wb) {
      const rawFlow = opts.isZenMode
        ? 1.0
        : (wb.sensory?.flowStateScore ?? wb.world?.flowStateScore ?? 0);
      const targetFlow = _clamp(rawFlow, 0, 1);
      this.drives.focusRespect = _clamp(
        this.drives.focusRespect + (targetFlow - this.drives.focusRespect) * Math.min(1, 0.35 * dt),
        0,
        1
      );

      const sal = _clamp(wb.sensory?.saliencyRatio ?? 0, 0, 1);
      const targetCuriosity = _clamp(0.3 + sal * 0.7, 0.1, 1.0);
      this.drives.curiosity = _clamp(
        this.drives.curiosity + (targetCuriosity - this.drives.curiosity) * Math.min(1, 0.25 * dt),
        0.05,
        1.0
      );

      const swarmCount = opts.swarmSize ?? wb.world?.swarmSize ?? 0;
      const hasPeers = swarmCount > 1;
      const targetSocial = hasPeers ? 0.65 : 0.25;
      this.drives.socialDrive = _clamp(
        this.drives.socialDrive + (targetSocial - this.drives.socialDrive) * Math.min(1, 0.15 * dt),
        0.05,
        1.0
      );
    }

    // 4. Emotional homeostasis (gentle relaxation toward serene baseline)
    const baselineValence = 0.25;
    const baselineArousal = isRestingOrDormant ? 0.1 : (0.35 + (1 - this.drives.focusRespect) * 0.2);
    this.affect.valence = _clamp(this.affect.valence + (baselineValence - this.affect.valence) * 0.06 * dt, -1, 1);
    this.affect.arousal = _clamp(this.affect.arousal + (baselineArousal - this.affect.arousal) * 0.08 * dt, 0, 1);

    // Expire stale swarm directive
    if (this.swarmDirective.expiresAtMs > 0 && _nowWallMs() > this.swarmDirective.expiresAtMs) {
      this.swarmDirective.role = 'SOLO';
      this.swarmDirective.targetItemId = null;
      this.swarmDirective.partnerShellId = null;
      this.swarmDirective.expiresAtMs = 0;
    }

    return this.drives;
  }

  /**
   * Maps continuous (valence, arousal, drives, kinematic state) into a human-readable mood descriptor.
   */
  getMoodDescriptor() {
    if (this.location.isSnoozed || this.drives.energy < 0.18) {
      return { id: 'sleepy', label: 'Drowsy', icon: 'moonStar', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    if (this.location.isPinned) {
      return { id: 'anchored', label: 'Anchored', icon: 'pin', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    if (this.drives.focusRespect >= 0.72) {
      return { id: 'focused', label: 'Locked-In', icon: 'sparkles', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    if (this.affect.valence >= 0.55 && this.affect.arousal >= 0.62) {
      return { id: 'hyped', label: 'Hyped', icon: 'zap', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    if (this.drives.curiosity >= 0.68) {
      return { id: 'curious', label: 'Inquisitive', icon: 'vision', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    if (this.affect.valence < -0.15) {
      return { id: 'restless', label: 'Restless', icon: 'wind', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    if (this.affect.arousal <= 0.35) {
      return { id: 'serene', label: 'Serene', icon: 'wind', valence: this.affect.valence, arousal: this.affect.arousal };
    }
    return { id: 'spirited', label: 'Spirited', icon: 'activity', valence: this.affect.valence, arousal: this.affect.arousal };
  }

  /**
   * Boltzmann Softmax Utility Sampler:
   * Combines archetype base weights, internal homeostatic drives, World AI phase,
   * and anti-repetition hysteresis to sample organic, context-sensitive behaviors.
   *
   * @param {Object} params
   * @param {Array<{action: string, weight?: number}>|Array<string>} params.candidates
   * @param {string} [params.borderCondition='floor']
   * @param {Function} [params.rng=Math.random]
   * @returns {{ action: string, utility: number, probabilities: Object }}
   */
  sampleBehavior(params = {}) {
    const rawCandidates = Array.isArray(params.candidates) ? params.candidates : [];
    if (rawCandidates.length === 0) {
      return { action: 'idle', utility: 1.0, probabilities: { idle: 1.0 } };
    }

    const rng = typeof params.rng === 'function' ? params.rng : Math.random;
    const wb = params.worldBlackboard || this.worldBlackboard;
    const worldPhase = wb && wb.world ? wb.world.phase : 'AMBIENT_WANDER';
    const nowMs = _nowWallMs();

    // Temperature scales with arousal (calm -> deterministic/deliberate, hyped -> lively variety)
    const temperature = _clamp(0.32 + this.affect.arousal * 0.55, 0.25, 1.1);

    const scored = [];
    let maxLogit = -Infinity;

    for (let i = 0; i < rawCandidates.length; i++) {
      const entry = rawCandidates[i];
      const action = typeof entry === 'string' ? entry : String(entry.action || 'idle');
      const baseWeight = (typeof entry === 'object' && entry.weight !== undefined)
        ? Math.max(0.02, Number(entry.weight) || 0.1)
        : 1.0;

      const trait = _classifyActionTrait(action);

      // Drive alignment factor
      let driveMultiplier = 1.0;
      if (this.drives.energy < 0.3) {
        driveMultiplier *= trait.energyCost <= 0 ? 1.85 : 0.4;
      } else if (this.drives.energy > 0.75) {
        driveMultiplier *= 0.8 + trait.playfulness * 0.65;
      }

      driveMultiplier *= 0.7 + this.drives.curiosity * trait.curiosity * 0.6;
      driveMultiplier *= 0.7 + this.drives.playfulness * trait.playfulness * 0.65;

      if (trait.appetite) {
        driveMultiplier *= 0.6 + this.drives.appetite * 1.4;
      }

      // Respect user's deep focus: boost calm perimeter poses, dampen chaotic dashes
      if (this.drives.focusRespect > 0.65 || worldPhase === 'CALM_FOCUS') {
        driveMultiplier *= 0.35 + trait.calm * 1.35;
      } else if (worldPhase === 'PLAYFUL_BURST') {
        driveMultiplier *= 0.65 + (trait.playfulness + trait.social) * 0.55;
      } else if (worldPhase === 'RESTFUL_SLUMBER') {
        driveMultiplier *= trait.calm >= 0.8 ? 2.2 : 0.25;
      }

      // Swarm role modifier
      if (this.swarmDirective.role === 'SPECTATOR' && (action === 'cheer' || action === 'star_eyes' || action === 'sit')) {
        driveMultiplier *= 1.8;
      }

      // Anti-repetition cooldown hysteresis
      const lastUsedAt = this._actionCooldowns.get(action) || 0;
      const elapsedMs = nowMs - lastUsedAt;
      const cooldownPenalty = (action !== 'idle' && action !== 'walk' && elapsedMs < 8000) ? 0.38 : 1.0;

      const utility = Math.max(0.01, baseWeight * driveMultiplier * cooldownPenalty);
      const logit = Math.log(utility) / temperature;
      if (logit > maxLogit) maxLogit = logit;
      scored.push({ action, utility, logit });
    }

    let expSum = 0;
    for (let i = 0; i < scored.length; i++) {
      scored[i].exp = Math.exp(scored[i].logit - maxLogit);
      expSum += scored[i].exp;
    }

    const probabilities = {};
    let r = _clamp(rng(), 0, 0.999999) * expSum;
    let chosen = scored[scored.length - 1];

    for (let i = 0; i < scored.length; i++) {
      const s = scored[i];
      const prob = expSum > 0 ? s.exp / expSum : 1 / scored.length;
      probabilities[s.action] = Number(prob.toFixed(4));
      r -= s.exp;
      if (r <= 0 && chosen === scored[scored.length - 1]) {
        chosen = s;
      }
    }

    this.lastSampledAction = chosen.action;
    this._actionCooldowns.set(chosen.action, nowMs);
    return {
      action: chosen.action,
      utility: Number(chosen.utility.toFixed(4)),
      probabilities
    };
  }

  /**
   * Samples a compact, token-budgeted consciousness slice for LLM / TrueAI prompting.
   */
  samplePromptContext(options = {}) {
    const maxEvents = options.maxEvents !== undefined ? Math.max(1, Number(options.maxEvents)) : 6;
    const minSalience = options.minSalience !== undefined ? Number(options.minSalience) : 0.2;
    const mood = this.getMoodDescriptor();
    const recent = this.stream.query({ minSalience, limit: maxEvents }).map((e) => ({
      origin: e.origin,
      modality: e.modality,
      type: e.type,
      salience: Number((e.salience || 0).toFixed(2)),
      summary: e.summary
    }));

    return {
      shellId: this.shellId,
      mood: mood.label,
      drives: {
        energy: Number(this.drives.energy.toFixed(2)),
        curiosity: Number(this.drives.curiosity.toFixed(2)),
        playfulness: Number(this.drives.playfulness.toFixed(2)),
        socialDrive: Number(this.drives.socialDrive.toFixed(2)),
        appetite: Number(this.drives.appetite.toFixed(2)),
        focusRespect: Number(this.drives.focusRespect.toFixed(2))
      },
      affect: {
        valence: Number(this.affect.valence.toFixed(2)),
        arousal: Number(this.affect.arousal.toFixed(2))
      },
      location: {
        x: Math.round(this.location.x),
        y: Math.round(this.location.y),
        borderCondition: this.location.borderCondition,
        state: this.location.state
      },
      swarmRole: this.swarmDirective.role,
      worldPhase: this.worldBlackboard && this.worldBlackboard.world ? this.worldBlackboard.world.phase : 'AMBIENT_WANDER',
      recentConsciousness: recent
    };
  }

  getSnapshot() {
    const ctx = this.samplePromptContext({ maxEvents: 6 });
    const desc = this.getMoodDescriptor();
    return Object.assign({}, ctx, {
      moodDescriptor: desc ? desc.label : ctx.mood
    });
  }
}

if (typeof window !== 'undefined') {
  window.ConsciousnessOrigin = ConsciousnessOrigin;
  window.ConsciousnessError = ConsciousnessError;
  window.CircularRingBuffer = CircularRingBuffer;
  window.WorldBlackboard = WorldBlackboard;
  window.ShellConsciousness = ShellConsciousness;
  window.ConsciousnessStreamLib = {
    ConsciousnessOrigin,
    ConsciousnessError,
    CircularRingBuffer,
    WorldBlackboard,
    ShellConsciousness
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ConsciousnessOrigin,
    ConsciousnessError,
    CircularRingBuffer,
    WorldBlackboard,
    ShellConsciousness
  };
}
