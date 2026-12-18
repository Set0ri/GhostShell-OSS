'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const sharp=require('sharp')
const studio=require('../../../desktop_electron/renderer/js/shell_loom_studio')
const starter=require('../../../desktop_electron/renderer/js/shell_loom_plan')
const gates=require('../../../desktop_electron/renderer/studio/production')
const {side,workingSize,square,encode}=require('../../../atelier/shellloom/hd24/delivery.cjs')
const {hash,inspect,render,track}=require('../../../atelier/shellloom/hd24/frames.cjs')

test('the full action chart and desktop starter use the same square output',()=>{
  const ref={id:'form',sha256:hash('form'),kind:'Turnaround'}
  const p={name:'Resolution',design:ref,finish:{idle:'keyed',walk:'stride',run:'stride'}}
  gates.setup(p)
  assert.equal(side,1440)
  assert.equal(starter.side,side)
  for(const profile of ['general','male','adult_stage']){
    const plan=gates.buildPlan(p,ref,studio.plan({profile}),studio)
    assert.equal(plan.actions.length,114)
    assert(plan.actions.every(a=>a.outputSize===side))
  }
})

test('filtering uses source detail and bounds the working set for long clips',()=>{
  const cell=width=>({page:{cols:4,rows:2,size:[4*width,2*width]}})
  const action={count:24,outputSize:1440}
  assert.equal(workingSize(action,[cell(360)]),512)
  assert.equal(workingSize(action,[cell(520)],704),704)
  assert.equal(workingSize(action,[cell(960),cell(1440)]),1440)
  const size=workingSize({...action,count:192},[cell(1440)])
  assert(size%32===0 && size*size*4*192<=256*1024*1024)
})

test('isolated sheet cells use the full canvas and survive lossless playback',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'loom-cells-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const a={key:'wave',n:4,count:2,ms:81,once:false,anchor:'center',outputSize:side}
  const items=[]
  for(const [index,width] of [128,1600].entries()){
    const file=path.join(dir,index+'.png')
    const source=await sharp({create:{width,height:width,channels:4,background:index?'#1770ce':'#be3355'}}).png().toBuffer()
    fs.writeFileSync(file,source)
    items.push({sheet:'page-'+index,index:0,file,params:{},cell:{
      sha256:hash(source),ink:hash(source),area:width**2,mass:[width/2,width/2],box:[0,0,width,width]}})
  }
  const result=await render(a,items)
  assert.equal(result.record.outputSize,1440)
  for(const f of result.frames){
    const {width,left,right}=f.registration
    assert(width>1200)
    assert.equal(width+left+right,1440)
  }
  for(const ext of ['gif','webp']){
    const meta=await sharp(result[ext],{animated:true}).metadata()
    assert.deepEqual([meta.width,meta.pageHeight,meta.pages,meta.loop],[1440,1440,2,0])
    assert.deepEqual(meta.delay,track(a,ext==='gif'?10:1))
    assert.equal(meta.hasAlpha,true)
    await assert.rejects(inspect(result[ext],{...a,outputSize:512},ext))
  }
})

test('one-shot delivery preserves native ink, partial alpha and batch boundaries',async()=>{
  const a={key:'test',count:17,ms:701,once:true,outputSize:side}
  const source=Buffer.alloc(4*96*96)
  for(let y=12;y<84;y++)source.fill(Buffer.from([237,80,52,255]),4*(96*y+10),4*(96*y+63))
  const native=await square(source)
  assert.equal(native,await square(native))
  const result=await encode(a,i=>{
    const frame=Buffer.from(native)
    for(let y=420;y<940;y++)frame.fill(Buffer.from([14,127,235,255]),4*(side*y+360),4*(side*y+390+i*25))
    return frame
  })
  assert.deepEqual(result.master.hashes,result.pixels)
  assert.equal(result.master.ms,701)
  assert.equal(result.fallback.ms,700)
  for(const ext of ['webp','gif']){
    const data=await sharp(result[ext],{page:16}).ensureAlpha().raw().toBuffer()
    assert.equal(data[3],0)
    assert.equal(data[4*(720*side+720)+3],255)
    const edge=data.subarray(4*side*720,4*(side*720+250))
    const semi=edge.findIndex((v,i)=>i%4===3&&v>0&&v<255)
    if(ext==='gif')assert.equal(semi,-1)
    else assert(semi>0 && edge[semi-3]>200)
  }
})

test('Shell Binder uses ZIP64 beyond the ZIP32 directory offset limit',()=>{
  assert.deepEqual(gates.archiveEnd(4,400,5000).map(b=>b.byteLength),[22])
  const start=2**32+4000
  const [end,locator,classic]=gates.archiveEnd(342,30000,start).map(b=>new DataView(b))
  assert.equal(end.getUint32(0,true),0x06064b50)
  assert.equal(end.getBigUint64(48,true),BigInt(start))
  assert.equal(locator.getBigUint64(8,true),BigInt(start+30000))
  assert.equal(classic.getUint32(16,true),0xffffffff)
})
