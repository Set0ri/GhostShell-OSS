'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const repo = 'Set0ri/Shelldex';
const previousRepo = 'Set0ri/GhostShell-shell-packs';
const repository = 'https://github.com/' + repo;
const raw = 'https://raw.githubusercontent.com/' + repo + '/';
const source = raw + 'main/registry.json';
const maxBytes = 4 * 1024 * 1024;
const snapshot = path.join(__dirname, '../shared/shelldex/registry.json');

// The public catalog is data. Never forward a contributor's paths, HTML,
// installation flags, scripts or capability claims to a renderer.
function validate(registry) {
  if (registry?.version !== 1 || ![repository, 'https://github.com/' + previousRepo].includes(registry.repository) ||
      !Array.isArray(registry.shells) || !registry.shells.length ||
      registry.count !== registry.shells.length || registry.count > 5000) {
    throw Error('Invalid ShellDex registry.');
  }
  const seen = new Set();
  const shells = registry.shells.map(entry => {
    const {slug, id, downloadUrl, sizeBytes, sha256, zipFile} = entry;
    if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9_]{0,79}$/.test(slug) ||
        /^(con|prn|aux|nul|com\d|lpt\d|constructor|prototype)$/.test(slug) ||
        id !== slug + '_shimeji' || seen.has(slug) || entry.localOnly ||
        typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256) ||
        !Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > 2 ** 31 ||
        zipFile !== 'zips/' + slug + '.zip' || typeof downloadUrl !== 'string') {
      throw Error('Invalid or duplicate ShellDex pack.');
    }
    // The original version 1 feed and cached snapshots use the former repo name.
    // Check the entire canonical URL before returning it to the installer.
    const canonical = downloadUrl.replace('/' + previousRepo + '/', '/' + repo + '/');
    const tag = canonical.split('/').at(-2);
    const ref = canonical.split('/').at(-3);
    const release = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(tag) &&
      canonical === repository + '/releases/download/' + tag + '/' + slug + '.zip';
    const tracked = /^(main|[0-9a-f]{40})$/.test(ref) && canonical === raw + ref + '/' + zipFile;
    if (!release && !tracked) throw Error('Unexpected ShellDex download location.');
    seen.add(slug);
    const row = {slug, id, zipFile, downloadUrl:canonical, sizeBytes, sha256};
    // A publisher can add a portrait without changing the app. Never accept
    // an arbitrary image URL or a path from the remote registry.
    if (entry.previewRef != null) {
      if (typeof entry.previewRef !== 'string' || !/^[0-9a-f]{40}$/.test(entry.previewRef)) {
        throw Error('Invalid ShellDex preview revision.');
      }
      row.previewRef = entry.previewRef;
    }
    for (const key of ['name','shortName','archetype','category','specialActionName','quote','bio','author','license','status']) {
      const value = entry[key];
      if ((value == null || value === '') && key !== 'name') continue;
      if (typeof value !== 'string' || !value.trim() || value.length > (key === 'bio' ? 2000 : 256) ||
          /[<>"\x00-\x1f]/.test(value)) throw Error('Invalid ' + key + ' in ' + slug);
      row[key] = value.replace(/ShellLoom(?:-latest)?(?: HD)?/g, 'ShellLoom');
    }
    if (entry.palette) {
      row.palette = {};
      for (const key of ['bg','accent','text']) {
        const color = entry.palette[key];
        if (typeof color !== 'string' || !/^#[a-f0-9]{6}$/i.test(color)) throw Error('Invalid ShellDex color.');
        row.palette[key] = color;
      }
    }
    for (const key of ['fps','clipFiles']) {
      if (Number.isSafeInteger(entry[key]) && entry[key] > 0) row[key] = entry[key];
    }
    return row;
  });
  return {version:1, repository, count:shells.length, shells};
}

