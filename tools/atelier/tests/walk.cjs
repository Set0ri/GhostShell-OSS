'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const studio=require('../../../desktop_electron/renderer/js/shell_loom_studio')
const gates=require('../../../desktop_electron/renderer/studio/production')
const gen=require('../../../desktop_electron/renderer/studio/generation')
const {track,hash}=require('../../../atelier/shellloom/hd24/frames.cjs')
const walk=require('../../../atelier/shellloom/hd24/walk.cjs')
const {coverage,walkMatte}=require('../../../atelier/shellloom/hd24/keyed.cjs')
const ref={id:'four',kind:'Styled turnaround',sha256:hash('four')}
const lock={approved:ref.sha256,sha256:hash('keys')}
function kit(multiplier=5,profile='general',action='walk'){
  const p={name:'Study',design:ref,[action+'Lock']:{...lock},finish:{[action]:'stride'},versions:[]}
  gates.setup(p)
  const options={action,multiplier,profile}
  const plan=gates.buildPlan(p,ref,studio.plan(options),studio)
  return {p,plan,a:plan.actions[0],options}
}

test('walk timing preserves the two opposite steps and the last transition at every HD budget',()=>{
  for(const profile of ['general','adult_stage','male'])for(let n=1;n<=5;n++){
    const {a}=kit(n,profile)
    assert.equal(a.count,Math.max(24,n*8))
    assert.equal(a.finishVersion,gates.walkVersion)
    assert.deepEqual(a.sheets.map(s=>[s.cols,s.rows,s.count]),[[4,2,8],[4,2,8]])
    for(const unit of [1,10])assert.equal(track(a,unit).reduce((s,t)=>s+t),1000)
    const ticks=track(a).map((_,i)=>gates.walkExposure(a.count,i))
    assert.deepEqual(ticks.flatMap((f,i)=>f.t===0?[i]:[]),a.beats)
    assert.deepEqual(a.beats.slice(0,8).map(i=>i+a.count/2),a.beats.slice(8))
    for(const [i,tick] of ticks.entries()){
      assert.equal(tick.next,(tick.key+1)%16)
      assert(tick.t>=0&&tick.t<1)
      if(tick.t)assert(tick.t>ticks[i-1].t)
    }
    assert.equal(ticks.at(-1).next,0)
  }
  assert.deepEqual(kit().a.beats,[0,2,5,8,10,12,15,18,20,22,25,28,30,32,35,38])
  assert.throws(()=>studio.sheets('idle',40,'stride'),/walk and run only/)
  assert.throws(()=>gates.walkBeats(20))
  assert.equal(studio.sheets('walk',40)[0].sheet,'walk-01')
})

test('the 667 ms run uses two separate leads, a planted push-off and two flights',()=>{
  for(const profile of ['general','adult_stage','male']){
    for(const n of [1,2,3,4]){
      const {a,plan,p}=kit(n,profile,'run')
      assert.equal(a.count,Math.max(n*8,16))
      assert.equal(a.finishVersion,'run-keys-1')
      assert.equal(track(a).reduce((s,t)=>s+t),667)
      const ticks=track(a).map((_,i)=>gates.walkExposure(a.count,i,'run'))
      assert.deepEqual(ticks.flatMap((f,i)=>f.t===0?[i]:[]),a.beats)
      assert.equal(a.beats[8],a.count/2)
      assert.equal(ticks.at(-1).next,0)
      assert.equal(gates.gaitError(a,'R1 L'+(a.count/2+1),'left',a.count),'')
      assert(gates.gaitError(a,'L1 R2','left',a.count))
      const [keys,other]=gen.pages(plan,'',studio)
      assert.equal(keys.name,'run-keys.png')
      assert.match(keys.brief,/Keys 4 and 8.*daylight/)
      assert.equal(other.name,'run-breakdowns.png')
      assert.match(other.brief,/8 to 1.*airborne/)
      assert.doesNotMatch(other.brief,/Keep the support foot on the floor/)
      assert.equal(gates.walkLock(p),null)
      assert.equal(gates.walkLock(p,'run'),a.walkKeys)
      assert.equal(gates.walkLock({...p,design:{sha256:hash('next')}},'run'),null)
      const v={name:keys.name,action:'run',kind:'Action sheet',approved:ref.sha256,sha256:a.walkKeys}
      p.versions.push(v,{...v,action:'walk'})
      assert.equal(gates.sheetFor(p,a,keys.name),v)
    }
    assert.throws(()=>kit(5,profile,'run'),/short delays/)
  }
  for(const lead of [0,8]){
    for(const at of [0,2,4]){
      assert(gates.runFloor(lead+at,0,477,477,512))
      assert(!gates.runFloor(lead+at,0,460,477,512))
    }
    assert(!gates.runFloor(lead+6,0,477,477,512))
    assert(gates.runFloor(lead+6,0,460,477,512))
    assert(!gates.runFloor(lead+7,.5,490,477,512))
  }
})

