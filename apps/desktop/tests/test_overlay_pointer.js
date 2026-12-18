'use strict';

const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { watchOverlayPointer } = require('../overlay_pointer');
const { OverlayApp, CompanionInstance } = require('../renderer/js/overlay_app');

const clock = { now: 0, tick: null };
const original = { now: Date.now, setInterval, clearInterval };
const win = new EventEmitter();
const bounds = { x: -1440, y: -90, width: 1440, height: 900 };
let cursor = { x: -1210, y: 620 };
const sent = [];
win.isVisible = () => true;
win.isDestroyed = () => false;
win.getContentBounds = () => ({ ...bounds });
win.webContents = Object.assign(new EventEmitter(), {
  isDestroyed: () => false,
  send(channel, message) {
    assert.equal(channel, 'overlay-message');
    sent.push(message);
  }
});

try {
  Date.now = () => clock.now;
  global.setInterval = fn => { assert.equal(clock.tick, null); return clock.tick = fn; };
  global.clearInterval = () => { clock.tick = null; };
  watchOverlayPointer(win, { getCursorScreenPoint: () => cursor });
  win.emit('show');
  assert.equal(clock.tick, null, 'wait for the overlay to load');
  win.webContents.emit('did-finish-load');
  assert.deepEqual(sent[0], { type: 'overlay-pointer', x: 230, y: 710 });
  clock.tick();
  assert.equal(sent.length, 1, 'coalesce stationary samples');
  clock.now += 200;
  clock.tick();
  assert.equal(sent.length, 2, 'recheck a shell moving under a resting cursor');
  bounds.x += 10;
  win.emit('move');
  clock.tick();
  assert.equal(sent.at(-1).x, 220);
  cursor = { x: 10, y: 200 };
  clock.tick();
  clock.tick();
  assert.deepEqual(sent.at(-1), { type: 'overlay-pointer', x: -1, y: -1 });
  assert.equal(sent.length, 4, 'one exit when crossing to another display');
  win.emit('hide');
  assert.equal(clock.tick, null);
  win.emit('show');
  assert.ok(clock.tick);
  win.webContents.emit('did-start-loading');
  assert.equal(clock.tick, null);
  win.webContents.emit('did-finish-load');
  win.emit('closed');
  assert.equal(clock.tick, null);
} finally {
  Date.now = original.now;
  global.setInterval = original.setInterval;
  global.clearInterval = original.clearInterval;
}

const app = Object.create(OverlayApp.prototype);
const mascot = { classList: { contains: () => false } };
const actor = Object.assign(Object.create(CompanionInstance.prototype), {
  mascotEl: mascot, shell: { shortName: 'Milk' }, physics: {}, isMascotHovered: false,
  hoverCard: { classList: new Set() }
});
actor.hoverCard.classList.contains = key => actor.hoverCard.classList.has(key);
actor.hoverCard.classList.remove = key => actor.hoverCard.classList.delete(key);
actor.manager = app.companionManager = { overlayApp: app, companions: new Map([['milk', actor]]) };
let hit = null;
const calls = [];
const events = {};
const bind = (name, fn) => { events[name] = fn; };
global.document = { elementFromPoint: () => hit, addEventListener: bind };
global.window = { ghostShellApi: { setIgnoreMouseEvents: value => calls.push(value) }, addEventListener: bind };
app._bindMousePassThrough();
const sample = () => app.handleDashboardMessage(sent[0]);
const realTimeout = setTimeout;
let dwell;
try {
  global.setTimeout = (fn, ms) => { if (ms === 140) dwell = fn; return { unref() {} }; };
  sample();
  assert.deepEqual(calls, [true], 'desktop clicks pass through');
  hit = { closest: () => mascot };
  app.speechBubble = { isVisible: true };
  sample();
  assert.deepEqual(calls, [true, false], 'allow a click even during the greeting');
  assert.equal(dwell, undefined);
  app.speechBubble.isVisible = false;
  sample();
  const first = dwell;
  sample();
  assert.equal(first, dwell, 'repeated samples do not restart the dwell');
  global.Growth = {
    hover: () => '<span class="growth-hover">Lv 3</span>',
    overlay: (_, msg) => assert.equal(msg.feedback, false, 'no second popup on the desktop')
  };
  dwell();
  assert.ok(actor.isHoverCardVisible());
  assert.match(actor.hoverCard.innerHTML, /hover-card-dot.*Milk.*Lv 3/);
  app.handleDashboardMessage({ type: 'shell-growth', grant: {}, feedback: true });
  hit = null;
  actor._isPointerDown = true;
  events.mouseout({ target: { closest: () => mascot }, relatedTarget: null });
  events.mousemove({ clientX: 55, clientY: 28 });
  sample();
  actor._isPointerDown = false;
  actor.physics.isDragging = true;
  sample();
  actor.physics.isDragging = false;
  app.contextMenu = { isOpen: true };
  sample();
  assert.deepEqual(calls, [true, false], 'preserve capture during presses, drags and menus');
  app.contextMenu.isOpen = false;
  sample();
  assert.deepEqual(calls, [true, false, true]);
  assert.equal(actor.isMascotHovered, false);
} finally {
  global.setTimeout = realTimeout;
  delete global.document;
  delete global.window;
  delete global.Growth;
}
console.log('PASS overlay hit testing, display changes, hover recovery and inline level');
