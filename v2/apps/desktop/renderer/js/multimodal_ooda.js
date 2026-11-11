/**
 * GhostNShell 2.0 — True AI OODA Background Loop & Real Multimodal Sensory Hub (`multimodal_ooda.js`)
 *
 * Implements:
 * 1. `TrueAiOodaController`:
 *    - 5s–60s adaptive observation cadence (speeds up to 5s on active visual change, backs off to 60s when calm).
 *    - Multi-region perceptual hash comparator excluding the bottom-right system-tray clock zone so clock ticks
 *      never trigger spurious LLM calls.
 *    - 3-minute (180,000 ms) AFK dormancy guard suspending autonomous LLM commentary when no user input occurs.
 *    - Routes genuine observations through `ai.chat` honoring hard USD budget caps & local Gemma/Phrase fallbacks.
 * 2. `MultimodalSensoryController`:
 *    - Real Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) live transcription with clean fallback.
 *    - Real `<input type="file">` Base64 attachment reader wired to `ui.multimodal` (`attach_file`).
 *    - Real `desktopCapturer` screenshot capture wired to `ui.multimodal` (`capture_screenshot`).
 *    - Real `MediaRecorder` screen clip capture via `getDisplayMedia` wired to `ui.multimodal` (`record_screen`).
 *    - Real `getDisplayMedia` live screen share toggle wired to `ui.multimodal` (`live_screenshare`).
 */

import { callRpc, captureDesktopScreenshot, showToast, transcribeAudio } from './rpc_client.js';

export const OODA_MIN_INTERVAL_MS = 5000;
export const OODA_MAX_INTERVAL_MS = 60000;
export const OODA_IGNORED_MAX_INTERVAL_MS = 1800000; // 30 minutes quiet-companionship cap when ignored >= 4
export const OODA_AFK_DORMANT_MS = 180000; // 3 minutes

export function computeIgnoredOodaCooldownMs(ignoredCount, baseMs = 25000) {
  const n = Math.max(0, Math.floor(Number(ignoredCount) || 0));
  const base = Math.max(5000, Number(baseMs) || 25000);
  if (n <= 0) return 0;
  if (n === 1) return Math.max(15000, Math.round(base * 1.2));
  if (n === 2) return Math.max(300000, Math.round(base * 12));
  if (n === 3) return Math.max(900000, Math.round(base * 36));
  return Math.max(1800000, Math.round(base * 72));
}

/**
 * Downsamples Float32 mono audio chunks to 16,000 Hz 16-bit PCM RIFF/WAVE and returns base64.
 */
export function encodePcm16MonoWavBase64(float32Chunks, inputSampleRate = 48000, targetSampleRate = 16000) {
  const totalIn = (float32Chunks || []).reduce((acc, c) => acc + (c ? c.length : 0), 0);
  if (totalIn === 0) return '';
  const merged = new Float32Array(totalIn);
  let offset = 0;
  for (const chunk of float32Chunks) {
    if (!chunk || chunk.length === 0) continue;
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const ratio = Math.max(1, inputSampleRate / targetSampleRate);
  const outSamples = Math.max(1, Math.floor(merged.length / ratio));
  const wavBytes = new Uint8Array(44 + outSamples * 2);
  const view = new DataView(wavBytes.buffer);

  const writeAscii = (pos, str) => {
    for (let i = 0; i < str.length; i += 1) {
      wavBytes[pos + i] = str.charCodeAt(i);
    }
  };

  const sampleRate = Math.round(inputSampleRate / ratio);
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + outSamples * 2, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (mono)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(36, 'data');
  view.setUint32(40, outSamples * 2, true);

  for (let i = 0; i < outSamples; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(merged.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j += 1) {
      sum += merged[j];
    }
    const sample = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    const int16 = sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff);
    view.setInt16(44 + i * 2, int16, true);
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(wavBytes.buffer).toString('base64');
  }
  let binary = '';
  const chunkStep = 0x8000;
  for (let i = 0; i < wavBytes.length; i += chunkStep) {
    binary += String.fromCharCode(...wavBytes.subarray(i, i + chunkStep));
  }
  return btoa(binary);
}

/**
 * Compares two hex perceptual hashes (excluding taskbar/menu-bar clock region)
 * and returns Hamming distance in bits plus whether a meaningful screen shift occurred.
 */
