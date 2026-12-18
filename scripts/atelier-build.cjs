#!/usr/bin/env node
// Build in a fresh folder. Neither the source workspace nor an installed
// pack is ever used as an HD24 output directory.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const loom=require('../atelier/shellloom/hd24/loom.cjs');
const {track,inspect,hash,digest,register}=require('../atelier/shellloom/hd24/frames.cjs');
const delivery=require('../atelier/shellloom/hd24/delivery.cjs');
const {proof}=require('../atelier/shellloom/hd24/proof.cjs');
const planner=require('../desktop_electron/renderer/js/shell_loom_studio.js');
const gates=require('../desktop_electron/renderer/studio/production.js');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');

async function stabilize(dir,a,sources,row,out,preview){
  const sharp=require('sharp');
  const {finish,evaluate,compare,regressions}=require('../atelier/shellloom/hd24/finish.cjs');
  const frames=[];
  const items=loom.order(dir,a,sources);
  const workingSize=delivery.workingSize(a,items);
  const positions=register(a,items,workingSize);
  for(const [i,{file,cell}] of items.entries()){
    const {source}=row.art.frames[i];
    const {width,height,left,top,right,bottom}=positions[i];
    assert.equal(cell.sha256,source);
    if(a.finish==='steady')continue;
    const bytes=fs.readFileSync(file);
    assert.equal(hash(bytes),source);
    const image=sharp(bytes).resize(width,height,{fit:'fill'});
    if(a.flip)image.flop();
    frames.push(await image.extend({left,top,right,bottom,background:'#00000000'}).ensureAlpha().raw().toBuffer());
  }
  const result=a.finish==='steady'
    ?await require('../atelier/shellloom/hd24/steady.cjs').steady(a,items,preview,workingSize)
    :await finish(a,frames,track(a),track(a,10));
  const baseline=row.signature;
  if(a.outputSize){
    Object.assign(result,await delivery.encode(a,i=>result.frames[i]));
    result.post.workingSize=workingSize;
  }
  row.comparison={};
  for(const ext of ['webp','gif']){
    const file=a.key+'.'+ext;
    const original=fs.readFileSync(path.join(dir,'pack',file));
    const key=ext==='gif'?'gifSha256':'sha256';
    assert.equal(hash(original),row[key]);
    const delay=track(a,ext==='gif'?10:1);
    let stats,flags;
    if(a.outputSize){
      const small=bytes=>sharp(bytes,{animated:true,limitInputPixels:a.outputSize**2*a.count})
        .resize(144).ensureAlpha().raw().toBuffer();
      stats=compare(await small(original),await small(result[ext]),a);
      flags=regressions(stats);
    }else{
      ({stats,flags}=await evaluate(a,original,result,ext,delay));
    }
    // A shared palette can lower noise yet make the loop seam more visible.
    // Try the original HD24 encoder on the finished master. Keep every gate.
    if(!a.outputSize&&ext==='gif'&&flags.length){
      const gif=await sharp(result.webp,{animated:true}).resize(256).gif({
        delay,loop:Number(a.once),colours:128,effort:1,keepDuplicateFrames:true,dither:.18
      }).toBuffer();
      const alternate={...result,gif,post:{...result.post,gifSource:'hd24'}};
      const test=await evaluate(a,original,alternate,ext,delay);
      if(!test.flags.length){
        result.gif=alternate.gif;
        result.post=alternate.post;
        stats=test.stats;
        flags=test.flags;
      }
    }
    row.comparison[ext]={original:row[key],stats,flags};
    const checked=a.outputSize?(ext==='webp'?result.master:result.fallback):await inspect(result[ext],a,ext);
    row[key]=checked.sha256;
    row[ext==='gif'?'gifMargin':'margin']=checked.margin;
    if(ext==='webp')row.minArea=checked.minArea;
    row.art.frames.forEach((f,i)=>{f[ext]=checked.hashes[i];});
    fs.writeFileSync(path.join(out,file),result[ext]);
  }
  const {png,motion}=await proof(result.webp,a);
  fs.writeFileSync(path.join(out,a.key+'.png'),png);
  row.art.frames.forEach((frame,i)=>{
    frame.registration=(result.positions||positions)[i];
    frame.registration.left+=result.post.shifts[i];
    frame.registration.right-=result.post.shifts[i];
  });
  Object.assign(row,{finish:a.finish,post:result.post,motion,proofSha256:hash(png)});
  row.signature=hash(JSON.stringify([baseline,row.post,row.sha256,row.gifSha256]));
}

