'use strict';

/**
 * GhostNShell 2.0 — Cross-Platform Desktop HAL, OS Telemetry, Win32 Taskbar Floor Tracker & Native Rust Bridge (`platform_hal.js`)
 *
 * Isolates OS-specific windowing, click-through hit-testing, live Win32 auto-hide taskbar
 * floor tracking (`SHAppBarMessage` + `Shell_TrayWnd`), real OS CPU/RAM telemetry,
 * Character Studio PNG/GIF upload slicing, inline System Tray PNG icon generation, and
 * non-duplicating multi-directory sprite & 24fps strip asset resolution across
 * Windows (`win32`), macOS (`darwin`), and Linux (`linux`).
 */

const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawn, execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { collectClips, cardClips } = require('./action_clips.js');

const GHOST_V2_ROOT = path.resolve(__dirname, '../../..', 'v2');
const REPO_ROOT = path.resolve(GHOST_V2_ROOT, '..');
const CANONICAL_CHARACTERS_DIR = path.join(REPO_ROOT, 'assets', 'characters');
const INSTALLED_PACKS_DIR = path.join(REPO_ROOT, 'packs', 'installed');
const STORE_PREVIEWS_DIR = path.join(REPO_ROOT, 'assets', 'store_previews');
const shelldex = require('../../../shared/shelldex.cjs');
const LEGACY_CHARACTERS_DIR = CANONICAL_CHARACTERS_DIR;
const ANDROID_CHARACTERS_DIR = CANONICAL_CHARACTERS_DIR;
const V2_CHARACTERS_DIR = CANONICAL_CHARACTERS_DIR;
const RECIPES_ASSETS_DIR = path.join(REPO_ROOT, 'assets', 'recipes');
const PIPELINE_CLI_PY = path.join(GHOST_V2_ROOT, 'pipelines', 'ghostnshell_pipeline', 'cli.py');

const SHELL_DIR_ALIASES = Object.freeze({
  aria: 'toko_shimeji',
  zerotwo: 'zero_two_shimeji',
  zero_two_plugsuit: 'zero_two_plugsuit_12fps',
  zero_two_combat_suit: 'zero_two_plugsuit_12fps',
  zero_two_suit: 'zero_two_plugsuit_12fps',
  code_002: 'zero_two_plugsuit_12fps',
  '002_plugsuit': 'zero_two_plugsuit_12fps',
  menhera: 'menhera_chan',
  antigravity_ta_24fps: 'cyber_ta',
  antigravity_witch_24fps: 'starlight_witch',
  hot_ta: 'mentor_ta',
  draco: 'serpent_heiress',
  draco_24fps: 'serpent_duelist',
  luffy_24fps: 'elastic_captain',
  elastic_captain: 'luffy_24fps',
  luffy_gear5_24fps: 'sun_liberator',
  sun_liberator: 'luffy_gear5_24fps',
  rei_ayanami_24fps: 'plugsuit_pilot_zero',
  plugsuit_pilot_zero: 'rei_ayanami_24fps',
  zoro: 'triple_blade_wanderer',
  triple_blade_wanderer: 'zoro',
  moon_guardian: 'sailor_moon_12fps',
  sailor_moon: 'sailor_moon_12fps',
  serpent_heiress: 'draco',
  serpent_duelist: 'draco_24fps',
  carmine_sweetheart: 'horned_darling',
  carmine_sweetheart_shimeji: 'horned_darling',
});

const ANDROID_PRIMARY_SHELL_IDS = new Set();

const FULL_24FPS_STRIP_SHELL_IDS = new Set([
  'antigravity_ta_24fps',
  'antigravity_witch_24fps',
  'luffy_24fps',
  'luffy_gear5_24fps',
  'raven_24fps',
  'rei_ayanami_24fps',
  'yor_forger_24fps',
  'lucy_24fps',
  'yoruichi_24fps',
  'cyber_ta',
  'starlight_witch',
  'elastic_captain',
  'sun_liberator',
  'shadow_mystic',
  'plugsuit_pilot_zero',
  'thorn_assassin',
  'prism_netrunner',
  'flash_goddess',
]);

const SHELL_PRESENTATION_MODES = Object.freeze({
  draco_24fps: 'cel_24fps',
  antigravity_ta_24fps: 'cel_24fps',
  antigravity_witch_24fps: 'cel_24fps',
  luffy_24fps: 'cel_24fps',
  luffy_gear5_24fps: 'cel_24fps',
  raven_24fps: 'cel_24fps',
  rei_ayanami_24fps: 'cel_24fps',
  yor_forger_24fps: 'cel_24fps',
  lucy_24fps: 'cel_24fps',
  yoruichi_24fps: 'cel_24fps',
  serpent_duelist: 'cel_24fps',
  cyber_ta: 'cel_24fps',
  starlight_witch: 'cel_24fps',
  elastic_captain: 'cel_24fps',
  sun_liberator: 'cel_24fps',
  shadow_mystic: 'cel_24fps',
  plugsuit_pilot_zero: 'cel_24fps',
  thorn_assassin: 'cel_24fps',
  prism_netrunner: 'cel_24fps',
  flash_goddess: 'cel_24fps',
  vector_knight: 'vector_rig',
});

const archivedShells = new Set(['cosmic_singularity', 'custom_holo_core', 'portrait_skater',
  'live_skater', 'key_wanderer', 'spotlight_dancer', 'carmine_sweetheart']);
const isActiveSlug = id => !archivedShells.has(String(id).trim().toLowerCase().split('/').pop().replace(/_shimeji$/, ''));
const extraCharacterRoots = new Set();

// Native BYO imports live in <pack>__<slug>_<digest> folders. Index them
// at startup and after catalog mutations, never while stepping an animation.
const importedPacks = new Map();
function refreshImportedPacks(root) {
  importedPacks.clear();
  if (!fs.existsSync(root)) return;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/_[a-f0-9]{12}$/.test(entry.name)) continue;
    const dir = path.join(root, entry.name);
    try {
      const file = path.join(dir, 'manifest.json');
      const { pack, slug } = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!isActiveSlug(slug) || entry.name.slice(0, -13) !== pack + '__' + slug) continue;
      const modified = fs.statSync(file).mtimeMs;
      for (const key of [slug, pack + '/' + slug]) {
        if (!importedPacks.has(key) || importedPacks.get(key).modified < modified) {
          importedPacks.set(key, { dir, modified });
        }
      }
    } catch { /* Skip incomplete installs. */ }
  }
}

function registerStudioCharacterRoot(rootDir) {
  if (typeof rootDir === 'string' && rootDir.trim()) {
    extraCharacterRoots.add(path.resolve(rootDir.trim()));
  }
}

/**
 * Generates an inline 16x16 luminous liquid-glass orb PNG data URL using pure Node `zlib`
 * so `main.js` System Tray creation never depends on an external `.ico` or `.png` file.
 */
function buildInlineTrayIconDataUrl(size = 16) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = 1 + size * 4;
  const raw = Buffer.alloc(stride * size);
  const center = (size - 1) / 2;
  const radius = size * 0.44;
  for (let y = 0; y < size; y += 1) {
    const rowOff = y * stride;
    raw[rowOff] = 0;
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const px = rowOff + 1 + x * 4;
      if (dist <= radius + 0.6) {
        const t = Math.min(1, dist / radius);
        const alpha = dist > radius ? Math.round((1 - (dist - radius) / 0.6) * 255) : 255;
        // GhostShell Teal (#37B396 = 55, 179, 150) to Ghost White (#FEFEFE = 254, 254, 254)
        raw[px] = Math.round(55 * (1 - t) + 254 * t);
        raw[px + 1] = Math.round(179 * (1 - t) + 254 * t);
        raw[px + 2] = Math.round(150 * (1 - t) + 254 * t);
        raw[px + 3] = Math.max(0, Math.min(255, alpha));
      }
    }
  }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

let prevCpuSnapshot = null;

function readCpuTotals() {
  const cpus = os.cpus() || [];
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    const t = cpu.times || {};
    const cIdle = Number(t.idle || 0);
    const cTotal = Number(t.user || 0) + Number(t.nice || 0) + Number(t.sys || 0) + Number(t.irq || 0) + cIdle;
    idle += cIdle;
    total += cTotal;
  }
  return { idle, total, cores: cpus.length || 1 };
}

/**
 * Sample real OS-level CPU utilization %, system RAM usage, and process RSS memory.
 */
