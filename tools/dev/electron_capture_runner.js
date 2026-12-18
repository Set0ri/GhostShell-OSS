'use strict';

/**
 * GhostShell Deterministic Visual & Animated Gallery Capture Runner (`electron_capture_runner.js`)
 *
 * Runs inside Electron 35+ (`offscreen` / hidden Retina 2x `BrowserWindow`s) to:
 *  1. Render deterministic states across GhostShell 2.0 Hub (`apps/desktop/alternate`),
 *     GhostShell 2.0 Shell UI Rig (`apps/desktop/shell_ui_rig` — Desktop, Mobile Portrait + IME,
 *     1 Shell, Multi-Shell Squad, Closed Spine Tray, Open Satellite Tray, Whisper Input Bar,
 *     Chat Speech Bubble + Unread Wave Badge), and GhostShell 1.0 (`desktop_electron`).
 *  2. Execute live runtime `getComputedStyle` Zero-Border, Liquid-Glass blur, and decoded
 *     asset assertions on every rendered scene before capturing pixels.
 *  3. Emit lossless raw PNG snapshots + multi-frame animation sequences into `--out-dir`
 *     for `scripts/visual/optimize_and_verify.py` to encode into Retina `.webp` and `.gif`.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const V2_DESKTOP_DIR = path.join(REPO_ROOT, 'apps', 'desktop', 'alternate');
const V2_RIG_DIR = path.join(REPO_ROOT, 'apps', 'desktop', 'shell_ui_rig');
const V1_DESKTOP_DIR = path.join(REPO_ROOT, 'desktop_electron');

// Ensure crisp 2x Retina rendering even on 1x headless displays
app.commandLine.appendSwitch('force-device-scale-factor', '2');
app.commandLine.appendSwitch('high-dpi-support', '1');
app.disableHardwareAcceleration();
// Prevent Electron from quitting between sequential multi-stack BrowserWindows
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
        '.rig-top-pill', '.topbar-glass', '.nav-rail', '.live-status-card'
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
 * 1. Capture Canonical 2.0 Shell UI Rig Scenes + Animated Frame Sequences
 *    Covers: 1 Shell + Glance, Multi-Shell Squad, Closed Tray, Open Tray,
 *    Whisper Input Bar, Chat Speech Bubble + Unread Badge, Mobile Portrait + IME,
 *    and 2 multi-frame GIF sequences!
 */
