'use strict';

// Produce actual frames for both players. The original archive has already
// passed its digest check. All writes go to staging, never a live installation.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {check} = require('../../shared/shelldex/downloads');
const maxFrames = 256;
const maxPixels = 1440 * 1440 * maxFrames;
const maxPack = 8 * 1024 ** 3;
const clip = /^[a-z0-9][a-z0-9_-]{0,159}\.(?:gif|webp)$/;
const formats = ['webp', 'gif'];

async function digest(file) {
  const hash = createHash('sha256');
  for await (const data of fs.createReadStream(file)) hash.update(data);
  return hash.digest('hex');
}

// libvips can cache open file handles after metadata() and toFile(). On
// Windows those handles prevent both the staging rename and cleanup. Decode
// from owned bytes and close the input before handing it to the image cache.
async function decoder(file) {
  const sharp = require('sharp');
  const options = {animated:true, limitInputPixels:maxPixels};
  if (process.platform !== 'win32') return sharp(file, options);
  const {maxClipBytes} = require('../../atelier/shellloom/gates');
  const input = await fs.promises.open(file, 'r');
  try {
    if ((await input.stat()).size > maxClipBytes) throw Error('Clip exceeds the ShellLoom size limit.');
    return sharp(await input.readFile(), options);
  } finally {
    await input.close();
  }
}

async function inspect(file) {
  const m = await (await decoder(file)).metadata();
  const count = m.pages || 1;
  const height = m.pageHeight || m.height;
  if (!['gif','webp','png'].includes(m.format) || count > maxFrames ||
      m.width * m.height > maxPixels || !height || !m.width) throw Error('Unsupported shell clip.');
  return {file, width:m.width, height, format:m.format, count, delay:m.delay, loop:m.loop};
}

function square(frame, height) {
  return frame && frame.width === height && frame.height === height;
}

async function encode(source, timing, file, format, height) {
  const options = {keepDuplicateFrames:true, effort:1};
  if (timing.count > 1) {
    options.loop = timing.loop ?? 0;
    options.delay = timing.delay;
  }
  const image = (await decoder(source.file))
    .resize(height, height, {fit:'contain', background:'#00000000'});
  if (format === 'webp') await image.webp({...options, quality:94, alphaQuality:100}).toFile(file);
  else await image.gif({...options, dither:0}).toFile(file);
  const result = await inspect(file);
  if (!square(result, height) || result.format !== format || result.count !== timing.count ||
      (timing.count > 1 && (result.loop !== timing.loop ||
        result.delay?.length !== timing.delay?.length || timing.delay.some((ms,i) =>
          Math.abs(ms - result.delay[i]) > (format === 'gif' && timing.format !== 'gif' ? 5 : 0))))) {
    throw Error('Frame or timing mismatch in ' + path.basename(file));
  }
}

async function prepare(source, target, height, {published = false, progress} = {}) {
  check(height);
  const names = (await fs.promises.readdir(source, {withFileTypes:true}))
    .filter(f => f.isFile() && clip.test(f.name)).map(f => f.name);
  const stems = new Set(names.map(name => name.split('.')[0]));
  if (!stems.size || stems.size > 2048) throw Error('No supported shell action set.');
  let total = 0, upscaled = false, converted = false, done = 0, frames = 0;
  const checksums = {};
  for (const key of stems) {
    const originals = {};
    for (const ext of formats) {
      const name = key + '.' + ext;
      if (names.includes(name)) originals[ext] = await inspect(path.join(source,name));
    }
    const best = originals.webp || originals.gif;
    frames += best.count;
    if (frames > 32768) throw Error('Too many shell frames.');
    for (const ext of formats) {
      const old = originals[ext], timing = old || best;
      const name = key + '.' + ext;
      const file = path.join(target, name);
      if (square(old, height) && old.format === ext) {
        await fs.promises.copyFile(old.file, file, fs.constants.COPYFILE_EXCL);
      } else {
        if (published) throw Error('Published resolution does not match ' + name);
        // Older packs often have a half-size GIF. Prefer the higher quality
        // WebP for its pixels, while retaining the GIF's original clock.
        const input = best.count === timing.count && best.height >= timing.height ? best : timing;
        if (Math.max(input.height, input.width) < height) upscaled = true;
        await encode(input, timing, file, ext, height);
        converted = true;
      }
      total += (await fs.promises.stat(file)).size;
      if (total > maxPack) throw Error('Prepared pack exceeds 8 GiB. Choose a smaller resolution.');
      checksums[name] = await digest(file);
    }
    progress?.(++done, stems.size);
  }
  return {checksums, resolution:{height, width:height, upscaled, converted, actions:stems.size, sizeBytes:total}};
}

// Only called for a freshly extracted pack. Retain unrelated assets, aliases,
// actions, animation durations and edition metadata from the verified source.
async function prepareInstall(dir, height, options) {
  const manifestFile = path.join(dir, 'manifest.json');
  const manifest = JSON.parse(await fs.promises.readFile(manifestFile, 'utf8'));
  const work = await fs.promises.mkdtemp(path.join(path.dirname(dir), 'sized-'));
  const {checksums, resolution} = await prepare(dir, work, height, options);
  for (const name of Object.keys(checksums)) await fs.promises.rename(path.join(work,name), path.join(dir,name));
  manifest.checksums = {...manifest.checksums, ...checksums};
  manifest.resolution = resolution;
  await fs.promises.writeFile(manifestFile, JSON.stringify(manifest,null,2) + '\n');
  return resolution;
}

// Included, personal and already installed shells have no download step.
// Offer both formats in a new folder without changing the user's active pack.
async function saveCopy(dir, parent, slug, height, progress) {
  check(height);
  if (!/^[a-z0-9][a-z0-9_]{0,79}$/.test(slug)) throw Error('Invalid shell name.');
  const dest = path.join(parent, slug + '-' + height + 'p');
  if (fs.existsSync(dest)) throw Error('This folder already exists. Choose a different location.');
  const work = await fs.promises.mkdtemp(path.join(parent, '.shelldex-'));
  try {
    const result = await prepare(dir, work, height, {progress});
    const m = require('./pack_clips').readPackManifest(dir);
    // A private transition stays private when exporting a new resolution.
    const hidden = new Set();
    for (const bridge of Array.isArray(m.motion?.bridges) ? m.motion.bridges : []) {
      hidden.add(bridge?.file);
      for (const phase of Array.isArray(bridge?.phases) ? bridge.phases : []) hidden.add(phase?.file);
    }
    const sprites = Object.fromEntries(Object.keys(result.checksums)
      .filter(f => f.endsWith('.gif') && !hidden.has(f)).map(f => [f.slice(0,-4),f]));
    const manifest = {schema_version:1, slug, name:m.name || slug, author:m.author, license:m.license,
      generation:m.generation, sprites:{...sprites,...m.sprites}, motion:m.motion, ...result};
    await fs.promises.writeFile(path.join(work,'manifest.json'), JSON.stringify(manifest,null,2) + '\n');
    if (fs.existsSync(dest)) throw Error('Destination already exists.');
    await fs.promises.rename(work,dest);
    return result.resolution;
  } finally {
    await fs.promises.rm(work,{force:true,recursive:true,maxRetries:3});
  }
}

module.exports = {prepareInstall, saveCopy};
