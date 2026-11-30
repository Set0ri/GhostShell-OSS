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
  shells: {},
  eatPopcorn: null,
};

export async function callRpc(method, params = {}) {
  if (window.ghostHost && typeof window.ghostHost.rpc === 'function') {
    return window.ghostHost.rpc(method, params);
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

export async function ensureShellAssets(shellIds) {
  const unique = Array.from(new Set((shellIds || []).filter(Boolean)));
  const missing = unique.filter((id) => !assetCache.shells[id]);
  if (missing.length > 0 && window.ghostHost && typeof window.ghostHost.resolveAssets === 'function') {
    const resolved = await window.ghostHost.resolveAssets(missing);
    Object.assign(assetCache.shells, resolved.shells || {});
    if (resolved.eat_popcorn) {
      assetCache.eatPopcorn = resolved.eat_popcorn;
    }
  }
  const stillMissing = unique.filter((id) => !assetCache.shells[id] && !isProceduralRigShell(id));
  for (const customId of stillMissing) {
    try {
      const detail = await callRpc('catalog.get_shell', { shell_id: customId });
      const sprites = detail?.compiled_sprites || detail?.shell?.compiled_sprites;
      if (sprites && typeof sprites === 'object') {
        const stripB64 = sprites.strip_png_base64 || sprites.idle_png_base64;
        const idleB64 = sprites.idle_png_base64 || stripB64;
        if (idleB64) {
          const idleUri = `data:image/png;base64,${idleB64}`;
          const stripUri = stripB64 ? `data:image/png;base64,${stripB64}` : idleUri;
          assetCache.shells[customId] = {
            shell_id: customId,
            preview_url: idleUri,
            idle_url: idleUri,
            walk_url: stripUri,
            strip_sheets: stripB64 ? { idle: stripUri, walk: stripUri } : {},
          };
        }
      }
    } catch (_) {}
  }
  return assetCache;
}

export function getShellBundle(shellId) {
  if (!shellId) return null;
  return assetCache.shells[shellId] || assetCache.shells[String(shellId).toLowerCase()] || null;
}

export function registerResolvedShellBundle(shellId, bundle) {
  if (shellId && bundle && typeof bundle === 'object') {
    const lower = String(shellId).toLowerCase();
    assetCache.shells[shellId] = bundle;
    assetCache.shells[lower] = bundle;
    if (bundle.shell_id) {
      assetCache.shells[bundle.shell_id] = bundle;
    }
  }
}

export function invalidateShellAsset(shellId) {
  if (!shellId) return;
  const raw = String(shellId);
  const lower = raw.toLowerCase();
  delete assetCache.shells[raw];
  delete assetCache.shells[lower];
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
  if (id === 'cosmic_singularity' || id === 'custom_holo_core' || id === 'vector_knight') {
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

  // Procedural vector rigs render inline SVG data URIs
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

/**
 * Resolves the exact frame or animated sprite URL for a live companion snapshot
 * across 24fps horizontal PNG strips (`sheets/<action>_strip.png`), 24fps cel GIFs,
 * classic `shime1..48.png` pose sequences, action GIFs,
 * and recipe props.
 */
export function resolveCompanionSpriteFrame(shellId, comp, elapsedSec = 0) {
  const desc = resolveActionDescriptor(comp.locomotion_state, comp.active_action, comp.is_dragging);
  const bundle = getShellBundle(shellId);
  const stripShell = is24FpsStripShell(shellId) || Boolean(bundle?.is_24fps_strip_shell);

  if (bundle) {
    const stripSheets = bundle.strip_sheets || {};
    const requestedStripKey = desc.stripKey || desc.key;
    if (stripSheets[requestedStripKey] && (stripShell || requestedStripKey === 'gear_5_transform' || requestedStripKey === 'eva_entry_plug_boarding')) {
      const stripUrl = stripSheets[requestedStripKey];
      return { url: stripUrl, descriptor: desc, isStrip24Fps: isStrip24FpsUrl(stripUrl, shellId) };
    }

    const shimeMap = bundle.shime_frames || bundle.shime_map || bundle.shime_urls || null;
    const hasShimePoses = Boolean(shimeMap && Object.keys(shimeMap).length > 0);
    const actionMap = bundle.actions || null;
    const rawActionKey = String(comp.active_action || '').trim().toLowerCase();
    const fallbackActionKey =
      desc.key === 'floor_crawl' ? 'crawl'
        : desc.key === 'land' ? 'landing'
        : desc.key === 'balloon' ? 'fall'
        : desc.key;
    const directActionUrl =
      desc.key !== 'eat_popcorn'
        ? (actionMap && (actionMap[rawActionKey] || actionMap[requestedStripKey] || actionMap[desc.key] || actionMap[fallbackActionKey])) ||
          bundle[`${rawActionKey}_url`] ||
          bundle[`${desc.key}_url`] ||
          bundle[`${fallbackActionKey}_url`] ||
          null
        : null;
    const isStripDirect = Boolean(directActionUrl && isStrip24FpsUrl(directActionUrl, shellId));
    const isAnimatedMediaDirect = Boolean(directActionUrl && /\.(?:gif|webp|apng)(?:\?|$)/i.test(directActionUrl));

    // 1. Dedicated animated GIF/WebP or 24fps horizontal strip
    if (directActionUrl && (isStripDirect || isAnimatedMediaDirect)) {
      return {
        url: directActionUrl,
        descriptor: desc,
        isStrip24Fps: isStripDirect,
      };
    }

    // 2. Classic Shimeji poses (shime1..48.png): step dynamically through multi-pose loops!
    if (hasShimePoses && Array.isArray(desc.shimeFrames) && desc.shimeFrames.length > 0) {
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
