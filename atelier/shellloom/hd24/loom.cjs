'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const sharp = require('sharp')
const {digest, hash, track, register, render, inspect} = require('./frames.cjs')
const {gallery, proof} = require('./proof.cjs')

const json = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const encode = data => JSON.stringify(data, null, 2) + '\n'
const identifier = /^[a-zA-Z0-9_-]+$/
const engine = {render: digest(path.join(__dirname, 'frames.cjs')), sharp: sharp.versions.sharp,
  vips: sharp.versions.vips, webp: sharp.versions.webp, cgif: sharp.versions.cgif}

function write(file, bytes) {
  fs.mkdirSync(path.dirname(file), {recursive: true})
  const temp = file + '.part-' + process.pid
  fs.writeFileSync(temp, bytes)
  fs.renameSync(temp, file)
}

// Preserve changed performances and their original source maps on a rebuild.
function replace(root, relative, bytes) {
  const dst = path.join(root, relative)
  if (fs.existsSync(dst)) {
    const former = digest(dst)
    if (former === hash(bytes)) return
    const old = path.join(root, 'HD/Cache/history', former, relative)
    fs.mkdirSync(path.dirname(old), {recursive: true})
    if (!fs.existsSync(old)) fs.copyFileSync(dst, old, fs.constants.COPYFILE_EXCL)
    assert.equal(digest(old), former, 'incomplete backup: ' + relative)
  }
  write(dst, bytes)
}

// Keep the last render recoverable, but never let a partial package load a
// performance whose approved source has been withdrawn or needs a redraw.
function withdraw(root, key) {
  const marker = path.join(root,'check',key+'.json')
  if (!fs.existsSync(marker)) return
  const archive = path.join(root,'HD/Cache/history')
  fs.mkdirSync(archive,{recursive:true})
  const folder = fs.mkdtempSync(path.join(archive,key+'-'))
  for (const name of ['check/'+key+'.json', 'pack/'+key+'.webp', 'pack/'+key+'.gif', 'QA/'+key+'.png']) {
    const old = path.join(root,name), dest = path.join(folder,name)
    if (!fs.existsSync(old)) continue
    fs.mkdirSync(path.dirname(dest),{recursive:true})
    fs.renameSync(old,dest)
  }
}

function validate(root, plan) {
  assert.equal(digest(path.join(root, 'Sources/approved.png')), plan.approved, 'turnaround changed')
  const jobs = new Map(), keys = new Set(), slots = new Set(), used = new Set()
  assert(plan.actions.length, 'empty plan')
  for (const a of plan.actions) {
    assert(typeof a.key === 'string' && identifier.test(a.key) && !keys.has(a.key), 'invalid or repeated key ' + a.key)
    assert(Number.isInteger(a.n) && a.n > 0 && !slots.has(a.n), 'invalid or repeated order ' + a.n)
    assert.equal(typeof a.once, 'boolean', a.key + ' playback')
    assert.equal(typeof a.flip, 'boolean', a.key + ' facing')
    keys.add(a.key)
    slots.add(a.n)
    track(a)
    track(a, 10)
    if (a.sequence) {
      const exact = Array.from({length: a.count}, (_, i) => i)
      assert.deepEqual(a.sequence.toSorted((x, y) => x - y), exact, 'sequence must use each drawing exactly once')
    }
    let total = 0
    for (const {sheet, cols, rows, count, start, matte = 'alpha', alphaFloor = 0, sourceFile, sourceHash, region, firstIndex} of a.sheets) {
      assert(typeof sheet === 'string' && identifier.test(sheet), 'unsafe sheet ' + sheet)
      assert([cols, rows, count, start].every(Number.isInteger), sheet + ' grid')
      assert(cols > 0 && rows > 0 && start >= 0 && count > 0 && count + start <= cols * rows, sheet + ' range')
      assert(['green', 'alpha', 'ivory'].includes(matte), 'unsupported matte ' + matte)
      const spec = {sheet, cols, rows, matte, alphaFloor, approved: plan.approved}
      if (region || sourceFile) {
        assert((sourceFile || sheet).split('/').every(part=>identifier.test(part)), 'unsafe source path')
        assert(/^[a-f0-9]{64}$/.test(sourceHash), 'unverified source')
        assert(region?.length===2 && region.every(Number.isInteger) && region[0]>=0 && region[1]>region[0], 'invalid source row')
        Object.assign(spec,{sourceFile:sourceFile||sheet,sourceHash,region,firstIndex:firstIndex||0})
      }
      if (jobs.has(sheet)) assert.deepEqual(jobs.get(sheet), spec, sheet + ' inconsistent grid')
      jobs.set(sheet, spec)
      for (let index = start; index < start + count; index++) {
        const ref = sheet + ':' + index
        assert(!used.has(ref), 'repeated source slot ' + ref)
        used.add(ref)
      }
      total += count
    }
    if (a.finish === 'stride') {
      require('./walk.cjs').validate(root, a)
    } else if (a.finish === 'keyed' || a.finish === 'poised') {
      const keyed = require('./keyed.cjs')
      assert(a.key === 'idle' && a.anchor === 'feet' && !a.once && !a.flip && !a.sequence)
      assert.equal(a.finishVersion, a.finish==='poised'?keyed.poisedVersion:keyed.version)
      assert.deepEqual(a.sheets, [keyed.layout(a)])
      assert.equal(keyed.exposures(a).length, a.count)
    } else {
      assert.equal(total, a.count, a.key + ' exposure budget')
    }
  }
  return [...jobs.values()]
}

