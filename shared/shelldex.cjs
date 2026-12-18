'use strict';

// Both desktop hosts trust the same checked-in catalog, including when offline.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {Readable, Transform} = require('node:stream');
const {pipeline} = require('node:stream/promises');

function readCatalog(root) {
  for (const file of ['packs/registry.json', 'assets/store_previews/registry.json']) {
    const src = path.join(root, file);
    if (!fs.existsSync(src)) continue;
    const data = JSON.parse(fs.readFileSync(src, 'utf8'));
    const shells = data.shells || data.modules;
    if (!Array.isArray(shells) || new Set(shells.map(s => s.slug)).size !== shells.length)
      throw new Error('Invalid Shelldex catalog');
    // Keep the two historical release mirrors byte-identical to their source.
    // The compatibility harness resolves them through the renamed repository.
    const renamed = url => url?.replace('/Set0ri/GhostShell-shell-packs/', '/Set0ri/Shelldex/');
    const entries = shells.map(s => s.downloadUrl ? {...s, downloadUrl:renamed(s.downloadUrl)} : s);
    return {...data, modules:entries, shells:entries};
  }
  return {modules: [], shells: []};
}

// Unpack only after the full archive matches its pin. No existing install is replaced.
const extract = String.raw`
import json, os, pathlib, shutil, sys, zipfile
src, root, slug = sys.argv[1:]
root = pathlib.Path(root).resolve()
with zipfile.ZipFile(src) as archive:
    entries = archive.infolist()
    if len(entries) > 8192 or sum(f.file_size for f in entries) > 1024 * 1024 * 1024:
        raise ValueError("Pack is too large")
    for f in entries:
        if f.is_dir(): continue
        dest = (root / f.filename).resolve()
        if root not in dest.parents or '\\' in f.filename or ':' in f.filename:
            raise ValueError("Invalid pack file name")
        dest.parent.mkdir(exist_ok=True, parents=True)
        with archive.open(f) as reader, dest.open('xb') as writer:
            shutil.copyfileobj(reader, writer)
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
if manifest.get("slug") != slug or not any((root / ("idle." + ext)).is_file() for ext in ("gif", "webp", "png")):
    raise ValueError("This pack does not match its catalog entry")
`;

async function install(root, slug, packs = path.join(root, 'packs')) {
  if (!/^[a-z0-9_]+$/.test(slug)) throw new Error('Invalid shell ID');
  const entry = readCatalog(root).shells.find(s => s.slug === slug);
  if (!entry || !/^[0-9a-f]{64}$/.test(entry.sha256) ||
      !Number.isSafeInteger(entry.sizeBytes) || entry.sizeBytes < 1)
    throw new Error('Missing verified Shelldex entry for ' + slug);
  const parent = path.join(packs, 'installed');
  const dest = path.join(parent, slug);
  if (fs.existsSync(dest)) throw new Error('Shell is already installed');
  fs.mkdirSync(parent, {recursive:true});
  const work = fs.mkdtempSync(path.join(packs, '.shelldex-'));
  try {
    const zip = path.join(work, 'pack.zip');
    const staged = path.join(work, 'files');
    const relative = 'zips/' + slug + '.zip';
    const local = ['Shelldex', 'GhostShell-shell-packs'].map(name =>
      path.resolve(root, '..', name, relative)).find(p => fs.existsSync(p));
    let input;
    if (local) {
      input = fs.createReadStream(local);
    } else {
      const base = process.env.GHOSTSHELL_PACK_BASE_URL;
      const response = await fetch(base ? base.replace(/\/$/, '') + '/' + relative : entry.downloadUrl,
        {signal: AbortSignal.timeout(900000)});
      if (!response.ok || !response.body) throw new Error('Shelldex download failed (HTTP ' + response.status + ')');
      input = Readable.fromWeb(response.body);
    }
    const digest = createHash('sha256');
    let total = 0;
    await pipeline(input, new Transform({transform(chunk, enc, done) {
      total += chunk.length;
      if (total > entry.sizeBytes) return done(new Error('Pack exceeds catalog size'));
      digest.update(chunk);
      done(null, chunk);
    }}), fs.createWriteStream(zip, {flags:'wx'}));
    if (total !== entry.sizeBytes || digest.digest('hex') !== entry.sha256)
      throw new Error('Pack SHA-256 verification failed for ' + slug);
    await promisify(execFile)(process.platform === 'win32' ? 'python' : 'python3',
      ['-c', extract, zip, staged, slug], {windowsHide:true,timeout:300000});
    if (fs.existsSync(dest)) throw new Error('Shell is already installed');
    fs.renameSync(staged, dest);
    return dest;
  } finally {
    fs.rmSync(work, {recursive:true,force:true});
  }
}

module.exports = {readCatalog, install};
