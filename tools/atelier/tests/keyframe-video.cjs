'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const loom = require('../../../apps/desktop/renderer/js/shell_loom_studio');
const gates = require('../../../apps/desktop/renderer/studio/production');
const {hash} = require('../../../atelier/shellloom/hd24/frames.cjs');
const {keys,review,video,checkPreview,timeline} = require('../keyframe-video.cjs');

const readJSON = file => JSON.parse(fs.readFileSync(file));
const block = (width,height,background) => ({create:{width,height,channels:4,background}});
async function page(mode) {
  const data = Array.from({length:8}, (_,i) => ({
    input:block(6,10,{r:mode === 'duplicate' ? 72 : i*29,g:12,b:20,alpha:mode === 'empty' ? 0 : 1}),
    left:16*(i%4)+(mode === 'clipped' ? 0 : 4),top:16*Math.floor(i/4)+3
  }));
  return sharp(block(64,32,'transparent')).composite(data).png().toBuffer();
}
async function kit(t, action='idle') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'loom-test-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const sheet = await sharp(block(80,50,'#666')).composite([
    {input:block(20,50,'#00FF00'),left:40,top:0}
  ]).png().toBuffer();
  const ref = {id:'four',kind:'Styled turnaround',sha256:hash(sheet)};
  const p = {name:'Test',design:ref,finish:{},versions:[]};
  gates.setup(p);
  const plan = gates.buildPlan(p,ref,loom.plan({action,multiplier:5}),loom);
  fs.mkdirSync(path.join(dir,'Sources'));
  fs.writeFileSync(path.join(dir,'Sources/approved.png'),sheet);
  fs.writeFileSync(path.join(dir,'plan.json'),JSON.stringify(plan));
  return dir;
}

test('a fivefold drawing plan keeps its own exposures alongside the draft clock',async t => {
  const root = await kit(t);
  const study = await keys(root,'idle',{view:'right'});
  const req = readJSON(path.join(study,'request.json'));
  assert.equal(req.exposuresMs.length,120);
  assert.equal(req.exposuresMs.reduce((a,b) => a+b),4000);
  assert.deepEqual(req.crop,[40,0,20,50]);
  assert.deepEqual((await sharp(path.join(study,'view.png')).raw().toBuffer()).slice(0,4),
    Buffer.from([0,255,0,255]));
  fs.writeFileSync(path.join(study,'keys.png'),await page());
  const {reviewSHA256} = await review(study);
  await assert.rejects(video(study),/--approve/);
  const out = await video(study,reviewSHA256);
  const packet = readJSON(path.join(out,'video-request.json'));
  assert.equal(packet.status,'draft');
  assert.deepEqual(packet.keys.map(x => x.frame),[0,12,24,36,48,60,72,84]);
  assert.deepEqual(packet.loopTarget,{file:'key-01.png',ms:4000});
  assert.equal(packet.frames,96);
  for (const [i,k] of packet.keys.entries()) {
    const bytes = fs.readFileSync(path.join(out,k.file));
    assert.equal(hash(bytes),k.sha256);
    assert.equal((await sharp(bytes).raw().toBuffer())[(16*4+4)*4],i*29);
  }
  assert.equal(fs.existsSync(path.join(out,'preview.mp4')),false);
  assert.equal(fs.existsSync(path.join(root,'HD')),false);
  assert.notEqual(out,await video(study,reviewSHA256));
  packet.frames = 95;
  fs.writeFileSync(path.join(out,'video-request.json'),JSON.stringify(packet));
  assert.throws(() => checkPreview(out),/request changed/);
});

test('all eligible profiles retain the authored duration and monotonically ordered keys',() => {
  for (const profile of ['general','adult_stage','male']) {
    const actions = loom.plan({profile}).actions.filter(a => a.ms >= 2000 && a.ms <= 7000);
    assert.ok(actions.length > 0);
    for (const a of actions) {
      const clock = timeline(a);
      assert.equal(Math.round(clock.frames*1000/clock.fps),a.ms);
      assert.equal(clock.keys[0].frame,0);
      assert.ok(clock.keys.every((k,i) => !i || k.frame > clock.keys[i-1].frame));
      assert.equal(clock.keys.at(-1).frame === clock.frames-1,a.once);
    }
  }
});

test('one-shots settle on the last visible frame and short gait actions stay in ShellLoom',async t => {
  assert.equal(timeline({ms:2000,once:true}).frames,48);
  assert.equal(timeline({ms:7000,once:true}).keys.at(-1).frame,167);
  assert.throws(() => timeline({ms:7001}),/Preserve/);
  assert.throws(() => timeline({ms:2111}),/clock/);
  const root = await kit(t,'theme_transform');
  const study = await keys(root,'theme_transform',{view:'front',crop:[1,0,19,50]});
  const {clock} = readJSON(path.join(study,'request.json'));
  assert.equal(clock.loop,false);
  assert.equal(clock.keys.at(-1).frame,143);
  await assert.rejects(keys(await kit(t,'walk'),'walk',{view:'right'}),/regular ShellLoom/);
});

