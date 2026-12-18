/* global AtelierGeneration */
'use strict';
function atelierDialog({model,images,prod,loom,lookup,src,reference,image,restoreArt,read,write,save,show,accept}){
  const gen=AtelierGeneration;
  const $=id=>document.getElementById(id);
  const dialog=$('generator'),provider=$('provider'),run=$('runJob'),progress=$('jobProgress');
  const option=$('jobOption').querySelector('input');
  const bytes=async blob=>new Uint8Array(await blob.arrayBuffer());
  const kinds={wardrobe:'Wardrobe study',structure:'Two-view study',style:'Styled turnaround',motion:'Action sheet'};
  let bridge,controller,jobId;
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
  function report(text,done,total){
    progress.hidden=false;
    progress.querySelector('b').textContent=text;
    progress.querySelector('small').textContent=total?done+' / '+total:'';
    const bar=progress.querySelector('progress');
    bar.max=total||1;
    if(done)bar.value=done;else bar.removeAttribute('value');
    if(done&&done===total)$('stopJob').disabled=true;
  }
  function stop(){
    if(!controller)return dialog.close();
    controller.abort();
    $('stopJob').disabled=true;
    if(bridge)bridge({op:'cancel',id:jobId}).catch(()=>{});
  }
  $('stopJob').onclick=$('dismissJob').onclick=stop;
  dialog.oncancel=ev=>{ev.preventDefault();stop();};
  dialog.onclose=()=>{$('accessToken').value='';$('threadId').value='';};
  async function load(id,exact){
    const r=lookup(id);
    let blob;
    if(!model.refs.has(id))blob=await images.get(id);
    else {
      for(const url of exact?[src(id)]:[reference(id),src(id)]){
        try{
          const response=await fetch(url,{credentials:'omit',redirect:'error'});
          if(response.ok){blob=await response.blob();break;}
        }catch{}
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
  async function draw(p,request,cfg,source,signal){
    const {stage,styles,pages}=request;
    const refs=source?[{role:'subject',blob:source}]:[];
    const unavailable=[];
    for(const id of styles){
      if(id===request.subject)continue;
      try {refs.push({role:'style',blob:await load(id,false)});}
      catch {unavailable.push(id);}
    }
    if(unavailable.length&&!confirm('Style images unavailable here — '+unavailable.join(', ')+'. Use the Look Book descriptions without those images?'))throw Error('Cancelled before generation.');
    let previous,first;
    for(const [i,page] of pages.entries()){
      const inputs=[...refs];
      if(i>1&&request.plan?.actions[0].finish==='steady')inputs.push({role:'style',blob:first});
      if(previous)inputs.push({role:'previous',blob:previous});
      const prompt=page.brief+'\n'+unavailable.map(id=>id+' — '+model.refs.get(id)?.cue).join('\n')+'\n'+inputs.map((ref,j)=>'Image '+(j+1)+' — '+ref.role).join('\n');
      report('Drawing '+page.name,i,pages.length);
      signal.throwIfAborted();
      let data;
      if(cfg.provider==='api')data=await gen.send(cfg,{stage,prompt,refs:inputs},signal);
      else{
        const refs=await Promise.all(inputs.map(async({role,blob})=>({role,type:blob.type,data:await bytes(blob)})));
        signal.throwIfAborted();
        data=(await bridge({op:'generate',id:jobId,stage,prompt,refs,...cfg})).image;
      }
      signal.throwIfAborted();
      previous=gen.pngFile(data,page.name);
      if(!i)first=previous;
      const version=await images.save(previous,kinds[stage]);
      version.generator={provider:cfg.provider,model:cfg.model,subject:request.subject,styles};
      if(stage==='structure'&&model.concept)version.wardrobe=model.concept(lookup(p.sheet));
      if(stage==='motion'){
        version.action=p.action;
        version.approved=p.design.sha256;
        version.budget=request.plan.actions[0].count;
        await images.put('brief-'+version.id,new Blob([prompt]));
      }else p.sheet=version.id;
      p.versions.push(version);
      save();
    }
  }
  async function render(p,request,source,signal){
    report('Building and checking motion');
    const pages=[];
    const action=request.plan.actions[0];
    for(const page of request.pages){
      const v=p.versions.findLast(v=>v.kind==='Action sheet'&&v.approved===p.design.sha256&&
        v.action===p.action&&v.name===page.name&&(!v.budget||v.budget===action.count));
      if(!v)throw Error('Missing '+page.name+'. Generate or add the matching PNG first.');
      const brief=await images.get('brief-'+v.id);
      pages.push({data:await bytes(await load(v.id,true)),brief:brief?await brief.text():page.brief});
    }
    const data=await bytes(source);
    signal.throwIfAborted();
    const {files}=await bridge({op:'render',id:jobId,plan:request.plan,source:data,pages});
    signal.throwIfAborted();
    const types={gif:'image/gif',webp:'image/webp',json:'application/json'};
    await accept(files.map(f=>new File([f.data],f.name,{type:types[f.name.split('.').pop()]})));
  }
  async function open(p,stage){
    if(dialog.open)return;
    const install=stage==='install',build=stage==='render',generate=!install&&!build;
    const r=lookup(p.sheet);
    const request=install?null:gen.request(p,r,model,prod,loom,build?'motion':stage);
    const art=r?.id||request?.styles[0];
    $('jobArt').innerHTML=art?image(art,true):'';
    restoreArt();
    $('generatorTitle').textContent=install?'Save to ShellDex':build?'Build in ShellLoom':'Generate';
    $('jobName').textContent=p.name;
    $('jobScope').textContent=install?
      p.metadata.slug+' · Full reviewed pack · Local only':
      request.plan?p.action+' · '+request.plan.actions[0].count+' drawings · '+request.pages.length+' page(s)':
      kinds[stage]+' · '+[request.subject?'Current sheet':'',...request.styles].filter(Boolean).join(' + ');
    $('generatorConfig').hidden=!generate;
    $('jobPrompt').textContent=request?.pages.map(page=>page.brief).join('\n\n')||'';
    $('generatorConfig').querySelector('details').open=false;
    $('jobMessage').textContent='';
    progress.hidden=true;
    $('jobOption').hidden=true;
    run.disabled=true;
    run.textContent=install?'Save locally':build?'Build & check':'Generate';
    dialog.showModal();
    let caps={};
    if(bridge){
      try {caps=await bridge({op:'capabilities'});}
      catch { $('jobMessage').textContent='Desktop service unavailable. Reopen GhostShell to reconnect.'; }
    }
    if(!dialog.open)return;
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
    option.checked=true;
    $('jobOption').hidden=!(install||stage==='motion'&&caps.build);
    $('jobOption').querySelector('span').textContent=install?'Include in this desktop’s default Starters roster':'Build and check this action in ShellLoom';
    if(build&&!caps.build){
      $('jobMessage').textContent='Configure Node, PYTHON and LHD, then restart GhostShell. You can also export a drawing kit.';
      return;
    }
    run.disabled=false;
    run.onclick=async()=>{
      controller=new AbortController();
      const {signal}=controller;
      jobId=crypto.randomUUID();
      run.disabled=option.disabled=$('generatorConfig').disabled=true;
      $('jobMessage').textContent='';
      report('Checking sources');
      try{
        let destination,text;
        if(install){
          const result=await gen.install(bridge,p,r,images,option.checked,report,signal);
          p.installed={...result,date:new Date().toISOString()};
          save();
          destination='binder';
          text='Saved to local ShellDex'+(result.starter?' and Starters.':'.');
        }else{
          const cfg=generate?config():null;
          const source=request.subject?await load(request.subject,!!request.plan):null;
          if(generate)await draw(p,request,cfg,source,signal);
          if(build||stage==='motion'&&caps.build&&option.checked){
            await render(p,request,source,signal);
            destination='review';text='Checks passed. Review both playback formats.';
          }else{
            destination=stage==='motion'?'sprites':stage==='style'?'review':'sheet';
            text=stage==='motion'?'Drawings saved. Build the take in ShellLoom.':'Iteration saved. Review before moving on.';
          }
        }
        dialog.close();
        show(destination,text);
      }catch(err){
        progress.hidden=true;
        $('jobMessage').textContent=signal.aborted?'Stopped. Completed sheets remain in the draft.':err.message;
        if(!install)show(stage==='motion'||build?'loom':'sheet');
      }finally{
        controller=null;
        $('accessToken').value='';
        run.disabled=option.disabled=$('generatorConfig').disabled=$('stopJob').disabled=false;
      }
    };
  }
  return {open,desktop:!!bridge};
}
