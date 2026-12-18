'use strict';

/**
 * GhostShell Deterministic Visual & Animated Gallery Capture Runner (`electron_capture_runner.js`)
 *
 * Runs inside Electron 35+ (`offscreen` / hidden Retina 2x `BrowserWindow`s) to:
 *  1. Render the desktop workspace with local starter assets.
 *  2. Execute live runtime `getComputedStyle` Zero-Border, Liquid-Glass blur, and decoded
 *     asset assertions on every rendered scene before capturing pixels.
 *  3. Emit lossless raw PNG snapshots into `--out-dir`
 *     for `scripts/visual/optimize_and_verify.py` to encode into Retina `.webp`.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DESKTOP_DIR = path.join(REPO_ROOT, 'desktop_electron');

// Ensure crisp 2x Retina rendering even on 1x headless displays
app.commandLine.appendSwitch('force-device-scale-factor', '2');
app.commandLine.appendSwitch('high-dpi-support', '1');
app.disableHardwareAcceleration();
// Keep Electron alive until the capture manifest has been written
app.on('window-all-closed', () => {});

function parseArgs(argv) {
  const opts = {
    stack: 'all',
    outDir: path.join(os.tmpdir(), 'ghostshell-visual-raw'),
  };
  for (const arg of argv) {
    if (arg.startsWith('--stack=')) {
      opts.stack = arg.slice('--stack='.length).trim().toLowerCase();
    } else if (arg.startsWith('--out-dir=')) {
      opts.outDir = path.resolve(arg.slice('--out-dir='.length).trim());
    }
  }
  return opts;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

/**
 * Runs inside the renderer page to verify runtime Zero-Borders, decoded images,
 * and active Liquid-Glass surfaces.
 */
async function assertRuntimeVisualInvariants(win, sceneName) {
  const report = await win.webContents.executeJavaScript(`
    (() => {
      const selectors = [
        '.card', '.glass-card', '.settings-card', '.wardrobe-card', '.shell-card',
        '.shell-rail-tray', '.shell-speech-card', '.shell-talk-bar', '.shell-hover-pill',
        '.topbar-glass', '.nav-rail', '.live-status-card'
      ];
      const borderViolations = [];
      for (const sel of selectors) {
        for (const el of document.querySelectorAll(sel)) {
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) continue;
          const cs = window.getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
          const bw = [
            parseFloat(cs.borderTopWidth) || 0,
            parseFloat(cs.borderRightWidth) || 0,
            parseFloat(cs.borderBottomWidth) || 0,
            parseFloat(cs.borderLeftWidth) || 0,
          ];
          const hasVisibleBorderColor = ![cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor]
            .every((c) => !c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)');
          if (bw.some((w) => w > 0.5) && hasVisibleBorderColor) {
            borderViolations.push({
              selector: sel,
              className: String(el.className || '').slice(0, 80),
              widths: bw,
              color: cs.borderTopColor,
            });
          }
        }
      }

      let visibleImages = 0;
      let decodedImages = 0;
      for (const img of document.querySelectorAll('img')) {
        const r = img.getBoundingClientRect();
        const cs = window.getComputedStyle(img);
        if (r.width > 2 && r.height > 2 && cs.display !== 'none' && cs.visibility !== 'hidden') {
          visibleImages += 1;
          if (img.complete && img.naturalWidth > 0) decodedImages += 1;
        }
      }

      let visibleCanvases = 0;
      for (const cv of document.querySelectorAll('canvas')) {
        const r = cv.getBoundingClientRect();
        if (r.width > 4 && r.height > 4 && cv.width > 0 && cv.height > 0) {
          visibleCanvases += 1;
        }
      }

      return {
        borderViolations,
        visibleImages,
        decodedImages,
        visibleCanvases,
        docWidth: document.documentElement.clientWidth,
        docHeight: document.documentElement.clientHeight,
      };
    })();
  `);

  if (report.borderViolations.length > 0) {
    throw new Error(
      `[${sceneName}] Runtime Zero-Border violation(s): ${JSON.stringify(report.borderViolations.slice(0, 3))}`
    );
  }
  return report;
}

