'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const roster = require('../renderer/js/shell_roster');
const data = require('../renderer/js/data');
global.window = { addEventListener() {} };
const { GhostShellApp } = require('../renderer/js/app');
const { MultiCompanionManager } = require('../renderer/js/overlay_app');
const { WardrobeComponent } = require('../renderer/js/components/wardrobe');
const { ShelldexComponent } = require('../renderer/js/components/shelldex');
const { SWARM_PRESETS } = require('../renderer/js/components/settings');

const classic = 'kaori_shimeji', koi = 'kaori_pastoral_3x_shimeji';
const vesper = 'vesper_shimeji', witch = 'antigravity_witch_24fps_shimeji';
const old = 'yor_plugsuit_shimeji', suit = 'yor_plugsuit_hd_shimeji';
const thorn = 'yor_thorn_dress_hd_shimeji', legacy = 'yor_forger_24fps_shimeji';
const ghost = 'ghostshell_shimeji';
const formerYors = [old, thorn, legacy, 'thorn_assassin_shimeji'];
const retired = [classic, vesper, ...formerYors];
const absent = rows => assert(!rows.some(s => roster.isArchived(s.id || s)));

for (const [id, target] of [[classic, koi], [vesper, null], ...formerYors.map(id => [id, suit])]) {
  const slug = id.replace(/_shimeji$/, '');
  for (const save of [id, slug, 'builtin/' + id, 'installed/' + slug, 'packs/local_imported/' + slug]) {
    assert.equal(roster.resolve(save), target);
    assert.equal(roster.readSettings({ active_shell_id: save }, () => false).active_shell_id, ghost);
  }
  assert.equal(data.registerModularShellCatalog([{ slug, id, packSource: 'installed' }]), 0);
  assert.equal(data.registerModularShellCatalog([{ slug: 'other', id }]), 0);
  assert.equal(data.isCompanionAssetAvailable(id), false);
}
for (const id of [koi, suit, witch, 'yoruichi_24fps_shimeji', ...roster.releaseIds]) {
  assert.equal(roster.resolve(id), id);
  assert.equal(roster.readSettings({ active_shell_id: id }, () => false).active_shell_id, id);
}
const raw = {
  shell_ui_rig_v2_migrated: true, active_shell_id: old,
  deployed_shells: [old, suit, thorn, classic, koi, vesper, witch],
  swarm_preview_ids: [vesper, classic, old, suit],
  shell_scale_overrides: { [old]: .42, [classic]: .71, [koi]: .51 },
  shell_lighting_overrides: { [old]: false, [classic]: false, [koi]: true },
  item_stats: { by_shell: { [vesper]: { totalItems: 9 } } }
};
const original = JSON.stringify(raw);
const cfg = roster.readSettings(raw);
assert.equal(JSON.stringify(raw), original);
assert.equal(cfg.active_shell_id, suit);
assert.deepEqual(cfg.deployed_shells, [suit, koi, witch]);
assert.deepEqual(cfg.swarm_preview_ids, [koi, suit]);
assert.deepEqual(cfg.shell_scale_overrides, { ...raw.shell_scale_overrides, [suit]: .42 });
assert.deepEqual(cfg.shell_lighting_overrides, { ...raw.shell_lighting_overrides, [suit]: false });
assert.deepEqual(cfg.item_stats, raw.item_stats);
assert.deepEqual(roster.readSettings(cfg), cfg);
assert.deepEqual(roster.starterSwarm(new Set([...retired, ghost]), [...retired, ghost]), [ghost]);
assert.equal(data.findCompanion('Vesper'), null);
assert.equal(data.findCompanion('Starlight Witch').id, witch);
assert.equal(data.resolvePhysicalCharDir(data.findCompanion(witch).assetDir), 'starlight_witch');
assert.deepEqual(SWARM_PRESETS.find(p => p.id === 'starlight_flame').shells, [witch, 'ignis_shimeji']);
absent(data.ALL_COMPANIONS);

// Run the actual host catalog and settings IPC in a private profile. No windows
// are created. Registry rows below come from the checkout, including BYO packs.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-archive-'));
const file = path.join(tmp, 'selection.json');
process.env.GHOSTSHELL_SETTINGS_PATH = file;
fs.writeFileSync(file, original);
const ipc = new Map();
const register = (key, fn) => ipc.set(key, fn);
require.cache[require.resolve('electron')] = { loaded: true, exports: {
  app: { on() {}, whenReady: () => new Promise(() => {}), getPath: () => tmp },
  ipcMain: { on: register, handle: register }
} };
require('../main');
const senderFrame = { url: pathToFileURL(path.resolve(__dirname, '../renderer/index.html')).href };
const event = { senderFrame, sender: { mainFrame: senderFrame } };
const call = (key, ...args) => ipc.get(key)(event, ...args);