function sampleOsTelemetry() {
  const current = readCpuTotals();
  let cpuPercent = 0.0;
  if (prevCpuSnapshot && current.total > prevCpuSnapshot.total) {
    const dTotal = current.total - prevCpuSnapshot.total;
    const dIdle = current.idle - prevCpuSnapshot.idle;
    cpuPercent = Math.max(0.1, Math.min(100.0, ((dTotal - dIdle) / dTotal) * 100.0));
  } else {
    const load1 = (os.loadavg && os.loadavg()[0]) || 0;
    cpuPercent = load1 > 0
      ? Math.min(100.0, (load1 / current.cores) * 100.0)
      : 1.8;
  }
  prevCpuSnapshot = current;

  const totalMemBytes = os.totalmem();
  const freeMemBytes = os.freemem();
  const usedMemBytes = Math.max(0, totalMemBytes - freeMemBytes);
  const memUsage = process.memoryUsage ? process.memoryUsage() : { rss: 0, heapUsed: 0 };
  const rssBytes = memUsage.rss || 0;
  const heapBytes = memUsage.heapUsed || 0;
  const cpuFixed = Number(cpuPercent.toFixed(2));
  const ramPctFixed = Number(((usedMemBytes / Math.max(1, totalMemBytes)) * 100.0).toFixed(1));

  return {
    os_cpu_pct: cpuFixed,
    os_cpu_percent: cpuFixed,
    cpu_cores: current.cores,
    os_total_ram_mb: Number((totalMemBytes / (1024 * 1024)).toFixed(1)),
    os_used_ram_mb: Number((usedMemBytes / (1024 * 1024)).toFixed(1)),
    os_free_ram_mb: Number((freeMemBytes / (1024 * 1024)).toFixed(1)),
    os_ram_total_gb: Number((totalMemBytes / (1024 * 1024 * 1024)).toFixed(2)),
    os_ram_used_gb: Number((usedMemBytes / (1024 * 1024 * 1024)).toFixed(2)),
    os_ram_free_gb: Number((freeMemBytes / (1024 * 1024 * 1024)).toFixed(2)),
    os_ram_pct: ramPctFixed,
    os_ram_percent: ramPctFixed,
    process_rss_mb: Number((rssBytes / (1024 * 1024)).toFixed(1)),
    process_heap_mb: Number((heapBytes / (1024 * 1024)).toFixed(1)),
    available_disk_bytes: getAvailableDiskBytes(),
  };
}

prevCpuSnapshot = readCpuTotals();

function getAvailableDiskBytes(targetPath = GHOST_V2_ROOT) {
  try {
    if (typeof fs.statfsSync === 'function') {
      const stats = fs.statfsSync(targetPath);
      const bavail = Number(stats.bavail || stats.bfree || 0);
      const bsize = Number(stats.bsize || 4096);
      if (bavail > 0 && bsize > 0) {
        return bavail * bsize;
      }
    }
  } catch (_) {}
  return 16 * 1024 * 1024 * 1024;
}

function getOverlayWindowConfig(workArea = { x: 0, y: 0, width: 1920, height: 1040 }, platform = process.platform) {
  const base = {
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: true,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#00000000',
  };

  if (platform === 'win32') {
    return {
      ...base,
      thickFrame: false,
      alwaysOnTopLevel: 'screen-saver',
      halBackend: 'win32-dwm-layered',
      clickThroughForwarding: true,
    };
  }

  if (platform === 'darwin') {
    return {
      ...base,
      type: 'panel',
      hiddenInMissionControl: true,
      alwaysOnTopLevel: 'screen-saver',
      halBackend: 'macos-cocoa-panel',
      clickThroughForwarding: true,
    };
  }

  return {
    ...base,
    alwaysOnTopLevel: 'floating',
    halBackend: 'posix-compositor',
    clickThroughForwarding: false,
  };
}

function getHubWindowConfig(platform = process.platform) {
  const base = {
    width: 1360,
    height: 900,
    minWidth: 800,
    minHeight: 520,
    frame: false,
    transparent: true,
    hasShadow: true,
    autoHideMenuBar: true,
    backgroundColor: '#00000000',
    title: 'GhostShell — Liquid-Glass Studio & Swarm Hub',
  };

  if (platform === 'darwin') {
    return {
      ...base,
      titleBarStyle: 'hiddenInset',
      vibrancy: 'under-window',
      visualEffectState: 'active',
    };
  }

  return base;
}

function applyOverlayClickThrough(browserWindow, ignoreMouse, platform = process.platform) {
  if (!browserWindow || browserWindow.isDestroyed()) return false;
  if (ignoreMouse) {
    if (platform === 'win32' || platform === 'darwin') {
      browserWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      browserWindow.setIgnoreMouseEvents(true);
    }
  } else {
    browserWindow.setIgnoreMouseEvents(false);
  }
  return true;
}

function candidateFolderNames(normalizedShellId) {
  const candidates = [normalizedShellId];
  if (normalizedShellId.endsWith('_shimeji')) {
    const base = normalizedShellId.slice(0, -'_shimeji'.length);
    if (base) candidates.push(base);
  } else {
    candidates.push(`${normalizedShellId}_shimeji`);
  }
  const alias = SHELL_DIR_ALIASES[normalizedShellId];
  if (alias && !candidates.includes(alias)) {
    candidates.push(alias);
  }
  return candidates;
}

function locateCharacterDirectories(normalizedShellId, extraRoots = []) {
  const slug = normalizedShellId.split('/').pop();
  const names = candidateFolderNames(slug).filter(isActiveSlug);
  const dynamicRoots = [];
  if (Array.isArray(extraRoots)) {
    for (const r of extraRoots) {
      if (typeof r === 'string' && r.trim()) dynamicRoots.push(path.resolve(r.trim()));
    }
  }
  if (typeof process.env.GHOSTNSHELL_STUDIO_DIR === 'string' && process.env.GHOSTNSHELL_STUDIO_DIR.trim()) {
    dynamicRoots.push(path.resolve(process.env.GHOSTNSHELL_STUDIO_DIR.trim()));
  }
  if (fs.existsSync(INSTALLED_PACKS_DIR) && !dynamicRoots.includes(INSTALLED_PACKS_DIR)) {
    dynamicRoots.push(INSTALLED_PACKS_DIR);
  }
  for (const r of extraCharacterRoots) {
    if (!dynamicRoots.includes(r)) dynamicRoots.push(r);
  }

  const matches = [];
  const seenDirs = new Set();
  const pushIfDir = (folderName, charDir, sourceRoot) => {
    const resolved = path.resolve(charDir);
    if (seenDirs.has(resolved)) return;
    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      seenDirs.add(resolved);
      matches.push({ folderName, charDir: resolved, sourceRoot });
    }
  };

  const imported = importedPacks.get(normalizedShellId);
  if (imported) {
    pushIfDir(normalizedShellId.split('/').pop(), imported.dir, 'imported');
    // Do not fill gaps with another revision of the same pack.
    if (matches.length) return { primary: matches[0], allDirs: [imported.dir] };
  }
  for (const root of dynamicRoots) {
    for (const name of names) {
      pushIfDir(name, path.join(root, name), 'studio');
    }
  }
  for (const name of names) {
    pushIfDir(name, path.join(V2_CHARACTERS_DIR, name), 'v2');
  }
  // Authoritative character assets live in `assets/characters` (`CANONICAL_CHARACTERS_DIR`),
  // locally imported Tier-B packs in `packs/local_imported`, and v2 character assets.
  for (const name of names) {
    pushIfDir(name, path.join(CANONICAL_CHARACTERS_DIR, name), 'canonical');
  }
  const localImportedPacksDir = path.resolve(CANONICAL_CHARACTERS_DIR, '..', '..', 'packs', 'local_imported');
  for (const name of names) {
    pushIfDir(name, path.join(localImportedPacksDir, name), 'local_imported');
  }

  if (matches.length > 0) {
    return {
      primary: matches[0],
      allDirs: matches.map((m) => m.charDir),
    };
  }

  const fallbackAlias = SHELL_DIR_ALIASES[normalizedShellId] || normalizedShellId;
  const aliasDir = path.join(LEGACY_CHARACTERS_DIR, fallbackAlias);
  return {
    primary: { folderName: fallbackAlias, charDir: aliasDir, sourceRoot: 'desktop_alias' },
    allDirs: fs.existsSync(aliasDir) ? [aliasDir] : [],
  };
}

/**
 * Resolve any of the 50 canonical shells (or Studio-compiled custom shells) to complete
 * multi-format sprite URLs on disk (24fps horizontal PNG strips in `sheets/<action>_strip.png`,
 * GIFs, 1xN strips, 6x6 sheets, Shimeji shime1..48 poses, 1K Dossier portraits,
 * ActionVisualHook sidecars, and VectorRig JSON manifests).
 */
function resolveStorePreviewUrl(normalizedShellId) {
  const names = candidateFolderNames(normalizedShellId);
  for (const name of names) {
    const baseDir = path.join(STORE_PREVIEWS_DIR, name);
    for (const file of ['idle.gif', 'idle.png', 'preview.png']) {
      const p = path.join(baseDir, file);
      if (fs.existsSync(p)) {
        return pathToFileURL(p).href;
      }
    }
  }
  return '';
}

function resolveModularRegistry() {
  return shelldex.readCatalog(REPO_ROOT);
}

