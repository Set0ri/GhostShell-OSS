/* global atelierActivity, mergeAtelierResult, atelierDialog, AtelierGeneration, AtelierProduction, ShellLoomStudio, ShellLookBook, StudioLibrary, studioProjects, studioCanvas, studioBranches, studioImages */
(function(){
  'use strict';
  const $=sel=>document.querySelector(sel);
  const prod=AtelierProduction, loom=ShellLoomStudio, library=StudioLibrary;
  const model=studioProjects(loom,library), {refs,groups}=model;
  const images=studioImages();
  const prefix='ghostshell.studio.1.';
  const icons={
    more:'M4 12h.2 M12 12h.2 M20 12h.2',
    structure:'M5 21v-7m5 7v-7m4 7v-7m5 7v-7M3 15V9l4.5-1L12 9v6m0 0V9l4.5-1L21 9v6M10 4.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm9 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
    compare:'M12 2v20M9 5H5q-2 0-2 2v10q0 2 2 2h4M15 5h4q2 0 2 2v10q0 2-2 2h-4',
    branches:'M12 8V11M5 16v-2q0-3 3-3h8q3 0 3 3v2M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm14 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    graph:'M3 3h7v6H3zM14 15h7v6h-7zM10 6h5q3 0 3 3v6M6 9v6q0 3 3 3h5',
    history:'M3 4v6h6 M3 10a9 9 0 1 1 2 8 M12 7v5l3 2',
    page:'M9 4H4v5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M4 4l5 5 M15 15l5 5',
    sidebar:'M3 4h18v16H3z M14 4v16 M17 8h1 M17 12h1',
    draw:'M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19zM15 5l4 4M4 3v5m-2.5-2.5h5M16 17h6m-3-3v6',
    review:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7.5 12l3 3 6-6',
    binder:'M3 6l9-4 9 4v12l-9 4-9-4z M3 6l9 4 9-4 M12 10v12 M7.5 4l9 4',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    down:'m6 9 6 6 6-6',forward:'M6 12h12m-6-6 6 6-6 6',
    outfits:'M12 8a2.8 2.8 0 1 0-2.8-2.8M12 8v2L2 17v2h20v-2l-10-7',
    sheet:'M3 5h18v14H3z M9 5v14m6-14v14',
    loom:'m4 12 8-9 8 9-8 9z M4 6l8 9 8-9M4 18l8-9 8 9',
    sprites:'M2 5h20v14H2zM2 9h20M2 15h20M7 5v4m5-4v4m5-4v4M7 15v4m5-4v4m5-4v4',
    fit:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
    expand:'M5 19 19 5M9 5h10v10',close:'m6 6 12 12M6 18 18 6',
    hand:'M8 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-12 5l-5-7a1.5 1.5 0 0 1 2-2l3 2Z',
    minus:'M5 12h14',plus:'M5 12h14M12 5v14',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2c-1.4 1-1.5 1.4-1.5 2.3M12 16.6v.1',
    hide:'M2 12q10-15 20 0-10 15-20 0 M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    play:'M7 4v16l13-8z',pause:'M8 5v14M16 5v14',back:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',
    tick:'m4 13 5 5L20 6',copy:'M8 8h12v13H8zM4 16V3h12',
    upload:'M4 15v5h16v-5M12 16V3M6 9l6-6 6 6',layers:'m2 7 10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5'
  };
  const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  for(const el of document.querySelectorAll('[data-icon]')){
    el.innerHTML=icon(el.dataset.icon);
    if(el.title)el.setAttribute('aria-label',el.title);
  }
  const e=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  const readable=k=>k.replaceAll('_',' ').replace('--',' · ').replace(/^./,c=>c.toUpperCase());
  const opt=(id,name,current)=>`<option value="${e(id)}" ${current===id?'selected':''}>${e(name)}</option>`;
  const btn=(op,mark,title,extra='')=>`<button data-do="${op}" title="${e(title)}" aria-label="${e(title)}" ${extra}>${icon(mark)}</button>`;
  const input=(op,placeholder)=>`<input type="search" data-search="${op}" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off">`;
  const titles={projects:'Shells',history:'Version history',outfits:'Shell Design',review:'Shell Review',binder:'Shell Binder',book:'Look Book',sheet:'Turnaround',loom:'ShellLoom',sprites:'Sprites',help:'Canvas controls',export:'Export plan'};
  const query=new URLSearchParams(location.search);
  const tasks=atelierActivity();
  let editorRevision=0;
  let panel='', playing=false, toastTimer, focusBefore, p;
  function toast(text) {
    const node=$('#toast');
    node.textContent=text;node.hidden=false;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>node.hidden=true,3100);
  }
  function read(key){
    try{return JSON.parse(localStorage.getItem(prefix+key));}catch{return null;}
  }
  function write(key,value) {
    try{localStorage.setItem(prefix+key,JSON.stringify(value));return true;}
    catch{toast('Local storage is full or unavailable. Export your plan before leaving.');return false;}
  }
  const save=()=>{
    const saved=write('project.'+p.id,p);
    if($('#writing').open)$('#writingStatus').textContent=saved?'Saved on this device':'Could not save. Check storage.';
    return saved;
  };
  const checkpoint=(label,project=p)=>images.checkpoint(project,label).catch(()=>{
    toast('Could not save a version. Check available storage.');
    return null;
  });
  const custom=read('custom')||[];
  let fullPage=read('layout')==='page';
  const trail=[];
  const canvas=studioCanvas($('#stage'),positions=>{p.positions=positions;save();},open);
  // Brio is a worked example, separate from the user's drafts and approval ledger.
  const example='R22';
  const current=()=>refs.get(p.id);
  const pack=()=>{
    const a=library.packs[current()?.pack];
    if(p.id!==example||window.parent.isCompanionAssetAvailable?.(current().pack))return a;
    return {...a,clips:{idle:'.gif',walk:'.gif'}};
  };
  const variants=()=>groups.filter(r=>r.name===p.name);
  const edition=r=>r.group+' · '+r.label;
  const lookup=(id,project=p)=>refs.get(id)||project.versions.find(v=>v.id===id)||(id===project.inspiration?.id?project.inspiration:null);
  const sampleUrl=name=>'studio/'+(name===example||name.startsWith(example+'-')?'example/':'media/')+name+'.webp';
  const reference=id=>['D06','P01'].includes(id)?'../../../'+refs.get(id).source:
    refs.has(id)?sampleUrl(id):'';
  const src=id=> refs.has(id)?'../../../'+refs.get(id).source:reference(id);
  const movie=k=>{
    if(p.id===example&&['idle','walk'].includes(k))return 'studio/example/'+k+'.gif';
    const a=pack();
    const slug=current().pack.replace(/_shimeji$/,'');
    const folder=window.parent.getShellAssetBasePath?.(slug)||'../../../'+a.dir;
    return folder+'/'+k+a.clips[k];
  };
  const image=(id,portrait=false,lazy=false,r=lookup(id))=>{
    if(!r)return `<span class="placeholder">${icon('upload')}Add artwork</span>`;
    const url=reference(id);
    return `<span class="art${portrait?' portrait':''}" style="--cx:${-(r.center??.5)*100}%">
      <img ${lazy?'loading="lazy"':''} decoding="async" data-art="${e(id)}" alt="${e(r.name)}" ${url?`src="${url}"`:''}></span>`;
  };
  function restoreArt(){
    for(const el of document.querySelectorAll('img[data-art]:not([src])')){
      images.url(el.dataset.art).then(url=>{
        if(!el.isConnected)return;
        if(url)el.src=url;else el.replaceWith('Missing file');
      }).catch(()=>el.replaceWith('Missing file'));
    }
  }
  document.addEventListener('error',ev=>{
    const el=ev.target;
    if(el.tagName!=='IMG'||el.closest('.lb'))return;
    const id=el.dataset.art;
    if(id&&refs.has(id)&&!el.dataset.retried){
      el.dataset.retried='1';el.src=src(id);return;
    }
    if(el.id==='movie'){
      playing=false;
      el.parentNode.textContent='Clip unavailable locally';
      $('#player').disabled=true;
      return;
    }
    const fallback=document.createElement('span');
    fallback.className='missing';
    fallback.textContent=refs.has(id)?`${id} · ${refs.get(id).group||'Add art'}`:'Preview unavailable';
    el.replaceWith(fallback);
  },true);
  function select(id) {
    const item=custom.find(a=>a.id===id);
    if(!refs.has(id)&&!item)id=example;
    images.clear();
    const saved=read('project.'+id);
    p=saved||model.create(id,item?.name);
    if(!saved&&id===example){
      p.wardrobeNotes='Acorn cap, a single green leaf, a lacquered teal visor and a tiny travel pack.';
      p.notes='Keep the cap and boots the same size from every angle. Let the leaf settle after each step.';
      p.single=true;
    }
    if(!p.metadata&&current()?.pack){
      const same=groups.filter(item=>item.pack===current().pack);
      p.metadata={slug:current().pack.replace(/_shimeji$/,'')+(same.length>1?'_'+p.id.toLowerCase():'')};
    }
    prod.setup(p);
    if(!pack()?.clips[p.clip]&&!pack()?.samples[p.clip])p.clip=current()?.motion||'';
    write('last',id);
    playing=false;
    open('');draw();canvas.load(p.positions);
  }
  function card(id,content,caption) {
    return `<article id="${id}" class="${panel===id?'active':''}">
      <button class="handle" data-do="${id}" title="Open ${titles[id]} or drag to move">
      ${icon(id)}<b>${titles[id]}</b><small>${e(caption)}</small>${icon('expand')}</button>
      ${content}</article>`;
  }
  function sampleKey(){
    const a=pack();
    return a?.samples[p.clip]?p.clip:current()?.motion;
  }
  function strip(key) {
    const s=pack()?.samples[key];
    return s?`<img class="strip" alt="${e(readable(key))} · frames ${s.frames.map(n=>n+1).join(', ')}" src="${sampleUrl(s.name)}">`:'';
  }
  function playback() {
    const a=pack(),clip=p.clip;
    const preview=$('#live');
    if(!a||!preview)return;
    const sample=a.samples[clip];
    if(!playing&&sample){
      preview.innerHTML=`<div class="still" style="background-image:url(${sampleUrl(sample.name)});background-size:${sample.frames.length*100}% 100%"></div>`;
    }else if(!playing){
      preview.innerHTML=`<span class="playPrompt">${icon('play')}Play ${e(readable(clip))}</span>`;
    }else{
      playing=true;
      preview.innerHTML=`<img id="movie" src="${e(movie(clip))}" alt="${e(readable(clip))}">`;
    }
    const b=$('#player');
    b.innerHTML=icon(playing?'pause':'play');
    b.disabled=!a.clips[clip];
    b.title=b.disabled?'Sample only':(playing?'Stop ':'Play ')+readable(clip);
    b.setAttribute('aria-label',b.title);
  }
  // Small spot illustrations give each stage a silhouette until it has art.
  const glyphs={
    wardrobe:`<g transform="rotate(-13 39 34)"><rect class="paperFill" x="20" y="15" width="28" height="36" rx="5"/><circle cx="33" cy="31" r="5"/></g>
      <g transform="rotate(13 73 34)"><rect class="paperFill" x="64" y="15" width="28" height="36" rx="5"/><path d="m78 23 7 12H71z"/></g>
      <rect class="tint" x="39" y="7" width="34" height="45" rx="6"/>
      <path class="paperFill" d="m56 16 3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>`,
    structure:`<path class="guide" d="M20 13h72M20 49h72M56 7v48"/>
      <path class="paperFill" d="M25 48V28a13 13 0 0 1 26 0v20l-6-4-7 5-7-5z"/>
      <path class="tint" d="M61 48V28a13 13 0 0 1 26 0v20l-6-4-7 5-7-5z"/>
      <path d="M34 28v4m8-4v4m26-10q2-4 7-4"/>`,
    book:`<rect class="paperFill" x="28" y="12" width="35" height="38" rx="4" transform="rotate(-14 45 31)"/>
      <g transform="rotate(9 65 31)"><rect class="paperFill" x="46" y="9" width="36" height="43" rx="4"/>
      <rect class="tint" x="51" y="14" width="26" height="23" rx="2"/>
      <path d="m52 32 8-8 8 8 4-4 5 5M52 43h11"/><circle cx="70" cy="21" r="2.4"/></g>`,
    sheet:`<path class="paperFill" d="M18 17l25-6 26 5 25-6v35l-25 6-26-5-25 6z"/>
      <path class="guide" d="M43 11v35m26-30v35"/>
      <path class="tint" d="M24 40V29a6.5 6.5 0 0 1 13 0v10l-6-2zM50 39V28a6 6 0 0 1 12 0v12l-6-3zM75 40V29a6.5 6.5 0 0 1 13 0v10l-6-2z"/>
      <path d="M28 29v2m5-2v2m26-2v2"/>`,
    loom:`<path class="guide" d="M22 20h10m-16 9h12m-7 9h6"/>
      <rect class="tint" x="33" y="15" width="49" height="36" rx="6"/>
      <rect class="paperFill" x="38" y="10" width="49" height="36" rx="6"/>
      <path d="M44 16h2m6 0h2m6 0h2m6 0h2m6 0h2M44 40h2m6 0h2m6 0h2m6 0h2m6 0h2"/>
      <path class="tint" d="M58 21v14l12-7z"/>`,
    review:`<rect class="paperFill" x="34" y="12" width="35" height="41" rx="5"/>
      <rect class="tint" x="43" y="8" width="17" height="9" rx="3"/>
      <path d="M41 24h19m-19 8h9m-9 8h8m26 4 8 8"/>
      <circle class="tint" cx="67" cy="36" r="12"/><path d="m61 36 4 4 8-9"/>`,
    binder:`<path class="paperFill" d="m56 9 24 12v23L56 55 32 44V21z"/>
      <path class="tint" d="m56 32 24-11v23L56 55z"/>
      <path d="m32 21 24 11m-12-17 23 11v10l5-2v-10L49 13M38 40l7 3"/>`
  };
  function glyph(id){
    return `<span class="nodeGlyph"><svg viewBox="0 0 112 62" aria-hidden="true">
      <ellipse class="base" cx="56" cy="53" rx="35" ry="3"/>${glyphs[id]}
      <path class="spark" d="M94 12v8m-4-4h8M21 39v5m-2.5-2.5h5"/>
      </svg></span>`;
  }
  function flowCard(node){
    const {id,title,art,number,hint,state}=node;
    const action=`data-do="step" data-id="${id}"`;
    const hasBranches=id==='wardrobe'&&art?.kind==='Brainstorm';
    const badge=state==='complete'?icon('tick'):state==='skipped'?icon('minus'):'0'+number;
    return `<article id="${id}" class="flowNode" data-state="${state}">
      <button class="handle" ${action} title="Open ${title} or drag to move">
        <span class="nodeNumber">${badge}</span><b>${title}</b>${hasBranches?'':icon('expand')}</button>
      ${hasBranches?btn('branches','branches','Brainstorm branches','class="nodeBranches" aria-haspopup="dialog"'):''}
      <button class="nodeBody ${id==='sheet'?'hero':''}" ${action} aria-label="${e(title+' · '+hint)}" ${state==='current'?'aria-current="step"':''}>
        ${art?image(art.id,false,false,art):glyph(id)}
        <span class="nodeHint">${e(hint)}${state==='current'?icon('forward'):''}</span>
      </button></article>`;
  }
  function drawFlow(){
    const flow=model.workflow(p,prod),{next}=flow;
    $('#cards').innerHTML=`<article id="outfits" class="flowOrigin">
      <button class="handle" data-do="outfits" title="Shell Design and outfits">${icon('graph')}<b>Draft</b>${icon('expand')}</button>
      <button class="resumeFlow" data-do="step" data-id="${next.id}">
        <b>${e(p.name)}</b><small>Step ${next.number} of ${flow.nodes.length}</small>
        <span>${next.title}${icon('forward')}</span>
      </button>
    </article>`+flow.nodes.map(flowCard).join('');
    canvas.layout(true);
    restoreArt();
  }
  function nodeStrip(flow,active){
    return flow.nodes.map(n=>{
      const label=n.number+' · '+n.title+' · '+n.hint;
      const attrs=active?`data-do="step" data-id="${n.id}" aria-label="${e(label)}" ${n.id===active?'data-viewing':''} ${n.state==='current'?'aria-current="step"':''}`:'';
      const tag=active?'button':'span';
      return `<${tag} class="stepNode" ${attrs} data-state="${n.state}" title="${e(label)}">
        <span>${icon(n.state==='complete'&&n.id!==active?'tick':n.icon)}</span><small>${n.title}</small>
      </${tag}>`;
    }).join('');
  }
  function showSteps(){
    const nav=$('#creationSteps');
    if(p.id===example&&['outfits','sheet','loom','sprites','review','binder'].includes(panel)){
      const steps=['outfits','book','sheet','loom','review','binder'];
      const selected=panel==='sprites'?'loom':panel;
      nav.hidden=false;
      nav.innerHTML=`<div class="stepLabel"><button data-do="close">${icon('graph')}Graph</button>
        <span>Brio · Example · Step ${steps.indexOf(selected)+1} of ${steps.length}</span></div>
        <div class="stepStrip">${steps.map((id,i)=>`<button class="stepNode" data-do="${id}"
          title="${titles[id]}" aria-label="${i+1} · ${titles[id]}"
          ${selected===id?'aria-current="step" data-state="current"':''}>
          <span>${icon(id)}</span><small>${titles[id]}</small></button>`).join('')}</div>`;
      return;
    }
    nav.hidden=!!current()||!['sheet','loom','sprites','review','binder','outfits','export'].includes(panel);
    if(nav.hidden)return;
    const flow=model.workflow(p,prod);
    const stage={style:'sheet',motion:'loom'}[p.stage]||p.stage;
    const id=panel==='review'&&!flow.approved?'sheet':panel==='sprites'?'loom':
      ['sheet','export'].includes(panel)?stage:panel==='outfits'?'wardrobe':panel;
    const active=flow.nodes.find(n=>n.id===id);
    nav.innerHTML=`<div class="stepLabel"><button data-do="close" title="Show creation graph">${icon('graph')}Graph</button>
      <span><span class="stepProject">${e(p.name)} · </span>Step ${flow.next.number} of 7<span class="stepNext"> · <b>${flow.next.title}</b></span></span></div>
      <div class="stepStrip">${nodeStrip(flow,id)}</div>`;
    if(panel==='sheet')$('#title').textContent=active.title;
  }
  function goToStep(id){
    const flow=model.workflow(p,prod);
    p.sheets=flow.slots;
    const {wardrobe,structure,style}=flow.slots;
    if(id==='book')return open('book');
    let dest='sheet';
    if(id==='wardrobe'){
      p.stage='wardrobe';p.sheet=wardrobe||'';
    }else if(id==='structure'){
      if(!structure&&wardrobe&&!model.concept(lookup(wardrobe))){
        toast('Pick a design and choose Front & back in Brainstorm.');
        return goToStep('wardrobe');
      }
      p.stage='structure';p.sheet=structure||wardrobe||'';
    }else if(id==='sheet'){
      if(!style&&(!structure||p.structure?.id!==structure)){
        const next=flow.next.id==='wardrobe'?'wardrobe':'structure';
        toast(next==='wardrobe'?'Start with five designs in Brainstorm.':'Approve the front and back study first.');
        return goToStep(next);
      }
      p.stage='style';p.sheet=style||structure;
      if(!style&&!p.style)dest='book';
      else if(style&&!flow.approved)dest='review';
    }else{
      dest=id;
      if(style){p.sheet=style;p.stage=flow.approved?'motion':'style';}
      const target=id==='review'?flow.review:id==='loom'?flow.motion:null;
      if(target)p.action=target.key;
    }
    save();draw();open(dest,true);$('#contents').scrollTop=0;
    if(fullPage&&dest!=='book')$('#title').focus({preventScroll:true});
  }
  function draw() {
    const r=current(), a=pack(), s=refs.get(p.style);
    const plate=lookup(p.sheet);
    $('#project').innerHTML=`<span>${e(p.name)}</span>`+icon('down');
    $('#project').title='Switch shell · '+p.name;
    if(!r)return drawFlow();
    const forms=variants().filter(v=>v.pack);
    const looks=forms.length?forms:variants().slice(0,2);
    const favorites=[...new Set([s?.id,...(p.id===example?['D06','P01']:['R16','R05','R14','R03'])].filter(Boolean))].slice(0,3);
    const focus=looks.slice(0,2);
    if(r&&!focus.includes(r))focus[0]=r;
    const key=sampleKey(), samples=a?.samples[key];
    const installed=plate && p.id===p.sheet && r?.pack;
    const label=installed&&p.id===example?'Example':installed?'Installed':'Draft';
    const plan=model.plan(p), state=prod.status(p,plate,plan);
    const take=takeFor(selected());
    const line=(id,text)=>`<button class="gateLine" data-do="${id}">${e(text)}${icon('next')}</button>`;
    const zoomInfo=(text)=>`<span class="zoomInfo">${e(text)}</span>`;
    $('#cards').innerHTML=[
      card('outfits',`<button class="visual looks${focus.length===1?' singleton':''}" data-do="outfits">${focus.map(v=>image(v.id,true)).join('')||image(p.sheet)}</button>
        <div class="caption"><b>${e(r?.label||'Design an outfit')}</b>${icon('next')}</div>`,forms.length||''),
      card('book',`<button class="visual picks" data-do="book">${favorites.map(id=>image(id,true)).join('')}</button>
        <div class="caption"><b>${e(s?.group||'Choose a style')}</b><small>${e(s?.id||loom.chapters.length+' styles')}</small></div>
        ${zoomInfo(s?.label||loom.chapters.length+' styles')}`, ''),
      card('sheet',`<button class="visual hero" data-do="${plate?'view':'sheet'}" data-id="${e(p.sheet)}" title="${plate?'Inspect artwork':'Start a design study'}">${image(p.sheet)}</button>
        <div class="caption"><div><small>${e(plate?.kind||(p.stage==='wardrobe'?'Brainstorm':'Two-view study'))}</small><b>${e(plate?.label||plate?.name||(p.stage==='wardrobe'?'Explore five designs':'Start with front and back'))}</b></div>
        <button class="chip" data-do="sheet">${label}${icon('down')}</button></div>
        ${zoomInfo(p.versions.length+' local iterations · '+stages[p.stage])}`,plate?.id&&refs.has(p.sheet)?p.sheet:''),
      card('loom',(take?`<button class="visual motion" data-do="review" aria-label="Review ${e(readable(p.action))}">
          <img data-art="${take.sha256}" alt="${e(readable(p.action))}"></button>
          <div class="caption playback"><button data-do="review">${icon('review')}${e(readable(p.action))} · ${passed(selected())?'Approved':'Checked'}</button></div>`:
        a?`<div class="motion"><button id="live" data-do="${a.clips[p.clip]?'play':'loom'}" aria-label="Preview clip"></button></div>
        <div class="caption playback">${btn('play','play','Play','id="player"')}<button data-do="loom">${e(readable(p.clip))}</button>
        ${btn('prev','back','Previous clip')}${btn('next','next','Next clip')}</div>
        ${zoomInfo(loom.summary(plan))}`:
        `<button class="empty" data-do="loom">${icon('loom')}<b>${plan.total.toLocaleString()} drawings</b>${plan.actions.length} planned action${plan.actions.length===1?'':'s'}</button>`)+
        `<button id="sprites" data-do="sprites" title="Sprite sheets" aria-label="Sprite sheets">${samples?strip(key):icon('sprites')+'Sheet layouts'}</button>`,p.multiplier+'×'),
      card('review',line('review',state.graduated?'Approved':!locked()?'Review turnaround':state.done+' of '+state.total+' reviewed'),state.passed?state.passed+' checked':''),
      card('binder',line('binder',state.graduated?'Download ZIP':state.issue?'Edit metadata':p.single?'Action update':'Prepare pack'),'')
    ].join('');
    canvas.layout(false);
    playback();restoreArt();
  }
  function view(id,r=lookup(id)) {
    const v=$('#viewer');
    if(!r)return;
    v.querySelector('h2').textContent=refs.has(id)?r.name+' · '+r.label:r.name;
    v.querySelector('div').innerHTML=image(id,false,false,r);
    const img=v.querySelector('img');
    if(refs.has(id)&&r.kind!=='Installed frame'){
      img.dataset.retried='1';
      const full=new Image();
      full.onload=()=>{img.src=full.src;};
      full.src=src(id);
    }
    v.showModal();restoreArt();
  }


  function addDraft(draft,label){
    prod.setup(draft);
    const {id,name,parent}=draft;
    const item={id,name,parent};
    if(draft.origin)item.label='From '+draft.origin.name+' · v'+draft.origin.number;
    if(!write('project.'+id,draft)||!write('custom',[item,...custom]))return;
    custom.unshift(item);
    select(id);
    checkpoint(label);
    open('sheet');
    if(innerWidth>700)$('#notes')?.focus({preventScroll:true});
  }
  function historyPanel(){
    return `<form id="checkpoint"><input name="name" placeholder="Name this version" aria-label="Version name" maxlength="72" required>
      <button class="solid">${icon('plus')}Save version</button></form>
      <div id="comparison"></div><div id="timeline" aria-live="polite">Loading versions…</div>`;
  }
  const stamp=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  async function listHistory(){
    const list=$('#timeline');
    try{
      const rows=(await images.history(p.id)).reverse();
      if(!list.isConnected)return;
      list.innerHTML=`<h3>${e(p.name)} · ${rows.length} saved locally</h3>`+rows.map(row=>
        `<button class="row" data-do="compare" data-id="${row.number}" aria-pressed="false">
          <b>v${row.number}</b><span>${e(row.label)}<small>${stamp.format(new Date(row.date))} · ${row.automatic?'Automatic':'Named'}</small></span>${icon('next')}</button>`).join('');
      if(rows.length)compareVersion(Number($('#comparison').dataset.version)||rows[0].number);
      else list.insertAdjacentHTML('beforeend','<p>Save a point to return to. Adding artwork and reviewing motion also save versions automatically.</p>');
    }catch{list.textContent='Unable to load local versions.';}
  }
  function versionPreview(draft,title){
    const r=refs.get(draft.sheet)||draft.versions.find(v=>v.id===draft.sheet)||draft.inspiration;
    const a=model.plan(draft).actions.find(a=>a.key===draft.action);
    const take=a&&prod.matches(draft,r,a)?draft.takes[a.key]:null;
    const sheet=draft.stage==='motion'&&prod.locked(draft,r)&&draft.versions.findLast(v=>
      v.kind==='Action sheet'&&v.action===draft.action&&v.approved===draft.design.sha256);
    const art=take?{id:take.sha256,name:readable(a.key)+' playback'}:sheet||r;
    const preview=document.createElement('section');
    const notes=(take||draft.stage==='motion')&&draft.notesByAction[draft.action]||
      model.feedback(draft)||r?.generator?.feedback;
    const stage=take?readable(a.key)+' · '+take.frames+' frames':sheet?sheet.name:r?.kind||stages[draft.stage];
    const details=[draft.style,readable(draft.profile),(draft.overrides[draft.action]||draft.multiplier)+'×'].filter(Boolean);
    const status=take?(prod.reviewed(draft,r,a)?'Approved':'Checked'):sheet?'Source drawings':
      model.concept(r)?model.describe(model.concept(r)):prod.locked(draft,r)?'Approved design':'';
    preview.innerHTML=`<b>${e(title)}</b>
      ${art?`<button title="Inspect ${e(art.name)}">${image(art.id,false,false,art)}</button>`:`<div>${icon('draw')}Blank draft</div>`}
      <strong>${e(stage)}</strong><small>${e(details.join(' · '))}</small>
      ${status?`<small>${e(status)}</small>`:''}
      ${notes?`<p>${e(notes)}</p>`:''}`;
    if(art)preview.querySelector('button').onclick=()=>view(art.id,art);
    return preview;
  }
  async function compareVersion(number){
    const project=p,box=$('#comparison');
    box.dataset.version=number;
    for(const row of document.querySelectorAll('#timeline button'))row.setAttribute('aria-pressed',row.dataset.id===String(number));
    box.textContent='Loading…';
    try{
      const saved=await images.snapshot(p.id,number);
      if(!box.isConnected||box.dataset.version!==String(number))return;
      if(!saved||saved.id!==p.id)throw Error();
      box.innerHTML=`<div class="versionPair"></div>
        <div class="fields"><button class="secondary" id="restoreVersion">${icon('history')}Restore v${number}</button>
        <button class="solid" id="branchVersion" aria-expanded="false">${icon('copy')}New draft</button></div>
        <form id="branch" hidden><input name="name" aria-label="New draft name" maxlength="60" required value="${e(p.name.slice(0,50))} v${number}">
        <button class="solid">Create draft</button></form>
        <p>Restoring saves a backup first. New drafts start with a fresh review.</p>`;
      box.firstChild.append(versionPreview(saved,'Version '+number),versionPreview(p,'Working draft'));
      restoreArt();
      const branch=$('#branch'),toggle=$('#branchVersion');
      toggle.onclick=()=>{
        branch.hidden=!branch.hidden;
        toggle.setAttribute('aria-expanded',!branch.hidden);
        if(!branch.hidden)branch.elements.name.select();
      };
      branch.onsubmit=ev=>{
        ev.preventDefault();ev.stopPropagation();
        const name=branch.elements.name.value.trim();
        if(!name)return;
        const draft=model.branch(saved,crypto.randomUUID(),name,number);
        prod.setup(draft);
        if(!draft.metadata.slug)draft.metadata.slug='draft_'+draft.id.slice(0,8);
        if(draft.metadata.slug===saved.metadata.slug)draft.metadata.slug=draft.metadata.slug.slice(0,55)+'_'+draft.id.slice(0,8);
        addDraft(draft,'From '+saved.name+' · v'+number);
      };
      $('#restoreVersion').onclick=async ev=>{
        const button=ev.currentTarget;
        button.disabled=true;
        const backup=await checkpoint('Before restoring v'+number);
        if(!button.isConnected||project!==p)return;
        button.disabled=false;
        if(!backup)return;
        const draft=model.restore(project,saved);
        if(!write('project.'+draft.id,draft))return;
        select(draft.id);
        open(locked()?(takeFor(selected())?'review':'loom'):'sheet');
        toast('Restored v'+number+' · Previous draft saved as v'+backup.number);
      };
    }catch{box.textContent='Unable to preview this version.';}
  }
  function projectForm(){
    return `<button class="solid" data-do="new">${icon('plus')}Create shell</button>
      ${input('projects','Find a shell or edition')}<div id="results"></div>`;
  }
  function listProjects(q){
    const pending=new Set(library.pending);
    const items=[...custom,...model.list.map(id=>refs.get(id))].filter(r=>matches(r,q));
    const sections=[['My drafts',items.filter(r=>!refs.has(r.id))],
      ['Example',items.filter(r=>r.id===example)],['Installed',items.filter(r=>r.pack&&r.id!==example)],
      ['In review',items.filter(r=>pending.has(r.id)&&!r.pack)]];
    if(q.trim()){
      const drawings=groups.filter(r=>r.kind==='Turnaround'&&!r.pack&&!pending.has(r.id)&&matches(r,q));
      sections.push(['Look Book turnarounds',drawings]);
    }
    $('#results').innerHTML=sections.filter(([,list])=>list.length).map(([title,list])=>
      `<h3>${title} · ${list.length}</h3>${list.map(r=>`<button class="row" data-do="select" data-id="${e(r.id)}">
        ${refs.has(r.id)?image(r.id,true,true):icon('sheet')}
        <span><b>${e(r.name)}</b><small>${e(refs.has(r.id)?edition(r):r.label||'Draft')}</small></span>${icon(p.id===r.id?'tick':'next')}</button>`).join('')}`).join('')||'<p>No matching shell.</p>';
  }
  function matches(r,q){
    const text=[r.id,r.name,r.group,r.label,r.tags,r.kind,r.pack].join(' ').toLowerCase().replace(/[-_]/g,' ');
    return q.toLowerCase().trim().split(/\s+/).every(word=>text.includes(word.replace(/[-_]/g,' ')));
  }
  const bookState={};
  function showBook(body){
    ShellLookBook.mount(body,{
      selected:p.style,subject:current()?p.name:p.name+' · Step 3 of 7',state:bookState,
      onPick(id){
        const changed=id!==p.style;
        p.style=id;
        const slots=model.sheets(p);
        if(!current()&&changed&&slots.structure&&p.structure?.id===slots.structure){
          model.recordSheet(p,lookup(slots.structure));
          p.stage='style';p.sheet=slots.structure;
          save();draw();return;
        }
        if(current())p.stage='style';
        else if(slots.style||slots.structure&&p.structure?.id===slots.structure){
          p.stage='style';p.sheet=slots.style||slots.structure;
        }
        save();draw();
      },
      onNext:()=>open('sheet'),onClose:goBack
    });
  }
  function artworkRow(v,op){
    const preview=v.kind==='Brainstorm'?`<span ${selectedDesign(v.favorite||3)}>${image(v.id,false,true)}</span>`:image(v.id,true,true);
    return `<div class="row ${p.sheet===v.id?'chosen':''}">
      <button data-do="view" data-id="${e(v.id)}" title="View artwork">${preview}</button>
      <span><b>${e(v.kind==='Brainstorm'?'Sheet '+sheetNo(v):v.label||v.name)}</b><small>${e(v.variation?sourceLabel(v):v.group||v.kind)}${v.pack?' · Installed':''}</small></span>
      <button data-do="${op}" data-id="${e(v.id)}">${op==='select'?(p.id===v.id?'Current':'Open'):p.sheet===v.id?icon('tick'):'Use'}</button></div>`;
  }
  function outfits(){
    const editions=variants().filter(v=>v.pack);
    const parent=custom.find(c=>c.id===p.parent)||refs.get(p.parent);
    const related=custom.filter(c=>c.parent===p.id);
    if(parent)related.unshift(parent);
    return `<p>Start a new shell, or use a separate draft for each outfit.</p>
      <div class="fields"><button class="secondary" data-do="new">New character</button><button class="solid" data-do="sheet">Design sheet ${icon('next')}</button></div>
      ${related.map(r=>`<button class="row" data-do="select" data-id="${e(r.id)}">${icon('outfits')}<span>${e(r.name)}</span>${icon('next')}</button>`).join('')}
      ${editions.map(r=>artworkRow(r,'select')).join('')}
      <h3>New outfit</h3><form id="outfit"><input name="name" required maxlength="48" placeholder="Outfit name" aria-label="Outfit name">
      <button class="solid">${icon('plus')}Create</button></form>
      <p>Brainstorm five designs in a separate draft.${lookup(p.sheet)?' The current sheet guides the character’s appearance.':''} Keep the current style for the final turnaround.</p>`;
  }
  const stages={wardrobe:'Brainstorm · 5 designs',structure:'Two-view study',style:'Styled four-view turnaround',motion:'New animation'};
  function stageOptions(){
    return `<label>Drawing stage<select id="stageSelect">
      ${Object.entries(stages).map(([key,t],i)=>opt(key,current()?(i+1)+' · '+t:t,p.stage)).join('')}
      </select></label>`;
  }
  function ideas(){
    const trims=[
      '<path fill="#b6d3af" d="M24 20Q10 18 11 6q14-1 13 14M25 18Q24 6 38 8q-2 10-13 10Z"/>',
      '<path fill="#f2bc81" d="M8 26 4 11l13 8m17 1 13-9-4 18"/>',
      '<path fill="#f7d476" d="m12 20-3-14 10 7 6-11 6 11 10-7-3 14z"/>',
      '<path fill="#bfbae5" d="M15 22Q3 3 14 3q7 0 8 16m6 0Q30 1 37 3t-2 20"/>',
      '<path fill="#e8aca7" d="M12 23C-4 4 7 3 20 15Q35 3 31 18l-9 5Z"/>'
    ];
    return `<div class="ideaSheet" aria-hidden="true">${trims.map((trim,i)=>`
      <svg viewBox="0 0 50 70"><ellipse cx="25" cy="62" rx="16" ry="3" stroke="none" fill="currentColor" opacity=".1"/>
        <g transform="rotate(${[-7,3,0,-4,7][i]} 25 38)">${trim}
        <path fill="var(--paper)" d="M7 55V35a18 18 0 0 1 36 0v20l-9-5-9 6-9-6Z"/>
        <path stroke-width="3.8" d="M19 33v3m12-3v3"/><path d="M23 40q2 2 4 0"/>
        <path stroke="#e4a59a" stroke-width="3" d="M13 39h3m18 0h3"/></g>
      </svg>`).join('')}</div>`;
  }
  function selectedDesign(n){
    return n?`class="selectedDesign" style="--left:${(n-1)*20}%;--right:${(5-n)*20}%;--center:${(3-n)*20}%"`:'';
  }
  const sheetNo=v=>String(p.versions.filter(a=>a.kind==='Brainstorm').indexOf(v)+1).padStart(2,'0');
  function sourceLabel(v){
    const parent=lookup(v.variation.id);
    return 'From '+(parent?sheetNo(parent)+' · ':'')+model.describe(v.variation);
  }
  function brainstorm(r){
    const boards=p.versions.filter(v=>v.kind==='Brainstorm');
    const parent=r.variation&&lookup(r.variation.id);
    const choice=model.selectedVariant(p);
    const n=choice?.favorite;
    const fromParent=parent&&r.variation.sha256===parent.sha256;
    const note=fromParent&&!n&&r.generator?.feedback?.trim();
    const options=boards.map(v=>opt(v.id,'Sheet '+sheetNo(v)+(v.variation?' · '+sourceLabel(v):''),r.id)).join('');
    const title=`<div class="roundBar">
      <label class="roundChoice">${icon('layers')}Sheet ${sheetNo(r)}${boards.length>1?icon('down'):''}
        <select id="round" aria-label="Brainstorm sheet" ${boards.length>1?'':'disabled'}>${options}</select></label>
      ${fromParent?`<button data-do="parentDesign" title="${e(sourceLabel(r))}" aria-label="Return to source · ${e(sourceLabel(r))}">${icon('back')}<span ${selectedDesign(r.variation.favorite)}>${image(parent.id)}</span></button>`:''}
      <button data-do="branches" aria-haspopup="dialog">${icon('branches')}Branches</button>
      ${btn('view','expand','View full sheet','data-id="'+e(r.id)+'"')}</div>`;
    const rail=Array.from({length:5},(_,i)=>`<button data-do="favorite" data-id="${i+1}" aria-label="Design ${i+1}" aria-pressed="${n===i+1}">
      ${n?`<span ${selectedDesign(i+1)}>${image(r.id)}</span>`:''}
      <span class="choiceNumber">${n===i+1?icon('tick'):String(i+1).padStart(2,'0')}</span></button>`).join('');
    const hero=n?`<div class="choiceHero">
      <div ${selectedDesign(n)}>${image(r.id)}</div>
      ${btn('cycleDesign','back','Previous design','data-id="-1"')}
      ${btn('cycleDesign','next','Next design','data-id="1"')}
      <button class="wholeSheet" data-do="allDesigns">${icon('sheet')}All five</button>
      <b aria-live="polite">${model.describe(choice)}</b>
    </div>`:'';
    return `<section class="explorer">${title}
      <div class="full brainstorm ${n?'hasPick':''}">${hero||image(r.id)}
        <div class="designRail" role="group" aria-label="Five designs">${rail}</div>
      </div>
      ${n?'':'<p>Tap a design to explore it.</p>'}
      ${note?`<details class="sourceNote">
        <summary><span ${selectedDesign(r.variation.favorite)}>${image(parent.id)}</span>
          <span><b>Previous feedback</b><span class="sourceText">${e(note)}</span></span>${icon('down')}</summary>
      </details>`:''}
    </section>`;
  }
  const branches=studioBranches({model,icon,image,selectedDesign,restoreArt,openDesign,save,
    generate:(draft,sheet,onCreated)=>generator.open(p,'wardrobe',{draft,sheet,onCreated}),
    refresh(){
      if(panel==='sheet'&&p.stage==='wardrobe')open('sheet',true);
    }
  });
  function openDesign(sheet,n){
    const slots=model.sheets(p);
    // Viewing the tree is read-only. Switch the active path only on request.
    const change=n&&sheet.favorite!==n;
    if((change||slots.wardrobe!==sheet.id)&&(slots.structure||slots.style))checkpoint('Before branching in Brainstorm');
    if(!change&&slots.wardrobe!==sheet.id)model.recordSheet(p,sheet);
    p.stage='wardrobe';
    p.sheet=sheet.id;
    if(change)model.pick(p,n);
    save();draw();open('sheet',panel==='sheet');
    $('#contents').scrollTop=0;
    $('#contents [data-do=favorite][aria-pressed=true]')?.focus({preventScroll:true});
  }
  const nextDesign=(n,step)=>1+(n-1+step+5)%5;
  function swipeDesign(start){
    if(start.pointerType!=='touch'||!start.isPrimary||start.target.closest('button'))return;
    const hero=start.currentTarget;
    hero.setPointerCapture(start.pointerId);
    hero.onpointerup=end=>{
      if(end.pointerId!==start.pointerId)return;
      const dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
      if(Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.5)
        command('cycleDesign',dx<0?'1':'-1').catch(err=>toast(err.message));
    };
    hero.onlostpointercapture=()=>{hero.onpointerup=null;};
  }
  function brainstormActions(r){
    const picked=model.complete(r);
    return `<div class="designActions">
      <button class="solid generate" data-do="generate" ${picked?'aria-label="Generate 5 variations"':''}>${icon(picked?'layers':'draw')}${picked?'5 variations':'New sheet'}</button>
      <button class="secondary" data-do="concept" ${picked?'':'disabled'}>Front &amp; back ${icon('forward')}</button>
    </div>`;
  }
  function wardrobePicks(r){
    if(r?.kind!=='Wardrobe study')return '';
    return `<h3>Choose a concept</h3><p>Read 01–05 across the top and 06–10 below. Mix numbers or choose one for all three.</p>
      <div class="fields">${model.parts.map(k=>`<label>${readable(k)}<select data-pick="${k}">
        <option value="">–</option>${Array.from({length:10},(_,i)=>opt(i+1,String(i+1).padStart(2,'0'),r.picks?.[k])).join('')}</select></label>`).join('')}</div>
      <label class="secondary upload">${icon('upload')}Import picks JSON<input id="picks" type="file" accept=".json,application/json"></label>
      <button class="solid" data-do="concept" ${model.complete(r)?'':'disabled'}>Approve concept &amp; refine ${icon('forward')}</button>`;
  }
  function writingField(id,label,text,hint){
    return `<section class="writingField"><div><label for="${id}">${e(label)}</label>
      <button data-do="write" data-id="${id}" aria-label="Expand ${e(label)}">${icon('page')}Expand</button></div>
      <textarea id="${id}" maxlength="4000" rows="3" placeholder="${e(hint)}">${e(text)}</textarea></section>`;
  }
  function direction(){
    const r=lookup(p.sheet),reviewing=model.isBoard(r)&&p.stage==='wardrobe'||
      r?.kind==='Two-view study'&&p.stage==='structure'||prod.canApprove(r)&&p.stage==='style';
    const choice=model.selectedVariant(p);
    if(choice)return writingField('notes','Feedback for '+model.describe(choice),model.feedback(p),'What should stay? What should change across the five variations?');
    if(p.stage==='wardrobe'&&r?.kind==='Brainstorm')return writingField('notes','Sheet feedback',model.feedback(p),'What should change across all five designs?');
    const hints={wardrobe:'What makes this character special? Try a mood, a silhouette or a favorite detail…',
      structure:'Any construction details to show from the front or back?',
      style:'Add details for the four-view turnaround…',motion:'Direction for all actions…'};
    return writingField('notes',reviewing?'Feedback':'Direction',model.feedback(p),
      reviewing?'What should stay? What would you change in the next version?':hints[p.stage]);
  }
  function fitWriting(field){
    if(!field.offsetWidth)return;
    const scroll=$('#contents').scrollTop;
    field.style.height='auto';
    field.style.height=field.scrollHeight+2+'px';
    $('#contents').scrollTop=scroll;
  }
  function expandWriting(id){
    const field=$('#'+id),box=$('#writing'),text=$('#writingText');
    const source=id==='revision'&&(takeFor(selected())?.sha256||$('#walkSheet')?.dataset.art)||p.sheet;
    const favorite=model.selectedVariant(p)?.favorite||(p.stage==='structure'&&model.concept(lookup(p.sheet))?.favorite);
    $('#writingTitle').textContent=field.closest('section').querySelector('label').textContent;
    $('#writingArt').innerHTML=source?`<div ${selectedDesign(favorite)}>${image(source,false,false,lookup(source)||{name:p.action})}</div>`:'';
    text.value=field.value;
    text.placeholder=field.placeholder;
    text.maxLength=field.maxLength;
    const count=()=>$('#writingCount').textContent=text.value.length+' / '+text.maxLength;
    const resize=()=>{
      const view=window.visualViewport;
      box.style.setProperty('--visibleHeight',(view?.height||innerHeight)+'px');
      box.style.setProperty('--visibleTop',(view?.offsetTop||0)+'px');
    };
    text.oninput=()=>{
      field.value=text.value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      count();
    };
    box.onclose=()=>{
      for(const event of ['resize','scroll'])window.visualViewport?.removeEventListener(event,resize);
      text.oninput=null;
      $('#writingArt').replaceChildren();
      fitWriting(field);
    };
    for(const event of ['resize','scroll'])window.visualViewport?.addEventListener(event,resize);
    $('#writingStatus').textContent='Saved on this device';
    resize();count();restoreArt();box.showModal();
    text.focus({preventScroll:true});
    text.setSelectionRange(text.value.length,text.value.length);
  }
  const copyBtn=`<button class="secondary" data-do="copy">${icon('copy')}Copy brief</button>`;
  function sheet(){
    const r=lookup(p.sheet),s=refs.get(p.style);
    const all=variants();
    const study=r?.kind==='Two-view study'&&p.stage==='structure';
    const wardrobe=p.stage==='wardrobe', concept=model.concept(r),exploring=wardrobe&&r?.kind==='Brainstorm';
    const refine=study||wardrobe&&model.isBoard(r)||p.stage==='style'&&prod.canApprove(r);
    const subject=r||(wardrobe&&p.inspiration);
    const next=p.stage==='motion'||p.stage==='style'&&locked()?['loom','Actions']:
      p.stage==='style'&&prod.canApprove(r)?['review','Review design']:null;
    return `${wardrobe&&!subject?ideas():''}${exploring?brainstorm(r):subject?`<button class="full" data-do="view" data-id="${e(subject.id)}">${concept?.favorite?`<div ${selectedDesign(concept.favorite)}>${image(subject.id)}</div>`:image(subject.id)}</button>`:''}
      <p class="sheetHint" ${exploring?'hidden':''}>${wardrobe?(model.isBoard(r)?'Refine this sheet to explore five more designs. Each sheet is saved separately.':'Explore five designs on one sheet. Pick one to develop from the front and back.'):
        p.stage==='structure'?'Review the silhouette and costume from the front and back. Keep the background white and paint the lighting into the figures.':
        p.stage==='style'?'Check the face and build across the front, three-quarter, right profile and back. Add any refinements before approving the turnaround.':
        'Use the approved sheet for this exact form. Check its SHA-256 before drawing.'}</p>
      ${wardrobe?wardrobePicks(r):p.stage==='structure'&&concept?`<section class="note">Approved · ${e(model.describe(concept))}<p>Draw the chosen design in detail from the front and back.</p><button data-do="version" data-id="${e(r.id)}">Change selection</button></section>`:''}
      ${study?`<button class="solid continueDesign" data-do="advance">Approve &amp; style ${icon('forward')}</button>`:''}
      ${wardrobe||p.stage==='structure'?'':`<button class="row" data-do="book">${icon('book')}<span><b>${s?e(s.label):'Choose a style'}</b><small>Look Book${s?' · '+s.id:''}</small></span>${icon('next')}</button>`}
      ${direction()}
      ${exploring?brainstormActions(r):p.stage==='motion'?'':`<button class="${refine?'secondary':'solid'} generate" data-do="generate">${icon('draw')}${refine?'Refine this sheet':wardrobe?'Generate 5 designs':p.stage==='structure'?'Generate front &amp; back':'Generate four views'}</button>`}
      ${next?`<button class="solid continueDesign" data-do="${next[0]}">${next[1]}${icon('forward')}</button>`:''}
      <details class="sheetTools" ${innerWidth>700?'open':''}><summary>Drawing options</summary>
      ${stageOptions()}
      ${wardrobe&&r&&p.wardrobeNotes?`<label>Original direction<textarea class="originalDirection" rows="3" maxlength="4000">${e(p.wardrobeNotes)}</textarea></label>`:''}
      ${wardrobe||p.stage==='structure'?`<div class="fields">
        <button class="secondary" data-do="view" data-id="BM07">BM07 · Hei 2 · 80%</button>
        <button class="secondary" data-do="view" data-id="D09">D09 · Ruby · 20%</button>
      </div>`:''}
      ${copyBtn}
      ${r?.sha256?`<details><summary>Source fingerprint</summary><code>${r.sha256}</code></details>`:''}
      </details>
      ${locked()?`<button class="secondary" data-do="review">Review playback ${icon('next')}</button>`:''}
      <h3 class="iterationHeader">Iterations<button data-do="history">${icon('history')}Compare versions</button></h3>
      <label class="secondary upload">${icon('upload')}Add sheet to this draft<input id="file" type="file" accept="image/webp,image/jpeg,image/png"></label>
      <p>Saved on this device with the current stage. Earlier versions remain available.</p>
      ${[...p.versions].reverse().filter(v=>v.kind!=='Action sheet').concat(all.filter(v=>v.kind!=='Installed frame'||p.id===v.id)).map(v=>artworkRow(v,'version')).join('')}`;
  }
  function clipPicker(){
    const a=pack();
    if(!a)return '';
    const names=Object.keys(a.clips);
    if(!names.length)return '<p>Sample frames are available. Install the matching pack for playback.</p>';
    return `<h3>Installed playback · ${names.length} clips</h3>
      <div class="fields"><select id="clip" aria-label="Installed clip">${names.map(k=>opt(k,readable(k),p.clip)).join('')}</select>
      <button data-do="play" class="secondary">${icon(playing?'pause':'play')}${playing?'Stop':'Play'}</button></div>
      <div id="monitor"></div>`;
  }

  const selected=()=>model.plan({...p,single:true}).actions[0];
  const gate=()=>prod.status(p,lookup(p.sheet),model.plan(p));
  const now=()=>new Date().toISOString();
  const locked=()=>prod.locked(p,lookup(p.sheet));
  const takeFor=a=>prod.matches(p,lookup(p.sheet),a)?p.takes[a.key]:null;
  const passed=a=>prod.reviewed(p,lookup(p.sheet),a);
  const progress=({passed,done,total})=>`<div class="progress"><b>${done} of ${total} reviewed</b>
    <small>${passed} checked</small><progress max="${total}" value="${done}"></progress></div>`;
  const revision=()=>writingField('revision',readable(p.action)+' feedback',p.notesByAction[p.action]||'','Describe timing, weight or details to change in the next take…');
  let keyTimer;
  function walkPanel(hd){
    const key=hd.key,walkKeys=prod.walkLock(p,key);
    const a={...hd,finish:'stride',walkKeys};
    const sheet=prod.sheetFor(p,a,key+'-keys.png');
    const next=key+(walkKeys?'-breakdowns.png':'-keys.png');
    const phases=prod.cycles[key].phases;
    const pair=key==='run'?'Push off on the toe. Both feet clear the ground in poses 4 and 8.':'Keep a support foot planted. Alternate the near and far leg on each pass.';
    return `<section class="note walkReview"><b>${readable(key)} · ${walkKeys?'Transitions':'Key poses'}</b>
      <ol class="phaseGrid">${Array.from({length:8},(_,i)=>`<li><button data-do="directPose" data-id="${next.slice(0,-4)}#${i+1}" aria-label="Direct ${walkKeys?'transition':'key'} ${i+1} · ${phases[i%4]}"><small>${i+1}</small>${phases[i%4]}</button></li>`).join('')}</ol>
      <p>Far foot leads, then near foot. ${pair}</p>
      <small>4 × 2 square cells · Transparent PNG · ${hd.ms} ms</small>
      ${sheet?`<img id="walkSheet" data-art="${e(sheet.id)}" alt="Two steps in reading order">
        <div class="compare"><figure><canvas id="walkFirst" width="512" height="512"></canvas><figcaption>Current pose</figcaption></figure>
        <figure><canvas id="walkSecond" width="512" height="512"></canvas><figcaption>Opposite step</figcaption></figure></div>
        <div class="fields"><button class="secondary" data-do="keyPlay">Pause</button>
        <button class="secondary" data-do="keyNext">Next pose</button></div>
        <p id="walkPhase"></p>
        <p>Compare both leads and the opposing arm swing. Check the shoe colors and the return to pose 1.</p>
        ${walkKeys?`<b>Keys approved · ${walkKeys.slice(0,10)}</b><button class="secondary" data-do="unlockWalk">Revisit keys</button>`:
          `<button class="solid" data-do="lockWalk" disabled>Approve these 8 keys</button>`}`:''}
      ${walkKeys?`<p>Draw a transition after each key, including 8 to 1. ${hd.count>16?'RIFE 4.6 fills '+(hd.count-16)+' extra exposures.':'All 16 drawings play directly.'}</p>`:''}
      <label class="secondary upload">${icon('upload')}Add ${next}<input type="file" id="walkFile" accept="image/png"></label>
      ${walkKeys&&prod.sheetFor(p,a,next)?'<p>Matching breakdowns saved.</p>':''}</section>`;
  }
  function previewKeys(sheet){
    if(!sheet.isConnected)return;
    const {phases,ms}=prod.cycles[p.action];
    const size=sheet.naturalWidth/4;
    if(!Number.isInteger(size)||size<=0||sheet.naturalHeight!==size*2){
      $('#walkPhase').textContent='Use a 4 × 2 grid with square cells.';
      return;
    }
    const approve=$('[data-do=lockWalk]');
    if(approve)approve.disabled=false;
    let i=0;
    const paint=()=>{
      for(const [canvas,k] of [[$('#walkFirst'),i],[$('#walkSecond'),(i+4)%8]]){
        const ctx=canvas.getContext('2d');
        ctx.clearRect(0,0,512,512);
        ctx.drawImage(sheet,(k%4)*size,Math.floor(k/4)*size,size,size,0,0,512,512);
      }
      document.querySelectorAll('.phaseGrid li').forEach((el,n)=>el.classList.toggle('playing',n===i));
      $('#walkPhase').textContent=phases[i%4]+' · '+(i+1)+' and '+((i+4)%8+1);
    };
    const play=$('[data-do=keyPlay]');
    const next=()=>{i=(i+1)%8;paint();};
    const pause=()=>{clearInterval(keyTimer);keyTimer=null;play.textContent='Play';};
    const start=()=>{keyTimer=setInterval(next,ms/8);play.textContent='Pause';};
    play.onclick=()=>keyTimer?pause():start();
    $('[data-do=keyNext]').onclick=()=>{pause();next();};
    paint();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)pause();else start();
  }
  function poseEditor(hd,finish){
    const sheets=loom.sheets(hd.key,hd.count,finish),notes=p.poseNotes?.[hd.key]||{};
    const cells=sheets.flatMap(({sheet,count},page)=>Array.from({length:count},(_,i)=>{
      const id=sheet+'#'+(i+1);
      const label=finish==='stride'?(page?'Transition after ':'Key ')+(i+1)+' · '+prod.cycles[hd.key].phases[i%4]:
        'Sheet '+(page+1)+' · Pose '+(i+1);
      return {id,label};
    }));
    const first=cells.find(c=>notes[c.id])||cells[0];
    return `<details class="poseEditor"><summary>Pose directions</summary>
      <label>Drawing<select id="poseCell">${cells.map(c=>opt(c.id,(notes[c.id]?'● ':'')+c.label,first.id)).join('')}</select></label>
      <label>Acting note<input id="poseNote" maxlength="180" placeholder="Add a detail for this drawing" value="${e(notes[first.id])}"></label>
      <p>Saved with this action. Each sheet gets its own directions on the next draw.</p></details>`;
  }
  function checks(){
    const a=selected(), hd=prod.hdAction(a), t=takeFor(a);
    const plan=model.plan(p), count=plan.actions.reduce((n,row)=>n+prod.hdAction(row).count,0);
    const staged=p.finish[a.key]||'original';
    return `<h3 class="motionTitle">ShellLoom · ${e(readable(a.key))}</h3>
      <p class="motionStats">${staged==='poised'?'24 poses · ':staged==='keyed'?'8 poses · ':''}${hd.count} frames at ${+(hd.count*1000/a.ms).toFixed(1)} fps · ${a.flip?'Mirror once':'Original facing'}<br>
      ${count.toLocaleString()} total with the 24 fps minimum.<br>${prod.outputSize} × ${prod.outputSize} px · WebP and GIF</p>
      <label>Motion pipeline · ${e(readable(a.key))}<select id="finish">${opt('original','Original drawings',staged)}${opt('stabilized','Stabilize position & color',staged)}${prod.stride(a)?opt('stride',readable(a.key)+' · 8 keys + 8 breakdowns',staged):''}${a.key==='idle'?opt('poised','Steady idle v4 · 24 key poses',staged)+opt('keyed','Steady idle v3 · 8 key poses',staged)+opt('steady','Steady idle v2 · 4 × 2 sheets',staged):''}</select></label>
      ${staged==='stride'&&locked()?walkPanel(hd):''}
      ${loom.typingBrief(a.key)?`<details class="note"><summary>Giant keys · drawing guide</summary><p>${e(loom.typingBrief(a.key))}</p></details>`:''}
      ${(staged==='keyed'||staged==='poised')?'<p>Draw one sheet for a gentle breath with both feet planted. ShellLoom checks each pose and the loop seam. In-betweens require RIFE 4.6 on the build machine.</p>':''}
      ${staged==='steady'?'<p>Steady idle v2 keeps the heels planted and reduces changes in height, shading and color. Draw eight poses per page and compare the lossless result with the original.</p>':''}
      ${staged==='stabilized'?'<p>Compare against the original. Flag regressions and keep both versions.</p>':''}
      ${poseEditor(hd,staged)}
      ${revision()}
      ${!locked()?`<button class="secondary" data-do="review">Review the turnaround ${icon('forward')}</button>`:
        `<button class="solid generate" data-do="generate" data-id="motion">${icon('draw')}Generate ${staged==='stride'?(prod.walkLock(p,a.key)?'8 breakdowns':'8 '+a.key+' keys'):e(readable(a.key))}</button>
        ${generator.desktop?'<button class="secondary generate" data-do="generate" data-id="render">Build from saved sheets</button>':''}
        <details><summary>Build from drawings</summary><p>Unzip the drawing kit. Check Sources/README.txt and put the named PNG sheets beside their briefs in HD/Sources. Run from GhostShell with ShellLoom configured.</p>
        <code>node tools/atelier/build.cjs /path/to/work</code></details>
        <button class="secondary" data-do="kit" ${plan.timingReview.length?'disabled':''}>${icon('export')}Drawing kit ZIP</button>
        <button class="secondary" data-do="build" ${plan.timingReview.length?'disabled':''}>${icon('export')}Save build plan</button>
        <label class="secondary upload">${icon('upload')}Check rendered takes<input type="file" id="take" accept=".json,.webp,.gif" multiple></label>
        <p>Select matching JSON, GIF and WebP files together. ${p.single?'Use '+e(a.key)+' for all three filenames.':'You can check several actions at once.'}</p>
        <div id="checkResult" role="status">${t?`<section class="note"><b>Passed · ${t.frames} frames</b><p>Source, timing, facing flag, unique drawings, margins and file hashes match.</p>
        <button data-do="review">${passed(a)?'Review again':'Review playback'} ${icon('forward')}</button></section>`:p.takes[a.key]?'<p>The saved take belongs to a different plan. Rebuild or restore its settings.</p>':''}</div>`}`;
  }

  // Decode only when requested. Discard frames from a stale seek or closed panel.
  let decoder, seek=0;
  function releaseDecoder(){
    seek++;
    if(decoder)decoder.close();
    decoder=null;
  }
  async function inspectFrame(){
    const slider=$('#seek'),output=$('#stillFrame');
    const token=++seek, n=Number(slider.value);
    $('#frameNo').textContent='Frame '+n+' of '+slider.max;
    try {
      if(!decoder){
        const data=await (await images.get(takeFor(selected()).sha256)).arrayBuffer();
        if(token!==seek)return;
        decoder=new ImageDecoder({data,type:'image/webp'});
      }
      const opposite=$('#oppositeFrame');
      const count=Number(slider.max);
      const pair=(n-1+count/2)%count+1;
      const stills=[];
      try{
        for(const frame of opposite?[n,pair]:[n]){
          const {image}=await decoder.decode({frameIndex:frame-1});
          stills.push(image);
          if(token!==seek)return;
        }
        for(const [i,image] of stills.entries()){
          const ctx=(i?opposite:output).getContext('2d');
          ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
          ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height);
        }
        if(opposite){
          $('#oppositeNo').textContent='Opposite · '+pair;
          $('#currentNo').textContent='Selected · '+n;
        }
      }finally{stills.forEach(image=>image.close());}
    } catch(err) {
      if(token===seek)toast('Frame unavailable. Check the full WebP.');
    }
  }
  function filmstrip(a,t,ok){
    if(!window.ImageDecoder)return '';
    const side=t.outputSize||512;
    return `<details id="inspection"><summary>Inspect individual frames</summary>
      ${prod.stride(a)?`<div class="compare">
        <figure><canvas id="stillFrame" width="${side}" height="${side}"></canvas><figcaption id="currentNo"></figcaption></figure>
        <figure><canvas id="oppositeFrame" width="${side}" height="${side}"></canvas><figcaption id="oppositeNo"></figcaption></figure></div>
        <p>Compare half a cycle apart. Check the lead foot, arm swing, floor and shoe color. Mark contacts on the selected frame.</p>
        <div class="levels">${prod.cycles[a.key].phases.map((phase,i)=>`<button data-do="seekWalk" data-id="${1+i*t.frames/8}">${phase}</button>`).join('')}</div>
        <div class="fields"><button class="secondary" data-do="swapStep">Opposite step</button>
          <button class="secondary" data-do="seekWalk" data-id="${t.frames}">Last frame</button></div>`:
        `<canvas id="stillFrame" width="${side}" height="${side}"></canvas>`}
      <label><span id="frameNo"></span><input type="range" id="seek" min="1" max="${t.frames}" value="1" aria-label="Frame"></label>
      ${prod.stride(a)&&!ok?`<div class="fields"><button class="secondary" data-do="mark" data-id="L">Left contact</button>
        <button class="secondary" data-do="mark" data-id="R">Right contact</button></div>`:''}</details>`;
  }
  function takeView(a,t){
    if(!t)return `<button class="secondary" data-do="loom">Build and check ${e(readable(a.key))} ${icon('forward')}</button>`;
    const ok=passed(a);
    return `<div class="compare"><figure><img data-art="${t.sha256}" alt="WebP playback"><figcaption>WebP · ${t.outputSize||512}</figcaption></figure>
      <figure><img data-art="${t.gifSha256}" alt="GIF playback"><figcaption>GIF · ${t.outputSize||256}</figcaption></figure></div>
      <div class="fields"><button data-do="mirror" class="secondary" aria-pressed="false">Mirror</button>
      <button data-do="background" class="secondary" aria-pressed="false">Dark canvas</button></div>
      <p>${t.frames} frames · ${t.ms/1000} s · ${t.once?'One shot':'Loop'} · ${e(t.finish==='poised'?'Steady idle v4':t.finish==='keyed'?'Steady idle v3':t.finish)}<br>Watch both directions. Verify weight, timing, color, edges and ${t.once?'recovery':'the loop seam'}.</p>
      ${filmstrip(a,t,ok)}
      ${loom.typingReview(a.key)?`<p class="note">${e(loom.typingReview(a.key))}</p>`:''}
      ${prod.stride(a)?`<label>Facing in the original playback<select id="heading" ${ok?'disabled':''}>
       ${[['','Choose direction'],['left','Left'],['right','Right']].map(([id,name])=>opt(id,name,p.signoffs[a.key]?.heading)).join('')}</select></label>
       <label>Foot contacts by frame<input id="contacts" placeholder="L… R…" value="${e(p.signoffs[a.key]?.signature===t.signature?p.signoffs[a.key].contacts:'')}" ${ok?'readonly':''}></label>
        <p>Mark each footfall in order. Frame numbers start at 1. Watch the weight shift in both directions.</p>`:''}
      ${ok?`<section class="note">${icon('tick')} Playback approved</section>`:
       `<button class="solid" data-do="sign">${icon('tick')}Approve playback</button>`}
      ${revision()}<button data-do="iterate" class="secondary">Request changes in ShellLoom</button>`;
  }
  function review(){
    const r=lookup(p.sheet), a=selected(), s=gate();
    const all=model.plan(p).actions;
    const next=all.find(item=>!passed(item)&&takeFor(item))||all.find(item=>!passed(item));
    if(!locked()&&!current()&&prod.canApprove(r)){
      return `<button data-do="view" data-id="${e(r.id)}" class="full">${image(r.id)}</button>
        <p>Check the face, proportions and details across all four views.</p>
        <button class="solid continueDesign" data-do="approve">${icon('tick')}Approve turnaround</button>
        ${direction()}
        <button class="secondary generate" data-do="generate" data-id="style">${icon('draw')}Refine turnaround</button>
        <button class="secondary" data-do="sheet">All iterations ${icon('next')}</button>
        <details class="reviewFingerprint"><summary>Source fingerprint</summary><code>${e(r.sha256)}</code></details>`;
    }
    return `${progress(s)}
      ${locked()?`<details><summary>Turnaround approved · ${e(r.sha256.slice(0,10))}</summary>
        <button data-do="view" data-id="${e(r.id)}" class="full">${image(r.id)}</button>
        <button data-do="reopen" class="secondary">Reopen design</button></details>
        <label>Playback<select id="action">${all.map(item=>opt(item.key,readable(item.key)+' · '+(passed(item)?'Approved':takeFor(item)?'Checked':'Needs build'),a.key)).join('')}</select></label>
        ${takeView(a,takeFor(a))}
        ${next&&next.key!==a.key?`<button data-do="pending" data-id="${next.key}" class="secondary">Next · ${e(readable(next.key))} ${icon('next')}</button>`:''}`:
        `${r?`<button data-do="view" data-id="${e(r.id)}" class="full">${image(r.id)}</button>`:''}
        ${prod.canApprove(r)?`<p>Check the full turnaround for consistent views, proportions, colors, outfit and accessories. Approval binds this exact file to this draft.</p>
          <code>${e(r.sha256)}</code><button class="solid" data-do="approve">${icon('tick')}Approve turnaround</button>`:
          `<p>Add the styled turnaround for this form before approving motion.</p>`}
        <button class="secondary" data-do="sheet">Revise design ${icon('next')}</button>`}
      ${!current()&&p.single&&s.done===1?`<section class="note"><b>Ready to build the full shell?</b>
        <p>Keep this approval and plan the remaining actions.</p><button data-do="fullSet">Continue to all actions ${icon('forward')}</button></section>`:''}
      ${!p.single&&passed(a)?`<button class="secondary" data-do="handoff">${icon('binder')}Send only ${e(readable(a.key))} to Binder</button>`:''}
      <h3>${p.single?'Action handoff':'Release candidate'}</h3>
      <button class="row" data-do="binder">${icon('binder')}<span>Shell Binder<small>${e(s.issue||'Metadata and sequences ready')}</small></span>${icon('next')}</button>
      ${s.graduated?`<button data-do="binder" class="solid">Ready to package ${icon('forward')}</button>`:
        `<button data-do="graduate" class="solid" ${s.ready?'':'disabled'}>Approve ${p.single?'action update':'release candidate'}</button>`}`;
  }
  function binding(){
    const s=gate();
    return `<section class="note">${progress(s)}<p>${e(s.issue||(s.graduated?'Approved for local export.':s.ready?'Ready for final review.':'Finish design and playback review.'))}</p></section>
      <button class="secondary" data-do="review">Shell Review ${icon('forward')}</button>
      ${generator.desktop&&!p.single?`<button class="solid" data-do="generate" data-id="install" ${s.graduated?'':'disabled'}>${icon('tick')}Save to ShellDex</button>`:''}
      ${p.installed?`<p>Last saved as ${e(p.installed.slug)}${p.installed.starter?' · Starters':''}</p>`:''}
      <button class="secondary" data-do="zip" ${s.graduated?'':'disabled'}>${icon('export')}Download ${p.single?'action':'pack'} ZIP</button>`;
  }
  function binder(){
    const field=(key,label,max)=>`<label>${label}<input data-meta="${key}" maxlength="${max}" value="${e(p.metadata[key])}"></label>`;
    return `<p>${p.single?'One action update · '+e(readable(p.action)):'Full shell · '+model.plan(p).actions.length+' actions'}</p>
      <div class="fields">${field('name','Shell name',120)}${field('slug','Shell ID',64)}</div>
      ${field('author','Creator',120)}${field('license','License or usage terms',64)}
      <label>Description<textarea rows="2" maxlength="2000" data-meta="bio">${e(p.metadata.bio)}</textarea></label>
      ${p.single?'<p>Sequences and idle variants stay in the full pack.</p>':`<label>Custom sequences<textarea data-meta="sequences" maxlength="8000" rows="3" placeholder="Morning = idle, walk, idle">${e(p.metadata.sequences)}</textarea></label>
      <p>One sequence per line. Use action IDs in this export. Sequences travel in sequences.json beside the manifest.</p>`}
      <details><summary>Included actions</summary><p>${model.plan(p).actions.map(a=>e(a.key)).join(', ')}</p></details>
      <div id="binding" aria-live="polite">${binding()}</div>
      <p>Export creates a local archive with media and review records. Installed shells stay unchanged.</p>`;
  }

  async function drawingKit(p,job){
    const r=lookup(p.sheet,p), plan=prod.buildPlan(p,r,model.plan(p),loom);
    const text=(value)=>new Blob([value+'\n'],{type:'text/plain'});
    const items=[['plan.json',text(JSON.stringify(plan,null,2))]];
    const notes=p.notes;
    const version=p.versions.find(v=>v.id===r.id);
    const source=version?await images.get(r.id):null;
    const bundled=source?.type==='image/png';
    if(bundled)items.push(['Sources/approved.png',source,r.sha256]);
    const instructions=bundled?'Approved source included.':'Put the original '+(r.source||r.name)+' in Sources/approved.png without re-encoding it.';
    items.push(['Sources/README.txt',text([instructions,'Required SHA-256 '+r.sha256,
      'Review and edit each brief in HD/Sources. Save the corresponding transparent PNG alongside it.',
      ...plan.actions.filter(a=>a.finish==='stride').map(({key})=>`Review ${key}-keys.png before making ${key}-breakdowns.png. Approve the eight keys in ShellLoom and re-export the kit, or record the reviewed PNG SHA-256 in the ${key} action’s walkKeys field. Check both steps before approving playback.`),
      'Run node tools/atelier/build.cjs /path/to/work from GhostShell with ShellLoom configured.'].filter(Boolean).join('\n'))]);
    for(const [i,a] of plan.actions.entries()){
      job.report('Collecting '+a.key,i,plan.actions.length);
      for(const page of AtelierGeneration.pages({...plan,actions:[a]},notes,loom)){
        const stem='HD/Sources/'+page.name.slice(0,-4);
        const match=prod.sheetFor(p,a,page.name);
        const prompt=match?await images.get('brief-'+match.id):null;
        items.push([stem+'.txt',prompt||text(page.brief)]);
        if(match)items.push([stem+'.png',await images.get(match.id),match.sha256]);
      }
    }
    const blob=await prod.archive(items,job.report,job.signal);
    job.signal.throwIfAborted();
    download((plan.slug||'atelier')+'-drawings.zip',blob);
    return {message:'Drawing kit exported.'};
  }
  function download(filename,blob){
    const link=document.createElement('a');
    link.download=filename;
    link.href=URL.createObjectURL(blob);
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  async function importTakes(project,files,job,manual=false){
    const r=lookup(project.sheet,project);
    const actions=model.plan(project).actions.filter(a=>files.some(f=>f.name.split('.')[0]===a.key));
    if(!actions.length)throw Error('No files match this export scope.');
    const issues=[];
    let changed=0,backedUp=false;
    for(const [i,a] of actions.entries()){
      job.signal.throwIfAborted();
      if(manual)job.report('Checking '+a.key,i,actions.length);
      let take;
      try{take=await prod.accept(project,r,a,files,images);}
      catch(err){issues.push(a.key+' — '+err.message);continue;}
      job.signal.throwIfAborted();
      if(project.takes[a.key]?.report===take.report)continue;
      if(project.takes[a.key]&&!backedUp){
        if(!await checkpoint('Before replacing playback',project))throw Error('Could not back up the previous take.');
        backedUp=true;
      }
      delete project.signoffs[a.key];delete project.graduation;
      project.takes[a.key]=take;
      project.stage='motion';
      await job.publish();
      changed++;
    }
    if(changed)await checkpoint(actions.length===1?readable(actions[0].key)+' checked':changed+' actions checked',project);
    const message='Passed '+(actions.length-issues.length)+' of '+actions.length+' checks.';
    if(issues.length)throw Error([message,...issues].join('\n'));
    return {destination:'loom',message};
  }
  function motion(){
    const actions=loom.plan({profile:p.profile}).actions;
    const a=actions.find(a=>a.key===p.action);
    const {total,timingReview}=model.plan(p);
    const count=a.base*(p.overrides[a.key]||p.multiplier);
    const levels=[1,2,3,4,5];
    return `<h3 class="motionTitle">New animation</h3>
      <div class="fields"><label>Action<select id="action">${actions.map(r=>opt(r.key,readable(r.key),a.key)).join('')}</select></label>
      <label>Export scope<select id="scope">${opt('all','All '+actions.length,p.single?'one':'all')}${opt('one','One action',p.single?'one':'all')}</select></label></div>
      <details class="budget" ${innerWidth>700||timingReview.length?'open':''}><summary>${readable(p.profile)} · ${count/a.base}× · ${prod.hdAction({...a,count}).count} frames</summary>
      <div class="fields"><label>Profile<select id="profile">${['general','male','adult_stage'].map(k=>opt(k,readable(k),p.profile)).join('')}</select></label>
      <label>This action<select id="override"><option value="">Default</option>${levels.map(n=>opt(n,n+'×',p.overrides[a.key])).join('')}</select></label></div>
      <label>Default drawings per action</label><div class="levels">${levels.map(n=>`<button data-do="factor" data-id="${n}" aria-pressed="${p.multiplier===n}">${n}×</button>`).join('')}</div>
      <section class="note"><b>${e(readable(a.key))} · ${count} base exposures</b><p>${a.ms/1000} s · ${a.once?'One shot':'Loop'} · ${a.anchor} anchor</p>
      ${total.toLocaleString()} planned exposures${timingReview.length?`<p>Check exposures below 20 ms for ${e(timingReview.join(', '))}.</p>`:''}</section>
      <div class="fields"><button class="secondary" data-do="sprites">${icon('sprites')}Sheets</button>
      <button class="solid" data-do="motionPlan">Review plan${icon('forward')}</button></div></details>
      ${checks()}${clipPicker()}`;
  }
  function sprites(){
    const k=sampleKey(), a=pack(),s=a?.samples[k];
    const action=prod.hdAction(selected());
    const pages=loom.sheets(action.key,action.count,p.finish[action.key]);
    const drawings=p.versions.filter(v=>v.kind==='Action sheet'&&v.action===p.action);
    return drawings.map(v=>`<button class="row" data-do="view" data-id="${v.id}">${image(v.id)}<span>${e(v.name)}</span></button>`).join('')+(s?`<h3>Installed samples</h3>
      <select aria-label="Sampled animation" id="sample">${Object.keys(a.samples).map(c=>opt(c,readable(c),k)).join('')}</select>
      <div class="sample"><div id="frame" style="background-image:url(${sampleUrl(s.name)});background-size:${s.frames.length*100}% 100%"></div></div>
      ${strip(k)}<input type="range" min="0" max="${s.frames.length-1}" value="0" id="scrub" aria-label="Sample frame">
      <p id="position">Frame 1 of ${s.count} · ${s.ms/1000} s</p>`:'')+
      `<h3>Production sheets · ${e(readable(action.key))}</h3><p>${pages.reduce((n,page)=>n+page.count,0)} drawings · ${action.ms/1000} s · ${pages.length} ${pages.length===1?'sheet':'sheets'}</p>
      ${pages.map(page=>`<div class="grid" style="grid-template-columns:repeat(${page.cols},1fr)">${Array.from({length:page.count},(_,i)=>`<span>${i+1}</span>`).join('')}</div><small>${e(page.sheet)}.png · ${page.cols} × ${page.rows}</small>`).join('')}
      <button class="secondary" data-do="loom">Edit actions ${icon('forward')}</button>`;
  }
  function exportPlan(){
    const draft=model.exportDraft(p);
    return `${stageOptions()}<section class="note"><b>${e(p.name)}</b><p>${e(loom.summary(draft))}</p>
      <button data-do="loom">Edit action plan${icon('forward')}</button></section>
      ${direction()}<label>Drawing brief<textarea id="brief" readonly rows="8">${e(draft.brief)}</textarea></label>
      <div class="fields">${copyBtn}<button class="solid" data-do="save">${icon('export')}Save JSON</button></div>
      <p>The draft includes references, drawing counts and sheet layouts. Keep the source images alongside it. Approval, rendering and installation happen separately.</p>`;
  }
  function help(){
    return `<p>Drag the canvas to pan. Drag a card by its title to arrange it. Use the wheel or pinch to zoom around the pointer. At a distance, select a card to focus it.</p>
      ${[['Fit canvas','0'],['Zoom in or out','+ / −'],['Pan tool','H'],['Hide controls','F'],['Switch shells','⌘ / Ctrl + K'],['Close panel','Esc']].map(([k,v])=>`<div class="row"><span>${k}</span><kbd>${v}</kbd></div>`).join('')}
      <button class="secondary" data-do="reset">Reset card positions</button>
      <h3>From design to animation</h3>
      <p>Pick one design in Brainstorm and add feedback to explore five variations. When ready, review front and back, pick a style in Look Book, then refine and approve a separate four-view turnaround. Review idle playback before the full action set.</p>`;
  }
  function applyLayout(){
    const page=fullPage&&!!panel&&panel!=='book';
    const layoutTitle=fullPage?'Use side panels':'Use full-page editors';
    for(const button of document.querySelectorAll('[data-do=layout]')){
      button.title=layoutTitle;
      button.setAttribute('aria-label',layoutTitle);
      button.innerHTML=icon(fullPage?'sidebar':'page');
    }
    $('#panel').classList.toggle('is-page',page);
    $('#panel').dataset.tool=panel;
    $('#pageProject').textContent=p.name;
    const back=trail.at(-1)?.key;
    $('#returnPage').title='Back to '+(back?titles[back]:'canvas')+' (Esc)';
    $('#returnPage').setAttribute('aria-label',$('#returnPage').title);
    const close=$('#panel [data-do=close]');
    close.title=page?'Return to canvas':'Close panel (Esc)';
    close.setAttribute('aria-label',close.title);
    for(const el of document.querySelectorAll('#stage,#chrome,#tools,#minimal'))el.inert=page||panel==='book';
    canvas.panel(!!panel&&!page&&panel!=='book');
  }
  function monitor(){
    const target=$('#monitor');
    if(!target)return;
    target.innerHTML=innerWidth>=920&&!fullPage?'':playing?`<img src="${e(movie(p.clip))}" alt="${e(readable(p.clip))}">`:strip(sampleKey());
  }
  // Keep a single set of controls mounted when switching between the drawer
  // and the wide workspace, including unsaved review fields and live playback.
  function groupEditor(body,key){
    const nodes=[...body.children];
    const art=body.querySelector(':scope > .full');
    const playback=body.querySelector(':scope > .compare');
    let preview=[],extra='';
    if(key==='sheet'||key==='review'){
      if(playback)preview=[playback,playback.nextElementSibling];
      else if(body.querySelector('.explorer'))preview=[body.querySelector('.explorer')];
      else if(body.querySelector('.ideaSheet'))preview=[body.querySelector('.ideaSheet')];
      else if(art)preview=[art,...nodes.filter(n=>n.matches('code,details:not(.reviewFingerprint):has(code)'))];
      else if(lookup(p.sheet))extra=`<button class="full" data-do="view" data-id="${e(p.sheet)}">${image(p.sheet)}</button>`;
      else extra=`<h3>Drawing references</h3>`+loom.structureRefs.map(id=>
        `<button data-do="view" data-id="${e(id)}" class="studyRef">${image(id)}<span>${e(id)} · ${e(refs.get(id).label)}</span></button>`).join('');
    }else if(key==='sprites'&&body.querySelector('#position')){
      preview=nodes.slice(0,nodes.indexOf(body.querySelector('#position'))+1);
    }else if(key==='loom'){
      preview=nodes.slice(0,nodes.findIndex(n=>n.matches('h3')&&n!==nodes[0]));
    }else if(key==='export'){
      preview=nodes.slice(0,nodes.indexOf(body.querySelector('#brief').parentElement));
    }else if(key==='binder'){
      preview=nodes.slice(0,nodes.indexOf(body.querySelector('#binding')));
    }else if(key==='outfits'&&lookup(p.sheet)){
      extra=`<button class="full" data-do="view" data-id="${e(p.sheet)}">${image(p.sheet)}</button>`;
    }else return;
    const visual=document.createElement('div'),fields=document.createElement('div');
    visual.className='workPreview'+(extra?' supplemental':'');
    fields.className='workFields';
    if(extra)visual.innerHTML=extra;
    visual.append(...preview);
    fields.append(...nodes.filter(n=>!preview.includes(n)));
    body.replaceChildren(visual,fields);
  }
  function goBack(){
    const previous=fullPage&&trail.pop();
    open(previous?.key||'',false,true);
    if(previous)$('#contents').scrollTop=previous.scroll;
  }
  function open(key,keep=false,returning=false) {
    editorRevision++;
    releaseDecoder();
    clearInterval(keyTimer);
    keyTimer=null;
    if(key===panel && !keep)key='';
    if(!key)trail.length=0;
    else if(panel&&key!==panel&&!returning){
      const earlier=trail.findIndex(item=>item.key===key);
      if(earlier>=0)trail.length=earlier;
      else trail.push({key:panel,scroll:$('#contents').scrollTop});
    }
    if(!panel&&key)focusBefore=document.activeElement;
    panel=key;
    $('.brand [data-do=history]').setAttribute('aria-expanded',key==='history');
    $('#panel').hidden=!key;
    $('#title').textContent=titles[key]||'';
    showSteps();
    document.querySelectorAll('article').forEach(el=>el.classList.toggle('active',key===el.id));
    $('#panel').classList.toggle('is-book',key==='book');
    applyLayout();
    const body=$('#contents'),scroll=keep?body.scrollTop:0;
    if(!key){
      body.replaceChildren();
      if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
      return;
    }
    if(key==='book'){showBook(body);return;}
    body.innerHTML=({projects:projectForm,history:historyPanel,outfits,sheet,loom:motion,sprites,review,binder,help,export:exportPlan})[key]();
    groupEditor(body,key);
    body.querySelectorAll('.writingField textarea').forEach(fitWriting);
    body.querySelector('.choiceHero')?.addEventListener('pointerdown',swipeDesign);
    $('#inspection')?.addEventListener('toggle',ev=>ev.target.open?inspectFrame():releaseDecoder());
    $('#walkSheet')?.addEventListener('load',ev=>previewKeys(ev.target),{once:true});
    if(key==='projects')listProjects('');
    if(key==='history')listHistory();
    if(key==='loom')monitor();
    restoreArt();
    body.scrollTop=scroll;
    if(!keep&&fullPage)$('#title').focus({preventScroll:true});
    if(!keep&&innerWidth>=800)body.querySelector('input[type=search]')?.focus({preventScroll:true});
  }


  function update(redraw=true) {
    save();if(redraw)draw();if(panel)open(panel,true);
  }
  function chooseClip(key) {
    p.clip=key;
    playing=false;
    if(loom.plan({profile:p.profile}).actions.some(a=>a.key===key))p.action=key;
    update();
  }
  function saveDraft(){
    const draft=model.exportDraft(p);
    const filename='ShellAtelier-'+p.name.replace(/[^\w-]+/g,'-')+'-'+(p.single?p.action:'all')+'.json';
    download(filename,new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));
  }
  // Keep only identifiers in completed jobs. Opening an older drawing must
  // not replace a newer selection in the same draft.
  function resultLink({id,action,sheet,stage},destination,{branchId,version}={}){
    return ()=>{
      if($('#branches').open)$('#branches').close();
      if(p.id!==id)select(id);
      if(p.id!==id)return toast('This draft is no longer available.');
      if(version){
        open('history',true);
        $('#comparison').dataset.version=version;
        return;
      }
      if(branchId)return branches.open(p,branchId);
      if(sheet&&p.sheet!==sheet&&destination!=='binder'){
        if(!lookup(sheet))return open('history',true);
        if(stage!=='motion'||p.design?.id!==sheet)return view(sheet);
        p.sheet=sheet;p.stage=stage;
      }
      if(stage==='motion'&&loom.plan({profile:p.profile}).actions.some(a=>a.key===action))p.action=action;
      draw();open(destination,true);$('#contents').scrollTop=0;
    };
  }
  // The job owns its source draft. Publish each finished page independently.
  function enqueue(label,execute,{branch,work=structuredClone(p)}={}){
    p.sheets??=model.sheets(p);
    work.sheets??=model.sheets(work);
    if(!save())return;
    const original=p,started=editorRevision;
    let before=structuredClone(work);
    tasks.add(work.name,label,async job=>{
      let archived;
      job.publish=async()=>{
        job.signal.throwIfAborted();
        const live=p.id===work.id?p:read('project.'+work.id);
        const next=!archived&&live&&mergeAtelierResult(before,structuredClone(work),live);
        if(!next){
          archived=await checkpoint(label+' · background result',work);
          if(!archived)throw Error('Could not save this result to version history.');
          job.open=resultLink(work,'history',{version:archived.number});
          return;
        }
        if(!write('project.'+work.id,next))throw Error('Could not save the background result.');
        if(live===p){
          for(const key of ['walkLock','runLock','graduation'])if(!(key in next))delete p[key];
          Object.assign(p,next);
        }
        before=structuredClone(work);
        job.open=resultLink(work,work.stage==='motion'?'sprites':'sheet');
      };
      try{
        const result=await execute(work,job);
        job.signal.throwIfAborted();
        if(archived)return {message:'Draft changed. Saved separately as version '+archived.number+'.',open:job.open};
        if(!result.destination)return result;
        const show=resultLink(work,result.destination,{branchId:branch&&result.created});
        if(p===original&&started===editorRevision&&!document.querySelector('dialog[open]:not(#branches)')){
          if(branch)branch.onCreated(lookup(result.created));
          else if(!$('#branches').open)show();
        }
        return {message:result.message,open:show};
      }finally{delete job.publish;}
    });
  }
  async function addSheet(project,version,branch,job){
    const action=version.action;
    if(branch){
      // Preserve the editor's path, including older drafts without explicit slots.
      project.sheets=model.sheets(project);
    }else{
      if(action&&project.takes[action]){
        if(!await checkpoint('Before revising '+readable(action),project))throw Error('Could not back up the previous take.');
        delete project.signoffs[action];
        delete project.takes[action];
        delete project.graduation;
      }
      if(prod.stride({key:action})&&version.name===action+'-keys.png'&&version.sha256!==prod.walkLock(project,action))delete project[action+'Lock'];
      if(action)project.stage='motion';
      else{
        model.recordSheet(project,version);
        project.sheet=version.id;
      }
    }
    project.versions.push(version);
    await job.publish();
  }
  const generator=atelierDialog({model,images,prod,loom,lookup,readable,src,reference,image,selectedDesign,restoreArt,
    read,write,enqueue,addSheet,checkpoint,accept:importTakes});
  async function command(key,id) {
    if(key==='generate')return generator.open(p,id||p.stage).catch(err=>toast(err.message));
    if(Object.hasOwn(titles,key))return open(key);
    switch(key) {
      case 'compare':$('#contents').scrollTop=0;return compareVersion(Number(id));
      case 'approve':{
        const r=lookup(p.sheet);
        if(!prod.canApprove(r))return;
        if(!$('#contents .full img')?.naturalWidth)return toast('Load the turnaround before approving it.');
        p.design={id:r.id,sha256:r.sha256,date:now()};
        delete p.graduation;
        checkpoint('Turnaround approved');
        update();break;
      }
      case 'reopen':{
        const project=p,design=p.design;
        if(!await checkpoint('Before reopening design')||p!==project||p.design!==design)return;
        delete p.design;delete p.walkLock;delete p.runLock;delete p.graduation;p.signoffs={};p.stage='style';
        save();draw();open('sheet');break;
      }
      case 'directPose':{
        const cell=$('#poseCell');
        cell.closest('details').open=true;
        cell.value=id;
        cell.dispatchEvent(new Event('change',{bubbles:true}));
        $('#poseNote').focus();
        break;
      }
      case 'lockWalk':{
        const sheet=lookup($('#walkSheet')?.dataset.art);
        if(!locked()||!sheet||sheet.approved!==p.design.sha256||sheet.action!==p.action||!prod.stride(selected()))return;
        p[p.action+'Lock']={sha256:sheet.sha256,approved:p.design.sha256,date:now()};
        checkpoint(readable(p.action)+' keys approved');
        update();break;
      }
      case 'unlockWalk':{
        const action=p.action,lock=p[action+'Lock'];
        if(!await checkpoint('Before revisiting '+action+' keys')||p.action!==action||p[action+'Lock']!==lock)return;
        delete p[action+'Lock'];delete p.signoffs[action];delete p.graduation;update();break;
      }
      case 'pending':p.action=id;update();break;
      case 'mirror':case 'background':{
        const active=$('.compare').classList.toggle(key);
        $('#inspection .compare')?.classList.toggle(key,active);
        $(`[data-do=${key}]`).setAttribute('aria-pressed',active);
        break;
      }
      case 'seekWalk':case 'swapStep':{
        const slider=$('#seek'),count=Number(slider.max);
        slider.value=key==='swapStep'?(Number(slider.value)-1+count/2)%count+1:Number(id);
        inspectFrame();break;
      }
      case 'mark':{
        const field=$('#contacts');
        field.value=(field.value.trim()+' '+id+$('#seek').value).trim();
        break;
      }
      case 'sign':{
        const a=selected(),t=takeFor(a);
        if(!t)return;
        if([...document.querySelectorAll('.compare img')].filter(img=>img.naturalWidth).length!==2)return toast('Load both previews before approval.');
        const contacts=$('#contacts')?.value.trim()||'';
        const heading=$('#heading')?.value||'';
        const issue=prod.gaitError(a,contacts,heading,t.frames,t.finish);
        if(issue)return toast(issue);
        p.signoffs[a.key]={signature:t.signature,contacts,heading,date:now()};
        checkpoint(readable(a.key)+' approved');
        update();break;
      }
      case 'iterate':{
        const project=p,take=p.takes[p.action],action=p.action;
        if(!await checkpoint('Changes requested · '+readable(action))||p!==project||action!==p.action||take!==p.takes[action])return;
        delete p.signoffs[p.action];delete p.graduation;delete p.takes[p.action];
        save();draw();open('loom');$('#revision').focus();break;
      }
      case 'graduate':{
        const s=gate();
        if(!s.ready)return;
        p.graduation={identity:s.identity,date:now()};
        save();draw();open('binder');break;
      }
      case 'kit':return enqueue('Drawing kit',drawingKit);
      case 'build':
        try{
          const plan=prod.buildPlan(p,lookup(p.sheet),model.plan(p),loom);
          download('plan.json',new Blob([JSON.stringify(plan,null,2)+'\n'],{type:'application/json'}));
        }catch(err){toast(err.message);}
        break;
      case 'zip':return enqueue('Shell Binder',async (snap,job)=>{
        const blob=await prod.bind(snap,lookup(snap.sheet,snap),model.plan(snap),images,job.report,job.signal);
        job.signal.throwIfAborted();
        download(snap.metadata.slug+(snap.single?'-'+snap.action:'')+'.zip',blob);
        return {message:'Reviewed files exported.'};
      });
      case 'step':goToStep(id);break;
      case 'handoff':
        if(p.single||!passed(selected()))return;
        p.single=true;
        goToStep('binder');break;
      case 'fullSet':
        if(!p.single||gate().done!==1)return;
        p.single=false;delete p.graduation;
        goToStep('loom');break;
      case 'more':{
        const b=$('#moreActions');
        b.setAttribute('aria-expanded',b.getAttribute('aria-expanded')!=='true');
        break;
      }
      case 'new':{
        const fresh=model.create('','');
        prod.setup(fresh);
        const flow=model.workflow(fresh,prod);
        $('#creationPreview').innerHTML=`<div class="stepStrip">${nodeStrip(flow)}</div><p>Start with five designs on one sheet. Your draft is saved on this device.</p>`;
        $('#newShell').showModal();
        break;
      }
      case 'cancelCreate':$('#newShell').close();break;
      case 'layout':
        fullPage=!fullPage;
        write('layout',fullPage?'page':'panel');
        applyLayout();
        if(panel==='loom')monitor();
        if(!panel)toast(fullPage?'Editors open full page':'Editors open in a side panel');
        break;
      case 'return':goBack();break;
      case 'close':open('');break;
      case 'write':expandWriting(id);break;
      case 'finishWriting':$('#writing').close();break;
      case 'close-view':$('#viewer').close();break;
      case 'home':canvas.fit();break;
      case 'reset':canvas.reset();break;
      case 'plus':case 'minus':case 'actual':canvas.step(key==='plus'?1:key==='minus'?-1:0);break;
      case 'pan':$('[data-do=pan]').setAttribute('aria-pressed',canvas.toggle());break;
      case 'minimal':open('');document.body.classList.toggle('minimal');break;
      case 'select':select(id);break;
      case 'view':view(id);break;
      case 'branches':branches.open(p);break;
      case 'parentDesign':{
        const source=lookup(p.sheet)?.variation,parent=source&&lookup(source.id);
        if(!parent||source.sha256!==parent.sha256)return toast('Source sheet unavailable.');
        openDesign(parent,source.favorite);break;
      }
      case 'cycleDesign':case 'allDesigns':case 'favorite':{
        const n=key==='cycleDesign'?nextDesign(lookup(p.sheet).favorite,Number(id)):key==='allDesigns'?0:Number(id);
        model.pick(p,n);
        update();
        const focus=key==='cycleDesign'?'[data-do=cycleDesign][data-id="'+id+'"]':
          n?'[data-do=favorite][aria-pressed=true]':'[data-do=favorite]';
        $('#contents '+focus)?.focus({preventScroll:true});
        break;
      }
      case 'concept':
        if(!$('#contents .full img')?.naturalWidth)return toast('Load the design sheet before approving it.');
        model.approveConcept(p);
        checkpoint('Concept approved');
        update();$('#contents').scrollTop=0;break;
      case 'version':
        if(!current()&&!Object.values(model.sheets(p)).includes(id))model.recordSheet(p,lookup(id));
        p.sheet=id;
        p.stage=model.isBoard(lookup(id))?'wardrobe':lookup(id).kind==='Two-view study'?'structure':'style';
        update();$('#contents').scrollTop=0;break;
      case 'advance':
        if(p.stage==='structure'&&lookup(p.sheet)?.kind==='Two-view study'){
          p.structure={id:p.sheet,sha256:lookup(p.sheet).sha256,date:now()};
          checkpoint('Front and back approved');
        }
        p.stage=p.stage==='structure'?'style':'motion';
        save();draw();open(p.stage==='style'?'book':'loom');break;
      case 'motionPlan':p.stage='motion';save();open('export');break;
      case 'factor':p.multiplier=Number(id);update();break;
      case 'save':saveDraft();break;
      case 'copy':{
        const text=model.exportDraft(p).brief;
        Promise.resolve().then(()=>navigator.clipboard.writeText(text)).then(()=>toast('Brief copied.')).catch(()=>{
          if(panel!=='export')open('export');
          $('#brief').select();toast('Copy the selected brief.');
        });break;
      }
      case 'play':if(!pack()?.clips[p.clip])return;playing=!playing;playback();if(panel==='loom')open('loom',true);break;
      case 'prev':case 'next':{
        const list=[...new Set([...Object.keys(pack().samples),...Object.keys(pack().clips)])];
        const i=(list.indexOf(p.clip)+(key==='prev'?-1:1)+list.length)%list.length;
        chooseClip(list[i]);break;
      }
    }
  }
  document.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-do]');
    if(el?.dataset.do!=='more')$('#moreActions').setAttribute('aria-expanded','false');
    if(el)command(el.dataset.do,el.dataset.id).catch(err=>toast(err.message));
    if(ev.target===$('#viewer'))$('#viewer').close();
  });
  document.addEventListener('submit',async ev=>{
    ev.preventDefault();
    const name=ev.target.elements.name.value.trim();
    if(!name)return;
    if(ev.target.id==='checkpoint'){
      const button=ev.target.querySelector('button');
      button.disabled=true;
      try{
        await images.checkpoint(p,name,false);
        if(button.isConnected)open('history',true);
      }catch{toast('Could not save a version. Check available storage.');}
      finally{button.disabled=false;}
      return;
    }
    const outfit=ev.target.id==='outfit';
    const item={id:crypto.randomUUID(),name:outfit?p.name+' · '+name:name};
    if(outfit)item.parent=p.id;
    const draft=model.create(item.id,item.name);
    if(ev.target.id==='create')draft.wardrobeNotes=ev.target.elements.direction.value.trim();
    if(outfit){
      draft.style=p.style;draft.parent=p.id;draft.profile=p.profile;draft.multiplier=p.multiplier;
      const source=lookup(p.sheet);
      if(source){
        const {id,kind,name,sha256}=source;
        draft.inspiration={id,kind,name,sha256};
      }
    }
    addDraft(draft,outfit?'Outfit started':'Draft created');
    if(ev.target.id==='create'&&p.id===item.id){
      $('#newShell').close();
      ev.target.reset();
    }
  });
  document.addEventListener('input',({target:t})=>{
    if(t.closest('#contents,#writing,#branches')&&!t.closest('#generator'))editorRevision++;
    if(t.dataset.search==='projects')listProjects(t.value);
    if(t.dataset.meta){
      p.metadata[t.dataset.meta]=t.value;
      delete p.graduation;
      save();
      $('#binding').innerHTML=binding();
      if(!current()){drawFlow();showSteps();return;}
      const s=gate();
      $('#binder .gateLine').firstChild.textContent=s.issue?'Edit metadata':p.single?'Action update':'Prepare pack';
      if(locked())$('#review .gateLine').firstChild.textContent=s.done+' of '+s.total+' reviewed';
    }
    if(t.id==='poseNote'){
      const cell=$('#poseCell'),option=cell.selectedOptions[0];
      p.poseNotes||={};
      const notes=p.poseNotes[p.action]||={};
      if(t.value.trim())notes[cell.value]=t.value;
      else delete notes[cell.value];
      option.textContent=(notes[cell.value]?'● ':'')+option.textContent.replace(/^● /,'');
      save();
    }
    if(t.matches('.writingField textarea')&&!$('#writing').open)fitWriting(t);
    if(t.matches('.originalDirection')){p.wardrobeNotes=t.value;save();}
    if(t.id==='revision'){p.notesByAction[p.action]=t.value;save();}
    if(t.id==='notes'){
      model.setFeedback(p,t.value);save();
      if($('#brief'))$('#brief').value=model.exportDraft(p).brief;
    }
    if(t.id==='seek')inspectFrame();
    if(t.id==='scrub'){
      const s=pack().samples[sampleKey()];
      $('#frame').style.backgroundPosition=(100*t.value/Math.max(1,s.frames.length-1))+'% center';
      $('#position').textContent='Frame '+(1+s.frames[t.value])+' of '+s.count+' · '+s.ms/1000+' s';
    }
  });
  document.addEventListener('change',async({target:t})=>{
    const value=t.value;
    const board=lookup(p.sheet);
    if(t.dataset.pick&&model.parts.includes(t.dataset.pick)&&board?.kind==='Wardrobe study'){
      board.picks||={};
      if(value)board.picks[t.dataset.pick]=Number(value);
      else delete board.picks[t.dataset.pick];
      delete board.concept;
      model.recordSheet(p,board);
      return update();
    }
    switch(t.id){
      case 'round':return command('version',value);
      case 'picks':{
        const file=t.files[0];
        if(!file||board?.kind!=='Wardrobe study')return;
        t.value='';
        if(file.size>1024*1024)return toast('Choose a picks JSON smaller than 1 MB.');
        try{
          const doc=JSON.parse(await file.text());
          if(board!==lookup(p.sheet)||p.stage!=='wardrobe')return;
          model.importPicks(board,doc);
          model.recordSheet(p,board);
          toast('Picks loaded. Review the numbers before approval.');
        }catch(err){return toast(err.message);}
        break;
      }
      case 'poseCell':
        $('#poseNote').value=p.poseNotes?.[p.action]?.[value]||'';
        return;
      case 'action':p.action=value;if(pack()?.clips[value]){playing=false;p.clip=value;}break;
      case 'take':{
        const files=Array.from(t.files);
        t.value='';
        if(files.length)enqueue('Check playback',(project,job)=>importTakes(project,files,job,true));
        return;
      }
      case 'finish':p.finish[p.action]=value;break;
      case 'stageSelect':{
        const slots=model.sheets(p),wardrobe=lookup(slots.wardrobe);
        if(value==='structure'&&!slots.structure&&wardrobe&&!model.concept(wardrobe)){
          t.value=p.stage;
          return toast('Pick a design and choose Front & back in Brainstorm.');
        }
        if(!current()){
          p.sheets=slots;
          const source={wardrobe:slots.wardrobe,structure:slots.structure||slots.wardrobe,
            style:slots.style||slots.structure,motion:slots.style};
          if(source[value])p.sheet=source[value];
        }
        p.stage=value;break;
      }
      case 'profile':p.profile=value;p.overrides={};p.action='idle';break;
      case 'scope':p.single=value==='one';break;
      case 'override':if(value)p.overrides[p.action]=+value;else delete p.overrides[p.action];break;
      case 'clip':case 'sample':chooseClip(value);return;
      case 'walkFile':case 'file':{
        const file=t.files[0],stride=t.id==='walkFile',destination=panel;
        const stage=stride?'motion':p.stage;
        if(stage==='motion'&&!locked())return toast('Approve a turnaround before adding action sheets.');
        if(!file)return;
        t.value='';
        if(stride&&file.type!=='image/png')return toast('Use a transparent PNG.');
        const kinds={wardrobe:'Brainstorm',structure:'Two-view study',style:'Styled turnaround',motion:'Action sheet'};
        return enqueue('Import '+file.name,async (project,job)=>{
          job.report('Saving '+file.name);
          const action=project.action,walkKeys=prod.walkLock(project,action);
          const version=await images.save(file,kinds[stage]);
          job.signal.throwIfAborted();
          const subject=lookup(project.sheet,project);
          if(stage==='structure'&&model.concept(subject))version.wardrobe=model.concept(subject);
          if(version.kind==='Action sheet'){
            version.action=action;
            version.approved=project.design.sha256;
            if(stride)version.name=action+(walkKeys?'-breakdowns.png':'-keys.png');
            if(prod.stride({key:action})&&version.name===action+'-breakdowns.png')version.walkKeys=walkKeys;
          }
          await addSheet(project,version,false,job);
          await checkpoint('Added '+version.name,project);
          return {destination,message:'Sheet saved locally.'};
        });
      }
      default:return;
    }
    update();
  });
  document.addEventListener('keydown',ev=>{
    if($('#taskHistory').open||$('#branches').open||$('#writing').open||$('#viewer').open||$('#generator').open||$('#newShell').open)return;
    const key=ev.key.toLowerCase();
    if(key==='escape'&&$('#moreActions').getAttribute('aria-expanded')==='true'){
      $('#moreActions').setAttribute('aria-expanded','false');$('#moreActions').focus();return;
    }
    if((ev.metaKey||ev.ctrlKey)&&key==='s'){
      ev.preventDefault();
      if(panel!=='history')open('history');
      $('#checkpoint input').focus();
      return;
    }
    if((ev.metaKey||ev.ctrlKey)&&key==='k'){ev.preventDefault();open('projects');return;}
    if(key==='escape'){goBack();return;}
    if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.target.matches('input,textarea,select'))return;
    if(ev.target.matches('[data-do=favorite]')&&(key==='arrowleft'||key==='arrowright')){
      ev.preventDefault();
      const index=Number(ev.target.dataset.id);
      command('favorite',nextDesign(index,key==='arrowright'?1:-1)).catch(err=>toast(err.message));
      return;
    }
    if(fullPage&&panel)return;
    const op={'+':'plus','=':'plus','-':'minus','0':'home','?':'help',h:'pan',f:'minimal'}[key];
    if(op){ev.preventDefault();command(op);}
  });
  const requested=query.get('shell');
  const last=read('last');
  // Earlier builds wrote R26 even on first paint, before the user made a project.
  const resume=last==='R26'&&!read('project.R26')?null:last;
  select(refs.has(requested)?requested:groups.find(r=>r.pack&&r.pack===requested)?.id||resume||example);
  if(query.get('view')==='book')open('book');
})();
