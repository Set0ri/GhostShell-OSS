'use strict';

/**
 * GhostNShell 2.0 — Electron Main Process (`main.js`)
 *
 * Launches the native Rust `host_bridge` engine process, opens the Frameless Liquid-Glass
 * Studio & 50-Shell Swarm Hub window alongside the click-through Floating Multi-Shell
 * Desktop Overlay window, builds the native 5-item System Tray, mediates 8-edge frameless
 * window resizing (`800x520` min), launches the standalone 24fps QA Sprite Inspector,
 * tracks live Win32 auto-hide taskbar floor transitions, and captures desktop screenshots.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { app, BrowserWindow, Menu, Tray, desktopCapturer, ipcMain, nativeImage, screen, session } = require('electron');

if (app) {
  if (typeof app.setName === 'function') {
    app.setName('GhostShell-OSS v2');
  }
  if (process.platform === 'win32' && typeof app.setAppUserModelId === 'function') {
    app.setAppUserModelId('com.ghostshell.oss.v2');
  }
}
const {
  buildInlineTrayIconDataUrl,
  registerStudioCharacterRoot,
  sampleOsTelemetry,
  getAvailableDiskBytes,
  getOverlayWindowConfig,
  getHubWindowConfig,
  applyOverlayClickThrough,
  resolveAllShellBundles,
  resolveShellSpriteBundle,
  listShellModules,
  installShellModule,
  uninstallShellModule,
  INSTALLED_PACKS_DIR,
  resolveRecipeBundle,
  computeTaskbarClockMaskRect,
  computePerceptualRegionHash,
  transcribeAudioBuffer,
  Win32TaskbarTracker,
  compileStudioUploadBundle,
  HostBridgeProcess,
  getHalDiagnostics,
} = require('./platform_hal');

const MIN_HUB_WIDTH = 800;
const MIN_HUB_HEIGHT = 520;
const RENDERER_FILE_URL_PREFIX = pathToFileURL(path.join(__dirname, 'renderer') + path.sep).href.toLowerCase();

/**
 * Complete 1:1 allowlist synchronized with `v2/crates/ghostnshell-ffi/src/host_runtime.rs` (`P0-4`).
 */
const ALLOWED_RPC_METHODS = new Set([
  'ai.chat',
  'ai.get_hub_state',
  'ai.list_models',
  'ai.select_model',
  'ai.set_api_key',
  'ai.set_key',
  'ai.sync_provider_usage',
  'ai.vision_ooda',
  'anim.get_visual_hooks',
  'anim.register_visual_hook',
  'budget.commit',
  'budget.execute_query',
  'budget.query_provider_usage',
  'budget.reserve',
  'budget.set_hard_cap',
  'budget.status',
  'catalog.apply_behavior_pack',
  'catalog.apply_character_card',
  'catalog.apply_generic_action',
  'catalog.apply_shell_recipe',
  'catalog.create_shell',
  'catalog.get_shell',
  'catalog.get_store',
  'catalog.import_pack',
  'catalog.list_packs',
  'catalog.list_shells',
  'catalog.remove_pack',
  'catalog.resolve_asset',
  'catalog.update_personality',
  'chat.clear_history',
  'chat.get_history',
  'checkpoint.resume',
  'checkpoint.save',
  'checkpoint.status',
  'engine.despawn_companion',
  'engine.get_snapshots',
  'engine.get_world_state',
  'engine.ping',
  'engine.resize',
  'engine.set_performance_mode',
  'engine.spawn_companion',
  'engine.spawn_item',
  'engine.status',
  'engine.tick',
  'genui.predownload',
  'genui.query',
  'lab.get_telemetry',
  'lab.log_error',
  'lab.studio.compile',
  'lab.toggle_bounding_boxes',
  'mcp.client_call',
  'mcp.configure_upstream',
  'mcp.get_upstreams',
  'mcp.inbound_call',
  'mcp.inbound_execute',
  'mcp.list_upstreams',
  'mcp.register_upstream',
  'mcp.remove_upstream',
  'onboarding.get_state',
  'onboarding.update',
  'settings.get',
  'settings.get_cascade',
  'settings.set',
  'settings.update',
  'settings.update_cascade',
  'store.compose_shell',
  'studio.build_prompt',
  'studio.compile',
  'studio.get_state',
  'studio.map_pose',
  'studio.preview_secondary_motion',
  'studio.reset',
  'studio.step1',
  'studio.step2',
  'studio.step3',
  'studio.step4',
  'swarm.add_custom_behavior',
  'swarm.add_custom_rule',
  'swarm.advance_couple_stage',
  'swarm.create_rule',
  'swarm.drop_item',
  'swarm.get_character_name',
  'swarm.get_state',
  'swarm.get_status',
  'swarm.set_character_name',
  'swarm.set_personality',
  'swarm.spawn_luffy_pair',
  'swarm.spawn_orbi_pair',
  'swarm.spawn_squad',
  'swarm.spawn_straw_hats',
  'swarm.spawn_vanguard',
  'swarm.substitute_macro',
  'swarm.trigger_bump',
  'swarm.trigger_duel',
  'swarm.trigger_group_behavior',
  'swarm.trigger_orbi_group',
  'swarm.trigger_playful_toss',
  'talk_bar.send',
  'theme.set',
  'ui.bubble_click',
  'ui.companion_control',
  'ui.multimodal',
  'ui.pointer_down',
  'ui.pointer_move',
  'ui.pointer_up',
  'ui.push_message',
]);

