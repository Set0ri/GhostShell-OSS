'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {finish,evaluate,decode,compare,regressions}=require('./finish.cjs')
const {hash}=require('./frames.cjs')

test('compare only common interiors, include true loop seams and flag regressions',()=>{
  const image=(r,g,b,a=255)=>Buffer.alloc(144*144*4,Buffer.from([r,g,b,a]))
  const steady=image(80,80,80)
  const noisy=Buffer.concat([image(100,91,80),steady,steady])
  const flat=Buffer.concat([steady,steady,steady])
  const loop=compare(noisy,flat,{count:3,once:false})
  assert.equal(loop.samples,144*144*3)
  assert(loop.before.seam>0 && loop.before.luma>0 && loop.before.chroma>0)
  assert.deepEqual(regressions(loop),[])
  const shot=compare(flat,noisy,{count:3,once:true})
  assert.equal(shot.before.seam+shot.after.seam,0)
  assert.equal(shot.samples,144*144)
  assert.deepEqual(regressions(shot),['light increased','dark increased','luma increased','chroma increased'])
  assert.deepEqual(regressions(compare(noisy,Buffer.alloc(flat.length),{count:3})),['no shared interior'])
})

test('HD codecs keep exact exposure clocks, margins, distinct cels and source bytes',async()=>{
  const frames=[0,1,2,3].map(i=>{
    const f=Buffer.alloc(512*512*4)
    for(let y=100;y<400;y++) f.fill(Buffer.from([90+i*8,65,92,255]),
      4*(512*y+120+i*6),4*(512*y+300+i*6))
    return f
  })
  const hashes=frames.map(hash)
  const delay=[41,42,42,42], gifDelay=[40,40,50,40]
  for (const once of [true,false]) {
    const a={key:'walk',once,count:4,ms:167}
    const out=await finish(a,frames,delay,gifDelay)
    for (const ext of ['gif','webp']) {
      const clock=ext==='gif'?gifDelay:delay
      const {flags,after}=await evaluate(a,out[ext],out,ext,clock)
      assert.deepEqual(flags,[])
      assert(after.margin>=40)
      assert.equal(new Set(after.hashes).size,4)
      await assert.rejects(decode(out[ext],a,ext,clock.toReversed()))
    }
    assert.deepEqual(frames.map(hash),hashes)
    assert.deepEqual(out.post.shifts,[0,0,0,0])
  }
})