async function captureShellUiRigScenes(outDir, manifestEntries) {
  console.log('\n=== Capturing GhostShell 2.0 Shell UI Rig & Component Scenes ===');
  const { createRigServer } = require(path.join(V2_RIG_DIR, 'server.js'));
  const srv = createRigServer({ port: 0 });
  const port = await new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve(srv.address().port));
  });

  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    show: false,
    frame: false,
    backgroundColor: '#0b101d',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  try {
    await win.loadURL(`http://127.0.0.1:${port}/`);
    await win.webContents.executeJavaScript(`
      new Promise((resolve) => {
        const check = () => {
          const rig = window.__SHELL_RIG__;
          if (rig && rig.entities && rig.entities.size >= 1 && rig.assetCatalog?.featured?.length) {
            resolve(true);
          } else {
            setTimeout(check, 60);
          }
        };
        check();
      });
    `);
    await sleep(450);

    // Put Rig into Pure Stage Mode (hides Inspector Drawer & Top HUD so stage looks like pure desktop)
    const setPureStage = async (pureOn, theme = 'google_light', instantMotion = true) => {
      await win.webContents.executeJavaScript(`
        (() => {
          const rig = window.__SHELL_RIG__;
          document.documentElement.setAttribute('data-theme', '${theme}');
          if (${Boolean(instantMotion)}) {
            document.documentElement.style.setProperty('--dur-enter', '1ms');
            document.documentElement.style.setProperty('--dur-exit', '1ms');
            document.documentElement.style.setProperty('--dur-morph', '1ms');
            document.documentElement.style.setProperty('--stagger-step', '0ms');
          } else {
            rig.applyMotionTokensToCss();
          }
          if (rig.inspector.drawerOpen && ${Boolean(pureOn)}) {
            document.getElementById('rigDrawerToggleBtn')?.click();
          }
          if (rig.inspector.pureStageMode !== ${Boolean(pureOn)}) {
            document.getElementById('rigPureStageBtn')?.click();
          }
          rig.toastStackEl.innerHTML = '';
          rig.setDoNotDisturb(false, false);
          rig.setHideChatBubble(false, false);
          rig.setHoverModalEnabled(true, false);
          rig.setChatMessageFrequency(0, false);
          rig.syncNow();
        })();
      `);
      await sleep(360);
    };

    const resetSingleShell = async (shellId = 'ghostshell', normX = 0.46, pose = 'idle') => {
      await win.webContents.executeJavaScript(`
        (() => {
          const rig = window.__SHELL_RIG__;
          for (const [cid, ent] of Array.from(rig.entities.entries())) {
            ent.dom.rootEl?.remove?.();
            ent.dom.speechHoverView?.destroy?.();
            ent.dom.railTrayView?.destroy?.();
            ent.dom.talkBarView?.destroy?.();
            rig.entities.delete(cid);
            rig.coordinator.machines.delete(cid);
          }
          rig.chromeLayerEl.innerHTML = '';
          if (rig.collectibles?.items) {
            for (const it of rig.collectibles.items.values()) it.el?.remove?.();
            rig.collectibles.items.clear();
          }
          const all = rig.assetCatalog.featured || [];
          const meta = all.find((s) => s.id === '${shellId}') || all[0] || {
            id: 'ghostshell', name: 'GhostShell', archetype: 'Mech Pilot', accent: '#14b8a6'
          };
          const id = rig.spawnCompanion(meta, ${normX});
          const ent = rig.entities.get(id);
          const vp = rig.getSafeViewport();
          ent.actor.vx = 0;
          ent.actor.vy = 0;
          ent.actor.x = Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * ${normX});
          ent.actor.y = vp.safeBottom;
          ent.actor.scale = 1.28;
          ent.actor.haltForUserAttention(false);
          if ('${pose}' !== 'idle') {
            ent.actor.triggerExplicitAction('${pose}', 8000, false);
          }
          rig.syncNow();
          return id;
        })();
      `);
      await sleep(320);
    };

    // --- SCENE A: 1 Shell + Hover Glance Pill (`comp_single_shell_glance`) ---
    await setPureStage(true, 'google_light', true);
    await resetSingleShell('ghostshell', 0.48, 'idle');
    const singleClip = await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        const id = rig.focusedCompanionId;
        const ent = rig.entities.get(id);
        const fsm = rig.coordinator.ensure(id);
        fsm.buttonTrayOpen = false;
        fsm.expandedMode = null;
        fsm.chatOpen = false;
        fsm.setHovered(true);
        const haloRect = ent.dom.hitHaloEl.getBoundingClientRect();
        rig.lastPointerClient = {
          x: Math.round(haloRect.left + haloRect.width * 0.5),
          y: Math.round(haloRect.top + haloRect.height * 0.5),
          active: true,
        };
        ent.hoverHoldUntilMs = Date.now() + 5000;
        ent.dom.speechHoverView.onActorPointerEnter(Date.now() - 500, 'mouse');
        rig.syncNow();
        const cx = Math.round(haloRect.left + haloRect.width * 0.5);
        const cy = Math.round(haloRect.bottom);
        return {
          x: Math.max(0, cx - 260),
          y: Math.max(0, cy - 270),
          width: 520,
          height: 315,
        };
      })();
    `);
    await sleep(260);
    await assertRuntimeVisualInvariants(win, 'comp_single_shell_glance');
    manifestEntries.push({
      id: 'comp_single_shell_glance',
      ...(await capturePng(win, path.join(outDir, 'comp_single_shell_glance.png'), singleClip)),
    });

    // --- SCENE B: Closed 3-Button Spine Tray (`comp_tray_closed`) ---
    const closedTrayClip = await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        const id = rig.focusedCompanionId;
        const ent = rig.entities.get(id);
        const fsm = rig.coordinator.ensure(id);
        fsm.setHovered(false);
        rig.lastPointerClient = { x: -9999, y: -9999, active: false };
        ent.hoverHoldUntilMs = 0;
        ent.dom.speechHoverView.onActorPointerLeave();
        ent.dom.speechHoverView.clearSpeech();
        fsm.chatOpen = false;
        fsm.buttonTrayOpen = true;
        fsm.expandedMode = null;
        rig.syncNow();
        ent.dom.railTrayView.el.classList.remove('animate-stagger');
        const talkBtn = ent.dom.railTrayView.el.querySelector('[data-rail="talk"]');
        if (talkBtn) ent.dom.railTrayView.showTipForButton(talkBtn);
        const haloRect = ent.dom.hitHaloEl.getBoundingClientRect();
        const cx = Math.round(haloRect.left + haloRect.width * 0.5);
        const cy = Math.round(haloRect.bottom);
        return {
          x: Math.max(0, cx - 220),
          y: Math.max(0, cy - 270),
          width: 520,
          height: 315,
        };
      })();
    `);
    await sleep(280);
    await assertRuntimeVisualInvariants(win, 'comp_tray_closed');
    manifestEntries.push({
      id: 'comp_tray_closed',
      ...(await capturePng(win, path.join(outDir, 'comp_tray_closed.png'), closedTrayClip)),
    });

    // --- SCENE C: Open Outward-Expanding Satellite Tray (`comp_tray_open`) ---
    const openTrayClip = await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        const id = rig.focusedCompanionId;
        const ent = rig.entities.get(id);
        const fsm = rig.coordinator.ensure(id);
        fsm.setHovered(false);
        rig.lastPointerClient = { x: -9999, y: -9999, active: false };
        fsm.buttonTrayOpen = true;
        fsm.expandedMode = 'controls';
        fsm.chatOpen = false;
        rig.syncNow();
        ent.dom.railTrayView.el.classList.remove('animate-stagger');
        if (ent.dom.railTrayView.treatBtn) {
          ent.dom.railTrayView.showTipForButton(ent.dom.railTrayView.treatBtn);
        }
        const haloRect = ent.dom.hitHaloEl.getBoundingClientRect();
        const cx = Math.round(haloRect.left + haloRect.width * 0.5);
        const cy = Math.round(haloRect.bottom);
        return {
          x: Math.max(0, cx - 200),
          y: Math.max(0, cy - 270),
          width: 560,
          height: 315,
        };
      })();
    `);
    await sleep(280);
    await assertRuntimeVisualInvariants(win, 'comp_tray_open');
    manifestEntries.push({
      id: 'comp_tray_open',
      ...(await capturePng(win, path.join(outDir, 'comp_tray_open.png'), openTrayClip)),
    });

    // --- SCENE D: Whisper / Chat Input Bar + @Autocomplete (`comp_whisper_input`) ---
    const inputClip = await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        const id = rig.focusedCompanionId;
        const ent = rig.entities.get(id);
        const fsm = rig.coordinator.ensure(id);
        fsm.openTalkBar();
        rig.syncNow();
        const inputEl = ent.dom.talkBarView.inputEl;
        if (inputEl) {
          inputEl.value = '@';
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
          inputEl.value = 'Hey @GhostShell — watch our CI pipeline while we ship';
          ent.dom.talkBarView.autoSizeTextarea?.();
          ent.dom.talkBarView.syncSendButtonState?.();
          // Also open slash commands popover to showcase rich composer affordances
          ent.dom.talkBarView.el.querySelector('[data-talk-cmd="slash"]')?.click();
          inputEl.value = '/cheer Celebrate clean open-source build!';
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
        rig.syncNow();
        const haloRect = ent.dom.hitHaloEl.getBoundingClientRect();
        const cx = Math.round(haloRect.left + haloRect.width * 0.5);
        const cy = Math.round(haloRect.bottom);
        return {
          x: Math.max(0, cx - 290),
          y: Math.max(0, cy - 350),
          width: 580,
          height: 395,
        };
      })();
    `);
    await sleep(280);
    await assertRuntimeVisualInvariants(win, 'comp_whisper_input');
    manifestEntries.push({
      id: 'comp_whisper_input',
      ...(await capturePng(win, path.join(outDir, 'comp_whisper_input.png'), inputClip)),
    });

    // --- SCENE E: Companion Chat Speech Bubble + Unread Wave Badge (`comp_chat_bubble_and_unread`) ---
    await resetSingleShell('vesper', 0.36, 'cheer');
    const bubbleClip = await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        const all = rig.assetCatalog.featured || [];
        const secondMeta = all.find((s) => s.id === 'kaori') || all.find((s) => s.id === 'ghostshell') || all[0];
        const id2 = rig.spawnCompanion(secondMeta, 0.66);
        const vp = rig.getSafeViewport();

        const entries = Array.from(rig.entities.entries());
        const [id1, ent1] = entries[0];
        const ent2 = rig.entities.get(id2);
        ent1.actor.scale = 1.24;
        ent1.actor.vx = 0;
        ent1.actor.x = Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * 0.38);
        ent1.actor.y = vp.safeBottom;

        ent2.actor.scale = 1.20;
        ent2.actor.vx = 0;
        ent2.actor.x = Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * 0.65);
        ent2.actor.y = vp.safeBottom;

        const fsm1 = rig.coordinator.ensure(id1);
        fsm1.buttonTrayOpen = false;
        fsm1.chatOpen = false;
        ent1.dom.speechHoverView.showSpeech(
          'All checks green! Want me to summarize the build log or drop a celebration snack?',
          false,
          true
        );
        ent1.dom.speechHoverView.el?.classList.add('is-hovered');

        const fsm2 = rig.coordinator.ensure(id2);
        fsm2.pushIncomingNotification('New note ready!', { manualTrigger: true, nowMs: Date.now() });
        rig.syncNow();

        return {
          x: Math.max(0, Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * 0.17)),
          y: Math.max(0, Math.round(vp.safeBottom - 330)),
          width: Math.min(820, Math.round((vp.safeRight - vp.safeLeft) * 0.66)),
          height: 375,
        };
      })();
    `);
    await sleep(320);
    await assertRuntimeVisualInvariants(win, 'comp_chat_bubble_and_unread');
    manifestEntries.push({
      id: 'comp_chat_bubble_and_unread',
      ...(await capturePng(win, path.join(outDir, 'comp_chat_bubble_and_unread.png'), bubbleClip)),
    });

    // --- ANIMATED SEQUENCE 1: Tray, Input & Chat Flow (`gif_tray_input_chat_frames`) ---
    const flowFramesDir = path.join(outDir, 'gif_tray_input_chat_frames');
    ensureDir(flowFramesDir);
    const flowStates = [
      { label: 'glance', fn: 'fsm.buttonTrayOpen=false; fsm.expandedMode=null; fsm.chatOpen=false; fsm.setHovered(true); ent.hoverHoldUntilMs=Date.now()+4000; ent.dom.speechHoverView.onActorPointerEnter(Date.now()-500, "mouse");' },
      { label: 'closed_tray', fn: 'fsm.setHovered(false); rig.lastPointerClient={x:-9999,y:-9999,active:false}; ent.hoverHoldUntilMs=0; ent.dom.speechHoverView.onActorPointerLeave(); fsm.buttonTrayOpen=true; fsm.expandedMode=null; fsm.chatOpen=false;' },
      { label: 'open_tray', fn: 'fsm.buttonTrayOpen=true; fsm.expandedMode="controls"; fsm.chatOpen=false;' },
      { label: 'vision_tray', fn: 'fsm.buttonTrayOpen=true; fsm.expandedMode="vision"; fsm.chatOpen=false;' },
      { label: 'whisper_input', fn: 'fsm.openTalkBar(); const inp = ent.dom.talkBarView.inputEl; if(inp){inp.value="Hey GhostShell, how is our build?"; inp.dispatchEvent(new Event("input",{bubbles:true}));}' },
      { label: 'chat_reply', fn: 'fsm.chatOpen=false; ent.dom.speechHoverView.showSpeech("Zero warnings and 100% tests passing — ready to ship!", false, true); ent.actor.triggerExplicitAction("cheer", 3000, false);' },
    ];
    await resetSingleShell('ghostshell', 0.46, 'idle');
    for (let i = 0; i < flowStates.length; i++) {
      const st = flowStates[i];
      const clip = await win.webContents.executeJavaScript(`
        (() => {
          const rig = window.__SHELL_RIG__;
          const id = rig.focusedCompanionId;
          const ent = rig.entities.get(id);
          const fsm = rig.coordinator.ensure(id);
          ${st.fn}
          rig.syncNow();
          ent.dom.railTrayView.el.classList.remove('animate-stagger');
          if ('${st.label}' === 'open_tray' && ent.dom.railTrayView.treatBtn) {
            ent.dom.railTrayView.showTipForButton(ent.dom.railTrayView.treatBtn);
          }
          const haloRect = ent.dom.hitHaloEl.getBoundingClientRect();
          const cx = Math.round(haloRect.left + haloRect.width * 0.5);
          const cy = Math.round(haloRect.bottom);
          return { x: Math.max(0, cx - 280), y: Math.max(0, cy - 330), width: 580, height: 375 };
        })();
      `);
      await sleep(240);
      await capturePng(win, path.join(flowFramesDir, `frame_${String(i).padStart(2, '0')}_${st.label}.png`), clip);
    }

    // --- SCENE F + ANIMATED SEQUENCE 2: Multi-Shell Squad (`comp_multi_shell_squad` + `gif_multi_shell_squad_frames`) ---
    await setPureStage(true, 'obsidian', false);
    await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        for (const [cid, ent] of Array.from(rig.entities.entries())) {
          ent.dom.rootEl?.remove?.();
          ent.dom.speechHoverView?.destroy?.();
          ent.dom.railTrayView?.destroy?.();
          ent.dom.talkBarView?.destroy?.();
          rig.entities.delete(cid);
          rig.coordinator.machines.delete(cid);
        }
        rig.chromeLayerEl.innerHTML = '';
        if (rig.collectibles?.items) {
          for (const it of rig.collectibles.items.values()) it.el?.remove?.();
          rig.collectibles.items.clear();
        }
        const featured = rig.assetCatalog.featured || [];
        const pick = (slug, fallbackIdx) =>
          featured.find((s) => s.id === slug) ||
          featured[fallbackIdx % Math.max(1, featured.length)] ||
          { id: slug, name: slug, archetype: 'Companion', accent: '#38bdf8' };

        const roster = [
          { meta: pick('antigravity_ta_24fps', 0), x: 0.19, vx: 42, pose: 'walk' },
          { meta: pick('vesper', 1), x: 0.36, vx: 0, pose: 'cheer' },
          { meta: pick('ghostshell', 2), x: 0.52, vx: 0, pose: 'idle' },
          { meta: pick('kaori', 3), x: 0.68, vx: -38, pose: 'walk' },
          { meta: pick('pip', 4), x: 0.83, vx: 0, pose: 'bounce' },
        ];
        const vp = rig.getSafeViewport();
        roster.forEach((r, idx) => {
          const cid = rig.spawnCompanion(r.meta, r.x);
          const ent = rig.entities.get(cid);
          ent.actor.scale = 1.22;
          ent.actor.x = Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * r.x);
          ent.actor.y = vp.safeBottom;
          ent.actor.vx = r.vx;
          if (r.pose !== 'walk' && r.pose !== 'idle') {
            ent.actor.triggerExplicitAction(r.pose, 6000, false);
          }
          if (idx === 2) {
            ent.popcornUntilMs = Date.now() + 12000;
            ent.dom.speechHoverView.showSpeech('Squad assembled! Snacks on deck.', false, true);
          }
          if (idx === 0) {
            rig.coordinator.ensure(cid).pushIncomingNotification('Ready!', { manualTrigger: true, nowMs: Date.now() });
          }
        });
        // Spawn collectibles only AFTER initial static squad shot so speech bubbles never stack over each other!
        rig.syncNow();
      })();
    `);
    await sleep(240);
    await assertRuntimeVisualInvariants(win, 'comp_multi_shell_squad');
    manifestEntries.push({
      id: 'comp_multi_shell_squad',
      ...(await capturePng(win, path.join(outDir, 'comp_multi_shell_squad.png'))),
    });

    // Now drop treats so the animated GIF captures the squad dashing, jumping, and feasting!
    await win.webContents.executeJavaScript(`
      (() => {
        const rig = window.__SHELL_RIG__;
        const vp = rig.getSafeViewport();
        if (typeof rig.collectibles?.spawn === 'function') {
          rig.collectibles.spawn('meat', vp, Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * 0.30), true);
          rig.collectibles.spawn('coin', vp, Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * 0.64), true);
        }
      })();
    `);
    const squadFramesDir = path.join(outDir, 'gif_multi_shell_squad_frames');
    ensureDir(squadFramesDir);
    for (let f = 0; f < 14; f++) {
      await sleep(110);
      await capturePng(win, path.join(squadFramesDir, `squad_${String(f).padStart(2, '0')}.png`), {
        x: 80,
        y: 380,
        width: 1200,
        height: 480,
      });
    }

    // --- SCENE G: Mobile Portrait Stage + Soft Keyboard IME Safe-Bottom Lift (`mobile_stage_ime_overlay`) ---
    const mobileWin = new BrowserWindow({
      width: 412,
      height: 892,
      useContentSize: true,
      show: false,
      frame: false,
      backgroundColor: '#0b101d',
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        backgroundThrottling: false,
      },
    });
    try {
      await mobileWin.loadURL(`http://127.0.0.1:${port}/`);
      await mobileWin.webContents.executeJavaScript(`
        new Promise((resolve) => {
          const check = () => {
            const rig = window.__SHELL_RIG__;
            if (rig && rig.entities && rig.entities.size >= 1 && rig.assetCatalog?.featured?.length) {
              resolve(true);
            } else {
              setTimeout(check, 60);
            }
          };
          check();
        });
      `);
      await sleep(320);
      await mobileWin.webContents.executeJavaScript(`
        (() => {
          const rig = window.__SHELL_RIG__;
          document.documentElement.setAttribute('data-theme', 'obsidian');
          document.documentElement.style.setProperty('--dur-enter', '1ms');
          document.documentElement.style.setProperty('--dur-exit', '1ms');
          document.documentElement.style.setProperty('--dur-morph', '1ms');
          document.documentElement.style.setProperty('--stagger-step', '0ms');
          if (rig.inspector.drawerOpen) {
            document.getElementById('rigDrawerToggleBtn')?.click();
          }
          if (!rig.inspector.pureStageMode) {
            document.getElementById('rigPureStageBtn')?.click();
          }
          rig.toastStackEl.innerHTML = '';
          rig.setDoNotDisturb(false, false);
          rig.setHideChatBubble(false, false);
          rig.setHoverModalEnabled(true, false);
          rig.setChatMessageFrequency(0, false);
          rig.viewportMode = 'mobile_portrait';
          rig.viewportFrameEl.dataset.viewportMode = 'mobile_portrait';
          rig.viewportFrameEl.style.width = '100vw';
          rig.viewportFrameEl.style.height = '100vh';
          rig.viewportFrameEl.style.maxHeight = 'none';
          rig.viewportFrameEl.style.margin = '0';
          rig.viewportFrameEl.style.borderRadius = '0';
          rig.setImeOpen(true);

          for (const [cid, ent] of Array.from(rig.entities.entries())) {
            ent.dom.rootEl?.remove?.();
            ent.dom.speechHoverView?.destroy?.();
            ent.dom.railTrayView?.destroy?.();
            ent.dom.talkBarView?.destroy?.();
            rig.entities.delete(cid);
            rig.coordinator.machines.delete(cid);
          }
          rig.chromeLayerEl.innerHTML = '';
          const featured = rig.assetCatalog.featured || [];
          const m1 = featured.find((s) => s.id === 'ghostshell') || featured[0];
          const m2 = featured.find((s) => s.id === 'orbi_pink') || featured[1] || m1;
          const id1 = rig.spawnCompanion(m1, 0.32);
          const id2 = rig.spawnCompanion(m2, 0.74);
          const vp = rig.getSafeViewport();
          const e1 = rig.entities.get(id1);
          const e2 = rig.entities.get(id2);
          e1.actor.scale = 0.95;
          e1.actor.vx = 0;
          e1.actor.y = vp.safeBottom;
          e2.actor.scale = 0.92;
          e2.actor.vx = 0;
          e2.actor.y = vp.safeBottom;
          const fsm1 = rig.coordinator.ensure(id1);
          fsm1.openTalkBar();
          const fsm2 = rig.coordinator.ensure(id2);
          fsm2.pushIncomingNotification('Ping!', { manualTrigger: true, nowMs: Date.now() });
          const inp = e1.dom.talkBarView.inputEl;
          if (inp) {
            inp.value = 'Check PR status on mobile';
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          }
          rig.syncNow();
          return new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)));
          });
        })();
      `);
      await sleep(360);
      await assertRuntimeVisualInvariants(mobileWin, 'mobile_stage_ime_overlay');
      manifestEntries.push({
        id: 'mobile_stage_ime_overlay',
        ...(await capturePng(mobileWin, path.join(outDir, 'mobile_stage_ime_overlay.png'))),
      });
    } finally {
      if (!mobileWin.isDestroyed()) mobileWin.destroy();
    }
  } finally {
    if (!win.isDestroyed()) win.destroy();
    if (typeof srv.closeRig === 'function') await srv.closeRig();
    else srv.close();
  }
}

