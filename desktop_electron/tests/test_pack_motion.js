'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readPackClips, readPackMotion } = require('../pack_clips.js');
const { resolvePackClip, getPackActionNames } = require('../renderer/js/data.js');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');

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
