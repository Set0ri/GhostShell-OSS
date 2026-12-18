/**
 * SensoryModalityRegistry — Extensible Screen & Input Modality Providers
 *
 * Built-in Forms of Screen / Sensory Input:
 *   1. `attachment`: Explicit user-attached image, file, snippet, or exported clip
 *   2. `screenshot`: Discrete single-frame snapshot (on-demand or smart event-driven)
 *   3. `video`:      Dual-mode! Ephemeral 4s in-RAM rolling keyframe ring buffer +
 *                    explicit `exportClipForChat()` user clip attachment
 *   4. `liveshare`:  Continuous delta-gated real-time co-viewing stream
 *
 * Extensibility:
 *   Future modalities (e.g. `audio_ambient`, `ide_lsp`, `clipboard`) plug in via
 *   `registry.registerModality(customProvider)` without changing World AI or Governor code.
 */

let _PermModule = null;
if (typeof PermissionGate !== 'undefined') {
  _PermModule = { PermissionGate, PermissionState, PermissionDenialCode };
} else if (typeof require !== 'undefined') {
  try {
    _PermModule = require('./permission_gate.js');
  } catch (_) {}
}

let _GovModule = null;
if (typeof QualityLevel !== 'undefined') {
  _GovModule = { QualityLevel };
} else if (typeof require !== 'undefined') {
  try {
    _GovModule = require('../core/resource_governor.js');
  } catch (_) {}
}

const _Q = (_GovModule && _GovModule.QualityLevel) || {
  FULL: 'FULL',
  REDUCED: 'REDUCED',
  MINIMAL: 'MINIMAL',
  SHED: 'SHED'
};

const _PState = (_PermModule && _PermModule.PermissionState) || {
  UNASKED: 'UNASKED',
  IMPLICIT_USER_INTENT: 'IMPLICIT_USER_INTENT',
  SESSION_ONLY: 'SESSION_ONLY',
  GRANTED: 'GRANTED',
  DENIED: 'DENIED'
};

class SensoryModalityError extends Error {
  constructor(code, message, modalityId = null) {
    super(message);
    this.name = 'SensoryModalityError';
    this.code = code;
    this.modalityId = modalityId;
  }
}

/**
 * Lightweight 5-sector perceptual digest & temporal delta helper (zero DOM/Canvas overhead).
 */
