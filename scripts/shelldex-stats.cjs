#!/usr/bin/env node
'use strict';
// Compatibility entry point for existing launchers and automation.
require('../tools/catalog/shelldex-stats.cjs').main().catch(error => { console.error(error.message); process.exitCode = 1; });
