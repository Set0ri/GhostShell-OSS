/**
 * Master HeartbeatClock — Fixed-Strata Monotonic Simulation Scheduler
 *
 * Consolidates kinematics, spatial/sensory perception, homeostatic consciousness,
 * and World AI macro-ticks into four deterministic frequency strata:
 *   - Stratum 0 (KINEMATICS):       Default 24 Hz (41.67 ms — 1:1 with native 24fps sprite strips)
 *   - Stratum 1 (SENSORY_SPATIAL):  Default 4 Hz  (250 ms)
 *   - Stratum 2 (CONSCIOUSNESS):    Default 1 Hz  (1000 ms)
 *   - Stratum 3 (WORLD_DIRECTOR):   Default 0.2 Hz (5000 ms)
 *
 * Compatible with both Electron contextIsolated browser <script> loading and Node CommonJS tests.
 */

const HeartbeatStratum = Object.freeze({
  KINEMATICS: 'KINEMATICS',
  SENSORY_SPATIAL: 'SENSORY_SPATIAL',
  CONSCIOUSNESS: 'CONSCIOUSNESS',
  WORLD_DIRECTOR: 'WORLD_DIRECTOR'
});

const DEFAULT_STRATUM_CONFIGS = Object.freeze({
  [HeartbeatStratum.KINEMATICS]: {
    hz: 24,
    dormantHz: 12,
    budgetMs: 2.5,
    maxCatchUpSteps: 2
  },
  [HeartbeatStratum.SENSORY_SPATIAL]: {
    hz: 4,
    dormantHz: 1,
    budgetMs: 2.0,
    maxCatchUpSteps: 1
  },
  [HeartbeatStratum.CONSCIOUSNESS]: {
    hz: 1,
    dormantHz: 0.25,
    budgetMs: 1.5,
    maxCatchUpSteps: 1
  },
  [HeartbeatStratum.WORLD_DIRECTOR]: {
    hz: 0.2,
    dormantHz: 0.05,
    budgetMs: 2.0,
    maxCatchUpSteps: 1
  }
});

const STRATA_EXECUTION_ORDER = Object.freeze([
  HeartbeatStratum.KINEMATICS,
  HeartbeatStratum.SENSORY_SPATIAL,
  HeartbeatStratum.CONSCIOUSNESS,
  HeartbeatStratum.WORLD_DIRECTOR
]);

function _nowMs() {
  if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function _percentile(sortedArr, p) {
  if (!sortedArr || sortedArr.length === 0) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.floor((sortedArr.length - 1) * p)));
  return sortedArr[idx];
}

class HeartbeatClockError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'HeartbeatClockError';
    this.code = code;
  }
}

class HeartbeatClock {
  /**
   * @param {Object} options
   * @param {number} [options.kinematicsHz=24] Clean default 24 Hz matching native 24fps art
   * @param {number} [options.maxDeltaMs=100] Spiral-of-death frame delta clamp
   * @param {Function} [options.nowFn] Custom monotonic clock for deterministic testing
   * @param {Function} [options.onBudgetOverrun] Optional hook when a stratum exceeds budgetMs
   */
  constructor(options = {}) {
    const opts = options || {};
    this._now = typeof opts.nowFn === 'function' ? opts.nowFn : _nowMs;
    this.maxDeltaMs = Math.max(16, Number(opts.maxDeltaMs) || 100);
    this.isRunning = false;
    this.isDormant = false;
    this.totalTicks = 0;
    this._timerId = null;
    this._lastTickAtMs = null;
    this.onBudgetOverrun = typeof opts.onBudgetOverrun === 'function' ? opts.onBudgetOverrun : null;

    this._strata = {};
    for (let i = 0; i < STRATA_EXECUTION_ORDER.length; i++) {
      const name = STRATA_EXECUTION_ORDER[i];
      const base = DEFAULT_STRATUM_CONFIGS[name];
      const customHz = (name === HeartbeatStratum.KINEMATICS && opts.kinematicsHz !== undefined)
        ? Number(opts.kinematicsHz)
        : (opts.strataHz && opts.strataHz[name] !== undefined ? Number(opts.strataHz[name]) : base.hz);
      const validHz = Math.max(0.02, Math.min(240, isNaN(customHz) ? base.hz : customHz));

      this._strata[name] = {
        name,
        hz: validHz,
        dormantHz: Math.min(validHz, base.dormantHz),
        budgetMs: base.budgetMs,
        maxCatchUpSteps: base.maxCatchUpSteps,
        accumulatorMs: 0,
        tickCount: 0,
        overrunCount: 0,
        lastCostMs: 0,
        lastFiredAtMs: 0,
        costRing: new Array(32).fill(0),
        costRingIdx: 0,
        costRingFilled: 0,
        subscribers: [],
        lastError: null
      };
    }
  }

