'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const loom = require('../../../desktop_electron/renderer/js/shell_loom_studio');
const gen = require('../../../desktop_electron/renderer/studio/generation');
const prod = require('../../../desktop_electron/renderer/studio/production');

const ref = {id:'painted',kind:'Styled turnaround',sha256:'a'.repeat(64)};
const project = {name:'Painted',design:ref};
prod.setup(project);

for (const [key,count,pattern] of [
  ['typing',2,/Alternate left and right/],
  ['typing_3',3,/left, center, right, center/],
  ['typing_4',4,/outer pair.*inner pair/]
]) {
  test(key+' keeps the same key count and contacts on every page',()=>{
    const draft = loom.plan({action:key,multiplier:5});
    const plan = prod.buildPlan(project,ref,draft,loom);
    const [action] = plan.actions;
    assert.equal(action.ms,1220);
    assert.equal(action.count,40);
    assert.equal(action.once,false);
    const pages = gen.pages(plan,'Rounded enamel',loom);
    assert.equal(pages.length,2);
    for (const brief of [loom.brief('motion','Painted','',draft),...pages.map(p=>p.brief)]) {
      assert.ok(brief.includes('exactly '+count+' giant blank keycaps'));
      assert.match(brief,/No extra keys, letters, numbers, symbols/);
      assert.match(brief,/approved silhouette, palette/);
      assert.match(brief,/Only the pressed keys sink/);
      assert.match(brief,/Lock the base/);
      assert.match(brief,pattern);
    }
    assert.match(loom.typingReview(key),pattern);
    assert.ok(loom.typingReview(key).includes(count+' giant'));
    assert.match(pages[1].brief,/25–40 of 40/);
  });
}
test('full profiles include all three layouts without changing unrelated drawings',()=>{
  for (const profile of ['general','adult_stage','male']) {
    const brief = loom.brief('motion','Painted','',loom.plan({profile}));
    assert.equal(brief.match(/giant blank keycaps/g).length,3);
  }
  const idle = loom.plan({action:'idle'});
  assert.equal(loom.typingReview('idle'),'');
  assert.doesNotMatch(loom.brief('motion','Painted','',idle),/keycaps/);
  const plan = prod.buildPlan(project,ref,idle,loom);
  for (const {brief} of gen.pages(plan,'',loom)) assert.doesNotMatch(brief,/keycaps/);
});
