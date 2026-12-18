'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const loom=require('../renderer/js/shell_loom_studio');
const prod=require('../renderer/studio/production');
const {readPackClips,readPackMotion,readPackManifest}=require('../pack_clips');
const hash=data=>createHash('sha256').update(data).digest('hex');
const ref={id:'draft',sha256:hash('drawing'),kind:'Styled turnaround'};
const plan=loom.plan({action:'walk'});
const walk=plan.actions[0];
function project(){
  const p={name:'Sprout',design:{...ref}};
  prod.setup(p);p.metadata.author='Test';
  return p;
}
function report(a=walk){
  const {count}=prod.hdAction(a);
  return {key:a.key,order:a.n,once:a.once,frames:count,ms:a.ms,gifMs:10*Math.round(a.ms/10),
    sha256:hash(a.key+'webp'),gifSha256:hash(a.key+'gif'),signature:hash(a.key),margin:14,gifMargin:7,
    distinct:count,gifDistinct:count,motion:{issues:[]},
    art:{approved:ref.sha256,mirrored:a.flip,frames:Array.from({length:count},(_,i)=>({
      ms:Math.round((i+1)*a.ms/count)-Math.round(i*a.ms/count),
      ...Object.fromEntries(['ink','gif','webp'].map(k=>[k,hash(a.key+k+i)]))
    }))}};
}
test('wardrobe studies, two-view studies and unrelated files cannot unlock the HD build',()=>{
  const p=project();
  for(const r of [{...ref,kind:'Wardrobe study'},{...ref,kind:'Two-view study'},{...ref,kind:'Installed frame'},{...ref,sha256:hash('another')}]){
    assert.throws(()=>prod.buildPlan(p,r,plan,loom),/Approve/);
  }
  const hd=prod.buildPlan(p,ref,plan,loom);
  assert.equal(hd.pipeline,'ShellLoom');
  assert.equal(hd.fps,24);
  assert.equal(hd.actions[0].count,24);
  assert.equal(hd.actions[0].ms,1000);
  assert.throws(()=>prod.buildPlan(p,ref,loom.plan({multiplier:5}),loom),/short delays/);
  const overrides={run:4,flip:4,fall_front:4};
  const full=prod.buildPlan(p,ref,loom.plan({multiplier:5,overrides}),loom);
  assert.equal(full.actions.length,114);
  assert.equal(full.actions[0].count,120);
  for(const a of full.actions){
    assert(a.ms<=Math.round(a.count*1000/24)&&a.ms>=20*a.count);
    assert.equal(a.sheets.reduce((s,f)=>s+f.count,0),a.count);
  }
});
test('automatic checks catch missing, repeated, clipped and out-of-time frames',()=>{
  for(const breakIt of [
    r=>r.art.mirrored=false,r=>r.gifDistinct--,r=>r.art.frames.pop(),r=>r.margin=0,
    r=>r.art.frames[0].ms++,r=>r.art.frames[2].ink=r.art.frames[1].ink,
    r=>r.motion.issues.push({index:2}),r=>r.art.approved=hash('outdated'),r=>r.frames--,
    r=>r.signature='',r=>r.gifMs++,r=>r.once=true
  ]){
    const row=report();breakIt(row);
    assert.throws(()=>prod.inspectRecord(walk,ref,row));
  }
  assert.throws(()=>prod.inspectRecord(walk,ref,report(),'stabilized'));
  const candidate={...report(),finish:'stabilized',comparison:{gif:{flags:['color']},webp:{flags:[]}}};
  assert.throws(()=>prod.inspectRecord(walk,ref,candidate,'stabilized'));
});
test('reviewer observations are checked against the expected travel and loop',()=>{
  for(const marks of ['L1 L13','L1 R1','L2 R1','R1 L12 R20','L0 R7','L1 R25','L1']){
    assert(prod.gaitError(walk,marks,'left',24));
  }
  assert(prod.gaitError(walk,'L1 R13','right',24));
  assert.equal(prod.gaitError(walk,'R1 L7 R13 L19','left',24),'');
  assert.equal(prod.gaitError({key:'idle'},'','',96),'');
});
test('steady idle review requires the current pass, valid color samples and both decoded comparisons',()=>{
  const idle=loom.plan({action:'idle'}).actions[0];
  const row={...report(idle),finish:'steady',post:{version:prod.steadyVersion,lossless:true,
    chroma:{samples:8000,before:2,after:1}},comparison:{gif:{flags:[]},webp:{flags:[]}}};
  const check=r=>prod.inspectRecord(idle,ref,r,'steady');
  assert.equal(check(row).finish,'steady');
  for(const change of [
    r=>r.post.version='old',r=>r.post.lossless=false,r=>r.post.chroma.samples=0,
    r=>r.post.chroma.after=3,r=>delete r.post.chroma.before,
    r=>r.comparison.gif.flags.push('seam increased'),r=>r.comparison.webp.flags.push('chroma increased')
  ]){
    const broken=structuredClone(row);
    change(broken);
    assert.throws(()=>check(broken));
  }
});
test('sequence names are unique and can only reference actions in this export',()=>{
  assert.deepEqual(prod.sequences('Stroll = walk, walk',plan.actions),[{name:'Stroll',steps:['walk','walk']}]);
  for(const s of ['Stroll','Missing = fly','A = walk\nA = walk',' = walk','Bad = walk,']){
    assert.throws(()=>prod.sequences(s,plan.actions));
  }
});
test('approved package round trips through the desktop reader and rejects stale edits',async t=>{
  // Only the review records are simulated here. The real HD renderer has separate media tests.
  const p=project(), store=new Map();
  const actions=[loom.plan({action:'idle'}).actions[0],walk];
  const spec={profile:'general',actions};
  p.metadata.sequences='Morning = idle, walk, idle';
  for(const a of actions){
    const row=report(a),bytes=JSON.stringify(row);
    p.takes[a.key]={...prod.inspectRecord(a,ref,row),report:hash(bytes)};
    store.set(hash(bytes),new Blob([bytes]));
    store.set(row.sha256,new Blob([a.key+'webp']));
    store.set(row.gifSha256,new Blob([a.key+'gif']));
    p.signoffs[a.key]={signature:row.signature,contacts:'L1 R13',heading:'left'};
  }
  const state=()=>prod.status(p,ref,spec);
  assert(state().ready);
  await assert.rejects(prod.bind(p,ref,spec,store),/Review/);
  p.graduation={identity:state().identity,date:new Date().toISOString()};
  assert(state().graduated);
  assert(!prod.status(p,ref,plan).graduated);
  const zip=await prod.bind(p,ref,spec,store);
  const file=fs.mkdtempSync(path.join(os.tmpdir(),'atelier-test-'));
  t.after(()=>fs.rmSync(file,{recursive:true,force:true}));
  const target=path.join(file,'test.zip');
  fs.writeFileSync(target,Buffer.from(await zip.arrayBuffer()));
  execFileSync('unzip',['-q',target,'-d',file]);
  const root=path.join(file,'pack');
  const manifest=readPackManifest(root);
  assert.deepEqual(readPackClips(root),{idle:'idle.gif',walk:'walk.gif'});
  const motion=readPackMotion(root,manifest,readPackClips(root));
  assert.equal(motion.durations['walk.gif'],1000);
  assert.equal(motion.alternates['idle.gif'],'idle.webp');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(file,'sequences.json')))[0].steps,['idle','walk','idle']);
  p.finish.walk='stabilized';
  assert.equal(state().done,1);assert(!state().graduated);
  p.finish.walk='original';
  store.set(p.takes.walk.sha256,new Blob(['tampered']));
  await assert.rejects(prod.bind(p,ref,spec,store),/changed/);
  p.metadata.bio='changed';assert(!state().graduated);
  p.signoffs.walk.heading='right';assert(!state().ready);
});
