'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const clip = require('../renderer/js/clip_scale.js');

test('choose the physical clip, including form, format and fallback', () => {
  for (const file of ['sit.gif?take=2', 'sit.webp#cached', 'sheets/sit_strip.png']) {
    assert.equal(clip.resolve('file:///packs/installed/gojo_infinity_3x/' + file).scale, .65);
  }
  assert.equal(clip.resolve('cc_paper_lily_3x/legendary--sit_crossed.webp').scale, .7);
  assert.equal(clip.resolve('cc_paper_lily_3x/sit_crossed.webp').scale, .86);
  for (const path of [null, 'other/sit.gif', 'gojo_infinity_3x/idle.webp', 'gojo_infinity_3x/other--sit.webp',
    'data:image/gif;base64,AA', 'https://example.com/gojo_infinity_3x/sit.gif']) {
    assert.equal(clip.resolve(path), null);
  }
});
test('do not accumulate scale or reset facing, zoom, or original styles', () => {
  const style = {scale:'', transform:'scaleX(-1)', transformOrigin:'50% 92%', width:'127px'};
  const img = {style};
  const initial = {...style};
  for (let i = 0; i < 3; i++) {
    clip.apply(img, 'hinata_24fps/walk.webp');
    assert.equal(style.scale, '1.36');
    assert.equal(style.transform, initial.transform);
    assert.equal(style.width, initial.width);
    clip.apply(img, 'hinata_24fps/sit.webp');
    assert.equal(style.scale, '0.88');
    clip.apply(img, 'hinata_24fps/idle.webp');
    assert.deepEqual(style, initial);
  }
});
test('preserve foot and window contacts and update visible bounds about their axis', () => {
  for (const contact of [undefined, .58, .06]) {
    const value = clip.resolve('goku/sit.webp', contact);
    const anchor = contact ?? .935;
    const raw = {left:.25, right:.8, top:0, bottom:anchor};
    const out = clip.bounds(raw, value);
    assert.equal(out.bottom, anchor);
    assert.equal(out.top, anchor - anchor * value.scale);
    assert.equal(out.left, .5 - .25 * value.scale);
    assert.equal(out.right, .5 + (.8 - .5) * value.scale);
    assert.equal(raw.top, 0);
    assert.equal(clip.bounds(null, value), null);
  }
});
test('cached measurements survive a change between floor and ledge', async () => {
  const {CompanionInstance} = require('../renderer/js/overlay_app.js');
  const src = 'file:///packs/installed/goku/sit.gif';
  const actor = Object.create(CompanionInstance.prototype);
  const source = {left:.2,right:.8,top:.1,bottom:.9};
  const img = {style:{scale:'',transformOrigin:''},src};
  Object.assign(actor, { spriteImg:img, _boundsBySrc:new Map([[src, Promise.resolve(source)]]),
    physics:{state:'ledge_dangle',surfaceRoute:{phase:'perch',goal:{contact:.6}}}, _syncHeadCrownOffset(){} });
  global.ClipScale = clip;
  try {
    await actor._onSpriteLoaded();
    assert.equal(img.style.transformOrigin, '50% 60%');
    assert.deepEqual(actor.spriteBounds,clip.bounds(source,clip.resolve(src,.6)));
    actor.physics = {state:'sit'};
    await actor._onSpriteLoaded();
    assert.deepEqual(actor.spriteBounds,clip.bounds(source,clip.resolve(src)));
    actor.spriteMirrored = true;
    const visible = actor.getVisibleBounds(0,0,100,100);
    assert.equal(visible.left, Math.round(100*(1-actor.spriteBounds.right)));
    assert.equal(visible.bottom, Math.round(100*actor.spriteBounds.bottom));
    const pending = actor._onSpriteLoaded();
    img.src = 'file:///packs/installed/goku/idle.gif';
    actor._boundsBySrc.set(img.src,Promise.resolve(source));
    await actor._onSpriteLoaded();
    await pending;
    assert.equal(img.style.scale,'');
    assert.equal(actor.spriteBounds,source);
  } finally { delete global.ClipScale; }
});
