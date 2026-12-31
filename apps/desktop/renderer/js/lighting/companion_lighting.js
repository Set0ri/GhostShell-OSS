/**
 * Companion Living-Light Rig
 * ==========================
 * Makes overlay companions feel physically present on the desktop:
 *
 *  1. Floor-projected contact shadow — lives on the floor/taskbar line (not on the sprite), so it
 *     tells you how high the companion is: shrinks, softens and fades as she rises, vanishes on
 *     the ceiling, and widens for lying/sitting footprints.
 *  2. Squash & stretch spring — stretch while falling fast, squash + one overshoot on landing.
 *  3. Signature light (per-character profile) — a soft breathing aura and faint rim light whose
 *     intensity follows mood/state (calm when asleep, bright during spells/cheers).
 *  4. Ambient motes — a few drifting particles in the character's accent colour.
 *
 * The math (`contactShadow`, `SquashSpring`, `auraLevelForState`) is pure and DOM-free so it is
 * unit-testable and mirrored 1:1 by Android `CompanionLighting.kt`.
 */

/** Tunables shared with Android CompanionLighting.kt — keep in sync. */
const LIGHTING = Object.freeze({
  /** Feet sit at FLOOR_Y=236 of the 256px sprite canvas -> 0.92 of the rendered box height. */
  FOOT_LINE_RATIO: 236 / 256,
  /** Height (in sprite sizes) at which the shadow has faded to ~25% strength. */
  SHADOW_FALLOFF_SPRITES: 1.1,
  SHADOW_BASE_OPACITY: 0.4,
  SHADOW_MIN_OPACITY: 0.02,
  /** Signature light pooling on the floor (screen-blended, so it reads on dark surfaces). */
  POOL_WIDTH_MUL: 1.7,
  POOL_HEIGHT_MUL: 1.8,
  POOL_BASE_OPACITY: 0.5,
  /** Shadow ellipse width as a fraction of the sprite box, per footprint. */
  FOOTPRINT: Object.freeze({ default: 0.46, sit: 0.54, sleep: 0.68, crawl: 0.6 }),
  SHADOW_ASPECT: 0.2,
  SPRING_STIFFNESS: 320,
  SPRING_DAMPING: 18,
  MAX_FALL_STRETCH: 0.07,
  /** Squash depth on the contact frame of a full-speed landing (sy = 1 - 0.16). */
  IMPACT_SQUASH: 0.16,
  /** Landing-squash strength multiplier for characters whose landing.gif already bakes a squash. */
  BAKED_LANDING_DAMPEN: 0.35
});

/** Per-character signature light. Characters without a profile get shadow + squash only. */
const LIGHT_PROFILES = Object.freeze({
  vesper: Object.freeze({ aura: [167, 139, 250], accent: [253, 224, 71], motes: 5 }),
  ignis: Object.freeze({ aura: [249, 115, 22], accent: [253, 224, 71], motes: 5 }),
  draco: Object.freeze({ aura: [52, 211, 153], accent: [226, 232, 240], motes: 5 }),
  draco_24fps: Object.freeze({ aura: [52, 211, 153], accent: [226, 232, 240], motes: 6 }),
  harry: Object.freeze({ aura: [239, 68, 68], accent: [251, 191, 36], motes: 5 }),
  ino_apricot_silk: Object.freeze({ aura: [250, 154, 100], accent: [255, 223, 142], motes: 5 }),
  ino_apricot_bloom: Object.freeze({ aura: [251, 144, 145], accent: [255, 221, 142], motes: 5 }),
  ino_yamanaka: Object.freeze({ aura: [176, 139, 253], accent: [255, 205, 124], motes: 5 }),
  kaori: Object.freeze({ aura: [167, 139, 250], accent: [251, 146, 60], motes: 5 }),
  korra: Object.freeze({ aura: [56, 189, 248], accent: [251, 146, 60], motes: 6 }),
  knight: Object.freeze({ aura: [56, 189, 248], accent: [251, 191, 36], motes: 5 }),
  antigravity_ta_24fps: Object.freeze({ aura: [192, 132, 252], accent: [244, 114, 182], motes: 6 }),
  cyber_ta: Object.freeze({ aura: [192, 132, 252], accent: [244, 114, 182], motes: 6 }),
  luffy_24fps: Object.freeze({ aura: [239, 68, 68], accent: [251, 191, 36], motes: 6 }),
  luffy_gear5_24fps: Object.freeze({ aura: [248, 250, 252], accent: [192, 132, 252], motes: 7 }),
  rei_ayanami_24fps: Object.freeze({ aura: [125, 211, 252], accent: [244, 63, 94], motes: 6 }),
  antigravity_witch_24fps: Object.freeze({ aura: [249, 115, 22], accent: [129, 140, 248], motes: 6 }),
  starlight_witch: Object.freeze({ aura: [249, 115, 22], accent: [129, 140, 248], motes: 6 }),
  yor_forger_24fps: Object.freeze({ aura: [225, 29, 72], accent: [251, 191, 36], motes: 6 }),
  lucy_24fps: Object.freeze({ aura: [236, 72, 153], accent: [250, 204, 21], motes: 6 }),
  lucy_lounge_12fps: Object.freeze({ aura: [244, 63, 94], accent: [250, 204, 21], motes: 6 }),
  raven_24fps: Object.freeze({ aura: [168, 85, 247], accent: [244, 63, 94], motes: 6 }),
  kallen_24fps: Object.freeze({ aura: [239, 68, 68], accent: [251, 191, 36], motes: 6 }),
  cc_24fps: Object.freeze({ aura: [163, 230, 53], accent: [244, 63, 94], motes: 6 }),
  zero_lelouch_24fps: Object.freeze({ aura: [147, 51, 234], accent: [225, 29, 72], motes: 6 }),
  yoruichi_24fps: Object.freeze({ aura: [139, 92, 246], accent: [251, 191, 36], motes: 6 }),
  zero_two_plugsuit_12fps: Object.freeze({ aura: [225, 29, 72], accent: [56, 189, 248], motes: 6 })
});

