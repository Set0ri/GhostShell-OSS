'use strict';

const assert = require('node:assert/strict');
const { ShelldexComponent, SHELLDEX_ISLANDS, SHELLDEX_STARTER_EGGS } = require('../renderer/js/components/shelldex.js');
const prints = require('../renderer/js/components/shelldex_prints.js');
const id = 'nezuko_snow_blossom_3x_shimeji';
const dex = Object.create(ShelldexComponent.prototype);
dex.state = { occupants: {} };
const snow = prints.get(id);
const egg = SHELLDEX_STARTER_EGGS.find(e => e.hatchShellId === id);
assert.equal(egg.islandArt, snow.art);
assert.equal(snow.motion, 'snow');
assert.equal(prints.get('bamboo_guardian_shimeji').art, 'bamboo_guardian');
for (const peer of ['chopper_lit_hd_v2_shimeji', 'chopper_shimeji', 'candy_reindeer_shimeji']) {
  assert.notEqual(snow.art, prints.get(peer).art);
  const shells = [{ id }, { id: peer }];
  assert.equal(dex.getHabitat(id, shells).number, '001');
  assert.notEqual(dex.getHabitat(id, shells).island, dex.getHabitat(peer, shells).island);
}
const catalog = [{ id }, { id: 'chopper_lit_hd_v2_shimeji' }];
const [own, , moved] = SHELLDEX_ISLANDS;
dex.state.occupants[moved.id] = { kind: 'shell', shellId: catalog[1].id };
assert.equal(dex.getHabitat(id, catalog).island, own);
dex.state.occupants[moved.id] = { kind: 'shell', shellId: id };
assert.equal(dex.getHabitat(id, catalog).island, moved);
dex.state.occupants = {};
assert.equal(dex.getHabitat(id, [{ id }]).island, own);
console.log('Snow Blossoms has its own print and respects saved island placements.');
