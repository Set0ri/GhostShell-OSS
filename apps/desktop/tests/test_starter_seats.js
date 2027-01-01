'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine');
const { CompanionInstance } = require('../renderer/js/overlay_app');
const { findCompanion, registerModularShellCatalog, packForm } = require('../renderer/js/data');
const starters = require('../renderer/js/shell_editions');
const { readPackClips, readPackMotion, readPackManifest } = require('../pack_clips');
const library = require('../renderer/js/shell_library');
const { repertoire } = require('../renderer/js/physics/physical_behavior');

const root = path.resolve(__dirname, '../../..');
const renderer = path.resolve(__dirname, '../renderer');
const ordinary = new Set(['orbi_navy', 'orbi_pink', 'aria', 'rubber_pirate']);
const front = new Set(['ruby_pastoral_hd', 'chopper_lit_hd_v2', 'luffy_reed_hd_v2', 'zero_two_mesh_hd_v2', 'yor_plugsuit_hd', 'ino_yamanaka']);
const win = { hwnd: 7, isForeground: true, x: 160, y: 210, width: 800, height: 640 };
const panel = { x: 130, y: 255, width: 480, height: 212 };
let checked = 0, forms = 0, fallback = 0;

for (const entry of starters) {
  const slug = entry.assetDir || entry.id.replace(/_shimeji$/, '');
  if (entry.profile !== 'classic' || entry.modular) {
    const packSource = ['installed', 'local_imported'].find(source =>
      fs.existsSync(path.join(root, 'packs', source, slug, 'manifest.json')));
    if (!packSource && !process.env.GHOSTSHELL_REQUIRE_STARTERS) continue; // Source-only CI can run without downloaded packs.
    assert(packSource, slug);
    const dir = path.join(root, 'packs', packSource, slug);
    const manifest = readPackManifest(dir);
    const clips = readPackClips(dir, manifest);
    // The published Luffy Classic archive uses the original sprite strips.
    // Its seat is resolved through the library and checked on disk below.
    if (entry.modular && entry.profile === 'classic' && !manifest.sprites) {
      assert(fs.existsSync(path.join(dir, 'sheets/idle_strip.png')), slug);
    } else {
      assert(clips, slug);
    }
    registerModularShellCatalog([{ slug, name: entry.name, packSource,
      capabilities: { clips, motion: readPackMotion(dir, manifest, clips) } }]);
  }
  const shell = findCompanion(entry.id);
  assert.equal(shell?.id, entry.id);
  const key = library.edgeSeatKey(shell);
  const expected = ordinary.has(slug) ? 'sit' : front.has(slug) ? 'ledge_dangle' :
    slug.startsWith('ghostshell') ? 'sit_and_dangle_legs' : 'ledge_sit';
  assert.equal(key, expected, slug);
  if (ordinary.has(slug)) fallback++;
  checked++;
  const { clips, motion } = shell.capabilities || {};
  const gif = clips?.[key] || library.file(shell, key);
  for (const form of ['adolescent', ...Object.keys(motion?.forms || {})]) {
    packForm(shell, form);
    const named = motion?.transformations?.some(t => t.id === form);
    const baseSeat = motion?.alternates?.[gif] || gif;
    const file = form === 'adolescent' ? baseSeat : motion.forms[form][gif] || (named && baseSeat);
    assert(file, slug + ' ' + form);
    const rep = repertoire(shell);
    if (gif === 'sit.gif') assert(rep.has('sit'), slug);
    else assert.deepEqual(rep.roles.get('ledge_dangle'), [key], slug + ' ' + form);
    forms++;
    for (const size of [60, 167]) {
      const p = new Engine({ shell, x: 42, width: size, height: size, windowWidth: 1350, windowHeight: 950 });
      const actor = Object.assign(Object.create(CompanionInstance.prototype), { shell, physics: p });
      const sprite = () => actor._getSpriteForState(p.state);
      const verify = y => {
        assert.equal(p.surfaceRoute?.phase, 'perch', slug);
        assert(!p.surfaceRoute.goal.hang);
        assert(Math.abs(p.y + size * p.surfaceRoute.goal.contact - y) < 0.01);
        const src = sprite();
        if (named) assert.equal(packForm(shell), form, 'sitting must preserve the selected form');
        assert(src.endsWith('/' + file), slug + ' ' + form + ' ' + src + ' expected ' + file);
        assert(fs.existsSync(path.resolve(renderer, src)), src);
      };
      p.setDesktopWindows([win]);
      assert.equal(p.visitSurface([panel], win.hwnd, 1, false)?.climb, false, slug);
      const phases = new Set();
      for (let n = 0; n < 1200 && p.surfaceRoute?.phase !== 'perch'; n++) {
        phases.add(p.surfaceRoute.phase);
        p.tick(1 / 60);
      }
      assert(phases.has('leap'), slug);
      verify(win.y + panel.y);
      for (const y of [win.y, win.y + panel.y]) {
        // Approach the edge without stopping the pointer before release.
        p.startDrag(550, y + 12);
        p.dragHistory[0].t -= 50;
        p.dragTo(570, y);
        p.endDrag();
        assert(p.surfaceRoute?.placed && p.surfaceRoute.seatOnly, slug);
        verify(y);
      }
      p.setDesktopWindows([{ ...win, x: win.x - 21, y: win.y + 27 }]);
      assert.equal(p.x + size / 2, 549);
      verify(win.y + panel.y + 27);
      p.setDesktopWindows([]);
      assert.equal(p.surfaceRoute, null);
    }
  }
}
console.log('Verified ' + checked + ' starters, ' + forms + ' forms including base, ' + fallback + ' ordinary seats.');
