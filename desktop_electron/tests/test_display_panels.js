'use strict';

const assert = require('node:assert/strict');
const { DisplayPanels } = require('../display_panels');

const laptop = { id: 1, scaleFactor: 2, bounds: { x: 0, y: 0, width: 1728, height: 1117 } };
const external = { id: 4, scaleFactor: 1, bounds: { x: -1920, y: -240, width: 1920, height: 1080 } };
external.workArea = { ...external.bounds, y: -210, height: 1000 };
let cursor = { x: 400, y: 50 };
const screen = {
  getCursorScreenPoint: () => cursor,
  getDisplayNearestPoint: point => point.x < 0 ? external : laptop,
  getDisplayMatching: () => external,
  getAllDisplays: () => [laptop, external],
  getPrimaryDisplay: () => laptop
};
const hub = {
  isVisible: () => true, isDestroyed: () => false, isMinimized: () => false,
  getBounds: () => ({ x: -800, y: 0, width: 950, height: 700 })
};
const mac = new DisplayPanels(screen, true);
assert.equal(mac.target(hub), external.id, 'use the dashboard when the mouse is elsewhere');
assert.equal(mac.target(hub, true), laptop.id, 'tray follows the mouse');
cursor = { x: 80, y: 80 };
assert.equal(mac.target(hub), laptop.id, 'use the clicked side of a spanning dashboard');
const local = mac.topology(external.id);
assert.deepEqual(local.virtualBounds, external.bounds);
assert.equal(local.primaryMonitorId, external.id);
assert.deepEqual(local.monitors[0].localWorkArea, { x: 0, y: 30, width: 1920, height: 1000 });
assert.equal(local.monitors[0].bottomTaskbarInset, 50);
assert.equal(mac.topology().monitors.length, 2);

function windowStub() {
  const messages = [];
  return {
    messages, isDestroyed: () => false, hide() { this.hidden = true; },
    webContents: { send(channel, msg) { assert.equal(channel, 'overlay-message'); messages.push(msg); } }
  };
}
const a = mac.add(laptop.id, windowStub());
const b = mac.add(external.id, windowStub());
a.ready = true;
mac.assign(a, 'toon');
mac.assign(b, 'raven');
mac.sync(a);
assert.deepEqual(a.win.messages.at(-1).deployedShells, ['toon']);
assert.equal(mac.destination(a.win.webContents, 'toon'), null);
cursor = { x: -1400, y: -80 };
assert.equal(mac.destination(a.win.webContents, 'raven'), null);
assert.equal(mac.destination(hub, 'toon'), null);
assert.deepEqual(mac.destination(a.win.webContents, 'toon'), { id: 4, x: 520, y: 160 });
mac.assign(b, 'toon', { x: 520, y: 160 });
mac.sync(b);
assert(a.win.hidden);
assert.deepEqual(a.win.messages.at(-1).deployedShells, []);
assert.equal(b.win.messages.length, 0, 'preserve the drop until the new renderer is listening');
b.ready = true;
mac.sync(b);
assert.deepEqual(b.win.messages.at(-1).drops, { toon: { x: 520, y: 160 } });
assert.deepEqual(b.win.messages.at(-1).deployedShells, ['raven', 'toon']);
mac.remove(b, 'raven');
assert.deepEqual(b.win.messages.at(-1).drops, {});
assert.deepEqual(b.win.messages.at(-1).deployedShells, ['toon']);
assert(!b.win.hidden);
assert.equal(mac.owner('toon'), b);
assert.equal(mac.owner('raven'), undefined);

const shared = new DisplayPanels(screen, false);
assert.equal(shared.target(hub), 'desktop');
assert.deepEqual(shared.topology('desktop').virtualBounds, { x: -1920, y: -240, width: 3648, height: 1357 });
console.log('PASS display selection, panel isolation, mixed scales, drag handoff and single-window fallback');
