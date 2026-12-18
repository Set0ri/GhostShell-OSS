'use strict';

// Exercise both shipped bindings without starting Electron or contacting a provider.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { CompanionRuntime } = require('../companion_runtime.cjs');
const motion = require('../target/kinematics.js');

const host = new CompanionRuntime();
assert.equal(host.call('runtime.info').runtime, 'rust');
assert.throws(() => host.call('runtime.plan', { clips: ['🐚'.repeat(17000)] }), /Oversized/);
const offline = params => host.call('runtime.provider.offline', params);
const scene = { kind: 'vision', shellId: 'draco_24fps', zen: true, title: 'Editor' };
assert.equal(offline(scene).decision.companion_action, 'spellbook_study');
assert.equal(offline(scene).decision.target_window, undefined);
const visit = offline({ ...scene, userInitiated: true, ledgeDraw: 0.5 });
assert.equal(visit.decision.target_window, 'Editor');
assert.equal(visit.decision.companion_action, 'climb_window_left');
const chat = offline({ kind: 'chat', shellId: 'draco', text: 'Hello', draw: 0, paired: true });
assert.match(chat.text, /Hello.*Potter/);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-runtime-'));
try {
  const file = path.join(dir, 'profile.json');
  const open = () => host.call('runtime.profile.open', { path: file, defaults: { name: 'Default' } });
  const save = patch => host.call('runtime.profile.patch', patch);
  assert.equal(open().name, 'Default');
  const saved = { name: 'Saved', extension: { custom: true, notes: 'a'.repeat(70000) } };
  save(saved);
  host.close();
  assert.deepEqual(open(), saved);
  fs.writeFileSync(file, 'interrupted');
  assert.throws(() => save({ name: 'Stale' }));
  host.close();
  assert.throws(open);
  assert.equal(fs.readFileSync(file, 'utf8'), 'interrupted');
} finally {
  host.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

assert.equal(motion.step_scale(1/24, true), 2.5);
assert.equal(motion.step_scale(0, false), 1);
motion.air(100, 40, 2, -1, 2, 1, 2, 0, 0, 0);
assert.deepEqual(Array.from(motion.frame).slice(0, 4), [102, 42, 2, 1]);
assert.equal(motion.intercept(90, 42, 1, 64, 0, 400, 0, 100, 40, false), 1);
assert.deepEqual(Array.from(motion.frame).slice(0, 4), [100, 40, 0, 0]);
motion.impact(405, 610, 6, 8, 0, 400, 600, 0.5, false, false);
assert.deepEqual(Array.from(motion.frame), [400, 600, -3, -4, 1, 1]);
motion.impact(405, 610, 6, 8, 0, 400, 600, 0.5, false, true);
assert.deepEqual(Array.from(motion.frame), [400, 600, 0, 0, 1, 1]);
console.log('Native session, local decisions, profile recovery and Rust motion passed.');