function listShellModules() {
  const reg = resolveModularRegistry();
  const coreDirs = fs.existsSync(CANONICAL_CHARACTERS_DIR)
    ? fs.readdirSync(CANONICAL_CHARACTERS_DIR).filter((n) => !n.startsWith('.') && fs.statSync(path.join(CANONICAL_CHARACTERS_DIR, n)).isDirectory())
    : [];
  const installedDirs = fs.existsSync(INSTALLED_PACKS_DIR)
    ? fs.readdirSync(INSTALLED_PACKS_DIR).filter((n) => !n.startsWith('.') && fs.statSync(path.join(INSTALLED_PACKS_DIR, n)).isDirectory())
    : [];
  const installedSet = new Set([...coreDirs, ...installedDirs].filter(isActiveSlug));
  const modules = Array.isArray(reg.modules) ? reg.modules.filter(m => isActiveSlug(m.slug) && isActiveSlug(m.id)).map((m) => ({
    ...m,
    installed: installedSet.has(m.slug),
  })) : [];
  return {
    ok: true,
    coreDirs: coreDirs.filter(isActiveSlug),
    installedDirs: installedDirs.filter(isActiveSlug),
    availableDirs: Array.from(installedSet),
    modules,
  };
}

async function installShellModule(slug) {
  const safeInput = String(slug || '').trim().toLowerCase();
  if (!/^[a-z0-9_-]+$/.test(safeInput) || !isActiveSlug(safeInput)) return { ok: false, error: 'Invalid module slug' };
  const reg = resolveModularRegistry();
  const cands = candidateFolderNames(safeInput);
  const meta = (reg.modules || []).find((m) => cands.includes(m.slug) || m.id === safeInput || cands.includes(m.id));
  const safeSlug = (meta && meta.slug) || SHELL_DIR_ALIASES[safeInput] || (safeInput.endsWith('_shimeji') ? safeInput.slice(0, -8) : safeInput);
  const destDir = path.join(INSTALLED_PACKS_DIR, safeSlug);
  const coreDir = path.join(CANONICAL_CHARACTERS_DIR, safeSlug);
  if (fs.existsSync(coreDir) || fs.existsSync(destDir)) {
    registerStudioCharacterRoot(INSTALLED_PACKS_DIR);
    const status = listShellModules();
    return { ok: true, slug: safeSlug, alreadyInstalled: true, bundle: resolveShellSpriteBundle(safeSlug), ...status };
  }

  try {
    await shelldex.install(REPO_ROOT, safeSlug);
  } catch (err) {
    return {ok:false, error:err.message};
  }

  registerStudioCharacterRoot(INSTALLED_PACKS_DIR);
  const status = listShellModules();
  return { ok: true, slug: safeSlug, bundle: resolveShellSpriteBundle(safeSlug), ...status };
}

function uninstallShellModule(slug) {
  const safeSlug = String(slug || '').trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(safeSlug)) return {ok:false,error:'Invalid module slug'};
  const destDir = path.join(INSTALLED_PACKS_DIR, safeSlug);
  if (fs.existsSync(destDir)) {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
  return { ok: true, slug: safeSlug, ...listShellModules() };
}

