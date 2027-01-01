const path = require('path');
// ShellLoom and the renderer share this resource root in source and portable builds.
const desktopDir = __dirname;
// Node-based host tests resolve the same Electron dependency as the renderer.
// In the packaged application Electron provides the module itself.
const electron = process.versions.electron ? require('electron')
  : require('node:module').createRequire(path.join(desktopDir, 'package.json'))('electron');
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, desktopCapturer, session } = electron;
const { desktopWindows, motionBounds } = require('./host/window_geometry');
const roster = require('./renderer/js/shell_roster.js');
const ShellGrowth = require('./renderer/js/shell_growth.js');
const { ShellSizes } = require('./renderer/js/shell_sizes.js');
const mediaAccess = require('./host/media_permissions').mediaPermissions(electron);
const fs = require('fs');
const { spawn, execFile } = require('child_process');
const { PermissionGate } = require('./renderer/js/sensory/permission_gate.js');
const { computeVirtualDesktopTopology } = require('./renderer/js/physics/display_topology.js');

if (app) {
  if (typeof app.setName === 'function') {
    app.setName('GhostShell-OSS');
  }
  if (process.platform === 'win32' && typeof app.setAppUserModelId === 'function') {
    app.setAppUserModelId('com.ghostshell.oss.desktop');
  }
}

let mainWindow = null;
// Keep the latest window for legacy capture and integration utilities.
let overlayWindow = null;
const { DisplayPanels } = require('./host/display_panels');
const displays = new DisplayPanels(screen);
const windowPlay = new (require('./host/window_play').WindowPlay)();
let tray = null;
let trayPanel = null;
let trayCrew = null;
let deployedShells = new Set();
const keyActivity = require('./host/typing_activity.js').typingActivity(active => {
  displays.broadcast({ type: 'typing-activity', active });
});
const isTestRun = process.argv.includes('--test-run');
const isSingleShotUtility = isTestRun ||
  process.argv.includes('--capture-snapshot') ||
  process.argv.includes('--capture-overlay');
let gotSingleInstanceLock = true;
if (app && !isSingleShotUtility && typeof app.requestSingleInstanceLock === 'function') {
  gotSingleInstanceLock = app.requestSingleInstanceLock();
  if (!gotSingleInstanceLock) {
    app.quit();
  } else {
    app.on('second-instance', (_event, argv) => {
      showAndFocusDashboard();
      deployFromCommandLine(argv);
    });
  }
}
const settingsPath = process.env.GHOSTSHELL_SETTINGS_PATH || (app ? path.join(app.getPath('userData'), 'desktop_settings.json') : path.join(desktopDir, 'desktop_settings.json'));

const { classics, installClassic } = require('./shelldex_classics');
const { ShellDex, mergeCatalog, cardMetadata, downloadStats, previewAction, install: installPack } = require('./shelldex_registry');
const shellDex = new ShellDex(path.dirname(settingsPath));
const delivery = require('../../shared/shelldex/downloads');
// The signed application bundle is read-only. Source checkouts retain their
// existing local pack paths for Atelier and production review.
// The local Mac launcher is packaged Electron but loads this file from a
// checkout. Only a self-contained app owns a separate portable library.
const portableDesktop = app?.isPackaged && (!app.getAppPath ||
  path.relative(app.getAppPath(), path.resolve(desktopDir, '../..')) === '');
const installedRoot = portableDesktop ? path.join(app.getPath('userData'), 'packs')
  : path.join(desktopDir, '..', '..', 'packs', 'installed');

// Both packaged launchers show the same catalog. Their pack directories
// and settings remain independent. Source tools can still inspect all art.
const productionLibrary = portableDesktop || (app?.isPackaged &&
  ['GhostShell', 'GhostShell-Dev'].includes(path.basename(process.execPath)));
const starterAssets = new Set(roster.firstRelease
  .filter(row => row.bundled || (row.profile === 'classic' && !row.modular))
  .map(row => row.assetDir || row.id.replace(/_shimeji$/, '')));

// These offline starters share their saved ID with an optional HD download.
const bundledEditions = new Map(require('../../shared/shelldex/registry.json').shells
  .filter(row => roster.editionForPack(row.slug)?.bundled)
  .map(row => [row.slug, row]));

function bundledDirectory(slug) {
  return path.join(desktopDir, '..', '..', 'assets', 'characters', slug);
}

function alreadyInstalled(slug, available) {
  if (!bundledEditions.has(slug)) return available.has(slug);
  return fs.existsSync(shellDexDirectory(slug, false));
}

function installedStarter(id) {
  const entry = roster.firstRelease.find(row => row.id === id);
  if (entry?.profile === 'classic' && !entry.modular) {
    const assets = path.join(desktopDir, '..', '..', 'assets', 'characters', entry.assetDir);
    return ['idle', 'walk', 'run'].every(action => fs.existsSync(path.join(assets, action + '.gif')));
  }
  const slug = id.replace(/_shimeji$/, '');
  const installed = path.join(installedRoot, slug);
  // Use the same precedence as the module picker on a fresh profile.
  const pack = entry && !fs.existsSync(installed)
    ? path.join(desktopDir, '..', '..', 'packs', 'local_imported', slug) : installed;
  if (bundledEditions.has(slug) && !fs.existsSync(pack)) {
    return roster.releaseMember({ id, packSource: 'bundled', capabilities: inspectPackCapabilities(bundledDirectory(slug)) });
  }
  if (entry?.modular) {
    return ['installed', 'local_imported'].some(folder => {
      const dir = path.join(folder === 'installed' ? installedRoot : path.join(desktopDir, '..', '..', 'packs', folder), entry.assetDir);
      return ['manifest.json', 'idle.gif', 'walk.gif', 'run.gif'].every(file => fs.existsSync(path.join(dir, file)));
    });
  }
  if (roster.releaseIds.includes(id)) {
    const { readPackManifest, readPackClips, readPackMotion } = require('./pack_clips.js');
    const manifest = readPackManifest(pack);
    const clips = readPackClips(pack, manifest);
    const motion = entry.requireWebp ? readPackMotion(pack, manifest, clips) : null;
    return roster.releaseMember({ id, capabilities: { clips, motion } });
  }
  return fs.existsSync(path.join(pack, 'manifest.json')) && fs.existsSync(path.join(pack, 'idle.gif'));
}

const DEFAULT_SETTINGS = {
  active_shell_id: roster.releaseIds.find(installedStarter) || 'ghostshell_shimeji',
  theme: 'CATPPUCCIN_DUSK',
  evolution_enabled: true,
  scale: 0.50,
  fps: 24,
  governor_profile: 'CLEAN',
  gravity: 1.5,
  bounce_factor: 0.5,
  friction: 0.92,
  speech_bubble_enabled: true,
  chat_display_mode: 'show chat notification bubble',
  bubble_style: 'COMPACT_BADGE',
  hide_chat_bubble: false,
  hover_modal_enabled: true,
  do_not_disturb: false,
  shell_ui_rig_v2_migrated: true,
  chill_auto_mode: false,
  sound_effects: true,
  vision_simulation_enabled: true,
  lighting_enabled: true,
  shell_lighting_overrides: {},
  wall_climb_enabled: true,
  window_sensing_enabled: true,
  auto_window_visits: true,
  physical_engine: true,
  physical_behavior: 'character',
  window_exploration: 'balanced',
  visual_comments: 'passive',
  social_encounters: 'natural',
  allow_window_nudges: false,
  ceiling_walk_enabled: true,
  auto_item_spawns_enabled: true,
  item_spawn_interval_sec: 3600,
  sensory_permissions_config: null,
  governor_config: null
};

const { CompanionRuntime } = require('./companion_runtime.cjs');
const runtime = new CompanionRuntime();
let cachedSettings = null;
try {
  cachedSettings = runtime.call('runtime.profile.open', {
    path: settingsPath, desktop: true, defaults: DEFAULT_SETTINGS,
    initial: { swarm_mode_enabled: Object.values(roster.starters).every(installedStarter) }
  });
} catch (error) {
  // A damaged save is read-only. Keep usable defaults and never overwrite its bytes.
  console.error('Could not open the GhostShell profile:', error.message);
  cachedSettings = { ...DEFAULT_SETTINGS, window_sensing_enabled: false };
}

function loadSettings() {
  // A missing upgrade may be installed later. Resolve the visible selection
  // without writing an archive fallback back into the saved profile.
  return roster.readSettings(storedSettings(), installedStarter);
}

function storedSettings() { return { ...cachedSettings }; }

const mainPermissionGate = new PermissionGate();
try {
  const bootSettings = loadSettings();
  if (bootSettings && bootSettings.sensory_permissions_config) {
    mainPermissionGate.hydrate(bootSettings.sensory_permissions_config);
  }
} catch (_) {}

const THEME_WINDOW_BG = {
  GOOGLE_LIGHT: '#EFF3FA',
  GOOGLE_DARK: '#151D31',
  NEON: '#13182D',
  CATPPUCCIN: '#1E1E2E',
  DARK_GLASS: '#131F37',
  PORCELAIN: '#F8F9FB',
  CATPPUCCIN_DUSK: '#161620'
};

function getWindowBackgroundColor(theme) {
  return THEME_WINDOW_BG[theme] || THEME_WINDOW_BG[DEFAULT_SETTINGS.theme];
}

function saveSettings(newSettings) {
  try {
    const cur = storedSettings();
    const merged = runtime.call('runtime.profile.patch', newSettings);
    cachedSettings = merged;
    if (!merged.allow_window_nudges || merged.window_sensing_enabled===false) windowPlay.reset();
    if (cur.window_sensing_enabled !== merged.window_sensing_enabled) resetWindowTracking();
    if (process.platform === 'darwin' && newSettings && newSettings.theme && mainWindow && !mainWindow.isDestroyed() && typeof mainWindow.setBackgroundColor === 'function') {
      mainWindow.setBackgroundColor(getWindowBackgroundColor(merged.theme));
    }
    return { success: true };
  } catch (err) {
    console.error('Error saving desktop_settings.json:', err);
    return { success: false, error: err.message };
  }
}

function loadAppIcon() {
  const candidates = process.platform === 'darwin'
    ? ['ghostshell.png', 'ghostshell.ico']
    : ['ghostshell.ico', 'ghostshell.png'];
  for (const cand of candidates) {
    const p = path.join(desktopDir, 'assets', cand);
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (img && !img.isEmpty()) return img;
    }
  }
  return null;
}

const trayIconCache = { empty: null, deployed: null };

function loadTrayIcon(isDeployed = false) {
  const key = isDeployed ? 'deployed' : 'empty';
  if (trayIconCache[key] && !trayIconCache[key].isEmpty()) {
    return trayIconCache[key];
  }
  const stem = isDeployed ? 'tray-deployed' : 'tray-empty';
  const p1x = path.join(desktopDir, 'assets', `${stem}.png`);
  const p2x = path.join(desktopDir, 'assets', `${stem}@2x.png`);
  if (process.platform === 'darwin' && (fs.existsSync(p1x) || fs.existsSync(p2x))) {
    try {
      const trayImg = nativeImage.createEmpty();
      if (fs.existsSync(p1x)) {
        trayImg.addRepresentation({
          scaleFactor: 1.0,
          width: 18,
          height: 18,
          buffer: fs.readFileSync(p1x)
        });
      }
      if (fs.existsSync(p2x)) {
        trayImg.addRepresentation({
          scaleFactor: 2.0,
          width: 36,
          height: 36,
          buffer: fs.readFileSync(p2x)
        });
      }
      if (!trayImg.isEmpty()) {
        if (typeof trayImg.setTemplateImage === 'function') {
          trayImg.setTemplateImage(true);
        }
        trayIconCache[key] = trayImg;
        return trayImg;
      }
    } catch (_) {}
  }

  let baseIcon = loadAppIcon();
  if (!baseIcon || baseIcon.isEmpty()) {
    baseIcon = nativeImage.createFromBuffer(Buffer.alloc(16 * 16 * 4, 128), { width: 16, height: 16 });
  }
  trayIconCache[key] = baseIcon;
  return baseIcon;
}

function updateTrayIcon() {
  if (!tray || (typeof tray.isDestroyed === 'function' && tray.isDestroyed())) return;
  try {
    const isDeployed = deployedShells.size > 0;
    tray.setImage(loadTrayIcon(isDeployed));
    trayCrew?.membershipChanged();
  } catch (err) {
    console.warn('[GhostShell Electron] Could not update tray icon:', err);
  }
}

