'use strict';
// Verify the optional local collection against the planner and the real renderer.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { readPackManifest, readPackClips, readPackMotion } = require('../pack_clips');
const library = require('../renderer/js/shell_library');
const { CompanionInstance } = require('../renderer/js/overlay_app');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine');
const { SHELLDEX_STARTER_EGGS, ShelldexComponent } = require('../renderer/js/components/shelldex');
const { getSpriteFacingScaleX, packForm, evolutionStages, packArtwork } = require('../renderer/js/data');
const roster = require('../renderer/js/shell_roster');
global.window = { addEventListener() {} };
const { StageComponent } = require('../renderer/js/components/stage');
const { LabsComponent } = require('../renderer/js/components/labs');
const { WardrobeComponent } = require('../renderer/js/components/wardrobe');
const order = ['nightlight_pastoral_hd_shimeji', 'milk_pastoral_hd_shimeji',
  'ghostshell_shimeji', 'ghostshell_ghost_shimeji'];
assert.deepEqual(roster.featuredIds, order);
const reversed = order.map(id => ({ id, name: id })).reverse();
const wardrobe = Object.create(WardrobeComponent.prototype);
wardrobe.sortIndex = 0;
assert.deepEqual(wardrobe._sortCompanions(reversed).map(s => s.id), order);
const common = roster.firstRelease.find(row => row.profile === 'general').actions;
const actions = [...common, 'typing', 'typing_3', 'typing_4', 'descend'];

for (const [slug, egg] of [['nightlight_pastoral_hd', 'nightbud'], ['milk_pastoral_hd', 'snowdrop']]) {
  const dir = path.resolve(__dirname, '../../../packs/local_imported', slug);
  const id = slug + '_shimeji';
  assert.equal(SHELLDEX_STARTER_EGGS.find(e => e.id === egg).hatchShellId, id);
  assert(fs.existsSync(path.resolve(__dirname, '../renderer/assets/shelldex/hatch/', egg + '.webp')));
  const dex = Object.create(ShelldexComponent.prototype);
  dex.activeIslandId = 'yggdrasil_nocturne';
  dex.state = dex._defaultState();
  dex._getAllShells = () => [{ id }];
  dex._saveState = () => {};
  dex.selectIsland = () => {};
  assert(dex._renderEggCreatorPopover().includes('data-place-egg="' + egg + '"'));
  assert(dex.placeNewEgg(egg));
  dex._getAllShells = () => [];
  assert.equal(dex.hatchActiveIslandEgg(), null);
  dex._getAllShells = () => [{ id }];
  assert.equal(dex.hatchActiveIslandEgg().shell.id, id);
  assert.equal(dex.hatchActiveIslandEgg(), null);
  if (!fs.existsSync(dir)) continue;
  const manifest = readPackManifest(dir);
  const clips = readPackClips(dir, manifest);
  const motion = readPackMotion(dir, manifest, clips);
  const shell = { id, assetDir: slug, isModularPack: true, capabilities: { clips, motion } };
  assert.equal(library.keys(shell).length, 169);
  assert.equal(new Set(common.map(k => library.describe(k).slot)).size, 110);
  assert(roster.releaseMember(shell));
  assert.equal(packForm(shell), 'adolescent');
  assert.equal(getSpriteFacingScaleX(slug, 'walk', true), egg === 'nightbud' ? 1 : -1);
  for (const key of library.keys(shell)) {
    assert.notEqual(library.describe(key).family, 'custom');
    const physics = new ShimejiPhysicsEngine({ shell, width: 100, height: 100, windowWidth: 1200, windowHeight: 780 });
    physics.triggerAction('clip_' + key);
    const actor = Object.assign(Object.create(CompanionInstance.prototype), { shell, physics });
    const file = actor._getSpriteForState(physics.state);
    assert.equal(path.basename(file), key + '.webp', file);
    assert(fs.existsSync(path.resolve(__dirname, '../renderer', file)));
    assert(motion.durations[clips[key]] > 0);
  }
  console.log(slug, 'passed', library.keys(shell).length, 'timed previews');
  const stage = Object.create(StageComponent.prototype);
  const labs = Object.create(LabsComponent.prototype);
  for (const age of evolutionStages) {
    assert.equal(packForm(shell, age), age);
    const prefix = age === 'adolescent' ? '' : age + '--';
    for (const key of actions) {
      const expected = prefix + key + '.webp';
      assert.equal(packArtwork(shell, clips[key]), expected);
      assert(fs.existsSync(path.join(dir, expected)));
      assert(manifest.checksums[expected]);
      const physics = new ShimejiPhysicsEngine({ shell, width: 100, height: 100, windowWidth: 1200, windowHeight: 780 });
      physics.triggerAction('clip_' + key);
      const actor = Object.assign(Object.create(CompanionInstance.prototype), { shell, physics });
      assert.equal(path.basename(actor._getSpriteForState(physics.state)), expected);
      assert.equal(path.basename(stage._getAvatarForState(shell, key)), expected);
      assert.equal(path.basename(labs._resolveQaBaseSprite(shell, { id: 'clip_' + key }, physics)), expected);
    }
    assert.equal(packArtwork(shell, clips.hatch), 'hatch.webp');
  }
  assert.equal(packForm(shell, '../invalid'), 'legendary');
  console.log(slug, 'passed five forms in Stage, Labs and the desktop overlay');
}
