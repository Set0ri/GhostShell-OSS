#!/usr/bin/env node
'use strict';
const agent = require('../apps/desktop/agent.cjs');
module.exports = agent;
if (require.main === module) agent.main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
