'use strict';

const assert = require('node:assert/strict');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine.js');
const { getPackActionNames, resolvePackClip } = require('../renderer/js/data.js');
const { findPanelLedges } = require('../window_panels.js');
const { computeVirtualDesktopTopology } = require('../renderer/js/physics/display_topology.js');

const clips = Object.fromEntries(
  ['idle', 'walk', 'run', 'climb', 'dash', 'sit', 'ceiling', 'jump', 'fall', 'landing'].map((id) => [
    id,
    id + '.gif'
  ])
);
const shell = { id: 'yor_plugsuit_hd_shimeji', assetDir: 'yor_plugsuit_hd', capabilities: { clips } };
const front = { hwnd: 12, x: 325, y: 212, width: 568, height: 445, isForeground: true, zIndex: 0 };
function make(options) {
  return new Engine({
    shell,
    x: 540,
    width: 100,
    height: 100,
    windowWidth: 1500,
    windowHeight: 900,
    paceFactor: 1,
    speedJitter: 1,
    ...options
  });
}
function near(a, b) {
  assert.ok(Math.abs(a - b) < 0.01, a + ' should be ' + b);
}
function finish(p) {
  const phases = new Set();
  for (let i = 0; i < 1600 && p.surfaceRoute?.phase !== 'perch'; i++) {
    phases.add(p.surfaceRoute?.phase);
    p.tick(1 / 60);
  }
  assert.equal(p.state, 'ledge_dangle');
  return [...phases];
}

for (const hz of [12, 24, 60, 120]) {
  for (const size of [60, 100, 160]) {
    for (const [action, expected, seconds] of [
      ['walk_right', 1.8, 3],
      ['move_right', 4.2, 2.01],
      ['dash_left', -2.8, 1]
    ]) {
      const p = make({ width: size, height: size });
      p.triggerAction(action);
      let ticks = 0;
      while (p.state !== 'idle' && ticks < hz * 5) {
        p.tick(1 / hz);
        ticks++;
      }
      near(p.x, 540 + size * expected);
      assert(Math.abs(ticks / hz - seconds) <= 1.01 / hz);
    }
  }
}
const shorter = make();
shorter.setTravelSettings({ yor_walk_steps: 2, yor_run_steps: 2, window_perch_seconds: 5 });
shorter.triggerAction('walk_left');
for (let i = 0; i < 24; i++) shorter.tick(1 / 24);
near(shorter.x, 480);
assert.equal(shorter.state, 'idle');
shorter.triggerAction('move_left');
for (let i = 0; i < 20; i++) shorter.tick(1 / 24);
near(shorter.x, 340);

const p = make({ x: 24 });
p.setDesktopWindows([front]);
assert.equal(p.visitSurface().climb, true);
assert.deepEqual(finish(p), ['approach', 'catch', 'climb', 'mantle']);
near(p.y + 59, front.y);
assert.equal(resolvePackClip(shell, p.state, p), 'sit.gif');
const seatX = p.x;
p.setDesktopWindows([{ ...front, x: front.x + 30, y: front.y + 25 }]);
near(p.x, seatX + 30);
near(p.y + 59, front.y + 25);
p.setDesktopWindows([]);
assert.equal(p.state, 'fall');
assert.equal(p.surfaceRoute, null);

const large = make({ width: 292, height: 292 });
large.setDesktopWindows([{ ...front, x: 50, y: 70, width: 1360 }]);
assert(large.visitSurface().climb);
assert(finish(large).includes('climb'));
assert.equal(resolvePackClip(shell, large.state, large), 'ceiling.gif');
near(large.y + 0.06 * 292, 70);
large.triggerAction('Stand');
assert.equal(large.surfaceRoute, null);

const original = make();
original.setDesktopWindows([front]);
original.visitSurface();
original.startDrag(original.x, original.y);
assert.equal(original.surfaceRoute, null);
const removed = make();
removed.setDesktopWindows([front]);
removed.visitSurface();
for (let i = 0; i < 500 && removed.state !== 'climb'; i++) removed.tick(1 / 24);
assert.equal(removed.state, 'climb');
removed.setDesktopWindows([]);
assert.equal(removed.state, 'fall');

const top = make({ wallClimbEnabled: false });
top.setDesktopWindows([front, { ...front, hwnd: 13, isForeground: false, zIndex: 1 }]);
assert.deepEqual(top.visitSurface(), { count: 1, panel: false, hang: false, climb: false });
assert(!finish(top).includes('climb'));
top.setTravelSettings({ window_perch_seconds: 4 });
for (let i = 0; i < 98; i++) top.tick(1 / 24);
assert.equal(top.state, 'fall');

