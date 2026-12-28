'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { catalog, effectName } = require('../renderer/js/components/stage_islands.js');
const { SHELLDEX_ISLANDS, ShelldexComponent } = require('../renderer/js/components/shelldex.js');
const prints = require('../renderer/js/components/shelldex_prints.js');
const variants = require('../../../shared/shelldex/variants.js');
const starters = require('../renderer/js/shell_editions.js');

const { scenes, automatic } = catalog(SHELLDEX_ISLANDS, prints, variants);
const root = path.join(__dirname, '../renderer');
const paintings = ['assets/shelldex/scapes', '../../../shared/scenes/still-worlds/islands']
  .flatMap(folder => fs.readdirSync(path.join(root, folder))
    .filter(file => file.endsWith('.webp')).map(file => folder + '/' + file));
assert.deepEqual([...scenes.values()].map(s => s.scapeUrl).sort(), paintings.sort(),
  'Every live island is offered once, including optional and shared prints');
const artwork = new Map();
for (const { scapeUrl, sky } of scenes.values()) {
  for (const asset of [scapeUrl, sky].filter(Boolean)) {
    const bytes = fs.readFileSync(path.join(root, asset));
    const digest = require('node:crypto').createHash('sha256').update(bytes).digest('hex');
    assert(!artwork.has(digest), asset + ' repeats the artwork in ' + artwork.get(digest));
    artwork.set(digest, asset);
  }
}

for (const scene of scenes.values()) {
  assert(effectName(scene), 'Searchable effect for ' + scene.id);
  assert(scene.stageFloor > 0 && scene.stageFloor < 100);
  if (scene.sky) {
    assert(fs.existsSync(path.join(root, scene.sky)), scene.sky);
    assert(scene.printFloor && scene.motion && scene.accent, scene.id);
  }
}

const dex = Object.create(ShelldexComponent.prototype);
dex.state = dex._defaultState();
const active = starters.map(({ id }) => automatic(id, dex.getHabitat(id, starters).island, dex.state).id);
assert.equal(new Set(active).size, starters.length, 'Every starter has a different automatic island');
const registry = require('../../../shared/shelldex/registry.json');
assert.equal(new Set([...prints.values()].map(p => p.art)).size, prints.size, 'Each edition has a unique painting');
for (const {id} of [...registry.included, ...registry.shells, ...starters]) {
  const print = prints.get(id);
  assert(print, 'Missing print for ' + id);
  assert.equal(automatic(id, SHELLDEX_ISLANDS[0], { occupants: {} }).id, print.art, id);
  for (const layer of scenes.get(print.art).backdrop || []) assert(fs.existsSync(path.join(root, layer)));
}
// One Boa tile with two selectable editions. The selected ID decides the island.
const boas = starters.filter(s => variants.key(s.id) === 'Boa Hancock');
assert.equal(boas.length, 2);
const boaGroups = variants.group(boas);
assert.equal(boaGroups.length, 1);
assert.deepEqual(boaGroups[0].members.map(s => variants.lookup(s.id).style), ['Ink Pond', 'Amber Dream']);
for (const [entry, art] of [[boas[0], 'lotus_ink'], [boas[1], 'amber_palace']]) {
  variants.remember(entry.id);
  const [tile] = variants.group(boas);
  assert.equal(tile.current.id, entry.id);
  assert.equal(automatic(tile.current.id, SHELLDEX_ISLANDS[0], dex.state).id, art);
}

const home = SHELLDEX_ISLANDS[0];
assert.equal(automatic('unknown_shimeji', home, dex.state), home);
assert.equal(automatic('orbi_navy_3x_shimeji', home, dex.state).id, 'manta');
assert.equal(automatic('kaori_pastoral_3x_shimeji', home, dex.state).id, 'plum_orchard');
assert.equal(automatic('milk_pastoral_hd_shimeji', home, dex.state).motion, 'petal');
const id = 'ghostshell_shimeji';
assert.equal(automatic(id, home, dex.state).id, 'ghostshell');
dex.state.occupants[home.id] = { kind: 'shell', shellId: id };
assert.equal(automatic(id, home, dex.state), home, 'Saved placements have priority');
console.log(scenes.size, 'unique Deploy islands including all bundled paintings');