function createMainWindow(forEvolution = false) {
  const primaryDisplay = screen.getPrimaryDisplay();
  const wa = primaryDisplay.workArea || { x: 0, y: 0, width: 1920, height: 1080 };
  const screenW = wa.width;
  const screenH = wa.height;

  const initialSettings = loadSettings();
  const winW = Math.max(800, Math.min(screenW, initialSettings.window_width || 1180));
  const winH = Math.max(520, Math.min(screenH, initialSettings.window_height || 780));
  const appIcon = loadAppIcon();
  const icoPath = path.join(desktopDir, 'assets', 'ghostshell.ico');
  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    title: 'GhostShell',
    width: winW,
    height: winH,
    minWidth: 800,
    minHeight: 520,
    x: wa.x + Math.round((screenW - winW) / 2),
    y: wa.y + Math.round((screenH - winH) / 2),
    frame: false,
    transparent: !isMac,
    roundedCorners: true,
    hasShadow: true,
    resizable: true,
    backgroundColor: isMac ? getWindowBackgroundColor(initialSettings.theme) : '#00000000',
    webPreferences: {
      preload: path.join(desktopDir, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    },
    icon: (appIcon && !appIcon.isEmpty()) ? appIcon : icoPath
  });

  if (appIcon && !appIcon.isEmpty() && typeof mainWindow.setIcon === 'function') {
    mainWindow.setIcon(appIcon);
  }

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Renderer Log] ${message} (${sourceId}:${line})`);
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  mainWindow.loadFile(path.join(desktopDir, 'renderer', 'index.html'));
  mainWindow.webContents.on('did-start-loading', () => { growthReady = false; });

  let resizeDebounceTimer = null;
  mainWindow.on('resize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isMaximized()) {
      clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMaximized()) {
          const [w, h] = mainWindow.getSize();
          saveSettings({ window_width: w, window_height: h });
        }
      }, 500);
    }
  });

  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard-message', {
        type: 'window-maximized',
        isMaximized: true
      });
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard-message', {
        type: 'window-maximized',
        isMaximized: false
      });
    }
  });

  mainWindow.once('ready-to-show', () => {
    const iconOnShow = loadAppIcon();
    if (iconOnShow && !iconOnShow.isEmpty() && typeof mainWindow.setIcon === 'function') {
      mainWindow.setIcon(iconOnShow);
    }
    mainWindow.show();
    if (forEvolution) return;

    const captureArgIdx = process.argv.indexOf('--capture-snapshot');
    if (captureArgIdx !== -1 && process.argv[captureArgIdx + 1]) {
      const outPath = process.argv[captureArgIdx + 1];
      const tabArgIdx = process.argv.indexOf('--switch-tab');
      const targetTab = tabArgIdx !== -1 ? process.argv[tabArgIdx + 1] : null;
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : null;

      setTimeout(async () => {
        try {
          if (targetTheme) {
            await mainWindow.webContents.executeJavaScript(`window.ghostShellApp.setTheme('${targetTheme}')`);
            await new Promise(resolve => setTimeout(resolve, 350));
          }
          if (targetTab) {
            await mainWindow.webContents.executeJavaScript(`window.ghostShellApp.switchTab('${targetTab}')`);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--open-dossier')) {
            await mainWindow.webContents.executeJavaScript(`
              const card = document.querySelector('.pastel-shell-card');
              if (card) card.click();
            `);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--open-context-menu')) {
            await mainWindow.webContents.executeJavaScript(`
              const card = document.querySelector('.pastel-shell-card');
              if (card) {
                const rect = card.getBoundingClientRect();
                window.ghostShellApp.contextMenu.show(rect.left + 20, rect.top + 20, window.ghostShellApp.getCurrentShell());
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--open-state-dropdown')) {
            await mainWindow.webContents.executeJavaScript(`
              const pill = document.getElementById('stageStatePill');
              if (pill) pill.click();
            `);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--open-model-dropdown')) {
            await mainWindow.webContents.executeJavaScript(`
              const btn = document.getElementById('btnModelSelector');
              if (btn) btn.click();
            `);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--open-plus-menu')) {
            await mainWindow.webContents.executeJavaScript(`
              const btn = document.getElementById('btnChatPlus');
              if (btn) btn.click();
            `);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--scroll-down')) {
            await mainWindow.webContents.executeJavaScript(`
              const main = document.getElementById('viewportStack');
              if (main) main.scrollTop = 450;
            `);
            await new Promise(resolve => setTimeout(resolve, 400));
          }
          if (process.argv.includes('--set-stage-state')) {
            const stIdx = process.argv.indexOf('--set-stage-state');
            const stName = process.argv[stIdx + 1] || 'fall';
            await mainWindow.webContents.executeJavaScript(`
              if (window.ghostShellApp && window.ghostShellApp.stage) {
                window.ghostShellApp.stage.setState('${stName}');
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 500));
          }
          if (process.argv.includes('--select-labs-qa-action')) {
            const qaIdx = process.argv.indexOf('--select-labs-qa-action');
            const qaId = process.argv[qaIdx + 1] || 'climb_left_wall';
            await mainWindow.webContents.executeJavaScript(`
              if (window.ghostShellApp && window.ghostShellApp.labs && typeof window.ghostShellApp.labs.runQaBehavior === 'function') {
                window.ghostShellApp.labs.runQaBehavior('${qaId}', { hold: true, scrollIntoView: true });
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 650));
          }
          const img = await mainWindow.webContents.capturePage();
          fs.writeFileSync(outPath, img.toPNG());
          console.log(`[GhostShell Electron] Captured snapshot: ${outPath}`);
        } catch (err) {
          console.error('Error capturing snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1200);
    } else if (process.argv.includes('--capture-overlay')) {
      const overlayIdx = process.argv.indexOf('--capture-overlay');
      const outPath = process.argv[overlayIdx + 1];
      deployedShells.add('luffy_shimeji');
      deployedShells.add('zoro_shimeji');
      // Create overlay, capture it
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                const comp = window.ghostShellOverlay.companionManager.deployCompanion('luffy_shimeji', { x: 300, y: 450 });
                window.ghostShellOverlay.companionManager.deployCompanion('zoro_shimeji', { x: 500, y: 450 });
                if (${process.argv.includes('--show-dock')}) {
                  if (window.ghostShellOverlay.actionDock) {
                    window.ghostShellOverlay.showActionDock();
                    if (${process.argv.includes('--expand-dock')}) {
                      window.ghostShellOverlay.actionDock.isExpanded = true;
                      window.ghostShellOverlay.actionDock.render();
                    }
                    window.ghostShellOverlay.updateAttachedUI(300, 550);
                  }
                } else if (${process.argv.includes('--show-bubble')}) {
                  const bubbleTxt = ${process.argv.includes('--meat-quote')} ? "MEAT! So delicious! Shishishi! 🍖" : "I'm gonna be King of the Pirates! 🍖";
                  window.ghostShellOverlay.dispatchDialogue(bubbleTxt, false, { author: 'Luffy' });
                } else if (${process.argv.includes('--show-drag-target')}) {
                  window.ghostShellOverlay.showDragCloseTarget();
                } else {
                  if (comp && window.ghostShellOverlay.contextMenu) {
                    window.ghostShellOverlay.contextMenu.show(420, 320, comp);
                  }
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 800));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured overlay snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing overlay snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1500);
    } else if (process.argv.includes('--capture-vesper-overlay')) {
      const vIdx = process.argv.indexOf('--capture-vesper-overlay');
      const outPath = process.argv[vIdx + 1];
      deployedShells.add('vesper_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                const comp = window.ghostShellOverlay.companionManager.deployCompanion('vesper_shimeji', { x: 450, y: 700 });
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.show("The constellations are aligned—let's weave some starlight magic! 🌙✨", false, { author: 'Vesper' });
                  window.ghostShellOverlay.speechBubble.updatePosition(450 + 60, 700);
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 800));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured Vesper overlay snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing Vesper overlay snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1500);
    } else if (process.argv.includes('--capture-speech-bubble')) {
      const bubbleIdx = process.argv.indexOf('--capture-speech-bubble');
      const outPath = process.argv[bubbleIdx + 1];
      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                const comp = window.ghostShellOverlay.companionManager.deployCompanion('luffy_shimeji', { x: 500, y: 700 });
                if (comp && comp.physics) {
                  comp.physics.x = 500;
                  comp.physics.y = 700;
                  comp.physics.vy = 0;
                  comp.physics.isSkyDropping = false;
                  comp.physics.isAirborne = false;
                  comp.physics.setState('stand');
                  comp.physics.isPinned = true;
                  comp.physics._emitTick();
                }
                window.ghostShellOverlay.setChatDisplayMode('show chat message');
                window.ghostShellOverlay.updateAttachedUI(500, 700);
                const bubbleText = "MEAT! So delicious! Shishishi! 🍖";
                window.ghostShellOverlay.dispatchDialogue(bubbleText, false, { author: 'Luffy', force: true }, 'luffy_shimeji');
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 800));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured speech bubble snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing speech bubble snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1200);
    } else if (process.argv.includes('--capture-swarm')) {
      const swarmIdx = process.argv.indexOf('--capture-swarm');
      const outPath = process.argv[swarmIdx + 1];
      deployedShells.add('luffy_shimeji');
      deployedShells.add('zoro_shimeji');
      deployedShells.add('chopper_shimeji');
      deployedShells.add('antigravity_shimeji');
      deployedShells.add('gojo_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 220, y: 740 });
                const cZoro = mgr.deployCompanion('zoro_shimeji', { x: 680, y: 740 });
                const cChopper = mgr.deployCompanion('chopper_shimeji', { x: 30, y: 460 });
                const cAnti = mgr.deployCompanion('antigravity_shimeji', { x: 500, y: 40 });
                const cGojo = mgr.deployCompanion('gojo_shimeji', { x: 1060, y: 740 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 220;
                  cLuffy.physics.y = 740;
                  cLuffy.physics.setState('run');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }
                if (cZoro && cZoro.physics) {
                  cZoro.physics.x = 680;
                  cZoro.physics.y = 740;
                  cZoro.physics.setState('sit');
                  cZoro.physics.isFacingRight = false;
                  cZoro.physics.isPinned = true;
                  cZoro.physics._emitTick();
                }
                if (cChopper && cChopper.physics) {
                  cChopper.physics.x = 20;
                  cChopper.physics.y = 460;
                  cChopper.physics.setState('climb');
                  cChopper.physics.isFacingRight = false;
                  cChopper.physics.isPinned = true;
                  cChopper.physics._emitTick();
                }
                if (cAnti && cAnti.physics) {
                  cAnti.physics.x = 500;
                  cAnti.physics.y = 35;
                  cAnti.physics.setState('crawl');
                  cAnti.physics.isPinned = true;
                  cAnti.physics._emitTick();
                }
                if (cGojo && cGojo.physics) {
                  cGojo.physics.x = 1060;
                  cGojo.physics.y = 740;
                  cGojo.physics.setState('idle');
                  cGojo.physics.isFacingRight = false;
                  cGojo.physics.isPinned = true;
                  cGojo.physics._emitTick();
                }

                // Show active contextual dialogue and horizontal dock
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.show("🍖 Luffy: 'Zoro! The Grand Line is this way!' • 🗡️ Zoro: 'I\\'m not lost, idiot!'", false);
                  window.ghostShellOverlay.speechBubble.updatePosition(460, 660);
                }
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.show();
                  window.ghostShellOverlay.updateAttachedUI(220, 740);
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1000));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured swarm snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing swarm snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1800);
    } else if (process.argv.includes('--capture-zen')) {
      const zenIdx = process.argv.indexOf('--capture-zen');
      const outPath = process.argv[zenIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      deployedShells.add('luffy_shimeji');
      deployedShells.add('zoro_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                mgr.setZenMode(true);
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 380, y: 740 });
                const cZoro = mgr.deployCompanion('zoro_shimeji', { x: 490, y: 740 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 380;
                  cLuffy.physics.y = 740;
                  cLuffy.physics.triggerAction('SitAndDangleLegs');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }
                if (cZoro && cZoro.physics) {
                  cZoro.physics.x = 490;
                  cZoro.physics.y = 740;
                  cZoro.physics.triggerAction('SitWithLegsDown');
                  cZoro.physics.isFacingRight = false;
                  cZoro.physics.isPinned = true;
                  cZoro.physics._emitTick();
                }

                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.show("🍃 Luffy and Zoro are chilling side-by-side, dangling their feet in serene tranquility.", false);
                  window.ghostShellOverlay.speechBubble.updatePosition(465, 650);
                }
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.show();
                  window.ghostShellOverlay.updateAttachedUI(380, 740);
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1000));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured zen snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing zen snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1800);
    } else if (process.argv.includes('--capture-floating-progressive')) {
      const progIdx = process.argv.indexOf('--capture-floating-progressive');
      const outPath = process.argv[progIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      deployedShells.add('luffy_shimeji');
      deployedShells.add('zoro_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 360, y: 680 });
                const cZoro = mgr.deployCompanion('zoro_shimeji', { x: 740, y: 680 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 360;
                  cLuffy.physics.y = 680;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }
                if (cZoro && cZoro.physics) {
                  cZoro.physics.x = 740;
                  cZoro.physics.y = 680;
                  cZoro.physics.setState('sit');
                  cZoro.physics.isFacingRight = false;
                  cZoro.physics.isPinned = true;
                  cZoro.physics._emitTick();
                }

                // Activate Luffy floating UI
                mgr.focusCompanion('luffy_shimeji');
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.show();
                  window.ghostShellOverlay.actionDock.isExpanded = true;
                  window.ghostShellOverlay.actionDock.render();
                }
                if (window.ghostShellOverlay.talkBar) {
                  window.ghostShellOverlay.talkBar.show();
                  window.ghostShellOverlay.talkBar.expand();
                  window.ghostShellOverlay.talkBar.isListening = true;
                  window.ghostShellOverlay.talkBar.render();
                }
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.show("Set sail for adventure! The seas are wide open and full of wonder! 🌊🍖", false, { author: "🍖 Luffy", zIndex: 1200 });
                }
                window.ghostShellOverlay.updateAttachedUI(360, 680);

                // Reveal progressive hover card over Luffy
                if (cLuffy && cLuffy.hoverCard) {
                  cLuffy.hoverCard.classList.add('visible');
                  if (cLuffy.hoverStatus) cLuffy.hoverStatus.textContent = 'Kinematic: IDLE (Ground)';
                  if (cLuffy.hoverMood) cLuffy.hoverMood.textContent = 'Mood: Ecstatic & Bold ⚡';
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured progressive floating snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing progressive floating snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-floating-compact')) {
      const compIdx = process.argv.indexOf('--capture-floating-compact');
      const outPath = process.argv[compIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'CATPPUCCIN';

      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 420, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 420;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
                // Idle compact states
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.show();
                  window.ghostShellOverlay.actionDock.isExpanded = false;
                  window.ghostShellOverlay.actionDock.render();
                }
                if (window.ghostShellOverlay.talkBar) {
                  window.ghostShellOverlay.talkBar.show();
                  window.ghostShellOverlay.talkBar.collapse();
                  window.ghostShellOverlay.talkBar.render();
                }
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.show("Ready for adventure! 🍖", false, { author: "🍖 Luffy", zIndex: 1200 });
                }
                window.ghostShellOverlay.updateAttachedUI(420, 700);
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured compact floating snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing compact floating snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-multishell-avoidance')) {
      const avoidIdx = process.argv.indexOf('--capture-multishell-avoidance');
      const outPath = process.argv[avoidIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      deployedShells.add('luffy_shimeji');
      deployedShells.add('zoro_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 440, y: 700 });
                const cZoro = mgr.deployCompanion('zoro_shimeji', { x: 600, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 440;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }
                if (cZoro && cZoro.physics) {
                  cZoro.physics.x = 600;
                  cZoro.physics.y = 700;
                  cZoro.physics.setState('sit');
                  cZoro.physics.isFacingRight = false;
                  cZoro.physics.isPinned = true;
                  cZoro.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
                // Luffy dock flips to left wing because Zoro is blocking the right wing!
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.show();
                  window.ghostShellOverlay.actionDock.isExpanded = true;
                  window.ghostShellOverlay.actionDock.render();
                }
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.show("Hey Zoro, want some meat? 🍖", false, { author: "🍖 Luffy", zIndex: 1200 });
                }
                window.ghostShellOverlay.updateAttachedUI(440, 700);

                // Zoro shows his subtle status dot
                if (cZoro && cZoro.hoverCard) {
                  cZoro.hoverCard.classList.add('visible');
                  if (cZoro.hoverStatus) cZoro.hoverStatus.textContent = 'Kinematic: SIT (Ground)';
                  if (cZoro.hoverMood) cZoro.hoverMood.textContent = 'Mood: Focused & Calm 🗡️';
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured multishell avoidance snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing multishell avoidance snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-vertical-dock')) {
      const vertIdx = process.argv.indexOf('--capture-vertical-dock');
      const outPath = process.argv[vertIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';
      const isExpandedArg = process.argv.includes('--expanded');

      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 420, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 420;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
                setTimeout(() => {
                  if (window.ghostShellOverlay.speechBubble) {
                    window.ghostShellOverlay.speechBubble.hide();
                  }
                  // Show vertical action dock, with mutual exclusivity strictly hiding speech bubble, talk bar, and head badge
                  window.ghostShellOverlay.showActionDock(${isExpandedArg});
                  window.ghostShellOverlay.updateAttachedUI(420, 700);
                }, 600);
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1500));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured vertical dock snapshot (${isExpandedArg ? 'expanded' : 'collapsed'}): ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing vertical dock snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-deploy-clean')) {
      const depIdx = process.argv.indexOf('--capture-deploy-clean');
      const outPath = process.argv[depIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 420, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 420;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured clean deploy snapshot (no tray): ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing clean deploy snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-notification-badge')) {
      const badgeIdx = process.argv.indexOf('--capture-notification-badge');
      const outPath = process.argv[badgeIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 420, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 420;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
                // Hide action dock so mutual exclusivity allows head badge to appear
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.hide();
                }
                // Switch to notification bubble mode and set unread dialogue
                window.ghostShellOverlay.setChatDisplayMode('show chat notification bubble');
                if (cLuffy) {
                  cLuffy.setUnreadDialogue("Hey captain! Want some meat? 🍖");
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured notification badge snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing notification badge snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-minimal-hover')) {
      const hovIdx = process.argv.indexOf('--capture-minimal-hover');
      const outPath = process.argv[hovIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      const isExpandedArg = process.argv.includes('--expanded');

      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 420, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 420;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('idle');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.hide();
                }
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.hide();
                }
                if (cLuffy && cLuffy.hoverCard) {
                  cLuffy._updateHoverCardContent();
                  cLuffy.hoverCard.classList.add('visible');
                  if (${isExpandedArg}) {
                    cLuffy.hoverCard.classList.add('expanded');
                  }
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured minimal hover snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing minimal hover snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-snooze-bubble')) {
      const snzIdx = process.argv.indexOf('--capture-snooze-bubble');
      const outPath = process.argv[snzIdx + 1];
      const themeArgIdx = process.argv.indexOf('--set-theme');
      const targetTheme = themeArgIdx !== -1 ? process.argv[themeArgIdx + 1] : 'DARK_GLASS';

      deployedShells.add('luffy_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                window.ghostShellOverlay.applyTheme('${targetTheme}');
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji', { x: 420, y: 700 });

                if (cLuffy && cLuffy.physics) {
                  cLuffy.physics.x = 420;
                  cLuffy.physics.y = 700;
                  cLuffy.physics.setState('sleep');
                  cLuffy.physics.isFacingRight = true;
                  cLuffy.physics.isPinned = true;
                  cLuffy.physics._emitTick();
                }

                mgr.focusCompanion('luffy_shimeji');
                if (window.ghostShellOverlay.speechBubble) {
                  window.ghostShellOverlay.speechBubble.hide();
                }
                if (window.ghostShellOverlay.actionDock) {
                  window.ghostShellOverlay.actionDock.hide();
                }
                if (cLuffy && cLuffy.hoverCard) {
                  cLuffy.hoverCard.classList.remove('visible');
                }
                if (cLuffy && cLuffy.headBadge) {
                  cLuffy.headBadge.classList.remove('visible');
                }
                if (cLuffy && typeof cLuffy.showSnoozePill === 'function') {
                  cLuffy.showSnoozePill(3000);
                } else if (cLuffy && cLuffy.snoozePill) {
                  cLuffy.snoozePill.style.display = 'block';
                  cLuffy.snoozePill.classList.add('visible');
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 1200));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured snooze snapshot: ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing snooze snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 2000);
    } else if (process.argv.includes('--capture-skydrop')) {
      const dropIdx = process.argv.indexOf('--capture-skydrop');
      const outPath = process.argv[dropIdx + 1];
      const stageArgIdx = process.argv.indexOf('--drop-stage');
      const dropStage = stageArgIdx !== -1 ? process.argv[stageArgIdx + 1] : 'balloon';
      deployedShells.add('luffy_shimeji');
      deployedShells.add('zoro_shimeji');
      createOverlayWindow();
      setTimeout(async () => {
        try {
          if (overlayWindow) {
            await overlayWindow.webContents.executeJavaScript(`
              if (window.ghostShellOverlay && window.ghostShellOverlay.companionManager) {
                const mgr = window.ghostShellOverlay.companionManager;
                const cLuffy = mgr.deployCompanion('luffy_shimeji');
                const cZoro = mgr.deployCompanion('zoro_shimeji');

                if ('${dropStage}' === 'balloon') {
                  cLuffy.physics.y = 380;
                  cLuffy.physics.setState('balloon');
                  cLuffy.physics._emitTick();

                  cZoro.physics.y = 380;
                  cZoro.physics.setState('fall');
                  cZoro.physics._emitTick();
                } else if ('${dropStage}' === 'deflate') {
                  cLuffy.physics.y = cLuffy.physics.floorY - 100;
                  cLuffy.physics.setState('fall');
                  cLuffy.physics.currentFallbackGif = 'fall.gif';
                  cLuffy.physics._emitTick();

                  cZoro.physics.y = cZoro.physics.floorY - 100;
                  cZoro.physics.setState('fall');
                  cZoro.physics._emitTick();
                } else {
                  cLuffy.physics.y = cLuffy.physics.floorY;
                  cLuffy.physics.setState('land');
                  cLuffy.physics.currentFallbackGif = 'landing.gif';
                  cLuffy.physics._emitTick();

                  cZoro.physics.y = cZoro.physics.floorY;
                  cZoro.physics.setState('land');
                  cZoro.physics._emitTick();

                  if (window.ghostShellOverlay.speechBubble) {
                    window.ghostShellOverlay.speechBubble.show("I\\'m gonna be King of the Pirates! 🍖", false);
                    window.ghostShellOverlay.speechBubble.updatePosition(cLuffy.physics.x + 60, cLuffy.physics.y);
                  }
                }
              }
            `);
            await new Promise(resolve => setTimeout(resolve, 800));
            const img = await overlayWindow.webContents.capturePage();
            fs.writeFileSync(outPath, img.toPNG());
            console.log(`[GhostShell Electron] Captured skydrop snapshot (${dropStage}): ${outPath}`);
          }
        } catch (err) {
          console.error('Error capturing skydrop snapshot:', err);
        } finally {
          app.exit(0);
        }
      }, 1800);
    } else if (isTestRun) {
      console.log('[GhostShell Electron] Test run verified successfully! Exiting cleanly with code 0.');
      setTimeout(() => {
        app.exit(0);
      }, 800);
    } else if (process.argv.some(arg => arg.startsWith('--loom-deploy='))) {
      deployFromCommandLine(process.argv);
    } else if (process.argv.includes('--deploy')) {
      const activeId = initialSettings.active_shell_id || DEFAULT_SETTINGS.active_shell_id;
      console.log(`[GhostShell Electron] Auto-deploying shell on launch: ${activeId}`);
      deployShell(activeId);
    }
  });

  mainWindow.on('closed', () => {
    growthReady = false;
    mainWindow = null;
    trayPanel?.destroy();
    finishEvolution();
  });
}

let taskbarTrackerProc = null;
let macWindowTrackerTimer = null;
let latestMacWindowsFetchedAtMs = 0;
let cachedTaskbarInfo = null;
let latestDesktopWindows = [];
let cachedWindowsSignature = '';

const MAC_WINDOW_JXA_SCRIPT = [
  'ObjC.import("CoreGraphics");',
  'ObjC.import("AppKit");',
  'var ws = $.NSWorkspace.sharedWorkspace;',
  'var front = ws.frontmostApplication;',
  'var frontPid = front ? Number(front.processIdentifier) : -1;',
  'var raw = $.CGWindowListCopyWindowInfo($.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements, $.kCGNullWindowID);',
  'var list = ObjC.deepUnwrap(ObjC.castRefToObject(raw)) || [];',
  'var wins = [];',
  'for (var i = 0; i < list.length && wins.length < 12; i++) {',
  '  var w = list[i];',
  '  if (!w || Number(w.kCGWindowLayer) !== 0) continue;',
  '  var owner = String(w.kCGWindowOwnerName || "");',
  '  var name = String(w.kCGWindowName || "");',
  '  var b = w.kCGWindowBounds || {};',
  '  var ww = Math.round(Number(b.Width || 0));',
  '  var hh = Math.round(Number(b.Height || 0));',
  '  if (ww < 160 || hh < 100) continue;',
  '  if (owner === "Window Server" || owner === "Dock" || owner === "Control Center") continue;',
  '  var title = name ? (owner && name.indexOf(owner) === -1 ? owner + " - " + name : name) : owner;',
  '  if (!title || /GhostShell/i.test(owner) || Number(w.kCGWindowOwnerPID) === ' + process.pid + ') continue;',
  '  wins.push({',
  '    hwnd: Number(w.kCGWindowNumber || 0),',
  '    title: title.slice(0, 80),',
  '    owner: owner,',
  '    x: Math.round(Number(b.X || 0)),',
  '    y: Math.round(Number(b.Y || 0)),',
  '    width: ww,',
  '    height: hh,',
  '    topLedgeY: Math.round(Number(b.Y || 0)),',
  '    leftEdgeX: Math.round(Number(b.X || 0)),',
  '    rightEdgeX: Math.round(Number(b.X || 0)) + ww,',
  '    isForeground: Number(w.kCGWindowOwnerPID) === frontPid,',
  '    zIndex: wins.length',
  '  });',
  '}',
  // osascript returns the final expression on stdout. console.log uses stderr.
  'JSON.stringify(wins);'
].join('\n');

let windowTrackingGeneration = 0;
let pendingWindowQuery = null;
const trackerScript = path.join(desktopDir, '..', '..', 'tools', 'taskbar_tracker.py');

function canTrackWindows() {
  return !mainPermissionGate.privacyShieldPaused && cachedSettings?.window_sensing_enabled !== false;
}

function publishWindows(windows) {
  windowPlay.observe(windows);
  latestDesktopWindows = windows;
  const bounds = motionBounds(windows);
  const signature = JSON.stringify(bounds);
  if (signature === cachedWindowsSignature) return;
  cachedWindowsSignature = signature;
  displays.broadcast({ type: 'desktop-windows-updated', windows: bounds });
}

function resetWindowTracking() {
  stopTaskbarTracker();
  latestMacWindowsFetchedAtMs = 0;
  publishWindows([]);
  if (overlayWindow && !overlayWindow.isDestroyed()) startTaskbarTracker();
}

// One-shot queries are shared by concurrent visits. Ignore late replies after
// the shutter closes, even if it was opened again before a helper returned.
function readWindowList() {
  if (pendingWindowQuery) return pendingWindowQuery;
  const mac = process.platform === 'darwin';
  if (isTestRun || (!mac && (process.platform !== 'win32' || !fs.existsSync(trackerScript)))) return Promise.resolve([]);
  const generation = windowTrackingGeneration;
  const native = path.join(desktopDir, 'host', 'window-play');
  pendingWindowQuery = new Promise(resolve => {
    function query(useNative) {
      const file = useNative ? native : mac ? 'osascript' : 'python';
      const args = useNative ? ['ledges', JSON.stringify({pid:process.pid})]
        : mac ? ['-l', 'JavaScript', '-e', MAC_WINDOW_JXA_SCRIPT] : [trackerScript, '--once', '--physical-windows'];
      execFile(file, args, { windowsHide: true, timeout: 1800 }, (error, stdout) => {
        if (generation !== windowTrackingGeneration || !canTrackWindows()) return resolve(null);
        if (!error) {
          try {
            const parsed = JSON.parse(String(stdout).trim());
            const rows = mac ? parsed : parsed.windows;
            if (Array.isArray(rows)) return resolve(desktopWindows(rows, screen));
          } catch (_) { /* Fall back for older native helpers. */ }
        }
        if (useNative) return query(false);
        resolve(null);
      });
    }
    query(mac && fs.existsSync(native));
  }).finally(() => {
    if (generation === windowTrackingGeneration) pendingWindowQuery = null;
  });
  return pendingWindowQuery;
}

async function refreshWindowList() {
  if (!canTrackWindows()) return [];
  const generation = windowTrackingGeneration;
  const windows = await readWindowList();
  if (generation !== windowTrackingGeneration || !canTrackWindows()) return [];
  // Do not mistake a timed-out helper for a closed window. Limit stale
  // geometry to one short grace period. A real empty array clears at once.
  if (windows === null) {
    if (process.platform === 'darwin' && Date.now() - latestMacWindowsFetchedAtMs < 5500) return latestDesktopWindows;
    publishWindows([]);
    return [];
  }
  latestMacWindowsFetchedAtMs = Date.now();
  publishWindows(windows);
  return windows;
}

function queryMacDesktopWindows(force = false) {
  if (!canTrackWindows()) return Promise.resolve([]);
  if (process.platform !== 'darwin' || isTestRun || (!force && Date.now() - latestMacWindowsFetchedAtMs < 1800)) {
    return Promise.resolve(latestDesktopWindows);
  }
  return refreshWindowList();
}

function startTaskbarTracker() {
  if (process.platform === 'darwin') {
    if (macWindowTrackerTimer || isTestRun || !canTrackWindows()) return;
    queryMacDesktopWindows(true).catch(() => {});
    macWindowTrackerTimer = setInterval(() => {
      if (overlayWindow && !overlayWindow.isDestroyed() && deployedShells.size > 0) {
        queryMacDesktopWindows(false).catch(() => {});
      }
    }, 3500);
    if (macWindowTrackerTimer && typeof macWindowTrackerTimer.unref === 'function') {
      macWindowTrackerTimer.unref();
    }
    return;
  }
  if (process.platform !== 'win32') return;
  if (taskbarTrackerProc) return;

  if (!fs.existsSync(trackerScript)) return;

  try {
    const args = [trackerScript, canTrackWindows() ? '--physical-windows' : '--taskbar-only'];
    const tracker = taskbarTrackerProc = spawn('python', args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    });

    let buffer = '';
    tracker.stdout.on('data', (chunk) => {
      if (tracker !== taskbarTrackerProc) return;
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && parsed.type === 'taskbar-update') {
            const { windows, ...taskbar } = parsed;
            if (taskbar.hasTray !== false) {
              cachedTaskbarInfo = taskbar;
              if (overlayWindow && !overlayWindow.isDestroyed()) {
                overlayWindow.webContents.send('overlay-message', { type: 'taskbar-update', taskbar });
              }
            }
            if (canTrackWindows() && Array.isArray(windows)) publishWindows(desktopWindows(windows, screen));
          }
        } catch (e) {}
      }
    });

    const onStop = () => {
      if (tracker !== taskbarTrackerProc) return;
      taskbarTrackerProc = null;
      publishWindows([]);
    };
    tracker.on('exit', onStop);
    tracker.on('error', err => {
      console.warn('[GhostShell] Taskbar tracker process error:', err.message);
      onStop();
    });
  } catch (err) {
    console.warn('[GhostShell] Failed to spawn taskbar tracker:', err.message);
  }
}