const screen = { x: 0, y: 0, width: 1000, height: 760 };
const win = { ...front, x: 80, y: 70, width: 760, height: 650 };
const pixels = Buffer.alloc(screen.width * screen.height * 4, 240);
assert.deepEqual(findPanelLedges(pixels, 1000, 760, screen, win), []);
for (let y = 300; y < 605; y++) pixels.fill(88, 4 * (y * 1000 + 205), 4 * (y * 1000 + 545));
for (let x = 360; x < 460; x += 10) pixels.fill(50, 4 * (200000 + x), 4 * (200000 + x + 4));
const panels = findPanelLedges(pixels, 1000, 760, screen, win);
assert.equal(panels.length, 1);
near(panels[0].x, 125);
assert(Math.abs(panels[0].y - 230) <= 2);
assert(panels[0].left && panels[0].right);
assert(Math.abs(panels[0].height - 305) <= 4);
const q = make();
q.setDesktopWindows([win]);
assert(q.visitSurface(panels, win.hwnd, 1).panel);
finish(q);
near(q.y + q.height * 0.59, win.y + panels[0].y);
q.setDesktopWindows([{ ...win, width: win.width - 180 }]);
assert.equal(q.state, 'fall');

const bounds = [
  { id: 1, bounds: { x: -1500, y: -90, width: 1500, height: 900 } },
  { id: 2, bounds: { x: 0, y: 0, width: 1300, height: 940 } }
];
const multi = make({ displayTopology: computeVirtualDesktopTopology(bounds, 2) });
multi.setDesktopWindows([{ ...front, x: front.x - 1500, y: front.y - 90, topLedgeY: front.y - 90 }]);
assert.equal(multi.desktopWindows[0].x, front.x);
assert.equal(multi.desktopWindows[0].topLedgeY, front.y);
assert(multi.visitSurface());
finish(multi);
near(multi.y + 59, front.y);
console.log('Passed stride, ledge, window move, occlusion, panel, interruption and multi-display tests.');

const hd = {
  ...shell,
  capabilities: {
    clips: {
      ...clips,
      jump_front: 'jump_front.gif',
      fall_front: 'fall_front.gif',
      landing_front: 'landing_front.gif'
    }
  }
};
for (const fps of [12, 24, 60, 120]) {
  const v = make({ shell: hd });
  v.triggerAction('jump');
  const states = new Set();
  for (let n = 0; n < 2 * fps; n++) {
    states.add(resolvePackClip(hd, v.state, v));
    v.tick(1 / fps);
    near(v.x, 540);
    assert(v.y <= v.floorY && v.y >= v.ceilingY);
  }
  assert.deepEqual([...states], ['jump_front.gif', 'fall_front.gif', 'landing_front.gif', 'idle.gif']);
  near(v.y, v.floorY);
  for (const k of ['jump_front', 'fall_front', 'landing_front']) {
    v.triggerAction(k);
    assert.equal(resolvePackClip(hd, v.state, v), k + '.gif');
  }
  v.triggerAction('walk_left');
  v.triggerAction('jump');
  assert.equal(resolvePackClip(hd, v.state, v), 'jump.gif');
  v.triggerAction('jump_front');
  v.triggerAction('Stand');
  assert.equal(v.frontFlight, null);
}
console.log('Passed frontal flight, directed jump and pose selection tests.');

const fullScreen = make({ width: 292, height: 292, ceilingY: 53, windowWidth: 1728, windowHeight: 1117 });
fullScreen.setDesktopWindows([{ hwnd: 41, x: 0, y: 33, width: 1728, height: 1084 }]);
assert(fullScreen.visitSurface().hang);
finish(fullScreen);
near(fullScreen.y + 0.06 * 292, 33);

// A front-facing default survives a sideways throw and a window transfer.
// The alternate remains selectable without adding duplicate fall entries.
const frontDefault = {
  ...hd,
  capabilities: {
    clips: { ...hd.capabilities.clips, fall: 'fall_front.gif', falling: 'fall_front.gif',
      thrown: 'fall_front.gif', fall_side: 'fall.gif' }
  }
};
assert.deepEqual(getPackActionNames(frontDefault).filter(k => k.startsWith('fall')), ['fall_front', 'fall_side']);
const drop = make({ shell: frontDefault, isDeploymentDrop: true });
assert.equal(resolvePackClip(frontDefault, drop.state, drop), 'fall_front.gif');
for (const velocity of [-8, 8]) {
  drop.triggerAction('Stand');
  drop.y = drop.floorY - 300;
  drop.vx = velocity;
  drop.triggerAction('Thrown');
  assert.equal(drop.frontAir, true);
  assert.equal(resolvePackClip(frontDefault, drop.state, drop), 'fall_front.gif');
  drop.setState('land');
  assert.equal(resolvePackClip(frontDefault, drop.state, drop), 'landing_front.gif');
}
drop.triggerAction('clip_fall_side');
assert.equal(resolvePackClip(frontDefault, drop.state, drop), 'fall.gif');
drop.triggerAction('clip_fall_front');
assert.equal(resolvePackClip(frontDefault, drop.state, drop), 'fall_front.gif');

