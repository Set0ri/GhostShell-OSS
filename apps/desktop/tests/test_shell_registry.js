'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '../renderer', file), 'utf8');
const editions = require('../renderer/js/shell_editions');
const slug = 'registry_fixture';
const id = slug + '_shimeji';
const sample = { id, name: 'Fixture · Mist', profile: 'general_hd', required: 114, requiredForm: 'mist', requireWebp: true, displayNameOverride: true };

// A packaged desktop checkout can run without access to the private studio.
const studio = path.resolve(__dirname, '../../../output/Shell-roster');
if (fs.existsSync(path.join(studio, 'edition-registry.cjs'))) {
  const { check, renderRegistry } = require(path.join(studio, 'edition-registry.cjs'));
  check();
  const row = { no: 999, slug, label: 'Fixture', displayName: sample.name, profile: sample.profile,
    count: sample.required, form: 'mist', approval: 'studio_only' };
  const source = renderRegistry([row]);
  assert(!source.includes(row.approval));
  assert.equal(vm.runInNewContext(source + '\nJSON.stringify(ShellEditions)'), JSON.stringify([sample]));
  assert.throws(() => renderRegistry([row, { ...row, slug: 'other' }]), /duplicate roster number/);
  assert.throws(() => renderRegistry([{ ...row, slug: '../bad' }]), /Invalid edition slug/);
}
for (const page of ['index.html', 'overlay.html']) {
  const html = read(page);
  const files = ['shell_editions', 'shell_roster', 'data'].map(name => html.indexOf('src="js/' + name + '.js"'));
  assert(files[0] >= 0 && files[0] < files[1] && files[1] < files[2], page + ' registry script order');
}

const rosterSource = read('js/shell_roster.js');
const load = entry => vm.runInNewContext(rosterSource, { ShellStarters: [...editions, entry] });
assert.throws(() => load(editions[0]), /Duplicate/);
assert.throws(() => load({ ...sample, id: 'aria_shimeji' }), /Duplicate/);
assert.throws(() => load({ ...sample, id: 'key_wanderer_shimeji' }), /retired/);
assert.throws(() => load({ ...sample, profile: 'missing' }), /profile/);
assert.throws(() => load({ ...sample, required: 113 }), /count/);

// Simulate a new edition without touching production data or the user's packs.
const warnings = [];
const context = vm.createContext({ window: {}, HudIcons: require('../renderer/js/components/hud_icons'),
  ShellVariants: require('../../../shared/shelldex/variants'), ShellStarters: [...editions, sample],
  console: { warn: (...args) => warnings.push(args) } });
for (const script of ['shell_roster', 'shell_growth', '../../../../shared/shelldex/card/panorama', 'data', '../../../../shared/scenes/shell_light', '../../../../shared/scenes/egg_art', '../../../../shared/scenes/shelldex_hatch',
  'components/shell_print', '../../../../shared/shelldex/card/prints', 'components/shelldex']) {
  vm.runInContext(read('js/' + script + '.js'), context, { filename: script });
}
const roster = vm.runInContext('ShellRoster', context);
const entry = roster.editionForPack(slug);
const { applyShellCatalog, findCompanion, getShellAssetBasePath, ALL_COMPANIONS } = context.window;
const files = (prefix, ext) => Object.fromEntries(entry.actions.map(k => [k + '.gif', prefix + k + ext]));
const clips = Object.fromEntries(entry.actions.map(k => [k, k + '.gif']));
const motion = { alternates: files('', '.webp') };
const pack = { slug, name: 'Old title', packSource: 'installed', catalogDownloads: 0, capabilities: { clips, motion } };
assert.equal(applyShellCatalog({ shells: [{ slug: 'other_pack', id }] }), 0, 'reserve the ID even before installation');
assert.equal(applyShellCatalog({ installedPackDirs: [slug], strictInstalledPackDirs: [slug], shells: [pack] }), 1);
const shell = findCompanion(id);
assert.equal(context.window.getShellFeedMeta(shell).downloadsCompact, '0');
const uncounted = { ...shell, catalogDownloads: undefined, deployCountNum: 120000 };
assert.equal(context.window.getShellFeedMeta(uncounted).downloadsNum, 0, 'popularity ignores sample deployments');
assert.equal(context.window.getShellFeedMeta(uncounted).downloadsCompact, '0');
assert.equal(shell.name, sample.name);
assert(!roster.releaseMember(shell), 'the required form must be complete');
const complete = { ...pack, catalogDownloads: 1234, capabilities: { clips, motion: { ...motion, forms: { mist: files('mist--', '.webp') } } } };
assert.equal(applyShellCatalog({ modules: [complete, complete] }), 0);
assert.equal(findCompanion(id), shell);
assert.equal(context.window.getShellFeedMeta(shell).downloadsExact, '1,234');
assert(roster.releaseMember(shell));
assert.equal(getShellAssetBasePath(shell), '../../../packs/installed/' + slug);
assert.equal(ALL_COMPANIONS.filter(item => item.id === id).length, 1);
assert(context.getShellListFromRuntime({ companions: ALL_COMPANIONS }).includes(shell));
assert.equal(applyShellCatalog({ shells: [{ slug: 'other_pack', id: 'toko_shimeji' }] }), 0);
assert.equal(findCompanion('toko_shimeji').assetDir, 'aria');
assert.equal(warnings.length, 2);
console.log('Offline preset, browser loading, shell identity and Shelldex registration passed.');
