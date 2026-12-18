// The same gates are used by the action inspector, final review and package writer.
const AtelierProduction = (() => {
  'use strict';
  const steadyVersion='steady-idle-2';
  const keyedVersion='steady-idle-3';
  const poisedVersion='steady-idle-4';
  const poisedBeats=count=>Array.from({length:24},(_,i)=>Math.round(i*count/24));
  const validPoise=(beats,count)=>Array.isArray(beats)&&beats.length===24&&beats[0]===0&&
    beats.every((b,i)=>Number.isInteger(b)&&(beats[i+1]??count)-b>=3);
  const idleBeats=count=>[0,12,22,33,46,59,71,83].map(t=>Math.round(t*count/96));
  const digest = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
    b=>b.toString(16).padStart(2,'0')).join('');
  const safeKey = s => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(s);
  const hash = s => typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
  function metadata(p){
    return {slug:p.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,64),
      name:p.name,author:'',license:'Custom / Local BYO',bio:'',sequences:'',...p.metadata};
  }
  function setup(p) {
    p.metadata=metadata(p);
    p.takes||={};
    p.signoffs||={};
    p.finish||={};
    p.notesByAction||={};
  }
  // HD24 is a production minimum, separate from the user's base drawing plan.
  function hdAction(a) {
    let count=a.count;
    while(a.ms>Math.round(count*1000/24))count++;
    return {...a,count};
  }
  function canApprove(r){return !!r && ['Turnaround','Styled turnaround'].includes(r.kind)&&hash(r.sha256);}
  function locked(p,r){return canApprove(r)&&p.design?.sha256===r.sha256&&p.design?.id===r.id;}
  function buildPlan(p,r,plan,loom){
    if(!locked(p,r))throw Error('Approve the exact turnaround first.');
    const actions=plan.actions.map(a=>{
      const hd=hdAction(a);
      if(hd.count*20>hd.ms)throw Error('Review short delays for '+a.key+' before building.');
      return {...hd,sheets:loom.sheets(a.key,hd.count,p.finish[a.key]),finish:p.finish[a.key]||'original',
        ...(p.finish[a.key]==='steady'?{finishVersion:steadyVersion}:{}),
        ...(p.finish[a.key]==='poised'?{finishVersion:poisedVersion,beats:poisedBeats(hd.count)}:{}),
        ...(p.finish[a.key]==='keyed'?{finishVersion:keyedVersion,beats:idleBeats(hd.count)}:{}),
        notes:p.notesByAction[a.key]||''};
    });
    return {format:'ghostshell/atelier-hd24-1',pipeline:'ShellLoom',name:p.metadata.name,slug:p.metadata.slug,
      approved:r.sha256,fps:24,profile:plan.profile,actions};
  }
  function sequences(raw,actions) {
    const allowed=new Set(actions.map(a=>a.key));
    const rows=[];
    for(const line of raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){
      const match=/^([^=]{1,60})=(.+)$/.exec(line);
      if(!match)throw Error('Use one sequence per line, such as Morning = idle, walk, idle.');
      const name=match[1].trim();
      if(!name||rows.some(r=>r.name===name))throw Error('Each sequence needs a unique name.');
      const steps=match[2].split(',').map(s=>s.trim());
      if(steps.length>128)throw Error('Keep a sequence to 128 steps.');
      for(const key of steps)if(!allowed.has(key))throw Error('Outside this export — '+(key||'empty step'));
      rows.push({name,steps});
    }
    return rows;
  }
  function packMotion(durations,idleVariants) {
    return idleVariants?.length ? {durations,idleVariants} : {durations};
  }
  function metadataError(p,plan){
    const m=p.metadata;
    if(!m.name.trim()||m.name.length>120)return 'Add a shell name.';
    if(!safeKey(m.slug))return 'Choose a lowercase ID with letters, numbers, dashes or underscores.';
    if(!m.author.trim()||m.author.length>120)return 'Credit the creator.';
    if(!m.license.trim()||m.license.length>64)return 'Add the license or local use terms.';
    if(m.bio.length>2000)return 'Shorten the description.';
    if(m.idleVariants!==undefined){
      const variants=m.idleVariants;
      const loops=new Set(plan.actions.filter(a=>!a.once).map(a=>a.key));
      if(!Array.isArray(variants)||variants.length>16||new Set(variants).size!==variants.length||
          variants.some(k=>k==='idle'||!loops.has('idle')||!loops.has(k)))
        return 'Choose distinct looping idle variants from this action plan.';
    }
    try{sequences(m.sequences,plan.actions);}catch(err){return err.message;}
    return '';
  }
  function inspectRecord(a,r,row,finish='original') {
    const frames=row.art?.frames;
    if(!canApprove(r)||row.art?.approved!==r.sha256)throw Error('Turnaround fingerprint differs.');
    if(row.key!==a.key||row.order!==a.n||row.once!==a.once||row.art.mirrored!==a.flip)
      throw Error('Action, loop or facing differs from the chart.');
    if(row.frames!==hdAction(a).count||row.ms!==a.ms||row.gifMs!==10*Math.round(a.ms/10))
      throw Error('Duration or drawing count differs from the ShellLoom plan.');
    if(!hash(row.sha256)||!hash(row.gifSha256)||!hash(row.signature))throw Error('Missing build hashes.');
    if(row.margin<12||row.gifMargin<5||!Number.isFinite(row.margin+row.gifMargin))
      throw Error('Artwork touches the safety margin.');
    if(!Array.isArray(frames)||frames.length!==row.frames||row.distinct!==row.frames||row.gifDistinct!==row.frames)
      throw Error('Missing or repeated drawings.');
    for(const field of ['ink','webp','gif']){
      const hashes=frames.map(f=>f[field]);
      if(!hashes.every(hash)||new Set(hashes).size!==frames.length)throw Error('Missing or repeated '+field+' frame.');
    }
    let elapsed=0;
    for(const [i,f] of frames.entries()){
      elapsed+=f.ms;
      if(!Number.isInteger(f.ms)||f.ms<20||elapsed!==Math.round((i+1)*a.ms/frames.length))throw Error('Exposure chart mismatch.');
    }
    if(!Array.isArray(row.motion?.issues)||row.motion.issues.length)throw Error('Resolve the motion flags before import.');
    if((row.finish||'original')!==finish)throw Error('The selected finish differs from this take.');
    if(finish==='keyed'||finish==='poised'){
      const keys=row.art.keys, trace=row.continuity?.trace;
      const count=finish==='poised'?24:8;
      const beats=count===24?row.art.beats:idleBeats(row.frames);
      if(count===24&&(!validPoise(beats,row.frames)||a.beats?.some((t,i)=>t!==beats[i])))
        throw Error('Check the 24 pose timings.');
      if(a.key!=='idle'||row.sourceCount!==count||row.inbetweens!==row.frames-count||
          !Array.isArray(keys)||keys.length!==count||!keys.every((k,i)=>hash(k.source)&&hash(k.ink)&&k.index===i)||
          new Set(keys.map(k=>k.ink)).size!==count||!Array.isArray(trace)||trace.length!==row.frames||
          !Array.isArray(row.continuity.flags)||row.continuity.flags.length||
          !frames.every((f,i)=>f.key===beats.findLastIndex(t=>t<=i)&&f.next===(f.key+1)%count&&
            Number.isFinite(f.t)&&f.t<1&&(i===beats[f.key]?f.t===0:f.t>frames[i-1].t)))
        throw Error('Check the '+count+' source poses, exposure map and cyclic motion report.');
    }
    if(finish==='steady'||finish==='keyed'||finish==='poised'){
      const noise=row.post?.chroma;
      if(a.key!=='idle'||row.post?.version!==(finish==='poised'?poisedVersion:finish==='keyed'?keyedVersion:steadyVersion)||!row.post.lossless||
          !(noise?.samples>0)||!Number.isFinite(noise.before+noise.after)||noise.after>noise.before)
        throw Error('Expected a checked standing idle with stable color.');
    }
    if(['steady','stabilized'].includes(finish)&&(!row.comparison||!['webp','gif'].every(ext=>row.comparison[ext]?.flags?.length===0)))
      throw Error('This finish needs another pass. Compare the original and stabilized versions.');
    return {key:a.key,sha256:row.sha256,gifSha256:row.gifSha256,approved:r.sha256,frames:row.frames,ms:a.ms,
      signature:row.signature,once:row.once,flip:a.flip,finish,margin:row.margin,gifMargin:row.gifMargin};
  }
  function matches(p,r,a){
    const t=p.takes[a.key];
    return locked(p,r)&&t?.approved===r.sha256&&t.frames===hdAction(a).count&&t.ms===a.ms&&
      t.flip===a.flip&&t.once===a.once&&t.finish===(p.finish[a.key]||'original');
  }
  function contactError(raw,count) {
    const beats=raw.toUpperCase().trim().split(/[\s,]+/);
    if(beats.length<2||beats.length%2)return 'Mark an even number of left and right contacts.';
    let leg='',n=0;
    for(const b of beats){
      const match=/^([LR])(\d+)$/.exec(b);
      if(!match||match[1]===leg||Number(match[2])<=n||Number(match[2])>count)
        return 'Alternate L and R at increasing frame numbers inside the clip.';
      leg=match[1];n=Number(match[2]);
    }
    return '';
  }
  const stride=a=>['walk','run'].includes(a.key);
  function gaitError(a,contacts,heading,frames) {
    if(!stride(a))return '';
    const error=contactError(contacts||'',frames);
    if(error)return error;
    if(!heading)return 'Record the direction you see in the original playback.';
    return heading===(a.flip?'left':'right')?'':'Direction mismatch. Check the original and the whole-cycle mirror.';
  }
  const reviewed=(p,r,a)=>matches(p,r,a)&&p.signoffs[a.key]?.signature===p.takes[a.key].signature&&
    !gaitError(a,p.signoffs[a.key].contacts,p.signoffs[a.key].heading,p.takes[a.key].frames);
  function status(p,r,plan) {
    const passed=plan.actions.filter(a=>matches(p,r,a));
    const done=passed.filter(a=>reviewed(p,r,a));
    const issue=metadataError(p,plan);
    const ready=!issue&&locked(p,r)&&done.length===plan.actions.length;
    const identity=ready?JSON.stringify([p.design,p.metadata,plan.profile,...done.map(a=>[p.takes[a.key],p.signoffs[a.key]])]):null;
    return {passed:passed.length,done:done.length,total:plan.actions.length,issue,ready,identity,
      graduated:ready&&identity===p.graduation?.identity};
  }
  async function accept(p,r,a,files,store){
    if(!locked(p,r))throw Error('Approve a turnaround before importing motion.');
    const takeFiles=[a.key+'.json',a.key+'.gif',a.key+'.webp'].map(name=>{
      const matches=files.filter(f=>f.name===name);
      if(matches.length>1)throw Error('Select only one copy of '+name+'.');
      return matches[0];
    });
    if(takeFiles.some(f=>!f))throw Error('Select the check JSON, WebP and GIF for '+a.key+'.');
    const [report,gif,webp]=takeFiles;
    if(report.size>4e6||gif.size>128e6||webp.size>128e6)throw Error('Take is too large.');
    const row=JSON.parse(await report.text());
    const take=inspectRecord(a,r,row,p.finish[a.key]);
    for(const [file,key] of [[gif,take.gifSha256],[webp,take.sha256]]){
      const bytes=await file.arrayBuffer();
      if(await digest(bytes)!==key)throw Error('Changed file — '+file.name);
      const bitmap=await createImageBitmap(file);
      const side=file===gif?256:512;
      const ok=bitmap.width===side&&bitmap.height===side;
      bitmap.close();
      if(!ok)throw Error('Unexpected image dimensions for '+file.name);
      await store.put(key,file);
    }
    take.report=await digest(await report.arrayBuffer());
    await store.put(take.report,report);
    return take;
  }
  // ZIP method 0. GIF and WebP are already compressed. Append original blobs
  // without assembling a second, full-sized archive in memory.
  const table=Uint32Array.from({length:256},(_,i)=>{
    for(let b=0;b<8;b++)i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  function header(size,entries) {
    const buf=new DataView(new ArrayBuffer(size));
    for(const [off,num,len] of entries)buf[len===4?'setUint32':'setUint16'](off,num,true);
    return buf.buffer;
  }
  async function archive(items){
    const data=[],directory=[];
    let offset=0,centralSize=0;
    for(const [path,blob,expected] of items){
      const bytes=await blob.arrayBuffer();
      if(expected&&await digest(bytes)!==expected)throw Error('Reimport '+path+'. Its local file changed.');
      let crc=-1;
      for(const v of new Uint8Array(bytes))crc=(crc>>>8)^table[(crc^v)&255];
      const name=new TextEncoder().encode(path);
      const common=[[4,20],[6,2048],[12,33],[14,~crc,4],[18,blob.size,4],[22,blob.size,4],[26,name.length]];
      data.push(header(30,[[0,0x04034b50,4],...common]),name,blob);
      directory.push(header(46,[[0,0x02014b50,4],[4,20],...common.map(([i,v,n])=>[i+2,v,n]),[42,offset,4]]),name);
      offset+=30+name.length+blob.size;
      centralSize+=46+name.length;
      if(offset+centralSize>0xffffffff)throw Error('Archive exceeds the 4 GB ZIP limit.');
    }
    const end=header(22,[[0,0x06054b50,4],[8,items.length],[10,items.length],[12,centralSize,4],[16,offset,4]]);
    return new Blob([...data,...directory,end],{type:'application/zip'});
  }
  async function bind(p,r,plan,store) {
    if(!status(p,r,plan).graduated)throw Error('Finish Shell Review first.');
    const {sequences:raw,idleVariants,...meta}=p.metadata;
    const clips={},checksums={},durations={},items=[],seen=new Set();
    const patch=plan.actions.length===1;
    const add=(file,value)=>items.push([file,new Blob([JSON.stringify(value,null,2)+'\n'])]);
    for(const action of plan.actions) {
      const {key}=action;
      if(!safeKey(key))throw Error('Invalid action key.');
      const t=p.takes[key];
      clips[key]=key+'.gif';durations[key]=t.ms;
      for(const [ext,sha] of [['gif',t.gifSha256],['webp',t.sha256],['json',t.report]]){
        const file=key+'.'+ext;
        const blob=await store.get(sha);
        if(!blob)throw Error('Reimport '+file+' before packaging.');
        if(ext!=='json')checksums[file]=sha;
        else {
          const row=JSON.parse(await blob.text());
          const verified=inspectRecord(action,r,row,t.finish);
          for(const field of ['signature','sha256','gifSha256'])if(t[field]!==verified[field])throw Error('Recheck '+key+'.');
          for(const f of row.art.frames)for(const kind of ['ink','gif','webp']){
            const id=kind+f[kind];
            if(seen.has(id))throw Error('Repeated '+kind+' drawing across actions at '+key+'.');
            seen.add(id);
          }
        }
        items.push([(ext==='json'?'review/':patch?'action/':'pack/')+file,blob,sha]);
      }
    }
    const manifest={schema_version:1,pack:'local_atelier',...meta,sprites:clips,motion:packMotion(durations,idleVariants),checksums,
      generation:{animation_pipeline:'ShellLoom',profile:plan.profile}};
    if(!patch&&!clips.idle)throw Error('A full pack needs idle.');
    add(patch?'action-update.json':'pack/manifest.json',manifest);
    add('sequences.json',sequences(raw,plan.actions));
    add('review/approval.json',{design:p.design,date:p.graduation.date,profile:plan.profile,
      actions:plan.actions.map(a=>({key:a.key,...p.signoffs[a.key]}))});
    return archive(items);
  }
  return {steadyVersion,keyedVersion,poisedVersion,validPoise,poisedBeats,idleBeats,setup,hdAction,canApprove,locked,buildPlan,sequences,metadataError,inspectRecord,matches,
    contactError,gaitError,stride,reviewed,status,accept,bind,archive,packMotion};
})();
if(typeof module!=='undefined')module.exports=AtelierProduction;
