'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const sharp = require('sharp');
const { installMascotVectors } = require('../mascot_vectors');

const desktop = path.resolve(__dirname, '..');
const sprites = path.resolve(desktop, '../../assets/characters');
const vectors = path.join(desktop, 'renderer/assets/mascots');
const index = require(path.join(vectors, 'index.json'));
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const url = file => pathToFileURL(file).href;

function getRoute(root) {
  let handler;
  installMascotVectors({ onBeforeRequest(filter, callback) {
    assert.equal(filter.urls.length, 2);
    handler = callback;
  } }, root);
  assert(handler);
  return (url, resourceType = 'image') => new Promise(resolve => handler({ url, resourceType }, resolve));
}

async function checkTimeline(file, svg, entry) {
  const { delay } = await sharp(file, { animated: true }).metadata();
  assert.deepEqual(entry.delay, delay, file);
  const duration = delay.reduce((a, b) => a + b);
  const times = svg.match(/keyTimes="([^"]+)"/)[1].split(';').map(Number);
  assert.equal(times.length, delay.length);
  assert(svg.includes('calcMode="discrete" dur="' + duration + 'ms"'));
  let elapsed = 0;
  for (const [i, ms] of delay.entries()) {
    assert.equal(Math.round(times[i] * duration), elapsed);
    elapsed += ms;
  }
}

async function main() {
  const route = getRoute(desktop);
  for (const [script, sha] of Object.entries(index.tools)) {
    assert.equal(digest(path.join(desktop, 'scripts', script)), sha, 'Rebuild mascot vectors');
  }
  for (const slug of ['ghostshell', 'ghostshell_ghost']) {
    const dir = path.join(sprites, slug);
    const strips = fs.readdirSync(path.join(dir, 'sheets')).filter(n => n.endsWith('_strip.png'));
    const gifs = fs.readdirSync(dir).filter(n => n.endsWith('.gif'));
    assert.equal(strips.length, 41);
    assert.equal(gifs.length, 16);
    for (const name of strips) assert.equal(index.files[slug + '/sheets/' + name].frames, 24);
    for (const name of gifs) assert(index.files[slug + '/' + name].delay);
    for (let i = 1; i <= 46; i++) assert.equal(index.files[slug + '/shime' + i + '.png'].frames, 1);
  }
  for (const [name, entry] of Object.entries(index.files)) {
    const file = path.join(sprites, name);
    const target = path.join(vectors, entry.svg);
    assert.equal(digest(file), entry.source, name);
    assert.equal(digest(target), entry.sha256, entry.svg);
    assert.deepEqual(await route(url(file) + '?v=1'), { redirectURL: url(target) });
    const svg = fs.readFileSync(target, 'utf8');
    assert.doesNotMatch(svg, /<image|<script|data:|href="(?!#)/i);
    const cells = [...svg.matchAll(/<use xlink:href="#f(\d+)" x="(\d+)"/g)];
    assert.equal(cells.length, entry.frames);
    assert.equal(new Set(cells.map(m => m[1])).size, entry.distinct);
    const width = 512 * (entry.delay ? 1 : entry.frames);
    assert(svg.includes('width="' + width + '" height="512"'));
    if (name.endsWith('.gif')) await checkTimeline(file, svg, entry);
    else assert(!svg.includes('<animate'));
    if (/shime4[345]\.png$/.test(name)) assert(svg.includes('fill-opacity='));
  }
  const idle = url(path.join(sprites, 'ghostshell/idle.gif'));
  assert.deepEqual(await route(idle, 'xhr'), {});
  assert.deepEqual(await route(idle.replace('assets/', 'other/')), {});
  assert.deepEqual(await route(idle.replace('idle.gif', 'other.png')), {});
  // Simulate a user replacing an original, then a damaged sidecar. Neither
  // should shadow the requested image. Use fresh per-session caches.
  const read = fs.promises.readFile;
  try {
    for (const changed of ['idle.gif', 'idle_loop.svg']) {
      fs.promises.readFile = async file => file.endsWith(changed) ? Buffer.from('changed') : read(file);
      assert.deepEqual(await getRoute(desktop)(idle), {});
    }
  } finally {
    fs.promises.readFile = read;
  }
  console.log('Verified mascot art, coverage, animation clocks and raster fallback.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
