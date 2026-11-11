/**
 * GhostNShell 2.0 — Zero-Jitter HiDPI Canvas Sprite & Live FPS Engine (`sprite_player.js`)
 *
 * Eliminates the two classic sources of web mascot animation jitter:
 * 1. Fractional CSS `object-position: 104.347826%` rounding across non-integer `<img>` widths,
 *    replaced by exact integer source-frame slicing (`ctx.drawImage(img, frameIdx * frameH, 0, frameH, frameH, ...)`).
 * 2. Pose-swap blank flashes (`walk` <-> `idle`), replaced by an in-memory `HTMLImageElement`
 *    preloader cache that holds the last crisp frame until the incoming strip is 100% decoded.
 *
 * Driven by a continuous floating-point phase accumulator (`animPhase += dtSec * shellFps`)
 * so scrubbing Shell FPS live (`1 FPS` -> `60 FPS`) smoothly accelerates/decelerates cadence
 * without ever jumping or resetting the current frame!
 */

const IMAGE_CACHE = new Map();
let headProbeCtx = null;

function measureActorHeadRatio(img) {
  try {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return 0.34;
    if (!headProbeCtx) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      headProbeCtx = c.getContext('2d', { willReadFrequently: true });
    }
    if (!headProbeCtx) return 0.34;

    headProbeCtx.clearRect(0, 0, 64, 64);
    const numFrames = nw >= nh * 2 ? Math.max(1, Math.round(nw / nh)) : 1;
    if (numFrames > 1) {
      const sliceW = Math.floor(nw / numFrames);
      headProbeCtx.drawImage(img, 0, 0, sliceW, nh, 0, 0, 64, 64);
    } else if (nw === 128 && nh === 128) {
      // Classic 128x128 Shimeji frame anchored at (68, 108) inside 256x256 cell (baseline y = 236)
      headProbeCtx.drawImage(img, 0, 0, 128, 128, 17, 27, 32, 32);
    } else {
      const scale = Math.min(64 / nw, 64 / nh);
      const dw = Math.round(nw * scale);
      const dh = Math.round(nh * scale);
      headProbeCtx.drawImage(img, 0, 0, nw, nh, Math.round((64 - dw) * 0.5), 64 - dh, dw, dh);
    }

    const data = headProbeCtx.getImageData(0, 0, 64, 64).data;
    for (let y = 0; y < 64; y += 1) {
      const rowOff = y * 64 * 4;
      for (let x = 0; x < 64; x += 1) {
        if (data[rowOff + x * 4 + 3] > 24) {
          const spriteTopFrac = y / 64;
          // `.companion-sprite` is 92% tall anchored at `bottom: 0` inside `.companion-actor`
          return Math.max(0.04, Math.min(0.52, 0.08 + 0.92 * spriteTopFrac));
        }
      }
    }
  } catch (_) {}
  return 0.34;
}
const CORE_PRELOAD_POSES = [
  'idle',
  'walk',
  'run',
  'climb',
  'ceiling',
  'jump',
  'fall',
  'dragged',
  'sleep',
  'cheer',
  'special',
];

/**
 * Loads and caches an `HTMLImageElement` once per URL.
 * @param {string} url
 * @returns {{ img: HTMLImageElement, status: 'loading' | 'ready' | 'error' } | null}
 */
