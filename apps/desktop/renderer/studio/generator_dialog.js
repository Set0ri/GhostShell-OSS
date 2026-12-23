/* global AtelierGeneration */
'use strict';
function atelierDialog({model,images,prod,loom,lookup,readable,src,reference,image,selectedDesign,restoreArt,read,write,enqueue,addSheet,checkpoint,accept}){
  const gen=AtelierGeneration;
  const $=id=>document.getElementById(id);
  const dialog=$('generator'),provider=$('provider'),run=$('runJob');
  const option=$('jobOption').querySelector('input'),preset=$('jobPreset');
  const bytes=async blob=>new Uint8Array(await blob.arrayBuffer());
  const kinds={wardrobe:'Brainstorm',structure:'Two-view study',style:'Styled turnaround',motion:'Action sheet'};
  let bridge,session=0;
  try{
    const api=parent.ghostShellApi?.atelier;
    if(gen.desktop(navigator.userAgent,api))bridge=api;
  }catch{} // Cross-origin previews have no desktop privileges.
  const names={codex:'Codex',agy:'Antigravity',harness:'Local harness',api:'Image API'};
  const hints={
    codex:'Uses Codex on this computer. Enter a saved local thread UUID to continue it. Leave blank for a new session.',
    agy:'Runs the installed agy CLI using its current model.',
    harness:'Runs the executable set in GHOSTSHELL_ATELIER_HARNESS.',
    api:'Sends the brief and listed images to this URL. Use a trusted image edits service that accepts multipart requests. Only the URL and model are remembered.'
  };
  function change(){
    const k=provider.value,api=k==='api';
    $('endpointField').hidden=$('tokenField').hidden=!api;
    $('threadField').hidden=k!=='codex';
    $('modelField').hidden=k==='agy';
    $('imageModel').value=read('model.'+k)||'';
    $('accessToken').value='';
    $('providerHint').textContent=hints[k]+(!bridge?' Desktop tools require GhostShell on a computer.':'');
  }
  provider.onchange=change;
  preset.onclick=()=>{
    preset.hidden=true;
    $('providerHint').textContent=hints.api;
    provider.focus();
  };
  function config(){
    const k=provider.value;
    const result={provider:k,model:k==='agy'?'':$('imageModel').value.trim()};
    if(k==='api'){
      result.url=gen.endpoint($('endpoint').value);
      result.token=$('accessToken').value.trim();
      if(!result.model)throw Error('Enter the service’s image model.');
      write('image-endpoint',result.url);
    }
    if(k==='codex')result.thread=$('threadId').value.trim();
    write('provider',k);
    write('model.'+k,result.model);
    return result;
  }
  function stop(){dialog.close();}
  $('stopJob').onclick=$('dismissJob').onclick=stop;
  dialog.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&!ev.isComposing){
      ev.preventDefault();ev.stopPropagation();stop();
    }
  });
  // Only the provider form is modal. Running work belongs to the task queue.
  const home=dialog.parentElement;
  function present(inGraph){
    if(!inGraph)return dialog.showModal();
    const graph=$('branches');
    for(const el of graph.children)el.inert=true;
    graph.append(dialog);
    dialog.show();
    dialog.scrollTop=0;
  }
  dialog.onclose=()=>{
    if(dialog.open)return;
    session++;run.onclick=null;
    $('accessToken').value='';$('threadId').value='';
    if(dialog.parentElement!==home){
      home.append(dialog);
      for(const el of $('branches').children)el.inert=false;
      $('branchGenerate').focus({preventScroll:true});
    }
  };
  async function load(p,id,exact,signal){
    const r=lookup(id,p);
    let blob;
    if(!model.refs.has(id))blob=await images.get(id);
    else {
      for(const url of exact?[src(id)]:[reference(id),src(id)]){
        try{
          const response=await fetch(url,{signal,credentials:'omit',redirect:'error'});
          if(response.ok){blob=await response.blob();break;}
        }catch{signal.throwIfAborted();}
      }
    }
    if(!blob||!['image/webp','image/jpeg','image/png'].includes(blob.type))
      throw Error('Cannot read '+(r?.name||id)+'. Add the source in Atelier or open the app with the local artwork.');
    if(exact){
      const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
      const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      if(hex!==r.sha256)throw Error('The approved artwork changed. Restore the original or review a new turnaround.');
    }
    return blob;
  }
  // Isolate the selected column for another round or the two-view study. Keep the original
  // PNG, its fingerprint and the selection together in the draft history.
  async function chosenDesign(blob,n){
    const sheet=await createImageBitmap(blob);
    try{
      const edge=i=>Math.round(sheet.width*i/5),left=edge(n-1);
      if(sheet.width<5)throw Error('Choose a sheet with five columns.');
      const canvas=document.createElement('canvas');
      canvas.width=edge(n)-left;
      canvas.height=sheet.height;
      canvas.getContext('2d').drawImage(sheet,-left,0);
      const selected=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!selected)throw Error('Could not read this design.');
      return selected;
    }finally{sheet.close();}
  }
  async function desktopJob(job,request){
    const {id,signal}=job;
    signal.throwIfAborted();
    const cancel=()=>bridge({op:'cancel',id}).catch(()=>{});
    signal.addEventListener('abort',cancel,{once:true});
    try{return await bridge({...request,id});}
    finally{signal.removeEventListener('abort',cancel);}
  }
  async function draw(p,request,cfg,source,job,branch,total){
    const {signal,report}=job;
    if(request.favorite)source=await chosenDesign(source,request.favorite);
    const {stage,styles,pages}=request;
    const refs=source?[{role:'subject',blob:source}]:[];
    const unavailable=[];
    for(const id of styles){
      if(id===request.subject)continue;
      try {refs.push({role:'style',blob:await load(p,id,false,signal)});}
      catch {unavailable.push(id);}
    }
    signal.throwIfAborted();
    if(unavailable.length)await job.ask('Missing style images · '+unavailable.join(', ')+
      '. Continue with their Look Book descriptions only?', 'Use descriptions');
    let previous,first,created;
    const action=request.plan?.actions[0];
    if(action?.finish==='stride'&&action.walkKeys){
      const keys=prod.sheetFor(p,action,action.key+'-keys.png');
      if(!keys)throw Error('Restore the reviewed '+action.key+' sheet.');
      previous=await load(p,keys.id,true,signal);
    }
    for(const [i,page] of pages.entries()){
      const inputs=[...refs];
      if(i>1&&request.plan?.actions[0].finish==='steady')inputs.push({role:'style',blob:first});
      if(previous)inputs.push({role:'previous',blob:previous});
      const prompt=page.brief+'\n'+unavailable.map(id=>id+' — '+model.refs.get(id)?.cue).join('\n')+'\n'+inputs.map((ref,j)=>'Image '+(j+1)+' — '+ref.role).join('\n');
      report('Drawing '+page.name,i,total);
      signal.throwIfAborted();
      let data;
      if(cfg.provider==='api')data=await gen.send(cfg,{stage,prompt,refs:inputs},signal);
      else{
        const refs=await Promise.all(inputs.map(async({role,blob})=>({role,type:blob.type,data:await bytes(blob)})));
        signal.throwIfAborted();
        data=(await desktopJob(job,{op:'generate',stage,prompt,refs,...cfg})).image;
      }
      signal.throwIfAborted();
      report('Saving '+page.name,i,total);
      previous=gen.pngFile(data,page.name);
      if(!i)first=previous;
      const version=await images.save(previous,kinds[stage]);
      signal.throwIfAborted();
      version.generator={provider:cfg.provider,model:cfg.model,subject:request.subject,styles,
        feedback:stage==='motion'?p.notesByAction[p.action]:model.feedback(branch?.draft||p)};
      if(request.variation)version.variation=request.variation;
      if(stage==='structure'&&model.concept)version.wardrobe=model.concept(lookup(p.sheet,p));
      if(stage==='motion'){
        version.action=p.action;
        version.approved=p.design.sha256;
        version.budget=request.plan.actions[0].count;
        if(action.finish==='stride'&&action.walkKeys)version.walkKeys=action.walkKeys;
      }
      await images.put('brief-'+version.id,new Blob([prompt]));
      signal.throwIfAborted();
      await addSheet(p,version,!!branch,job);
      created=version;
    }
    await checkpoint(request.variation?'Variations of '+model.describe(request.variation):stage==='motion'?p.action+' drawings':kinds[stage],p);
    return created;
  }
  async function render(p,request,source,job,done,total){
    const {signal,report}=job;
    report('Preparing '+p.action+' sheets',done,total);
    const pages=[];
    const action=request.plan.actions[0];
    for(const page of request.pages){
      signal.throwIfAborted();
      const v=prod.sheetFor(p,action,page.name);
      if(!v)throw Error('Missing '+page.name+'. Generate or add the matching PNG first.');
      const brief=await images.get('brief-'+v.id);
      pages.push({data:await bytes(await load(p,v.id,true,signal)),brief:brief?await brief.text():page.brief});
    }
    const data=await bytes(source);
    signal.throwIfAborted();
    report('Building '+p.action+' in ShellLoom',done+1,total);
    const {files}=await desktopJob(job,{op:'render',plan:request.plan,source:data,pages});
    signal.throwIfAborted();
    const types={gif:'image/gif',webp:'image/webp',json:'application/json'};
    report('Checking '+p.action+' playback',done+2,total);
    await accept(p,files.map(f=>new File([f.data],f.name,{type:types[f.name.split('.').pop()]})),job);
  }
  async function open(project,stage,branch){
    if(dialog.open)return;
    // A previous job may publish while this brief is open for confirmation.
    const p=structuredClone(project),revision=++session;
    const install=stage==='install',build=stage==='render',generate=!install&&!build;
    const subject=branch?structuredClone(branch.draft):p;
    const r=lookup(subject.sheet,p);
    const request=install?null:gen.request(subject,r,model,prod,loom,build?'motion':stage);
    const action=request?.plan?.actions[0], stride=action?.finish==='stride';
    const keysOnly=stride&&!action.walkKeys;
    if(build&&keysOnly)throw Error('Review the eight '+action.key+' keys before building.');
    const drawing=stride&&generate?{...request,pages:[request.pages[keysOnly?0:1]]}:request;
    const art=r?.id||request?.subject||request?.styles[0];
    $('jobArt').innerHTML=request?.favorite?`<div ${selectedDesign(request.favorite)}>${image(art)}</div>`:art?image(art,!branch):'';
    restoreArt();
    $('generatorTitle').textContent=install?'Save to ShellDex':build?'Build in ShellLoom':request.variation?'Generate 5 variations':'Generate';
    $('jobName').textContent=p.name;
    $('jobScope').textContent=install?
      p.metadata.slug+' · Full reviewed pack · Local only':
      branch?branch.sheet+' · '+(request.variation?model.describe(request.variation):'All five designs'):
      request.variation?'From '+model.describe(request.variation)+' · Five front views':
      stride&&generate?(action.key==='run'?'Run':'Walk')+(keysOnly?' · 8 keys for review':' · 8 breakdowns between reviewed keys'):
      request.plan?p.action+' · '+action.count+' frames · '+request.pages.length+' page(s)':
      kinds[stage]+' · '+[request.favorite?'Design 0'+request.favorite:request.subject?'Current sheet':'',...request.styles].filter(Boolean).join(' + ');
    $('generatorConfig').hidden=!generate;
    $('jobPrompt').textContent=drawing?.pages.map(page=>page.brief).join('\n\n')||'';
    $('generatorConfig').querySelector('details').open=false;
    $('jobMessage').textContent='';

    $('jobOption').hidden=true;
    run.disabled=true;
    run.textContent=install?'Save locally':build?'Build & check':branch?'Generate 5':'Generate';
    preset.hidden=true;
    present(!!branch);
    let caps={};
    if(bridge){
      try {caps=await bridge({op:'capabilities'});}
      catch { $('jobMessage').textContent='Desktop service unavailable. Reopen GhostShell to reconnect.'; }
    }
    if(!dialog.open||session!==revision)return;
    provider.replaceChildren();
    for(const [key,label] of Object.entries(names)){
      const ready=key==='api'||!!caps[key];
      const opt=new Option(label+(ready?'':' · unavailable'),key);
      opt.disabled=!ready;
      provider.add(opt);
    }
    const saved=read('provider');
    provider.value=saved==='api'||caps[saved]?saved:['codex','agy','harness'].find(k=>caps[k])||'api';
    $('endpoint').value=read('image-endpoint')||'';
    change();
    // Keep the destination visible on repeat runs. Tokens are never restored.
    if(branch&&provider.value==='api'&&$('endpoint').value&&$('imageModel').value){
      preset.querySelector('b').textContent='Image API · '+$('imageModel').value;
      preset.querySelector('small').textContent=$('endpoint').value;
      preset.hidden=false;
      $('providerHint').textContent='The image service receives the artwork and drawing brief.';
    }
    option.checked=!keysOnly;
    $('jobOption').hidden=keysOnly||!(install||stage==='motion'&&caps.build);
    $('jobOption').querySelector('span').textContent=install?'Include in this desktop’s default Starters roster':'Build and check this action in ShellLoom';
    if(build&&!caps.build){
      $('jobMessage').textContent='Configure Node, PYTHON and LHD, then restart GhostShell. You can also export a drawing kit.';
      return;
    }
    run.disabled=false;
    run.onclick=()=>{
      let cfg;
      try{cfg=generate?config():null;}
      catch(err){$('jobMessage').textContent=err.message;return;}
      const includeStarter=option.checked;
      const buildAfter=build||stage==='motion'&&caps.build&&option.checked&&!keysOnly;
      const pageCount=generate?drawing.pages.length:0;
      const total=pageCount+(buildAfter?3:0);
      const label=install?'Save to ShellDex':build?'Build '+readable(p.action):stage==='motion'?
        readable(p.action)+' · '+(keysOnly?'Key poses':stride?'Breakdowns':'Frame sheets'):
        request.variation?'Design variations':kinds[stage];
      const path=branch&&{draft:subject};
      $('accessToken').value=$('threadId').value='';
      run.onclick=null;
      dialog.close();
      enqueue(label,async (draft,job)=>{
        const {signal,report}=job;
        if(install){
          const result=await gen.install(bridge,draft,lookup(draft.sheet,draft),images,includeStarter,(message,done,total)=>{
            // The atomic final install cannot be interrupted.
            job.committing=done===total;
            report(message,done,total);
          },signal);
          draft.installed={...result,date:new Date().toISOString()};
          await job.publish();
          return {destination:'binder',message:'Saved to local ShellDex'+(result.starter?' and Starters.':'.')};
        }
        report('Checking sources',0,total);
        const exact=!!path||!!request.plan||!!request.favorite||stage==='style'&&r?.kind==='Two-view study';
        const source=request.subject?await load(draft,request.subject,exact,signal):null;
        signal.throwIfAborted();
        const created=generate&&await draw(draft,drawing,cfg,source,job,path,total);
        if(keysOnly)return {destination:'loom',message:'Check both steps before approving the eight keys.'};
        if(buildAfter){
          await render(draft,request,source,job,pageCount,total);
          return {destination:'review',message:'Checks passed. Review both playback formats.'};
        }
        return {destination:stage==='motion'?'sprites':stage==='style'?'review':'sheet',
          created:created.id,message:stage==='motion'?'Drawings saved. Build the take in ShellLoom.':'Sheet saved.'};
      },{branch,work:p});
    };
  }
  return {open,desktop:!!bridge};
}
