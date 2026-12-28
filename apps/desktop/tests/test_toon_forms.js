'use strict';

const assert = require('node:assert/strict');
const saved = new Map();
const storageListeners = [];
global.window = {
  localStorage: { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) },
  addEventListener(type, callback) { if (type === 'storage') storageListeners.push(callback); }
};
const data = require('../renderer/js/data');
const { StageComponent } = require('../renderer/js/components/stage');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu');
const { CompanionInstance } = require('../renderer/js/overlay_app');
const { GhostShellApp } = require('../renderer/js/app');
const { WardrobeComponent, collectionStyles, describeCollectionStyle, selectCollectionOutfit } = require('../renderer/js/components/wardrobe');

// Exercise both surfaces without requiring optional personal artwork on disk.
const slug = 'luffy_gear5_toon_6x';
const key = 'ghostshell.form.' + slug;
const shell = {
  id: slug + '_shimeji', assetDir: slug, isModularPack: true, name: 'Luffy · Gear 5 Toon',
  capabilities: {
    clips: { idle: 'idle.gif', walk: 'walk.gif' },
    motion: {
      alternates: { 'idle.gif': 'idle.webp', 'walk.gif': 'walk.webp' },
      forms: { legendary: { 'idle.gif': 'legendary--idle.webp', 'walk.gif': 'legendary--walk.webp' } }
    }
  }
};
data.markPackInstalled(slug);
data.registerModularShellCatalog([{ ...shell, slug, packSource: 'installed' }]);
const collection = new WardrobeComponent({});
collection._getAllCompanions = () => [shell, { ...shell, assetDir: 'luffy_gear5_reed_6x', id: 'reed' }];
collection.searchQuery = 'Black Nika';
assert.deepEqual(collection.getFilteredCompanions(), [shell]);
// The studio catalog can include a fully installed standalone starter.
const nika = data.findCompanion('black_nika_4x_shimeji');
const direct = nika?.packSource === 'installed' && require('../renderer/js/shell_roster').releaseMember(nika);
for (const name of ['Black Nika', 'nika']) {
  assert.equal(data.findCompanion(name)?.id, direct ? nika.id : shell.id);
}
// A partial standalone install must leave the playable Toon form discoverable.
if (direct) {
  const complete = nika.capabilities;
  try {
    nika.capabilities = { clips: { idle: 'idle.gif' } };
    assert.equal(data.findCompanion('Black Nika')?.id, shell.id);
    assert.equal(data.findCompanion('nika')?.id, shell.id);
  } finally {
    nika.capabilities = complete;
  }
}
assert(!saved.has(key), 'search must leave the saved form alone');
const app = { getCurrentShell: () => shell };
const stage = app.stage = new StageComponent(app);
stage.currentState = 'walk';
const menu = new OverlayContextMenu({});
const actor = Object.assign(Object.create(CompanionInstance.prototype), {
  id: shell.id, shell, physics: { state: 'walk' }
});
const actions = target => menu.getActionList({ shell: target }, { includeCharacterSpecials: true });
const shortcut = target => actions(target).find(item => item.shortcut === 'G');
const forms = target => stage._actionChoices(target).filter(item => item.form);
const activeForm = () => forms(shell).find(item => item.current).label;
assert.deepEqual(forms(shell).map(item => [item.detail, item.label]), [['Form', 'Gear 5 Toon'], ['Form', 'Black Nika']]);
assert.equal(activeForm(), 'Gear 5 Toon');
// Only the standalone starter gets a Black Nika portrait, in either Toon form.
const starter = { id: 'black_nika_4x_shimeji', assetDir: 'black_nika_4x' };
function checkVariations() {
  const members = [shell, starter];
  const styles = collectionStyles({ members, current: shell });
  assert.deepEqual(styles.members.map(item => describeCollectionStyle(item).style), ['Gear 5 Toon', 'Black Nika']);
  assert.equal(styles.current.shell, shell);
  assert.equal(styles.members[1].shell, starter);
  assert.equal(collectionStyles({ members, current: starter }).current.shell, starter);
  assert.equal(collectionStyles({ members: [shell], current: shell }).members.length, 1);
  assert.equal(selectCollectionOutfit(app, styles.current), false);
}
checkVariations();
assert.equal(shortcut(shell).label, 'Switch to Black Nika');
assert.equal(menu.dispatchAction(shortcut(shell).id, actor), true);
assert.equal(saved.get(key), 'legendary');
collection.searchQuery = 'Gear 5 Toon';
assert(collection.getFilteredCompanions().includes(shell));
assert.equal(data.namedPackForm(shell).title, 'Luffy · Black Nika');
assert.equal(shortcut(shell).label, 'Switch to Gear 5 Toon');
assert.equal(activeForm(), 'Black Nika');
checkVariations();
assert.equal(saved.get(key), 'legendary');
assert.match(stage._getAvatarForState(shell, 'walk'), /\/legendary--walk\.webp$/);
assert.match(actor._getSpriteForState(actor.physics.state), /\/legendary--walk\.webp$/);
assert.match(data.getStaticRestSpriteInfo(shell).url, /\/legendary--idle\.webp$/);
assert.equal(menu.dispatchAction('pack_form_ancient', actor), false);
assert.equal(menu.dispatchAction(shortcut(shell).id, actor), true);
assert.equal(saved.get(key), 'adolescent');
assert.match(actor._getSpriteForState(actor.physics.state), /\/walk\.webp$/);
assert.equal(actor.id, slug + '_shimeji');

// A change from the other window should refresh an already visible dashboard.
let visible;
stage.update = () => { visible = data.namedPackForm(shell).title; };
global.document = new EventTarget();
GhostShellApp.prototype._bindGlobalShortcuts.call(app);
saved.set(key, 'legendary');
for (const listener of storageListeners) listener({ key });
assert.equal(visible, 'Luffy · Black Nika');
stage._chooseAction(forms(shell).find(item => item.form === 'adolescent'));
assert.equal(visible, 'Luffy · Gear 5 Toon');
assert.equal(saved.get(key), 'adolescent');
assert.equal(stage.currentState, 'walk');

const creature = { ...shell, assetDir: 'milk_pastoral_hd' };
assert.deepEqual(forms(creature).map(item => [item.detail, item.label]),
  [['Evolution', 'Adolescent'], ['Evolution', 'Legendary']]);
assert.equal(shortcut(creature), undefined);
assert.equal(shortcut({ ...shell, capabilities: {} }), undefined);
assert.equal(shortcut({ assetDir: 'luffy_24fps' }).id, 'gear_5_transform');
assert.equal(shortcut({ assetDir: 'luffy_gear5_24fps' }).id, 'gear_5_transform');
console.log('PASS Toon form picker, desktop switch, saved selection and legacy controls');
