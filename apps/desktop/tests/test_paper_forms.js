'use strict';
const assert = require('node:assert/strict');
const saved = new Map();
global.window = {
  localStorage: { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) },
  addEventListener() {}
};
const data = require('../renderer/js/data');
const { StageComponent } = require('../renderer/js/components/stage');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu');
const clips = { idle: 'idle.gif', walk: 'walk.gif', typing: 'typing.gif' };
const motion = {
  alternates: { 'idle.gif': 'idle.webp', 'walk.gif': 'walk.webp', 'typing.gif': 'typing.webp' },
  forms: { legendary: { 'idle.gif': 'legendary--idle.webp', 'walk.gif': 'legendary--walk.webp',
    'typing.gif': 'legendary--typing.webp' } }
};
function sample(assetDir) {
  return { id: assetDir + '_shimeji', assetDir, isModularPack: true,
    name: 'C.C.', capabilities: { clips, motion } };
}
const shell = sample('cc_paper_lily_3x');
const toon = sample('luffy_gear5_toon_6x');
const stage = new StageComponent({ getCurrentShell: () => shell });
const activeForm = () => stage._actionChoices(shell).find(item => item.form && item.current).label;
const menu = new OverlayContextMenu({});
const shortcut = () => menu.getActionList({ shell }, { includeCharacterSpecials: true })
  .find(item => item.shortcut === 'G');
assert.equal(data.namedPackForm(sample('other')), null);
assert.equal(data.namedPackForm({ ...shell, capabilities: { clips } }), null);
assert.equal(data.namedPackForm(shell).title, 'C.C. · Lily gown');
assert.equal(shortcut().label, 'Switch to White pilot suit');
assert.equal(activeForm(), 'Lily gown');
assert.equal(data.packForm(shell, 'legendary'), 'legendary');
assert.equal(data.namedPackForm(shell).title, 'C.C. · White pilot suit');
assert.equal(activeForm(), 'White pilot suit');
assert.equal(shortcut().label, 'Switch to Lily gown');
assert.equal(data.packArtwork(shell, 'typing.gif'), 'legendary--typing.webp');
assert.equal(data.packArtwork(shell, 'walk.gif'), 'legendary--walk.webp');
assert.equal(data.namedPackForm(toon).title, 'Luffy · Gear 5 Toon');
assert.equal(saved.get('ghostshell.form.' + shell.assetDir), 'legendary');
data.packForm(toon, 'legendary');
assert.equal(data.namedPackForm(toon).title, 'Luffy · Black Nika');
assert.equal(data.packForm(shell, 'adolescent'), 'adolescent');
assert.equal(data.packArtwork(shell, 'typing.gif'), 'typing.webp');
assert.equal(data.packForm(toon), 'legendary');
// The collection flattens only named outfits into its edition tray. The
// selected outfit is independent of its siblings and the deployed shell.
const { collectionStyles, describeCollectionStyle, selectCollectionOutfit } = require('../renderer/js/components/wardrobe');
const variants = require('../../../shared/shelldex/variants');
const group = { members: [shell], current: shell };
const styles = collectionStyles(group);
assert.equal(styles.members.length, 2);
assert.equal(styles.current, styles.members[0]);
assert.deepEqual(styles.members.map(item => describeCollectionStyle(item).style), ['Lily gown', 'White pilot suit']);
assert.deepEqual(styles.members.map(item => data.packArtwork(item.shell, 'idle.gif', item.form)), ['idle.webp', 'legendary--idle.webp']);
assert.equal(data.packForm(shell), 'adolescent');
assert.match(variants.portraits(styles, describeCollectionStyle), /aria-label="C.C. · Lily gown" aria-pressed="true"/);
let refreshed = 0;
const app = { currentShellId: toon.id, stage: { update() { refreshed++; } } };
assert.equal(selectCollectionOutfit(app, styles.members[1]), true);
assert.equal(refreshed, 0);
assert.equal(app.currentShellId, toon.id);
assert.equal(collectionStyles(group).current.label, 'White pilot suit');
const empress = sample('emerald_empress');
const mixed = collectionStyles({ members: [shell, empress], current: empress });
assert.equal(mixed.members.length, 3);
assert.equal(mixed.current.shell, empress);
assert.equal(describeCollectionStyle(mixed.current).style, 'Emerald Empress');
app.currentShellId = shell.id;
assert.equal(selectCollectionOutfit(app, mixed.members[0]), true);
assert.equal(refreshed, 1);
assert.equal(data.packForm(toon), 'legendary');
assert.deepEqual(group.members, [shell]);
console.log('Both paper costumes switch independently of Toon and keep their selected artwork.');
// Partial or unavailable HD packs preserve the old alias.
const roster = require('../renderer/js/shell_roster');
const former = roster.releaseMember;
const classic = data.findCompanion('cc_24fps_shimeji');
const aliases = ['cc', 'c_c', 'C.C.'];
data.markPackInstalled(shell.assetDir);
data.registerModularShellCatalog([{...shell, slug:shell.assetDir,packSource:'installed'}]);
try {
  roster.releaseMember = entry => entry.id === shell.id ? false : former(entry);
  for (const alias of aliases) assert.equal(data.findCompanion(alias)?.id, classic?.id);
  roster.releaseMember = entry => entry.id === shell.id || former(entry);
  for (const alias of aliases) assert.equal(data.findCompanion(alias)?.id, shell.id);
  assert.equal(data.findCompanion('cc_24fps')?.id, classic?.id);
  assert.equal(data.findCompanion('cc_24fps_shimeji')?.id, classic?.id);
} finally {
  roster.releaseMember = former;
}
