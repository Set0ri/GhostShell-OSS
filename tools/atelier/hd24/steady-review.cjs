'use strict'
// Rebuild a comparison from verified, full-size cels. Never replace a take.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const sharp=require('sharp')
const {stabilize}=require('../../../scripts/atelier-build.cjs')
const {inspectRecord}=require('../../../desktop_electron/renderer/studio/production.js')
const {hash,digest,track}=require('./frames.cjs')
const {decode,compare}=require('./finish.cjs')
const loom=require('./loom.cjs')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))

const metrics=(array)=>({min:Math.min(...array),max:Math.max(...array),mean:+(array.reduce((a,b)=>a+b,0)/array.length).toFixed(2)})
async function atlas(dir,key,bytes,count,side=512){
 const {data,info}=await sharp(bytes,{animated:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const columns=4,rows=4,bytesPerRow=4*side,bytesPerCel=bytesPerRow*side
 assert.equal(info.width,side);assert.equal(data.length,count*bytesPerCel)
 const dimensions=[]
 for(let page=0;page<count/(columns*rows);page++){
  const raw={width:side*columns,height:side*rows,channels:4}
  const pageData=Buffer.alloc(raw.width*raw.height*4)
  for(let j=0;j<columns*rows;j++){
   const frame=page*columns*rows+j
   if(frame>=count)break
   let top=side, bottom=0
   for(let y=0;y<side;y++){
    const src=frame*bytesPerCel+y*bytesPerRow, dst=bytesPerRow*((Math.floor(j/columns)*side+y)*columns+j%columns)
    data.copy(pageData,dst,src,src+bytesPerRow)
    let ink=0
    for(let p=src+3;p<src+bytesPerRow;p+=4)if(data[p]>=128)ink++
    if(ink>=5){top=Math.min(top,y);bottom=Math.max(bottom,y)}
   }
   dimensions.push([top,bottom])
  }
  await sharp(pageData,{raw}).webp({lossless:true,effort:0}).toFile(dir+'/'+key+'-'+page+'.webp')
 }
 return {height:metrics(dimensions.map(([t,b])=>b-t+1)),floor:metrics(dimensions.map(([t,b])=>b)),dimensions}
}
async function review(render){
  assert(render,'Supply a ShellLoom render folder')
  const root=fs.realpathSync(render)
  const plan=read(path.join(root,'plan.json'))
  loom.applyNotes(plan)
  loom.validate(root,plan)
  const current=plan.actions.find(a=>a.key==='idle')
  assert(current && !current.once && current.anchor==='feet','Choose a standing idle')
  const a={...current,finish:'steady'}
  const report=read(path.join(root,'check/idle.json'))
  const {sources,approved}=read(path.join(root,'HD/QA/source.json'))
  assert.equal(approved,plan.approved)
  assert.equal(report.art.approved,approved)
  for(const {sheet} of a.sheets){
    const page=sources[sheet]
    assert(page && page.approved===approved && !page.sourceFile,'Check the approved drawing kit')
    const name=path.join(root,'HD/Sources',sheet)
    assert.equal(digest(name+'.png'),page.source,'Source sheet changed')
    assert.equal(digest(name+'.txt'),page.prompt,'Drawing brief changed')
    assert(fs.realpathSync(path.join(root,page.dir)).startsWith(root+path.sep),'Invalid cache path')
  }
  const items=loom.order(root,a,sources)
  const source=metrics(items.map(it=>it.cell.floor-it.cell.top))
  const delay=track(a), list=[]
  const original=fs.readFileSync(path.join(root,'pack/idle.webp'))
  assert.equal(hash(original),report.sha256)
  const first=await decode(original,a,'webp',delay)
  const folder=fs.mkdtempSync(path.join(root,'QA/steady-'))
  const dir=path.join(folder,'clips')
  fs.mkdirSync(dir)
  async function add(key,bytes){
    const decoded=key==='source'?first:await decode(bytes,a,'webp',delay)
    const stats=compare(first.small,decoded.small,a)
    const sizes=await atlas(dir,key,bytes,a.count)
    if(key!=='idle')fs.writeFileSync(path.join(dir,key+'.webp'),bytes)
    list.push({key,sha256:hash(bytes),...sizes,stats})
  }
  await add('source',original)
  await stabilize(root,a,sources,report,dir,add)
  await add('idle',fs.readFileSync(path.join(dir,'idle.webp')))
  const tools={sharp:sharp.versions,files:{}}
  for(const f of ['steady.cjs','steady-review.cjs','steady-review.html','finish.cjs','loom.cjs','frames.cjs',
    '../../../desktop_electron/shell_finish.js','../../../scripts/atelier-build.cjs']){
    tools.files[f]=digest(path.join(__dirname,f))
  }
  const info={name:plan.name,delay,approved,source,list,chroma:report.post.chroma,version:report.post.version,tools}
  const ref={kind:'Turnaround',sha256:approved}
  try{inspectRecord(a,ref,report,'steady');info.checked=true}
  catch(e){info.checked=false;info.reason=e.message}
  fs.writeFileSync(path.join(dir,'idle.json'),JSON.stringify(report,null,2))
  fs.writeFileSync(path.join(dir,'data.json'),JSON.stringify(info,null,2))
  const data=JSON.stringify({...info,tools:undefined,list:list.map(({dimensions,...s})=>s)}).replaceAll('<','\\u003c')
  const html=fs.readFileSync(path.join(__dirname,'steady-review.html'),'utf8')
  const index=path.join(folder,'index.html')
  fs.writeFileSync(index,html.replace('__DATA__',()=>data))
  console.log(index)
  assert(info.checked,info.reason)
  return index
}
if(require.main===module)review(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1})
module.exports={review,atlas}