function resolveShellSpriteBundle(shellId, extraRoots = []) {
  const requested = String(shellId || 'aria').toLowerCase().trim();
  const normalized = importedPacks.has(requested) || /^(?:[a-z0-9_-]+\/)?[a-z0-9_-]+$/.test(requested)
    ? requested : 'aria';
  const { primary, allDirs } = locateCharacterDirectories(normalized, extraRoots);
  const { folderName, charDir, sourceRoot } = primary;
  const exists = allDirs.length > 0;
  const baseNoShimeji = normalized.replace(/_shimeji$/, '');
  const is24FpsStripShell = FULL_24FPS_STRIP_SHELL_IDS.has(baseNoShimeji);

  const pickUrl = (candidates) => {
    if (!exists) return null;
    for (const rel of candidates) {
      for (const dir of allDirs) {
        const full = path.join(dir, rel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return pathToFileURL(full).href;
        }
      }
    }
    return null;
  };

  let portrait1kUrl = null;
  const shimeUrls = {};
  const visualHooks = {};
  const stripSheets = Object.create(null);
  const clips = Object.create(null);
  const overrides = Object.create(null);
  let rigManifest = null;
  let rigUrl = null;

  if (exists) {
    for (const dir of allDirs) {
      try {
        const files = fs.readdirSync(dir, { withFileTypes: true });
        collectClips(dir, files, clips, overrides);
        const entries = files.map(f => f.name);
        if (!portrait1kUrl) {
          const p1k = entries.find((f) => /_shell_1k\.png$/i.test(f));
          if (p1k) {
            portrait1kUrl = pathToFileURL(path.join(dir, p1k)).href;
          }
        }
        for (const f of entries) {
          const m = /^shime(\d+)\.png$/i.exec(f);
          if (m && !shimeUrls[Number(m[1])]) {
            shimeUrls[Number(m[1])] = pathToFileURL(path.join(dir, f)).href;
          }
          if (/\.hook\.json$/i.test(f)) {
            try {
              const hookObj = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
              const stem = f.replace(/\.hook\.json$/i, '').toLowerCase();
              if (hookObj && typeof hookObj === 'object') {
                visualHooks[stem] = visualHooks[stem] || hookObj;
                if (hookObj.action_id) {
                  const aid = String(hookObj.action_id).toLowerCase();
                  visualHooks[aid] = visualHooks[aid] || hookObj;
                }
                if (!visualHooks.default) {
                  visualHooks.default = hookObj;
                }
              }
            } catch (_) {}
          }
        }
        if (!rigManifest) {
          const rigJsonFile = entries.find((f) => /^rig\.json$/i.test(f) || /_rig\.json$/i.test(f));
          if (rigJsonFile) {
            const rigFull = path.join(dir, rigJsonFile);
            rigUrl = pathToFileURL(rigFull).href;
            rigManifest = JSON.parse(fs.readFileSync(rigFull, 'utf8'));
            if (rigManifest && rigManifest.visual_hook && typeof rigManifest.visual_hook === 'object') {
              visualHooks.default = visualHooks.default || rigManifest.visual_hook;
              if (rigManifest.visual_hook.action_id) {
                visualHooks[String(rigManifest.visual_hook.action_id).toLowerCase()] = rigManifest.visual_hook;
              }
            }
          }
        }
        const sheetsDir = path.join(dir, 'sheets');
        if (fs.existsSync(sheetsDir) && fs.statSync(sheetsDir).isDirectory()) {
          for (const sf of fs.readdirSync(sheetsDir)) {
            const sm = /^([a-z0-9_-]+)_strip\.png$/i.exec(sf);
            if (sm) {
              const actionKey = sm[1].toLowerCase();
              if (!stripSheets[actionKey]) {
                stripSheets[actionKey] = pathToFileURL(path.join(sheetsDir, sf)).href;
              }
            }
          }
        }
      } catch (_) {}
    }
  }

  const preferStrip = (stripKey) => (is24FpsStripShell && stripSheets[stripKey] ? stripSheets[stripKey] : null);

  const idleUrl =
    overrides.idle || preferStrip('idle') ||
    pickUrl(['idle.gif', 'idle.png', 'sheets/idle_strip.png', 'shime1.png', 'preview.png', 'walk.gif', 'run.gif', `${folderName}_rig_strip.png`, `${normalized}_rig_strip.png`, `${folderName}_strip.png`, `${normalized}_strip.png`]);
  const walkUrl =
    preferStrip('walk') ||
    pickUrl(['walk.gif', 'walk.png', 'sheets/walk_strip.png', 'shime2.png', 'shime1.png', 'run.gif', `${folderName}_rig_strip.png`, `${normalized}_rig_strip.png`, `${folderName}_strip.png`, `${normalized}_strip.png`]);
  const runUrl =
    preferStrip('run') ||
    pickUrl(['run.gif', 'dash.gif', 'run.png', 'sheets/run_strip.png', 'walk.gif', 'sheets/walk_strip.png', `${folderName}_rig_strip.png`, `${normalized}_rig_strip.png`]);
  const dashUrl = preferStrip('dash') || preferStrip('run') || pickUrl(['dash.gif', 'run.gif', 'sheets/run_strip.png', 'walk.gif']) || runUrl;
  const jumpUrl = preferStrip('jump') || pickUrl(['jump.gif', 'sheets/jump_strip.png', 'shime22.png', 'fall.gif', 'walk.gif']) || walkUrl;
  const fallUrl = preferStrip('fall') || pickUrl(['fall.gif', 'sheets/fall_strip.png', 'shime4.png', 'idle.gif']) || idleUrl;
  const landingUrl = preferStrip('land') || preferStrip('landing') || pickUrl(['landing.gif', 'sheets/land_strip.png', 'sheets/landing_strip.png', 'shime18.png', 'sit.gif']) || idleUrl;
  const climbUrl = preferStrip('climb') || pickUrl(['climb.gif', 'sheets/climb_strip.png', 'shime12.png', 'shime13.png', 'walk.gif']) || walkUrl;
  const ceilingUrl = preferStrip('ceiling') || preferStrip('climb') || pickUrl(['ceiling.gif', 'sheets/ceiling_strip.png', 'shime23.png', 'shime24.png', 'walk.gif']) || walkUrl;
  const crawlUrl = preferStrip('crawl') || pickUrl(['crawl.gif', 'sheets/crawl_strip.png', 'shime20.png', 'walk.gif']) || walkUrl;
  const sitUrl = preferStrip('sit') || pickUrl(['sit.gif', 'antigravity_leg_cross.gif', 'sit.png', 'sheets/sit_strip.png', 'shime11.png', 'idle.gif']) || idleUrl;
  const sleepUrl = preferStrip('sleep') || pickUrl(['sleep.gif', 'campfire_rest.gif', 'sleep.png', 'sheets/sleep_strip.png', 'shime30.png', 'sit.gif']) || sitUrl;
  const balloonUrl =
    preferStrip('balloon') ||
    preferStrip('float') ||
    pickUrl(['balloon.gif', 'float.gif', 'sheets/balloon_strip.png', 'sheets/float_strip.png', 'fall.gif', 'sheets/fall_strip.png', 'shime4.png']) ||
    fallUrl;
  const draggedUrl = preferStrip('dragged') || preferStrip('fall') || pickUrl(['dragged.gif', 'sheets/dragged_strip.png', 'shime5.png', 'shime6.png', 'fall.gif']) || fallUrl;
  const cheerUrl = preferStrip('cheer') || pickUrl(['cheer.gif', 'sheets/cheer_strip.png', 'star_eyes.gif', 'wink_peace.gif', 'shime42.png']) || idleUrl;
  const blushUrl = preferStrip('blush') || pickUrl(['blush.gif', 'blown_kiss_heart.gif', 'tsundere_hmph_pout.gif', 'pout_sneer.gif']) || cheerUrl;
  const gear5StripUrl = stripSheets.gear_5_transform || pickUrl(['sheets/gear_5_transform_strip.png', 'gear_5_transform.gif']);
  const evaPlugStripUrl = stripSheets.eva_entry_plug_boarding || pickUrl(['sheets/eva_entry_plug_boarding_strip.png', 'eva_entry_plug_boarding.gif']);
  const specialUrl =
    gear5StripUrl ||
    evaPlugStripUrl ||
    preferStrip('special') ||
    preferStrip('meat_feast') ||
    pickUrl([
      'special.gif',
      'sheets/special_strip.png',
      `${folderName}_24fps.gif`,
      `${normalized}_24fps.gif`,
      `${folderName}.gif`,
      `${normalized}.gif`,
      'zero_g_singularity.gif',
      'protego_shield.gif',
      'incendio_dragonfire.gif',
      'halberd_thrust.gif',
      'soda_chug.gif',
      'wink_peace.gif',
      'espresso_boba_sip.gif',
      'cheer.gif',
    ]) ||
    cheerUrl;
  const duelUrl =
    pickUrl([
      'protego_shield.gif',
      'serpensortia.gif',
      'expelliarmus.gif',
      'incendio_dragonfire.gif',
      'glacius_freeze.gif',
      'halberd_thrust.gif',
      'special.gif',
    ]) || specialUrl;
  const forageUrl =
    preferStrip('meat_feast') ||
    pickUrl(['meat_feast.gif', 'sheets/meat_feast_strip.png', 'meat.gif', 'green_apple.gif', 'soda_chug.gif', 'espresso_boba_sip.gif']) ||
    dashUrl;
  const snowDayUrl = pickUrl(['snow_day_custom.gif']) || specialUrl;
  const helloUrl = pickUrl(['hello.gif']) || cheerUrl;
  const cryUrl = pickUrl(['cry.gif']) || sitUrl;

  const coupleUrls = {
    ask_ball: pickUrl(['couple_ask_ball.gif']),
    bump: pickUrl(['couple_bump.gif']),
    cuddle: pickUrl(['couple_cuddle.gif']),
    dance: pickUrl(['couple_dance.gif']),
    flirt: pickUrl(['couple_flirt.gif']),
    kiss: pickUrl(['couple_kiss.gif']),
    scarf: pickUrl(['couple_scarf.gif']),
    sit_together: pickUrl(['couple_sit_together.gif']),
  };

  const sheetAtlasUrl = pickUrl(['spritesheet.png', 'sheet.png', `${folderName}_6x6.png`, `${normalized}_6x6.png`]);
  const stripWalkUrl =
    stripSheets.walk ||
    pickUrl([
      'sheets/walk_strip.png',
      'sheets/idle_strip.png',
      `${folderName}_rig_strip.png`,
      `${normalized}_rig_strip.png`,
      `${folderName}_strip.png`,
      `${normalized}_strip.png`,
      `${folderName}_24fps_strip.png`,
      `${normalized}_24fps_strip.png`,
    ]);
  const staticCardPreview = pickUrl(['idle.gif', 'preview.png', 'idle.png', 'shime1.png']);
  const previewUrl = staticCardPreview || idleUrl || walkUrl || runUrl || portrait1kUrl || stripWalkUrl || sheetAtlasUrl;
  const couplePrimaryUrl =
    coupleUrls.cuddle ||
    coupleUrls.sit_together ||
    coupleUrls.dance ||
    coupleUrls.flirt ||
    coupleUrls.kiss ||
    coupleUrls.bump ||
    coupleUrls.scarf ||
    coupleUrls.ask_ball ||
    sitUrl ||
    previewUrl;

  const actions = {
    idle: idleUrl || previewUrl,
    walk: walkUrl || previewUrl,
    run: runUrl || previewUrl,
    dash: dashUrl || previewUrl,
    jump: jumpUrl || previewUrl,
    fall: fallUrl || previewUrl,
    land: landingUrl || previewUrl,
    landing: landingUrl || previewUrl,
    balloon: balloonUrl || fallUrl || previewUrl,
    climb: climbUrl || previewUrl,
    ceiling: ceilingUrl || previewUrl,
    crawl: crawlUrl || previewUrl,
    floor_crawl: crawlUrl || previewUrl,
    sit: sitUrl || previewUrl,
    sleep: sleepUrl || previewUrl,
    dragged: draggedUrl || previewUrl,
    cheer: cheerUrl || previewUrl,
    blush: blushUrl || previewUrl,
    special: specialUrl || previewUrl,
    duel: duelUrl || previewUrl,
    forage: forageUrl || previewUrl,
    meat_feast: stripSheets.meat_feast || forageUrl || previewUrl,
    gear_5_transform: gear5StripUrl || specialUrl || previewUrl,
    eva_entry_plug_boarding: evaPlugStripUrl || specialUrl || previewUrl,
    couple: couplePrimaryUrl,
    snow_day_custom: snowDayUrl,
    hello: helloUrl,
    cry: cryUrl,
    orbi_snow_day_play: snowDayUrl,
    orbi_binary_orbit: balloonUrl || fallUrl || previewUrl,
    orbi_confetti_cheer: cheerUrl || previewUrl,
    orbi_raincloud_comfort: helloUrl,
    orbi_sync_dash: dashUrl || runUrl || previewUrl,
    orbi_cozy_nap: sleepUrl || previewUrl,
  };

  // Preserve authored strips and allow a manifest to correct mislabeled files.
  // These choices are shared by the wardrobe, lab and live overlay.
  for (const [key, url] of Object.entries(stripSheets)) {
    if (is24FpsStripShell || !actions[key]) actions[key] = url;
  }
  for (const [key, url] of Object.entries(clips)) {
    if (actions[key] !== stripSheets[key] || !actions[key]) actions[key] = url;
  }
  Object.assign(actions, overrides);
  for (const key of Object.keys(overrides)) {
    if (stripSheets[key] !== overrides[key]) delete stripSheets[key];
  }

  const presentationMode =
    SHELL_PRESENTATION_MODES[baseNoShimeji] ||
    SHELL_PRESENTATION_MODES[normalized] ||
    (rigManifest ? 'vector_rig' : 'sprite');

  const storePreviewUrl = !exists ? resolveStorePreviewUrl(normalized) : '';
  const effectivePreview = previewUrl || storePreviewUrl;

  return {
    shell_id: normalized,
    folder_name: folderName,
    source_root: sourceRoot,
    exists,
    is_installed: exists,
    is_store_preview: !exists && Boolean(storePreviewUrl),
    presentation_mode: presentationMode,
    is_24fps_strip_shell: is24FpsStripShell,
    strip_sheets: stripSheets,
    card_clips: cardClips(clips, overrides),
    declared_stills: [...new Set(Object.values(overrides).filter(url => /\.png$/i.test(url)))],
    preview_url: effectivePreview,
    portrait_url: portrait1kUrl || effectivePreview,
    idle_url: actions.idle || storePreviewUrl,
    walk_url: actions.walk,
    run_url: actions.run,
    dash_url: actions.dash,
    jump_url: actions.jump,
    fall_url: actions.fall,
    landing_url: actions.landing,
    climb_url: actions.climb,
    ceiling_url: actions.ceiling,
    crawl_url: actions.crawl,
    sit_url: actions.sit,
    sleep_url: actions.sleep,
    dragged_url: actions.dragged,
    cheer_url: actions.cheer,
    blush_url: actions.blush,
    special_url: actions.special,
    duel_url: actions.duel,
    forage_url: actions.forage,
    couple_urls: coupleUrls,
    actions: {
      ...actions,
      idle: actions.idle || storePreviewUrl,
      preview: effectivePreview,
    },
    shime_urls: shimeUrls,
    shime_map: shimeUrls,
    shime_frames: shimeUrls,
    has_shime_poses: Object.keys(shimeUrls).length > 0,
    visual_hooks: visualHooks,
    atlas_url: sheetAtlasUrl,
    strip_url: stripWalkUrl,
    rig_url: rigUrl,
    rig_manifest: rigManifest,
  };
}

