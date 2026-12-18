'use strict';
const assert = require('node:assert/strict');
const { readPackClips, readPackManifest, readPackMotion } = require('../pack_clips.js');
const { getPackActionNames, packActionLabel, resolvePackClip, getSpriteFacingScaleX } = require('../renderer/js/data.js');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');
const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

const assetDir = 'ruby_pastoral_hd';

// The app's manifest title has a middle dot. The user can search in either order.
global.window = { __TEST_MODE__: true };
const { WardrobeComponent } = require('../renderer/js/components/wardrobe.js');
const wardrobe = new WardrobeComponent({ companions: [
  { id: assetDir + '_shimeji', name: 'Ruby · Pastoral', shortName: 'Ruby · Pastoral', category: 'Fantasy' },
  { id: 'ruby_idol_shimeji', name: 'Ruby Idol', shortName: 'Ruby Idol', category: 'Chibi' }
] });
for (const query of ['Pastoral Ruby', '  ruby  pastoral ', 'Ruby · Pastoral']) {
  wardrobe.searchQuery = query;
  assert.deepEqual(wardrobe.getFilteredCompanions().map(s => s.id), [assetDir + '_shimeji']);
}
wardrobe.activeCategory = 'Anime Legends';
assert.deepEqual(wardrobe.getFilteredCompanions().map(s => s.id), [assetDir + '_shimeji']);
wardrobe.activeCategory = 'Chibi';
assert.deepEqual(wardrobe.getFilteredCompanions(), []);
delete global.window;

const times = {
  idle: 1000, walk: 1000, run: 650, sleep: 3000, read: 3000, jump: 600, fall: 500,
  landing: 500, dragged: 500, drink: 2000, wave: 1500, ribbon_dance: 8000, skirt_off: 4000,
  skirt_on: 5000, skirt_on_and_dance: 13000, leotard_idle: 4000, leotard_walk: 1000,
  leotard_run: 670, leotard_read: 3000, leotard_drink: 2000, leotard_wave: 1500,
  leotard_hip_sway: 2000, leotard_jump_front: 420, leotard_fall_front: 500,
  leotard_landing_front: 420, leotard_sleep: 4000, leotard_ledge_dangle: 2000
};
function capabilities(dir) {
  const manifest = dir ? readPackManifest(dir) : { motion: { durations: times } };
  const clips = dir ? readPackClips(dir, manifest) :
    Object.fromEntries(Object.keys(times).map(k => [k, k + '.gif']));
  const motion = readPackMotion(dir, manifest, clips);
  return { clips, motion, hasLandingGif: true };
}
const shell = { id: assetDir + '_shimeji', assetDir, capabilities: capabilities(process.env.RUBY_PACK) };
const actor = (s = shell) => {
  const p = new ShimejiPhysicsEngine({ shell: s, x: 300, width: 150, height: 150,
    windowWidth: 1200, windowHeight: 800, initialCountdown: 60000, speedJitter: 1 });
  p.isExternallyDriven = true;
  return p;
};
const view = p => resolvePackClip(p.shell, p.state, p);
// Ruby's source GIFs face right in both costumes. Test a direction change
// on the same actor, including the manifest's walk_right/run_right aliases.
for (const off of [false, true]) {
  for (const gait of ['walk', 'run']) {
    const walker = actor();
    walker.wardrobe.off = off;
    for (const direction of ['left', 'right']) {
      walker.triggerAction(gait + '_' + direction, { qaHold: true });
      const before = walker.x;
      walker.tick(0.05);
      assert.equal(walker.state, gait);
      assert.equal(view(walker), (off ? 'leotard_' : '') + gait + '.gif');
      const sign = direction === 'right' ? 1 : -1;
      assert.equal(Math.sign(walker.x - before), sign);
      assert.equal(getSpriteFacingScaleX(assetDir, walker.state, walker.isFacingRight), sign);
    }
  }
}
assert.equal(getSpriteFacingScaleX('cyra', 'walk', true), -1);
assert.equal(getSpriteFacingScaleX(assetDir, 'walk', false, true), 1);
assert.equal(getSpriteFacingScaleX(assetDir, 'idle', true), -1);
const { StageSwarmSandbox } = require('../renderer/js/physics/stage_swarm_sandbox.js');
const swarm = new StageSwarmSandbox(null, { getSpriteForState: () => ({ url: 'walk.gif' }) });
const sprite = { shell, x: 100, y: 120, hopOffset: 0, state: 'walk',
  el: { style: {}, setAttribute() {} }, imgEl: { style: {} }, flipEl: { style: {} } };
