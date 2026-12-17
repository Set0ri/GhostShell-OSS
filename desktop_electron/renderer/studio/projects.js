// Project drafts are deliberately separate from installed packs, approvals and app settings.
function studioProjects(loom, library) {
  'use strict';
  const refs = new Map(loom.styles.map(r=>[r.id,{...r,...library.plates[r.id]}]));
  const groups = [...refs.values()].sort((a,b)=>Number(!!b.pack)-Number(!!a.pack));
  const list = [...new Set([...groups.filter(r=>r.pack).map(r=>r.id),...library.pending])];
  function create(id,name) {
    const ref=refs.get(id);
    return {
      id,name:ref?.name||name,sheet:ref?.id||'',style:ref?.id||'',notes:'',stage:ref?'style':'structure',
      profile:ref?.profile||'general',multiplier:1,action:'idle',single:false,overrides:{},
      clip:ref?.motion||'',versions:[],positions:{}
    };
  }
  function options(p) {
    const {profile,multiplier,action,single,overrides}=p;
    return {profile,multiplier,action:single?action:'',
      overrides:single?(overrides[action]?{[action]:overrides[action]}:{}):overrides};
  }
  function plan(p) {return loom.plan(options(p));}
  function exportDraft(p) {
    const plate=refs.get(p.sheet), style=refs.get(p.style);
    const version=p.versions.find(v=>v.id===p.sheet);
    const subject=p.name+(plate?' · '+plate.label:'');
    const job=loom.job(options(p),subject,style?[style.id]:[],p.notes);
    job.project=p.id;
    if(p.parent)job.parent=p.parent;
    job.actionSheets=p.versions.filter(v=>v.kind==='Action sheet'&&(!p.single||v.action===p.action));
    job.shellId=refs.get(p.id)?.pack||null;
    job.stage=p.stage;
    job.reference=version?{...version}:plate?{id:plate.id,kind:plate.kind,source:plate.source,sha256:plate.sha256}:null;
    job.style=style?{id:style.id,technique:style.group,label:style.label,source:style.source}:null;
    job.overrides=options(p).overrides;
    const treatment=style?[style.id,style.group,style.label,style.cue].join(' · '):'';
    const file=version?.name||plate?.source;
    const target=file?'Subject reference · '+file:'';
    const technique=p.stage!=='structure'&&style?'Style reference · '+style.source:'';
    job.brief=[loom.brief(p.stage,subject,treatment,job),target,technique,p.notes.trim()].filter(Boolean).join('\n');
    return job;
  }
  return {refs,groups,list,create,options,plan,exportDraft};
}
if(typeof module!=='undefined')module.exports=studioProjects;

// Keep user art out of localStorage and out of portable JSON exports.
function studioImages() {
  const urls=new Map();
  let connection;
  async function access(mode,task) {
    connection ||= new Promise((resolve,reject)=>{
      const req=indexedDB.open('ghostshell-studio',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('drawings');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(req.result);
    });
    const db=await connection;
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('drawings',mode);
      const req=task(tx.objectStore('drawings'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  return {
    put:(key,blob)=>access('readwrite',s=>s.put(blob,key)),
    get:key=>access('readonly',s=>s.get(key)),
    async save(file,kind) {
      if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>32*1024*1024)
        throw Error('Choose a PNG, JPEG or WebP up to 32 MB.');
      const bitmap=await createImageBitmap(file);
      bitmap.close();
      const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
      const sha256=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
      const id=crypto.randomUUID();
      await access('readwrite',s=>s.put(file,id));
      urls.set(id,URL.createObjectURL(file));
      return {id,kind,name:file.name,sha256,added:new Date().toISOString()};
    },
    async url(id) {
      if(!urls.has(id)){
        const blob=await access('readonly',s=>s.get(id));
        if(!blob)return '';
        if(!urls.has(id))urls.set(id,URL.createObjectURL(blob));
      }
      return urls.get(id);
    },
    clear(){urls.forEach(url=>URL.revokeObjectURL(url));urls.clear();}
  };
}
