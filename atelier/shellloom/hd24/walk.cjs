'use strict'
// One reviewed walk or run sheet and one sheet of complete transition drawings.
// Keep the camera fixed. A planted toe must never recenter the whole body.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const sharp=require('sharp')
const {hash,digest,track}=require('./frames.cjs')
const delivery=require('./delivery.cjs')
const {proof,gallery}=require('./proof.cjs')
const {interpolate}=require('./keyed.cjs')
const gates=require('../../../desktop_electron/renderer/studio/production')
const planner=require('../../../desktop_electron/renderer/js/shell_loom_studio')
const save=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')

function validate(root,a){
  assert(a.finish==='stride'&&gates.stride(a)&&a.anchor==='feet'&&!a.once&&a.flip&&!a.sequence,'Expected a right-facing walk or run sheet')
  assert.equal(a.ms,gates.cycles[a.key].ms)
  assert.equal(a.finishVersion,gates.cycles[a.key].version)
  assert.deepEqual(a.sheets,planner.sheets(a.key,a.count,a.finish))
  assert.deepEqual(a.beats,gates.walkBeats(a.count,a.key))
  assert(/^[a-f0-9]{64}$/.test(a.walkKeys),'Review the eight '+a.key+' keys and record their SHA-256 before building.')
  assert.equal(digest(path.join(root,'HD/Sources/'+a.key+'-keys.png')),a.walkKeys,'The reviewed '+a.key+' keys changed.')
}

// Ignore isolated antialiasing and particles below the sole.
function floor(frame){
  const size=Math.sqrt(frame.length/4)
  let widest=0
  const rows=new Uint16Array(size)
  for(let y=0,p=3;y<size;y++){
    for(let x=0;x<size;x++,p+=4)if(frame[p]>=128)rows[y]++
    widest=Math.max(widest,rows[y])
  }
  const bottom=rows.findLastIndex(n=>n>=Math.max(3,.05*widest))
  assert(bottom>=0,'No visible support foot')
  return bottom
}

function align(frame,ground,painted){
  const size=Math.sqrt(frame.length/4)
  const dy=ground-floor(frame)
  if(Math.abs(dy)<=Math.round(2*size/512))return {frame,dy:0}
  assert(!painted,'Uneven floor on a drawn walk pose. Register the whole sheet before review.')
  assert(Math.abs(dy)<=Math.round(12*size/512),'Large floor change. Redraw the transition between these poses.')
  const out=Buffer.alloc(frame.length), step=dy*size*4
  const clipped=step>0?frame.subarray(-step):frame.subarray(0,-step)
  assert(!clipped.some((v,i)=>i%4===3&&v>=10),'Floor adjustment would clip the drawing')
  frame.copy(out,Math.max(0,step),Math.max(0,-step))
  return {frame:out,dy}
}

async function prepare(dir,plan){
  const loom=require('./loom.cjs')
  assert.equal(plan.actions.length,1)
  const [a]=plan.actions
  const result=loom.extract(dir,loom.validate(dir,plan))
  assert(!result.missing.length&&!Object.keys(result.errors).length,JSON.stringify(result.errors))
  save(dir+'/HD/source.json',result.sources)
  const items=loom.order(dir,a,result.sources)
  const frames=[],drawings=[]
  assert.equal(items.length,16)
  // Work at the largest supplied cell size up to the delivery target.
  // Retain the 512 px working grid for older approved 4 × 2 sheets.
  const size=Math.min(delivery.side,Math.max(512,...items.map(({page})=>32*Math.ceil(page.size[0]/128))))
  for(const [i,at] of a.beats.entries()){
    const {sheet,page,index,cell}=items[(i%2)*8+Math.floor(i/2)]
    // Read the intact reviewed grid, including its transparent registration
    // space. The extractor above independently checks slots and unique ink.
    const file=path.join(dir,'HD/Sources',sheet+'.png')
    const side=page.size[0]/4
    assert(Number.isInteger(side)&&page.size[1]===side*2&&page.appliedFloor===0,
      sheet+' needs four by two equal square cells with clear alpha.')
    const image=sharp(file).extract({left:index%4*side,top:Math.floor(index/4)*side,width:side,height:side})
    if(side!==size)image.resize(size,size)
    const frame=await image.flop().ensureAlpha().raw().toBuffer()
    assert.equal(frame.length,size*size*4)
    for(let p=3;p<frame.length;p+=4)if(!frame[p])frame[p-1]=frame[p-2]=frame[p-3]=0
    frames.push(frame)
    drawings.push({kind:i%2?'breakdown':'key',sheet,index,at,source:cell.sha256,ink:hash(frame),floor:floor(frame)})
  }
  const sheets=a.sheets.map(({sheet})=>{
    const {source,prompt,size}=result.sources[sheet]
    assert.equal(digest(path.join(dir,'HD/Sources',sheet+'.png')),source)
    return {sheet,source,prompt,size}
  })
  assert.equal(sheets[0].source,a.walkKeys)
  const planted=drawings.filter((d,i)=>d.kind==='key'&&(a.key==='walk'||i%8!==6))
  const ground=planted.map(d=>d.floor).sort((a,b)=>a-b)[planted.length/2]
  if(a.key==='run'){
    drawings.forEach((d,i)=>assert(gates.runFloor(i,0,d.floor,ground,size),
      'Check the run baseline and flight in drawing '+(i+1)+'. Keep both feet clear in keys 4 and 8.'))
  }else frames.forEach(frame=>align(frame,ground,true))
  const chart=track(a).map((ms,i)=>({...gates.walkExposure(a.count,i,a.key),ms}))
  return {frames,drawings,sheets,chart,ground,size}
}

