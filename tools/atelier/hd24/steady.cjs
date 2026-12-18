'use strict'
// Opt-in finish for a planted idle. Work from each complete original drawing
// exactly once. Preserve the order selected by Loom, including return arcs.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const sharp = require('sharp')
const {hash, track} = require('./frames.cjs')
const {finishCels, encodeGif, cleanChroma, colorNoise} = require('../../../desktop_electron/shell_finish')
const median = a => a.toSorted((x,y)=>x-y)[a.length >> 1]
const version = 'steady-idle-2'

function placements(a, items, side=512) {
  assert(a.key==='idle' && !a.once && a.anchor==='feet', 'Steady finish requires a planted idle')
  assert(!a.offsets && !a.contacts && !a.zoom, 'Preserve authored contact corrections with the original finish')
  assert.equal(items.length,a.count)
  // The page scale in the general renderer is estimated from ink area.
  // An opening skirt must not change the height of a stationary figure.
  const heights=items.map(({cell:c})=>c.floor-c.top)
  const ratios=items.map(({cell:c},i)=>c.box[2]/heights[i])
  const typical=median(ratios)
  const k=side/512, floor=Math.round(478*k)
  let target=Math.round(444*k)
  for(const [i,{cell:c}] of items.entries()){
    const h=heights[i]
    assert(h>0 && Math.abs(ratios[i]/typical-1)<.18,'Check the stance or silhouette at drawing '+(i+1))
    const [, ,w,bh]=c.box
    assert(c.contact>0 && c.contact<w && c.floor<=bh && c.top>=0,'Invalid standing contact')
    target=Math.floor(Math.min(target, (floor-18*k)*h/c.floor,
      (side/2-18*k)*h/Math.max(c.contact,w-c.contact),
      (side-floor-18*k)*h/Math.max(1,bh-c.floor)))
  }
  assert(target>=410*k,'Check stray marks or a changing silhouette before stabilizing')
  return items.map(({cell:c},i)=>{
    const scale=target/heights[i]
    const width=Math.round(c.box[2]*scale),height=Math.round(c.box[3]*scale)
    const left=Math.round(side/2-c.contact*width/c.box[2])
    const top=floor-Math.round(c.floor*height/c.box[3])
    const right=side-left-width,bottom=side-height-top
    assert(Math.min(left,top,right,bottom)>=16*k,'Incomplete margin')
    return {width,height,left:a.flip?right:left,top,right:a.flip?left:right,bottom,scale:+scale.toFixed(6)}
  })
}

// Measure the visible crown and soles at delivery resolution. Alpha fringes
// and varying transparent padding can move either by a pixel after sampling.
function bounds(data,w,h){
  let top=h,bottom=0
  for(let y=0;y<h;y++){
    let ink=0
    for(let p=y*w*4+3;p<(y+1)*w*4;p+=4)if(data[p]>=128)ink++
    if(ink>=5){top=Math.min(top,y);bottom=y+1}
  }
  assert(bottom>top,'No visible standing figure')
  return {top,bottom}
}

async function draw(a,items,side=512) {
  const positions=placements(a,items,side), frames=[]
  const target=Math.round((items[0].cell.floor-items[0].cell.top)*positions[0].scale)
  for(const [i,{cell,file}] of items.entries()){
    const input=fs.readFileSync(file)
    assert.equal(hash(input),cell.sha256,'Changed source drawing')
    let height=positions[i].height, best
    for(let pass=0;pass<3;pass++){
      const width=Math.round(cell.box[2]*height/cell.box[3])
      const img=sharp(input).resize(width,height,{fit:'fill'})
      if(a.flip)img.flop()
      const data=await img.ensureAlpha().raw().toBuffer()
      const edge=bounds(data,width,height), error=target-(edge.bottom-edge.top)
      if(!best || Math.abs(error)<Math.abs(best.error))best={data,width,height,edge,error}
      if(!error)break
      height+=error
    }
    const {data,width,height:h,edge,error}=best
    assert(Math.abs(error)<=2,'Unstable height at drawing '+(i+1))
    // The last 2% of the figure is less sensitive to a fluttering hem
    // than the general extractor's 8% contact band.
    let lo=width,hi=-1
    for(let y=edge.bottom-Math.round(target*.02);y<edge.bottom;y++){
      for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>=128){lo=Math.min(x,lo);hi=Math.max(x,hi)}
    }
    const anchor=(a.flip?1-cell.contact/cell.box[2]:cell.contact/cell.box[2])*width
    const feet=(lo+hi+1)/2
    let ax=hi-lo>width*.3 && Math.abs(feet-anchor)<width*.05?feet:anchor
    if(a.finish==='poised'){
      // A low, split skirt can occupy the outer ends of the usual 2% band.
      const soles=require('./continuity.cjs').contacts(data,width,edge.bottom-1,target)
      ax=(soles.left+soles.right)/2
    }
    const top=Math.round(478*side/512)-edge.bottom,left=Math.round(side/2-ax)
    const bottom=side-h-top,right=side-left-width
    assert(Math.min(left,right,top,bottom)>=12*side/512,'Check cel margins')
    positions[i]={width,height:h,left,right,top,bottom,scale:+(h/cell.box[3]).toFixed(6)}
    const img=sharp(data,{raw:{width,height:h,channels:4}})
    frames.push(await img.extend({left,right,top,bottom,background:'#00000000'}).raw().toBuffer())
  }
  return {frames,positions}
}