for (const direction of [-1, 1]) {
  sprite.facing = direction;
  swarm._renderActorDom(sprite);
  assert.equal(sprite.flipEl.style.transform, 'scaleX(' + direction + ')');
}
function advance(p, ms) {
  while (ms > 0) {
    const dt = Math.min(ms, 20);
    p.tick(dt / 1000);
    ms -= dt;
  }
}
const names = getPackActionNames(shell);
for (const key of ['skirt_off','leotard_read','skirt_on','skirt_on_and_dance']) assert(names.includes(key));
assert.equal(packActionLabel('leotard_read', shell), 'Leotard · Read');
if (process.env.RUBY_PACK) {
  assert.equal(names.length, 173);
  for (const theme of ['typing', 'typing_3', 'typing_4', 'dragged', 'descend']) {
    assert(names.includes(theme) && names.includes('leotard_' + theme));
  }
  assert.equal(shell.capabilities.clips.balloon, 'descend.gif');
  const manifest = readPackManifest(process.env.RUBY_PACK);
  for (const key of ['crimson_crossing', 'false_start']) {
    const ext = manifest.checksums[key + '.webp'] ? '.webp' : '.gif';
    assert.equal(resolvePackClip(shell, key), key + ext);
  }
  assert.equal(names.filter(n => n.startsWith('leotard_')).length, 41);
}
const p = actor(), other = actor();
assert.equal(view(p), 'idle.gif');
p.triggerAction('leotard_read');
assert.equal(view(p), 'skirt_off.gif');
advance(p, 3990);
assert(!p.wardrobe.off);
advance(p, 10);
assert.equal(view(p), 'leotard_read.gif');
const readingMs = shell.capabilities.motion.durations['leotard_read.gif'];
assert.equal(p.customActionHoldRemainingMs, readingMs);
advance(p, readingMs);
assert.equal(view(p), 'leotard_idle.gif');
assert.equal(view(other), 'idle.gif');
assert.equal(shell.capabilities.clips.idle, 'idle.gif');
p.triggerAction('drink');
assert.equal(view(p), 'leotard_drink.gif');
advance(p, 2000);
p.triggerAction('Walk');
assert.equal(p.state, 'walk');
assert.equal(view(p), 'leotard_walk.gif');
const start = p.x;
p.tick(0.05);
assert.notEqual(p.x, start);
for (const [state,clip] of Object.entries({jump:'jump_front',fall:'fall_front',land:'landing_front',sleep:'sleep',run:'run'})) {
  assert.equal(resolvePackClip(shell, state, p), 'leotard_' + clip + '.gif');
}
p.triggerAction('ribbon_dance');
assert.equal(view(p), 'skirt_on.gif');
advance(p, 5000);
assert(!p.wardrobe.off);
assert.equal(view(p), 'ribbon_dance.gif');
advance(p, 8000);
assert.equal(view(p), 'idle.gif');

// Superseding a change cancels the queued action, and Labs cannot change the live outfit.
p.triggerAction('leotard_read');
advance(p, 1800);
p.triggerAction('Stand');
assert(!p.wardrobe.off && !p.wardrobe.pending);
p.triggerAction('clip_skirt_off', { qaHold: true });
advance(p, 4200);
assert.equal(view(p), 'skirt_off.gif');
assert(!p.wardrobe.off);
p.triggerAction('Stand', { qaHold: false });
p.triggerAction('clip_skirt_off');
advance(p, 4000);
assert.equal(view(p), 'idle.gif');
p.triggerAction('skirt_off');
advance(p, 4000);
p.triggerAction('skirt_on');
advance(p, 1000);
p.startDrag(300, 350);
assert(p.wardrobe.off);
assert.equal(view(p), shell.capabilities.clips.leotard_dragged || 'leotard_ledge_dangle.gif');
p.endDrag();
assert(p.wardrobe.off);
p.shell = { ...shell, assetDir: 'ruby_space_opera_hd' };
assert(!p.wardrobe);
assert.equal(p.displayPackClip('idle.gif'), 'idle.gif');
const incomplete = actor({ ...shell, capabilities: { clips: { idle: 'idle.gif' } } });
assert(!incomplete.wardrobe);

