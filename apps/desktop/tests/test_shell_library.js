'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lib = require('../renderer/js/shell_library');
const { shells, scores, roles } = require('../renderer/js/shell_inventory');
const pairs = require('../renderer/js/pair_play');
const data = require('../renderer/js/data');
const { readPackClips } = require('../pack_clips');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine');
const { CompanionInstance, MultiCompanionManager } = require('../renderer/js/overlay_app');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu');
global.window = { addEventListener() {} };
const { WardrobeComponent } = require('../renderer/js/components/wardrobe');
const { LabsComponent } = require('../renderer/js/components/labs');

const root = path.resolve(__dirname, '../../..');
const catalog = Object.keys(shells);
assert.equal(lib.describe('offer_dance').slot, 100);
assert.equal(new Set(Object.values(roles).map(r => r[0]).filter(Boolean)).size, 110);
assert.equal(lib.id('antigravity_ta_24fps_shimeji'), 'cyber_ta');
assert.equal(lib.id('antigravity_witch_24fps'), 'starlight_witch');
assert.equal(lib.score('yor_plugsuit_hd').total, 90.1);
assert.equal(lib.score('yor_plugsuit').total, 89.1);
assert.equal(lib.score('new_pack'), undefined);
const wardrobe = new WardrobeComponent({});
assert.equal(wardrobe.currentSort.id, 'quality_desc');
const ordered = wardrobe._sortCompanions(['new_pack', ...catalog].map(id => ({ id, name: id })));
assert.equal(ordered[0].id, 'crimson_ace');
assert.equal(ordered[1].id, 'emerald_empress');
const reviewed = ordered.filter(s => scores[s.id]);
assert.deepEqual(ordered.slice(0, reviewed.length), reviewed, 'unscored packs follow reviewed packs');
assert(ordered.slice(reviewed.length).some(s => s.id === 'new_pack'));
assert(reviewed.every((s, i) => i === 0 || scores[s.id].total <= scores[reviewed[i-1].id].total));
assert.equal(lib.describe('gear2_transform').slot, 109);
assert.equal(lib.describe('gear5_transform').slot, 109);
assert.equal(lib.describe('couple_dance').slot, null);

const win = { hwnd: 12, x: 325, y: 212, width: 568, height: 445, isForeground: true, zIndex: 0 };
const panel = { x: 98, y: 155, width: 320, height: 228, left: true, right: true };
const make = (shell, opts = {}) => new Engine({ shell, x: 24, width: 100, height: 100,
  windowWidth: 1500, windowHeight: 900, paceFactor: 1, speedJitter: 1, ...opts });
function sprite(shell, physics) {
  const actor = Object.assign(Object.create(CompanionInstance.prototype), { shell, physics });
  return actor._getSpriteForState(physics.state);
}
function surface(shell, panelMode, hang) {
  const p = make(shell, hang ? {width: 292, height: 292} : {});
  const target = hang ? {...win, x: 50, y: 70, width: 1360} : win;
  p.setDesktopWindows([target]);
  const choice = panelMode ? p.visitSurface([panel], win.hwnd, 1) : p.visitSurface();
  if (hang && !lib.record(shell)?.rig && !lib.pick(shell, 'ceiling', 'grab_ceiling', 'climb_ceiling')) {
    assert.equal(choice, null, 'skip unsafe overhead pose for ' + shell.id);
    return;
  }
  assert(choice, shell.id + ' panel=' + panelMode + ' hang=' + hang);
  assert.equal(choice.panel, panelMode);
  assert.equal(choice.hang, hang);
  const phases = new Set();
  for (let i = 0; i < 1200 && p.surfaceRoute?.phase !== 'perch'; i++) {
    if (!phases.has(p.state)) {
      const image = sprite(shell, p);
      assert(fs.existsSync(path.resolve(__dirname, '../renderer', image)), shell.id + ' ' + p.state + ' ' + image);
    }
    phases.add(p.state);
    p.tick(1 / 60);
  }
  assert.equal(p.state, 'ledge_dangle', shell.id);
  const image = sprite(shell, p);
  assert(fs.existsSync(path.resolve(__dirname, '../renderer', image)), image);
  if (!hang && lib.file(shell, 'sit_and_dangle_legs')) assert(image.includes('sit_and_dangle_legs'));
  if (hang && lib.file(shell, 'ceiling')) assert(image.includes('ceiling'));
  const oldX = p.x;
  p.setDesktopWindows([{...target, x: target.x + 14}]);
  assert(Math.abs(p.x - oldX - 14) < 0.01);
  const glide = Boolean(shell.capabilities?.clips?.descend) && p.floorY - p.y > p.height;
  p.setDesktopWindows([]);
  assert.equal(p.state, glide ? 'balloon' : 'fall', shell.id);
  if (glide) assert.equal(p.currentFallbackGif, shell.capabilities.clips.descend);
  const airborne = () => p.state === 'fall' || p.state === 'balloon';
  for (let i=0; i<480 && airborne(); i++) p.tick(1 / 60);
  assert(!airborne(), shell.id + ' did not land');
}

