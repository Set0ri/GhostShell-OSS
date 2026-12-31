'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine');
const { resolvePackClip, getSpriteFacingScaleX } = require('../renderer/js/data');
const library = require('../renderer/js/shell_library');
const { shells } = require('../renderer/js/shell_inventory');

const edge = { hwnd: 38, x: 230, y: 225, width: 610, height: 350, zIndex: 0, isForeground: true };
const clips = Object.fromEntries('idle walk jump fall sit ledge_sit ledge_dangle ceiling climb_ceiling'.split(' ').map(k => [k, k + '.gif']));
const bloom = { assetDir: 'ino_apricot_bloom', capabilities: { clips } };
const clip = p => resolvePackClip(p.shell, p.state, p);
const near = (a, b) => assert(Math.abs(a - b) < .001, a + ' != ' + b);

function make(shell = bloom, size = 60) {
  const p = new Engine({ shell, width: size, height: size, x: 95, windowWidth: 1260, windowHeight: 830,
    paceFactor: 1, speedJitter: 1, initialCountdown: 60000 });
  p.y = p.floorY;
  p.setDesktopWindows([edge]);
  return p;
}

function arrive(p) {
  for (let i = 0; i < 1200 && p.surfaceRoute?.phase !== 'perch'; i++) p.tick(1 / 60);
  assert.equal(p.surfaceRoute?.phase, 'perch');
  assert.equal(p.state, 'ledge_dangle');
}

function step(p, seconds, hz = 60) {
  for (let i = 0; i < seconds * hz; i++) p.tick(1 / hz);
}

test('Apricot Bloom grips with both hands, swings in both directions and holds until released', () => {
  for (const size of [45, 60, 87]) for (const hz of [12, 24, 60, 120]) {
    const p = make(bloom, size);
    assert(p.hangFromEdge());
    arrive(p);
    const { x, y } = p;
    near(y + size * .06, edge.y);
    assert.equal(clip(p), 'ledge_dangle.gif');
    step(p, 15, hz);
    near(p.x, x);
    for (const direction of ['left', 'right']) {
      const sign = direction === 'right' ? 1 : -1;
      p.triggerAction('ceiling_crawl_' + direction);
      assert.equal(clip(p), 'ceiling.gif');
      assert.equal(getSpriteFacingScaleX(bloom.assetDir, p.state, p.isFacingRight), sign);
      step(p, 1, hz);
      near(p.x, direction === 'left' ? x - size * .55 : x);
      near(p.y, y);
      p.triggerAction('hang_ceiling');
      const stopped = p.x;
      step(p, 1, hz);
      near(p.x, stopped);
      assert.equal(clip(p), 'ledge_dangle.gif');
    }
    p.triggerAction('drop_from_ceiling');
    assert.equal(p.surfaceRoute, null);
    assert.equal(p.state, 'fall');
  }
});

test('movement tracks the window, stops at both ends and respects occlusion', () => {
  const p = make();
  assert(p.hangFromEdge());
  arrive(p);
  p.moveAlongEdge(-1);
  step(p, 1);
  const { x, y } = p;
  const moved = { ...edge, x: edge.x + 43, y: edge.y + 27 };
  p.setDesktopWindows([moved]);
  near(p.x, x + 43);
  near(p.y, y + 27);
  for (const sign of [-1, 1]) {
    p.moveAlongEdge(sign);
    step(p, 22);
    assert.equal(p.surfaceRoute.direction, 0);
    assert.equal(clip(p), 'ledge_dangle.gif');
    near(p.x + p.width / 2, sign < 0 ? moved.x + .31 * p.width : moved.x + moved.width - .31 * p.width);
  }
  const cover = { ...edge, hwnd: 39, x: 390, width: 300, zIndex: 0 };
  p.setDesktopWindows([cover, { ...moved, zIndex: 1 }]);
  p.moveAlongEdge(-1);
  step(p, 12);
  assert.equal(p.surfaceRoute.direction, 0);
  assert(p.x + .19 * p.width >= cover.x + cover.width);
  p.setDesktopWindows([]);
  assert.equal(p.surfaceRoute, null);
});

