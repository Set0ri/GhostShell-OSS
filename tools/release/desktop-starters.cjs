'use strict';

// The public build only trusts the pinned registry. Never enumerate a developer's
// installed packs or copy personal imports when assembling a release.
const fs = require('node:fs');
const path = require('node:path');
const {read, snapshot, installArchive} = require('../../apps/desktop/shelldex_registry');
const {readPackManifest, readPackClips, readPackMotion} = require('../../apps/desktop/pack_clips');
const roster = require('../../apps/desktop/renderer/js/shell_roster');
const localOnly = new Set(['boa_hancock_ink_pond', 'boa_hancock_amber_dream']);

function preset(catalog = read(snapshot)) {
  const builtins = [];
  const archives = [];
  for (const spec of roster.firstRelease) {
    const slug = spec.assetDir || spec.id.replace(/_shimeji$/, '');
    if (spec.localOnly || localOnly.has(slug)) continue;
    if (spec.profile === 'classic' && !spec.modular) {
      if (!catalog.included.some(row => row.slug === slug)) throw Error('Missing classic ' + slug);
      builtins.push(slug);
      continue;
    }
    const entry = catalog.shells.find(row => row.id === spec.id && row.slug === slug);
    if (!entry) throw Error('Missing public starter ' + slug);
    archives.push(entry);
  }
  return {builtins, archives};
}

function verifyStarter(directory, slug) {
  const entry = roster.editionForPack(slug);
  const manifest = readPackManifest(directory);
  const clips = readPackClips(directory, manifest);
  const motion = readPackMotion(directory, manifest, clips);
  if (manifest.slug !== slug || !roster.releaseMember({id:entry.id, assetDir:slug,
    packSource:'local_imported', capabilities:{clips, motion}})) {
    throw Error('Incomplete starter ' + slug);
  }
}

async function bundle(app, mirror) {
  const {archives} = preset();
  // The six classic thumbnails remain visible before the first connection.
  // Store previews separately so the library cannot mistake them for installs.
  for (const slug of require('../../apps/desktop/shelldex_classics').classics.keys()) {
    const dir = path.join(app, 'assets/store_previews', slug);
    fs.mkdirSync(dir, {recursive:true});
    fs.copyFileSync(path.resolve(__dirname, '../../assets/characters', slug, 'idle.png'),
      path.join(dir, 'preview.png'), fs.constants.COPYFILE_EXCL);
  }
  const root = path.join(app, 'packs', 'local_imported');
  // Bound disk usage to one additional archive. A mirror is a cache, never a
  // substitute for the size, checksum and manifest checks.
  for (const row of archives) {
    const zip = mirror && path.join(mirror, row.slug + '.zip');
    console.log('Preparing ' + row.slug + ' (' + Math.ceil(row.sizeBytes / 1e6) + ' MB)');
    const cached = zip && fs.existsSync(zip) ? zip : null;
    for (let attempt = 1; ; attempt++) {
      try {
        await installArchive(row, root, cached);
        break;
      } catch (err) {
        // A connection can disappear while streaming a large pack. Never
        // fall back to an unverified archive or retry a bad local mirror.
        const network = err.cause?.code || err.name === 'TimeoutError' ||
          /HTTP (429|5[0-9]{2})/.test(err.message);
        if (cached || !network || attempt >= 3) throw err;
        console.warn('Retrying ' + row.slug + ' after ' + err.message);
        await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
      }
    }
    verifyStarter(path.join(root, row.slug), row.slug);
  }
}
if (require.main === module) {
  if (process.argv[2] === '--builtins') console.log(JSON.stringify(preset().builtins));
  else if (process.argv[2]) bundle(process.argv[2], process.env.GHOSTSHELL_STARTER_ZIPS)
    .catch(error => { console.error(error); process.exitCode = 1; });
  else throw Error('Specify a clean application staging directory');
}
module.exports = {preset, verifyStarter};
