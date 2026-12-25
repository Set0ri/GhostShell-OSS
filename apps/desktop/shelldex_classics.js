'use strict';

// The six optional classics predate ZIP packs. Their immutable source files
// are in this repository. Only shipped provenance can select paths or hashes.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {prepareInstall} = require('./shell_resolution');
const revision = '70e3465033811d0cdba0c047ec46b635445a73ad';
const raw = 'https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/' + revision + '/assets/';
const catalog = require('../../shared/shelldex/registry.json');
const inventory = require('../../assets/PROVENANCE.json').assets;
const optional = new Set(['antigravity','cyber_ta','cyra','ignis','starlight_witch','viper']);
const classics = new Map();
for (const {slug, id, name, status} of catalog.included) {
  if (!optional.has(slug)) continue;
  const prefix = 'characters/' + slug + '/';
  const files = Object.keys(inventory).filter(file => file.startsWith(prefix) &&
    /^[a-z0-9_]+\.gif$/.test(file.slice(prefix.length)));
  const actions = files.map(file => path.basename(file, '.gif'));
  const sizeBytes = files.reduce((sum, file) => sum + inventory[file].size_bytes, 0);
  const row = {slug, id, name, status, sizeBytes, actions, category:'Classic',
    author:'Set0ri', license:'CC-BY-4.0', classicRef:revision};
  classics.set(slug, {row, files});
}

async function installClassic(slug, root, height, progress, request = fetch) {
  const item = classics.get(slug);
  if (!item || !['idle','walk','run'].every(action => item.row.actions.includes(action))) {
    throw Error('Missing classic edition.');
  }
  const {row, files} = item;
  const dest = path.join(root, slug);
  if (fs.existsSync(dest)) throw Error('This edition is already installed.');
  fs.mkdirSync(root, {recursive:true});
  const work = fs.mkdtempSync(path.join(root, '.install-'));
  try {
    const stage = path.join(work, 'pack');
    fs.mkdirSync(stage);
    const sprites = {};
    let bytes = 0;
    progress?.(0, row.sizeBytes, 'download');
    for (const file of files) {
      const {sha256, size_bytes} = inventory[file];
      const response = await request(raw + file, {signal:AbortSignal.timeout(60000)});
      if (!response.ok) throw Error('Classic download returned HTTP ' + response.status);
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > size_bytes) throw Error('Incorrect classic clip size.');
        chunks.push(chunk);
      }
      const data = Buffer.concat(chunks);
      if (size !== size_bytes || createHash('sha256').update(data).digest('hex') !== sha256) {
        throw Error('Classic clip size or SHA-256 mismatch.');
      }
      const name = path.basename(file);
      sprites[path.basename(name, '.gif')] = name;
      fs.writeFileSync(path.join(stage, name), data, {flag:'wx'});
      bytes += size;
      progress?.(bytes, row.sizeBytes, 'download');
    }
    const manifest = {schema_version:1, slug, name:row.name, author:row.author, license:row.license, sprites};
    fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(manifest));
    const resolution = await prepareInstall(stage, height, {progress});
    if (fs.existsSync(dest)) throw Error('This edition is already installed.');
    fs.renameSync(stage, dest);
    progress?.(1, 1, 'ready');
    return resolution;
  } finally {
    await fs.promises.rm(work, {recursive:true, force:true, maxRetries:3});
  }
}

module.exports = {classics, installClassic};
