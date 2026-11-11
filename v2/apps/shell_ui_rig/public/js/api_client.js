/**
 * GhostNShell 2.0 — Strongly Typed Rig CRUD & SSE Live-Reload Client (`api_client.js`)
 *
 * Wraps `/api/assets`, `/api/presets` (GET/POST/PUT/DELETE/activate), `/api/chat`, and
 * `/api/events` SSE hot-reloading with clean localStorage fallbacks & structured error handling.
 */

import { DEFAULT_MOTION_TOKENS } from './types.js';

const LOCAL_FALLBACK_KEY = 'ghostnshell.shell_ui_rig.presets.v3';

export class RigApiError extends Error {
  constructor(code, message, status = 500) {
    super(message);
    this.name = 'RigApiError';
    this.code = code || 'UNKNOWN_ERROR';
    this.status = status;
  }
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.ok) {
    const code = payload?.error?.code || `HTTP_${res.status}`;
    const msg = payload?.error?.message || `Request failed with status ${res.status}`;
    throw new RigApiError(code, msg, res.status);
  }
  return payload.data;
}

function readLocalPresetFallback() {
  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.presets) && parsed.presets.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return {
    activePresetId: 'butter_default',
    presets: [
      {
        id: 'butter_default',
        name: 'Butter Default',
        builtIn: true,
        updatedAt: new Date().toISOString(),
        tokens: { ...DEFAULT_MOTION_TOKENS },
      },
    ],
  };
}

function writeLocalPresetFallback(store) {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(store));
  } catch (_) {}
}

export async function fetchRigHealth() {
  try {
    return await requestJson('/api/health');
  } catch (_) {
    return { service: 'offline-fallback', desktopUrl: window.location.origin, lanUrls: [] };
  }
}

export async function fetchRigAssets() {
  try {
    return await requestJson('/api/assets');
  } catch (_) {
    return {
      featured: [
        { id: 'luffy_24fps', name: 'Monkey D. Luffy', archetype: 'Captain', accent: '#f59e0b' },
        { id: 'rei_ayanami_24fps', name: 'Rei Ayanami', archetype: 'Pilot', accent: '#38bdf8' },
      ],
      shells: {},
      eat_popcorn: null,
    };
  }
}

export async function listPresets() {
  try {
    const store = await requestJson('/api/presets');
    writeLocalPresetFallback(store);
    return store;
  } catch (_) {
    return readLocalPresetFallback();
  }
}

export async function activatePreset(id) {
  try {
    return await requestJson('/api/presets/activate', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
  } catch (_) {
    const store = readLocalPresetFallback();
    const found = store.presets.find((p) => p.id === id) || store.presets[0];
    store.activePresetId = found.id;
    writeLocalPresetFallback(store);
    return { activePresetId: found.id, preset: found };
  }
}

export async function createPreset(name, tokens) {
  try {
    const res = await requestJson('/api/presets', {
      method: 'POST',
      body: JSON.stringify({ name, tokens }),
    });
    if (res.store) writeLocalPresetFallback(res.store);
    return res;
  } catch (err) {
    if (err instanceof RigApiError && err.status >= 400 && err.status < 500) {
      throw err;
    }
    const store = readLocalPresetFallback();
    const preset = {
      id: `local_${Date.now().toString(36)}`,
      name: String(name || 'Custom Preset').trim(),
      builtIn: false,
      updatedAt: new Date().toISOString(),
      tokens: { ...DEFAULT_MOTION_TOKENS, ...tokens },
    };
    store.presets.push(preset);
    store.activePresetId = preset.id;
    writeLocalPresetFallback(store);
    return { preset, store, fallback: true };
  }
}

export async function updatePreset(id, patch) {
  try {
    const res = await requestJson(`/api/presets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (res.store) writeLocalPresetFallback(res.store);
    return res;
  } catch (err) {
    if (err instanceof RigApiError && err.status >= 400 && err.status < 500) {
      throw err;
    }
    const store = readLocalPresetFallback();
    const idx = store.presets.findIndex((p) => p.id === id);
    if (idx === -1) throw new RigApiError('PRESET_NOT_FOUND', 'Preset not found', 404);
    store.presets[idx] = {
      ...store.presets[idx],
      ...(patch.name ? { name: patch.name } : {}),
      tokens: { ...store.presets[idx].tokens, ...(patch.tokens || {}) },
      updatedAt: new Date().toISOString(),
    };
    writeLocalPresetFallback(store);
    return { preset: store.presets[idx], store, fallback: true };
  }
}

export async function deletePreset(id) {
  return requestJson(`/api/presets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function sendRigChat(shellId, message, latencyMs = 600, signal = undefined) {
  try {
    return await requestJson('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ shellId, message, latencyMs }),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    await new Promise((r) => setTimeout(r, Math.min(800, latencyMs)));
    return {
      shellId,
      reply: 'Offline rig fallback reply — optimistic bubble & typing dots verified!',
      triggeredAction: null,
      latencyMs,
    };
  }
}

/**
 * Connects to `/api/events` SSE for zero-reload CSS hot-swapping & instant JS module reloads.
 * @param {(status: { connected: boolean, lastEvent?: string }) => void} [onStatus]
 */
export function connectHotReloadStream(onStatus) {
  if (typeof EventSource === 'undefined') return null;
  let es = null;
  try {
    es = new EventSource('/api/events');
    es.onopen = () => {
      if (onStatus) onStatus({ connected: true });
    };
    es.onerror = () => {
      if (onStatus) onStatus({ connected: false });
    };
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'css') {
          // Zero-reload CSS hot-swap: preserves all open trays, notifications, and companion positions!
          document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
            const url = new URL(link.href, window.location.origin);
            url.searchParams.set('v', String(msg.ts || Date.now()));
            link.href = url.toString();
          });
          if (onStatus) onStatus({ connected: true, lastEvent: `Hot-swapped ${msg.file}` });
        } else if (msg.type === 'reload') {
          window.location.reload();
        }
      } catch (_) {}
    };
  } catch (_) {}
  return es;
}