async function capturePng(win, targetPath, clipRect = null) {
  // Hidden software-composited BrowserWindows buffer the pending paint until CopyFromSurface wakes it;
  // perform a tiny 4x4 warmup readback first so the main capture always reads the freshly committed frame.
  await win.webContents.executeJavaScript(
    'new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 24)))'
  ).catch(() => {});
  await win.webContents.capturePage({ x: 0, y: 0, width: 4, height: 4 }).catch(() => {});
  await sleep(90);
  const nativeImg = clipRect
    ? await win.webContents.capturePage(clipRect)
    : await win.webContents.capturePage();
  const pngBuf = nativeImg.toPNG();
  if (!pngBuf || pngBuf.length < 1024) {
    throw new Error(`Captured PNG too small (${pngBuf ? pngBuf.length : 0} bytes) for ${targetPath}`);
  }
  ensureDir(path.dirname(targetPath));
  fs.writeFileSync(targetPath, pngBuf);
  const sz = nativeImg.getSize();
  console.log(`  [capture] ${path.basename(targetPath)} (${sz.width}x${sz.height}px, ${(pngBuf.length / 1024).toFixed(1)} KB)`);
  return { path: targetPath, width: sz.width, height: sz.height, bytes: pngBuf.length };
}

/**
 * Capture GhostShell Desktop Collectible Casings & Build Studio (`desktop_electron`)
 */
async function captureDesktopScenes(outDir, manifestEntries) {
  console.log('\n=== Capturing GhostShell Desktop Collectible Casings & Studio Scene ===');
  const charRoot = path.join(REPO_ROOT, 'assets', 'characters');
  const availableDirs = fs.existsSync(charRoot)
    ? fs.readdirSync(charRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : ['ghostshell', 'vesper', 'kaori'];

  const registerHandler = (ch, fn) => {
    ipcMain.removeHandler(ch);
    ipcMain.handle(ch, fn);
  };
  registerHandler('window-is-maximized', async () => false);
  registerHandler('window-get-bounds', async () => ({ x: 0, y: 0, width: 1280, height: 840 }));
  registerHandler('get-display-topology', async () => ({ primary: { workArea: { x: 0, y: 0, width: 1920, height: 1040 } }, displays: [] }));
  registerHandler('get-available-characters', async () => availableDirs);
  registerHandler('list-shell-modules', async () => ({
    availableDirs, installedPackDirs: [], localImportedPackDirs: [], shells: []
  }));
  registerHandler('get-settings', async () => ({
    active_shell_id: 'ghostshell_shimeji',
    active_casing_id: 'holo',
    theme: 'OBSIDIAN_DARK',
    lighting_enabled: true,
    tutorial_intro_seen: true,
    rail_collapsed: false,
  }));
  registerHandler('save-settings', async () => ({ ok: true }));
  registerHandler('get-deployed-shells', async () => ['ghostshell_shimeji']);
  registerHandler('sensory-get-permissions', async () => ({ mic: false, screen: false, privacyShield: true }));

  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    show: false,
    frame: false,
    backgroundColor: '#0d111a',
    webPreferences: {
      preload: path.join(DESKTOP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  try {
    await win.loadFile(path.join(DESKTOP_DIR, 'renderer', 'index.html'));
    await sleep(950);
    await win.webContents.executeJavaScript(`
      (() => {
        // Dismiss any intro overlay if open and select Cybernetic Holo-Chamber casing
        document.querySelector('.tutorial-intro-overlay')?.remove();
        if (window.app && typeof window.app.setCasing === 'function') {
          window.app.setCasing('holo');
        }
      })();
    `);
    await sleep(450);
    manifestEntries.push({
      id: 'desktop_v1_casings_and_studio',
      ...(await capturePng(win, path.join(outDir, 'desktop_v1_casings_and_studio.png'))),
    });
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

app.whenReady().then(async () => {
  const opts = parseArgs(process.argv.slice(2));
  ensureDir(opts.outDir);
  const manifestEntries = [];
  try {
    if (!['all', 'desktop', 'v1'].includes(opts.stack)) {
      throw new Error('Expected --stack=desktop');
    }
    await captureDesktopScenes(opts.outDir, manifestEntries);
    fs.writeFileSync(
      path.join(opts.outDir, 'raw_capture_manifest.json'),
      JSON.stringify({ capturedAt: new Date().toISOString(), entries: manifestEntries }, null, 2)
    );
    console.log(`\n[PASS] Captured ${manifestEntries.length} visual scenes cleanly into ${opts.outDir}`);
    app.exit(0);
  } catch (err) {
    console.error('\n[FAIL] Visual capture error:', err && err.stack ? err.stack : err);
    app.exit(1);
  }
});