  /**
   * Registers or updates (upsert) a subscriber on a given stratum.
   */
  subscribe(stratumName, subscriberId, callback, options = {}) {
    const stratum = this._strata[stratumName];
    if (!stratum) {
      throw new HeartbeatClockError('INVALID_STRATUM', `Unknown heartbeat stratum: ${stratumName}`);
    }
    if (!subscriberId || typeof subscriberId !== 'string') {
      throw new HeartbeatClockError('INVALID_SUBSCRIBER_ID', 'subscriberId must be a non-empty string');
    }
    if (typeof callback !== 'function') {
      throw new HeartbeatClockError('INVALID_CALLBACK', `Subscriber ${subscriberId} requires a function callback`);
    }

    const priority = options.priority !== undefined ? Number(options.priority) : 50;
    const enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;

    const existingIdx = stratum.subscribers.findIndex((s) => s.id === subscriberId);
    const entry = {
      id: subscriberId,
      callback,
      priority: isNaN(priority) ? 50 : priority,
      enabled,
      errorCount: 0,
      lastError: null
    };

    if (existingIdx >= 0) {
      stratum.subscribers[existingIdx] = entry;
    } else {
      stratum.subscribers.push(entry);
    }

    // Higher priority executes first
    stratum.subscribers.sort((a, b) => b.priority - a.priority);
    return entry;
  }

  /**
   * Removes a subscriber from a stratum.
   */
  unsubscribe(stratumName, subscriberId) {
    const stratum = this._strata[stratumName];
    if (!stratum) return false;
    const idx = stratum.subscribers.findIndex((s) => s.id === subscriberId);
    if (idx < 0) return false;
    stratum.subscribers.splice(idx, 1);
    return true;
  }

  /**
   * Toggles an individual subscriber ON or OFF without removing its registration.
   */
  setSubscriberEnabled(stratumName, subscriberId, enabled) {
    const stratum = this._strata[stratumName];
    if (!stratum) return false;
    const sub = stratum.subscribers.find((s) => s.id === subscriberId);
    if (!sub) return false;
    sub.enabled = Boolean(enabled);
    return true;
  }

  /**
   * Updates the target frequency (Hz) of a stratum. Rebinds timer interval if KINEMATICS changes.
   */
  setStratumHz(stratumName, hz) {
    const stratum = this._strata[stratumName];
    if (!stratum) {
      throw new HeartbeatClockError('INVALID_STRATUM', `Unknown heartbeat stratum: ${stratumName}`);
    }
    const nextHz = Math.max(0.02, Math.min(240, Number(hz) || DEFAULT_STRATUM_CONFIGS[stratumName].hz));
    if (stratum.hz === nextHz) return nextHz;
    stratum.hz = nextHz;
    if (stratumName === HeartbeatStratum.KINEMATICS) {
      stratum.dormantHz = Math.min(nextHz, 12);
      if (this.isRunning) {
        this._rearmTimer();
      }
    }
    return nextHz;
  }

  getEffectiveHz(stratumName) {
    const stratum = this._strata[stratumName];
    if (!stratum) return 0;
    return this.isDormant ? stratum.dormantHz : stratum.hz;
  }

  /**
   * Enters or exits power-saving dormancy (downshifting all strata cleanly).
   */
  setDormant(dormant) {
    const next = Boolean(dormant);
    if (this.isDormant === next) return this.isDormant;
    this.isDormant = next;
    if (this.isRunning) {
      this._rearmTimer();
    }
    return this.isDormant;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this._lastTickAtMs = this._now();
    this._rearmTimer();
  }

