'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {projectCatalog} = require('../../shared/shelldex/card/catalog.cjs');
const {layout} = require('../../shared/shelldex/card/panorama');
const {read, snapshot} = require('../../shared/shelldex');
const growth = require('../../desktop_electron/renderer/js/shell_growth');
const root = path.resolve(__dirname, '../..');
const {index, community} = projectCatalog(read(snapshot), growth);

const starters = fs.readdirSync(path.join(root, 'assets/characters'), {withFileTypes:true})
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
assert.deepEqual(Object.keys(index).sort(), starters, 'Starter folders and catalog differ');
for (const {art} of [...Object.values(index), ...Object.values(community)]) {
  fs.accessSync(path.join(root, 'desktop_electron/renderer/assets/shelldex/still-worlds', art + '.webp'));
}
// The only bundled evolution portrait is the first frame of the baby idle.
for (const [slug, card] of Object.entries(community)) {
  if (card.evolutionLevels) fs.accessSync(path.join(root, 'shared/shelldex/portraits', slug + '.png'));
}

for (const [name, data] of Object.entries({
  'android/prints/index':index, 'android/prints/community':community, 'shelldex/panorama':layout
})) {
  const file = path.join(root, 'shared', name + '.json');
  const json = JSON.stringify(data, null, 2) + '\n';
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (process.argv.includes('--check')) assert.equal(existing, json, 'Stale card data: ' + name);
  else if (existing !== json) fs.writeFileSync(file, json);
}