function resolveAllShellBundles(shellIds, extraRoots = []) {
  const map = {};
  for (const id of shellIds) {
    map[id] = resolveShellSpriteBundle(id, extraRoots);
  }
  return map;
}

function resolveRecipeBundle(recipeId = 'eat_popcorn') {
  const safeId = String(recipeId || 'eat_popcorn').replace(/[^a-zA-Z0-9_-]/g, '');
  const dir = path.join(RECIPES_ASSETS_DIR, safeId);
  const stripPath = path.join(dir, `${safeId}_strip.png`);
  const gifPath = path.join(dir, `${safeId}.gif`);
  const metaPath = path.join(dir, 'recipe.json');
  const hookPath = path.join(dir, `${safeId}.hook.json`);
  let metadata = null;
  let visualHook = null;
  if (fs.existsSync(metaPath)) {
    try {
      metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (metadata && metadata.visual_hook && typeof metadata.visual_hook === 'object') {
        visualHook = metadata.visual_hook;
      }
    } catch (_) {
      metadata = null;
    }
  }
  if (!visualHook && fs.existsSync(hookPath)) {
    try {
      visualHook = JSON.parse(fs.readFileSync(hookPath, 'utf8'));
    } catch (_) {
      visualHook = null;
    }
  }
  return {
    recipe_id: safeId,
    exists: fs.existsSync(stripPath) && fs.existsSync(gifPath),
    strip_url: fs.existsSync(stripPath) ? pathToFileURL(stripPath).href : null,
    gif_url: fs.existsSync(gifPath) ? pathToFileURL(gifPath).href : null,
    metadata,
    visual_hook: visualHook,
  };
}

function computeWin32WorkArea(raw = {}, displayBounds = {}) {
  const baseWorkArea = displayBounds.workArea || {
    x: Number.isFinite(displayBounds.x) ? displayBounds.x : 0,
    y: Number.isFinite(displayBounds.y) ? displayBounds.y : 0,
    width: displayBounds.width || 1920,
    height: displayBounds.height || 1040,
  };
  const baseBounds = displayBounds.bounds || {
    x: Number.isFinite(displayBounds.x) ? displayBounds.x : (baseWorkArea.x ?? 0),
    y: Number.isFinite(displayBounds.y) ? displayBounds.y : (baseWorkArea.y ?? 0),
    width: displayBounds.width || baseWorkArea.width || 1920,
    height: displayBounds.height || 1080,
  };
  const originX = Number.isFinite(baseBounds.x) ? baseBounds.x : (Number.isFinite(baseWorkArea.x) ? baseWorkArea.x : 0);
  const originY = Number.isFinite(baseBounds.y) ? baseBounds.y : (Number.isFinite(baseWorkArea.y) ? baseWorkArea.y : 0);
  const explicitScale = Number(raw.scaleFactor || displayBounds.scaleFactor || 0);

  const dipScreenW = Math.max(320, Number(baseBounds.width || raw.screenW || 1920));
  const dipScreenH = Math.max(240, Number(baseBounds.height || raw.screenH || 1080));
  const rawScreenW = Math.max(320, Number(raw.screenW || (explicitScale > 0 ? Math.round(dipScreenW * explicitScale) : dipScreenW)));
  const rawScreenH = Math.max(240, Number(raw.screenH || (explicitScale > 0 ? Math.round(dipScreenH * explicitScale) : dipScreenH)));
  const scaleX = dipScreenW / rawScreenW;
  const scaleY = dipScreenH / rawScreenH;
  const effectiveScaleFactor = explicitScale > 0 ? explicitScale : Number((1 / Math.max(0.25, scaleX)).toFixed(2));

  let workX = originX;
  let workY = originY;
  let workW = dipScreenW;
  let workH = dipScreenH;

  const edge = Number(raw.edge ?? 3);
  const rc = raw.trayRect || {};
  const rawTrayTop = raw.trayTop ?? rc.top ?? (originY / Math.max(0.25, scaleY) + rawScreenH);
  const rawTrayBottom = raw.trayBottom ?? rc.bottom ?? (originY / Math.max(0.25, scaleY));
  const rawTrayLeft = raw.trayLeft ?? rc.left ?? (originX / Math.max(0.25, scaleX) + rawScreenW);
  const rawTrayRight = raw.trayRight ?? rc.right ?? (originX / Math.max(0.25, scaleX));

  const trayTopDip = Math.round((Number(rawTrayTop) - originY / Math.max(0.25, scaleY)) * scaleY);
  const trayBottomDip = Math.round((Number(rawTrayBottom) - originY / Math.max(0.25, scaleY)) * scaleY);
  const trayLeftDip = Math.round((Number(rawTrayLeft) - originX / Math.max(0.25, scaleX)) * scaleX);
  const trayRightDip = Math.round((Number(rawTrayRight) - originX / Math.max(0.25, scaleX)) * scaleX);

  if (edge === 3 && trayTopDip > 48 && trayTopDip <= dipScreenH) {
    workH = Math.max(240, Math.min(dipScreenH, trayTopDip));
  } else if (edge === 1 && trayBottomDip > 0 && trayBottomDip < dipScreenH - 120) {
    workY = originY + trayBottomDip;
    workH = Math.max(240, dipScreenH - trayBottomDip);
  } else if (edge === 0 && trayRightDip > 0 && trayRightDip < dipScreenW - 160) {
    workX = originX + trayRightDip;
    workW = Math.max(320, dipScreenW - trayRightDip);
  } else if (edge === 2 && trayLeftDip > 160 && trayLeftDip <= dipScreenW) {
    workW = Math.max(320, Math.min(dipScreenW, trayLeftDip));
  }

  return {
    platform: 'win32',
    autoHide: Boolean(raw.autoHide ?? raw.isAutoHide),
    edge,
    scaleFactor: effectiveScaleFactor,
    screenW: dipScreenW,
    screenH: dipScreenH,
    effectiveFloorY: workY + workH,
    workArea: {
      x: workX,
      y: workY,
      width: workW,
      height: workH,
    },
  };
}

const WIN32_TASKBAR_PY = [
  'import ctypes, json, time, sys',
  'from ctypes import wintypes',
  'try: ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))',
  'except Exception:',
  '  try: ctypes.windll.user32.SetProcessDPIAware()',
  '  except Exception: pass',
  'class RECT(ctypes.Structure): _fields_=[("l",ctypes.c_long),("t",ctypes.c_long),("r",ctypes.c_long),("b",ctypes.c_long)]',
  'class ABD(ctypes.Structure): _fields_=[("cb",wintypes.DWORD),("hwnd",wintypes.HWND),("msg",wintypes.UINT),("edge",wintypes.UINT),("rc",RECT),("lp",ctypes.c_ssize_t)]',
  'sh=ctypes.windll.shell32; u32=ctypes.windll.user32',
  'last=None',
  'while True:',
  '  d=ABD(); d.cb=ctypes.sizeof(ABD)',
  '  st=int(sh.SHAppBarMessage(4,ctypes.byref(d))); sh.SHAppBarMessage(5,ctypes.byref(d))',
  '  hw=u32.FindWindowW("Shell_TrayWnd",None); rc=RECT()',
  '  if hw: u32.GetWindowRect(hw,ctypes.byref(rc))',
  '  else: rc=d.rc',
  '  sw=int(u32.GetSystemMetrics(0)); sh_px=int(u32.GetSystemMetrics(1))',
  '  cur={"autoHide":bool(st&1),"edge":int(d.edge),"screenW":sw,"screenH":sh_px,"trayTop":int(rc.t),"trayBottom":int(rc.b),"trayLeft":int(rc.l),"trayRight":int(rc.r)}',
  '  if cur!=last:',
  '    sys.stdout.write(json.dumps(cur)+"\\n"); sys.stdout.flush(); last=cur',
  '  time.sleep(0.12)',
].join('\n');