test('walk briefs separate keys from breakdowns and preserve asymmetry and color',()=>{
  const {options,p,plan}=kit()
  const draft=studio.job(options,'Study',[],'',p.finish)
  const [first,second]=gen.pages(plan,'',studio)
  assert.match(studio.brief('motion','Study','',draft),/walk-keys.png.*\nwalk-breakdowns.png/)
  assert.match(first.brief,/near arm leads.*near arm trails/)
  assert.match(first.brief,/Never recolor.*asymmetry/)
  assert.match(second.brief,/approved key sheet.*8 to 1/)
  assert.doesNotMatch(second.brief,/Draw poses|Keep both feet planted/)
  const all=studio.plan({overrides:{walk:5}})
  const full=gates.buildPlan(p,ref,all,studio)
  assert.equal(full.actions.length,114)
  assert.deepEqual(full.actions.filter(a=>a.finish==='stride').map(a=>a.key),['walk'])
  assert.doesNotMatch(studio.brief('motion','Study','',studio.plan({action:'run'})),/two-legged walk/)
})

test('the reviewed PNG is bound to this form and its breakdowns, independent of frame density',()=>{
  const {a,p}=kit()
  const src={kind:'Action sheet',approved:ref.sha256,action:'walk',budget:24}
  const key={...src,name:'walk-keys.png',sha256:lock.sha256}
  const next={...src,name:'walk-breakdowns.png',walkKeys:lock.sha256}
  p.versions.push(key,next,{...key,sha256:hash('new')},{...next,walkKeys:hash('new')})
  assert.equal(gates.sheetFor(p,a,key.name),key)
  assert.equal(gates.sheetFor(p,a,next.name),next)
  assert.equal(gates.sheetFor(p,{...a,walkKeys:null},next.name),undefined)
  assert.equal(gates.walkLock({...p,design:{sha256:hash('other')}}),null)
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'walk-validation-'))
  fs.mkdirSync(root+'/HD/Sources',{recursive:true})
  fs.writeFileSync(root+'/HD/Sources/walk-keys.png','keys')
  walk.validate(root,a)
  for(const edit of [{walkKeys:null},{walkKeys:hash('other')},{flip:false},{sequence:[1]},{beats:a.beats.slice(1)}])
    assert.throws(()=>walk.validate(root,{...a,...edit}))
})

test('matte and floor correction address only interpolated samples',()=>{
  const red=Buffer.from([200,30,20,255]),green=Buffer.from([0,255,0,255])
  for(const f of [red,green,Buffer.from([0,0,0,255]),Buffer.from([255,255,255,255])]){
    const matte=walkMatte([f])
    assert.equal(coverage(matte.rgb,0,255,matte),0)
    assert.equal(coverage(f,0,0,matte),255)
    const half=matte.rgb.map((c,i)=>Math.round((c+f[i])/2))
    assert(Math.abs(coverage(half,0,255,matte)-128)<=2)
  }
  const frame=Buffer.alloc(512*512*4)
  frame.fill(255,471*2048+400,471*2048+640)
  const copy=Buffer.from(frame)
  assert.throws(()=>walk.align(frame,477,true),/Uneven floor/)
  assert.throws(()=>walk.align(frame,490,false),/Redraw/)
  const {frame:fixed,dy}=walk.align(frame,477,false)
  assert.equal(walk.floor(fixed),477)
  assert.equal(dy,6)
  assert.deepEqual(frame,copy)
})

test('altered pixels, doubled leads, displaced keys and incorrect gaps cannot pass review',()=>{
  const {a,p}=kit()
  const frames=track(a).map((ms,i)=>({...gates.walkExposure(a.count,i),ms,dy:0,floor:477,
    gif:hash('g'+i),ink:hash('w'+i),webp:hash('w'+i)}))
  const drawings=a.beats.map((at,i)=>({at,sheet:a.sheets[i%2].sheet,index:i>>1,source:hash('s'+i),ink:frames[at].ink}))
  const row={key:a.key,order:a.n,ms:1000,gifMs:1000,frames:40,sourceCount:16,inbetweens:24,once:false,
    finish:a.finish,post:{version:gates.walkVersion,lossless:true},motion:{issues:[]},margin:80,gifMargin:80,
    distinct:40,gifDistinct:40,outputSize:a.outputSize,sha256:hash('w'),gifSha256:hash('g'),signature:hash('take'),
    art:{frames,drawings,ground:477,mirrored:true,approved:ref.sha256,walkKeys:a.walkKeys,
      sheets:a.sheets.map(({sheet},i)=>({sheet,source:i?hash('d'):a.walkKeys,prompt:hash(sheet)}))}}
  for(const f of frames)f.outputInk=f.ink
  const check=r=>gates.inspectRecord(a,ref,r,a.finish)
  p.takes.walk=check(row)
  assert(!gates.reviewed(p,ref,a))
  for(const change of [r=>r.art.drawings.reverse(),r=>r.art.frames[10].webp=hash('lossy'),
      r=>r.art.frames[39].next=1,r=>r.art.frames[0].dy=1,r=>r.art.frames[3].floor=444,
      r=>r.art.walkKeys=hash('replaced'),r=>r.art.frames[1].t=0,r=>r.sourceCount=8]){
    const copy=structuredClone(row)
    change(copy)
    assert.throws(()=>check(copy))
  }
  for(const marks of ['R1 R21','L1 R20','L1 R11 L21 R31','L21 R1'])assert(gates.gaitError(a,marks,'left',40))
  assert(gates.gaitError(a,'R1 L21','right',40))
  assert.equal(gates.gaitError(a,'R1 L21','left',40),'')
  p.signoffs.walk={signature:row.signature,heading:'left',contacts:'L1 R21'}
  assert(gates.reviewed(p,ref,a))
  p.walkLock.sha256=hash('new keys')
  assert(!gates.reviewed(p,ref,a))
})
