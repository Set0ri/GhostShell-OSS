/**
 * GhostShell Discrete Sprite-Strip Cel Ticker (`SpriteStripTicker`)
 *
 * Eliminates Chromium/Blink `@keyframes` `object-position > 100%` clamping and
 * cumulative frame-offset drift across Pedestal (`#stageMascotImg`), Swarm Stage
 * (`.swarm-actor-sprite`), Left-Rail Presence (`#railMiniShellImg`), Shell Store
 * hover previews (`.card-hover-idle-img`), Character Cards (`.charcard-hero-sprite`),
 * and Desktop Overlay companions (`.shimeji-sprite-img`).
 *
 * Mathematical Invariant:
 *  - Given an `N`-frame horizontal strip (`naturalWidth = N * naturalHeight`, `N >= 2`)
 *    rendered inside a `1:1` square box (`D x D`) with `object-fit: cover`:
 *    `scaledStripWidth = N * D`, `overflowWidth = (N - 1) * D`.
 *  - Discrete cel `k` in `[0, N - 1]` maps to:
 *    `pct = (k / (N - 1)) * 100` (strictly within `[0%, 100%]`),
 *    shifting by `-overflowWidth * (pct / 100) = -k * D` with 0.00px frame offset
 *    at every DPI scale (`100%`, `125%`, `150%`, `200%`) and every shell scale (`50%`-`250%`).
 *  - Reads intrinsic `N = Math.round(naturalWidth / naturalHeight)` directly from the
 *    decoded PNG so mixed-frame characters (e.g. `zero_two_plugsuit_12fps` 12f idle / 8f walk)
 *    self-heal automatically without slicing frames.
 */

const STRIP_SELECTOR = [
  'img.sprite-strip-24fps',
  'img.sprite-strip-12fps',
  'img.sprite-strip-10fps',
  'img.sprite-strip-8fps'
].join(', ');

const STRIP_CLASSES = Object.freeze([
  'sprite-strip-24fps',
  'sprite-strip-12fps',
  'sprite-strip-10fps',
  'sprite-strip-8fps'
]);

/**
 * Infers exact discrete cel count from decoded PNG dimensions.
 * Returns 0 when dimensions do not represent a multi-frame horizontal strip.
 *
 * @param {number} naturalWidth
 * @param {number} naturalHeight
 * @param {number} [fallbackFrames=0]
 * @returns {number}
 */
function inferStripFrameCount(naturalWidth, naturalHeight, fallbackFrames = 0) {
  const nw = Number(naturalWidth) || 0;
  const nh = Number(naturalHeight) || 0;
  if (nw > 0 && nh > 0 && nw > nh * 1.5) {
    return Math.max(2, Math.round(nw / nh));
  }
  return Math.max(0, Math.round(Number(fallbackFrames) || 0));
}

/**
 * Computes exact `[0, 100]` CSS `object-position-x` percentage for cel `frameIdx` of `frameCount`.
 *
 * @param {number} frameIdx
 * @param {number} frameCount
 * @returns {number}
 */
function computeStripFramePositionPct(frameIdx, frameCount) {
  const n = Math.max(1, Math.floor(Number(frameCount) || 1));
  if (n <= 1) return 0;
  const k = ((Math.floor(Number(frameIdx) || 0) % n) + n) % n;
  return (k / (n - 1)) * 100;
}

/**
 * Resolves target playback cadence (12fps or 24fps) for a strip `<img>`.
 *
 * @param {HTMLImageElement|object} imgEl
 * @returns {number}
 */
function resolveStripPlaybackFps(imgEl) {
  if (!imgEl) return 24;
  if (typeof imgEl.getAttribute === 'function') {
    const attrFps = Number(imgEl.getAttribute('data-strip-fps'));
    if (Number.isFinite(attrFps) && attrFps >= 4 && attrFps <= 60) {
      return attrFps;
    }
  }
  const src = String(imgEl.currentSrc || imgEl.src || '');
  if (src.includes('_12fps/')) return 12;
  const cls = imgEl.classList;
  if (cls && typeof cls.contains === 'function') {
    if (
      cls.contains('sprite-strip-12fps') ||
      cls.contains('sprite-strip-10fps') ||
      cls.contains('sprite-strip-8fps')
    ) {
      return 12;
    }
  }
  return 24;
}

function hasAnyStripClass(imgEl) {
  if (!imgEl || !imgEl.classList || typeof imgEl.classList.contains !== 'function') {
    return false;
  }
  for (let i = 0; i < STRIP_CLASSES.length; i++) {
    if (imgEl.classList.contains(STRIP_CLASSES[i])) return true;
  }
  return false;
}

class SpriteStripTicker {
  constructor() {
    this._states = typeof WeakMap !== 'undefined' ? new WeakMap() : new Map();
    this._tracked = new Set();
    this._rafId = null;
    this._isRunning = false;
    this._lastScanMs = 0;
    this._boundTick = this._tick.bind(this);
  }

  register(imgEl) {
    if (!imgEl || typeof imgEl !== 'object') return;
    this._tracked.add(imgEl);
    if (typeof imgEl.addEventListener === 'function' && !imgEl._gsStripLoadBound) {
      imgEl._gsStripLoadBound = true;
      imgEl.addEventListener('load', () => {
        this.stepElement(imgEl, typeof performance !== 'undefined' ? performance.now() : Date.now(), true);
      });
    }
    this.start();
  }

  registerElement(imgEl, _opts = {}) {
    return this.register(imgEl);
  }