function getCachedImage(url) {
  if (!url) return null;
  let entry = IMAGE_CACHE.get(url);
  if (entry) return entry;

  const img = new Image();
  entry = { img, status: 'loading', headTopRatio: 0.34 };
  IMAGE_CACHE.set(url, entry);

  img.onload = () => {
    entry.status = img.naturalWidth > 0 ? 'ready' : 'error';
    if (entry.status === 'ready') {
      entry.headTopRatio = measureActorHeadRatio(img);
    }
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = url;
  return entry;
}

export class CanvasSpritePlayer {
  /**
   * @param {Object} opts
   * @param {string} [opts.accent='#14b8a6']
   * @param {string} [opts.name='GhostShell']
   */
  constructor(opts = {}) {
    this.accent = opts.accent || '#14b8a6';
    this.name = opts.name || 'GhostShell';

    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.canvas.className = 'companion-sprite';
    this.canvas.setAttribute('aria-label', this.name);

    this.ctx = /** @type {CanvasRenderingContext2D} */ (this.canvas.getContext('2d'));
    this.animPhase = 0;
    this.lastPose = '';
    this.lastReadyEntry = null;
    this.idleEntry = null;
    this.lastDrawSignature = '';
    this.preloadedShellId = '';
    this.oneShotPose = '';
    this.oneShotCompleted = false;
  }

  /**
   * Arms a non-looping 1-shot playthrough for `pose` starting cleanly at Frame 0.
   * @param {string} pose
   */
  triggerOneShot(pose) {
    this.oneShotPose = String(pose || '');
    this.oneShotCompleted = false;
    this.lastPose = this.oneShotPose;
    this.animPhase = 0;
    this.lastDrawSignature = '';
  }

  /**
   * Returns true once when the active `oneShotPose` has finished playing all frames strictly once.
   * @param {string} pose
   * @returns {boolean}
   */
  consumeOneShotCompletion(pose) {
    if (this.oneShotPose === pose && this.oneShotCompleted) {
      this.oneShotPose = '';
      this.oneShotCompleted = false;
      return true;
    }
    return false;
  }

  /**
   * Returns normalized `[0.04 .. 0.52]` Y ratio from top of `.companion-actor` to the character's visible head crown.
   * Uses the `idle` pose strip so overhead badges don't jitter vertically during walk bobbing.
   * @returns {number}
   */
  getHeadTopRatio() {
    if (this.idleEntry && this.idleEntry.status === 'ready') {
      return this.idleEntry.headTopRatio;
    }
    if (this.lastReadyEntry && this.lastReadyEntry.status === 'ready') {
      return this.lastReadyEntry.headTopRatio;
    }
    return 0.36;
  }

  /**
   * Updates identity metadata and preloads core pose strips for instant zero-flash transitions.
   * @param {string} shellId
   * @param {any} bundle
   * @param {string} accent
   * @param {string} name
   */
  primeBundle(shellId, bundle, accent, name) {
    this.accent = accent || this.accent;
    this.name = name || this.name;
    this.canvas.setAttribute('aria-label', this.name);

    if (!bundle || this.preloadedShellId === shellId) return;
    this.preloadedShellId = shellId;
    this.lastReadyEntry = null;
    this.idleEntry = null;
    this.lastDrawSignature = '';

    const strips = bundle.strip_sheets || {};
    const actions = bundle.actions || {};
    const isPngUrl = (u) => Boolean(u && /\.png(?:$|\?)/i.test(u));
    const idleUrl = strips.idle || strips.stand || actions.idle || bundle.preview_url || null;
    if (isPngUrl(idleUrl)) {
      this.idleEntry = getCachedImage(idleUrl);
    }
    for (const pose of CORE_PRELOAD_POSES) {
      const u = strips[pose] || actions[pose];
      if (isPngUrl(u)) {
        getCachedImage(u);
      }
    }
    if (bundle.preview_url) getCachedImage(bundle.preview_url);
  }

  /**
   * Resolves the best strip sheet or frame sequence URL for `pose`.
   * @param {any} bundle
   * @param {string} pose
   * @param {number} phase
   * @returns {string | null}
   */
  resolveTargetUrl(bundle, pose, phase) {
    if (!bundle) return null;
    const strips = bundle.strip_sheets || {};
    if (strips[pose]) return strips[pose];
    if (pose === 'idle' && strips.stand) return strips.stand;
    if (pose === 'climb' && strips.climb_wall) return strips.climb_wall;
    if (pose === 'ceiling' && strips.climb_ceiling) return strips.climb_ceiling;

    if (bundle.has_shime_poses && bundle.shime_frames) {
      const seq =
        pose === 'walk' || pose === 'run'
          ? [1, 2, 1, 3]
          : pose === 'climb'
          ? [12, 13, 14]
          : pose === 'ceiling'
          ? [23, 24, 25]
          : pose === 'jump'
          ? [22]
          : pose === 'dragged'
          ? [5, 6, 7, 8]
          : [1];
      const idx = Math.floor(phase * 0.25) % seq.length;
      const u = bundle.shime_frames[seq[idx]] || bundle.shime_frames['1'];
      if (u) return u;
    }

    const actUrl = bundle.actions?.[pose];
    if (actUrl && /\.png(?:$|\?)/i.test(actUrl)) return actUrl;
    return strips.idle || strips.walk || bundle.preview_url || bundle.idle_url || null;
  }

  /**
   * Advances frame phase by `dtSec * shellFps` and blits exact integer strip slice if changed.
   * @param {Object} params
   * @param {number} params.dtSec
   * @param {number} params.shellFps
   * @param {string} params.pose
   * @param {any} params.bundle
   */
  render({ dtSec, shellFps, pose, bundle }) {
    const fps = Math.max(1, Math.min(60, Number(shellFps) || 24));
    const isOneShot = Boolean(this.oneShotPose && pose === this.oneShotPose);
    if (pose !== this.lastPose) {
      this.lastPose = pose;
      this.animPhase = 0;
      if (this.oneShotPose && pose !== this.oneShotPose) {
        this.oneShotPose = '';
        this.oneShotCompleted = false;
      }
    }

    const url = this.resolveTargetUrl(bundle, pose, this.animPhase);
    const entry = getCachedImage(url);
    const targetReady = Boolean(entry && entry.status === 'ready');
    if (dtSec > 0 && (!isOneShot || targetReady)) {
      this.animPhase = isOneShot
        ? this.animPhase + dtSec * fps
        : (this.animPhase + dtSec * fps) % 24000;
    }
    const activeEntry = targetReady ? entry : this.lastReadyEntry;

    if (!activeEntry || activeEntry.status !== 'ready') {
      this.drawVectorGhostFallback();
      return;
    }

    this.lastReadyEntry = activeEntry;
    const img = activeEntry.img;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return;

    // Horizontal strip detection (`w >= 2 * h`, e.g., `6144 x 256` -> `24` frames)
    const numFrames = nw >= nh * 2 ? Math.max(1, Math.round(nw / nh)) : 1;
    const cadenceScale = numFrames <= 6 ? 10 / 24 : numFrames <= 10 ? 0.5 : 1.0;
    let frameIdx = 0;
    if (isOneShot && targetReady) {
      if (numFrames > 1) {
        const rawIdx = Math.floor(this.animPhase * cadenceScale);
        if (rawIdx >= numFrames) {
          frameIdx = numFrames - 1;
          this.oneShotCompleted = true;
        } else {
          frameIdx = rawIdx;
        }
      } else {
        frameIdx = 0;
        if (this.animPhase >= 18) {
          this.oneShotCompleted = true;
        }
      }
    } else if (numFrames > 1) {
      frameIdx = Math.floor(this.animPhase * cadenceScale) % numFrames;
    }
    const sig = `${img.src}#${frameIdx}`;

    if (sig === this.lastDrawSignature) return;
    this.lastDrawSignature = sig;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, 256, 256);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (numFrames > 1) {
      const sliceW = Math.floor(nw / numFrames);
      const sx = frameIdx * sliceW;
      ctx.drawImage(img, sx, 0, sliceW, nh, 0, 0, 256, 256);
    } else if (nw === 128 && nh === 128) {
      // Classic 128x128 Shimeji single frame (`shime*.png`): place 1:1 at (68, 108) to match 256x256 strip baseline (y=236)
      ctx.drawImage(img, 0, 0, 128, 128, 68, 108, 128, 128);
    } else {
      // Center-bottom fit for single-frame 256x256+ PNGs
      const scale = Math.min(256 / nw, 256 / nh);
      const dw = Math.round(nw * scale);
      const dh = Math.round(nh * scale);
      const dx = Math.round((256 - dw) * 0.5);
      const dy = 256 - dh;
      ctx.drawImage(img, 0, 0, nw, nh, dx, dy, dw, dh);
    }
  }

  drawVectorGhostFallback() {
    const sig = `fallback:${this.accent}`;
    if (this.lastDrawSignature === sig) return;
    this.lastDrawSignature = sig;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, 256, 256);

    // Mech shell body
    ctx.fillStyle = this.accent;
    ctx.beginPath();
    ctx.roundRect(68, 118, 120, 112, 48);
    ctx.fill();

    // Inner cockpit well
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(128, 134, 42, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute ghost pilot head
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 108, 30, Math.PI, 0);
    ctx.lineTo(158, 142);
    ctx.lineTo(142, 132);
    ctx.lineTo(128, 144);
    ctx.lineTo(114, 132);
    ctx.lineTo(98, 142);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(115, 98, 7, 14, 3.5);
    ctx.roundRect(134, 98, 7, 14, 3.5);
    ctx.fill();
  }
}
