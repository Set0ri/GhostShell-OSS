'use strict'
const fs=require('node:fs')
const path=require('node:path')
const sharp=require('sharp')
const {hash,digest,track,inspect}=require('./frames.cjs')
const {finishCels,encodeGif}=require('../../../desktop_electron/shell_finish')
const {proof,gallery}=require('./proof.cjs')
const {master,cleanChroma,colorNoise}=require('./steady.cjs')
const {sample,audit}=require('./continuity.cjs')
const {version:quietVersion,poisedVersion,prepare,interpolate}=require('./keyed.cjs')
const gates=require('../../../desktop_electron/renderer/studio/production')
const save=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')
const rgba=width=>({raw:{width,height:width,channels:4}})
async function down(frames,size){
  const out=[]
  for(const f of frames)out.push(await sharp(f,rgba(Math.sqrt(f.length/4))).resize(size).raw().toBuffer())
  return out
}

async function render(dir,plan){
  const [a]=plan.actions
  const poised=a.finish==='poised', version=poised?poisedVersion:quietVersion
  const source=await prepare(dir,plan)
  const {samples,tools}=await interpolate(dir,source)
  const paced=await require('./pacing.cjs').pace(samples,a.beats)
  const {frames:shaded,post}=finishCels({...a,contacts:true},await down(paced.frames,512))
  const candidate=cleanChroma(shaded)
  const measured=colorNoise(shaded,candidate.frames)
  const use=measured.after<=measured.before
  const {frames,corrected,radius}=use?candidate:{frames:shaded,corrected:0,radius:0}
  const noise={...measured,after:use?measured.after:measured.before,proposed:measured.after,applied:use}
  const webp=await master(a,frames,true)
  const gif=encodeGif(await down(frames,256),256,track(a,10),false)
  const hi=await inspect(webp,a,'webp'),lo=await inspect(gif,a,'gif')
  const {png,motion}=await proof(webp,a)
  const continuity=audit(frames.map(f=>sample(f,512,poised)))
  const art={...(poised?{beats:a.beats}:{}),approved:plan.approved,anchor:a.anchor,mirrored:a.flip,
    sheets:[source.sheet],keys:source.keys,engine:{...tools,sharp:sharp.versions.sharp,
      ...Object.fromEntries(['keyed.cjs','keyed-render.cjs','pacing.cjs','continuity.cjs','frames.cjs','steady.cjs','loom.cjs','proof.cjs',
      '../../../desktop_electron/shell_finish.js'].map(name=>[path.basename(name),digest(path.join(__dirname,name))]))},
    frames:source.chart.map((beat,i)=>({...beat,sample:paced.map[i],ink:hash(frames[i]),webp:hi.hashes[i],gif:lo.hashes[i]}))}
  const record={order:a.n,key:a.key,frames:a.count,sourceCount:art.keys.length,
    inbetweens:a.count-art.keys.length,ms:hi.ms,gifMs:lo.ms,sha256:hi.sha256,gifSha256:lo.sha256,once:false,
    distinct:hi.distinct,gifDistinct:lo.distinct,margin:hi.margin,gifMargin:lo.margin,minArea:hi.minArea,
    fps:a.count*1000/a.ms,art,proofSha256:hash(png),motion,continuity,finish:a.finish,
    post:{...post,interior:post.version,version,lossless:true,inbetween:'RIFE 4.6',chroma:{...noise,corrected,radius}}}
  record.signature=hash(JSON.stringify([plan,record]))
  for(const folder of ['QA','pack','check'])fs.mkdirSync(dir+'/'+folder,{recursive:true})
  fs.writeFileSync(dir+'/pack/idle.webp',webp)
  fs.writeFileSync(dir+'/pack/idle.gif',gif)
  save(dir+'/check/idle.json',record)
  save(dir+'/audit.json',[record])
  save(dir+'/exposures.json',{webp:source.chart.map((s,i)=>({...s,sample:paced.map[i]})),gifMs:track(a,10)})
  fs.writeFileSync(dir+'/QA/idle.png',png)
  fs.writeFileSync(dir+'/QA/index.html',gallery([record]))
  console.log(plan.name,version,motion,continuity.flags,noise)
  gates.inspectRecord(a,{kind:'Turnaround',sha256:plan.approved},record,a.finish)
  const target=dir+'/takes'
  fs.mkdirSync(target,{recursive:true})
  for(const ext of ['gif','webp','json']){
    const file='idle.'+ext
    fs.copyFileSync(dir+(ext==='json'?'/check/':'/pack/')+file,target+'/'+file)
  }
  return dir
}
module.exports={render}