const AIRBORNE_STATES = new Set(['fall', 'jump', 'balloon']);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Contact shadow geometry for a sprite whose box top is `heightAboveFloor` px above its floor rest
 * position. Inverse falloff k = 1 / (1 + h / H0) reads as a soft area light overhead; softness is
 * rendered by cross-fading the umbra/penumbra layers by k.
 * @returns {{visible:boolean,width:number,height:number,opacity:number,k:number}}
 */
function contactShadow({ heightAboveFloor, spriteSize, state }) {
  const size = Math.max(1, spriteSize || 1);
  const h = Math.max(0, heightAboveFloor || 0);
  const k = 1 / (1 + h / (size * LIGHTING.SHADOW_FALLOFF_SPRITES));
  const ratio = LIGHTING.FOOTPRINT[state] || LIGHTING.FOOTPRINT.default;
  const width = size * ratio * (0.6 + 0.4 * k);
  const opacity = LIGHTING.SHADOW_BASE_OPACITY * k * k;
  return {
    visible: opacity > LIGHTING.SHADOW_MIN_OPACITY,
    width,
    height: Math.max(2, width * LIGHTING.SHADOW_ASPECT),
    opacity,
    k
  };
}

/** Aura intensity multiplier by physics state (1 = resting glow). */
function auraLevelForState(state, isDragging) {
  if (isDragging) return 1.3;
  switch (state) {
    case 'sleep': return 0.45;
    case 'sit': return 0.8;
    case 'cheer':
    case 'meat_feast': return 1.75;
    case 'balloon':
    case 'jump':
    case 'fall': return 1.25;
    default: return 1.0;
  }
}

/**
 * Critically-under-damped spring on vertical scale (sy). Horizontal scale preserves area (sx=1/sy)
 * so squash reads as weight rather than shrinking. Snaps to exactly 1 at rest so idle transforms
 * stay byte-identical to the un-lit renderer.
 */
class SquashSpring {
  constructor() {
    this.sy = 1;
    this.v = 0;
  }

  /**
   * Landing impact; `strength` 0..1 (from landing speed). Classic animation rule: the contact frame
   * IS the squash — snap straight into it (cancelling any leftover fall stretch) and let the spring
   * provide the rebound overshoot and settle. A velocity kick here would arrive frames late.
   */
  impact(strength) {
    this.sy = Math.min(this.sy, 1 - LIGHTING.IMPACT_SQUASH * clamp(strength, 0, 1));
    this.v = 0;
  }

  step(dt, target = 1) {
    const d = clamp(dt, 0, 1 / 30);
    const a = -LIGHTING.SPRING_STIFFNESS * (this.sy - target) - LIGHTING.SPRING_DAMPING * this.v;
    this.v += a * d;
    this.sy = clamp(this.sy + this.v * d, 0.8, 1 + LIGHTING.MAX_FALL_STRETCH + 0.05);
    if (target === 1 && Math.abs(this.sy - 1) < 0.002 && Math.abs(this.v) < 0.02) {
      this.sy = 1;
      this.v = 0;
    }
    return this.scale();
  }

