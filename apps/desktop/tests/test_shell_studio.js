'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const loom = require('../renderer/js/shell_loom_studio');
const catalog = require('../renderer/js/shell_loom_catalog');
const projects = require('../renderer/studio/projects');
const library = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../renderer/studio/library.js'),'utf8')+'\nStudioLibrary');
const model = projects(loom,library);
const production = require('../renderer/studio/production');
{
  const p=model.create('canvas-draft','Canvas');
  production.setup(p);
  const next=()=>model.workflow(p,production).next.id;
  const add=(kind,id)=>{
    const v={kind,id,sha256:id.repeat(64)};
    model.recordSheet(p,v);
    p.versions.push(v);p.sheet=id;
    return v;
  };
  assert.equal(next(),'wardrobe');
  const board=add('Wardrobe study','a');
  board.picks={outfit:1,hair:1,build:1};
  assert.equal(next(),'wardrobe');
  model.approveConcept(p);
  assert.equal(next(),'structure');
  const study=add('Two-view study','b');
  p.structure={id:study.id,sha256:board.sha256};
  assert.equal(next(),'structure');
  p.structure.sha256=study.sha256;
  assert.equal(next(),'book');
  p.style='R22';p.stage='style';
  assert.equal(next(),'sheet');
  const design=add('Styled turnaround','c');
  assert.equal(next(),'sheet');
  p.design={id:design.id,sha256:design.sha256};
  assert.equal(next(),'loom');
  const a=production.hdAction(model.plan(p).actions[0]);
  p.takes.idle={approved:design.sha256,signature:'review-test',frames:a.count,ms:a.ms,once:a.once,flip:a.flip,finish:'original'};
  assert.equal(next(),'review','Machine checks require playback review');
  p.signoffs.idle={signature:'review-test'};
  assert.equal(next(),'binder','Add missing credits');
  p.metadata.author='Studio';
  assert.equal(next(),'review','Final handoff requires approval');
  p.graduation={identity:model.workflow(p,production).status.identity};
  assert.equal(next(),'binder');
  p.single=false;
  assert.equal(next(),'loom','Full scope has remaining actions');
  p.single=true;
  p.stage='wardrobe';p.sheet=board.id;
  assert.equal(next(),'binder','Inspecting an earlier drawing retains downstream work');
  const saved=structuredClone(p);
  delete board.concept;
  model.recordSheet(p,board);
  assert.equal(next(),'wardrobe');
  assert.equal(model.sheets(p).style,undefined);
  assert.equal(p.versions.length,3);
  assert.equal(model.workflow(model.restore(p,saved),production).next.id,'review');
  const branch=model.branch(saved,'sibling','Summer',10);
  production.setup(branch);
  assert.equal(model.workflow(branch,production).next.id,'sheet','Branches need their own approval');
}
assert.equal(model.refs.size,loom.styles.length);
assert.equal(loom.chapters.length,new Set(loom.styles.map(r=>r.group)).size);
assert.equal(model.refs.size,Object.keys(library.plates).length);
assert.deepEqual(new Set(loom.styles.filter(r=>r.pack).map(r=>r.pack)),new Set(Object.keys(library.packs)));
for(const id of model.list) assert(model.refs.has(id),id);
for(const r of model.groups) {
  assert(r.cue && r.kind && r.source,r.id);
  if(r.pack){
    const pack=library.packs[r.pack];
    assert(pack.clips[r.motion]&&pack.samples[r.motion],r.id);
    for(const sample of Object.values(pack.samples)) {
      assert(sample.frames.length && sample.frames.every(n=>n>=0&&n<sample.count));
    }
  }
}
for (const [code,group] of Object.entries({R05:'Charcoal',R03:'Toon',D03:'Lit chibi',R26:'Papercraft',R24:'Pastoral',R08:'Ink',R25:'Ink'})) {
  assert.equal(model.refs.get(code).group,group);
}
const csv=path.join(__dirname,'../../../output/Shell-roster/Frame-plan.csv');
if(fs.existsSync(csv)) {
  const rows=fs.readFileSync(csv,'utf8').trim().split(/\r?\n/).slice(1);
  assert.equal(catalog.actions.length,rows.length);
  for (const [i,line] of rows.entries()){
    const [,key,adult,male,ms,base]=line.split(',');
    const a=catalog.actions[i];
    assert.deepEqual([a[0],a[6]||a[0],a[7]||a[0],a[2],a[1]],[key,adult,male,+ms,+base]);
  }
}
for (const profile of ['general','male','adult_stage']) {
  const base=loom.plan({profile});
  assert.equal(new Set(base.actions.map(a=>a.key)).size,114);
  assert.equal(base.total,670);
  for (let multiplier=1;multiplier<=5;multiplier++){
    const job=loom.job({profile,multiplier},'Draft',[]);
    assert.equal(job.total,670*multiplier);
    for(const [i,a] of job.actions.entries()){
      assert.equal(a.ms,base.actions[i].ms);
      assert.equal(a.count,a.base*multiplier);
      assert.equal(a.count,a.sheets.reduce((s,t)=>s+t.rows*t.cols,0));
      assert(a.sheets.every(t=>t.count<=24));
    }
  }
}
const fresh=model.create('new-study','Design');
fresh.wardrobeNotes='Explore five seasonal coats.';
const first=model.exportDraft(fresh);
assert.match(first.brief,/five seasonal coats/);
assert.equal(first.stage,'wardrobe');
assert.deepEqual(first.views.wardrobe,{rows:1,columns:5,view:'front'});
assert.match(first.brief,/5 distinct full-length front views.*one row of five/);
assert.match(first.brief,/softly rounded/);
assert.deepEqual(first.actions.map(a=>a.key),['idle']);
assert.deepEqual(first.refs,['BM07','D09']);
assert.equal(first.style,null);
assert.match(first.brief,/BM07 .*The Legend of Hei 2 .*80%.*D09 .*Pastoral Ruby .*20%/s);
assert.match(first.brief,/pure white background.*Bake highlights/);
for(const id of first.refs) assert(first.brief.includes(model.refs.get(id).source));
fresh.style='R05';
assert.deepEqual(model.exportDraft(fresh).refs,first.refs);
{
  const draft=structuredClone(fresh);
  const sheet={id:'ideas',kind:'Brainstorm',sha256:'a'.repeat(64)};
  draft.versions.push(sheet);
  draft.sheet=sheet.id;
  for(const n of [0,6,3.5,undefined]){
    sheet.favorite=n;
    assert.throws(()=>model.approveConcept(draft));
  }
  model.pick(draft,0);
  model.setFeedback(draft,'Whole sheet note');
  assert.throws(()=>model.pick(draft,6));
  model.pick(draft,4);
  model.setFeedback(draft,'Shorter jacket');
  const job=model.exportDraft(draft);
  assert.deepEqual(job.variation,{id:sheet.id,sha256:sheet.sha256,favorite:4});
  assert.match(job.brief,/Draw exactly 5 new variations.*Use only Design 04 on the reference sheet.*Shorter jacket/s);
  assert.doesNotMatch(job.brief,/Whole sheet note/);
  assert.equal(job.concept,undefined);
  assert.equal(model.concept(sheet),undefined);
  model.pick(draft,3);
  assert.equal(model.feedback(draft),'');
  model.pick(draft,0);
  assert.equal(model.feedback(draft),'Whole sheet note');
  assert.equal(model.exportDraft(draft).variation,undefined);
  model.pick(draft,4);
  assert.equal(model.feedback(draft),'Shorter jacket');
  model.approveConcept(draft);
  assert.match(model.exportDraft(draft).brief,/detailed neutral two-view turnaround.*Use only Design 04/s);
  assert.equal(model.concept({...sheet,favorite:2}),undefined);
  assert.equal(model.concept({...sheet,sha256:'b'.repeat(64)}),undefined);
  assert.deepEqual(draft.finish,{walk:'stride',run:'stride'});
  const approved=structuredClone(draft);
  const fork=model.branchDraft(draft,sheet,1);
  assert.equal(model.concept(fork.versions.find(v=>v.id===sheet.id)),undefined);
  assert.equal(model.feedback(fork),'');
  model.setFeedback(fork,'Little gold buttons');
  const next=model.exportDraft(fork,{isolateFavorite:true});
  assert.equal(next.variation.favorite,1);
  assert.match(next.brief,/Use only Design 01, the single.*Little gold buttons/s);
  assert.equal(model.feedback(model.branchDraft(draft,sheet,4)),'Shorter jacket');
  const all=model.branchDraft(draft,sheet,0);
  assert.equal(model.feedback(all),'Whole sheet note');
  assert.equal(model.exportDraft(all).variation,undefined);
  assert.equal(model.concept(sheet).favorite,4);
  assert.deepEqual({...draft,feedback:approved.feedback},approved);
  assert.throws(()=>model.branchDraft(draft,sheet,8));
}
{
  const p=model.create('fork-test','Sprout');
  const add=(id,options={})=>p.versions.push({kind:'Brainstorm',id,sha256:id.repeat(64),...options});
  const seed={id:'a',sha256:'a'.repeat(64),favorite:4};
  add('a',{favorite:2});
  add('b',{variation:seed});
  add('c',{variation:{...seed,favorite:1}});
  add('d',{variation:seed});
  add('e',{variation:{...seed,sha256:'2'.repeat(64)},generator:{subject:'a'}});
  add('f',{variation:{...seed,favorite:6}});
  add('0',{generator:{subject:'b'}});
  add('1',{variation:{...seed,id:'gone'}});
  const original=structuredClone(p);
  const tree=model.branchTree(p);
  assert.deepEqual(tree[0].children.map(n=>[n.art.id,n.from]),[['b',4],['c',1],['d',4]]);
  assert.equal(tree[6].parent,tree[1]);
  assert.equal(tree[6].from,0);
  assert.deepEqual(tree.filter(n=>!n.parent).map(n=>n.art.id),['a','e','f','1']);
  assert.deepEqual(p,original);
}
const board={id:'wardrobe-1',kind:'Wardrobe study',sha256:'b'.repeat(64),name:'draft.png'};
fresh.versions.push(board);
fresh.sheet=board.id;
const row={sha256:board.sha256,approvedForFrontBack:true,selected:{outfit:{number:'03'},hair:{number:'10'},build:{number:'02'}}};
const choices={stage:'wardrobe',concepts:[{sha256:'a'.repeat(64)},row]};
assert.throws(()=>model.approveConcept(fresh));
assert.throws(()=>model.importPicks({...board,sha256:'c'.repeat(64)},choices));
model.importPicks(board,choices);
assert.equal(model.concept(board),undefined);
assert.equal(fresh.stage,'wardrobe');
for(const number of ['00','11',4.5,null,{},['01']]){
  const invalid=structuredClone(choices);
  invalid.concepts[1].selected.hair.number=number;
  assert.throws(()=>model.importPicks(board,invalid));
}
model.approveConcept(fresh);
const pair=model.exportDraft(fresh);
assert.equal(pair.stage,'structure');
assert.doesNotMatch(pair.brief,/five seasonal coats/);
assert.equal(pair.concept.sha256,board.sha256);
assert.match(pair.brief,/two-view turnaround.*outfit 03, hair 10, build 02/s);
assert.deepEqual(pair.refs,first.refs);
const source=structuredClone(fresh);
Object.assign(source,{
  metadata:{slug:'original',name:'Design',author:'A',bio:'Coats',license:'Local',sequences:''},
  design:{id:'old'},structure:{id:'study'},walkLock:{},takes:{walk:{}},signoffs:{walk:{}},
  installed:{slug:'old'},graduation:{identity:'old'},notesByAction:{walk:'Softer landing'},overrides:{walk:2}
});
source.versions.push({kind:'Action sheet',action:'walk'});
const branch=model.branch(source,'new-id','Winter',7);
assert.deepEqual(model.exportDraft(branch).origin,{project:source.id,number:7,name:'Design'});
assert.equal(branch.stage,'wardrobe');
assert.equal(branch.versions.length,1);
assert.equal(branch.versions[0].concept,undefined);
assert.equal(branch.metadata.author,'A');
assert.equal(branch.metadata.slug,undefined);
for(const key of ['design','structure','walkLock','takes','signoffs','installed','graduation'])assert.equal(branch[key],undefined);
branch.versions[0].picks.hair=9;
branch.overrides.walk=4;
assert.equal(source.versions[0].picks.hair,10);
assert.equal(source.overrides.walk,2);
assert.throws(()=>model.restore(branch,source));
const restored=model.restore({...fresh,installed:{slug:'current'}},source);
assert.equal(restored.installed.slug,'current');
assert.equal(restored.graduation,undefined);
assert.deepEqual(restored.takes,source.takes);
assert.equal(restored.notesByAction.walk,'Softer landing');
assert.equal(source.graduation.identity,'old');
assert.equal(fresh.design,undefined);
assert.equal(model.concept({...board,sha256:'c'.repeat(64)}),undefined);
board.picks.hair=4;
assert.equal(model.concept(board),undefined);
assert.doesNotMatch(model.exportDraft(fresh).brief,/outfit 03/);
fresh.sheet='';
fresh.stage='style';
const next=model.exportDraft(fresh);
assert.deepEqual(next.refs,['R05']);
assert.match(next.brief,/pure white background/);
assert.doesNotMatch(next.brief,/BM07|D09/);
fresh.stage='motion';
assert.doesNotMatch(model.exportDraft(fresh).brief,/BM07|D09|white background/);
const draft=model.create('Q06');
draft.style='R05';
const job=model.exportDraft(draft);
assert.equal(job.status,'draft');
assert.equal(job.reference.id,'Q06');
assert.equal(job.style.id,'R05');
assert.match(job.brief,/four aligned/);
assert.equal(job.views.structure.length,2);
assert.equal(job.views.styled.length,4);
Object.assign(draft,{stage:'motion',action:'walk',single:true,multiplier:2,overrides:{walk:5,idle:4}});
assert.equal(model.exportDraft(draft).total,40);
assert.equal(model.exportDraft(draft).actions[0].ms,1000);
draft.single=false;
assert.equal(model.exportDraft(draft).total,1340+24*2+8*3);
assert.deepEqual(loom.plan({multiplier:5}).timingReview,['run','fall_front','flip']);
for(const bad of [0,1.5,6,'2',NaN]) assert.throws(()=>loom.plan({multiplier:bad}));
for(const bad of [{profile:'unknown'},{action:'missing'},{overrides:{walk:0}},{overrides:{bad:1}}])assert.throws(()=>loom.plan(bad));
console.log('Shell Atelier passed',model.refs.size,'references,',Object.keys(library.packs).length,'packs and all 3 profiles at 1–5×.');
