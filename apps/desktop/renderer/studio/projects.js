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
      finish:{walk:'stride',run:'stride'},
      clip:ref?.motion||'',versions:[],positions:{}
    };
  }
  // A branch shares immutable artwork, never the source's production approvals.
  function branch(source,id,name,number) {
    const draft=create(id,name);
    const {sheet,style,profile,multiplier,action,single,overrides,finish,notes,wardrobeNotes,notesByAction,poseNotes,feedback}=source;
    Object.assign(draft,structuredClone({sheet,style,profile,multiplier,action,single,overrides,finish,notes,wardrobeNotes,notesByAction,poseNotes,feedback}));
    draft.parent=source.id;
    if(source.sheets)draft.sheets={...source.sheets};
    if(source.inspiration)draft.inspiration=structuredClone(source.inspiration);
    draft.origin={project:source.id,number,name:source.name};
    draft.versions=structuredClone(source.versions.filter(v=>v.kind!=='Action sheet'));
    for(const v of draft.versions)delete v.concept;
    const subject=refs.get(sheet)||draft.versions.find(v=>v.id===sheet);
    draft.stage=!subject||isBoard(subject)?'wardrobe':subject.kind==='Two-view study'?'structure':'style';
    if(source.metadata){
      const {author,license,bio,sequences}=source.metadata;
      draft.metadata={author,license,bio,sequences};
    }
    return draft;
  }
  function restore(current,saved) {
    if(!saved||current.id!==saved.id)throw Error('This version is unavailable.');
    const draft=structuredClone(saved);
    // Restoring work does not rewind the canvas or an installation on disk.
    draft.positions=current.positions;
    draft.installed=current.installed;
    delete draft.graduation;
    return draft;
  }
  function options(p) {
    const {profile,multiplier,action,single,overrides}=p;
    return {profile,multiplier,action:single?action:'',
      overrides:single?(overrides[action]?{[action]:overrides[action]}:{}):overrides};
  }
  function plan(p) {return loom.plan(options(p));}
  const parts=['outfit','hair','build'];
  const valid=n=>Number.isInteger(n)&&n>=1&&n<=10;
  // Ten-look sheets keep their original part selections when reopened.
  const isBoard=v=>v?.kind==='Brainstorm'||v?.kind==='Wardrobe study';
  function complete(v) {
    if(v?.kind==='Brainstorm')return Number.isInteger(v.favorite)&&v.favorite>=1&&v.favorite<=5;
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
    if(p.stage!=='wardrobe'||!complete(v))throw Error(v?.kind==='Wardrobe study'?'Choose an outfit, hair and build first.':'Choose one of the five designs first.');
    v.concept={id:v.id,sha256:v.sha256,...(v.kind==='Brainstorm'?{favorite:v.favorite}:{picks:{...v.picks}}),date:new Date().toISOString()};
    p.stage='structure';
  }
  function concept(v) {
    const c=v?.concept;
    if(complete(v)&&c?.id===v.id&&c.sha256===v.sha256&&(v.kind==='Brainstorm'?v.favorite===c.favorite:parts.every(k=>v.picks[k]===c.picks?.[k])))return c;
  }
  const describe=c=>c.favorite?'Design '+String(c.favorite).padStart(2,'0'):parts.map(k=>k+' '+String(c.picks[k]).padStart(2,'0')).join(', ');
  // Preserve the active artwork for each design step when inspecting a prior
  // step. Older drafts have only a selected sheet and their iteration list.
  const sheetKinds={Brainstorm:'wardrobe','Wardrobe study':'wardrobe','Two-view study':'structure','Styled turnaround':'style',Turnaround:'style'};
  function sheets(p){
    if(p.sheets)return p.sheets;
    const slots={};
    for(const v of p.versions){
      const step=sheetKinds[v.kind];
      if(step)slots[step]=v.id;
    }
    const subject=refs.get(p.sheet)||p.versions.find(v=>v.id===p.sheet);
    if(sheetKinds[subject?.kind])slots[sheetKinds[subject.kind]]=p.sheet;
    return slots;
  }
  function recordSheet(p,v){
    const step=sheetKinds[v.kind];
    if(!step)return;
    const slots=p.sheets={...sheets(p)};
    if(step==='wardrobe')delete slots.structure;
    if(step!=='style')delete slots.style;
    slots[step]=v.id;
  }
  function workflow(p,prod){
    const slots=sheets(p);
    const art=key=>refs.get(slots[key])||p.versions.find(v=>v.id===slots[key]);
    const board=art('wardrobe'),study=art('structure'),design=art('style');
    const conceptReady=!!concept(board);
    const structureReady=!!study&&study.id===p.structure?.id&&study.sha256===p.structure.sha256;
    const approved=prod.locked(p,design), styled=refs.get(p.style);
    const scope=plan(p),status=prod.status(p,design,scope);
    const {passed,done,total,graduated}=status;
    const pending=scope.actions.filter(a=>!prod.reviewed(p,design,a));
    const review=pending.find(a=>prod.matches(p,design,a));
    const motion=pending.find(a=>!prod.matches(p,design,a));
    const checked=review||scope.actions.find(a=>prod.matches(p,design,a));
    const playback=checked&&{id:p.takes[checked.key].sha256,name:checked.key+' playback'};
    const drawing=approved&&p.versions.findLast(v=>v.action===p.action&&v.approved===design.sha256);
    let next;
    if(!design&&!study&&!conceptReady&&p.stage!=='structure')next='wardrobe';
    else if(!design&&!structureReady)next='structure';
    else if(!design&&!styled)next='book';
    else if(!approved)next='sheet';
    else if(review)next='review';
    else if(motion)next='loom';
    else next=graduated||status.issue?'binder':'review';
    const nodes=[
      ['wardrobe','Brainstorm','draw',board,conceptReady,board?.favorite?describe(board)+' selected':board?'Choose a favorite':'Explore five designs',!board&&!!(study||design)],
      ['structure','Front & back','structure',study,structureReady,study?'Review the study':'Draw two views',!study&&!!design],
      ['book','Look Book','book',styled,!!styled,styled?.label||'Choose a style',!styled&&!!design],
      ['sheet','Turnaround','sheet',design,approved,design?'Review design':'Draw four views'],
      ['loom','Motion','loom',drawing,passed===total,passed?passed+' of '+total+' checked':'Build in ShellLoom'],
      ['review','Review','review',playback,graduated,done===total?'Final approval':done+' of '+total+' approved'],
      ['binder','Binder','binder',null,false,graduated?'Ready to export':status.issue?'Edit metadata':'Prepare export']
    ].map(([id,title,icon,art,complete,hint,skipped],index)=>({
      id,title,icon,art,number:index+1,
      hint:skipped?'Imported design':complete&&['wardrobe','structure','sheet'].includes(id)?'Approved':graduated&&id==='review'?'Approved':hint,
      state:id===next?'current':complete?'complete':skipped?'skipped':'upcoming'
    }));
    return {nodes,next:nodes.find(n=>n.id===next),slots,review,motion,approved,status};
  }
  // Only link earlier sheets. Never infer an ancestor from a sheet's current
  // favorite, which may have changed since its descendants were generated.
  function branchTree(p){
    const sheets=new Map();
    for(const art of p.versions){
      if(art.kind!=='Brainstorm')continue;
      const source=art.variation;
      const prior=sheets.get(source?source.id:art.generator?.subject);
      const validSource=source?.sha256&&source.sha256===prior?.art.sha256&&
        Number.isInteger(source.favorite)&&source.favorite>=1&&source.favorite<=5;
      const parent=!source||validSource?prior:undefined;
      const node={art,number:sheets.size+1,parent,from:parent&&source?source.favorite:0,children:[]};
      if(parent)parent.children.push(node);
      sheets.set(art.id,node);
    }
    return [...sheets.values()];
  }
  // Prepare a brief for a graph selection without changing the active
  // favorite, approvals or the editor's sheet. Only feedback is shared.
  function branchDraft(p,art,favorite){
    if(art.kind!=='Brainstorm'||!p.versions.includes(art)||!Number.isInteger(favorite)||favorite<0||favorite>5)
      throw Error('Select a brainstorm design first.');
    const subject={...art,favorite};
    delete subject.concept;
    return {...p,stage:'wardrobe',sheet:art.id,versions:p.versions.map(v=>v===art?subject:v)};
  }
  // A note belongs to the exact source iteration and destination stage.
  // The initial idea stays available as context for later brainstorm rounds.
  const selectedVariant=p=>{
    if(p.stage!=='wardrobe'||!p.sheet)return;
    const v=p.versions.find(v=>v.id===p.sheet);
    if(v?.kind==='Brainstorm'&&complete(v))return {id:v.id,sha256:v.sha256,favorite:v.favorite};
  };
  const feedbackKey=p=>{
    const seed=selectedVariant(p);
    return p.stage+'/'+(p.sheet||'new')+(seed?'#'+seed.favorite:'');
  };
  function pick(p,n){
    const board=p.versions.find(v=>v.id===p.sheet);
    if(p.stage!=='wardrobe'||board?.kind!=='Brainstorm'||!Number.isInteger(n)||n<0||n>5)
      throw Error('Select a design on the current brainstorm sheet.');
    if((board.favorite||0)===n)return;
    if(n)board.favorite=n;
    else delete board.favorite;
    delete board.concept;
    recordSheet(p,board);
  }
  function feedback(p){
    if(p.stage==='wardrobe'&&!p.sheet)return p.wardrobeNotes||'';
    if(p.stage==='motion')return p.notes||'';
    return p.feedback?.[feedbackKey(p)]??(p.stage==='wardrobe'?'':p.notes||'');
  }
  function setFeedback(p,text){
    if(p.stage==='wardrobe'&&!p.sheet)p.wardrobeNotes=text;
    else if(p.stage==='motion')p.notes=text;
    else (p.feedback||={})[feedbackKey(p)]=text;
  }
  function exportDraft(p,{isolateFavorite=false}={}) {
    const inspiration=p.stage==='wardrobe'&&!p.sheet?p.inspiration:null;
    const plate=refs.get(p.sheet||inspiration?.id), style=refs.get(p.style);
    const version=p.versions.find(v=>v.id===p.sheet)||(!plate&&inspiration);
    const subject=p.name+(plate?' · '+plate.label:'');
    const study=['wardrobe','structure'].includes(p.stage);
    const renderRefs=study?[...loom.structureRefs]:style?[style.id]:[];
    const seed=selectedVariant(p);
    const notes=seed?feedback(p):[p.stage==='wardrobe'&&p.sheet&&p.wardrobeNotes,feedback(p)].filter(Boolean).join('\n');
    const job=loom.job(options(p),subject,renderRefs,notes,p.finish);
    for(const a of job.actions){
      const directions=loom.poseDirections(p,a);
      if(directions.length)a.directions=directions;
      if(p.notesByAction?.[a.key])a.notes=p.notesByAction[a.key];
    }
    job.project=p.id;
    if(p.parent)job.parent=p.parent;
    if(p.origin)job.origin=p.origin;
    job.actionSheets=p.versions.filter(v=>v.kind==='Action sheet'&&(!p.single||v.action===p.action));
    job.shellId=refs.get(p.id)?.pack||null;
    job.stage=p.stage;
    job.reference=version?{...version}:plate?{id:plate.id,kind:plate.kind,source:plate.source,sha256:plate.sha256}:null;
    job.style=style?{id:style.id,technique:style.group,label:style.label,source:style.source}:null;
    job.overrides=options(p).overrides;
    const treatment=style?[style.id,style.group,style.label,style.cue].join(' · '):'';
    const file=version?.name||plate?.source;
    const target=(file?'Subject reference · '+file:'')+(inspiration?'\nKeep the original character’s identity, proportions and markings across all five designs.':'');
    const technique=study
      ?renderRefs.map(id=>id+' · '+refs.get(id).source).join('\n')
      :style?'Style reference · '+style.source:'';
    let selection='';
    if(seed){
      // A variation starts a sibling sheet, without signing off the parent.
      job.variation=seed;
      selection='Use only '+describe(seed)+(isolateFavorite?', the single selected figure in the subject image.':' on the reference sheet. Count the five columns from left to right.')+
        (p.wardrobeNotes?'\nOriginal idea for context · '+p.wardrobeNotes:'')+
        '\nKeep the chosen design recognizable. Give the latest feedback priority over the original idea in every variation.';
    }
    if(p.stage==='structure'&&isBoard(version)){
      job.concept=concept(version);
      if(version.kind==='Brainstorm')selection=job.concept?
        'Use only '+describe(job.concept)+(isolateFavorite?', the single selected figure in the subject image.':' of the five designs, counted from left to right.')+
        ' Preserve the entire chosen design, including silhouette, face, hair, colors, clothing and accessories. Do not combine variants.':'Choose a favorite first.';
      else selection=job.concept?'Use the approved '+describe(job.concept)+' from the wardrobe sheet. Count left to right, 01–05 above and 06–10 below. Combine the picks into one design.':'Select and approve a wardrobe concept first.';
    }
    job.brief=[loom.brief(p.stage,subject,treatment,job),target,selection,technique,seed&&notes.trim()?'Feedback for '+describe(seed)+'\n'+notes.trim():notes.trim()].filter(Boolean).join('\n');
    return job;
  }
  return {refs,groups,list,create,branch,restore,options,plan,exportDraft,feedback,setFeedback,pick,selectedVariant,branchTree,branchDraft,parts,isBoard,complete,importPicks,approveConcept,concept,describe,sheets,recordSheet,workflow};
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
    // Array keys keep snapshots distinct from blob IDs in existing databases.
    // Copy at invocation time, then allocate the number and append atomically.
    async checkpoint(project,label,automatic=true){
      const snapshot=structuredClone(project);
      const {id}=snapshot;
      const row={label,automatic,date:new Date().toISOString()};
      await access('readwrite',store=>{
        const req=store.get(['sequence',id]);
        req.onsuccess=()=>{
          row.number=(req.result||0)+1;
          store.put(row.number,['sequence',id]);
          store.add(row,['history',id,row.number]);
          store.add(snapshot,['snapshot',id,row.number]);
        };
        return req;
      });
      return row;
    },
    history:id=>access('readonly',s=>s.getAll(IDBKeyRange.bound(['history',id,0],['history',id,Infinity]))),
    snapshot:(id,n)=>access('readonly',s=>s.get(['snapshot',id,n])),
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