test('review is bound to the source, action and exact key page',async t => {
  const root = await kit(t);
  await assert.rejects(keys(root,'sleep',{view:'back'}),/Select one/);
  await assert.rejects(keys(root,'idle',{view:'front',crop:[0,0,81,10]}),/crop/);
  const study = await keys(root,'idle',{view:'back'});
  const file = path.join(study,'keys.png');
  for (const mode of ['clipped','empty','duplicate']) {
    fs.writeFileSync(file,await page(mode));
    await assert.rejects(review(study),/Empty or clipped|Repeated/);
  }
  fs.writeFileSync(file,await page());
  const {reviewSHA256} = await review(study);
  fs.writeFileSync(file,await sharp(await page()).flop().png().toBuffer());
  await assert.rejects(video(study,reviewSHA256),/Review this exact/);
  const plan = readJSON(path.join(root,'plan.json'));
  plan.actions[0].notes = 'Different acting';
  fs.writeFileSync(path.join(root,'plan.json'),JSON.stringify(plan));
  await assert.rejects(review(study),/inputs changed/);
  fs.writeFileSync(path.join(root,'Sources/approved.png'),await page());
  await assert.rejects(keys(root,'idle',{view:'front'}),/does not match approval/);
});

function setTool(t,name,executable,source) {
  const old = process.env[name];
  t.after(() => { if (old === undefined) delete process.env[name]; else process.env[name] = old; });
  fs.writeFileSync(executable,'#!/usr/bin/env node\n'+source,{mode:0o700});
  process.env[name] = executable;
}

test('the Atelier drawing harness receives both real PNGs in order', {skip:process.platform==='win32'}, async t => {
  const root = await kit(t);
  const fixture = path.join(root,'fixture.png');
  fs.writeFileSync(fixture,await page());
  setTool(t,'GHOSTSHELL_ATELIER_HARNESS',path.join(root,'draw'),
    'require("node:fs").copyFileSync('+JSON.stringify(fixture)+',"output.png")');
  const study = await keys(root,'idle',{view:'three-quarter',provider:'harness'});
  const dir = path.join(study,'jobs',fs.readdirSync(path.join(study,'jobs'))[0]);
  const r = readJSON(path.join(dir,'request.json'));
  assert.equal(r.stage,'motion');
  assert.equal(r.files.length,2);
  assert.deepEqual(fs.readFileSync(path.join(dir,r.files[0])),fs.readFileSync(path.join(study,'view.png')));
  assert.deepEqual(fs.readFileSync(path.join(dir,r.files[1])),fs.readFileSync(path.join(root,'Sources/approved.png')));
  assert.equal((await review(study)).cells.length,8);
});

// Optional local codec test. The standard JS-only CI job has no OpenCV dependency.
test('the configured video adapter runs only on request and decoded timing is checked',
  {skip:process.platform==='win32' || !process.env.PYTHON},async t => {
    const root = await kit(t);
    const study = await keys(root,'idle',{view:'front'});
    fs.writeFileSync(path.join(study,'keys.png'),await page());
    const {reviewSHA256} = await review(study);
    const script = [
      'import cv2, numpy as np, sys',
      'out=cv2.VideoWriter("preview.mp4",cv2.VideoWriter_fourcc(*"mp4v"),24,(64,64))',
      'for i in range(int(sys.argv[1])): out.write(np.full((64,64,3),i,dtype=np.uint8))',
      'out.release()'
    ].join('\n');
    setTool(t,'GHOSTSHELL_ATELIER_VIDEO_HARNESS',path.join(root,'generate'),
      'const r=require("node:fs").readFileSync(process.argv[2]);'+
      'require("node:child_process").execFileSync(process.env.PYTHON,["-c",'+JSON.stringify(script)+',String(JSON.parse(r).frames)])');
    const out = await video(study,reviewSHA256,true);
    const report = readJSON(path.join(out,'preview-check.json'));
    assert.deepEqual(report,checkPreview(out));
    assert.equal(report.frames,96);
    assert.equal(report.status,'needs-playback-review');
    const wrong = await video(study,reviewSHA256);
    require('node:child_process').execFileSync(process.env.PYTHON,['-c',script,'95'],{cwd:wrong});
    assert.throws(() => checkPreview(wrong),/frame count/);
    fs.writeFileSync(path.join(wrong,'key-03.png'),'changed');
    assert.throws(() => checkPreview(wrong),/Reference changed/);
  });
