'use strict';

/**
 * GhostNShell 2.0 — Comprehensive Desktop Host, 7-View DOM, Multimodal/OODA & 15-Tool Live MCP Smoke Suite (`smoke_test.js`)
 *
 * Deeply verifies:
 * 1. Zero raw Unicode emojis across all `.js`, `.html`, and `.css` files in `apps/desktop/`.
 * 2. Windows (`win32`) & macOS (`darwin`) HAL configs, real OS CPU/RAM/disk telemetry,
 *    and `Win32TaskbarTracker` auto-hide work-area delta detection.
 * 3. Canonical active catalog (including Female Draco `"Draco Malfoy (Slytherin Heiress)"`,
 *    `draco_24fps`, `antigravity_ta_24fps`, `antigravity_witch_24fps` ) + non-duplicating multi-directory sprite & recipe resolution.
 * 4. Real execution of all 7 ES-module Desktop views (`onboarding`, `wardrobe_store`,
 *    `ai_budget`, `swarm_studio`, `settings_cascade`, `lab_studio`, `overlay_runtime`),
 *    including Base64 PNG upload slicing in Studio Step 4 (`47 -> 48` shells) and
 *    View 7 Observer Mode (`engine.get_snapshots` only, zero double `engine.tick`).
 * 5. Transparent Desktop Overlay (`OverlayStageController`):
 *    - Click-through mouse lockup prevention across `pointerleave`, `pointerup`, `pointercancel`, and `window.blur`
 *    - `PerformanceMode` enforcement (`HighestPerformance` -> 120 FPS / Aura Off, `Custom` -> 30 FPS throttle)
 *    - 5 Liquid-Glass Themes (`Obsidian`, `Aurora`, `Sakura`, `Solaris`, `Cyber`) & 35 Shimeji Actions
 *    - Procedural Vector Rig `<canvas>` drawing & non-destructive `eat_popcorn` prop overlay
 *    - Exact 3-case Chat Dialog vs Button Tray & `min(300s, 5s * 2^k)` exponential bubble snooze FSM
 * 6. True AI OODA background controller (`5-60s` adaptive cadence, `<4`-bit tray-clock hash jitter suppression,
 *    `3-min` AFK dormancy) + Multimodal Sensory (`ui.multimodal` & `ai.chat`).
 * 7. Live `/agy-customizations` 15-tool stdio MCP -> HTTP `host_bridge` relay, including
 *    `AntigravitySession` lease verification and Priority-3 `UserGrab` preemption.
 */

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const {
  registerStudioCharacterRoot,
  getAvailableDiskBytes,
  getOverlayWindowConfig,
  getHubWindowConfig,
  buildInlineTrayIconDataUrl,
  sampleOsTelemetry,
  computeWin32WorkArea,
  computeTaskbarClockMaskRect,
  Win32TaskbarTracker,
  resolveAllShellBundles,
  resolveShellSpriteBundle,
  resolveRecipeBundle,
  compileStudioUploadBundle,
  HostBridgeProcess,
} = require('./platform_hal');

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

/**
 * Generates a valid uncompressed RGBA PNG buffer (pure Node stdlib `zlib`) for testing
 * real Studio Base64 PNG upload decoding & frame slicing.
 */
function buildTestPngBuffer(width = 64, height = 32) {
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
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = 1 + width * 4;
  const raw = Buffer.alloc(rowStride * height);
  for (let y = 0; y < height; y += 1) {
    const rowOff = y * rowStride;
    raw[rowOff] = 0; // filter None
    for (let x = 0; x < width; x += 1) {
      const px = rowOff + 1 + x * 4;
      raw[px] = 129;
      raw[px + 1] = 140;
      raw[px + 2] = 248;
      raw[px + 3] = 255;
    }
  }
  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function collectFilesRecursive(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, exts));
    } else if (exts.includes(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

class MockCanvasContext2D {
  constructor() {
    this.ops = 0;
    this.fillStyle = '';
    this.strokeStyle = '';
    this.lineWidth = 1;
    this.globalAlpha = 1;
  }
  clearRect() { this.ops += 1; }
  save() { this.ops += 1; }
  restore() { this.ops += 1; }
  translate() { this.ops += 1; }
  rotate() { this.ops += 1; }
  scale() { this.ops += 1; }
  beginPath() { this.ops += 1; }
  closePath() { this.ops += 1; }
  moveTo() { this.ops += 1; }
  lineTo() { this.ops += 1; }
  arc() { this.ops += 1; }
  ellipse() { this.ops += 1; }
  quadraticCurveTo() { this.ops += 1; }
  bezierCurveTo() { this.ops += 1; }
  rect() { this.ops += 1; }
  roundRect() { this.ops += 1; }
  fill() { this.ops += 1; }
  stroke() { this.ops += 1; }
  fillRect() { this.ops += 1; }
  drawImage() { this.ops += 1; }
  getImageData(_x, _y, w, h) {
    const data = new Uint8ClampedArray(Math.max(1, w * h * 4));
    for (let i = 0; i < data.length; i += 4) {
      data[i] = (i * 17) & 0xff;
      data[i + 1] = (i * 31) & 0xff;
      data[i + 2] = (i * 47) & 0xff;
      data[i + 3] = 255;
    }
    return { data };
  }
  createRadialGradient() {
    return { addColorStop() {} };
  }
  createLinearGradient() {
    return { addColorStop() {} };
  }
}

/**
 * Minimal queryable DOM element for testing real ES-module view & overlay renderers in Node.
 */
class MiniElement {
  constructor(tagName = 'div') {
    this.tagName = String(tagName).toUpperCase();
    this._innerHTML = '';
    this.textContent = '';
    this.value = '';
    this.checked = false;
    this.className = '';
    this.id = '';
    this.src = '';
    this.alt = '';
    this.title = '';
    this.width = 112;
    this.height = 112;
    this.videoWidth = 640;
    this.videoHeight = 360;
    this.isConnected = true;
    this.files = [];
    this.parentNode = null;
    this.dataset = {};
    this.attributes = {};
    this.style = {};
    this.children = [];
    this.listeners = new Map();
    this._queryIndex = new Map();
    this._ctx2d = null;
    this.classList = {
      add: (...cls) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        cls.forEach((c) => set.add(c));
        this.className = Array.from(set).join(' ');
      },
      remove: (...cls) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        cls.forEach((c) => set.delete(c));
        this.className = Array.from(set).join(' ');
      },
      toggle: (c, force) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        const shouldAdd = force !== undefined ? Boolean(force) : !set.has(c);
        if (shouldAdd) set.add(c); else set.delete(c);
        this.className = Array.from(set).join(' ');
      },
      contains: (c) => this.className.split(/\s+/).includes(c),
    };
  }

  getContext(kind) {
    if (kind === '2d') {
      if (!this._ctx2d) this._ctx2d = new MockCanvasContext2D();
      return this._ctx2d;
    }
    return null;
  }

  toDataURL() {
    return 'data:image/jpeg;base64,ZmFrZV9mcmFtZQ==';
  }

  async play() {}

  get innerHTML() {
    return this._innerHTML;
  }

  set innerHTML(html) {
    this._innerHTML = String(html || '');
    this._parseTags(this._innerHTML);
  }

  _parseTags(html) {
    this.children = [];
    this._queryIndex.clear();
    const tagRe = /<([a-zA-Z0-9-]+)([^>]*)>/g;
    let match;
    while ((match = tagRe.exec(html)) !== null) {
      const tag = match[1];
      if (tag.startsWith('/')) continue;
      const attrStr = match[2] || '';
      const el = new MiniElement(tag);
      el.parentNode = this;
      const attrRe = /([a-zA-Z0-9_:-]+)(?:="([^"]*)")?/g;
      let am;
      while ((am = attrRe.exec(attrStr)) !== null) {
        const k = am[1];
        const v = am[2] !== undefined ? am[2] : '';
        el.attributes[k] = v;
        if (k === 'id') el.id = v;
        if (k === 'class') el.className = v;
        if (k === 'value') el.value = v;
        if (k === 'checked') el.checked = true;
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          el.dataset[camel] = v;
        }
      }
      if (tag.toLowerCase() === 'select') {
        const afterIdx = match.index + match[0].length;
        const closeIdx = html.indexOf('</select>', afterIdx);
        const body = closeIdx >= 0 ? html.slice(afterIdx, closeIdx) : '';
        const optRe = /<option([^>]*)>/g;
        let om;
        let firstVal = '';
        let selectedVal = null;
        while ((om = optRe.exec(body)) !== null) {
          const oa = om[1] || '';
          const vm = /value="([^"]*)"/.exec(oa);
          const val = vm ? vm[1] : '';
          if (!firstVal) firstVal = val;
          if (/\bselected\b/.test(oa)) selectedVal = val;
        }
        el.value = selectedVal !== null ? selectedVal : firstVal;
      } else if (tag.toLowerCase() === 'textarea') {
        const afterIdx = match.index + match[0].length;
        const closeIdx = html.indexOf('</textarea>', afterIdx);
        if (closeIdx >= 0) {
          el.value = html.slice(afterIdx, closeIdx);
        }
      }
      this.children.push(el);
      if (el.id) {
        this._queryIndex.set(`#${el.id}`, el);
      }
    }
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }

  setAttribute(name, val) {
    this.attributes[name] = String(val);
    if (name === 'id') this.id = String(val);
    if (name === 'class') this.className = String(val);
  }

  appendChild(child) {
    if (child && typeof child === 'object') {
      child.parentNode = this;
      this.children.push(child);
    }
    return child;
  }

  append(...nodes) {
    nodes.forEach((n) => this.appendChild(n));
  }

  remove() {
    this.isConnected = false;
    if (this.parentNode && Array.isArray(this.parentNode.children)) {
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    }
  }

  focus() {}
  setSelectionRange() {}

  matchesSimpleSelector(sel) {
    const trimmed = sel.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('#')) return this.id === trimmed.slice(1);
    if (trimmed.startsWith('[')) {
      const exactMatch = /^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/.exec(trimmed);
      if (exactMatch) {
        const attrKey = exactMatch[1];
        const expected = exactMatch[2];
        const actual = this.getAttribute(attrKey) ?? (attrKey.startsWith('data-')
          ? this.dataset[attrKey.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())]
          : null);
        return String(actual ?? '') === expected;
      }
      const presenceMatch = /^\[([a-zA-Z0-9_-]+)\]$/.exec(trimmed);
      if (presenceMatch) {
        const attrKey = presenceMatch[1];
        return this.getAttribute(attrKey) !== null || (attrKey.startsWith('data-')
          && this.dataset[attrKey.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] !== undefined);
      }
      return false;
    }
    if (trimmed.startsWith('.')) {
      const cls = trimmed.slice(1).split('[')[0];
      const attrMatch = /\[([a-zA-Z0-9_-]+)="([^"]*)"\]/.exec(trimmed);
      if (!this.classList.contains(cls)) return false;
      if (attrMatch) {
        const attrKey = attrMatch[1];
        const expected = attrMatch[2];
        const actual = this.getAttribute(attrKey) ?? (attrKey.startsWith('data-')
          ? this.dataset[attrKey.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())]
          : null);
        return String(actual ?? '') === expected;
      }
      return true;
    }
    return this.tagName === trimmed.toUpperCase();
  }

  closest(selectorList) {
    const parts = String(selectorList || '').split(',').map((s) => s.trim()).filter(Boolean);
    let cur = this;
    while (cur) {
      if (parts.some((sel) => cur.matchesSimpleSelector && cur.matchesSimpleSelector(sel))) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return null;
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, width: 960, height: 380 };
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  removeEventListener(type, fn) {
    if (!this.listeners.has(type)) return;
    this.listeners.set(type, this.listeners.get(type).filter((f) => f !== fn));
  }

  async dispatchAsync(type, eventInit = {}) {
    const fns = this.listeners.get(type) || [];
    for (const fn of fns) {
      await fn({
        type,
        target: eventInit.target || this,
        currentTarget: this,
        preventDefault() {},
        stopPropagation() {},
        ...eventInit,
      });
    }
  }

  querySelector(selector) {
    if (this._queryIndex.has(selector)) return this._queryIndex.get(selector);
    const all = this.querySelectorAll(selector);
    return all[0] || null;
  }

  querySelectorAll(selector) {
    const out = [];
    const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
    const visit = (nodes) => {
      for (const el of nodes) {
        if (parts.some((sel) => el.matchesSimpleSelector && el.matchesSimpleSelector(sel))) {
          out.push(el);
        }
        if (el.children && el.children.length > 0) visit(el.children);
      }
    };
    visit(this.children);
    return out;
  }
}

function runMcpStdioBatch(port, requests, token = null) {
  return new Promise((resolve, reject) => {
    const bridgeJs = [
      path.resolve(__dirname, '..', '..', '..', 'v2', 'plugins', 'ghostnshell-agy-bridge', 'bridge.js'),
      path.resolve(__dirname, '..', '..', '..', '.agents', 'plugins', 'ghostnshell-agy-bridge', 'bridge.js')
    ].find(fs.existsSync) || path.resolve(__dirname, '..', '..', '..', 'v2', 'plugins', 'ghostnshell-agy-bridge', 'bridge.js');
    const effectiveToken = token || process.env.GHOSTSHELL_BRIDGE_TOKEN || '';
    const nodeArgs = effectiveToken
      ? [
          '-e',
          `const http = require('http');
const orig = http.request;
http.request = function(opts, cb) {
  if (opts && typeof opts === 'object') {
    opts.headers = opts.headers || {};
    if (!opts.headers['Authorization'] && !opts.headers['authorization']) {
      opts.headers['Authorization'] = 'Bearer ' + ${JSON.stringify(effectiveToken)};
    }
  }
  return orig.call(this, opts, cb);
};
require(${JSON.stringify(bridgeJs)});`,
          '--',
          '--mcp-stdio',
        ]
      : [bridgeJs, '--mcp-stdio'];

    const proc = spawn(process.execPath, nodeArgs, {
      env: {
        ...process.env,
        GHOSTNSHELL_PORT: String(port),
        GHOSTSHELL_BRIDGE_TOKEN: effectiveToken,
        GHOSTNSHELL_CHECKPOINT_PATH: process.env.GHOSTNSHELL_CHECKPOINT_PATH || path.join(os.tmpdir(), 'ghostnshell', 'PROGRESS_CHECKPOINT.json'),
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const responses = [];
    let buf = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) {
          responses.push(JSON.parse(line));
          if (responses.length >= requests.filter((r) => r.id !== undefined).length) {
            proc.stdin.end();
          }
        }
      }
    });
    proc.on('error', reject);
    proc.on('close', () => resolve(responses));
    for (const r of requests) {
      proc.stdin.write(`${JSON.stringify(r)}\n`);
    }
  });
}

