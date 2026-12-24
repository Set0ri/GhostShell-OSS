'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mediaPermissions } = require('../host/media_permissions');

const stableId = 'com.ghostshell.oss.desktop';
const scan = { interactive: true, surfaceScan: true };
const settings = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture';

// No real screen, permissions, or system dialogs, even when run on a Mac.
function fixture(choices, overrides = {}) {
  const calls = [], dialogs = [], opened = [];
  const state = {
    access: 'denied', packaged: true, id: stableId, bundle: '/Applications/GhostShell.app',
    ...overrides
  };
  const access = mediaPermissions({
    app: {
      isPackaged: state.packaged,
      getPath(key) {
        assert.equal(key, 'exe');
        return state.bundle + '/Contents/MacOS/Electron';
      }
    },
    systemPreferences: { getMediaAccessStatus: () => state.access },
    desktopCapturer: { async getSources() {
      calls.push('prompt');
      await Promise.resolve();
      state.access = state.afterPrompt;
      if (state.access !== 'granted') throw new Error('No access');
    } },
    dialog: { async showMessageBox(opts) {
      dialogs.push(opts);
      const response = choices.shift();
      assert.notEqual(response, undefined, 'unexpected dialog');
      if (typeof response === 'function') return { response: response(state) };
      return { response };
    } },
    shell: { async openExternal(url) {
      opened.push(url);
      if (state.settingsError) throw new Error('Settings unavailable');
    } }
  }, 'darwin', async (file, args) => {
    calls.push([file, ...args]);
    if (file === '/usr/bin/plutil') return { stdout: state.id + '\n' };
    if (state.resetError) throw new Error('Reset failed');
    state.access = 'not-determined';
  });
  return { screen: access.screen, state, calls, dialogs, opened };
}

test('only confirmed interactive scans can reset the running GhostShell bundle', async () => {
  for (const [id, bundle] of [[stableId, '/Applications/GhostShell.app'],
    [stableId + '.dev', '/Local Builds/GhostShell-Dev.app']]) {
    const f = fixture([2, 1], { id, bundle });
    assert.equal(await f.screen({ ...scan, bundleId: 'other.app' }), false);
    assert.deepEqual(f.dialogs[0].buttons, ['Cancel', 'Open Settings', 'Repair Access…']);
    assert.ok(f.dialogs[0].detail.includes(bundle));
    assert.ok(f.dialogs[1].detail.includes(id));
    assert.ok(f.dialogs.every(d => d.defaultId === 0 && d.cancelId === 0));
    assert.deepEqual(f.calls, [
      ['/usr/bin/plutil', '-extract', 'CFBundleIdentifier', 'raw', '-o', '-', bundle + '/Contents/Info.plist'],
      ['/usr/bin/tccutil', 'reset', 'ScreenCapture', id]
    ]);
    assert.deepEqual(f.opened, [settings]);
    assert.equal(await f.screen({ ...scan, interactive: false }), false);
    f.state.access = 'granted';
    assert.equal(await f.screen(scan), true);
    assert.equal(f.calls.length, 2);
  }
});

test('cancelling either dialog, opening Settings or a grant arriving mid-repair never resets', async () => {
  for (const choices of [[0], [1], [2, 0], [2, state => { state.access = 'granted'; return 1; }]]) {
    const open = choices[0] === 1;
    const f = fixture(choices);
    assert.equal(await f.screen(scan), false);
    assert.equal(f.calls.length, 1);
    assert.deepEqual(f.opened, open ? [settings] : []);
  }
});

test('source builds and unknown app IDs get manual setup only', async () => {
  for (const options of [{ packaged: false }, { id: 'com.github.Electron' }, { id: '' }, { id: stableId + '.helper' }]) {
    const f = fixture([1], options);
    assert.equal(await f.screen(scan), false);
    assert.deepEqual(f.dialogs[0].buttons, ['Cancel', 'Open Settings']);
    assert.equal(f.calls.length, options.packaged === false ? 0 : 1);
    assert.deepEqual(f.opened, [settings]);
  }
});

test('idle, restricted and ordinary screen requests cannot start Visual Scan recovery', async () => {
  const f = fixture([0, 0]);
  assert.equal(await f.screen({ ...scan, interactive: false }), false);
  assert.equal(f.dialogs.length, 0);
  assert.equal(await f.screen({ interactive: true }), false);
  assert.deepEqual(f.dialogs[0].buttons, ['Cancel', 'Open Settings']);
  f.state.access = 'restricted';
  assert.equal(await f.screen(scan), false);
  assert.match(f.dialogs[1].message, /restricted/);
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.opened, []);
});

test('a failed first request still offers recovery and overlapping scans share one prompt', async () => {
  const f = fixture([0], { access: 'not-determined', afterPrompt: 'denied' });
  assert.deepEqual(await Promise.all([f.screen(scan), f.screen(scan)]), [false, false]);
  assert.equal(f.calls.filter(call => call === 'prompt').length, 1);
  assert.equal(f.dialogs.length, 1);
  assert.ok(f.dialogs[0].buttons.includes('Repair Access…'));
});

test('a fresh grant proceeds, while an unresolved first prompt can only open settings', async () => {
  const granted = fixture([], { access: 'not-determined', afterPrompt: 'granted' });
  assert.equal(await granted.screen(scan), true);
  assert.deepEqual(granted.calls, ['prompt']);
  const pending = fixture([1], { access: 'unknown', afterPrompt: 'not-determined' });
  assert.equal(await pending.screen(scan), false);
  assert.deepEqual(pending.calls, ['prompt']);
  assert.deepEqual(pending.dialogs[0].buttons, ['Cancel', 'Open Settings']);
  assert.deepEqual(pending.opened, [settings]);
});

test('failed repairs provide manual steps without a broader reset or a capture', async () => {
  const f = fixture([2, 1, 0, 0], { resetError: true, settingsError: true });
  assert.equal(await f.screen(scan), false);
  assert.equal(f.calls.length, 2);
  assert.match(f.dialogs[2].detail, /old entry/);
  assert.match(f.dialogs[3].detail, /Privacy & Security/);
  assert.deepEqual(f.opened, [settings]);
});
