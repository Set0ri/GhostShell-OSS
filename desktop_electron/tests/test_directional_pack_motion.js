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