async function runSmoke() {
  // =========================================================================
  // 1. Zero Raw Unicode Emojis & Zero-Borders Audit across apps/desktop/**
  // =========================================================================
  const desktopFiles = collectFilesRecursive(__dirname, ['.js', '.html', '.css']);
  const emojiRegex = /\p{Extended_Pictographic}/gu;
  for (const file of desktopFiles) {
    if (path.basename(file) === 'smoke_test.js') continue;
    const src = fs.readFileSync(file, 'utf8');
    const hits = (src.match(emojiRegex) || []).filter((ch) => !['©', '®', '™'].includes(ch));
    assert.strictEqual(
      hits.length,
      0,
      `Raw emoji(s) ${JSON.stringify(hits)} found in ${path.relative(__dirname, file)}`
    );
    const borderHits = (src.match(/(?:^|[;{\s])border\s*:\s*([^;}"'`]+)/gi) || [])
      .filter((decl) => !/\bnone\b/i.test(decl) && !/\b0(?:px)?\b/i.test(decl));
    assert.strictEqual(
      borderHits.length,
      0,
      `Forbidden non-none border rule ${JSON.stringify(borderHits)} in ${path.relative(__dirname, file)}`
    );
  }

  // Extract authoritative `window.ghostHost` surface directly from `preload.js`
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'preload.js'), 'utf8');
  const preloadExposedKeys = new Set();
  const preloadKeyRe = /^\s{2}([a-zA-Z0-9_]+)\s*:/gm;
  let pm;
  while ((pm = preloadKeyRe.exec(preloadSrc)) !== null) {
    preloadExposedKeys.add(pm[1]);
  }
  for (const requiredPreloadKey of [
    'rpc',
    'getHalInfo',
    'getOverlayState',
    'getWorkArea',
    'getOsTelemetry',
    'resolveAssets',
    'resolveShell',
    'captureScreenshot',
    'compileStudioUpload',
    'setOverlayClickThrough',
    'toggleOverlay',
    'focusHub',
    'getWindowBounds',
    'setWindowBounds',
    'minimizeWindow',
    'maximizeWindow',
    'isWindowMaximized',
    'closeWindow',
    'openFrameViewer',
    'onNavigateTab',
    'onOverlayStatus',
    'onOverlayState',
    'onTaskbarFloor',
    'onWorkAreaChanged',
    'onWindowMaximized',
  ]) {
    assert(
      preloadExposedKeys.has(requiredPreloadKey),
      `preload.js missing required ghostHost method: ${requiredPreloadKey}`
    );
  }

  // P0-4 Contract Test: Verify 1:1 sync between renderer callRpc(), main.js ALLOWED_RPC_METHODS, and Rust host_runtime.rs
  const mainJsSrc = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  const allowedMatch = /const ALLOWED_RPC_METHODS = new Set\(\[([\s\S]*?)\]\);/.exec(mainJsSrc);
  assert(allowedMatch, 'main.js must define ALLOWED_RPC_METHODS');
  const allowedRpcMethods = new Set(
    (allowedMatch[1].match(/'([a-z0-9_.]+)'/g) || []).map((s) => s.slice(1, -1))
  );
  const ffiSrcDir = path.resolve(__dirname, '..', '..', '..', 'engine', 'crates', 'ghostnshell-ffi', 'src');
  const hostRuntimeFiles = [];
  const flatHostRuntimePath = path.join(ffiSrcDir, 'host_runtime.rs');
  if (fs.existsSync(flatHostRuntimePath)) {
    hostRuntimeFiles.push(flatHostRuntimePath);
  }
  const splitHostRuntimeDir = path.join(ffiSrcDir, 'host_runtime');
  if (fs.existsSync(splitHostRuntimeDir)) {
    for (const rsFile of collectFilesRecursive(splitHostRuntimeDir, ['.rs'])) {
      const base = path.basename(rsFile);
      if (base === 'tests.rs' || base.endsWith('_tests.rs')) continue;
      hostRuntimeFiles.push(rsFile);
    }
  }
  assert(hostRuntimeFiles.length > 0, 'Must locate host_runtime.rs or host_runtime/*.rs in ghostnshell-ffi/src');
  const rustRpcMethods = new Set();
  for (const rsFile of hostRuntimeFiles) {
    const rawRs = fs.readFileSync(rsFile, 'utf8');
    const prodSlice = rawRs.split('#[cfg(test)]')[0];
    for (const line of prodSlice.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.includes('=>') && !trimmed.startsWith('| "') && !trimmed.includes('" | "') && !trimmed.startsWith('"shell_')) continue;
      for (const lit of trimmed.match(/"([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+)"/g) || []) {
        const val = lit.slice(1, -1);
        if (/\.(?:wal|json|toml|png|gif|svg|rs|exe|db|log|txt|lock|bak)$/.test(val)) continue;
        if (allowedRpcMethods.has(val) || /^(?:ai|anim|budget|catalog|chat|checkpoint|engine|genui|lab|mcp|onboarding|settings|store|studio|swarm|talk_bar|theme|ui)\./.test(val)) {
          rustRpcMethods.add(val);
        }
      }
    }
  }
  for (const m of allowedRpcMethods) {
    if (m === 'shell.resolve_assets') continue;
    assert(rustRpcMethods.has(m), `Stale non-existent method in ALLOWED_RPC_METHODS not found in host_runtime.rs: ${m}`);
  }
  for (const m of rustRpcMethods) {
    assert(allowedRpcMethods.has(m), `Rust host_runtime.rs method missing from main.js ALLOWED_RPC_METHODS: ${m}`);
  }
  const rendererJsFiles = collectFilesRecursive(path.join(__dirname, 'renderer', 'js'), ['.js']);
  for (const rFile of rendererJsFiles) {
    const rSrc = fs.readFileSync(rFile, 'utf8');
    const calls = rSrc.match(/(?:callRpc|ghostHost\.rpc)\(\s*'([a-z0-9_.]+)'/g) || [];
    for (const c of calls) {
      const m = c.split("'")[1];
      assert(allowedRpcMethods.has(m), `Renderer RPC call ${m} in ${path.relative(__dirname, rFile)} is missing from ALLOWED_RPC_METHODS`);
    }
  }

  // =========================================================================
  // 2. HAL, Frameless Hub Config, Inline Tray PNG, OS Telemetry & Win32 Taskbar
  // =========================================================================
  const hubCfg = getHubWindowConfig('win32');
  assert.strictEqual(hubCfg.frame, false, 'Hub window must be frameless');
  assert.strictEqual(hubCfg.transparent, true, 'Hub window must be transparent for liquid-glass corners');
  assert.strictEqual(hubCfg.minWidth, 800, 'Hub window minWidth must be 800');
  assert.strictEqual(hubCfg.minHeight, 520, 'Hub window minHeight must be 520');
  const trayDataUrl = buildInlineTrayIconDataUrl(16);
  assert(trayDataUrl.startsWith('data:image/png;base64,'), 'Inline tray icon must generate valid PNG data URL');
  const disk = getAvailableDiskBytes();
  assert(disk > 0, 'Available disk bytes must be positive');
  const osTelem = sampleOsTelemetry();
  assert(Number.isFinite(osTelem.os_cpu_percent) && osTelem.os_cpu_percent >= 0, 'OS CPU% must be finite');
  assert(osTelem.os_ram_total_gb > 0 && osTelem.process_rss_mb > 0, 'OS RAM & RSS must be positive');
  assert(osTelem.available_disk_bytes > 0, 'sampleOsTelemetry must include real available_disk_bytes');

  const winCfg = getOverlayWindowConfig({ x: 0, y: 0, width: 1920, height: 1040 }, 'win32');
  const macCfg = getOverlayWindowConfig({ x: 0, y: 25, width: 1728, height: 1055 }, 'darwin');
  assert.strictEqual(winCfg.halBackend, 'win32-dwm-layered');
  assert.strictEqual(macCfg.halBackend, 'macos-cocoa-panel');
  assert.strictEqual(macCfg.type, 'panel');

  // Verify negative secondary-monitor coordinates + auto-hide taskbar bottom inset math
  const negMonitorBounds = {
    bounds: { x: -1920, y: -120, width: 1920, height: 1080 },
    workArea: { x: -1920, y: -120, width: 1920, height: 1080 },
    scaleFactor: 1.0,
  };
  const hiddenAutoHide = computeWin32WorkArea({
    autoHide: true,
    edge: 3,
    screenW: 1920,
    screenH: 1080,
    trayTop: 958,
    trayBottom: 960,
    trayLeft: -1920,
    trayRight: 0,
  }, negMonitorBounds);
  assert.strictEqual(hiddenAutoHide.workArea.x, -1920, 'Negative X secondary monitor coordinate must be preserved');
  assert.strictEqual(hiddenAutoHide.workArea.y, -120, 'Negative Y secondary monitor coordinate must be preserved');
  assert.strictEqual(hiddenAutoHide.effectiveFloorY, 958, 'Collapsed 2px auto-hide bar must place floor at y=958');

  const revealedAutoHide = computeWin32WorkArea({
    autoHide: true,
    edge: 3,
    screenW: 1920,
    screenH: 1080,
    trayTop: 912,
    trayBottom: 960,
    trayLeft: -1920,
    trayRight: 0,
  }, negMonitorBounds);
  assert.strictEqual(revealedAutoHide.effectiveFloorY, 912, 'Revealed 48px auto-hide taskbar must raise floor to y=912');

  // Test live Win32TaskbarTracker SHAppBarMessage + Shell_TrayWnd floor probe
  const tracker = new Win32TaskbarTracker();
  const isHeadless = Boolean(process.env.CI || process.env.HEADLESS || process.env.GITHUB_ACTIONS || !process.stdout.isTTY);
  const floorState = await new Promise((resolve) => {
    const fallbackTimer = setTimeout(() => resolve(tracker.latestState), isHeadless ? 2500 : 5000);
    tracker.once('floorChanged', (st) => {
      clearTimeout(fallbackTimer);
      resolve(st);
    });
    tracker.start();
  });
  tracker.stop();
  assert(
    floorState && floorState.effectiveFloorY >= 240 && floorState.workArea.width >= 320,
    `Win32TaskbarTracker must probe live taskbar floor, got ${JSON.stringify(floorState)}`
  );

  // =========================================================================
  // 3. Isolated Temp DataDir + Live Rust `host_bridge` Verification
  // =========================================================================
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostnshell-wave2-smoke-'));
  const smokeCheckpointPath = path.join(tmpDataDir, 'PROGRESS_CHECKPOINT.json');
  process.env.GHOSTNSHELL_CHECKPOINT_PATH = smokeCheckpointPath;
  const tmpStudioDir = path.join(tmpDataDir, 'studio_shells');
  fs.mkdirSync(tmpStudioDir, { recursive: true });
  registerStudioCharacterRoot(tmpStudioDir);
  const TEST_PORT = 17429;
  const bridge = new HostBridgeProcess({
    width: 1920,
    height: 1080,
    httpPort: TEST_PORT,
    dataDir: tmpDataDir,
  });
  bridge.start();
  if (bridge.token) {
    process.env.GHOSTSHELL_BRIDGE_TOKEN = bridge.token;
  }

  try {
    const status = await bridge.call('engine.status', {});
    const expectedCount = status.catalog_count;
    assert(
      Number.isInteger(expectedCount) && expectedCount >= 46,
      `Catalog must expose at least 46 shells, got ${expectedCount}`
    );
    assert.strictEqual(status.snapshot_struct_bytes, 64, 'Snapshot struct must be 64 bytes');

    const health = await httpGetJson(`http://127.0.0.1:${TEST_PORT}/health`);
    assert.strictEqual(health.status, 'ok');
    assert.strictEqual(health.catalog_count, expectedCount);

    // View 1 RPC: Onboarding unchecked by default
    const onboard = await bridge.call('onboarding.get_state', { available_disk_bytes: disk });
    assert.strictEqual(onboard.download_gemma_checked, false, 'Gemma download MUST be unchecked by default');

    // View 2 RPC: Canonical shell catalog + 24fps Cinema Shells + Serpent Heiress lore + Asc/Desc 4-way sort + 4-tab Store
    const cat = await bridge.call('catalog.list_shells', { sort_field: 'Name', sort_order: 'Ascending' });
    assert.strictEqual(cat.shells.length, expectedCount, `catalog.list_shells must return ${expectedCount} shells`);
    const shellIds = cat.shells.map((s) => s.id);
    assert.equal(new Set(shellIds).size, expectedCount, 'Every catalog entry needs a unique ID');
    const packRoot = path.resolve(__dirname, '../../../packs/local_imported');
    if (fs.existsSync(packRoot) && process.env.GHOSTNSHELL_NO_LOCAL_PACKS !== '1') {
      for (const name of fs.readdirSync(packRoot)) {
        if (fs.existsSync(path.join(packRoot, name, 'manifest.json'))) {
          assert(shellIds.includes(name), 'Missing local shell ' + name);
        }
      }
    }
    for (const mustHave of [
      'cyber_ta',
      'starlight_witch',
      'elastic_captain',
      'sun_liberator',
      'plugsuit_pilot_zero',
      'horned_darling',
      'serpent_heiress',
      'serpent_duelist',
      'moon_guardian',
    ]) {
      assert(shellIds.includes(mustHave), `Missing canonical shell ${mustHave}`);
    }
    const serpentManifest = cat.shells.find((s) => s.id === 'serpent_heiress');
    assert(
      serpentManifest.name.includes('Serpent Heiress'),
      `Expected Serpent Heiress name, got ${serpentManifest.name}`
    );

    const descDownloads = await bridge.call('catalog.list_shells', {
      sort_field: 'DownloadCount',
      sort_order: 'Descending',
    });
    assert(
      descDownloads.shells[0].download_count >= descDownloads.shells[descDownloads.shells.length - 1].download_count,
      'Descending DownloadCount sort must order highest downloads first'
    );

    const searchSerpent = await bridge.call('catalog.list_shells', { query: 'Serpent' });
    assert(searchSerpent.shells.length >= 2, 'Searching Serpent must match serpent_heiress & serpent_duelist');

    const bundles = resolveAllShellBundles(shellIds);
    const verifiedCoreIds = new Set(['ghostshell', 'ghostshell_ghost', 'aria', 'kaori', 'vesper', 'ignis', 'orbi_pink', 'orbi_navy', 'cyra', 'viper', 'antigravity', 'cyber_ta', 'antigravity_ta_24fps', 'starlight_witch', 'antigravity_witch_24fps']);
    for (const s of cat.shells.filter(c => verifiedCoreIds.has(c.id))) {
      assert(
        bundles[s.id] && bundles[s.id].exists && (bundles[s.id].preview_url || bundles[s.id].rig_url || bundles[s.id].presentation_mode === 'vector_knight'),
        `Missing resolved asset bundle for ${s.id}`
      );
    }
    assert(
      Object.keys(bundles.aria.shime_frames || {}).length >= 30,
      'aria must expose numeric shime_frames map for classic multi-pose stepping'
    );
    if (bundles.serpent_duelist && bundles.serpent_duelist.exists) {
      assert(
        bundles.serpent_duelist.actions && bundles.serpent_duelist.actions.duel && bundles.serpent_duelist.actions.couple,
        'serpent_duelist must expose dedicated action GIF URLs on bundle.actions'
      );
    }
    assert.strictEqual(
      resolveShellSpriteBundle('vector_knight').presentation_mode,
      'vector_rig',
      'vector_knight preset must resolve vector_rig presentation mode'
    );
    for (const retired of ['cosmic_singularity', 'custom_holo_core', 'key_wanderer',
      'spotlight_dancer', 'live_skater', 'portrait_skater', 'carmine_sweetheart']) {
      assert(!shellIds.includes(retired), retired + ' must stay in the archive');
    }

    const popcorn = resolveRecipeBundle('eat_popcorn');
    assert(popcorn.exists && popcorn.gif_url && popcorn.strip_url, 'eat_popcorn recipe bundle must exist');
    assert(popcorn.visual_hook && popcorn.visual_hook.action_id === 'eat_popcorn', 'eat_popcorn must parse recipe.json visual_hook');

    const store = await bridge.call('catalog.get_store', {});
    assert(store.recipes.length >= 3, 'ComposableStore must include Shell Recipes');
    assert(store.behavior_packs.length >= 2, 'ComposableStore must include Behavior Packs');
    assert(store.character_cards.length >= 2, 'ComposableStore must include Character Cards');
    assert(store.generic_actions.length >= 3, 'ComposableStore must include Generic Action Recipes');

    assert.strictEqual((await bridge.call('catalog.apply_generic_action', { shell_id: 'aria', action_id: 'eat_popcorn' })).success, true);
    assert.strictEqual((await bridge.call('catalog.apply_shell_recipe', { shell_id: 'aria', recipe_id: 'cinema_night_bundle' })).success, true);
    assert.strictEqual((await bridge.call('catalog.apply_behavior_pack', { shell_id: 'aria', pack_id: 'zen_study_companion' })).success, true);
    assert.strictEqual((await bridge.call('catalog.apply_character_card', { shell_id: 'serpent_duelist', card_id: store.character_cards[0].card_id })).success, true);

    // View 4 RPC: AI Backend Hub & Atomic Hard USD Budget fallback
    await bridge.call('budget.set_hard_cap', { hard_cap_usd: 0.0 });
    const zeroCapRes = await bridge.call('budget.execute_query', { prompt: 'Test zero cap fallback' });
    assert.strictEqual(zeroCapRes.used_paid_api, false, 'Zero cap must enforce local fallback');
    await bridge.call('budget.set_hard_cap', { hard_cap_usd: 5.0 });

    // View 5 RPC: Serpent duel, 8 couple stages, Pirate pair, Bump recoil, 10 Straw Hats, macros, scoped names & personality
    const duel24 = await bridge.call('swarm.trigger_duel', { action: 'ember_flare', draco_variant: 'female' });
    assert.strictEqual(duel24.success, true);
    const coupleRes = await bridge.call('swarm.advance_couple_stage', {});
    assert(coupleRes.stage_index >= 0, 'Couple stage must advance cleanly');
    const luffyPair = await bridge.call('swarm.spawn_luffy_pair', { partner_id: 'triple_blade_wanderer', luffy_variant: 'rubber_pirate' });
    assert.strictEqual(luffyPair.success, true);
    const orbiPair = await bridge.call('swarm.spawn_orbi_pair', {});
    assert.strictEqual(orbiPair.success, true);
    assert.strictEqual(orbiPair.interaction?.action_id, 'orbi_snow_day_play');
    const orbiOrbit = await bridge.call('swarm.trigger_orbi_group', { action: 'orbi_binary_orbit' });
    assert.strictEqual(orbiOrbit.success, true);
    assert.strictEqual(orbiOrbit.interaction?.action_id, 'orbi_binary_orbit');
    for (const [beh, expId] of [
      ['stack', 'group_stack'],
      ['race', 'group_race'],
      ['leapfrog', 'group_leapfrog'],
    ]) {
      const gRes = await bridge.call('swarm.trigger_group_behavior', { behavior: beh });
      assert.strictEqual(gRes.success, true, `swarm.trigger_group_behavior(${beh}) must succeed`);
      assert.strictEqual(gRes.interaction?.behavior_id, expId, `Expected ${expId}`);
    }
    const bumpRes = await bridge.call('swarm.trigger_bump', { shell_a: 'elastic_captain', shell_b: 'triple_blade_wanderer' });
    assert.strictEqual(bumpRes.bumped, true, 'Head-on bump must produce spring velocity recoil');
    const crew = await bridge.call('swarm.spawn_straw_hats', { layout: 'ApexVee' });
    assert.strictEqual(crew.count, 10);
    const macro = await bridge.call('swarm.substitute_macro', {
      template: '{{char}} greets {{user}} near {{target}}',
      char: 'Toko',
      user: 'Alex',
      target: 'Wanderer',
    });
    assert.strictEqual(macro.rendered, 'Toko greets Alex near Wanderer');
    await bridge.call('swarm.set_character_name', { ai_id: 'aria', human_user_id: 'u1', nickname: 'Nova' });
    await bridge.call('swarm.set_character_name', { ai_id: 'aria', human_user_id: 'u2', nickname: 'Lyra' });
    const n1 = await bridge.call('swarm.get_character_name', { ai_id: 'aria', human_user_id: 'u1' });
    const n2 = await bridge.call('swarm.get_character_name', { ai_id: 'aria', human_user_id: 'u2' });
    assert.strictEqual(n1.nickname, 'Nova');
    assert.strictEqual(n2.nickname, 'Lyra');
    assert(n1.personality_prompt && n1.personality_prompt.length > 10, 'Prepopulated personality prompt must be returned');
    const persRes = await bridge.call('swarm.set_personality', {
      shell_id: 'aria',
      personality_prompt: 'You are Nova, a radiant cosmic mentor who cheers every passing test.',
    });
    assert.strictEqual(persRes.success, true);

    // View 6 RPC: Auto-saving Settings Cascade (with Rust-typed `{ Custom: { initial, follow_up } }`)
    const casc = await bridge.call('settings.update_cascade', {
      tier: 'other_shell',
      companion_id: 'triple_blade_wanderer',
      chat_ai: { Custom: { initial: 'Phrase', follow_up: 'Antigravity' } },
      speech_cadence: 'Zen',
      physical_behavior: 'Active',
    });
    assert.strictEqual(casc.auto_saved, true);

    // View 7 RPC: GenUI (<0.2ms) + genui.predownload + Google Tasks + Browser Control + Email MCP Client
    const genui = await bridge.call('genui.query', { force_vector_scan: true });
    assert.strictEqual(genui.sla_under_0_2ms, true, `GenUI took ${genui.elapsed_ms}ms`);
    const preDl = await bridge.call('genui.predownload', { component_ids: ['weather_card', 'pomodoro_ring'] });
    assert.strictEqual(preDl.success, true);
    assert.strictEqual(preDl.predownloaded_count, 2);

    const mcpTaskCreate = await bridge.call('mcp.client_call', {
      mcp_method: 'tasks.create_task',
      mcp_params: { title: 'Audit 7 Desktop Views' },
    });
    assert(mcpTaskCreate.result && !mcpTaskCreate.error, 'tasks.create_task must succeed');
    const mcpBrowserNav = await bridge.call('mcp.client_call', {
      mcp_method: 'browser.navigate',
      mcp_params: { url: 'https://example.com', title: 'Example' },
    });
    assert(mcpBrowserNav.result && !mcpBrowserNav.error, 'browser.navigate must succeed');
    const mcpEmailThreads = await bridge.call('mcp.client_call', {
      mcp_method: 'email.list_threads',
      mcp_params: {},
    });
    assert(mcpEmailThreads.result && !mcpEmailThreads.error, 'email.list_threads must succeed');

    // =========================================================================
    // 4. Render ALL 7 ES-Module Desktop Views + Observer Mode + Studio PNG Upload
    // =========================================================================
    const storageMap = new Map();
    global.localStorage = {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => { storageMap.set(k, String(v)); },
      removeItem: (k) => { storageMap.delete(k); },
    };

    const windowListeners = new Map();
    const clickThroughLog = [];
    let mockOverlayActive = true; // Simulate transparent desktop overlay window running!
    let interactiveHitEl = null;
    const rpcCallCounts = new Map();

    const docElement = new MiniElement('html');
    const toastRoot = new MiniElement('div');

    global.FileReader = class MockFileReader {
      readAsDataURL(file) {
        const b64 = file._base64 || '';
        this.result = `data:image/png;base64,${b64}`;
        if (typeof this.onload === 'function') this.onload();
      }
    };

    global.window = {
      addEventListener: (type, fn) => {
        if (!windowListeners.has(type)) windowListeners.set(type, []);
        windowListeners.get(type).push(fn);
      },
      removeEventListener: (type, fn) => {
        if (!windowListeners.has(type)) return;
        windowListeners.set(type, windowListeners.get(type).filter((f) => f !== fn));
      },
      dispatchWindowEvent: async (type, init = {}) => {
        const fns = windowListeners.get(type) || [];
        for (const fn of fns) {
          await fn({ type, ...init });
        }
      },
      ghostHost: {
        rpc: (method, params) => {
          rpcCallCounts.set(method, (rpcCallCounts.get(method) || 0) + 1);
          const rpcParams = { ...(params || {}) };
          if (method === 'onboarding.get_state' && rpcParams.available_disk_bytes === undefined) {
            rpcParams.available_disk_bytes = disk;
          }
          return bridge.call(method, rpcParams);
        },
        getHalInfo: async () => ({
          platform: process.platform,
          active: mockOverlayActive,
          overlayActive: mockOverlayActive,
          visible: mockOverlayActive,
          workArea: { x: 0, y: 0, width: 1920, height: 1040 },
        }),
        getOverlayState: async () => ({
          active: mockOverlayActive,
          overlayActive: mockOverlayActive,
          visible: mockOverlayActive,
          workArea: { x: 0, y: 0, width: 1920, height: 1040 },
        }),
        getWorkArea: async () => ({ x: 0, y: 0, width: 1920, height: 1040 }),
        getOsTelemetry: async () => sampleOsTelemetry(),
        resolveAssets: async (ids) => ({
          shells: resolveAllShellBundles(ids, [tmpStudioDir]),
          eat_popcorn: resolveRecipeBundle('eat_popcorn'),
        }),
        resolveShell: async (sid) => resolveShellSpriteBundle(sid, [tmpStudioDir]),
        captureScreenshot: async () => ({
          ok: true,
          width: 1280,
          height: 720,
          byteSize: 3072,
          base64Jpeg: 'ZmFrZV9zY3JlZW5zaG90',
          regionsHash: global.__mockCaptureHash || 'aaaa0000bbbb1111',
        }),
        compileStudioUpload: async (payload) => compileStudioUploadBundle(payload, tmpStudioDir),
        setOverlayClickThrough: (flag) => {
          clickThroughLog.push(Boolean(flag));
        },
        toggleOverlay: async () => ({ visible: mockOverlayActive, overlayActive: mockOverlayActive }),
        focusHub: async () => ({ ok: true }),
        getWindowBounds: async () => ({ x: 100, y: 100, width: 1360, height: 900 }),
        setWindowBounds: async (b) => ({ ok: true, bounds: b }),
        minimizeWindow: async () => ({ ok: true }),
        maximizeWindow: async () => ({ ok: true, maximized: false }),
        isWindowMaximized: async () => false,
        closeWindow: async () => ({ ok: true }),
        openFrameViewer: async () => ({ ok: true }),
        onNavigateTab: () => () => {},
        onOverlayStatus: () => () => {},
        onOverlayState: () => () => {},
        onTaskbarFloor: () => () => {},
        onWorkAreaChanged: () => () => {},
        onWindowMaximized: () => () => {},
      },
    };

    // Enforce 100% 1:1 parity: smoke_test.js MUST NOT mock any ghostHost key missing from preload.js!
    for (const mockedKey of Object.keys(global.window.ghostHost)) {
      assert(
        preloadExposedKeys.has(mockedKey),
        `smoke_test.js mocked unexported ghostHost method '${mockedKey}' not present in preload.js`
      );
    }

    global.document = {
      documentElement: docElement,
      body: toastRoot,
      getElementById: (id) => (id === 'toast-container' ? toastRoot : null),
      createElement: (tag) => new MiniElement(tag),
      elementFromPoint: () => interactiveHitEl,
    };

    // Load the dashboard's shared card renderer and glyphs before importing the views.
    globalThis.HudIcons = require('../../../desktop_electron/renderer/js/components/hud_icons.js');
    globalThis.ShellPrintView = require('../../../desktop_electron/renderer/js/components/shell_print.js');
    const viewDir = path.join(__dirname, 'renderer', 'js', 'views');
    const { renderOnboardingView } = await import(pathToFileURL(path.join(viewDir, 'onboarding.js')).href);
    const { renderWardrobeStoreView } = await import(pathToFileURL(path.join(viewDir, 'wardrobe_store.js')).href);
    const { renderChatTerminalView } = await import(pathToFileURL(path.join(viewDir, 'chat_terminal.js')).href);
    const { renderAiBudgetView } = await import(pathToFileURL(path.join(viewDir, 'ai_budget.js')).href);
    const { renderSwarmStudioView } = await import(pathToFileURL(path.join(viewDir, 'swarm_studio.js')).href);
    const { renderSettingsCascadeView } = await import(pathToFileURL(path.join(viewDir, 'settings_cascade.js')).href);
    const { renderLabStudioView } = await import(pathToFileURL(path.join(viewDir, 'lab_studio.js')).href);
    const {
      computeResizedBounds,
      initWindowResizer,
      RESIZE_EDGES,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'window_resizer.js')).href);
    const {
      computeCompanionPixelSize,
      calculateWingPlacement,
      calculateTalkBarPlacement,
      classifySpeechBubbleTier,
      filterAutocompleteSuggestions,
      triggerGear5Transform,
      OverlayContextMenuController,
      DashboardContextMenuController,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'shell_ui_wings.js')).href);
    const {
      ensureShellAssets,
      registerResolvedShellBundle,
      resolveCompanionSpriteFrame,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'rpc_client.js')).href);
    const {
      OverlayStageController,
      renderOverlayControlView,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'overlay_runtime.js')).href);
    const {
      filledIcon,
      notifBubbleSvg,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'icons.js')).href);
    const {
      LIQUID_THEMES,
      SHIMEJI_35_ACTIONS,
      SHIMEJI_37_BENCH_ACTIONS,
      isStrip24FpsUrl,
      resolveShellPastelPalette,
      cycleLiquidTheme,
      normalizeLiquidThemeId,
      renderProceduralVectorRig,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'shimeji_catalog.js')).href);
    const {
      TrueAiOodaController,
      MultimodalSensoryController,
      comparePerceptualHashes,
      OODA_AFK_DORMANT_MS,
    } = await import(pathToFileURL(path.join(__dirname, 'renderer', 'js', 'multimodal_ooda.js')).href);

    // Verify `resolveCompanionSpriteFrame` action GIF lookup AND classic `shime1..48.png` multi-pose frame stepping
    await ensureShellAssets(['aria', 'serpent_duelist']);
    registerResolvedShellBundle('classic_shime_only', {
      shell_id: 'classic_shime_only',
      exists: true,
      shime_frames: {
        1: 'file:///shime1.png',
        2: 'file:///shime2.png',
        3: 'file:///shime3.png',
      },
      walk_url: 'file:///shime2.png',
      idle_url: 'file:///shime1.png',
      preview_url: 'file:///shime1.png',
      actions: {
        walk: 'file:///shime2.png',
        idle: 'file:///shime1.png',
      },
    });
    const shimeWalk0 = resolveCompanionSpriteFrame('classic_shime_only', { locomotion_state: 1 }, 0.0);
    const shimeWalk1 = resolveCompanionSpriteFrame('classic_shime_only', { locomotion_state: 1 }, 0.19);
    const shimeWalk2 = resolveCompanionSpriteFrame('classic_shime_only', { locomotion_state: 1 }, 0.37);
    assert(
      shimeWalk0.url !== shimeWalk1.url && shimeWalk1.url !== shimeWalk2.url,
      `Classic shime1..48 walk poses must step across elapsedSec, got ${shimeWalk0.url} vs ${shimeWalk1.url} vs ${shimeWalk2.url}`
    );
    const serpentDuelFrame = resolveCompanionSpriteFrame(
      'serpent_duelist',
      { locomotion_state: 0, active_action: 'duel' },
      0.0
    );
    assert(
      serpentDuelFrame.url && (serpentDuelFrame.url.includes('protego_shield.gif') || serpentDuelFrame.url.includes('barrier_ward.gif') || serpentDuelFrame.url.includes('duel') || serpentDuelFrame.url.includes('idle_strip.png')),
      `serpent_duelist duel action must resolve dedicated duel sprite, got ${serpentDuelFrame.url}`
    );

    // Verify Liquid-Glass Themes, 35/37 Shimeji Actions, 24fps Strip Detection, Window Resizer & Wing Geometry
    assert.strictEqual(LIQUID_THEMES.length, 10, 'Must define all Liquid-Glass themes');
    assert.strictEqual(cycleLiquidTheme('dark_glass').id, 'porcelain');
    assert.strictEqual(cycleLiquidTheme('PORCELAIN').id, 'catppuccin_dusk');
    assert.strictEqual(cycleLiquidTheme('CATPPUCCIN_DUSK').id, 'google_light');
    assert.strictEqual(SHIMEJI_35_ACTIONS.length, 35, 'Must define all 35 Shimeji Bench actions');
    assert.strictEqual(SHIMEJI_37_BENCH_ACTIONS.length, 37, 'Must define all 37 Lab XML + Signature Bench actions');
    assert.strictEqual(isStrip24FpsUrl('file:///packs/local_imported/elastic_captain/sheets/idle_strip.png', 'elastic_captain'), true);
    assert(resolveShellPastelPalette({ id: 'sun_liberator' }).pastelBgHex.startsWith('#'));
    const cycled = cycleLiquidTheme('obsidian');
    assert.strictEqual(cycled.id, 'aurora');
    assert.strictEqual(docElement.getAttribute('data-theme'), 'aurora');

    // Window Resizer pure clamp & opposite-edge anchor verification
    const clampedNw = computeResizedBounds({ x: 100, y: 100, width: 1000, height: 700 }, 'nw', 500, 400);
    assert.strictEqual(clampedNw.width, 800, 'Window width must clamp to >= 800');
    assert.strictEqual(clampedNw.height, 520, 'Window height must clamp to >= 520');
    assert.strictEqual(clampedNw.x, 300, 'West resize clamp must anchor right window edge');
    assert.strictEqual(clampedNw.y, 280, 'North resize clamp must anchor bottom window edge');
    const resizeMount = new MiniElement('div');
    const destroyResizer = initWindowResizer(resizeMount, global.window.ghostHost);
    assert.strictEqual(resizeMount.querySelectorAll('.window-resize-handle').length, RESIZE_EDGES.length, 'Must mount all 8 resize handles');
    destroyResizer();

    // Wing, TalkBar, Scale, Speech Tier, Autocomplete, Context Menus & Gear 5 Morph verification
    assert.strictEqual(computeCompanionPixelSize(0.01), 8, '1% scale must clamp to 8px floor');
    assert.strictEqual(computeCompanionPixelSize(1.0), 120, '100% scale must equal 120px');
    assert.strictEqual(computeCompanionPixelSize(2.5), 300, '250% scale must equal 300px');
    assert.strictEqual(
      calculateWingPlacement({ left: 100, top: 400, right: 220, bottom: 520 }, { width: 360, height: 300 }, { width: 1920, height: 1040 }).mode,
      'right-wing'
    );
    assert.strictEqual(
      calculateWingPlacement({ left: 1700, top: 400, right: 1820, bottom: 520 }, { width: 360, height: 300 }, { width: 1920, height: 1040 }).mode,
      'left-wing'
    );
    assert.strictEqual(
      calculateWingPlacement(
        { left: 200, top: 500, right: 320, bottom: 620 },
        { width: 360, height: 300 },
        { width: 640, height: 1040 }
      ).mode,
      'vertical-dock'
    );
    assert.strictEqual(
      calculateTalkBarPlacement({ left: 400, top: 940, right: 520, bottom: 1030 }, { width: 440, height: 150 }, { width: 1920, height: 1040 }).placement,
      'above'
    );
    assert.strictEqual(classifySpeechBubbleTier('Hi!'), 'size-compact');
    assert.strictEqual(classifySpeechBubbleTier('A medium length companion message right beside your code.'), 'size-normal');
    assert.strictEqual(classifySpeechBubbleTier('x'.repeat(120)), 'size-extended');
    assert(filterAutocompleteSuggestions('@ela', cat.shells).items.length >= 1, '@ela autocomplete must match elastic_captain');
    assert(filterAutocompleteSuggestions('/vi', cat.shells).items.some((i) => i.token === '/vision'), '/vi autocomplete must match /vision');
    const gear5Res = await triggerGear5Transform(1, 'elastic_captain', (m, p) => global.window.ghostHost.rpc(m, p));
    assert.strictEqual(gear5Res.ok, true);

    const ctxStage = new MiniElement('div');
    const ovCtx = new OverlayContextMenuController(ctxStage, () => {});
    ovCtx.open({ id: 1, shell_id: 'elastic_captain' }, 300, 300, { width: 1920, height: 1040 });
    assert(ctxStage.querySelector('.overlay-context-menu'), 'OverlayContextMenuController must mount .overlay-context-menu');
    ovCtx.destroy();
    const dashCtx = new DashboardContextMenuController(() => {});
    dashCtx.open({ id: 'elastic_captain', name: 'Elastic Captain 24fps' }, 200, 200, false);
    assert(toastRoot.querySelector('.dashboard-context-menu'), 'DashboardContextMenuController must mount .dashboard-context-menu');
    dashCtx.destroy();

    // View 1 DOM check (real OS disk bytes wired into onboarding.get_state)
    const c1 = new MiniElement('div');
    let navigatedView = null;
    await renderOnboardingView(c1, null, { navigateTo: (v) => { navigatedView = v; } });
    assert(!c1.innerHTML.includes('[object Object]'), 'View 1 contains [object Object]');
    assert(c1.innerHTML.includes('Skip (available anytime in Settings)'), 'View 1 missing exact Skip label');
    await c1.querySelector('#btn-onboard-skip').dispatchAsync('click');
    assert.strictEqual(navigatedView, 'wardrobe', 'Onboarding Skip must navigate to wardrobe');

    // View 2 DOM check (dynamic available shells by default + all pastel shells with includeUnavailable, 0 [object Object], 4 Store tabs)
    const c2 = new MiniElement('div');
    await renderWardrobeStoreView(c2);
    assert(!c2.innerHTML.includes('[object Object]'), 'View 2 Wardrobe must NOT contain [object Object]');
    const familyCount = items => new Set(items.map(item => globalThis.ShellVariants.key(item.id))).size;
    const expectedAvailableCount = familyCount(cat.shells.filter((s) => s.assets_available !== false));
    const totalFamilies = familyCount(cat.shells);
    const tileCount = c2.querySelectorAll('.shell-tile').length;
    assert(
      tileCount >= expectedAvailableCount && tileCount <= totalFamilies,
      `View 2 must render available + store-preview .shell-tile cards (expected ${expectedAvailableCount}..${totalFamilies}, got ${tileCount})`
    );
    assert.strictEqual(c2.querySelectorAll('.store-tab-btn').length, 4, 'View 2 must render all 4 Composable Store tabs');
    assert(c2.innerHTML.includes('eat_popcorn'), 'View 2 must display installed eat_popcorn badge');
    const c2All = new MiniElement('div');
    await renderWardrobeStoreView(c2All, null, { includeUnavailable: true });
    assert.strictEqual(c2All.querySelectorAll('.shell-tile').length, totalFamilies, 'One card per family');
    assert.strictEqual(c2All.querySelectorAll('#recipe-target-shell').length, 1);
    for (const shell of cat.shells) {
      assert(c2All.innerHTML.includes(`<option value="${shell.id}"`), `Missing recipe target ${shell.id}`);
    }

    // View 3 DOM check: Conversational Terminal (`chat_terminal.js`)
    const cChat = new MiniElement('div');
    const chatCleanup = { current: null };
    await renderChatTerminalView(cChat, chatCleanup);
    assert(!cChat.innerHTML.includes('[object Object]'), 'Chat Terminal view contains [object Object]');
    assert(cChat.querySelector('#chat-target-shell') && cChat.querySelector('#chat-model-picker'), 'Chat Terminal must render target shell & model pickers');
    assert.strictEqual(cChat.querySelectorAll('[data-quick-prompt]').length, 5, 'Chat Terminal must render 5 quick-prompt starter chips');
    cChat.querySelector('#chat-terminal-input').value = 'Hello from smoke suite!';
    await cChat.querySelector('#btn-chat-send').dispatchAsync('click');
    if (chatCleanup.current) chatCleanup.current();

    // View 4 DOM check (Budget Comfort Ring + Hard USD Cap Slider)
    const c3 = new MiniElement('div');
    await renderAiBudgetView(c3);
    assert(!c3.innerHTML.includes('[object Object]'), 'View 4 contains [object Object]');
    assert(c3.querySelector('#hard-cap-slider'), 'View 4 must include #hard-cap-slider');
    assert(c3.innerHTML.includes('Budget Comfort Ring'), 'View 4 must include SVG Budget Comfort Ring');

    // View 5 DOM check (Female Draco, Luffy pair, Bump recoil, Prepopulated Personality & Saved nicknames)
    const c4 = new MiniElement('div');
    await renderSwarmStudioView(c4);
    assert(!c4.innerHTML.includes('[object Object]'), 'View 5 contains [object Object]');
    assert(c4.querySelector('#draco-variant-select'), 'View 5 must include #draco-variant-select');
    assert(c4.querySelector('#btn-spawn-luffy-pair'), 'View 5 must include #btn-spawn-luffy-pair');
    assert(c4.querySelector('#btn-spawn-orbi-pair'), 'View 5 must include #btn-spawn-orbi-pair');
    assert(c4.querySelectorAll('.btn-orbi-stage').length === 6, 'View 5 must include all 6 .btn-orbi-stage buttons');
    assert(c4.querySelectorAll('.btn-group-play').length === 3, 'View 5 must include all 3 .btn-group-play buttons');
    assert(c4.querySelector('#btn-trigger-bump'), 'View 5 must include #btn-trigger-bump');
    assert(c4.innerHTML.includes('Nova') && c4.innerHTML.includes('Lyra'), 'View 5 must display saved scoped nicknames');

    // View 6 DOM check: Settings Cascade hydration + verify switching #cascade-shell-id NEVER overwrites target shell!
    await bridge.call('settings.update_cascade', {
      tier: 'other_shell',
      companion_id: 'weather_navigator',
      speech_cadence: 'Emotional',
      physical_behavior: 'Chill',
    });
    const c5 = new MiniElement('div');
    await renderSettingsCascadeView(c5);
    assert(!c5.innerHTML.includes('[object Object]'), 'View 6 contains [object Object]');
    assert(c5.innerHTML.includes('Effective Main Shell Resolution'), 'View 6 must show Main Shell resolution');
    assert(c5.innerHTML.includes('Effective Other Shell Resolution'), 'View 6 must show Other Shell resolution');
    for (const sliderSel of [
      '#scaleSlider',
      '#partnerScaleSlider',
      '#paceSlider',
      '#gravitySlider',
      '#bounceSlider',
      '#frictionSlider',
      '#itemSpawnIntervalSlider',
      '#settingsScalePreviewStage',
      '#inputUserPriorities',
      '#chkHoverModalEnabled',
    ]) {
      assert(c5.querySelector(sliderSel), `Settings view missing required v1/v2 parity control ${sliderSel}`);
    }
    assert.strictEqual(c5.querySelectorAll('[data-canonical-size-ratio]').length, 3, 'Settings view must expose all 3 Canonical Size Presets (75%, 100%, 145%)');
    assert.strictEqual(c5.querySelectorAll('[data-swarm-preset]').length, 4, 'Settings view must expose all 4 Swarm Presets');

    const tierSelect = c5.querySelector('#cascade-tier');
    tierSelect.value = 'other_shell';
    await tierSelect.dispatchAsync('change');
    const shellSelect = c5.querySelector('#cascade-shell-id');
    shellSelect.value = 'weather_navigator';
    await shellSelect.dispatchAsync('change');
    const navigatorAfterSwitch = await bridge.call('settings.get_cascade', { companion_id: 'weather_navigator' });
    assert.strictEqual(
      navigatorAfterSwitch.resolved_preview.other_shell.speech_cadence,
      'Emotional',
      'Switching #cascade-shell-id to weather_navigator MUST hydrate weather_navigator settings without overwriting them'
    );

    // Studio Upload Error Guards: corrupt PNG and non-divisible strip width must reject cleanly with 0 orphan directories
    await assert.rejects(
      () => compileStudioUploadBundle({
        shellName: 'Broken Corrupt',
        format: 'STRIP_1XN',
        fileName: 'corrupt.png',
        dataBase64: Buffer.from('not-a-valid-png').toString('base64'),
      }, tmpStudioDir),
      /Studio compile failed/,
      'Corrupt PNG upload must reject with structured Studio compile error'
    );
    assert(!fs.existsSync(path.join(tmpStudioDir, 'broken_corrupt')), 'Failed Studio upload must clean up partial directory');

    await assert.rejects(
      () => compileStudioUploadBundle({
        shellName: 'Odd Width Strip',
        format: 'STRIP_1XN',
        fileName: 'odd.png',
        dataBase64: buildTestPngBuffer(65, 32).toString('base64'),
        frame_count: 2,
      }, tmpStudioDir),
      /Studio compile failed/,
      'Non-divisible strip width (65 % 2 !== 0) must reject with structured Studio compile error'
    );
    assert(!fs.existsSync(path.join(tmpStudioDir, 'odd_width_strip')), 'Failed non-divisible strip upload must clean up partial directory');

    // View 7/Lab DOM check: Progressive 4-Step Studio + Real Base64 PNG Upload Slicing (47 -> 48 shells!)
    await bridge.call('studio.reset', {});
    const c6 = new MiniElement('div');
    await renderLabStudioView(c6);
    assert(!c6.innerHTML.includes('[object Object]'), 'Lab Studio view contains [object Object]');
    assert(
      c6.querySelector('#lab-perf-fps') && c6.querySelector('#lab-perf-hz') && c6.querySelector('#lab-perf-lighting'),
      'Lab view must expose granular Custom performance controls (#lab-perf-fps, #lab-perf-hz, #lab-perf-lighting)'
    );
    assert(c6.querySelector('#btn-copy-lab-log'), 'Lab view must expose #btn-copy-lab-log');
    assert.strictEqual(c6.querySelectorAll('[data-lab-action]').length, 37, 'Lab view must expose all 37 searchable XML + Signature bench actions');
    assert.strictEqual(c6.querySelector('#studio-panel-step2').getAttribute('data-unlocked'), 'false', 'Step 2 must start locked');
    await c6.querySelector('#btn-step1').dispatchAsync('click');
    assert.strictEqual(c6.querySelector('#studio-panel-step2').getAttribute('data-unlocked'), 'true', 'Step 2 must unlock after Step 1');

    // Upload a real 64x32 RGBA PNG strip (2 frames of 32x32) via #st-upload-file!
    const testPngBase64 = buildTestPngBuffer(64, 32).toString('base64');
    const fileInput = c6.querySelector('#st-upload-file');
    fileInput.files = [{ name: 'celeste_walk_strip.png', _base64: testPngBase64 }];
    await fileInput.dispatchAsync('change');

    await c6.querySelector('#btn-step2').dispatchAsync('click');
    assert.strictEqual(c6.querySelector('#studio-panel-step3').getAttribute('data-unlocked'), 'true', 'Step 3 must unlock after Step 2');
    await c6.querySelector('#btn-step3').dispatchAsync('click');
    assert.strictEqual(c6.querySelector('#studio-panel-step4').getAttribute('data-unlocked'), 'true', 'Step 4 must unlock after Step 3');
    await c6.querySelector('#btn-step4').dispatchAsync('click');
    assert(
      c6.innerHTML.includes('Compiled Playable Shell') && c6.innerHTML.includes('frames sliced'),
      'Step 4 must slice uploaded PNG frames and render Compiled Playable Shell'
    );
    const postCompileCat = await bridge.call('catalog.list_shells', {});
    assert.strictEqual(postCompileCat.shells.length, expectedCount + 1, `Compiling custom Studio shell must grow catalog to ${expectedCount + 1}`);
    const compiledShell = postCompileCat.shells.find((s) => s.id.includes('celeste'));
    assert(compiledShell, 'Compiled celeste_shimeji shell must exist in catalog');
    const resolvedCustomBundle = resolveShellSpriteBundle(compiledShell.id, [tmpStudioDir]);
    assert(resolvedCustomBundle.exists && resolvedCustomBundle.walk_url, 'Compiled Studio shell must resolve playable walk sprite bundle');

    await c6.querySelector('#btn-toggle-bbox').dispatchAsync('click');
    assert(c6.innerHTML.includes('ENABLED'), 'Toggling bounding boxes must render ENABLED');
    await c6.querySelector('#btn-run-mcp').dispatchAsync('click');
    assert(!c6.innerHTML.includes('Method not found'), 'Outbound MCP client call must succeed');

    // View 7 Hub Inline Stage: Observer Mode Verification (`overlayActive === true` -> ZERO `engine.tick`!)
    rpcCallCounts.clear();
    mockOverlayActive = true;
    const c7 = new MiniElement('div');
    const cleanupRef = { current: null };
    await renderOverlayControlView(c7, cleanupRef);
    await new Promise((r) => setTimeout(r, 45));
    assert(!c7.innerHTML.includes('[object Object]'), 'View 7 contains [object Object]');
    assert.strictEqual(
      rpcCallCounts.get('engine.tick') || 0,
      0,
      'View 7 MUST NOT call engine.tick when desktop overlay window is active (Observer Mode)'
    );
    assert(
      (rpcCallCounts.get('engine.get_snapshots') || 0) >= 1,
      'View 7 Observer Mode must poll engine.get_snapshots'
    );
    if (cleanupRef.current) cleanupRef.current();

    // =========================================================================
    // 5. Transparent Desktop Overlay: Click-Through Lockup Guard, PerformanceConfig,
    //    `vector_knight` canvas rig, `.hook.json` ActionVisualHook,
    //    Dock Snooze Wake/Zen Preservation & Non-Destructive `eat_popcorn` Prop Overlay
    // =========================================================================
    // Write a custom `.hook.json` sidecar onto the compiled custom shell to verify custom ActionVisualHook rendering
    const customOutDir = path.dirname(fs.readdirSync(tmpStudioDir).map((d) => path.join(tmpStudioDir, d, 'walk.gif'))[0]);
    fs.writeFileSync(
      path.join(customOutDir, 'walk.hook.json'),
      JSON.stringify({
        action_id: 'walk',
        aura_state: 'Charged',
        aura_color_override: [16, 185, 129, 0.9],
        contact_shadow_scale: 1.42,
      }),
      'utf8'
    );
    registerResolvedShellBundle(compiledShell.id, resolveShellSpriteBundle(compiledShell.id, [tmpStudioDir]));
    await bridge.call('engine.spawn_companion', { shell_id: compiledShell.id, x: 340, y: 420 });
    await bridge.call('engine.spawn_companion', { shell_id: 'ghostshell', x: 520, y: 420 });
    const ignisSpawn = await bridge.call('engine.spawn_companion', { shell_id: 'ignis', x: 700, y: 420 });
    await bridge.call('engine.set_performance_mode', { mode: 'HighestPerformance' });

    clickThroughLog.length = 0;
    const overlayStage = new MiniElement('div');
    const desktopOverlay = new OverlayStageController(overlayStage, { isDesktopOverlayWindow: true });
    await desktopOverlay.start();
    const fpsDeadline = Date.now() + 1000;
    while (desktopOverlay.targetFps !== 120 && Date.now() < fpsDeadline) {
      await new Promise((r) => setTimeout(r, 20));
    }

    assert.strictEqual(desktopOverlay.targetFps, 120, 'HighestPerformance must run at 120 FPS raw speed');
    assert.strictEqual(desktopOverlay.lightingEnabled, false, 'HighestPerformance must disable Living Light auras');

    // Switch to Balanced -> lightingEnabled MUST become true (`host_runtime.rs` fix)
    await bridge.call('engine.set_performance_mode', { mode: 'Balanced' });
    const balTick = await bridge.call('engine.tick', { dt_seconds: 0.016 });
    await desktopOverlay.renderFrame(balTick);
    assert.strictEqual(desktopOverlay.lightingEnabled, true, 'Balanced mode must enable Living Light auras');

    // Verify custom `.hook.json` ActionVisualHook (`aura_color_override`, `contact_shadow_scale`) applied on custom shell actor
    const customActorEntry = Array.from(desktopOverlay.actorNodes.entries())
      .find(([, n]) => n.shellId === compiledShell.id);
    assert(customActorEntry, 'Compiled Studio companion must be mounted on overlay');
    await bridge.call('ui.companion_control', {
      companion_id: customActorEntry[0],
      command: 'set_action',
      action: 'walk',
    });
    const hookTick = await bridge.call('engine.tick', { dt_seconds: 0.016 });
    await desktopOverlay.renderFrame(hookTick);
    assert(
      String(customActorEntry[1].aura.style.background || '').includes('rgba(16, 185, 129'),
      `Custom .hook.json aura_color_override must apply emerald radial gradient, got ${customActorEntry[1].aura.style.background}`
    );
    assert.strictEqual(
      customActorEntry[1].shadow.style.transform,
      'scaleX(1.42)',
      'Custom .hook.json contact_shadow_scale must apply scaleX(1.42)'
    );

    // Verify fixed-timestep physics accumulator when physicsHz (120) > targetFps (30)
    await bridge.call('engine.set_performance_mode', {
      mode: 'Custom',
      target_fps: 30,
      physics_hz: 120,
      lighting_enabled: false,
    });
    const customFpsDeadline = Date.now() + 1000;
    while (desktopOverlay.targetFps !== 30 && Date.now() < customFpsDeadline) {
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.strictEqual(desktopOverlay.targetFps, 30, 'Custom 30 FPS mode must dynamically throttle overlay loop to 30 FPS');
    assert.strictEqual(desktopOverlay.physicsHz, 120, 'Custom 120 Hz physics must track physicsHz');
    assert.strictEqual(desktopOverlay.lightingEnabled, false, 'Custom lighting_enabled=false must keep Living Light disabled');

    // The independent vector preset still works with the two catalog rigs archived.
    const vkCanvas = new MiniElement('canvas');
    renderProceduralVectorRig(vkCanvas, 'vector_knight', 'walk', 0.25, false, null);
    assert(
      vkCanvas._ctx2d && vkCanvas._ctx2d.ops > 0,
      'vector_knight preset must draw articulated steel-and-crimson procedural rig onto <canvas>'
    );
    const ignisNode = desktopOverlay.actorNodes.get(ignisSpawn.companion_id);
    assert(
      ignisNode && ignisNode.sprite.style.display === 'block',
      'Canonical core shell must render its rich animated sprite bundle'
    );

    // Verify non-destructive `eat_popcorn` prop overlay keeps character sprite visible
    const [firstCompId, firstActorNode] = Array.from(desktopOverlay.actorNodes.entries())[0];
    await bridge.call('ui.companion_control', {
      companion_id: firstCompId,
      command: 'set_action',
      action: 'eat_popcorn',
    });
    const popFrame = await bridge.call('engine.tick', { dt_seconds: 0.016 });
    await desktopOverlay.renderFrame(popFrame);
    assert.strictEqual(
      firstActorNode.propOverlay.style.display,
      'grid',
      'eat_popcorn must activate .companion-prop-overlay with grid layout'
    );
    assert(
      String(firstActorNode.propOverlay.innerHTML || '').includes('eat_popcorn.gif'),
      'eat_popcorn prop overlay must bind eat_popcorn.gif'
    );
    assert(
      firstActorNode.sprite.style.display !== 'none' || firstActorNode.rigCanvas.style.display === 'block',
      'eat_popcorn must preserve character base sprite/rig non-destructively'
    );

    // Verify Dock `Snooze` sleeps AND wakes on second click, and Dock `Zen` preserves existing tier fields!
    const zoroSpawn = await bridge.call('engine.spawn_companion', { shell_id: 'triple_blade_wanderer', x: 400, y: 420 });
    const zoroCompId = zoroSpawn.companion_id;
    await desktopOverlay.renderFrame(await bridge.call('engine.tick', { dt_seconds: 0.016 }));
    const zoroNode = desktopOverlay.actorNodes.get(zoroCompId);
    assert(zoroNode, 'triple_blade_wanderer actor node must be mounted on overlay');
    const snoozeBtn = zoroNode.tray.querySelector('[data-dock="snooze"]');
    await snoozeBtn.dispatchAsync('click');
    const snoozedSnap = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === zoroCompId);
    assert.strictEqual(snoozedSnap.locomotion_state, 9, 'First Dock Snooze click must put companion to sleep (state 9)');
    await snoozeBtn.dispatchAsync('click');
    const wokenSnap = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === zoroCompId);
    assert.notStrictEqual(wokenSnap.locomotion_state, 9, 'Second Dock Snooze click MUST wake sleeping companion');

    // Verify canonical 3-preset `[data-dock="size"]` cycle (`0.50 -> 0.725 -> 0.375 -> 0.50`) AND non-clobbering Zen cascade update!
    const sizeCycleBtn = zoroNode.tray.querySelector('[data-dock="size"]');
    assert(sizeCycleBtn, 'Canonical 3x3 Settings matrix must expose [data-dock="size"] 3-preset cycle button');
    await sizeCycleBtn.dispatchAsync('click');
    const zoroAfterSize1 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === zoroCompId);
    assert(Math.abs(zoroAfterSize1.size_scale - 0.725) < 0.01, `First Size click from 0.50 must cycle to 0.725 (87px), got ${zoroAfterSize1.size_scale}`);
    await sizeCycleBtn.dispatchAsync('click');
    const zoroAfterSize2 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === zoroCompId);
    assert(Math.abs(zoroAfterSize2.size_scale - 0.375) < 0.01, `Second Size click must cycle to 0.375 (45px), got ${zoroAfterSize2.size_scale}`);
    await sizeCycleBtn.dispatchAsync('click');
    const zoroAfterSize3 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === zoroCompId);
    assert(Math.abs(zoroAfterSize3.size_scale - 0.50) < 0.01, `Third Size click must cycle back to 0.50 (60px), got ${zoroAfterSize3.size_scale}`);

    await bridge.call('settings.update_cascade', {
      tier: 'other_shell',
      companion_id: 'triple_blade_wanderer',
      speech_cadence: 'Zen',
    });
    const zoroCascAfterZen = await bridge.call('settings.get_cascade', { companion_id: 'triple_blade_wanderer' });
    assert.strictEqual(zoroCascAfterZen.resolved_preview.other_shell.speech_cadence, 'Zen', 'Zen update must set speech_cadence=Zen');
    assert.strictEqual(
      zoroCascAfterZen.resolved_preview.other_shell.physical_behavior,
      'Active',
      'Zen update MUST preserve triple_blade_wanderer physical_behavior=Active without clobbering'
    );
    assert(
      zoroCascAfterZen.cascade.other_shells.triple_blade_wanderer
        && zoroCascAfterZen.cascade.other_shells.triple_blade_wanderer.chat_ai
        && zoroCascAfterZen.cascade.other_shells.triple_blade_wanderer.chat_ai.Custom,
      'Zen update MUST preserve triple_blade_wanderer Custom chat_ai without clobbering'
    );

    // Stationary-cursor composer collapse (`.chat-close-btn`) MUST restore click-through!
    await bridge.call('ui.companion_control', { companion_id: firstCompId, command: 'open_reply', open: true });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    interactiveHitEl = firstActorNode.root;
    await firstActorNode.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 200 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false);
    interactiveHitEl = null; // Panel under stationary cursor vanishes on close!
    const closeChatBtn = firstActorNode.chatDialog.querySelector('.chat-close-btn');
    await closeChatBtn.dispatchAsync('click', { clientX: 200, clientY: 200 });
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'Closing overlay composer under a stationary cursor MUST restore setOverlayClickThrough(true)'
    );

    // Click-through lockup guard verification across pointerenter -> pointerleave, pointerup, pointercancel, window.blur
    interactiveHitEl = firstActorNode.root;
    await firstActorNode.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 200 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false, 'pointerenter must disable click-through');

    interactiveHitEl = null; // Cursor moved outside actor
    await firstActorNode.root.dispatchAsync('pointerleave', { clientX: 900, clientY: 900 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], true, 'pointerleave outside actor must restore click-through');

    // Simulate hover + Alt-Tab (`window.blur`) WITHOUT `pointerleave`!
    interactiveHitEl = firstActorNode.root;
    await firstActorNode.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 200 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false);
    interactiveHitEl = null;
    await global.window.dispatchWindowEvent('blur');
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], true, 'window.blur mid-hover MUST restore click-through');

    // Simulate drag + pointercancel outside actor
    interactiveHitEl = firstActorNode.root;
    await firstActorNode.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 200 });
    await firstActorNode.root.dispatchAsync('pointerdown', { clientX: 200, clientY: 200, pointerId: 1 });
    interactiveHitEl = null;
    await firstActorNode.root.dispatchAsync('pointercancel', { clientX: 850, clientY: 850, pointerId: 1 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], true, 'pointercancel outside actor MUST restore click-through');

    // Simulate drag + pointerup outside actor (with pointer capture)
    interactiveHitEl = firstActorNode.root;
    await firstActorNode.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 200 });
    await firstActorNode.root.dispatchAsync('pointerdown', { clientX: 200, clientY: 200, pointerId: 2 });
    await firstActorNode.root.dispatchAsync('pointermove', { clientX: 460, clientY: 320, pointerId: 2 });
    interactiveHitEl = null;
    await firstActorNode.root.dispatchAsync('pointerup', { clientX: 460, clientY: 320, pointerId: 2 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], true, 'pointerup outside actor MUST restore click-through');

    await bridge.call('engine.set_performance_mode', { mode: 'Balanced' });
    desktopOverlay.stop();

    // =========================================================================
    // 6. Canonical 2.0 Message-First `ui.bubble_click`, Variant B, Flow 1 & `min(300s, 5s * 2^k)` Snooze FSM
    // =========================================================================
    const uiShellSpawn = await bridge.call('engine.spawn_companion', { shell_id: 'serpent_duelist', x: 640, y: 500 });
    const uiCompId = uiShellSpawn.companion_id;
    await bridge.call('settings.update_cascade', {
      tier: 'system',
      chat_display_mode: 'NotificationBubble',
    });

    // Push unread message in NotificationBubble mode -> badge queued, message modal & chat stay closed
    const msg1 = await bridge.call('ui.push_message', { companion_id: uiCompId, message: 'Protego!' });
    assert.strictEqual(msg1.unread_count, 1);
    assert.strictEqual(msg1.message_modal_open, false, 'NotificationBubble mode must NOT auto-open standalone message modal');
    assert.strictEqual(msg1.chat_open, false, 'NotificationBubble mode must NOT auto-open chat composer');

    // Message-First: Click notification bubble -> opens standalone `message_modal_open = true`, `chat_open = false`, `button_tray_open = false`, `unread_count = 0`
    const bubClick = await bridge.call('ui.bubble_click', { companion_id: uiCompId });
    assert.strictEqual(bubClick.message_opened, true, 'Clicking notification bubble must open standalone message modal');
    assert.strictEqual(bubClick.chat_opened, false, 'Message-First bubble_click must keep chat_opened = false');
    const afterBubSnap = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === uiCompId);
    assert.strictEqual(afterBubSnap.message_modal_open, true, 'Snapshot message_modal_open must be true after bubble_click');
    assert.strictEqual(afterBubSnap.chat_open, false, 'Snapshot chat_open must stay false after Message-First bubble_click');
    assert.strictEqual(afterBubSnap.button_tray_open, false, 'Clicking notification bubble must NOT open button tray');
    assert.strictEqual(afterBubSnap.unread_count, 0, 'Clicking notification bubble must clear unread count');
    assert.strictEqual(afterBubSnap.active_speech, 'Protego!', 'Queued unread text must promote to active_speech on bubble_click');

    // Variant B (Case C with standalone `message_modal_open === true` && `!chat_open`):
    // Click shell (<5.0px) MUST open `button_tray_open = true` while keeping `message_modal_open = true`!
    await bridge.call('ui.pointer_down', { companion_id: uiCompId, x: 640, y: 500 });
    await bridge.call('ui.pointer_move', { companion_id: uiCompId, x: 642, y: 501 });
    const varB = await bridge.call('ui.pointer_up', { companion_id: uiCompId, vx: 0, vy: 0 });
    assert.strictEqual(varB.event, 'TrayOpened');
    assert.strictEqual(varB.button_tray_open, true, 'Variant B shell click must open button_tray_open = true');
    assert.strictEqual(varB.message_modal_open, true, 'Variant B shell click must keep standalone message_modal_open = true');
    assert.strictEqual(varB.chat_open, false);

    // Flow 1 (Case A: `open_reply` -> `chat_open && !button_tray_open`):
    // Click shell (<5.0px) MUST close BOTH `chat_open` & `message_modal_open` and switch to `button_tray_open = true`!
    await bridge.call('ui.companion_control', { companion_id: uiCompId, command: 'open_reply', open: true });
    await bridge.call('ui.pointer_down', { companion_id: uiCompId, x: 640, y: 500 });
    await bridge.call('ui.pointer_move', { companion_id: uiCompId, x: 642, y: 501 });
    const caseA = await bridge.call('ui.pointer_up', { companion_id: uiCompId, vx: 0, vy: 0 });
    assert.strictEqual(caseA.event, 'SwitchedToTray');
    assert.strictEqual(caseA.chat_open, false, 'Flow 1 shell click must close chat_open = false');
    assert.strictEqual(caseA.message_modal_open, false, 'Flow 1 shell click must close message_modal_open = false');
    assert.strictEqual(caseA.button_tray_open, true, 'Flow 1 shell click must open button_tray_open = true');

    // Queue a new unread notification bubble while tray is open, then click shell (<5.0px):
    // Case B: Tray open -> closes tray & chat, keeps unread notification count, and snoozes bubble (`k=1`)!
    await bridge.call('ui.push_message', { companion_id: uiCompId, message: 'Unread Slytherin note!' });
    await bridge.call('ui.pointer_down', { companion_id: uiCompId, x: 640, y: 500 });
    const caseB1 = await bridge.call('ui.pointer_up', { companion_id: uiCompId, vx: 0, vy: 0 });
    assert.strictEqual(caseB1.event, 'UiClosed');
    assert.strictEqual(caseB1.button_tray_open, false, 'Clicking shell when tray is open must close button tray');
    assert.strictEqual(caseB1.chat_open, false, 'Clicking shell when tray is open must keep chat closed');
    assert.strictEqual(caseB1.snooze_k, 1, 'Dismissing tray without addressing unread bubble must increment snooze_k to 1');
    const afterB1Snap = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === uiCompId);
    assert.strictEqual(afterB1Snap.unread_count, 1, 'Unaddressed notification bubble count must persist');

    // Open & dismiss again without addressing bubble -> exponential backoff `snooze_k === 2`
    await bridge.call('ui.pointer_down', { companion_id: uiCompId, x: 640, y: 500 });
    await bridge.call('ui.pointer_up', { companion_id: uiCompId, vx: 0, vy: 0 }); // open tray
    await bridge.call('ui.pointer_down', { companion_id: uiCompId, x: 640, y: 500 });
    const caseB2 = await bridge.call('ui.pointer_up', { companion_id: uiCompId, vx: 0, vy: 0 }); // close tray
    assert.strictEqual(caseB2.snooze_k, 2, 'Second unaddressed dismissal must increment snooze_k to 2');

    // Verify `ShowChatMessage` display mode auto-opens standalone `message_modal_open === true` (keeping `chat_open === false`)
    await bridge.call('settings.update_cascade', {
      tier: 'system',
      chat_display_mode: 'ShowChatMessage',
    });
    const showModeMsg = await bridge.call('ui.push_message', {
      companion_id: uiCompId,
      message: 'Direct ShowChatMessage!',
    });
    assert.strictEqual(showModeMsg.message_modal_open, true, 'ShowChatMessage mode must open message_modal_open immediately');
    assert.strictEqual(showModeMsg.chat_open, false, 'ShowChatMessage mode must keep composer chat_open closed until Reply is clicked');

    // =========================================================================
    // 7. True AI OODA Controller + ALL 5 Multimodal Sensory Channels (`ui.multimodal`)
    // =========================================================================
    assert.strictEqual(comparePerceptualHashes('f0f0f0f0a5a5a5a5', 'f0f0f0f0a5a5a5a4', 4).changed, false);
    assert.strictEqual(comparePerceptualHashes('f0f0f0f0a5a5a5a5', '0f0f0f0fa5a5a5a5', 4).changed, true);

    const ooda = new TrueAiOodaController();
    ooda.setTargetCompanion(uiCompId);
    const t0 = Date.now();
    ooda.recordUserActivity(t0);

    // Call `ooda.stepCycle(null, ...)` WITHOUT override so it invokes `window.ghostHost.captureScreenshot()`
    // returning `{ regionsHash, byteSize, base64Jpeg }` directly from `main.js`!
    global.__mockCaptureHash = 'aaaa0000bbbb1111';
    const cFirst = await ooda.stepCycle(null, t0 + 1000);
    assert.strictEqual(cFirst.triggered, true, 'Live main.js regionsHash screenshot payload MUST trigger OODA observation');

    global.__mockCaptureHash = 'aaaa0000bbbb1110'; // 1-bit delta (<4)
    const cClockTick = await ooda.stepCycle(null, t0 + 6000);
    assert.strictEqual(cClockTick.skipped, 'perceptual_hash_unchanged', '<4-bit jitter must be suppressed');
    assert.strictEqual(ooda.clockJitterSuppressed, 1);

    global.__mockCaptureHash = 'ffff9999cccc4444';
    const cAfk = await ooda.stepCycle(null, t0 + OODA_AFK_DORMANT_MS + 500);
    assert.strictEqual(cAfk.skipped, 'afk_dormant', '>= 3-min idle must enter AFK dormancy');
    assert.strictEqual(ooda.isAfkDormant, true);

    // Verify all 5 `MultimodalSensoryController` channels increment Rust `ui.multimodal` state!
    const sensory = new MultimodalSensoryController();
    sensory.setTargetCompanion(uiCompId);

    // (a) Voice Mic transcript
    const micRes = await sensory.ingestTranscript('jump for joy');
    assert.strictEqual(micRes.ok, true, 'Voice command transcript must route cleanly');

    // (b) Base64 File Attachment
    const attachRes = await sensory.attachFilePayload({
      name: 'architecture.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    });
    assert.strictEqual(attachRes.ok, true, 'Base64 file attachment must route cleanly');

    // (c) Desktop Screenshot via preload `captureScreenshot`
    global.__mockCaptureHash = '1234567890abcdef';
    const shotRes = await sensory.captureScreenAndSend();
    assert.strictEqual(shotRes.ok, true, 'captureScreenAndSend must route screenshot via preload captureScreenshot');

    // (d) Only a successful MediaRecorder session should register a clip.
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true, value: { mediaDevices: { getDisplayMedia: async ({ audio }) => {
        assert.strictEqual(audio, false);
        return { getTracks: () => [] };
      } } },
    });
    globalThis.MediaRecorder = class {
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable({ data: { size: 1024 } });
        this.onstop();
      }
    };
    const clipRes = await sensory.recordScreenClip(uiCompId, 25);
    delete globalThis.MediaRecorder;
    assert.strictEqual(clipRes.ok, true, 'recordScreenClip must record clip & increment recordings_count');

    // (e) Live Screen-Share: first when `getDisplayMedia` is unavailable -> MUST NOT wedge `liveShareActive`!
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });
    const deniedShare = await sensory.toggleLiveScreenShare();
    assert.strictEqual(deniedShare.ok, false, 'Unavailable getDisplayMedia must return ok=false');
    assert.strictEqual(sensory.liveShareActive, false, 'Failed getDisplayMedia MUST NOT wedge liveShareActive=true');

    // Now provide mock `getDisplayMedia` stream -> samples `<video>`+`<canvas>` frame with 64-bit hash, then stops cleanly
    let trackStopped = false;
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        mediaDevices: {
          getDisplayMedia: async () => ({
            getTracks: () => [{ stop: () => { trackStopped = true; } }],
            getVideoTracks: () => [{ addEventListener: () => {} }],
          }),
        },
      },
      configurable: true,
      writable: true,
    });
    const startedShare = await sensory.toggleLiveScreenShare();
    assert.strictEqual(startedShare.ok, true, 'Live screen-share with getDisplayMedia must start cleanly');
    assert.strictEqual(sensory.liveShareActive, true);
    const stoppedShare = await sensory.toggleLiveScreenShare();
    assert.strictEqual(stoppedShare.active, false, 'Second toggleLiveScreenShare must stop live share');
    assert.strictEqual(trackStopped, true, 'Stopping live screen-share must stop underlying MediaStreamTrack');

    const mmState = await bridge.call('ui.multimodal', { action: 'status' });
    assert(mmState.attachments_count >= 1, `Expected attachments_count >= 1, got ${mmState.attachments_count}`);
    assert(mmState.screenshots_count >= 2, `Expected screenshots_count >= 2, got ${mmState.screenshots_count}`);
    assert(mmState.recordings_count >= 1, `Expected recordings_count >= 1, got ${mmState.recordings_count}`);
    assert.strictEqual(
      mmState.mic_state && mmState.mic_state.Transcribed && mmState.mic_state.Transcribed.text,
      'jump for joy',
      `Rust multimodal state must record voice transcript in mic_state.Transcribed.text, got ${JSON.stringify(mmState.mic_state)}`
    );

    // =========================================================================
    // 8. Live 15-Tool `/agy-customizations` MCP Relay + Lease & UserGrab Preemption
    // =========================================================================
    const mcpInitAndList = await runMcpStdioBatch(TEST_PORT, [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
      { jsonrpc: '2.0', method: 'notifications/initialized', params: {} },
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    ]);
    const listedTools = mcpInitAndList[1].result.tools.map((t) => t.name);
    assert.strictEqual(listedTools.length, 15, `MCP server must expose all 15 tools, got ${listedTools.length}`);
    for (const reqTool of [
      'shell_list',
      'shell_spawn',
      'shell_despawn',
      'shell_takeover',
      'shell_release',
      'shell_act',
      'shell_move',
      'shell_speak',
      'shell_get_state',
      'shell_get_name',
      'shell_set_name',
      'genui_predownload',
      'checkpoint_save',
      'checkpoint_status',
      'checkpoint_resume',
    ]) {
      assert(listedTools.includes(reqTool), `Missing required MCP tool: ${reqTool}`);
    }

    const mcpBatch = await runMcpStdioBatch(TEST_PORT, [
      { jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'shell_list', arguments: {} } },
      { jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'shell_spawn', arguments: { shell_id: 'cyber_ta', x: 300, y: 400 } } },
      { jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'shell_takeover', arguments: { shell_id: '1', agent_id: 'agy-smoke', ttl_ms: 20000 } } },
      { jsonrpc: '2.0', id: 13, method: 'tools/call', params: { name: 'shell_move', arguments: { shell_id: '1', agent_id: 'other-intruder', x: 100, y: 100 } } },
      { jsonrpc: '2.0', id: 24, method: 'tools/call', params: { name: 'shell_move', arguments: { shell_id: '1', x: 100, y: 100 } } }, // Anonymous caller without agent_id!
      { jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'shell_move', arguments: { shell_id: '1', agent_id: 'agy-smoke', x: 777, y: 444 } } },
      { jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'shell_speak', arguments: { shell_id: '1', agent_id: 'agy-smoke', text: 'Live MCP relay online!' } } },
      { jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'shell_act', arguments: { shell_id: '1', agent_id: 'agy-smoke', action_name: 'eat_popcorn' } } },
      { jsonrpc: '2.0', id: 17, method: 'tools/call', params: { name: 'shell_get_state', arguments: { shell_id: '1' } } },
      { jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'shell_set_name', arguments: { ai_id: 'serpent_duelist', human_user_id: 'alex', name: 'Lady Serpent' } } },
      { jsonrpc: '2.0', id: 25, method: 'tools/call', params: { name: 'shell_set_name', arguments: { ai_id: 'serpent_duelist', human_user_id: 'hermione', name: 'Heiress Serpent' } } },
      { jsonrpc: '2.0', id: 19, method: 'tools/call', params: { name: 'shell_get_name', arguments: { ai_id: 'serpent_duelist', human_user_id: 'alex' } } },
      { jsonrpc: '2.0', id: 26, method: 'tools/call', params: { name: 'shell_get_name', arguments: { ai_id: 'serpent_duelist', human_user_id: 'hermione' } } },
      { jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'genui_predownload', arguments: { component_ids: ['genui_widget_0', 'genui_widget_3'] } } },
      { jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'checkpoint_save', arguments: { reason: 'wave2_mcp_smoke' } } },
      { jsonrpc: '2.0', id: 22, method: 'tools/call', params: { name: 'checkpoint_status', arguments: {} } },
      { jsonrpc: '2.0', id: 23, method: 'tools/call', params: { name: 'checkpoint_resume', arguments: {} } },
    ]);
    assert.strictEqual(mcpBatch.length, 17, 'Expected 17 MCP tool call responses');
    for (const r of mcpBatch) {
      assert(!r.error, `Unexpected MCP protocol error: ${JSON.stringify(r.error)}`);
    }

    const intruderMove = JSON.parse(mcpBatch[3].result.content[0].text);
    assert.strictEqual(intruderMove.live_connected, true, 'Rejected live MCP call MUST stay live_connected=true (no fake offline fallback)');
    assert.strictEqual(intruderMove.success, false, 'Intruder agent without lease MUST be rejected');

    const anonIntruderMove = JSON.parse(mcpBatch[4].result.content[0].text);
    assert.strictEqual(anonIntruderMove.live_connected, true, 'Anonymous rejected MCP call MUST stay live_connected=true');
    assert.strictEqual(anonIntruderMove.success, false, 'Anonymous caller omitting agent_id MUST NOT bypass active lease');

    const validMove = JSON.parse(mcpBatch[5].result.content[0].text);
    assert.strictEqual(validMove.live_connected, true);
    assert.strictEqual(validMove.success, true);

    const getNameAlex = JSON.parse(mcpBatch[11].result.content[0].text);
    const getNameHermione = JSON.parse(mcpBatch[12].result.content[0].text);
    assert.strictEqual(getNameAlex.name, 'Lady Serpent', 'shell_get_name(alex) must return Lady Serpent');
    assert.strictEqual(getNameHermione.name, 'Heiress Serpent', 'shell_get_name(hermione) must return distinct scoped Heiress Serpent');

    const genuiMcpPayload = JSON.parse(mcpBatch[13].result.content[0].text);
    assert.strictEqual(genuiMcpPayload.live_connected, true);
    assert.strictEqual(genuiMcpPayload.predownloaded_count, 2, 'MCP genui_predownload must predownload both component_ids');

    const spawnedPayload = JSON.parse(mcpBatch[1].result.content[0].text);
    assert(spawnedPayload.companion_id >= 1, 'shell_spawn must spawn cyber_ta');

    const preGrabMcpSnap = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === 1);
    assert(preGrabMcpSnap, 'Companion #1 must exist in HostRuntime after MCP batch');
    assert.strictEqual(preGrabMcpSnap.active_speech, 'Live MCP relay online!');

    // Priority-3 UserGrab preemption over active Priority-2 AntigravitySession lease (+ canonical drag UI tuck)!
    await bridge.call('ui.pointer_down', { companion_id: 1, x: 777, y: 444 });
    await bridge.call('ui.pointer_move', { companion_id: 1, x: 810, y: 460, world_x: 810, world_y: 460 });
    const preemptBatch = await runMcpStdioBatch(TEST_PORT, [
      { jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'shell_move', arguments: { shell_id: '1', agent_id: 'agy-smoke', x: 200, y: 200 } } },
    ]);
    const preemptedMove = JSON.parse(preemptBatch[0].result.content[0].text);
    assert.strictEqual(preemptedMove.live_connected, true, 'UserGrab-preempted MCP call must report live_connected=true');
    assert.strictEqual(preemptedMove.success, false, 'Priority-3 UserGrab MUST preempt MCP shell_move');
    await bridge.call('ui.pointer_up', { companion_id: 1, vx: 0, vy: 0 });

    // Clean release & despawn via MCP
    const cleanupBatch = await runMcpStdioBatch(TEST_PORT, [
      { jsonrpc: '2.0', id: 31, method: 'tools/call', params: { name: 'shell_release', arguments: { shell_id: '1', agent_id: 'agy-smoke' } } },
      { jsonrpc: '2.0', id: 32, method: 'tools/call', params: { name: 'shell_despawn', arguments: { shell_id: String(spawnedPayload.companion_id) } } },
    ]);
    assert.strictEqual(JSON.parse(cleanupBatch[1].result.content[0].text).success, true);

    const postMcpTick = await bridge.call('engine.tick', { dt_seconds: 0.001 });
    const comp1 = postMcpTick.companions.find((c) => c.id === 1);
    assert(comp1, 'Companion #1 must exist in HostRuntime');
    assert.strictEqual(comp1.message_modal_open, false, 'Canonical >=5px UserGrab drag must tuck open speech modal');

    // =========================================================================
    // 9. Cross-Host Parity Audit Regression Checks (Blockers 1-8 + Defects 1-7)
    // =========================================================================
    assert.strictEqual(normalizeLiquidThemeId('GoogleLight'), 'google_light', 'GoogleLight alias must normalize to google_light');
    assert.strictEqual(normalizeLiquidThemeId('DarkGlass'), 'dark_glass', 'DarkGlass alias must normalize to dark_glass');

    const themeSetRes = await bridge.call('theme.set', { theme: 'Catppuccin' });
    assert.strictEqual(themeSetRes.theme, 'Catppuccin', 'theme.set must persist Catppuccin');
    const pingAfterTheme = await bridge.call('engine.ping', {});
    assert.strictEqual(pingAfterTheme.theme, 'Catppuccin', 'engine.ping must expose top-level theme');

    const turboMode = await bridge.call('engine.set_performance_mode', { mode: 'Turbo' });
    assert.strictEqual(turboMode.performance_mode.mode, 'Turbo');
    const boostPreserve = await bridge.call('engine.set_performance_mode', { hardware_boost: true });
    assert.strictEqual(boostPreserve.performance_mode.mode, 'Turbo', 'hardware_boost update must not reset Turbo mode');

    // Defect #5: settings_cascade.js and lab_studio.js must hydrate Turbo into #perf-mode-select and #lab-perf-select
    const perfCheckSettingsEl = new MiniElement('section');
    await renderSettingsCascadeView(perfCheckSettingsEl);
    assert.strictEqual(
      perfCheckSettingsEl.querySelector('#perf-mode-select')?.value,
      'Turbo',
      'settings_cascade.js #perf-mode-select must hydrate Turbo mode'
    );
    const perfCheckLabEl = new MiniElement('section');
    await renderLabStudioView(perfCheckLabEl);
    assert.strictEqual(
      perfCheckLabEl.querySelector('#lab-perf-select')?.value,
      'Turbo',
      'lab_studio.js #lab-perf-select must hydrate Turbo mode'
    );

    // Defect #4: wardrobe_store.js must hydrate per_shell_lighting_overrides so right-click Toggle Shell Lighting flips OFF -> ON
    await bridge.call('settings.update_cascade', {
      shell_lighting_id: 'cyber_ta',
      shell_lighting_enabled: false,
    });
    // Exercise the lighting override on this exact edition, even if a sibling is live.
    globalThis.ShellVariants.remember('cyber_ta');
    const wardCheckEl = new MiniElement('section');
    await renderWardrobeStoreView(wardCheckEl, { current: null }, { navigateTo: async () => {} });
    const taTile = wardCheckEl.querySelector('[data-shell-id="cyber_ta"]');
    assert(taTile, 'Wardrobe must render cyber_ta tile');
    await taTile.dispatchAsync('contextmenu', { clientX: 200, clientY: 200 });
    const ctxMenuEl = toastRoot.children[toastRoot.children.length - 1];
    assert(ctxMenuEl && ctxMenuEl.innerHTML.includes('Muted'), 'Wardrobe context menu must hydrate Muted lighting state');
    const toggleLightBtn = ctxMenuEl.querySelector('[data-dash-cmd="toggle_lighting"]');
    assert(toggleLightBtn, 'Wardrobe context menu must expose toggle_lighting button');
    await toggleLightBtn.dispatchAsync('click');
    const cascAfterFlip = await bridge.call('settings.get_cascade', {});
    assert.strictEqual(
      cascAfterFlip.cascade.per_shell_lighting_overrides.cyber_ta,
      true,
      'Clicking Toggle Shell Lighting on muted shell in Wardrobe must flip override to true'
    );

    const wsBeforeDrop = await bridge.call('engine.get_world_state', {});
    const targetForDrop = wsBeforeDrop.companions.find((c) => c.companion_id === 1) || wsBeforeDrop.companions[0];
    const dropViaAlias = await bridge.call('swarm.drop_item', {
      item_type: 'coin',
      x: targetForDrop.x,
      y: targetForDrop.y,
    });
    assert(dropViaAlias.item_id >= 1, 'swarm.drop_item must spawn collectible item');
    const worldState = await bridge.call('engine.get_world_state', {});
    assert(Array.isArray(worldState.items) && worldState.items.length >= 1, 'engine.get_world_state must include spawned items');
    assert(worldState.companions[0].companion_id >= 1 && typeof worldState.companions[0].aura_hex === 'string');
    for (let i = 0; i < 30; i += 1) {
      await bridge.call('engine.tick', { dt_seconds: 1 / 60 });
    }

    const swStatus = await bridge.call('swarm.get_status', {});
    assert(Array.isArray(swStatus.leaderboard), 'swarm.get_status must return synthesized leaderboard array');
    const totalForaged = swStatus.leaderboard.reduce((acc, row) => acc + Number(row.items_foraged || 0), 0);
    assert(totalForaged >= 1, `swarm.get_status leaderboard must count foraged items >= 1, got ${totalForaged}`);

    // Tier-4 per-shell size scale must NOT overwrite companion #1 scale when companion #1 is a different shell
    await bridge.call('ui.companion_control', { companion_id: 1, command: 'set_scale', scale: 0.72 });
    await bridge.call('settings.update_cascade', { tier: 'other_shell', companion_id: 'plugsuit_pilot_zero', shell_id: 'plugsuit_pilot_zero', shell_size_scale: 1.88 });
    const wsAfterOtherScale = await bridge.call('engine.get_world_state', {});
    const c1After = wsAfterOtherScale.companions.find((c) => c.companion_id === 1);
    assert(Math.abs(c1After.size_scale - 0.72) < 0.05, `Companion #1 scale must stay ~0.72, got ${c1After.size_scale}`);

    // Round-4 Challenges 1-4 Regressions:
    // Challenge 1: Selecting Eco in Settings & Turbo in Lab hydrates canonical FPS, Hz, and Aura checkbox
    const perfModeSel = perfCheckSettingsEl.querySelector('#perf-mode-select');
    perfModeSel.value = 'Eco';
    await perfModeSel.dispatchAsync('change', { target: perfModeSel });
    assert.strictEqual(perfCheckSettingsEl.querySelector('#perf-fps').value, '30', 'Eco preset must hydrate #perf-fps to 30');
    assert.strictEqual(perfCheckSettingsEl.querySelector('#perf-hz').value, '30', 'Eco preset must hydrate #perf-hz to 30');
    assert.strictEqual(perfCheckSettingsEl.querySelector('#perf-lighting').checked, false, 'Eco preset must hydrate #perf-lighting to false');
    const stEco = await bridge.call('engine.status', {});
    assert.strictEqual(stEco.performance_config.mode, 'Eco');
    assert.strictEqual(stEco.performance_config.target_fps, 30);
    assert.strictEqual(stEco.performance_config.physics_hz, 30);
    assert.strictEqual(stEco.performance_config.lighting_enabled, false);

    const labPerfSel = perfCheckLabEl.querySelector('#lab-perf-select');
    labPerfSel.value = 'Turbo';
    await labPerfSel.dispatchAsync('change', { target: labPerfSel });
    assert.strictEqual(perfCheckLabEl.querySelector('#lab-perf-fps').value, '90', 'Turbo preset must hydrate #lab-perf-fps to 90');
    assert.strictEqual(perfCheckLabEl.querySelector('#lab-perf-hz').value, '90', 'Turbo preset must hydrate #lab-perf-hz to 90');
    assert.strictEqual(perfCheckLabEl.querySelector('#lab-perf-lighting').checked, true, 'Turbo preset must hydrate #lab-perf-lighting to true');

    // Challenge 2: Overlay theme cycle persists via theme.set AND per_shell_lighting_overrides syncs live onto desktopOverlay
    const zoroOverlayNode = desktopOverlay.actorNodes.get(zoroCompId);
    assert(zoroOverlayNode, 'zoroOverlayNode must still exist on desktopOverlay');
    const overlayThemeBtn = zoroOverlayNode.tray.querySelector('[data-dock="theme"]');
    await overlayThemeBtn.dispatchAsync('click');
    const stAfterOverlayTheme = await bridge.call('engine.status', {});
    assert.strictEqual(
      normalizeLiquidThemeId(stAfterOverlayTheme.theme),
      docElement.getAttribute('data-theme'),
      'Overlay [data-dock="theme"] click must persist theme to backend via theme.set'
    );

    await bridge.call('settings.update_cascade', { shell_lighting_id: 'triple_blade_wanderer', shell_lighting_enabled: false });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(zoroOverlayNode.aura.style.display, 'none', 'Muting triple_blade_wanderer lighting via cascade must hide overlay aura on next renderFrame');
    assert.strictEqual(
      zoroOverlayNode.tray.querySelector('[data-dock="lighting"]').classList.contains('active'),
      false,
      'Muting triple_blade_wanderer lighting via cascade must clear [data-dock="lighting"] .active state'
    );
    await bridge.call('settings.update_cascade', { shell_lighting_id: 'triple_blade_wanderer', shell_lighting_enabled: true });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(zoroOverlayNode.aura.style.display, 'block', 'Unmuting triple_blade_wanderer lighting via cascade must restore overlay aura on next renderFrame');

    // Challenge 3: Canonical 3-preset `[data-dock="size"]` clears localScaleOverrides once RPC resolves so subsequent cascade updates apply live
    const zoroSizeBtn = zoroOverlayNode.tray.querySelector('[data-dock="size"]');
    assert(zoroSizeBtn, 'Overlay tray must expose canonical [data-dock="size"] button');
    await zoroSizeBtn.dispatchAsync('click', { currentTarget: zoroSizeBtn });
    assert.strictEqual(desktopOverlay.localScaleOverrides.has(zoroCompId), false, 'localScaleOverrides must clear once set_scale RPC resolves');
    await bridge.call('settings.update_cascade', { shell_id: 'triple_blade_wanderer', shell_size_scale: 0.375 });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(
      zoroOverlayNode.root.style.width,
      `${computeCompanionPixelSize(0.375)}px`,
      'Subsequent cascade shell_size_scale=0.375 (45px) update must resize overlay actor after wing size preset use'
    );
    await bridge.call('settings.update_cascade', { shell_id: 'triple_blade_wanderer', shell_size_scale: 0.5 });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(
      zoroOverlayNode.root.style.width,
      `${computeCompanionPixelSize(0.5)}px`,
      'Subsequent cascade shell_size_scale=0.5 (60px) update must restore canonical 100% size'
    );

    // Challenge 4: Spawning alias 'ag_witch' canonicalizes scuffle_leaderboard & renders without split keys in swarm_studio.js
    const spWitchAlias = await bridge.call('engine.spawn_companion', { shell_id: 'ag_witch', x: 520, y: 420 });
    assert.strictEqual(spWitchAlias.shell_id, 'starlight_witch');
    const swCanon = await bridge.call('swarm.get_status', {});
    assert(!Object.prototype.hasOwnProperty.call(swCanon.scuffle_leaderboard, 'ag_witch'), 'scuffle_leaderboard must NOT contain raw alias key ag_witch');
    assert(Object.prototype.hasOwnProperty.call(swCanon.scuffle_leaderboard, 'starlight_witch'), 'scuffle_leaderboard must contain canonical starlight_witch');
    const swarmCheckEl = new MiniElement('section');
    await renderSwarmStudioView(swarmCheckEl);
    assert(swarmCheckEl.innerHTML.includes('starlight_witch'), 'Swarm Studio leaderboard must render canonical starlight_witch');
    await bridge.call('engine.despawn_companion', { companion_id: spWitchAlias.companion_id });

    // Round-5 Regression A (R4-4): Explicit per-shell true override illuminates even when global Eco mode has lighting_enabled=false
    await bridge.call('engine.set_performance_mode', { mode: 'Eco' });
    await bridge.call('settings.update_cascade', { shell_lighting_id: 'triple_blade_wanderer', shell_lighting_enabled: true });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(
      zoroOverlayNode.aura.style.display,
      'block',
      'Explicit per-shell lighting=true must render aura even when global Eco mode disables default lighting'
    );
    assert.strictEqual(
      zoroOverlayNode.tray.querySelector('[data-dock="lighting"]').classList.contains('active'),
      true,
      '[data-dock="lighting"] must remain active for explicit true override under Eco mode'
    );
    await bridge.call('engine.set_performance_mode', { mode: 'Balanced' });

    // Round-5 Regression B (R4-5): Gear 5 metamorphosis updates live node.comp.shell_id & tray closures without stale elastic_captain
    const spLuffyLive = await bridge.call('engine.spawn_companion', { shell_id: 'elastic_captain', x: 640, y: 420 });
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    const luffyLiveNode = desktopOverlay.actorNodes.get(spLuffyLive.companion_id);
    assert(luffyLiveNode, 'elastic_captain actor node must exist');
    assert.strictEqual(luffyLiveNode.comp.shell_id, 'elastic_captain');
    await luffyLiveNode.tray.querySelector('[data-act="signature"]').dispatchAsync('click', {});
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(luffyLiveNode.comp.shell_id, 'sun_liberator', 'Live node.comp.shell_id must update to sun_liberator after Gear 5 morph');
    assert(
      luffyLiveNode.tray.querySelector('.wing-header-title').textContent.includes('sun_liberator'),
      'Wing header title must update to sun_liberator after Gear 5 morph'
    );
    const g5LightBtn = luffyLiveNode.tray.querySelector('[data-dock="lighting"]');
    await g5LightBtn.dispatchAsync('click', { currentTarget: g5LightBtn });
    const cascAfterG5Light = await bridge.call('settings.get_cascade', {});
    assert.strictEqual(
      cascAfterG5Light.cascade.per_shell_lighting_overrides.sun_liberator,
      false,
      'Toggling wing lighting after Gear 5 morph must target sun_liberator, not stale elastic_captain'
    );
    await luffyLiveNode.tray.querySelector('[data-act="signature"]').dispatchAsync('click', {});
    await desktopOverlay.renderFrame(await bridge.call('engine.get_world_state', {}));
    assert.strictEqual(luffyLiveNode.comp.shell_id, 'elastic_captain', 'Second Gear 5 signature click must revert back to elastic_captain');

    // Round-6 Regression A (Defect 4): Lab 37-Action Bench targets active Elastic Captain companion (#N) and toggles Gear 5 bidirectionally
    const labR6El = new MiniElement('section');
    await renderLabStudioView(labR6El);
    const labG5Btn = labR6El.querySelector('[data-lab-action="gear_5_transform"]');
    assert(labG5Btn, 'Lab 37-action bench must render gear_5_transform chip');
    await labG5Btn.dispatchAsync('click', {});
    const afterLabG5Click1 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === spLuffyLive.companion_id);
    assert.strictEqual(afterLabG5Click1.shell_id, 'sun_liberator', 'Lab bench Gear 5 click 1 must morph spawned companion to sun_liberator');
    await labG5Btn.dispatchAsync('click', {});
    const afterLabG5Click2 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === spLuffyLive.companion_id);
    assert.strictEqual(afterLabG5Click2.shell_id, 'elastic_captain', 'Lab bench Gear 5 click 2 must revert spawned companion back to elastic_captain');
    await bridge.call('engine.despawn_companion', { companion_id: spLuffyLive.companion_id });

    // Round-6 Regression B (Defect 1): Settings Cascade [data-shell-light] Leaderboard chips under Eco mode + live stage & preset sync
    await bridge.call('engine.set_performance_mode', { mode: 'Eco' });
    const settingsPreR6 = new MiniElement('section');
    await renderSettingsCascadeView(settingsPreR6);
    const probeChipSid = settingsPreR6.querySelector('[data-shell-light]')?.getAttribute('data-shell-light');
    assert(probeChipSid, 'Settings leaderboard must render at least one [data-shell-light] chip');
    await bridge.call('settings.update_cascade', { reset_shell_lighting: probeChipSid });
    const settingsR6El = new MiniElement('section');
    await renderSettingsCascadeView(settingsR6El);
    const targetChipR6 = settingsR6El.querySelector(`[data-shell-light="${probeChipSid}"]`);
    assert(targetChipR6, `Settings leaderboard must render [data-shell-light="${probeChipSid}"] chip`);
    assert.strictEqual(
      targetChipR6.classList.contains('active'),
      false,
      'Un-overridden [data-shell-light] chip MUST start Muted (inactive) under Eco mode'
    );
    await targetChipR6.dispatchAsync('click', {});
    assert.strictEqual(
      targetChipR6.classList.contains('active'),
      true,
      'First click on [data-shell-light] under Eco mode MUST enable Light ON (true)'
    );
    const cascAfterR6Chip = await bridge.call('settings.get_cascade', { companion_id: probeChipSid });
    assert.strictEqual(
      cascAfterR6Chip.cascade.per_shell_lighting_overrides[probeChipSid],
      true,
      'First click under Eco must persist per_shell_lighting_overrides[sid] = true'
    );
    await bridge.call('engine.set_performance_mode', { mode: 'Balanced' });

    // =========================================================================
    // 9. Round-1 Audit Desktop DOM & HAL Verification ([P1-6], [P1-7], [P1-12], [P1-14], [P2-15], [P2-18])
    // =========================================================================
    // [P2-18]: Multi-DPI & 4-edge taskbar clock masking
    assert.strictEqual(
      computeTaskbarClockMaskRect({ bounds: { x: 0, y: 0, width: 2560, height: 1440 }, workArea: { x: 0, y: 60, width: 2560, height: 1380 }, edge: 1 }).edge,
      'top',
      '[P2-18] Top taskbar must mask top-right clock region'
    );
    assert.strictEqual(
      computeTaskbarClockMaskRect({ bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 80, y: 0, width: 1840, height: 1080 }, edge: 0 }).edge,
      'left',
      '[P2-18] Left vertical taskbar must mask bottom-left clock region'
    );
    assert.strictEqual(
      computeTaskbarClockMaskRect({ bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1080 }, platform: 'darwin' }).edge,
      'top',
      '[P2-18] macOS darwin menu bar must mask top-right clock region'
    );

    // [P1-12]: Composable Store "Create New Shell (Mint)" UI flow -> `catalog.create_shell`
    const storeR1El = new MiniElement('section');
    await renderWardrobeStoreView(storeR1El, { current: null }, { navigateTo: async () => {} });
    const openMintBtn = storeR1El.querySelector('#btn-open-compose-shell');
    assert(openMintBtn, '[P1-12] Wardrobe Store must render #btn-open-compose-shell');
    await openMintBtn.dispatchAsync('click', {});
    const mintNameInput = storeR1El.querySelector('#compose-shell-name');
    const mintBtn = storeR1El.querySelector('#btn-mint-composed-shell');
    assert(mintNameInput && mintBtn, '[P1-12] Clicking #btn-open-compose-shell must render compose shell form');
    mintNameInput.value = 'Zephyr Astral';
    await mintBtn.dispatchAsync('click', {});
    const afterMintCat = await bridge.call('catalog.list_shells', {});
    assert(
      afterMintCat.shells.some((s) => s.name === 'Zephyr Astral'),
      '[P1-12] #btn-mint-composed-shell must mint and persist new shell in catalog'
    );

    // [P1-6] & [P1-14]: Settings Cascade `#cascade-model-override` + `straw_hat_crew` 10-companion preset
    const cascR1El = new MiniElement('section');
    await renderSettingsCascadeView(cascR1El);
    const tierR1Sel = cascR1El.querySelector('#cascade-tier');
    if (tierR1Sel && tierR1Sel.value !== 'main_shell') {
      tierR1Sel.value = 'main_shell';
      await tierR1Sel.dispatchAsync('change', { target: tierR1Sel });
    }
    const modelOverrideSel = cascR1El.querySelector('#cascade-model-override');
    assert(modelOverrideSel, '[P1-6] Settings Cascade must render #cascade-model-override dropdown');
    modelOverrideSel.value = 'local_gemma';
    await modelOverrideSel.dispatchAsync('change', { target: modelOverrideSel });
    const cascAfterOverride = await bridge.call('settings.get_cascade', {});
    assert.strictEqual(
      cascAfterOverride.resolved_preview.main_shell.model_override,
      'local_gemma',
      '[P1-6] Saving #cascade-model-override must update resolved_preview.main_shell.model_override'
    );
    const corePresetBtn = cascR1El.querySelector('[data-swarm-preset="core_vanguard_six"]');
    assert(corePresetBtn, '[P1-14] Settings Cascade must render [data-swarm-preset="core_vanguard_six"] button');
    await corePresetBtn.dispatchAsync('click', {});
    const crewSnaps = (await bridge.call('engine.get_snapshots', {})).companions;
    assert(crewSnaps.length >= 6, `[P1-14] core_vanguard_six preset must spawn all 6 Core Vanguard companions (got ${crewSnaps.length})`);

    // [P1-7]: AI Hub `.btn-refresh-models` live refresh button
    const hubR1El = new MiniElement('section');
    await renderAiBudgetView(hubR1El);
    const refreshModelsBtns = hubR1El.querySelectorAll('.btn-refresh-models');
    assert(refreshModelsBtns.length >= 1, '[P1-7] AI Hub must render .btn-refresh-models buttons');

    // [P2-15]: Lab MCP Upstream binding UI (`#mcp-upstream-ns`, `#mcp-upstream-url`, `#btn-save-mcp-upstream`)
    const labMcpR1El = new MiniElement('section');
    await renderLabStudioView(labMcpR1El);
    assert(
      labMcpR1El.querySelector('#mcp-upstream-ns') &&
        labMcpR1El.querySelector('#mcp-upstream-url') &&
        labMcpR1El.querySelector('#btn-save-mcp-upstream'),
      '[P2-15] Lab view must render outbound MCP upstream configuration controls'
    );

    // =========================================================================
    // 10. 3-Dot Chat Bubble Notification & Live Mid-Foraging Hover/Click Halt
    // =========================================================================
    const notifSvg2 = notifBubbleSvg('smokeNotifGrad');
    assert.strictEqual(
      (notifSvg2.match(/<circle class="notif-svg-dot/g) || []).length,
      3,
      'Desktop 2.0 notifBubbleSvg must render 3 <circle class="notif-svg-dot"> elements'
    );
    assert(
      notifSvg2.includes('cx="9.2"') &&
        notifSvg2.includes('cx="14.0"') &&
        notifSvg2.includes('cx="18.8"') &&
        notifSvg2.includes('fill="var(--notif-dot-ink, #0f172a)"'),
      'Desktop 2.0 notifBubbleSvg dots must specify explicit fill="var(--notif-dot-ink, #0f172a)"'
    );
    const trayTalkSvg2 = filledIcon('trayTalk', 16);
    assert(
      trayTalkSvg2.includes('M8.3 10a1.15 1.15') &&
        trayTalkSvg2.includes('M12 10a1.15 1.15') && trayTalkSvg2.includes('M15.7 10a1.15 1.15'),
      'Desktop 2.0 filledIcon("trayTalk") must include 3 horizontal cutout dots'
    );
    const overlayCss2 = fs.readFileSync(path.join(__dirname, 'renderer', 'css', 'overlay.css'), 'utf8');
    assert(
      overlayCss2.includes('.notif-svg-dot') && overlayCss2.includes('fill: var(--notif-dot-ink, #0f172a) !important;'),
      'Desktop 2.0 overlay.css must enforce high-contrast .notif-svg-dot fill'
    );
    assert(
      overlayCss2.includes('.notif-bubble-svg .notif-stop-top') && overlayCss2.includes('.notif-bubble-svg .notif-stop-bot'),
      'Desktop 2.0 overlay.css must bind .notif-stop-top / .notif-stop-bot for live SVG gradient theme updates'
    );
    const tokensCss2 = fs.readFileSync(path.join(__dirname, 'renderer', 'css', 'tokens.css'), 'utf8');
    for (const expectedToken of [
      '--notif-fill-top: #ffffff;',
      '--notif-fill-top: #24304c;',
      '--notif-fill-top: #15424e;',
      '--notif-fill-top: #461d3a;',
      '--notif-fill-top: #463113;',
      '--notif-fill-top: #291a58;',
      '--notif-fill-top: #3b3c56;',
      '--notif-fill-top: #1f304d;',
    ]) {
      assert(tokensCss2.includes(expectedToken), `Desktop 2.0 tokens.css missing theme-harmonized token: ${expectedToken}`);
    }

    // Verify live HostBridge mid-foraging sprint stops immediately on hover (set_hovered) and click (pointer_down)
    const forageSpawn = await bridge.call('engine.spawn_companion', { shell_id: 'ghostshell', x: 320, y: 1080 });
    const forageCid = forageSpawn.companion_id;
    await bridge.call('engine.tick', { dt_seconds: 1 / 60 }); // settle onto floor (is_grounded = 1)
    await bridge.call('swarm.drop_item', { item_type: 'meat', x: 540, y: 1060 });
    await bridge.call('engine.tick', { dt_seconds: 1 / 60 }); // enter ForagingDash (vx = 210)
    const dashSnap = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === forageCid);
    assert(dashSnap && Math.abs(dashSnap.vx) > 50, `Expected foraging dash vx > 50, got ${dashSnap && dashSnap.vx}`);

    await bridge.call('ui.companion_control', { companion_id: forageCid, command: 'set_hovered', hovered: true });
    const hoverSnap1 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === forageCid);
    assert.strictEqual(hoverSnap1.vx, 0, 'set_hovered=true must immediately zero vx mid-foraging');
    assert.strictEqual(hoverSnap1.locomotion_state, 0, 'set_hovered=true must transition sprinting shell to Idle (0)');
    await bridge.call('engine.tick', { dt_seconds: 1 / 60 });
    const hoverSnap2 = (await bridge.call('engine.get_snapshots', {})).companions.find((c) => c.id === forageCid);
    assert.strictEqual(hoverSnap2.vx, 0, 'Hovered companion must stay stationary even while nearby item is unclaimed');
    await bridge.call('ui.companion_control', { companion_id: forageCid, command: 'set_hovered', hovered: false });
    await bridge.call('engine.despawn_companion', { companion_id: forageCid });

    // =========================================================================
    // 11. Do Not Disturb (`do_not_disturb`) Setting, Context Menu, Slash & RPC
    // =========================================================================
    const dndSettingsEl = new MiniElement('section');
    await renderSettingsCascadeView(dndSettingsEl);
    const dndChkEl = dndSettingsEl.querySelector('#chkDoNotDisturb');
    assert(dndChkEl, 'SettingsCascadeView must render #chkDoNotDisturb toggle');

    const dndSpawn = await bridge.call('engine.spawn_companion', { shell_id: 'ghostshell', x: 400, y: 1080 });
    const dndCid = dndSpawn.companion_id;
    const prePush = await bridge.call('ui.push_message', {
      companion_id: dndCid,
      message: 'Autonomous telemetry ping before DND!',
    });
    assert(
      prePush.unread_count >= 1 || Boolean(prePush.speech),
      'Before DND, ui.push_message must queue unread or show speech'
    );

    const dndOnRes = await bridge.call('settings.update_cascade', {
      tier: 'system',
      do_not_disturb: true,
    });
    assert.strictEqual(dndOnRes.do_not_disturb, true, 'settings.update_cascade must return do_not_disturb=true');

    const dndSnap = await bridge.call('engine.get_snapshots', {});
    assert.strictEqual(dndSnap.do_not_disturb, true, 'engine.get_snapshots must expose do_not_disturb=true');
    const dndComp = dndSnap.companions.find((c) => c.id === dndCid);
    assert.strictEqual(dndComp.unread_count, 0, 'Enabling DND must clear unread_count to 0');
    assert.strictEqual(dndComp.bubble_visible, false, 'Enabling DND must hide notification bubble');
    assert.strictEqual(dndComp.active_speech ?? null, null, 'Enabling DND must clear active autonomous speech');

    const mutedPush = await bridge.call('ui.push_message', {
      companion_id: dndCid,
      message: 'Should be suppressed while DND is ON!',
    });
    assert.strictEqual(mutedPush.unread_count, 0, 'ui.push_message must return unread_count=0 under DND');
    assert.strictEqual(mutedPush.bubble_visible, false, 'ui.push_message must keep bubble_visible=false under DND');
    assert.strictEqual(mutedPush.speech, null, 'ui.push_message must keep speech=null under DND');

    // Direct user chat still replies cleanly under DND
    const directChatUnderDnd = await bridge.call('ai.chat', {
      companion_id: dndCid,
      message: 'Hello directly from Talk composer!',
      model_override: 'static',
    });
    assert(Boolean(directChatUnderDnd.reply), 'Direct user-initiated ai.chat must still return a reply under DND');

    // /dnd slash command via ai.chat toggles DND back OFF
    const slashDndOff = await bridge.call('ai.chat', {
      companion_id: dndCid,
      message: '/dnd',
    });
    assert.strictEqual(slashDndOff.do_not_disturb, false, '/dnd slash command must toggle do_not_disturb back to false');
    await bridge.call('engine.despawn_companion', { companion_id: dndCid });

    console.log(JSON.stringify({
      smoke: 'PASS',
      zeroEmojisAndZeroBordersVerified: desktopFiles.length - 1,
      preloadParityVerified: preloadExposedKeys.size,
      rpcContractVerified: allowedRpcMethods.size,
      shellsCanonicalVerified: expectedCount,
      customStudioCompiledTotal: postCompileCat.shells.length,
      round1MintedTotal: afterMintCat.shells.length,
      viewsDomVerified: 8,
      observerModeZeroTicksVerified: true,
      clickThroughLockupGuardsVerified: 5,
      threeCaseChatTraySnoozeVerified: true,
      multimodalSensoryChannelsVerified: 5,
      oodaJitterAndAfkVerified: true,
      liveMcpToolsVerified: 15,
      userGrabPreemptionVerified: true,
      genUiUs: genui.elapsed_us,
    }));
  } finally {
    delete process.env.GHOSTNSHELL_CHECKPOINT_PATH;
    bridge.stop();
    try {
      fs.rmSync(tmpDataDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

runSmoke().catch((err) => {
  console.error('Desktop smoke_test FAILED:', err);
  process.exit(1);
});
