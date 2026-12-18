'use strict'
// Native browser decoders can differ from the atlas player. Keep a tiny
// sequence of actual screenshots from both codecs, both directions.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {performance} = require('node:perf_hooks')
const {setTimeout: pause} = require('node:timers/promises')
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright')
const sharp = require('sharp')
const {hash,digest} = require('./frames.cjs')

async function review(page, root, record) {
  const url = pathToFileURL(path.join(root,'QA/index.html'))
  url.hash = record.key
  for (const ext of ['webp','gif']) {
    const file = path.join(root,'pack',record.key+'.'+ext)
    assert.equal(digest(file), ext === 'gif' ? record.gifSha256 : record.sha256, 'stale '+file)
  }
  await page.goto(url.href)
  const boxes = await page.evaluate(async key=>{
    const select = document.querySelector('select')
    select.value=key
    if(select.value!==key)throw Error('Missing action '+key)
    select.dispatchEvent(new Event('change'))
    const images = [...document.querySelectorAll('figure img')]
    await Promise.all(images.map(im=>im.decode()))
    return images.map(im=>{
      const {x,y,width,height} = im.getBoundingClientRect()
      return {left:Math.round(x),top:Math.round(y),width,height,source:im.naturalWidth,
        flipped:getComputedStyle(im).transform.startsWith('matrix(-1,')}
    })
  },record.key)
  assert.deepEqual(boxes.map(b=>b.source),[512,512,256,256])
  assert.deepEqual(boxes.map(b=>b.flipped),[false,true,false,true])
  assert(boxes.every(b=>b.width===144 && b.height===144))
  const samples = []
  const start = performance.now()
  const timings = record.once ? [0,.15,.4,.65,.85,1] : [0,.21,.45,.68,.94,1.06]
  for (const t of timings) {
    const wait = start + t*record.ms - performance.now()
    if(wait>0) await pause(wait)
    const screen = await page.screenshot()
    const elapsed = Math.round(performance.now()-start)
    const tiles = await Promise.all(boxes.map(({left,top,width,height}) =>
      sharp(screen).extract({left,top,width,height}).png().toBuffer()))
    samples.push({elapsed,tiles})
  }
  const distinct = boxes.map((_,i)=>new Set(samples.map(s=>hash(s.tiles[i]))).size)
  assert(distinct.every(n=>n>=2),record.key+' failed native playback '+distinct)
  const evidence = path.join(root,'QA/native')
  fs.mkdirSync(evidence,{recursive:true})
  const board = await sharp({create:{width:144*samples.length,height:144*4,channels:3,background:'#fff'}})
    .composite(samples.flatMap(({tiles},i)=>tiles.map((input,j)=>({input,left:i*144,top:j*144}))))
    .png().toBuffer()
  const report = {key:record.key,sha256:record.sha256,gifSha256:record.gifSha256,
    distinct,elapsed:samples.map(s=>s.elapsed),board:hash(board)}
  fs.writeFileSync(path.join(evidence,record.key+'.png'),board)
  fs.writeFileSync(path.join(evidence,record.key+'.json'),JSON.stringify(report,null,2)+'\n')
  console.log(path.basename(root),record.key,distinct.join('/'),'sampled changes across native/mirrored WebP and GIF')
}

async function main() {
  const [id,...keys] = process.argv.slice(2).filter(v=>v!=='--new')
  const incremental = process.argv.includes('--new')
  const ids = ['brio','ignis','mote','olo']
  const studio={lily:'../CC-Papercraft',pilot:'../CC-Papercraft/Pilot',makima:'../Makima-Studio',reze:'../Reze-Studio'}
  studio.clover='../Cyber-TA/v12b'
  studio.gojo='../Gojo/v12'
  studio.nami='../Nami/v24'
  studio.sunwash='../Nami/v23'
  studio.scarlet='../Nami/v29b'
  studio.yoruichi='../Yoruichi/v12'
  studio.pants='../Yoruichi/v8b'
  studio.ekko='../Ekko/Firelight'
  studio.nezuko='../Nezuko/v3'
  assert(id==='all'||ids.includes(id)||Object.hasOwn(studio,id),
    'usage: node review.cjs <id|all|ekko|nezuko|lily|pilot|makima|reze|clover|gojo|yoruichi> [--new] [walk run ...]')
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME || undefined})
  try {
    const page = await browser.newPage({viewport:{width:960,height:350},deviceScaleFactor:1})
    const errors=[]
    page.setDefaultTimeout(8000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())})
    for (const subject of id==='all'?ids:[id]) {
      const root = path.resolve(__dirname,'../../../output/HD24',studio[subject] || subject)
      const records = JSON.parse(fs.readFileSync(path.join(root,'audit.json'),'utf8'))
      assert(records.length,'no available actions for '+subject)
      for (const key of keys.length ? keys : records.map(r=>r.key)) {
        const record=records.find(r=>r.key===key)
        assert(record,'unavailable '+subject+' '+key)
        const file = path.join(root,'QA/native',key)
        if (incremental && fs.existsSync(file+'.json') && fs.existsSync(file+'.png')) {
          const prior=JSON.parse(fs.readFileSync(file+'.json','utf8'))
          if (prior.sha256===record.sha256 && prior.gifSha256===record.gifSha256 &&
              prior.board===digest(file+'.png')) continue
        }
        try { await review(page,root,record) }
        catch (error) { errors.push(subject+' '+key+' '+error.message) }
      }
    }
    assert.deepEqual(errors,[])
  } finally {
    await browser.close()
  }
}
if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1})

module.exports={review}
