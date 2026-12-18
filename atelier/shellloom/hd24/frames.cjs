'use strict'
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const sharp = require('sharp')
sharp.cache(false)
sharp.concurrency(2)

const hash = buffer => crypto.createHash('sha256').update(buffer).digest('hex')
const digest = path => hash(fs.readFileSync(path))
const side = 512, stride = side * side * 4
const raw = {width: side, height: side, channels: 4}
const clear = {r: 0, g: 0, b: 0, alpha: 0}
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

function track({count, ms}, unit = 1) {
  assert(Number.isInteger(count) && count >= 2 && count <= 384, 'invalid pose count')
  assert(Number.isInteger(ms) && ms > 0 && ms <= Math.round(count * 1000 / 24), 'below 24 drawn fps')
  const total = Math.round(ms / unit)
  const ticks = i => Math.round(i * total / count)
  const durations = Array.from({length: count}, (_, i) => unit * (ticks(i + 1) - ticks(i)))
  assert(Math.min(...durations) >= 20, 'frame delay below supported desktop minimum')
  return durations
}

// Stable scale across each page. A page's median ink area estimates apparent
// body size across changing canvas resolutions. A measured scale overrides it.
function register(action, items, outputSide=side) {
  const anchor = action.anchor || 'ground'
  const fit = new Map()
  for (const {cell, sheet} of items) {
    if (!fit.has(sheet)) fit.set(sheet, [])
    fit.get(sheet).push(Math.sqrt(cell.area))
  }
  const size = new Map([...fit].map(([sheet, values]) => [sheet, median(values)]))
  const reference = median([...size.values()])
  const spots = items.map(({cell, index, sheet, page, params}, i) => {
    const [x, y, w, h] = cell.box
    let ax = cell.mass[0], ay = cell.floor, destX = 256, destY = 478
    switch (anchor) {
      case 'ground': break
      case 'wheels':
        // Small sparks belong to the cel but should not shrink the whole
        // performance. The bottom of the wheel glow sets a common baseline.
        ay = h
        ax = cell.contact
        break
      case 'feet':
        ax = cell.contact
        break
      case 'center':
        ax = w / 2
        ay = h / 2
        destY = 256
        break
      case 'float': case 'hover': {
        // Keep the drawn bob relative to the sheet's row baseline.
        const row = Math.floor(index / page.cols)
        ay = (row + .5) * page.size[1] / page.rows - y
        destY = 256
        break
      }
      case 'grid':
        ax = (index % page.cols + .5) * page.size[0] / page.cols - x
        ay = (Math.floor(index / page.cols) + .5) * page.size[1] / page.rows - y
        destY = 256
        break
      case 'top': case 'ceiling':
        ay = cell.top
        destY = 34
        break
      case 'wall':
        ax = w
        destX = 456
        break
      default: throw Error('Unknown contact point ' + anchor)
    }
    if (action.contacts?.[i]) [ax, ay] = action.contacts[i]
    const [dx, dy] = action.offsets?.[i] || [0, 0]
    destX += dx + (params.dx || 0)
    destY += dy + (params.dy || 0)
    const scale = params.scale ?? reference / size.get(sheet)
    assert([ax, ay, destX, destY, scale].every(Number.isFinite) && scale > 0)
    return {ax, ay, destX, destY, w, h, scale}
  })
  // Solve for the largest common camera that leaves a full matte border.
  let zoom = Infinity
  for (const {ax, ay, destX, destY, w, h, scale} of spots) {
    for (const [available, distance] of [[destX, ax], [destY, ay], [512-destX, w-ax], [512-destY, h-ay]]) {
      assert(available > 16, 'contact outside canvas')
      if (distance > 0) zoom = Math.min(zoom, (available - 18) / (distance * scale))
    }
    zoom = Math.min(zoom, 446 / (scale * h), 466 / (scale * w))
  }
  if (action.zoom !== undefined) {
    assert(action.zoom > 0 && action.zoom <= 1)
    zoom *= action.zoom
  }
  return spots.map(({ax, ay, destX, destY, w, h, scale}) => {
    const ratio=outputSide/side
    const k = zoom * scale * ratio
    const width = Math.round(w * k), height = Math.round(h * k)
    const left = Math.round(destX*ratio - ax * k), top = Math.round(destY*ratio - ay * k)
    const right = outputSide - width - left, bottom = outputSide - height - top
    assert(Math.min(left, top, right, bottom) >= 16*ratio, 'cropped registration')
    return {width, height, left: action.flip ? right : left, top, right: action.flip ? left : right,
      bottom, scale: Number(k.toFixed(6))}
  })
}

