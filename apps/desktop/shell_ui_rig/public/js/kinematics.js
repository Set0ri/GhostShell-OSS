/**
 * GhostNShell 2.0 — 60 FPS Zero-Moonwalk Companion Kinematics for Shell UI Rig (`kinematics.js`)
 *
 * Implements physical companion motion inside `SafeViewport` so every interaction feel
 * (Attentive Hold, `< 5px` Click vs `>= 5px` Pick-Up, Ballistic Toss, Gravity, Wall Climb,
 * Ceiling Crawl, Pinned Lock, and Mobile IME Floor Lift) behaves identically to production:
 * - Facing follows movement. The renderer accounts for the native facing of each sprite.
 * - Attentive Hold: When `isAttentiveHold === true` and no explicit user locomotion override
 *   is running, horizontal autonomous patrol pauses (`vx = 0`) so open UI never drifts away!
 */

import { clamp } from './spatial_solver.js';

/** Duration (ms) that the minimal floating `Zzz` drift stays visible after entering Snooze before fading away */
export const SNOOZE_ZZZ_DURATION_MS = 4800;

const GROUND_SPEED = new Map([['walk', 82], ['run', 145], ['dash', 205], ['crawl', 40]]);

export class RigCompanionActor {
  /**
   * @param {Object} init
   * @param {number} init.id
   * @param {string} init.shellId
   * @param {string} init.name
   * @param {string} init.archetype
   * @param {string} init.accent
   * @param {number} init.x
   * @param {number} init.y
   * @param {number} [init.scale=1.0]
   */
  constructor(init) {
    this.id = init.id;
    this.shellId = init.shellId;
    this.name = init.name;
    this.archetype = init.archetype || 'Companion';
    this.accent = init.accent || '#6366f1';

    this.x = Number(init.x) || 420;
    this.y = Number(init.y) || 720;
    this.vx = 48;
    this.vy = 0;
    this.facingLeft = false;

    this.scale = clamp(Number(init.scale) || 1.0, 0.15, 2.5);
    this.autonomousWalk = true;
    this.isPinned = false;
    this.isSnoozed = false;
    this.snoozeZzzUntilMs = 0;
    this.lightingEnabled = true;

    /** @type {'floor' | 'airborne' | 'wall_left' | 'wall_right' | 'ceiling' | 'dragged'} */
    this.surfaceMode = 'floor';
    this.activePose = 'walk';
    this.explicitAction = null;
    this.explicitActionUntilMs = 0;
    this.userLocomotionOverrideUntilMs = 0;
    this.locomotionStartedAtMs = 0;

    // Subtle squash & stretch spring on landing / jump
    this.impulseScaleX = 1.0;
    this.impulseScaleY = 1.0;

    this.patrolPauseUntilMs = 0;
    this.nextDecisionAtMs = Date.now() + 3400;
    this.lastFlipAtMs = 0;
  }

  getPixelSize() {
    // Default 1:1 shell size is 60px (50% of legacy 120px) for compact ambient desktop presence
    return Math.max(18, Math.min(220, Math.round(60 * this.scale)));
  }

  /**
   * Returns exact subpixel top-left coordinates `{ x, y, size }` for zero-jitter GPU `translate3d`.
   * @returns {{ x: number, y: number, size: number }}
   */
  getFloatTransform() {
    const px = this.getPixelSize();
    return {
      x: this.x - px * 0.5,
      y: this.y - px,
      size: px,
    };
  }

  /**
   * Updates `facingLeft` with a `180ms` hysteresis guard to eliminate rapid flip micro-jitter.
   * @param {boolean} wantLeft
   * @param {number} nowMs
   * @param {boolean} [force=false]
   */
  setFacingLeftSmooth(wantLeft, nowMs, force = false) {
    if (this.facingLeft === wantLeft) return;
    if (force || nowMs - this.lastFlipAtMs >= 180) {
      this.facingLeft = wantLeft;
      this.lastFlipAtMs = nowMs;
    }
  }

