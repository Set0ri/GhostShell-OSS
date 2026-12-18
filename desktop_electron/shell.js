#!/usr/bin/env node
'use strict';
const shell = require('../apps/desktop/shell.js');
module.exports = shell;
if (require.main === module) shell.run(process.argv.slice(2)).then(console.log).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