function assessFrame(rgba, side) {
  let x0 = side, x1 = -1, y0 = side, y1 = -1, area = 0
  for (let y = 0, i = 3; y < side; y++) {
    for (let x = 0; x < side; x++, i += 4) {
      if (rgba[i] === 0) {
        rgba[i-3] = rgba[i-2] = rgba[i-1] = 0
        continue
      }
      if (rgba[i] < 128) continue
      area++
      if (x < x0) x0 = x
      if (y < y0) y0 = y
      if (x > x1) x1 = x
      if (y > y1) y1 = y
    }
  }
  const margin = Math.min(x0, y0, side - 1 - x1, side - 1 - y1)
  return {margin, area, ink: hash(rgba)}
}

async function inspect(bytes, action, ext) {
  const gif = ext === 'gif'
  const side = action.outputSize || (gif ? 256 : 512)
  assert(!action.outputSize || action.outputSize===1440)
  const src = sharp(bytes, {animated:true,limitInputPixels:side*side*action.count})
  const meta = await src.metadata()
  const key = action.key + '.' + ext
  assert.equal(meta.format, ext, key)
  assert.equal(meta.pages, action.count, key + ' frame count')
  assert.equal(meta.width, side, key)
  assert.equal(meta.pageHeight, side, key)
  assert(meta.hasAlpha, key + ' missing transparency')
  assert.deepEqual(meta.delay, track(action, gif ? 10 : 1), key + ' timing')
  assert.equal(meta.loop, Number(!!action.once), key + ' playback mode')
  const stride = side * side * 4
  const frames = []
  // Bound the decoded working set even for the longest full-action clips.
  const batch=Math.floor(128*1024*1024/stride)
  for(let page=0;page<action.count;page+=batch){
    const pages=Math.min(batch,action.count-page)
    const stack=await sharp(bytes,{page,pages}).ensureAlpha().raw().toBuffer()
    assert.equal(stack.length,stride*pages,key)
    for(let i=0;i<pages;i++){
      const sample=assessFrame(stack.subarray(i*stride,(i+1)*stride),side)
      const why=key+' frame '+(page+i+1)
      assert(sample.margin>=Math.floor(side*(gif?5/256:12/512)),why+' alpha touches margin')
      assert(sample.area>.012*side*side&&sample.area<.86*side*side,why+' invalid silhouette')
      frames.push(sample)
    }
  }
  const distinct = new Set(frames.map(row => row.ink)).size
  assert.equal(distinct, action.count, key + ' repeated decoded frames')
  return {distinct, minArea: Math.min(...frames.map(row => row.area)), margin: Math.min(...frames.map(row => row.margin)),
    sha256: hash(bytes), hashes: frames.map(row => row.ink), ms: meta.delay.reduce((a, b) => a + b, 0)}
}

async function render(action, items) {
  const delay = track(action)
  const loop = Number(!!action.once)
  assert.equal(items.length, action.count)
  const registrations = register(action, items,action.outputSize)
  const frames = []
  async function draw(i){
    const {sheet,index,cell,file}=items[i]
    const placement = registrations[i]
    const {width, height, left, top, right, bottom} = placement
    const source = fs.readFileSync(file)
    assert.equal(hash(source), cell.sha256, 'changed cel ' + file)
    const image = sharp(source).resize(width, height, {fit: 'fill'})
    if (action.flip) image.flop()
    const data = await image.extend({left, top, right, bottom, background: clear}).ensureAlpha().raw().toBuffer()
    assert.equal(data.length, 4*(action.outputSize||side)**2)
    frames[i]={sheet, index, source: cell.sha256, ink: cell.ink, ms: delay[i], registration: placement}
    return data
  }
  let webp,gif,master,fallback
  if(action.outputSize){
    ;({webp,gif,master,fallback}=await require('./delivery.cjs').encode(action,draw))
  }else{
    const atlas=Buffer.allocUnsafe(stride*action.count)
    for(let i=0;i<action.count;i++)(await draw(i)).copy(atlas,i*stride)
    const pages = {...raw, height: 512 * action.count, pageHeight: 512}
    webp = await sharp(atlas, {raw: pages}).webp({delay, loop, quality: 90, alphaQuality: 98,
      effort: 2, keepDuplicateFrames: true}).toBuffer()
    gif = await sharp(webp, {animated: true}).resize(256).gif({delay: track(action, 10), loop,
      colours: 128, effort: 1, keepDuplicateFrames: true, dither: .18}).toBuffer()
    master = await inspect(webp, action, 'webp')
    fallback = await inspect(gif, action, 'gif')
  }
  for (const [i, f] of frames.entries()) {
    f.webp = master.hashes[i]
    f.gif = fallback.hashes[i]
  }
  const record = {order: action.n, key: action.key, frames: action.count, ms: master.ms, gifMs: fallback.ms,
    sha256: master.sha256, gifSha256: fallback.sha256, once: !!action.once, distinct: master.distinct,
    gifDistinct: fallback.distinct, margin: master.margin, gifMargin: fallback.margin, minArea: master.minArea,
    fps: Number((1000 * action.count / action.ms).toFixed(4)),outputSize:action.outputSize}
  return {webp, gif, record, frames}
}

module.exports = {digest, hash, register, track, inspect, render}
