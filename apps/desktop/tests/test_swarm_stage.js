'use strict';

const assert = require('node:assert/strict');
const { StageSwarmSandbox } = require('../renderer/js/physics/stage_swarm_sandbox.js');

const bounds = { width: 1120, height: 340 };
const sandbox = new StageSwarmSandbox({ getBoundingClientRect: () => bounds });
const ids = ['one', 'two', 'three'];
const actors = () => [...sandbox.actors.values()];
const advance = ms => {
  for (let t = 0; t < ms; t += 20) sandbox.step(20);
};
function withinStage() {
  for (const a of actors()) {
    assert(a.x >= a.size / 2 && a.x <= bounds.width - a.size / 2);
    assert(a.y >= sandbox._ceilingY(a) && a.y <= sandbox._getFloorY(a));
  }
}

sandbox.syncShells(ids);
assert.equal(actors()[1].x, bounds.width / 2);
assert.equal(sandbox.size, 128, 'wide stages cap the preview size');
const [left, , right] = actors();
sandbox._startClimb(left, 'left');
sandbox._startClimb(right, 'right');
advance(700);
assert.equal(left.state, 'climb');
Object.assign(bounds, { width: 530, height: 158 });
sandbox.step(20);
assert.equal(left.x, sandbox.size / 2);
assert.equal(right.x, bounds.width - sandbox.size / 2);
withinStage();
Object.assign(bounds, { width: 1120, height: 340 });
advance(1900);
for (const actor of [left, right]) {
  assert.equal(actor.state, 'hang', 'Tall climbs must reach the ceiling before dropping');
  assert.equal(actor.y, sandbox._ceilingY());
}
advance(3100);
for (const actor of [left, right]) {
  assert.equal(actor.state, 'idle');
  assert.equal(actor.y, sandbox._getFloorY(actor));
}

sandbox.triggerSwarmDrop();
advance(100);
sandbox.gather();
advance(1900);
withinStage();
assert(actors().every(a => a.state === 'idle' && a.targetX == null));
assert(Math.abs(left.x + right.x - bounds.width) < 1);
assert(actors()[1].x - left.x >= sandbox.size);
sandbox.syncShells(['two']);
assert.equal(actors()[0].x, bounds.width / 2, 'A reduced preview stays centered');

sandbox.syncShells(['orbi_navy_3x_shimeji', 'kaori_pastoral_3x_shimeji', 'chopper_lit_hd_v2_shimeji']);
const [orbi, kaori, chopper] = actors();
assert.deepEqual(actors().map(a => a.size), [.5, 1, .65].map(f => Math.round(sandbox.size * f)));
assert.equal(orbi.y, kaori.y);
assert.equal(chopper.y, kaori.y);
sandbox._startClimb(orbi, 'left');
sandbox._startClimb(chopper, 'right');
advance(480);
Object.assign(bounds, { width: 650, height: 205 });
sandbox.step(20);
assert.equal(orbi.x, orbi.size / 2);
assert.equal(chopper.x, bounds.width - chopper.size / 2);
withinStage();
advance(2100);
assert.equal(orbi.y, sandbox._ceilingY(orbi));
assert.equal(chopper.y, sandbox._ceilingY(chopper));
sandbox.sizes.merge({[orbi.id]: .5});
sandbox.refreshSizes();
assert.equal(orbi.size, kaori.size);
assert.equal(orbi.y, sandbox._ceilingY(orbi));
sandbox.sizes.merge({[orbi.id]: null});
sandbox.refreshSizes();
assert.equal(orbi.size, Math.round(kaori.size * .5));
withinStage();

const trio = ['nightlight_pastoral_hd_shimeji', 'milk_pastoral_hd_shimeji', 'ghostshell_shimeji'];
Object.assign(bounds, { width: 1052, height: 257 });
sandbox.syncShells(trio);
const sizes = () => trio.map(id => sandbox.actors.get(id).size);
assert.deepEqual(sizes(), [51, 77, 77], 'compact shells leave space for the landscape');
const desktopSizes = trio.map(id => sandbox.sizes.get(id));
assert.deepEqual(desktopSizes, [.25, .725, .375], 'preview limits do not change the desktop');
sandbox.sizes.merge({ [trio[0]]: .9, [trio[1]]: .2, [trio[2]]: 1 });
sandbox.refreshSizes();
assert.deepEqual(sizes(), [77, 41, 77], 'limit oversized companions and honor smaller preferences');
assert.equal(sandbox.sizes.get(trio[0]), .9);
sandbox.gather();
advance(1900);
withinStage();

Object.assign(bounds, { width: 530, height: 158 });
sandbox.syncShells(Array.from({ length: 29 }, (_, i) => String(i)));
assert(new Set(actors().map(a => a.lane)).size > 1);
assert.equal(new Set(actors().map(a => [a.x, a.y].join())).size, 29);
withinStage();
sandbox.gather();
advance(1600);
withinStage();
sandbox.destroy();
assert.equal(sandbox.actors.size, 0);
console.log('Swarm layout, resizing, wall traversal, gathering and landing passed');