test('switching from a seat keeps the scanned panel and releases after reflow', () => {
  const p = make();
  const panel = { x: 95, y: 125, width: 390, height: 180, left: true, right: true };
  assert(p.visitSurface([panel], edge.hwnd, 1, false).panel);
  arrive(p);
  const x = p.x;
  assert(p.hangFromEdge());
  near(p.x, x);
  near(p.y + p.height * .06, edge.y + panel.y);
  p.moveAlongEdge(1);
  step(p, 1);
  assert(p.x > x);
  p.setDesktopWindows([{ ...edge, width: 585 }]);
  assert.equal(p.surfaceRoute, null);
});

test('hanging honors privacy, ceiling settings, drag and insufficient clearance', () => {
  for (const flag of ['isDragging', 'isPinned', 'isSnoozed', 'ceilingWalkEnabled', 'windowSensing']) {
    const p = make();
    p[flag] = flag.startsWith('is');
    assert.equal(p.hangFromEdge(), false, flag);
  }
  const p = make();
  p.setDesktopWindows([{ ...edge, y: p.floorY + 30 }]);
  assert(!p.hangFromEdge());
  p.setDesktopWindows([edge]);
  assert(p.hangFromEdge());
  arrive(p);
  p.moveAlongEdge(1);
  p.setTravelSettings({ window_sensing_enabled: false });
  assert.equal(p.surfaceRoute, null);
});

test('each indexed shell resolves real artwork while holding and moving', () => {
  for (const id of Object.keys(shells)) {
    const shell = { id: id + '_shimeji', assetDir: id };
    const p = make(shell);
    assert(p.hangFromEdge(), id);
    arrive(p);
    for (const direction of [0, -1, 1]) {
      const x = p.x;
      assert(p.moveAlongEdge(direction), id);
      step(p, 1);
      assert.equal(Math.sign(p.x - x), direction, id);
      const grip = p.surfaceRoute.goal.grip;
      const key = direction ? grip.move : grip.hold;
      const file = library.fromState(shell, p.state, p);
      assert(file && file === library.file(shell, key), id + ' ' + key);
      if (grip.sling) assert.equal(key, 'sit');
      else assert(!['idle', 'sit', 'walk', 'crawl'].includes(key), id);
    }
  }
});

test('installed editions and their forms resolve hold and movement files on disk', t => {
  const path = require('node:path');
  const fs = require('node:fs');
  const { readPackManifest, readPackClips, readPackMotion } = require('../pack_clips');
  const { packForm } = require('../renderer/js/data');
  const root = path.resolve(__dirname, path.basename(path.dirname(__dirname)) === 'desktop_electron' ? '../..' : '../../..');
  let editions = 0, forms = 0;
  for (const source of ['installed', 'local_imported']) {
    const folder = path.join(root, 'packs', source);
    if (!fs.existsSync(folder)) continue;
    for (const assetDir of fs.readdirSync(folder)) {
      const dir = path.join(folder, assetDir);
      if (!fs.existsSync(path.join(dir, 'idle.gif'))) continue;
      const manifest = readPackManifest(dir);
      const clips = readPackClips(dir, manifest);
      if (!clips) continue;
      const motion = readPackMotion(dir, manifest, clips);
      const shell = { assetDir, id: assetDir + '_shimeji', packSource: source, capabilities: { clips, motion } };
      editions++;
      for (const form of new Set(['adolescent', ...Object.keys(motion?.forms || {})])) {
        assert.equal(packForm(shell, form), form, assetDir + ' ' + form);
        const p = make(shell);
        assert(p.hangFromEdge(), assetDir + ' ' + form);
        arrive(p);
        for (const direction of [0, -1, 1, 0]) {
          const x = p.x;
          assert(p.moveAlongEdge(direction));
          step(p, 1);
          assert.equal(Math.sign(p.x - x), direction, assetDir);
          const file = clip(p);
          assert(file && fs.existsSync(path.join(dir, file)), [assetDir, form, file].join(' '));
          if (assetDir === 'ino_apricot_bloom' || assetDir === 'ino_apricot_silk') {
            assert.match(file, direction ? /^ceiling\.(gif|webp)$/ : /^ledge_dangle\.(gif|webp)$/);
          }
        }
        forms++;
      }
    }
  }
  t.diagnostic('Checked ' + editions + ' local editions and ' + forms + ' form selections');
});
