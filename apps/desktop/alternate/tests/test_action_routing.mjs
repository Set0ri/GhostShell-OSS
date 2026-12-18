import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { refreshImportedPacks, resolveShellSpriteBundle } from '../platform_hal.js';
import { isProceduralRigShell, registerResolvedShellBundle, resolveCompanionSpriteFrame } from '../renderer/js/rpc_client.js';
import { renderProceduralVectorRig } from '../renderer/js/shimeji_catalog.js';
import { spriteTransform } from '../renderer/js/sprite_orientation.js';

import { byQuality, rating } from '../renderer/js/shell_quality.js';

const frame = (id, action, state) => resolveCompanionSpriteFrame(id,
  { active_action: action, locomotion_state: state });
const source = (...args) => path.basename(fileURLToPath(frame(...args).url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghost-clips-'));
try {
  // Exercise a real pack layout without requiring any private artwork.
  for (const slug of ['sample', 'sample_hd']) {
    const folder = path.join(temp, 'studio__' + slug + '_0123456789ab');
    fs.mkdirSync(path.join(folder, 'sheets'), { recursive: true });
    if (slug === 'sample_hd') fs.writeFileSync(path.join(folder, 'meat_feast.gif'), '');
    const sprites = { forage: 'meat.gif', meat_feast: 'meat.gif', sit: 'rest.png', read: 'book.gif', drink_tea: 'tea.gif', wave: '../bad.gif',
      dance: 'missing.gif', peek: 'https://example.invalid/image.gif', fall: 'front.gif' };
    fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ slug, pack: 'studio', sprites }));
    for (const file of ['meat.gif','wave.gif','rest.png','book.gif','tea.gif','fall.gif','front.gif','idle.gif','dance.gif',
      'pull_window.gif','split_clone.gif','eat_popcorn.gif','sheets/sit_strip.png','sheets/cheer_strip.png']) {
      fs.writeFileSync(path.join(folder, file), '');
    }
  }
  const stale = path.join(temp, 'studio__live_skater_0123456789ab');
  fs.mkdirSync(stale);
  fs.writeFileSync(path.join(stale, 'manifest.json'), JSON.stringify({ pack: 'studio', slug: 'live_skater' }));
  fs.writeFileSync(path.join(stale, 'idle.gif'), '');
  refreshImportedPacks(temp);
  assert.equal(resolveShellSpriteBundle('studio/live_skater').exists, false);
  for (const id of ['sample', 'studio/sample_hd']) {
    const bundle = resolveShellSpriteBundle(id);
    assert.equal(bundle.source_root, 'imported');
    assert.equal(bundle.folder_name, id.split('/').pop());
    assert.equal(bundle.actions.peek, undefined);
    const dedicated = id === 'studio/sample_hd';
    assert.equal(path.basename(fileURLToPath(bundle.actions.meat_feast)), dedicated ? 'meat_feast.gif' : 'meat.gif');
    assert.equal(path.basename(fileURLToPath(bundle.card_clips.forage)), 'meat.gif');
    assert.equal(Boolean(bundle.card_clips.meat_feast), dedicated);
    const previews = Object.values(bundle.card_clips);
    assert.equal(previews.length, new Set(previews).size, 'Only one Panorama entry per drawing sequence');
    assert.equal(path.basename(fileURLToPath(bundle.card_clips.read)), 'book.gif');
    assert.equal(bundle.card_clips.book, undefined);
    assert.equal(bundle.card_clips.peek, undefined);
    assert.equal(bundle.card_clips.cheer, undefined, 'A raw strip cannot be displayed as a clip');
    registerResolvedShellBundle(id, { ...bundle, is_24fps_strip_shell: true });
    for (const [key, file] of Object.entries({ Read: 'book.gif', Wave: 'wave.gif', Dance: 'dance.gif',
      DrinkTea: 'tea.gif', PullWindow: 'pull_window.gif', SplitClone: 'split_clone.gif',
      eat_popcorn: 'eat_popcorn.gif', Sit: 'rest.png', Cheer: 'cheer_strip.png' })) {
      assert.equal(source(id, key), file);
    }
    assert(frame(id, 'eat_popcorn').includesPopcorn);
    assert.equal(source(id, 'jump_left', 4), 'front.gif');
    assert.equal(source(id, 'ceiling_crawl_right', 0), 'idle.gif');
    assert.equal(frame(id, 'Sit').isStrip24Fps, false);
    assert.equal(frame(id, 'Cheer').isStrip24Fps, true);
    assert.equal(source(id, 'SitLookUp'), 'rest.png');
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
  refreshImportedPacks(temp);
}