  /**
   * Returns bounding box `[left, top, right, bottom]` anchored at `(this.x, this.y)` (bottom-center feet).
   * @returns {import('./types.js').Rect}
   */
  getRect() {
    const px = this.getPixelSize();
    const left = Math.round(this.x - px * 0.5);
    const top = Math.round(this.y - px);
    return {
      left,
      top,
      right: left + px,
      bottom: top + px,
      width: px,
      height: px,
    };
  }

  /**
   * Enters peaceful Deep Sleep / Snooze (`isSnoozed = true`):
   * - Shows floating `Zzz` for `SNOOZE_ZZZ_DURATION_MS` (`4.8s`), after which all overhead visuals disappear.
   * - Stops horizontal patrol; if clinging unpinned to a wall or ceiling, gently drops to the floor to rest.
   * @param {number} [nowMs]
   */
  enterSnooze(nowMs = Date.now()) {
    this.isSnoozed = true;
    this.snoozeZzzUntilMs = nowMs + SNOOZE_ZZZ_DURATION_MS;
    this.explicitAction = null;
    this.explicitActionUntilMs = 0;
    this.userLocomotionOverrideUntilMs = 0;
    this.vx = 0;

    if (
      !this.isPinned &&
      (this.surfaceMode === 'wall_left' ||
        this.surfaceMode === 'wall_right' ||
        this.surfaceMode === 'ceiling')
    ) {
      this.surfaceMode = 'airborne';
      this.vy = 0;
    } else {
      this.impulseScaleX = 1.07;
      this.impulseScaleY = 0.93;
      this.activePose = 'sleep';
    }
  }

  /**
   * Wakes the companion from Snooze and resumes clean default autonomous behavior.
   * @param {number} [nowMs]
   */
  wakeFromSnooze(nowMs = Date.now()) {
    if (!this.isSnoozed) return;
    this.isSnoozed = false;
    this.isPinned = false;
    this.snoozeZzzUntilMs = 0;
    if (this.explicitAction === 'sleep') {
      this.explicitAction = null;
      this.explicitActionUntilMs = 0;
    }
    this.impulseScaleX = 0.89;
    this.impulseScaleY = 1.13;
    this.patrolPauseUntilMs = nowMs + 520;
    this.nextDecisionAtMs = nowMs + 2800;
    if (this.surfaceMode === 'floor') {
      this.activePose = 'idle';
    }
  }

  triggerExplicitAction(actionKey, durationMs = 4200, isLocomotion = false) {
    const now = Date.now();
    if (actionKey === 'sleep') {
      this.enterSnooze(now);
      return;
    }
    this.isSnoozed = false;
    this.snoozeZzzUntilMs = 0;
    const directional = /^(walk|run|dash|crawl|jump|ceiling_crawl)_(left|right)$/.exec(actionKey);
    if (directional) {
      actionKey = directional[1];
      this.facingLeft = directional[2] === 'left';
    }
    if (GROUND_SPEED.has(actionKey)) {
      this.surfaceMode = 'floor';
      this.explicitAction = actionKey;
      this.explicitActionUntilMs = now + durationMs;
      this.userLocomotionOverrideUntilMs = now + durationMs;
      this.locomotionStartedAtMs = now;
      const speed = GROUND_SPEED.get(actionKey);
      this.vx = this.facingLeft ? -speed : speed;
      return;
    }
    if (actionKey === 'ceiling' || actionKey === 'ceiling_crawl') {
      this.surfaceMode = 'ceiling';
      this.explicitAction = 'ceiling';
      this.explicitActionUntilMs = this.userLocomotionOverrideUntilMs = now + durationMs;
      this.locomotionStartedAtMs = now;
      this.vx = this.facingLeft ? -48 : 48;
      this.vy = 0;
      return;
    }
    if (actionKey === 'climb' || actionKey === 'left_wall_climb' || actionKey === 'right_wall_climb') {
      this.explicitAction = 'climb';
      this.explicitActionUntilMs = now + durationMs;
      this.userLocomotionOverrideUntilMs = now + durationMs;
      this.locomotionStartedAtMs = now;
      if (actionKey === 'climb') this.facingLeft = this.x <= (this.screenCenterX ?? this.x);
      else this.facingLeft = actionKey === 'left_wall_climb';
      this.surfaceMode = this.facingLeft ? 'wall_left' : 'wall_right';
      this.vx = 0;
      this.vy = -88;
      return;
    }
    if (actionKey === 'jump') {
      if (!directional && this.surfaceMode.startsWith('wall_')) this.facingLeft = this.surfaceMode === 'wall_right';
      this.surfaceMode = 'airborne';
      this.vy = -520;
      this.vx = (this.facingLeft ? -1 : 1) * 110;
      this.impulseScaleX = 0.88;
      this.impulseScaleY = 1.14;
      this.explicitAction = 'jump';
      this.explicitActionUntilMs = now + 900;
      return;
    }
    if (!this.isPinned && this.surfaceMode !== 'dragged') {
      this.surfaceMode = 'floor';
      this.vx = this.vy = 0;
    }
    this.explicitAction = actionKey;
    this.explicitActionUntilMs = now + durationMs;
    if (isLocomotion) {
      this.userLocomotionOverrideUntilMs = now + durationMs;
    }
  }

