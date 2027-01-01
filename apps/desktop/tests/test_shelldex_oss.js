/**
 * Headless Chromium (Edge/Chrome) CDP E2E Verification for GhostShell OSS Shelldex
 * Verifies:
 *  - Complete Setori removal (0 Setori DOM elements, scripts, or 404 requests)
 *  - Dedicated Shelldex tab in Left Rail
 *  - Full-width collection and on-demand shell details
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
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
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
    '--mute-audio',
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

    const evalJs = async (fnBody, userGesture = false) => {
      const res = await send('Runtime.evaluate', {
        expression: `(${fnBody})()`,
        userGesture,
        returnByValue: true,
        awaitPromise: true,
      });
      if (res.exceptionDetails) {
        throw new Error(`Evaluate failed: ${JSON.stringify(res.exceptionDetails)}`);
      }
      return res.result ? res.result.value : undefined;
    };

    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    // Dispatch real pointer input to exercise hit testing through animated layers.
    const clickAt = async (selector, u = .5, v = .5) => {
      const rect = await evalJs(`() => document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().toJSON()`);
      const point = { x: rect.x + rect.width * u, y: rect.y + rect.height * v };
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
      }
    };
    const snap = async (filename) => {
      const cap = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(cap.data, 'base64'));
    };

    // Prevent the first-run tour from intercepting native card clicks on slow starts.
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__SUPPRESS_INTRO__ = true;' });
    await send('Page.navigate', { url: baseUrl });
    const bootDeadline = Date.now() + 30000;
    while (!await evalJs(() => !!window.ghostShellApp?.shelldex &&
        !!document.querySelector('[data-tab="tab-shelldex"]'))) {
      if (Date.now() > bootDeadline) throw Error('Shelldex did not initialize');
      await delay(100);
    }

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
    assert.deepStrictEqual(bootAudit.railLabels, ['Deploy', 'Shelldex', 'Chat', 'Labs', 'Atelier', 'Settings']);
    assert.ok(bootAudit.hasShelldexBtn && bootAudit.hasWardrobeBtn, 'Shelldex entry buttons missing');
    console.log('[PASS] Zero Setori DOM/scripts & Shell Atelier rail entry verified:', JSON.stringify(bootAudit.railLabels));

    // A new selection or manual action should take over immediately.
    const selection = await evalJs(async () => {
      const app = window.ghostShellApp;
      const stage = document.getElementById('stageMascot');
      const original = app.currentShellId;
      app.selectShell('orbi_pink_shimeji');
      app.selectShell('antigravity_shimeji');
      const sprite = stage.querySelector('#stageMascotImg');
      await sprite.decode();
      const single = app.currentShellId === 'antigravity_shimeji' && sprite.src.endsWith('/levitate.gif') &&
        !stage.querySelector('.shell-pose, .shell-gift') && getComputedStyle(sprite).visibility === 'visible' &&
        !sprite.parentElement.getAnimations({ subtree: true }).some(a => Number.isFinite(a.effect.getComputedTiming().endTime));
      app.stage.setState('walk');
      const interrupted = sprite.src.includes('/walk') && getComputedStyle(sprite).visibility === 'visible';
      app.stage.setState('resting');
      app.selectShell(original);
      return { single, interrupted };
    });
    assert.deepStrictEqual(selection, { single: true, interrupted: true }, 'Manual actions take over from selection');

    // 2. Browse the collection and open a shell without leaving the grid.
    await evalJs(() => document.querySelector('[data-tab="tab-shelldex"]').click());
    await delay(450);

    const dexState = await evalJs(async () => {
      const cards = document.querySelectorAll('#shelldexDexGrid .dex-specimen-card');
      const eggCard = document.querySelector('#shelldexDexGrid .dex-specimen-card.is-egg-entry');
      const grid = document.getElementById('shelldexDexGrid');
      const fullWidth = grid.clientWidth >= document.getElementById('shelldexContainer').clientWidth - 64;
      const open = document.getElementById('dexDetails').open;
      const coreNum = grid.querySelector('[data-dex-shell="ghostshell_shimeji"] .dex-card-num').textContent;
      const prints = Array.from(grid.querySelectorAll('[data-dex-shell] .dex-print'));
      const art = ['antigravity', 'ignis', 'antigravity_witch_24fps', 'ghostshell_ghost'].map(id =>
        grid.querySelector('[data-dex-shell="' + id + '_shimeji"] .dex-print').dataset.art);
      const leaders = prints.slice(0, 2).map(print => print.closest('[data-dex-shell]').dataset.dexShell);
      const urls = new Set(prints.map(print => getComputedStyle(print.querySelector('.dex-sky')).backgroundImage));
      await Promise.all([...urls].map(async src => {
        const image = new Image();
        image.src = src.slice(5, -2);
        await image.decode();
      }));
      const groups = window.ghostShellApp.shelldex._styleGroups;
      return { cardCount: cards.length, familyCount: groups.length,
        editionCount: new Set(groups.flatMap(g => g.members.map(m => m.id))).size,
        hasEggBanner: Boolean(eggCard), fullWidth, open, coreNum, art, leaders };
    });
    assert.strictEqual(dexState.editionCount, 11, '11 active core editions remain accessible');
    assert.strictEqual(dexState.cardCount, dexState.familyCount + 1, 'one card per family plus the egg');
    assert.ok(dexState.hasEggBanner, 'Expected #000 Mystery Egg onboarding entry in Dex');
    assert.strictEqual(dexState.coreNum, '#001', 'Featured prints preserve catalog numbers');
    assert.deepStrictEqual(dexState.leaders, ['ghostshell_shimeji', 'ghostshell_ghost_shimeji'],
      'without Oden and Milk the two featured built-ins lead the collection');
    assert.deepStrictEqual(dexState.art, ['tide', 'fire', 'antigravity_witch_24fps', 'void']);
    assert.ok(dexState.fullWidth && !dexState.open, 'The grid gets the full width on entry');
    await snap('01_shelldex_dex.png');

    // Native pointer input exercises :hover and hit testing at the thumbnail edge.
    const edge = await evalJs(() => {
      const card = document.querySelector('[data-dex-shell="antigravity_shimeji"]');
      card.scrollIntoView({ block: 'center', behavior: 'instant' });
      const rect = card.getBoundingClientRect();
      return { x: rect.left, y: rect.top + rect.height / 2 };
    });
    for (const offset of [3, -3, 3, -3]) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: edge.x + offset, y: edge.y });
      const state = await evalJs(async () => {
        await new Promise(requestAnimationFrame);
        const card = document.querySelector('[data-dex-shell="antigravity_shimeji"]');
        return {
          hovered: card.matches(':hover'),
          transform: getComputedStyle(card.querySelector('.dex-print')).transform,
          island: getComputedStyle(card.querySelector('.dex-land')).display,
          sprite: card.querySelector('.dex-rest-img').naturalWidth > 0
        };
      });
      assert.deepStrictEqual(state, { hovered: offset > 0, transform: 'none', island: 'none', sprite: true },
        'Crossing Antigravity must keep the print still without adding a duplicate island');
    }

    // A live greeting covers only the selected card. Replay is interruptible.
    // Verify native keyboard dismissal and click-away behavior.
    await evalJs(() => {
      const orbi = document.querySelector('[data-dex-shell="orbi_pink_shimeji"]');
      if (orbi) orbi.click();
    });
    await delay(250);
    const name = await evalJs(() => document.querySelector('#dexDetails:modal #dexDetailName')?.textContent);
    assert.ok(name?.includes('Orbi'), 'Shell details show the requested shell');
    assert.ok(await evalJs(async () => {
      const dialog = document.getElementById('dexDetails');
      dialog.querySelector('#btnDexReplay').click();
      dialog.querySelector('#btnDexReplay').click();
      const until = performance.now() + 1200;
      while (!dialog.querySelector('.shell-gift') && performance.now() < until) await new Promise(requestAnimationFrame);
      const actor = dialog.querySelector('.dex-actor');
      const pose = actor.querySelector('.shell-pose');
      if (!pose) return false;
      const first = pose.toDataURL();
      while (pose.isConnected && pose.toDataURL() === first && performance.now() < until) {
        await new Promise(requestAnimationFrame);
      }
      return pose.isConnected && pose.toDataURL() !== first && document.querySelectorAll('.shell-pose').length === 1 &&
        actor.querySelectorAll('.shell-gift').length === 1 &&
        [actor, actor.parentElement].every(el => !el.getAnimations().some(animation =>
          animation.effect.getKeyframes().some(key => key.transform))) &&
        getComputedStyle(dialog.querySelector('.dex-idle')).visibility === 'hidden';
    }), 'Rapid replay changes the drawn frames of one actor without moving the sprite box');
    assert.ok(await evalJs(() => {
      const card = document.querySelector('#dexDetailHabitat .dex-print');
      const serial = card.querySelector('.dex-card-num').getBoundingClientRect();
      const art = card.getBoundingClientRect();
      return serial.width > 0 && serial.left > art.left + art.width * .7 && serial.top >= art.top &&
        serial.bottom < art.top + art.height * .15 && serial.right <= art.right;
    }), 'The serial sits inside the upper right corner of the artwork');
    await snap('01_shelldex_details.png');
    const zoomLevel = () => evalJs(() =>
      Number(document.querySelector('#dexDetails .dex-zoom').style.getPropertyValue('--character-zoom')));
    assert.strictEqual(await zoomLevel(), 1);
    await clickAt('#dexDetails .pack-card-controls > .character-zoom');
    assert.ok(await zoomLevel() > 1, 'Front zooms on the first tap');
    await clickAt('#dexDetails .dex-zoom');
    await delay(600);
    assert.ok(await evalJs(() => {
      const dialog = document.getElementById('dexDetails');
      return dialog.dataset.side === '1' && !dialog.querySelector('.pack-meta').inert &&
        dialog.querySelector('.pack-more') && !dialog.querySelector('input[type=range],[data-preview]');
    }), 'The first turn opens Panorama');
    assert.ok(await zoomLevel() > 1, 'Panorama keeps the zoom when turning the card');
    await clickAt('#dexDetails .character-zoom');
    assert.strictEqual(await zoomLevel(), 1, 'The magnifier resets to the original framing');
    await evalJs(() => {
      const target = document.querySelector('#dexDetails .pack-stage');
      for (const [type, span] of [['touchstart', 100], ['touchmove', 150], ['touchend', 0]]) {
        const touches = span ? [0, 1].map(i => new Touch({
          identifier:i, target, clientX:100 + i * span, clientY:150
        })) : [];
        target.dispatchEvent(new TouchEvent(type, {bubbles:true, cancelable:true, touches}));
      }
    });
    assert.ok(await zoomLevel() > 1, 'A pinch expands the preview without flipping the card');
    await clickAt('#dexDetails .character-zoom');
    const panoramaClip = () => evalJs(async () => {
      const until = performance.now() + 2500;
      while (performance.now() < until) {
        const img = document.querySelector('#dexDetails .pack-stage .is-playing .dex-actor img');
        if (img?.naturalWidth) return img.src.split('/').pop();
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      return null;
    });
    assert.strictEqual(await panoramaClip(), 'idle.gif', 'Panorama plays Idle as soon as the details face opens');
    await snap('01a_shelldex_panorama.png');
    await clickAt('#dexDetails [data-choose-action]');
    await delay(200);
    await clickAt('#dexDetails [role=option]:nth-child(2)');
    const action = await panoramaClip();
    assert.ok(action && action !== 'idle.gif', 'Installed actions preview in Panorama without a catalog connection');
    await clickAt('#dexDetails [data-choose-action]');
    await delay(200);
    await clickAt('#dexDetails [role=option][data-action=idle]');
    assert.strictEqual(await panoramaClip(), 'idle.gif', 'Returning to Idle resumes the clip');
    await clickAt('#dexDetails .pack-more summary');
    await delay(300);
    await clickAt('#dexDetails .pack-pages button:nth-child(2)');
    await snap('01b_shelldex_credits.png');
    await clickAt('#dexDetails button[data-side="2"]');
    await delay(500);
    await snap('01c_shelldex_back.png');
    assert.ok(await evalJs(() => document.querySelector('#dexDetails .character-zoom').hidden),
      'The foil has no zoom action');
    assert.ok(await evalJs(() => !document.querySelector('#dexDetails .pack-stage .dex-actor')),
      'Turning to the back releases the idle clip');
    assert.ok(await evalJs(() => {
      const reverse = document.getElementById('dexReverse');
      const rank = document.querySelector('#dexDetailHabitat .dex-rank').textContent.trim();
      const number = document.getElementById('dexDetailNumber').textContent;
      return !document.getElementById('btnDexBackStyle') && !reverse.querySelector('#dexDetailRank') && !reverse.innerText.includes(rank.toUpperCase()) &&
        reverse.dataset.back === 'Eclipse' && reverse.dataset.plate === rank && /^#\d{3,}$/.test(number) &&
        getComputedStyle(reverse).backgroundImage.includes('/card-backs/' + rank.toLowerCase() + '.webp') &&
        getComputedStyle(document.getElementById('btnDexReplay')).maskImage.includes('/card-backs/logo.png') &&
        !document.getElementById('dexDetailName').getClientRects().length;
    }), 'The front is numbered and the reverse shows the finish and corner mark');
    const lighting = () => evalJs(() => {
      const card = document.getElementById('dexReverse');
      const foil = getComputedStyle(card, '::after');
      if (!foil.backgroundImage.includes('linear-gradient')) throw Error('Missing foil gradient');
      return [foil.animationName, document.querySelector('#dexDetails .pack-back-menu [role=switch]').getAttribute('aria-checked'),
        window.ghostShellApp.shelldex._loadState().catchLight,
        !card.querySelector('.dex-info-icon, #dexDetailNumber, .dex-card-num') && !!document.querySelector('#dexDetailHabitat #dexDetailNumber')];
    });
    assert.deepStrictEqual(await lighting(), ['dex-catch-light', 'true', true, true]);
    await clickAt('#dexDetails button[data-side="2"]');
    await clickAt('#dexDetails .pack-back-menu [role=switch]');
    assert.deepStrictEqual(await lighting(), ['none', 'false', false, true]);
    await clickAt('#dexDetails .pack-back-menu [role=switch]');
    await clickAt('#dexDetails button[data-side="2"]');
    assert.deepStrictEqual(await lighting(), ['dex-catch-light', 'true', true, true]);
    for (const design of ['Riemann', 'Pearl', 'Eclipse', 'Riemann']) {
      await clickAt('#dexDetails button[data-side="2"]');
      await clickAt('#dexDetails .pack-back-menu [data-back="' + design + '"]');
      const selection = await evalJs(() => {
        const card = document.getElementById('dexReverse');
        const style = card.dataset.back;
        const rank = card.dataset.plate.toLowerCase();
        const art = style === 'Eclipse' ? rank : style.toLowerCase() + '-' + rank;
        const foil = style === 'Riemann' ? art : rank;
        return [style, window.ghostShellApp.shelldex._loadState().cardBack,
          document.querySelector('#dexDetails .pack-back-menu [aria-pressed=true]').dataset.back,
          getComputedStyle(card).backgroundImage.includes('/' + art + '.webp'),
          getComputedStyle(card).getPropertyValue('--foil').includes('/' + foil + '-foil.png'),
          !document.querySelector('#dexDetails .pack-back-menu:popover-open') && !card.inert];
      });
      assert.deepStrictEqual(selection, [design, design, design, true, true, true]);
    }
    await clickAt('#btnDexAbout');
    assert.ok(await evalJs(() => document.getElementById('dexDetailName').getClientRects().length &&
      !document.getElementById('dexDetailBio').hidden), 'About reveals the print details');
    await clickAt('#btnDexAbout');
    await clickAt('#dexDetails .dex-zoom', .18, .12);
    assert.ok(await evalJs(() => !document.querySelector('#dexDetails').classList.contains('is-flipped')),
      'Clicking the reverse returns to the artwork');
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    }
    const closed = await evalJs(async () => {
      const dialog = document.getElementById('dexDetails');
      const until = performance.now() + 1000;
      while ((dialog.open || dialog.querySelector('.dex-print')) && performance.now() < until) {
        await new Promise(requestAnimationFrame);
      }
      return {
        open: dialog.open,
        poses: document.querySelectorAll('.shell-pose, .shell-gift').length,
        focus: document.activeElement.dataset.dexShell,
      };
    });
    assert.deepStrictEqual(closed, { open: false, poses: 0, focus: 'orbi_pink_shimeji' }, 'Escape returns to the selected shell');
    await evalJs(() => document.activeElement.click());
    for (const type of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type, x: 230, y: 380, button: 'left', clickCount: 1 });
    }
    await delay(100);
    assert.ok(await evalJs(() => !document.getElementById('dexDetails').open), 'Clicking outside closes the dialog');
    console.log('[PASS] Collection and shell details verified (' + dexState.cardCount + ' cards)');

    const backPreferences = () => evalJs(() => {
      const saved = window.ghostShellApp.shelldex._loadState();
      const preview = document.querySelector('#settingsCardBacks input:checked + .back-prefs-art');
      return [preview.dataset.back, saved.cardBack, document.getElementById('catchLight').checked,
        saved.catchLight, getComputedStyle(preview, '::after').animationName];
    });
    await evalJs(() => {
      window.ghostShellApp.switchTab('tab-settings');
      document.querySelector('[data-settings-category-pill="system"]').click();
      document.getElementById('settingsCardBacks').scrollIntoView({block:'nearest', behavior:'instant'});
    });
    await delay(300);
    assert.deepStrictEqual(await backPreferences(), ['Riemann', 'Riemann', true, true, 'dex-catch-light']);
    await snap('01d_settings_card_backs.png');
    await clickAt('#cardBackPearl');
    await clickAt('#catchLight');
    assert.deepStrictEqual(await backPreferences(), ['Pearl', 'Pearl', false, false, 'none']);
    await clickAt('#catchLight');
    await evalJs(() => window.ghostShellApp.switchTab('tab-shelldex'));
    console.log('[PASS] Settings mirrors the card menu and saves both preferences');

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
    const eggSrc = await evalJs(async () => {
      const card = document.querySelector('[data-dex-egg-island]');
      const glass = card.querySelector('.dex-egg-art');
      await glass.decode();
      if (!card.querySelector('.egg-orbit')) throw Error('Missing jade print');
      const src = glass.currentSrc;
      card.click();
      const choices = () => [...document.querySelectorAll('[data-place-egg]')].map(card => card.dataset.stone);
      if (choices().join() !== 'moonwell,north-star,aurora-fold') throw Error('Unexpected starter trio: ' + choices());
      document.querySelector('[data-action="more-eggs"]').click();
      if (new Set(choices()).size !== 5 || choices().length !== 5) throw Error('Expected five different eggs');
      // Every painting has its own light path, also measured by the hatch canvas.
      const traces = new Set();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.translate(128, 141);
      for (const choice of document.querySelectorAll('[data-place-egg]')) {
        const img = choice.querySelector('img');
        await img.decode();
        if (!img.currentSrc.endsWith('/' + choice.dataset.stone + '.webp')) throw Error('Mismatched egg art');
        // The broad reflection must use the same silhouette as the painted egg.
        const sheen = choice.querySelector('.egg-sheen');
        if (!sheen || !getComputedStyle(sheen).maskImage.includes(img.currentSrc)) {
          throw Error('Mismatched reflection mask for ' + choice.dataset.stone);
        }
        const line = choice.querySelector('.egg-inlay');
        const length = line?.getTotalLength();
        if (!(length > 0)) throw Error('Missing light path for ' + choice.dataset.stone);
        traces.add(line.getAttribute('d'));
        // A misregistered stroke can leave a bright line floating off the edge.
        ctx.clearRect(-128, -141, 256, 256);
        ctx.drawImage(img, ...EggArt.frame);
        const pixels = ctx.getImageData(0, 0, 256, 256).data;
        for (let i = 0; i <= 100; i++) {
          const { x, y } = line.getPointAtLength(i * length / 100);
          const pixel = Math.floor(y + 141) * 256 + Math.floor(x + 128);
          if (pixels[4 * pixel + 3] < 200) throw Error('Light path leaves ' + choice.dataset.stone);
        }
      }
      if (traces.size !== 5) throw Error('Each illustration needs its own light path');
      document.querySelector('[data-action="more-eggs"]').click();
      if (choices().length !== 3) throw Error('Expected to return to the starter trio');
      // Incubation and egg flight belong to the explicit Island view.
      const dex = window.ghostShellApp.shelldex;
      dex.setViewMode('island');
      document.getElementById('btnShelldexNewEgg').click();
      document.querySelector('[data-place-egg="jade_kintsugi"]').click();
      const flight = document.querySelector('.egg-flight');
      if (Boolean(flight) === matchMedia('(prefers-reduced-motion: reduce)').matches) {
        throw Error('Egg flight must respect the motion preference');
      }
      if (flight) await Promise.all(flight.getAnimations().map(a => a.finished));
      return src;
    });
    await delay(120);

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
        landed: !document.querySelector('.egg-flight') && getComputedStyle(vesselImg).visibility === 'visible',
        src: vesselImg.currentSrc,
      };
    });
    assert.ok(islandEggCheck.isEgg && islandEggCheck.scapeLoaded && islandEggCheck.vesselLoaded, `Island egg check failed: ${JSON.stringify(islandEggCheck)}`);
    assert.ok(islandEggCheck.landed && islandEggCheck.src === eggSrc, 'Only the original jade egg remains after landing');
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
    assert.ok(await evalJs(() => {
      const dex = window.ghostShellApp.shelldex;
      const saved = dex.state.occupants[dex.activeIslandId];
      if (dex.placeNewEgg('midnight_rose') !== null) return false;
      dex.state.occupants[dex.activeIslandId] = { kind: 'egg', eggId: 'midnight_rose' };
      const kept = !dex.hatchActiveIslandEgg() && dex.state.occupants[dex.activeIslandId].kind === 'egg';
      dex.state.occupants[dex.activeIslandId] = saved;
      return kept;
    }), 'A missing local pack cannot place, consume or substitute an egg');
    assert.ok(eggPopoverAudit.hasBuildBtn);
    await evalJs(() => document.querySelector('[data-action="close-egg-popover"]').click());
    await delay(150);

    // Let the first reveal run on its real clock. Interactions stay behind
    // the modal until the greeting and can be skipped on subsequent plays.
    const revealInfo = await evalJs(async () => {
      const dex = window.ghostShellApp.shelldex;
      document.getElementById('shelldexActiveVessel').click();
      const dialog = document.getElementById('shelldexRevealOverlay');
      const result = dialog.querySelector('.hatch-result');
      const score = dialog.querySelector('audio');
      const hidden = result.inert && document.activeElement.id === 'btnRevealSkip' &&
        getComputedStyle(dialog.querySelector('.hatch-friend')).opacity === '0';
      dex.update();
      const until = performance.now() + 8000;
      const friend = dialog.querySelector('.hatch-friend');
      const clips = [];
      let waveStart, islandPose;
      while (result.inert && performance.now() < until) {
        await new Promise(requestAnimationFrame);
        const clip = friend.querySelector('.shell-pose')?.dataset.clip;
        if (clip && clip !== clips.at(-1)) clips.push(clip);
        if (clip === 'wave' && result.inert && !islandPose) {
          waveStart = performance.now();
          islandPose = friend.getBoundingClientRect();
        }
        if ((clip === 'sit_and_spin_head' || clip === 'wave') && getComputedStyle(friend).transform !== 'none') {
          throw Error('The grounded character must use its own artwork for movement');
        }
      }
      // Allow the short impact to pass between paints on a slow renderer.
      if (clips.filter(name => name !== 'cheer').join() !== 'jump,fall,sit_and_spin_head,wave') {
        throw Error('Missing GhostShell performance: ' + clips.join());
      }
      if (!islandPose || performance.now() - waveStart < 350) throw Error('Hold the wave on the island before framing it');
      const firstPose = friend.getBoundingClientRect();
      if (['x','y','width'].some(key => Math.abs(islandPose[key] - firstPose[key]) > 3)) {
        throw Error('The character jumped when the card appeared');
      }
      const heard = !score.muted && score.currentTime > 3.9;
      // The card keeps panning after its entrance. Only await the finite reveal.
      const animations = result.getAnimations({ subtree: true });
      await Promise.all(animations.filter(a => Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished));
      const print = result.querySelector('.hatch-print');
      const pan = print.getAnimations().find(a => a.animationName === 'hatch-print-pan');
      if (pan?.playState !== 'running' || pan.effect.getTiming().duration > 4000) {
        throw Error('The unlock card should complete a sweep in each direction within four seconds');
      }
      const box = print.getBoundingClientRect();
      if (box.height < innerHeight * .60 || box.bottom > result.querySelector('.hatch-caption').getBoundingClientRect().top) {
        throw Error('Unlock card should fill the scene and clear the caption');
      }
      return {
        hidden, heard, ready: dialog.matches(':modal') && !result.inert && document.activeElement.id === 'btnRevealContinue',
        title: dialog.querySelector('.shelldex-reveal-title').textContent.trim(),
        scene: dialog.dataset.scene,
      };
    }, true);
    assert.deepStrictEqual(revealInfo, { hidden: true, heard: true, ready: true, title: 'GhostShell', scene: 'grove' });
    await snap('03_shelldex_island_hatched.png');
    const flipped = () => evalJs(() => document.querySelector('.hatch-flip').getAttribute('aria-pressed') === 'true');
    await clickAt('.hatch-flip', .5, .4);
    assert.ok(await flipped(), 'Clicking the character turns the card');
    await delay(530);
    assert.ok(await evalJs(() => {
      const back = document.getElementById('hatchBack');
      return back.dataset.back === 'Pearl' && !back.textContent.trim() &&
        document.querySelector('.hatch-print .dex-card-num').textContent === '#001' &&
        getComputedStyle(back, '::after').animationName === 'dex-catch-light';
    }), 'The hatch keeps the number on the front and the selected back clear');
    await snap('03b_shelldex_hatch_back.png');
    for (const [u, v, back] of [[.06,.08,false], [.94,.92,true], [.5,.5,false]]) {
      await clickAt('.hatch-flip', u, v);
      assert.strictEqual(await flipped(), back, 'Rapid clicks must each turn the card once');
      await delay(90);
    }
    await delay(500);

    const plays = await evalJs(async () => {
      const dex = window.ghostShellApp.shelldex;
      const dialog = document.getElementById('shelldexRevealOverlay');
      const saves = () => localStorage.getItem('ghostshell_shelldex_v1');
      const original = saves();
      const scenes = [];
      const score = dialog.querySelector('audio');
      const sound = document.getElementById('btnHatchSound');
      const friend = dialog.querySelector('.hatch-friend');
      const greet = dialog.querySelector('#btnHatchGreet');
      const untilReady = performance.now() + 2000;
      while (greet.disabled && performance.now() < untilReady) await new Promise(requestAnimationFrame);
      dialog.dispatchEvent(new PointerEvent('pointermove', {
        pointerType: 'mouse', clientX: innerWidth / 2 + 120, clientY: innerHeight * .32
      }));
      await new Promise(requestAnimationFrame);
      if (!(Number(dialog.style.getPropertyValue('--look-x')) > 0)) throw Error('No response to pointer');
      if (getComputedStyle(friend).rotate !== 'none') throw Error('Pointer parallax must not tilt the shell');
      dialog.dispatchEvent(new PointerEvent('pointerleave'));
      if (dialog.style.getPropertyValue('--look-x')) throw Error('Pointer did not settle');
      const time = score.currentTime;
      greet.focus();
      greet.click();
      const reply = dialog.querySelector('.hatch-reply');
      const untilGift = performance.now() + 1200;
      while ((!friend.querySelector('.shell-gift') || !reply.currentTime) && performance.now() < untilGift) {
        await new Promise(requestAnimationFrame);
      }
      if (reply.muted || !reply.currentTime || !reply.currentSrc.endsWith('/hello-ghostshell.ogg')) {
        throw Error('Expected a personal sound on greeting');
      }
      if (document.activeElement !== greet || !friend.querySelector('.shell-gift') ||
          !friend.querySelector('.shell-pose') || score.currentTime < time || dialog.querySelector('.hatch-result').inert) {
        throw Error('A greeting must play on its own without restarting the hatch');
      }
      sound.click();
      if (!score.muted || !reply.muted || sound.getAttribute('aria-pressed') !== 'false') throw Error('Mute must work during playback');
      for (const button of dialog.querySelectorAll('.hatch-replays button')) {
        button.click();
        const until = performance.now() + 2000;
        while (score.currentTime === 0 && performance.now() < until) await new Promise(requestAnimationFrame);
        if (!score.muted || score.error || !score.currentTime || !score.currentSrc.endsWith('/' + dialog.dataset.scene + '.ogg')) {
          throw Error('Missing or unsynchronized score for ' + dialog.dataset.scene);
        }
        if (!reply.paused || friend.querySelector('.shell-pose, .shell-gift')) throw Error('Replaying the hatch must stop the previous greeting');
        if (!dialog.querySelector('.hatch-result').inert || button.getAttribute('aria-pressed') !== 'true') break;
        scenes.push(dialog.dataset.scene);
        document.getElementById('btnRevealSkip').click();
        if (dialog.querySelector('.hatch-print').getAnimations({subtree:true}).some(a =>
          a.animationName === 'hatch-print-pan' || a.animationName === 'hatch-camera')) throw Error('Skip must stop the pan');
        if (document.activeElement.id !== 'btnRevealContinue' || !score.paused) break;
      }
      return { scenes, unchanged: original === saves() && dex.hatchActiveIslandEgg() === null };
    }, true);
    assert.deepStrictEqual(plays, { scenes: ['grove', 'tide', 'blossom', 'stars', 'sun'], unchanged: true });
    await evalJs(() => document.getElementById('btnRevealContinue').click());
    await delay(250);

    const postHatchState = await evalJs(() => ({
      firstEggHatched: window.ghostShellApp.shelldex.getState().firstEggHatched,
      isShellNow: Boolean(document.querySelector('#shelldexActiveVessel.is-shell')),
    }));
    assert.ok(postHatchState.firstEggHatched && postHatchState.isShellNow, `Post-hatch state invalid: ${JSON.stringify(postHatchState)}`);
    console.log('[PASS] Egg hatch & reveal flow verified:', revealInfo.title);

    const secondScene = await evalJs(async () => {
      const dex = window.ghostShellApp.shelldex;
      dex.placeNewEgg('starlight_prism');
      await document.querySelector('#shelldexActiveVessel img').decode();
      document.getElementById('btnDockHatchEgg').click();
      const dialog = document.getElementById('shelldexRevealOverlay');
      const audio = dialog.querySelector('audio');
      const sound = document.getElementById('btnHatchSound');
      if (!audio.muted) throw Error('The hatch sound preference must persist');
      sound.click();
      if (audio.muted) throw Error('Re-enabling sound must work');
      window.ghostShellApp.doNotDisturb = true;
      await new Promise(requestAnimationFrame);
      if (!audio.muted || !sound.disabled) throw Error('Do Not Disturb should silence the hatch');
      window.ghostShellApp.doNotDisturb = false;
      return dialog.dataset.scene;
    }, true);
    assert.strictEqual(secondScene, 'tide', 'replays do not advance the next hatch');
    const escape = async () => {
      for (const type of ['keyDown', 'keyUp']) {
        await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      }
      await delay(60);
      return evalJs(() => document.activeElement.id);
    };
    assert.strictEqual(await escape(), 'btnRevealContinue', 'Escape skips the animation');
    assert.strictEqual(await escape(), 'shelldexActiveVessel', 'Escape returns to the companion');

    // All views share one tray. Switching views should keep the current island.
    const switchView = mode => clickAt(`.shelldex-header-controls [data-shelldex-mode="${mode}"]`);
    await switchView('dex');
    await switchView('gallery');
    await delay(900);
    const gridLayout = () => evalJs(() => {
      const grid = document.getElementById('shelldexGalleryGrid');
      const scenes = [...grid.querySelectorAll('.shelldex-gallery-scene')];
      return {
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        black: getComputedStyle(grid.parentElement).backgroundColor === 'rgb(0, 0, 0)',
        fits: scenes.length === 6 && scenes.every(scene => {
          const r = scene.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight &&
            r.left >= 0 && r.right <= innerWidth;
        }),
        motion: scenes.some(scene => getComputedStyle(scene).animationName !== 'none'),
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      };
    });
    const wide = await gridLayout();
    assert.ok(wide.fits && wide.black && wide.columns === 3 && wide.motion !== wide.reduced, JSON.stringify(wide));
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

    await clickAt('[data-gallery-island="sakura_falls"]');
    await delay(200);
    const jumpedTitle = await evalJs(() => document.getElementById('shelldexIslandTitle')?.textContent?.trim());
    assert.strictEqual(jumpedTitle, 'Sakura Falls');
    assert.ok(await evalJs(() => {
      const tray = document.querySelector('.shelldex-header-controls');
      return tray.querySelectorAll('[data-shelldex-mode]').length === 3 &&
        !tray.querySelector('[data-zoom]') &&
        !!tray.querySelector('#shelldexIslandTitle') && !!tray.querySelector('#btnDockDeployShell, #btnDockHatchEgg') &&
        !document.querySelector('.shelldex-island-dock, .shelldex-gallery-bar');
    }), 'The tray keeps navigation and actions separate from island zoom');
    const camera = () => evalJs(() => {
      const panel = document.querySelector('.shelldex-island-body');
      const group = panel.querySelector('.island-camera');
      const bounds = panel.getBoundingClientRect();
      const r = group.getBoundingClientRect();
      return {
        buttons: group.querySelectorAll('[data-zoom]').length,
        right: bounds.right - r.right, top: r.top - bounds.top,
        zoom: window.ghostShellApp.shelldex.getCameraState().targetZoom,
      };
    });
    const initial = await camera();
    assert.ok(initial.buttons === 3 && initial.top > 0 && initial.top < 24 && initial.right > 0 && initial.right < 24);
    await clickAt('[data-zoom="in"]');
    assert.ok((await camera()).zoom > initial.zoom);
    await clickAt('[data-zoom="reset"]');
    assert.deepStrictEqual(await camera(), initial, 'Reset returns to the original zoom with the camera fixed');
    console.log('[PASS] Floating island grid, tray and direct selection verified');

    // Compact size and reduced motion must still give the player their companion.
    await send('Emulation.setDeviceMetricsOverride', { width: 800, height: 520, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await switchView('gallery');
    assert.ok(await evalJs(() => !document.querySelector('.island-camera')), 'No zoom controls in the grid');
    assert.deepStrictEqual(await gridLayout(), { fits: true, black: true, columns: 3, motion: false, reduced: true });
    await send('Emulation.setDeviceMetricsOverride', { width: 600, height: 835, deviceScaleFactor: 1, mobile: false });
    assert.deepStrictEqual(await gridLayout(), { fits: true, black: true, columns: 2, motion: false, reduced: true });
    await send('Emulation.setDeviceMetricsOverride', { width: 800, height: 520, deviceScaleFactor: 1, mobile: false });
    await switchView('island');
    assert.strictEqual(await evalJs(() => document.getElementById('shelldexIslandTitle').textContent), 'Sakura Falls');
    const compact = await evalJs(async () => {
      const dex = window.ghostShellApp.shelldex;
      document.querySelector('#btnShelldexNewEgg').click();
      if (document.querySelectorAll('[data-place-egg]').length !== 5) throw Error('Expected all eggs after first hatch');
      document.querySelector('[data-place-egg="jade_kintsugi"]').click();
      if (document.querySelectorAll('[data-place-egg]').length !== 0) throw Error('Picker stayed open');
      const jade = document.querySelector('#shelldexActiveVessel .egg-stone');
      if (document.querySelector('.egg-flight') || jade.getAnimations({ subtree: true }).length) {
        throw Error('Reduced motion must place the jade egg directly on the island, at rest');
      }
      dex.placeNewEgg('obsidian_rune');
      await document.querySelector('#shelldexActiveVessel img').decode();
      document.getElementById('btnDockHatchEgg').click();
      const hatch = document.getElementById('shelldexRevealOverlay');
      const fits = ['.hatch-print', '.hatch-rest', '#btnRevealContinue', '#btnRevealInspect', '#btnRevealDeploy'].every(selector => {
        const el = hatch.querySelector(selector);
        const r = el.getBoundingClientRect();
        return getComputedStyle(el).visibility === 'visible' && r.width && r.height &&
          r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
      });
      return {
        fits, scene: hatch.dataset.scene, instant: hatch.querySelector('#btnHatchGreet').disabled &&
          !hatch.querySelector('.shell-pose, .shell-gift') && hatch.querySelector('audio').paused && !hatch.querySelector('.hatch-result').inert &&
          !hatch.getAnimations({ subtree: true }).length
      };
    });
    assert.deepStrictEqual(compact, { fits: true, scene: 'blossom', instant: true });
    await snap('05_shelldex_reduced_hatch.png');
    await clickAt('.hatch-flip');
    assert.ok(await flipped(), 'The card still turns with reduced motion');
    assert.ok(await evalJs(() => !document.querySelector('.hatch-turn').getAnimations().length));
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    }
    assert.ok(!await flipped(), 'Space flips the card back');
    assert.ok(await evalJs(() => {
      document.getElementById('btnRevealInspect').click();
      return !document.getElementById('shelldexRevealOverlay') && document.getElementById('dexDetails').open &&
        !document.querySelector('.hatch-exit, .hatch-return') &&
        window.ghostShellApp.shelldex.selectedShellId === 'orbi_pink_shimeji';
    }), 'Reduced motion opens the correct card without a flight');

    await evalJs(() => document.getElementById('dexDetails').close());
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    // A source-only checkout exercises the same transfer with a bundled character.
    const withRose = fs.existsSync(path.join(__dirname, '../../../packs/installed/yor_plugsuit_hd/special.gif'));
    if (withRose) await evalJs(() => {
      const app = window.ghostShellApp;
      window.registerModularShellCatalog([{
        slug: 'yor_plugsuit_hd', name: 'Yor HD', installed: true, packSource: 'installed'
      }]);
      const shell = window.ALL_COMPANIONS.find(s => s.id === 'yor_plugsuit_hd_shimeji');
      if (!app.companions.some(s => s.id === shell.id)) app.companions.push(shell);
    });
    const collected = await evalJs(async () => {
      const dex = window.ghostShellApp.shelldex;
      const q = selector => document.querySelector(selector);
      dex.setViewMode('dex');
      q('#btnShelldexNewEgg').click();
      // Installed Yor opens the HD trio first. Test the complete picker in both setups.
      if (q('[data-place-egg="thorn_princess"]')) q('[data-action="more-eggs"]').click();
      const choices = [...document.querySelectorAll('[data-place-egg]')];
      if (choices.length !== 5 || choices.filter(c => c.dataset.stone === 'moonwell').length !== 1) {
        throw Error('Expected five eggs with one Moonwell artwork');
      }
      (q('[data-place-egg="midnight_rose"]') || q('[data-place-egg="obsidian_rune"]')).click();
      if (dex.viewMode !== 'dex' || q('#shelldexActiveVessel')) throw Error('Collection hatch switched to Island view');
      const until = performance.now() + 9000;
      while (q('.hatch-result').inert && performance.now() < until) await new Promise(requestAnimationFrame);
      const scene = q('#shelldexRevealOverlay').dataset.scene;
      const cardPose = q('.hatch-result .hatch-print .dex-print .hatch-friend .shell-pose');
      if (!cardPose || q('.hatch-print').dataset.shell !== dex.selectedShellId) throw Error('Missing live unlock card');
      if (q('.hatch-print .dex-rest-img')) throw Error('Duplicate character in print');
      q('#btnRevealInspect').click();
      const card = q('#dexDetails');
      const moving = card.open && !!card.querySelector('.hatch-return') && !!card.querySelector('.hatch-exit');
      const landed = performance.now() + 2000;
      // The actor's first frame and the flight's finish event can arrive
      // on consecutive ticks. The settled card should show only the actor.
      const arrived = () => !!card.querySelector('.shell-pose') && !q('.hatch-exit, .hatch-return, .is-collecting');
      while (!arrived() && performance.now() < landed) await new Promise(requestAnimationFrame);
      const clean = arrived();
      const id = dex.selectedShellId;
      card.close();
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return { scene, id, moving, clean, returned: document.activeElement.dataset.dexShell === id };
    }, true);
    assert.deepStrictEqual(collected, {
      scene: withRose ? 'rose' : 'blossom', id: withRose ? 'yor_plugsuit_hd_shimeji' : 'orbi_pink_shimeji',
      moving: true, clean: true, returned: true
    }, 'The character moves into the card, answers, then returns to its slot');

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