async function pull(request = fetch) {
  const response = await request(source, {redirect:'error', signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw Error('ShellDex returned HTTP ' + response.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw Error('ShellDex registry exceeds the size limit.');
    chunks.push(chunk);
  }
  return validate(JSON.parse(Buffer.concat(chunks).toString('utf8')));
}

function read(file) {
  if (fs.statSync(file).size > maxBytes) throw Error('ShellDex registry exceeds the size limit.');
  return validate(JSON.parse(fs.readFileSync(file, 'utf8')));
}

function save(file, catalog) {
  const bytes = JSON.stringify(validate(catalog), null, 2) + '\n';
  if (Buffer.byteLength(bytes) > maxBytes) throw Error('ShellDex registry exceeds the size limit.');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  fs.writeFileSync(tmp, bytes, {flag:'wx'});
  fs.renameSync(tmp, file);
}

class ShellDex {
  constructor(profile, bundled = snapshot) {
    this.cache = path.join(profile, 'shelldex-v1.json');
    this.bundled = bundled;
  }

  current() {
    if (!this.catalog) {
      for (const file of [this.cache, this.bundled]) {
        try {
          this.catalog = read(file);
          break;
        } catch { /* Older installs can fall back to their bundled store. */ }
      }
    }
    return this.catalog;
  }

  async refresh(request) {
    if (!this.pending) {
      this.pending = pull(request).then(catalog => {
        save(this.cache, catalog);
        this.catalog = catalog;
        return catalog;
      }).finally(() => { this.pending = null; });
    }
    return this.pending;
  }
}

// A studio checkout can have unpublished editions and personal imports.
// Published entries never override these or claim a bundled asset directory.
function mergeCatalog(catalog, local, protectedSlugs) {
  if (!catalog) return local;
  const rows = new Map(catalog.shells.filter(s => !protectedSlugs.has(s.slug)).map(s => [s.slug, s]));
  for (const row of local.shells) {
    if (row.localOnly || protectedSlugs.has(row.slug)) rows.set(row.slug, row);
  }
  return {...catalog, shells:[...rows.values()], count:rows.size};
}

async function install(entry, root, localArchive, request = fetch) {
  const {slug, sizeBytes, sha256, downloadUrl} = entry;
  if (!/^[a-z0-9][a-z0-9_]{0,79}$/.test(slug) || !Number.isSafeInteger(sizeBytes) ||
      sizeBytes < 1 || sizeBytes > 2 ** 31 || !/^[a-f0-9]{64}$/.test(sha256)) throw Error('Missing pack integrity data.');
  const dest = path.join(root, slug);
  if (fs.existsSync(dest)) throw Error('This edition is already installed.');
  fs.mkdirSync(root, {recursive:true});
  const work = fs.mkdtempSync(path.join(root, '.install-'));
  try {
    let archive = localArchive;
    const hash = crypto.createHash('sha256');
    let bytes = 0;
    async function* verify(stream) {
      for await (const chunk of stream) {
        bytes += chunk.length;
        if (bytes > sizeBytes) throw Error('Incorrect ShellDex pack size.');
        hash.update(chunk);
        yield chunk;
      }
    }
    if (archive) {
      for await (const _ of verify(fs.createReadStream(archive))) { /* verify in place */ }
    } else {
      validate({version:1, repository, count:1, shells:[entry]});
      const response = await request(downloadUrl, {signal:AbortSignal.timeout(15 * 60 * 1000)});
      if (!response.ok) throw Error('Pack download returned HTTP ' + response.status);
      archive = path.join(work, 'download.zip');
      await pipeline(response.body, verify, fs.createWriteStream(archive, {flags:'wx'}));
    }
    if (bytes !== sizeBytes || hash.digest('hex') !== sha256) throw Error('Pack size or SHA-256 mismatch.');
    const staging = path.join(work, 'pack');
    await promisify(execFile)(process.platform === 'win32' ? 'python' : 'python3',
      [path.join(__dirname, 'unpack_shell.py'), archive, staging, slug], {windowsHide:true});
    if (fs.existsSync(dest)) throw Error('This edition is already installed.');
    fs.renameSync(staging, dest);
  } finally {
    fs.rmSync(work, {recursive:true, force:true});
  }
}

module.exports = {ShellDex, source, snapshot, read, save, validate, pull, mergeCatalog, install};
