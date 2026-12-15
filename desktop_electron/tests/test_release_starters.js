'use strict';
const assert = require('node:assert/strict');
const { firstRelease, releaseIds, releaseMember, starterSwarm, readSettings } = require('../renderer/js/shell_roster');
const prints = require('../renderer/js/components/shelldex_prints');
const hd = firstRelease.slice(18);
assert.equal(new Set(releaseIds).size, 22);
assert.deepEqual(hd.map(row => [row.id, row.name, row.profile, row.required]), [
  ['korra_stormglass_4x_shimeji', 'Korra · Stormglass', 'stormglass', 124],
  ['shadow_wolf_3x_shimeji', 'Shadow Wolf', 'general_hd', 114],
  ['luffy_gear5_toon_6x_shimeji', 'Gear 5 Toon', 'gear5_toon', 115],
  ['luffy_gear5_reed_6x_shimeji', 'Gear 5 Reed Pen', 'male_hd', 114],
]);
assert.deepEqual(hd.filter(row => row.requiredForm).map(row => row.requiredForm), ['legendary']);
const hdIds = hd.map(row => row.id);
assert.deepEqual(starterSwarm(new Set(hdIds), []), hdIds.slice(0, 3));
const saved = { active_shell_id: hdIds[2], deployed_shells: ['luffy_gear5_24fps_shimeji', ...hdIds] };
assert.deepEqual(readSettings(saved), saved);

function fixture(entry) {
  const clips = Object.fromEntries(entry.actions.map(key => [key, key + '.gif']));
  const webps = prefix => Object.fromEntries(entry.actions.map(key => [key + '.gif', prefix + key + '.webp']));
  const motion = { alternates: webps('') };
  if (entry.profile === 'gear5_toon') motion.forms = { legendary: webps('legendary--') };
  return entry.hd ? { clips, motion } : { clips };
}

assert.equal(firstRelease.filter(s=>s.required===110).length,10);
assert.equal(firstRelease.filter(s=>s.required===67).length,2);
assert.deepEqual(starterSwarm(new Set(releaseIds),[]), releaseIds.slice(0,3));
assert.deepEqual(starterSwarm(new Set(releaseIds.slice(1)),[]),releaseIds.slice(1,4));
assert.deepEqual(firstRelease.slice(0,7).map(s=>s.name),
  ['Oden', 'Milk', 'GhostShell', 'Ghost', 'Luffy', 'Chopper', 'Eris']);
assert.equal(firstRelease.filter(s=>s.profile==='classic').length,6);
const id='nightlight_pastoral_hd_shimeji';
assert.equal(firstRelease.find(e=>e.id===id).name,'Oden');
assert.equal(prints.get(id).name,'Oden');
assert.equal(readSettings({active_shell_id:id}).active_shell_id,id);
for (const entry of firstRelease) {
  if (entry.profile === 'classic') {
    const shell = { id: entry.id, assetDir: entry.assetDir };
    assert.equal(releaseMember(shell), !entry.modular);
    assert(releaseMember({...shell,packSource:'installed'}));
    assert(!releaseMember({...shell,assetDir:'unexpected'}));
    continue;
  }
  assert.equal(new Set(entry.actions).size, entry.required);
  const shell = { id: entry.id, capabilities: fixture(entry) };
  const { clips, motion } = shell.capabilities;
  assert(releaseMember(shell));
  assert(!releaseMember({ ...shell, id: 'unknown' }));
  if (entry.hd) {
    // Each slot must fail independently when removed or pointed at a sibling.
    for (const map of [clips, motion.alternates, ...(motion.forms ? [motion.forms.legendary] : [])]) {
      const [first, second] = Object.keys(map);
      for (const key of Object.keys(map)) {
        const value = map[key];
        delete map[key];
        assert(!releaseMember(shell), entry.name + ' missing ' + value);
        map[key] = map[key === first ? second : first];
        assert(!releaseMember(shell), entry.name + ' duplicated ' + value);
        map[key] = value;
      }
    }
    assert(releaseMember(shell));
  }
  clips.extra = 'extra.gif';
  delete clips.walk;
  assert(!releaseMember(shell), 'extras cannot replace required actions');
  clips.walk = clips.idle;
  assert(!releaseMember(shell), 'aliases cannot replace distinct clips');
}
console.log('Release membership, action coverage, saved IDs and starter order passed.');