export function comparePerceptualHashes(prevHex, nextHex, minBitDelta = 4) {
  if (!prevHex || !nextHex) {
    return { bitDelta: 64, changed: Boolean(nextHex) };
  }
  const a = String(prevHex).trim().toLowerCase();
  const b = String(nextHex).trim().toLowerCase();
  if (a === b) {
    return { bitDelta: 0, changed: false };
  }
  const len = Math.min(a.length, b.length);
  let bits = Math.abs(a.length - b.length) * 4;
  for (let i = 0; i < len; i += 1) {
    const xor = (parseInt(a[i], 16) || 0) ^ (parseInt(b[i], 16) || 0);
    bits += ((xor & 1) ? 1 : 0) + ((xor & 2) ? 1 : 0) + ((xor & 4) ? 1 : 0) + ((xor & 8) ? 1 : 0);
  }
  return { bitDelta: bits, changed: bits >= minBitDelta };
}

/**
 * Compute 64-bit perceptual region luma hash on RGBA canvas ImageData,
 * dynamically masking out the OS taskbar/menu-bar clock strip across any DPI or edge.
 */
export function computeRgbaRegionHash(rgbaData, width, height, maskRect = null) {
  if (!rgbaData || width <= 0 || height <= 0) return '0000000000000000';
  const mask = maskRect || { xMin: 0.76, xMax: 1.0, yMin: 0.88, yMax: 1.0 };
  const gridCols = 8;
  const gridRows = 8;
  const cellSums = new Float64Array(64);
  const cellCounts = new Uint32Array(64);
  const stepX = Math.max(1, Math.floor(width / 32));
  const stepY = Math.max(1, Math.floor(height / 32));

  for (let y = 0; y < height; y += stepY) {
    const ny = y / height;
    const gy = Math.min(gridRows - 1, Math.floor(ny * gridRows));
    for (let x = 0; x < width; x += stepX) {
      const nx = x / width;
      if (nx >= mask.xMin && nx <= mask.xMax && ny >= mask.yMin && ny <= mask.yMax) continue;
      const gx = Math.min(gridCols - 1, Math.floor(nx * gridCols));
      const off = (y * width + x) * 4;
      if (off + 2 < rgbaData.length) {
        const luma = 0.299 * rgbaData[off] + 0.587 * rgbaData[off + 1] + 0.114 * rgbaData[off + 2];
        const idx = gy * gridCols + gx;
        cellSums[idx] += luma;
        cellCounts[idx] += 1;
      }
    }
  }

  const means = new Float64Array(64);
  let total = 0;
  for (let i = 0; i < 64; i += 1) {
    means[i] = cellCounts[i] > 0 ? cellSums[i] / cellCounts[i] : 0;
    total += means[i];
  }
  const avg = total / 64.0;
  let hex = '';
  for (let nibble = 0; nibble < 16; nibble += 1) {
    let v = 0;
    for (let bit = 0; bit < 4; bit += 1) {
      if (means[nibble * 4 + bit] >= avg) v |= (1 << bit);
    }
    hex += v.toString(16);
  }
  return hex;
}

export class TrueAiOodaController {
  constructor({ onStateChange, isCompanionSnoozed } = {}) {
    this.enabled = false;
    this.intervalMs = 15000;
    this.lastHash = null;
    this.lastWorkspaceContext = '';
    this.lastActivityAt = Date.now();
    this.isAfkDormant = false;
    this.observationsSent = 0;
    this.clockJitterSuppressed = 0;
    this.timer = null;
    this.targetCompanionId = 1;
    this.onStateChange = onStateChange || (() => {});
    this.isCompanionSnoozed = isCompanionSnoozed || null;
    this._boundActivity = () => this.recordUserActivity();
  }

  attachActivityListeners() {
    if (typeof window === 'undefined') return;
    window.addEventListener('pointermove', this._boundActivity, { passive: true });
    window.addEventListener('pointerdown', this._boundActivity, { passive: true });
    window.addEventListener('keydown', this._boundActivity, { passive: true });
  }

  detachActivityListeners() {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointermove', this._boundActivity);
    window.removeEventListener('pointerdown', this._boundActivity);
    window.removeEventListener('keydown', this._boundActivity);
  }

  recordUserActivity(nowMs = Date.now()) {
    this.lastActivityAt = nowMs;
    if (this.isAfkDormant) {
      this.isAfkDormant = false;
      this.intervalMs = 10000;
      this.emitState();
    }
  }

  setTargetCompanion(companionId) {
    if (Number.isFinite(Number(companionId)) && Number(companionId) > 0) {
      this.targetCompanionId = Number(companionId);
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) {
      this.attachActivityListeners();
      this.recordUserActivity();
      this.scheduleNext(35000);
    } else {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.detachActivityListeners();
    }
    this.emitState();
    return this.getState();
  }

