'use strict';
const AtelierBinder = (() => {
  const {digest,safeKey} = typeof module === 'undefined' ? AtelierDesign : require('../design/turnaround');
  const {inspectRecord,walkLock} = typeof module === 'undefined' ? AtelierLoom : require('../shellloom/gates');
  const {sequences,status} = typeof module === 'undefined' ? AtelierReview : require('../review/approval');
  function packMotion(durations,idleVariants) {
    return idleVariants?.length ? {durations,idleVariants} : {durations};
  }
  // ZIP method 0. GIF and WebP are already compressed. Append original blobs
  // without assembling a second, full-sized archive in memory.
  const table=Uint32Array.from({length:256},(_,i)=>{
    for(let b=0;b<8;b++)i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  function header(size,entries) {
    const buf=new DataView(new ArrayBuffer(size));
    for(const [off,num,len] of entries){
      if(len===8)buf.setBigUint64(off,BigInt(num),true);
      else buf[len===4?'setUint32':'setUint16'](off,num,true);
    }
    return buf.buffer;
  }
  // A full 1440 px edition can exceed 4 GiB even with individually small
  // clips. Keep ordinary kits as ZIP32 and widen only overflowing offsets.
  const zip32=0xffffffff;
  function archiveEnd(count,size,start){
    const entries=Math.min(count,0xffff),parts=[];
    if(count>=0xffff||size>=zip32||start>=zip32){
      parts.push(header(56,[[0,0x06064b50,4],[4,44,8],[12,45],[14,45],
        [24,count,8],[32,count,8],[40,size,8],[48,start,8]]),
        header(20,[[0,0x07064b50,4],[8,start+size,8],[16,1,4]]));
    }
    parts.push(header(22,[[0,0x06054b50,4],[8,entries],[10,entries],
      [12,Math.min(size,zip32),4],[16,Math.min(start,zip32),4]]));
    return parts;
  }
  async function archive(items,report=()=>{},signal){
    const data=[],directory=[];
    let offset=0,centralSize=0;
    for(const [index,[path,blob,expected]] of items.entries()){
      signal?.throwIfAborted();
      report('Packing '+path,index,items.length);
      if(blob.size>=zip32)throw Error('Individual file exceeds the ZIP entry limit.');
      const bytes=await blob.arrayBuffer();
      if(expected&&await digest(bytes)!==expected)throw Error('Reimport '+path+'. Its local file changed.');
      const view=new Uint8Array(bytes),chunk=2**21;
      let crc=-1;
      for(let start=0;start<view.length;start+=chunk){
        if(start)await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)));
        signal?.throwIfAborted();
        const end=Math.min(start+chunk,view.length);
        for(let i=start;i<end;i++)crc=(crc>>>8)^table[(crc^view[i])&255];
      }
      const name=new TextEncoder().encode(path);
      const wide=offset>=zip32,version=wide?45:20;
      const common=[[4,version],[6,2048],[12,33],[14,~crc,4],[18,blob.size,4],[22,blob.size,4],[26,name.length]];
      data.push(header(30,[[0,0x04034b50,4],...common]),name,blob);
      directory.push(header(46,[[0,0x02014b50,4],[4,version],...common.map(([i,v,n])=>[i+2,v,n]),
        [30,wide?12:0],[42,Math.min(offset,zip32),4]]),name);
      if(wide)directory.push(header(12,[[0,1],[2,8],[4,offset,8]]));
      offset+=30+name.length+blob.size;
      centralSize+=46+name.length+(wide?12:0);
    }
    return new Blob([...data,...directory,...archiveEnd(items.length,centralSize,offset)],{type:'application/zip'});
  }
  async function bind(p,r,plan,store,report=()=>{},signal) {
    if(!status(p,r,plan).graduated)throw Error('Finish Shell Review first.');
    const {sequences:raw,idleVariants,...meta}=p.metadata;
    const clips={},checksums={},durations={},items=[],seen=new Set();
    const patch=plan.actions.length===1;
    const add=(file,value)=>items.push([file,new Blob([JSON.stringify(value,null,2)+'\n'])]);
    for(const [i,action] of plan.actions.entries()) {
      const {key}=action;
      signal?.throwIfAborted();
      report('Checking '+key,i,plan.actions.length);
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
          const verified=inspectRecord({...action,walkKeys:walkLock(p,key)},r,row,t.finish);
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
    const manifest={schema_version:1,pack:'local_atelier',...meta,sprites:clips,motion:packMotion(durations,patch?undefined:idleVariants),checksums,
      generation:{animation_pipeline:'ShellLoom',profile:plan.profile}};
    if(!patch&&!clips.idle)throw Error('A full pack needs idle.');
    add(patch?'action-update.json':'pack/manifest.json',manifest);
    add('sequences.json',patch?[]:sequences(raw,plan.actions));
    add('review/approval.json',{design:p.design,date:p.graduation.date,profile:plan.profile,
      actions:plan.actions.map(a=>({key:a.key,...p.signoffs[a.key]}))});
    return archive(items,report,signal);
  }
  return {bind,archive,archiveEnd,packMotion};
})();
if (typeof module !== 'undefined') module.exports = AtelierBinder;
