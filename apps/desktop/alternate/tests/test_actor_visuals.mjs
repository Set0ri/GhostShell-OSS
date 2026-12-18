import assert from 'node:assert/strict';
import { updateActorVisuals } from '../renderer/js/overlay/actor_visuals.js';
import { registerResolvedShellBundle } from '../renderer/js/rpc_client.js';

function element() {
  return { style: {}, dataset: {}, classList: { toggle() {}, remove() {} } };
}
const parts = ['root', 'sprite', 'rigCanvas', 'propOverlay', 'aura', 'floorPool', 'motes',
  'shadow', 'shadowPenumbra', 'bbox', 'foveatedWrap'];
const node = Object.fromEntries(parts.map(name => [name, element()]));
const comp = { shell_id: 'test-shell', active_action: 'Walk', facing_left: true };
const draw = (time, left = 20, lit = true) => updateActorVisuals(node, comp,
  { left, top: 15, actorPx: 60, effScale: 1 }, time, lit, false, false);
const load = bundle => registerResolvedShellBundle(comp.shell_id, bundle);

load({ walk_url: 'walk.gif', idle_url: 'stand.gif' });
draw(0);
draw(0.1);
const cached = node.artInputs;
assert.ok(cached);
assert.equal(node.sprite.src, 'walk.gif');
comp.aura_intensity = 0.2;
comp.contact_shadow_opacity = 0.7;
draw(0.2, 40);
assert.equal(node.artInputs, cached);
assert.equal(node.root.style.transform, 'translate3d(40px,15px,0)');
assert.equal(Number(node.shadow.style.opacity), 0.7);
assert.ok(Number(node.aura.style.opacity) < 0.4);
const facing = node.sprite.style.transform;
comp.facing_left = false;
draw(0.3, 40, false);
assert.notEqual(node.sprite.style.transform, facing);
assert.equal(node.aura.style.display, 'none');
comp.active_action = 'Stand';
draw(0.4);
assert.equal(node.aura.style.display, 'block');
assert.equal(node.sprite.src, 'stand.gif');
load({ idle_url: 'updated.gif' });
draw(0.5);
assert.equal(node.sprite.src, 'updated.gif');

// The first pose in a sparse sequence may resolve to an animated fallback.
// It must not prevent the second, numbered pose from appearing.
comp.active_action = 'Walk';
load({ idle_url: 'fallback.gif', shime_frames: { 2: 'step.png' } });
draw(0);
assert.equal(node.sprite.src, 'fallback.gif');
draw(0.2);
assert.equal(node.sprite.src, 'step.png');
draw(0.4);
assert.equal(node.sprite.src, 'fallback.gif');
console.log('Actor motion, lighting, direction, asset replacement and sparse poses passed.');