  scale() {
    return { sx: this.sy === 1 ? 1 : 1 / this.sy, sy: this.sy };
  }

  get atRest() {
    return this.sy === 1 && this.v === 0;
  }
}

function _rgb(c) {
  return `${c[0]}, ${c[1]}, ${c[2]}`;
}

function _setVar(el, name, value) {
  if (el && el.style && typeof el.style.setProperty === 'function') el.style.setProperty(name, value);
}

function _toggle(el, cls, on) {
  if (el && el.classList && typeof el.classList.toggle === 'function') el.classList.toggle(cls, on);
}

/**
 * Cached style write: skips the DOM entirely when the value is unchanged, so a companion standing
 * still costs zero style invalidations per tick. Custom properties (`--x`) use setProperty.
 */
function _write(el, prop, value) {
  if (!el || !el.style) return false;
  const cache = el._lightCache || (el._lightCache = Object.create(null));
  if (cache[prop] === value) return false;
  cache[prop] = value;
  if (prop.charCodeAt(0) === 45 /* '-' */) _setVar(el, prop, value);
  else el.style[prop] = value;
  return true;
}

function _toggleCached(el, cls, on) {
  if (!el) return;
  const cache = el._lightCache || (el._lightCache = Object.create(null));
  const key = `class:${cls}`;
  if (cache[key] === on) return;
  cache[key] = on;
  _toggle(el, cls, on);
}

/**
 * Fixed layout boxes for floor elements (must match overlay.css). Size changes are expressed as
 * transform scale only, keeping per-tick updates on the compositor (no layout, no repaint).
 */
const SHADOW_BOX = Object.freeze({ w: 100, h: 20 });
const POOL_BOX = Object.freeze({ w: 160, h: 36 });

/** translate3d + scale placing a fixed `box` so its centre lands on (cx, cy) with size (w, h). */
function _floorTransform(box, cx, cy, w, h) {
  return `translate3d(${(cx - box.w / 2).toFixed(1)}px, ${(cy - box.h / 2).toFixed(1)}px, 0) scale(${(w / box.w).toFixed(3)}, ${(h / box.h).toFixed(3)})`;
}

/**
 * Owns the lighting DOM for one companion and updates it from physics ticks.
 * Per-tick writes are transform/opacity only and skipped when unchanged.
 */
class CompanionLightRig {
  /**
   * @param {object} opts
   * @param {HTMLElement} opts.mascotEl   companion container (aura/motes are injected into it)
   * @param {HTMLElement} opts.spriteImg  sprite <img> (aura is inserted behind it)
   * @param {HTMLElement} opts.layerEl    full-screen container hosting the floor shadow
   * @param {string}      opts.assetDir   character asset dir (selects the light profile)
   * @param {boolean}     opts.hasBakedLanding landing.gif already contains a squash
   */
  constructor({ mascotEl, spriteImg, layerEl, assetDir, hasBakedLanding = false, enabled = true }) {
    this.mascotEl = mascotEl;
    this.spriteImg = spriteImg;
    this.profile = LIGHT_PROFILES[assetDir] || null;
    this.hasBakedLanding = Boolean(hasBakedLanding);
    this.enabled = enabled !== false;
    this.lastTickArgs = null;
    this.spring = new SquashSpring();
    this.wasAirborne = false;
    this.lastVy = 0;
    this.lastTime = null;
    this.shadowEl = null;
    this.poolEl = null;
    this.auraEl = null;
    this.motesEl = null;
    if (typeof document === 'undefined' || !mascotEl) return;

    if (layerEl && typeof layerEl.appendChild === 'function') {
      // Light pool first so the darker contact shadow core sits on top of it.
      if (this.profile) {
        this.poolEl = document.createElement('div');
        this.poolEl.className = 'shimeji-light-pool';
        _setVar(this.poolEl, '--aura-rgb', _rgb(this.profile.aura));
        layerEl.appendChild(this.poolEl);
      }
      // Shadow = tight umbra core + wide soft penumbra; height cross-fades them (sharp near the
      // floor, diffuse when high) using opacity only, instead of animating a blur filter.
      this.shadowEl = document.createElement('div');
      this.shadowEl.className = 'shimeji-contact-shadow';
      this.shadowCoreEl = document.createElement('i');
      this.shadowCoreEl.className = 'shadow-core';
      this.shadowPenumbraEl = document.createElement('i');
      this.shadowPenumbraEl.className = 'shadow-penumbra';
      this.shadowEl.appendChild(this.shadowPenumbraEl);
      this.shadowEl.appendChild(this.shadowCoreEl);
      layerEl.appendChild(this.shadowEl);
    }

    if (this.profile) {
      _toggle(mascotEl, 'has-light-profile', true);
      _setVar(mascotEl, '--aura-rgb', _rgb(this.profile.aura));
      _setVar(mascotEl, '--accent-rgb', _rgb(this.profile.accent));
      _write(mascotEl, '--aura-level', '1.00');

      this.auraEl = document.createElement('div');
      this.auraEl.className = 'shimeji-aura';
      if (spriteImg && typeof mascotEl.insertBefore === 'function') {
        mascotEl.insertBefore(this.auraEl, spriteImg);
      } else {
        mascotEl.appendChild(this.auraEl);
      }

      this.motesEl = document.createElement('div');
      this.motesEl.className = 'shimeji-motes';
      for (let i = 0; i < this.profile.motes; i++) {
        const m = document.createElement('i');
        // Deterministic spread (golden-ratio stepping) so motes never clump.
        const t = (i * 0.618034) % 1;
        _setVar(m, '--mote-x', `${Math.round(18 + t * 64)}%`);
        _setVar(m, '--mote-delay', `${(i * 1.37).toFixed(2)}s`);
        _setVar(m, '--mote-dur', `${(3.8 + t * 1.6).toFixed(2)}s`);
        _setVar(m, '--mote-size', `${(3.5 + ((i * 7) % 3)).toFixed(1)}px`);
        this.motesEl.appendChild(m);
      }
      mascotEl.appendChild(this.motesEl);
    }

    if (!this.enabled) {
      this.setEnabled(false);
    }
  }

