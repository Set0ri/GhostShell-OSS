'use strict'
// Integration fixture only. Sixteen distinct geometric cells exercise the
// transparent extractor and flight checks without using character artwork.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const sharp=require('sharp')
const {hash}=require('../../../atelier/shellloom/hd24/frames.cjs')
const loom=require('../../../desktop_electron/renderer/js/shell_loom_studio')
const gates=require('../../../desktop_electron/renderer/studio/production')
const gen=require('../../../desktop_electron/renderer/studio/generation')
const {build}=require('../build.cjs')

async function sheet(offset){
  const marks=Array.from({length:8},(_,i)=>{
    const n=i*2+offset,angle=n*Math.PI/8
    const x=(i%4)*512+256,y=(i>>2)*512+450-[0,0,0,0,0,10,20,10][n%8]
    const w=125+Math.round(15*Math.sin(angle)),h=342+Math.round(15*Math.cos(angle))
    return `<ellipse cx="${x}" cy="${y-h/2}" rx="${w}" ry="${h/2}" fill="#316080"/>
      <circle cx="${x+Math.round(69*Math.cos(angle))}" cy="${y-158+Math.round(69*Math.sin(angle))}" r="39" fill="#e5bd79"/>`
  })
  return sharp(Buffer.from(`<svg width="2048" height="1024" xmlns="http://www.w3.org/2000/svg">${marks.join('')}</svg>`)).png().toBuffer()
}
async function run(){
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'atelier-run-'))
  const reference=await sharp({create:{width:32,height:8,channels:4,background:'#316080'}}).png().toBuffer()
  const ref={id:'fixture',kind:'Styled turnaround',sha256:hash(reference)}
  const keys=await sheet(0),next=await sheet(1)
  const p={name:'Fixture',design:ref,finish:{run:'stride'},runLock:{approved:ref.sha256,sha256:hash(keys)}}
  gates.setup(p)
  const plan=gates.buildPlan(p,ref,loom.plan({action:'run'}),loom)
  const [a]=plan.actions
  fs.mkdirSync(root+'/Sources')
  fs.mkdirSync(root+'/HD/Sources',{recursive:true})
  fs.writeFileSync(root+'/Sources/approved.png',reference)
  fs.writeFileSync(root+'/plan.json',JSON.stringify(plan))
  for(const [i,page] of gen.pages(plan,'',loom).entries()){
    fs.writeFileSync(root+'/HD/Sources/'+page.name,i?next:keys)
    fs.writeFileSync(root+'/HD/Sources/'+page.name.replace('.png','.txt'),page.brief)
  }
  const dir=await build(root)
  const row=JSON.parse(fs.readFileSync(dir+'/takes/run.json'))
  assert.equal(row.frames,16)
  assert.equal(row.inbetweens,0)
  assert.equal(row.ms,667)
  for(const ext of ['webp','gif']){
    const file=fs.readFileSync(dir+'/takes/run.'+ext)
    assert.equal(hash(file),ext==='gif'?row.gifSha256:row.sha256)
    const meta=await sharp(file,{animated:true}).metadata()
    assert.equal(meta.pages,16)
    assert.equal(meta.pageHeight,gates.outputSize)
  }
  const check=()=>gates.inspectRecord(a,ref,row,'stride')
  p.takes.run=check()
  assert(gates.matches(p,ref,a))
  assert(!gates.reviewed(p,ref,a))
  for(const hit of [6,14]){
    const frame=row.art.frames[hit],y=frame.floor
    assert(y<row.art.ground-10)
    frame.floor=row.art.ground
    assert.throws(check,/foot positions/)
    frame.floor=y
  }
  console.log('PASS run render, separate keys, flight clearance, timings, approval gate and both output files')
}
run().catch(error=>{console.error(error);process.exitCode=1})