async function build(work){
  assert(work,'Usage: node scripts/atelier-build.cjs WORK_FOLDER');
  const root=fs.realpathSync(work);
  const plan=read(path.join(root,'plan.json'));
  assert.equal(plan.format,'ghostshell/atelier-hd24-1','Save the build plan in ShellLoom first.');
  assert(process.env.LHD,'Set LHD to the Yor HD extractor directory.');
  const chart=planner.plan({profile:plan.profile}).actions;
  assert(plan.actions.length>0&&plan.actions.length<=chart.length);
  const files=['Sources/approved.png'];
  for(const a of plan.actions){
    a.outputSize??=delivery.side;
    assert.equal(a.outputSize,delivery.side,'ShellLoom requires 1440 px output.');
    const base=chart.find(b=>b.key===a.key);
    assert(base&&['original','stabilized','steady','keyed','poised','stride'].includes(a.finish));
    if(a.finish==='poised'){
      assert.equal(a.finishVersion,gates.poisedVersion);
      assert(gates.validPoise(a.beats,a.count),'Plan 24 ordered keys separated by at least three ticks.');
    }
    if(a.finish==='keyed'){
      assert.equal(a.finishVersion,gates.keyedVersion);
      assert.deepEqual(a.beats,gates.idleBeats(a.count));
    }
    if(a.finish==='steady' && a.finishVersion)assert.equal(a.finishVersion,gates.steadyVersion,'Refresh the steady idle plan.');
    assert([1,2,3,4,5].some(n=>gates.hdAction({...base,count:base.base*n}).count===a.count),'Invalid drawing budget.');
    for(const k of ['n','ms','once','flip'])assert.equal(a[k],base[k],a.key+' '+k);
    assert.deepEqual(a.sheets,planner.sheets(a.key,a.count,a.finish));
    for(const {sheet} of a.sheets)files.push('HD/Sources/'+sheet+'.png','HD/Sources/'+sheet+'.txt');
  }
  loom.validate(root,plan);
  for(const file of files)assert(fs.statSync(path.join(root,file),{throwIfNoEntry:false})?.isFile(),'Missing '+file);
  const dir=fs.mkdtempSync(path.join(root,'render-'));
  console.log('Working in',dir);
  // Each keyed renderer owns its own exposure chart and QA directory.
  const keyed=plan.actions.filter(a=>['keyed','poised','stride'].includes(a.finish));
  const mixed=keyed.length>0&&plan.actions.length>1;
  const ordinary=mixed?{...plan,actions:plan.actions.filter(a=>!keyed.includes(a))}:plan;
  const keyDir=a=>mixed?path.join(dir,'keyed-'+a.key):dir;
  write(path.join(dir,'plan.json'),ordinary);
  if(mixed)write(path.join(dir,'requested-plan.json'),plan);
  for(const file of files){
    const owner=keyed.find(a=>a.sheets.some(s=>file.startsWith('HD/Sources/'+s.sheet+'.')));
    const destinations=mixed&&file==='Sources/approved.png'?[dir,...keyed.map(keyDir)]:
      [owner?keyDir(owner):dir];
    for(const folder of destinations){
      const dest=path.join(folder,file);
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.copyFileSync(path.join(root,file),dest);
    }
  }
  for(const a of keyed){
    const keyPlan=mixed?{...plan,actions:[a]}:plan;
    if(mixed)write(path.join(keyDir(a),'plan.json'),keyPlan);
    const renderer=a.finish==='stride'?require('../atelier/shellloom/hd24/walk.cjs'):require('../atelier/shellloom/hd24/keyed-render.cjs');
    await renderer.render(keyDir(a),keyPlan);
    if(!mixed)return dir;
  }
  const folder=(name)=>{const p=path.join(dir,name);fs.mkdirSync(p);return p;};
  const ready=folder('takes');
  for(const a of keyed)for(const ext of ['webp','gif','json']){
    const file=a.key+'.'+ext;
    fs.copyFileSync(path.join(keyDir(a),'takes',file),path.join(ready,file));
  }
  if(!ordinary.actions.length)return dir;
  const checked=await loom.run(dir);
  assert(checked.complete,'Missing sheets. See HD/QA/checked.json.');
  const {sources}=read(path.join(dir,'HD/QA/source.json'));
  const review=folder('needs-review');
  const ref={kind:'Turnaround',sha256:plan.approved};
  let failures=0;
  for(const a of ordinary.actions){
    const row=read(path.join(dir,'check',a.key+'.json'));
    try{
      if(a.finish==='stabilized'||a.finish==='steady'){
        await stabilize(dir,a,sources,row,review);
      }else{
        for(const ext of ['webp','gif']){
          const file=a.key+'.'+ext;
          const src=path.join(dir,'pack',file);
          assert.equal(digest(src),ext==='gif'?row.gifSha256:row.sha256);
          fs.copyFileSync(src,path.join(review,file));
        }
      }
      write(path.join(review,a.key+'.json'),row);
      gates.inspectRecord(a,ref,row,a.finish);
      for(const ext of ['webp','gif','json']){
        const file=a.key+'.'+ext;
        fs.renameSync(path.join(review,file),path.join(ready,file));
      }
    }catch(err){
      failures++;
      console.error(a.key,err.message);
    }
  }
  console.log('Import checked GIF, WebP and JSON files from',ready);
  assert(!failures,failures+' action(s) need review. Original renders remain in pack/ and check/.');
  return dir;
}
if(require.main===module)build(process.argv[2]).catch(err=>{console.error(err.message);process.exitCode=1;});
module.exports={build,stabilize};