function computeStringDigest(payloadStr) {
  if (!payloadStr || typeof payloadStr !== 'string') return [0, 0, 0, 0, 0];
  const len = payloadStr.length;
  if (len < 16) return [len, 0, 0, 0, 0];
  const sectors = [0, 0, 0, 0, 0];
  const sectorSize = Math.max(1, Math.floor(len / 5));
  const stride = Math.max(1, Math.floor(sectorSize / 48));

  for (let s = 0; s < 5; s++) {
    const start = s * sectorSize;
    const end = Math.min(len, start + sectorSize);
    let hash = 2166136261;
    for (let i = start; i < end; i += stride) {
      hash ^= payloadStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    sectors[s] = hash >>> 0;
  }
  return sectors;
}

function computeDigestChangeRatio(prevDigest, nextDigest) {
  if (!Array.isArray(prevDigest) || !Array.isArray(nextDigest) || prevDigest.length !== nextDigest.length) {
    return 1.0;
  }
  let changed = 0;
  for (let i = 0; i < nextDigest.length; i++) {
    if (prevDigest[i] !== nextDigest[i]) changed++;
  }
  return Number((changed / nextDigest.length).toFixed(2));
}

function _extractCaptureDataUrl(captureResult) {
  if (!captureResult) return null;
  if (typeof captureResult === 'string') return captureResult;
  if (typeof captureResult === 'object') {
    if (captureResult.success === false && captureResult.errorCode) {
      throw new SensoryModalityError(
        captureResult.errorCode,
        captureResult.error || `Capture blocked (${captureResult.errorCode})`,
        captureResult.modalityId || 'screenshot'
      );
    }
    if (typeof captureResult.data === 'string') return captureResult.data;
    if (typeof captureResult.dataUrl === 'string') return captureResult.dataUrl;
  }
  return null;
}

/**
 * 1. Attachment Modality Provider (Explicit User File / Image / Clip / Text Drop)
 */
class AttachmentModalityProvider {
  constructor(options = {}) {
    this.id = 'attachment';
    this.displayName = 'Attachment';
    this.icon = 'paperclip';
    this.defaultPriority = 92;
    this.defaultEnabled = true;
    this.defaultPermission = _PState.IMPLICIT_USER_INTENT;
    this.costProfile = { estFrameMs: 0.1, estCpuPct: 0.1 };
    this.maxPayloadChars = options.maxPayloadChars || 10 * 1024 * 1024;
    this.qualityLevel = _Q.FULL;
    this.lastAttachment = null;
  }

  async capture(input = {}) {
    const dataUrl = input.dataUrl || input.base64 || null;
    const textSnippet = input.text || null;
    if (!dataUrl && !textSnippet) {
      throw new SensoryModalityError('EMPTY_ATTACHMENT', 'Attachment requires dataUrl/base64 or text content', this.id);
    }
    if (dataUrl && String(dataUrl).length > this.maxPayloadChars) {
      throw new SensoryModalityError('ATTACHMENT_TOO_LARGE', 'Selected attachment exceeds safe memory limit', this.id);
    }

    const percept = {
      modalityId: this.id,
      kind: input.kind || (dataUrl ? 'image' : 'text'),
      fileName: input.fileName || 'user_attachment',
      mimeType: input.mimeType || (dataUrl ? 'image/jpeg' : 'text/plain'),
      dataUrl,
      text: textSnippet ? String(textSnippet).slice(0, 32000) : null,
      salience: 0.9,
      saliencyRatio: 1.0,
      summary: `User attached ${input.fileName || (dataUrl ? 'visual snapshot' : 'text snippet')}`,
      capturedAtMs: Date.now()
    };
    this.lastAttachment = percept;
    return percept;
  }

  applyQuality(level) {
    this.qualityLevel = level;
  }

  purgeBuffers() {
    this.lastAttachment = null;
  }
}

/**
 * 2. Screenshot Modality Provider (Discrete Single-Frame Snapshot)
 */
class ScreenshotModalityProvider {
  constructor(options = {}) {
    this.id = 'screenshot';
    this.displayName = 'Screenshot';
    this.icon = 'camera';
    this.defaultPriority = 72;
    this.defaultEnabled = true;
    this.defaultPermission = _PState.IMPLICIT_USER_INTENT;
    this.costProfile = { estFrameMs: 0.4, estCpuPct: 0.35 };
    this.qualityLevel = _Q.FULL;
    this._captureFn = typeof options.captureScreenFn === 'function' ? options.captureScreenFn : null;
    this._lastDigest = null;
  }

  async capture(options = {}) {
    if (this.qualityLevel === _Q.SHED && !options.userInitiated) {
      throw new SensoryModalityError('BUDGET_SHED', 'Screenshot modality is temporarily shed by Resource Governor', this.id);
    }

    const maxEdge = this.qualityLevel === _Q.FULL ? 1024 : (this.qualityLevel === _Q.REDUCED ? 640 : 384);
    let rawDataUrl = null;
    if (this._captureFn) {
      const capRes = await this._captureFn({ modalityId: this.id, maxEdge, userInitiated: Boolean(options.userInitiated) });
      rawDataUrl = _extractCaptureDataUrl(capRes);
    }

    const digest = computeStringDigest(rawDataUrl || '');
    const saliencyRatio = rawDataUrl ? computeDigestChangeRatio(this._lastDigest, digest) : 0;
    this._lastDigest = digest;

    return {
      modalityId: this.id,
      kind: 'screenshot',
      qualityLevel: this.qualityLevel,
      maxEdge,
      // In MINIMAL quality mode, strip heavy pixel payload after computing local perceptual digest
      dataUrl: (this.qualityLevel === _Q.MINIMAL && !options.userInitiated) ? null : rawDataUrl,
      digest,
      saliencyRatio,
      salience: Math.max(0.3, saliencyRatio),
      summary: rawDataUrl
        ? `Desktop snapshot captured (${maxEdge}px, delta ${(saliencyRatio * 100).toFixed(0)}%)`
        : 'Local perceptual screen check completed (fallback mode)',
      capturedAtMs: Date.now()
    };
  }

  applyQuality(level) {
    this.qualityLevel = level;
  }

  purgeBuffers() {
    this._lastDigest = null;
  }
}

/**
 * 3. Video Modality Provider — Dual-Mode:
 *    (a) Ephemeral 4s in-RAM rolling keyframe circular buffer (never written to disk)
 *    (b) Explicit `exportClipForChat()` snapshot to attach buffered motion into Chat
 */
class VideoClipModalityProvider {
  constructor(options = {}) {
    this.id = 'video';
    this.displayName = 'Video Clip (4s RAM)';
    this.icon = 'film';
    this.defaultPriority = 38;
    this.defaultEnabled = false;
    this.defaultPermission = _PState.UNASKED;
    this.costProfile = { estFrameMs: 1.6, estCpuPct: 1.4 };
    this.qualityLevel = _Q.FULL;
    this.windowDurationMs = options.windowDurationMs || 4000;
    this.maxFrames = options.maxFrames || 12; // 4s @ 3 fps
    this._frames = [];
    this._captureFn = typeof options.captureScreenFn === 'function' ? options.captureScreenFn : null;
    this._timerId = null;
    this.isStreaming = false;
  }

  get bufferedFrameCount() {
    return this._frames.length;
  }

  async sampleKeyframe(options = {}) {
    if (this.qualityLevel === _Q.SHED && !options.userInitiated) {
      throw new SensoryModalityError('BUDGET_SHED', 'Video modality is shed by Resource Governor', this.id);
    }

    const maxEdge = this.qualityLevel === _Q.FULL ? 512 : 384;
    const capRes = this._captureFn
      ? await this._captureFn({ modalityId: this.id, maxEdge, userInitiated: Boolean(options.userInitiated) })
      : null;
    const capturedUrl = _extractCaptureDataUrl(capRes);
    const rawDataUrl = capturedUrl || options.mockFrameDataUrl || null;

    if (!rawDataUrl) {
      return null;
    }

    const digest = computeStringDigest(rawDataUrl);
    const prev = this._frames.length > 0 ? this._frames[this._frames.length - 1] : null;
    const delta = prev ? computeDigestChangeRatio(prev.digest, digest) : 1.0;
    const now = Date.now();

    const frameEntry = {
      timestamp: now,
      dataUrl: rawDataUrl,
      digest,
      delta
    };

    if (options.clipOnly) return frameEntry;
    this._frames.push(frameEntry);
    const cutoff = now - this.windowDurationMs;
    const cap = this.qualityLevel === _Q.FULL ? this.maxFrames : Math.max(4, Math.floor(this.maxFrames / 2));
    while (this._frames.length > cap || (this._frames.length > 1 && this._frames[0].timestamp < cutoff)) {
      this._frames.shift();
    }

    return frameEntry;
  }

  async capture(options = {}) {
    const sample = await this.sampleKeyframe(options);
    if (options.clipOnly) return sample;
    if (!sample || this._frames.length === 0) {
      return {
        modalityId: this.id,
        kind: 'video_clip',
        frameCount: 0,
        motionIntensity: 0,
        saliencyRatio: 0,
        salience: 0.2,
        summary: 'Video buffer warming up (0 frames)',
        capturedAtMs: Date.now()
      };
    }

    let motionSum = 0;
    for (let i = 0; i < this._frames.length; i++) {
      motionSum += this._frames[i].delta;
    }
    const motionIntensity = Number((motionSum / this._frames.length).toFixed(2));
    const latest = this._frames[this._frames.length - 1];
    const oldest = this._frames[0];

    return {
      modalityId: this.id,
      kind: 'video_clip',
      frameCount: this._frames.length,
      durationMs: Math.max(0, latest.timestamp - oldest.timestamp),
      motionIntensity,
      saliencyRatio: motionIntensity,
      salience: Math.min(1, 0.35 + motionIntensity * 0.65),
      previewDataUrl: latest.dataUrl,
      summary: `Rolling video buffer (${this._frames.length} frames, motion ${(motionIntensity * 100).toFixed(0)}%)`,
      capturedAtMs: latest.timestamp
    };
  }

  /**
   * Packages the current ephemeral in-RAM keyframe buffer as an explicit Chat clip attachment.
   */
  exportClipForChat() {
    if (this._frames.length === 0) {
      throw new SensoryModalityError('EMPTY_VIDEO_BUFFER', 'No buffered video frames available to attach yet.', this.id);
    }
    const oldest = this._frames[0];
    const latest = this._frames[this._frames.length - 1];
    let motionSum = 0;
    const exportedFrames = this._frames.map((f) => {
      motionSum += f.delta;
      return { timestamp: f.timestamp, dataUrl: f.dataUrl, delta: f.delta };
    });

    return {
      modalityId: 'attachment',
      sourceModality: 'video',
      kind: 'video_clip_attachment',
      clipId: `clip_${latest.timestamp}`,
      fileName: `screen_clip_${exportedFrames.length}f.clip`,
      frameCount: exportedFrames.length,
      durationMs: Math.max(333, latest.timestamp - oldest.timestamp),
      motionIntensity: Number((motionSum / exportedFrames.length).toFixed(2)),
      previewDataUrl: latest.dataUrl,
      dataUrl: latest.dataUrl,
      frames: exportedFrames,
      capturedAtMs: latest.timestamp
    };
  }

  startStream(onPercept) {
    this.stopStream();
    if (this.qualityLevel === _Q.SHED) return false;
    this.isStreaming = true;
    this._lastStreamCallback = onPercept;
    const fps = this.qualityLevel === _Q.FULL ? 3 : (this.qualityLevel === _Q.REDUCED ? 1.5 : 0.5);
    const intervalMs = Math.round(1000 / fps);
    this._timerId = setInterval(async () => {
      if (!this.isStreaming || this.qualityLevel === _Q.SHED) return;
      try {
        const percept = await this.capture();
        if (onPercept && percept) onPercept(percept);
      } catch (_) {}
    }, intervalMs);
    if (this._timerId && typeof this._timerId.unref === 'function') {
      this._timerId.unref();
    }
    return true;
  }

  stopStream() {
    this.isStreaming = false;
    if (this._timerId !== null) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  applyQuality(level) {
    const prev = this.qualityLevel;
    this.qualityLevel = level;
    if (level === _Q.SHED) {
      this.stopStream();
      this.purgeBuffers();
    } else if (this.isStreaming && prev !== level) {
      this.startStream(this._lastStreamCallback);
    }
  }

  purgeBuffers() {
    this._frames = [];
  }
}

/**
 * 4. LiveShare Modality Provider (Continuous Real-Time Delta-Gated Co-Presence)
 */
class LiveShareModalityProvider {
  constructor(options = {}) {
    this.id = 'liveshare';
    this.displayName = 'LiveShare Stream';
    this.icon = 'radio';
    this.defaultPriority = 25;
    this.defaultEnabled = false;
    this.defaultPermission = _PState.UNASKED;
    this.costProfile = { estFrameMs: 2.8, estCpuPct: 2.4 };
    this.qualityLevel = _Q.FULL;
    this._captureFn = typeof options.captureScreenFn === 'function' ? options.captureScreenFn : null;
    this._lastDigest = null;
    this._timerId = null;
    this.isStreaming = false;
    this.skippedStaticFrames = 0;
    this.emittedDeltaFrames = 0;
  }

  getTargetHz() {
    if (this.qualityLevel === _Q.FULL) return 2;
    if (this.qualityLevel === _Q.REDUCED) return 1;
    if (this.qualityLevel === _Q.MINIMAL) return 0.5;
    return 0;
  }

  async capture(options = {}) {
    if (this.qualityLevel === _Q.SHED) {
      throw new SensoryModalityError('BUDGET_SHED', 'LiveShare stream is temporarily shed by Resource Governor', this.id);
    }
    const maxEdge = this.qualityLevel === _Q.FULL ? 768 : 512;
    const capRes = this._captureFn
      ? await this._captureFn({ modalityId: this.id, maxEdge, userInitiated: Boolean(options.userInitiated), roiFocus: options.roiFocus || null })
      : null;
    const rawDataUrl = _extractCaptureDataUrl(capRes) || options.mockFrameDataUrl || null;

    const digest = computeStringDigest(rawDataUrl || '');
    const changeRatio = rawDataUrl ? computeDigestChangeRatio(this._lastDigest, digest) : 0;
    this._lastDigest = digest;

    // Delta gate: skip redundant downstream AI emission when screen is static
    const isStaticSkip = !options.forceEmit && changeRatio === 0 && this.emittedDeltaFrames > 0;
    if (isStaticSkip) {
      this.skippedStaticFrames++;
      return {
        modalityId: this.id,
        kind: 'liveshare_heartbeat',
        skippedStatic: true,
        saliencyRatio: 0,
        salience: 0.05,
        summary: 'LiveShare frame unchanged (delta-skipped)',
        capturedAtMs: Date.now()
      };
    }

    this.emittedDeltaFrames++;
    return {
      modalityId: this.id,
      kind: 'liveshare_frame',
      skippedStatic: false,
      hz: this.getTargetHz(),
      dataUrl: rawDataUrl,
      digest,
      saliencyRatio: changeRatio,
      salience: Math.max(0.4, changeRatio),
      summary: `LiveShare co-view delta (${(changeRatio * 100).toFixed(0)}% screen change @ ${this.getTargetHz()} Hz)`,
      capturedAtMs: Date.now()
    };
  }

  startStream(onPercept) {
    this.stopStream();
    const hz = this.getTargetHz();
    if (hz <= 0) return false;
    this.isStreaming = true;
    this._onPercept = onPercept;
    const intervalMs = Math.round(1000 / hz);
    this._timerId = setInterval(async () => {
      if (!this.isStreaming || this.qualityLevel === _Q.SHED) return;
      try {
        const percept = await this.capture();
        if (onPercept && percept && !percept.skippedStatic) {
          onPercept(percept);
        }
      } catch (_) {}
    }, intervalMs);
    if (this._timerId && typeof this._timerId.unref === 'function') {
      this._timerId.unref();
    }
    return true;
  }

  stopStream() {
    this.isStreaming = false;
    if (this._timerId !== null) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  applyQuality(level) {
    const prev = this.qualityLevel;
    this.qualityLevel = level;
    if (level === _Q.SHED) {
      this.stopStream();
      this.purgeBuffers();
    } else if (this.isStreaming && prev !== level) {
      this.startStream(this._onPercept);
    }
  }

  purgeBuffers() {
    this._lastDigest = null;
  }
}

let _sensoryRegistrySeq = 0;

/**
 * Unified Extensible Registry coordinating PermissionGate + ResourcePriorityGovernor + WorldBlackboard.
 */
class SensoryModalityRegistry {
  constructor(options = {}) {
    this._instanceId = `sensory_registry_${++_sensoryRegistrySeq}`;
    this.permissionGate = options.permissionGate || (_PermModule ? new _PermModule.PermissionGate() : null);
    this.governor = options.governor || null;
    this.worldBlackboard = options.worldBlackboard || null;
    this.captureScreenFn = typeof options.captureScreenFn === 'function' ? options.captureScreenFn : null;
    this._providers = new Map();

    // Register the 4 built-in 1.0 modalities
    this.registerModality(new AttachmentModalityProvider(options));
    this.registerModality(new ScreenshotModalityProvider({ captureScreenFn: this.captureScreenFn }));
    this.registerModality(new VideoClipModalityProvider({ captureScreenFn: this.captureScreenFn }));
    this.registerModality(new LiveShareModalityProvider({ captureScreenFn: this.captureScreenFn }));

    // Purge ephemeral frame buffers immediately if Privacy Shutter engages
    if (this.permissionGate && typeof this.permissionGate.onChange === 'function') {
      this.permissionGate.onChange(`${this._instanceId}_privacy`, (evt) => {
        if (evt.type === 'PRIVACY_SHIELD_CHANGED' && evt.paused) {
          this.stopAllStreams();
          this.purgeAllBuffers();
        }
        if (this.worldBlackboard) {
          this.worldBlackboard.updateSensory({
            privacyShieldPaused: Boolean(this.permissionGate.privacyShieldPaused)
          });
        }
      });
    }

    // Bind Governor quality/shed updates directly to providers
    if (this.governor && typeof this.governor.onChange === 'function') {
      this.governor.onChange(`${this._instanceId}_governor`, () => {
        this.syncWithGovernor();
      });
    }
  }

  /**
   * Extensibility SDK: Register any built-in or custom sensory modality provider.
   */
  registerModality(provider) {
    if (!provider || !provider.id || typeof provider.capture !== 'function') {
      throw new SensoryModalityError('INVALID_PROVIDER', 'Modality provider requires an id and capture() method');
    }

    this._providers.set(provider.id, provider);

    if (this.permissionGate) {
      this.permissionGate.registerModalityPermission(
        provider.id,
        provider.defaultPermission || _PState.UNASKED
      );
    }

    if (this.governor) {
      const existing = this.governor.getChannel(provider.id);
      if (!existing) {
        this.governor.registerChannel({
          id: provider.id,
          kind: 'modality',
          label: provider.displayName || provider.id,
          priority: provider.defaultPriority !== undefined ? provider.defaultPriority : 50,
          enabled: provider.defaultEnabled !== undefined ? provider.defaultEnabled : false,
          canShed: provider.id !== 'attachment',
          estFrameMs: (provider.costProfile && provider.costProfile.estFrameMs) || 0.5,
          estCpuPct: (provider.costProfile && provider.costProfile.estCpuPct) || 0.5
        });
      }
    }

    this._syncBlackboardActiveList();
    return provider;
  }

  unregisterModality(modalityId) {
    const provider = this._providers.get(modalityId);
    if (!provider) return false;
    if (typeof provider.stopStream === 'function') provider.stopStream();
    if (typeof provider.purgeBuffers === 'function') provider.purgeBuffers();
    this._providers.delete(modalityId);
    if (this.governor) this.governor.removeChannel(modalityId);
    this._syncBlackboardActiveList();
    return true;
  }

  getModality(modalityId) {
    return this._providers.get(modalityId) || null;
  }

  listModalities() {
    const list = [];
    for (const p of this._providers.values()) {
      const ch = this.governor ? this.governor.getChannel(p.id) : null;
      const perm = this.permissionGate ? this.permissionGate.getPermission(p.id) : _PState.GRANTED;
      list.push({
        id: p.id,
        displayName: p.displayName || p.id,
        icon: p.icon || 'vision',
        enabled: ch ? ch.enabled : Boolean(p.defaultEnabled),
        priority: ch ? ch.priority : (p.defaultPriority || 50),
        qualityLevel: ch ? ch.qualityLevel : p.qualityLevel || _Q.FULL,
        permission: perm,
        isStreaming: Boolean(p.isStreaming),
        costProfile: Object.assign({}, p.costProfile || {})
      });
    }
    list.sort((a, b) => b.priority - a.priority);
    return list;
  }

  setModalityEnabled(modalityId, enabled) {
    const provider = this._providers.get(modalityId);
    if (!provider) {
      throw new SensoryModalityError('UNKNOWN_MODALITY', `Modality '${modalityId}' is not registered`, modalityId);
    }
    if (this.governor) {
      this.governor.setChannelEnabled(modalityId, enabled);
    }
    if (!enabled) {
      if (typeof provider.stopStream === 'function') provider.stopStream();
      if (typeof provider.purgeBuffers === 'function') provider.purgeBuffers();
    }
    this._syncBlackboardActiveList();
    return enabled;
  }

  setEnabled(modalityId, enabled) {
    return this.setModalityEnabled(modalityId, enabled);
  }

  setModalityPriority(modalityId, priority) {
    if (!this._providers.has(modalityId)) {
      throw new SensoryModalityError('UNKNOWN_MODALITY', `Modality '${modalityId}' is not registered`, modalityId);
    }
    if (this.governor) {
      return this.governor.setChannelPriority(modalityId, priority);
    }
    return null;
  }

  syncWithGovernor() {
    if (!this.governor) return;
    for (const [id, provider] of this._providers.entries()) {
      const ch = this.governor.getChannel(id);
      if (!ch) continue;
      if (typeof provider.applyQuality === 'function') {
        provider.applyQuality(ch.enabled ? ch.qualityLevel : _Q.SHED);
      }
      if (!ch.enabled && typeof provider.stopStream === 'function') {
        provider.stopStream();
      }
    }
    this._syncBlackboardActiveList();
  }

  /**
   * Executes a permission-checked, budget-governed capture on a registered modality.
   */
  async capture(modalityId, options = {}) {
    const provider = this._providers.get(modalityId);
    if (!provider) {
      throw new SensoryModalityError('UNKNOWN_MODALITY', `Modality '${modalityId}' is not registered`, modalityId);
    }

    // 1. Check explicit ON/OFF state (unless explicit user attachment)
    if (this.governor && modalityId !== 'attachment') {
      const ch = this.governor.getChannel(modalityId);
      if (ch && !ch.enabled && !options.userInitiated) {
        throw new SensoryModalityError('MODALITY_DISABLED', `Modality '${modalityId}' is turned OFF`, modalityId);
      }
    }

    // 2. Check PermissionGate & Sensitive Window Redaction
    if (this.permissionGate) {
      const activeWindowTitle = options.activeWindowTitle
        || (this.worldBlackboard && this.worldBlackboard.spatial ? this.worldBlackboard.spatial.activeWindowTitle : '');
      const verdict = this.permissionGate.evaluateAccess(modalityId, {
        activeWindowTitle,
        userInitiated: Boolean(options.userInitiated)
      });
      if (!verdict.allowed) {
        throw new SensoryModalityError(verdict.code, verdict.message, modalityId);
      }
    }

    const percept = await provider.capture(options);
    if (options.clipOnly) return percept;
    if (percept && this.worldBlackboard && !percept.skippedStatic) {
      this.worldBlackboard.recordModalityPercept(modalityId, percept);
    }
    return percept;
  }

  // Both chat surfaces accept four keyframes. Keep explicit recordings separate
  // from the rolling buffer and leave background observation settings untouched.
  async recordChatClip(durationMs, signal, onStarted) {
    signal.throwIfAborted();
    const access = this.permissionGate?.evaluateAccess('video', { userInitiated: true });
    if (access && !access.allowed) throw new SensoryModalityError(access.code, access.message, 'video');
    if (globalThis.window?.ghostShellApi?.platform === 'win32' &&
        !window.confirm(`Capture four screen snapshots over ${durationMs / 1000} seconds for review in your draft?`)) {
      throw new Error('Screen clip cancelled.');
    }
    const frames = [];
    let start;
    for (let i = 0; i < 4; i++) {
      signal.throwIfAborted();
      if (i) {
        await new Promise(resolve => {
          const finish = () => {
            clearTimeout(timer);
            signal.removeEventListener('abort', finish);
            resolve();
          };
          const timer = setTimeout(finish, Math.max(0, start + durationMs * i / 3 - performance.now()));
          signal.addEventListener('abort', finish, { once: true });
        });
        signal.throwIfAborted();
      }
      const sample = await this.capture('video', { userInitiated: true, clipOnly: true });
      signal.throwIfAborted();
      if (!sample?.dataUrl) throw new Error('Could not record this clip. Check screen recording access.');
      if (i === 0) {
        // The OS picker may still be open before this first successful frame.
        start = performance.now();
        onStarted?.();
      }
      frames.push(sample);
    }
    return {
      kind: 'video_clip_attachment', sourceModality: 'video', frames,
      frameCount: frames.length, durationMs, previewDataUrl: frames.at(-1).dataUrl
    };
  }

  /**
   * Exports the rolling 4s RAM video buffer as an explicit Chat attachment.
   */
  exportVideoClipForChat() {
    const videoProvider = this._providers.get('video');
    if (!videoProvider || typeof videoProvider.exportClipForChat !== 'function') {
      throw new SensoryModalityError('VIDEO_UNAVAILABLE', 'Video clip modality is not registered', 'video');
    }
    const clipAttachment = videoProvider.exportClipForChat();
    if (this.worldBlackboard) {
      this.worldBlackboard.recordModalityPercept('attachment', {
        kind: 'video_clip_attachment',
        salience: 0.92,
        saliencyRatio: clipAttachment.motionIntensity,
        summary: `Exported ${clipAttachment.frameCount}-frame video clip to Chat`
      });
    }
    return clipAttachment;
  }

  startStream(modalityId, onPercept) {
    const provider = this._providers.get(modalityId);
    if (!provider || typeof provider.startStream !== 'function') {
      throw new SensoryModalityError('STREAM_UNSUPPORTED', `Modality '${modalityId}' does not support streaming`, modalityId);
    }
    if (this.permissionGate) {
      const verdict = this.permissionGate.evaluateAccess(modalityId, {});
      if (!verdict.allowed) {
        throw new SensoryModalityError(verdict.code, verdict.message, modalityId);
      }
    }
    if (this.governor) {
      const ch = this.governor.getChannel(modalityId);
      if (ch && !ch.enabled) {
        throw new SensoryModalityError('MODALITY_DISABLED', `Enable '${modalityId}' before starting stream`, modalityId);
      }
    }
    return provider.startStream((percept) => {
      if (this.worldBlackboard && percept && !percept.skippedStatic) {
        this.worldBlackboard.recordModalityPercept(modalityId, percept);
      }
      if (onPercept) onPercept(percept);
    });
  }

  stopStream(modalityId) {
    const provider = this._providers.get(modalityId);
    if (provider && typeof provider.stopStream === 'function') {
      provider.stopStream();
      return true;
    }
    return false;
  }

  stopAllStreams() {
    for (const p of this._providers.values()) {
      if (typeof p.stopStream === 'function') p.stopStream();
    }
  }

  purgeAllBuffers() {
    for (const p of this._providers.values()) {
      if (typeof p.purgeBuffers === 'function') p.purgeBuffers();
    }
  }

  destroy() {
    this.stopAllStreams();
    this.purgeAllBuffers();
    if (this.permissionGate) {
      if (typeof this.permissionGate.offChange === 'function') {
        this.permissionGate.offChange(`${this._instanceId}_privacy`);
      }
      this.permissionGate.clearSessionGrants();
    }
    if (this.governor && typeof this.governor.offChange === 'function') {
      this.governor.offChange(`${this._instanceId}_governor`);
    }
  }

  _syncBlackboardActiveList() {
    if (!this.worldBlackboard) return;
    const active = [];
    for (const [id, p] of this._providers.entries()) {
      const ch = this.governor ? this.governor.getChannel(id) : null;
      const isEnabled = ch ? ch.enabled && ch.qualityLevel !== _Q.SHED : Boolean(p.defaultEnabled);
      if (isEnabled) active.push(id);
    }
    this.worldBlackboard.updateSensory({ activeModalities: active });
  }
}

if (typeof window !== 'undefined') {
  window.SensoryModalityError = SensoryModalityError;
  window.AttachmentModalityProvider = AttachmentModalityProvider;
  window.ScreenshotModalityProvider = ScreenshotModalityProvider;
  window.VideoClipModalityProvider = VideoClipModalityProvider;
  window.LiveShareModalityProvider = LiveShareModalityProvider;
  window.SensoryModalityRegistry = SensoryModalityRegistry;
  window.SensoryModalityLib = {
    SensoryModalityError,
    AttachmentModalityProvider,
    ScreenshotModalityProvider,
    VideoClipModalityProvider,
    LiveShareModalityProvider,
    SensoryModalityRegistry
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SensoryModalityError,
    computeStringDigest,
    computeDigestChangeRatio,
    AttachmentModalityProvider,
    ScreenshotModalityProvider,
    VideoClipModalityProvider,
    LiveShareModalityProvider,
    SensoryModalityRegistry
  };
}