function extract(root, specs) {
  const missing = []
  const jobs = specs.filter(({sheet,sourceFile}) => {
    const png = path.join(root, 'HD/Sources', (sourceFile || sheet) + '.png')
    if (fs.existsSync(png)) return true
    missing.push(sheet)
    return false
  })
  const input = JSON.stringify({root, jobs})
  const result = JSON.parse(execFileSync(process.env.PYTHON || 'python', [path.join(__dirname, 'extract.py')], {
    input, maxBuffer: 128 * 1024 * 1024, stdio: ['pipe', 'pipe', 'inherit']
  }))
  return {...result, missing}
}

function order(root, action, pages) {
  const items = []
  for (const params of action.sheets) {
    const {sheet, start, count} = params
    const page = pages[sheet]
    if (!page) return null
    for (let index = start; index < start + count; index++) {
      const cell = page.cells[index]
      assert(cell, sheet + ' missing slot ' + index)
      const file = path.join(root, page.dir, String(index + 1).padStart(2, '0') + '.png')
      items.push({cell, sheet, index, file, page, params})
    }
  }
  assert.equal(new Set(items.map(i => i.cell.ink)).size, items.length, action.key + ' art repeats')
  if (action.sequence) return action.sequence.map(i => items[i])
  return items
}

function identity(plan, a, sources) {
  const sheets = a.sheets.map(({sheet}) => {
    const p = sources[sheet]
    const original = p.sourceFile ? {sourceFile:p.sourceFile,region:p.region,firstIndex:p.firstIndex} : {}
    return {sheet, source: p.source, prompt: p.prompt, cols: p.cols, rows: p.rows, appliedFloor: p.appliedFloor,...original}
  })
  const art = {approved: plan.approved, mirrored: a.flip, anchor: a.anchor, sheets, engine}
  if(a.outputSize)art.engine={...engine,delivery:digest(path.join(__dirname,'delivery.cjs')),
    finish:digest(path.resolve(__dirname,'../../../desktop_electron/shell_finish.js'))}
  const signature = hash(JSON.stringify({a, art, tools: sources[sheets[0].sheet].tools}))
  return {art, signature}
}