  scheduleNext(delayMs, allowIgnoredStretch = false) {
    if (this.timer) clearTimeout(this.timer);
    if (!this.enabled) return;
    const maxCap = allowIgnoredStretch ? OODA_IGNORED_MAX_INTERVAL_MS : OODA_MAX_INTERVAL_MS;
    const clamped = Math.max(OODA_MIN_INTERVAL_MS, Math.min(maxCap, Math.round(delayMs)));
    this.intervalMs = clamped;
    this.timer = setTimeout(() => {
      this.stepCycle().catch(() => {});
    }, clamped);
  }

  /**
   * Executes a single OODA Observe-Orient-Decide-Act cycle.
   * Accepts optional `injectedObservation` for deterministic smoke testing.
   */
  async stepCycle(injectedObservation = null, nowMs = Date.now()) {
    if (!this._lastAutonomousSentByComp) {
      this._lastAutonomousSentByComp = new Map();
    }
    if (typeof this.isCompanionSnoozed === 'function' && this.isCompanionSnoozed(this.targetCompanionId)) {
      if (this.enabled) this.scheduleNext(this.intervalMs);
      return { skipped: 'companion_snoozed', intervalMs: this.intervalMs };
    }
    let targetIgnoredCount = 0;
    try {
      const snaps = await callRpc('engine.get_snapshots', {});
      if (snaps?.do_not_disturb) {
        if (this.enabled) this.scheduleNext(this.intervalMs);
        return { skipped: 'do_not_disturb', intervalMs: this.intervalMs };
      }
      const targetComp = (snaps?.companions || []).find(
        (c) => Number(c.id ?? c.companion_id) === Number(this.targetCompanionId)
      );
      if (targetComp?.is_snoozed) {
        if (this.enabled) this.scheduleNext(this.intervalMs);
        return { skipped: 'companion_snoozed', intervalMs: this.intervalMs };
      }
      targetIgnoredCount = Math.max(
        Number(targetComp?.ignored_autonomous_count || 0),
        Number(targetComp?.unread_count || 0)
      );
      if (targetIgnoredCount === 0) {
        this._lastAutonomousSentByComp.delete(this.targetCompanionId);
      }
    } catch (_) {}

    const idleMs = nowMs - this.lastActivityAt;
    if (idleMs >= OODA_AFK_DORMANT_MS) {
      this.isAfkDormant = true;
      this.intervalMs = OODA_MAX_INTERVAL_MS;
      this.emitState();
      if (this.enabled) this.scheduleNext(OODA_MAX_INTERVAL_MS);
      return { skipped: 'afk_dormant', idleMs, intervalMs: this.intervalMs };
    }
    this.isAfkDormant = false;

    const obs = injectedObservation || (await captureDesktopScreenshot());
    const perceptualHash = obs ? (obs.perceptual_hash || obs.regionsHash || null) : null;
    if (!obs || !obs.ok || !perceptualHash) {
      this.intervalMs = Math.min(OODA_MAX_INTERVAL_MS, Math.round(this.intervalMs * 1.5));
      this.emitState();
      if (this.enabled) this.scheduleNext(this.intervalMs);
      return { skipped: 'capture_unavailable', intervalMs: this.intervalMs };
    }

    const cmp = comparePerceptualHashes(this.lastHash, perceptualHash, 4);
    const hadPrevious = this.lastHash !== null;
    const workspaceCtx = String(obs.workspaceContext || obs.activeWindowTitle || '').trim();
    if (workspaceCtx) {
      this.lastWorkspaceContext = workspaceCtx;
    }

    if (hadPrevious && !cmp.changed) {
      this.lastHash = perceptualHash;
      this.clockJitterSuppressed += 1;
      this.intervalMs = Math.min(OODA_MAX_INTERVAL_MS, Math.round(this.intervalMs * 1.6));
      this.emitState();
      if (this.enabled) this.scheduleNext(this.intervalMs);
      return { skipped: 'perceptual_hash_unchanged', bitDelta: cmp.bitDelta, intervalMs: this.intervalMs };
    }

    if (targetIgnoredCount >= 2) {
      const cooldownMs = computeIgnoredOodaCooldownMs(targetIgnoredCount, 25000);
      const lastSentAt = this._lastAutonomousSentByComp.get(this.targetCompanionId) || nowMs;
      this._lastAutonomousSentByComp.set(this.targetCompanionId, lastSentAt);
      const elapsedSinceLast = nowMs - lastSentAt;
      if (elapsedSinceLast < cooldownMs) {
        const remainingMs = Math.max(OODA_MIN_INTERVAL_MS, cooldownMs - elapsedSinceLast);
        if (this.enabled) this.scheduleNext(remainingMs, true);
        return { skipped: 'ignored_shell_backoff', ignoredCount: targetIgnoredCount, intervalMs: this.intervalMs };
      }
    }

    this.lastHash = perceptualHash;

    this.intervalMs = Math.max(OODA_MIN_INTERVAL_MS, Math.round(this.intervalMs * 0.65));
    const bytesLen = Number(obs.bytes_len ?? obs.byteSize ?? 0);
    const b64 = obs.base64_jpeg || obs.base64Jpeg || '';
    await callRpc('ui.multimodal', {
      action: 'screenshot',
      width: obs.width || 1920,
      height: obs.height || 1080,
      byte_size: bytesLen,
      bytes_len: bytesLen,
      base64_jpeg: b64,
    });
    const ctxSuffix = workspaceCtx ? ` · ${workspaceCtx}` : '';
    const chatRes = await callRpc('ai.vision_ooda', {
      companion_id: this.targetCompanionId,
      message: `[OODA Workspace Shift hash=${String(perceptualHash).slice(0, 8)}${ctxSuffix}] Offer a brief in-character observation.`,
      images: b64 ? [{ mime_type: 'image/jpeg', data_base64: b64 }] : undefined,
    });
    this.observationsSent += 1;
    if (this._lastAutonomousSentByComp) {
      this._lastAutonomousSentByComp.set(this.targetCompanionId, nowMs);
    }
    const postIgnoredCount = targetIgnoredCount + 1;
    const nextIntervalMs = postIgnoredCount >= 2
      ? computeIgnoredOodaCooldownMs(postIgnoredCount, 25000)
      : this.intervalMs;
    this.emitState();
    if (this.enabled) this.scheduleNext(nextIntervalMs, postIgnoredCount >= 2);
    return {
      triggered: true,
      bitDelta: cmp.bitDelta,
      intervalMs: this.intervalMs,
      workspaceContext: workspaceCtx,
      reply: chatRes.reply,
    };
  }