class Win32TaskbarTracker extends EventEmitter {
  constructor() {
    super();
    this.proc = null;
    this.buf = '';
    this.latestState = null;
    this.displayBounds = { width: 1920, height: 1080, workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
  }

  updateDisplayBounds(displayBounds) {
    if (displayBounds && typeof displayBounds === 'object') {
      this.displayBounds = displayBounds;
    }
  }

  start(fallbackDisplayBounds = { width: 1920, height: 1080, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }) {
    this.updateDisplayBounds(fallbackDisplayBounds);
    const wa = this.displayBounds.workArea || { x: 0, y: 0, width: 1920, height: 1040 };
    this.latestState = {
      platform: process.platform,
      autoHide: false,
      effectiveFloorY: (wa.y || 0) + (wa.height || 1040),
      workArea: wa,
    };
    if (this.proc) return;
    if (process.platform !== 'win32') {
      return;
    }

    try {
      this.proc = spawn('python', ['-u', '-c', WIN32_TASKBAR_PY], {
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      });
      this.proc.stdout.setEncoding('utf8');
      this.proc.stdout.on('data', (chunk) => {
        this.buf += chunk;
        let idx;
        while ((idx = this.buf.indexOf('\n')) !== -1) {
          const line = this.buf.slice(0, idx).trim();
          this.buf = this.buf.slice(idx + 1);
          if (!line) continue;
          try {
            const raw = JSON.parse(line);
            const computed = computeWin32WorkArea(raw, this.displayBounds);
            this.latestState = computed;
            this.emit('floorChanged', computed);
          } catch (_) {}
        }
      });
      this.proc.on('error', () => {
        this.proc = null;
      });
      this.proc.on('exit', () => {
        this.proc = null;
      });
    } catch (_) {
      this.proc = null;
    }
  }

  stop() {
    if (!this.proc) return;
    try {
      this.proc.kill();
    } catch (_) {}
    this.proc = null;
  }
}

function compileStudioUploadBundle(payload = {}, customOutputRoot = null) {
  const safeId = String(payload.character_id || payload.shellId || payload.shellName || 'studio_custom')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '') || 'studio_custom';
  const rawPipe = String(payload.pipeline || payload.format || 'STRIP_1XN').trim().toUpperCase().replace(/-/g, '_');
  const pipeAliases = {
    GIF: 'GIF',
    STRIP1XN: 'STRIP_1XN',
    STRIP_1XN: 'STRIP_1XN',
    CEL24FPS: 'CEL_24FPS',
    CEL_24FPS: 'CEL_24FPS',
    ATLAS6X6: 'ATLAS_6X6',
    ATLAS_6X6: 'ATLAS_6X6',
    VECTORRIG: 'VECTOR_RIG',
    VECTOR_RIG: 'VECTOR_RIG',
  };
  const pipeline = pipeAliases[rawPipe] || 'STRIP_1XN';
  const recipe = String(payload.recipe || 'eat_popcorn');
  const rootDir = customOutputRoot || V2_CHARACTERS_DIR;
  registerStudioCharacterRoot(rootDir);
  const outDir = path.join(rootDir, safeId);
  const dirAlreadyExisted = fs.existsSync(outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const rawFilename = String(payload.filename || payload.fileName || '');
  const rawBase64 = payload.base64_data || payload.base64Data || payload.dataBase64 || '';
  let inputFilePath = null;
  if (typeof payload.data_url === 'string' && payload.data_url.startsWith('data:')) {
    const commaIdx = payload.data_url.indexOf(',');
    if (commaIdx > 0) {
      const header = payload.data_url.slice(0, commaIdx).toLowerCase();
      const b64 = payload.data_url.slice(commaIdx + 1);
      const ext = header.includes('image/gif') || rawFilename.toLowerCase().endsWith('.gif')
        ? '.gif'
        : '.png';
      inputFilePath = path.join(outDir, `uploaded_source${ext}`);
      fs.writeFileSync(inputFilePath, Buffer.from(b64, 'base64'));
    }
  } else if (typeof rawBase64 === 'string' && rawBase64.length > 0) {
    const ext = rawFilename.toLowerCase().endsWith('.gif') ? '.gif' : '.png';
    inputFilePath = path.join(outDir, `uploaded_source${ext}`);
    fs.writeFileSync(inputFilePath, Buffer.from(rawBase64, 'base64'));
  }

  const args = [
    PIPELINE_CLI_PY,
    'studio-compile',
    '--character-id',
    safeId,
    '--pipeline',
    pipeline,
    '--recipe',
    recipe,
    '--output-dir',
    outDir,
  ];
  if (inputFilePath) {
    args.push('--input-file', inputFilePath);
    if (Number(payload.frame_count) > 0) {
      args.push('--input-frames', String(Math.trunc(Number(payload.frame_count))));
    }
  }
  if (payload.visual_hook) {
    args.push(
      '--visual-hook-json',
      typeof payload.visual_hook === 'string' ? payload.visual_hook : JSON.stringify(payload.visual_hook)
    );
  }

  return new Promise((resolve, reject) => {
    const py = spawn('python', args, {
      cwd: GHOST_V2_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let out = '';
    let err = '';
    py.stdout.setEncoding('utf8');
    py.stderr.setEncoding('utf8');
    py.stdout.on('data', (c) => { out += c; });
    py.stderr.on('data', (c) => { err += c; });
    py.on('error', reject);
    py.on('close', (code) => {
      if (code !== 0) {
        if (!dirAlreadyExisted) {
          try {
            fs.rmSync(outDir, { recursive: true, force: true });
          } catch (_) {}
        }
        let detail = (err || out || '').trim();
        try {
          const parsedErr = JSON.parse(detail);
          if (parsedErr && parsedErr.error) detail = parsedErr.error;
        } catch (_) {}
        reject(new Error(`Studio compile failed (exit ${code}): ${detail}`));
        return;
      }
      try {
        const parsed = JSON.parse(out.trim());
        resolve({
          ...parsed,
          resolved_bundle: resolveShellSpriteBundle(safeId, [rootDir]),
        });
      } catch (parseErr) {
        reject(new Error(`Failed to parse studio-compile JSON: ${parseErr.message}`));
      }
    });
  });
}

function findHostBridgeBinary() {
  const exeName = process.platform === 'win32' ? 'host_bridge.exe' : 'host_bridge';
  const candidates = [
    path.join(REPO_ROOT, 'engine', 'target', 'release', exeName),
    path.join(REPO_ROOT, 'engine', 'target', 'debug', exeName),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

class HostBridgeProcess {
  constructor(options = {}) {
    this.binaryPath = options.binaryPath || findHostBridgeBinary();
    this.httpPort = options.httpPort || 0;
    this.width = options.width || 1920;
    this.height = options.height || 1040;
    this.dataDir = options.dataDir || null;
    this.settingsPath = options.settingsPath || null;
    this.ephemeral = Boolean(options.ephemeral);
    this.token = options.token || process.env.GHOSTSHELL_BRIDGE_TOKEN || null;
    if (!this.token && this.httpPort > 0) {
      this.token = crypto.randomBytes(32).toString('hex');
    }
    this.proc = null;
    this.nextId = 1;
    this.pending = new Map();
    this.stdoutBuffer = '';
    this.cachedApiKeys = {};
    this.keySaveIds = new Map();
  }

  start() {
    if (this.proc) return;
    if (!fs.existsSync(this.binaryPath)) {
      throw new Error(`Native Rust host_bridge binary not found at: ${this.binaryPath}`);
    }

    const args = ['--width', String(this.width), '--height', String(this.height)];
    if (this.httpPort > 0) {
      args.push('--http', String(this.httpPort));
    }
    if (this.ephemeral) {
      args.push('--ephemeral');
    }
    if (this.dataDir) {
      args.push('--data-dir', this.dataDir);
    }
    if (this.settingsPath) {
      args.push('--settings-path', this.settingsPath);
    }

    if (!this.token && this.httpPort > 0) {
      this.token = crypto.randomBytes(32).toString('hex');
    }

    const env = { ...process.env };
    if (this.token) {
      env.GHOSTSHELL_BRIDGE_TOKEN = this.token;
    }

    this.proc = spawn(this.binaryPath, args, {
      cwd: GHOST_V2_ROOT,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env,
    });

    const connection = this.proc;
    this.stdoutBuffer = '';
    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      if (this.proc !== connection) return;
      this.stdoutBuffer += chunk;
      let idx;
      while ((idx = this.stdoutBuffer.indexOf('\n')) !== -1) {
        const line = this.stdoutBuffer.slice(0, idx).trim();
        this.stdoutBuffer = this.stdoutBuffer.slice(idx + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          const pendingReq = this.pending.get(msg.id);
          if (pendingReq) {
            clearTimeout(pendingReq.timer);
            this.pending.delete(msg.id);
            if (msg.error) {
              pendingReq.reject(new Error(`${msg.error.message} (code ${msg.error.code})`));
            } else {
              pendingReq.resolve(msg.result);
            }
          }
        } catch (_) {}
      }
    });

    this.proc.on('exit', (code) => {
      for (const [id, req] of this.pending) {
        if (req.connection !== connection) continue;
        this.pending.delete(id);
        clearTimeout(req.timer);
        req.reject(new Error(`host_bridge exited with code ${code}`));
      }
      if (this.proc === connection) this.proc = null;
    });
  }

  call(method, params = {}, timeoutMs = 25000) {
    if (!this.proc) {
      this.start();
    }
    const id = this.nextId++;
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
    const response = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`RPC timeout after ${timeoutMs}ms calling ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer, connection: this.proc });
      this.proc.stdin.write(payload, 'utf8');
    });
    if (method !== 'ai.set_key' && method !== 'ai.set_api_key') return response;
    const name = String(params.provider || '').trim().toLowerCase();
    if (name === 'antigravity') return response;
    const provider = name === 'openai' ? 'chatgpt' : name;
    const value = String(params.key ?? params.api_key ?? '').trim();
    return response.then(result => {
      // A slower discovery reply must not undo a newer confirmed removal.
      if (result?.success && id > (this.keySaveIds.get(provider) || 0)) {
        this.keySaveIds.set(provider, id);
        if (value) this.cachedApiKeys[provider] = value;
        else delete this.cachedApiKeys[provider];
      }
      return result;
    });
  }

  stop() {
    if (!this.proc) return;
    try {
      this.proc.stdin.end();
      this.proc.kill();
    } catch (_) {}
    this.proc = null;
  }
}

/**
 * Computes the normalized [0..1] system-tray clock/notification mask rectangle across
 * arbitrary DPI scale factors and taskbar docking edges (`0=left`, `1=top`, `2=right`, `3=bottom`).
 */
function computeTaskbarClockMaskRect(displayInfo = {}) {
  const bounds = displayInfo.bounds || { x: 0, y: 0, width: 1920, height: 1080 };
  const workArea = displayInfo.workArea || bounds;
  const bw = Math.max(1, Number(bounds.width || 1920));
  const bh = Math.max(1, Number(bounds.height || 1080));
  const bx = Number(bounds.x || 0);
  const by = Number(bounds.y || 0);
  const wx = Number(workArea.x ?? bx);
  const wy = Number(workArea.y ?? by);
  const ww = Number(workArea.width || bw);
  const wh = Number(workArea.height || bh);

  const topInset = Math.max(0, (wy - by) / bh);
  const bottomInset = Math.max(0, (by + bh - (wy + wh)) / bh);
  const leftInset = Math.max(0, (wx - bx) / bw);
  const rightInset = Math.max(0, (bx + bw - (wx + ww)) / bw);
  const explicitEdge = displayInfo.edge !== undefined && displayInfo.edge !== null ? Number(displayInfo.edge) : null;
  const platform = displayInfo.platform || process.platform;

  if (platform === 'darwin' && explicitEdge === null) {
    return {
      edge: 'top',
      xMin: 0.76,
      xMax: 1.0,
      yMin: 0.0,
      yMax: Math.min(0.22, Math.max(0.06, topInset + 0.02)),
    };
  }

  if (explicitEdge === 1 || (explicitEdge === null && topInset > 0.015 && topInset >= bottomInset)) {
    return {
      edge: 'top',
      xMin: 0.76,
      xMax: 1.0,
      yMin: 0.0,
      yMax: Math.min(0.25, Math.max(0.10, topInset + 0.02)),
    };
  }

  if (explicitEdge === 0 || (explicitEdge === null && leftInset > 0.015 && leftInset >= rightInset)) {
    return {
      edge: 'left',
      xMin: 0.0,
      xMax: Math.min(0.28, Math.max(0.12, leftInset + 0.02)),
      yMin: 0.80,
      yMax: 1.0,
    };
  }

  if (explicitEdge === 2 || (explicitEdge === null && rightInset > 0.015)) {
    const span = Math.min(0.28, Math.max(0.12, rightInset + 0.02));
    return {
      edge: 'right',
      xMin: 1.0 - span,
      xMax: 1.0,
      yMin: 0.80,
      yMax: 1.0,
    };
  }

  const bottomSpan = Math.min(0.25, Math.max(0.10, bottomInset + 0.02));
  return {
    edge: 'bottom',
    xMin: 0.76,
    xMax: 1.0,
    yMin: 1.0 - bottomSpan,
    yMax: 1.0,
  };
}

/**
 * Computes an 8x8 perceptual luma region hash while dynamically masking out the OS
 * taskbar/menu-bar clock region regardless of DPI scaling or docking edge.
 */
function computePerceptualRegionHash(pixelBuf, width, height, opts = {}) {
  if (!pixelBuf || width <= 0 || height <= 0) return '0000000000000000';
  const mask = opts.maskRect || computeTaskbarClockMaskRect(opts.displayInfo || {});
  const isRgba = opts.pixelFormat === 'rgba';
  const gridCols = 8;
  const gridRows = 8;
  const cellSums = new Float64Array(gridCols * gridRows);
  const cellCounts = new Uint32Array(gridCols * gridRows);
  const stepX = Math.max(1, Math.floor(width / 64));
  const stepY = Math.max(1, Math.floor(height / 64));

  for (let y = 0; y < height; y += stepY) {
    const ny = y / height;
    const gy = Math.min(gridRows - 1, Math.floor(ny * gridRows));
    for (let x = 0; x < width; x += stepX) {
      const nx = x / width;
      if (nx >= mask.xMin && nx <= mask.xMax && ny >= mask.yMin && ny <= mask.yMax) {
        continue;
      }
      const gx = Math.min(gridCols - 1, Math.floor(nx * gridCols));
      const off = (y * width + x) * 4;
      if (off + 2 < pixelBuf.length) {
        const r = isRgba ? pixelBuf[off] : pixelBuf[off + 2];
        const g = pixelBuf[off + 1];
        const b = isRgba ? pixelBuf[off + 2] : pixelBuf[off];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const cellIdx = gy * gridCols + gx;
        cellSums[cellIdx] += luma;
        cellCounts[cellIdx] += 1;
      }
    }
  }

  const means = new Float64Array(64);
  let totalMean = 0;
  for (let i = 0; i < 64; i++) {
    means[i] = cellCounts[i] > 0 ? cellSums[i] / cellCounts[i] : 0;
    totalMean += means[i];
  }
  const avg = totalMean / 64.0;
  let hex = '';
  for (let nibble = 0; nibble < 16; nibble++) {
    let v = 0;
    for (let bit = 0; bit < 4; bit++) {
      if (means[nibble * 4 + bit] >= avg) {
        v |= 1 << bit;
      }
    }
    hex += v.toString(16);
  }
  return hex;
}

function isRealCloudKey(rawKey) {
  if (!rawKey || typeof rawKey !== 'string') return false;
  const trimmed = rawKey.trim();
  if (trimmed.length < 20) return false;
  if (trimmed.startsWith('test-paid-') || trimmed.startsWith('sk-test-offline') || trimmed.startsWith('AIzaSyTest')) {
    return false;
  }
  return true;
}

function resolvePersistedProviderApiKey(bridge, provider) {
  const norm = String(provider || '').toLowerCase();
  if (bridge && bridge.cachedApiKeys && isRealCloudKey(bridge.cachedApiKeys[norm])) {
    return bridge.cachedApiKeys[norm].trim();
  }
  if (bridge && bridge.dataDir) {
    try {
      const storePath = path.join(bridge.dataDir, 'state_store.json');
      if (fs.existsSync(storePath)) {
        const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
        const map = parsed?.api_keys || {};
        const candidate = map[norm] || (norm === 'chatgpt' ? map.openai : null);
        if (isRealCloudKey(candidate)) {
          return candidate.trim();
        }
      }
    } catch (_) {}
  }
  if (norm === 'chatgpt' || norm === 'openai') {
    if (isRealCloudKey(process.env.OPENAI_API_KEY)) return process.env.OPENAI_API_KEY.trim();
  }
  if (norm === 'gemini') {
    const envGem = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (isRealCloudKey(envGem)) return envGem.trim();
  }
  return null;
}

function httpPostBuffer(targetUrl, headers, bodyBuf, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const mod = parsed.protocol === 'http:' ? http : https;
    const req = mod.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': bodyBuf.length,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode || 0, body: text });
        });
      },
    );
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Audio transcription HTTP timeout after ${timeoutMs}ms`));
    });
    req.on('error', reject);
    req.write(bodyBuf);
    req.end();
  });
}

