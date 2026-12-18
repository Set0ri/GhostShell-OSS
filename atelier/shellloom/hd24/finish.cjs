'use strict'
// Optional, shared final stage for registered HD cels. Keep the signed
// renderer and approved take untouched while comparing a new finish.
const assert = require('node:assert/strict')
const sharp = require('sharp')
const {finishCels,encodeGif} = require('../../../desktop_electron/shell_finish')
const {hash} = require('./frames.cjs')
const raw = {width:512,height:512,channels:4}

async function finish(action, frames, delay, gifDelay) {
  assert.equal(delay.length,action.count)
  assert.equal(delay.reduce((s,n)=>s+n,0),action.ms)
  assert.equal(gifDelay.reduce((s,n)=>s+n,0),Math.round(action.ms/10)*10)
  const result = finishCels(action,frames,action.outputSize?Math.sqrt(frames[0].length/4):512)
  if(action.outputSize)return {...result,post:{...result.post,gifSource:'cels'}}
  const loop = Number(!!action.once)
  const webp = await sharp(Buffer.concat(result.frames),{
    raw:{...raw,height:512*frames.length,pageHeight:512}
  }).webp({quality:90,alphaQuality:98,effort:2,delay,loop,keepDuplicateFrames:true}).toBuffer()
  // Resize each raw drawing separately. A tall raw strip loses page
  // metadata on resize. Prefer the original uncompressed colors.
  const small = await Promise.all(result.frames.map(f=>sharp(f,{raw}).resize(256).raw().toBuffer()))
  const gif = encodeGif(small,256,gifDelay,action.once)
  return {webp,gif,post:{...result.post,gifSource:'cels'}}
}

async function decode(bytes, action, ext, delay) {
  const image = sharp(bytes,{animated:true})
  const meta = await image.metadata()
  const width = ext==='gif'?256:512
  const stride = width*width*4
  assert.equal(meta.format,ext)
  assert.equal(meta.pages,action.count)
  assert.equal(meta.width,width)
  assert.equal(meta.pageHeight,width)
  assert.equal(meta.loop,Number(!!action.once))
  assert.deepEqual(meta.delay,delay)
  assert(meta.hasAlpha)
  const data = await image.ensureAlpha().raw().toBuffer()
  const hashes = []
  let margin=width
  for (let i=0;i<action.count;i++) {
    const frame=data.subarray(i*stride,(i+1)*stride)
    let area=0
    for(let p=0;p<stride;p+=4) {
      if (frame[p+3]===0) frame[p]=frame[p+1]=frame[p+2]=0
      if (frame[p+3]<128) continue
      const x=(p/4)%width, y=Math.floor(p/(4*width))
      margin=Math.min(margin,x,y,width-1-x,width-1-y)
      area++
    }
    hashes.push(hash(frame))
    assert(area>2000*(width/512)**2,action.key+' empty drawing')
  }
  assert.equal(new Set(hashes).size,action.count,action.key+' repeated drawing')
  assert(margin>=(width===256?4:8),action.key+' clipped margin')
  const small=await sharp(bytes,{animated:true}).ensureAlpha().resize(144).raw().toBuffer()
  assert.equal(small.length,144*144*4*action.count)
  return {hashes,margin,sha256:hash(bytes),small}
}

// Use the same opaque pixels across both encodes and all three successive
// poses. A local intersection also works for travel and one-shot actions
// that never cover the same pixel throughout the entire performance.
function compare(before, after, action) {
  const stride=144*144*4, n=action.count
  const pair=[before,after]
  const stats=pair.map(()=>({light:0,dark:0,luma:0,chroma:0,seam:0}))
  let samples=0
  for(let i=action.once?1:0;i<n;i++) {
    const prev=(i+n-1)%n*stride, next=(i+1)%n*stride
    for(let p=0;p<stride;p+=4) {
      const j=prev+p, k=i*stride+p, l=next+p
      if(before[k+3]+after[k+3]+before[j+3]+after[j+3]===0)continue
      const opaque=(!action.once||i<n-1) && Math.min(before[j+3],before[k+3],before[l+3],
        after[j+3],after[k+3],after[l+3])>=220
      if(opaque)samples++
      for(let c=0;c<2;c++) {
        const f=pair[c], s=stats[c], a=f[j+3]/255, b=f[k+3]/255
        const diff=(a*(f[j]+2*f[j+1]+f[j+2])-b*(f[k]+2*f[k+1]+f[k+2]))/4
        const dark=Math.abs(diff-29*(a-b)), light=Math.abs(diff-244*(a-b))
        s.dark+=dark; s.light+=light
        if(i===0)s.seam+=(dark+light)/2
        if(!opaque)continue
        const r=f[k]-(f[j]+f[l])/2, g=f[k+1]-(f[j+1]+f[l+1])/2, blue=f[k+2]-(f[j+2]+f[l+2])/2
        s.luma+=Math.abs((r+2*g+blue)/4)
        s.chroma+=(Math.abs(r-g)+Math.abs(blue-g))/2
      }
    }
  }
  const denom=(n-Number(!!action.once))*stride/4
  for(const s of stats) {
    s.light/=denom; s.dark/=denom; s.seam/=stride/4
    s.luma/=samples||1; s.chroma/=samples||1
    for(const key in s)s[key]=Number(s[key].toFixed(5))
  }
  return {before:stats[0],after:stats[1],samples}
}

function regressions({samples,before,after}) {
  if(!samples) return ['no shared interior']
  return Object.keys(before).filter(k=>after[k]>before[k]).map(k=>k+' increased')
}

async function evaluate(action,baseline,result,ext,delay) {
  const before=await decode(baseline,action,ext,delay)
  let after=await decode(result[ext],action,ext,delay)
  let stats=compare(before.small,after.small,action)
  // Some fast takes have more chroma chatter at 256px than the master.
  // Try the master's chroma sampling. Only keep it if ALL checks pass.
  if(ext==='gif' && stats.after.chroma>stats.before.chroma) {
    const stack=await sharp(result.webp,{animated:true}).resize(256).ensureAlpha().raw().toBuffer()
    const stride=256*256*4
    const frames=delay.map((_,i)=>stack.subarray(stride*i,stride*(i+1)))
    const gif=encodeGif(frames,256,delay,action.once)
    const alternate=await decode(gif,action,ext,delay)
    const scores=compare(before.small,alternate.small,action)
    if(!regressions(scores).length) {
      result.gif=gif
      result.post.gifSource='webp'
      after=alternate
      stats=scores
    }
  }
  return {before,after,stats,flags:regressions(stats)}
}

module.exports={finish,decode,compare,evaluate,regressions}
