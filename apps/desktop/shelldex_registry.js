'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const inflateRaw = promisify(require('node:zlib').inflateRaw);
const delivery = require('../../shared/shelldex/downloads');
const {prepareInstall} = require('./shell_resolution');

const {repository, source, snapshot, validate, read, save, pull, releaseAssets, releaseCount} =
  require('../../shared/shelldex');

function downloadStats(entry, live) {
  const current = releaseCount(entry, live?.assets);
  if (current != null) return {downloads:current, downloadsAsOf:live.date};
  const stats = require('../../shared/shelldex/stats.json');
  const saved = stats.editions[entry.slug];
  if (saved?.downloads != null && saved.sha256 === entry.sha256 && saved.downloadUrl === entry.downloadUrl) {
    return {downloads:saved.downloads, downloadsAsOf:stats.asOf};
  }
  return {};
}

// The same slug may get a new artist, terms or actions on its next release.
// Only supplement the live registry with metadata from the exact published ZIP.
function verifiedEdition(entry) {
  const record = require('./shelldex_credits.json')[entry.sha256];
  return record?.slug === entry.slug ? record : null;
}

// Oden's growth sequences include up to 423 frames. Keep the reviewed
// mixed-size originals, just as the starter installer does. Only the exact
// archive indexed in this build qualifies, never a flag in a remote catalog.
function useOriginalSizes(entry) {
  return !entry.resolutions?.length && verifiedEdition(entry)?.slug === 'nightlight_pastoral_hd';
}

function cardMetadata(entry, live) {
  const known = verifiedEdition(entry);
  const saved = require('../../shared/shelldex/stats.json').editions[entry.slug];
  return {
    ...downloadStats(entry, live),
    originalSizes: useOriginalSizes(entry),
    family:entry.family, variation:entry.variation,
    resolutions:entry.resolutions?.map(({height, sizeBytes}) => ({height, sizeBytes})),
    formCount: saved?.sha256 === entry.sha256 ? saved?.forms : undefined,
    generation: {...known?.generation, ...entry.generation},
    date: known?.date,
    tags: entry.tags || known?.tags || [],
    actions: entry.actions || known?.actions || [],
    previewActions: entry.previewActions || [],
    rangeActions: Object.keys(known?.samples || {}),
    archetype: entry.archetype, specialActionName: entry.specialActionName,
    quote: entry.quote, fps: entry.fps, sha256: entry.sha256
  };
}