// Once the bow is tied, interrupting the dance keeps the skirt on.
const mid = actor();
mid.triggerAction('skirt_on');
assert.equal(view(mid), 'idle.gif');
mid.triggerAction('skirt_on_and_dance');
advance(mid, 4000);
assert.equal(view(mid), 'skirt_on_and_dance.gif');
advance(mid, 4900);
assert(mid.wardrobe.off);
advance(mid, 100);
assert(!mid.wardrobe.off && mid.isWardrobeBusy);
assert.equal(view(mid), 'skirt_on_and_dance.gif');
mid.triggerAction('Walk');
assert.equal(view(mid), 'walk.gif');

// Real clock, OODA reactions, overlay dispatch and two complete autonomous rotations.
const q = actor();
const lead = { id: shell.id, physics: q };
const ai = new TrueAiEngine({ companionManager: { companions: new Map([[lead.id, lead]]) } });
const played = [];
q.onAutonomousSoloAction = name => { played.push(name); q.triggerAction(name, { autonomous:true }); };
q.wardrobe.cooldown = 1;
for (const flag of ['isPinned','isSnoozed','isAttentiveHold','isDragging','isZenMode','qaHoldMode']) {
  q[flag] = true;
  assert.equal(q.wardrobe.choose(q), null);
  q[flag] = false;
}
for (const mode of ['Chill', 'Mute']) {
  q.cadenceMode = mode;
  assert.equal(q.wardrobe.choose(q), null);
}
q.cadenceMode = 'Bal';
for (const finale of ['skirt_on_and_dance', 'skirt_on']) {
  played.length = 0;
  q.wardrobe.cooldown = 1;
  q.behaviorCountdown = 0;
  q.tick(.05);
  assert.equal(view(q), 'skirt_off.gif');
  for (let i = 0; i < 700 && q.isWardrobeBusy; i++) {
    const before = view(q);
    ai._distributeSwarmActions(lead, { companion_action: 'walk' });
    assert.equal(view(q), before);
    q.tick(.1);
  }
  assert.equal(played[0], 'skirt_off');
  assert.equal(played.at(-1), finale);
  const middle = played.slice(1,-1);
  assert(middle.length >= 3 && middle.length <= 4);
  assert(middle.every(n => n.startsWith('leotard_')));
  assert.equal(new Set(middle).size, middle.length);
  assert.equal(view(q), 'idle.gif');
  assert(q.wardrobe.cooldown >= 7);
}
console.log('Pastoral wardrobe passed · manual, autonomous, previews, interruptions, AI and independent actors');


// A gentle release, a fall, and a seat on an exposed sill are different actions.
const { ShellTyping } = require('../renderer/js/typing.js');
const { OverlayApp } = require('../renderer/js/overlay_app.js');
const desktop = { hwnd: 14, x: 140, y: 250, width: 800, height: 400, isForeground: true, zIndex: 0 };
const poseNames = ['typing', 'typing_3', 'typing_4', 'dragged', 'descend', 'ledge_dangle'];
const themed = { ...shell, capabilities: { ...shell.capabilities, clips: { ...shell.capabilities.clips },
  motion: { ...shell.capabilities.motion, durations: { ...shell.capabilities.motion.durations } } } };
