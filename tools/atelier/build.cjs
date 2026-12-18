#!/usr/bin/env node
'use strict';

// The recorded implementation is also used by existing desktop jobs. Verify
// its entire release before loading any of it, including the Python extractor.
const {verify, released} = require('./verify-source.cjs');

async function build(work) {
  if (!work) throw Error('Usage: node tools/atelier/build.cjs WORK_FOLDER');
  verify(released);
  return require('../../scripts/atelier-build.cjs').build(work);
}

if (require.main === module) build(process.argv[2]).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = {build};
