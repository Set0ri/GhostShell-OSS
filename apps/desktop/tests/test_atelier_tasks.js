'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {setImmediate:tick}=require('node:timers/promises');
const {atelierQueue,mergeAtelierResult}=require('../renderer/studio/tasks');
const {archive}=require('../renderer/studio/production');

test('the whole drawing and build hold the queue until cancellation cleanup finishes',async()=>{
  const events=[],queue=atelierQueue(()=>{});
  const first=queue.add('A','Draw',async job=>{
    job.report('Drawing idle-02.png',1,3);
    await new Promise(resolve=>job.signal.addEventListener('abort',resolve));
    await tick();
    events.push('cleaned');
  });
  const waiting=queue.add('B','Check',()=>events.push('should not run'));
  const last=queue.add('C','Kit',()=>{events.push('export');return {message:'Exported'};});
  assert.deepEqual([first.state,first.done,first.total,waiting.state],['running',1,3,'queued']);
  waiting.cancel();
  first.cancel();
  assert.deepEqual([first.state,waiting.state,last.state],['stopping','cancelled','queued']);
  await tick();await tick();
  assert.deepEqual(events,['cleaned','export']);
  assert.equal(first.state,'cancelled');
  assert.equal(last.message,'Exported');
  for(const j of [first,waiting,last])assert(!j.run);
});

test('questions, errors, and atomic saves have explicit outcomes',async()=>{
  let rows;
  const queue=atelierQueue(jobs=>{rows=jobs;});
  const first=queue.add('A','Draw',job=>job.ask('Style missing','Use descriptions'));
  assert.equal(first.state,'waiting');
  first.cancel();
  const second=queue.add('B','Draw',async job=>{
    await job.ask('Style missing','Use descriptions');
    throw Error('Provider unavailable');
  });
  const third=queue.add('C','Save',job=>{job.committing=true;job.cancel();});
  await tick();
  assert.equal(first.state,'cancelled');
  assert.equal(second.state,'waiting');
  second.answer();
  await tick();
  assert.equal(second.state,'failed');
  assert.equal(second.message,'Provider unavailable');
  assert.equal(third.state,'done');
  for(const j of [...rows])queue.dismiss(j);
  assert.equal(rows.length,0);
});

function draft(){
  return {id:'shell',sheet:'ref',stage:'motion',design:{id:'ref',sha256:'original'},
    versions:[{id:'ref'}],finish:{},overrides:{},takes:{},signoffs:{},multiplier:1};
}

test('multi-page actions merge across independent results, preserving editor state and approvals',()=>{
  const base=draft(),work=structuredClone(base),live=structuredClone(base);
  live.action='walk';live.versions.push({id:'walk-01',action:'walk'});
  live.metadata={slug:'new_name'};live.signoffs.walk={reviewed:true};
  work.versions.push({id:'idle-01',action:'idle'});
  const first=mergeAtelierResult(base,work,live);
  const next=structuredClone(work);
  next.versions.push({id:'idle-02',action:'idle'});
  next.takes.idle={report:'checked'};
  const second=mergeAtelierResult(work,next,first);
  assert.deepEqual(second.versions.map(v=>v.id),['ref','walk-01','idle-01','idle-02']);
  assert.equal(second.action,'walk');
  assert.equal(second.metadata.slug,'new_name');
  assert.equal(second.signoffs.walk.reviewed,true);
  assert.deepEqual(second.takes.idle,next.takes.idle);
  assert.equal(live.takes.idle,undefined);
});

test('conflicting sources, locks, sheets or reviews stay out of the active draft',()=>{
  const base=draft(),work=structuredClone(base);
  work.versions.push({id:'keys',action:'walk'});
  for(const edit of [p=>p.design.sha256='new',p=>p.walkLock={approved:'new'},
    p=>p.finish.walk='stride',p=>p.versions.push({id:'other',action:'walk'}),
    p=>p.signoffs.walk={reviewed:true},p=>p.versions=[],p=>p.multiplier=4]){
    const live=structuredClone(base);
    edit(live);
    assert.equal(mergeAtelierResult(base,work,live),null);
  }
  const board={...base,sheet:'new',versions:[...base.versions,{id:'new'}]};
  assert.equal(mergeAtelierResult(base,board,{...base,sheet:'another'}),null);
  assert.equal(mergeAtelierResult(base,board,{...base,wardrobeNotes:'new idea'}),null);
});

test('a revision invalidates just the affected take and its final approval',()=>{
  const base=draft();
  base.walkLock={approved:'old'};
  base.signoffs.walk={reviewed:true};base.takes.walk={report:'old'};base.graduation={date:'old'};
  const work=structuredClone(base);
  delete work.signoffs.walk;delete work.takes.walk;delete work.walkLock;delete work.graduation;
  work.versions.push({id:'walk-keys',action:'walk'});
  const next=mergeAtelierResult(base,work,base);
  assert(!next.signoffs.walk&&!next.takes.walk&&!next.walkLock&&!next.graduation);
  assert(base.signoffs.walk&&base.takes.walk&&base.walkLock&&base.graduation);
});

test('archive progress counts files and stops before assembling a cancelled download',async()=>{
  const controller=new AbortController(),events=[];
  const items=['one','two','three'].map(name=>[name,new Blob([name])]);
  await assert.rejects(archive(items,(_,i,total)=>{
    events.push([i,total]);
    if(i===1)controller.abort();
  },controller.signal),{name:'AbortError'});
  assert.deepEqual(events,[[0,3],[1,3]]);
});