let bridge = null;
let hubWindow = null;
let overlayWindow = null;
let frameViewerWindow = null;
let systemTray = null;
let taskbarTracker = null;
let studioShellsRoot = null;
let isQuitting = false;
const sensoryConsent = {
  mic: false,
  screen: false,
};

function isTrustedAppWebContents(wc) {
  if (!wc) return false;
  return [hubWindow, overlayWindow, frameViewerWindow].some(
    (win) => win && !win.isDestroyed() && win.webContents === wc
  );
}

function isTrustedRendererUrl(rawUrl) {
  const u = String(rawUrl || '').toLowerCase();
  return u.startsWith(RENDERER_FILE_URL_PREFIX);
}

/**
 * Enforces strict main-frame + owned BrowserWindow + local renderer file:// origin on all IPC (`P0-7`).
 */
function assertTrustedIpcSender(event) {
  if (
    !event ||
    !event.sender ||
    !event.senderFrame ||
    event.senderFrame !== event.sender.mainFrame ||
    !isTrustedAppWebContents(event.sender) ||
    !isTrustedRendererUrl(event.senderFrame.url)
  ) {
    throw new Error('Unauthorized IPC sender');
  }
}

function isOverlayWindowActive() {
  return Boolean(overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible());
}

function currentWorkArea() {
  if (taskbarTracker && taskbarTracker.latestState && taskbarTracker.latestState.workArea) {
    return taskbarTracker.latestState.workArea;
  }
  const primary = screen.getPrimaryDisplay();
  return primary ? primary.workArea : { x: 0, y: 0, width: 1920, height: 1040 };
}

function broadcastOverlayStatus() {
  const active = isOverlayWindowActive();
  const payload = { active, overlayActive: active, visible: active, workArea: currentWorkArea() };
  if (hubWindow && !hubWindow.isDestroyed()) {
    hubWindow.webContents.send('ghost:overlay-status', payload);
  }
}

function showAndFocusHub(targetTab = null) {
  if (!hubWindow || hubWindow.isDestroyed()) {
    createHubWindow();
  } else {
    if (hubWindow.isMinimized()) hubWindow.restore();
    if (!hubWindow.isVisible()) hubWindow.show();
    hubWindow.focus();
  }
  if (targetTab && hubWindow && !hubWindow.isDestroyed()) {
    hubWindow.webContents.send('ghost:navigate-tab', targetTab);
  }
}

function loadV2AppIcon() {
  for (const cand of ['ghostshell.ico', 'ghostshell.png']) {
    const p = path.join(__dirname, 'assets', cand);
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (img && !img.isEmpty()) return img;
    }
  }
  return null;
}