let clips = 0, installed = 0, routes = 0;
const local = [];
let benchCount = 0, directions = 0;
const requests = [
  'Stand', 'Walk', 'Run', 'Dash', 'Jump', 'Fall',
  'Bounce', 'Trip', 'ClimbWall', 'GrabWall', 'CeilingCrawl', 'CeilingHang',
  'Sit', 'SitDangleLegs', 'SitLookUp', 'Sprawl', 'Sleep', 'Yawn',
  'Wave', 'Cheer', 'Dance', 'Spin', 'Flip', 'Meditate',
  'Read', 'eat_popcorn', 'DrinkTea', 'CastSpell', 'wand_duel', 'foraging_dash',
  'SplitClone', 'PullWindow', 'PeekEdge', 'Blush', 'PoseVictory', 'gear_5_transform',
  'eva_entry_plug_boarding', 'landing', 'floor_crawl', 'balloon', 'dragged', 'meat_feast',
  'special',
];

function bench(shell) {
  for (const verb of ['walk', 'run', 'dash', 'jump', 'crawl', 'ceiling_crawl']) {
    for (const side of ['left', 'right']) {
      const p = make(shell, {x: 740});
      const x = p.x;
      const action = verb + '_' + side;
      p.triggerAction(action);
      for (let t = 0; t < 4; t++) p.tick(1 / 60);
      assert.equal(p.isFacingRight, side === 'right', shell.id + ' facing ' + action);
      assert((p.x - x) * (side === 'right' ? 1 : -1) > 0, shell.id + ' motion ' + action);
      directions++;
    }
  }
  for (const action of requests) {
    const p = make(shell, {x: 740});
    if (action === 'dragged') p.startDrag(p.x, p.y);
    else p.triggerAction(action, {immediateLand: true});
    const image = sprite(shell, p);
    assert(fs.existsSync(path.resolve(__dirname, '../renderer', image)), shell.id + ' ' + action + ' ' + image);
    assert(Number.isFinite(p.x + p.y));
    benchCount++;
  }
}
// Exercise timed overlays first, then run every historical inventory check
// against the matching bundled folder, even if an upgrade has the same slug.
const { readPackManifest, readPackMotion } = require('../pack_clips');
const strict = new Set(data.STRICT_INSTALLED_PACK_DIRS);
for (const id of catalog) {
  if (!strict.has(id)) continue;
  const dir = path.join(root, 'packs/installed', id);
  const manifest = readPackManifest(dir);
  const mapping = readPackClips(dir, manifest);
  if (!mapping || !manifest.motion) continue;
  const motion = readPackMotion(dir, manifest, mapping);
  if (!motion?.alternates) continue;
  const shell = { id: id + '_shimeji', assetDir: id, storeSlug: id, isModularPack: true,
    packSource: 'installed', capabilities: { clips: mapping, motion } };
  bench(shell);
  const actor = make(shell);
  const labs = Object.create(LabsComponent.prototype);
  const actions = labs._getQaBehaviorGroups(shell).find(g => g.id === 'clips').actions;
  assert.equal(actions.length, new Set(Object.values(mapping)).size, id);
  for (const action of actions) {
    const gif = mapping[action.id.slice(5)];
    const expected = motion.alternates[gif] || gif;
    actor.triggerAction(action.id);
    const image = sprite(shell, actor);
    assert(image.endsWith('/' + expected), id + ' ' + action.id + ' ' + image);
    assert.equal(labs._resolveQaBaseSprite(shell, action, actor), image);
    assert(fs.existsSync(path.resolve(__dirname, '../renderer', image)), image);
  }
  if (['assets/characters', 'packs/local_imported'].some(base =>
    fs.existsSync(path.join(root, base, id, 'idle.gif')))) {
    strict.delete(id);
    data.PACK_CAPABILITIES.delete(id);
    const bundled = data.ALL_COMPANIONS.find(c => lib.id(c) === id);
    if (bundled?.packSource === 'installed') {
      bundled.packSource = data.LOCAL_IMPORTED_PACK_DIRS.has(id) ? 'local_imported' : null;
      bundled.capabilities = null;
    }
  }
}
data.setStrictInstalledPackDirs([...strict]);
data.setInstalledPackDirs([]);
for (const id of catalog) {
  const folder = ['assets/characters', 'packs/local_imported', 'packs/installed']
    .map(name => path.join(root, name, id)).find(p => fs.existsSync(path.join(p, 'idle.gif')));
  const entry = data.ALL_COMPANIONS.find(c => lib.id(c) === id);
  const shell = entry || { id: id + '_shimeji', assetDir: id, isModularPack: true };
  local.push(shell);
  if (!folder) continue; // Local BYO files need not ship with an OSS checkout.
  installed++;
  const gifMap = readPackClips(folder);
  if (gifMap) shell.capabilities = { clips: gifMap };
  bench(shell);
  const p = make(shell);
  const labs = Object.create(LabsComponent.prototype);
  const group = labs._getQaBehaviorGroups(shell).find(g => g.id === 'clips');
  assert.deepEqual(group.actions.map(a => a.id), lib.keys(shell).map(k => 'clip_' + k));
  for (const key of lib.keys(shell)) {
    const desc = lib.describe(key);
    assert.notEqual(desc.family, 'custom', key);
    const file = lib.file(shell, key);
    assert(fs.existsSync(path.join(folder, file)), id + '/' + file);
    p.triggerAction('clip_' + key);
    assert.equal(p.currentActionName, key);
    const image = sprite(shell, p);
    assert([file, lib.file(shell, key, true)].some(src => image.endsWith('/' + src)), id + ' ' + key + ' ' + image);
    assert(fs.existsSync(path.resolve(__dirname, '../renderer', image)), image);
    clips++;
  }
  for (const [isPanel, hang] of [[false,false],[true,false],[false,true]]) {
    surface(shell, isPanel, hang);
    routes++;
  }
}

