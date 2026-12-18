'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {version,exposures}=require('./keyed.cjs')
const {checkKeys,audit}=require('./continuity.cjs')
const {distance,samplePair,pace}=require('./pacing.cjs')
const prod=require('../../../desktop_electron/renderer/studio/production')
const gen=require('../../../desktop_electron/renderer/studio/generation')
const studio=require('../../../desktop_electron/renderer/js/shell_loom_studio')

function kit(ref,actions) {
  const project={name:'Idle test',design:ref,finish:{idle:'keyed'}}
  prod.setup(project)
  const plan=studio.plan({profile:'adult_stage'})
  plan.actions=plan.actions.filter(a=>actions.includes(a.key))
  return prod.buildPlan(project,ref,plan,studio)
}
test('one sheet supplies the eight keys of a complete four-second loop',()=>{
  const plan=kit({kind:'Turnaround',id:'a',sha256:'a'.repeat(64)},['idle'])
  const [a]=plan.actions
  assert.equal(a.finishVersion,version)
  assert.deepEqual(a.sheets,[{sheet:'idle-keys',cols:4,rows:2,count:8,start:0}])
  const pages=gen.pages(plan,'',studio)
  assert.equal(pages.length,1)
  assert.match(pages[0].brief,/Eight complete consecutive key poses/)
  const timing=exposures(a)
  assert.equal(timing.length,96)
  assert.equal(timing.reduce((sum,f)=>sum+f.ms,0),4000)
  assert.deepEqual(timing.flatMap((f,i)=>f.t===0?[i]:[]),[0,12,22,33,46,59,71,83])
  assert.equal(timing.at(-1).next,0)
  assert.throws(()=>exposures({...a,beats:[0,12,22,33,46,46,71,83]}),/ordered key times/)
  assert.throws(()=>studio.sheets('walk',96,'keyed'),/standing idle/)
})

test('measure motion across the loop seam and reject incompatible source drawings',()=>{
  const trace=Array.from({length:96},()=>({head:256,shoulders:256,headWidth:56,skirtWidth:124,
    height:444,floor:478,left:199,right:313}))
  checkKeys(trace)
  assert.deepEqual(audit(trace).flags,[])
  trace[0].head+=8
  const {flags,stats}=audit(trace)
  assert.equal(stats.head.seam,8)
  assert.deepEqual(stats.head.frames,[1,2,96])
  assert.deepEqual(flags,['head jumps'])
  assert.throws(()=>checkKeys(trace),/poses 96 and 1/)
  trace[0].head-=8
  trace[40].floor+=2
  trace[45].left+=6
  assert.deepEqual(audit(trace).flags,['Vertical drift','Foot drift'])
})

test('pace retains key times, ignores hidden color and rejects a missing beat',async()=>{
  const hidden=Buffer.from([100,40,50,0]),visible=Buffer.from([7,8,9,255])
  assert.equal(distance(hidden,Buffer.alloc(4)),0)
  assert.deepEqual(samplePair(hidden,visible,.5),Buffer.from([7,8,9,128]))
  const frames=[0,2,10,100,99,7].map(v=>Buffer.from([v,5,8,255]))
  const result=await pace(frames,[0,3])
  assert.equal(result.frames.length,6)
  for(const k of [0,3])assert.equal(result.frames[k],frames[k])
  assert(result.frames[1][0]>10 && result.frames[1][0]<55)
  await assert.rejects(pace(Array(4).fill(visible),[0]),/Missing motion/)
})

