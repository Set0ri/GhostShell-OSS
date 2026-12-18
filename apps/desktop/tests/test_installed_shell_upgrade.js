'use strict';
const assert = require('node:assert/strict');
const {
  ALL_COMPANIONS, findCompanion, getShellAssetBasePath, resolvePackClip,
  registerModularShellCatalog
} = require('../renderer/js/data.js');

const original = findCompanion('toko_shimeji');
const total = ALL_COMPANIONS.length;
assert.equal(original.assetDir, 'aria');
const upgrade = {
  slug: 'aria', id: 'aria_shimeji', name: 'Aria', installed: true,
  packSource: 'installed', specialActionName: 'Harmonics',
  capabilities: {
    clips: { idle: 'idle.gif', walk: 'walk.gif' },
    motion: { alternates: { 'walk.gif': 'walk.webp' } }
  }
};
for (let refresh = 0; refresh < 2; refresh++) {
  assert.equal(registerModularShellCatalog([upgrade]), 0);
  assert.equal(ALL_COMPANIONS.length, total);
  for (const id of ['toko_shimeji', 'aria', 'aria_shimeji']) assert.equal(findCompanion(id), original);
  assert.equal(original.id, 'toko_shimeji');
  assert.equal(original.name, 'Toko Classic');
  assert.equal(original.special_action_name, 'Harmonics');
  assert.equal(getShellAssetBasePath(original), '../../../packs/installed/aria');
  assert.equal(resolvePackClip(original, 'walk_right'), 'walk.webp');
}
// An unrelated store preview must not hide a built-in.
const cyra = findCompanion('cyra_shimeji');
const previousName = cyra.name;
assert.equal(registerModularShellCatalog([{slug: 'cyra', id: 'preview_only', name: 'Preview'}]), 1);
assert.equal(cyra.name, previousName);
console.log('Installed upgrades preserve identity on repeated catalog refreshes.');

// The bundled index has only the previous generation of each themed action.
const library = require('../renderer/js/shell_library.js');
const { LabsComponent } = require('../renderer/js/components/labs.js');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');
const clips = {
  idle: 'idle.gif', theme_interact: 'theme_interact.gif',
  balloon: 'balloon.gif', descend: 'descend.gif', typing: 'typing.gif'
};
const alternates = Object.fromEntries(Object.values(clips).map(f => [f, f.replace('.gif', '.webp')]));
const durations = Object.fromEntries(Object.keys(alternates).map(f => [f, 1000]));
const upgraded = { id: 'cyra_shimeji', assetDir: 'cyra', packSource: 'installed',
  capabilities: { clips, motion: { alternates, durations, poses: {}, cuts: {}, bridges: {} } } };
const labs = Object.create(LabsComponent.prototype);
const names = labs._getQaBehaviorGroups(upgraded).find(g => g.id === 'clips').actions;
assert.deepEqual(names.map(a => a.id), Object.keys(clips).map(key => 'clip_' + key));
assert(library.keys('cyra').length, 'the original is still indexed');
const actor = new ShimejiPhysicsEngine({ shell: upgraded, x: 100, width: 150, height: 150,
  windowWidth: 1000, windowHeight: 700, initialCountdown: 60000 });
actor.isExternallyDriven = true;
actor.isDeploymentDrop = false;
for (const action of names) {
  const file = action.id.slice(5) + '.webp';
  actor.triggerAction(action.id, { soloOnly: true });
  assert.equal(resolvePackClip(upgraded, actor.state, actor), file);
  assert(labs._resolveQaBaseSprite(upgraded, action, actor).endsWith('/' + file));
}
console.log('Every HD clip is selectable in Labs, including both balloon and descent.');
