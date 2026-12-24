'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {readPackMotion} = require('../pack_clips');
const {resolvePackClip} = require('../renderer/js/data');
const {ShimejiPhysicsEngine: Engine} = require('../renderer/js/physics/shimeji_engine');

const ids = 'idle walk run climb jump fall landing sit ledge_sit ledge_dangle ceiling climb_ceiling ceiling_drop crawl'.split(' ');
const clips = Object.fromEntries(ids.map(k => [k, k + '.gif']));
const spec = {
  overheadGrip: true, durations: {walk: 1000, ceiling_drop: 417},
  poses: {idle: ['stand','stand'], walk: ['walk','walk'], run: ['run','run']},
  bridges: [{from:'walk', to:'stand', file:'brake.gif', webp:'brake.webp', ms:200, phases:[
    {source:'walk', at:500, file:'other.gif', webp:'other.webp', ms:200},
    {source:'run', at:500, file:'other.gif', ms:200},
    {source:'walk', at:1001, file:'other.gif', ms:200},
    {source:'walk', at:250, file:'absent.gif', ms:200}
  ]}, {from:'stand', to:'run', file:'other.gif', ms:100}]
};
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shell-grip-'));
let motion;
try {
  for (const k of ['brake.gif','brake.webp','other.gif']) fs.writeFileSync(path.join(dir,k),'');
  motion = readPackMotion(dir, {motion:spec,checksums:{'brake.webp':'declared'}}, clips);
  assert.equal(motion.bridges['walk>stand'].phases.length, 1);
  assert(!readPackMotion(dir, {motion:spec}, {idle:clips.idle,ceiling:clips.ceiling}).overheadGrip);
} finally { fs.rmSync(dir, {recursive:true, force:true}); }
const shell = {id:'test_grip_shimeji',assetDir:'test_grip',isModularPack:true,capabilities:{clips,motion}};
function make() {
  const p = new Engine({shell, width:100, height:100, x:540, windowWidth:1500, windowHeight:1200,
    paceFactor:1, speedJitter:1, initialCountdown:60000, archetype:{}});
  p.isExternallyDriven = true;
  return p;
}
const clip = p => resolvePackClip(shell,p.state,p);
function step(p,n,hz) {
  for (let i=0; i<n; ++i) { p.tick(1/hz); clip(p); }
}
for (const hz of [12,24,60,120]) {
  let p = make();
  p.activeMonitorWorkArea = {x:0,y:36,width:1500,height:1164};
  p.ceilingY = 56;
  p.triggerAction('hang_ceiling');
  assert.equal(p.y + p.height*29/512, 36);
  const x = p.x;
  step(p,2*hz,hz);
  assert.equal(p.x,x);
  assert.equal(p.y + p.height*29/512,36);
  assert.equal(clip(p),'ceiling.gif');
  p.triggerAction('ceiling_crawl_left');
  step(p,hz,hz);
  assert.equal(clip(p),'climb_ceiling.gif');
  assert(Math.abs(x-p.x-100*156/804)<1e-5);
  p.triggerAction('ceiling_crawl_right');
  step(p,hz,hz);
  assert(Math.abs(p.x-x)<1e-5);
  p.x=p.rightWallX;
  step(p,2,hz);
  assert(!p.isFacingRight && p.x<p.rightWallX && p.state==='crawl');
  p.triggerAction('ceiling_drop');
  assert.equal(clip(p),'ceiling_drop.gif');
  step(p,hz,hz);
  assert.notEqual(clip(p),'ceiling_drop.gif');
  p=make();
  p.setState('crawl');
  step(p,hz,hz);
  assert.equal(p.x,x);
  step(p,hz*4,hz);
  const turn=p.x;
  assert.equal(clip(p),'ceiling.gif');
  step(p,hz*3,hz);
  assert(Math.abs(p.x-x)>0 && Math.abs(p.x-x)<Math.abs(turn-x));
  step(p,hz*2,hz);
  assert.notEqual(p.state,'crawl');
  p=make();
  p.triggerAction('dangle_legs');
  step(p,hz*2,hz);
  assert.equal(clip(p),'ledge_sit.gif');
  for (const [y,expected,anchor] of [[212,'ledge_sit.gif',76],[65,'ceiling.gif',6]]) {
    p=make();
    const w={hwnd:12,x:325,y,width:568,height:445,isForeground:true,zIndex:0};
    p.setDesktopWindows([w]);
    p.triggerAction('ledge_sit');
    step(p,3*hz,hz);
    assert.equal(clip(p),expected);
    assert.equal(p.y+anchor,y);
    p.setDesktopWindows([{...w,y:y+4}]);
    assert.equal(p.y+anchor,y+4);
    p.setDesktopWindows([]);
    assert(!p.surfaceRoute);
  }
}
const p=make();
p.displayPackClip(clips.walk);
p._playback.advance(490);
assert.equal(p.displayPackClip(clips.run),'other.gif');
p._playback.advance(210);
assert.equal(p.displayPackClip(clips.run),'other.gif');
p._playback.advance(90);
assert.equal(p.displayPackClip(clips.run),'run.gif');
p.displayPackClip(clips.walk);
p._playback.advance(980);
assert.equal(p.displayPackClip(clips.idle),'brake.webp');
p.setQaHoldMode(true);
assert.equal(p.displayPackClip(clips.run),'run.gif');

// Rim and high-title-bar drops use the pointer as well as the palm position.
function dropAt(p, x, y) {
  p.startDrag(x,y);
  p.dragTo(x,y);
  p.endDrag();
}
const desktop=make();
desktop.activeMonitorWorkArea={x:0,y:33,width:1500,height:1167};
desktop.ceilingY=53;
dropAt(desktop,650,36);
assert.equal(clip(desktop),'ceiling.gif');
step(desktop,60,24);
assert.equal(clip(desktop),'climb_ceiling.gif');
const panel={hwnd:45,x:450,y:54,width:640,height:410,zIndex:0,isForeground:true};
desktop.setDesktopWindows([panel]);
dropAt(desktop,700,54);
assert.equal(desktop.surfaceRoute?.goal?.hang,true);
assert.equal(clip(desktop),'ceiling.gif');
desktop.setDesktopWindows([{...panel,x:317,y:360}]);
assert.equal(clip(desktop),'ledge_sit.gif');
assert.equal(desktop.x+desktop.width/2,567);
assert.equal(desktop.y+desktop.height*.76,360);
desktop.setDesktopWindows([]);
assert(!desktop.surfaceRoute);
const disabled=make();
disabled.ceilingWalkEnabled=false;
dropAt(disabled,650,20);
assert.notEqual(disabled.state,'crawl');
const fast=make();
fast.startDrag(660,550);
fast.dragTo(500,20);
fast.dragHistory[0].t-=35;
fast.endDrag();
assert.notEqual(fast.state,'crawl');

// A lower foreground window leaves the dangling boots visible with 17%
// clearance. Raising the same window over the contact point must release.
const seat=make();
const sill={...panel,y:240,zIndex:1,isForeground:false};
const front={...panel,hwnd:88,y:257,zIndex:0};
seat.setDesktopWindows([sill]);
dropAt(seat,700,240);
seat.setDesktopWindows([front,sill]);
assert.equal(seat.surfaceRoute?.id,sill.hwnd);
seat.setDesktopWindows([{...front,y:232},sill]);
assert(!seat.surfaceRoute);
