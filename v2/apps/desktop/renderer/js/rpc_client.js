/**
 * GhostNShell 2.0 — Typed RPC Client, Multi-Format Asset Resolver & HAL Wrappers (`rpc_client.js`)
 *
 * Bridges renderer calls to Electron preload (`window.ghostHost.rpc`) with a clean
 * fallback to local `host_bridge` HTTP JSON-RPC (`http://127.0.0.1:17420`) when
 * previewing directly in a browser.
 */

import { is24FpsStripShell, isStrip24FpsUrl, resolveActionDescriptor } from './shimeji_catalog.js';

let nextHttpId = 1;
const assetCache = {
  shells: Object.create(null),
  eatPopcorn: null,
};

export async function callRpc(method, params = {}) {
  if (window.ghostHost && typeof window.ghostHost.rpc === 'function') {
    const result = await window.ghostHost.rpc(method, params);
    if (method === 'catalog.import_pack' || method === 'catalog.remove_pack') {
      const id = result?.shell_id || params.shell_id;
      if (id) {
        invalidateShellAsset(id);
        invalidateShellAsset(id.split('/').pop());
      }
    }
    return result;
  }
  const id = nextHttpId++;
  const res = await fetch('http://127.0.0.1:17420/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const payload = await res.json();
  if (payload.error) {
    throw new Error(payload.error.message || 'RPC Error');
  }
  return payload.result;
}

// A batch owns only the IDs that still point at it. Import or removal
// detaches one ID without discarding unrelated shells from the same read.
const pendingAssets = new Map();
const assetKey = id => String(id).toLowerCase();
let latestBatch;

async function resolveBatch(ids, batch) {
  const current = id => pendingAssets.get(assetKey(id)) === batch;
  const resolved = await window.ghostHost?.resolveAssets?.(ids);
  if (latestBatch === batch && resolved?.eat_popcorn && ids.some(current)) {
    assetCache.eatPopcorn = resolved.eat_popcorn;
  }
  for (const id of ids) {
    if (!current(id)) continue;
    const key = assetKey(id);
    const bundle = resolved?.shells?.[id] ?? resolved?.shells?.[key];
    if (bundle) {
      assetCache.shells[key] = bundle;
      continue;
    }
    if (isProceduralRigShell(id)) continue;
    try {
      const detail = await callRpc('catalog.get_shell', { shell_id: id });
      if (!current(id)) continue;
      const sprites = detail?.compiled_sprites || detail?.shell?.compiled_sprites;
      const strip = sprites?.strip_png_base64 || sprites?.idle_png_base64;
      if (!strip) continue;
      const idleUri = 'data:image/png;base64,' + (sprites.idle_png_base64 || strip);
      const stripUri = 'data:image/png;base64,' + strip;
      assetCache.shells[key] = {
        shell_id: id, preview_url: idleUri, idle_url: idleUri, walk_url: stripUri,
        strip_sheets: { idle: stripUri, walk: stripUri },
      };
    } catch (_) { /* Missing custom bundles can be retried on the next request. */ }
  }
}

export async function ensureShellAssets(shellIds) {
  const missing = new Map();
  const waits = new Set();
  for (const id of shellIds || []) {
    if (!id || getShellBundle(id)) continue;
    const key = assetKey(id);
    const pending = pendingAssets.get(key);
    if (pending) waits.add(pending.promise);
    else missing.set(key, id);
  }
  if (missing.size) {
    const batch = {};
    latestBatch = batch;
    for (const key of missing.keys()) pendingAssets.set(key, batch);
    batch.promise = resolveBatch([...missing.values()], batch).finally(() => {
      for (const key of missing.keys()) {
        if (pendingAssets.get(key) === batch) pendingAssets.delete(key);
      }
      if (latestBatch === batch) latestBatch = null;
    });
    waits.add(batch.promise);
  }
  if (waits.size) await Promise.all(waits);
  return assetCache;
}

export function isShellAssetPending(shellId) {
  return pendingAssets.has(assetKey(shellId));
}

export function getShellBundle(shellId) {
  return shellId ? assetCache.shells[assetKey(shellId)] || null : null;
}

export function registerResolvedShellBundle(shellId, bundle) {
  if (!shellId || !bundle || typeof bundle !== 'object') return;
  for (const id of [shellId, bundle.shell_id].filter(Boolean)) {
    pendingAssets.delete(assetKey(id));
    assetCache.shells[assetKey(id)] = bundle;
  }
}

export function invalidateShellAsset(shellId) {
  if (!shellId) return;
  const key = assetKey(shellId);
  pendingAssets.delete(key);
  delete assetCache.shells[key];
}

export function isShellAssetInstalled(shellId) {
  const entry = getShellBundle(shellId);
  if (!entry) return true;
  if (entry.presentation_mode === 'vector_rig' || entry.rig_manifest || isProceduralRigShell(shellId)) {
    return true;
  }
  return entry.is_installed !== false;
}

export function getPopcornBundle() {
  return assetCache.eatPopcorn;
}

export function isProceduralRigShell(shellId) {
  const id = String(shellId || '').toLowerCase();
  if (id === 'vector_knight') {
    return true;
  }
  const bundle = getShellBundle(shellId);
  return Boolean(bundle && (bundle.presentation_mode === 'vector_rig' || bundle.rig_manifest));
}

export function getShellSpriteUrl(shellId, variant = 'preview_url') {
  const entry = getShellBundle(shellId);
  if (entry && entry[variant]) return entry[variant];
  if (entry && entry.actions && entry.actions[variant]) return entry.actions[variant];
  if (entry && entry.preview_url) return entry.preview_url;

  const cleanId = String(shellId || 'aria').trim().toLowerCase();

  // Older saves may request an archived rig's preview before catalog migration.
  // Provide a placeholder without marking the rig as available.
  if (cleanId === 'cosmic_singularity' || cleanId === 'custom_holo_core' || cleanId === 'vector_knight') {
    return getShellFallbackSvgDataUri(cleanId, cleanId === 'vector_knight' ? '#ef4444' : '#818cf8');
  }

  // Canonical alias and directory resolution (1:1 match with 1.0 parity and platform_hal)
  const ALIAS_DIR_MAP = {
    toko_shimeji: 'aria',
    toko: 'aria',
    zero_two_shimeji: 'zerotwo',
    zero_two: 'zerotwo',
    menhera_chan: 'menhera',
    retro_knight: 'knight',
    knight_shimeji: 'knight',
    draco_female: 'draco_24fps',
    slytherin_heiress: 'draco_24fps',
    rei: 'rei_ayanami_24fps',
    rei_ayanami: 'rei_ayanami_24fps',
    rei_ayanami_24fps_shimeji: 'rei_ayanami_24fps',
    antigravity_ta: 'antigravity_ta_24fps',
    ta: 'antigravity_ta_24fps',
    antigravity_ta_24fps_shimeji: 'antigravity_ta_24fps',
    antigravity_witch_24fps_shimeji: 'antigravity_witch_24fps',
    yor_forger_24fps_shimeji: 'yor_forger_24fps',
    yor_forger: 'yor_forger_24fps',
    yor: 'yor_forger_24fps',
    thorn_princess: 'yor_forger_24fps',
    lucy_24fps_shimeji: 'lucy_24fps',
    lucy: 'lucy_24fps',
    lucyna: 'lucy_24fps',
    edgerunner_lucy: 'lucy_24fps',
    cyberpunk_lucy: 'lucy_24fps',
    yoruichi_24fps_shimeji: 'yoruichi_24fps',
    yoruichi: 'yoruichi_24fps',
    yoruichi_shihoin: 'yoruichi_24fps',
    shihoin: 'yoruichi_24fps',
    zero_two_plugsuit_12fps_shimeji: 'zero_two_plugsuit_12fps',
    zero_two_plugsuit: 'zero_two_plugsuit_12fps',
    zero_two_combat_suit: 'zero_two_plugsuit_12fps',
    zero_two_suit: 'zero_two_plugsuit_12fps',
    code_002: 'zero_two_plugsuit_12fps',
    '002_plugsuit': 'zero_two_plugsuit_12fps',
    raven_24fps_shimeji: 'raven_24fps',
    raven: 'raven_24fps',
    dc_raven: 'raven_24fps',
    rachel_roth: 'raven_24fps',
    luffy_24fps_shimeji: 'luffy_24fps',
    luffy_gear5_24fps_shimeji: 'luffy_gear5_24fps',
    draco_24fps_shimeji: 'draco_24fps',
    gear5_luffy: 'luffy_gear5_24fps',
    luffy_gear5: 'luffy_gear5_24fps',
    sun_god_nika: 'luffy_gear5_24fps',
    ghostshell_shimeji: 'ghostshell',
    ghostshell_mech: 'ghostshell',
    ghostshell_ghost_shimeji: 'ghostshell_ghost',
    ghost: 'ghostshell_ghost',
  };

  const assetDir = ALIAS_DIR_MAP[cleanId] || (cleanId.endsWith('_shimeji') ? cleanId.slice(0, -8) : cleanId);
  const is24Fps = is24FpsStripShell(assetDir) || assetDir.endsWith('_24fps');
  const baseDir = `../../../../assets/characters/${assetDir}`;

  if (variant === 'preview_url' || variant === 'preview') {
    if (is24Fps) {
      return `${baseDir}/preview.png`;
    }
    if (assetDir === 'luffy') {
      return `${baseDir}/idle.gif`;
    }
    return `${baseDir}/preview.png`;
  }

  if (variant === 'idle_url' || variant === 'idle') {
    if (is24Fps) {
      return `${baseDir}/sheets/idle_strip.png`;
    }
    return `${baseDir}/idle.gif`;
  }

  if (variant === 'walk_url' || variant === 'walk') {
    if (is24Fps) {
      return `${baseDir}/sheets/walk_strip.png`;
    }
    return `${baseDir}/walk.gif`;
  }

  if (is24Fps) {
    return `${baseDir}/sheets/${variant}_strip.png`;
  }
  return `${baseDir}/${variant}.gif`;
}

// A named command can outlive the motion it started. Only let it select
// art while the corresponding physical phase is still active.
const MOTION_PHASES = new Map([
  ['stand', [0]], ['idle', [0]], ['standup', [0]],
  ['walk', [1, 2, 14]], ['run', [1, 2]], ['dash', [1, 2, 15]], ['foragingdash', [1, 2, 15]],
  ['jump', [3]], ['bounce', [3]], ['flip', [3]], ['fall', [4]], ['balloon', [10]],
  ['land', [5]], ['landing', [5]], ['trip', [5]], ['climb', [6]], ['climbwall', [6]],
  ['grabwall', [6]], ['pullwindow', [6]], ['peekedge', [6]], ['ceilingcrawl', [7]],
  ['ceilinghang', [7]], ['ceiling', [7]], ['crawl', [16]], ['floorcrawl', [16]],
  ['leftwallclimb', [6]], ['rightwallclimb', [6]], ['highjump', [3]],
]);

// Bench names, physics commands and shipped filenames use different spellings.
// Prefer a dedicated animation before falling back to the broader pose family.
const RIG_GESTURES = new Set(['wave', 'dance', 'read', 'drinktea', 'sitdanglelegs']);
const CLIP_NAMES = new Map([
  ['sitdanglelegs', 'sit_and_dangle_legs'], ['sitlookup', 'sit_and_look_up'],
  ['climbwall', 'climb_wall'], ['grabwall', 'grab_wall'], ['ceilinghang', 'grab_ceiling'],
  ['ceilingcrawl', 'climb_ceiling'], ['trip', 'tripping'], ['bounce', 'bouncing'],
  ['peekedge', 'peek'], ['pullwindow', 'pull_window'], ['splitclone', 'split_clone'],
  ['drinktea', 'drink_tea'], ['castspell', 'cast_spell'], ['posevictory', 'victory'],
  ['spin', 'twirl'], ['land', 'landing'],
]);

function resolveClip(bundle, action, desc, preferStrip) {
  const actions = bundle.actions || {};
  const sheets = bundle.strip_sheets || {};
  const find = key => {
    if (!key) return null;
    const sheet = Object.hasOwn(sheets, key) && sheets[key];
    const url = Object.hasOwn(actions, key) && actions[key];
    return (preferStrip && sheet) || url || sheet;
  };
  const key = action.replace(/_(left|right)$/, '');
  const compact = key.replaceAll('_', '');
  return find(action) || (key !== action && find(key)) ||
    (key !== compact && find(compact)) || find(CLIP_NAMES.get(compact)) ||
    find(desc.stripKey) || find(desc.key);
}

/**
 * Resolves the exact frame or animated sprite URL for a live companion snapshot
 * across 24fps horizontal PNG strips (`sheets/<action>_strip.png`), 24fps cel GIFs,
 * classic `shime1..48.png` pose sequences, action GIFs,
 * and recipe props.
 */
export function resolveCompanionSpriteFrame(shellId, comp, elapsedSec = 0) {
  let rawActionKey = String(comp.active_action || '').trim().toLowerCase();
  const phases = MOTION_PHASES.get(rawActionKey.replace(/_(left|right)$/, '').replaceAll('_', ''));
  if (comp.is_dragging || (phases && comp.locomotion_state != null && !phases.includes(Number(comp.locomotion_state)))) {
    rawActionKey = '';
  }
  const desc = resolveActionDescriptor(comp.locomotion_state, rawActionKey, comp.is_dragging);
  const bundle = getShellBundle(shellId);
  const stripShell = is24FpsStripShell(shellId) || Boolean(bundle?.is_24fps_strip_shell);

  if (bundle) {
    if (bundle.rig_manifest?.keyframes && RIG_GESTURES.has(rawActionKey)) {
      desc.key = rawActionKey;
    }
    const shimeMap = bundle.shime_frames || bundle.shime_map || bundle.shime_urls;
    const fallback = desc.key === 'floor_crawl' ? 'crawl'
      : desc.key === 'land' ? 'landing' : desc.key === 'balloon' ? 'fall' : desc.key;
    const directActionUrl = resolveClip(bundle, rawActionKey, desc, stripShell) ||
      bundle[`${rawActionKey}_url`] || bundle[`${desc.key}_url`] || bundle[`${fallback}_url`] ||
      bundle.actions?.[fallback] || null;
    const isStripDirect = Boolean(directActionUrl && isStrip24FpsUrl(directActionUrl, shellId));
    const isAnimatedMediaDirect = Boolean(directActionUrl && /\.(?:gif|webp|apng)(?:\?|$)/i.test(directActionUrl));

    // Explicit stills also outrank unrelated numbered cels from legacy packs.
    if (directActionUrl && (isStripDirect || isAnimatedMediaDirect || bundle.declared_stills?.includes(directActionUrl))) {
      return {
        url: directActionUrl,
        descriptor: desc,
        timeIndependent: true,
        isStrip24Fps: isStripDirect,
        includesPopcorn: desc.isPopcorn,
      };
    }

    // 2. Classic Shimeji poses (shime1..48.png): step dynamically through multi-pose loops!
    if (shimeMap && Array.isArray(desc.shimeFrames) && desc.shimeFrames.length > 0) {
      const fps = desc.key === 'run' || desc.key === 'dash' || desc.key === 'duel' ? 10 : 6;
      const frameIdx = Math.floor(Math.max(0, elapsedSec) * fps) % desc.shimeFrames.length;
      const shimeNum = desc.shimeFrames[frameIdx];
      const shimeFrameUrl = shimeMap[shimeNum] || shimeMap[String(shimeNum)];
      if (shimeFrameUrl) {
        return { url: shimeFrameUrl, descriptor: desc, isStrip24Fps: false };
      }
    }

    if (directActionUrl) {
      return {
        url: directActionUrl,
        descriptor: desc,
        isStrip24Fps: isStrip24FpsUrl(directActionUrl, shellId),
      };
    }

    // 3. Fallback to walk_url or idle_url
    const fallbackUrl =
      desc.key === 'walk' || desc.key === 'run' || desc.key === 'dash'
        ? bundle.walk_url || bundle.idle_url || bundle.preview_url
        : bundle.idle_url || bundle.preview_url || bundle.walk_url;
    if (fallbackUrl) {
      return {
        url: fallbackUrl,
        descriptor: desc,
        isStrip24Fps: isStrip24FpsUrl(fallbackUrl, shellId),
      };
    }
  }

  const resolvedFallback = getShellSpriteUrl(shellId, desc.key === 'walk' || desc.key === 'run' ? 'walk_url' : 'idle_url');
  return {
    url: resolvedFallback,
    descriptor: desc,
    isStrip24Fps: isStrip24FpsUrl(resolvedFallback, shellId),
  };
}

export function getShellFallbackSvgDataUri(shellName = 'Shell', accentHex = '#818cf8') {
  const initial = String(shellName || 'G').trim().slice(0, 2).toUpperCase();
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(accentHex || '') ? accentHex : '#818cf8';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs><radialGradient id="g" cx="50%" cy="40%" r="55%"><stop offset="0%" stop-color="${safeHex}" stop-opacity="0.95"/><stop offset="100%" stop-color="#0f172a" stop-opacity="0.9"/></radialGradient></defs><circle cx="48" cy="48" r="40" fill="url(#g)"/><text x="48" y="54" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="22" font-weight="700">${initial}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getPopcornGifUrl() {
  if (assetCache.eatPopcorn && assetCache.eatPopcorn.gif_url) {
    return assetCache.eatPopcorn.gif_url;
  }
  return '../../../assets/recipes/eat_popcorn/eat_popcorn.gif';
}

export async function getOsTelemetry() {
  if (window.ghostHost && typeof window.ghostHost.getOsTelemetry === 'function') {
    return window.ghostHost.getOsTelemetry();
  }
  return null;
}

export async function captureDesktopScreenshot(opts = {}) {
  if (window.ghostHost && typeof window.ghostHost.captureScreenshot === 'function') {
    return window.ghostHost.captureScreenshot(opts);
  }
  return { ok: false, error: 'desktopCapturer requires Electron host' };
}

export async function transcribeAudio(payload = {}) {
  if (window.ghostHost && typeof window.ghostHost.transcribeAudio === 'function') {
    return window.ghostHost.transcribeAudio(payload);
  }
  return { ok: false, transcript: '', error: 'Audio transcription requires Electron host' };
}

export async function compileStudioUpload(payload) {
  if (window.ghostHost && typeof window.ghostHost.compileStudioUpload === 'function') {
    return window.ghostHost.compileStudioUpload(payload);
  }
  return { ok: false, error: 'Studio upload compiler requires Electron host' };
}

export function showToast(message) {
  const existing = document.getElementById('ghost-toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.id = 'ghost-toast';
  el.className = 'toast-banner';
  el.textContent = message;
  if (document.body) {
    document.body.appendChild(el);
  }
  const timer = setTimeout(() => {
    if (el.isConnected) el.remove();
  }, 2600);
  if (timer && typeof timer.unref === 'function') {
    timer.unref();
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
