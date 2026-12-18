'use strict';

// Load the actual packaged files, so the source checkout cannot mask missing modules.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || 'dist', process.platform === 'darwin'
  ? 'GhostShell.app/Contents/Resources/app' : 'GhostShell/resources/app');
const load = name => require(path.join(root, 'apps/desktop', name));
const entry = require(path.join(root, 'package.json')).main;
assert.equal(entry, 'apps/desktop/main.js');
fs.accessSync(path.join(root, entry));
for (const file of ['apps/desktop/renderer/js/icon_motion.js', 'apps/desktop/renderer/assets/brush.svg',
  'shared/scenes/egg_art.js', 'shared/scenes/shell_light.js', 'shared/scenes/shelldex_hatch.js',
  'shared/scenes/still-worlds/depth/tide-sky.webp', 'shared/scenes/labs/coast.webp']) {
  fs.accessSync(path.join(root, file));
}
assert.equal(typeof load('target/ghostshell.node').CompanionSession, 'function');
assert.equal(typeof load('target/kinematics.js').group, 'function');
for (const name of ['component_surfaces', 'display_panels', 'window_geometry', 'typing_activity', 'media_permissions', 'window_play']) {
  assert.equal(load(name), require(path.join(root, 'apps/desktop/host', name)), name);
}
const helper = process.platform === 'darwin' ? 'window-play' : 'window_play.py';
fs.accessSync(path.join(root, 'apps/desktop/host', helper));
for (const script of ['prints', 'panorama']) require(path.join(root, 'shared/shelldex/card', script));
const plates = path.join(root, 'assets/cards/card-backs');
const inventory = require(path.join(root, 'assets/PROVENANCE.json')).assets;
for (const [name, info] of Object.entries(inventory)) {
  if (!name.startsWith('cards/card-backs/')) continue;
  const content = fs.readFileSync(path.join(root, 'assets', name));
  assert.equal(require('node:crypto').createHash('sha256').update(content).digest('hex'), info.sha256, name);
}
assert.ok(fs.readdirSync(plates).includes('logo.png'));
const registry = load('shelldex_registry');
const catalog = registry.read(registry.snapshot);
const library = load('agent.cjs').library();
assert.equal(registry.snapshot, path.join(root, 'shared/shelldex/registry.json'));
assert.equal(typeof load('pack_clips').readPackClips, 'function');
assert.equal(typeof load('agent.cjs').rpc, 'function');
// Upgradable companions use one catalog identity for the built-in GIFs and HD download.
const upgrades = catalog.shells.filter(row => load('renderer/js/shell_roster').editionForPack(row.slug)?.bundled);
assert.deepEqual(upgrades.map(row => row.slug).sort(), ['kaajal', 'mother']);
assert.deepEqual([...library.keys()].sort(), [...catalog.included, ...upgrades].map(row => row.slug).sort());
for (const {slug, actions} of upgrades) {
  const dir = path.join(root, 'assets/characters', slug);
  const manifest = require(path.join(dir, 'manifest.json'));
  assert.deepEqual(Object.keys(manifest.sprites).sort(), [...actions].sort());
  for (const file of Object.values(manifest.sprites)) {
    const bytes = fs.readFileSync(path.join(dir, file));
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), manifest.checksums[file], file);
  }
}
for (const entry of catalog.shells) registry.cardMetadata(entry);
for (const folder of ['packs', 'output', 'archive', 'tests', 'tools/atelier', 'apps/desktop/alternate']) {
  assert.ok(!fs.existsSync(path.join(root, folder)), 'Unexpected studio content in app: ' + folder);
}
console.log('Verified portable desktop with', library.size, 'included shells and', catalog.count, 'public packs.');
