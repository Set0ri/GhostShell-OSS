'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {register, track, digest} = require('../../../atelier/shellloom/hd24/frames.cjs')
const {run, validate, order, applyNotes} = require('../../../atelier/shellloom/hd24/loom.cjs')

const hd = path.resolve(__dirname, '../../../output/HD24')
const brio = path.join(hd, 'brio')
const plan = require(path.join(brio, 'plan.json'))
function fresh() {
  return structuredClone({...plan, actions: plan.actions.filter(a => ['idle','walk','wave','jump_front'].includes(a.key))})
}

test('cumulative 24 Hz clock has no drift, including the 8-second finale', () => {
  for (const a of [...plan.actions,{count:192,ms:8000}]) {
    for (const unit of [1,10]) {
      const delays = track(a,unit)
      const total = Math.round(a.ms / unit) * unit
      let at = 0
      assert.equal(delays.length,a.count)
      for (const [i,d] of delays.entries()) {
        assert(d >= 20 && d % unit === 0)
        at += d
        assert(Math.abs(at - total * (i+1) / a.count) <= unit/2 + 1e-6)
      }
      assert.equal(at,total)
    }
  }
  assert.throws(() => track({count:192,ms:8001}), /below 24/)
  assert.throws(() => track({count:192,ms:1900}), /minimum/)
})

test('all four exposure plans preserve each drawing once', () => {
  for (const id of ['brio','mote','olo','ignis']) {
    const root = path.join(hd,id)
    const p = structuredClone(require(path.join(root,'plan.json')))
    applyNotes(p)
    applyNotes(p)
    assert.equal(p.actions.length,114)
    assert.equal(p.actions.reduce((n,a)=>n+a.count,0),5164)
    const jobs = validate(root,p)
    assert.equal(jobs.length,{brio:150,mote:150,ignis:150,olo:151}[id])
    const files = new Set(jobs.map(s=>s.sourceFile || s.sheet))
    assert.equal(files.size,{brio:149,mote:149,ignis:150,olo:151}[id])
    if (id==='mote'||id==='brio'){
      const sheets = p.actions.find(a=>a.key===(id==='mote'?'meditate':'check_map')).sheets
      assert.deepEqual(sheets.map(s=>s.count),id==='mote'?[30,6,36]:[30,24,6])
      const [body,last] = sheets.filter(s=>s.region)
      const source = body.sourceFile || body.sheet
      assert.equal(last.sourceFile || last.sheet,source)
      assert.equal(last.firstIndex,body.count)
      assert.equal(last.region[0],body.region[1])
      assert.equal(last.sourceHash,body.sourceHash)
      assert.equal(digest(path.join(root,'HD/Sources',source+'.png')),body.sourceHash)
    }
    if (id==='ignis'){
      const sheets=p.actions.find(a=>a.key==='theme_ultimate').sheets
      assert.deepEqual(sheets.map(s=>s.count),[42,6,48,48,48])
      assert.equal(sheets[1].firstIndex,30)
      for(const s of sheets.slice(0,2)){
        const file=path.join(root,'HD/Sources',(s.sourceFile||s.sheet)+'.png')
        assert.equal(digest(file),s.sourceHash)
      }
    }
  }
})

test('reject changed approvals, slot collisions, padded or incomplete grids and unsafe names', () => {
  function bad(change, pattern) {
    const p = fresh()
    change(p,p.actions)
    assert.throws(() => validate(brio,p),pattern)
  }
  bad(p=>p.approved='changed',/turnaround/)
  bad((p,[a,b])=>a.key=b.key,/repeated key/)
  bad((p,[a,b])=>a.n=b.n,/repeated order/)
  bad((p,[a])=>a.sequence=Array(a.count).fill(0),/each drawing/)
  bad((p,[a])=>a.sheets[1].sheet=a.sheets[0].sheet,/repeated source/)
  bad((p,[a])=>a.sheets[0].rows=2,/range/)
  bad((p,[a])=>a.sheets[0].count--,/budget/)
  bad((p,[a])=>a.sheets[0].sheet='../escape',/unsafe/)
  bad((p,[a])=>a.key=undefined,/repeated key/)
  const a={key:'walk',sheets:[{sheet:'w',start:0,count:2}]}
  const pages={w:{dir:'w',cells:[{ink:'same'},{ink:'same'}]}}
  assert.throws(()=>order(brio,a,pages),/art repeats/)
  assert.equal(order(brio,a,{}),null)
})

