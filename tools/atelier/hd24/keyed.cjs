'use strict'
// Standing breath, one approved form, one complete cyclic key sheet.
// The exposure chart is separate from the physical sheet slots.
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const sharp=require('sharp')
const {hash,digest,track}=require('./frames.cjs')
const loom=require('./loom.cjs')
const steady=require('./steady.cjs')
const continuity=require('./continuity.cjs')
const version='steady-idle-3'
const poisedVersion='steady-idle-4'
function layout(a){
  return a.finish==='poised'?{sheet:'idle-poise',cols:6,rows:4,count:24,start:0}:
    {sheet:'idle-keys',cols:4,rows:2,count:8,start:0}
}
const side=704
const save=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')

function exposures(a) {
  const delays=track(a)
  const beats=a.beats
  assert(beats?.length===layout(a).count && beats[0]===0 && beats.every((v,i)=>
    Number.isInteger(v) && (beats[i+1]??a.count)-v>=3),'Expected '+layout(a).count+' ordered key times')
  return delays.map((ms,index)=>{
    const key=beats.findLastIndex(b=>b<=index), n=(beats[key+1]??a.count)-beats[key]
    const t=(index-beats[key])/n
    // Slow slightly at each destination without pausing on passing poses.
    return {key,next:(key+1)%beats.length,t:+(t+.28*t*(1-t)*(2*t-1)).toFixed(6),ms}
  })
}

async function prepare(dir,plan) {
  const [a]=plan.actions
  const poised=a.finish==='poised'
  assert(plan.actions.length===1 && a.key==='idle' && (poised || a.finish==='keyed'))
  assert.equal(a.finishVersion,poised?poisedVersion:version)
  assert(!a.sequence && !a.once && !a.flip && a.anchor==='feet')
  assert.equal(digest(path.join(dir,'Sources/approved.png')),plan.approved)
  const chart=exposures(a)
  assert.deepEqual(a.sheets,[layout(a)])
  const {sheet:name,cols,rows}=layout(a)
  const result=loom.extract(dir,[{sheet:name,cols,rows,matte:'alpha',alphaFloor:0,approved:plan.approved}])
  assert(!result.missing.length && !Object.keys(result.errors).length,JSON.stringify(result.errors))
  save(dir+'/HD/source.json',result.sources)
  const items=loom.order(dir,a,result.sources)
  const {frames,positions}=await steady.draw({...a,count:items.length},items,side)
  const trace=frames.map(f=>continuity.sample(f,side,poised))
  save(dir+'/keys.json',{trace,positions,chart})
  continuity.checkKeys(trace,poised?chart:null)
  const tone=steady.balance(frames)
  const keys=items.map(({sheet,index,cell},i)=>({sheet,index,source:cell.sha256,ink:cell.ink,
    registration:positions[i],sample:trace[i],tone:tone.corrections[i]}))
  const {cells,dir:cache,...sheet}=result.sources[name]
  return {keys,frames:tone.frames,chart,sheet}
}

// RIFE processes RGB. Send the coverage plane alongside the artwork in a
// separate tile so green, black, white and translucent edges all survive.
async function writePlanes(frames,dir) {
  const span=Math.max(...frames.map(f=>{
    let d=0
    for(let p=3;p<f.length;p+=4)if(f[p])d=Math.max(d,Math.abs(((p>>2)%side)-side/2))
    return d
  }))
  const w=Math.min(side,32*Math.ceil((span*2+64)/32))
  for(const [i,f] of frames.entries()){
    const buf=Buffer.alloc(2*w*side*3)
    for(let y=0;y<side;y++)for(let x=0;x<w;x++){
      const p=4*(y*side+(side-w)/2+x), q=(2*y*w+x)*3, alpha=f[p+3]
      for(let c=0;c<3;c++){
        buf[q+c]=Math.round(f[p+c]*alpha/255)
        buf[q+c+3*w]=alpha
      }
    }
    await sharp(buf,{raw:{width:2*w,height:side,channels:3}}).png().toFile(dir+'/key-'+i+'.png')
  }
  return w
}
async function readPlanes(file,w,first,last) {
  const input=await sharp(file).removeAlpha().raw().toBuffer()
  assert.equal(input.length,2*w*side*3)
  const out=Buffer.alloc(side*side*4)
  for(let y=0;y<side;y++)for(let x=0;x<w;x++){
    const p=4*(y*side+(side-w)/2+x), q=(2*y*w+x)*3, r=q+w*3
    const a=first[p+3],b=last[p+3]
    if(!a&&!b)continue
    // For a subtle idle the matte must stay inside the two neighboring
    // silhouettes. Do not let model residuals punch holes in flat colors.
    const alpha=Math.min(Math.max(a,b),Math.max(Math.min(a,b),input[r+1]))
    if(alpha<4)continue
    out[p+3]=alpha
    for(let c=0;c<3;c++)out[p+c]=Math.min(255,Math.round(input[q+c]*255/alpha))
  }
  return out
}
function runtime(){
  const root=process.env.RIFE_ROOT
  assert(root && path.isAbsolute(root),'Set RIFE_ROOT to the directory containing rife-ncnn-vulkan and rife-v4.6.')
  const exe=path.join(root,'rife-ncnn-vulkan'),model=path.join(root,'rife-v4.6')
  return {exe,model,tools:{rife:digest(exe),bin:digest(model+'/flownet.bin'),param:digest(model+'/flownet.param')}}
}
async function interpolate(dir,source) {
  const {frames,chart}=source
  const {exe,model,tools}=runtime()
  const cache=dir+'/HD/Cache/'+hash(JSON.stringify([frames.map(hash),chart,tools,digest(__filename)])).slice(0,18)
  fs.mkdirSync(cache,{recursive:true})
  const w=await writePlanes(frames,cache)
  const samples=[]
  for(const [i,{key,next,t}] of chart.entries()){
    if(!t){samples.push(frames[key]);continue}
    const target=cache+'/'+i+'.png'
    if(!fs.existsSync(target)){
      execFileSync(exe,['-0',cache+'/key-'+key+'.png','-1',cache+'/key-'+next+'.png',
        '-s',String(t),'-o',target+'.part.png','-m',model,'-g','-1'],{stdio:'pipe'})
      fs.renameSync(target+'.part.png',target)
    }
    samples.push(await readPlanes(target,w,frames[key],frames[next]))
  }
  return {samples,tools}
}
module.exports={version,poisedVersion,layout,prepare,interpolate,exposures}
