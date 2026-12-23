'use strict';

// One pipeline at a time. All pages, the optional build and the final checks
// own the desktop generator until they finish, including cancellation cleanup.
function atelierQueue(changed) {
  const jobs=[];
  let running=false;
  function finish(job){
    // Release request-only tokens and input files. Keep completion order even
    // if another job was cancelled before this one finished.
    delete job.run;
    delete job.committing;
    jobs.splice(jobs.indexOf(job),1);
    jobs.push(job);
    changed(jobs);
  }
  async function drain(){
    if(running)return;
    running=true;
    try{
      let job;
      while((job=jobs.find(j=>j.state==='queued'))){
        job.state='running';
        changed(jobs);
        try{
          const result=await job.run(job);
          job.signal.throwIfAborted();
          job.state='done';
          job.message=result?.message||'Complete';
          job.open=result?.open;
        }catch(error){
          job.state=job.signal.aborted?'cancelled':'failed';
          job.message=job.signal.aborted?'Cancelled. Saved work was kept.':error?.message||String(error);
        }finally{
          finish(job);
        }
      }
    }finally{running=false;}
  }
  function add(name,label,run){
    const controller=new AbortController();
    const job={
      id:crypto.randomUUID(),name,label,run,signal:controller.signal,
      state:'queued',message:'Waiting',done:0,total:0,
      report(message,done=0,total=0){
        controller.signal.throwIfAborted();
        Object.assign(job,{message,done,total});
        changed(jobs);
      },
      // Let the user decide in the job list without blocking the whole app.
      async ask(message,choice){
        job.signal.throwIfAborted();
        const abort=()=>job.answer?.();
        try{
          await new Promise(resolve=>{
            job.signal.addEventListener('abort',abort,{once:true});
            Object.assign(job,{state:'waiting',message,choice,answer:resolve});
            changed(jobs);
          });
          job.signal.throwIfAborted();
          job.state='running';
        }finally{
          job.signal.removeEventListener('abort',abort);
          delete job.answer;
        }
      },
      cancel(){
        if(job.committing||!['running','queued','waiting'].includes(job.state))return;
        if(job.state==='queued'){
          job.state='cancelled';
          job.message='Cancelled before starting.';
          controller.abort();
          return finish(job);
        }
        job.state='stopping';
        controller.abort();
        changed(jobs);
      }
    };
    jobs.push(job);
    changed(jobs);
    drain();
    return job;
  }
  function dismiss(job){
    const index=jobs.indexOf(job);
    if(index!==-1&&!job.run){jobs.splice(index,1);changed(jobs);}
  }
  return {add,dismiss};
}

// Apply only this job's changes. A newer source, review or competing take
// goes to version history instead of replacing the user's current work.
function mergeAtelierResult(before,work,live){
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const merged={...live};
  const edits=work.versions.slice(before.versions.length);
  const actions=new Set(edits.map(v=>v.action).filter(Boolean));
  for(const key of ['takes','signoffs']){
    for(const action of new Set([...Object.keys(before[key]),...Object.keys(work[key])])){
      if(!same(before[key][action],work[key][action]))actions.add(action);
    }
  }
  if(edits.length||actions.size){
    const liveIds=new Set(live.versions.map(v=>v.id));
    const previous=new Set(before.versions.map(v=>v.id));
    if(before.versions.some(v=>!liveIds.has(v.id)))return null;
    if(edits.length)merged.versions=[...live.versions,...edits];
    if(actions.size){
      if(!same(before.design,live.design)||before.profile!==live.profile||before.multiplier!==live.multiplier)return null;
      for(const action of actions){
        if(live.versions.some(v=>!previous.has(v.id)&&v.action===action))return null;
        if(!same(before[action+'Lock'],live[action+'Lock']))return null;
        for(const field of ['finish','overrides','takes','signoffs','notesByAction','poseNotes']){
          if(!same(before[field]?.[action],live[field]?.[action]))return null;
          if(field==='takes'||field==='signoffs'){
            if(merged[field]===live[field])merged[field]={...live[field]};
            if(work[field][action])merged[field][action]=work[field][action];
            else delete merged[field][action];
          }
        }
      }
    }
  }
  const sourceFields=['stage','design','structure','style','wardrobeNotes','feedback','notes'];
  if(before.sheet!==work.sheet && (sourceFields.some(key=>!same(before[key],live[key]))||
     !same(before.versions.find(v=>v.id===before.sheet),live.versions.find(v=>v.id===before.sheet))))return null;
  for(const key of ['sheet','sheets','stage','walkLock','runLock','graduation','installed']){
    if(same(before[key],work[key]))continue;
    if(key==='stage'&&before.stage!==live.stage)continue;
    if(!same(before[key],live[key])&&!same(work[key],live[key]))return null;
    if(work[key]===undefined)delete merged[key];else merged[key]=work[key];
  }
  if(actions.size)delete merged.graduation;
  return merged;
}

