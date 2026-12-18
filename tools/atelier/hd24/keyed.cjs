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
  const side=require('./delivery.cjs').workingSize(a,items,704)
  const {frames,positions}=await steady.draw({...a,count:items.length},items,side)
  const trace=frames.map(f=>continuity.sample(f,side,poised))
  save(dir+'/keys.json',{trace,positions,chart})
  continuity.checkKeys(trace,poised?chart:null)
  const tone=steady.balance(frames)
  const keys=items.map(({sheet,index,cell},i)=>({sheet,index,source:cell.sha256,ink:cell.ink,
    registration:positions[i],sample:trace[i],tone:tone.corrections[i]}))
  const {cells,dir:cache,...sheet}=result.sources[name]
  return {keys,frames:tone.frames,chart,sheet,side}
}

// RIFE processes RGB. Send the coverage plane alongside the artwork in a
// separate tile so green, black, white and translucent edges all survive.
// Rapid crossings can move the inferred alpha plane differently from RGB.
// Pick the RGB corner furthest from the painted palette for the entire walk.
// Use its measured distance to bound coverage, including dark outlines.
function walkMatte(frames){
  let best={rgb:[0,0,0],distance:0}
  for(let k=0;k<8;k++){
    const rgb=[4,2,1].map(bit=>k&bit?255:0)
    let distance=255
    for(const f of frames)for(let p=0;p<f.length;p+=4){
      if(f[p+3]<128)continue
      distance=Math.min(distance,Math.max(Math.abs(f[p]-rgb[0]),Math.abs(f[p+1]-rgb[1]),Math.abs(f[p+2]-rgb[2])))
    }
    if(distance>best.distance)best={rgb,distance}
  }
  // Mixing with a flat background scales the three channel differences
  // equally. Measure plausible distances per direction in RGB space so a
  // dark shoe and a bright highlight need not share the same coverage bound.
  const {rgb}=best
  const low=new Uint8Array(32**3).fill(255),high=new Uint8Array(32**3)
  for(const f of frames)for(let p=0;p<f.length;p+=4){
    if(f[p+3]<250)continue
    const r=Math.abs(f[p]-rgb[0]),g=Math.abs(f[p+1]-rgb[1]),b=Math.abs(f[p+2]-rgb[2])
    const d=Math.max(r,g,b)
    if(!d)continue
    const bin=direction(r,g,b,d)
    low[bin]=Math.min(low[bin],d)
    high[bin]=Math.max(high[bin],d)
  }
  return {...best,low,high}
}
function direction(r,g,b,d){
  return (Math.round(31*r/d)*32+Math.round(31*g/d))*32+Math.round(31*b/d)
}
function coverage(input,q,alpha,matte){
  const {rgb,distance,low,high}=matte
  const r=Math.abs(input[q]-rgb[0]),g=Math.abs(input[q+1]-rgb[1]),b=Math.abs(input[q+2]-rgb[2])
  const d=Math.max(r,g,b)
  if(!d)return distance?0:alpha
  const bin=direction(r,g,b,d)
  // For a composite, distance to the backdrop equals coverage times
  // foreground distance. Trust the alpha tile only inside this interval.
  const near=high[bin]?low[bin]:distance,far=high[bin]||255
  return Math.min(255,Math.round(Math.max(255*d/far,Math.min(alpha,near?255*d/near:255))))
}
async function writePlanes(frames,dir,side,matte) {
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
        buf[q+c]=Math.round((f[p+c]*alpha+(matte?.rgb[c]||0)*(255-alpha))/255)
        buf[q+c+3*w]=alpha
      }
    }
    await sharp(buf,{raw:{width:2*w,height:side,channels:3}}).png().toFile(dir+'/key-'+i+'.png')
  }
  return w
}
async function readPlanes(file,w,first,last,side,matte) {
  const input=await sharp(file).removeAlpha().raw().toBuffer()
  assert.equal(input.length,2*w*side*3)
  const out=Buffer.alloc(side*side*4)
  for(let y=0;y<side;y++)for(let x=0;x<w;x++){
    const p=4*(y*side+(side-w)/2+x), q=(2*y*w+x)*3, r=q+w*3
    const a=first[p+3],b=last[p+3]
    if(!matte&&!a&&!b)continue
    // For a subtle idle the matte must stay inside the two neighboring
    // silhouettes. Do not let model residuals punch holes in flat colors.
    // A swinging foot can occupy space that is clear in both endpoints.
    const alpha=matte?coverage(input,q,input[r+1],matte):Math.min(Math.max(a,b),Math.max(Math.min(a,b),input[r+1]))
    if(alpha<(matte?10:4))continue
    out[p+3]=alpha
    for(let c=0;c<3;c++){
      const value=input[q+c]*255-(matte?.rgb[c]||0)*(255-alpha)
      out[p+c]=Math.max(0,Math.min(255,Math.round(value/alpha)))
    }
  }
  return out
}
function runtime(){
  const root=process.env.RIFE_ROOT
  assert(root && path.isAbsolute(root),'Set RIFE_ROOT to the directory containing rife-ncnn-vulkan and rife-v4.6.')
  const exe=path.join(root,'rife-ncnn-vulkan'),model=path.join(root,'rife-v4.6')
  return {exe,model,tools:{rife:digest(exe),bin:digest(model+'/flownet.bin'),param:digest(model+'/flownet.param')}}
}
async function interpolate(dir,source,{travel=false}={}) {
  const {frames,chart}=source
  const side=Math.sqrt(frames[0].length/4)
  assert(frames.every(f=>f.length===side*side*4),'Unexpected drawing size')
  const {exe,model,tools}=runtime()
  const cache=dir+'/HD/Cache/'+hash(JSON.stringify([frames.map(hash),chart,tools,digest(__filename)])).slice(0,18)
  fs.mkdirSync(cache,{recursive:true})
  const matte=travel?walkMatte(frames):null
  if(matte)tools.matte={rgb:matte.rgb,distance:matte.distance}
  const w=await writePlanes(frames,cache,side,matte)
  const samples=[]
  for(const [i,{key,next,t}] of chart.entries()){
    if(!t){samples.push(frames[key]);continue}
    const target=cache+'/'+i+'.png'
    if(!fs.existsSync(target)){
      execFileSync(exe,['-0',cache+'/key-'+key+'.png','-1',cache+'/key-'+next+'.png',
        '-s',String(t),'-o',target+'.part.png','-m',model,'-g','-1'],{stdio:'pipe'})
      fs.renameSync(target+'.part.png',target)
    }
    samples.push(await readPlanes(target,w,frames[key],frames[next],side,matte))
  }
  return {samples,tools}
}
module.exports={version,poisedVersion,layout,prepare,interpolate,exposures,walkMatte,coverage}
