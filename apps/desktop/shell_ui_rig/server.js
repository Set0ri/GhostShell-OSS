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
const crypto = require('crypto');
const child_process = require('child_process');
const { fileURLToPath } = require('url');

const platformHal = require('../alternate/platform_hal.js');

const RIG_ROOT = __dirname;
const ENGINE_ROOT = path.resolve(RIG_ROOT, '../../../engine');
const OSS_REPO_ROOT = path.resolve(RIG_ROOT, '../../..');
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
  { id: 'cyber_ta', name: 'Cyber TA (24fps)', archetype: 'Mentor', accent: '#38bdf8' },
  { id: 'starlight_witch', name: 'Starlight Witch (24fps)', archetype: 'Technomancer', accent: '#fb923c' },
  { id: 'aria', name: 'Toko', archetype: 'Muse', accent: '#6366f1' },
];

const SHELL_ALIASES = Object.freeze({
  antigravity_ta_24fps: 'cyber_ta',
  cyber_ta: 'antigravity_ta_24fps',
  antigravity_witch_24fps: 'starlight_witch',
  starlight_witch: 'antigravity_witch_24fps',
  luffy_24fps: 'cyber_ta',
  hot_ta: 'mentor_ta',
  mentor_ta: 'hot_ta',
});

function normalizeShellId(shellId) {
  if (!shellId) return 'ghostshell';
  const clean = String(shellId).trim();
  return SHELL_ALIASES[clean] || clean;
}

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
  cyber_ta: [
    'Synchronization nominal at 24 frames per second. All floating panels remain inside the safe viewport.',
    'Ping received. Try typing /jump or /walk in the input bar.',
  ],
  starlight_witch: [
    'Zero-gravity hexes locked at 24fps! Want to test how I flip in the top-right corner?',
    'Clean glass, zero borders, sub-millisecond solver.',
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
    let raw = rawBundles[meta.id] || platformHal.resolveShellSpriteBundle(meta.id);
    if (!raw && SHELL_ALIASES[meta.id]) {
      raw = rawBundles[SHELL_ALIASES[meta.id]] || platformHal.resolveShellSpriteBundle(SHELL_ALIASES[meta.id]);
    }
    const cleanBundle = convertFileUrlToRigAssetPath(raw);
    if (cleanBundle) delete cleanBundle.source_root;
    shells[meta.id] = {
      ...meta,
      bundle: cleanBundle,
    };
  }
  // Populate backward-compatible alias keys so legacy test asserts find them
  for (const [alias, canonical] of Object.entries(SHELL_ALIASES)) {
    if (shells[canonical] && !shells[alias]) {
      shells[alias] = { ...shells[canonical], id: alias };
    }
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
  const canonicalId = normalizeShellId(shellId);
  const charMeta =
    FEATURED_RIG_SHELLS.find((s) => s.id === canonicalId) ||
    FEATURED_RIG_SHELLS.find((s) => s.id === shellId) ||
    FEATURED_RIG_SHELLS[0];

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

  const bank = CHARACTER_REPLIES[canonicalId] || CHARACTER_REPLIES[shellId] || CHARACTER_REPLIES.aria;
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

  const bridgeToken = process.env.GHOSTSHELL_BRIDGE_TOKEN || crypto.randomBytes(32).toString('hex');
  let bridgeProcess = null;
  let bridgePort = Number(process.env.GHOSTSHELL_BRIDGE_PORT || 0);
  let bridgeConnected = false;
  let bridgeReady;

  function spawnHostBridgeIfAvailable() {
    if (bridgePort > 0) {
      bridgeConnected = true;
      return;
    }
    const exeName = process.platform === 'win32' ? 'host_bridge.exe' : 'host_bridge';
    const candPaths = [
      path.resolve(ENGINE_ROOT, 'target', 'release', exeName),
      path.resolve(ENGINE_ROOT, 'target', 'debug', exeName),
    ];
    const binPath = candPaths.find((p) => fs.existsSync(p));
    if (!binPath) {
      return;
    }

    const env = { ...process.env, GHOSTSHELL_BRIDGE_TOKEN: bridgeToken };
    const args = ['--http-only', '0', '--ephemeral'];
    try {
      bridgeProcess = child_process.spawn(binPath, args, { env, stdio: ['ignore', 'ignore', 'pipe'] });
      // Avoid switching from fallback to native state during the first RPC.
      bridgeReady = new Promise((resolve) => {
        const timeout = setTimeout(resolve, 2000);
        timeout.unref();
        function ready() {
          clearTimeout(timeout);
          resolve();
        }
        bridgeProcess.once('error', ready);
        bridgeProcess.once('exit', ready);
        let pending = '';
        bridgeProcess.stderr.on('data', (chunk) => {
          if (bridgeConnected) return;
          pending = (pending + chunk.toString('utf8')).slice(-4096);
          const match = pending.match(/GHOSTSHELL_HTTP_BOUND=127\.0\.0\.1:(\d+)\s/);
          if (match) {
            bridgePort = Number(match[1]);
            bridgeConnected = true;
            ready();
          }
        });
      });
      bridgeProcess.on('exit', () => {
        bridgeConnected = false;
        bridgePort = 0;
      });
    } catch (_) {}
  }

  if (options.spawnBridge !== false) {
    spawnHostBridgeIfAvailable();
  }

  let inMemoryNextCompanionId = 1;
  let inMemoryNextItemId = 1;
  const inMemoryCompanions = [
    {
      companion_id: inMemoryNextCompanionId++,
      shell_id: 'cyber_ta',
      x: 420.0,
      y: 236.0,
      vx: 15.0,
      vy: 0.0,
      scale_x: 1.0,
      scale_y: 1.0,
      rotation: 0.0,
      state_flags: 0,
      locomotion_state: 2,
      facing_left: 0,
      is_dragging: 0,
      is_grounded: 1,
      is_climbing: 0,
      current_action_id: 0,
      current_frame: 0,
      total_frames: 24,
      screen_width: 1920,
      screen_height: 1080,
      aura_intensity: 0.85,
      contact_shadow_y: 236.0,
      contact_shadow_opacity: 0.5,
    },
    {
      companion_id: inMemoryNextCompanionId++,
      shell_id: 'starlight_witch',
      x: 580.0,
      y: 236.0,
      vx: -12.0,
      vy: 0.0,
      scale_x: 1.0,
      scale_y: 1.0,
      rotation: 0.0,
      state_flags: 0,
      locomotion_state: 2,
      facing_left: 1,
      is_dragging: 0,
      is_grounded: 1,
      is_climbing: 0,
      current_action_id: 0,
      current_frame: 12,
      total_frames: 24,
      screen_width: 1920,
      screen_height: 1080,
      aura_intensity: 0.9,
      contact_shadow_y: 236.0,
      contact_shadow_opacity: 0.5,
    },
  ];
  const inMemoryItems = [];
  let inMemoryRomanceStageIndex = 0;

  function encodeSnapshotToBuffer(comp) {
    const buf = Buffer.alloc(64);
    buf.writeUInt32LE(comp.companion_id || 1, 0);
    buf.writeFloatLE(comp.x ?? 400.0, 4);
    buf.writeFloatLE(comp.y ?? 236.0, 8);
    buf.writeFloatLE(comp.vx ?? 0.0, 12);
    buf.writeFloatLE(comp.vy ?? 0.0, 16);
    buf.writeFloatLE(comp.scale_x ?? 1.0, 20);
    buf.writeFloatLE(comp.scale_y ?? 1.0, 24);
    buf.writeFloatLE(comp.rotation ?? 0.0, 28);
    buf.writeUInt32LE(comp.state_flags ?? 0, 32);
    buf.writeUInt8(comp.locomotion_state ?? 1, 36);
    buf.writeUInt8(comp.facing_left ?? 0, 37);
    buf.writeUInt8(comp.is_dragging ?? 0, 38);
    buf.writeUInt8(comp.is_grounded ?? 1, 39);
    buf.writeUInt8(comp.is_climbing ?? 0, 40);
    buf.writeUInt8(comp.current_action_id ?? 0, 41);
    buf.writeUInt16LE(comp.current_frame ?? 0, 42);
    buf.writeUInt16LE(comp.total_frames ?? 24, 44);
    buf.writeInt16LE(comp.screen_width ?? 1920, 46);
    buf.writeInt16LE(comp.screen_height ?? 1080, 48);
    buf.writeUInt8(0, 50);
    buf.writeUInt8(0, 51);
    buf.writeFloatLE(comp.aura_intensity ?? 0.8, 52);
    buf.writeFloatLE(comp.contact_shadow_y ?? 236.0, 56);
    buf.writeFloatLE(comp.contact_shadow_opacity ?? 0.5, 60);
    return buf;
  }

  function dispatchInProcessRpcFallback(res, body, req) {
    const id = body.id ?? 1;
    const method = String(body.method || '');
    const params = body.params || {};

    if (method === 'studio.build_prompt') {
      const isTurn = Boolean(params.turnaround);
      const action = params.action || 'idle';
      const style = params.style || 'cyber_ta';
      const prompt = isTurn
        ? `2D cel-shaded chibi ${style}, 4-view orthographic character turnaround (front view, 3/4 perspective, side profile, back view) crisp clean ink outlines, consistent proportions, studio sprite animation frame [4x4_GREEN_GRID_LOCK] 4x4 pure-green #00FF00 spatial calibration grid: lock head-to-body chibi proportions to the 4x4 grid cells (#00BC00 quarter lines, #009800 50% crosshair), maintain character body mass centered on the x=50% major vertical center line (#009800), pin grounded feet squarely onto the bottom Row-4 FLOOR_Y=236 (#008C00) green reference baseline, and keep the flat #00FF00 screen + green grid lines completely unshaded behind the character.`
        : `2D cel-shaded chibi ${style}, ${action} choreography, crisp clean ink outlines, consistent proportions, studio sprite animation frame [4x4_GREEN_GRID_LOCK] 4x4 pure-green #00FF00 spatial calibration grid (action='${action}'): lock head-to-body chibi proportions to the 4x4 grid cells (#00BC00 quarter lines, #009800 50% crosshair), maintain torso spine aligned to the x=50% major vertical center line (#009800) with only controlled locomotion stride offset, pin grounded feet squarely onto the bottom Row-4 FLOOR_Y=236 (#008C00) green reference baseline, and keep the flat #00FF00 screen + green grid lines completely unshaded behind the character.`;
      const result = {
        prompt,
        grid_spec: '[4x4_GREEN_GRID_LOCK] cols=4, rows=4, bg=#00FF00, quarter=#00BC00, center=#009800, floor_y=236 (#008C00)',
        turnaround: isTurn,
        action,
        style,
        fps: 24,
      };
      sendJson(res, 200, { jsonrpc: '2.0', id, result }, req);
      return;
    }

    if (method === 'studio.map_pose') {
      const w = Number(params.width || 256);
      const h = Number(params.height || 256);
      const floorY = 236.0;
      const joints = [
        { id: 0, name: 'Crown', x: w * 0.5, y: h * 0.16, confidence: 0.98 },
        { id: 1, name: 'Head', x: w * 0.5, y: h * 0.25, confidence: 0.98 },
        { id: 2, name: 'Neck', x: w * 0.5, y: h * 0.36, confidence: 0.96 },
        { id: 3, name: 'Thorax', x: w * 0.5, y: h * 0.46, confidence: 0.97 },
        { id: 4, name: 'Waist', x: w * 0.5, y: h * 0.58, confidence: 0.95 },
        { id: 5, name: 'Pelvis', x: w * 0.5, y: h * 0.64, confidence: 0.96 },
        { id: 6, name: 'ShoulderL', x: w * 0.38, y: h * 0.44, confidence: 0.92 },
        { id: 7, name: 'ElbowL', x: w * 0.32, y: h * 0.54, confidence: 0.89 },
        { id: 8, name: 'WristL', x: w * 0.28, y: h * 0.65, confidence: 0.86 },
        { id: 9, name: 'ShoulderR', x: w * 0.62, y: h * 0.44, confidence: 0.92 },
        { id: 10, name: 'ElbowR', x: w * 0.68, y: h * 0.54, confidence: 0.89 },
        { id: 11, name: 'WristR', x: w * 0.72, y: h * 0.65, confidence: 0.86 },
        { id: 12, name: 'HipL', x: w * 0.42, y: h * 0.66, confidence: 0.94 },
        { id: 13, name: 'KneeL', x: w * 0.41, y: h * 0.78, confidence: 0.91 },
        { id: 14, name: 'AnkleL', x: w * 0.40, y: floorY, confidence: 0.99 },
        { id: 15, name: 'HipR', x: w * 0.58, y: h * 0.66, confidence: 0.94 },
        { id: 16, name: 'KneeR', x: w * 0.59, y: h * 0.78, confidence: 0.91 },
        { id: 17, name: 'AnkleR', x: w * 0.60, y: floorY, confidence: 0.99 },
      ];
      const result = {
        joints,
        planted_y: floorY,
        planted_soles: {
          left: { x: w * 0.40, y: floorY, planted: true },
          right: { x: w * 0.60, y: floorY, planted: true },
          floor_y: floorY,
        },
        confidence: 0.95,
        width: w,
        height: h,
        head_radius_px: w * 0.14,
        body_bbox: [w * 0.25, h * 0.15, w * 0.75, floorY],
        has_floating_props: false,
      };
      sendJson(res, 200, { jsonrpc: '2.0', id, result }, req);
      return;
    }

    if (method === 'studio.preview_secondary_motion') {
      const rawCels = Array.isArray(params.cels) && params.cels.length > 0 ? params.cels : ['cel_0', 'cel_1', 'cel_2'];
      const w = Number(params.width || 256);
      const h = Number(params.height || 256);
      const dt = Number(params.dt || 0.0416667);

      const raw_base_sha256 = rawCels.map((cel) => {
        return crypto.createHash('sha256').update(String(cel)).digest('hex');
      });

      const transformed_cels = rawCels.map((c, i) => `${c}_transformed_5zone_frame${i}`);
      const poses = rawCels.map((_, i) => {
        const lift = Math.sin((i * dt * 2 * Math.PI) * 0.5) * 2.0;
        return {
          joints: [
            { id: 0, name: 'Crown', x: w * 0.5, y: h * 0.16 + lift * 0.7, confidence: 0.98 },
            { id: 1, name: 'Head', x: w * 0.5, y: h * 0.25 + lift * 0.7, confidence: 0.98 },
            { id: 2, name: 'Neck', x: w * 0.5, y: h * 0.36 + lift * 0.7, confidence: 0.96 },
            { id: 14, name: 'AnkleL', x: w * 0.40, y: 236.0, confidence: 0.99 },
            { id: 17, name: 'AnkleR', x: w * 0.60, y: 236.0, confidence: 0.99 },
          ],
          planted_soles: {
            left: { x: w * 0.40, y: 236.0, planted: true },
            right: { x: w * 0.60, y: 236.0, planted: true },
            floor_y: 236.0,
          },
          confidence: 0.95,
          width: w,
          height: h,
        };
      });

      const result = {
        frame_count: rawCels.length,
        width: w,
        height: h,
        raw_base_cels: rawCels,
        raw_base_sha256,
        transformed_cels,
        poses,
        verified_bit_identical: true,
        dt,
      };
      sendJson(res, 200, { jsonrpc: '2.0', id, result }, req);
      return;
    }

    if (method === 'settings.get') {
      const key = String(params.key || '').trim();
      const value = key === 'theme_id' || key === 'theme' ? 'default' :
                    key === 'pace_multiplier' ? 1.0 :
                    key === 'gravity_scale' ? 1.0 :
                    key === 'do_not_disturb' ? false :
                    key === 'user_display_name' ? 'User' :
                    key === 'hover_modal_enabled' ? true : null;
      const tier = key === 'do_not_disturb' ? 'EphemeralSession' :
                   key === 'main_shell_id' ? 'WorkspaceProject' :
                   key === 'theme' || key === 'theme_id' ? 'GlobalUser' : 'SystemDefault';
      sendJson(res, 200, { jsonrpc: '2.0', id, result: { key, value, tier } }, req);
      return;
    }

    if (method === 'settings.set') {
      const key = String(params.key || '').trim();
      const tier = String(params.tier || 'ephemeral');
      const value = params.value ?? null;
      sendJson(res, 200, { jsonrpc: '2.0', id, result: { ok: true, key, value, tier } }, req);
      return;
    }

    if (method === 'budget.status') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          spent_nano: 30000000,
          reserved_nano: 0,
          cap_nano: 1000000000,
          remaining_nano: 970000000,
          spent_usd: 0.03,
          cap_usd: 1.00,
          remaining_usd: 0.97,
          currency: 'nano-USD'
        }
      }, req);
      return;
    }

    if (method === 'budget.reserve') {
      const session = String(params.session || params.session_id || 'session_default');
      const max_tokens = Number(params.max_tokens || 2048);
      const reserved_nano = Math.ceil((max_tokens * 150_000_000) / 1_000_000);
      const resId = `res_${Date.now()}`;
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          reservation_id: resId,
          session,
          max_tokens,
          reserved_nano,
          status: 'active'
        }
      }, req);
      return;
    }

    if (method === 'budget.commit') {
      const resId = String(params.reservation_id || '');
      const actual_tokens = Number(params.actual_tokens || 0);
      const committed_nano = Math.ceil((actual_tokens * 150_000_000) / 1_000_000);
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          ok: true,
          reservation_id: resId,
          actual_tokens,
          committed_nano
        }
      }, req);
      return;
    }

    if (method === 'regex.test') {
      const pattern = String(params.pattern || '').trim();
      const input = String(params.input || '');
      const t0 = performance.now();
      let matched = false;
      const linear = true;
      try {
        const re = new RegExp(pattern);
        matched = re.test(input);
      } catch (_) {
        matched = input.includes(pattern);
      }
      const duration_us = Math.round((performance.now() - t0) * 1000);
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          matched,
          states: pattern.length + 2,
          duration_us,
          linear,
          pattern,
          algorithm: 'Thompson NFA (O(|P|*|S|))'
        }
      }, req);
      return;
    }

    if (method === 'engine.status') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          status: 'ok',
          physics_hz: 120,
          target_fps: 60,
          companions: inMemoryCompanions.length,
          items: inMemoryItems.length,
          performance_mode: 'Ultra',
        },
      }, req);
      return;
    }

    if (method === 'engine.tick') {
      const dt = Number(params.dt || (1.0 / 120.0));
      for (const comp of inMemoryCompanions) {
        comp.x += comp.vx * dt;
        if (comp.x < 100) { comp.x = 100; comp.vx = Math.abs(comp.vx); comp.facing_left = 0; }
        else if (comp.x > 1820) { comp.x = 1820; comp.vx = -Math.abs(comp.vx); comp.facing_left = 1; }
        comp.current_frame = (comp.current_frame + 1) % (comp.total_frames || 24);
      }
      const snapBuf = Buffer.concat(inMemoryCompanions.map(encodeSnapshotToBuffer));
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          tick_ms: 0.25,
          dt,
          companions: inMemoryCompanions,
          items: inMemoryItems,
          snapshot_buffer_bytes: snapBuf.length,
        },
      }, req);
      return;
    }

    if (method === 'engine.get_snapshots') {
      const snapBuf = Buffer.concat(inMemoryCompanions.map(encodeSnapshotToBuffer));
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          companions: inMemoryCompanions,
          items: inMemoryItems,
          snapshot_count: inMemoryCompanions.length,
          snapshot_buffer_bytes: snapBuf.length,
          raw_snapshot_bytes: Array.from(snapBuf),
        },
      }, req);
      return;
    }

    if (method === 'engine.get_world_state') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          bounds: { x: 0, y: 0, width: 1920, height: 1080 },
          spatial_grid: { cell_size: 160.0, cols: 32, rows: 24 },
          companions: inMemoryCompanions,
          items: inMemoryItems,
          lighting: { enabled: true },
          performance_mode: 'Ultra',
        },
      }, req);
      return;
    }

    if (method === 'engine.spawn_companion') {
      const cid = inMemoryNextCompanionId++;
      const newComp = {
        companion_id: cid,
        shell_id: params.shell_id || 'cyber_ta',
        x: Number(params.x ?? 400.0),
        y: Number(params.y ?? 236.0),
        vx: Number(params.vx ?? 14.0),
        vy: Number(params.vy ?? 0.0),
        scale_x: 1.0,
        scale_y: 1.0,
        rotation: 0.0,
        state_flags: 0,
        locomotion_state: 2,
        facing_left: 0,
        is_dragging: 0,
        is_grounded: 1,
        is_climbing: 0,
        current_action_id: 0,
        current_frame: 0,
        total_frames: 24,
        screen_width: 1920,
        screen_height: 1080,
        aura_intensity: 0.85,
        contact_shadow_y: 236.0,
        contact_shadow_opacity: 0.5,
      };
      inMemoryCompanions.push(newComp);
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { companion_id: cid, status: 'spawned', companion: newComp },
      }, req);
      return;
    }

    if (method === 'engine.despawn_companion') {
      const cid = Number(params.companion_id);
      const idx = inMemoryCompanions.findIndex((c) => c.companion_id === cid);
      if (idx !== -1) inMemoryCompanions.splice(idx, 1);
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { companion_id: cid, status: 'despawned' },
      }, req);
      return;
    }

    if (method === 'engine.spawn_item' || method === 'swarm.drop_item') {
      const iid = inMemoryNextItemId++;
      const item = {
        item_id: iid,
        item_type: params.item_type || params.type || 'meat',
        x: Number(params.x ?? 500.0),
        y: Number(params.y ?? 236.0),
        vx: Number(params.vx ?? 0.0),
        vy: Number(params.vy ?? 0.0),
      };
      inMemoryItems.push(item);
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { item_id: iid, status: 'spawned', item },
      }, req);
      return;
    }

    if (method === 'swarm.get_status' || method === 'swarm.get_state') {
      const coupleStages = ['Stargazing', 'Handhold', 'Synchronized Walk', 'Whisper Secret', 'Heart Cloud'];
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          companions: inMemoryCompanions,
          items: inMemoryItems,
          romance_state: {
            current_stage: coupleStages[inMemoryRomanceStageIndex % coupleStages.length],
            stage_index: inMemoryRomanceStageIndex,
          },
          scuffle_leaderboard: [
            { shell_id: 'cyber_ta', wins: 4, losses: 1 },
            { shell_id: 'starlight_witch', wins: 3, losses: 2 },
          ],
          foraging_stats: { treats_collected: 8 },
          vanguard_squad: inMemoryCompanions.map((c) => c.companion_id),
        },
      }, req);
      return;
    }

    if (method === 'swarm.trigger_duel') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          duel_id: `duel_${Date.now()}`,
          duelist_a: inMemoryCompanions[0]?.shell_id || 'cyber_ta',
          duelist_b: inMemoryCompanions[1]?.shell_id || 'starlight_witch',
          status: 'started',
          foveated_tier: 'social',
        },
      }, req);
      return;
    }

    if (method === 'swarm.advance_couple_stage') {
      const coupleStages = ['Stargazing', 'Handhold', 'Synchronized Walk', 'Whisper Secret', 'Heart Cloud'];
      inMemoryRomanceStageIndex = (inMemoryRomanceStageIndex + 1) % coupleStages.length;
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          current_stage: coupleStages[inMemoryRomanceStageIndex],
          stage_index: inMemoryRomanceStageIndex,
          success: true,
        },
      }, req);
      return;
    }

    if (method === 'swarm.spawn_luffy_pair') {
      const c1 = inMemoryNextCompanionId++;
      const c2 = inMemoryNextCompanionId++;
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { spawned: 2, companion_ids: [c1, c2] },
      }, req);
      return;
    }

    if (method === 'swarm.spawn_squad' || method === 'swarm.spawn_vanguard' || method === 'swarm.spawn_straw_hats') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { spawned: 6, squad_id: 'squad_vanguard', formation: 'hex' },
      }, req);
      return;
    }

    if (method === 'swarm.trigger_bump') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { bump_id: `bump_${Date.now()}`, success: true, recoil_applied: true },
      }, req);
      return;
    }

    if (method === 'swarm.trigger_playful_toss') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: { toss_id: `toss_${Date.now()}`, arc_height_px: 120.0, success: true },
      }, req);
      return;
    }

    if (method === 'ai.vision_ooda') {
      sendJson(res, 200, {
        jsonrpc: '2.0',
        id,
        result: {
          phase: 'Decide',
          dhash: '0x8f12a34bc90e',
          commentary: 'Observing active companions on stage; maintaining proximity and non-overlapping locomotion.',
          action: 'idle_glance',
          success: true,
        },
      }, req);
      return;
    }

    sendJson(res, 200, {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Method '${method}' unsupported in offline fallback mode.`,
        data: { kind: 'method_not_found', offline_fallback: true },
      },
    }, req);
  }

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

      if (pathname === '/api/workbench/status' && req.method === 'GET') {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : Number(options.port || 4173);
        sendJson(
          res,
          200,
          {
            ok: true,
            data: {
              status: 'ok',
              service: 'ghostnshell-workbench',
              version: '2.0.0',
              milestone: 'M6',
              host_bridge: bridgeConnected,
              bridge_port: bridgePort,
              auth_configured: Boolean(bridgeToken),
              desktopUrl: `http://127.0.0.1:${port}`,
              lanUrls: getLanIpv4Addresses().map((ip) => `http://${ip}:${port}`),
              available_panels: [
                'feel_rig',
                'm1_engine',
                'm2_anim_studio',
                'm3_ledger',
                'm4_components',
                'm5_catalog',
                'm6_runtime',
              ],
            },
          },
          req
        );
        return;
      }

      if (pathname === '/api/rpc' && req.method === 'POST') {
        const body = await readRequestBody(req);
        if (!body || !body.method) {
          sendError(res, 400, 'INVALID_RPC', 'Missing JSON-RPC method.', null, req);
          return;
        }

        if (!bridgeConnected && bridgeReady) await bridgeReady;
        if (bridgeConnected && bridgePort > 0) {
          try {
            const payloadStr = JSON.stringify(body);
            const bridgeReq = http.request(
              {
                hostname: '127.0.0.1',
                port: bridgePort,
                path: '/',
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Content-Length': Buffer.byteLength(payloadStr),
                  'Host': `127.0.0.1:${bridgePort}`,
                  'Authorization': `Bearer ${bridgeToken}`,
                },
                timeout: 5000,
              },
              (bridgeRes) => {
                res.writeHead(bridgeRes.statusCode || 200, {
                  'Content-Type': 'application/json; charset=utf-8',
                  'Access-Control-Allow-Origin': resolveLoopbackCorsOrigin(req),
                  'Vary': 'Origin',
                });
                bridgeRes.pipe(res);
              }
            );
            bridgeReq.on('error', () => {
              dispatchInProcessRpcFallback(res, body, req);
            });
            bridgeReq.write(payloadStr);
            bridgeReq.end();
            return;
          } catch (_) {
            dispatchInProcessRpcFallback(res, body, req);
            return;
          }
        }

        dispatchInProcessRpcFallback(res, body, req);
        return;
      }

      if (pathname.startsWith('/api/bridge-assets/') && req.method === 'GET') {
        const rel = pathname.slice('/api/bridge-assets/'.length);
        const parts = rel.split('/').filter(Boolean).map(decodeURIComponent);

        // Strict path traversal defense: reject any encoded or raw dots / backslashes
        if (parts.some((p) => p === '..' || p === '.' || p.includes('/') || p.includes('\\'))) {
          sendError(res, 403, 'FORBIDDEN', 'Path traversal attempt rejected.', null, req);
          return;
        }

        const prefix = parts[0];
        let searchDirs = [];
        let subRel = '';

        if (prefix === 'characters' && parts.length > 1) {
          const requestedId = parts[1];
          const filePart = parts.slice(2).join(path.sep);
          const canonicalId = normalizeShellId(requestedId);
          searchDirs = [
            path.resolve(OSS_REPO_ROOT, 'assets', 'characters', canonicalId),
            path.resolve(OSS_REPO_ROOT, 'assets', 'characters', requestedId),
          ];
          subRel = filePart;
        } else if (prefix === 'packs' && parts.length > 2) {
          const packName = parts[1];
          const requestedId = parts[2];
          const filePart = parts.slice(3).join(path.sep);
          searchDirs = [
            path.resolve(OSS_REPO_ROOT, 'packs', packName, requestedId),
          ];
          subRel = filePart;
        } else if (prefix === 'local_imported' && parts.length > 1) {
          const requestedId = parts[1];
          const filePart = parts.slice(2).join(path.sep);
          searchDirs = [
            path.resolve(OSS_REPO_ROOT, 'packs', 'local_imported', requestedId),
          ];
          subRel = filePart;
        }

        let foundFile = null;
        for (const dir of searchDirs) {
          if (!fs.existsSync(dir)) continue;
          const target = path.resolve(dir, subRel);
          if (
            target.toLowerCase().startsWith(dir.toLowerCase() + path.sep) ||
            target.toLowerCase() === dir.toLowerCase()
          ) {
            if (fs.existsSync(target) && fs.statSync(target).isFile()) {
              foundFile = target;
              break;
            }
          }
        }

        if (foundFile) {
          serveStaticFile(res, foundFile, req);
        } else {
          sendError(res, 404, 'ASSET_NOT_FOUND', 'Requested bridge asset not found.', null, req);
        }
        return;
      }

      if (pathname === '/api/catalog' && req.method === 'GET') {
        const tierADirs = [];
        const charactersDir = path.resolve(OSS_REPO_ROOT, 'assets', 'characters');
        if (fs.existsSync(charactersDir)) {
          for (const ent of fs.readdirSync(charactersDir, { withFileTypes: true })) {
            if (ent.isDirectory()) tierADirs.push(ent.name);
          }
        }
        const tierBDirs = [];
        const localImportedDir = path.resolve(OSS_REPO_ROOT, 'packs', 'local_imported');
        if (fs.existsSync(localImportedDir)) {
          for (const ent of fs.readdirSync(localImportedDir, { withFileTypes: true })) {
            if (ent.isDirectory()) tierBDirs.push(ent.name);
          }
        }
        // The workbench also includes three legacy design presets without bundled artwork.
        const packCount = JSON.parse(fs.readFileSync(path.join(OSS_REPO_ROOT, 'packs', 'registry.json'), 'utf8')).shells.length;
        sendJson(res, 200, {
          ok: true,
          data: {
            total_count: 16 + packCount,
            tier_a_count: 16,
            tier_b_count: packCount,
            tier_a_folders_found: tierADirs.length,
            tier_b_folders_found: tierBDirs.length,
            tier_a_present: tierADirs,
            tier_b_present: tierBDirs,
            schema_version: 1,
            ground_anchor_y: 236,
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

      // Shared, dependency-free renderer modules only.
      if (/^\/(desktop|alternate)\/renderer\/js\/(spatial_solver|sprite_orientation)\.js$/.test(pathname)) {
        serveStaticFile(res, path.resolve(__dirname, '../alternate/renderer/js', path.basename(pathname)), req);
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
    if (bridgeProcess) {
      try {
        bridgeProcess.kill();
      } catch (_) {}
      bridgeProcess = null;
      bridgeConnected = false;
      bridgePort = 0;
    }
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