for (const [id, action, expected] of [
  ['shadow_wolf', 'landing', 'playful_wolf_bow_wag.gif'],
  ['rubber_pirate', 'meat_feast', 'meat.gif'],
  ['cozy_hoodie_chibi', 'Dance', 'singing_dance.gif'],
  ['lavender_fist', 'floor_crawl', 'shime15.png'],
  ['flora_archaeologist', 'Read', 'shime13.png'],
]) {
  const pack = resolveShellSpriteBundle(id);
  if (!pack.exists) continue;
  registerResolvedShellBundle(id, pack);
  // Some editions ship a dedicated feast clip. Older editions use the meat fallback.
  if (id === 'rubber_pirate' && fs.existsSync(new URL('meat_feast.gif', pack.idle_url))) {
    assert.equal(source(id, action), 'meat_feast.gif');
    assert.equal(path.basename(fileURLToPath(pack.card_clips.meat_feast)), 'meat_feast.gif');
  } else {
    assert.equal(source(id, action), expected);
  }
}

registerResolvedShellBundle('ghostshell', resolveShellSpriteBundle('ghostshell'));
for (const [action, strip] of Object.entries({ Wave: 'wave', GrabWall: 'grab_wall',
  CeilingHang: 'grab_ceiling', SitDangleLegs: 'sit_and_dangle_legs', Sprawl: 'sprawl' })) {
  assert.equal(source('ghostshell', action), strip + '_strip.png');
}
assert.equal(frame('ghostshell', 'Wave').descriptor.key, 'cheer');
assert.equal(frame('ghostshell', 'eat_popcorn').includesPopcorn, undefined);
for (const id of ['chronobreak_scout', 'cola_cyborg', 'loose_cannon', 'impact_brawler',
  'key_wanderer', 'skate_cadet']) {
  for (const left of [true, false]) {
    const flipped = art => spriteTransform(id, 'dash', art, left).transform.includes('scale(-');
    assert.equal(flipped('dash.gif'), left, id);
    assert.equal(flipped('run.gif'), !left, id);
  }
}

// Check actual coordinates and palette, not just canvas operation count.
// Use frozen test data so regression checks need neither archived packs nor an active shell.
const rigRoot = new URL('../../../../tests/fixtures/legacy-rigs/', import.meta.url);
function fixture(id) {
  return JSON.parse(fs.readFileSync(new URL(id + '_rig.json', rigRoot)));
}
function draw(id, action, t) {
  const lines = [], eyes = [], colors = [];
  const ctx = {
    save() {}, restore() {}, clearRect() {}, translate() {}, scale() {}, rotate() {},
    moveTo() {}, beginPath() {}, stroke() {}, fill() {}, arc() {},
    lineTo(x, y) { lines.push([x, y]); },
    ellipse(x, y) { eyes.push([x, y]); colors.push(this.fillStyle); },
  };
  const rig = fixture(id);
  renderProceduralVectorRig({ width: 128, height: 128, getContext: () => ctx }, id, action, t, false, rig);
  return { lines, eyes, colors };
}
const cosmic = 'cosmic_singularity';
assert.equal(resolveShellSpriteBundle(cosmic).exists, false);
assert.equal(isProceduralRigShell(cosmic), false);
assert.equal(resolveShellSpriteBundle('carmine_sweetheart').idle_url, resolveShellSpriteBundle('horned_darling').idle_url);
registerResolvedShellBundle(cosmic, { rig_manifest: fixture(cosmic), presentation_mode: 'vector_rig' });
for (const action of ['Wave', 'Read', 'Dance', 'DrinkTea', 'SitDangleLegs']) {
  assert.equal(frame(cosmic, action).descriptor.key, action.toLowerCase());
}
const a = draw(cosmic, 'walk', 0.24), b = draw(cosmic, 'walk', 0.72);
assert.equal(a.eyes.length, 1);
assert.equal(a.lines.length, 5);
assert(a.lines[0][0] < 64 && b.lines[0][0] > 64);
assert.notDeepEqual(a.colors, draw('custom_holo_core', 'walk', 0.24).colors);
assert.notDeepEqual(a.lines, draw(cosmic, 'run', 0.24).lines);
assert.notDeepEqual(a.lines, draw(cosmic, 'ceiling', 0.24).lines);
console.log('Pack aliases, dedicated clips, fallback strips, movement phases, orientation and rig keyframes passed.');

// A new import has no review. Keep it after reviewed shells in either direction.
const before = ['unknown_pack', 'yor_plugsuit', 'yor_plugsuit_hd', 'starlight_witch', 'crimson_ace', 'emerald_empress'];
const testCatalog = before.map(id => ({ id }));
assert.deepEqual(byQuality(testCatalog).map(s => s.id), [
  'crimson_ace', 'emerald_empress', 'starlight_witch', 'yor_plugsuit_hd', 'yor_plugsuit', 'unknown_pack'
]);
assert.deepEqual(testCatalog.map(s => s.id), before);
assert.equal(byQuality(testCatalog, false).at(-1).id, 'unknown_pack');
assert.equal(rating(testCatalog[1]).total, 89.1);
assert.equal(rating(testCatalog[2]).total, 90.1);
