'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readPackClips } = require('../pack_clips.js');
const { getPackActionNames, resolvePackClip, packActionLabel } = require('../renderer/js/data.js');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');

// Build a tiny file inventory. No installed pack or local artwork is required.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-clips-'));
const put = (file, data = '') => fs.writeFileSync(path.join(dir, file), data);
let clips;
try {
  assert.equal(readPackClips(dir), null);
  put('manifest.json', '{');
  assert.equal(readPackClips(dir), null);
  put('run.gif');
  put('manifest.json', JSON.stringify({ sprites: { run: 'run.gif' } }));
  assert.equal(readPackClips(dir), null);
  put('idle.gif');
  put('manifest.json', JSON.stringify({ sprites: {
    idle: 'idle.gif', run: 'run.gif', Walk: 'run.gif', jump: 'missing.gif',
    'bad key': 'idle.gif', path: '../run.gif', outside: '/run.gif'
  } }));
  clips = readPackClips(dir);
  assert.deepEqual(clips, { idle: 'idle.gif', run: 'run.gif', walk: 'run.gif' });
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
const shell = { id: 'example_shimeji', assetDir: 'example', capabilities: { clips } };
assert.deepEqual(getPackActionNames(shell), ['idle', 'run']);
assert.equal(resolvePackClip({}, 'walk'), null);
assert.equal(resolvePackClip(shell, 'walk_left'), 'run.gif');
assert.equal(resolvePackClip(shell, 'constructor'), 'idle.gif');
assert.equal(resolvePackClip(shell, 'missing'), 'idle.gif');
assert.equal(packActionLabel('pull_window', shell), 'Pull window');

for (const key of ['walk','wave','jump','fall','landing','dragged','dash','climb','crawl','ceiling']) {
  clips[key] = key + '.gif';
}
const engine = new ShimejiPhysicsEngine({ shell });
const current = () => resolvePackClip(shell, engine.state, engine);
assert.deepEqual(engine.getCharacterSoloActions(), ['wave']);
for (const key of getPackActionNames(shell)) {
  engine.triggerAction('clip_' + key, { qaHold: true });
  assert.equal(current(), clips[key]);
  assert.equal(engine.vx, 0);
}
for (let i = 0; i < 360; i++) engine.tick(1/60);
assert.equal(current(), 'ceiling.gif');
engine.setQaHoldMode(false);
for (let i = 0; i < 360; i++) engine.tick(1/60);
assert.equal(current(), 'idle.gif');
engine.triggerAction('wave');
assert.equal(current(), 'wave.gif');
engine.isDragging = true;
assert.equal(current(), 'dragged.gif');
engine.isDragging = false;
for (const [action, expected] of Object.entries({
  move_right: 'run', walk_left: 'walk', dash_left: 'dash', climb_left_wall: 'climb',
  ceiling_crawl_right: 'ceiling', crawl_floor_right: 'crawl'
})) {
  engine.triggerAction(action, { resetArena: true });
  assert.equal(current(), expected + '.gif');
  assert.notEqual(engine.state, 'cheer');
}
engine.triggerAction('jump', { resetArena: true });
const arc = new Set();
for (let i = 0; i < 160; i++) {
  arc.add(current());
  engine.tick(1/60);
}
assert.deepEqual([...arc], ['jump.gif', 'fall.gif', 'landing.gif', 'idle.gif']);
console.log('Manifest clips, aliases, timed previews, gestures and native motion passed.');