  /**
   * Dynamically enables or disables all lighting layers (contact shadow, floor light pool,
   * character aura, rim light, and ambient drifting motes) without tearing down the DOM.
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    const next = Boolean(enabled);
    this.enabled = next;
    if (this.mascotEl) {
      _toggleCached(this.mascotEl, 'lighting-disabled', !next);
    }
    if (!next) {
      this.wasAirborne = false;
      this.lastVy = 0;
      this.spring.sy = 1;
      this.spring.v = 0;
      if (this.shadowEl) _write(this.shadowEl, 'opacity', '0');
      if (this.poolEl) _write(this.poolEl, 'opacity', '0');
      if (this.auraEl) _write(this.auraEl, 'display', 'none');
      if (this.motesEl) _write(this.motesEl, 'display', 'none');
      if (this.floorGeometry) {
        this.floorGeometry.shadowOpacity = 0;
        this.floorGeometry.poolOpacity = 0;
      }
    } else {
      if (this.auraEl) _write(this.auraEl, 'display', '');
      if (this.motesEl) _write(this.motesEl, 'display', '');
      this.lastTime = null;
      if (this.lastTickArgs) {
        this.update(this.lastTickArgs);
      }
    }
  }

  /**
   * @param {object} t tick: {x, y, floorY, size, state, vy, isDragging, isSnoozed, now}
   * @returns {{sx:number, sy:number}} squash/stretch to compose into the sprite transform
   */
  update(args) {
    this.lastTickArgs = args;
    const { x, y, floorY, size, state, vy = 0, isDragging = false, isSnoozed = false, now } = args;
    if (!this.enabled) {
      if (this.shadowEl) _write(this.shadowEl, 'opacity', '0');
      if (this.poolEl) _write(this.poolEl, 'opacity', '0');
      const cx = x + size / 2;
      const footY = floorY + size * LIGHTING.FOOT_LINE_RATIO;
      this.floorGeometry = {
        cx, cy: footY, shadowW: 0, shadowH: 0, shadowOpacity: 0,
        poolW: 0, poolH: 0, poolOpacity: 0, k: 0
      };
      return { sx: 1, sy: 1 };
    }

    const time = now !== undefined ? now : Date.now();
    const dt = this.lastTime === null ? 1 / 60 : (time - this.lastTime) / 1000;
    this.lastTime = time;

    const heightAboveFloor = Math.max(0, floorY - y);
    const grounded = heightAboveFloor <= 1.5 && !isDragging;
    const airborne = !grounded && (AIRBORNE_STATES.has(state) || (heightAboveFloor > 4 && vy > 0.5));

    // Landing: airborne last tick, on the floor now -> impact squash scaled by landing speed.
    if (this.wasAirborne && grounded) {
      const strength = clamp(this.lastVy / 18, 0.2, 1) * (this.hasBakedLanding ? LIGHTING.BAKED_LANDING_DAMPEN : 1);
      this.spring.impact(strength);
    }
    if (airborne) this.lastVy = Math.max(0, vy);
    this.wasAirborne = airborne;

    const stretchTarget = (airborne && vy > 0 && state !== 'balloon')
      ? 1 + clamp(vy * 0.004, 0, LIGHTING.MAX_FALL_STRETCH)
      : 1;
    const squash = this.spring.step(dt, stretchTarget);
    const baseAuraLevel = auraLevelForState(state, isDragging);
    const auraLevel = isSnoozed ? baseAuraLevel * 0.45 : baseAuraLevel;

    if (this.shadowEl || this.poolEl) {
      const s = contactShadow({ heightAboveFloor, spriteSize: size, state });
      const cx = x + size / 2;
      const footY = floorY + size * LIGHTING.FOOT_LINE_RATIO;
      // Landing squash spreads the shadow a touch, selling the impact.
      const spread = squash.sy < 1 ? 1 + (1 - squash.sy) * 1.4 : 1;
      const w = s.width * spread;
      const pw = w * LIGHTING.POOL_WIDTH_MUL;
      const ph = s.height * LIGHTING.POOL_HEIGHT_MUL;
      const rawPo = clamp(LIGHTING.POOL_BASE_OPACITY * s.k * s.k * auraLevel, 0, 0.85);
      const po = isSnoozed ? rawPo * 0.28 : rawPo;
      this.floorGeometry = {
        cx, cy: footY, shadowW: w, shadowH: s.height, shadowOpacity: s.visible ? s.opacity : 0,
        poolW: pw, poolH: ph, poolOpacity: po > LIGHTING.SHADOW_MIN_OPACITY ? po : 0, k: s.k,
        snoozed: Boolean(isSnoozed)
      };
      if (this.shadowEl) {
        _write(this.shadowEl, 'opacity', s.visible ? s.opacity.toFixed(3) : '0');
        if (s.visible) {
          _write(this.shadowEl, 'transform', _floorTransform(SHADOW_BOX, cx, footY, w, s.height));
          _write(this.shadowCoreEl, 'opacity', s.k.toFixed(2));
          _write(this.shadowPenumbraEl, 'opacity', (1 - 0.5 * s.k).toFixed(2));
        }
      }
      if (this.poolEl) {
        _toggleCached(this.poolEl, 'snooze-dimmed', Boolean(isSnoozed));
        _write(this.poolEl, 'opacity', this.floorGeometry.poolOpacity ? po.toFixed(3) : '0');
        if (this.floorGeometry.poolOpacity) {
          _write(this.poolEl, 'transform', _floorTransform(POOL_BOX, cx, footY, pw, ph));
        }
      }
    }

    if (this.profile && this.mascotEl) {
      _write(this.mascotEl, '--aura-level', auraLevel.toFixed(2));
      _toggleCached(this.mascotEl, 'light-calm', state === 'sleep' || Boolean(isSnoozed));
      _toggleCached(this.mascotEl, 'light-snoozed', Boolean(isSnoozed));
      _toggleCached(this.mascotEl, 'light-excited', !isSnoozed && (state === 'cheer' || state === 'meat_feast'));
    }
    return squash;
  }

  destroy() {
    [this.shadowEl, this.poolEl, this.auraEl, this.motesEl].forEach((el) => {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    this.shadowEl = this.shadowCoreEl = this.shadowPenumbraEl = this.poolEl = this.auraEl = this.motesEl = null;
  }
}

/** Composes facing flip with squash/stretch; exactly `scaleX(±1)` at rest (legacy-identical). */
function spriteTransform(facingScaleX, squash) {
  if (!squash || (squash.sx === 1 && squash.sy === 1)) return `scaleX(${facingScaleX})`;
  return `scaleX(${(facingScaleX * squash.sx).toFixed(4)}) scaleY(${squash.sy.toFixed(4)})`;
}

const CompanionLighting = { LIGHTING, LIGHT_PROFILES, contactShadow, auraLevelForState, SquashSpring, CompanionLightRig, spriteTransform };

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CompanionLighting;
}
if (typeof window !== 'undefined') {
  window.CompanionLighting = CompanionLighting;
}
