'use strict';

// Local-only ShellLoom starter pipeline. Inputs are drawings, never scripts or manifests.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {Worker, isMainThread, workerData, parentPort} = require('node:worker_threads');
const plan = require('./renderer/js/shell_loom_plan');
const {finishCels, cleanChroma, colorNoise, encodeGif} = require('./shell_finish');
const root = path.join(__dirname, '..', '..', 'packs');
const side = plan.side;
const keys = Object.keys(plan.actions);
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function identity(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!plan.validName(name)) {
    throw Error('Use a name of up to 48 characters with letters, numbers, spaces, dots, dashes or underscores.');
  }
  const base = name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 48);
  return { name, slug: 'loom_' + (base || hash(name).slice(0, 12)) };
}

function readSource(folder, action) {
  if (!keys.includes(action)) throw Error('Unknown motion.');
  for (const ext of ['gif', 'png']) {
    const file = path.join(folder, action + '.' + ext);
    if (!fs.existsSync(file)) continue;
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > plan.limit) throw Error('Choose a file under 24 MB for ' + action + '.');
    return fs.readFileSync(file);
  }
  throw Error('Add ' + action + '.png or ' + action + '.gif to the source folder.');
}

// Round cumulative exposures so 24 Hz timing survives the GIF clock.
function delays(holds) {
  let ticks = 0, last = 0;
  return holds.map(hold => {
    const end = Math.round((ticks += hold) * 100 / 24) * 10;
    const ms = end - last;
    last = end;
    return ms;
  });
}

function bounds(rgba, width, height, index, green) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      if (green) {
        const excess = rgba[p + 1] - Math.max(rgba[p], rgba[p + 2]);
        if (excess > 35) {
          rgba[p + 3] *= Math.max(0, 1 - (excess - 35) / 125);
          rgba[p + 1] -= excess;
        }
      }
      if (rgba[p + 3] < 42) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw Error('Drawing ' + (index + 1) + ' is empty. Check the sheet layout.');
  if (left === 0 || top === 0 || right === width - 1 || bottom === height - 1) {
    throw Error('Leave a clear margin around drawing ' + (index + 1) + '. Use transparency or a solid green background.');
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

async function registerCell(sharp, pixels, width, height, action, i, green) {
  const box = bounds(pixels, width, height, i, green);
  const idle = action === 'idle', run = action === 'run';
  // Anchor the soles for standing and the hips for travelling poses.
  const first = Math.floor(box.height * (idle ? .91 : .41));
  const end = Math.ceil(box.height * (idle ? 1 : .55));
  let lo = box.width, hi = -1;
  for (let y = first; y < end; y++) {
    for (let x = 0; x < box.width; x++) {
      if (pixels[((y + box.top) * width + x + box.left) * 4 + 3] > 42) {
        lo = Math.min(lo, x); hi = Math.max(hi, x);
      }
    }
  }
  const pivot = hi < lo ? box.width / 2 : (lo + hi + 1) / 2;
  const phase = i % 6;
  const heightRatio = idle ? .886 : run ? [.744,.761,.718,.744,.73,.761][phase] : [.868,.845,.868,.886,.891,.879][phase];
  const foot = run ? [.892,.944,.944,.944,.89,.878][phase] : .945;
  const scale = Math.min(side * .955 / box.width, side * heightRatio / box.height);
  const w = Math.max(1, Math.round(box.width * scale)), h = Math.max(1, Math.round(box.height * scale));
  const x = Math.max(3, Math.min(side - w - 3, Math.round(side / 2 - pivot * scale)));
  const y = Math.round(foot * side) - h;
  const image = sharp(pixels, {raw:{width, height, channels:4}}).extract(box)
    .resize(w, h, {fit:'fill'}).extend({left:x, right:side-x-w, top:y, bottom:side-y-h, background:'#00000000'});
  const frame = await image.raw().toBuffer();
  // Movement art is drawn facing right. GhostShell mirrors left-facing masters at runtime.
  return idle ? frame : sharp(frame, {raw:{width:side,height:side,channels:4}}).flop().raw().toBuffer();
}

async function render(action, bytes) {
  if (!keys.includes(action)) throw Error('Unknown motion.');
  if (!bytes?.length || bytes.length > plan.limit) throw Error('Choose a PNG sheet or a GIF under 24 MB.');
  const signature = bytes.subarray(0, 8).toString('hex');
  if (signature !== '89504e470d0a1a0a' && !/^47494638(37|39)61/.test(signature)) {
    throw Error('Unsupported image. Choose a PNG sheet or an animated GIF.');
  }
  // Run the per-pixel finish off Electron's event loop. Send the compressed
  // sheet once, keeping the much larger RGBA stack inside the worker.
  if (isMainThread && signature === '89504e470d0a1a0a') {
    return new Promise((resolve, reject) => {
      const worker = new Worker(__filename, {workerData:{action, bytes}});
      worker.once('error', reject);
      worker.once('message', result => resolve({...result, gif:Buffer.from(result.gif)}));
      worker.once('exit', () => reject(Error('Sheet rendering stopped before the preview was ready.')));
    });
  }
  const sharp = require('sharp');
  const isSheet=signature==='89504e470d0a1a0a';
  // A native six-by-two sheet has 24,883,200 pixels. Probe GIFs one
  // page at a time so a valid 1440 px walk can be reimported unchanged.
  const input = sharp(bytes, {limitInputPixels:isSheet?32_000_000:2048*2048,animated:false});
  const meta = await input.metadata();
  if (meta.format === 'gif') {
    if (!(meta.pages >= 2 && meta.pages <= 240) || meta.width > 2048 || meta.height > 2048) {
      throw Error('Choose a looping GIF with 2 to 240 frames, up to 2048 px per side.');
    }
    // Decode every frame before accepting an already approved export.
    for(let page=0;page<meta.pages;page+=8){
      await sharp(bytes,{page,pages:Math.min(8,meta.pages-page),limitInputPixels:8*2048*2048}).raw().toBuffer();
    }
    return {gif:bytes, frames:meta.pages};
  }
  if (meta.format !== 'png' || meta.pages > 1) throw Error('Choose a PNG sheet or an animated GIF.');
  const {columns, holds} = plan.actions[action];
  const {data, info} = await input.toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width, height} = info;
  if (width < columns * 8 || height < 16) throw Error('This sheet is too small for the drawing grid.');
  const green = data[3] > 200 && data[1] > Math.max(data[0], data[2]) + 100;
  const frames = [];
  for (let i = 0; i < holds.length; i++) {
    const col = i % columns, row = Math.floor(i / columns);
    const x = Math.round(width * col / columns), y = Math.round(height * row / 2);
    const w = Math.round(width * (col + 1) / columns) - x, h = Math.round(height * (row + 1) / 2) - y;
    const cell = Buffer.alloc(w*h*4);
    for (let j = 0; j < h; j++) {
      const offset = ((y+j)*width + x)*4;
      data.copy(cell, j*w*4, offset, offset + w*4);
    }
    frames.push(await registerCell(sharp, cell, w, h, action, i, green));
  }
  const result = finishCels({key:action, anchor:'feet', count:frames.length}, frames, side);
  if (action === 'idle') {
    const clean = cleanChroma(result.frames);
    const noise = colorNoise(result.frames, clean.frames);
    const applied = noise.samples > 0 && noise.after < noise.before;
    if (applied) result.frames = clean.frames;
    result.post.chroma = {...noise, applied, radius:clean.radius, corrected:applied ? clean.corrected : 0};
  }
  const gif = encodeGif(result.frames, side, delays(holds), false);
  return {gif, frames:frames.length, post:result.post};
}

