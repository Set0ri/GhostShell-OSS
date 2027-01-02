'use strict';
const assert = require('node:assert/strict');
const {ShimejiPhysicsEngine} = require('../renderer/js/physics/shimeji_engine.js');
const {resolvePackClip} = require('../renderer/js/data.js');

const clips = {idle: 'idle.gif'};
for (const gait of ['walk', 'run']) {
  for (const suffix of ['', '_left', '_right']) clips[gait + suffix] = gait + '.gif';
}
const motion = { poses: {}, bridges: {}, cuts: {}, durations: { 'walk.gif': 1000, 'run.gif': 667 } };
const shell = {id: 'direction_test_shimeji', assetDir: 'direction_test', capabilities: {clips, motion}};
const p = new ShimejiPhysicsEngine({shell, x: 430, width: 140, height: 140, windowWidth: 1200, windowHeight: 800, initialCountdown: 60000, speedJitter: 1});
p.isExternallyDriven = true;
p.isDeploymentDrop = false;
p.y = p.floorY;
for (const gait of ['walk', 'run']) {
  for (const direction of ['right', 'left']) {
    const action = gait + '_' + direction;
    p.triggerAction(action, {qaHold: true});
    const start = p.x;
    p.tick(.05);
    assert.equal(p.state, gait, action + ' must move the actor');
    assert.equal(Math.sign(p.x - start), direction === 'right' ? 1 : -1, action);
    assert.equal(resolvePackClip(shell, p.state, p), gait + '.gif');
  }
}
console.log('Passed timed left/right walk and run aliases.');

const {getSpriteFacingScaleX} = require('../renderer/js/data.js');
const wallClips = {climb: 'climb.gif', climb_down: 'climb_down.gif', cling: 'cling.gif', grab_wall: 'grab_wall.gif'};
for (const assetDir of ['ino_apricot_silk', 'ino_apricot_bloom', 'hinata_plum_blossom']) {
  const traveler = {...shell, id: assetDir + '_shimeji', assetDir,
    capabilities: {clips: {...clips, ...wallClips}, motion}};
  assert.equal(resolvePackClip(traveler, 'climb', {_climbDirection: 1, surfaceRoute: {gesture: 'grab_wall'}}), 'grab_wall.gif');
  assert.equal(resolvePackClip(traveler, 'climb'), 'climb.gif');
  for (const side of ['left', 'right']) {
    const sign = side === 'right' ? 1 : -1;
    for (const action of ['walk_' + side, 'run_' + side, 'climb_' + side + '_wall',
                          'climb_down_' + side + '_wall', 'grab_' + side + '_wall']) {
      const actor = new ShimejiPhysicsEngine({shell: traveler, x: 430, width: 140, height: 140,
        windowWidth: 1200, windowHeight: 800, initialCountdown: 60000, speedJitter: 1});
      actor.isExternallyDriven = true;
      actor.isDeploymentDrop = false;
      actor.y = action.endsWith('_wall') ? (actor.ceilingY + actor.floorY) / 2 : actor.floorY;
      actor.triggerAction(action, {qaHold: true});
      const {x, y} = actor;
      actor.tick(.05);
      if (action.endsWith('_wall')) {
        const expected = action.startsWith('grab') ? 'cling.gif' :
          action.startsWith('climb_down') ? 'climb_down.gif' : 'climb.gif';
        assert.equal(resolvePackClip(traveler, actor.state, actor), expected, action);
        assert.equal(actor.x, side === 'right' ? actor.rightWallX : actor.leftWallX, action);
        assert.equal(Math.sign(actor.y - y), action.startsWith('grab') ? 0 :
          action.startsWith('climb_down') ? 1 : -1, action);
      } else {
        assert.equal(Math.sign(actor.x - x), sign, action);
      }
      assert.equal(getSpriteFacingScaleX(traveler.assetDir, actor.state, actor.isFacingRight), sign, action);
    }
    assert.equal(getSpriteFacingScaleX(traveler.assetDir, 'climb', sign === 1, true), 1);
    assert.equal(getSpriteFacingScaleX('ino_yamanaka', 'walk', sign === 1), -sign);
  }
}
console.log('Passed Apricot Silk, Bloom and Plum Blossom travel and wall orientation on both sides.');