async function run() {
  const modules = await call('list-shell-modules');
  absent(await call('get-available-characters'));
  absent(modules.installedPackDirs);
  absent(modules.shells);
  assert(!modules.shells.some(row => roster.isArchived(row.slug)));
  const has = id => modules.shells.some(s => s.id === id && s.packSource === 'installed');
  const initial = await call('get-settings');
  assert.equal(initial.active_shell_id, has(suit) ? suit : ghost);
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  assert.equal((await call('deploy-shell', vesper)).deployed, false);
  assert.equal((await call('install-shell-module', 'yor_plugsuit')).success, false);
  assert((await call('save-settings', { theme: 'PORCELAIN' })).success);
  const written = JSON.parse(fs.readFileSync(file));
  for (const key of Object.keys(raw)) assert.deepEqual(written[key], raw[key], 'preserve ' + key);
  data.registerModularShellCatalog(modules.shells);
  assert.equal(data.findCompanion('Yor')?.id, has(suit) ? suit : undefined);
  assert.equal(data.findCompanion('Yor Plugsuit')?.id, has(suit) ? suit : undefined);
  if (has(koi)) assert.equal(data.findCompanion(classic).id, koi);
  if (has(suit)) assert.equal(data.findCompanion(old).id, suit);

  // Collision regression is independent of the locally installed artwork.
  const forms = [suit, thorn].map(id => ({ slug: id.slice(0, -8), id: 'yor_shimeji',
    name: 'Yor', packSource: 'installed', installed: true }));
  data.registerModularShellCatalog(forms);
  data.registerModularShellCatalog(forms.slice().reverse());
  absent(data.ALL_COMPANIONS);
  assert.equal(data.ALL_COMPANIONS.filter(s => s.id === suit).length, 1);
  assert.equal(data.findCompanion(suit).name, 'Yor Plugsuit');
  for (const id of formerYors) assert.equal(data.findCompanion(id).id, suit);
  assert.equal(data.findCompanion('Yor').id, suit);
  assert.equal(data.findCompanion('Yor Plugsuit').id, suit);
  assert.equal(data.findCompanion(old).id, suit);
  const dashboard = Object.create(GhostShellApp.prototype);
  dashboard.deployedShells = new Set();
  dashboard.companions = data.ALL_COMPANIONS;
  dashboard.selectShell('Yor');
  assert.equal(dashboard.currentShellId, suit);
  dashboard.selectShell(old);
  dashboard.selectShell(vesper);
  assert.equal(dashboard.currentShellId, suit);
  const manager = Object.create(MultiCompanionManager.prototype);
  assert.equal(manager._resolveCanonicalShellId('Yor'), suit);
  assert.equal(manager._resolveCanonicalShellId('Yor Plugsuit'), suit);
  assert.equal(manager._resolveCanonicalShellId(old), suit);
  const wardrobe = new WardrobeComponent(dashboard);
  wardrobe.searchQuery = 'Yor';
  assert.equal(wardrobe.getFilteredCompanions()[0].id, suit);
  wardrobe.searchQuery = 'Yor Plugsuit';
  assert.deepEqual(wardrobe.getFilteredCompanions().map(s => s.id), [suit]);
  wardrobe.searchQuery = 'Starlight Witch';
  assert(wardrobe.getFilteredCompanions().some(s => s.id === witch));
  const islands = JSON.stringify({
    hatchedShellIds: [old, suit, thorn, vesper, witch],
    occupants: {
      spirit_lagoon: { kind: 'shell', shellId: old },
      sakura_falls: { kind: 'shell', shellId: vesper }
    }
  });
  Object.defineProperty(global, 'localStorage', { value: {
    getItem: key => key === 'ghostshell_shelldex_v1' ? islands : null,
    setItem: () => assert.fail('Opening a saved collection must not modify it')
  }, configurable: true });
  const dex = new ShelldexComponent(dashboard);
  absent(dex._getAllShells());
  assert.deepEqual(dex.state.hatchedShellIds, [suit, witch]);
  assert.equal(dex.state.occupants.spirit_lagoon.shellId, suit);
  assert.deepEqual(dex.state.occupants.sakura_falls, dex._defaultState().occupants.sakura_falls);
  assert.equal(dex._getShellById(old).id, suit);
  assert.equal(dex._getShellById(thorn).id, suit);
  console.log('Archive filtering, installed editions, old selections and private profile round trip passed.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