test('a mixed drawing kit isolates keyed QA and collects checked takes together',async t=>{
  const fs=require('node:fs'),path=require('node:path')
  const {hash}=require('./frames.cjs')
  const {build}=require('../../../scripts/atelier-build.cjs')
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'loom-mixed-'))
  const write=(f,value)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,value)}
  const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
  const plan=kit({kind:'Turnaround',id:'a',sha256:hash('approved')},['idle','walk'])
  const names=['idle','walk']
  assert.deepEqual(plan.actions.map(a=>a.key),names)
  write(root+'/plan.json',JSON.stringify(plan))
  write(root+'/Sources/approved.png','approved')
  for(const a of plan.actions)for(const s of a.sheets)for(const ext of ['png','txt'])
    write(root+'/HD/Sources/'+s.sheet+'.'+ext,s.sheet)
  t.mock.method(require('./keyed-render.cjs'),'render',async(dir,sub)=>{
    assert.deepEqual(sub.actions.map(a=>a.key),['idle'])
    assert.deepEqual(sub,read(dir+'/plan.json'))
    assert.equal(fs.readFileSync(dir+'/Sources/approved.png','utf8'),'approved')
    assert.equal(fs.readFileSync(dir+'/HD/Sources/idle-keys.png','utf8'),'idle-keys')
    for(const ext of ['gif','webp','json'])write(dir+'/takes/idle.'+ext,'idle')
  })
  t.mock.method(require('./loom.cjs'),'run',async dir=>{
    assert.deepEqual(read(dir+'/plan.json').actions.map(a=>a.key),['walk'])
    write(dir+'/HD/QA/source.json','{"sources":{}}')
    write(dir+'/check/walk.json',JSON.stringify({sha256:hash('walk'),gifSha256:hash('walk')}))
    for(const ext of ['gif','webp'])write(dir+'/pack/walk.'+ext,'walk')
    return {complete:true}
  })
  t.mock.method(prod,'inspectRecord',a=>assert.equal(a.key,'walk'))
  const lhd=process.env.LHD
  try{
    process.env.LHD=root
    const output=await build(root)
    assert.deepEqual(read(output+'/requested-plan.json'),plan)
    for(const name of names)for(const ext of ['gif','webp','json'])
      assert(fs.statSync(output+'/takes/'+name+'.'+ext).size)
  }finally{
    if(lhd===undefined)delete process.env.LHD
    else process.env.LHD=lhd
  }
})

test('the gesture idle uses 24 keys, 72 in-betweens and preserves an authored return',()=>{
  const ref={kind:'Turnaround',id:'a',sha256:'a'.repeat(64)}
  const project={name:'Gesture',design:ref,finish:{idle:'poised'}}
  prod.setup(project)
  const plan=prod.buildPlan(project,ref,studio.plan({profile:'adult_stage',action:'idle'}),studio)
  const [a]=plan.actions
  assert.deepEqual(a.sheets,[{sheet:'idle-poise',rows:4,cols:6,start:0,count:24}])
  assert.equal(a.finishVersion,require('./keyed.cjs').poisedVersion)
  assert.equal(a.finishVersion,'steady-idle-4')
  assert.match(gen.pages(plan,'',studio)[0].brief,/Twenty-four complete/)
  assert(prod.validPoise(a.beats,96))
  assert(!prod.validPoise(a.beats.slice(1),96))
  assert(!prod.validPoise([...a.beats.slice(0,-1),95],96))
  const beats=a.beats.map((_,i)=>Math.round(80*i/23))
  const timed=exposures({...a,beats})
  assert.equal(timed.length,96)
  assert.equal(timed.filter(f=>f.t!==0).length,72)
  assert.deepEqual(timed.flatMap((f,i)=>f.t===0?[i]:[]),beats)
  assert(timed.slice(-16).every(f=>f.key===23&&f.next===0))
  assert.equal(timed.reduce((s,f)=>s+f.ms,0),4000)
  assert.throws(()=>studio.sheets('walk',24,'poised'),/standing idle/)
})
test('shoe placement ignores a flared hem at ankle height and requires two contacts',()=>{
  const {contacts}=require('./continuity.cjs')
  const data=Buffer.alloc(128*256*4)
  function patch(x,y,w,h){
    for(let i=y;i<y+h;i++)for(let j=x;j<x+w;j++)data[4*(i*128+j)+3]=255
  }
  patch(0,245,128,7)
  patch(30,247,12,9)
  assert.throws(()=>contacts(data,128,255,252),/shoe contacts/)
  patch(86,247,12,9)
  assert.deepEqual(contacts(data,128,255,252),{left:36,right:92})
})