async function render(dir,plan){
  const [a]=plan.actions
  const source=await prepare(dir,plan)
  const {samples,tools}=a.count===16?{samples:source.frames,tools:{}}:await interpolate(dir,source,{travel:true})
  const trace=[],gifMs=track(a,10)
  const frames=samples.map((sample,i)=>{
    const beat=source.chart[i]
    const {frame,dy}=a.key==='run'?{frame:sample,dy:0}:align(sample,source.ground,!beat.t)
    trace.push({...beat,dy,floor:floor(frame),ink:hash(frame),gifMs:gifMs[i]})
    return frame
  })
  const {webp,gif,master:hi,fallback:lo,pixels}=await delivery.encode(a,i=>frames[i])
  const {png,motion}=await proof(webp,a)
  const engine={...tools,sharp:sharp.versions.sharp}
  for(const name of ['walk.cjs','keyed.cjs','delivery.cjs','frames.cjs','proof.cjs','loom.cjs','extract.py',
    '../../../desktop_electron/shell_finish.js','../../../desktop_electron/renderer/studio/production.js',
    '../../design/turnaround.js','../gates.js'])
    engine[path.basename(name)]=digest(path.join(__dirname,name))
  const art={approved:plan.approved,walkKeys:a.walkKeys,anchor:a.anchor,mirrored:a.flip,engine,
    sheets:source.sheets,drawings:source.drawings,ground:source.ground,workingSize:source.size,
    frames:trace.map((f,i)=>({...f,outputInk:pixels[i],webp:hi.hashes[i],gif:lo.hashes[i]}))}
  const row={key:a.key,order:a.n,once:a.once,finish:a.finish,sourceCount:source.drawings.length,outputSize:a.outputSize,
    inbetweens:a.count-source.drawings.length,frames:a.count,ms:hi.ms,gifMs:lo.ms,
    distinct:hi.distinct,gifDistinct:lo.distinct,margin:hi.margin,gifMargin:lo.margin,minArea:hi.minArea,
    sha256:hi.sha256,gifSha256:lo.sha256,proofSha256:hash(png),motion,art,
    post:{version:a.finishVersion,lossless:true,inbetween:a.count===16?'none':'RIFE 4.6'}}
  row.signature=hash(JSON.stringify([plan,row]))
  for(const folder of ['QA','pack','check'])fs.mkdirSync(dir+'/'+folder,{recursive:true})
  fs.writeFileSync(dir+'/pack/'+a.key+'.webp',webp)
  fs.writeFileSync(dir+'/pack/'+a.key+'.gif',gif)
  save(dir+'/check/'+a.key+'.json',row)
  save(dir+'/audit.json',[row])
  save(dir+'/exposures.json',{drawings:art.drawings,frames:art.frames})
  fs.writeFileSync(dir+'/QA/'+a.key+'.png',png)
  fs.writeFileSync(dir+'/QA/index.html',gallery([row]))
  gates.inspectRecord(a,{kind:'Turnaround',sha256:plan.approved},row,a.finish)
  fs.mkdirSync(dir+'/takes')
  for(const ext of ['gif','webp','json']){
    const file=a.key+'.'+ext
    fs.copyFileSync(dir+(ext==='json'?'/check/':'/pack/')+file,dir+'/takes/'+file)
  }
  console.log(a.key+' checked. Review the two steps in',dir+'/QA/index.html')
  return dir
}
module.exports={validate,floor,align,prepare,render}
