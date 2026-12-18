'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readPackClips, readPackMotion } = require('../pack_clips.js');
const { resolvePackClip, getPackActionNames } = require('../renderer/js/data.js');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');
const { CompanionInstance } = require('../renderer/js/overlay_app.js');

const sprites = {};
for (const id of 'idle walk run jump jump_front balloon fall fall_front dragged landing landing_front snack cheer wave'.split(' ')) {
  sprites[id] = id + '.gif';
}
sprites.eat = 'snack.gif';
const spec = {
  floatOnFall: true,
  poses: {
    idle: ['stand', 'stand'], snack: ['hungry', 'full'], cheer: ['excited', 'stand'],
    wave: ['stand', 'stand'], dragged: ['held', 'held'], fall_front: ['puff', 'puff'],
    landing_front: ['brace', 'stand'], run: ['!bad', 'stand']
  },
  durations: { snack: 1000, cheer: 900, run: -1 },
  bridges: [
    { from: 'stand', to: 'hungry', file: 'reach.gif', ms: 100 },
    { from: 'full', to: 'stand', file: 'swallow.gif', ms: 120 },
    { from: 'stand', to: 'excited', file: 'raise.gif', ms: 140 },
    { from: 'held', to: 'puff', file: 'inflate.gif', ms: 200 },
    { from: 'puff', to: 'brace', file: 'deflate.gif', ms: 120 },
    { from: 'stand', to: 'puff', file: 'missing.gif', ms: 120 },
    { from: 'stand', to: 'puff', file: '../reach.gif', ms: 120 },
    { from: 'full', to: 'excited', file: 'swallow.gif', ms: 901 },
    { from: 'missing', to: 'brace', file: 'swallow.gif', ms: 120 },
    null
  ],
  cuts: { wave: ['snack', 'unknown'] }
};

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-motion-'));
let clips, motion;
try {
  for (const name of Object.values(sprites).concat(['reach.gif','swallow.gif','raise.gif','inflate.gif','deflate.gif'])) {
    fs.writeFileSync(path.join(dir, name), '');
  }
  clips = readPackClips(dir, { sprites });
  assert.equal(readPackMotion(dir, {}, clips), null);
  assert.equal(readPackMotion(dir, { motion: spec }, null), null);
  motion = readPackMotion(dir, { motion: spec }, clips);
  assert.equal(Object.keys(motion.bridges).length, 5);
  assert.deepEqual(motion.cuts, { 'wave.gif>snack.gif': true });
  assert.equal(motion.poses['run.gif'], undefined);
  assert.equal(motion.durations['run.gif'], undefined);
  assert.equal(readPackMotion(dir, { motion: spec }, { idle: 'idle.gif' }).floatOnFall, false);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

function engine(config = motion) {
  const shell = {
    id: 'pose_test_shimeji', assetDir: 'pose_test', isModularPack: true,
    capabilities: { clips, motion: config, hasBalloonGif: true, hasLandingGif: true }
  };
  const p = new ShimejiPhysicsEngine({
    shell, width: 180, height: 180, x: 120, windowWidth: 1000, windowHeight: 640,
    paceFactor: 1, speedJitter: 1, gravity: 0.85, archetype: {}, initialCountdown: 60000
  });
  p.isExternallyDriven = true;
  return p;
}
const active = p => resolvePackClip(p.shell, p.state, p);

// A fresh deployment and a live size change must use the same per-shell scale.
// Compare equal travel distances so a larger hit box cannot fake a faster fall.
for (const hz of [24, 60, 120]) {
  const shell = {
    id: 'drop_test_shimeji', assetDir: 'drop_test', isModularPack: true,
    capabilities: { clips: { ...clips, thrown: 'fall_front.gif' }, motion }
  };
  const actor = new CompanionInstance(shell, null, {
    scale: 2.07, useExternalHeartbeat: true, isDeploymentDrop: true, initialState: 'fall', y: -80
  });
  const p = actor.physics;
  const land = () => {
    let ticks = 0;
    while (p.y < p.floorY && ticks < 5 * hz) {
      p.tick(1 / hz);
      ticks++;
    }
    assert.equal(p.y, p.floorY);
    assert.equal(p.isDeploymentDrop, false);
    return ticks / hz;
  };
  p.start();
  assert(land() < 1.5, 'large shell uses its saved size on entry');
  for (const scale of [.25, .5, 1, 2.07, 2.5, .5]) {
    actor.applyScale(scale);
    const y = p.floorY - 600 + p.height / 2;
    p.startDrag(450, y);
    p.dragTo(450, y);
    p.endDrag();
    const seconds = land();
    const expected = 600 / (180 * Math.max(1, scale / .5));
    assert(Math.abs(seconds - expected) < 2 / hz, 'drop time at ' + scale + ' and ' + hz + ' Hz');
    assert.equal(p.vy, 0, 'resizing must not turn a soft landing into a bounce');
  }
  p.stop();
}

// Stormglass maps user interaction aliases to timed clips. Those aliases must
// never enter a stationary pose, even while the pointer is still over her.
for (const hz of [24, 60, 120]) {
  const p = engine({ ...motion, poses: {}, durations: {
    'dragged.gif': 1500, 'fall_front.gif': 500, 'descend.gif': 3000
  } });
  p.shell.capabilities.clips = { ...clips, pinched: 'dragged.gif', thrown: 'fall_front.gif', descend: 'descend.gif' };
  for (const held of [false, true]) {
    p.startDrag(300, 300);
    p.dragTo(300, 170);
    assert.equal(active(p), 'dragged.gif');
    const now = performance.now() - (held ? 200 : 0);
    p.dragHistory = [{ x: 300, y: held ? 300 : 130, t: now - 45 }, { x: 300, y: 170, t: now }];
    const y = p.y;
    p.endDrag();
    p.setAttentiveHold(true);
    assert.equal(p.state, 'fall');
    assert.equal(p.customActionHoldRemainingMs, 0);
    assert.equal(active(p), 'fall_front.gif');
    p.tick(1 / hz);
    assert(p.y > y, 'gravity starts on the first tick at ' + hz + ' Hz');
    p.setAttentiveHold(false);
  }
  p.triggerAction('pin');
  const pinned = p.y;
  p.tick(1 / hz);
  assert.equal(p.y, pinned);
  p.triggerAction('pin');
  p.tick(1 / hz);
  assert(p.y > pinned, 'unpin in midair resumes the fall');
  p.triggerAction('float_down');
  assert.equal(active(p), 'descend.gif');
}
const legacy = engine(null);
assert.equal(legacy.floatOnFall, false);
assert.equal(active(legacy), 'idle.gif');
assert.equal(legacy.displayPackClip('snack.gif'), 'snack.gif');
const actor = engine();
assert(!getPackActionNames(actor.shell).includes('reach'));
assert.equal(active(actor), 'idle.gif');
actor.triggerAction('eat');
assert.equal(active(actor), 'reach.gif');
assert.equal(active(actor), 'reach.gif'); // repeated reads must not extend the hold
assert.equal(actor.customActionHoldRemainingMs, 1100);
actor.tick(0.1);
assert.equal(active(actor), 'snack.gif');
actor.triggerAction('cheer');
assert.equal(active(actor), 'swallow.gif');
assert.equal(actor.customActionHoldRemainingMs, 1160);
actor.tick(0.1);
actor.tick(0.05);
assert.equal(active(actor), 'raise.gif');
actor.tick(0.1);
actor.tick(0.01);
assert.equal(active(actor), 'cheer.gif');
assert.equal(actor.displayPackClip('wave.gif'), 'wave.gif');
assert.equal(actor.displayPackClip('snack.gif'), 'snack.gif');
actor.qaHoldMode = true;
assert.equal(actor.displayPackClip('idle.gif'), 'idle.gif');

for (const hz of [24, 60, 120]) {
  for (const sign of [-1, 1]) {
    const side = engine();
    side.startDrag(500, 105);
    side.dragTo(500, 105);
    side.dragHistory = [{ x: 500, y: 105, t: 100 }, { x: 500 + 36 * sign, y: 105, t: 220 }];
    side.endDrag();
    assert.equal(side.isFacingRight, sign > 0);
    let bounced = false;
    for (let i = 0; i < hz; i++) {
      side.tick(1 / hz);
      assert.equal(active(side), 'balloon.gif');
      assert.equal(side.isFacingRight, side.vx > 0);
      if (side.vx * sign < 0) bounced = true;
    }
    assert(bounced);
  }
  const p = engine();
  const tick = () => { p.tick(1 / hz); return active(p); };
  assert.equal(active(p), 'idle.gif');
  p.triggerAction('walk_right');
  for (let i = 0; i < 1.1 * hz; i++) tick();
  assert.equal(active(p), 'walk.gif', 'stride ended early at ' + hz);
  p.startDrag(340, 150);
  p.dragTo(340, 150);
  assert.equal(active(p), 'dragged.gif');
  const drop = () => { p.dragHistory = []; p.endDrag(); };
  drop();
  assert.equal(active(p), 'inflate.gif');
  tick();
  p.startDrag(340, 150);
  assert.equal(active(p), 'dragged.gif');
  for (let i = 0; i < hz / 2; i++) assert.equal(tick(), 'dragged.gif');
  drop();
  const route = new Set();
  for (let i = 0; i < 3.5 * hz; i++) {
    const lastY = p.y;
    route.add(tick());
    assert((p.y - lastY) * hz <= 180.001);
  }
  assert.deepEqual([...route], ['inflate.gif', 'fall_front.gif', 'deflate.gif', 'landing_front.gif', 'idle.gif']);
  assert.equal(p.y, p.floorY);
}
console.log('Pack motion passed at 24, 60 and 120 Hz.');