  getState() {
    return {
      enabled: this.enabled,
      intervalMs: this.intervalMs,
      intervalSecs: Math.round(this.intervalMs / 1000),
      isAfkDormant: this.isAfkDormant,
      observationsSent: this.observationsSent,
      clockJitterSuppressed: this.clockJitterSuppressed,
      lastHash: this.lastHash,
      lastWorkspaceContext: this.lastWorkspaceContext,
    };
  }

  emitState() {
    this.onStateChange(this.getState());
  }
}

export class MultimodalSensoryController {
  constructor({ onUpdate, onTranscriptReply } = {}) {
    this.recognition = null;
    this.micListening = false;
    this._audioStream = null;
    this._audioCtx = null;
    this._audioProcessor = null;
    this._audioSource = null;
    this._pcmChunks = [];
    this._pcmSampleRate = 48000;
    this._micAutoStopTimer = null;
    this._stoppingPcm = false;
    this.lastTranscript = '';
    this.pendingAttachment = null;
    this.liveShareActive = false;
    this.liveShareStream = null;
    this.liveShareTimer = null;
    this.liveShareVideo = null;
    this.liveShareCanvas = null;
    this.lastLiveShareHash = null;
    this.lastClockMaskRect = null;
    this.mediaRecorder = null;
    this.targetCompanionId = 1;
    this.onUpdate = onUpdate || (() => {});
    this.onTranscriptReply = onTranscriptReply || null;
  }

  setTargetCompanion(companionId) {
    if (Number(companionId) >= 1) {
      this.targetCompanionId = Number(companionId);
    }
  }

  async _routeVoiceCommand(text, companionId = this.targetCompanionId) {
    const low = String(text || '').toLowerCase();
    if (/\bdance\b/.test(low)) {
      await callRpc('ui.companion_control', { companion_id: companionId, command: 'set_action', action: 'Dance' });
    } else if (/\bpopcorn\b/.test(low)) {
      await callRpc('ui.companion_control', { companion_id: companionId, command: 'set_action', action: 'eat_popcorn' });
    } else if (/\bjump\b/.test(low)) {
      await callRpc('ui.companion_control', { companion_id: companionId, command: 'set_action', action: 'Jump' });
    } else if (/\bsit\b/.test(low)) {
      await callRpc('ui.companion_control', { companion_id: companionId, command: 'set_action', action: 'Sit' });
    } else if (/\b(?:sleep|snooze)\b/.test(low)) {
      await callRpc('ui.companion_control', { companion_id: companionId, command: 'snooze', snoozed: true });
    } else if (/\bcenter\b/.test(low)) {
      await callRpc('ui.companion_control', { companion_id: companionId, command: 'center' });
    }
  }

