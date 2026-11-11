'use strict';

/**
 * GhostNShell 2.0 — Shell UI Feel & Iteration Demo Rig Server (`server.js`)
 *
 * Zero-dependency Node HTTP + Wi-Fi LAN + SSE Hot-Reload + Preset CRUD + Real Sprite Asset Server.
 * - Serves `public/` for both Desktop (Electron / Browser) and Mobile (LAN IP / Device Frame).
 * - Maps local `file://` sprite & 24fps strip bundles from `platform_hal.js` to HTTP `/rig-assets/...`
 *   with strict path-traversal protection so mobile phones over Wi-Fi load real animated characters.
 * - Full CRUD API for UI Motion & Feel Presets (`/api/presets`) with atomic writes, fallbacks,
 *   and structured `{ ok, data, error: { code, message } }` envelopes.
 * - SSE file watcher (`/api/events`) emitting zero-reload CSS hot-swap events (`type: "css"`)
 *   and instant module reloads (`type: "reload"`) for rapid UI iteration.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { fileURLToPath } = require('url');

const platformHal = require('../desktop/platform_hal.js');

const RIG_ROOT = __dirname;
const PUBLIC_DIR = path.join(RIG_ROOT, 'public');
const DATA_DIR = path.join(RIG_ROOT, 'data');
const SEED_PRESETS_FILE = path.join(DATA_DIR, 'ui_presets.json');
const DEFAULT_MUTABLE_PRESETS_FILE =
  process.env.SHELL_RIG_PRESETS_FILE ||
  path.join(os.tmpdir(), 'ghostnshell-shell-ui-rig', 'ui_presets.json');

const FEATURED_RIG_SHELLS = [
  { id: 'ghostshell', name: 'GhostShell', archetype: 'Mech Pilot', accent: '#14b8a6' },
  { id: 'ghostshell_ghost', name: 'Ghost (Spirit)', archetype: 'Spirit', accent: '#94a3b8' },
  { id: 'kaori', name: 'Kaori', archetype: 'Ember Mystic', accent: '#f59e0b' },
  { id: 'vesper', name: 'Vesper', archetype: 'Astral Sorceress', accent: '#a855f7' },
  { id: 'ignis', name: 'Ignis', archetype: 'Solar Spirit', accent: '#ef4444' },
  { id: 'antigravity_ta_24fps', name: 'Cyber TA (24fps)', archetype: 'Mentor', accent: '#38bdf8' },
  { id: 'antigravity_witch_24fps', name: 'Astral Witch (24fps)', archetype: 'Technomancer', accent: '#fb923c' },
  { id: 'aria', name: 'Aria', archetype: 'Muse', accent: '#6366f1' },
];

const CHARACTER_REPLIES = {
  ghostshell: [
    'Mech systems purring at zero jitter! Try sliding my Shell FPS between 8, 12, 24, and 60 FPS to feel the cadence.',
    'How does this Antigravity-style input box feel? Minimal, clean, and right where you need it.',
    'Holding position steadily while we talk — drag me to any corner to watch my chat bubble clamp cleanly!',
  ],
  ghostshell_ghost: [
    'Boo! Floating weightlessly outside the mech suit — try tossing me toward the ceiling!',
    'Tap my glass chat bubble anytime to reply, or press Esc to tuck everything away.',
  ],
  kaori: [
    'Still waters hide living embers — let us test corner clamping and spring recoil!',
    'Holding position cleanly while the talk bar is open.',
  ],
  vesper: [
    'Constellations calibrated! Hover over my speech cloud if you need extra time to read.',
    'Zero borders, liquid glass, butter-smooth transitions.',
  ],
  ignis: [
    'Solar core burning bright! Try tossing me toward the ceiling or opening the button tray!',
    'Ready whenever you are — try stacking unread notifications to watch the backoff timer!',
  ],
  antigravity_ta_24fps: [
    'Synchronization nominal at 24 frames per second. All floating panels remain inside the safe viewport.',
    'Ping received. Try typing /jump or /walk in the input bar.',
  ],
  antigravity_witch_24fps: [
    'Zero-gravity hexes locked at 24fps! Want to test how I flip in the top-right corner?',
    'Clean glass, zero borders, sub-millisecond solver.',
  ],
  luffy_24fps: [
    'Shishishi! Did someone say meat or popcorn?! Let us test every corner of this screen!',
    'Whoa, that toss felt awesome! Try dragging me up near the ceiling or opening the button tray!',
  ],
  aria: [
    'Hey there! Try switching to Mobile mode at the top and tapping the chat input to test the keyboard lift!',
    'Every transition curve on the right drawer updates live — slide the spring overshoot and feel it!',
  ],
};

const ASSET_MOUNTS = {
  legacy: platformHal.LEGACY_CHARACTERS_DIR,
  android: platformHal.ANDROID_CHARACTERS_DIR,
  v2: platformHal.V2_CHARACTERS_DIR,
  recipes: platformHal.RECIPES_ASSETS_DIR,
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const DEFAULT_PRESET_STORE = {
  activePresetId: 'butter_default',
  presets: [
    {
      id: 'butter_default',
      name: 'Butter Default',
      builtIn: true,
      updatedAt: '2026-11-02T19:10:00.000Z',
      tokens: {
        shellScale: 1.0,
        uiScale: 1.0,
        notifScale: 1.0,
        shellFps: 24,
        chatFreqSec: 12,
        enterMs: 220,
        exitMs: 150,
        morphMs: 260,
        staggerMs: 28,
        springOvershoot: 1.32,
        hoverDwellMs: 140,
        hoverModalEnabled: true,
        doNotDisturb: false,
        hideChatBubble: false,
        dragThresholdPx: 5,
        glassBlurPx: 48,
        surfaceAlpha: 0.80,
        simulatedLatencyMs: 650,
      },
    },
  ],
};

let memoryPresetFallback = JSON.parse(JSON.stringify(DEFAULT_PRESET_STORE));

function resolveLoopbackCorsOrigin(req) {
  const origin = req && req.headers ? String(req.headers.origin || '').trim() : '';
  if (!origin) return 'http://127.0.0.1:4173';
  try {
    const parsed = new URL(origin);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    ) {
      return origin;
    }
  } catch (_) {}
  return 'null';
}

function getLanIpv4Addresses() {
  const nets = os.networkInterfaces();
  const out = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net && net.family === 'IPv4' && !net.internal && net.address) {
        out.push(net.address);
      }
    }
  }
  return out;
}

function sendJson(res, statusCode, payload, req = null) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': resolveLoopbackCorsOrigin(req),
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function sendError(res, statusCode, code, message, details = null, req = null) {
  sendJson(res, statusCode, {
    ok: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  }, req);
}

function readRequestBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Payload exceeds maximum size'), { statusCode: 413, code: 'PAYLOAD_TOO_LARGE' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(Object.assign(new Error(`Invalid JSON body: ${err.message}`), { statusCode: 400, code: 'INVALID_JSON' }));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeMotionTokens(raw = {}) {
  const clampNum = (val, min, max, fallback) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  return {
    shellScale: Number(clampNum(raw.shellScale, 0.15, 2.5, 1.0).toFixed(2)),
    uiScale: Number(clampNum(raw.uiScale, 0.7, 1.5, 1.0).toFixed(2)),
    notifScale: Number(clampNum(raw.notifScale, 0.6, 1.75, 1.0).toFixed(2)),
    shellFps: Math.round(clampNum(raw.shellFps, 1, 60, 24)),
    chatFreqSec: Math.round(clampNum(raw.chatFreqSec, 0, 120, 12)),
    enterMs: Math.round(clampNum(raw.enterMs, 40, 800, 220)),
    exitMs: Math.round(clampNum(raw.exitMs, 40, 600, 150)),
    morphMs: Math.round(clampNum(raw.morphMs, 60, 900, 260)),
    staggerMs: Math.round(clampNum(raw.staggerMs, 0, 100, 28)),
    springOvershoot: Number(clampNum(raw.springOvershoot, 1.0, 2.2, 1.32).toFixed(2)),
    hoverDwellMs: Math.round(clampNum(raw.hoverDwellMs, 0, 600, 140)),
    hoverModalEnabled: raw.hoverModalEnabled === undefined ? true : Boolean(raw.hoverModalEnabled),
    doNotDisturb: raw.doNotDisturb === undefined ? false : Boolean(raw.doNotDisturb),
    hideChatBubble: raw.hideChatBubble === undefined ? false : Boolean(raw.hideChatBubble),
    dragThresholdPx: Number(clampNum(raw.dragThresholdPx, 2, 18, 5).toFixed(1)),
    glassBlurPx: Math.round(clampNum(raw.glassBlurPx, 4, 72, 48)),
    surfaceAlpha: Number(clampNum(raw.surfaceAlpha, 0.12, 0.98, 0.80).toFixed(2)),
    simulatedLatencyMs: Math.round(clampNum(raw.simulatedLatencyMs, 0, 4000, 650)),
  };
}

function loadPresetStore(targetFile = DEFAULT_MUTABLE_PRESETS_FILE) {
  for (const candidate of [targetFile, SEED_PRESETS_FILE]) {
    try {
      if (candidate && fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
        if (parsed && Array.isArray(parsed.presets) && parsed.presets.length > 0) {
          memoryPresetFallback = parsed;
          return parsed;
        }
      }
    } catch (_) {}
  }
  return JSON.parse(JSON.stringify(memoryPresetFallback));
}

function savePresetStore(store, targetFile = DEFAULT_MUTABLE_PRESETS_FILE) {
  memoryPresetFallback = JSON.parse(JSON.stringify(store));
  try {
    const parentDir = path.dirname(targetFile);
    fs.mkdirSync(parentDir, { recursive: true });
    const tmpFile = `${targetFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, targetFile);
    return { persisted: true, path: targetFile };
  } catch (err) {
    return { persisted: false, warning: err.message };
  }
}

function convertFileUrlToRigAssetPath(value) {
  if (!value) return value;
  if (typeof value === 'string') {
    if (!value.startsWith('file://')) return value;
    try {
      const absPath = path.resolve(fileURLToPath(value));
      for (const [mountKey, rootDir] of Object.entries(ASSET_MOUNTS)) {
        if (!rootDir) continue;
        const resolvedRoot = path.resolve(rootDir);
        if (absPath.toLowerCase().startsWith(resolvedRoot.toLowerCase() + path.sep) || absPath.toLowerCase() === resolvedRoot.toLowerCase()) {
          const rel = path.relative(resolvedRoot, absPath).split(path.sep).map(encodeURIComponent).join('/');
          let verSuffix = '';
          try {
            const st = fs.statSync(absPath);
            verSuffix = `?v=${Math.trunc(st.mtimeMs)}`;
          } catch (_) {}
          return `/rig-assets/${mountKey}/${rel}${verSuffix}`;
        }
      }
    } catch (_) {}
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(convertFileUrlToRigAssetPath);
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = convertFileUrlToRigAssetPath(v);
    }
    return out;
  }
  return value;
}

let cachedRigCatalog = null;
function getRigAssetCatalog() {
  if (cachedRigCatalog) return cachedRigCatalog;
  const ids = FEATURED_RIG_SHELLS.map((s) => s.id);
  const rawBundles = platformHal.resolveAllShellBundles(ids);
  const shells = {};
  for (const meta of FEATURED_RIG_SHELLS) {
    const raw = rawBundles[meta.id] || platformHal.resolveShellSpriteBundle(meta.id);
    const cleanBundle = convertFileUrlToRigAssetPath(raw);
    delete cleanBundle.source_root;
    shells[meta.id] = {
      ...meta,
      bundle: cleanBundle,
    };
  }
  const popcorn = convertFileUrlToRigAssetPath(platformHal.resolveRecipeBundle('eat_popcorn'));
  if (popcorn) delete popcorn.source_root;
  cachedRigCatalog = {
    featured: FEATURED_RIG_SHELLS,
    shells,
    eat_popcorn: popcorn,
  };
  return cachedRigCatalog;
}

function buildSimulatedReply(shellId, userMessage) {
  const trimmed = String(userMessage || '').trim();
  const lower = trimmed.toLowerCase();
  const charMeta = FEATURED_RIG_SHELLS.find((s) => s.id === shellId) || FEATURED_RIG_SHELLS[0];

  if (lower.startsWith('/jump')) {
    return { reply: `*${charMeta.name} launches into a crisp spring jump!*`, triggeredAction: 'jump' };
  }
  if (lower.startsWith('/walk')) {
    return { reply: `*${charMeta.name} stretches out and resumes patrolling the floor.*`, triggeredAction: 'walk' };
  }
  if (lower.startsWith('/climb')) {
    return { reply: `*${charMeta.name} heads for the nearest screen wall to test edge clamping!*`, triggeredAction: 'climb' };
  }
  if (lower.startsWith('/popcorn') || lower.includes('popcorn')) {
    return { reply: `*shares warm buttery popcorn while keeping zero borders intact*`, triggeredAction: 'eat_popcorn' };
  }
  if (lower.startsWith('/snooze') || lower.includes('sleep')) {
    return { reply: `*curls up peacefully — tap the Zzz pill whenever you need me back.*`, triggeredAction: 'sleep' };
  }

  const bank = CHARACTER_REPLIES[shellId] || CHARACTER_REPLIES.aria;
  const hash = Array.from(trimmed).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const picked = bank[hash % bank.length];
  return {
    reply: picked,
    triggeredAction: null,
  };
}

function serveStaticFile(res, absFilePath, req = null) {
  if (!fs.existsSync(absFilePath) || !fs.statSync(absFilePath).isFile()) {
    sendError(res, 404, 'ASSET_NOT_FOUND', 'Requested file was not found.', null, req);
    return;
  }
  const ext = path.extname(absFilePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isMedia = ext === '.png' || ext === '.gif' || ext === '.webp' || ext === '.svg';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': isMedia ? 'no-cache' : 'no-store',
    'Access-Control-Allow-Origin': resolveLoopbackCorsOrigin(req),
    'Vary': 'Origin',
  });
  fs.createReadStream(absFilePath).pipe(res);
}

function createRigServer(options = {}) {
  const sseClients = new Set();
  const watchers = [];
  const presetsFile = options.presetsFile || DEFAULT_MUTABLE_PRESETS_FILE;

  if (options.enableWatch !== false && fs.existsSync(PUBLIC_DIR)) {
    let debounceTimer = null;
    let pendingKind = 'reload';
    try {
      const watcher = fs.watch(PUBLIC_DIR, { recursive: true }, (_eventType, filename) => {
        if (!filename) return;
        const ext = path.extname(String(filename)).toLowerCase();
        if (ext === '.css' && pendingKind !== 'full') {
          pendingKind = 'css';
        } else {
          pendingKind = 'full';
        }
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          const eventPayload = JSON.stringify({
            type: pendingKind === 'css' ? 'css' : 'reload',
            file: String(filename).replace(/\\/g, '/'),
            ts: Date.now(),
          });
          pendingKind = 'reload';
          for (const client of sseClients) {
            try {
              client.write(`data: ${eventPayload}\n\n`);
            } catch (_) {
              sseClients.delete(client);
            }
          }
        }, 45);
      });
      watchers.push(watcher);
    } catch (_) {}
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': resolveLoopbackCorsOrigin(req),
          'Vary': 'Origin',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        });
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = parsedUrl.pathname;

      if (pathname === '/api/health' && req.method === 'GET') {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : Number(options.port || 4173);
        const lanIps = getLanIpv4Addresses();
        sendJson(res, 200, {
          ok: true,
          data: {
            service: 'ghostnshell-shell-ui-rig',
            version: '2.0.0',
            port,
            desktopUrl: `http://127.0.0.1:${port}`,
            lanUrls: lanIps.map((ip) => `http://${ip}:${port}`),
            sseClients: sseClients.size,
          },
        }, req);
        return;
      }

      if (pathname === '/api/events' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': resolveLoopbackCorsOrigin(req),
          'Vary': 'Origin',
        });
        res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (pathname === '/api/assets' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          data: getRigAssetCatalog(),
        }, req);
        return;
      }

      if (pathname === '/api/presets' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          data: loadPresetStore(presetsFile),
        }, req);
        return;
      }

      if (pathname === '/api/presets/activate' && req.method === 'POST') {
        const body = await readRequestBody(req);
        const targetId = String(body.id || '').trim();
        const store = loadPresetStore(presetsFile);
        const found = store.presets.find((p) => p.id === targetId);
        if (!found) {
          sendError(res, 404, 'PRESET_NOT_FOUND', `Preset '${targetId}' does not exist.`, null, req);
          return;
        }
        store.activePresetId = found.id;
        const persistence = savePresetStore(store, presetsFile);
        sendJson(res, 200, { ok: true, data: { activePresetId: found.id, preset: found, persistence } }, req);
        return;
      }

      if (pathname === '/api/presets' && req.method === 'POST') {
        const body = await readRequestBody(req);
        const name = String(body.name || '').trim();
        if (!name || name.length > 48) {
          sendError(res, 400, 'VALIDATION_ERROR', 'Preset name must be between 1 and 48 characters.', null, req);
          return;
        }
        const store = loadPresetStore(presetsFile);
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'custom';
        const id = `${slug}_${Date.now().toString(36)}`;
        const created = {
          id,
          name,
          builtIn: false,
          updatedAt: new Date().toISOString(),
          tokens: sanitizeMotionTokens(body.tokens || {}),
        };
        store.presets.push(created);
        store.activePresetId = created.id;
        const persistence = savePresetStore(store, presetsFile);
        sendJson(res, 201, { ok: true, data: { preset: created, store, persistence } }, req);
        return;
      }

      if (pathname.startsWith('/api/presets/') && (req.method === 'PUT' || req.method === 'DELETE')) {
        const presetId = decodeURIComponent(pathname.slice('/api/presets/'.length)).trim();
        const store = loadPresetStore(presetsFile);
        const idx = store.presets.findIndex((p) => p.id === presetId);
        if (idx === -1) {
          sendError(res, 404, 'PRESET_NOT_FOUND', `Preset '${presetId}' was not found.`, null, req);
          return;
        }

        if (req.method === 'PUT') {
          const body = await readRequestBody(req);
          const current = store.presets[idx];
          const nextName = body.name !== undefined ? String(body.name).trim() : current.name;
          if (!nextName || nextName.length > 48) {
            sendError(res, 400, 'VALIDATION_ERROR', 'Preset name must be between 1 and 48 characters.', null, req);
            return;
          }
          const updated = {
            ...current,
            name: nextName,
            updatedAt: new Date().toISOString(),
            tokens: sanitizeMotionTokens({ ...current.tokens, ...(body.tokens || {}) }),
          };
          store.presets[idx] = updated;
          const persistence = savePresetStore(store, presetsFile);
          sendJson(res, 200, { ok: true, data: { preset: updated, store, persistence } }, req);
          return;
        }

        if (store.presets[idx].builtIn) {
          sendError(res, 409, 'BUILTIN_PROTECTED', 'Built-in reference presets cannot be deleted.', null, req);
          return;
        }
        const [removed] = store.presets.splice(idx, 1);
        if (store.activePresetId === removed.id) {
          store.activePresetId = store.presets[0]?.id || 'butter_default';
        }
        const persistence = savePresetStore(store, presetsFile);
        sendJson(res, 200, { ok: true, data: { deletedId: removed.id, store, persistence } }, req);
        return;
      }

      if (pathname === '/api/chat' && req.method === 'POST') {
        const body = await readRequestBody(req);
        const shellId = String(body.shellId || 'ghostshell').trim();
        const message = String(body.message || '').trim();
        if (!message) {
          sendError(res, 400, 'EMPTY_MESSAGE', 'Chat message cannot be empty.', null, req);
          return;
        }
        const latencyMs = Math.max(0, Math.min(4000, Number(body.latencyMs ?? 500) || 0));
        if (latencyMs > 0) {
          await new Promise((r) => setTimeout(r, latencyMs));
        }
        const simulated = buildSimulatedReply(shellId, message);
        sendJson(res, 200, {
          ok: true,
          data: {
            shellId,
            reply: simulated.reply,
            triggeredAction: simulated.triggeredAction,
            latencyMs,
            ts: new Date().toISOString(),
          },
        }, req);
        return;
      }

      if (pathname.startsWith('/rig-assets/') && req.method === 'GET') {
        const parts = pathname.slice('/rig-assets/'.length).split('/').filter(Boolean);
        const mountKey = parts.shift();
        const mountRoot = mountKey ? ASSET_MOUNTS[mountKey] : null;
        if (!mountRoot || parts.length === 0) {
          sendError(res, 404, 'MOUNT_NOT_FOUND', 'Unknown sprite asset mount.', null, req);
          return;
        }
        const decodedRel = parts.map((p) => decodeURIComponent(p)).join(path.sep);
        const resolvedRoot = path.resolve(mountRoot);
        const candidate = path.resolve(resolvedRoot, decodedRel);
        if (!candidate.toLowerCase().startsWith(resolvedRoot.toLowerCase() + path.sep)) {
          sendError(res, 403, 'FORBIDDEN_PATH', 'Path traversal outside asset root is prohibited.', null, req);
          return;
        }
        serveStaticFile(res, candidate, req);
        return;
      }

      // Serve static files from `public/`
      const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const resolvedPublic = path.resolve(PUBLIC_DIR);
      const targetStatic = path.resolve(resolvedPublic, cleanRel);
      if (!targetStatic.toLowerCase().startsWith(resolvedPublic.toLowerCase() + path.sep) && targetStatic.toLowerCase() !== resolvedPublic.toLowerCase()) {
        sendError(res, 403, 'FORBIDDEN_PATH', 'Access denied.', null, req);
        return;
      }
      serveStaticFile(res, targetStatic, req);
    } catch (err) {
      sendError(
        res,
        err.statusCode || 500,
        err.code || 'INTERNAL_SERVER_ERROR',
        err.message || 'Unexpected rig server error.',
        null,
        req
      );
    }
  });

  server.closeRig = () => new Promise((resolve) => {
    for (const w of watchers) {
      try { w.close(); } catch (_) {}
    }
    for (const c of sseClients) {
      try { c.end(); } catch (_) {}
    }
    sseClients.clear();
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    server.close(() => resolve());
  });

  return server;
}

if (require.main === module) {
  const port = Number(process.env.SHELL_RIG_PORT || 4173);
  const host = process.env.SHELL_RIG_HOST || '127.0.0.1';
  const srv = createRigServer({ port });
  srv.listen(port, host, () => {
    const lanIps = getLanIpv4Addresses();
    console.log('============================================================');
    console.log('  GhostNShell 2.0 — Shell UI Feel & Iteration Demo Rig');
    console.log('============================================================');
    console.log(`  Desktop URL : http://127.0.0.1:${port}`);
    if (lanIps.length > 0) {
      for (const ip of lanIps) {
        console.log(`  Mobile LAN  : http://${ip}:${port}  (open on phone Wi-Fi)`);
      }
    }
    console.log('  Hot-Reload  : Active (CSS zero-reload + JS instant sync)');
    console.log('============================================================');
  });
}

module.exports = {
  FEATURED_RIG_SHELLS,
  createRigServer,
  sanitizeMotionTokens,
};