  /**
   * Immediately halts autonomous locomotion & foraging pursuit when the user hovers or clicks the shell.
   * @param {boolean} [respectRecentExplicitClick=false]
   */
  haltForUserAttention(respectRecentExplicitClick = false) {
    if (respectRecentExplicitClick && Date.now() - (this.locomotionStartedAtMs || 0) <= 300) {
      return;
    }
    this.isForaging = false;
    this.userLocomotionOverrideUntilMs = 0;
    if (GROUND_SPEED.has(this.explicitAction) || this.explicitAction === 'climb' || this.explicitAction === 'ceiling') {
      this.explicitAction = null;
      this.explicitActionUntilMs = 0;
    }
    if (this.surfaceMode === 'ceiling') {
      this.vx = 0;
    } else if (this.surfaceMode === 'wall_left' || this.surfaceMode === 'wall_right') {
      this.vx = 0;
      this.vy = 0;
    } else if (this.surfaceMode === 'floor' && !this.isSnoozed) {
      this.vx = 0;
      this.vy = 0;
      if (GROUND_SPEED.has(this.activePose)) {
        this.activePose = 'idle';
      }
    }
  }

  /**
   * Clears any active locomotion override when the user hovers onto the shell so it stops immediately.
   */
  onPointerHoverEnter() {
    this.haltForUserAttention(true);
  }

  /**
   * Teleports companion cleanly to one of the 9 edge/corner test zones.
   * @param {{ id: string, nx: number, ny: number, pose: string }} zone
   * @param {import('./types.js').SafeViewport} vp
   */
  teleportToZone(zone, vp) {
    const px = this.getPixelSize();
    const halfW = px * 0.5;
    const minX = vp.safeLeft + halfW;
    const maxX = Math.max(minX, vp.safeRight - halfW);
    const minY = vp.safeTop + px;
    const maxY = Math.max(minY, vp.safeBottom);

    this.x = Math.round(minX + (maxX - minX) * zone.nx);
    this.y = Math.round(minY + (maxY - minY) * zone.ny);
    this.vx = 0;
    this.vy = 0;

    if (zone.id === 'tl' || zone.id === 'tc' || zone.id === 'tr') {
      this.y = vp.safeTop + px;
      this.surfaceMode = 'ceiling';
      this.activePose = 'ceiling';
    } else if (zone.id === 'ml') {
      this.x = minX;
      this.surfaceMode = 'wall_left';
      this.facingLeft = true;
      this.activePose = 'climb';
    } else if (zone.id === 'mr') {
      this.x = maxX;
      this.surfaceMode = 'wall_right';
      this.facingLeft = false;
      this.activePose = 'climb';
    } else if (zone.id === 'mc') {
      this.surfaceMode = 'floor';
      this.isPinned = true;
      this.activePose = 'idle';
    } else {
      this.y = maxY;
      this.surfaceMode = 'floor';
      this.isPinned = false;
      this.activePose = 'idle';
    }
  }

