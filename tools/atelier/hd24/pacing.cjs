'use strict'
const assert=require('node:assert/strict')
const sharp=require('sharp')

// Distance in premultiplied RGBA. Invisible RGB must not drive the clock.
function distance(a,b) {
  let sum=0
  for(let p=0;p<a.length;p+=4){
    const l=a[p+3], r=b[p+3]
    if(!l&&!r)continue
    sum+=Math.abs(l-r)
    for(let c=0;c<3;c++)sum+=Math.abs(a[p+c]*l-b[p+c]*r)/255
  }
  return sum/a.length
}
function samplePair(a,b,t) {
  const out=Buffer.alloc(a.length)
  for(let p=0;p<a.length;p+=4){
    const l=(1-t)*a[p+3], r=t*b[p+3]
    if(l+r<.5)continue
    out[p+3]=Math.round(l+r)
    for(let c=0;c<3;c++)out[p+c]=Math.round((l*a[p+c]+r*b[p+c])/(l+r))
  }
  return out
}

// RIFE time need not be proportional to movement. Keep every key at its
// assigned tick. Resample only within that pair of compatible drawings.
async function pace(input,beats) {
  const n=input.length
  const preview=[]
  for(const f of input){
    const side=Math.sqrt(f.length/4)
    preview.push(await sharp(f,{raw:{width:side,height:side,channels:4}}).resize(144).raw().toBuffer())
  }
  const frames=[],map=[]
  for(const [k,start] of beats.entries()){
    const end=beats[k+1]??n
    // Refine the distance estimate on the sampled curve. A very small
    // move can include endpoint residuals which do not survive downsampling.
    let knots=Array.from({length:end-start+1},(_,j)=>start+j)
    const at=async v=>{
      if(Number.isInteger(v))return preview[v%n]
      const mixed=samplePair(input[Math.floor(v)],input[Math.ceil(v)%n],v%1)
      const side=Math.sqrt(mixed.length/4)
      return sharp(mixed,{raw:{width:side,height:side,channels:4}}).resize(144).raw().toBuffer()
    }
    for(let iter=0;iter<3;iter++){
      const d=[0], tmp=await Promise.all(knots.map(at))
      for(let i=1;i<tmp.length;i++)d.push(d.at(-1)+distance(tmp[i-1],tmp[i]))
      assert(d.at(-1)>0,'Missing motion between keys')
      knots=knots.map((v,j)=>{
        if(!j||j===end-start)return v
        const u=j/(end-start),target=d.at(-1)*u
        const i=d.findIndex(x=>x>=target)
        const mix=(target-d[i-1])/(d[i]-d[i-1])
        return knots[i-1]+mix*(knots[i]-knots[i-1])
      })
    }
    for(const v of knots.slice(0,-1)){
      const from=Math.floor(v),to=Math.ceil(v)%n,mix=+(v%1).toFixed(6)
      frames.push(mix?samplePair(input[from],input[to],mix):input[from])
      map.push({from,to,mix})
    }
  }
  return {frames,map}
}
module.exports={pace,distance,samplePair}
