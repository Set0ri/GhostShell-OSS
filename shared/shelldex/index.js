'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const delivery = require('./downloads');

const repo = 'Set0ri/Shelldex';
const previousRepo = 'Set0ri/GhostShell-shell-packs';
const repository = 'https://github.com/' + repo;
const raw = 'https://raw.githubusercontent.com/' + repo + '/';
const source = raw + 'main/registry.json';
const maxBytes = 4 * 1024 * 1024;
const snapshot = path.join(__dirname, 'registry.json');

function archive(value, filename) {
  const {zipFile, downloadUrl, sha256, sizeBytes} = value;
  if (zipFile !== 'zips/' + filename || typeof downloadUrl !== 'string' ||
      typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256) ||
      !Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > 2 ** 31) {
    throw Error('Invalid ShellDex archive.');
  }
  const canonical = downloadUrl.replace('/' + previousRepo + '/', '/' + repo + '/');
  const tag = canonical.split('/').at(-2);
  const ref = canonical.split('/').at(-3);
  const release = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(tag) &&
    canonical === repository + '/releases/download/' + tag + '/' + filename;
  const tracked = /^(main|[0-9a-f]{40})$/.test(ref) && canonical === raw + ref + '/' + zipFile;
  if (!release && !tracked) throw Error('Unexpected ShellDex download location.');
  return {zipFile, downloadUrl:canonical, sizeBytes, sha256};
}

// A family can span both included artwork and downloadable editions.
function variation(entry) {
  const result = {};
  if (entry.family === undefined && entry.variation === undefined) return result;
  for (const key of ['family', 'variation']) {
    const text = entry[key];
    if (typeof text !== 'string' || !text.trim() || !/^[^<>"\x00-\x1f]{1,64}$/.test(text)) {
      throw Error('Invalid ShellDex variation.');
    }
    result[key] = text.trim();
  }
  return result;
}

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
    const {slug, id} = entry;
    if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9_]{0,79}$/.test(slug) ||
        /^(con|prn|aux|nul|com\d|lpt\d|constructor|prototype)$/.test(slug) ||
        id !== slug + '_shimeji' || seen.has(slug) || entry.localOnly) {
      throw Error('Invalid or duplicate ShellDex pack.');
    }
    // Old snapshots and the original public feed still use the former GitHub name.
    // Check the complete canonical URL before returning it to the installer.
    seen.add(slug);
    const row = {slug, id, ...archive(entry, slug + '.zip')};
    if (entry.resolutions !== undefined) {
      if (!Array.isArray(entry.resolutions) || entry.resolutions.length > delivery.heights.length) {
        throw Error('Invalid ShellDex resolutions.');
      }
      const sizes = new Set();
      row.resolutions = entry.resolutions.map(item => {
        const height = delivery.check(item.height);
        if (sizes.has(height)) throw Error('Duplicate ShellDex resolution.');
        sizes.add(height);
        return {height, ...archive(item, slug + '-' + height + 'p.zip')};
      });
    }
    Object.assign(row, variation(entry));
    // A publisher can add a portrait without changing the app. Never accept
    // an arbitrary image URL or a path from the remote registry.
    if (entry.previewRef != null) {
      if (typeof entry.previewRef !== 'string' || !/^[0-9a-f]{40}$/.test(entry.previewRef)) {
        throw Error('Invalid ShellDex preview revision.');
      }
      row.previewRef = entry.previewRef;
    }
    // Sample identifiers are names, never URLs, filenames or executable data.
    for (const [key, limit] of [['previewActions', 6], ['actions', 512], ['tags', 24]]) {
      if (entry[key] == null) continue;
      const valid = key === 'tags' ? /^[^<>"\x00-\x1f]{1,48}$/ : /^[a-z0-9][a-z0-9_-]{0,79}$/;
      if (!Array.isArray(entry[key]) || entry[key].length > limit ||
          entry[key].some(s => typeof s !== 'string' || !s.trim() || !valid.test(s)) ||
          (key === 'previewActions' && !row.previewRef)) throw Error('Invalid ShellDex ' + key);
      row[key] = [...new Set(entry[key])];
    }
    if (entry.generation) {
      row.generation = {};
      for (const key of ['generated_by','generated_on','image_model','image_tool','animation_pipeline']) {
        const value = entry.generation[key];
        if (value == null) continue;
        if (typeof value !== 'string' || !/^[^<>"\x00-\x1f]{1,256}$/.test(value)) throw Error('Invalid generation credit.');
        row.generation[key] = value;
      }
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
  const result = {version:1, repository, count:shells.length, shells};
  // V1 clients count downloadable rows. Included artwork has no ZIP or URL.
  if (registry.included !== undefined) {
    if (!Array.isArray(registry.included) || registry.included.length + shells.length > 5000) {
      throw Error('Invalid included ShellDex entries.');
    }
    const ids = new Set(shells.map(row => row.id));
    result.included = registry.included.map(entry => {
      const {slug, id, name, status, downloadUrl, zipFile, localOnly} = entry;
      if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9_]{0,79}$/.test(slug) || seen.has(slug) ||
          typeof id !== 'string' || !/^[a-z0-9][a-z0-9_]{0,99}$/.test(id) || ids.has(id) ||
          downloadUrl != null || zipFile != null || localOnly ||
          [name, status].some(value => typeof value !== 'string' || !value.trim() ||
            value.length > 256 || /[<>"\x00-\x1f]/.test(value))) {
        throw Error('Invalid or duplicate included shell.');
      }
      seen.add(slug);
      ids.add(id);
      return {slug, id, name, status, ...variation(entry)};
    });
  }
  return result;
}

async function fetchJson(request, url, timeout) {
  const response = await request(url, {redirect:'error', signal:AbortSignal.timeout(timeout)});
  if (!response.ok) throw Error('ShellDex returned HTTP ' + response.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw Error('ShellDex registry exceeds the size limit.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function pull(request = fetch) {
  return validate(await fetchJson(request, source, 8000));
}

// One public request for the catalog, never a request containing the viewed
// shell. Raw Git files have no release counter. Unknown is distinct from zero.
async function releaseAssets(request = fetch, timeout = 8000) {
  const releases = await fetchJson(request, 'https://api.github.com/repos/' + repo + '/releases?per_page=30', timeout);
  return new Map(releases.flatMap(release => release.assets.map(asset => [asset.browser_download_url, asset])));
}

function releaseCount(entry, assets) {
  const asset = assets?.get(entry.downloadUrl);
  if (asset?.digest === 'sha256:' + entry.sha256 && asset.size === entry.sizeBytes &&
      asset.name === entry.slug + '.zip' && Number.isSafeInteger(asset.download_count) && asset.download_count >= 0) {
    return asset.download_count;
  }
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

module.exports = {repository, source, snapshot, validate, read, save, pull, releaseAssets, releaseCount};
