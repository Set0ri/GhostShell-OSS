'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { catalog, effectName } = require('../renderer/js/components/stage_islands.js');
const { SHELLDEX_ISLANDS, ShelldexComponent } = require('../renderer/js/components/shelldex.js');
const prints = require('../renderer/js/components/shelldex_prints.js');
const variants = require('../../../shared/desktop/shell_variants.js');
const starters = require('../renderer/js/shell_editions.js');

const { scenes, automatic } = catalog(SHELLDEX_ISLANDS, prints, variants);
const root = path.join(__dirname, '../renderer');
const paintings = ['assets/shelldex/scapes', '../../../shared/scenes/still-worlds/islands']
  .flatMap(folder => fs.readdirSync(path.join(root, folder))
    .filter(file => file.endsWith('.webp')).map(file => folder + '/' + file));
assert.deepEqual([...scenes.values()].map(s => s.scapeUrl).sort(), paintings.sort(),
  'Every live island is offered once, including optional and shared prints');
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
assert(new Set(active).size >= 23, 'Starter shells use a range of islands even without manual selection');
const home = SHELLDEX_ISLANDS[0];
assert.equal(automatic('unknown_shimeji', home, dex.state), home);
assert.equal(automatic('orbi_navy_3x_shimeji', home, dex.state).id, 'orbi_navy');
assert.equal(automatic('kaori_pastoral_3x_shimeji', home, dex.state).id, 'ink');
assert.equal(automatic('milk_pastoral_hd_shimeji', home, dex.state).motion, 'petal');
const id = 'ghostshell_shimeji';
assert.equal(automatic(id, home, dex.state).id, 'ghostshell');
dex.state.occupants[home.id] = { kind: 'shell', shellId: id };
assert.equal(automatic(id, home, dex.state), home, 'Saved placements have priority');
console.log(scenes.size, 'unique Deploy islands including all bundled paintings');
