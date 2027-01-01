'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readPackMotion } = require('../pack_clips');
const data = require('../renderer/js/data');
const library = require('../renderer/js/shell_library');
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

test('Goku deploys in Base without losing the saved form or locking later transformations', t => {
  const { OverlayApp } = require('../renderer/js/overlay_app');
  const app = new OverlayApp();
  const manager = app.companionManager;
  const storage = new Map([['ghostshell.form.goku', 'edition-2']]);
  global.window = { innerWidth: 1440, innerHeight: 900, localStorage: {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)
  } };
  t.after(() => { manager.destroy(); delete global.window; });
  const motion = fixture(t).read();
  motion.alternates = { 'idle.gif': 'idle.webp' };
  const shell = { id: 'goku_shimeji', assetDir: 'goku', name: 'Goku', capabilities: { clips, motion } };
  t.mock.method(manager, '_deploymentShell', () => shell);
  const deploy = dropFromTop => manager.deployCompanion(shell.id, { x: 400, y: 500, dropFromTop, skipGreeting: true });
  assert.equal(data.packForm(shell), 'edition-2');
  const actor = deploy(false);
  assert.equal(actor.physics.state, 'idle');
  assert.match(actor._getSpriteForState('idle'), /\/idle\.webp$/);
  assert.equal(data.namedPackForm(shell).selected, 'adolescent');
  assert.equal(storage.get('ghostshell.form.goku'), 'edition-2');

  // Re-selecting the saved form on the dashboard produces no storage event.
  app.handleDashboardMessage({ type: 'action', shellId: shell.id, action: 'theme_transform' });
  assert.match(actor._getSpriteForState('idle'), /\/form-edition-2--idle\.webp$/);
  data.packForm(shell, 'edition-3');
  assert.equal(deploy(false), actor);
  assert.match(actor._getSpriteForState('idle'), /\/form-edition-3--idle\.webp$/);
  manager.recallCompanion(shell.id);
  const dropped = deploy(true);
  assert.match(dropped._getSpriteForState('idle'), /\/idle\.webp$/);
  assert.equal(storage.get('ghostshell.form.goku'), 'edition-3');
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

test('the seated ninja uses the front by default, retaining side and hanging actions', () => {
  const seat = { idle: 'idle.gif', ledge_dangle: 'front.gif', ledge_sit: 'side.gif', ceiling: 'hang.gif' };
  const shell = { id: 'ino_yamanaka_shimeji', capabilities: { clips: seat } };
  assert.equal(library.edgeSeatKey(shell), 'ledge_dangle');
  assert.equal(data.resolvePackClip(shell, 'ledge_dangle', {}), 'front.gif');
  assert.equal(data.resolvePackClip(shell, 'ledge_sit'), 'side.gif');
  assert.match(data.packActionLabel('ledge_sit', shell), /side/i);
  assert.equal(data.resolvePackClip(shell, 'ledge_dangle', { surfaceRoute: { goal: { hang: true } } }), 'hang.gif');
  assert.equal(library.edgeSeatKey({ ...shell, id: 'unrelated' }), 'ledge_sit');
  delete seat.ledge_dangle;
  assert.equal(library.edgeSeatKey(shell), 'ledge_sit');
});

const { Director, repertoire } = require('../renderer/js/physics/physical_behavior');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine');
const policy = require('../../../shared/behavior/policy.json');
const { session } = require('../agent.cjs');

function player(t) {
  const { spec, read } = fixture(t);
  spec.transformations = names.map((v,i)=>({...v, cue:['challenge','focus','celebrate','explore'][i%4]}));
  const shell = { id:'fighter',assetDir:'fighter',capabilities:{clips,motion:read()} };
  data.packForm(shell,'adolescent');
  const p = new ShimejiPhysicsEngine({shell,windowWidth:1700,windowHeight:950,x:410,paceFactor:1});
  const c = { id:1, physics:p, shell };
  const app = { companionManager:{companions:new Map([[1,c]])} };
  const director = new Director(app,policy,()=>0,async()=>null);
  director.configure({physical_behavior:'balanced'});
  const actor = director.actors.get(c);
  const advance = n=>{
    for(let i=0;i<n*24;i++) {director.tick(1/24);p.tick(1/24);}
  };
  return {director,actor,p,c,shell,advance};
}

test('a challenge plays the form, idle, move, attack and recovery on the real physics clock', t=>{
  const {director,p,c,shell,advance}=player(t);
  director.hint(c,{activity_class:'gaming',companion_action:'cheer',confidence:.94});
  director.decide(c);
  const clip=()=>data.resolvePackClip(shell,p.state,p);
  assert.equal(clip(),'form-edition-0--theme_transform.webp');
  assert.equal(p.customActionHoldRemainingMs,6000);
  assert.equal(data.resolvePackClip(shell,'idle',{}),'idle.gif');
  advance(6.4);
  assert.equal(clip(),'form-edition-0--idle.webp');
  advance(4);
  assert.equal(clip(),'form-edition-0--theme_move.webp');
  for (let frame=0;frame<26;frame++) {
    advance(1/24);
    assert.notEqual(clip(),'form-edition-0--idle.webp');
  }
  assert.equal(clip(),'form-edition-0--theme_attack.webp');
  advance(1.2);
  assert.equal(clip(),'form-edition-0--idle.webp');
  advance(4.3);
  assert.equal(clip(),'idle.gif');
  assert.equal(data.packForm(shell),'adolescent');
});

test('AI respects quiet, stale observations, user control, input, cooldown and non-repeat', t=>{
  const {director,actor,p,c,shell}=player(t);
  const hint=()=>director.hint(c,{intent:'explore',confidence:.9});
  const attempt=()=>director.tryTransformation(c,actor,repertoire(shell));
  director.hint(c,{intent:'explore',confidence:.69});
  assert(!attempt());
  hint(); director.tick(21);assert(!attempt());
  p.isDragging=true;hint();p.isDragging=false;assert(!attempt());
  p.customActionHoldRemainingMs=100;hint();p.customActionHoldRemainingMs=0;assert(!attempt());
  data.packForm(shell,'edition-2');hint();assert(!attempt());
  data.packForm(shell,'adolescent');
  hint();assert(attempt());assert.equal(p.performingForm,'edition-3');
  director.keyActive=true;director.tick(.1);assert(!p.performingForm);
  assert.equal(p.state,'idle');
  assert.equal(p.customActionHoldRemainingMs,0);
  director.keyActive=false;
  hint();assert(!attempt());
  director.tick(151);hint();assert(attempt());assert.equal(p.performingForm,'edition-7');
  p.triggerAction('clip_theme_move');
  assert(!p.performingForm);
  assert.equal(data.resolvePackClip(shell,p.state,p),'theme_move.gif');
});

test('local training needs playful energy and is disabled in quiet mode', t=>{
  const {director,actor,p,c,shell}=player(t);
  const attempt=()=>director.tryTransformation(c,actor,repertoire(shell));
  c.consciousness={drives:{energy:.9,playfulness:.9}};
  assert(!attempt());
  director.now=95;
  p.isZenMode=true; assert(!attempt());
  p.isZenMode=false; assert(attempt());
  assert.equal(p.performingForm,'edition-0');
  director.configure({physical_behavior:'still'});
  assert(!p.performingForm);
});

test('agent discovers complete forms, keeps a session selection and can return to base', async t=>{
  const {files,spec,checksums}=fixture(t);
  const base=path.join(__dirname,'virtual'), root=path.join(base,'packs/installed'), pack=path.join(root,'fighter');
  const file=name=>({name,isFile:()=>true});
  const readdir=fs.readdirSync,read=fs.readFileSync,lstat=fs.lstatSync;
  t.mock.method(fs,'existsSync',d=>d===root);
  t.mock.method(fs,'lstatSync',(f,...args)=>f===root?{isSymbolicLink:()=>false}:f===path.join(pack,'manifest.json')?file('manifest.json'):lstat(f,...args));
  t.mock.method(fs,'readdirSync',(d,...args)=>d===root?[{name:'fighter',isDirectory:()=>true}]:
    d===pack?[...files,...Object.values(clips)].map(file):readdir(d,...args));
  t.mock.method(fs,'readFileSync',(f,...args)=>f===path.join(pack,'manifest.json')?
    JSON.stringify({sprites:clips,motion:spec,checksums}):read(f,...args));
  const agent=session(()=>({send:async m=>m,close(){}}),base);
  const {forms}=await agent.call('shell_list',{id:'fighter'});
  assert.equal(forms.length,36);
  await agent.call('shell_deploy',{id:'fighter'});
  const act=(action,form)=>agent.call('shell_act',{action,...(form?{form}:{})});
  await assert.rejects(act('theme_transform','../outside'));
  await assert.rejects(act('theme_transform','missing'));
  await assert.rejects(act('theme_move','edition-4'));
  for (const {id} of forms) {
    const play=await act('theme_transform',id);
    assert(play.url.endsWith('form-'+id+'--theme_transform.webp'));
    assert(play.idleURL.endsWith('form-'+id+'--idle.webp'));
    assert.equal(play.durationMs,6000);
    assert((await act('theme_attack')).url.endsWith('form-'+id+'--theme_attack.webp'));
  }
  assert((await act('idle','base')).url.endsWith('/idle.gif'));
  assert((await act('theme_attack')).url.endsWith('/theme_attack.gif'));
  await act('theme_transform','edition-3');
  await agent.call('shell_deploy',{id:'fighter'});
  assert((await act('idle')).url.endsWith('/idle.gif'));
});
