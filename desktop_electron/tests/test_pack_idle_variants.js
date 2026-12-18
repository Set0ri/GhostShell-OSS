'use strict';

const assert = require('node:assert/strict');
const { readPackMotion } = require('../pack_clips.js');
const { resolvePackClip } = require('../renderer/js/data.js');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');

const clips = { idle: 'still.gif', alternate_idle: 'smile.gif', alias: 'smile.gif', wave: 'wave.gif' };
const durations = { still: 4000, smile: 2200 };
const load = idleVariants => readPackMotion(__dirname, { motion: { durations, idleVariants } }, clips);
assert.equal(load(undefined).idleVariants, undefined);
assert.equal(load(['missing', 'wave', '../idle', 'idle', null]).idleVariants, undefined);
const motion = load(['alternate_idle', 'alias', 'wave', 'constructor']);
assert.deepEqual(motion.idleVariants, ['still.gif', 'smile.gif']);
motion.alternates = { 'smile.gif': 'smile.webp' };
const shell = { id: 'test_idle', capabilities: { clips, motion } };
const actor = () => ({ shell, state: 'idle', displayPackClip: ShimejiPhysicsEngine.prototype.displayPackClip });
const get = p => resolvePackClip(shell, p.state, p);
const a = actor(), b = actor();
const original = Math.random;
try {
  const draws = [0.9, 0.1, 0.2, 0.97, 0.7];
  Math.random = () => { assert(draws.length, 'unexpected idle redraw'); return draws.shift(); };
  assert.equal(get(a), 'smile.webp');
  assert.equal(get(b), 'still.gif');
  a._playback.advance(2199);
  for (let i = 0; i < 10; i++) assert.equal(get(a), 'smile.webp');
  a._playback.advance(1);
  assert.equal(get(a), 'still.gif');
  a._playback.advance(3999);
  assert.equal(get(a), 'still.gif');
  a._playback.advance(1);
  assert.equal(get(a), 'smile.webp');
  assert.equal(get(b), 'still.gif');
  a.state = 'walk';
  assert.equal(get(a), 'still.gif');
  a.state = 'idle';
  a.qaHoldMode = true;
  assert.equal(get(a), 'still.gif');
  assert.equal(resolvePackClip(shell, 'alternate_idle'), 'smile.webp');
  a.qaHoldMode = false;
  a.customActionHoldRemainingMs = 1000;
  assert.equal(get(a), 'still.gif');
  a.customActionHoldRemainingMs = 0;
  assert.equal(get(a), 'smile.webp');
  a.isDragging = true;
  assert.equal(get(a), 'still.gif');
  assert.equal(draws.length, 0);
} finally {
  Math.random = original;
}
console.log('Timed idle choices stay stable and isolate previews, holds, fallback clips and individual shells.');
