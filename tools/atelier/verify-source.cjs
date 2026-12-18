#!/usr/bin/env node
'use strict';

// Never refresh a recorded hash when replaying a plan.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = fs.realpathSync(path.resolve(__dirname, '../..'));
const released = path.join(__dirname, 'releases/steady-idle-4-variants.json');
const local = path.join(root, 'output/HD24/Build/QA/releases/latest.json');

function verify(file = fs.existsSync(local) ? local : released) {
  const {sha256} = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!sha256 || Array.isArray(sha256) || typeof sha256 !== 'object' || !Object.keys(sha256).length) {
    throw Error('No source hashes in ' + file);
  }
  const mismatches = [];
  for (const [name, expected] of Object.entries(sha256)) {
    try {
      const source = fs.realpathSync(path.resolve(root, name));
      if (!source.startsWith(root + path.sep) || !/^[a-f0-9]{64}$/.test(expected)) throw Error('invalid record');
      const digest = createHash('sha256').update(fs.readFileSync(source)).digest('hex');
      if (digest !== expected) mismatches.push(name + ' (changed)');
    } catch {
      mismatches.push(name + ' (missing or invalid)');
    }
  }
  if (mismatches.length) throw Error('ShellLoom source mismatch\n' + mismatches.join('\n'));
  return Object.keys(sha256).length;
}

if (require.main === module) console.log('Verified', verify(process.argv[2]), 'ShellLoom sources.');
module.exports = {verify, released};