  releaseElement(imgEl) {
    if (!imgEl || !imgEl.style) return;
    const st = this._states.get(imgEl);
    if (st && st.hijacked) {
      if (typeof imgEl.style.removeProperty === 'function') {
        imgEl.style.removeProperty('animation');
        imgEl.style.removeProperty('object-position');
        imgEl.style.removeProperty('object-fit');
      } else {
        imgEl.style.animation = '';
        imgEl.style.objectPosition = '';
        imgEl.style.objectFit = '';
      }
      st.hijacked = false;
      st.lastFrameIdx = -1;
    }
  }

  stepElement(imgEl, nowMs, force = false) {
    if (!imgEl || !imgEl.style) return false;

    if (!hasAnyStripClass(imgEl)) {
      this.releaseElement(imgEl);
      return false;
    }

    // Skip off-hover store card idle strips so 60 idle store cards incur zero style mutations
    if (
      imgEl.classList &&
      typeof imgEl.classList.contains === 'function' &&
      imgEl.classList.contains('card-hover-idle-img') &&
      typeof imgEl.closest === 'function'
    ) {
      const card = imgEl.closest('.pastel-shell-card');
      if (card && typeof card.matches === 'function' && !card.matches(':hover')) {
        return false;
      }
    }

    // Only step decoded strip bitmaps in real browser DOM (leaves Node unit test mocks untouched)
    const nw = Number(imgEl.naturalWidth) || 0;
    const nh = Number(imgEl.naturalHeight) || 0;
    if (!imgEl.complete || nw <= 0 || nh <= 0) {
      return false;
    }

    const frames = inferStripFrameCount(nw, nh, 0);
    if (frames < 2) {
      // Fallback 1:1 GIF or static avatar loaded into the element
      this.releaseElement(imgEl);
      return false;
    }

    const srcKey = String(imgEl.currentSrc || imgEl.src || '');
    let st = this._states.get(imgEl);
    if (!st) {
      st = {
        srcKey,
        startMs: nowMs,
        lastFrameIdx: -1,
        frames,
        hijacked: false
      };
      this._states.set(imgEl, st);
    } else if (st.srcKey !== srcKey || st.frames !== frames) {
      st.srcKey = srcKey;
      st.startMs = nowMs;
      st.lastFrameIdx = -1;
      st.frames = frames;
      st.hijacked = false;
    }

    const fps = resolveStripPlaybackFps(imgEl);
    const elapsedSec = Math.max(0, (nowMs - st.startMs) / 1000);
    const frameIdx = Math.floor(elapsedSec * fps) % frames;

    if (!st.hijacked || force) {
      if (typeof imgEl.style.setProperty === 'function') {
        imgEl.style.setProperty('animation', 'none', 'important');
        imgEl.style.setProperty('object-fit', 'cover', 'important');
      } else {
        imgEl.style.animation = 'none';
        imgEl.style.objectFit = 'cover';
      }
      st.hijacked = true;
    }

    if (frameIdx !== st.lastFrameIdx || force) {
      st.lastFrameIdx = frameIdx;
      const pct = computeStripFramePositionPct(frameIdx, frames);
      const posValue = `${pct.toFixed(6)}% 0%`;
      if (typeof imgEl.style.setProperty === 'function') {
        imgEl.style.setProperty('object-position', posValue, 'important');
      } else {
        imgEl.style.objectPosition = posValue;
      }
    }

    return true;
  }

  _scanDocument(nowMs) {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    const nodes = document.querySelectorAll(STRIP_SELECTOR);
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!this._tracked.has(node)) {
        this._tracked.add(node);
        if (typeof node.addEventListener === 'function' && !node._gsStripLoadBound) {
          node._gsStripLoadBound = true;
          node.addEventListener('load', () => {
            this.stepElement(node, typeof performance !== 'undefined' ? performance.now() : Date.now(), true);
          });
        }
      }
    }
    this._lastScanMs = nowMs;
  }

  _tick(rafTimestamp) {
    if (!this._isRunning) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      this._rafId = typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(this._boundTick)
        : null;
      return;
    }

    const nowMs = (typeof rafTimestamp === 'number' && Number.isFinite(rafTimestamp))
      ? rafTimestamp
      : (typeof performance !== 'undefined' ? performance.now() : Date.now());

    if (nowMs - this._lastScanMs >= 220) {
      this._scanDocument(nowMs);
    }

    for (const imgEl of Array.from(this._tracked)) {
      if (imgEl && imgEl.isConnected === false) {
        this._tracked.delete(imgEl);
        continue;
      }
      this.stepElement(imgEl, nowMs, false);
    }

    if (typeof requestAnimationFrame === 'function') {
      this._rafId = requestAnimationFrame(this._boundTick);
    }
  }

  start() {
    if (this._isRunning) return;
    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      typeof document.querySelectorAll !== 'function' ||
      typeof requestAnimationFrame !== 'function'
    ) {
      return;
    }
    this._isRunning = true;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._scanDocument(nowMs);
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  stop() {
    this._isRunning = false;
    if (this._rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }
}

let _sharedTicker = null;
function getSharedSpriteStripTicker() {
  if (!_sharedTicker) {
    _sharedTicker = new SpriteStripTicker();
  }
  return _sharedTicker;
}

if (typeof window !== 'undefined') {
  window.SpriteStripTicker = SpriteStripTicker;
  window.getSharedSpriteStripTicker = getSharedSpriteStripTicker;
  window.inferStripFrameCount = inferStripFrameCount;
  window.computeStripFramePositionPct = computeStripFramePositionPct;

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        getSharedSpriteStripTicker().start();
      });
    } else {
      getSharedSpriteStripTicker().start();
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SpriteStripTicker,
    getSharedSpriteStripTicker,
    inferStripFrameCount,
    computeStripFramePositionPct,
    resolveStripPlaybackFps
  };
}