function createHubWindow() {
  const cfg = getHubWindowConfig(process.platform);
  const appIcon = loadV2AppIcon();
  hubWindow = new BrowserWindow({
    ...cfg,
    icon: (appIcon && !appIcon.isEmpty()) ? appIcon : path.join(__dirname, 'assets', 'ghostshell.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  if (appIcon && !appIcon.isEmpty() && typeof hubWindow.setIcon === 'function') {
    hubWindow.setIcon(appIcon);
  }

  hubWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  hubWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  hubWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  const emitMaxState = () => {
    if (hubWindow && !hubWindow.isDestroyed()) {
      hubWindow.webContents.send('ghost:window-maximized', { maximized: hubWindow.isMaximized() });
    }
  };
  hubWindow.on('maximize', emitMaxState);
  hubWindow.on('unmaximize', emitMaxState);

  hubWindow.on('closed', () => {
    hubWindow = null;
    if (isQuitting && overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.close();
    }
  });
}

function createOverlayWindow() {
  const workArea = currentWorkArea();
  const cfg = getOverlayWindowConfig(workArea, process.platform);
  const appIcon = loadV2AppIcon();

  overlayWindow = new BrowserWindow({
    ...cfg,
    icon: (appIcon && !appIcon.isEmpty()) ? appIcon : path.join(__dirname, 'assets', 'ghostshell.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  overlayWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  overlayWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  if (cfg.alwaysOnTopLevel) {
    overlayWindow.setAlwaysOnTop(true, cfg.alwaysOnTopLevel);
  }
  applyOverlayClickThrough(overlayWindow, true, process.platform);
  overlayWindow.loadFile(path.join(__dirname, 'renderer', 'overlay.html'));
  overlayWindow.on('show', broadcastOverlayStatus);
  overlayWindow.on('hide', broadcastOverlayStatus);
  overlayWindow.on('closed', () => {
    overlayWindow = null;
    broadcastOverlayStatus();
  });
}

function openFrameViewerWindow(shellId = 'ghostshell') {
  const safeShellId = String(shellId || 'ghostshell').replace(/[^a-zA-Z0-9_-]/g, '') || 'ghostshell';
  if (frameViewerWindow && !frameViewerWindow.isDestroyed()) {
    frameViewerWindow.focus();
    frameViewerWindow.loadFile(path.join(__dirname, 'renderer', 'frame_viewer.html'), {
      query: { shell: safeShellId },
    });
    return { ok: true };
  }
  const appIcon = loadV2AppIcon();
  frameViewerWindow = new BrowserWindow({
    width: 980,
    height: 700,
    minWidth: 720,
    minHeight: 520,
    autoHideMenuBar: true,
    backgroundColor: '#070b14',
    title: 'GhostNShell 2.0 — 24fps Cinema Strip QA Inspector',
    icon: (appIcon && !appIcon.isEmpty()) ? appIcon : path.join(__dirname, 'assets', 'ghostshell.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  frameViewerWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  frameViewerWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });
  frameViewerWindow.loadFile(path.join(__dirname, 'renderer', 'frame_viewer.html'), {
    query: { shell: safeShellId },
  });
  frameViewerWindow.on('closed', () => {
    frameViewerWindow = null;
  });
  return { ok: true };
}

/**
 * Native 5-item System Tray using an inline RGBA PNG Data URL so no external `.ico` can fail.
 */
function createSystemTray() {
  if (systemTray || process.argv.includes('--no-tray') || process.env.GHOSTNSHELL_HEADLESS_TEST === '1') {
    return;
  }
  try {
    const icoPath = path.join(__dirname, 'assets', 'ghostshell.ico');
    let iconImg = fs.existsSync(icoPath) ? nativeImage.createFromPath(icoPath) : null;
    if (!iconImg || iconImg.isEmpty()) {
      iconImg = nativeImage.createFromDataURL(buildInlineTrayIconDataUrl(16));
    }
    systemTray = new Tray(iconImg);
    systemTray.setToolTip('GhostShell-OSS v2');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Show Dashboard',
        click: () => showAndFocusHub(),
      },
      {
        label: 'Deploy Swarm (Core Vanguard Trio)',
        click: async () => {
          if (!bridge) return;
          try {
            if (!overlayWindow || overlayWindow.isDestroyed()) {
              createOverlayWindow();
            } else if (!overlayWindow.isVisible()) {
              overlayWindow.showInactive();
            }
            for (const sid of ['ghostshell', 'kaori', 'aria']) {
              await bridge.call('engine.spawn_companion', { shell_id: sid }).catch(() => {});
            }
            broadcastOverlayStatus();
          } catch (_) {}
        },
      },
      {
        label: 'Recall All Companions',
        click: async () => {
          if (!bridge) return;
          try {
            const snap = await bridge.call('engine.get_snapshots', {});
            for (const c of snap?.companions || []) {
              await bridge.call('engine.despawn_companion', { companion_id: c.id }).catch(() => {});
            }
            broadcastOverlayStatus();
          } catch (_) {}
        },
      },
      {
        label: 'Open Settings',
        click: () => showAndFocusHub('settings'),
      },
      {
        label: 'Quit GhostNShell',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);

    systemTray.setContextMenu(contextMenu);
    systemTray.on('click', () => showAndFocusHub());
  } catch (_) {
    systemTray = null;
  }
}

function currentDisplayInfo() {
  const primary = screen.getPrimaryDisplay();
  const bounds = primary?.bounds || { x: 0, y: 0, width: 1920, height: 1080 };
  const workArea = currentWorkArea();
  const edge = taskbarTracker?.latestState?.edge ?? null;
  return {
    bounds,
    workArea,
    scaleFactor: primary?.scaleFactor || 1,
    edge,
    platform: process.platform,
  };
}

function computeThumbnailRegionHash(bitmapBuf, width, height) {
  return computePerceptualRegionHash(bitmapBuf, width, height, {
    pixelFormat: 'bgra',
    displayInfo: currentDisplayInfo(),
  });
}

function registerIpcHandlers() {
  ipcMain.handle('ghost:rpc', async (event, method, params) => {
    assertTrustedIpcSender(event);
    if (!ALLOWED_RPC_METHODS.has(method)) {
      throw new Error(`Disallowed RPC method: ${method}`);
    }
    if (!bridge) {
      throw new Error('Native Rust host_bridge is not initialized');
    }
    const rpcParams = { ...(params || {}) };
    if (method === 'ui.multimodal') {
      if (rpcParams.mic_active !== undefined) {
        sensoryConsent.mic = Boolean(rpcParams.mic_active);
      }
      if (rpcParams.screen_sharing !== undefined || rpcParams.vision_active !== undefined) {
        sensoryConsent.screen = Boolean(rpcParams.screen_sharing ?? rpcParams.vision_active);
      }
    }
    if (method === 'onboarding.get_state' && rpcParams.available_disk_bytes === undefined) {
      rpcParams.available_disk_bytes = getAvailableDiskBytes();
    }
    return bridge.call(method, rpcParams);
  });

  ipcMain.handle('ghost:set-sensory-consent', async (event, next = {}) => {
    assertTrustedIpcSender(event);
    if (next && typeof next === 'object') {
      if (next.mic !== undefined) sensoryConsent.mic = Boolean(next.mic);
      if (next.screen !== undefined) sensoryConsent.screen = Boolean(next.screen);
    }
    return { ...sensoryConsent };
  });

  ipcMain.handle('ghost:hal-info', async (event) => {
    assertTrustedIpcSender(event);
    const active = isOverlayWindowActive();
    const dispInfo = currentDisplayInfo();
    return {
      ...getHalDiagnostics(),
      workArea: dispInfo.workArea,
      displayBounds: dispInfo.bounds,
      scaleFactor: dispInfo.scaleFactor,
      clockMaskRect: computeTaskbarClockMaskRect(dispInfo),
      active,
      overlayActive: active,
      visible: active,
      taskbarState: taskbarTracker ? taskbarTracker.latestState : null,
    };
  });

  ipcMain.handle('ghost:overlay-state', async (event) => {
    assertTrustedIpcSender(event);
    const active = isOverlayWindowActive();
    return {
      active,
      overlayActive: active,
      visible: active,
      workArea: currentWorkArea(),
    };
  });

  ipcMain.handle('ghost:get-work-area', async (event) => {
    assertTrustedIpcSender(event);
    return currentWorkArea();
  });

  ipcMain.handle('ghost:os-telemetry', async (event) => {
    assertTrustedIpcSender(event);
    return sampleOsTelemetry();
  });

  ipcMain.handle('ghost:resolve-assets', async (event, shellIds) => {
    assertTrustedIpcSender(event);
    const list = Array.isArray(shellIds) ? shellIds : [];
    const extraRoots = studioShellsRoot ? [studioShellsRoot] : [];
    return {
      shells: list.length > 0 ? resolveAllShellBundles(list, extraRoots) : {},
      eat_popcorn: resolveRecipeBundle('eat_popcorn'),
    };
  });

  ipcMain.handle('ghost:resolve-shell', async (event, shellId) => {
    assertTrustedIpcSender(event);
    const extraRoots = studioShellsRoot ? [studioShellsRoot] : [];
    return resolveShellSpriteBundle(shellId, extraRoots);
  });

  ipcMain.handle('ghost:list-shell-modules', async (event) => {
    assertTrustedIpcSender(event);
    return listShellModules();
  });

  ipcMain.handle('ghost:install-shell-module', async (event, slug) => {
    assertTrustedIpcSender(event);
    return installShellModule(slug);
  });

  ipcMain.handle('ghost:uninstall-shell-module', async (event, slug) => {
    assertTrustedIpcSender(event);
    return uninstallShellModule(slug);
  });

  ipcMain.handle('ghost:capture-screenshot', async (event, opts = {}) => {
    assertTrustedIpcSender(event);
    if (!sensoryConsent.screen && !opts?.userInitiated) {
      return { ok: false, error: 'Screen capture requires explicit user consent' };
    }
    const thumbW = Math.max(320, Math.min(1920, Number(opts.width || 1280)));
    const thumbH = Math.max(180, Math.min(1080, Number(opts.height || 720)));
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: thumbW, height: thumbH },
    });
    const src = sources[0];
    if (!src || !src.thumbnail) {
      return { ok: false, error: 'No desktop screen source available' };
    }
    const dispInfo = currentDisplayInfo();
    const clockMaskRect = computeTaskbarClockMaskRect(dispInfo);
    const size = src.thumbnail.getSize();
    const jpegBuf = src.thumbnail.toJPEG(78);
    const bitmapBuf = src.thumbnail.toBitmap();
    const regionsHash = computePerceptualRegionHash(bitmapBuf, size.width, size.height, {
      pixelFormat: 'bgra',
      maskRect: clockMaskRect,
    });
    let activeWindowTitle = '';
    let openWindowTitles = [];
    try {
      const winSources = await desktopCapturer.getSources({
        types: ['window'],
        thumbnailSize: { width: 1, height: 1 },
      });
      openWindowTitles = (winSources || [])
        .map((w) => String(w?.name || '').trim())
        .filter((n) => n && !n.includes('GhostNShell 2.0') && n !== 'Program Manager');
      activeWindowTitle = openWindowTitles[0] || '';
    } catch (_) {}

    const b64 = jpegBuf.toString('base64');
    return {
      ok: true,
      sourceId: src.id,
      sourceName: src.name,
      width: size.width,
      height: size.height,
      byteSize: jpegBuf.length,
      bytes_len: jpegBuf.length,
      base64Jpeg: b64,
      base64_jpeg: b64,
      dataUrl: `data:image/jpeg;base64,${b64}`,
      regionsHash,
      perceptual_hash: regionsHash,
      clockMaskRect,
      activeWindowTitle,
      openWindowTitles: openWindowTitles.slice(0, 6),
      workspaceContext: activeWindowTitle
        ? `Foreground window: "${activeWindowTitle}"${openWindowTitles.length > 1 ? ` (also open: ${openWindowTitles.slice(1, 4).join(', ')})` : ''}`
        : `Display ${size.width}x${size.height}`,
    };
  });

  ipcMain.handle('ghost:transcribe-audio', async (event, payload = {}) => {
    assertTrustedIpcSender(event);
    return transcribeAudioBuffer({
      ...(payload || {}),
      bridge,
    });
  });

  ipcMain.handle('ghost:studio-upload-compile', async (event, payload) => {
    assertTrustedIpcSender(event);
    return compileStudioUploadBundle(payload || {}, studioShellsRoot);
  });

  ipcMain.handle('ghost:set-click-through', async (event, ignoreMouse) => {
    assertTrustedIpcSender(event);
    return applyOverlayClickThrough(overlayWindow, Boolean(ignoreMouse), process.platform);
  });

  ipcMain.handle('ghost:toggle-overlay', async (event, visible) => {
    assertTrustedIpcSender(event);
    if (!overlayWindow || overlayWindow.isDestroyed()) {
      createOverlayWindow();
      broadcastOverlayStatus();
      return { active: true, overlayActive: true, visible: true };
    }
    const targetVisible = typeof visible === 'boolean' ? visible : !overlayWindow.isVisible();
    if (targetVisible) {
      overlayWindow.showInactive();
    } else {
      overlayWindow.hide();
    }
    broadcastOverlayStatus();
    const vis = overlayWindow.isVisible();
    return { active: vis, overlayActive: vis, visible: vis };
  });

  ipcMain.handle('ghost:focus-hub', async (event, targetTab) => {
    assertTrustedIpcSender(event);
    showAndFocusHub(targetTab);
    return { ok: true };
  });

  ipcMain.handle('ghost:get-window-bounds', async (event) => {
    assertTrustedIpcSender(event);
    if (!hubWindow || hubWindow.isDestroyed()) {
      return { x: 80, y: 60, width: 1360, height: 900 };
    }
    return hubWindow.getBounds();
  });

  ipcMain.handle('ghost:set-window-bounds', async (event, next = {}) => {
    assertTrustedIpcSender(event);
    if (!hubWindow || hubWindow.isDestroyed() || hubWindow.isMaximized()) {
      return hubWindow && !hubWindow.isDestroyed() ? hubWindow.getBounds() : { x: 80, y: 60, width: 1360, height: 900 };
    }
    const cur = hubWindow.getBounds();
    const clamped = {
      x: Number.isFinite(Number(next.x)) ? Math.round(Number(next.x)) : cur.x,
      y: Number.isFinite(Number(next.y)) ? Math.round(Number(next.y)) : cur.y,
      width: Math.max(MIN_HUB_WIDTH, Math.round(Number(next.width || cur.width))),
      height: Math.max(MIN_HUB_HEIGHT, Math.round(Number(next.height || cur.height))),
    };
    hubWindow.setBounds(clamped);
    return hubWindow.getBounds();
  });

  ipcMain.handle('ghost:window-minimize', async (event) => {
    assertTrustedIpcSender(event);
    if (hubWindow && !hubWindow.isDestroyed()) hubWindow.minimize();
    return { ok: true };
  });

  ipcMain.handle('ghost:window-maximize', async (event) => {
    assertTrustedIpcSender(event);
    if (!hubWindow || hubWindow.isDestroyed()) return { maximized: false };
    if (hubWindow.isMaximized()) {
      hubWindow.unmaximize();
    } else {
      hubWindow.maximize();
    }
    return { maximized: hubWindow.isMaximized() };
  });

  ipcMain.handle('ghost:window-is-maximized', async (event) => {
    assertTrustedIpcSender(event);
    return { maximized: Boolean(hubWindow && !hubWindow.isDestroyed() && hubWindow.isMaximized()) };
  });

  ipcMain.handle('ghost:window-close', async (event) => {
    assertTrustedIpcSender(event);
    if (systemTray && hubWindow && !hubWindow.isDestroyed()) {
      hubWindow.hide();
      return { hiddenToTray: true };
    }
    isQuitting = true;
    if (hubWindow && !hubWindow.isDestroyed()) hubWindow.close();
    return { closed: true };
  });

  ipcMain.handle('ghost:open-frame-viewer', async (event, shellId) => {
    assertTrustedIpcSender(event);
    return openFrameViewerWindow(shellId);
  });
}

function configureDisplayMediaHandler() {
  try {
    if (session && session.defaultSession) {
      const checkMediaAllowed = (webContents, permission, requestingOrigin) => {
        if (!isTrustedAppWebContents(webContents)) return false;
        if (requestingOrigin && !isTrustedRendererUrl(requestingOrigin)) return false;
        if (permission === 'audioCapture' || permission === 'media') {
          return Boolean(sensoryConsent.mic);
        }
        if (permission === 'display-capture') {
          return Boolean(sensoryConsent.screen);
        }
        return false;
      };

      if (typeof session.defaultSession.setPermissionCheckHandler === 'function') {
        session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
          return checkMediaAllowed(webContents, permission, requestingOrigin);
        });
      }
      if (typeof session.defaultSession.setPermissionRequestHandler === 'function') {
        session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
          const origin = details?.requestingUrl || webContents?.getURL?.() || '';
          callback(checkMediaAllowed(webContents, permission, origin));
        });
      }
      if (typeof session.defaultSession.setDisplayMediaRequestHandler === 'function') {
        session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
          try {
            const frame = request?.frame;
            if (!frame || !isTrustedRendererUrl(frame.url) || !sensoryConsent.screen) {
              callback({});
              return;
            }
            const sources = await desktopCapturer.getSources({ types: ['screen'] });
            if (sources && sources.length > 0) {
              callback({ video: sources[0] });
            } else {
              callback({});
            }
          } catch (_) {
            callback({});
          }
        });
      }
    }
  } catch (_) {}
}

