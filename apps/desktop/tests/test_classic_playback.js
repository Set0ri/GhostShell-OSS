'use strict';
const assert = require('node:assert/strict');
const {findCompanion} = require('../renderer/js/data');
const {StageComponent} = require('../renderer/js/components/stage');
const {CompanionInstance} = require('../renderer/js/overlay_app');
const library = require('../renderer/js/shell_library');

for (const id of ['toko_shimeji', 'orbi_pink_shimeji', 'orbi_navy_shimeji']) {
  const shell = findCompanion(id);
  const toko = shell.assetDir === 'aria';
  const stage = new StageComponent({getCurrentShell: () => shell});
  const choices = stage._actionChoices(shell).map(item => item.key);
  const clips = library.keys(shell);
  assert.equal(new Set(choices).size, choices.length);
  assert.equal(library.usesClassicClips({...shell, capabilities: {clips: {idle: 'idle.gif'}}}), false);
  for (const key of clips) {
    const action = key === 'idle' ? 'resting' : key;
    assert(choices.includes(action), id + ' has no ' + action);
    const expected = toko && key === 'jump' ? 'shime22.png' :
      !toko && key === 'special' ? 'snow_day_custom.gif' : key + '.gif';
    assert.equal(stage._getAvatarForState(shell, action).split('/').pop(), expected, id + ' ' + action);
  }

  // Exercise the actual deployed tick, including replacing a stale XML pose
  // and then keeping the same image node and source throughout a GIF.
  function play(action, expected) {
    const comp = new CompanionInstance(shell, {}, {scale:1, x:360, y:300, useExternalHeartbeat:true});
    let source = 'shime1.png', changes = 0;
    comp.mascotEl = {style:{}};
    comp.spriteImg = {
      style:{}, getAttribute: key => key === 'src' ? source : null,
      get src() { return source; },
      set src(value) { changes++; source = value; }
    };
    const physics = comp.physics;
    physics.y = physics.floorY;
    physics.triggerAction(action);
    for (let n = 0; n < 10; n++) physics.tick(1 / 60);
    const label = id + ' ' + action;
    assert.equal(source.split('/').pop(), expected, label);
    assert.equal(changes, 1, label + ' restarted playback on a physics tick');
    physics.triggerAction('resting');
    // A climber falls and lands before returning to Idle.
    for (let n = 0; n < 180 && !source.endsWith('/idle.gif'); n++) physics.tick(1 / 60);
    assert.equal(source.split('/').pop(), 'idle.gif', label + ' did not return to Idle');
  }

  for (const key of ['walk','run','crawl','climb','sit','special','sleep']) play(key, key + '.gif');
  if (toko) {
    for (const key of ['peek','blush','star_eyes','dragged','ceiling']) play(key, key + '.gif');
  } else {
    play('sit_down', 'sit.gif');
    play('snow_day_custom', 'snow_day_custom.gif');
    assert(stage.getActionHoldDurationMs('snow_day_custom', shell) >= 3840);
  }
}
// Static and playing portraits must use the same frame size. Labs requests
// strips by default, but Toko's original sheets have too few frames.
const {getStaticRestSpriteInfo, getHoverIdleSpriteInfo} = require('../renderer/js/data');
const {LabsComponent} = require('../renderer/js/components/labs');
const classic = findCompanion('toko_shimeji');
assert.match(getStaticRestSpriteInfo(classic).url, /\/aria\/idle\.png$/);
assert.match(getHoverIdleSpriteInfo(classic).url, /\/aria\/idle\.gif$/);
const labs = Object.create(LabsComponent.prototype);
for (const action of library.keys(classic)) {
  const file = action === 'jump' ? 'shime22.png' : action + '.gif';
  assert.equal(library.file(classic, action, true), file);
  for (const id of [action, 'clip_' + action]) {
    assert.equal(labs._resolveQaBaseSprite(classic, {id}, null).split('/').pop(), file, id);
  }
}
for (const state of ['idle', 'walk', 'run', 'jump', 'sleep', 'sit', 'climb', 'fall']) {
  const live = labs._resolveQaLiveSprite(classic, {state});
  assert.equal(live, labs._resolveQaBaseSprite(classic, {id:state}, null), state);
}
console.log('Classic playback, portrait scale, Labs previews and idle recovery passed.');