function stopTaskbarTracker() {
  windowTrackingGeneration++;
  pendingWindowQuery = null;
  if (macWindowTrackerTimer) {
    clearInterval(macWindowTrackerTimer);
    macWindowTrackerTimer = null;
  }
  if (taskbarTrackerProc) {
    try {
      taskbarTrackerProc.kill();
    } catch (e) {}
    taskbarTrackerProc = null;
  }
}

function getCurrentDisplayTopology(id) {
  try {
    return displays.topology(id);
  } catch (err) {
    return computeVirtualDesktopTopology([], null);
  }
}

function createOverlayWindow(id = displays.target(mainWindow)) {
  trayCrew?.visibility(false);
  const current = displays.panels.get(id);
  if (current && !current.win.isDestroyed()) {
    overlayWindow = current.win;
    if (displays.separate) current.win.showInactive();
    else current.win.show();
    return current;
  }

  const topology = getCurrentDisplayTopology(id);
  const vb = topology.virtualBounds;
  const appIcon = loadAppIcon();

  const overlayOpts = {
    width: vb.width,
    height: vb.height,
    x: vb.x,
    y: vb.y,
    enableLargerThanScreen: true,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: false,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    backgroundColor: '#00000000',
    icon: (appIcon && !appIcon.isEmpty()) ? appIcon : path.join(desktopDir, 'assets', 'ghostshell.ico'),
    webPreferences: {
      preload: path.join(desktopDir, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  };

  if (process.platform === 'darwin') {
    overlayOpts.type = 'panel';
    overlayOpts.acceptFirstMouse = true;
    overlayOpts.show = false;
    overlayOpts.hiddenInMissionControl = true;
    overlayOpts.focusable = true;
  }

  const win = new BrowserWindow(overlayOpts);
  overlayWindow = win;
  const panel = displays.add(id, win);
  // Capture utilities can seed the deployment set before creating a window.
  for (const shellId of deployedShells) {
    if (!displays.owner(shellId)) panel.shells.add(shellId);
  }

  if (process.platform === 'darwin') {
    try {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      win.setAlwaysOnTop(true, 'screen-saver');
    } catch (_) {}
  }

  // Explicitly apply virtual desktop bounds post-creation so Windows WM_GETMINMAXINFO
  // never clamps multi-monitor overlays to a single display's dimensions.
  try {
    win.setBounds({
      x: vb.x,
      y: vb.y,
      width: vb.width,
      height: vb.height
    });
  } catch (e) {}

  win.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Overlay Log] ${message} (${sourceId}:${line})`);
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  win.setIgnoreMouseEvents(true, { forward: true });
  if (process.platform === 'darwin') require('./overlay_pointer').watchOverlayPointer(overlayWindow, screen);
  if (displays.separate) win.showInactive();
  win.webContents.on('did-start-loading', () => { panel.ready = false; });
  win.loadFile(path.join(desktopDir, 'renderer', 'overlay.html'));

  startTaskbarTracker();

  win.webContents.on('did-finish-load', () => {
    if (win.isDestroyed()) return;
    keyActivity.update(loadSettings().type_along === true && !isTestRun);
    const freshTopology = getCurrentDisplayTopology(id);
    win.webContents.send('overlay-message', {
      type: 'display-topology-updated',
      topology: freshTopology
    });
    if (canTrackWindows() && latestDesktopWindows.length > 0) {
      win.webContents.send('overlay-message', {
        type: 'desktop-windows-updated',
        windows: motionBounds(latestDesktopWindows)
      });
    }
    if (cachedTaskbarInfo) {
      win.webContents.send('overlay-message', {
        type: 'taskbar-update',
        taskbar: cachedTaskbarInfo
      });
    } else {
      // Fallback: check screen bottom workArea vs bounds (excludes top menu bar / notch on macOS)
      const primary = freshTopology.monitors.find(m => m.isPrimary);
      const floorOffset = primary
        ? Math.max(0, (primary.bounds.y + primary.bounds.height) - (primary.workArea.y + primary.workArea.height))
        : 0;
      win.webContents.send('overlay-message', {
        type: 'taskbar-update',
        taskbar: {
          autoHide: false,
          visible: floorOffset > 0,
          floorOffset: floorOffset,
          taskbarThickness: floorOffset || 48
        }
      });
    }
  });

  win.on('closed', () => {
    if (displays.panels.get(id) !== panel) return;
    displays.panels.delete(id);
    if (overlayWindow === win) overlayWindow = displays.panels.values().next().value?.win || null;
    for (const shellId of panel.shells) deployedShells.delete(shellId);
    if (!displays.panels.size) {
      keyActivity.update(false);
      stopTaskbarTracker();
    }
    updateTrayIcon();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard-message', deployedShells.size
        ? { type: 'sync-deployed-shells', deployedShells: [...deployedShells] }
        : { type: 'overlay-closed' });
    }
  });
  return panel;
}

function showAndFocusDashboard(targetTab = null) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    if (targetTab && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.once('did-finish-load', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('dashboard-message', {
            type: 'open-tab',
            tab: targetTab
          });
        }
      });
    }
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  if (process.platform === 'darwin' && typeof app.focus === 'function') {
    app.focus({ steal: true });
  }
  mainWindow.focus();
  if (targetTab) {
    mainWindow.webContents.send('dashboard-message', {
      type: 'open-tab',
      tab: targetTab
    });
  }
}

// Full starter validation can inspect hundreds of clips per installed pack.
// Invalidate a check when a pack changes or moves between library roots.
const trayChecks = new Map();
function trayStarter(id) {
  const row = roster.firstRelease.find(c => c.id === id);
  const slug = row?.assetDir || id.replace(/_shimeji$/, '');
  const pack = shellDexDirectory(slug,false);
  const files = [pack, path.join(pack,'manifest.json'), bundledDirectory(slug)];
  const stamp = pack + ':' + files.map(file => fs.statSync(file,{throwIfNoEntry:false})?.mtimeMs).join('/');
  const prior = trayChecks.get(id);
  if (prior?.stamp === stamp) return prior.installed;
  const installed = installedStarter(id);
  trayChecks.set(id,{stamp,installed});
  return installed;
}

function trayLibrary() {
  const library = require('./renderer/js/shell_library.js');
  const companions = require('./renderer/js/data.js').ALL_COMPANIONS;
  const available = new Set(listAvailableCharacterDirs());
  // The main process has no renderer catalog. Include installed modular IDs
  // even when the built-in companion list does not contain them.
  const ranked = companions.filter(c => available.has(library.id(c))).sort(library.compare).map(c => c.id);
  const installed = new Set(ranked);
  for (const id of [...roster.releaseIds, ...Object.values(roster.starters)]) {
    if (trayStarter(id)) installed.add(id);
    else if (roster.releaseIds.includes(id)) installed.delete(id);
  }
  const top = roster.starterSwarm(installed, ranked);
  const ids = new Set([...top, ...roster.releaseIds, ...ranked]);
  const items = [...ids].filter(id => installed.has(id) && roster.resolve(id) === id)
    .map(trayCompanion);
  return {top, items};
}

function deployFromTray(ids) {
  const panel = createOverlayWindow(displays.target(mainWindow, true));
  for (const id of ids) {
    if (deployedShells.has(id)) continue;
    deployedShells.add(id);
    displays.assign(panel, id);
  }
  displays.sync(panel);
  updateTrayIcon();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dashboard-message', {
      type: 'sync-deployed-shells',
      deployedShells: Array.from(deployedShells)
    });
  }
}

function recallAllFromMenu() {
  deployedShells.clear();
  updateTrayIcon();
  for (const panel of displays.panels.values()) {
    panel.shells.clear();
    panel.drops.clear();
    displays.sync(panel);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dashboard-message', {
      type: 'sync-deployed-shells',
      deployedShells: []
    });
  }
}

function createMacApplicationMenu() {
  if (process.platform !== 'darwin') return;
  try {
    const template = [
      {
        label: 'GhostShell',
        submenu: [
          { role: 'about', label: 'About GhostShell' },
          { type: 'separator' },
          {
            label: 'Show Dashboard',
            accelerator: 'Cmd+0',
            click: () => showAndFocusDashboard()
          },
          {
            label: 'Settings…',
            accelerator: 'Cmd+,',
            click: () => showAndFocusDashboard('tab-settings')
          },
          { type: 'separator' },
          {
            label: 'Open Crew Menu',
            accelerator: 'Cmd+Shift+M',
            click: () => openCrewMenu()
          },
          {
            label: 'Deploy Starter Crew',
            click: () => {
              const ids = trayLibrary().top.filter(id => !deployedShells.has(id));
              if (ids.length) deployFromTray(ids);
            }
          },
          {
            label: 'Recall All Companions',
            icon: loadTrayIcon(false),
            click: () => recallAllFromMenu()
          },
          { type: 'separator' },
          { role: 'hide', label: 'Hide GhostShell' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          {
            label: 'Quit GhostShell',
            accelerator: 'Cmd+Q',
            click: () => app.quit()
          }
        ]
      },
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
          { role: 'pasteAndMatchStyle' },
          { role: 'delete' },
          { role: 'selectAll' }
        ]
      },
      {
        label: 'Navigate',
        submenu: [
          { label: 'Deploy', accelerator: 'Cmd+1', click: () => showAndFocusDashboard('tab-stage') },
          { label: 'Shelldex', accelerator: 'Cmd+2', click: () => showAndFocusDashboard('tab-shelldex') },
          { label: 'Chat', accelerator: 'Cmd+3', click: () => showAndFocusDashboard('tab-chat') },
          { label: 'Profile', accelerator: 'Cmd+4', click: () => showAndFocusDashboard('tab-profile') },
          { label: 'Settings', accelerator: 'Cmd+5', click: () => showAndFocusDashboard('tab-settings') },
          { label: 'Labs', accelerator: 'Cmd+6', click: () => showAndFocusDashboard('tab-labs') }
        ]
      },
      {
        label: 'View',
        submenu: [
          { role: 'reload' },
          { role: 'forceReload' },
          { role: 'toggleDevTools' },
          { type: 'separator' },
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' }
        ]
      },
      {
        label: 'Window',
        submenu: [
          { role: 'minimize' },
          { role: 'zoom' },
          { role: 'close' },
          { type: 'separator' },
          { role: 'front' }
        ]
      }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  } catch (err) {
    console.warn('[GhostShell Electron] Could not set macOS application menu:', err);
  }
}

function trayCompanion(id) {
  const data = require('./renderer/js/data.js');
  const row = roster.firstRelease.find(c => c.id === id);
  const shell = data.ALL_COMPANIONS.find(c => c.id === id);
  const slug = row?.assetDir || shell?.assetDir || id.replace(/_shimeji$/, '');
  const name = row?.name || shell?.shortName || shell?.name;
  let image;
  if (/^[\w-]+$/.test(slug)) {
    const roots = [shellDexDirectory(slug, false), bundledDirectory(data.resolvePhysicalCharDir(slug))];
    for (const root of roots) {
      const file = ['preview.png', 'idle.png', 'shime1.png', 'idle.gif']
        .map(key => path.join(root,key)).find(p => fs.existsSync(p));
      if (file) {
        image = pathToFileURL(file).href;
        break;
      }
    }
  }
  return {id, name:shell?.name || name, shortName:name, image};
}

function openCrewMenu(bounds) {
  if (!trayPanel) return showAndFocusDashboard();
  if (!trayPanel.active) trayCrew.open();
  trayPanel.toggle(bounds?.width ? bounds : tray.getBounds());
}

function createTray() {
  try {
    const {TrayPanel, nativeMenu} = require('./host/tray_panel');
    const {TrayCrew} = require('./host/tray_crew');
    tray = new Tray(loadTrayIcon(deployedShells.size > 0));
    const run = (command, value) => trayCrew.run(command, value);
    const contextMenu = () => {
      trayCrew.open();
      return Menu.buildFromTemplate(nativeMenu(trayCrew.snapshot(), run));
    };
    const native = () => {
      trayPanel.close();
      tray.popUpContextMenu(contextMenu());
    };
    trayCrew = new TrayCrew({
      live:deployedShells, displays,
      library:trayLibrary, describe:trayCompanion, dashboard:showAndFocusDashboard,
      deploy:deployFromTray, recall:recallShell, recallAll:recallAllFromMenu,
      quit:() => app.quit(), close:() => trayPanel.close(),
      refresh:() => {
        trayPanel.refresh();
        if (process.platform === 'linux') tray.setContextMenu(contextMenu());
        const count = deployedShells.size;
        tray.setToolTip('GhostShell · ' + (count ? count + (trayCrew.hidden ? ' hidden' : ' on desktop') : 'Standby'));
      }
    });
    trayPanel = new TrayPanel(electron, () => trayCrew.snapshot(), run, native);
    updateTrayIcon();
    if (process.platform === 'linux') {
      tray.on('click', () => showAndFocusDashboard());
      return;
    }
    mainWindow.webContents.once('did-finish-load', () => {
      trayPanel.prepare();
      trayLibrary();
    });
    tray.on('right-click', native);
    tray.on('click', (event, bounds) => {
      if (event.ctrlKey && process.platform === 'darwin') return native();
      openCrewMenu(bounds);
    });
  } catch (err) {
    console.warn('[GhostShell Electron] Could not create system tray:', err);
  }
}

// Validation helper for senderFrame (enforces mainFrame + trusted local renderer file:// origin)
const { pathToFileURL } = require('url');
const RENDERER_BASE_URL = pathToFileURL(path.resolve(desktopDir, 'renderer') + path.sep).href.toLowerCase();

function validateSenderFrame(event) {
  if (!event || !event.senderFrame || !event.sender) {
    throw new Error('Unauthorized IPC sender: missing senderFrame');
  }
  if (!event.sender.mainFrame || event.senderFrame !== event.sender.mainFrame) {
    throw new Error('Unauthorized IPC sender: non-mainFrame subframe rejected');
  }
  const frameUrl = String(event.senderFrame.url || '').toLowerCase();
  if (!frameUrl.startsWith(RENDERER_BASE_URL)) {
    throw new Error('Unauthorized IPC sender: untrusted frame origin');
  }
}

function listAvailableCharacterDirs() {
  const dirs = new Set();
  const repoRoot = path.join(desktopDir, '..', '..');
  const artwork = path.join(repoRoot, 'assets', 'characters');
  const candidateRoots = [
    artwork,
    installedRoot,
    path.join(repoRoot, 'packs', 'local_imported'),
    app ? path.join(app.getPath('userData'), 'packs') : null
  ].filter(Boolean);
  for (const root of candidateRoots) {
    try {
      if (fs.existsSync(root)) {
        for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
          if (entry.isDirectory() && !entry.name.startsWith('.')) {
            const slug = entry.name.toLowerCase();
            if (!productionLibrary || root !== artwork || starterAssets.has(slug)) dirs.add(slug);
          }
        }
      }
    } catch (_) { /* Ignore FS lookup errors */ }
  }
  return Array.from(dirs).filter(id => roster.resolve(id) === id);
}

function listPackSubdirs(rootDir) {
  const dirs = new Set();
  try {
    if (fs.existsSync(rootDir)) {
      for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          dirs.add(entry.name.toLowerCase());
        }
      }
    }
  } catch (_) {}
  return Array.from(dirs).filter(id => roster.resolve(id) === id).sort();
}

function listStrictlyInstalledPackDirs() {
  return listPackSubdirs(installedRoot);
}

function listLocalImportedPackDirs() {
  return listPackSubdirs(path.join(desktopDir, '..', '..', 'packs', 'local_imported'));
}

function listInstalledPackDirs() {
  const dirs = new Set([
    ...listStrictlyInstalledPackDirs(),
    ...listLocalImportedPackDirs()
  ]);
  return Array.from(dirs).sort();
}

function readPngDimensions(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(24);
      const bytesRead = fs.readSync(fd, buf, 0, 24, 0);
      if (bytesRead < 24) return null;
      // PNG signature check (89 50 4E 47) + IHDR
      if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4E || buf[3] !== 0x47) {
        return null;
      }
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      return { width, height };
    } finally {
      fs.closeSync(fd);
    }
  } catch (_) {
    return null;
  }
}

function inspectPackCapabilities(packDir, studioStarter) {
  if (!packDir || !fs.existsSync(packDir)) return null;
  const idleStripPath = path.join(packDir, 'sheets', 'idle_strip.png');
  const walkStripPath = path.join(packDir, 'sheets', 'walk_strip.png');
  const hasIdleStrip = fs.existsSync(idleStripPath);
  const hasWalkStrip = fs.existsSync(walkStripPath);
  let stripFrames = 0;
  if (hasIdleStrip) {
    const dims = readPngDimensions(idleStripPath);
    if (dims && dims.height > 0 && dims.width >= dims.height) {
      stripFrames = Math.round(dims.width / dims.height);
    }
  }
  const { readPackManifest, readPackClips, readPackMotion } = require('./pack_clips.js');
  const manifest = readPackManifest(packDir);
  const clips = hasIdleStrip ? null : readPackClips(packDir, manifest);
  // Optional films are local sidecars, separate from the sprite archive.
  // Only trust filenames from the built-in performance catalog.
  const opening = require('../../shared/shelldex/card/panorama.js').packPerformance({slug: path.basename(packDir)})?.opening;
  const film = opening && fs.statSync(path.resolve(__dirname, '../../packs/openings', opening.file), {throwIfNoEntry:false});
  return {
    clips,
    hasOpening: Boolean(film?.isFile() && film.size > 0),
    // Only a locally registered edition with the pinned manifest can join Starters.
    studioStarter: studioStarter && manifest.pack === 'local_studio' &&
      manifest.slug === path.basename(packDir) && require('node:crypto').createHash('sha256')
        .update(JSON.stringify(manifest, null, 2) + '\n').digest('hex') === studioStarter.manifestSha256
      ? studioStarter : undefined,
    atelierStarter: manifest.pack === 'local_atelier' && fs.existsSync(path.join(packDir, '.atelier-starter.json'))
      ? manifest.generation?.profile : undefined,
    motion: readPackMotion(packDir, manifest, clips),
    generation: manifest.generation,
    packAuthor: manifest.author,
    packDate: manifest.date,
    hasShime1: fs.existsSync(path.join(packDir, 'shime1.png')),
    hasIdleStrip,
    hasWalkStrip,
    stripFrames,
    hasLandingGif: fs.existsSync(path.join(packDir, 'landing.gif')),
    hasClimbGif: fs.existsSync(path.join(packDir, 'climb.gif')),
    hasCrawlGif: fs.existsSync(path.join(packDir, 'crawl.gif')),
    hasSleepGif: fs.existsSync(path.join(packDir, 'sleep.gif')),
    hasBalloonGif: fs.existsSync(path.join(packDir, 'balloon.gif')),
    hasSpecialGif: fs.existsSync(path.join(packDir, 'special.gif'))
  };
}

function readModularStoreRegistry() {
  const repoRoot = path.join(desktopDir, '..', '..');
  const candidateRegPaths = [
    path.join(repoRoot, 'packs', 'registry.json'),
    path.join(repoRoot, 'assets', 'store_previews', 'registry.json')
  ];
  let reg = { version: 1, count: 0, repository: '', shells: [] };
  for (const regPath of candidateRegPaths) {
    try {
      if (fs.existsSync(regPath)) {
        const parsed = JSON.parse(fs.readFileSync(regPath, 'utf8'));
        if (parsed && Array.isArray(parsed.shells)) {
          reg = parsed;
          break;
        }
      }
    } catch (err) {
      console.warn('[GhostShell] Failed to read store registry:', err.message);
    }
  }

  const protectedSlugs = new Set([
    ...listPackSubdirs(path.join(repoRoot, 'assets', 'characters')),
    ...(portableDesktop ? [] : listLocalImportedPackDirs())
  ]);
  // Portable builds omit the preview registry. Keep bundled metadata available
  // offline, even when a cached feed predates the shipped starter.
  for (const [slug, row] of bundledEditions) {
    if (!reg.shells.some(item => item?.slug === slug)) reg.shells.push({ ...row });
  }
  // Studio-only starters are discovered on disk. Never advertise them as
  // downloads or replace a user's existing registration for the same slug.
  const installed = new Set(listStrictlyInstalledPackDirs());
  for (const row of require('./studio_starters.json')) {
    if (installed.has(row.slug) && !reg.shells.some(item => item?.slug === row.slug)) {
      reg.shells.push({ ...row });
    }
  }
  reg = mergeCatalog(shellDex.current(), reg, protectedSlugs);
  const shells = Array.isArray(reg.shells) ? reg.shells.filter(s => s && roster.resolve(s.slug) === s.slug &&
    !roster.isArchived(s.id)) : [];
  const seenSlugs = new Set(shells.map(s => String(s && s.slug || '').trim().toLowerCase()).filter(Boolean));

  for (const baseDir of [
    installedRoot,
    path.join(repoRoot, 'packs', 'local_imported')
  ]) {
    try {
      if (!fs.existsSync(baseDir)) continue;
      for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const slug = entry.name.toLowerCase();
        if (seenSlugs.has(slug) || roster.resolve(slug) !== slug) continue;
        const packDir = path.join(baseDir, entry.name);
        const manifestPath = path.join(packDir, 'manifest.json');
        const hasIdle = fs.existsSync(path.join(packDir, 'idle.gif'));
        if (!fs.existsSync(manifestPath) && !hasIdle) continue;
        let manifest = {};
        if (fs.existsSync(manifestPath)) {
          try {
            manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) || {};
          } catch (_) {}
        }
        const displayName = manifest.name || slug.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        const theme = manifest.theme || {};
        shells.push({
          slug,
          id: `${slug}_shimeji`,
          name: displayName,
          shortName: displayName,
          archetype: manifest.default_archetype || 'CHIBI_CELEBRATOR',
          category: manifest.category || 'Modular Packs',
          palette: {
            bg: theme.bg_color || '#F1F5F9',
            accent: theme.accent_color || '#CBD5E1',
            text: theme.text_color || '#1E293B'
          },
          specialActionName: manifest.special_action_name || 'Special',
          quote: manifest.quote || 'Ready beside you.',
          bio: manifest.bio || 'Local GhostShell companion pack.',
          fps: 24,
          bundled: true
        });
        seenSlugs.add(slug);
      }
    } catch (_) {}
  }

  for (const row of shells) {
    if (Object.hasOwn(roster.packNames, row.slug)) row.name = row.shortName = roster.packNames[row.slug];
  }
  reg.shells = shells;
  reg.count = shells.length;
  return reg;
}

ipcMain.handle('get-available-characters', async (event) => {
  validateSenderFrame(event);
  return listAvailableCharacterDirs();
});

function shellModuleSnapshot() {
  const repoRoot = path.join(desktopDir, '..', '..');
  const reg = readModularStoreRegistry();
  // Local artwork takes precedence, but its public download count belongs to
  // the matching ShellDex listing. Never copy its install URL into a local pack.
  const published = new Map(shellDex.current()?.shells.map(row => [row.slug, row]));
  const strictInstalledPackDirs = listStrictlyInstalledPackDirs();
  const localImportedPackDirs = listLocalImportedPackDirs();
  const strictSet = new Set(strictInstalledPackDirs);
  const localSet = new Set(localImportedPackDirs);
  const installedList = Array.from(new Set([...strictInstalledPackDirs, ...localImportedPackDirs])).sort();
  const installedSet = new Set(installedList);

  const shells = Array.isArray(reg.shells)
    // Portable builds keep optional art out of the offline collection. Browse
    // still sees the public feed, and a successful install adds the full row.
    ? reg.shells.filter(s => !productionLibrary || installedSet.has(s.slug) || bundledEditions.has(s.slug)).map(s => {
        const slug = String(s.slug || '').trim().toLowerCase();
        const isStrict = slug && strictSet.has(slug);
        const isLocal = slug && localSet.has(slug);
        const listing = published.get(slug);
        const bundled = bundledEditions.has(slug);
        const packSource = isStrict ? 'installed' : isLocal ? 'local_imported' : bundled ? 'bundled' : null;
        const physDir = packSource === 'installed'
          ? path.join(installedRoot, slug)
          : isLocal ? path.join(repoRoot, 'packs', 'local_imported', slug)
          : bundled ? bundledDirectory(slug) : null;
        const assetBasePath = packSource === 'installed'
          ? (portableDesktop ? pathToFileURL(physDir).href : `../../../packs/installed/${slug}`)
          : (packSource === 'local_imported'
            ? `../../../packs/local_imported/${slug}`
            : bundled ? '../../../assets/characters/' + slug
            : '../../../assets/store_previews/' + slug);
        return {
          ...s,
          id: productionLibrary && isStrict && classics.has(slug) ? classics.get(slug).row.id : s.id,
          catalogDownloads: listing && downloadStats(listing, shellDex.downloads).downloads,
          installed: Boolean(packSource || installedSet.has(slug)),
          packSource,
          assetBasePath,
          capabilities: physDir ? inspectPackCapabilities(physDir,
            isStrict && s.localOnly === true && s.starter === true && !s.downloadUrl
              ? s.studioStarter : undefined) : null
        };
      })
    : [];
  return {
    success: true,
    ok: true,
    repository: reg.repository || '',
    productionLibrary: Boolean(productionLibrary),
    shells,
    modules: shells,
    installedPackDirs: installedList,
    installedDirs: installedList,
    localImportedPackDirs,
    strictInstalledPackDirs,
    availableDirs: listAvailableCharacterDirs()
  };
}

let atelier;
ipcMain.handle('atelier', async (event, msg) => {
  validateSenderFrame(event);
  const wc = mainWindow?.webContents;
  if (event.sender !== wc || event.senderFrame.url !== pathToFileURL(path.join(desktopDir, 'renderer', 'index.html')).href ||
      !/Electron\//i.test(wc.getUserAgent()) || /Android|iPhone|iPad|Mobile/i.test(wc.getUserAgent())) {
    throw Error('Open Atelier in the GhostShell desktop app.');
  }
  if (!atelier) {
    const consent = new Set();
    const {makeJobs, toolEnvironment} = require('./atelier_jobs');
    const jobs = makeJobs({
      env: toolEnvironment(app.getPath('userData')),
      root: path.join(app.getPath('userData'), 'Atelier'),
      async authorize(provider, executable, thread) {
        const key = JSON.stringify([provider,executable,thread]);
        if (consent.has(key)) return true;
        const { response } = await electron.dialog.showMessageBox(mainWindow, {
          type: 'question', title: 'Shell Atelier', buttons: ['Allow for this window', 'Cancel'],
          defaultId: 1, cancelId: 1, message: 'Run ' + provider + ' for Atelier drawings?',
          detail: executable + (thread ? '\nResume thread ' + thread : '') +
            '\n\nThe tool runs with its configured permissions. It may send the brief and reference images to its model provider and use your account credits.'
        });
        if (response === 0) consent.add(key);
        return response === 0;
      }
    });
    const installs = require('./atelier_install').installer(installedRoot, slug =>
      listAvailableCharacterDirs().includes(slug) ||
      readModularStoreRegistry().shells.some(row => row.slug === slug || row.id === slug + '_shimeji'));
    atelier = {jobs, installs};
    const stop = () => {
      jobs.cancel();
      installs.cancel().catch(err => console.warn('[Atelier]', err.message));
      if (atelier?.jobs === jobs) atelier = null;
    };
    wc.once('destroyed', stop);
    wc.once('will-navigate', stop);
  }
  if (!msg?.op?.startsWith('install-')) return atelier.jobs.handle(msg);
  const result = await atelier.installs.handle(msg);
  if (msg.op === 'install-finish') {
    const snapshot = shellModuleSnapshot();
    const shells = snapshot.shells.filter(row => row.slug === result.slug);
    const payload = {...snapshot, type:'shell-module-installed', slug:result.slug, shells, modules:shells};
    mainWindow?.webContents.send('dashboard-message', payload);
    displays.broadcast(payload);
  }
  return result;
});

ipcMain.handle('list-shell-modules', async (event) => {
  validateSenderFrame(event);
  return shellModuleSnapshot();
});

ipcMain.handle('preview-shell-action', async (event, slug, sha256, key) => {
  validateSenderFrame(event);
  const entry = shellDex.current()?.shells.find(s => s.slug === slug && s.sha256 === sha256);
  if (!entry) return null;
  try { return await previewAction(entry, key); }
  catch { return null; } // Offline or no range support. Keep the card usable.
});

function shellDexDirectory(slug, included) {
  if (included) return path.join(desktopDir, '..', '..', 'assets', 'characters', slug);
  const installed = path.join(installedRoot, slug);
  return fs.existsSync(installed) ? installed : path.join(desktopDir, '..', '..', 'packs', 'local_imported', slug);
}

function shellProgress(event, slug, height) {
  return (done, total, phase = 'prepare') => {
    if (!event.sender.isDestroyed()) event.sender.send('dashboard-message', {
      type:'shell-resolution-progress', slug, height, phase, done, total
    });
  };
}

ipcMain.handle('save-shell-copy', async (event, slug, height) => {
  validateSenderFrame(event);
  try {
    delivery.check(height);
    if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9_]{0,79}$/.test(slug)) throw Error('Unknown shell.');
    const included = (!productionLibrary || starterAssets.has(slug)) &&
      fs.existsSync(shellDexDirectory(slug, true)) &&
      (!bundledEditions.has(slug) || !fs.existsSync(shellDexDirectory(slug, false)));
    if (!included && !listInstalledPackDirs().includes(slug)) throw Error('This shell is not installed.');
    const source = shellDexDirectory(slug, included);
    if (!fs.lstatSync(source).isDirectory()) throw Error('Unavailable shell folder.');
    const choice = await require('electron').dialog.showOpenDialog(mainWindow, {
      title:'Save ' + slug + ' · ' + height + 'p GIF + WebP', buttonLabel:'Save copy here',
      properties:['openDirectory', 'createDirectory']
    });
    if (choice.canceled || !choice.filePaths.length) return {canceled:true};
    const {saveCopy} = require('./shell_resolution');
    const resolution = await saveCopy(source, choice.filePaths[0], slug, height, shellProgress(event, slug, height));
    return {ok:true, resolution};
  } catch (err) {
    return {ok:false, error:err.message};
  }
});

ipcMain.handle('browse-shelldex', async (event, refresh) => {
  validateSenderFrame(event);
  let offline = false;
  if (refresh === true) {
    try { await Promise.all([shellDex.refresh(), shellDex.refreshDownloads()]); }
    catch { offline = true; }
  }
  const available = new Set(listAvailableCharacterDirs());
  const bundled = new Set(fs.readdirSync(path.join(desktopDir, '..', '..', 'assets', 'characters'), {withFileTypes:true})
    .filter(file => file.isDirectory()).map(file => file.name));
  const catalog = shellDex.community(readModularStoreRegistry(), available,
    productionLibrary ? new Set([...bundled].filter(slug => starterAssets.has(slug))) : bundled);
  if (productionLibrary) {
    for (const {row} of classics.values()) {
      if (!catalog.some(s => s.slug === row.slug)) catalog.push(row);
    }
  }
  const packs = catalog
    .map(entry => {
      const {slug, id, name, category, author, sizeBytes, license, status, previewRef, palette, bio, clipFiles, included, localOnly} = entry;
      const local = path.join(desktopDir, '..', '..', 'assets', 'store_previews', slug, 'preview.png');
      const offlineStarter = bundledEditions.has(slug) && !alreadyInstalled(slug, available);
      const packDir = shellDexDirectory(slug, included || offlineStarter);
      const localPreview = !portableDesktop && fs.existsSync(local);
      const directory = included || available.has(slug) ? packDir : localPreview ? path.dirname(local) : null;
      const prepared = available.has(slug) && require('./pack_clips').readPackManifest(packDir).resolution;
      let localActions = [];
      if (directory) {
        try {
          localActions = fs.readdirSync(directory, {withFileTypes:true})
            .filter(f => f.isFile() && /^[a-z0-9][a-z0-9_-]{0,79}\.gif$/.test(f.name))
            .map(f => f.name.slice(0, -4)).sort().slice(0, 512);
        } catch { /* The edition may have been removed while browsing. */ }
      }
      return {slug, id, name, category, author, sizeBytes, license, status, previewRef, included, localOnly,
        ...cardMetadata(entry, shellDex.downloads), localActions, classicRef:entry.classicRef,
        installedHeight:delivery.heights.includes(prepared?.height) ? prepared.height : undefined,
        upscaled:prepared?.upscaled === true,
        installed: Boolean(included || alreadyInstalled(slug, available)), archived: !included && roster.resolve(slug) !== slug,
        aura: palette?.accent, bio, clipFiles,
        classicPreview: entry.classicRef ? (portableDesktop ? 'preview' : 'source') : undefined,
        installedPreview: available.has(slug) && fs.existsSync(path.join(packDir, 'preview.png')),
        localPreview};
    });
  return {offline, packs};
});

ipcMain.handle('install-shell-module', async (event, slugArg) => {
  validateSenderFrame(event);
  const rawSlug = typeof slugArg === 'object' && slugArg ? slugArg.slug : slugArg;
  const slug = String(rawSlug || '').trim().toLowerCase();
  if (!/^[a-z0-9_]+$/.test(slug)) {
    return { success: false, error: 'Invalid modular shell slug.' };
  }

  const repoRoot = path.join(desktopDir, '..', '..');
  // Only install validated ZIPs or the pinned classic sources shown in Browse.
  const entry = shellDex.current()?.shells.find(s => s.slug === slug && roster.resolve(slug) === slug);
  const classic = !entry && productionLibrary && classics.has(slug);
  if (!entry && !classic) {
    return { success: false, error: 'This shell is unavailable. Refresh the community catalog.' };
  }

  if (alreadyInstalled(slug, new Set(listAvailableCharacterDirs()))) {
    return {success:false, error:'This shell is already available locally.'};
  }
  try {
    const height = delivery.check(slugArg?.height ?? delivery.defaultHeight);
    const progress = shellProgress(event, slug, height);
    let resolution;
    if (classic) {
      resolution = await installClassic(slug, installedRoot, height, progress);
    } else {
      const archive = delivery.archiveFor(entry,height);
      const siblingZip = ['Shelldex','GhostShell-shell-packs'].map(dir =>
        path.join(repoRoot, '..', dir, archive.zipFile)).find(file => fs.existsSync(file));
      resolution = await installPack(entry, installedRoot, siblingZip, fetch, height, progress);
    }

    const {shells} = shellModuleSnapshot();
    const installedPackDirs = listInstalledPackDirs();
    const localImportedPackDirs = listLocalImportedPackDirs();
    const strictInstalledPackDirs = listStrictlyInstalledPackDirs();
    const availableDirs = listAvailableCharacterDirs();
    const payload = {
      type: 'shell-module-installed', resolution,
      shells: shells.filter(s => s.slug === slug),
      slug,
      installedPackDirs,
      installedDirs: installedPackDirs,
      localImportedPackDirs,
      strictInstalledPackDirs,
      availableDirs
    };
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard-message', payload);
    }
    displays.broadcast(payload);
    return { ...payload, success: true, ok: true };
  } catch (err) {
    return { success: false, ok: false, slug, error: err.message };
  }
});

ipcMain.handle('uninstall-shell-module', async (event, slugArg) => {
  validateSenderFrame(event);
  const rawSlug = typeof slugArg === 'object' && slugArg ? slugArg.slug : slugArg;
  const slug = String(rawSlug || '').trim().toLowerCase();
  if (!/^[a-z0-9_]+$/.test(slug)) {
    return { success: false, ok: false, error: 'Invalid modular shell slug.' };
  }
  const destDir = path.join(installedRoot, slug);
  if (fs.existsSync(destDir)) {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
  const installedPackDirs = listInstalledPackDirs();
  const localImportedPackDirs = listLocalImportedPackDirs();
  const strictInstalledPackDirs = listStrictlyInstalledPackDirs();
  const availableDirs = listAvailableCharacterDirs();
  const payload = {
    type: 'shell-module-uninstalled',
    slug,
    installedPackDirs,
    installedDirs: installedPackDirs,
    localImportedPackDirs,
    strictInstalledPackDirs,
    availableDirs
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dashboard-message', payload);
  }
  displays.broadcast(payload);
  return {
    success: true,
    ok: true,
    slug,
    installedPackDirs,
    installedDirs: installedPackDirs,
    localImportedPackDirs,
    strictInstalledPackDirs,
    availableDirs
  };
});

function isTrustedSenderFrame(event) {
  try {
    validateSenderFrame(event);
    return true;
  } catch (_) {
    return false;
  }
}

// IPC Handlers
ipcMain.on('window-minimize', (event) => {
  if (!isTrustedSenderFrame(event)) return;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
});

ipcMain.on('window-maximize', (event) => {
  if (!isTrustedSenderFrame(event)) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-is-maximized', async (event) => {
  validateSenderFrame(event);
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow.isMaximized();
  }
  return false;
});

ipcMain.on('window-set-bounds', (event, bounds) => {
  if (!isTrustedSenderFrame(event)) return;
  if (mainWindow && !mainWindow.isDestroyed() && bounds) {
    const cur = mainWindow.getBounds();
    const newBounds = {
      x: typeof bounds.x === 'number' ? Math.round(bounds.x) : cur.x,
      y: typeof bounds.y === 'number' ? Math.round(bounds.y) : cur.y,
      width: Math.max(800, Math.round(bounds.width || cur.width)),
      height: Math.max(520, Math.round(bounds.height || cur.height))
    };
    mainWindow.setBounds(newBounds);
  }
});

ipcMain.handle('window-get-bounds', async (event) => {
  validateSenderFrame(event);
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow.getBounds();
  }
  return { x: 0, y: 0, width: 1180, height: 780 };
});

ipcMain.handle('get-display-topology', async (event) => {
  validateSenderFrame(event);
  return getCurrentDisplayTopology(displays.forSender(event.sender)?.id);
});

ipcMain.handle('get-desktop-windows', async (event) => {
  validateSenderFrame(event);
  if (!canTrackWindows()) return { success: false, windows: [], activeWindow: null };
  if (process.platform === 'darwin' || (process.platform === 'win32' && !taskbarTrackerProc)) {
    await refreshWindowList();
  }
  const windows = canTrackWindows() ? motionBounds(latestDesktopWindows) : [];
  const activeWindow = windows.find(w => w.isForeground) || windows[0] || null;
  return { success: true, windows, activeWindow };
});

ipcMain.on('window-close', (event) => {
  if (!isTrustedSenderFrame(event)) return;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});

ipcMain.on('focus-dashboard', (event) => {
  if (!isTrustedSenderFrame(event)) return;
  showAndFocusDashboard();
});

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (!isTrustedSenderFrame(event)) return;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) {
    win.setIgnoreMouseEvents(ignore, options);
  }
});

ipcMain.on('broadcast-to-overlay', (event, data) => {
  if (!isTrustedSenderFrame(event)) return;
  const owner = displays.owner(data?.shellId);
  if (owner && !owner.win.isDestroyed()) owner.win.webContents.send('overlay-message', data);
  else displays.broadcast(data);
});

ipcMain.on('overlay-ready', event => {
  if (!isTrustedSenderFrame(event)) return;
  const panel = displays.forSender(event.sender);
  if (!panel) return;
  panel.ready = true;
  displays.sync(panel);
  trayPanel?.refresh();
});

ipcMain.on('shell-display-drop', (event, shellId) => {
  if (!isTrustedSenderFrame(event)) return;
  const dest = displays.destination(event.sender, shellId);
  if (!dest) return;
  const target = createOverlayWindow(dest.id);
  displays.assign(target, shellId, { x: dest.x, y: dest.y });
  displays.sync(target);
  trayPanel?.refresh();
});

ipcMain.on('broadcast-to-dashboard', (event, data) => {
  if (!isTrustedSenderFrame(event)) return;
  if (data && data.type === 'shell-transformed' && data.fromShellId && data.toShellId) {
    if (deployedShells.has(data.fromShellId)) {
      const panel = displays.owner(data.fromShellId);
      if (panel) {
        panel.shells.delete(data.fromShellId);
        panel.shells.add(data.toShellId);
      }
      deployedShells.delete(data.fromShellId);
      deployedShells.add(data.toShellId);
      updateTrayIcon();
    }
    if (data.wasActive) {
      saveSettings({ active_shell_id: data.toShellId });
    }
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (data && (data.type === 'open-tab' || data.type === 'focus-dashboard')) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    mainWindow.webContents.send('dashboard-message', data);
  }
});

// Serialize grants here so the dashboard and overlay cannot double-count
// a shared event or overwrite the other shell's progress.
ipcMain.on('shell-activity', (event, activity) => {
  if (!isTrustedSenderFrame(event)) return;
  const settings = loadSettings();
  const grant = ShellGrowth.grant(settings, activity);
  if (grant) publishGrowth(settings, grant, event.sender);
});

function publishGrowth(settings, grant, sender) {
  const shell_growth = { ...settings.shell_growth, [grant.id]: grant.entry };
  if (!saveSettings({ shell_growth }).success) {
    cachedSettings = settings;
    return false;
  }
  const windows = [mainWindow, ...Array.from(displays.panels.values(), p => p.win)];
  for (const win of windows) {
    if (!win || win.isDestroyed()) continue;
    const channel = win === mainWindow ? 'dashboard-message' : 'overlay-message';
    win.webContents.send(channel, { type: 'shell-growth', grant, feedback: win.webContents === sender });
  }
  return true;
}

// Only borrow the hub for the reveal. A hidden or closed dashboard must not
// become a permanent new window, nor should a reveal switch tabs or redeploy.
let growthReady = false;
let evolutionSession = null;
let evolutionToken = 0;
function finishEvolution() {
  const session = evolutionSession;
  if (!session) return;
  evolutionSession = null;
  clearTimeout(session.timeout);
  for (const { win } of displays.panels.values()) {
    if (!win.isDestroyed()) win.webContents.send('overlay-message', {
      type: 'shell-evolution-ended', id: session.id, token: session.token
    });
  }
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (session.restore === 'closed') mainWindow.close();
  else if (session.restore === 'minimized') mainWindow.minimize();
  else if (session.restore === 'hidden') mainWindow.hide();
}

function presentEvolution() {
  if (!growthReady || !evolutionSession || evolutionSession.started) return;
  const settings = loadSettings();
  const { id, token } = evolutionSession;
  const grant = ShellGrowth.evolve(settings, id);
  if (!grant) return finishEvolution();
  evolutionSession.started = true;
  if (!publishGrowth(settings, { ...grant, token }, mainWindow.webContents)) finishEvolution();
}

ipcMain.on('shell-evolution', (event, message) => {
  if (!isTrustedSenderFrame(event)) return;
  const hub = mainWindow?.webContents === event.sender;
  if (hub && message?.action === 'ready') {
    growthReady = true;
    return presentEvolution();
  }
  if (hub && message?.action === 'finish' && evolutionSession?.token === message.token) {
    return finishEvolution();
  }
  if (message?.action !== 'start' || evolutionSession || !ShellGrowth.evolve(loadSettings(), message.id)) return;
  if (!hub && displays.owner(message.id)?.win.webContents !== event.sender) return;
  const restore = !mainWindow || mainWindow.isDestroyed() ? 'closed'
    : mainWindow.isMinimized() ? 'minimized' : !mainWindow.isVisible() ? 'hidden' : 'visible';
  // A renderer crash or reload must never leave a companion suspended.
  evolutionSession = { id: message.id, token: ++evolutionToken, restore, timeout: setTimeout(finishEvolution, 18000) };
  if (restore === 'closed') createMainWindow(true);
  else showAndFocusDashboard();
  presentEvolution();
});

const liveApprovals = new Map();
const pendingApprovals = new WeakMap();
// Secrets and abort handles stay in the host. Provider selection, request format,
// retry eligibility, token accounting and response filtering belong to Rust.
function providerKeys() {
  return {
    gemini: cachedSettings.gemini_api_key || process.env.GEMINI_API_KEY,
    openrouter: cachedSettings.openrouter_api_key || process.env.OPENROUTER_API_KEY
  };
}

function availability(keys) {
  return { gemini: !!keys.gemini, openrouter: !!keys.openrouter };
}

function providerForLive() {
  return runtime.call('runtime.provider.live', availability(providerKeys()));
}

async function providerRequest(input, signal) {
  const keys = providerKeys();
  const params = { ...input, ...availability(keys) };
  for (const retry of [false, true]) {
    if (signal?.aborted) return { cancelled: true };
    const plan = runtime.call('runtime.provider.prepare', { ...params, retry });
    if (plan.error) return { success: false, error: plan.error };
    if (plan.local) return null;
    const headers = { 'Content-Type': 'application/json' };
    if (plan.provider === 'gemini') headers['x-goog-api-key'] = keys.gemini;
    else headers.Authorization = 'Bearer ' + keys.openrouter;
    try {
      const response = await fetch(plan.url, {
        method: 'POST', headers, signal, redirect: 'error', body: JSON.stringify(plan.body)
      });
      if (response.ok) {
        const data = await response.json();
        if (signal?.aborted) return { cancelled: true };
        const result = runtime.call('runtime.provider.decode', {
          kind: params.kind, provider: plan.provider, model: plan.model, data
        });
        if (result) return result;
      }
    } catch (_) {
      // Never log request bodies, provider responses or credentials.
    }
    if (signal?.aborted) return { cancelled: true };
    if (!plan.retry) break;
  }
  if (!signal) return null;
  return { success: false, error: 'No reply from the selected model. Check your connection and API key, then try again.' };
}

function revokeLive(sender) {
  pendingApprovals.delete(sender);
  liveApprovals.get(sender)?.abort.abort();
  liveApprovals.delete(sender);
}
ipcMain.handle('perception-session', async (event, {start} = {}) => {
  validateSenderFrame(event);
  const sender = event.sender;
  revokeLive(sender);
  if (!start) return true;
  if (!displays.forSender(sender) || mainPermissionGate.privacyShieldPaused) return false;
  const pending = {};
  pendingApprovals.set(sender,pending);
  const provider = providerForLive();
  const {response} = await electron.dialog.showMessageBox({
    type:'question', buttons:['Cancel', 'Start Live Share'], defaultId:0, cancelId:0,
    message:'Allow automatic screen analysis this session?',
    detail:provider + '. Screen snapshots may include visible text and other apps. ' +
      (provider === 'On-device only' ? 'Frames stay on this computer.' : 'Snapshots go to this provider for analysis.') +
      ' Stop with Live Share or the privacy shield. Proactive comments follow your Activity settings.'
  });
  if (pendingApprovals.get(sender) !== pending) return false;
  pendingApprovals.delete(sender);
  if (response !== 1 || sender.isDestroyed() || provider !== providerForLive() ||
      !mainPermissionGate.evaluateAccess('liveshare',{userInitiated:true}).allowed) return false;
  const abort = new AbortController();
  const clear = () => revokeLive(sender);
  sender.once('destroyed',clear);
  sender.once('did-start-navigation',clear);
  abort.signal.addEventListener('abort', () => {
    sender.removeListener('destroyed',clear);
    sender.removeListener('did-start-navigation',clear);
  });
  liveApprovals.set(sender,{provider,abort});
  return true;
});

ipcMain.handle('window-play', async (event, request = {}) => {
  validateSenderFrame(event);
  const {dialog,systemPreferences,Notification,powerMonitor} = electron;
  if (request.action === 'nudge' ? !displays.forSender(event.sender) :
      event.sender !== mainWindow?.webContents) return {ok:false};
  const context = {
    windows:()=>latestDesktopWindows,
    allowed:()=>canTrackWindows() && cachedSettings?.allow_window_nudges === true &&
      (request.action !== 'nudge' || (powerMonitor.getSystemIdleTime() >= 4 &&
        cachedSettings.auto_window_visits !== false && !cachedSettings.do_not_disturb)),
    sensitive:w=>mainPermissionGate.isWindowTitleSensitive(w.title || ''),
    confirm:async name=>{
      const result=await dialog.showMessageBox(mainWindow,{
        type:'question',buttons:['Cancel','Allow this session'],defaultId:0,cancelId:0,
        message:'Allow small background window movements for '+name+'?',
        detail:'One 12 px step at most every ten minutes. Undo unchanged windows under Activity.'
      });
      if(result.response!==1)return false;
      return process.platform!=='darwin' || systemPreferences.isTrustedAccessibilityClient(true);
    },
    notify:()=>{
      if (!Notification.isSupported())return;
      const note=new Notification({title:'GhostShell moved a background window',body:'Click to undo. Restore all in Activity.',silent:true});
      note.once('click',()=>windowPlay.run('undo',{},context));
      note.show();
    }
  };
  return windowPlay.run(request.action,request,context);
});

// Only receive rectangles from our own UI. No page content or accessibility text.
ipcMain.handle('component-surfaces', async (event, placement) => {
  validateSenderFrame(event);
  // Direct placement necessarily moves the mouse. Only automatic
  // exploration needs a pause. This IPC never takes a screenshot.
  if (!displays.forSender(event.sender) || !canTrackWindows() ||
      cachedSettings?.window_exploration === 'edges' ||
      (placement !== true && electron.powerMonitor.getSystemIdleTime()<3)) return null;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) {
    const win = {...mainWindow.getContentBounds(), hwnd:-100, isForeground:true, zIndex:-1};
    const items = await mainWindow.webContents.executeJavaScriptInIsolatedWorld(812,[{code:`
      Array.from(document.querySelectorAll('dialog[open], [role="dialog"], .modal-content, .settings-card, .card, .slider-group'))
        .filter(el=>!el.contains(document.activeElement) && el.getClientRects().length)
        .map(el=>{
          const {x,y,width,height}=el.getBoundingClientRect();
          if(width<130 || height<48 || x<0 || y<60 || x+width>innerWidth || y+height>innerHeight)return null;
          const top=document.elementFromPoint(x+width/2,y+5);
          if(!top || !el.contains(top) || top.closest('button,input,textarea,a,[contenteditable]'))return null;
          return {x,y,width,height,left:true,right:true};
        }).filter(Boolean).slice(0,12)
    `}]);
    if (canTrackWindows() && mainWindow?.isFocused())return {id:win.hwnd,win,items};
  }
  const cache=liveApprovals.get(event.sender)?.panels;
  const front=latestDesktopWindows.find(w=>w.isForeground);
  if(!front || mainPermissionGate.isWindowTitleSensitive(front.title||''))return null;
  const page=await require('./host/component_surfaces').browserSurfaces(front);
  if(!canTrackWindows() || latestDesktopWindows.find(w=>w.isForeground)?.hwnd!==front.hwnd)return null;
  if(page)return page;
  if(cache && front && front.hwnd===cache.id && Date.now()-cache.time<6000 &&
     front.width===cache.width && front.height===cache.height)return cache;
  return null;
});

ipcMain.handle('physical-plan', (event, input) => {
  validateSenderFrame(event);
  return runtime.plan(input);
});

ipcMain.handle('physical-policy', event => {
  validateSenderFrame(event);
  return runtime.info();
});

ipcMain.handle('get-settings', async (event) => {
  validateSenderFrame(event);
  return loadSettings();
});

ipcMain.handle('save-settings', async (event, settings) => {
  validateSenderFrame(event);
  // A settings form can still hold an older snapshot of the host-owned ledger.
  if (settings && Object.hasOwn(settings, 'shell_growth')) delete settings.shell_growth;
  const patch = settings?.shell_scale_overrides;
  if (patch) {
    const cur = loadSettings();
    const sizes = new ShellSizes(cur.scale, cur.shell_scale_overrides);
    sizes.merge(patch);
    const saved = saveSettings({ ...settings, shell_scale_overrides: sizes.overrides });
    if (!saved.success) return saved;
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents !== event.sender) {
      mainWindow.webContents.send('dashboard-message', { type: 'shell-sizes', patch });
    }
    displays.broadcast({ type: 'settings-updated', settings }, event.sender);
    return saved;
  }
  const res = saveSettings(settings);
  if (res.success && settings.type_along !== undefined) keyActivity.update(
    settings.type_along === true && !!overlayWindow && !overlayWindow.isDestroyed() && !isTestRun);
  // Propagate to overlay if active
  displays.broadcast({ type: 'settings-updated', settings });
  return res;
});

ipcMain.handle('get-deployed-shells', async (event) => {
  validateSenderFrame(event);
  const panel = displays.forSender(event.sender);
  return Array.from(panel ? panel.shells : deployedShells);
});

// Only the dashboard can submit artwork. The renderer never supplies a path,
// a pack manifest or the bytes written at the final approval step.
const loom = require('./shell_loom');
const loomDrafts = new WeakMap();
ipcMain.handle('loom-preview', async (event, action, input) => {
  validateSenderFrame(event);
  if (event.sender !== mainWindow?.webContents || !loom.keys.includes(action)) throw Error('Invalid preview request.');
  const draft = loomDrafts.get(event.sender) || {};
  if (draft.busy) throw Error('Wait for the current preview.');
  loomDrafts.set(event.sender, draft);
  draft.busy = true;
  try {
    const bytes = input === 'sample'
      ? loom.readSource(path.join(desktopDir, '..', '..', 'assets', 'characters', 'ghostshell'), action)
      : input instanceof Uint8Array && input.byteLength <= loom.plan.limit ? Buffer.from(input) : null;
    const result = await loom.render(action, bytes);
    const token = require('node:crypto').randomUUID();
    draft[action] = { ...result, token };
    return { token, frames: result.frames, src: 'data:image/gif;base64,' + result.gif.toString('base64') };
  } catch (error) {
    return { error: error.message };
  } finally {
    draft.busy = false;
  }
});

ipcMain.handle('loom-create', (event, name, tokens) => {
  validateSenderFrame(event);
  if (event.sender !== mainWindow?.webContents) throw Error('Invalid creation request.');
  const draft = loomDrafts.get(event.sender);
  if (!draft || draft.busy || !loom.keys.every(key => draft[key] && draft[key].token === tokens?.[key])) {
    return { error: 'Review each motion again before deploying.' };
  }
  try {
    const shell = loom.install(name, draft);
    loomDrafts.delete(event.sender);
    return deployLocalShell(shell);
  } catch (error) {
    return { error: error.message };
  }
});

function deployFromCommandLine(argv) {
  const arg = argv.find(value => value.startsWith('--loom-deploy='));
  if (!arg) return;
  try {
    deployLocalShell(loom.installed(arg.slice('--loom-deploy='.length)));
  } catch (error) {
    console.warn('[ShellLoom]', error.message);
  }
}

function deployLocalShell({slug, name, target}) {
  const id = slug + '_shimeji';
  return deployShell(id, {
    id, slug, name, shortName: name, category: 'BYO Pack', installed: true,
    packSource: 'local_imported', assetBasePath: '../../packs/local_imported/' + slug,
    capabilities: inspectPackCapabilities(target)
  });
}

ipcMain.handle('deploy-shell', async (event, shellId) => {
  validateSenderFrame(event);
  return deployShell(shellId);
});

function deployShell(shellId, localPack) {
  if (roster.isArchived(shellId)) {
    const target = roster.activeId(shellId, installedStarter);
    if (!target || localPack) return { deployed: false, shellId, error: 'Archived shell edition.' };
    shellId = target;
  }
  console.log(`[GhostShell Electron] Deploying shell: ${shellId}`);
  const panel = createOverlayWindow();
  deployedShells.add(shellId);
  displays.assign(panel, shellId);
  updateTrayIcon();
  // A cold panel hydrates its local set after loading the pack registry.
  if (panel.ready) {
    panel.win.webContents.send('overlay-message', {
      type: 'deploy-shell', localPack, shellId, deployedShells: [...panel.shells]
    });
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dashboard-message', {
      type: 'shell-deployed',
      localPack,
      shellId,
      deployed: true,
      deployedShells: Array.from(deployedShells)
    });
  }

  return { deployed: true, shellId, deployedShells: Array.from(deployedShells) };
}

ipcMain.handle('recall-shell', async (event, shellId) => {
  validateSenderFrame(event);
  return recallShell(shellId);
});

function recallShell(shellId) {
  shellId = roster.resolve(shellId) || shellId;
  console.log(`[GhostShell Electron] Recalling shell: ${shellId}`);
  deployedShells.delete(shellId);
  const panel = displays.owner(shellId);
  if (panel) displays.remove(panel, shellId);
  updateTrayIcon();

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dashboard-message', {
      type: 'shell-recalled',
      shellId,
      deployed: false,
      deployedShells: Array.from(deployedShells)
    });
  }

  return { deployed: false, shellId, deployedShells: Array.from(deployedShells) };
}

ipcMain.handle('trigger-action', async (event, { shellId, action, options }) => {
  validateSenderFrame(event);
  console.log(`[GhostShell Electron] Triggering action ${action} for shell: ${shellId}`);
  const win = displays.owner(shellId)?.win || overlayWindow;
  if (win && !win.isDestroyed()) {
    win.webContents.send('overlay-message', {
      type: 'action',
      shellId,
      action,
      options: (options && typeof options === 'object') ? options : {}
    });
  }
  return { action, options: options || {}, timestamp: Date.now() };
});

ipcMain.handle('sensory-get-permissions', async (event) => {
  validateSenderFrame(event);
  return mainPermissionGate.getSnapshot();
});

ipcMain.handle('sensory-set-permission', async (event, { modalityId, state } = {}) => {
  validateSenderFrame(event);
  try {
    if (['screenshot', 'video', 'liveshare'].includes(modalityId) && ['GRANTED', 'SESSION_ONLY'].includes(state)
        && !mainPermissionGate.privacyShieldPaused && !await mediaAccess.screen({
          interactive: true, detail: 'Allow the companion to observe your display while this channel is enabled?'
        })) {
      return { success: false, error: 'Screen access was not granted.', config: mainPermissionGate.getSnapshot() };
    }
    const updated = mainPermissionGate.setPermission(modalityId, state);
    if(modalityId==='liveshare' && !mainPermissionGate.evaluateAccess('liveshare',{userInitiated:true}).allowed)
      for(const sender of liveApprovals.keys())revokeLive(sender);
    const persisted = mainPermissionGate.toPersistedObject();
    saveSettings({ sensory_permissions_config: persisted });
    displays.broadcast({ type: 'sensory-permissions-updated', config: mainPermissionGate.getSnapshot() });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard-message', { type: 'sensory-permissions-updated', config: mainPermissionGate.getSnapshot() });
    }
    return { success: true, modalityId, state: updated, config: mainPermissionGate.getSnapshot() };
  } catch (err) {
    return { success: false, errorCode: err.code || 'PERMISSION_ERROR', error: err.message };
  }
});

ipcMain.handle('sensory-set-privacy-shield', async (event, { paused } = {}) => {
  validateSenderFrame(event);
  const next = mainPermissionGate.setPrivacyShieldPaused(Boolean(paused));
  if(paused){windowPlay.reset();for(const sender of liveApprovals.keys())revokeLive(sender)}
  resetWindowTracking();
  const persisted = mainPermissionGate.toPersistedObject();
  saveSettings({ sensory_permissions_config: persisted });
  displays.broadcast({ type: 'sensory-permissions-updated', config: mainPermissionGate.getSnapshot() });
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dashboard-message', { type: 'sensory-permissions-updated', config: mainPermissionGate.getSnapshot() });
  }
  return { success: true, privacyShieldPaused: next, config: mainPermissionGate.getSnapshot() };
});

ipcMain.handle('capture-screen-thumbnail', async (event, options = {}) => {
  validateSenderFrame(event);
  try {
    const modalityId = options?.surfaceScan ? 'screenshot' : (options?.modalityId || 'screenshot');
    const sharing = modalityId === 'liveshare';
    const consent = sharing ? liveApprovals.get(event.sender) : null;
    const denied = () => sharing && (!consent || consent !== liveApprovals.get(event.sender) ||
      consent.provider !== providerForLive() || mainPermissionGate.privacyShieldPaused);
    const stopped = {success:false, errorCode:'LIVE_SHARE_ENDED', error:'Start Live Share to resume analysis.'};
    if (denied()) return stopped;
    const activeWindowTitle = sharing ? '' : (options && options.activeWindowTitle) || '';
    const verdict = mainPermissionGate.evaluateAccess(modalityId, {
      activeWindowTitle,
      userInitiated: Boolean(options && options.userInitiated)
    });
    if (!verdict.allowed) {
      return {
        success: false,
        errorCode: verdict.code,
        error: verdict.message
      };
    }

    if (options.surfaceScan && !canTrackWindows()) {
      return { success: false, error: 'Turn on Window sensing in Settings → General to scan for ledges.' };
    }
    if (process.platform === 'darwin') await queryMacDesktopWindows(Boolean(options.surfaceScan));

    const maxEdge = Number(options && options.maxEdge) || 0;
    const maxWidth = (options && options.maxWidth) || (maxEdge > 0 ? maxEdge : 1024);
    const maxHeight = (options && options.maxHeight) || (maxEdge > 0 ? Math.round(maxEdge * 9 / 16) : 576);
    const quality = (options && options.quality) || 72;

    // Keep sensitive-window redaction for separately requested captures even
    // when motion tracking is off. Never publish or cache that one-shot result.
    const tracking = canTrackWindows();
    const sourceWindows = tracking ? latestDesktopWindows : await readWindowList();
    const foreground = sourceWindows.find(w => w.isForeground) || sourceWindows[0];
    const windows = tracking ? sourceWindows : [];
    const activeWindow = tracking ? foreground || null : null;
    const foregroundTitle = activeWindowTitle || foreground?.title || '';
    if (foregroundTitle && mainPermissionGate.isWindowTitleSensitive(foregroundTitle) && (sharing || !options.ignoreWindowRedaction)) {
      return {
        success: false,
        errorCode: 'SENSITIVE_WINDOW_REDACTED',
        error: 'Foreground sensitive window detected; screen capture automatically paused for privacy.'
      };
    }

    if (options.surfaceScan && !windows.length) return { success: true, windows, panels: [] };
    // Clip and Live Share ask once at session start, never once per frame.
    const allowed = await mediaAccess.screen({
      interactive: options.userInitiated === true,
      surfaceScan: options.surfaceScan === true,
      confirmed: modalityId === 'liveshare' || modalityId === 'video',
      detail: options.surfaceScan && process.platform === 'win32'
        ? 'Inspect the current display locally to find panel edges. No image will be sent.' : undefined
    });
    const screenAccessStatus = mediaAccess.status('screen');
    if (!allowed) {
      if (options.surfaceScan) return { success: true, windows, panels: [], boundsOnly: true, screenAccessStatus };
      const mac = process.platform === 'darwin';
      return {
        success: false, screenAccessStatus, windows, activeWindow,
        errorCode: mac ? 'MACOS_SCREEN_PERMISSION_REQUIRED' : 'SCREEN_PERMISSION_REQUIRED',
        error: mac ? 'Allow Screen Recording in System Settings, then reopen GhostShell and retry.' : 'Screen capture cancelled.'
      };
    }
    const current = mainPermissionGate.evaluateAccess(modalityId, { activeWindowTitle: foregroundTitle, userInitiated: options.userInitiated === true });
    if (!current.allowed) return { success: false, errorCode: current.code, error: current.message };
    if (denied()) return stopped;
    let sources;
    try {
      sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: maxWidth, height: maxHeight }
      });
    } catch (err) {
      if (options.surfaceScan) return { success: true, windows, panels: [], boundsOnly: true };
      throw err;
    }

    if (sources && sources.length > 0) {
      let selectedSource = sources[0];
      try {
        if (screen && typeof screen.getCursorScreenPoint === 'function' && typeof screen.getDisplayNearestPoint === 'function') {
          const targetDisplay = options.surfaceScan && activeWindow
            ? screen.getDisplayMatching(activeWindow)
            : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
          if (targetDisplay && targetDisplay.id !== undefined) {
            const matched = sources.find(s => String(s.display_id) === String(targetDisplay.id));
            if (matched) selectedSource = matched;
          }
        }
      } catch (_) {}

      if (denied()) return stopped;
      if (sharing && tracking && foreground?.hwnd !== (latestDesktopWindows.find(w=>w.isForeground) || latestDesktopWindows[0])?.hwnd)
        return stopped;
      const thumb = selectedSource.thumbnail;
      const thumbSize = thumb ? thumb.getSize() : { width: 0, height: 0 };
      if (options.surfaceScan) {
        // Analyze only on explicit request. Do not encode, store or send pixels to the renderer.
        const display = screen.getAllDisplays().find(d => String(d.id) === String(selectedSource.display_id));
        const eligible = display && activeWindow === windows[0] && thumb && !thumb.isEmpty();
        const panels = eligible ? require('./window_panels.js').findPanelLedges(
          thumb.toBitmap(), thumbSize.width, thumbSize.height, display.bounds, activeWindow
        ) : [];
        return { success: true, windows, panels, panelWindowId: activeWindow?.hwnd, boundsOnly: !eligible };
      }
      const live=liveApprovals.get(event.sender);
      if(live && modalityId==='liveshare' && activeWindow?.isForeground && tracking &&
         cachedSettings?.window_exploration!=='edges' && thumb && !thumb.isEmpty()){
        const display=screen.getAllDisplays().find(d=>String(d.id)===String(selectedSource.display_id));
        if(display)live.panels={id:activeWindow.hwnd,width:activeWindow.width,height:activeWindow.height,time:Date.now(),
          items:require('./window_panels').findPanelLedges(thumb.toBitmap(),thumbSize.width,thumbSize.height,display.bounds,activeWindow)};
      }
      const jpegBuffer = (thumb && !thumb.isEmpty()) ? thumb.toJPEG(quality) : Buffer.alloc(0);
      if (!jpegBuffer || jpegBuffer.length < 32 || thumbSize.width <= 0 || thumbSize.height <= 0) {
        return {
          success: false,
          errorCode: process.platform === 'darwin' ? 'MACOS_SCREEN_PERMISSION_REQUIRED' : 'EMPTY_SCREEN_CAPTURE',
          screenAccessStatus,
          windows,
          activeWindow,
          error: process.platform === 'darwin'
            ? 'Screen capture returned an empty frame. Grant Screen Recording permission in System Settings -> Privacy & Security -> Screen & System Audio Recording, then relaunch.'
            : 'Screen capture returned an empty frame.'
        };
      }
      const base64Data = jpegBuffer.toString('base64');
      return {
        success: true,
        data: `data:image/jpeg;base64,${base64Data}`,
        width: thumbSize.width,
        height: thumbSize.height,
        bytes: jpegBuffer.length,
        screenAccessStatus,
        windows,
        activeWindow,
        timestamp: Date.now()
      };
    }
    if (options.surfaceScan) return { success: true, windows, panels: [], boundsOnly: true };
    return { success: false, error: 'No screen sources available', windows, activeWindow };
  } catch (err) {
    console.error('[GhostShell Electron] Error capturing screen thumbnail:', err);
    return { success: false, error: err.message };
  }
});

let dictating = false;
ipcMain.handle('start-dictation', async event => {
  validateSenderFrame(event);
  const win = BrowserWindow.fromWebContents(event.sender);
  const focused = () => win && !win.isDestroyed() && win.isFocused() && (win === mainWindow || displays.forSender(event.sender));
  if (!focused() || dictating) return false;
  if (process.platform === 'darwin') {
    // macOS Dictation handles its own authorization, audio and insertion.
    Menu.sendActionToFirstResponder('startDictation:');
    return true;
  }
  if (process.platform !== 'win32') return false;
  dictating = true;
  try {
    if (!await mediaAccess.microphone('Windows Speech Recognition will listen for one phrase for up to 10 seconds and insert it in your draft.')) return false;
    if (!focused()) return false;
    // Local recognition only. The command is fixed and receives no renderer input.
    const script = [
      "$ErrorActionPreference = 'Stop'",
      '[Console]::OutputEncoding = [Text.Encoding]::UTF8',
      'Add-Type -AssemblyName System.Speech',
      '$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine',
      'try {',
      '  $engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))',
      '  $engine.SetInputToDefaultAudioDevice()',
      '  $result = $engine.Recognize([TimeSpan]::FromSeconds(8))',
      '  if ($result) { [Console]::Write($result.Text) }',
      '} finally { $engine.Dispose() }'
    ].join('\n');
    const exe = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const text = await new Promise(resolve => {
      execFile(exe, ['-NoProfile', '-NonInteractive', '-Command', script],
        { windowsHide: true, timeout: 10000 }, (err, output) => resolve(err ? '' : output.trim()));
    });
    if (!focused() || !text) return false;
    event.sender.insertText(text);
    return true;
  } finally {
    dictating = false;
  }
});

// Scope cancellation to the originating window. Dashboard messages may omit requestId.
const pendingChats = new Map();
ipcMain.handle('cancel-chat-message', (event, requestId) => {
  validateSenderFrame(event);
  pendingChats.get(event.sender)?.get(requestId)?.abort();
});

ipcMain.handle('send-chat-message', async (event, payload = {}) => {
  validateSenderFrame(event);
  const { sender } = event;
  const { requestId } = payload;
  if (!requestId) return sendChatMessage(payload);
  const requests = pendingChats.get(sender) || new Map();
  pendingChats.set(sender, requests);
  const controller = new AbortController();
  requests.set(requestId, controller);
  const abort = () => controller.abort();
  sender.once('destroyed', abort);
  try {
    return await sendChatMessage(payload, controller.signal);
  } finally {
    sender.removeListener('destroyed', abort);
    requests.delete(requestId);
    if (!requests.size) pendingChats.delete(sender);
  }
});

async function sendChatMessage({
  shellId = 'ghostshell_shimeji',
  text = '',
  model = 'gemini-2.5-flash',
  consciousnessContext = '',
  personaBlock = '',
  screenshotBase64 = null,
  videoClipFrames = null,
  fileText = null,
  replyTo = null
}, signal) {
  const { user_name, user_relationship, user_priorities, character_cards, deployed_shells } = cachedSettings;
  const result = await providerRequest({
    kind: 'chat', model, shellId, text, consciousnessContext, personaBlock, replyTo, fileText,
    screenshotBase64, videoClipFrames, interactive: !!signal,
    profile: { user_name, user_relationship, user_priorities, character_cards: { [shellId]: character_cards?.[shellId] } }
  }, signal);
  if (result) return result;
  const captured = Boolean(screenshotBase64 || (Array.isArray(videoClipFrames) && videoClipFrames.length));
  if (captured && process.platform === 'darwin' && !latestDesktopWindows.length) {
    await queryMacDesktopWindows(false);
  }
  if (signal?.aborted) return { cancelled: true };
  const window = captured && (latestDesktopWindows.find(w => w?.isForeground) || latestDesktopWindows[0]);
  return runtime.call('runtime.provider.offline', {
    kind: 'chat', shellId, model, text, captured, title: window?.title,
    deployed: deployed_shells, draw: Math.random()
  });
}

ipcMain.handle('true-ai-query', async (event, { shellId = 'ghostshell_shimeji', screenshotBase64 = null, prompt = '', context = {} } = {}) => {
  validateSenderFrame(event);
  const queryStartMs = Date.now();
  if (process.platform === 'darwin' && (!context || !Array.isArray(context.windows) || context.windows.length === 0) && latestDesktopWindows.length === 0) {
    await queryMacDesktopWindows(false);
  }
  const deployedShells = Array.isArray(cachedSettings.deployed_shells) ? cachedSettings.deployed_shells : [];
  const approval = liveApprovals.get(event.sender);
  const approved = () => approval && liveApprovals.get(event.sender) === approval &&
    !approval.abort.signal.aborted && approval.provider === providerForLive() &&
    mainPermissionGate.evaluateAccess('liveshare', {userInitiated:true}).allowed;
  if (!approved()) return {success:false, revoked:true};
  if (approval.provider === 'On-device only') {
    const windows = Array.isArray(context?.windows) && context.windows.length ? context.windows : latestDesktopWindows;
    const window = context?.activeWindow || windows.find(w => w?.isForeground) || windows[0];
    const result = runtime.call('runtime.provider.offline', {
      kind: 'vision', shellId, deployed: deployedShells, paired: context?.hasDracoAndHarry,
      activity: context?.currentActivity, zen: context?.isZenMode, saliency: context?.saliencyScore,
      hour: new Date().getHours(), userInitiated: context?.userInitiated, window: !!window,
      title: context?.userInitiated ? window?.title : undefined, draw: Math.random(), ledgeDraw: Math.random()
    });
    return { ...result, latencyMs: Date.now() - queryStartMs, timestamp: Date.now() };
  }

  const result = await providerRequest({
    kind: 'vision', screenshotBase64, proactive: cachedSettings.visual_comments === 'proactive'
  }, approval.abort.signal);
  if (!approved()) return {success:false, revoked:true};
  if (!result?.success) return {success:false, error:'Vision analysis unavailable.'};
  return {...result, latencyMs: Date.now() - queryStartMs, timestamp: Date.now()};
});

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return;
  if (session && session.defaultSession) {
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
      callback(false);
    });
    session.defaultSession.setPermissionCheckHandler(() => false);
    require('./mascot_vectors').installMascotVectors(session.defaultSession.webRequest);
    require('./host/content_security').installContentSecurity(session.defaultSession.webRequest);
  }

  if (process.platform === 'darwin') {
    const dockIcon = loadAppIcon();
    if (dockIcon && !dockIcon.isEmpty() && app.dock && typeof app.dock.setIcon === 'function') {
      try { app.dock.setIcon(dockIcon); } catch (_) {}
    }
    if (typeof app.setAboutPanelOptions === 'function') {
      app.setAboutPanelOptions({
        applicationName: 'GhostShell',
        applicationVersion: '1.0.0',
        iconPath: path.join(desktopDir, 'assets', 'ghostshell.png')
      });
    }
    createMacApplicationMenu();
  }

  createMainWindow();
  createTray();

  const syncOverlayDisplayTopology = () => {
    trayPanel?.close();
    if (!displays.panels.size) return;
    const connected = new Set(screen.getAllDisplays().map(d => d.id));
    if (!connected.size) return;
    for (const panel of [...displays.panels.values()]) {
      const {id, win} = panel;
      if (win.isDestroyed()) continue;
      if (displays.separate && !connected.has(id)) {
        // Transfer ownership before retiring the old panel, retaining the
        // dashboard's deployment set and the other display's running actors.
        if (panel.shells.size) {
          const fallback = createOverlayWindow(screen.getPrimaryDisplay().id);
          for (const shellId of [...panel.shells]) displays.assign(fallback, shellId);
          displays.sync(fallback);
        }
        win.destroy();
        continue;
      }
      const topology = getCurrentDisplayTopology(id);
      const {bounds, workArea} = topology.monitors.find(m => m.isPrimary) || topology.monitors[0];
      const floorOffset = Math.max(0, bounds.y + bounds.height - workArea.y - workArea.height);
      win.setBounds(topology.virtualBounds);
      win.webContents.send('overlay-message', {
        type: 'display-metrics-updated', bounds: topology.virtualBounds, workArea, floorOffset, topology
      });
    }
  };

  screen.on('display-added', syncOverlayDisplayTopology);
  screen.on('display-removed', syncOverlayDisplayTopology);
  screen.on('display-metrics-changed', syncOverlayDisplayTopology);

  app.on('activate', () => {
    if (!trayPanel?.active) showAndFocusDashboard();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  runtime.close();
  keyActivity.update(false);
  stopTaskbarTracker();
});
