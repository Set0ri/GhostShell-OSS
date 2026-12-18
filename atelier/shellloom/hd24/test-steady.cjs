'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {hash}=require('./frames.cjs')
const {placements,cleanChroma,balance,colorNoise,version}=require('./steady.cjs')
const prod=require('../../../desktop_electron/renderer/studio/production')
const gen=require('../../../desktop_electron/renderer/studio/generation')
const loom=require('../../../desktop_electron/renderer/js/shell_loom_studio')
const action={key:'idle',anchor:'feet',once:false,count:3}
const items=[335,636,470].map(h=>{
  const w=Math.round(h*.41)
  return {cell:{floor:h+2,top:2,contact:w/2,box:[0,0,w,h+4]}}
})

test('height registration honors crown, heels, aspect and authored offsets',()=>{
  const result=placements(action,items)
  for(const [i,p] of result.entries()){
    assert.equal(p.width+p.left+p.right,512)
    assert.equal(p.height+p.top+p.bottom,512)
    const c=items[i].cell
    assert.equal(p.top+Math.round(c.floor*p.height/c.box[3]),478)
    assert(Math.abs(p.height*(c.floor-c.top)/c.box[3]-444)<1)
    assert(Math.abs(p.width-c.box[2]*p.scale)<1)
  }
  for(const settings of [{key:'walk'},{once:true},{offsets:[[1,1]]},{contacts:[2,3]},{zoom:1.2}]){
    assert.throws(()=>placements({...action,...settings},items))
  }
  const stray=structuredClone(items)
  stray[0].cell.box[2]*=2
  assert.throws(()=>placements(action,stray),/silhouette/)
})

test('palette balance keeps alpha and leaves raw input and constant frames untouched',()=>{
  const frames=[0,0,12,0,0].map(c=>Buffer.from([104+c,100,96-c,255,0,0,0,0,255,255,255,255]))
  const before=frames.map(hash)
  const b=balance(frames)
  assert.deepEqual(before,frames.map(hash))
  assert.deepEqual(b.frames[0],frames[0])
  assert(b.frames[2][0]<116 && b.frames[2][0]>=106)
  assert.deepEqual(b.frames[2].subarray(3),frames[2].subarray(3))
})

test('color pass rejects moving colors and alpha changes, including across the seam',()=>{
  const frames=Array.from({length:12},(_,i)=>{
    const v=i%2?5:-5
    return Buffer.from([80+v,100,120-v,255, 180+v,98,79,108,
      ...(i===0?[210,10,15,255]:[20,120,120,255]), 255,255,255,255])
  })
  const digests=frames.map(hash)
  const cleaned=cleanChroma(frames)
  const noise=colorNoise(frames,cleaned.frames)
  assert(noise.samples>0 && noise.after<noise.before*.3)
  assert(cleaned.corrected===12)
  const y=f=>f[0]+2*f[1]+f[2]
  for(const [i,f] of cleaned.frames.entries()){
    assert.equal(y(f),y(frames[i]))
    assert.deepEqual(f.subarray(3),frames[i].subarray(3))
  }
  assert.deepEqual(digests,frames.map(hash))
  // No special start or end frame.
  const shifted=cleanChroma([...frames.slice(1),frames[0]])
  assert.deepEqual(shifted.frames,[...cleaned.frames.slice(1),cleaned.frames[0]])
  const flat=Array(5).fill(frames[2])
  assert.equal(cleanChroma(flat).corrected,0)
})

test('standing idle v2 is shared by Atelier planning, generation, and the renderer',()=>{
  assert.equal(prod.steadyVersion,version)
  const ref={kind:'Turnaround',id:'ref',sha256:'b'.repeat(64)}
  const p={name:'Study',design:ref}
  prod.setup(p)
  const plan=loom.plan({action:'idle'})
  const build=()=>prod.buildPlan(p,ref,plan,loom)
  assert.equal(build().actions[0].sheets.length,4)
  p.finish.idle='steady'
  const hd=build(),a=hd.actions[0]
  assert.equal(a.finishVersion,version)
  assert.equal(a.count,96)
  assert.equal(a.ms,4000)
  assert.equal(a.sheets.length,12)
  assert(a.sheets.every(s=>s.rows===2 && s.cols===4 && s.count===8))
  const pages=gen.pages(hd,'',loom)
  assert.match(pages[0].brief,/Invisible grid/)
  assert.match(pages[1].brief,/first page/)
  assert.match(pages[11].brief,/89–96/)
  assert.match(pages[11].brief,/white balance/)
  assert.match(pages[11].brief,/starting stance/)
  assert.throws(()=>loom.sheets('walk',24,'steady'),/standing idle/)
})
