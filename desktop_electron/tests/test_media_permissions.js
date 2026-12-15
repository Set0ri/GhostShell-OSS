'use strict';

const assert = require('node:assert/strict');
const { mediaPermissions } = require('../media_permissions');

function fixture(platform, initial) {
  const events = [];
  const state = { screen: 'granted', microphone: 'granted', approve: false, ...initial };
  const access = mediaPermissions({
    systemPreferences: {
      getMediaAccessStatus: kind => state[kind],
      askForMediaAccess: async kind => {
        events.push(kind);
        state[kind] = state.approve ? 'granted' : 'denied';
        return state.approve;
      }
    },
    dialog: { showMessageBox: async opts => {
      events.push(opts.message);
      return { response: state.approve ? 1 : 0 };
    } },
    shell: { openExternal: async url => events.push(url) },
    desktopCapturer: { getSources: async opts => {
      assert.deepEqual(opts.types, ['screen']);
      events.push('screen');
      state.screen = state.approve ? 'granted' : 'denied';
      return [];
    } }
  }, platform);
  assert.deepEqual(events, []);
  return { events, state, access };
}

(async () => {
  const mac = fixture('darwin', { screen: 'not-determined', microphone: 'not-determined' });
  assert.equal(await mac.access.screen({ interactive: false }), false);
  assert.deepEqual(mac.events, [], 'idle observation may never present a prompt');
  assert.equal(await mac.access.microphone(), false);
  assert.deepEqual(mac.events, ['microphone']);
  mac.state.approve = true;
  assert.ok(await mac.access.screen({ interactive: true }));
  assert.ok(await mac.access.screen({ interactive: false }));
  assert.deepEqual(mac.events, ['microphone', 'screen']);
  assert.equal(await mac.access.microphone(), false, 'settings navigation is not a grant');
  assert.ok(mac.events.at(-1).endsWith('?Privacy_Microphone'));
  mac.state.microphone = 'granted';
  assert.ok(await mac.access.microphone());
  mac.state.screen = 'restricted';
  assert.equal(await mac.access.screen({ interactive: true }), false);
  assert.match(mac.events.at(-1), /restricted/);

  const denied = fixture('darwin', { screen: 'not-determined' });
  assert.equal(await denied.access.screen({ interactive: true }), false);
  assert.equal(await denied.access.screen({ interactive: false }), false);
  assert.deepEqual(denied.events, ['screen']);
  assert.equal(await denied.access.screen({ interactive: true }), false);
  assert.deepEqual(denied.events, ['screen', 'Screen Recording access is off']);
  denied.state.approve = true;
  assert.equal(await denied.access.screen({ interactive: true }), false);
  assert.ok(denied.events.at(-1).endsWith('?Privacy_ScreenCapture'));

  const win = fixture('win32');
  assert.equal(await win.access.microphone('Voice'), false);
  assert.equal(await win.access.screen({ interactive: true }), false);
  win.state.approve = true;
  assert.ok(await win.access.screen({ interactive: true }));
  assert.ok(await win.access.screen({ interactive: true, confirmed: true }));
  assert.deepEqual(win.events, ['Use your microphone?', 'Allow screen capture?', 'Allow screen capture?']);
  win.state.microphone = 'denied';
  assert.equal(await win.access.microphone(), false);
  assert.equal(win.events.at(-1), 'ms-settings:privacy-microphone');
  win.state.microphone = 'granted';
  assert.ok(await win.access.microphone());
  console.log('Just-in-time media permissions passed for Windows and macOS.');
})().catch(err => { console.error(err); process.exitCode = 1; });
