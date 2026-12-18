'use strict'
// Bundle only the application and the small records. Full drawings stay in the private review folder.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const assert=require('node:assert/strict')
const sharp=require(require.resolve('sharp',{paths:[path.resolve(__dirname,'../../../desktop_electron'),__dirname]}))
const root=path.resolve(process.argv[2] || '.')
const input=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const file=name=>path.resolve(root,name)
const exists=name=>fs.existsSync(file(name))
const read=name=>JSON.parse(fs.readFileSync(file(name),'utf8'))
const sha=name=>crypto.createHash('sha256').update(fs.readFileSync(file(name))).digest('hex')
const check=name=>{assert(exists(name),'Missing artifact '+name);return name}
const pad=x=>String(x).padStart(2,'0')
const report=read('report.json')
const layout=read('E/Green/index.json')
const reference=sha('Reference/approved.png')
const atlas='Workflow-previews'
fs.mkdirSync(file(atlas),{recursive:true})
sharp.cache(false)
sharp.concurrency(3)
async function contactSheet(id,keys,dir){
  // Transparent 16 x 8 sprite sheet so scrolling the timeline never decodes 128 full masters.
  const hash=crypto.createHash('sha256').update('sprite-2'+keys.map((k,i)=>[k.file,k.sheet,k.index,fs.statSync(file(dir+'Keys/'+i+'.png')).mtimeMs].join(':')).join('|')).digest('hex').slice(0,12)
  const name=atlas+'/'+id+'-'+hash+'.webp'
  if(exists(name))return name
  const overlays=[]
  for(const [i] of keys.entries()){
    const input=await sharp(file(dir+'Keys/'+i+'.png')).resize(208,208).extract({left:40,top:0,width:128,height:208}).png().toBuffer()
    overlays.push({input,left:i%16*128,top:(i>>4)*208})
  }
  await sharp({create:{width:2048,height:1664,channels:4,background:'#00000000'}}).composite(overlays).webp({quality:92,alphaQuality:100}).toFile(file(name))
  return name
}
async function capture(t){
  const {id,dir}=t
  const source=id==='Baseline'?'../Wardrobe-16/h':id
  const {keys,chart}=read(dir+'keys.json'),plan=read(dir+'plan.json')
  const story=id==='Baseline'?null:read(id+'/story.json')
  const cuts=exists(dir+'spacing.json')?read(dir+'spacing.json').cuts:[]
  const guides=id==='D'?read('D/lineage.json').links:null
  assert.equal(plan.approved,reference)
  assert.equal(keys.length,128)
  assert.equal(t.frames.length,256)
  const items=keys.map((k,i)=>{
    const sheet=source+'/HD/Sources/'+k.sheet,raw=read(sheet+'.json')
    const page=id==='E'?layout.pages.find(p=>p.items.some(x=>!x.overlap&&x.key===i)):null
    const greenIndex=page?.items.findIndex(x=>!x.overlap&&x.key===i)
    const percent=([w,h],[x,y,width,height])=>[100*x/w,100*y/h,100*width/w,100*height/h]
    const crop=percent(raw.size,raw.cells[k.index].box)
    const greenCrop=page?percent(page.sheet,page.items[greenIndex].rect):null
    for(const rect of [crop,greenCrop].filter(Boolean)){
      assert(rect.every(v=>Number.isFinite(v)&&v>=0)&&rect[0]+rect[2]<=100.01&&rect[1]+rect[3]<=100.01,'Invalid cell '+sheet)
    }
    const guide=id==='D'?guides.find(a=>a.firstKey===i-i%2).guide:
      id==='E'?'E/Sources/q'+String(Math.floor(i/16)*16).padStart(3,'0')+'.png':null
    assert.equal(chart[k.frame].key,i)
    assert.equal(chart[k.frame].t,0)
    check(dir+'Keys/'+i+'.png')
    if(id==='E')check('E/Work/Keys/'+i+'.png')
    const z=story?.all[i]
    return {at:k.frame,id:k.sheet,index:k.index,count:raw.cols*raw.rows,crop,greenIndex,greenCrop,
      src:check(sheet+'.png'),prompt:check(sheet+'.txt'),matte:raw.matte,rawH:k.sourceHeight,
      cell:check(source+'/'+raw.dir+'/'+pad(k.index+1)+'.png'),
      guide:guide&&check(guide),green:id==='E'?check('E/Green/'+page.png):null,
      protect:cuts.includes(i),major:!!z?.major,brief:z?[z.gesture||z.hand,z.gaze,z.cloth,z.secondary].filter(Boolean):[]}
  })
  const frames=t.frames.map((f,i)=>{
    assert.equal(f.key,chart[i].key)
    assert.equal(f.i,i)
    check(dir+'Frames/'+i+'.png')
    if(id==='E')check('E/Work/Frames/'+i+'.png')
    return {key:f.key,t:f.t,head:f.jitter,hand:f.handStep,feet:f.drift,color:f.flicker,outline:f.silhouette,flags:f.flags}
  })
  for(const url of [dir+'exposures.json',dir+'outfit_change-1440.gif',id+'/keys.mp4',id+'/full.mp4',id+'/measurements.csv',id+'/sources.zip'])check(url)
  const sprite=await contactSheet(id,keys,dir)
  console.log(id,items.length,'keys',frames.length,'frames',sprite)
  return {id,dir,items,frames,sprite,profile:plan.profile,reference,metrics:t.all,side:plan.interpolationCanvas||1440}
}
async function main(){
  const captures={}
  for(const t of report.takes)captures[t.id]=await capture(t)
  for(const id of ['A','B','C','D','E','Baseline'])assert(captures[id])
  const scripts=['graph.js','app.js'].map(input).join('\n')
  const html=input('shell.html').replace('/*STYLE*/',()=>input('style.css'))
    .replace('/*RECORDS*/',()=>JSON.stringify(captures).replace(/</g,'\\u003c'))
    .replace('/*EDITOR*/',()=>scripts)
  const out=file('Workflow.html')
  if(exists(out)&&!fs.readFileSync(out,'utf8').includes('shellloom-workflow-v1'))throw Error('Unrelated Workflow.html present')
  fs.writeFileSync(out+'.tmp',html,{flag:'wx'})
  fs.renameSync(out+'.tmp',out)
  console.log(out)
}
main().catch(e=>{console.error(e);process.exitCode=1})