async function existing(root, a, items, signature, deep) {
  const file = path.join(root, 'check', a.key + '.json')
  if (!fs.existsSync(file)) return null
  const record = json(file)
  if (record.signature !== signature) return null
  assert.equal(record.key, a.key)
  assert.equal(record.order, a.n)
  assert.equal(record.outputSize,a.outputSize)
  assert.equal(record.ms, a.ms)
  assert.equal(record.gifMs, Math.round(a.ms / 10) * 10)
  assert.equal(record.once, a.once)
  assert.equal(record.frames, a.count)
  assert.equal(record.distinct, a.count)
  assert.equal(record.gifDistinct, a.count)
  assert.equal(record.art.frames.length, a.count)
  const expected = register(a, items,a.outputSize), delays = track(a)
  for (const [i, item] of items.entries()) {
    const f = record.art.frames[i]
    assert.equal(f.source, item.cell.sha256)
    assert.equal(f.ink, item.cell.ink)
    assert.equal(f.index, item.index)
    assert.equal(f.sheet, item.sheet)
    assert.deepEqual(f.registration, expected[i])
    assert.equal(f.ms, delays[i])
  }
  for (const ext of ['gif', 'webp']) {
    const clip = path.join(root, 'pack', a.key + '.' + ext)
    const sha = ext === 'gif' ? record.gifSha256 : record.sha256
    if (!fs.existsSync(clip) || digest(clip) !== sha) return null
    if (deep) {
      const stat = await inspect(fs.readFileSync(clip), a, ext)
      assert.deepEqual(stat.hashes, record.art.frames.map(f => f[ext]), a.key + ' changed frame sequence')
    }
  }
  const contact = path.join(root, 'QA', a.key + '.png')
  if (!fs.existsSync(contact) || digest(contact) !== record.proofSha256) return null
  return record
}

async function build(root, a, items, art, signature) {
  const {webp, gif, record, frames} = await render(a, items)
  const {png, motion} = await proof(webp, a)
  Object.assign(record, {art: {...art, frames}, signature, motion, proofSha256: hash(png)})
  replace(root, 'pack/' + a.key + '.webp', webp)
  replace(root, 'pack/' + a.key + '.gif', gif)
  replace(root, 'QA/' + a.key + '.png', png)
  // Per-action commit point. Consumers only read completed records.
  replace(root, 'check/' + a.key + '.json', encode(record))
  console.log(path.basename(root), a.key, a.count, 'drawings', a.ms, 'ms', motion.issues.length, 'motion flags')
  return record
}

function applyNotes(plan) {
  // The same turnaround can seed a new, independently paginated performance.
  // Never apply old cel permutations or repair inserts to new Atelier drawings.
  if (plan.format === 'ghostshell/atelier-hd24-1') return
  const notes = require('./registration.cjs')[plan.approved]
  if (!notes) return
  for (const a of plan.actions) {
    const note = notes[a.key]
    if (!note) continue
    if (note.anchor) a.anchor = note.anchor
    if (note.sequence) a.sequence = note.sequence
    if (note.contacts) a.contacts = note.contacts
    for (const spec of a.sheets) Object.assign(spec, note.sheets?.[spec.sheet])
    if (note.insert && !a.sheets.some(s=>s.sheet===note.insert.sheet)) a.sheets.splice(1,0,note.insert)
  }
}