  /**
   * Steps 1 physics frame (`dt` seconds).
   * @param {number} dt
   * @param {import('./types.js').SafeViewport} vp
   * @param {boolean} isAttentiveHold
   * @param {number} nowMs
   */
  step(dt, vp, isAttentiveHold, nowMs) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const px = this.getPixelSize();
    const halfW = px * 0.5;
    const minX = vp.safeLeft + halfW;
    const maxX = Math.max(minX, vp.safeRight - halfW);
    const floorY = vp.safeBottom;
    const ceilingY = vp.safeTop + px;
    this.screenCenterX = (minX + maxX) / 2;

    // Relax squash/stretch spring smoothly toward 1.0
    const relax = Math.min(1, safeDt * 12);
    this.impulseScaleX += (1.0 - this.impulseScaleX) * relax;
    this.impulseScaleY += (1.0 - this.impulseScaleY) * relax;

    if (this.surfaceMode === 'dragged') {
      this.activePose = 'dragged';
      return;
    }

    if (this.explicitAction && nowMs >= this.explicitActionUntilMs) {
      this.explicitAction = null;
    }

    if (this.isPinned) {
      this.x = clamp(this.x, minX, maxX);
      this.y = clamp(this.y, ceilingY, floorY);
      this.activePose = this.isSnoozed ? 'sleep' : (this.explicitAction || 'idle');
      return;
    }

    if (this.surfaceMode === 'floor' && this.explicitAction) this.y = floorY;

    // Ceiling latch mode (for testing top-edge & top-corner UI flips!)
    if (this.surfaceMode === 'ceiling') {
      this.y = ceilingY;
      const holdActive = isAttentiveHold && nowMs >= this.userLocomotionOverrideUntilMs;
      if (!holdActive && (this.autonomousWalk || nowMs < this.userLocomotionOverrideUntilMs) && !this.isSnoozed) {
        if (Math.abs(this.vx) < 10) this.vx = this.facingLeft ? -48 : 48;
        this.x += this.vx * safeDt;
        if (this.x <= minX) {
          this.x = minX;
          this.vx = Math.abs(this.vx);
        } else if (this.x >= maxX) {
          this.x = maxX;
          this.vx = -Math.abs(this.vx);
        }
        this.facingLeft = this.vx < 0;
        this.activePose = 'ceiling';
      } else {
        this.vx = 0;
        this.activePose = 'ceiling';
      }
      return;
    }

    // Wall climb mode (left or right screen wall)
    if (this.surfaceMode === 'wall_left' || this.surfaceMode === 'wall_right') {
      this.x = this.surfaceMode === 'wall_left' ? minX : maxX;
      this.facingLeft = this.surfaceMode === 'wall_left';
      const holdActive = isAttentiveHold && nowMs >= this.userLocomotionOverrideUntilMs;
      if (!holdActive && (this.autonomousWalk || nowMs < this.userLocomotionOverrideUntilMs) && !this.isSnoozed) {
        if (Math.abs(this.vy) < 10) this.vy = -64;
        this.y += this.vy * safeDt;
        if (this.y <= ceilingY) {
          this.y = ceilingY;
          this.surfaceMode = 'ceiling';
          this.vy = 0;
          this.vx = this.facingLeft ? 54 : -54;
          this.facingLeft = this.vx < 0;
          this.activePose = 'ceiling';
          this.explicitAction = null;
          return;
        } else if (this.y >= floorY) {
          this.y = floorY;
          this.surfaceMode = 'floor';
          this.vy = 0;
        }
      } else if (holdActive) {
        this.vy = 0;
      }
      this.activePose = 'climb';
      return;
    }