async function transcribeViaOpenAiWhisper(wavBuf, apiKey, endpointOverride) {
  const boundary = `----GhostNShellAudio${crypto.randomBytes(12).toString('hex')}`;
  const pre = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="model"\r\n\r\nwhisper-1\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="voice.wav"\r\n` +
      `Content-Type: audio/wav\r\n\r\n`,
    'utf8',
  );
  const post = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const bodyBuf = Buffer.concat([pre, wavBuf, post]);
  const url = endpointOverride || 'https://api.openai.com/v1/audio/transcriptions';
  const res = await httpPostBuffer(
    url,
    {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    bodyBuf,
  );
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`OpenAI Whisper HTTP ${res.status}: ${res.body.slice(0, 200)}`);
  }
  const parsed = JSON.parse(res.body);
  const transcript = String(parsed.text || '').trim();
  return { ok: Boolean(transcript), transcript, engine: 'openai_whisper' };
}

async function transcribeViaGeminiAudio(wavBase64, mimeType, apiKey, endpointOverride) {
  const baseUrl =
    endpointOverride ||
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
  const sep = baseUrl.includes('?') ? '&' : '?';
  const url = endpointOverride ? baseUrl : `${baseUrl}${sep}key=${encodeURIComponent(apiKey)}`;
  const payload = JSON.stringify({
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: 'Transcribe the spoken words in this audio clip verbatim. Reply ONLY with the plain transcript text, or an empty string if no speech is audible.',
          },
          {
            inlineData: {
              mimeType: mimeType || 'audio/wav',
              data: wavBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.0,
      maxOutputTokens: 256,
    },
  });
  const headers = { 'Content-Type': 'application/json' };
  if (endpointOverride) {
    headers['x-goog-api-key'] = apiKey;
  }
  const res = await httpPostBuffer(url, headers, Buffer.from(payload, 'utf8'));
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Gemini Audio STT HTTP ${res.status}: ${res.body.slice(0, 200)}`);
  }
  const parsed = JSON.parse(res.body);
  const parts = parsed?.candidates?.[0]?.content?.parts || [];
  const transcript = parts
    .map((p) => p?.text || '')
    .join(' ')
    .trim();
  return { ok: Boolean(transcript), transcript, engine: 'gemini_audio' };
}

