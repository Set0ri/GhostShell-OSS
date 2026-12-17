#!/usr/bin/env node
'use strict';

// One-way sync. A public snapshot is safe to ship to all three clients.
// Studio registries, installed packs and the upstream checkout stay untouched.
const { read, save, pull, snapshot } = require('../desktop_electron/shelldex_registry');
async function main(args) {
  const check = args.includes('--check');
  const files = args.filter(arg => arg !== '--check');
  if (files.length > 1 || files[0]?.startsWith('-')) {
    throw Error('Usage: node scripts/pull-shelldex.cjs [PUBLIC_REGISTRY_JSON] [--check]');
  }
  const catalog = files.length ? read(files[0]) : await pull();
  if (check) {
    require('node:assert/strict').deepEqual(read(snapshot), catalog, 'ShellDex snapshot needs a refresh');
  } else {
    save(snapshot, catalog);
  }
  console.log('ShellDex ·', catalog.count, 'public packs ·', check ? 'verified' : 'updated', snapshot);
}
main(process.argv.slice(2)).catch(err => { console.error(err.message); process.exitCode = 1; });