function install(value, clips, packs = root) {
  const {name, slug} = identity(value);
  const target = path.join(packs, 'local_imported', slug);
  if (['installed', 'local_imported'].some(dir => fs.existsSync(path.join(packs, dir, slug)))) {
    throw Error('That shell already exists. Pick another name.');
  }
  const manifest = {
    schema_version:1, pack:'shellloom', name, slug, license:'Custom / Local BYO',
    category:'BYO Pack', generation:{animation_pipeline:'ShellLoom'}, sprites:{}, checksums:{}
  };
  const files = {};
  for (const key of keys) {
    const file = key + '.gif';
    if (!Buffer.isBuffer(clips[key]?.gif)) throw Error('Review the ' + key + ' animation first.');
    files[file] = clips[key].gif;
    manifest.sprites[key] = file;
    manifest.checksums[file] = hash(files[file]);
  }
  fs.mkdirSync(path.dirname(target), {recursive:true});
  if (fs.lstatSync(path.dirname(target)).isSymbolicLink()) throw Error('Choose a local packs folder.');
  const stage = fs.mkdtempSync(path.join(packs, '.loom-'));
  try {
    for (const [file, data] of Object.entries(files)) fs.writeFileSync(path.join(stage, file), data);
    fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    fs.renameSync(stage, target);
  } catch (error) {
    fs.rmSync(stage, {recursive:true, force:true});
    throw error;
  }
  return {name, slug, target};
}

function installed(slug, packs = root) {
  if (!/^loom_[a-z0-9_]{1,48}$/.test(slug)) throw Error('Use the shell ID printed by create.');
  const dir = path.join(packs, 'local_imported', slug);
  const {readPackManifest, readPackClips} = require('./pack_clips');
  const manifest = readPackManifest(dir);
  const clips = readPackClips(dir, manifest);
  if (manifest.pack !== 'shellloom' || manifest.slug !== slug || identity(manifest.name).slug !== slug ||
      !keys.every(key => clips?.[key] === key + '.gif')) throw Error('No complete ShellLoom shell found for ' + slug + '.');
  return {name:manifest.name, slug, target:dir};
}

module.exports = {plan, keys, readSource, render, install, installed, identity, delays};

if (!isMainThread && require.main === module) {
  render(workerData.action, Buffer.from(workerData.bytes)).then(result => parentPort.postMessage(result));
}
