'use strict';
// Run from desktop_electron with node scripts/build_mascot_vectors.cjs.
// Keep the classic animation chart, including repeated exposures. Only
// the two bundled flat-color mascots match this vectorization palette.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const sharp = require('sharp');
const {trace} = require('./trace_mascot.cjs');
const source = path.resolve(__dirname, '../../assets/characters');
const target = path.resolve(__dirname, '../renderer/assets/mascots');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const scripts = ['trace_mascot.cjs','build_mascot_vectors.cjs'];
const manifest = {
  license: 'CC-BY-4.0', author: 'Set0ri', source: 'assets/characters',
  tools: Object.fromEntries(scripts.map(f=>[f,hash(fs.readFileSync(path.join(__dirname,f)))])),
  files: {}
};

const cells = new Map();
function cel(pixels, size) {
  const key = hash(pixels);
  if (!cells.has(key)) cells.set(key, trace(pixels, size));
  return key;
}

async function readCels(file, count) {
  const {data, info} = await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const size = info.height;
  assert([128,256].includes(size) && info.width === size*count && info.channels === 4, file);
  const frames = Array.from({length:count}, (_,i)=>{
    const bytes = Buffer.alloc(size*size*4);
    for (let y=0; y<size; y++) {
      const start = (y*count+i)*size*4;
      data.copy(bytes, y*size*4, start, start+size*4);
    }
    return cel(bytes,size);
  });
  return {frames, size};
}

// Strips keep the desktop player's clock. A single-image consumer gets the
// corresponding discrete GIF timeline, without interpolating different poses.
function svg({frames, size}, delay) {
  const distinct = [...new Set(frames)];
  const width = delay ? 1 : frames.length;
  const lines = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+512*width+'" height="512" viewBox="0 0 '+size*width+' '+size+'">',
    '<!-- GhostShell | Set0ri | CC BY 4.0 -->', '<defs>'
  ];
  for (const [i,key] of distinct.entries()) {
    const {edge, fills, backdrop} = cells.get(key);
    lines.push('<clipPath id="a'+i+'"><path clip-rule="evenodd" d="'+edge+'"/></clipPath>',
      '<g id="f'+i+'">'+backdrop+'<g clip-path="url(#a'+i+')" fill-rule="evenodd">'+fills+'</g></g>');
  }
  lines.push('</defs>');
  const exposures = frames.map((key,i)=>'<use xlink:href="#f'+distinct.indexOf(key)+'" x="'+i*size+'"/>');
  lines.push(...exposures);
  if (delay) {
    const duration = delay.reduce((s,d)=>s+d,0);
    let elapsed = 0;
    const times = delay.map(d=>{
      const time = elapsed/duration;
      elapsed += d;
      return +time.toFixed(8);
    });
    const views = frames.map((_,i)=>[i*size,0,size,size].join(' '));
    lines.push('<animate attributeName="viewBox" calcMode="discrete" dur="'+duration+'ms" repeatCount="indefinite" keyTimes="'+times.join(';')+'" values="'+views.join(';')+'"/>');
  }
  return lines.join('\n')+'\n</svg>\n';
}

const saved = new Map();
function emit(name, clip, delay) {
  const bytes = svg(clip,delay);
  const digest = hash(bytes);
  if (!saved.has(digest)) {
    const output = name.replace(/\.gif$/, '_loop.svg').replace(/\.png$/, '.svg');
    const dest = path.join(target,output);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,bytes);
    saved.set(digest,output);
  }
  manifest.files[name] = {
    source: hash(fs.readFileSync(path.join(source,name))),
    svg: saved.get(digest), sha256:digest,
    frames:clip.frames.length, distinct:new Set(clip.frames).size,
    ...(delay ? {delay} : {})
  };
}

async function build(id) {
  const dir = path.join(source,id);
  const strips = new Map();
  for (const file of fs.readdirSync(path.join(dir,'sheets')).sort()) {
    if (!file.endsWith('_strip.png')) continue;
    const clip = await readCels(path.join(dir,'sheets',file),24);
    const action = file.slice(0,-'_strip.png'.length);
    strips.set(action,clip);
    emit(id+'/sheets/'+file,clip);
  }
  for (const file of fs.readdirSync(dir).sort()) {
    const src = path.join(dir,file);
    if (file.endsWith('.gif')) {
      const {loop, delay, width, pageHeight} = await sharp(src,{animated:true}).metadata();
      const {frames, size} = strips.get(file.slice(0,-4));
      assert.equal(loop,0);
      assert.equal(width,size);
      assert.equal(pageHeight,size);
      const tick = delay.reduce((sum,ms)=>sum+ms,0) / frames.length;
      let at = 0;
      const exposed = delay.map(ms=>{
        const frame = frames[at];
        assert(Number.isInteger(ms/tick) && ms>0);
        // GIF encoders combine repeated, identical exposures.
        for (let k=0; k<ms/tick; k++) assert.equal(frames[at++],frame,file);
        return frame;
      });
      assert.equal(at,frames.length);
      emit(id+'/'+file,{frames:exposed,size},delay);
    } else if (file.endsWith('.png') && !file.endsWith('sheet.png') && !file.endsWith('_1k.png')) {
      emit(id+'/'+file,await readCels(src,1));
    }
  }
  console.log(id,strips.size,'actions');
}

(async()=>{
  for (const id of ['ghostshell','ghostshell_ghost']) await build(id);
  fs.writeFileSync(path.join(target,'index.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(Object.keys(manifest.files).length, 'inputs,', saved.size, 'unique SVGs,',cells.size,'unique cels');
})().catch(err=>{console.error(err);process.exitCode=1;});
