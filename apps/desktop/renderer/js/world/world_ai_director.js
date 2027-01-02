/**
 * WorldAiDirector — Game-Grade Habitat Monitor, Clean Resource Spawner & Swarm Coordinator
 *
 * Inspired by modern game AI (Director pacing state machines, Smart-Object reservation,
 * and Squad Blackboard coordination) streamlined specifically for GhostShell 1.0:
 *   1. Global Event & Habitat Phase Monitor (`CALM_FOCUS`, `AMBIENT_WANDER`, `PLAYFUL_BURST`, `RESTFUL_SLUMBER`)
 *   2. Clean Resource Spawning Governance (clutter cap, safe drop corridors away from cursor/HUD,
 *      focus/slumber quiet gating, and persona-weighted item selection)
 *   3. Emergent Swarm Choreography (`CHASER` / `CONTESTANT` / `SPECTATOR` foraging roles,
 *      anti-crowding spatial slot spacing, duo/trio sync cues, and global speech mutex)
 */

const WorldPhase = Object.freeze({
  CALM_FOCUS: 'CALM_FOCUS',
  AMBIENT_WANDER: 'AMBIENT_WANDER',
  PLAYFUL_BURST: 'PLAYFUL_BURST',
  RESTFUL_SLUMBER: 'RESTFUL_SLUMBER'
});

const SwarmRole = Object.freeze({
  SOLO: 'SOLO',
  CHASER: 'CHASER',
  CONTESTANT: 'CONTESTANT',
  SPECTATOR: 'SPECTATOR',
  DUO_SYNC: 'DUO_SYNC'
});