function atelierActivity(){
  const get=id=>document.getElementById(id);
  const summary=get('taskSummary'),list=get('taskList'),dialog=get('taskHistory');
  const queue=atelierQueue(refresh);
  const rows=new Map();
  const busy=j=>Boolean(j.run);
  function place(){
    const host=get('branches').open?get('branches'):!get('panel').hidden?get('panel'):document.body;
    if(summary.parentElement===host)return;
    summary.inert=false;
    if(host===document.body)host.append(summary);
    else host.querySelector('header').after(summary);
  }
  function status(job){
    if(job.state==='stopping')return 'Stopping…';
    if(job.state==='queued')return 'Queued';
    return job.message;
  }
  function meter(el,job){
    const bar=el.querySelector('progress');
    bar.max=job.total||1;
    if(job.state==='done')bar.value=bar.max;
    else if(job.total&&job.done>0)bar.value=job.done;
    else bar.removeAttribute('value');
    bar.hidden=!['running','stopping'].includes(job.state);
    bar.setAttribute('aria-label',job.name+' · '+job.label);
    el.dataset.state=job.state;
  }
  function button(text,fn){
    const b=document.createElement('button');
    b.textContent=text;b.onclick=fn;b.className='secondary';
    return b;
  }
  function refresh(jobs){
    for(const [job,row] of rows)if(!jobs.includes(job)){row.remove();rows.delete(job);}
    summary.hidden=!jobs.length;
    if(!jobs.length){dialog.close();return;}
    place();
    const active=jobs.filter(busy),current=active[0]||jobs.at(-1);
    const count=job=>job.total>1&&busy(job)?job.done+' / '+job.total:'';
    const main=current.state==='waiting'?'Needs input':active.length?status(current):current.state==='done'?'Ready':current.state==='failed'?'Failed':'Cancelled';
    summary.querySelector('b').textContent=current.name+' · '+(active.length?main:current.label);
    summary.querySelector('small').textContent=[active.length?count(current):main,
      active.length>1?'+'+(active.length-1)+' queued':jobs.length>1?jobs.length+' jobs':''].filter(Boolean).join(' · ');
    summary.title=current.label+' — '+status(current);
    summary.setAttribute('aria-label','Atelier jobs · '+summary.querySelector('b').textContent+' · '+summary.querySelector('small').textContent);
    meter(summary,current);
    const order=[...active,...jobs.filter(j=>!busy(j)).reverse()];
    for(const [index,job] of order.entries()){
      let row=rows.get(job);
      if(!row){
        row=document.createElement('li');
        row.innerHTML='<b></b><div class="taskButtons"></div><span></span><progress></progress>';
        rows.set(job,row);
        row.querySelector('b').textContent=job.name+' · '+job.label;
      }
      if(list.children[index]!==row)list.insertBefore(row,list.children[index]||null);
      if(row.dataset.state===job.state&&!busy(job))continue;
      const actions=row.querySelector('div');
      if(row.dataset.state!==job.state||job.committing){
        if(busy(job)){
          const cancel=button('Cancel',job.cancel);
          cancel.disabled=job.state==='stopping'||!!job.committing;
          actions.replaceChildren(cancel);
          if(job.state==='waiting')actions.prepend(button(job.choice,()=>job.answer?.()));
        }else{
          actions.replaceChildren();
          if(job.open)actions.append(button('Open',()=>{dialog.close();job.open();}));
          actions.append(button('Dismiss',()=>queue.dismiss(job)));
        }
      }
      row.querySelector('span').textContent=[status(job),count(job)].filter(Boolean).join(' · ');
      meter(row,job);
    }
    get('clearTasks').disabled=jobs.every(busy);
    get('clearTasks').onclick=()=>jobs.filter(j=>!busy(j)).forEach(queue.dismiss);
  }
  summary.onclick=()=>{dialog.showModal();dialog.scrollTop=0;};
  get('closeTasks').onclick=()=>dialog.close();
  const observer=new MutationObserver(place);
  observer.observe(get('branches'),{attributes:true,attributeFilter:['open']});
  observer.observe(get('panel'),{attributes:true,attributeFilter:['hidden']});
  return queue;
}
if(typeof module!=='undefined')module.exports={atelierQueue,mergeAtelierResult};
