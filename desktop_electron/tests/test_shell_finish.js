'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {finishCels, encodeGif} = require('../shell_finish');

const side = 40;
const at = (x, y) => 4*(y*side+x);
const center = at(16,18);
function drawing(value, shift=0, alpha=255) {
  const bytes = Buffer.alloc(side*side*4);
  for (let y=6; y<38; y++) for (let x=9; x<28; x++) {
    const p = at(x+shift,y);
    bytes.fill(value,p,p+3);
    bytes[p+3] = alpha;
  }
  return bytes;
}
function processCels(input, overrides={}) {
  return finishCels({key:'idle', anchor:'ground', count:input.length, ...overrides}, input, side);
}

test('fix a flash at the seam without feedback, input mutation or a new alpha edge', () => {
  const frames = [122,100,106,106,100].map(v=>drawing(v));
  const snapshot = frames.map(f=>Buffer.from(f));
  const out = processCels(frames).frames;
  assert.deepEqual(frames,snapshot);
  assert(out[0][center] < 115 && out[0][center] >= 100);
  assert.deepEqual(processCels(frames.toReversed()).frames,out.toReversed());
  assert.deepEqual(processCels([...frames.slice(1),frames[0]]).frames,[...out.slice(1),out[0]]);
  for (let i=0; i<frames.length; i++) {
    assert.equal(out[i][at(9,18)],frames[i][at(9,18)]);
    for (let j=3;j<out[i].length;j+=4) assert.equal(out[i][j],frames[i][j]);
  }
});

test('preserve fades, endpoints, highlights, blinks, moving lines and thin or translucent ink', () => {
  const ramp = [75,83,90,105,137].map(v=>drawing(v));
  assert.deepEqual(processCels(ramp,{once:true}).frames,ramp);
  const held = [80,90,90,100,108].map(v=>drawing(v));
  assert.deepEqual(processCels(held).frames.slice(1,3),held.slice(1,3));
  for (const f of [drawing(250),drawing(10),drawing(125,0,197)]) {
    const input = [drawing(105),f,drawing(105)];
    assert.deepEqual(processCels(input,{once:true}).frames,input);
  }
  const input = [drawing(120),drawing(110),drawing(120)];
  input[1][center+4] = 10;
  assert.equal(processCels(input).frames[1][center],110);
  input[0][center+3]=0;
  assert.equal(processCels(input).frames[1][center+1],110);
  assert.deepEqual(processCels(input.slice(0,2)).frames,input.slice(0,2));
});

test('correct an isolated hue change without neutralizing a real color transition', () => {
  const input = [drawing(110),drawing(110),drawing(110)];
  input[1][center]=124;
  input[1][center+2]=96;
  const out=processCels(input,{once:true}).frames;
  assert(out[1][center] < 120 && out[1][center+2] > 100);
  assert.equal(out[1][center+1],110);
  input[2][center]=138;
  input[2][center+2]=82;
  assert.deepEqual(processCels(input,{once:true}).frames,input);
});

test('alternating brightness and color settle without exchanging the two flashes', () => {
  for (const key of ['idle','walk']) {
    const input = Array.from({length:10},(_,i)=>drawing(i%2 ? 75 : 65));
    for (const [i,f] of input.entries()) f[center+2] = i%2 ? 65 : 75;
    const {frames} = processCels(input,{key});
    for (const frame of frames) {
      assert.equal(frame[center],70);
      assert.equal(frame[center+2],70);
    }
  }
});

test('move only an entire planted outlier, preserving margins and all authored placements', () => {
  const input = [0,0,1,0,0].map(x=>drawing(100,x));
  const out = processCels(input);
  assert.deepEqual(out.post.shifts,[0,0,-1,0,0]);
  assert.deepEqual(out.frames[2],input[0]);
  for (const opts of [{key:'run'},{key:'walk'},{key:'jump'},{anchor:'float'},{once:true},
    {contacts:[]},{offsets:[]},{sequence:[]}]) {
    const r=processCels(input,opts);
    assert(!r.post.shifts.some(Boolean));
    assert.deepEqual(r.frames,input);
  }
  const waving = input.map(f=>Buffer.from(f));
  input[0].copy(waving[2],at(0,29),at(0,29));
  assert(!processCels(waving).post.shifts.some(Boolean));
  input[2][at(0,10)+3]=5;
  assert(!processCels(input).post.shifts.some(Boolean));
  const travel = [-2,-1,0,1,2].map(x=>drawing(100,x));
  assert(!processCels(travel).post.shifts.some(Boolean));
  const sway = [0,1,2,1,0].map(x=>drawing(100,x));
  assert(!processCels(sway).post.shifts.some(Boolean));
});

test('one palette keeps black opaque, clears moving ink and respects holds and loop mode', async () => {
  const frames = [drawing(0),drawing(0),drawing(148,2)];
  const delays = [40,130,50];
  for (const once of [true,false]) {
    const gif = encodeGif(frames,side,delays,once);
    const image = sharp(gif,{animated:true});
    const meta = await image.metadata();
    assert.equal(meta.pages,frames.length);
    assert.deepEqual(meta.delay,delays);
    assert.equal(meta.loop,Number(once));
    const pixels = await image.ensureAlpha().raw().toBuffer();
    const stride=side*side*4;
    assert.equal(pixels[center],0);
    assert.equal(pixels[center+3],255);
    assert.deepEqual(pixels.subarray(0,stride),pixels.subarray(stride,2*stride));
    assert.equal(pixels[2*stride+at(9,18)+3],0);
    assert.equal(pixels[2*stride+center],148);
  }
});
