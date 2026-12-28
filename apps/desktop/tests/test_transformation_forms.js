'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readPackMotion } = require('../pack_clips');
const data = require('../renderer/js/data');
const { StageComponent } = require('../renderer/js/components/stage');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu');

const durations = { idle: 4000, theme_move: 1000, theme_attack: 1000, theme_transform: 6000 };
const clips = Object.fromEntries(Object.keys(durations).map(key => [key, key + '.gif']));
const names = Array.from({ length: 36 }, (_, i) => ({
  id: 'edition-' + i, name: 'Edition ' + i
}));
function fixture(t) {
  const files = names.flatMap(({ id }) => Object.keys(clips).map(key => 'form-' + id + '--' + key + '.webp'));
  const checksums = Object.fromEntries(files.map(file => [file, 'declared']));
  // Directory entries only. No fixtures or character artwork in the public pack.
  const root = path.join(__dirname, 'fixture');
  const readdir = fs.readdirSync;
  t.mock.method(fs, 'readdirSync', (dir, options) => dir === root
    ? files.map(name => ({ name, isFile: () => true })) : readdir(dir, options));
  const spec = { durations, transformations: [...names] };
  const read = (actions = clips) => readPackMotion(root, { checksums, motion: spec }, actions);
  return { files, checksums, spec, read };
}
test('named transformations keep a single shell, clock and action list', t => {
  const motion = fixture(t).read();
  const shell = { id: 'hero_shimeji', assetDir: 'hero', name: 'Hero', capabilities: { clips, motion } };
  assert.equal(motion.transformations.length, 36);
  const stage = new StageComponent({ getCurrentShell: () => shell });
  const choices = stage._actionChoices(shell).filter(item => item.form);
  assert.equal(choices.length, 37);
  const actions = [];
  stage.setState = (...args) => actions.push(args);
  const menu = new OverlayContextMenu({ companionManager: {
    handleCompanionAction: (_, action) => actions.push([action])
  } });
  for (const { id, name } of names) {
    assert.equal(data.namedPackForm(shell).next, id);
    stage._chooseAction(choices.find(item => item.form === id));
    assert.deepEqual(actions.at(-1), ['theme_transform', { actionHoldDelayMs: 6000 }]);
    assert.equal(data.namedPackForm(shell).title, 'Hero · ' + name);
    for (const key of Object.keys(clips)) {
      assert.equal(data.resolvePackClip(shell, key), 'form-' + id + '--' + key + '.webp');
    }
    assert.equal(data.packForm(shell, '../bad'), id);
  }
  assert.equal(data.namedPackForm(shell).next, 'adolescent');
  assert(menu.dispatchAction('pack_form_adolescent', { shell }));
  assert.equal(data.resolvePackClip(shell, 'idle'), 'idle.gif');
  assert(menu.dispatchAction('pack_form_edition-2', { shell }));
  assert.equal(actions.at(-1)[0], 'theme_transform');
  assert.equal(data.packForm(shell), 'edition-2');
  assert.equal(shell.id, 'hero_shimeji');
  assert(!menu.dispatchAction('pack_form_unknown', { shell }));
});

test('the base and 36 transformations share one shell without an edition tray', t => {
  const motion = fixture(t).read();
  const shell = { id: 'solo_shimeji', assetDir: 'solo', name: 'A & B', capabilities: { clips, motion } };
  global.window = { addEventListener() {} };
  t.after(() => { delete global.window; });
  const { collectionStyles, describeCollectionStyle } = require('../renderer/js/components/wardrobe');
  const variants = require('../../../shared/shelldex/variants');
  const stage = new StageComponent({ getCurrentShell: () => shell });
  for (const selection of ['adolescent', names[0].id, names.at(-1).id]) {
    data.packForm(shell, selection);
    const styles = collectionStyles({ members: [shell], current: shell });
    assert.deepEqual(styles.members, [{ id: shell.id, shell }]);
    assert.equal(styles.current, styles.members[0]);
    assert.equal(variants.portraits(styles, describeCollectionStyle), '');
    const choices = stage._actionChoices(shell).filter(item => item.form);
    assert.equal(choices.length, 37);
    assert.equal(choices.find(item => item.current).form, selection);
    assert.equal(data.packForm(shell), selection);
  }
});

test('collection and island cards share the base preview without changing the live form', t => {
  const motion = fixture(t).read();
  motion.alternates = { 'idle.gif': 'idle.webp' };
  const shell = { id: 'preview_shimeji', assetDir: 'preview', name: 'Hero', shortName: 'Hero',
    isModularPack: true, capabilities: { clips, motion } };
  const grid = { querySelectorAll: () => [] };
  global.window = { addEventListener() {} };
  global.document = { getElementById: id => id === 'wardrobeGrid' ? grid : null };
  t.after(() => { delete global.document; delete global.window; });
  const { WardrobeComponent } = require('../renderer/js/components/wardrobe');
  const { ShelldexComponent } = require('../renderer/js/components/shelldex');
  const dex = Object.create(ShelldexComponent.prototype);
  data.markPackInstalled(shell.assetDir);
  const wardrobe = new WardrobeComponent({ companions: [shell] });
  wardrobe.getFilteredCompanions = () => [shell];
  data.packForm(shell, names[0].id);
  for (const base of ['idle.webp', 'idle.gif']) {
    wardrobe.updateGrid();
    const sources = [...grid.innerHTML.matchAll(/class="card-avatar-img [^"]+"\s+src="([^"]+)"/g)];
    assert.deepEqual(sources.map(m => path.basename(m[1])), [base, base]);
    assert.match(grid.innerHTML, /class="card-static-canvas base-idle"/);
    assert.match(grid.innerHTML, /data-needs-freeze="true"/);
    const rest = dex._resolveRestSprite(shell);
    assert.equal(rest.url, sources[0][1]);
    assert.equal(rest.needsCanvasFreeze, true);
    assert.equal(dex._resolveIdleSprite(shell).url, rest.url);
    assert.equal(rest.action('idle'), rest.url);
    assert.equal(path.basename(rest.action('theme_move')), 'theme_move.gif');
    assert.equal(data.resolvePackClip(shell, 'theme_move'), 'form-edition-0--theme_move.webp');
    assert.equal(data.packForm(shell), names[0].id);
    assert.equal(data.resolvePackClip(shell, 'idle'), 'form-edition-0--idle.webp');
    delete motion.alternates['idle.gif'];
  }
});

test('missing clips, invalid labels and undeclared variants stay out of the picker', t => {
  const { files, checksums, spec, read } = fixture(t);
  files.pop();
  delete checksums[files[0]];
  spec.transformations[1] = { id: 'edition-1', name: '<img>' };
  spec.transformations.push({ id: '../escape', name: 'invalid' }, names[2]);
  const result = read();
  assert.deepEqual(result.transformations, names.slice(2, -1));
  assert.equal(Object.keys(result.forms).length, 33);
  assert.equal(read({ ...clips, theme_attack: clips.idle }).transformations, undefined);
  delete spec.transformations;
  assert.equal(read().forms, undefined);
});