// Exercise the actual search, ID resolution and preview routes without changing a profile.
global.window = {};
const fs = require('node:fs');
const path = require('node:path');
const data = require('../renderer/js/data');
const library = require('../renderer/js/shell_library');
const { readPackClips, readPackManifest, readPackMotion } = require('../pack_clips');
const { StageComponent } = require('../renderer/js/components/stage');
const { WardrobeComponent, formatCleanShellTitle } = require('../renderer/js/components/wardrobe');
const stage = new StageComponent({});
const picker = Object.assign(Object.create(WardrobeComponent.prototype), {
  filterAvailableOnly: true, activeCategory: 'Starters', sortIndex: 0
});
function search(query) {
  picker.searchQuery = query;
  return picker.getFilteredCompanions().map(s => s.id);
}
const legacy = data.findCompanion('luffy_shimeji');
assert.equal(data.findCompanion('Luffy'), legacy);
assert.equal(data.findCompanion('Hina').id, 'viper_shimeji');
for (const slug of ['luffy_reed_hd_v2', 'viper_lantern_3x', 'orbi_pink_3x', 'orbi_navy_3x', 'rubber_pirate']) {
  const row = firstRelease.find(s => s.id === slug + '_shimeji');
  const dir = path.join(__dirname, '..', '..', 'packs', 'installed', slug);
  // Source-only builds use fixture metadata. Installed editions must pass on their actual files.
  const clips = fs.existsSync(dir) ? readPackClips(dir) :
    row.modular ? { idle:'idle.gif', meat_feast:'meat_feast.gif', special:'meat_feast.gif' } :
      Object.fromEntries(row.actions.map(action => [action, action + '.gif']));
  assert(clips, slug);
  data.registerModularShellCatalog([{slug, name:row.name, packSource:'installed', capabilities:{clips}}]);
  assert(releaseMember(data.findCompanion(row.id)), slug);
  if (row.modular && fs.existsSync(dir)) assert.equal(data.getPackActionNames(data.findCompanion(row.id)).length,19);
}
assert.equal(data.findCompanion('  lUfFy ').id, 'luffy_reed_hd_v2_shimeji');
assert.equal(data.findCompanion('luffy_shimeji'), legacy);
const classic = data.findCompanion('Luffy Classic');
assert.equal(classic.id, 'rubber_pirate_shimeji');
assert.deepEqual(search('Luffy Classic'), [classic.id]);
assert.equal(stage._getAvatarForState(classic, 'special'), '../../packs/installed/rubber_pirate/meat_feast.gif');
assert(!data.getPackActionNames(classic).includes('special'));
for (const color of ['Navy', 'Pink']) {
  const slug = 'orbi_' + color.toLowerCase();
  const label = 'Orbi ' + color + ' Classic';
  const shell = data.findCompanion(label);
  assert.equal(shell.id, slug + '_shimeji');
  assert.equal(data.findCompanion(slug + '_3x').id, slug + '_3x_shimeji');
  assert.equal(formatCleanShellTitle(shell),label);
  assert.deepEqual(search(label), [shell.id]);
  const states = new Set([...stage.states, ...stage._getCharacterCustomActions(shell)]);
  for (const key of library.keys(shell)) {
    if (key !== 'idle') assert(states.has(key), key);
    const file = key === 'special' ? 'snow_day_custom.gif' : library.file(shell,key);
    assert.equal(stage._getAvatarForState(shell,key), '../../assets/characters/' + slug + '/' + file);
    assert(fs.existsSync(path.join(__dirname,'..','..','assets','characters',slug,file)));
  }
  assert(stage._getAvatarForState(shell,'orbi_binary_orbit').endsWith('/balloon.gif'));
}
// Source-only builds have no private artwork. An explicit directory requires all four packs.
const hdRoot = process.env.GHOSTSHELL_HD_PACK_DIR || path.resolve(__dirname, '../../packs/installed');
const legacyGear = data.findCompanion('luffy_gear5');
let physical = 0;
for (const entry of hd) {
  const slug = entry.id.replace(/_shimeji$/, '');
  const dir = path.join(hdRoot, slug);
  let capabilities, name;
  if (process.env.GHOSTSHELL_HD_PACK_DIR || fs.existsSync(dir)) {
    const manifest = readPackManifest(dir);
    const clips = readPackClips(dir, manifest);
    assert(clips, 'Missing or incomplete ' + slug);
    capabilities = { clips, motion: readPackMotion(dir, manifest, clips) };
    name = manifest.name;
    physical++;
  } else {
    capabilities = fixture(entry);
    name = 'Old edition name';
  }
  data.registerModularShellCatalog([{ slug, name, packSource: 'installed', capabilities }]);
  const shell = data.findCompanion(entry.id);
  assert(releaseMember(shell), slug);
  assert.equal(formatCleanShellTitle(shell), entry.name);
  assert.deepEqual(search(entry.name), [entry.id]);
  assert.deepEqual(new Set(data.getPackActionNames(shell)), new Set(entry.actions));
  for (const action of entry.actions) {
    assert.equal(stage._getAvatarForState(shell, action), '../../packs/installed/' + slug + '/' + action + '.webp');
  }
  if (entry.profile === 'gear5_toon') {
    data.packForm(shell, 'legendary');
    for (const action of entry.actions) {
      assert.equal(stage._getAvatarForState(shell, action), '../../packs/installed/' + slug + '/legendary--' + action + '.webp');
    }
    data.packForm(shell, 'adolescent');
    assert.equal(data.findCompanion(entry.id), shell);
  }
}
assert.deepEqual(search('').slice(-4), hdIds);
assert.equal(data.findCompanion('luffy_gear5'), legacyGear);
console.log('HD starter picker and Black Nika passed with ' + physical + ' installed packs and ' + (4 - physical) + ' fixtures.');
picker.activeCategory = 'All';
assert.deepEqual(search('Hina Classic'), ['viper_shimeji']);
assert.equal(data.findCompanion('Hina').id, 'viper_lantern_3x_shimeji');
assert.equal(formatCleanShellTitle(data.findCompanion('Hina Classic')), 'Hina (Classic)');
console.log('Classic search, distinct IDs, native Orbi previews and Feast Boost passed.');
