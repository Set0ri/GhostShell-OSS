'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const library = require('../renderer/js/shell_library');
const inventory = require('../renderer/js/shell_inventory');
const starters = require('../renderer/js/shell_editions');
const { ALL_COMPANIONS } = require('../renderer/js/data');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine');
const {ActionDockWingComponent} = require('../renderer/js/components/action_dock');
const {OverlayContextMenu} = require('../renderer/js/components/overlay_context_menu');
const Ride = require('../renderer/js/physics/air_ride');
const variants = require('../../../shared/shelldex/variants');
const registry = require('../../../shared/shelldex/registry.json');

const roster = new Set([
  ...starters.map(library.id), ...ALL_COMPANIONS.map(library.id), ...Object.keys(inventory.shells),
  ...[...registry.shells, ...registry.included].map(x => x.slug), ...variants.catalog.keys()
]);
const expected = {
  goku: 'golden-nimbus', zero_two_mesh_hd_v2: 'pistil-mech', kirby_painted: 'wish-star',
  ino_apricot_bloom: 'flower-scroll', ino_yamanaka: 'flower-scroll', hinata_24fps: 'twin-lotus', hinata_plum_blossom: 'twin-lotus'
};

function advance(p, seconds) {
  for (let i = 0; i < 60 * seconds; i++) p.tick(1 / 60);
}

async function run() {
  const folder = path.resolve(__dirname, '../renderer/assets/rides');
  const families = new Map(), images = new Map();
  const menu = new OverlayContextMenu({});
  const container = {innerHTML:'', querySelector:() => null};
  let active;
  const dock = new ActionDockWingComponent({
    container, expandedMode:'controls', getRideButton:() => menu.getRideButton(active)
  });
  for (const id of roster) {
    const shell = {id: id + '_shimeji', assetDir: id};
    const p = new Engine({shell, width:120, height:120, windowWidth:860, windowHeight:680, x:150});
    p.y = p.floorY;
    p.isDeploymentDrop = false;
    p.isExternallyDriven = true;
    const skin = p.rideProfile;
    assert.ok(skin, id);
    active = {shell, physics:p};
    dock.render();
    assert.doesNotMatch(container.innerHTML, /dockQuickCenter/, id);
    assert.match(container.innerHTML, /id="dockBtnRide"[^>]*aria-disabled="false"[^>]*>\s*<svg[^>]*data-shell-icon="trayCarpet"/, id);
    assert.ok(container.innerHTML.includes('aria-label="Ride ' + skin.label + '"'), id);
    if (expected[id]) assert.equal(skin.art, expected[id]);
    const family = variants.lookup(id)?.name;
    if (family) {
      if (families.has(family)) assert.equal(skin.art, families.get(family), family);
      families.set(family, skin.art);
    }
    const file = skin.art + '.webp';
    if (!images.has(file)) {
      const image = sharp(path.join(folder, file));
      const {width, height, hasAlpha} = await image.metadata();
      assert.ok(hasAlpha && width >= 512, file);
      assert.ok(skin.surface > 0 && skin.surface < skin.edge && skin.edge < 1, file);
      assert.ok(Math.abs(skin.depth - skin.width * (1 - skin.surface) * height / width) < .001, file);
      const alpha = await image.extractChannel('alpha').raw().toBuffer();
      for (const line of [skin.surface, skin.edge]) {
        assert.ok(alpha[Math.round(line * height) * width + Math.floor(width / 2)] > 100, file);
      }
      images.set(file, skin);
    }
    assert.ok(p.rideCommand('ride_stand'), id);
    advance(p, 3);
    assert.equal(p.airRide.phase, 'fly', id);
    assert.equal(p.displayPackClip(''), skin.files[skin.clips.stand], id);
    if (p.canRideSeated) {
      assert.ok(p.rideCommand('ride_sit'), id);
      advance(p, 1);
      assert.ok(p.displayPackClip('') && p.displayPackClip('') !== skin.files.idle, id);
      assert.equal(p.airRide.contact, skin.seated, id);
      assert.ok(p.rideCommand('ride_stand'), id);
    } else {
      assert.equal(p.rideCommand('ride_sit'), false, id);
    }
    assert.equal(p.airRide.contact, skin.standing, id);
    p.setRideScale(1.5);
    assert.ok(p.rideCommand('ride_pause'), id);
    advance(p, .4);
    assert.ok(Number.isFinite(p.x + p.y), id);
    assert.ok(p.rideCommand('ride_land'), id);
    advance(p, 4);
    assert.equal(p.airRide, null, id);
  }
  assert.deepEqual(fs.readdirSync(folder).filter(f => /\.(webp|svg)$/.test(f)).sort(), [...images.keys()].sort());
  const installed = (storeSlug, files) => Ride.profile({storeSlug, assetDir:'local', capabilities:{clips:files}});
  assert.equal(installed('goku', {}), null);
  assert.equal(installed('goku', {idle:'base.gif', ledge_sit:'base.gif'}).clips.sit, null);
  assert.equal(installed('ekko_firelight_3x', {idle:'base.gif', hands_on_hips:'hips.gif'}).clips.stand, 'hands_on_hips');
  assert.equal(installed('zero_two_mesh_hd_v2', {
    idle:'base.gif', ledge_sit:'side.gif', ledge_dangle:'front.gif'
  }).clips.sit, 'ledge_dangle');
  console.log('Checked', roster.size, 'desktop IDs and', images.size, 'transparent air rides.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
