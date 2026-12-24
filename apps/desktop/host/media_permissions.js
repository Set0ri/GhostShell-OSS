'use strict';

const path = require('node:path').posix;
const runFile = require('node:util').promisify(require('node:child_process').execFile);
const screenSettings = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture';
const ghostShellIds = new Set(['com.ghostshell.oss.desktop', 'com.ghostshell.oss.desktop.dev']);

// The Electron host uses this at the point of use. No permission is requested
// by construction, and an operating-system grant never replaces the app's gate.
function mediaPermissions({ app, systemPreferences, dialog, shell, desktopCapturer }, platform = process.platform, run = runFile) {
  const mac = platform === 'darwin';
  const win = platform === 'win32';
  let requestingScreen = false;

  function status(kind) {
    if (!mac && !win) return 'granted';
    try { return systemPreferences.getMediaAccessStatus(kind); }
    catch { return 'unknown'; }
  }

  async function confirm(message, detail, action) {
    const result = await dialog.showMessageBox({
      type: 'question', message, detail, buttons: ['Cancel', action],
      cancelId: 0, defaultId: 0, noLink: true
    });
    return result.response === 1;
  }

  async function blocked(kind, state) {
    const screen = kind === 'screen';
    const name = screen ? 'Screen Recording' : 'Microphone';
    const restricted = state === 'restricted';
    const url = mac
      ? (screen ? screenSettings : 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone')
      : 'ms-settings:privacy-microphone';
    if (restricted) {
      await dialog.showMessageBox({ message: name + ' access is restricted on this device.', buttons: ['OK'] });
    } else if (await confirm(name + ' access is off', mac
      ? 'Enable GhostShell or Electron in Privacy & Security, then reopen the app and try again.'
      : 'Allow microphone access for desktop apps in Windows Settings, then try again.', 'Open Settings')) {
      await shell.openExternal(url);
    }
    return false;
  }

  async function microphone(detail) {
    const state = status('microphone');
    if (state === 'denied' || state === 'restricted') return blocked('microphone', state);
    if (mac && state === 'not-determined') {
      if (!await systemPreferences.askForMediaAccess('microphone')) return false;
    } else if (mac && state !== 'granted') {
      return false;
    }
    // Windows permits desktop apps as a group. Ask for this use even if enabled.
    return !win || confirm('Use your microphone?', detail, 'Start listening');
  }

  // Only the main process identifies the running bundle. Never reset a shared
  // Electron host, a terminal, or a bundle ID supplied by the renderer.
  async function scanBundleId(bundle) {
    try {
      const { stdout } = await run('/usr/bin/plutil', [
        '-extract', 'CFBundleIdentifier', 'raw', '-o', '-', path.join(bundle, 'Contents/Info.plist')
      ], { timeout: 3000 });
      const id = stdout.trim();
      if (ghostShellIds.has(id)) return id;
    } catch { /* Offer manual settings if the bundle cannot be identified. */ }
    return null;
  }

  async function scanRecovery(state) {
    const bundle = app?.isPackaged ? path.resolve(app.getPath('exe'), '../../..') : null;
    const name = bundle && path.basename(bundle);
    const id = state === 'denied' && name?.endsWith('.app') ? await scanBundleId(bundle) : null;
    const location = 'Privacy & Security → Screen & System Audio Recording';
    const instructions = bundle
      ? `Enable ${name} in ${location}. If it’s missing, use + to add this copy. Quit and reopen it, then scan again.\n\n${bundle}`
      : `In ${location}, enable the app macOS names in its prompt. For a source run this may be Electron or the app that launched it. Quit and reopen it, then scan again.`;
    const buttons = ['Cancel', 'Open Settings'];
    if (id) buttons.push('Repair Access…');
    const { response } = await dialog.showMessageBox({
      type: 'info', message: 'Visual Scan needs Screen Recording to detect panels',
      detail: instructions + (id ? '\n\nAlready enabled or seeing an older build? Choose Repair Access.' : ''),
      buttons, cancelId: 0, defaultId: 0, noLink: true
    });
    if (response === 2 && id) {
      const reset = await confirm(`Reset Screen Recording for ${name}?`,
        `This clears the Screen Recording decision for every copy with the same app ID (${id}). Other permissions stay unchanged.\n\nIn Settings, use + to add ${bundle}. Enable it, then quit and reopen the app.`,
        'Reset & Open Settings');
      if (!reset || status('screen') !== 'denied') return false;
      try {
        await run('/usr/bin/tccutil', ['reset', 'ScreenCapture', id], { timeout: 10000 });
      } catch {
        await dialog.showMessageBox({
          type: 'warning', message: 'macOS couldn’t reset Screen Recording',
          detail: `In ${location}, select the old entry for ${name} and click −. Use + to add ${bundle}, then quit and reopen it.`,
          buttons: ['OK']
        });
      }
    } else if (response !== 1) {
      return false;
    }
    try {
      await shell.openExternal(screenSettings);
    } catch {
      await dialog.showMessageBox({ message: 'Open System Settings manually', detail: instructions, buttons: ['OK'] });
    }
    // Neither navigating to Settings nor clearing an old decision is a grant.
    return false;
  }

  async function requestMacScreen(state, surfaceScan) {
    // Electron's askForMediaAccess only accepts camera and microphone. macOS
    // presents the screen prompt on first capture and may reject that request.
    if (state !== 'denied' && state !== 'restricted') {
      try {
        await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } });
      } catch { if (!surfaceScan) return false; }
      state = status('screen');
      if (state === 'granted') return true;
      if (!surfaceScan) return false;
    }
    if (!surfaceScan || state === 'restricted') return blocked('screen', state);
    return scanRecovery(state);
  }

  async function screen({ interactive, detail, confirmed = false, surfaceScan = false }) {
    if (mac) {
      const state = status('screen');
      if (state !== 'granted') {
        if (!interactive || requestingScreen) return false;
        requestingScreen = true;
        try {
          if (!await requestMacScreen(state, surfaceScan)) return false;
        } finally {
          requestingScreen = false;
        }
      }
    }
    return confirmed || !interactive || (!win && !detail) ||
      confirm('Allow screen capture?', detail || 'Capture a screenshot of the display under the pointer.', 'Allow');
  }

  return { screen, microphone, status };
}

module.exports = { mediaPermissions };