for (const k of poseNames) for (const name of [k, 'leotard_' + k]) {
  themed.capabilities.clips[name] ??= name + '.gif';
  themed.capabilities.motion.durations[name + '.gif'] ??= 1220;
}
// Exercise the same ordinary entry drop as the dashboard. A shell that never
// used the balloon still needs to become eligible for typing on touchdown.
{
  const physics = new ShimejiPhysicsEngine({ shell: themed, isDeploymentDrop: true, y: -80,
    x: 220, width: 60, height: 60, windowWidth: 1200, windowHeight: 800,
    initialCountdown: 60000, speedJitter: 1 });
  physics.isExternallyDriven = true;
  const ruby = { id: themed.id, shell: themed, physics };
  const typing = new ShellTyping({ companions: new Map([[ruby.id, ruby]]) });
  typing.configure(true);
  typing.activity({active:true});
  assert.equal(physics.state, 'fall');
  assert(physics.isDeploymentDrop);
  typing.tick();
  assert(!ruby._typing);
  for (let i = 0; i < 300 && physics.state !== 'idle'; i++) {
    physics.tick(1/60);
    if (physics.state !== 'idle') {
      typing.tick();
      assert(!ruby._typing, 'never interrupt entry or landing');
    }
  }
  assert.equal(physics.y, physics.floorY);
  assert.equal(physics.state, 'idle');
  assert(!physics.isDeploymentDrop, 'a grounded shell must finish its deployment');
  typing.tick();
  assert.equal(view(physics), 'typing.gif');
  typing.activity({active:false});
  typing.tick();
  assert.equal(view(physics), 'idle.gif');
}
for (const off of [false, true]) {
  const r = actor(themed);
  const prefix = off ? 'leotard_' : '';
  r.wardrobe.off = off;
  r.startDrag(300, 350);
  assert.equal(view(r), prefix + 'dragged.gif');
  r.dragTo(390, 160);
  r.dragHistory = [];
  r.endDrag();
  assert.equal(view(r), prefix + 'descend.gif');
  const fromY = r.y;
  advance(r, 150);
  assert(r.y > fromY && r.y < r.floorY);
  // Stop at contact, before the next random activity can start.
  for (let i=0; i<425 && r.y<r.floorY; i++) r.tick(.02);
  assert.equal(r.y, r.floorY);
  r.triggerAction('fall');
  assert(view(r).includes('fall'), 'ordinary fall');
  r.triggerAction('float_down');
  assert.equal(view(r), prefix + 'descend.gif');
  for (let i=0; i<420 && r.y<r.floorY; i++) r.tick(.02);
  assert.equal(r.y, r.floorY);
  r.triggerAction('Stand');
  const c = {id: themed.id, shell:themed, physics:r};
  const manager = {companions:new Map([[c.id,c]]), latestDesktopWindows:[desktop]};
  const type = new ShellTyping(manager);
  type.configure(true);
  type.activity({active:true});
  type.tick();
  assert.equal(view(r), prefix + 'typing.gif');
  const task = type.work.get(c);
  for (const layout of ['typing_3','typing_4','typing']) {
    task.rotateAt = 0;
    type.tick();
    assert.equal(view(r), prefix + layout + '.gif');
  }
  type.activity({active:false});
  type.tick();
  assert(!c._typing && r.wardrobe.off === off);
  type.activity({active:true});
  type.tick();
  assert.equal(view(r), prefix + 'typing_3.gif');
  type.configure(false);
  assert(!c._typing);
  // A manual pose wins. Ruby's ordinary AI-selected activities can yield.
  r.triggerAction('read');
  type.configure(true);
  type.activity({active:true});
  type.tick();
  assert(!c._typing);
  r.triggerAction('read', {autonomous:true});
  type.tick();
  assert.equal(view(r),prefix+'typing_4.gif');
  type.configure(false);
  r.triggerAction('Stand');
  const overlay = Object.assign(Object.create(OverlayApp.prototype), {
    autoWindowVisits:true, windowSensingEnabled:true, companionManager:manager,
    permissionGate:{privacyShieldPaused:false}, _followWindow() {}
  });
  r.setDesktopWindows([desktop]);
  overlay._maybeVisitWindow(0);
  overlay._maybeVisitWindow(9500);
  assert(!r.surfaceRoute);
  overlay.permissionGate.privacyShieldPaused = true;
  overlay._maybeVisitWindow(11000);
  assert(!r.surfaceRoute);
  overlay.permissionGate.privacyShieldPaused = false;
  overlay._maybeVisitWindow(12000);
  assert(r.surfaceRoute?.automatic);
  assert(overlay._nextPastoralVisit >= 42000 && overlay._nextPastoralVisit <= 54000);
  for(let i=0;i<180 && r.surfaceRoute?.phase!=='perch';i++) r.tick(.05);
  assert.equal(view(r), prefix + 'ledge_dangle.gif');
  assert.equal(r.y, desktop.y - r.height * .76);
  const route = r.surfaceRoute;
  type.configure(true);
  type.activity({active:true});
  type.tick();
  assert.equal(view(r), prefix + 'typing.gif');
  assert.equal(r.surfaceRoute, route);
  type.activity({active:false});
  type.tick();
  assert.equal(view(r), prefix + 'ledge_dangle.gif');
  type.activity({active:true});
  type.tick();
  assert.equal(view(r), prefix + 'typing_3.gif');
  advance(r, 12100);
  type.tick();
  assert(!c._typing && !r.perchTypingClip);
  type.configure(false);
  assert.equal(view(r), prefix + 'descend.gif');
  for (let i=0; i<375 && r.y<r.floorY; i++) r.tick(.02);
  assert.equal(r.y, r.floorY);
  r.triggerAction('Stand');
  overlay._maybeVisitWindow(32500);
  assert(!r.surfaceRoute);
  overlay._maybeVisitWindow(55000);
  assert(r.surfaceRoute?.automatic);
}
console.log('Pastoral glide, pickup, return visits, and typing rotation passed in both outfits.');
