/* global atelierDialog, AtelierGeneration, AtelierProduction, ShellLoomStudio, ShellLookBook, StudioLibrary, studioProjects, studioCanvas, studioImages */
(function(){
  'use strict';
  const $=sel=>document.querySelector(sel);
  const prod=AtelierProduction, loom=ShellLoomStudio, library=StudioLibrary;
  const model=studioProjects(loom,library), {refs,groups}=model;
  const images=studioImages();
  const prefix='ghostshell.studio.1.';
  const icons={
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
  const titles={projects:'Shells',outfits:'Shell Design',review:'Shell Review',binder:'Shell Binder',book:'Look Book',sheet:'Turnaround',loom:'ShellLoom',sprites:'Sprites',help:'Canvas controls',export:'Export plan'};
  const query=new URLSearchParams(location.search);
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
    try{localStorage.setItem(prefix+key,JSON.stringify(value));}
    catch{toast('Local storage is full or unavailable. Export your plan before leaving.');}
  }
  const save=()=>write('project.'+p.id,p);
  const custom=read('custom')||[];
  const canvas=studioCanvas($('#stage'),positions=>{p.positions=positions;save();},open);
  const current=()=>refs.get(p.id);
  const pack=()=>library.packs[current()?.pack];
  const variants=()=>groups.filter(r=>r.name===p.name);
  const edition=r=>r.group+' · '+r.label;
  const lookup=id=>refs.get(id)||p.versions.find(v=>v.id===id);
  const reference=id=>refs.has(id)?'studio/media/'+id+'.webp':'';
  const src=id=> refs.has(id)?'../../'+refs.get(id).source:reference(id);
  const movie=k=>{
    const a=pack(),folder='../../'+a.dir;
    return folder+'/'+k+a.clips[k];
  };
  const image=(id,portrait=false,lazy=false)=>{
    const r=lookup(id);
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
    fallback.textContent=id?`${id} · ${refs.get(id)?.group||'Add art'}`:'Preview unavailable';
    el.replaceWith(fallback);
  },true);
  function select(id) {
    const item=custom.find(a=>a.id===id);
    if(!refs.has(id)&&!item)id='R26';
    images.clear();
    p=read('project.'+id)||model.create(id,item?.name);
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
    return s?`<img class="strip" alt="${e(readable(key))} · frames ${s.frames.map(n=>n+1).join(', ')}" src="studio/media/${s.name}.webp">`:'';
  }
  function playback() {
    const a=pack(),clip=p.clip;
    const preview=$('#live');
    if(!a||!preview)return;
    const sample=a.samples[clip];
    if(!playing&&sample){
      preview.innerHTML=`<div class="still" style="background-image:url(studio/media/${sample.name}.webp);background-size:${sample.frames.length*100}% 100%"></div>`;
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
  function draw() {
    const r=current(), a=pack(), s=refs.get(p.style);
    const plate=lookup(p.sheet);
    $('#project').innerHTML=`<span>${e(p.name)}</span>`+icon('down');
    const forms=variants().filter(v=>v.pack);
    const looks=forms.length?forms:variants().slice(0,2);
    const favorites=[...new Set([s?.id,'R16','R05','R14','R03'].filter(Boolean))].slice(0,3);
    const focus=looks.slice(0,2);
    if(r&&!focus.includes(r))focus[0]=r;
    const key=sampleKey(), samples=a?.samples[key];
    const installed=plate && p.id===p.sheet && r?.pack;
    const plan=model.plan(p), state=prod.status(p,plate,plan);
    const line=(id,text)=>`<button class="gateLine" data-do="${id}">${e(text)}${icon('next')}</button>`;
    const zoomInfo=(text)=>`<span class="zoomInfo">${e(text)}</span>`;
    $('#cards').innerHTML=[
      card('outfits',`<button class="visual looks${focus.length===1?' singleton':''}" data-do="outfits">${focus.map(v=>image(v.id,true)).join('')||image(p.sheet)}</button>
        <div class="caption"><b>${e(r?.label||'Design an outfit')}</b>${icon('next')}</div>`,forms.length||''),
      card('book',`<button class="visual picks" data-do="book">${favorites.map(id=>image(id,true)).join('')}</button>
        <div class="caption"><b>${e(s?.group||'Choose a style')}</b><small>${e(s?.id||loom.chapters.length+' styles')}</small></div>
        ${zoomInfo(s?.label||loom.chapters.length+' styles')}`, ''),
      card('sheet',`<button class="visual hero" data-do="${plate?'view':'sheet'}" data-id="${e(p.sheet)}" title="${plate?'Inspect artwork':'Start a design study'}">${image(p.sheet)}</button>
        <div class="caption"><div><small>${e(plate?.kind||(p.stage==='wardrobe'?'Wardrobe':'Two-view study'))}</small><b>${e(plate?.label||plate?.name||(p.stage==='wardrobe'?'Explore 10 looks':'Start with front and back'))}</b></div>
        <button class="chip" data-do="sheet">${installed?'Installed':'Draft'}${icon('down')}</button></div>
        ${zoomInfo(p.versions.length+' local iterations · '+stages[p.stage])}`,plate?.id&&refs.has(p.sheet)?p.sheet:''),
      card('loom',(a?`<div class="motion"><button id="live" data-do="${a.clips[p.clip]?'play':'loom'}" aria-label="Preview clip"></button></div>
        <div class="caption playback">${btn('play','play','Play','id="player"')}<button data-do="loom">${e(readable(p.clip))}</button>
        ${btn('prev','back','Previous clip')}${btn('next','next','Next clip')}</div>
        ${zoomInfo(loom.summary(plan))}`:
        `<button class="empty" data-do="loom">${icon('loom')}<b>${plan.total.toLocaleString()} drawings</b>${plan.actions.length} planned action${plan.actions.length===1?'':'s'}</button>`)+
        `<button id="sprites" data-do="sprites" title="Sprite sheets" aria-label="Sprite sheets">${samples?strip(key):icon('sprites')+'Sheet layouts'}</button>`,p.multiplier+'×'),
      card('review',line('review',state.graduated?'Approved':!locked()?'Review turnaround':state.done+' of '+state.total+' reviewed'),state.passed?state.passed+' checked':''),
      card('binder',line('binder',state.graduated?'Download ZIP':state.issue?'Edit metadata':p.single?'Action update':'Prepare pack'),'')
    ].join('');
    canvas.layout();
    playback();restoreArt();
  }
  function view(id) {
    const v=$('#viewer'),r=lookup(id);
    if(!r)return;
    v.querySelector('h2').textContent=refs.has(id)?r.name+' · '+r.label:r.name;
    v.querySelector('div').innerHTML=image(id);
    const img=v.querySelector('img');
    if(refs.has(id)&&r.kind!=='Installed frame'){
      img.dataset.retried='1';
      const full=new Image();
      full.onload=()=>{img.src=full.src;};
      full.src=src(id);
    }
    v.showModal();restoreArt();
  }


  function projectForm(){
    return `<form id="create"><input name="name" aria-label="New shell name" placeholder="New shell name" maxlength="60" required>
      <button class="solid">${icon('plus')}Create</button></form>
      ${input('projects','Find a shell or edition')}<div id="results"></div>`;
  }
  function listProjects(q){
    const pending=new Set(library.pending);
    const items=[...custom,...model.list.map(id=>refs.get(id))].filter(r=>matches(r,q));
    const sections=[['My drafts',items.filter(r=>!refs.has(r.id))],['Installed',items.filter(r=>r.pack)],
      ['In review',items.filter(r=>pending.has(r.id)&&!r.pack)]];
    if(q.trim()){
      const drawings=groups.filter(r=>r.kind==='Turnaround'&&!r.pack&&!pending.has(r.id)&&matches(r,q));
      sections.push(['Look Book turnarounds',drawings]);
    }
    $('#results').innerHTML=sections.filter(([,list])=>list.length).map(([title,list])=>
      `<h3>${title} · ${list.length}</h3>${list.map(r=>`<button class="row" data-do="select" data-id="${e(r.id)}">
        ${refs.has(r.id)?image(r.id,true,true):icon('sheet')}
        <span><b>${e(r.name)}</b><small>${e(r.label?edition(r):'Draft')}</small></span>${icon(p.id===r.id?'tick':'next')}</button>`).join('')}`).join('')||'<p>No matching shell.</p>';
  }
  function matches(r,q){
    const text=[r.id,r.name,r.group,r.label,r.tags,r.kind,r.pack].join(' ').toLowerCase().replace(/[-_]/g,' ');
    return q.toLowerCase().trim().split(/\s+/).every(word=>text.includes(word.replace(/[-_]/g,' ')));
  }
  const bookState={};
  function showBook(body){
    ShellLookBook.mount(body,{
      selected:p.style,subject:p.name,state:bookState,
      onPick(id){p.style=id;p.stage='style';save();draw();},
      onNext:()=>open('sheet'),onClose:()=>open('')
    });
  }
  function artworkRow(v,op){
    return `<div class="row ${p.sheet===v.id?'chosen':''}">
      <button data-do="view" data-id="${e(v.id)}" title="View artwork">${image(v.id,true,true)}</button>
      <span><b>${e(v.label||v.name)}</b><small>${e(v.group||v.kind)}${v.pack?' · Installed':''}</small></span>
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
      <p>Explore ten looks in a separate draft. Keep the current style for the final turnaround.</p>`;
  }
  const stages={wardrobe:'Wardrobe · 10 looks',structure:'Two-view study',style:'Styled four-view turnaround',motion:'New animation'};
  function stageOptions(){
    return `<label>Drawing stage<select id="stageSelect">
      ${Object.entries(stages).map(([key,t],i)=>opt(key,(i+1)+' · '+t,p.stage)).join('')}
      </select></label>`;
  }
  function wardrobePicks(r){
    if(r?.kind!=='Wardrobe study')return '';
    return `<h3>Choose a concept</h3><p>Read 01–05 across the top and 06–10 below. Mix numbers or choose one for all three.</p>
      <div class="fields">${model.parts.map(k=>`<label>${readable(k)}<select data-pick="${k}">
        <option value="">–</option>${Array.from({length:10},(_,i)=>opt(i+1,String(i+1).padStart(2,'0'),r.picks?.[k])).join('')}</select></label>`).join('')}</div>
      <label class="secondary upload">${icon('upload')}Import picks JSON<input id="picks" type="file" accept=".json,application/json"></label>
      <button class="solid" data-do="concept" ${model.complete(r)?'':'disabled'}>Approve concept &amp; refine ${icon('forward')}</button>`;
  }
  const notesKey=()=>p.stage==='wardrobe'?'wardrobeNotes':'notes';
  const direction=()=>`<label>Direction<textarea id="notes" rows="3" maxlength="1200" placeholder="${p.stage==='wardrobe'?'Describe the themes for the ten looks…':'Describe the outfit or motion…'}">${e(p[notesKey()])}</textarea></label>`;
  const copyBtn=`<button class="secondary" data-do="copy">${icon('copy')}Copy brief</button>`;
  function sheet(){
    const r=lookup(p.sheet),s=refs.get(p.style);
    const all=variants();
    const study=r?.kind==='Two-view study'&&p.stage==='structure';
    const wardrobe=p.stage==='wardrobe', concept=model.concept(r);
    return `${r?`<button class="full" data-do="view" data-id="${e(r.id)}">${image(r.id)}</button>`:''}
      ${r?.sha256?`<details><summary>Source fingerprint</summary><code>${r.sha256}</code></details>`:''}
      ${stageOptions()}
      <p>${wardrobe?'Copy the brief for ten full-length front views on one white sheet. Add the result to choose an outfit, hairstyle and build.':
        p.stage==='structure'?'Review the silhouette and costume from the front and back. Keep the background white and paint the lighting into the figures.':
        p.stage==='style'?'Check the face and build across the front, three-quarter, right profile and back. Add any refinements before approving the turnaround.':
        'Use the approved sheet for this exact form. Check its SHA-256 before drawing.'}</p>
      ${wardrobe?wardrobePicks(r):p.stage==='structure'&&concept?`<section class="note">Approved · ${e(model.describe(concept.picks))}<p>Copy the updated brief and add the front and back study.</p><button data-do="version" data-id="${e(r.id)}">Edit picks</button></section>`:''}
      ${wardrobe||p.stage==='structure'?`<div class="fields">
        <button class="secondary" data-do="view" data-id="BM07">BM07 · Hei 2 · 80%</button>
        <button class="secondary" data-do="view" data-id="D09">D09 · Ruby · 20%</button>
      </div>`:''}
      ${wardrobe?'':`<button class="row" data-do="book">${icon('book')}<span><b>${s?e(s.label):'Choose a style'}</b><small>${p.stage==='structure'?'Four-view style':'Look Book'}${s?' · '+s.id:''}</small></span>${icon('next')}</button>`}
      ${direction()}
      ${p.stage==='motion'?'':'<button class="solid generate" data-do="generate">'+icon('draw')+'Generate sheet</button>'}
      <div class="fields">${copyBtn}${wardrobe||p.stage==='structure'&&r?.kind==='Wardrobe study'?'':`<button class="solid" data-do="${p.stage==='motion'?'loom':'advance'}">${study?'Approve & style':p.stage==='structure'?'Explore styles':p.stage==='style'?'Plan motion':'Actions'}${icon('forward')}</button>`}</div>
      ${prod.canApprove(r)?`<button class="secondary" data-do="review">${locked()?'Review playback':'Review turnaround'} ${icon('next')}</button>`:''}
      <h3>Iterations</h3><label class="secondary upload">${icon('upload')}Add sheet to this draft<input id="file" type="file" accept="image/webp,image/jpeg,image/png"></label>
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
  const revision=()=>`<label>Next take<textarea id="revision" rows="2" maxlength="600" placeholder="Motion or alignment notes for ${e(readable(p.action))}">${e(p.notesByAction[p.action])}</textarea></label>`;
  function checks(){
    const a=selected(), hd=prod.hdAction(a), t=takeFor(a);
    const plan=model.plan(p), count=plan.actions.reduce((n,row)=>n+prod.hdAction(row).count,0);
    const staged=p.finish[a.key]||'original';
    return `<h3>ShellLoom · ${e(readable(a.key))}</h3>
      <p>${staged==='poised'?'24 poses · ':staged==='keyed'?'8 poses · ':''}${hd.count} frames at ${+(hd.count*1000/a.ms).toFixed(1)} fps · ${a.flip?'Mirror once':'Original facing'}<br>
      ${count.toLocaleString()} total with the 24 fps minimum.</p>
      <label>Finish for this action<select id="finish">${opt('original','Original drawings',staged)}${opt('stabilized','Stabilize position & color',staged)}${a.key==='idle'?opt('poised','Steady idle v4 · 24 key poses',staged)+opt('keyed','Steady idle v3 · 8 key poses',staged)+opt('steady','Steady idle v2 · 4 × 2 sheets',staged):''}</select></label>
      ${(staged==='keyed'||staged==='poised')?'<p>Draw one sheet for a gentle breath with both feet planted. ShellLoom checks each pose and the loop seam. In-betweens require RIFE 4.6 on the build machine.</p>':''}
      ${staged==='steady'?'<p>Steady idle v2 keeps the heels planted and reduces changes in height, shading and color. Draw eight poses per page and compare the lossless result with the original.</p>':''}
      ${staged==='stabilized'?'<p>Compare against the original. Flag regressions and keep both versions.</p>':''}
      ${revision()}
      ${!locked()?`<button class="secondary" data-do="review">Review the turnaround ${icon('forward')}</button>`:
        `<button class="solid generate" data-do="generate" data-id="motion">${icon('draw')}Generate ${e(readable(a.key))}</button>
        ${generator.desktop?'<button class="secondary generate" data-do="generate" data-id="render">Build from saved sheets</button>':''}
        <details><summary>Build from drawings</summary><p>Unzip the drawing kit. Check Sources/README.txt and put the named PNG sheets beside their briefs in HD/Sources. Run from GhostShell with ShellLoom configured.</p>
        <code>node scripts/atelier-build.cjs /path/to/work</code></details>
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
      const {image}=await decoder.decode({frameIndex:n-1});
      if(token===seek){
        const ctx=output.getContext('2d');
        ctx.clearRect(0,0,512,512);
        ctx.drawImage(image,0,0);
      }
      image.close();
    } catch(err) {
      if(token===seek)toast('Frame unavailable. Check the full WebP.');
    }
  }
  function filmstrip(a,t,ok){
    if(!window.ImageDecoder)return '';
    return `<details id="inspection"><summary>Inspect individual frames</summary>
      <canvas id="stillFrame" width="512" height="512"></canvas>
      <label><span id="frameNo"></span><input type="range" id="seek" min="1" max="${t.frames}" value="1" aria-label="Frame"></label>
      ${prod.stride(a)&&!ok?`<div class="fields"><button class="secondary" data-do="mark" data-id="L">Left contact</button>
        <button class="secondary" data-do="mark" data-id="R">Right contact</button></div>`:''}</details>`;
  }
  function takeView(a,t){
    if(!t)return `<button class="secondary" data-do="loom">Build and check ${e(readable(a.key))} ${icon('forward')}</button>`;
    const ok=passed(a);
    return `<div class="compare"><figure><img data-art="${t.sha256}" alt="WebP playback"><figcaption>WebP · 512</figcaption></figure>
      <figure><img data-art="${t.gifSha256}" alt="GIF playback"><figcaption>GIF · 256</figcaption></figure></div>
      <div class="fields"><button data-do="mirror" class="secondary" aria-pressed="false">Mirror</button>
      <button data-do="background" class="secondary" aria-pressed="false">Dark canvas</button></div>
      <p>${t.frames} frames · ${t.ms/1000} s · ${t.once?'One shot':'Loop'} · ${e(t.finish==='poised'?'Steady idle v4':t.finish==='keyed'?'Steady idle v3':t.finish)}<br>Watch both directions. Verify weight, timing, color, edges and ${t.once?'recovery':'the loop seam'}.</p>
      ${filmstrip(a,t,ok)}
      ${prod.stride(a)?`<label>Facing in the original playback<select id="heading" ${ok?'disabled':''}>
       ${[['','Choose direction'],['left','Left'],['right','Right']].map(([id,name])=>opt(id,name,p.signoffs[a.key]?.heading)).join('')}</select></label>
       <label>Foot contacts by frame<input id="contacts" placeholder="L1 R13" value="${e(p.signoffs[a.key]?.contacts)}" ${ok?'readonly':''}></label>
        <p>Mark each footfall in order. Frame numbers start at 1. Watch the weight shift in both directions.</p>`:''}
      ${ok?`<section class="note">${icon('tick')} Playback approved</section>`:
       `<button class="solid" data-do="sign">${icon('tick')}Approve playback</button>`}
      <details><summary>Request changes</summary>${revision()}<button data-do="iterate" class="secondary">Return to ShellLoom</button></details>`;
  }
  function review(){
    const r=lookup(p.sheet), a=selected(), s=gate();
    const all=model.plan(p).actions;
    const next=all.find(item=>!passed(item)&&takeFor(item))||all.find(item=>!passed(item));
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
      <label>Custom sequences<textarea data-meta="sequences" maxlength="8000" rows="3" placeholder="Morning = idle, walk, idle">${e(p.metadata.sequences)}</textarea></label>
      <p>One sequence per line. Use action IDs in this export. Sequences travel in sequences.json beside the manifest.</p>
      <details><summary>Included actions</summary><p>${model.plan(p).actions.map(a=>e(a.key)).join(', ')}</p></details>
      <div id="binding" aria-live="polite">${binding()}</div>
      <p>Export creates a local archive with media and review records. Installed shells stay unchanged.</p>`;
  }

  async function drawingKit(){
    const r=lookup(p.sheet), plan=prod.buildPlan(p,r,model.plan(p),loom);
    const text=(value)=>new Blob([value+'\n'],{type:'text/plain'});
    const items=[['plan.json',text(JSON.stringify(plan,null,2))]];
    const versions=p.versions.filter(v=>v.kind==='Action sheet'&&v.approved===r.sha256);
    const notes=p.notes;
    const version=p.versions.find(v=>v.id===r.id);
    const source=version?await images.get(r.id):null;
    const bundled=source?.type==='image/png';
    if(bundled)items.push(['Sources/approved.png',source,r.sha256]);
    const instructions=bundled?'Approved source included.':'Put the original '+(r.source||r.name)+' in Sources/approved.png without re-encoding it.';
    items.push(['Sources/README.txt',text([instructions,'Required SHA-256 '+r.sha256,
      'Review and edit each brief in HD/Sources. Save the corresponding transparent PNG alongside it.',
      'Run node scripts/atelier-build.cjs /path/to/work from GhostShell with ShellLoom configured.'].join('\n'))]);
    for(const a of plan.actions){
      for(const page of AtelierGeneration.pages({...plan,actions:[a]},notes,loom)){
        const stem='HD/Sources/'+page.name.slice(0,-4);
        const match=versions.findLast(v=>v.action===a.key&&v.name===page.name&&(!v.budget||v.budget===a.count));
        const prompt=match?await images.get('brief-'+match.id):null;
        items.push([stem+'.txt',prompt||text(page.brief)]);
        if(match)items.push([stem+'.png',await images.get(match.id),match.sha256]);
      }
    }
    download((plan.slug||'atelier')+'-drawings.zip',await prod.archive(items));
  }
  function download(filename,blob){
    const link=document.createElement('a');
    link.download=filename;
    link.href=URL.createObjectURL(blob);
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  async function importTakes(files,strict=false){
    const project=p, r=lookup(p.sheet);
    const actions=model.plan(p).actions.filter(a=>files.some(f=>f.name.split('.')[0]===a.key));
    if(!actions.length)throw Error('No files match this export scope.');
    const issues=[];
    let accepted=0;
    for(const a of actions){
      if(project!==p||p.sheet!==r.id)return;
      if($('#checkResult'))$('#checkResult').textContent='Checking '+a.key+'…';
      try{
        const t=await prod.accept(p,r,a,files,images);
        if(project!==p||p.sheet!==r.id)return;
        if(p.takes[a.key]?.report!==t.report){
          delete p.signoffs[a.key];delete p.graduation;
          p.takes[a.key]=t;
          save();
        }
        accepted++;
      }catch(err){issues.push(a.key+' — '+err.message);}
    }
    update();
    toast('Passed '+accepted+' of '+actions.length+' checks.');
    if(strict&&issues.length)throw Error(issues.join('\n'));
    if(issues.length&&$('#checkResult'))$('#checkResult').textContent=issues.join('\n');
  }
  function motion(){
    const actions=loom.plan({profile:p.profile}).actions;
    const a=actions.find(a=>a.key===p.action);
    const {total,timingReview}=model.plan(p);
    const count=a.base*(p.overrides[a.key]||p.multiplier);
    const levels=[1,2,3,4,5];
    return `<h3>New animation</h3>
      <div class="fields"><label>Profile<select id="profile">${['general','male','adult_stage'].map(k=>opt(k,readable(k),p.profile)).join('')}</select></label>
      <label>Export scope<select id="scope">${opt('all','All '+actions.length,p.single?'one':'all')}${opt('one','One action',p.single?'one':'all')}</select></label></div>
      <label>Default drawings per action</label><div class="levels">${levels.map(n=>`<button data-do="factor" data-id="${n}" aria-pressed="${p.multiplier===n}">${n}×</button>`).join('')}</div>
      <div class="fields"><label>Action<select id="action">${actions.map(r=>opt(r.key,readable(r.key),a.key)).join('')}</select></label>
      <label>This action<select id="override"><option value="">Default</option>${levels.map(n=>opt(n,n+'×',p.overrides[a.key])).join('')}</select></label></div>
      <section class="note"><b>${e(readable(a.key))} · ${count} drawings</b><p>${a.ms/1000} s · ${a.once?'One shot':'Loop'} · ${a.anchor} anchor</p>
      ${total.toLocaleString()} drawings in plan${timingReview.length?`<p>Check exposures below 20 ms for ${e(timingReview.join(', '))}.</p>`:''}</section>
      <div class="fields"><button class="secondary" data-do="sprites">${icon('sprites')}Sheets</button>
      <button class="solid" data-do="motionPlan">Review plan${icon('forward')}</button></div>
      ${checks()}${clipPicker()}`;
  }
  function sprites(){
    const k=sampleKey(), a=pack(),s=a?.samples[k];
    const action=prod.hdAction(selected());
    const pages=loom.sheets(action.key,action.count,p.finish[action.key]);
    const drawings=p.versions.filter(v=>v.kind==='Action sheet'&&v.action===p.action);
    return drawings.map(v=>`<button class="row" data-do="view" data-id="${v.id}">${image(v.id)}<span>${e(v.name)}</span></button>`).join('')+(s?`<h3>Installed samples</h3>
      <select aria-label="Sampled animation" id="sample">${Object.keys(a.samples).map(c=>opt(c,readable(c),k)).join('')}</select>
      <div class="sample"><div id="frame" style="background-image:url(studio/media/${s.name}.webp);background-size:${s.frames.length*100}% 100%"></div></div>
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
      <p>Choose a wardrobe concept from ten looks. Review front and back, pick a style in Look Book, then refine and approve a separate four-view turnaround. Review idle playback before the full action set.</p>`;
  }
  function open(key,keep=false) {
    releaseDecoder();
    if(key===panel && !keep)key='';
    if(!panel&&key)focusBefore=document.activeElement;
    panel=key;
    $('#panel').hidden=!key;
    document.querySelectorAll('article').forEach(el=>el.classList.toggle('active',key===el.id));
    $('#panel').classList.toggle('is-book',key==='book');
    for(const el of document.querySelectorAll('#stage,#chrome,#tools,#minimal'))el.inert=key==='book';
    canvas.panel(!!key&&key!=='book');
    const body=$('#contents'),scroll=keep?body.scrollTop:0;
    if(!key){
      body.replaceChildren();
      if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
      return;
    }
    $('#title').textContent=titles[key];
    if(key==='book'){showBook(body);return;}
    body.innerHTML=({projects:projectForm,outfits,sheet,loom:motion,sprites,review,binder,help,export:exportPlan})[key]();
    $('#inspection')?.addEventListener('toggle',ev=>ev.target.open?inspectFrame():releaseDecoder());
    if(key==='projects')listProjects('');
    if(key==='loom'&&pack()&&innerWidth<920){
      $('#monitor').innerHTML=playing?`<img src="${e(movie(p.clip))}" alt="${e(readable(p.clip))}">`:strip(sampleKey());
    }
    restoreArt();
    body.scrollTop=scroll;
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
  const generator=atelierDialog({model,images,prod,loom,lookup,src,reference,image,restoreArt,read,write,save,
    accept:files=>importTakes(files,true),
    show(key,message){
      draw();open(key,true);$('#contents').scrollTop=0;
      if(message)toast(message);
    }
  });
  function command(key,id) {
    if(key==='generate')return generator.open(p,id||p.stage).catch(err=>toast(err.message));
    if(Object.hasOwn(titles,key))return open(key);
    switch(key) {

      case 'approve':{
        const r=lookup(p.sheet);
        if(!prod.canApprove(r))return;
        if(!$('#contents .full img')?.naturalWidth)return toast('Load the turnaround before approving it.');
        p.design={id:r.id,sha256:r.sha256,date:now()};
        delete p.graduation;
        update();break;
      }
      case 'reopen':
        delete p.design;delete p.graduation;p.signoffs={};p.stage='style';
        save();draw();open('sheet');break;
      case 'pending':p.action=id;update();break;
      case 'mirror':case 'background':{
        const active=$('.compare').classList.toggle(key);
        $(`[data-do=${key}]`).setAttribute('aria-pressed',active);
        break;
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
        const issue=prod.gaitError(a,contacts,heading,t.frames);
        if(issue)return toast(issue);
        p.signoffs[a.key]={signature:t.signature,contacts,heading,date:now()};
        update();break;
      }
      case 'iterate':
        delete p.signoffs[p.action];delete p.graduation;delete p.takes[p.action];
        save();draw();open('loom');$('#revision').focus();break;
      case 'graduate':{
        const s=gate();
        if(!s.ready)return;
        p.graduation={identity:s.identity,date:now()};
        save();draw();open('binder');break;
      }
      case 'kit':drawingKit().catch(err=>toast(err.message));break;
      case 'build':
        try{
          const plan=prod.buildPlan(p,lookup(p.sheet),model.plan(p),loom);
          download('plan.json',new Blob([JSON.stringify(plan,null,2)+'\n'],{type:'application/json'}));
        }catch(err){toast(err.message);}
        break;
      case 'zip':{
        const snap=structuredClone(p),b=$('[data-do=zip]');
        b.disabled=true;b.textContent='Verifying files…';
        prod.bind(snap,lookup(p.sheet),model.plan(snap),images)
          .then(blob=>download(snap.metadata.slug+(snap.single?'-'+snap.action:'')+'.zip',blob))
          .catch(err=>toast(err.message))
          .finally(()=>{if(b.isConnected)$('#binding').innerHTML=binding();});
        break;
      }

      case 'new':open('projects',true);$('#create input').focus();break;
      case 'close':open('');break;
      case 'close-view':$('#viewer').close();break;
      case 'home':canvas.fit();break;
      case 'reset':canvas.reset();break;
      case 'plus':case 'minus':case 'actual':canvas.step(key==='plus'?1:key==='minus'?-1:0);break;
      case 'pan':$('[data-do=pan]').setAttribute('aria-pressed',canvas.toggle());break;
      case 'minimal':open('');document.body.classList.toggle('minimal');break;
      case 'select':select(id);break;
      case 'view':view(id);break;
      case 'concept':
        if(!$('#contents .full img')?.naturalWidth)return toast('Load the wardrobe sheet before approving it.');
        model.approveConcept(p);
        update();$('#contents').scrollTop=0;break;
      case 'version':
        p.sheet=id;
        p.stage=lookup(id).kind==='Wardrobe study'?'wardrobe':lookup(id).kind==='Two-view study'?'structure':'style';
        update();$('#contents').scrollTop=0;break;
      case 'advance':
        if(p.stage==='structure'&&lookup(p.sheet)?.kind==='Two-view study')p.structure={id:p.sheet,sha256:lookup(p.sheet).sha256,date:now()};
        p.stage=p.stage==='structure'?'style':'motion';
        save();open(p.stage==='style'?'book':'loom');break;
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
    if(el)command(el.dataset.do,el.dataset.id);
    if(ev.target===$('#viewer'))$('#viewer').close();
  });
  document.addEventListener('submit',ev=>{
    ev.preventDefault();
    const name=ev.target.elements.name.value.trim();
    if(!name)return;
    const outfit=ev.target.id==='outfit';
    const item={id:crypto.randomUUID(),name:outfit?p.name+' · '+name:name};
    if(outfit)item.parent=p.id;
    const draft=model.create(item.id,item.name);
    if(outfit){draft.style=p.style;draft.parent=p.id;draft.profile=p.profile;draft.multiplier=p.multiplier;}
    custom.unshift(item);write('custom',custom);write('project.'+item.id,draft);
    select(item.id);open('sheet');
  });
  document.addEventListener('input',({target:t})=>{
    if(t.dataset.search==='projects')listProjects(t.value);
    if(t.dataset.meta){
      p.metadata[t.dataset.meta]=t.value;
      delete p.graduation;
      save();
      $('#binding').innerHTML=binding();
      const s=gate();
      $('#binder .gateLine').firstChild.textContent=s.issue?'Edit metadata':p.single?'Action update':'Prepare pack';
      if(locked())$('#review .gateLine').firstChild.textContent=s.done+' of '+s.total+' reviewed';
    }
    if(t.id==='revision'){p.notesByAction[p.action]=t.value;save();}
    if(t.id==='notes'){
      p[notesKey()]=t.value;save();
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
      return update(false);
    }
    switch(t.id){
      case 'picks':{
        const file=t.files[0];
        if(!file||board?.kind!=='Wardrobe study')return;
        t.value='';
        if(file.size>1024*1024)return toast('Choose a picks JSON smaller than 1 MB.');
        try{
          const doc=JSON.parse(await file.text());
          if(board!==lookup(p.sheet)||p.stage!=='wardrobe')return;
          model.importPicks(board,doc);
          toast('Picks loaded. Review the numbers before approval.');
        }catch(err){return toast(err.message);}
        break;
      }
      case 'action':p.action=value;if(pack()?.clips[value]){playing=false;p.clip=value;}break;
      case 'take':return importTakes(Array.from(t.files)).catch(err=>toast(err.message));
      case 'finish':p.finish[p.action]=value;break;
      case 'stageSelect':
        if(value==='structure'&&board?.kind==='Wardrobe study'&&!model.concept(board)){
          t.value=p.stage;
          return toast('Choose and approve the wardrobe concept first.');
        }
        p.stage=value;break;
      case 'profile':p.profile=value;p.overrides={};p.action='idle';break;
      case 'scope':p.single=value==='one';break;
      case 'override':if(value)p.overrides[p.action]=+value;else delete p.overrides[p.action];break;
      case 'clip':case 'sample':chooseClip(value);return;
      case 'file':{
        const file=t.files[0],project=p;
        if(p.stage==='motion'&&!locked())return toast('Approve a turnaround before adding action sheets.');
        if(!file)return;
        try{
          const stage=p.stage,action=p.action,design=p.design;
          const kinds={wardrobe:'Wardrobe study',structure:'Two-view study',style:'Styled turnaround',motion:'Action sheet'};
          const version=await images.save(file,kinds[stage]);
          if(stage==='structure'&&model.concept(board))version.wardrobe=model.concept(board);
          if(version.kind==='Action sheet'){
            version.action=action;
            version.approved=design.sha256;
          }
          project.versions.push(version);
          if(version.kind!=='Action sheet')project.sheet=version.id;
          write('project.'+project.id,project);
          if(project!==p)return;
          toast('Sheet saved locally.');
        }catch(err){toast(err.message);return;}
        break;
      }
      default:return;
    }
    update();
  });
  document.addEventListener('keydown',ev=>{
    if($('#viewer').open||$('#generator').open)return;
    const key=ev.key.toLowerCase();
    if((ev.metaKey||ev.ctrlKey)&&key==='k'){ev.preventDefault();open('projects');return;}
    if(key==='escape'){open('');return;}
    if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.target.matches('input,textarea,select'))return;
    const op={'+':'plus','=':'plus','-':'minus','0':'home','?':'help',h:'pan',f:'minimal'}[key];
    if(op){ev.preventDefault();command(op);}
  });
  const requested=query.get('shell');
  select(refs.has(requested)?requested:groups.find(r=>r.pack&&r.pack===requested)?.id||read('last')||'R26');
  if(query.get('view')==='book')open('book');
})();