async function run(root, mode = 'batch', keys = []) {
  assert(['batch', 'verify', 'finish', 'extract'].includes(mode), 'unknown command ' + mode)
  const plan = json(path.join(root, 'plan.json'))
  if(plan.format==='ghostshell/atelier-hd24-1'){
    const {side}=require('./delivery.cjs')
    for(const a of plan.actions){
      a.outputSize??=side
      assert.equal(a.outputSize,side,'Expected 1440 px delivery')
    }
  }
  assert(mode === 'extract' || !plan.actions.some(a=>['keyed','poised','stride'].includes(a.finish)),
    'Render a keyed idle or walk with tools/atelier/build.cjs in a fresh take.')
  applyNotes(plan)
  for (const key of keys) assert(plan.actions.some(a => a.key === key), 'unknown key ' + key)
  const specs = validate(root, plan)
  const {sources, missing, errors, tools} = extract(root, specs)
  const rejected = require('./registration.cjs')[plan.approved]?.rejected
  for (const [sheet, info] of Object.entries(sources)) {
    if (rejected?.[info.source]) {
      errors[sheet] = rejected[info.source]
      delete sources[sheet]
    }
  }
  const details = {approved: plan.approved, sources, missing, errors, tools}
  const store = (file, data) => write(path.join(root, file), encode(data))
  store('HD/QA/source.json', details)
  if (mode === 'extract') {
    assert.deepEqual(errors, {})
    return details
  }
  const records = [], waiting = [], ownership = new Map()
  const deep = mode === 'verify' || mode === 'finish'
  const actions = [...plan.actions].sort((a, b) => a.n - b.n)
  for (const a of actions) {
    try {
      const items = order(root, a, sources)
      if (!items) {
        if (mode !== 'verify') withdraw(root,a.key)
        waiting.push(a.key)
        continue
      }
      for (const {cell} of items) {
        assert(!ownership.has(cell.ink), 'reused drawing from ' + ownership.get(cell.ink))
        ownership.set(cell.ink, a.key)
      }
      const {art, signature} = identity(plan, a, sources)
      const cached = await existing(root, a, items, signature, deep)
      if (cached) {
        assert.deepEqual({...cached.art, frames: undefined}, {...art, frames: undefined})
        records.push(cached)
      } else if (mode === 'verify') {
        throw Error('missing or stale render')
      } else if (!keys.length || keys.includes(a.key)) {
        records.push(await build(root, a, items, art, signature))
      } else waiting.push(a.key)
    } catch (error) {
      errors[a.key] = error.message
      console.error(a.key, error.message)
    }
  }
  const total = records.reduce((sum, row) => sum + row.frames, 0)
  const frames = records.flatMap(row => row.art.frames)
  for (const kind of ['ink', 'webp', 'gif']) {
    assert.equal(new Set(frames.map(f => f[kind])).size, total, 'repeated ' + kind + ' across performances')
  }
  const checked = {
    slug: plan.slug, approved: plan.approved, tools, engine, actions: records.length, expected: actions.length,
    sheets: Object.keys(sources).length, expectedSheets: specs.length,
    frames: total, sourceDrawingsUsed: total, masterDistinctFrames: total, gifDistinctFrames: total,
    totalMilliseconds: records.reduce((n, r) => n + r.ms, 0),
    verifiedFiles: records.length * 2, minimumAlphaMargin: records.length ?
      Math.min(...records.flatMap(r => [r.margin, r.gifMargin])) : null,
    review: records.filter(r => r.motion.issues.length).map(r => r.key),
    waiting, missing, errors,
    complete: !missing.length && !Object.keys(errors).length && records.length === actions.length
  }
  if (mode === 'verify') {
    assert.equal(hash(encode(json(path.join(root, 'audit.json')))), hash(encode(records)), 'inconsistent aggregate report')
  } else {
    store('audit.json', records)
    write(path.join(root, 'QA/index.html'), gallery(records))
  }
  store('HD/QA/checked.json', checked)
  store('QA/verified.json', checked)
  console.log(plan.name, records.length + '/' + actions.length, 'actions,', total, 'drawings,',
    missing.length, 'unavailable sheets,', Object.keys(errors).length, 'errors')
  if (Object.keys(errors).length) throw Error(JSON.stringify(errors))
  if (mode === 'finish') {
    assert(checked.complete, 'incomplete production, see HD/QA/checked.json')
    assert.equal(checked.actions, 114, 'expected full General set')
  }
  return checked
}

if (require.main === module) {
  const [id, mode = 'batch', ...keys] = process.argv.slice(2)
  assert(id && identifier.test(id), 'usage: node loom.cjs <id|all> [batch|extract|verify|finish] [keys...]')
  const ids = id === 'all' ? ['brio','ignis','mote','olo'] : [id]
  async function series() {
    for (const name of ids) {
      try {
        await run(path.resolve(__dirname,'../../../output/HD24',name),mode,keys)
      } catch (error) {
        console.error(name,error.stack)
        process.exitCode = 1
      }
    }
  }
  series()
}
module.exports = {run, validate, extract, order, applyNotes}
