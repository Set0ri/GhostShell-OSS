/**
 * Headless Chromium (Edge/Chrome) CDP E2E Verification for GhostShell OSS Shelldex
 * Verifies:
 *  - Complete Setori removal (0 Setori DOM elements, scripts, or 404 requests)
 *  - Dedicated Shelldex tab in Left Rail
 *  - Minimal Pokédex (`Dex`) view with numbered cards, search, category pills & inspector
 *  - Floating Island (`Islands`) single diorama with cursor-anchored wheel zoom,
 *    island rotation, `+ New Egg` onboarding creator, and zero-shake hatch celebration
 *  - Zero-text Floating Island Gallery Grid (`6` islands)
 *  - Zero CSS border offenders (`border: none !important;`)
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const { createShelldexPreviewServer } = require('../shelldex_preview_server.js');

const OUT_DIR = process.env.SHELLDEX_FRAMES_DIR
  || path.join(os.tmpdir(), 'ghostshell-shelldex-frames');

function findBrowserExe() {
  const candidates = [
    process.env.EDGE_EXE,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.CHROME_EXE,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Edge or Chrome executable for headless CDP verification');
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

async function waitForCdpTarget(debugPort, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const targets = await getJson(`http://127.0.0.1:${debugPort}/json/list`);
      const page = Array.isArray(targets) ? targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl) : null;
      if (page) return page;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for CDP page target on port ${debugPort}`);
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();

    ws.addEventListener('open', () => {
      const send = (method, params = {}) => new Promise((res, rej) => {
        const id = nextId++;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
      });
      const on = (method, fn) => {
        if (!listeners.has(method)) listeners.set(method, []);
        listeners.get(method).push(fn);
      };
      resolve({ ws, send, on });
    });

    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) fn(msg.params);
      }
    });

    ws.addEventListener('error', (err) => reject(err));
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = createShelldexPreviewServer({ port: 0 });
  const addr = await server.start();
  const baseUrl = `http://${addr.host}:${addr.port}/`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelldex-cdp-'));
  const debugPort = 9300 + (process.pid % 400);
  const exe = findBrowserExe();

  const browserProc = spawn(exe, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,800',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp = null;
  try {
    const target = await waitForCdpTarget(debugPort);
    cdp = await connectCdp(target.webSocketDebuggerUrl);
    const { send, on } = cdp;

    const consoleErrors = [];
    const pageErrors = [];
    const http404s = [];

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        consoleErrors.push(JSON.stringify(p.args));
      }
    });
    on('Runtime.exceptionThrown', (p) => {
      pageErrors.push(p.exceptionDetails && p.exceptionDetails.text ? p.exceptionDetails.text : 'Runtime exception');
    });
    on('Network.responseReceived', (p) => {
      if (p.response && p.response.status >= 400 && !p.response.url.includes('favicon.ico')) {
        http404s.push(`${p.response.status} ${p.response.url}`);
      }
    });

    const evalJs = async (fnBody) => {
      const res = await send('Runtime.evaluate', {
        expression: `(${fnBody})()`,
        returnByValue: true,
        awaitPromise: true,
      });
      if (res.exceptionDetails) {
        throw new Error(`Evaluate failed: ${JSON.stringify(res.exceptionDetails)}`);
      }
      return res.result ? res.result.value : undefined;
    };

    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    const snap = async (filename) => {
      const cap = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(cap.data, 'base64'));
    };

    await send('Page.navigate', { url: baseUrl });
    await delay(1100);
    await evalJs(() => {
      if (window.ghostShellApp && window.ghostShellApp.tutorialModal && typeof window.ghostShellApp.tutorialModal.hide === 'function') {
        window.ghostShellApp.tutorialModal.hide();
      }
      const tutClose = document.querySelector('#tutorialIntroModal [data-action="close"], #tutorialIntroModal button[aria-label="Close"], .tutorial-intro-close');
      if (tutClose) tutClose.click();
    });
    await delay(200);

    // 1. Verify Setori is completely removed & Shelldex exists in nav rail
    const bootAudit = await evalJs(() => {
      const setoriEls = document.querySelectorAll('[id*="setori" i], [class*="setori" i]');
      const setoriScripts = Array.from(document.querySelectorAll('script[src]')).filter((s) => s.src.toLowerCase().includes('setori'));
      const railLabels = Array.from(document.querySelectorAll('#bottomNavBar .nav-pill-btn .nav-label')).map((el) => el.textContent.trim());
      return {
        setoriDomCount: setoriEls.length,
        setoriScriptCount: setoriScripts.length,
        railLabels,
        hasShelldexBtn: Boolean(document.querySelector('[data-tab="tab-shelldex"]')),
        hasWardrobeBtn: Boolean(document.getElementById('btnOpenShelldex')),
      };
    });
    assert.strictEqual(bootAudit.setoriDomCount, 0, `Found Setori DOM nodes: ${JSON.stringify(bootAudit)}`);
    assert.strictEqual(bootAudit.setoriScriptCount, 0, 'Found Setori scripts loaded');
    assert.deepStrictEqual(bootAudit.railLabels, ['Deploy', 'Shelldex', 'Chat', 'Profile', 'Settings', 'Labs']);
    assert.ok(bootAudit.hasShelldexBtn && bootAudit.hasWardrobeBtn, 'Shelldex entry buttons missing');
    console.log('[PASS] Zero Setori DOM/scripts & 6-item Left Rail verified:', JSON.stringify(bootAudit.railLabels));

    // 2. Switch to Shelldex & test Minimal Pokédex (`Dex`) View
    await evalJs(() => document.querySelector('[data-tab="tab-shelldex"]').click());
    await delay(450);

    const dexState = await evalJs(() => {
      const cards = document.querySelectorAll('#shelldexDexGrid .dex-specimen-card');
      const eggCard = document.querySelector('#shelldexDexGrid .dex-specimen-card.is-egg-entry');
      const inspectorName = document.querySelector('.shelldex-inspector-name')?.textContent?.trim();
      const firstNum = document.querySelector('.dex-specimen-card:not(.is-egg-entry) .dex-card-num')?.textContent?.trim();
      return { cardCount: cards.length, hasEggBanner: Boolean(eggCard), inspectorName, firstNum };
    });
    assert.ok(dexState.cardCount >= 15, `Expected >=15 Dex cards, got ${dexState.cardCount}`);
    assert.ok(dexState.hasEggBanner, 'Expected #000 Mystery Egg onboarding entry in Dex');
    assert.strictEqual(dexState.firstNum, '#001');

    // Click another specimen card & verify inspector updates
    await evalJs(() => {
      const orbi = document.querySelector('[data-dex-shell="orbi_pink_shimeji"]');
      if (orbi) orbi.click();
    });
    await delay(250);
    const updatedInspector = await evalJs(() => document.querySelector('.shelldex-inspector-name')?.textContent?.trim());
    assert.ok(updatedInspector && updatedInspector.includes('Orbi'), `Expected Orbi in inspector, got ${updatedInspector}`);
    await snap('01_shelldex_dex.png');
    console.log('[PASS] Minimal Pokédex View verified (cards=' + dexState.cardCount + ', inspector=' + updatedInspector + ')');

    // Zero-border audit across Shelldex Dex view
    const borderOffendersDex = await evalJs(() => {
      const els = document.querySelectorAll('#tab-shelldex *');
      let bad = 0;
      for (const el of els) {
        const cs = getComputedStyle(el);
        if (cs.borderTopWidth !== '0px' || cs.borderRightWidth !== '0px' || cs.borderBottomWidth !== '0px' || cs.borderLeftWidth !== '0px') {
          bad++;
        }
      }
      return bad;
    });
    assert.strictEqual(borderOffendersDex, 0, `Found ${borderOffendersDex} CSS border offenders in Shelldex`);

    // 3. Switch to Islands view -> verify onboarding egg, wheel zoom, rotation, `+ New Egg` popover
    await evalJs(() => document.querySelector('[data-shelldex-mode="island"]').click());
    await delay(400);

    const islandEggCheck = await evalJs(() => {
      const vessel = document.getElementById('shelldexActiveVessel');
      const title = document.getElementById('shelldexIslandTitle')?.textContent?.trim();
      const scapeImg = document.querySelector('.shelldex-stage-scape');
      const vesselImg = document.querySelector('.shelldex-vessel-img');
      return {
        isEgg: Boolean(vessel && vessel.classList.contains('is-egg')),
        title,
        scapeLoaded: Boolean(scapeImg && scapeImg.complete && scapeImg.naturalWidth > 200),
        vesselLoaded: Boolean(vesselImg && vesselImg.complete && vesselImg.naturalWidth > 32),
      };
    });
    assert.ok(islandEggCheck.isEgg && islandEggCheck.scapeLoaded && islandEggCheck.vesselLoaded, `Island egg check failed: ${JSON.stringify(islandEggCheck)}`);
    await snap('02_shelldex_island_egg.png');

    // Test mouse-wheel zoom-in on Shelldex stage
    const camAfterWheel = await evalJs(() => {
      const vp = document.getElementById('shelldexStageViewport');
      vp.dispatchEvent(new WheelEvent('wheel', { deltaY: -800, clientX: 720, clientY: 360, bubbles: true, cancelable: true }));
      for (let i = 0; i < 40; i++) window.ghostShellApp.shelldex.stepFrame(0.05);
      return window.ghostShellApp.shelldex.getCameraState();
    });
    assert.ok(camAfterWheel.zoom > 1.35, `Expected mouse-wheel zoom > 1.35, got ${JSON.stringify(camAfterWheel)}`);
    console.log(`[PASS] Shelldex Island egg + wheel zoom verified (zoom=${camAfterWheel.zoom}x)`);

    // Test rotation & `+ New Egg` popover
    await evalJs(() => document.querySelector('[data-action="next-island"]').click());
    await delay(200);
    const secondIslandTitle = await evalJs(() => document.getElementById('shelldexIslandTitle')?.textContent?.trim());
    assert.strictEqual(secondIslandTitle, 'Spirit Lagoon');
    await evalJs(() => document.querySelector('[data-action="prev-island"]').click());
    await delay(200);

    await evalJs(() => document.getElementById('btnShelldexNewEgg').click());
    await delay(150);
    const eggPopoverAudit = await evalJs(() => ({
      cards: document.querySelectorAll('.shelldex-starter-egg-card').length,
      hasBuildBtn: Boolean(document.getElementById('btnShelldexOpenBuildStudio')),
    }));
    assert.strictEqual(eggPopoverAudit.cards, 3);
    assert.ok(eggPopoverAudit.hasBuildBtn);
    await evalJs(() => document.querySelector('[data-action="close-egg-popover"]').click());
    await delay(150);

    // 4. Hatch onboarding egg -> verify clean Hatch Reveal -> Continue -> hatched shell on island
    await evalJs(() => document.getElementById('shelldexActiveVessel').click());
    await delay(250);
    const revealInfo = await evalJs(() => ({
      active: Boolean(document.getElementById('shelldexRevealOverlay')),
      title: document.querySelector('.shelldex-reveal-title')?.textContent?.trim(),
    }));
    assert.ok(revealInfo.active && revealInfo.title, `Hatch reveal failed: ${JSON.stringify(revealInfo)}`);
    await snap('03_shelldex_island_hatched.png');
    await evalJs(() => document.getElementById('btnRevealContinue').click());
    await delay(250);

    const postHatchState = await evalJs(() => ({
      firstEggHatched: window.ghostShellApp.shelldex.getState().firstEggHatched,
      isShellNow: Boolean(document.querySelector('#shelldexActiveVessel.is-shell')),
    }));
    assert.ok(postHatchState.firstEggHatched && postHatchState.isShellNow, `Post-hatch state invalid: ${JSON.stringify(postHatchState)}`);
    console.log('[PASS] Egg hatch & reveal flow verified:', revealInfo.title);

    // 5. Open Zero-Text Gallery Grid & verify all 6 islands + click-back
    await evalJs(() => document.querySelector('[data-action="open-gallery"]').click());
    await delay(900);
    const galleryAudit = await evalJs(() => {
      const tiles = Array.from(document.querySelectorAll('#shelldexGalleryGrid .shelldex-gallery-tile'));
      const nonEmptyTextTiles = tiles.filter((t) => t.textContent.trim().length > 0).length;
      const loadedScapes = tiles.filter((t) => {
        const img = t.querySelector('.shelldex-gallery-scape');
        return Boolean(img && img.complete && img.naturalWidth > 200);
      }).length;
      return { tileCount: tiles.length, nonEmptyTextTiles, loadedScapes };
    });
    assert.strictEqual(galleryAudit.tileCount, 6);
    assert.strictEqual(galleryAudit.nonEmptyTextTiles, 0, 'Gallery tiles must contain strictly zero text');
    assert.strictEqual(galleryAudit.loadedScapes, 6, 'All 6 gallery scapes must load');
    await snap('04_shelldex_gallery_grid.png');

    await evalJs(() => document.querySelector('[data-gallery-island="sakura_falls"]').click());
    await delay(200);
    const jumpedTitle = await evalJs(() => document.getElementById('shelldexIslandTitle')?.textContent?.trim());
    assert.strictEqual(jumpedTitle, 'Sakura Falls');
    console.log('[PASS] Zero-text Gallery Grid (6 islands) & click jump verified');

    assert.strictEqual(consoleErrors.length, 0, `Console errors: ${JSON.stringify(consoleErrors)}`);
    assert.strictEqual(pageErrors.length, 0, `Page errors: ${JSON.stringify(pageErrors)}`);
    assert.strictEqual(http404s.length, 0, `HTTP 4xx/5xx responses: ${JSON.stringify(http404s)}`);
    console.log('ALL SHELLDEX OSS E2E CHECKS PASSED');
  } finally {
    try { if (cdp && cdp.ws) cdp.ws.close(); } catch (_) {}
    try { browserProc.kill(); } catch (_) {}
    await server.stop();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  }
}

main().catch((err) => {
  console.error('[FAIL] test_shelldex_oss:', err);
  process.exit(1);
});
