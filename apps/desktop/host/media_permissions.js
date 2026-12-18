'use strict';

// Both Electron hosts use this at the point of use. No permission is requested
// by construction, and an operating-system grant never replaces the app's gate.
function mediaPermissions({ systemPreferences, dialog, shell, desktopCapturer }, platform = process.platform) {
  const mac = platform === 'darwin';
  const win = platform === 'win32';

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
      ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_' + (screen ? 'ScreenCapture' : 'Microphone')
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

  async function screen({ interactive, detail, confirmed = false }) {
    if (mac) {
      const state = status('screen');
      if (state !== 'granted') {
        if (!interactive) return false;
        if (state === 'denied' || state === 'restricted') return blocked('screen', state);
        // macOS presents its own consent UI on the first capture request.
        // Electron askForMediaAccess only accepts camera and microphone.
        try {
          await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } });
        } catch { return false; }
        if (status('screen') !== 'granted') return false;
      }
    }
    return confirmed || !interactive || (!win && !detail) ||
      confirm('Allow screen capture?', detail || 'Capture a screenshot of the display under the pointer.', 'Allow');
  }

  return { screen, microphone, status };
}

module.exports = { mediaPermissions };
