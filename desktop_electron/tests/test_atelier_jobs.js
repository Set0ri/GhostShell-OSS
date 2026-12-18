'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const io=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {makeJobs,toolEnvironment}=require('../atelier_jobs');
const {installer}=require('../atelier_install');
const gen=require('../renderer/studio/generation');
const loom=require('../renderer/js/shell_loom_studio');
const prod=require('../renderer/studio/production');
const model=require('../renderer/studio/projects')(loom,{plates:{},pending:[]});
const roster=require('../renderer/js/shell_roster');
const {readPackClips,readPackMotion,readPackManifest}=require('../pack_clips');
const hash=data=>createHash('sha256').update(data).digest('hex');
async function temp(t){
  const root=await io.mkdtemp(path.join(os.tmpdir(),'atelier-jobs-'));
  t.after(()=>io.rm(root,{recursive:true,force:true}));
  return root;
}
test('desktop capability needs the native bridge, mobile uses an explicit image endpoint',()=>{
  const api=()=>{};
  assert(gen.desktop('GhostShell Electron/35',api));
  assert(!gen.desktop('Electron/35 Android',api));
  assert(!gen.desktop('Electron/35',null));
  assert(!gen.desktop('Mozilla/5.0 iPad',api));
  for(const url of ['file:///private','http://local.test','https://a:b@host','https://api.test/path?token=s'])
    assert.throws(()=>gen.endpoint(url));
  assert.equal(gen.endpoint('http://localhost:4511/image'),'http://localhost:4511/image');
  assert.equal(gen.endpoint('https://example.org/edits'),'https://example.org/edits');
});
test('requests honor structure and motion approvals and HD page counts',()=>{
  const p=model.create('new','Sprout');
  prod.setup(p);
  const study={id:'two',kind:'Two-view study',sha256:hash('two')};
  p.versions.push(study);p.sheet='two';p.style='R26';
  assert.throws(()=>gen.request(p,study,model,prod,loom,'style'),/Approve/);
  p.structure=study;
  assert.equal(gen.request(p,study,model,prod,loom,'style').subject,'two');
  const ref={id:'four',kind:'Styled turnaround',sha256:hash('four')};
  assert.throws(()=>gen.request(p,ref,model,prod,loom,'motion'),/Approve/);
  p.design=ref;p.multiplier=5;p.sheet=ref.id;
  const req=gen.request(p,ref,model,prod,loom,'motion');
  assert.equal(req.pages.length,5);
  assert.match(req.pages[4].brief,/97–120 of 120/);
  assert.equal(req.pages[4].name,'idle-05.png');
  assert.deepEqual(req.styles,[]);
});
test('desktop harness uses files, passes fixed argv, rejects missing or unsafe output and supports cancel',
  {skip:process.platform==='win32'},async t=>{
  const root=await temp(t);
  const tool=path.join(root,'test provider');
  await io.writeFile(tool,`#!${process.execPath}
    const fs=require('fs');
    const req=JSON.parse(fs.readFileSync('request.json'));
    if(req.prompt==='slow')setTimeout(()=>{},10000);
    else if(req.prompt==='link')fs.symlinkSync('request.json','output.png');
    else if(req.prompt!=='omit')fs.writeFileSync('output.png',Buffer.from('89504e470d0a1a0a','hex'));
    fs.writeFileSync('args.json',JSON.stringify(process.argv.slice(2)));
  `,{mode:0o700});
  await io.writeFile(path.join(root,'atelier-tools.json'),JSON.stringify({GHOSTSHELL_ATELIER_HARNESS:tool,GHOSTSHELL_ATELIER_CODEX:tool,PATH:'override'}));
  const env=toolEnvironment(root,{PATH:process.env.PATH});
  assert.equal(env.PATH,process.env.PATH);
  const jobs=makeJobs({root,env});
  const msg={op:'generate',id:'active',stage:'structure',provider:'harness',prompt:'details $(not-a-command)',refs:[]};
  const result=await jobs.handle(msg);
  assert.equal(result.image.length,8);
  const directory=(await io.readdir(root)).find(k=>k.startsWith('generate-'));
  assert.deepEqual(JSON.parse(await io.readFile(path.join(root,directory,'args.json'))),['request.json']);
  await assert.rejects(jobs.handle({...msg,provider:'bad'}),/Configure/);
  await assert.rejects(jobs.handle({...msg,thread:'--last',provider:'codex'}),/UUID/);
  await assert.rejects(jobs.handle({...msg,prompt:'link'}),/output.png/);
  await assert.rejects(jobs.handle({...msg,prompt:'omit'}),/output.png/);
  const slow=jobs.handle({...msg,prompt:'slow'});
  await new Promise(resolve=>setTimeout(resolve,100));
  await jobs.handle({op:'cancel',id:'active'});
  await assert.rejects(slow,/stopped|abort/i);
});
// Test fixtures simulate media bytes and signed review progress only inside a temporary registry.
function fixture(){
  const p=model.create('fixture','Sprout'),rows=[];
  // This fixture models the original whole-drawing export for every action.
  p.finish={walk:'original',run:'original'};
  prod.setup(p);
  const ref={id:'r',kind:'Turnaround',sha256:hash('approved')};
  p.design=ref;p.single=false;p.metadata.author='Local test';
  p.metadata.sequences='Morning = idle, walk';
  const plan=model.plan(p);
  for(const invalid of [['missing'],['idle'],['alternate_idle','alternate_idle'],'alternate_idle']){
    p.metadata.idleVariants=invalid;
    assert.match(prod.metadataError(p,plan),/idle variants/);
  }
  p.metadata.idleVariants=['alternate_idle'];
  for(const a of plan.actions){
    const {key,ms,n,once,flip}=a;
    const gif=Buffer.from('GIF89a'+key),webp=Buffer.from('RIFF....WEBP'+key);
    const {count}=prod.hdAction(a);
    const report={key,order:n,ms,gifMs:Math.round(ms/10)*10,once,frames:count,margin:14,gifMargin:8,
      distinct:count,gifDistinct:count,sha256:hash(webp),gifSha256:hash(gif),signature:hash(key),motion:{issues:[]},
      art:{approved:ref.sha256,mirrored:flip,frames:Array.from({length:count},(_,i)=>({
        ms:Math.round((i+1)*ms/count)-Math.round(i*ms/count),
        ink:hash(key+'-a-'+i),webp:hash(key+'-b-'+i),gif:hash(key+'-c-'+i)
      }))}};
    const bytes=Buffer.from(JSON.stringify(report));
    p.takes[key]={...prod.inspectRecord(a,ref,report),report:hash(bytes)};
    p.signoffs[key]={signature:report.signature,contacts:'L1 R3',heading:flip?'left':'right'};
    rows.push({op:'install-action',key,report:bytes,webp,gif});
  }
  p.graduation={identity:prod.status(p,ref,plan).identity,date:'test'};
  return {msg:{op:'install-start',project:p,reference:ref,starter:true},rows};
}
test('incomplete or corrupt packs remain hidden, full edition installs once and registers as a local starter',async t=>{
  const root=await temp(t);
  const {msg,rows}=fixture(), pack=installer(root,()=>false);
  await assert.rejects(pack.handle({...msg,project:{...msg.project,single:true}}),/full edition/);
  await assert.rejects(pack.handle({...msg,project:{...msg.project,graduation:null}}),/final review/);
  const initial=await pack.handle(msg);
  await assert.rejects(pack.handle({...initial,...rows[0],gif:Buffer.from('bad')}),/changed/);
  await assert.rejects(pack.handle({...initial,op:'install-finish'}),/Missing/);
  assert((await io.readdir(root)).every(k=>k.startsWith('.')));
  await pack.handle({...initial,op:'install-cancel'});
  const token=await pack.handle(msg);
  for(const row of rows)await pack.handle({...token,...row});
  const result=await pack.handle({...token,op:'install-finish'});
  const dir=path.join(root,result.slug);
  const m=readPackManifest(dir),clips=readPackClips(dir,m),motion=readPackMotion(dir,m,clips);
  assert.equal(Object.keys(clips).length,114);
  assert.equal(Object.keys(motion.alternates).length,114);
  assert.deepEqual(motion.idleVariants,['idle.gif','alternate_idle.gif']);
  assert.equal(JSON.parse(await io.readFile(path.join(dir,'sequences.json')))[0].name,'Morning');
  const starter=JSON.parse(await io.readFile(path.join(dir,'.atelier-starter.json')));
  const shell={id:'sprout_shimeji',packSource:'installed',capabilities:{clips,motion,atelierStarter:starter.profile}};
  assert(roster.releaseMember(shell));
  delete clips.walk;
  assert(!roster.releaseMember(shell));
  await assert.rejects(installer(root,slug=>slug==='sprout').handle(msg),/preserved/);
});
