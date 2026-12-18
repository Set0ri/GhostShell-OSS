'use strict';

const assert = require('node:assert/strict');
const styles = require('../../../shared/desktop/shell_variants.js');
const roster = [
  'nami_sunwash_3x_shimeji', 'orbi_navy', 'ghostshell_shimeji', 'nami_east_blue_3x_shimeji',
  'raven_paper_4x', 'ghostshell_ghost_shimeji', 'raven_etching_4x', 'orbi_pink',
  'nami_scarlet_3x_shimeji', 'luffy_reed_hd_v2', 'black_nika_4x', 'custom-a', 'custom-b'
].map(id => ({id, name:'Custom'}));
const groups = styles.group(roster, 'nami_scarlet_3x_shimeji',
  item => item.id === 'orbi_pink', item => item.id === 'raven_paper_4x');
assert.equal(groups.length, 8);
assert.deepEqual(groups.map(g => g.current.id), [
  'nami_scarlet_3x_shimeji', 'orbi_pink', 'ghostshell_shimeji', 'raven_paper_4x',
  'ghostshell_ghost_shimeji', 'luffy_reed_hd_v2', 'custom-a', 'custom-b'
]);
assert.deepEqual(groups.flatMap(g => g.members).sort((a,b) => roster.indexOf(a)-roster.indexOf(b)), roster);
assert.deepEqual(groups[0].members.map(s => styles.lookup(s.id).style), ['East Blue', 'Scarlet', 'Sunwash']);
assert.match(styles.controls(groups[0]), /Nami, Scarlet, 2 of 3/);
assert.match(styles.controls(groups[0]), /Choose Nami style/);
assert.equal(styles.controls(groups[2]), '');
assert.equal(styles.keywords('raven_paper_4x'), 'Raven Paper Craft');
assert.equal(styles.keywords('black_nika_4x_shimeji'), 'Luffy Black Nika');
assert.equal(styles.key('weather_navigator'), 'Nami');
assert.equal(styles.keywords('custom-a'), '');
styles.remember(roster[0].id);
assert.equal(styles.group(roster, 'nami_scarlet_3x_shimeji')[0].current, roster[0]);
const filtered = styles.group(roster.filter(s => styles.keywords(s.id).includes('Scarlet')));
assert.equal(filtered[0].current.id, 'nami_scarlet_3x_shimeji');
assert.equal(styles.controls(filtered[0]), '');
assert.equal(styles.group(roster)[0].current, roster[0]);
console.log('Style grouping, active IDs, preview choices and filtering passed');