app.whenReady().then(async () => {
  configureDisplayMediaHandler();
  const primary = screen.getPrimaryDisplay();
  const workArea = primary ? primary.workArea : { x: 0, y: 0, width: 1920, height: 1040 };
  const userDataDir = app.getPath('userData');
  const settingsPath = process.env.GHOSTSHELL_SETTINGS_PATH || path.join(userDataDir, 'settings_cascade_v2.json');
  studioShellsRoot = path.join(userDataDir, 'studio_shells');
  registerStudioCharacterRoot(studioShellsRoot);
  registerStudioCharacterRoot(INSTALLED_PACKS_DIR);

  if (session && session.defaultSession) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: file: https:; font-src 'self' data:; connect-src 'self' ws: http://127.0.0.1:* http://localhost:* https:; media-src 'self' file: data:;"
          ]
        }
      });
    });
  }

  bridge = new HostBridgeProcess({
    width: workArea.width,
    height: workArea.height,
    httpPort: 17420,
    dataDir: userDataDir,
    settingsPath,
  });
  bridge.start();

  await bridge.call('onboarding.get_state', {
    available_disk_bytes: getAvailableDiskBytes(userDataDir),
  });

  registerIpcHandlers();
  createHubWindow();
  createOverlayWindow();
  createSystemTray();

  taskbarTracker = new Win32TaskbarTracker();
  taskbarTracker.on('floorChanged', async (tb) => {
    if (!bridge) return;
    try {
      await bridge.call('engine.resize', {
        width: tb.workArea.width,
        height: tb.workArea.height,
      });
      if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.setBounds(tb.workArea);
        overlayWindow.webContents.send('ghost:taskbar-floor', tb);
      }
      if (hubWindow && !hubWindow.isDestroyed()) {
        hubWindow.webContents.send('ghost:taskbar-floor', tb);
      }
    } catch (_) {}
  });
  taskbarTracker.start({
    bounds: primary?.bounds,
    scaleFactor: primary?.scaleFactor || 1,
    width: primary?.bounds?.width || 1920,
    height: primary?.bounds?.height || 1080,
    workArea,
  });

  if (process.argv.includes('--headless-smoke')) {
    setTimeout(async () => {
      try {
        const st = await bridge.call('engine.status', {});
        console.log('[SMOKE_OK]', JSON.stringify(st));
        isQuitting = true;
        app.quit();
      } catch (err) {
        console.error('[SMOKE_ERR]', err);
        process.exit(1);
      }
    }, 1500);
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  if (taskbarTracker) {
    taskbarTracker.stop();
    taskbarTracker = null;
  }
  if (bridge) {
    bridge.stop();
    bridge = null;
  }
});

app.on('window-all-closed', () => {
  if (!systemTray || isQuitting) {
    app.quit();
  }
});

app.on('activate', () => {
  showAndFocusHub();
});

module.exports = {
  ALLOWED_RPC_METHODS,
};