let count = 0, couples = 0;
function actor(shell, i) {
  const physics = make(shell, {x: 250 + i * 150});
  return { id: shell.id, physics, shell, mascotEl: { style: {opacity:'',pointerEvents:''} } };
}
function managerFor(a,b) {
  const manager = Object.create(MultiCompanionManager.prototype);
  manager.companions = new Map([[a.id,a],[b.id,b]]);
  manager._emitGroupDialogue = () => {};
  return manager;
}
for (let i=0; i<local.length; i++) {
  for (let j=i+1; j<local.length; j++) {
    const choices = pairs.options(local[i],local[j]);
    assert.deepEqual(choices.slice(0,3).map(c => c.id), ['duo_pizza','duo_knight_oath','duo_sortie']);
    const a = actor(local[i],0), b = actor(local[j],1);
    const manager = managerFor(a, b);
    if (choices.length > 3) couples++;
    for (const choice of choices) {
      assert(manager.playPair(a,b,choice.id), choice.id);
      assert.equal(b.mascotEl.style.opacity, choice.joint ? '0' : '');
      while (a._pairSession) {
        const session = a._pairSession;
        assert(session.index < 4);
        assert(lib.file(a.shell, a.physics.currentActionName));
        assert(lib.file(b.shell, b.physics.currentActionName));
        pairs.tick(manager,session.duration);
      }
      assert(!b._pairSession);
      assert.equal(b.mascotEl.style.opacity, '');
    }
    if (choices.length === 3) assert.equal(manager.playPair(a,b,'couple_kiss'),false);
    count++;
  }
}
assert.equal(couples, 3);
const a = actor({id:'crimson_ace'}, 0), b = actor({id:'masked_tactician'}, 1);
const manager = managerFor(a, b);
const menu = new OverlayContextMenu({ companionManager: manager });
assert(menu.getActionList(a, { includeGroupPlay: true }).some(m => m.id === 'duo_knight_oath'));
assert(menu.dispatchAction('duo_knight_oath',a));
assert.equal(a.physics.currentActionName,'duo_kallen_zero_knight_oath');
b.physics.startDrag(40,40);
pairs.tick(manager,1/24);
assert(!a._pairSession && !b._pairSession && !b.mascotEl.style.opacity);
assert(!manager.playPair(a,b,'duo_pizza'));
console.log({ installed, clips, routes, count, couples, benchCount, directions });
