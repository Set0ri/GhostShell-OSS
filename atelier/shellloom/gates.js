'use strict';
const AtelierLoom = (() => {
  const {digest,hash,locked,canApprove} = typeof module === 'undefined' ? AtelierDesign : require('../design/turnaround');
  const steadyVersion='steady-idle-2';
  const keyedVersion='steady-idle-3';
  const poisedVersion='steady-idle-4';
  const walkVersion='walk-keys-1';
  const outputSize=1440;
  const maxClipBytes=512*1024*1024;
  const cycles={
    walk:{version:walkVersion,ms:1000,counts:[24,32,40],phases:['Contact','Down','Passing','Up']},
    run:{version:'run-keys-1',ms:667,counts:[16,24,32],phases:['Contact','Load','Drive','Flight']}
  };
  // Each run half-cycle has three planted keys and a flight key. Never
  // translate an airborne drawing back onto the baseline to pass review.
  function runFloor(index,t,floor,ground,size){
    const tolerance=Math.round(2*size/512);
    if(!Number.isInteger(floor)||floor<0||floor>ground+tolerance)return false;
    if(t||index%2)return true;
    return index%8===6?floor<ground-tolerance:Math.abs(floor-ground)<=tolerance;
  }
  // One cycle has two equal steps. Source cells are in reading order on
  // separate sheets. Exposure indices are chronological and zero-based.
  function walkBeats(count,action='walk'){
    if(!cycles[action]?.counts?.includes(count))throw Error('Invalid HD cycle budget for '+action+'.');
    const gap=count/8;
    return Array.from({length:8},(_,i)=>[i*gap,i*gap+Math.floor((gap+i%2)/2)]).flat();
  }
  function walkExposure(count,index,action='walk'){
    const beats=walkBeats(count,action);
    const key=beats.findLastIndex(b=>b<=index), next=(key+1)%beats.length;
    return {key,next,t:+((index-beats[key])/((beats[key+1]??count)-beats[key])).toFixed(6)};
  }
  const poisedBeats=count=>Array.from({length:24},(_,i)=>Math.round(i*count/24));
  const validPoise=(beats,count)=>Array.isArray(beats)&&beats.length===24&&beats[0]===0&&
    beats.every((b,i)=>Number.isInteger(b)&&(beats[i+1]??count)-b>=3);
  const idleBeats=count=>[0,12,22,33,46,59,71,83].map(t=>Math.round(t*count/96));
  // The v1 plan and report call the per-action key digest "walkKeys".
  // Keep the wire format stable, but never share locks between actions.
  function walkLock(p,action='walk'){
    const lock=p[action+'Lock'];
    return lock && hash(lock.sha256) && lock.approved===p.design?.sha256 ? lock.sha256 : null;
  }
  function sheetFor(p,a,name){
    return p.versions.findLast(v=>{
      if(v.kind!=='Action sheet'||v.approved!==p.design.sha256||v.action!==a.key||v.name!==name)return false;
      if(a.finish!=='stride')return !v.budget||v.budget===a.count;
      if(name===a.key+'-keys.png')return !a.walkKeys||v.sha256===a.walkKeys;
      return !!a.walkKeys&&v.walkKeys===a.walkKeys;
    });
  }
  // HD24 is a production minimum, separate from the user's base drawing plan.
  function hdAction(a) {
    let count=a.count;
    while(a.ms>Math.round(count*1000/24))count++;
    return {...a,count};
  }
  function buildPlan(p,r,plan,loom){
    if(!locked(p,r))throw Error('Approve the exact turnaround first.');
    const actions=plan.actions.map(a=>{
      const hd=hdAction(a);
      if(hd.count*20>hd.ms)throw Error('Review short delays for '+a.key+' before building.');
      const sheets=loom.sheets(a.key,hd.count,p.finish[a.key]);
      const directions=loom.poseDirections(p,{key:a.key,sheets});
      return {...hd,outputSize,sheets,...(directions.length?{directions}:{}),finish:p.finish[a.key]||'original',
        ...(p.finish[a.key]==='stride'?{finishVersion:cycles[a.key].version,beats:walkBeats(hd.count,a.key),walkKeys:walkLock(p,a.key)}:{}),
        ...(p.finish[a.key]==='steady'?{finishVersion:steadyVersion}:{}),
        ...(p.finish[a.key]==='poised'?{finishVersion:poisedVersion,beats:poisedBeats(hd.count)}:{}),
        ...(p.finish[a.key]==='keyed'?{finishVersion:keyedVersion,beats:idleBeats(hd.count)}:{}),
        notes:p.notesByAction[a.key]||''};
    });
    return {format:'ghostshell/atelier-hd24-1',pipeline:'ShellLoom',name:p.metadata.name,slug:p.metadata.slug,
      approved:r.sha256,fps:24,profile:plan.profile,actions};
  }
  function inspectRecord(a,r,row,finish='original') {
    const frames=row.art?.frames;
    if((row.outputSize!==undefined&&row.outputSize!==outputSize)||(a.outputSize&&a.outputSize!==row.outputSize))
      throw Error('The rendered resolution differs from the 1440 px plan.');
    if(!canApprove(r)||row.art?.approved!==r.sha256)throw Error('Turnaround fingerprint differs.');
    if(row.key!==a.key||row.order!==a.n||row.once!==a.once||row.art.mirrored!==a.flip)
      throw Error('Action, loop or facing differs from the chart.');
    if(row.frames!==hdAction(a).count||row.ms!==a.ms||row.gifMs!==10*Math.round(a.ms/10))
      throw Error('Duration or drawing count differs from the ShellLoom plan.');
    if(!hash(row.sha256)||!hash(row.gifSha256)||!hash(row.signature))throw Error('Missing build hashes.');
    if(row.margin<(row.outputSize?33:12)||row.gifMargin<(row.outputSize?28:5)||!Number.isFinite(row.margin+row.gifMargin))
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
    if(finish==='stride'){
      const {sheets,drawings}=row.art;
      const beats=walkBeats(row.frames,a.key);
      const size=row.art.workingSize??512,ratio=size/512;
      if(a.ms!==cycles[a.key].ms||row.post?.version!==cycles[a.key].version||!row.post.lossless||
          !Number.isInteger(size)||size<512||size>outputSize||
          !Number.isInteger(row.art.ground)||row.art.ground<12*ratio||row.art.ground>=500*ratio||
          row.sourceCount!==16||row.inbetweens!==row.frames-16||
          sheets?.length!==2||!sheets.every((s,i)=>s.sheet===a.key+['-keys','-breakdowns'][i]&&hash(s.source)&&hash(s.prompt))||
          !hash(row.art.walkKeys)||sheets[0].source!==row.art.walkKeys||
          (Object.hasOwn(a,'walkKeys')&&a.walkKeys!==row.art.walkKeys)||
          drawings?.length!==16||!drawings.every((d,i)=>d.sheet===sheets[i%2].sheet&&d.index===Math.floor(i/2)&&
            d.at===beats[i]&&hash(d.source)&&hash(d.ink)&&d.ink===frames[d.at].ink)||
          new Set(drawings.map(d=>d.source)).size!==16||
          !frames.every((f,i)=>{
            const {key,next,t}=walkExposure(row.frames,i,a.key);
            return f.key===key&&f.next===next&&f.t===t&&(row.outputSize?f.outputInk:f.ink)===f.webp&&
              (a.key==='run'?f.dy===0&&runFloor(key,t,f.floor,row.art.ground,size):
                Number.isInteger(f.floor)&&Math.abs(f.floor-row.art.ground)<=Math.round(2*ratio))&&
              Number.isInteger(f.dy)&&Math.abs(f.dy)<=(t?Math.round(12*ratio):0);
          }))throw Error('Check the locked '+a.key+' sheet, foot positions, eight breakdowns and lossless step order.');
    }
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
      signature:row.signature,once:row.once,flip:a.flip,finish,margin:row.margin,gifMargin:row.gifMargin,outputSize:row.outputSize,
      ...(finish==='stride'?{walkKeys:row.art.walkKeys}:{})};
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
  function gaitError(a,contacts,heading,frames,finish=a.finish) {
    if(!stride(a))return '';
    const error=contactError(contacts||'',frames);
    if(error)return error;
    if(finish==='stride'){
      const hits=contacts.trim().split(/[\s,]+/).map(mark=>Number(mark.slice(1)));
      if(hits.length!==2||hits[0]!==1||hits[1]!==frames/2+1)
        return 'The two landings differ from the key sheet. Check the first pose and the opposite step.';
    }
    if(!heading)return 'Record the direction you see in the original playback.';
    return heading===(a.flip?'left':'right')?'':'Direction mismatch. Check the original and the whole-cycle mirror.';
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
    if(report.size>4e6||gif.size>maxClipBytes||webp.size>maxClipBytes)throw Error('Take is too large.');
    const row=JSON.parse(await report.text());
    const take=inspectRecord(a,r,row,p.finish[a.key]);
    if(take.finish==='stride'&&take.walkKeys!==walkLock(p,a.key))throw Error('Review the matching '+a.key+' keys before import.');
    for(const [file,key] of [[gif,take.gifSha256],[webp,take.sha256]]){
      const bytes=await file.arrayBuffer();
      if(await digest(bytes)!==key)throw Error('Changed file — '+file.name);
      const bitmap=await createImageBitmap(file);
      const side=take.outputSize||(file===gif?256:512);
      const ok=bitmap.width===side&&bitmap.height===side;
      bitmap.close();
      if(!ok)throw Error('Unexpected image dimensions for '+file.name);
      await store.put(key,file);
    }
    take.report=await digest(await report.arrayBuffer());
    await store.put(take.report,report);
    return take;
  }
  return {cycles,runFloor,walkVersion,walkBeats,walkExposure,walkLock,sheetFor,steadyVersion,keyedVersion,poisedVersion,validPoise,poisedBeats,idleBeats,hdAction,buildPlan,inspectRecord,outputSize,maxClipBytes,contactError,gaitError,stride,accept};
})();
if (typeof module !== 'undefined') module.exports = AtelierLoom;