function _clamp01(v) {
  const n = Number(v);
  if (isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

class WorldAiDirector {
  constructor(options = {}) {
    this.worldBlackboard = options.worldBlackboard || null;
    this.governor = options.governor || null;
    this.heartbeatClock = options.heartbeatClock || null;

    this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    this.maxConcurrentItems = options.maxConcurrentItems !== undefined
      ? Math.max(1, Number(options.maxConcurrentItems) || 1)
      : 1;
    this.baseSpawnIntervalMs = options.baseSpawnIntervalMs !== undefined
      ? Math.max(5000, Math.min(86400000, Number(options.baseSpawnIntervalMs) || 3600000))
      : 3600000;
    this.spawnJitterRatio = options.spawnJitterRatio !== undefined
      ? Math.max(0, Math.min(0.5, Number(options.spawnJitterRatio)))
      : 0.25; // ±25% randomness (~45–75 min for 1h default)
    this.deferInitialSpawn = Boolean(options.deferInitialSpawn);
    this.dormancyIdleMs = options.dormancyIdleMs || 180000; // 3 min user inactivity -> RESTFUL_SLUMBER
    this.minGlobalSpeechGapMs = options.minGlobalSpeechGapMs || 12000;

    this.phase = WorldPhase.AMBIENT_WANDER;
    this.excitement = 0.3;
    this.flowStateScore = 0.25;
    this.lastItemSpawnAtMs = 0;
    this.nextItemSpawnAtMs = 0;
    this._needsScheduleReset = false;
    this.lastSpeechAtMs = 0;
    this.lastSpeechShellId = null;
    this.totalGovernedSpawns = 0;

    if (this.worldBlackboard && typeof this.worldBlackboard.onEvent === 'function') {
      this.worldBlackboard.onEvent('world_ai_director', (evt) => {
        this._onGlobalEvent(evt);
      });
    }
  }

  _onGlobalEvent(evt) {
    if (!evt || !evt.type) return;
    switch (evt.type) {
      case 'ITEM_CLAIMED':
        this.excitement = _clamp01(this.excitement + 0.22);
        break;
      case 'SWARM_DUEL':
      case 'DUO_VIGNETTE':
        this.excitement = _clamp01(this.excitement + 0.28);
        break;
      case 'USER_CHAT':
        this.excitement = _clamp01(this.excitement + 0.18);
        this.flowStateScore = _clamp01(this.flowStateScore * 0.75);
        break;
      case 'MODALITY_PERCEPT': {
        const sal = evt.payload && evt.payload.saliencyRatio !== undefined ? Number(evt.payload.saliencyRatio) : 0.2;
        if (sal > 0.4) {
          this.excitement = _clamp01(this.excitement + 0.08);
        }
        break;
      }
      default:
        break;
    }
  }

  /**
   * Stratum-3 Macro Pulse: Updates global habitat phase, dormancy, resource spawning, and swarm slots.
   *
   * @param {Object} context
   * @param {number} [context.nowMs]
   * @param {Array}  [context.companions] Array of CompanionInstance or { id, x, y, consciousness }
   * @param {Array}  [context.activeItems] Array of active spawned items from ItemSpawner
   * @param {Array}  [context.avoidRects] Open UI panels (TalkBar, ActionDock) to avoid dropping items onto
   * @param {Function} [context.onSpawnItem] Callback `(type, x, y)` when Director decides to drop a resource
   */
  tick(context = {}) {
    if (!this.enabled) return this.getTelemetry();
    if (this.governor && !this.governor.isEffectiveActive('world_ai')) {
      return this.getTelemetry();
    }

    const nowMs = context.nowMs !== undefined ? Number(context.nowMs) : Date.now();
    const companions = Array.isArray(context.companions) ? context.companions : [];
    const activeItems = Array.isArray(context.activeItems) ? context.activeItems : [];
    const wb = this.worldBlackboard;

    // 1. Update Flow & Excitement curves from Blackboard
    const activity = wb && wb.sensory ? wb.sensory.activityType : 'idle';
    const cursorIdleMs = wb && wb.spatial ? Number(wb.spatial.cursorIdleMs) || 0 : 0;

    let targetFlow = 0.25;
    if (activity === 'coding' || activity === 'reading') {
      targetFlow = cursorIdleMs < 45000 ? 0.82 : 0.55;
    } else if (activity === 'gaming') {
      targetFlow = 0.88;
    } else if (activity === 'idle' && cursorIdleMs >= this.dormancyIdleMs) {
      targetFlow = 0.05;
    }

    this.flowStateScore = _clamp01(this.flowStateScore + (targetFlow - this.flowStateScore) * 0.35);
    this.excitement = _clamp01(this.excitement * 0.92); // Natural cooldown per macro tick

    // 2. Determine Macro World Phase
    if (cursorIdleMs >= this.dormancyIdleMs) {
      this.phase = WorldPhase.RESTFUL_SLUMBER;
    } else if (this.flowStateScore >= 0.7) {
      this.phase = WorldPhase.CALM_FOCUS;
    } else if (this.excitement >= 0.58 || activeItems.length > 0) {
      this.phase = WorldPhase.PLAYFUL_BURST;
    } else {
      this.phase = WorldPhase.AMBIENT_WANDER;
    }

    // Sync clock dormancy with RESTFUL_SLUMBER
    if (this.heartbeatClock && typeof this.heartbeatClock.setDormant === 'function') {
      this.heartbeatClock.setDormant(this.phase === WorldPhase.RESTFUL_SLUMBER);
    }

    if (wb) {
      wb.updateSensory({ flowStateScore: this.flowStateScore });
      wb.updateWorld({
        phase: this.phase,
        excitement: this.excitement,
        activeItemCount: activeItems.length,
        swarmSize: companions.length,
        lastSpeechAtMs: this.lastSpeechAtMs,
        lastSpeechShellId: this.lastSpeechShellId
      });
    }

    // 3. Arbitrate Swarm Foraging Roles & Anti-Crowding Slots
    const choreographyActive = !this.governor || this.governor.isEffectiveActive('swarm_choreography');
    let foragingPlan = [];
    let slotAssignments = {};
    if (choreographyActive && companions.length > 0) {
      foragingPlan = this.arbitrateItemForaging(companions, activeItems, nowMs);
      const screenW = wb && wb.spatial ? wb.spatial.screenWidth : 1920;
      slotAssignments = this.computeAntiCrowdingSlots(companions, screenW);
    }

    // 4. Evaluate Clean Resource Spawning
    let spawnedDecision = null;
    if (context.autoSpawnEnabled !== false && typeof context.onSpawnItem === 'function') {
      spawnedDecision = this.evaluateResourceSpawn({
        nowMs,
        companions,
        activeItems,
        avoidRects: context.avoidRects || [],
        rng: context.rng
      });
      if (spawnedDecision && spawnedDecision.shouldSpawn) {
        this.lastItemSpawnAtMs = nowMs;
        this.nextItemSpawnAtMs = nowMs + this._sampleNextSpawnDelayMs(context.rng);
        this.totalGovernedSpawns++;
        context.onSpawnItem(spawnedDecision.itemType, spawnedDecision.x, spawnedDecision.y);
        if (wb) {
          wb.emitEvent('ITEM_SPAWNED', {
            origin: 'WORLD_AI',
            itemType: spawnedDecision.itemType,
            x: spawnedDecision.x
          }, 0.55);
        }
      }
    }

    return {
      phase: this.phase,
      flowStateScore: Number(this.flowStateScore.toFixed(2)),
      excitement: Number(this.excitement.toFixed(2)),
      foragingPlan,
      slotAssignments,
      spawnedDecision
    };
  }

  /**
   * Clean Resource Spawner Governance:
   * Enforces clutter cap, respects focus/slumber/privacy quiet gates, weights item types
   * by deployed companion personas, and picks a safe X coordinate away from cursor & HUD wings.
   */
  evaluateResourceSpawn(params = {}) {
    const nowMs = params.nowMs !== undefined ? Number(params.nowMs) : Date.now();
    const companions = Array.isArray(params.companions) ? params.companions : [];
    const activeItems = Array.isArray(params.activeItems) ? params.activeItems : [];
    const rng = typeof params.rng === 'function' ? params.rng : Math.random;

    if (companions.length === 0) {
      return { shouldSpawn: false, reason: 'NO_COMPANIONS' };
    }
    if (activeItems.length >= this.maxConcurrentItems) {
      return { shouldSpawn: false, reason: 'CLUTTER_CAP_REACHED' };
    }
    if (this.phase === WorldPhase.RESTFUL_SLUMBER || this.phase === WorldPhase.CALM_FOCUS) {
      return { shouldSpawn: false, reason: `QUIET_PHASE_${this.phase}` };
    }
    if (this.worldBlackboard && this.worldBlackboard.sensory && this.worldBlackboard.sensory.privacyShieldPaused) {
      return { shouldSpawn: false, reason: 'PRIVACY_SHIELD_PAUSED' };
    }

    if (this.nextItemSpawnAtMs === 0 && (this._needsScheduleReset || (this.deferInitialSpawn && this.lastItemSpawnAtMs === 0))) {
      this.nextItemSpawnAtMs = nowMs + this._sampleNextSpawnDelayMs(rng);
      this._needsScheduleReset = false;
      return { shouldSpawn: false, reason: 'INTERVAL_COOLDOWN', nextSpawnAtMs: this.nextItemSpawnAtMs };
    }

    if (this.nextItemSpawnAtMs > 0 && nowMs < this.nextItemSpawnAtMs) {
      return { shouldSpawn: false, reason: 'INTERVAL_COOLDOWN', nextSpawnAtMs: this.nextItemSpawnAtMs };
    }

    const elapsed = nowMs - this.lastItemSpawnAtMs;
    if (this.lastItemSpawnAtMs > 0 && this.nextItemSpawnAtMs === 0 && elapsed < this.baseSpawnIntervalMs) {
      return { shouldSpawn: false, reason: 'INTERVAL_COOLDOWN' };
    }

    // Persona-informed weights across ('coin', 'meat', 'food')
    const weights = { coin: 1.0, meat: 1.0, food: 1.0 };
    for (let i = 0; i < companions.length; i++) {
      const id = String(companions[i].id || companions[i].shellId || '').toLowerCase();
      if (id.includes('luffy') || id.includes('gear5') || id.includes('zoro')) {
        weights.meat += 1.25;
      } else if (id.includes('nami') || id.includes('draco')) {
        weights.coin += 1.35;
      } else if (id.includes('chopper') || id.includes('sanji') || id.includes('cc') || id.includes('nezuko')) {
        weights.food += 1.25;
      }
    }

    const totalW = weights.coin + weights.meat + weights.food;
    let pick = rng() * totalW;
    let itemType = 'coin';
    for (const [k, w] of Object.entries(weights)) {
      pick -= w;
      if (pick <= 0) {
        itemType = k;
        break;
      }
    }

    const screenW = this.worldBlackboard && this.worldBlackboard.spatial
      ? this.worldBlackboard.spatial.screenWidth
      : 1920;
    const cursorX = this.worldBlackboard && this.worldBlackboard.spatial
      ? this.worldBlackboard.spatial.cursorX
      : -1000;
    const avoidRects = Array.isArray(params.avoidRects) ? params.avoidRects : [];

    const x = this._pickSafeDropX(screenW, cursorX, avoidRects, rng);
    return {
      shouldSpawn: true,
      itemType,
      x,
      y: -36,
      reason: 'DIRECTOR_APPROVED'
    };
  }

  _sampleNextSpawnDelayMs(rng = Math.random) {
    const base = Math.max(5000, Number(this.baseSpawnIntervalMs) || 3600000);
    const jitter = Math.max(0, Math.min(0.5, Number(this.spawnJitterRatio) || 0));
    if (jitter <= 0) return Math.round(base);
    const raw = typeof rng === 'function' ? Number(rng()) : Math.random();
    const r = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : Math.random();
    const factor = (1 - jitter) + (r * 2 * jitter);
    return Math.max(5000, Math.round(base * factor));
  }

  setBaseSpawnIntervalMs(intervalMs) {
    const parsed = Number(intervalMs);
    const nextMs = (Number.isFinite(parsed) && parsed > 0)
      ? Math.max(5000, Math.min(86400000, Math.round(parsed)))
      : 3600000;
    if (nextMs !== this.baseSpawnIntervalMs) {
      this.baseSpawnIntervalMs = nextMs;
      this.nextItemSpawnAtMs = 0;
      this._needsScheduleReset = true;
    }
    return this.baseSpawnIntervalMs;
  }

  setSpawnIntervalSec(intervalSec) {
    const parsed = Number(intervalSec);
    return this.setBaseSpawnIntervalMs((Number.isFinite(parsed) && parsed > 0 ? parsed : 3600) * 1000);
  }

  resetSpawnSchedule() {
    this.nextItemSpawnAtMs = 0;
    this._needsScheduleReset = true;
  }

  _pickSafeDropX(screenW, cursorX, avoidRects, rng) {
    const minX = 90;
    const maxX = Math.max(minX + 120, screenW - 110);

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidateX = Math.round(minX + rng() * (maxX - minX));
      if (Math.abs(candidateX - cursorX) < 130) continue;
      let overlapsHud = false;
      for (let r = 0; r < avoidRects.length; r++) {
        const rect = avoidRects[r];
        if (rect && candidateX >= rect.left - 40 && candidateX <= rect.right + 40) {
          overlapsHud = true;
          break;
        }
      }
      if (!overlapsHud) return candidateX;
    }

    return Math.round((minX + maxX) * 0.5);
  }

  /**
   * Smart-Object Foraging Role Arbitration:
   * Assigns at most 1 `CHASER` and 1 `CONTESTANT` per unclaimed ground/falling item,
   * while remaining companions become `SPECTATOR` instead of dogpiling identically.
   */
  arbitrateItemForaging(arg1, arg2, nowMs = Date.now()) {
    let companions = arg1;
    let activeItems = arg2;
    // Support both (companions[], items[]) and (singleItem, companions[]) call conventions
    if (arg1 && !Array.isArray(arg1) && Array.isArray(arg2)) {
      activeItems = [arg1];
      companions = arg2;
    }

    const assignments = [];
    Object.defineProperty(assignments, 'get', {
      enumerable: false,
      value: (shellId) => {
        const hit = assignments.find((a) => a.shellId === shellId);
        return hit ? hit.role : undefined;
      }
    });

    if (!Array.isArray(companions) || companions.length === 0 || !Array.isArray(activeItems) || activeItems.length === 0) {
      return assignments;
    }

    const availableShells = companions.filter((c) => {
      const phys = c.physics || c.location || c;
      return !phys.isPinned && !phys.isSnoozed && !phys.isDragging;
    });
    if (availableShells.length === 0) return assignments;

    const assignedShellIds = new Set();

    for (let i = 0; i < activeItems.length; i++) {
      const item = activeItems[i];
      if (!item || item.state === 'claimed' || item.state === 'expired') continue;

      const ranked = availableShells
        .filter((c) => !assignedShellIds.has(c.id || c.shellId))
        .map((c) => {
          const cx = c.physics ? c.physics.x + (c.physics.width || 0) / 2 : (c.x || 0);
          const dist = Math.abs(cx - item.x);
          const appetite = (c.consciousness && c.consciousness.drives) ? c.consciousness.drives.appetite : 0.4;
          const score = dist - appetite * 140;
          return { comp: c, shellId: c.id || c.shellId, dist, score };
        })
        .sort((a, b) => a.score - b.score);

      if (ranked.length >= 1) {
        const primary = ranked[0];
        assignedShellIds.add(primary.shellId);
        const directive = {
          role: SwarmRole.CHASER,
          targetItemId: item.id,
          expiresAtMs: nowMs + 8000
        };
        if (primary.comp.consciousness && typeof primary.comp.consciousness.feed === 'function') {
          primary.comp.consciousness.feed({
            origin: 'WORLD_AI',
            type: 'FORAGING_ROLE',
            salience: 0.65,
            summary: `Assigned CHASER for ${item.type}`,
            swarmDirective: directive
          });
        }
        assignments.push({ shellId: primary.shellId, itemId: item.id, role: SwarmRole.CHASER });
      }

      if (ranked.length >= 2 && ranked[1].dist < 480) {
        const rival = ranked[1];
        assignedShellIds.add(rival.shellId);
        const directive = {
          role: SwarmRole.CONTESTANT,
          targetItemId: item.id,
          expiresAtMs: nowMs + 8000
        };
        if (rival.comp.consciousness && typeof rival.comp.consciousness.feed === 'function') {
          rival.comp.consciousness.feed({
            origin: 'WORLD_AI',
            type: 'FORAGING_ROLE',
            salience: 0.6,
            summary: `Assigned CONTESTANT for ${item.type}`,
            swarmDirective: directive
          });
        }
        assignments.push({ shellId: rival.shellId, itemId: item.id, role: SwarmRole.CONTESTANT });
      }
    }

    // Remaining available shells observe/cheer as spectators rather than piling up
    for (let i = 0; i < availableShells.length; i++) {
      const c = availableShells[i];
      const sid = c.id || c.shellId;
      if (assignedShellIds.has(sid)) continue;
      if (c.consciousness && typeof c.consciousness.feed === 'function') {
        c.consciousness.feed({
          origin: 'WORLD_AI',
          type: 'FORAGING_ROLE',
          salience: 0.25,
          summary: 'Observing swarm foraging as SPECTATOR',
          swarmDirective: {
            role: SwarmRole.SPECTATOR,
            targetItemId: null,
            expiresAtMs: nowMs + 6000
          }
        });
      }
      assignments.push({ shellId: sid, itemId: null, role: SwarmRole.SPECTATOR });
    }

    return assignments;
  }

  /**
   * Computes evenly distributed horizontal sanctuary slots so companions don't stack on one pixel.
   */
  computeAntiCrowdingSlots(companions, screenWidth = 1920) {
    const slots = {};
    if (!Array.isArray(companions) || companions.length === 0) return slots;
    const margin = 120;
    const usableW = Math.max(240, screenWidth - margin * 2);
    const ordered = companions.slice().sort((a, b) => {
      const ax = a.physics ? a.physics.x : (a.x || 0);
      const bx = b.physics ? b.physics.x : (b.x || 0);
      return ax - bx;
    });

    const count = ordered.length;
    for (let i = 0; i < count; i++) {
      const sid = ordered[i].id || ordered[i].shellId;
      const slotX = Math.round(margin + ((i + 0.5) / count) * usableW);
      slots[sid] = slotX;
      if (ordered[i].consciousness && ordered[i].consciousness.swarmDirective) {
        ordered[i].consciousness.swarmDirective.slotX = slotX;
      }
    }
    return slots;
  }

  /**
   * Global Speech Bubble Mutex:
   * Prevents overlapping autonomous dialogue bubbles across the swarm and suppresses
   * unprompted chatter during `CALM_FOCUS` / `RESTFUL_SLUMBER`.
   */
  tryAcquireSpeechPermit(shellId, options = {}) {
    const nowMs = options.nowMs !== undefined ? Number(options.nowMs) : Date.now();
    const userInitiated = Boolean(options.userInitiated);

    if (userInitiated) {
      this.lastSpeechAtMs = nowMs;
      this.lastSpeechShellId = shellId;
      if (this._shellSpeechState) {
        this._shellSpeechState.delete(shellId);
      }
      return { permitted: true, reason: 'USER_INITIATED' };
    }

    if (this.phase === WorldPhase.CALM_FOCUS || this.phase === WorldPhase.RESTFUL_SLUMBER) {
      return { permitted: false, reason: `SUPPRESSED_${this.phase}` };
    }

    if (this.lastSpeechAtMs > 0 && (nowMs - this.lastSpeechAtMs) < this.minGlobalSpeechGapMs) {
      return { permitted: false, reason: 'GLOBAL_SPEECH_COOLDOWN' };
    }

    if (!this._shellSpeechState) {
      this._shellSpeechState = new Map();
    }
    const prevShellState = this._shellSpeechState.get(shellId) || { ignoredCount: 0, nextAllowedAtMs: 0 };
    if (prevShellState.nextAllowedAtMs > 0 && nowMs < prevShellState.nextAllowedAtMs) {
      return {
        permitted: false,
        reason: 'IGNORED_SHELL_BACKOFF',
        ignoredCount: prevShellState.ignoredCount,
        retryAfterMs: prevShellState.nextAllowedAtMs - nowMs
      };
    }

    const nextIgnored = prevShellState.ignoredCount + 1;
    const cooldownMs = nextIgnored <= 1
      ? 15000
      : (nextIgnored === 2 ? 300000 : (nextIgnored === 3 ? 900000 : 1800000));
    this._shellSpeechState.set(shellId, {
      ignoredCount: nextIgnored,
      nextAllowedAtMs: nowMs + cooldownMs
    });

    this.lastSpeechAtMs = nowMs;
    this.lastSpeechShellId = shellId;
    return { permitted: true, reason: 'PERMIT_GRANTED', ignoredCount: nextIgnored };
  }

  acknowledgeShellSpeech(shellId) {
    if (this._shellSpeechState && shellId) {
      this._shellSpeechState.delete(shellId);
    }
  }

  getTelemetry() {
    return {
      enabled: this.enabled,
      phase: this.phase,
      flowStateScore: Number(this.flowStateScore.toFixed(2)),
      excitement: Number(this.excitement.toFixed(2)),
      maxConcurrentItems: this.maxConcurrentItems,
      baseSpawnIntervalMs: this.baseSpawnIntervalMs,
      nextItemSpawnAtMs: this.nextItemSpawnAtMs,
      totalGovernedSpawns: this.totalGovernedSpawns,
      lastSpeechShellId: this.lastSpeechShellId
    };
  }

  getSnapshot() {
    return this.getTelemetry();
  }
}

if (typeof window !== 'undefined') {
  window.WorldPhase = WorldPhase;
  window.SwarmRole = SwarmRole;
  window.WorldAiDirector = WorldAiDirector;
  window.WorldAiDirectorLib = { WorldPhase, SwarmRole, WorldAiDirector };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WorldPhase,
    SwarmRole,
    WorldAiDirector
  };
}
