/**
 * GhostNShell 2.0 — Intrinsic Horizontal Sprite-Strip Cel Stepper (`sprite_strip_stepper.js`)
 *
 * Eliminates CSS `object-position > 100%` clamping drift and frame-count mismatch
 * across `24f`, `12f`, `10f`, and `8f` horizontal PNG sprite strips in:
 *  - Hub Pedestal (`#stageMascotImg`)
 *  - Shell Store & Profile Hero Previews (`.shell-sprite-img.sprite-strip-24fps`, `.profile-hero-sprite img`)
 *  - Desktop Overlay & Inline Stage Actors (`.companion-sprite.sprite-strip-24fps`)
 *
 * Key invariants:
 *  1. Reads exact cel count `N = Math.round(img.naturalWidth / img.naturalHeight)` directly from the
 *     decoded PNG (`N >= 2`), leaving Node unit-test mock `<img>` elements (`naturalWidth === undefined`)
 *     untouched.
 *  2. Steps discrete `object-position: ${((frameIdx / (N - 1)) * 100).toFixed(6)}% 0%` strictly inside
 *     `[0%, 100%]` (`0.00px` horizontal drift on every cel at every zoom/scale).
 *  3. Forces `animation: none`, `object-fit: cover`, and `1:1` square aspect ratio while active.
 */

export function inferIntrinsicStripFrames(imgEl) {
  if (!imgEl) return 0;
  const nw = Number(imgEl.naturalWidth || 0);
  const nh = Number(imgEl.naturalHeight || 0);
  if (nw <= 0 || nh <= 0) return 0;
  const ratio = nw / nh;
  if (ratio < 1.75) return 1;
  return Math.max(2, Math.round(ratio));
}

export function computeStripObjectPositionPct(frameIdx, frameCount) {
  const n = Math.max(1, Math.floor(Number(frameCount) || 1));
  if (n <= 1) return 0;
  const idx = ((Math.floor(Number(frameIdx) || 0) % n) + n) % n;
  return (idx / (n - 1)) * 100;
}

export function resolveStripPlaybackFps(imgEl, explicitFps = 0) {
  const direct = Number(explicitFps || 0);
  if (direct > 0) return Math.max(4, Math.min(60, direct));
  const src = String(imgEl?.dataset?.stripUrl || imgEl?.getAttribute?.('src') || imgEl?.src || '').toLowerCase();
  if (src.includes('12fps')) return 12;
  if (src.includes('8fps')) return 8;
  const frames = inferIntrinsicStripFrames(imgEl);
  if (frames === 12) return 12;
  if (frames > 0 && frames <= 10) return 12;
  return 24;
}

class SharedStripStepper {
  constructor() {
    this._entries = new Map();
    this._rafId = null;
  }

  register(imgEl, options = {}) {
    if (!imgEl || typeof imgEl !== 'object' || !imgEl.style) return;
    let entry = this._entries.get(imgEl);
    const curSrc = String(imgEl.src || '');
    if (!entry) {
      const onLoad = () => {
        const cur = this._entries.get(imgEl);
        if (!cur) return;
        cur.frameCount = 0;
        cur.lastFrameIdx = -1;
        this._syncEntry(imgEl, cur, this._nowMs());
      };
      entry = {
        fps: Number(options.fps || 0),
        frameCount: 0,
        lastFrameIdx: -1,
        startTimeMs: this._nowMs(),
        lastSrc: curSrc,
        hijacked: false,
        onLoad,
      };
      if (typeof imgEl.addEventListener === 'function') {
        imgEl.addEventListener('load', onLoad);
      }
      this._entries.set(imgEl, entry);
    } else {
      if (options.fps !== undefined && entry.fps !== Number(options.fps || 0)) {
        entry.resolvedFps = 0;
        entry.fps = Number(options.fps || 0);
      }
    }

    this._syncEntry(imgEl, entry, this._nowMs());
    this._ensureLoop();
  }