function transcribeViaWin32SystemSpeech(wavBuf) {
  return new Promise((resolve) => {
    const tmpWav = path.join(
      os.tmpdir(),
      `ghostnshell_voice_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.wav`,
    );
    const cleanup = () => {
      try {
        if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
      } catch (_) {}
    };
    try {
      fs.writeFileSync(tmpWav, wavBuf);
    } catch (writeErr) {
      cleanup();
      resolve({ ok: false, transcript: '', engine: 'win32_system_speech', error: writeErr.message });
      return;
    }

    const psScript = [
      '$ErrorActionPreference = "Stop"',
      'try {',
      '  Add-Type -AssemblyName System.Speech',
      '  $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine',
      '  try {',
      '    $rec.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))',
      '    $rec.SetInputToWaveFile($env:GHOST_STT_WAV)',
      '    $res = $rec.Recognize([TimeSpan]::FromSeconds(6))',
      '    $txt = if ($null -ne $res -and $null -ne $res.Text) { $res.Text.Trim() } else { "" }',
      '    @{ ok = [bool]($txt.Length -gt 0); transcript = $txt; engine = "win32_system_speech" } | ConvertTo-Json -Compress',
      '  } finally {',
      '    $rec.Dispose()',
      '  }',
      '} catch {',
      '  @{ ok = $false; transcript = ""; engine = "win32_system_speech"; error = $_.Exception.Message } | ConvertTo-Json -Compress',
      '}',
    ].join('; ');

    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
      env: { ...process.env, GHOST_STT_WAV: tmpWav },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let out = '';
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (c) => {
      out += c;
    });
    const killTimer = setTimeout(() => {
      try {
        ps.kill();
      } catch (_) {}
    }, 10000);
    ps.on('error', (err) => {
      clearTimeout(killTimer);
      cleanup();
      resolve({ ok: false, transcript: '', engine: 'win32_system_speech', error: err.message });
    });
    ps.on('close', () => {
      clearTimeout(killTimer);
      cleanup();
      try {
        const trimmed = out.trim();
        const lastLine = trimmed.split(/\r?\n/).pop() || '';
        const parsed = JSON.parse(lastLine);
        resolve({
          ok: Boolean(parsed.ok && parsed.transcript),
          transcript: String(parsed.transcript || '').trim(),
          engine: 'win32_system_speech',
          reason: parsed.transcript ? undefined : parsed.error || 'no_speech_detected',
        });
      } catch (e) {
        resolve({ ok: false, transcript: '', engine: 'win32_system_speech', error: e.message });
      }
    });
  });
}

/**
 * Transcribes a PCM 16kHz `.wav` buffer without relying on Chromium's non-functional
 * `webkitSpeechRecognition` network API inside Electron:
 *  1. OpenAI Whisper (`/v1/audio/transcriptions`) when a ChatGPT/OpenAI key is configured
 *  2. Gemini Multimodal Audio (`generateContent`) when a Gemini key is configured
 *  3. Offline Windows `System.Speech.Recognition.SpeechRecognitionEngine` on `win32`
 */
async function transcribeAudioBuffer(options = {}) {
  const rawB64 = String(options.wavBase64 || options.audioBase64 || '')
    .replace(/^data:audio\/[a-z0-9.+-]+;base64,/i, '')
    .trim();
  if (!rawB64) {
    return { ok: false, transcript: '', error: 'Empty audio buffer' };
  }
  const wavBuf = Buffer.from(rawB64, 'base64');
  if (wavBuf.length < 44) {
    return { ok: false, transcript: '', error: 'Audio clip too short (< 44-byte WAV header)' };
  }
  const mimeType = options.mimeType || 'audio/wav';
  const bridge = options.bridge || null;

  const openAiKey = options.openAiKey || resolvePersistedProviderApiKey(bridge, 'chatgpt');
  if (isRealCloudKey(openAiKey) || options.openaiEndpointOverride) {
    try {
      const res = await transcribeViaOpenAiWhisper(
        wavBuf,
        openAiKey || 'local-override-key',
        options.openaiEndpointOverride,
      );
      if (res.ok || options.openaiEndpointOverride) return res;
    } catch (_) {}
  }

  const geminiKey = options.geminiKey || resolvePersistedProviderApiKey(bridge, 'gemini');
  if (isRealCloudKey(geminiKey) || options.geminiEndpointOverride) {
    try {
      const res = await transcribeViaGeminiAudio(
        rawB64,
        mimeType,
        geminiKey || 'local-override-key',
        options.geminiEndpointOverride,
      );
      if (res.ok || options.geminiEndpointOverride) return res;
    } catch (_) {}
  }

  if (process.platform === 'win32') {
    return transcribeViaWin32SystemSpeech(wavBuf);
  }

  return {
    ok: false,
    transcript: '',
    engine: 'unavailable',
    error: 'Configure a Gemini or ChatGPT API key in AI Hub to enable speech transcription on this OS.',
  };
}

function getHalDiagnostics() {
  return {
    platform: process.platform,
    arch: process.arch,
    release: os.release(),
    availableDiskBytes: getAvailableDiskBytes(),
    osTelemetry: sampleOsTelemetry(),
    hostBridgeBinary: findHostBridgeBinary(),
    hostBridgeExists: fs.existsSync(findHostBridgeBinary()),
    legacyCharactersDirExists: fs.existsSync(LEGACY_CHARACTERS_DIR),
    androidCharactersDirExists: fs.existsSync(ANDROID_CHARACTERS_DIR),
    v2CharactersDirExists: fs.existsSync(V2_CHARACTERS_DIR),
  };
}

function isShellAssetAvailable(shellId, extraRoots = []) {
  const normalized = String(shellId || '').toLowerCase().trim();
  if (!normalized) return false;
  if (normalized === 'toko' || normalized === 'aria' || normalized === 'toko_shimeji') {
    return true;
  }
  const { allDirs } = locateCharacterDirectories(normalized, extraRoots);
  if (allDirs.length > 0) return true;
  const packsDir = path.join(REPO_ROOT, 'packs');
  for (const cand of candidateFolderNames(normalized)) {
    if (fs.existsSync(path.join(packsDir, cand))) return true;
  }
  return false;
}

module.exports = {
  GHOST_V2_ROOT,
  LEGACY_CHARACTERS_DIR,
  ANDROID_CHARACTERS_DIR,
  V2_CHARACTERS_DIR,
  RECIPES_ASSETS_DIR,
  FULL_24FPS_STRIP_SHELL_IDS,
  buildInlineTrayIconDataUrl,
  registerStudioCharacterRoot,
  refreshImportedPacks,
  sampleOsTelemetry,
  getAvailableDiskBytes,
  getOverlayWindowConfig,
  getHubWindowConfig,
  applyOverlayClickThrough,
  resolveShellSpriteBundle,
  isShellAssetAvailable,
  resolveAllShellBundles,
  resolveRecipeBundle,
  computeWin32WorkArea,
  computeTaskbarClockMaskRect,
  computePerceptualRegionHash,
  transcribeAudioBuffer,
  Win32TaskbarTracker,
  compileStudioUploadBundle,
  findHostBridgeBinary,
  HostBridgeProcess,
  getHalDiagnostics,
  INSTALLED_PACKS_DIR,
  listShellModules,
  installShellModule,
  uninstallShellModule,
};