// Only the shipped, independently verified index supplies offsets and hashes.
// Neither the renderer nor the remote catalog can specify a byte range.
async function previewAction(entry, key, request = fetch) {
  const samples = verifiedEdition(entry)?.samples;
  if (!samples || typeof key !== 'string' || !Object.hasOwn(samples, key)) throw Error('Unknown preview.');
  validate({version:1, repository, count:1, shells:[entry]});
  const {offset, size, sha256, deflated} = samples[key];
  const range = offset + '-' + (offset + size - 1);
  const response = await request(entry.downloadUrl, {
    headers: {Range:'bytes=' + range, 'Accept-Encoding':'identity'},
    signal: AbortSignal.timeout(30000)
  });
  if (response.status !== 206 || response.headers.get('content-range') !== 'bytes ' + range + '/' + entry.sizeBytes) {
    await response.body?.cancel();
    throw Error('Partial previews unavailable.');
  }
  const data = Buffer.alloc(size);
  let written = 0;
  for await (const chunk of response.body) {
    if (written + chunk.length > size) throw Error('Oversized preview.');
    data.set(chunk, written);
    written += chunk.length;
  }
  if (written !== size || crypto.createHash('sha256').update(data).digest('hex') !== sha256) {
    throw Error('Preview checksum mismatch.');
  }
  const gif = deflated ? await inflateRaw(data, {maxOutputLength:2 * 1024 * 1024}) : data;
  return 'data:image/gif;base64,' + gif.toString('base64');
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

  // Older published catalogs omit included artwork. Use the shipped names
  // until the host supplies those records, but always use its latest downloads.
  community(local, available, bundled) {
    const catalog = this.current();
    if (!catalog) return [];
    const rows = new Map(catalog.shells.map(shell => [shell.slug, shell]));
    // An older cache can predate an edition installed with this build. Only
    // recover on-disk rows known to the shipped index, never a download URL.
    const installed = local.shells.filter(shell => shell.bundled && !shell.downloadUrl &&
      available.has(shell.slug) && !rows.has(shell.slug) && !bundled.has(shell.slug));
    let shipped;
    if (!catalog.included || installed.length) {
      try { shipped = read(this.bundled); } catch { /* No bundled index. */ }
    }
    const included = catalog.included || shipped?.included;
    for (const shell of included || []) {
      if (bundled.has(shell.slug)) rows.set(shell.slug, {...shell, included:true});
    }
    // Keep unpublished records local and prevent a download from replacing one.
    for (const shell of local.shells) {
      if (!shell.localOnly || !available.has(shell.slug)) continue;
      const listed = rows.get(shell.slug);
      if (!listed) {
        rows.set(shell.slug, shell);
      } else if (shell.status === 'Approved' && listed.status === 'Playback pending' &&
          shell.sha256 && shell.sha256 === listed.sha256) {
        // A studio review can precede the public feed. Keep it specific to this archive.
        rows.set(shell.slug, {...listed, status:shell.status});
      }
    }
    if (installed.length && shipped) {
      const known = new Set(shipped.shells.map(shell => shell.slug));
      for (const shell of installed) {
        if (known.has(shell.slug) && !rows.has(shell.slug)) {
          rows.set(shell.slug, {...shell, localOnly:true});
        }
      }
    }
    return [...rows.values()];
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

  async refreshDownloads(request = fetch) {
    if (Date.now() < this.nextStatsCheck) return;
    this.nextStatsCheck = Date.now() + 15 * 60 * 1000;
    try {
      const assets = await releaseAssets(request, 2500);
      this.downloads = {assets, date:new Date().toISOString().slice(0,10)};
    } catch { /* Keep the last verified snapshot when offline or rate limited. */ }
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

async function install(entry, root, localArchive, request = fetch, height = delivery.defaultHeight, progress) {
  const selected = delivery.archiveFor(entry, height);
  if (useOriginalSizes(entry)) {
    return installArchive(entry, root, localArchive, request, selected, progress);
  }
  return installArchive(entry, root, localArchive, request, selected, progress,
    staging => prepareInstall(staging, height, {published:selected !== entry, progress}));
}

// Release packaging keeps the original artwork and timings. It uses the same
// verified, bounded extractor as a user download, without a resolution change.
async function installArchive(entry, root, localArchive, request = fetch, selected = entry, progress, prepare) {
  const {slug} = entry;
  const {sizeBytes, sha256, downloadUrl} = selected;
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
    let lastUpdate = 0;
    const phase = archive ? 'verify' : 'download';
    progress?.(0, sizeBytes, phase);
    async function* verify(stream) {
      for await (const chunk of stream) {
        bytes += chunk.length;
        if (bytes > sizeBytes) throw Error('Incorrect ShellDex pack size.');
        hash.update(chunk);
        const now = Date.now();
        if (bytes === sizeBytes || now - lastUpdate >= 100) {
          progress?.(bytes, sizeBytes, phase);
          lastUpdate = now;
        }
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
    progress?.(0, 0, 'unpack');
    const staging = path.join(work, 'pack');
    await promisify(execFile)(process.platform === 'win32' ? 'python' : 'python3',
      [path.join(__dirname, 'unpack_shell.py'), archive, staging, slug], {windowsHide:true});
    const resolution = await prepare?.(staging);
    if (fs.existsSync(dest)) throw Error('This edition is already installed.');
    fs.renameSync(staging, dest);
    progress?.(1, 1, 'ready');
    return resolution;
  } finally {
    await fs.promises.rm(work, {recursive:true, force:true, maxRetries:3});
  }
}

module.exports = {ShellDex, source, snapshot, read, save, validate, pull, mergeCatalog, install, installArchive, cardMetadata, previewAction,
  releaseAssets, releaseCount, downloadStats};
