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
const csv=path.join(__dirname,'../../output/Shell-roster/Frame-plan.csv');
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
