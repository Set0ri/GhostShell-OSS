/* global ShellLoomStudio, StudioLibrary */
// The canvas and the drawing planner use the same offline collection.
// Only the caller writes the chosen reference to its draft.
const ShellLookBook = (() => {
  'use strict';
  const paths = {
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.2 15.2 21 21',
    saved:'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
    close:'M6 6l12 12M6 18 18 6', check:'m4 12 5 5L20 6', next:'M5 12h14m-6-6 6 6-6 6',
    grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    sheets:'M3 4h18v6H3zM3 14h18v6H3z',
    installed:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
    down:'m6 9 6 6 6-6',left:'m14.5 5-7 7 7 7',right:'m9.5 5 7 7-7 7',
    expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
  const escape = text => String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const norm = text => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[-_·]/g,' ').trim();
  const savedKey='ghostshell.lookbook.saved.1';
  const modeKey='ghostshell.lookbook.layout.1';
  function read(key, fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
  }
  function write(key,value){
    try{localStorage.setItem(key,JSON.stringify(value));}catch{ /* Local file storage can be disabled. */ }
  }
  const highlights=['R22','R26','R08','R07','R11','R09','R03','R14','B40','R01','R21','R25','R05','R06','R19','R10','R17','R18','R20','R04'];
  const collections=['One Piece films','All-time anime','Films 2020–25','Boa Hancock studies'];
  // Non-standard crops match the original Atelier contact sheets.
  const framing={Q15:[1.8,.22],T13:[1.8,.22],T19:[2.36,.33],T23:[1.2,.1],T24:[1.2,.1],
    R02:[2.05,.17],R05:[2.25,.09],R06:[2.28,.19],R09:[2.58],R10:[2.58],R19:[2.02,.08],R22:[1.98],R23:[1.99,.06]};
  const order = new Map(highlights.map((id,i)=>[id,i]));
  function mount(host,{selected,subject,onPick,onNext,onClose,state={}}){
    const entries=ShellLoomStudio.styles.map(row=>{
      const r={...row,...StudioLibrary.plates[row.id]};
      r.key=norm([r.id,r.name,r.label,r.group,r.kind,r.tags,r.pack].join(' '));
      return r;
    });
    const refs=new Map(entries.map(r=>[r.id,r]));
    const chapters=ShellLoomStudio.chapters.map(c=>c.name);
    const groups=[
      ['Collections',chapters.filter(k=>collections.includes(k))],
      ['Techniques',chapters.filter(k=>!collections.includes(k)).sort()]
    ];
    const savedIds=read(savedKey,[]);
    const saved=new Set((Array.isArray(savedIds)?savedIds:[]).filter(id=>refs.has(id)));
    const names=[...new Set(entries.map(r=>r.name))].sort((a,b)=>a.localeCompare(b));
    const types=[...new Set(entries.map(r=>r.kind))].sort();
    const root=document.createElement('div');
    root.className='lb';
    const find=selector=>root.querySelector(selector);
    const all=selector=>root.querySelectorAll(selector);
    const select=(id,label,keys,format=k=>k)=>`<label class="lb-filter"><select id="${id}" aria-label="${label}"><option value="">${label}</option>${keys.map(k=>`<option value="${escape(k)}">${escape(format(k))}</option>`).join('')}</select>${icon('down')}</label>`;
    const action=(op,label,key)=>`<button type="button" data-lb="${op}" aria-label="${label}" title="${label}">${icon(key)}</button>`;
    const list=(title,keys)=>`<div class="lb-heading">${title}</div>${keys.map(k=>nav(k,k)).join('')}`;
    function nav(key,label,glyph){
      return `<button type="button" data-category="${escape(key)}">${glyph?icon(glyph):''}<span>${escape(label)}</span><small></small></button>`;
    }
    root.innerHTML=`
      <div class="lb-head">
        <div class="lb-wordmark"><span>${icon('book')}</span>Look <em>Book</em></div>
        <label class="lb-search">${icon('search')}<input type="search" data-search="book" placeholder="Search characters, styles or codes" aria-label="Search the Look Book" autocomplete="off"><kbd>/</kbd></label>
        <button type="button" data-lb="saved" class="lb-saved">${icon('saved')}<span>Saved</span><b></b></button>
        ${onClose?action('exit','Close Look Book','close'):''}
      </div>
      <div class="lb-body">
        <nav class="lb-nav" aria-label="Look Book groups">
          ${nav('','All styles','grid')}${nav('installed','Installed','installed')}
          ${groups.map(([title,keys])=>list(title,keys)).join('')}
        </nav>
        <div class="lb-main">
          <div class="lb-tools">
            <div class="lb-name"><h3></h3><span role="status"></span>${action('clear','Clear filters','reset')}</div>
            ${select('group','All styles',['installed','saved'],k=>k==='installed'?'Installed':'Saved')}
            ${select('lb-character','All characters',names)}
            ${select('kind','All types',types,k=>k==='Design study'?'Design studies':k+'s')}
            <div class="lb-mode" role="group" aria-label="Preview layout">
              ${action('portraits','Portraits','grid')}${action('sheets','Full sheets','sheets')}
            </div>
          </div>
          <div class="lb-scroll"><div id="results" class="lb-results"></div></div>
          <div id="chosen" class="lb-footer"></div>
        </div>
      </div>
      <dialog class="lb-detail" aria-label="Reference details"></dialog>`;
    host.replaceChildren(root);
    const query=find('[data-search=book]'), group=find('#group'), character=find('#lb-character'),kind=find('#kind');
    const result=find('#results'), scroll=find('.lb-scroll'), detail=find('dialog'), footer=find('#chosen');
    for(const [label,keys] of groups){
      const section=document.createElement('optgroup');
      section.label=label;
      for(const key of keys)section.append(new Option(key,key));
      group.append(section);
    }
    const nameOf=k=>({'':'All styles',installed:'Installed',saved:'Saved'})[k]||k;
    let category=state.category||'', visible=[], current='';
    query.value=state.query||'';
    character.value=state.character||'';
    kind.value=state.kind||'';
    const previewFor=r=>r.id==='R22'?'studio/example/R22.webp':
      ['D06','P01'].includes(r.id)?'../../../'+r.source:'studio/media/'+encodeURIComponent(r.id)+'.webp';
    function figure(r,full=false){
      const portrait=!full && r.center>0 && r.center<.45 && r.kind==='Turnaround';
      const original=full && r.source && r.kind!=='Installed frame';
      const preview=previewFor(r);
      const url=original?'../../../'+r.source:preview;
      return `<span class="lb-art${portrait?' lb-crop':''}" data-code="${escape(r.id)}">
        <img data-art="${escape(r.id)}" alt="${escape(r.name+' · '+r.label)}" src="${escape(url)}" ${original?'data-original="true"':''} ${full?'':'loading="lazy"'} decoding="async">
        <span class="lb-unavailable" hidden>${icon('book')}Preview unavailable</span></span>`;
    }
    // Crop only the gallery viewport. The sheet view always uses the entire drawing.
    root.addEventListener('load',event=>{
      const img=event.target;
      if(!img.matches('img[data-art]'))return;
      const r=refs.get(img.dataset.art);
      if(!img.closest('.lb-crop'))return;
      const ratio=img.naturalWidth/img.naturalHeight;
      const [height,lift=0]=framing[r.id]||[Math.max(ratio>=2.7?1.94:2.38, .57/(r.center*ratio))];
      img.style.setProperty('--lb-top',-lift*100+'%');
      img.style.setProperty('--lb-scale',height*100+'%');
      img.style.setProperty('--lb-center',-r.center*100+'%');
    },true);
    root.addEventListener('error',event=>{
      const img=event.target;
      if(!img.matches('img[data-art]'))return;
      const r=refs.get(img.dataset.art);
      if(!img.dataset.retry&&r.source){
        img.dataset.retry='true';
        img.src=img.dataset.original?previewFor(r):'../../../'+r.source;
      }else{
        img.hidden=true;
        img.nextElementSibling.hidden=false;
      }
    },true);
    function card(r){
      const title=escape(r.name+' · '+r.label);
      return `<div class="lb-entry" data-entry="${r.id}">
        <button type="button" class="lb-preview" data-do="view" data-id="${r.id}" aria-label="Inspect ${title}" title="${title}">
          ${figure(r)}
          <span class="lb-line"><b>${escape(r.name)}</b><small>${r.id}</small></span>
          <span class="lb-description">${escape(r.label)}</span>
        </button>
        <button type="button" class="lb-mark" data-lb="save" data-id="${r.id}" aria-label="Save ${title}" aria-pressed="${saved.has(r.id)}">${icon('saved')}</button>
        <button type="button" class="lb-choose" data-do="choose" data-id="${r.id}" aria-label="Use style ${title}"></button>
      </div>`;
    }
    function choices(scope=root){
      for(const btn of scope.querySelectorAll('[data-do=choose]')){
        const on=btn.dataset.id===selected;
        if(btn.getAttribute('aria-pressed')===String(on))continue;
        btn.setAttribute('aria-pressed',String(on));
        btn.innerHTML=on?icon('check')+'Selected':'Use style';
      }
      if(scope===detail)return;
      const r=refs.get(selected);
      footer.hidden=!r;
      footer.innerHTML=r?`<button type="button" class="lb-current" data-do="view" data-id="${r.id}" title="Inspect selected style">
        ${figure(r)}<span><small>Selected${subject?' for '+escape(subject):''}</small>
        <b>${escape(r.name)} · ${escape(r.label)} <span>${r.id}</span></b></span></button>
        <button type="button" class="lb-primary" data-do="sheet">${onNext?'Plan four views':'Use in plan'}${icon('next')}</button>`:'';
    }
    function setLayout(mode){
      root.dataset.layout=mode;
      for(const op of ['portraits','sheets'])find('[data-lb='+op+']').setAttribute('aria-pressed',String(mode===op));
    }
    function countSaved(){
      find('.lb-saved b').textContent=saved.size;
      find('.lb-saved').setAttribute('aria-label','Saved styles, '+saved.size);
      find('.lb-saved').setAttribute('aria-pressed',String(category==='saved'));
    }
    function render(){
      const words=norm(query.value).split(/\s+/).filter(Boolean);
      const matches=entries.filter(r=>(!character.value||character.value===r.name)&&(!kind.value||kind.value===r.kind)&&words.every(w=>r.key.includes(w)));
      const counts=new Map([['',matches.length],['installed',0]]);
      for(const r of matches){
        counts.set(r.group,(counts.get(r.group)||0)+1);
        if(r.pack)counts.set('installed',counts.get('installed')+1);
      }
      for(const btn of all('[data-category]')){
        const k=btn.dataset.category;
        btn.setAttribute('aria-pressed',String(category===k));
        btn.querySelector('small').textContent=counts.get(k)||0;
      }
      countSaved();
      visible=matches.filter(r=>category==='saved'?saved.has(r.id):category==='installed'?r.pack:!category||r.group===category);
      if(!category && !words.length)visible.sort((a,b)=>(order.get(a.id)??100)-(order.get(b.id)??100));
      if(words.length)visible.sort((a,b)=>Number(norm(b.id)===norm(query.value))-Number(norm(a.id)===norm(query.value)));
      const heading=nameOf(category);
      find('.lb-name h3').textContent=heading;
      find('.lb-name span').textContent=visible.length;
      find('[data-lb=clear]').hidden=!(query.value||character.value||kind.value);
      group.value=category;
      for(const el of [character,kind])el.parentElement.classList.toggle('lb-filtered',!!el.value);
      const emptySaved=category==='saved'&&!saved.size;
      result.innerHTML=visible.length?visible.map(card).join(''):`<div class="lb-empty">${icon(emptySaved?'saved':'search')}<b>${emptySaved?'Save a style to find it here':'No matching styles'}</b><p>${emptySaved?'Use the bookmark on any reference.':'Try a different name or clear the filters.'}</p><button type="button" data-lb="reset">${emptySaved?'Browse styles':'Clear filters'}</button></div>`;
      choices();
      scroll.scrollTop=0;
      Object.assign(state,{category,query:query.value,character:character.value,kind:kind.value});
    }

    detail.addEventListener('close',()=>{
      if(!detail.open)detail.replaceChildren();
    });
    function inspect(id){
      const r=refs.get(id);
      if(!r)return;
      current=id;
      const index=visible.indexOf(r);
      const paging=index>=0 && visible.length>1;
      detail.innerHTML=`<section>
        <div class="lb-top">
          <div><h3>${escape(r.name)}</h3><small>${escape(r.group)} · ${r.id}</small></div>
          ${paging?action('prev','Previous style','left')+'<span>'+(index+1)+' / '+visible.length+'</span>'+action('next','Next style','right'):''}
          ${action('dismiss','Close preview','close')}
        </div>
        <div class="lb-enlarge"><button type="button" data-lb="zoom" aria-pressed="false" aria-label="Zoom drawing">${figure(r,true)}</button></div>
        <div class="lb-bottom">
          <div><b>${escape(r.label)}</b><p>${escape(r.cue)}</p></div>
          <button type="button" data-lb="save" data-id="${id}" aria-pressed="${saved.has(id)}" aria-label="Save style">${icon('saved')}</button>
          <button type="button" class="lb-primary" data-do="choose" data-id="${id}"></button>
        </div></section>`;
      choices(detail);
      if(!detail.open)detail.showModal();
      find('[data-lb=dismiss]').focus({preventScroll:true});
    }
    function step(delta){
      const i=visible.indexOf(refs.get(current));
      if(i>=0 && visible.length>1)inspect(visible[(i+delta+visible.length)%visible.length].id);
    }
    function toggleSaved(id){
      if(saved.has(id))saved.delete(id);else saved.add(id);
      write(savedKey,[...saved]);
      countSaved();
      for(const b of all('[data-lb=save]')){
        if(b.dataset.id===id)b.setAttribute('aria-pressed',String(saved.has(id)));
      }
      if(category==='saved'){
        const y=scroll.scrollTop;
        render();
        scroll.scrollTop=y;
        if(detail.open)inspect(id);
      }
    }
    function reset(){
      category='';
      query.value=character.value=kind.value='';
      render();
    }
    root.addEventListener('click',event=>{
      event.stopPropagation();
      if(event.target===detail){detail.close();return;}
      const b=event.target.closest('button');
      if(!b)return;
      const {id,do:op,lb,category:key}=b.dataset;
      if(key!==undefined){category=key;render();return;}
      switch(lb||op){
        case 'exit':onClose();break;
        case 'saved':
          if(category==='saved'){
            const prev=state.beforeSaved||{};
            category=prev.category||'';
            query.value=prev.query||'';
            character.value=prev.character||'';
            kind.value=prev.kind||'';
          }else{
            state.beforeSaved={category,query:query.value,character:character.value,kind:kind.value};
            category='saved';
            query.value=character.value=kind.value='';
          }
          render();break;
        case 'save':toggleSaved(id);break;
        case 'clear':query.value=character.value=kind.value='';render();break;
        case 'reset':reset();break;
        case 'portraits':case 'sheets':{
          const top=scroll.getBoundingClientRect().top;
          const first=[...result.children].find(el=>el.getBoundingClientRect().bottom>top);
          setLayout(lb);
          write(modeKey,lb);
          first?.scrollIntoView({block:'start'});
          break;
        }
        case 'view':inspect(id);break;
        case 'dismiss':detail.close();break;
        case 'prev':step(-1);break;
        case 'next':step(1);break;
        case 'zoom':{
          const zoom=b.getAttribute('aria-pressed')!=='true';
          b.setAttribute('aria-pressed',String(zoom));
          const box=b.parentElement;
          box.scrollLeft=zoom?(box.scrollWidth-box.clientWidth)/2:0;
          box.scrollTop=0;
          break;
        }
        case 'choose':
          if(detail.open)detail.close();
          selected=id;
          choices();
          if(onNext)onPick(id);
          break;
        case 'sheet':
          if(onNext)onNext();else onPick(selected);
          break;
      }
    });
    root.addEventListener('input',event=>{
      event.stopPropagation();
      if(event.target===query)render();
    });
    root.addEventListener('change',event=>{
      event.stopPropagation();
      if(event.target===group)category=group.value;
      if(event.target.tagName==='SELECT')render();
    });
    root.addEventListener('keydown',event=>{
      event.stopPropagation();
      if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
      if(detail.open){
        if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
          event.preventDefault();step(event.key==='ArrowLeft'?-1:1);
        }
      }else if(event.key==='/'&&event.target!==query){
        event.preventDefault();query.focus();query.select();
      }else if(event.key==='Escape'){
        event.preventDefault();
        if(query.value){query.value='';render();}
        else onClose();
      }
    });
    const mode=read(modeKey,'portraits');
    setLayout(mode==='sheets'?mode:'portraits');
    render();
    scroll.scrollTop=state.top||0;
    scroll.addEventListener('scroll',()=>{state.top=scroll.scrollTop;});
    root.tabIndex=-1;
    root.focus({preventScroll:true});
  }
  return {mount};
})();