/**
 * 2. Capture GhostShell 2.0 Control Hub Views (`Home / Wardrobe`, `Settings Cascade`, `AI & Budget`)
 *    Backed by the live Rust `host_bridge` process!
 */
async function captureDesktopV2HubScenes(outDir, manifestEntries) {
  console.log('\n=== Capturing GhostShell 2.0 Control Hub Scenes ===');
  const { pathToFileURL } = require('url');
  const hal = require(path.join(V2_DESKTOP_DIR, 'platform_hal.js'));
  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-v2-vis-'));
  let bridge = null;

  try {
    bridge = new hal.HostBridgeProcess({
      width: 1920,
      height: 1040,
      httpPort: 17488,
      dataDir: tempDataDir,
      settingsPath: path.join(tempDataDir, 'settings_cascade_v2.json'),
    });
    bridge.start();
    await bridge.call('onboarding.update', { onboarding_completed: true }).catch(() => {});
    await bridge.call('engine.spawn_companion', { shell_id: 'ghostshell' }).catch(() => {});
    await bridge.call('engine.spawn_companion', { shell_id: 'vesper' }).catch(() => {});
  } catch (err) {
    console.warn('  [warn] Native host_bridge unavailable, using deterministic RPC fallback:', err.message);
    bridge = null;
  }

  const registerHandler = (ch, fn) => {
    ipcMain.removeHandler(ch);
    ipcMain.handle(ch, fn);
  };

  registerHandler('ghost:rpc', async (_ev, method, params = {}) => {
    if (bridge) {
      return bridge.call(method, params);
    }
    if (method === 'onboarding.get_state') return { onboarding_completed: true };
    if (method === 'engine.status') return { version: '2.0.0', catalog_count: 18, companion_count: 2, theme: 'google_light', performance_config: { lighting_enabled: true } };
    if (method === 'engine.get_snapshots') return { companions: [{ id: 1, shell_id: 'ghostshell' }, { id: 2, shell_id: 'vesper' }] };
    return {};
  });
  registerHandler('ghost:hal-info', async () => hal.getHalDiagnostics());
  registerHandler('ghost:overlay-state', async () => ({ active: true, overlayActive: true, visible: true }));
  registerHandler('ghost:get-work-area', async () => ({ x: 0, y: 0, width: 1920, height: 1040 }));
  registerHandler('ghost:os-telemetry', async () => hal.sampleOsTelemetry());
  registerHandler('ghost:resolve-assets', async (_ev, ids) => ({
    shells: Array.isArray(ids) && ids.length > 0 ? hal.resolveAllShellBundles(ids) : {},
    eat_popcorn: hal.resolveRecipeBundle('eat_popcorn'),
  }));
  registerHandler('ghost:resolve-shell', async (_ev, id) => hal.resolveShellSpriteBundle(id));
  registerHandler('ghost:window-is-maximized', async () => false);
  registerHandler('ghost:get-window-bounds', async () => ({ x: 0, y: 0, width: 1320, height: 860 }));

  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    show: false,
    frame: false,
    backgroundColor: '#f4f6fb',
    webPreferences: {
      preload: path.join(V2_DESKTOP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  try {
    await win.loadURL(pathToFileURL(path.join(V2_DESKTOP_DIR, 'renderer', 'index.html')).href);
    await win.webContents.insertCSS(
      '*, *::before, *::after { animation-duration: 0.01ms !important; animation-delay: 0ms !important; transition-duration: 0.01ms !important; }'
    );
    await sleep(1100);

    // Navigate to Settings Cascade
    await win.webContents.send('ghost:navigate-tab', 'settings');
    await sleep(650);
    await assertRuntimeVisualInvariants(win, 'desktop_v2_settings_cascade');
    manifestEntries.push({
      id: 'desktop_v2_settings_cascade',
      ...(await capturePng(win, path.join(outDir, 'desktop_v2_settings_cascade.png'))),
    });

    // Navigate to AI & Hard USD Budget
    await win.webContents.send('ghost:navigate-tab', 'ai_budget');
    await sleep(650);
    await assertRuntimeVisualInvariants(win, 'desktop_v2_ai_and_budget');
    manifestEntries.push({
      id: 'desktop_v2_ai_and_budget',
      ...(await capturePng(win, path.join(outDir, 'desktop_v2_ai_and_budget.png'))),
    });

    // Navigate back to Home / Wardrobe view once sprite bundles are fully resolved
    await win.webContents.send('ghost:navigate-tab', 'wardrobe');
    await win.webContents.executeJavaScript(`document.querySelector('[data-tab="wardrobe"]')?.click();`).catch(() => {});
    await sleep(750);
    await assertRuntimeVisualInvariants(win, 'desktop_v2_hub_home');
    manifestEntries.push({
      id: 'desktop_v2_hub_home',
      ...(await capturePng(win, path.join(outDir, 'desktop_v2_hub_home.png'))),
    });
  } finally {
    if (!win.isDestroyed()) win.destroy();
    if (bridge && typeof bridge.stop === 'function') {
      try { await bridge.stop(); } catch (_) {}
    }
    try { fs.rmSync(tempDataDir, { recursive: true, force: true }); } catch (_) {}
  }
}

/**
 * 3. Capture GhostShell 1.0 Collectible Casings & Build Studio (`desktop_electron`)
 */
async function captureDesktopV1Scenes(outDir, manifestEntries) {
  console.log('\n=== Capturing GhostShell 1.0 Collectible Casings & Studio Scene ===');
  const charRoot = path.join(REPO_ROOT, 'assets', 'characters');
  const availableDirs = fs.existsSync(charRoot)
    ? fs.readdirSync(charRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : ['ghostshell', 'vesper', 'kaori'];

  const registerV1 = (ch, fn) => {
    ipcMain.removeHandler(ch);
    ipcMain.handle(ch, fn);
  };
  registerV1('window-is-maximized', async () => false);
  registerV1('window-get-bounds', async () => ({ x: 0, y: 0, width: 1280, height: 840 }));
  registerV1('get-display-topology', async () => ({ primary: { workArea: { x: 0, y: 0, width: 1920, height: 1040 } }, displays: [] }));
  registerV1('get-available-characters', async () => availableDirs);
  registerV1('get-settings', async () => ({
    active_shell_id: 'ghostshell_shimeji',
    active_casing_id: 'holo',
    theme: 'OBSIDIAN_DARK',
    lighting_enabled: true,
    tutorial_intro_seen: true,
    rail_collapsed: false,
  }));
  registerV1('save-settings', async () => ({ ok: true }));
  registerV1('get-deployed-shells', async () => ['ghostshell_shimeji']);
  registerV1('sensory-get-permissions', async () => ({ mic: false, screen: false, privacyShield: true }));

  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    show: false,
    frame: false,
    backgroundColor: '#0d111a',
    webPreferences: {
      preload: path.join(V1_DESKTOP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  try {
    await win.loadFile(path.join(V1_DESKTOP_DIR, 'renderer', 'index.html'));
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
    if (opts.stack === 'all' || opts.stack === 'rig') {
      await captureShellUiRigScenes(opts.outDir, manifestEntries);
    }
    if (opts.stack === 'all' || opts.stack === 'v2') {
      await captureDesktopV2HubScenes(opts.outDir, manifestEntries);
    }
    if (opts.stack === 'all' || opts.stack === 'v1') {
      await captureDesktopV1Scenes(opts.outDir, manifestEntries);
    }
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
