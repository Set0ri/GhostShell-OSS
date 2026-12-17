'use strict';

const assert = require('node:assert/strict');
const { ShelldexComponent, SHELLDEX_ISLANDS, SHELLDEX_STARTER_EGGS } = require('../renderer/js/components/shelldex.js');
const prints = require('../renderer/js/components/shelldex_prints.js');
const id = 'nezuko_snow_blossom_3x_shimeji';
const dex = Object.create(ShelldexComponent.prototype);
dex.state = { occupants: {} };
const summit = prints.get('candy_reindeer_shimeji');
const egg = SHELLDEX_STARTER_EGGS.find(e => e.hatchShellId === id);
assert.equal(egg.islandArt, summit.art);
assert.equal(prints.get('bamboo_guardian_shimeji').art, 'bamboo_guardian');
for (const peer of ['chopper_lit_hd_v2_shimeji', 'chopper_shimeji', 'candy_reindeer_shimeji']) {
  for (const field of ['art', 'floor', 'glow', 'motion']) {
    assert.equal(prints.get(id)[field], prints.get(peer)[field]);
  }
  const shells = [{ id }, { id: peer }];
  assert.equal(dex.getHabitat(id, shells).number, '001');
  assert.equal(dex.getHabitat(id, shells).island, dex.getHabitat(peer, shells).island);
}
const catalog = [{ id }, { id: 'chopper_lit_hd_v2_shimeji' }];
const [own, , moved] = SHELLDEX_ISLANDS;
dex.state.occupants[moved.id] = { kind: 'shell', shellId: catalog[1].id };
assert.equal(dex.getHabitat(id, catalog).island, moved);
dex.state.occupants[own.id] = { kind: 'shell', shellId: id };
assert.equal(dex.getHabitat(id, catalog).island, own);
dex.state.occupants = {};
assert.equal(dex.getHabitat(id, [{ id }]).island, own);
console.log('Snow Blossoms shares Sugar Summit and respects saved island placements.');