// A slow drop onto the top edge of a window should preserve the seat position,
// while a fling at exactly the same position should keep its velocity.
const placed = make();
placed.setDesktopWindows([front]);
const seat = front.x + 0.4 * front.width;
placed.startDrag(seat, front.y);
placed.dragTo(seat, front.y);
placed.endDrag();
assert.equal(placed.surfaceRoute.phase, 'perch');
near(placed.x + placed.width / 2, seat);
placed.setDesktopWindows([{ ...front, x: front.x + 80 }]);
near(placed.x + placed.width / 2, seat + 80);
assert(placed.surfaceRoute.lean < 0);
for (let i = 0; i < 90; i++) placed.tick(1 / 60);
near(placed.surfaceRoute.lean, 0);
placed.setTravelSettings({ window_sensing_enabled: false });
assert(!placed.surfaceRoute && !placed.desktopWindows.length);
placed.setDesktopWindows([front]);
assert(!placed.visitWindow());
placed.setTravelSettings({ window_sensing_enabled: true });
placed.setDesktopWindows([front]);
placed.startDrag(seat - 100, front.y);
placed.dragHistory[0].t -= 55;
placed.dragTo(seat, front.y);
placed.endDrag();
assert.equal(placed.surfaceRoute, null);
assert(placed.vx > 4);

const maximized = make();
maximized.setDesktopWindows([{ ...front, x: 0, y: 0, width: 1500, height: 880 }]);
assert(maximized.visitWindow());
assert(maximized.surfaceRoute.useEdge && maximized.surfaceRoute.goal.hang);
finish(maximized);
maximized.setDesktopWindows([]);
assert.equal(maximized.state, 'fall');

const { motionBounds, desktopWindows } = require('../window_geometry.js');
const physicalBounds = { x: -2400, y: -40, width: 1200, height: 850 };
const logical = desktopWindows([{ ...front, physicalBounds, title: 'Private', owner: 'Sample' }], {
  screenToDipRect(win, rect) {
    assert.equal(win, null);
    assert.deepEqual(rect, physicalBounds);
    return { x: -1200, y: -20, width: 600, height: 425 };
  }
});
const frames = motionBounds(logical);
assert.deepEqual(frames[0], { hwnd: 12, x: -1200, y: -20, width: 600, height: 425,
  topLedgeY: -20, isForeground: true, zIndex: 0 });

const { OverlayApp } = require('../renderer/js/overlay_app.js');
const idle = make();
idle.setDesktopWindows([front]);
const visitor = { id: 'walker', physics: idle };
const overlay = Object.assign(Object.create(OverlayApp.prototype), {
  autoWindowVisits: true, windowSensingEnabled: true,
  companionManager: { companions: new Map([[visitor.id, visitor]]), latestDesktopWindows: [front] },
  permissionGate: { privacyShieldPaused: false }
});
overlay._maybeVisitWindow(0);
overlay._maybeVisitWindow(15000);
assert.equal(idle.surfaceRoute, null);
for (const prop of ['isSnoozed', 'isPinned', 'isDragging', 'isAttentiveHold', 'isZenMode', 'qaHoldMode']) {
  idle[prop] = true;
  overlay._nextWindowVisit = 0;
  overlay._maybeVisitWindow(20000);
  assert.equal(idle.surfaceRoute, null, prop);
  idle[prop] = false;
}
for (const [object, prop, value] of [[overlay, 'doNotDisturb', true], [overlay.permissionGate, 'privacyShieldPaused', true],
  [overlay, 'autoWindowVisits', false], [overlay, 'windowSensingEnabled', false]]) {
  object[prop] = value;
  overlay._nextWindowVisit = 0;
  overlay._maybeVisitWindow(25000);
  assert.equal(idle.surfaceRoute, null, prop);
  object[prop] = !value;
}
overlay._maybeVisitWindow(28000);
assert(idle.surfaceRoute?.automatic && idle.surfaceRoute.useEdge);
overlay.applyPhysicsSettings({ auto_window_visits: false });
assert.equal(idle.surfaceRoute, null);
assert(idle.visitWindow(false) && !idle.surfaceRoute.useEdge, 'opting out of automatic trips keeps manual perches');
console.log('Passed window placement, tilt, fullscreen climbing, DPI conversion, privacy and idle behavior tests.');
