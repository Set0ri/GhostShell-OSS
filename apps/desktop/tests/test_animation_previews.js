'use strict';
const assert = require('node:assert/strict');
const data = require('../renderer/js/data');
const {StageComponent} = require('../renderer/js/components/stage');
const stage = new StageComponent({});

const kaajal = {
  id:'kaajal_shimeji', assetDir:'kaajal', special_action_id:'theme_transform',
  capabilities: {
    clips:{idle:'idle.gif', theme_transform:'theme_transform.gif', theme_ultimate:'theme_ultimate.gif',
      airbending:'airbending.gif', waterbending:'waterbending.gif'},
    motion:{alternates:{'theme_transform.gif':'theme_transform.webp'}}
  }
};
const choices = () => stage._actionChoices(kaajal);
assert(!choices().some(item => item.film), 'A sprite installation need not include the optional film');
kaajal.capabilities.hasOpening = true;
assert.equal(choices().filter(item => item.film).length, 1);
assert.equal(choices().find(item => item.film).film.file, 'kaajal.mp4');
assert(!choices().some(item => item.detail === 'XML'));
assert.equal(data.resolvePackClip(kaajal, 'special'), 'theme_transform.webp');
assert.equal(data.resolvePackClip(kaajal, 'theme_ultimate'), 'theme_ultimate.gif');
assert(choices().some(item => item.key === 'airbending'));

const sample = {assetDir:'sample', capabilities:{clips:{
  idle:'idle.gif', theme_ultimate:'theme_ultimate.gif', descend:'descend.gif', balloon:'balloon.gif'
}}};
assert.equal(data.resolvePackClip(sample,'special'), 'theme_ultimate.gif');
assert.equal(data.resolvePackClip(sample,'signature'), 'theme_ultimate.gif');
sample.capabilities.clips.special = 'custom.gif';
assert.equal(data.resolvePackClip(sample,'special'), 'custom.gif');
assert.match(stage._getAvatarForState(sample,'balloon'), /\/balloon\.gif$/);
assert.equal(data.resolvePackClip(sample,'balloon'), 'descend.gif', 'The preview must not change desktop physics');

for (const assetDir of ['ghostshell','ghostshell_ghost']) {
  const shell = {assetDir, id:assetDir + '_shimeji'};
  assert.match(stage._getAvatarForState(shell,'Falling'), /\/sheets\/falling_strip\.png$/);
  assert.match(stage._getAvatarForState(shell,'special'), /\/sheets\/special_strip\.png$/);
  assert(stage._actionChoices(shell).some(item => item.key === 'wave'));
  assert(stage._actionChoices(shell).some(item => item.key === 'Falling'));
}
console.log('Optional opening, signature clips, independent actions and classic strips passed.');

// The live XML path used to load only the first drawing. Exercise the
// existing walk cycle and make sure changing actions cancels its clock.
const schedule = global.setTimeout;
const cancel = global.clearTimeout;
try {
  let timer;
  global.setTimeout = (run, ms) => (timer = {run, ms});
  global.clearTimeout = handle => { if (handle === timer) timer = null; };
  const img = {isConnected:true, src:'aria/shime1.png', getAttribute() { return this.src; }};
  stage.currentState = 'Walk';
  stage._syncPosePreview(img, img.src);
  for (const pose of [2,1,3,1]) {
    assert.equal(timer.ms, 100);
    timer.run();
    assert.equal(img.src, 'aria/shime' + pose + '.png');
  }
  stage._syncPosePreview(img, 'aria/idle.gif');
  assert.equal(timer, null);
  stage.currentState = 'Stand';
  stage._syncPosePreview(img, 'aria/shime1.png');
  assert.equal(timer, null);
} finally {
  global.setTimeout = schedule;
  global.clearTimeout = cancel;
}