    // Airborne ballistic arc + gravity
    if (this.surfaceMode === 'airborne' || this.y < floorY - 1) {
      this.surfaceMode = 'airborne';
      this.vy += 1480 * safeDt;
      this.x += this.vx * safeDt;
      this.y += this.vy * safeDt;

      if (Math.abs(this.vx) > 12) {
        this.setFacingLeftSmooth(this.vx < 0, nowMs);
      }

      // Latch onto left/right wall if tossed briskly into a side edge mid-air
      if (this.x <= minX) {
        this.x = minX;
        if (Math.abs(this.vx) > 260 && this.y < floorY - 60) {
          this.surfaceMode = 'wall_left';
          this.vx = 0;
          this.vy = -55;
          this.activePose = 'climb';
          return;
        }
        this.vx = Math.abs(this.vx) * 0.45;
        this.facingLeft = false;
      } else if (this.x >= maxX) {
        this.x = maxX;
        if (Math.abs(this.vx) > 260 && this.y < floorY - 60) {
          this.surfaceMode = 'wall_right';
          this.vx = 0;
          this.vy = -55;
          this.activePose = 'climb';
          return;
        }
        this.vx = -Math.abs(this.vx) * 0.45;
        this.facingLeft = true;
      }

      if (this.y <= ceilingY && this.vy < -180) {
        this.y = ceilingY;
        this.surfaceMode = 'ceiling';
        this.vy = 0;
        this.vx = 0;
        this.activePose = 'ceiling';
        return;
      }

      if (this.y >= floorY) {
        this.y = floorY;
        if (this.vy > 220) {
          this.impulseScaleX = 1.15;
          this.impulseScaleY = 0.86;
        }
        this.vy = 0;
        this.vx *= 0.35;
        if (this.explicitAction === 'jump') this.explicitAction = null;
        this.surfaceMode = 'floor';
      } else {
        this.activePose = this.vy < -40 ? 'jump' : 'fall';
        return;
      }
    }

    // Grounded on `floorY` (dynamically lifts when Mobile IME keyboard opens!)
    this.y = floorY;
    this.x = clamp(this.x, minX, maxX);

    if (this.isSnoozed) {
      this.vx = 0;
      this.activePose = 'sleep';
      return;
    }

    // Attentive Hold: pause autonomous patrol while hovered or while Shell UI is open!
    const holdActive = isAttentiveHold && nowMs >= this.userLocomotionOverrideUntilMs;
    if (holdActive) {
      this.vx = 0;
      const nonLocoExplicit =
        this.explicitAction && !GROUND_SPEED.has(this.explicitAction)
          ? this.explicitAction
          : null;
      this.activePose = nonLocoExplicit || 'idle';
      return;
    }

    if (this.explicitAction && !GROUND_SPEED.has(this.explicitAction)) {
      this.vx = 0;
      this.activePose = this.explicitAction;
      return;
    }

    if (!this.autonomousWalk && nowMs >= this.userLocomotionOverrideUntilMs) {
      this.vx = 0;
      this.activePose = 'idle';
      return;
    }

    if (nowMs < this.patrolPauseUntilMs && nowMs >= this.userLocomotionOverrideUntilMs) {
      this.vx = 0;
      this.activePose = 'idle';
      return;
    }

    if (nowMs >= this.nextDecisionAtMs && nowMs >= this.userLocomotionOverrideUntilMs) {
      const roll = Math.random();
      if (roll < 0.25) {
        this.patrolPauseUntilMs = nowMs + 1600 + Math.random() * 1400;
        this.nextDecisionAtMs = this.patrolPauseUntilMs + 2800;
        this.vx = 0;
        this.activePose = 'idle';
        return;
      }
      const speed = 44 + Math.random() * 20;
      const dir = roll < 0.62 ? (this.facingLeft ? -1 : 1) : (this.facingLeft ? 1 : -1);
      this.vx = dir * speed;
      this.nextDecisionAtMs = nowMs + 3200 + Math.random() * 2600;
    }

    if (Math.abs(this.vx) < 12) {
      this.vx = (this.facingLeft ? -1 : 1) * 48;
    }

    this.x += this.vx * safeDt;
    if (this.x <= minX) {
      this.x = minX;
      this.vx = Math.abs(this.vx);
    } else if (this.x >= maxX) {
      this.x = maxX;
      this.vx = -Math.abs(this.vx);
    }

    // Strict Zero-Moonwalk synchronization: facingLeft matches velocity sign!
    const flippedAtWall = this.x <= minX || this.x >= maxX;
    this.setFacingLeftSmooth(this.vx < 0, nowMs, flippedAtWall);
    this.activePose = GROUND_SPEED.has(this.explicitAction) ? this.explicitAction : 'walk';
  }
}