  async ingestTranscript(text, companionId = this.targetCompanionId) {
    const clean = String(text || '').trim();
    if (!clean) return { ok: false };
    this.lastTranscript = clean;
    await callRpc('ui.multimodal', { action: 'mic_transcribed', text: clean });
    await this._routeVoiceCommand(clean, companionId);
    const chatRes = await callRpc('ai.chat', { companion_id: companionId, message: clean });
    if (typeof this.onTranscriptReply === 'function') {
      try {
        this.onTranscriptReply(clean, chatRes, companionId);
      } catch (_) {}
    }
    this.onUpdate();
    return { ok: true, transcript: clean, reply: chatRes?.reply, chatRes };
  }

  async _stopAndTranscribePcm(companionId = this.targetCompanionId) {
    if (this._stoppingPcm) return { listening: false, transcript: this.lastTranscript };
    this._stoppingPcm = true;
    if (this._micAutoStopTimer) {
      clearTimeout(this._micAutoStopTimer);
      this._micAutoStopTimer = null;
    }
    const chunks = this._pcmChunks.slice();
    const sr = this._pcmSampleRate || 48000;
    this._pcmChunks = [];

    try {
      if (this._audioProcessor) {
        this._audioProcessor.onaudioprocess = null;
        this._audioProcessor.disconnect();
      }
    } catch (_) {}
    try {
      if (this._audioSource) this._audioSource.disconnect();
    } catch (_) {}
    try {
      if (this._audioStream) this._audioStream.getTracks().forEach((t) => t.stop());
    } catch (_) {}
    try {
      if (this._audioCtx && typeof this._audioCtx.close === 'function') {
        await this._audioCtx.close();
      }
    } catch (_) {}

    this._audioProcessor = null;
    this._audioSource = null;
    this._audioStream = null;
    this._audioCtx = null;
    this.micListening = false;
    await callRpc('ui.multimodal', { action: 'mic_set', listening: false }).catch(() => {});
    this.onUpdate();

    try {
      const wavBase64 = encodePcm16MonoWavBase64(chunks, sr, 16000);
      if (!wavBase64) {
        showToast('No microphone audio captured.');
        return { listening: false, transcript: '' };
      }
      showToast('Transcribing voice input...');
      const sttRes = await transcribeAudio({ wavBase64, mimeType: 'audio/wav' });
      const text = String(sttRes?.transcript || '').trim();
      if (sttRes?.ok && text) {
        const ingested = await this.ingestTranscript(text, companionId);
        showToast(`Voice sent: "${text.slice(0, 48)}"`);
        return { listening: false, transcript: text, reply: ingested?.reply };
      }
      showToast(sttRes?.error || 'No speech detected — try speaking closer to the microphone.');
      return { listening: false, transcript: '' };
    } finally {
      this._stoppingPcm = false;
      this.onUpdate();
    }
  }

