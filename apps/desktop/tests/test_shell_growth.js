'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { progress, stages, eligible, grant, evolve } = require('../renderer/js/shell_growth');
const oden = 'nightlight_pastoral_hd_shimeji';
const milk = 'milk_pastoral_hd_shimeji';
const forms = Object.fromEntries(stages.filter(s => s.form !== 'adolescent')
  .map(({ form }) => [form, { 'idle.gif': form + '--idle.webp' }]));
const shell = id => ({ id, assetDir: id.split('_shimeji')[0], capabilities: {
  motion: { forms, alternates: { 'idle.gif': 'idle.webp' } }
} });
assert(eligible(shell(oden)));
assert(eligible(shell(milk)));
assert(!eligible(shell('other')));
assert(!eligible({ id: milk, capabilities: { motion: { forms: { baby: forms.baby } } } }));

// Early levels are close together. Existing manual choices start at their milestone.
for (const [i, xp] of [0, 44, 360, 1320, 3850].entries()) {
  const p = progress({ xp });
  assert.equal(p.index, i);
  assert(!p.ready, 'existing XP-only saves keep their unlocked form');
  assert.equal(p.earned, 0);
  assert.equal(p.level, [1, 4, 9, 14, 20][i]);
  assert.deepEqual(progress(null, stages[i].form), p);
  if (!xp) continue;
  const saved = { shell_growth: { [oden]: { xp: xp - 1 } } };
  const award = grant(saved, { id: oden, kind: 'tap', savedForm: 'baby' }, 0, () => 1);
  assert(award.levelUp && award.ready && !award.evolved);
  const waiting = { shell_growth: { [oden]: JSON.parse(JSON.stringify(award.entry)) } };
  const before = progress(waiting.shell_growth[oden]);
  assert.equal(before.percent, 100);
  assert.equal(before.index, i - 1);
  assert.equal(grant(waiting, { id: oden, kind: 'typing' }, 70000), null);
  assert.equal(evolve({ ...waiting, evolution_enabled: false }, oden), null);
  assert.equal(evolve(waiting, milk), null);
  const result = evolve(waiting, oden);
  assert(result.evolved);
  assert.equal(result.entry.xp, award.entry.xp);
  assert.equal(progress(result.entry).rarity, stages[i].rarity);
  assert.equal(evolve({ shell_growth: { [oden]: result.entry } }, oden), null);
  assert.equal(award.gain, i === 4 ? 1 : 5);
}
assert.equal(progress({ xp: -7 }).total, 0);
assert.equal(progress({ xp: 3849 }).percent, 99);
assert.equal(progress({ xp: 3850 }).percent, 100);
assert.equal(progress({ xp: 9000 }).percent, 100);
assert.equal(grant({}, { id: milk, kind: 'tap', savedForm: 'legendary' }), null);
assert.equal(grant({}, { id: oden, kind: 'constructor' }), null);
assert.equal(grant({}, { id: 'other', kind: 'tap' }), null);
assert.equal(grant({ evolution_enabled: false }, { id: milk, kind: 'typing' }), null);
const typing = { id: milk, kind: 'typing' };
const first = grant({}, typing, 0, () => 0);
assert.equal(first.gain, 5);
assert(first.lucky);
const cfg = { shell_growth: { [milk]: first.entry } };
assert.equal(grant(cfg, typing, 54999), null);
assert.equal(grant(cfg, { id: milk, kind: 'chat' }, 2999), null);
assert(grant(cfg, { id: oden, kind: 'chat' }, 100));
for (const kind of ['tap', 'chat', 'find', 'play']) {
  assert(grant(cfg, { id: milk, kind }, 3000, () => 1).levelUp);
}
assert.equal(grant(cfg, typing, 55000, () => 1).entry.xp, 8);
assert.equal(first.entry.xp, 5, 'grant does not mutate the previous snapshot');

