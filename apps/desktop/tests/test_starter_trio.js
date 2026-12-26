'use strict';

const assert = require('node:assert/strict');
const roster = require('../renderer/js/shell_roster');
const { ShelldexComponent, SHELLDEX_STARTER_EGGS } = require('../renderer/js/components/shelldex');
const expected = ['lucy_netrunner_hd_shimeji','yor_plugsuit_hd_shimeji','zero_two_mesh_hd_v2_shimeji'];
const classic = ['ghostshell_shimeji','orbi_pink_shimeji','antigravity_shimeji'];
const installed = new Set([...classic,...expected]);
assert.deepEqual(roster.starterSwarm(installed,classic),expected, 'main process can find modular starters');
assert.deepEqual(roster.starterSwarm(installed,[...classic,...expected]),expected);
assert.deepEqual(roster.starterSwarm(new Set(classic),classic),classic);
assert.deepEqual(roster.starterSwarm(new Set([expected[2],...classic]),[expected[2],...classic]),
  [expected[2],...classic.slice(0,2)], 'skip missing packs and deduplicate');
assert.deepEqual(roster.starterSwarm(new Set(),classic),[]);
assert.equal(roster.readSettings({active_shell_id:classic[0]}).active_shell_id, classic[0]);

// Exercise the actual egg picker and saved IDs without requiring local art.
const dex=Object.create(ShelldexComponent.prototype);
dex.activeIslandId='yggdrasil_nocturne';
dex.state=dex._defaultState();
dex._getAllShells=()=>Array.from(installed,id=>({id}));
dex.selectIsland=id=>{dex.activeIslandId=id;};
dex.app={selectShell:id=>{dex.selected=id;}};
const choices=()=>Array.from(dex._renderEggCreatorPopover().matchAll(/data-place-egg="([^"]+)"/g),
  ([,id])=>SHELLDEX_STARTER_EGGS.find(egg=>egg.id===id));
const eggs=choices();
assert.deepEqual(eggs.map(e=>e.hatchShellId), expected);
assert.deepEqual(eggs.map(e=>e.name), ['Lucy','Yor Plugsuit','Zero Two']);
for (const [i,egg] of eggs.entries()) {
  assert(dex.placeNewEgg(egg.id));
  const hatched=dex.hatchActiveIslandEgg();
  assert.equal(hatched.shell.id,expected[i]);
  assert.equal(hatched.scene,['stars','rose','blossom'][i]);
  assert.equal(dex.selected,expected[i]);
  dex.revealState=null;
}
assert.deepEqual(dex.state.hatchedShellIds,expected);
dex.showAllEggs=true;
assert.equal(choices().length,5);
assert(dex.placeNewEgg('jade_kintsugi'));
assert.equal(dex.hatchActiveIslandEgg().shell.id,classic[0]);
dex.revealState=null;
assert(dex.placeNewEgg(eggs[1].id));
installed.delete(expected[1]);
assert.equal(dex.hatchActiveIslandEgg(),null,'missing HD pack must not change an existing egg');
assert.equal(dex.state.occupants[dex.activeIslandId].eggId,eggs[1].id);
dex.showAllEggs=false;
assert.deepEqual(choices().map(e=>e.hatchShellId),[expected[0],classic[0],expected[2]]);
console.log('Three starters, original eggs, save identity and missing packs passed.');