test('whole-cel registration keeps body scale, foot contact and flipped margins', () => {
  const item=(h=100)=>({cell:{area:h*h*.4,box:[12,0,h*.8,h],mass:[h*.48,h*.48],floor:h,contact:h*.43},params:{}})
  const items=[{...item(),sheet:'A'},{...item(120),sheet:'A'},{...item(180),sheet:'B'}]
  const a={anchor:'feet'}
  const normal=register(a,items), reverse=register({...a,flip:true},items)
  assert.equal(normal[0].scale,normal[1].scale)
  assert.equal(normal[1].height,normal[2].height)
  for(const [i,s] of normal.entries()){
    assert(Math.abs(s.left+items[i].cell.contact*s.scale-256)<1)
    assert(Math.abs(s.top+s.height-478)<=1)
    assert.equal(s.left,reverse[i].right)
    assert.equal(s.right,reverse[i].left)
    assert.equal(s.top,reverse[i].top)
    assert.equal(s.bottom,reverse[i].bottom)
  }
  assert.throws(()=>register({anchor:'feet',offsets:[[0,200]]},items),/outside canvas/)
})

test('real 6×4, 6×6 and two-page 6×8 extractions, cache, playback and integrity gates', async () => {
  // An interrupted test must never write into an active production or review folder.
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'shellloom-case-'))
  const file = name=>path.join(root,name)
  fs.mkdirSync(file('HD/Sources'),{recursive:true})
  fs.mkdirSync(file('Sources'))
  const p = fresh()
  fs.writeFileSync(file('plan.json'),JSON.stringify(p))
  const link=name=>fs.symlinkSync(path.join(brio,name),file(name))
  link('Sources/approved.png')
  for (const key of ['idle-01','idle-02','walk-01','wave-01']){
    for (const ext of ['png','txt'])link('HD/Sources/'+key+'.'+ext)
  }
  const partial = await run(root,'batch',['walk'])
  assert.equal(partial.actions,1)
  assert.equal(partial.frames,24)
  const walk=file('pack/walk.webp')
  const time=fs.statSync(walk).mtimeMs
  const expected=digest(walk)
  const batch=await run(root,'batch')
  assert.deepEqual(batch.waiting,['jump_front'])
  assert.equal(batch.frames,156)
  assert.equal(batch.complete,false)
  assert.equal(batch.sourceDrawingsUsed,156)
  assert.equal(batch.masterDistinctFrames,156)
  assert.equal(batch.gifDistinctFrames,156)
  assert.equal(fs.statSync(walk).mtimeMs,time)
  assert.deepEqual((await run(root,'verify')),batch)
  await assert.rejects(run(root,'finish'),/incomplete production/)
  // Simulate an interrupted edit in the isolated test workspace.
  fs.writeFileSync(walk,'partial')
  const old = digest(walk)
  await assert.rejects(run(root,'verify'),/stale|aggregate report/)
  await run(root,'batch',['walk'])
  assert.equal(digest(walk),expected)
  assert.equal(digest(file('HD/Cache/history/'+old+'/pack/walk.webp')),old)
  assert.equal((await run(root,'verify')).frames,156)
  p.actions.find(a=>a.key==='walk').sheets[0].sheet='withdrawn'
  fs.writeFileSync(file('plan.json'),JSON.stringify(p))
  const reduced=await run(root,'batch')
  assert.equal(reduced.frames,132)
  assert(!fs.existsSync(walk))
  assert(!fs.existsSync(file('check/walk.json')))
  const archive=fs.readdirSync(file('HD/Cache/history')).find(n=>n.startsWith('walk-'))
  assert.equal(digest(file('HD/Cache/history/'+archive+'/pack/walk.webp')),expected)
})