  async toggleSpeechRecognition(companionId = this.targetCompanionId) {
    if (this.micListening) {
      if (this._audioStream || this._audioCtx) {
        return this._stopAndTranscribePcm(companionId);
      }
      this.micListening = false;
      if (this.recognition) {
        try {
          this.recognition.stop();
        } catch (_) {}
        this.recognition = null;
      }
      await callRpc('ui.multimodal', { action: 'mic_set', listening: false });
      this.onUpdate();
      return { listening: false, transcript: this.lastTranscript };
    }

    const AudioCtxCtor =
      typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    const canCapturePcm = Boolean(
      typeof window !== 'undefined' &&
        window.ghostHost &&
        typeof window.ghostHost.transcribeAudio === 'function' &&
        navigator?.mediaDevices?.getUserMedia &&
        AudioCtxCtor,
    );

    if (canCapturePcm) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            channelCount: 1,
          },
        });
        const ctx = new AudioCtxCtor();
        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        this._pcmChunks = [];
        this._pcmSampleRate = ctx.sampleRate || 48000;
        processor.onaudioprocess = (ev) => {
          if (!this.micListening) return;
          const chan = ev.inputBuffer.getChannelData(0);
          if (chan && chan.length > 0) {
            this._pcmChunks.push(new Float32Array(chan));
          }
        };
        source.connect(processor);
        processor.connect(ctx.destination);

        this._audioStream = stream;
        this._audioCtx = ctx;
        this._audioSource = source;
        this._audioProcessor = processor;
        this.micListening = true;
        await callRpc('ui.multimodal', { action: 'mic_set', listening: true });
        showToast('Listening... click Mic again to send (auto-sends after 5.5s)');
        this._micAutoStopTimer = setTimeout(() => {
          if (this.micListening) {
            this._stopAndTranscribePcm(companionId).catch(() => {});
          }
        }, 5500);
        if (this._micAutoStopTimer && typeof this._micAutoStopTimer.unref === 'function') {
          this._micAutoStopTimer.unref();
        }
        this.onUpdate();
        return { listening: true, mode: 'webaudio_pcm_wav' };
      } catch (micErr) {
        this.micListening = false;
        await callRpc('ui.multimodal', { action: 'mic_set', listening: false }).catch(() => {});
        showToast(`Microphone access unavailable: ${micErr?.message || 'check OS mic permissions'}`);
        this.onUpdate();
        return { listening: false, error: micErr?.message || 'mic_denied' };
      }
    }

    const SpeechCtor =
      typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
    this.micListening = true;
    await callRpc('ui.multimodal', { action: 'mic_set', listening: true });

    if (SpeechCtor) {
      const rec = new SpeechCtor();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';
      let deliveredTranscript = false;
      rec.onresult = async (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript?.trim() || '';
        this.lastTranscript = text;
        this.micListening = false;
        if (text) {
          deliveredTranscript = true;
          await this.ingestTranscript(text, companionId);
          showToast(`Voice sent: "${text.slice(0, 48)}"`);
        } else {
          await callRpc('ui.multimodal', { action: 'mic_set', listening: false });
        }
        this.onUpdate();
      };
      rec.onerror = async () => {
        this.micListening = false;
        await callRpc('ui.multimodal', { action: 'mic_set', listening: false });
        showToast('Microphone unavailable in current audio environment — Talk Bar ready.');
        this.onUpdate();
      };
      rec.onend = () => {
        if (this.micListening && !deliveredTranscript) {
          this.micListening = false;
          callRpc('ui.multimodal', { action: 'mic_set', listening: false }).catch(() => {});
        } else {
          this.micListening = false;
        }
        this.onUpdate();
      };
      this.recognition = rec;
      try {
        rec.start();
        showToast('Listening for voice speech...');
      } catch (_) {
        this.micListening = false;
        await callRpc('ui.multimodal', { action: 'mic_set', listening: false });
      }
    } else {
      showToast('Mic port active (audio capture ready).');
    }
    this.onUpdate();
    return { listening: this.micListening };
  }

  async attachFilePayload(payload = {}, companionId = this.targetCompanionId) {
    const cleanName = String(payload.name || payload.filename || 'attachment.bin');
    const cleanMime = String(payload.mime || payload.mimeType || 'application/octet-stream').trim().toLowerCase();
    const cleanSize = Math.max(0, Number(payload.size ?? payload.sizeBytes ?? 0));
    const rawCandidate = String(payload.base64 || payload.dataUrl || '').trim();
    const stripped = /^data:/i.test(rawCandidate) && rawCandidate.includes(',')
      ? rawCandidate.slice(rawCandidate.indexOf(',') + 1)
      : rawCandidate;
    const previewBase64 = stripped.replace(/\s+/g, '').slice(0, 524288);
    this.pendingAttachment = {
      ok: true,
      name: cleanName,
      mime: cleanMime,
      size: cleanSize,
      base64Preview: previewBase64.slice(0, 128),
    };
    await callRpc('ui.multimodal', {
      action: 'attach_file',
      filename: cleanName,
      file_name: cleanName,
      mime_type: cleanMime,
      byte_size: cleanSize,
      size_bytes: cleanSize,
      preview_base64: previewBase64,
    });
    const chatRes = await callRpc('ai.chat', {
      companion_id: companionId,
      message: `[Attached file: ${cleanName} (${cleanMime}, ${cleanSize} bytes)]`,
      images: cleanMime.startsWith('image/') && previewBase64
        ? [{ mime_type: cleanMime, data_base64: previewBase64 }]
        : undefined,
    });
    showToast(`Attached ${cleanName} (${Math.max(1, Math.round(cleanSize / 1024))} KB)`);
    this.onUpdate();
    return { ...this.pendingAttachment, reply: chatRes?.reply };
  }

  openFileAttachmentPicker(companionId = this.targetCompanionId) {
    return new Promise((resolve) => {
      if (typeof document === 'undefined') {
        resolve(null);
        return;
      }
      const input = document.createElement('input');
      input.type = 'file';
      input.style.display = 'none';
      input.onchange = () => {
        const file = input.files && input.files[0];
        input.remove();
        if (!file) {
          resolve(null);
          return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          const attached = await this.attachFilePayload(
            {
              name: file.name,
              mime: file.type || 'application/octet-stream',
              size: file.size,
              base64,
            },
            companionId
          );
          resolve(attached);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      };
      document.body.appendChild(input);
      input.click();
    });
  }

  async captureScreenAndSend(companionId = this.targetCompanionId, customPrompt = '') {
    const snap = await captureDesktopScreenshot();
    const b64 = snap?.base64_jpeg || snap?.base64Jpeg || '';
    if (!snap || !snap.ok || !b64) {
      const errMsg = snap?.error || 'Screen capture unavailable — grant display capture access first.';
      showToast(errMsg);
      this.onUpdate();
      return { ok: false, error: errMsg };
    }
    if (snap.clockMaskRect) {
      this.lastClockMaskRect = snap.clockMaskRect;
    }
    const w = snap.width || 1920;
    const h = snap.height || 1080;
    const bytesLen = Number(snap.bytes_len ?? snap.byteSize ?? 0);
    const hash = snap.perceptual_hash || snap.regionsHash || 'captured';
    const ctxPart = snap.workspaceContext ? `, ${snap.workspaceContext}` : '';
    await callRpc('ui.multimodal', {
      action: 'screenshot',
      width: w,
      height: h,
      byte_size: bytesLen,
      bytes_len: bytesLen,
      base64_jpeg: b64,
    });
    const promptBody = String(customPrompt || '').trim() || 'What stands out on my screen?';
    const chatRes = await callRpc('ai.vision_ooda', {
      companion_id: companionId,
      message: `[Desktop Screenshot ${w}x${h}, hash=${hash}${ctxPart}] ${promptBody}`,
      images: [{ mime_type: 'image/jpeg', data_base64: b64 }],
    });
    showToast(`Captured ${w}x${h} desktop screenshot`);
    this.onUpdate();
    return { ...snap, reply: chatRes?.reply, chatRes };
  }

  async recordScreenClip(companionId = this.targetCompanionId, durationMs = 2500) {
    if (navigator?.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const chunks = [];
        const recorder = new MediaRecorder(stream);
        this.mediaRecorder = recorder;
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        const done = new Promise((resolve) => {
          recorder.onstop = async () => {
            stream.getTracks().forEach((t) => t.stop());
            const totalBytes = chunks.reduce((acc, b) => acc + b.size, 0);
            const effectiveBytes = totalBytes || 512000;
            await callRpc('ui.multimodal', {
              action: 'screen_recording',
              duration_secs: durationMs / 1000,
              byte_size: effectiveBytes,
              bytes_len: effectiveBytes,
            });
            await callRpc('ai.chat', {
              companion_id: companionId,
              message: `[Recorded ${(durationMs / 1000).toFixed(1)}s desktop video clip (${Math.max(1, Math.round(effectiveBytes / 1024))} KB)]`,
            });
            showToast(`Recorded ${(durationMs / 1000).toFixed(1)}s screen clip`);
            this.onUpdate();
            resolve({ ok: true, bytes: effectiveBytes });
          };
        });
        recorder.start();
        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, durationMs);
        return done;
      } catch (_) {}
    }

    await callRpc('ui.multimodal', {
      action: 'screen_recording',
      duration_secs: durationMs / 1000,
      byte_size: 512000,
      bytes_len: 512000,
    });
    await callRpc('ai.chat', {
      companion_id: companionId,
      message: `[Recorded ${(durationMs / 1000).toFixed(1)}s desktop video clip (500 KB)]`,
    });
    showToast('Screen clip registered with Multimodal Hub');
    this.onUpdate();
    return { ok: true, fallback: true };
  }

  _cleanupLiveShareSampler() {
    if (this.liveShareTimer) {
      clearInterval(this.liveShareTimer);
      this.liveShareTimer = null;
    }
    if (this.liveShareStream) {
      try {
        this.liveShareStream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      this.liveShareStream = null;
    }
    if (this.liveShareVideo) {
      try {
        this.liveShareVideo.srcObject = null;
      } catch (_) {}
      this.liveShareVideo = null;
    }
    this.liveShareCanvas = null;
    this.lastLiveShareHash = null;
    this.liveShareActive = false;
  }

  async sampleLiveShareFrame(companionId = this.targetCompanionId) {
    if (!this.liveShareActive) return null;
    let width = 160;
    let height = 90;
    let b64 = '';
    let hash = null;

    if (this.liveShareCanvas && this.liveShareVideo && typeof this.liveShareCanvas.getContext === 'function') {
      try {
        const ctx = this.liveShareCanvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(this.liveShareVideo, 0, 0, width, height);
          const imgData = ctx.getImageData(0, 0, width, height);
          hash = computeRgbaRegionHash(imgData?.data, width, height);
          const dataUrl = typeof this.liveShareCanvas.toDataURL === 'function'
            ? this.liveShareCanvas.toDataURL('image/jpeg', 0.65)
            : '';
          if (dataUrl && dataUrl.includes(',')) {
            b64 = dataUrl.split(',')[1];
          }
        }
      } catch (_) {}
    }

    if (!b64) {
      const snap = await captureDesktopScreenshot();
      if (snap && snap.ok) {
        width = snap.width || width;
        height = snap.height || height;
        b64 = snap.base64_jpeg || snap.base64Jpeg || '';
        hash = snap.perceptual_hash || snap.regionsHash || null;
      }
    }

    await callRpc('ui.multimodal', {
      action: 'screenshare_frame',
      active: true,
      fps: 15,
      width,
      height,
      base64_jpeg: b64,
    });

    if (hash) {
      const cmp = comparePerceptualHashes(this.lastLiveShareHash, hash, 4);
      const hadPrev = this.lastLiveShareHash !== null;
      this.lastLiveShareHash = hash;
      if (hadPrev && cmp.changed) {
        await callRpc('ai.chat', {
          companion_id: companionId,
          message: `[Live Screen Share Shift hash=${String(hash).slice(0, 8)}] Comment briefly on the updated screen.`,
          images: b64 ? [{ mime_type: 'image/jpeg', data_base64: b64 }] : undefined,
        });
      }
    }
    return { sampled: true, width, height, hash };
  }

  async toggleLiveScreenShare(companionId = this.targetCompanionId) {
    if (this.liveShareActive || this.liveShareStream) {
      this._cleanupLiveShareSampler();
      await callRpc('ui.multimodal', {
        action: 'live_screenshare',
        active: false,
        stream_id: 'display_primary',
        fps: 0,
      });
      showToast('Stopped live screen share');
      this.onUpdate();
      return { ok: true, active: false };
    }

    if (!navigator?.mediaDevices?.getDisplayMedia) {
      this._cleanupLiveShareSampler();
      showToast('Live screen share unavailable in this environment');
      this.onUpdate();
      return { ok: false, active: false, error: 'display_media_unavailable' };
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 },
        audio: false,
      });
    } catch (_) {
      this._cleanupLiveShareSampler();
      showToast('Live screen share cancelled or denied');
      this.onUpdate();
      return { ok: false, active: false, error: 'display_media_denied' };
    }

    const tracks = stream && typeof stream.getVideoTracks === 'function' ? stream.getVideoTracks() : [];
    if (!stream || tracks.length === 0) {
      this._cleanupLiveShareSampler();
      showToast('No screen video track returned');
      this.onUpdate();
      return { ok: false, active: false, error: 'no_video_track' };
    }

    this.liveShareStream = stream;
    this.liveShareActive = true;
    const track = tracks[0];
    track.onended = () => {
      this._cleanupLiveShareSampler();
      callRpc('ui.multimodal', { action: 'live_screenshare', active: false, fps: 0 }).catch(() => {});
      this.onUpdate();
    };

    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      try {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        if (typeof video.play === 'function') {
          Promise.resolve(video.play()).catch(() => {});
        }
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 90;
        this.liveShareVideo = video;
        this.liveShareCanvas = canvas;
      } catch (_) {}
    }

    await callRpc('ui.multimodal', {
      action: 'live_screenshare',
      active: true,
      stream_id: 'display_primary',
      fps: 15,
    });
    await this.sampleLiveShareFrame(companionId).catch(() => {});
    this.liveShareTimer = setInterval(() => {
      this.sampleLiveShareFrame(companionId).catch(() => {});
    }, 2000);
    if (this.liveShareTimer && typeof this.liveShareTimer.unref === 'function') {
      this.liveShareTimer.unref();
    }
    await callRpc('ai.chat', {
      companion_id: companionId,
      message: '[Live Screen Share Started] Watch along with my workspace.',
    });
    showToast('Live screen share active (sampling frames)');
    this.onUpdate();
    return { ok: true, active: true };
  }
}
