// Project drafts are deliberately separate from installed packs, approvals and app settings.
function studioProjects(loom, library) {
  'use strict';
  const refs = new Map(loom.styles.map(r=>[r.id,{...r,...library.plates[r.id]}]));
  const groups = [...refs.values()].sort((a,b)=>Number(!!b.pack)-Number(!!a.pack));
  const list = [...new Set([...groups.filter(r=>r.pack).map(r=>r.id),...library.pending])];
  function create(id,name) {
    const ref=refs.get(id);
    return {
      id,name:ref?.name||name,sheet:ref?.id||'',style:ref?.id||'',notes:'',stage:ref?'style':'wardrobe',
      profile:ref?.profile||'general',multiplier:1,action:'idle',single:!ref,overrides:{},
      clip:ref?.motion||'',versions:[],positions:{}
    };
  }
  function options(p) {
    const {profile,multiplier,action,single,overrides}=p;
    return {profile,multiplier,action:single?action:'',
      overrides:single?(overrides[action]?{[action]:overrides[action]}:{}):overrides};
  }
  function plan(p) {return loom.plan(options(p));}
  const parts=['outfit','hair','build'];
  const valid=n=>Number.isInteger(n)&&n>=1&&n<=10;
  function complete(v) {
    return v?.kind==='Wardrobe study' && parts.every(k=>valid(v.picks?.[k]));
  }
  function importPicks(v,doc) {
    const row=doc?.stage==='wardrobe'&&Array.isArray(doc.concepts)&&doc.concepts.find(c=>c?.sha256===v.sha256);
    if(!row || v.kind!=='Wardrobe study')throw Error('Choose picks saved for this exact wardrobe sheet.');
    // Only copy the selected numbers. The local reviewer decides when to advance.
    const picks={};
    for(const k of parts){
      if(!Object.hasOwn(row.selected||{},k))continue;
      const n=row.selected[k]?.number;
      if(!valid(n)&&!(typeof n==='string'&&/^(0?[1-9]|10)$/.test(n)))throw Error('Choose a number from 01 through 10.');
      picks[k]=Number(n);
    }
    if(!Object.keys(picks).length)throw Error('No wardrobe picks found.');
    v.picks=picks;
    delete v.concept;
  }
  function approveConcept(p) {
    const v=p.versions.find(v=>v.id===p.sheet);
    if(p.stage!=='wardrobe'||!complete(v))throw Error('Choose an outfit, hair and build first.');
    v.concept={id:v.id,sha256:v.sha256,picks:{...v.picks},date:new Date().toISOString()};
    p.stage='structure';
  }
  function concept(v) {
    const c=v?.concept;
    if(complete(v)&&c?.id===v.id&&c.sha256===v.sha256&&parts.every(k=>v.picks[k]===c.picks[k]))return c;
  }
  const describe=picks=>parts.map(k=>k+' '+String(picks[k]).padStart(2,'0')).join(', ');
  function exportDraft(p) {
    const plate=refs.get(p.sheet), style=refs.get(p.style);
    const version=p.versions.find(v=>v.id===p.sheet);
    const subject=p.name+(plate?' · '+plate.label:'');
    const study=['wardrobe','structure'].includes(p.stage);
    const renderRefs=study?[...loom.structureRefs]:style?[style.id]:[];
    const notes=p.stage==='wardrobe'?p.wardrobeNotes||'':p.notes;
    const job=loom.job(options(p),subject,renderRefs,notes);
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
    const technique=study
      ?renderRefs.map(id=>id+' · '+refs.get(id).source).join('\n')
      :style?'Style reference · '+style.source:'';
    let selection='';
    if(p.stage==='structure'&&version?.kind==='Wardrobe study'){
      job.concept=concept(version);
      selection=job.concept?'Use the approved '+describe(job.concept.picks)+' from the wardrobe sheet. Count left to right, 01–05 above and 06–10 below. Combine the picks into one design.':'Select and approve a wardrobe concept first.';
    }
    job.brief=[loom.brief(p.stage,subject,treatment,job),target,selection,technique,notes.trim()].filter(Boolean).join('\n');
    return job;
  }
  return {refs,groups,list,create,options,plan,exportDraft,parts,complete,importPicks,approveConcept,concept,describe};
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
