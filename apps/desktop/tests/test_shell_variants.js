'use strict';

const assert = require('node:assert/strict');
const styles = require('../../../shared/shelldex/variants.js');
// Older installs without Bloom still prefer Silk and retain explicit choices.
{
  const violet = {id:'ino_yamanaka_shimeji'}, silk = {id:'ino_apricot_silk_shimeji'};
  const view = active => styles.group([violet, silk], active, () => false, () => true);
  assert.equal(view().length, 1);
  assert.deepEqual(view()[0].members, [silk, violet]);
  assert.equal(view()[0].current, silk);
  assert.equal(view(violet.id)[0].current, violet);
  assert.equal(styles.lookup(silk.id).style, 'Apricot Silk');
  assert.equal(styles.lookup(violet.id).style, 'Violet');
  assert.equal(styles.group([violet])[0].current, violet);

  // Bloom leads a fresh card regardless of install order. A user selection wins.
  const bloom = {id:'ino_apricot_bloom_shimeji'};
  const installed = active => styles.group([silk, violet, bloom], active, () => false, () => true)[0];
  assert.deepEqual(installed().members, [bloom, silk, violet]);
  assert.equal(installed().current, bloom);
  assert.equal(installed(silk.id).current, silk);
  assert.equal(styles.group([silk, bloom], null, s => s === silk)[0].current, silk);
  assert.equal(styles.group([silk, bloom], null, null, s => s === silk)[0].current, silk);
  assert.equal(installed(violet.id).current, violet);
  assert.equal(installed(bloom.id).current, bloom);
  assert.equal(styles.group([bloom, violet])[0].current, bloom);
  assert.equal(styles.group([bloom])[0].current, bloom);
  assert.equal(styles.keywords(bloom.id), 'Ino Yamanaka Apricot Bloom');
  assert.match(styles.portraits(installed()), /Ino Yamanaka · Apricot Bloom" aria-pressed="true"/);
}
// Plum Blossom leads the Hinata card, preserving a chosen or deployed Hyuga.
{
  const hyuga = {id:'hinata_24fps_shimeji'}, plum = {id:'hinata_plum_blossom_shimeji'};
  const all = [hyuga, {id:'lavender_fist_shimeji'}, {id:'hinata_shimeji'}, plum];
  const [card] = styles.group(all);
  assert.equal(card.members.length, 4);
  assert.equal(card.current, plum);
  assert.equal(styles.group([hyuga, plum])[0].current, plum);
  assert.equal(styles.group(all, hyuga.id)[0].current, hyuga);
  assert.equal(styles.group(all, null, s => s === hyuga)[0].current, hyuga);
  assert.equal(styles.group(all, null, null, s => s === hyuga)[0].current, hyuga);
  assert.equal(styles.keywords(plum.id), 'Hinata Plum Blossom');
  assert.match(styles.portraits(card), /Hinata · Plum Blossom" aria-pressed="true"/);
}
const roster = [
  'nami_sunwash_3x_shimeji', 'orbi_navy', 'ghostshell_shimeji', 'nami_east_blue_3x_shimeji',
  'raven_paper_4x', 'ghostshell_ghost_shimeji', 'raven_etching_4x', 'orbi_pink',
  'nami_scarlet_3x_shimeji', 'luffy_reed_hd_v2', 'black_nika_4x', 'custom-a', 'custom-b'
].map(id => ({id, name:'Custom'}));
const groups = styles.group(roster, 'nami_scarlet_3x_shimeji',
  item => item.id === 'orbi_pink', item => item.id === 'raven_paper_4x');
assert.equal(groups.length, 9);
assert.deepEqual(groups.map(g => g.current.id), [
  'nami_scarlet_3x_shimeji', 'orbi_navy', 'ghostshell_shimeji', 'raven_paper_4x',
  'ghostshell_ghost_shimeji', 'orbi_pink', 'luffy_reed_hd_v2', 'custom-a', 'custom-b'
]);
assert.deepEqual(groups.flatMap(g => g.members).sort((a,b) => roster.indexOf(a)-roster.indexOf(b)), roster);
assert.deepEqual(groups[0].members.map(s => styles.lookup(s.id).style), ['East Blue', 'Scarlet', 'Sunwash']);
assert.equal(styles.portraits(groups[2]), '');
// An imported form can have a style but no separate family catalog entry.
const forms = ['Base', 'Silver'].map(style => ({ shell: { name: 'Day & Night' }, style }));
const imported = { members: forms, current: forms[0] };
assert.match(styles.portraits(imported, item => item), /aria-label="Day &amp; Night · Silver"/);
assert.equal(styles.portraits(imported, item => item === forms[0] ? item : null), '');
assert.equal(styles.portraits(imported, () => ({style: 7})), '');
assert.equal(styles.portraits(groups[0], () => ({style: 'Base'})), '');
const tray = styles.portraits(groups[0]);
assert.deepEqual([...tray.matchAll(/title="([^"]+)"/g)].map(m => m[1]), ['East Blue', 'Scarlet', 'Sunwash']);
assert.equal(tray.match(/aria-pressed="true"/g).length, 1);
assert.match(tray, /Nami · Scarlet" aria-pressed="true"\s+tabindex="0"/);
assert.doesNotMatch(tray, /aria-expanded|aria-haspopup|<select|portrait-toggle/);
const twins = ['orbi_navy', 'orbi_pink', 'orbi_pink_3x', 'orbi_navy_3x'].map(slug => ({id:slug+'_shimeji'}));
const orbis = styles.group(twins, twins[0].id, s => s === twins[2]);
assert.deepEqual(orbis.map(g => g.members), [[twins[3],twins[0]], [twins[2],twins[1]]]);
assert.deepEqual(orbis.map(g => g.current), [twins[0],twins[2]]);
assert.doesNotMatch(styles.portraits(orbis[0]), /Pink|Sugar Orbit/);
styles.remember(twins[1].id);
styles.remember(twins[3].id);
assert.deepEqual(styles.group(twins).map(g => g.current), [twins[3],twins[1]]);
assert.equal(styles.keywords('raven_paper_4x'), 'Raven Paper Craft');
assert.equal(styles.keywords('black_nika_4x_shimeji'), 'Luffy Black Nika');
assert.equal(styles.key('weather_navigator'), 'Nami');
assert.equal(styles.keywords('custom-a'), '');
styles.remember(roster[0].id);
assert.equal(styles.group(roster, 'nami_scarlet_3x_shimeji')[0].current, roster[0]);
const filtered = styles.group(roster.filter(s => styles.keywords(s.id).includes('Scarlet')));
assert.equal(filtered[0].current.id, 'nami_scarlet_3x_shimeji');
assert.equal(styles.portraits(filtered[0]), '');
assert.equal(styles.group(roster)[0].current, roster[0]);
console.log('Style grouping, active IDs, preview choices and filtering passed');