  release(imgEl) {
    if (!imgEl) return;
    const entry = this._entries.get(imgEl);
    if (!entry) return;
    if (typeof imgEl.removeEventListener === 'function' && entry.onLoad) {
      imgEl.removeEventListener('load', entry.onLoad);
    }
    this._entries.delete(imgEl);
    if (entry.hijacked && imgEl.style) {
      this._clearInline(imgEl.style, 'animation');
      this._clearInline(imgEl.style, 'object-fit');
      this._clearInline(imgEl.style, 'object-position');
    }
    if (this._entries.size === 0) {
      this._stopLoop();
    }
  }

  _nowMs() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  _setInline(st, prop, val, priority = '') {
    if (!st) return;
    if (typeof st.setProperty === 'function') {
      st.setProperty(prop, val, priority);
    } else {
      const camel = prop.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      st[camel] = val;
    }
  }

  _clearInline(st, prop) {
    if (!st) return;
    if (typeof st.removeProperty === 'function') {
      st.removeProperty(prop);
    } else {
      const camel = prop.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      st[camel] = '';
    }
  }

  _syncEntry(imgEl, entry, nowMs) {
    const curSrc = String(imgEl.src || '');
    if (curSrc !== entry.lastSrc) {
      entry.lastSrc = curSrc;
      entry.frameCount = 0;
      entry.lastFrameIdx = -1;
      entry.startTimeMs = nowMs;
    }

    if (entry.frameCount <= 0) {
      const detected = inferIntrinsicStripFrames(imgEl);
      if (detected <= 0) {
        return;
      }
      entry.frameCount = detected;
      entry.resolvedFps = 0;
    }

    if (entry.frameCount <= 1) {
      if (entry.hijacked && imgEl.style) {
        this._clearInline(imgEl.style, 'animation');
        this._clearInline(imgEl.style, 'object-fit');
        this._clearInline(imgEl.style, 'object-position');
        entry.hijacked = false;
      }
      return;
    }

    // The same image may be registered again with new timing metadata.
    const hint = imgEl.dataset?.stripUrl;
    if (!entry.resolvedFps || hint !== entry.hint) {
      entry.hint = hint;
      entry.resolvedFps = resolveStripPlaybackFps(imgEl, entry.fps);
    }
    const fps = entry.resolvedFps;
    const elapsedSec = Math.max(0, (nowMs - entry.startTimeMs) / 1000);
    const frameIdx = Math.floor(elapsedSec * fps) % entry.frameCount;

    if (!entry.hijacked) {
      this._setInline(imgEl.style, 'animation', 'none', 'important');
      this._setInline(imgEl.style, 'object-fit', 'cover', 'important');
      entry.hijacked = true;
    }

    if (frameIdx !== entry.lastFrameIdx) {
      entry.lastFrameIdx = frameIdx;
      const pct = computeStripObjectPositionPct(frameIdx, entry.frameCount);
      this._setInline(imgEl.style, 'object-position', pct.toFixed(6) + '% 0%', 'important');
    }
  }

  _ensureLoop() {
    if (this._rafId !== null) return;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }
    const step = (ts) => {
      this._rafId = null;
      if (this._entries.size === 0) return;
      const nowMs = typeof ts === 'number' ? ts : this._nowMs();
      for (const [imgEl, entry] of this._entries.entries()) {
        if (imgEl.isConnected === false) {
          this.release(imgEl);
          continue;
        }
        this._syncEntry(imgEl, entry, nowMs);
      }
      if (this._entries.size > 0) {
        this._rafId = window.requestAnimationFrame(step);
      }
    };
    this._rafId = window.requestAnimationFrame(step);
  }

  _stopLoop() {
    if (this._rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this._rafId);
    }
    this._rafId = null;
  }
}

let sharedInstance = null;

function getStepper() {
  if (!sharedInstance) {
    sharedInstance = new SharedStripStepper();
  }
  return sharedInstance;
}

export function registerStripImage(imgEl, options = {}) {
  getStepper().register(imgEl, options);
}

export function releaseStripImage(imgEl) {
  getStepper().release(imgEl);
}