// Load the actual desktop handlers with a private settings file and no Electron windows.
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ghostshell-growth-test-'));
const file = path.join(dir, 'settings.json');
process.env.GHOSTSHELL_SETTINGS_PATH = file;
const handlers = new Map();
const register = (key, handler) => handlers.set(key, handler);
require.cache[require.resolve('electron')] = { loaded: true, exports: {
  app: { on() {}, whenReady: () => new Promise(() => {}) },
  ipcMain: { on: register, handle: register }
} };
function loadHost() {
  delete require.cache[require.resolve('../../../apps/desktop/main')];
  require('../../../apps/desktop/main');
}
function event(page) {
  const senderFrame = { url: pathToFileURL(path.resolve(__dirname, '../renderer', page + '.html')).href };
  return { sender: { mainFrame: senderFrame }, senderFrame };
}
async function run() {
  fs.writeFileSync(file, JSON.stringify({ shell_ui_rig_v2_migrated: true, theme: 'PORCELAIN' }));
  loadHost();
  const hub = event('index'), desktop = event('overlay');
  const send = handlers.get('shell-activity');
  const tap = { id: oden, kind: 'tap', savedForm: 'adult' };
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  send({}, tap);
  assert.equal(read().shell_growth, undefined);
  send(hub, tap);
  const xp = read().shell_growth[oden].xp;
  assert([365, 367].includes(xp));
  send(desktop, tap);
  send(desktop, typing);
  const saved = read().shell_growth;
  assert.equal(saved[oden].xp, xp);
  assert([3, 5].includes(saved[milk].xp));
  const save = handlers.get('save-settings');
  await save(hub, { evolution_enabled: false, shell_growth: {} });
  assert.deepEqual(read().shell_growth, saved, 'a stale settings screen cannot erase progress');
  const paused = read();
  paused.shell_growth[milk].times = {};
  paused.shell_growth[milk].last = 0;
  fs.writeFileSync(file, JSON.stringify(paused));
  loadHost();
  handlers.get('shell-activity')(desktop, typing);
  assert.deepEqual(read(), paused, 'no XP while disabled, even after a restart');
  await handlers.get('save-settings')(hub, { evolution_enabled: true });
  handlers.get('shell-activity')(desktop, typing);
  const resumed = await handlers.get('get-settings')(hub);
  assert(resumed.shell_growth[milk].xp > saved[milk].xp);
  assert.equal(resumed.theme, 'PORCELAIN');

  // Project saved state into the same artwork resolver used for the desktop and cards.
  global.ShellGrowth = require('../renderer/js/shell_growth');
  global.window = { localStorage: { getItem: () => 'ancient' }, addEventListener() {} };
  global.localStorage = window.localStorage;
  global.document = { querySelectorAll: () => [] };
  require('../renderer/js/growth_ui');
  const { packArtwork } = require('../renderer/js/data');
  const pet = shell(oden);
  Growth.configure(resumed);
  assert.equal(packArtwork(pet, 'idle.gif'), 'adult--idle.webp');
  assert.match(Growth.hover(pet), /Lv 9/);
  assert.equal(Growth.lineage(pet).match(/data-age-state/g).length, 5);
  assert.match(Growth.lineage(pet), /--reached:60%[\s\S]*nightbud\.webp[\s\S]*data-age="baby"/);
  assert.match(Growth.lineage(pet), /Next evolution at Lv 14/);
  assert.match(Growth.lineage(pet), /<li class="growth-origin"><img [^>]*alt="Egg"[^>]*><\/li>/);
  assert.match(Growth.lineage(pet), /data-replay-age="0"/);
  assert.equal(Growth.lineage(pet).match(/data-replay-age=/g).length, 3);
  assert.doesNotMatch(Growth.lineage(pet), /data-replay-age="[34]"|Adolescent|Adult/);
  assert.match(Growth.face(pet), /Lv 9.*XP.*growth-track/);
  assert.doesNotMatch(Growth.lineage(pet), /Ancient|Legendary|Mythic/);
  // Switching between the grown and saved forms must keep the body on
  // the same edge even if the host never sends another window update.
  const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine');
  const physics = new ShimejiPhysicsEngine({ shell: pet, width: 100, height: 100,
    windowWidth: 1280, windowHeight: 850 });
  const actor = { shell: pet, physics, _updateHoverCardContent() {} };
  const overlay = { companionManager: { companions: new Map([[oden, actor]]) } };
  physics.setDesktopWindows([{ hwnd: 12, isForeground: true, x: 150, y: 220, width: 700, height: 450 }]);
  physics.startDrag(400, 220);
  physics.dragTo(400, 220);
  physics.endDrag();
  assert.ok(physics.surfaceRoute?.placed);
  assert.equal(physics.y + 72.7, 220);
  Growth.toggle(overlay, false);
  assert.equal(physics.y + 60.8, 220);
  assert.equal(packArtwork(pet, 'idle.gif'), 'ancient--idle.webp');
  for (const render of [Growth.hover, Growth.face, Growth.lineage, Growth.badge]) assert.equal(render(pet), '');
  Growth.toggle(overlay, true);
  assert.equal(physics.y + 72.7, 220);
  assert.equal(physics.x + 50, 400);
  assert.equal(Growth.get(pet).total, xp);
  assert.equal(Growth.get(shell('other')), null);
  Growth.configure({shell_growth:{[milk]:{xp:44,form:'baby'}}});
  const milkShell = shell(milk);
  assert.match(Growth.hover(milkShell), /growth-evolve.*100%.*evolution-emblem/);
  for (const render of [Growth.hover, Growth.lineage, Growth.badge]) {
    const ready = render(milkShell);
    assert.match(ready, /class="evolution-emblem".*icons\/adolescent\.svg/);
    assert.match(ready, /aria-label="Evolve Milk/);
  }
  assert.match(Growth.lineage(milkShell), /is-full.*is-ready.*aria-label="Evolve Milk"/);
  for (const render of [Growth.lineage, Growth.badge, Growth.face]) {
    assert.doesNotMatch(render(milkShell).replace(/<[^>]*>/g, ''), /ready|evolve/i);
  }
  assert.match(Growth.lineage(milkShell), /--reached:20%[\s\S]*snowdrop\.webp[\s\S]*data-age="baby"/);
  assert.equal(packArtwork(milkShell, 'idle.gif'), 'baby--idle.webp');
  let requested;
  window.ghostShellApi = {evolveShell: id => { requested = id; }};
  Growth.request(oden);
  assert.equal(requested, undefined);
  Growth.request(milk);
  assert.equal(requested, milk);

  const icons = [];
  for (const [index, {form}] of stages.entries()) {
    const svg = fs.readFileSync(path.resolve(__dirname, '../../../shared/shelldex/growth/icons', form + '.svg'), 'utf8');
    assert.match(svg, /prefers-reduced-motion:\s*no-preference/);
    assert.match(svg, /@keyframes/);
    assert.match(svg, /<svg id="still"/);
    assert.match(svg, /:root:target \* \{ animation: none !important/);
    icons.push(svg.match(/<title>(.+)<\/title>/)[1].split(' · ').pop());
    assert.ok(Growth.emblem(index).includes('icons/' + form + '.svg'));
    // A restored save can have enough XP for several subsequent forms.
    // Only the immediately following milestone should be offered.
    for (const id of [milk, oden]) {
      Growth.configure({ shell_growth: { [id]: { xp: 3850, form } } });
      for (const render of [Growth.hover, Growth.lineage, Growth.badge]) {
        const markup = render(shell(id));
        if (stages[index + 1]) {
          assert.ok(markup.includes(Growth.emblem(index + 1)));
          assert.ok(markup.includes('data-target="' + stages[index + 1].form + '"'));
        } else assert.doesNotMatch(markup, /evolution-emblem|is-ready/);
      }
    }
  }
  assert.deepEqual(icons, ['Genome', 'Seedling', 'Sapling', 'Wildfire', 'Sovereign']);
}
run().finally(() => {
  fs.unlinkSync(file);
  fs.rmdirSync(dir);
}).catch(err => { console.error(err); process.exitCode = 1; });
