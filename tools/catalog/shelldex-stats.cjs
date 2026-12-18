#!/usr/bin/env node
'use strict';

// Build the small offline card index without bundling desktop credits on mobile.
const fs = require('node:fs');
const path = require('node:path');
const {read, snapshot, releaseAssets, releaseCount} = require('../../packages/shelldex');
const credits = require('../../desktop_electron/shelldex_credits.json');
const growth = require('../../desktop_electron/renderer/js/shell_growth');

function editionStats(shells, assets) {
  const editions = {};
  let verified = 0;
  for (const entry of shells) {
    const {slug, sha256, downloadUrl} = entry;
    const record = credits[sha256];
    const actions = record?.slug === slug ? record.actions.length : entry.actions?.length;
    const downloads = releaseCount(entry, assets);
    if (!actions && downloads == null) continue;
    editions[slug] = {sha256, actions};
    if (record?.slug === slug) {
      if (growth.names.has(entry.id)) editions[slug].forms = growth.stages.length;
      if (record.generation && !entry.generation) editions[slug].generation = record.generation;
    }
    if (downloads != null) {
      Object.assign(editions[slug], {downloadUrl, downloads});
      verified++;
    }
  }
  if (!verified) throw Error('No matching release assets. Keeping the previous snapshot.');
  return {verified, editions};
}

async function main() {
  const {verified, editions} = editionStats(read(snapshot).shells, await releaseAssets());
  const asOf = new Date().toISOString().slice(0,10);
  fs.writeFileSync(path.join(path.dirname(snapshot), 'stats.json'), JSON.stringify({asOf, editions}, null, 2) + '\n');
  console.log('Verified', verified, 'release counters across', Object.keys(editions).length, 'editions on', asOf);
}
module.exports = {editionStats, main};
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