// Estimate small color casts independently in shadows, midtones and lights.
// Smooth interpolation keeps gradients intact. No quantization, alpha changes
// or borrowing outlines from another drawing. Ignore sparse bins and glints.
function balance(input){
  const bins=6
  const means=input.map(f=>{
    const sums=Array.from({length:bins},()=>[0,0,0,0])
    for(let p=0;p<f.length;p+=4){
      if(f[p+3]<245)continue
      const y=(f[p]+2*f[p+1]+f[p+2])*.25
      if(y<10 || y>248)continue
      const k=y*(bins-1)/255, lo=Math.floor(k)
      for(let j=lo;j<=lo+1;j++){
        const weight=1-Math.abs(j-k), v=sums[j]
        v[3]+=weight
        for(let c=0;c<3;c++)v[c]+=weight*f[p+c]
      }
    }
    return sums.map(v=>v[3]>f.length/2000?v.slice(0,3).map(x=>x/v[3]):null)
  })
  const targets=means[0].map((_,j)=>{
    const values=means.map(row=>row[j]).filter(Boolean)
    return values.length<.75*means.length?null:[0,1,2].map(c=>median(values.map(v=>v[c])))
  })
  const corrections=means.map(row=>row.map((v,j)=>[0,1,2].map(c=>{
    if(!v || !targets[j])return 0
    return +Math.max(-10,Math.min(10,(targets[j][c]-v[c])*.88)).toFixed(3)
  })))
  const frames=input.map((f,i)=>{
    const out=Buffer.from(f)
    for(let p=0;p<f.length;p+=4){
      if(!f[p+3])continue
      const y=(f[p]+2*f[p+1]+f[p+2])*.25
      const amount=Math.min(1,y/18,(255-y)/18)
      const t=y*(bins-1)/255, j=Math.min(bins-2,Math.floor(t)), mix=t-j
      const l=corrections[i][j],r=corrections[i][j+1]
      for(let c=0;c<3;c++){
        const v=f[p+c]+amount*(l[c]+mix*(r[c]-l[c]))
        out[p+c]=Math.round(Math.max(0,Math.min(255,v)))
      }
    }
    return out
  })
  return {frames,corrections}
}

async function master(a,frames,lossless=false,side=512){
  const raw={width:side,height:side*frames.length,pageHeight:side,channels:4}
  return sharp(Buffer.concat(frames),{raw}).webp({delay:track(a),loop:0,quality:90,alphaQuality:98,
    effort:2,keepDuplicateFrames:true,lossless}).toBuffer()
}

async function steady(a,items,preview,side=512){
  const registered=await draw(a,items,side)
  if(preview)await preview('height',await master(a,registered.frames,false,side))
  const tone=balance(registered.frames)
  if(preview)await preview('tone',await master(a,tone.frames,false,side))
  // Registration is complete. The shared filter only treats similar opaque
  // interiors, retaining the character's moving silhouette and highlights.
  const {frames:shaded,post}=finishCels({...a,contacts:registered.positions},tone.frames,side)
  if(preview){
    await preview('shade',await master(a,shaded,false,side))
    await preview('lossless',await master(a,shaded,true,side))
  }
  const {frames,radius,corrected}=cleanChroma(shaded)
  const noise=colorNoise(shaded,frames)
  assert(noise.samples && noise.after<=noise.before,'Check temporal color variation')
  if(a.outputSize)return {frames,positions:registered.positions,
    post:{...post,interior:post.version,version,corrections:tone.corrections,lossless:true,gifSource:'cels',
      chroma:{radius,corrected,...noise}}}
  const webp=await master(a,frames,true)
  const small=[]
  for(const frame of frames){
    small.push(await sharp(frame,{raw:{width:512,height:512,channels:4}}).resize(256).raw().toBuffer())
  }
  const gif=encodeGif(small,256,track(a,10),false)
  return {webp,gif,positions:registered.positions,
    post:{...post,interior:post.version,version,corrections:tone.corrections,lossless:true,gifSource:'cels',
      chroma:{radius,corrected,...noise}}}
}
module.exports={placements,balance,steady,draw,master,cleanChroma,colorNoise,version}
