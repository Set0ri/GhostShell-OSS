'use strict'
// Full, independent RGBA frames. Packing already compressed VP8L frames
// avoids building a 1.6 GB raw vertical strip for a 192-exposure action.
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {animationGif}=require('../../../desktop_electron/shell_finish')
const {side}=require('../../../desktop_electron/renderer/js/shell_loom_plan')
const {track,hash,inspect}=require('./frames.cjs')
const raw={width:side,height:side,channels:4}

// Temporal filters keep several copies of the cycle. Retain source detail
// up to the delivery size while budgeting 256 MiB per working stack.
// RIFE needs a multiple of 32. This never changes the delivery canvas.
function workingSize(action,items,minimum=512){
  if(!action.outputSize)return minimum
  const cell=Math.max(...items.map(({page})=>Math.max(page.size[0]/page.cols,page.size[1]/page.rows)))
  const budget=Math.sqrt(256*1024*1024/(4*action.count))
  return Math.max(minimum,Math.min(side,32*Math.ceil(cell/32),32*Math.floor(budget/32)))
}

function chunk(name,body){
  const out=Buffer.alloc(8+body.length+(body.length&1))
  out.write(name,0,4,'ascii')
  out.writeUInt32LE(body.length,4)
  body.copy(out,8)
  return out
}
function animation(stills,delay,once){
  const canvas=Buffer.alloc(10)
  canvas[0]=0x12 // Alpha + animation
  canvas.writeUIntLE(side-1,4,3)
  canvas.writeUIntLE(side-1,7,3)
  const loop=Buffer.alloc(6)
  loop.writeUInt16LE(Number(!!once),4)
  const parts=[Buffer.from('WEBP'),chunk('VP8X',canvas),chunk('ANIM',loop)]
  for(const [i,still] of stills.entries()){
    assert.equal(still.toString('ascii',8,16),'WEBPVP8L','Expected a lossless WebP frame')
    const header=Buffer.alloc(16)
    header.writeUIntLE(side-1,6,3)
    header.writeUIntLE(side-1,9,3)
    header.writeUIntLE(delay[i],12,3)
    header[15]=2 // Replace the prior frame, including transparent pixels.
    parts.push(chunk('ANMF',Buffer.concat([header,still.subarray(12)])))
  }
  return chunk('RIFF',Buffer.concat(parts))
}

// Resample an isolated cel once, in premultiplied alpha. Never filter the
// sheet, a palette-indexed GIF, or the previous output frame.
async function square(frame){
  const width=Math.sqrt(frame.length/4)
  assert(Number.isInteger(width),'Expected a square RGBA frame')
  if(width===side)return frame
  return sharp(frame,{raw:{width,height:width,channels:4}})
    .resize(side,side,{kernel:sharp.kernel.lanczos3}).raw().toBuffer()
}

async function encode(a,read){
  assert.equal(a.outputSize,side)
  const delay=track(a),encoder=animationGif(side,track(a,10),a.once)
  const stills=[],pixels=[]
  for(let i=0;i<a.count;i++){
    const frame=await square(await read(i))
    // The WebP codec discards RGB under fully transparent pixels.
    for(let p=3;p<frame.length;p+=4)if(!frame[p])frame[p-1]=frame[p-2]=frame[p-3]=0
    pixels.push(hash(frame))
    encoder.sample(frame)
    stills.push(await sharp(frame,{raw}).webp({lossless:true,effort:2}).toBuffer())
  }
  for(const file of stills)encoder.write(await sharp(file).ensureAlpha().raw().toBuffer())
  const gif=encoder.finish()
  const webp=animation(stills,delay,a.once)
  stills.length=0
  const master=await inspect(webp,a,'webp')
  assert.deepEqual(master.hashes,pixels,'1440 px master differs from the registered poses')
  const fallback=await inspect(gif,a,'gif')
  return {webp,gif,master,fallback,pixels}
}

module.exports={side,workingSize,square,encode}
