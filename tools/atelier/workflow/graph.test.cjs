'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const Graph=require('./graph.js')
test('the viewer opens with 16 → 3 sheets, contacts checked before interpolation, then delivery',()=>{
 const g=Graph.create()
 assert.equal(g.run,'E')
 assert.equal(g.nodes[1].settings['Poses per sheet'],'16')
 assert.equal(g.nodes[2].settings['Poses per sheet'],'3')
 assert.equal(g.nodes[2].settings.Background,'#00ff00')
 assert.deepEqual(Graph.order(g),['ref','plan','sheets','slice','align','review','flow','grade','deliver'])
})
test('every comparison is a DAG and round-trips as a draft',()=>{
 for(const id of Graph.ids){
  const g=Graph.create(id)
  assert.deepEqual(Graph.validate(JSON.parse(JSON.stringify(g))),g)
  assert.deepEqual([...Graph.dirty(g)],[])
  const before=JSON.stringify(g)
  assert.throws(()=>Graph.link(g,'deliver','ref'),/cycle/)
  assert.throws(()=>Graph.link(g,'review','review'),/different/)
  assert.throws(()=>Graph.link(g,'plan','sheets'),/already connected/)
  assert.throws(()=>Graph.link(g,'fake','sheets'),/valid steps/)
  assert.equal(JSON.stringify(g),before)
 }
})
test('moving, renaming a workflow or annotating a key keeps its existing outputs',()=>{
 const g=Graph.create('C')
 g.nodes[3].y+=13
 g.name='Trial'
 g.marks[0]='Check continuity'
 assert.equal(Graph.dirty(g).size,0)
 g.nodes[5].settings['Review']='Check every key'
 assert.deepEqual([...Graph.dirty(g)],['review','flow','grade','deliver'])
})
test('invalid import data cannot replace an existing draft',()=>{
 for(const corrupt of [g=>g.marks[128]='invalid',g=>g.nodes[0].kind='code',g=>g.nodes.push(g.nodes[1]),g=>g.nodes[0].x=Infinity,g=>g.edges.push(['grade','ref']),g=>g.version=2]){
   const g=Graph.create()
   corrupt(g)
   assert.throws(()=>Graph.validate(g))
 }
})
test('recalculate planned guide and refinement counts without changing the recorded take',()=>{
 const g=Graph.create()
 assert.deepEqual(Graph.batches(g),{drawings:128,guide:16,refine:3,guides:8,sheets:43})
 g.nodes[1].settings['Poses per sheet']='8'
 g.nodes[2].settings['Poses per sheet']='4'
 assert.deepEqual(Graph.batches(g),{drawings:128,guide:8,refine:4,guides:16,sheets:32})
 assert.equal(Graph.batches(Graph.create('A')),null)
 for(const value of ['0','16.5','a','-1']){
   g.nodes[2].settings['Poses per sheet']=value
   assert.throws(()=>Graph.validate(g),/positive integer/)
 }
})