  stop() {
    this.isRunning = false;
    if (this._timerId !== null) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  destroy() {
    this.stop();
    for (let i = 0; i < STRATA_EXECUTION_ORDER.length; i++) {
      const s = this._strata[STRATA_EXECUTION_ORDER[i]];
      s.subscribers = [];
      s.accumulatorMs = 0;
    }
  }

  _rearmTimer() {
    if (this._timerId !== null) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
    if (!this.isRunning) return;
    const baseHz = this.getEffectiveHz(HeartbeatStratum.KINEMATICS) || 24;
    const intervalMs = Math.max(4, Math.round(1000 / baseHz));
    this._timerId = setInterval(() => {
      this.step();
    }, intervalMs);
    if (this._timerId && typeof this._timerId.unref === 'function') {
      this._timerId.unref();
    }
  }

  /**
   * Advances the master clock to `explicitNowMs` (or `this._now()`).
   * Safe for both real-time scheduler loops and deterministic unit test stepping.
   */
  step(explicitNowMs) {
    const now = explicitNowMs !== undefined ? Number(explicitNowMs) : this._now();
    if (this._lastTickAtMs === null) {
      this._lastTickAtMs = now;
      return 0;
    }

    const rawDeltaMs = Math.max(0, now - this._lastTickAtMs);
    this._lastTickAtMs = now;
    // Spiral-of-death guard: clamp huge OS sleep/tab-background jumps
    const clampedDeltaMs = Math.min(this.maxDeltaMs, rawDeltaMs);
    this.totalTicks++;

    let firedStrataCount = 0;
    for (let i = 0; i < STRATA_EXECUTION_ORDER.length; i++) {
      const name = STRATA_EXECUTION_ORDER[i];
      const stratum = this._strata[name];
      const effHz = this.isDormant ? stratum.dormantHz : stratum.hz;
      const periodMs = 1000 / effHz;

      stratum.accumulatorMs += clampedDeltaMs;
      if (stratum.accumulatorMs + 0.001 < periodMs) {
        continue;
      }

      let steps = 0;
      while (stratum.accumulatorMs + 0.001 >= periodMs && steps < stratum.maxCatchUpSteps) {
        stratum.accumulatorMs -= periodMs;
        steps++;
        this._dispatchStratum(stratum, periodMs, now);
        firedStrataCount++;
      }

      // Drop excess backlog beyond maxCatchUpSteps to preserve UI smoothness
      if (stratum.accumulatorMs >= periodMs) {
        stratum.accumulatorMs = stratum.accumulatorMs % periodMs;
      }
    }

    return firedStrataCount;
  }

  _dispatchStratum(stratum, dtMs, nowMs) {
    const startMs = this._now();
    const dtSec = dtMs / 1000;
    stratum.tickCount++;
    stratum.lastFiredAtMs = nowMs;

    const tickInfo = {
      stratum: stratum.name,
      dtMs,
      dtSec,
      nowMs,
      tickCount: stratum.tickCount,
      isDormant: this.isDormant
    };

    const subs = stratum.subscribers;
    for (let i = 0; i < subs.length; i++) {
      const sub = subs[i];
      if (!sub || !sub.enabled) continue;
      try {
        sub.callback(tickInfo);
      } catch (err) {
        sub.errorCount++;
        sub.lastError = err ? String(err.message || err) : 'Unknown subscriber error';
        stratum.lastError = sub.lastError;
      }
    }

    const costMs = Math.max(0, this._now() - startMs);
    stratum.lastCostMs = costMs;
    stratum.costRing[stratum.costRingIdx] = costMs;
    stratum.costRingIdx = (stratum.costRingIdx + 1) % stratum.costRing.length;
    if (stratum.costRingFilled < stratum.costRing.length) {
      stratum.costRingFilled++;
    }

    if (costMs > stratum.budgetMs) {
      stratum.overrunCount++;
      if (this.onBudgetOverrun) {
        try {
          this.onBudgetOverrun({
            stratum: stratum.name,
            costMs,
            budgetMs: stratum.budgetMs,
            overrunCount: stratum.overrunCount
          });
        } catch (_) {}
      }
    }
  }

  /**
   * Returns live rolling performance telemetry across all strata.
   */
  getTelemetry() {
    const strataStats = {};
    let totalFrameOverheadMs = 0;

    for (let i = 0; i < STRATA_EXECUTION_ORDER.length; i++) {
      const name = STRATA_EXECUTION_ORDER[i];
      const s = this._strata[name];
      const samples = s.costRing.slice(0, s.costRingFilled).sort((a, b) => a - b);
      const p50Ms = Number(_percentile(samples, 0.5).toFixed(3));
      const p95Ms = Number(_percentile(samples, 0.95).toFixed(3));
      totalFrameOverheadMs += p50Ms;

      strataStats[name] = {
        hz: s.hz,
        effectiveHz: this.getEffectiveHz(name),
        budgetMs: s.budgetMs,
        lastCostMs: Number(s.lastCostMs.toFixed(3)),
        p50Ms,
        p95Ms,
        p95CostMs: p95Ms,
        tickCount: s.tickCount,
        overrunCount: s.overrunCount,
        subscriberCount: s.subscribers.length,
        activeSubscribers: s.subscribers.filter((sub) => sub.enabled).length,
        lastError: s.lastError
      };
    }

    return {
      isRunning: this.isRunning,
      isDormant: this.isDormant,
      totalTicks: this.totalTicks,
      kinematicsHz: this.getEffectiveHz(HeartbeatStratum.KINEMATICS),
      estimatedFrameOverheadMs: Number(totalFrameOverheadMs.toFixed(3)),
      strata: strataStats
    };
  }
}

if (typeof window !== 'undefined') {
  window.HeartbeatStratum = HeartbeatStratum;
  window.HeartbeatClock = HeartbeatClock;
  window.HeartbeatClockError = HeartbeatClockError;
  window.HeartbeatClockLib = { HeartbeatStratum, HeartbeatClock, HeartbeatClockError };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    HeartbeatStratum,
    DEFAULT_STRATUM_CONFIGS,
    HeartbeatClock,
    HeartbeatClockError
  };
}
