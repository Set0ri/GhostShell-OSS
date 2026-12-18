'use strict';

/**
 * Unified Sequential Test Runner for GhostShell Desktop (`desktop_electron/tests/run_all.js`)
 *
 * Discovers every `test_*.js` suite in `desktop_electron/tests/`, executes each in a clean
 * isolated Node subprocess with high-resolution timing, and exits non-zero on any failure.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function main() {
  const testsDir = __dirname;
  const projectDir = path.resolve(testsDir, '..');
  const suites = fs
    .readdirSync(testsDir)
    .filter((f) => f.startsWith('test_') && f.endsWith('.js'))
    .sort((a, b) => a.localeCompare(b));

  if (suites.length === 0) {
    console.error('No test_*.js suites found in desktop_electron/tests/');
    process.exit(1);
  }

  console.log(`=== GhostShell Desktop Test Runner (${suites.length} suites) ===`);
  const overallStart = performance.now();
  const failures = [];

  for (let i = 0; i < suites.length; i += 1) {
    const suiteName = suites[i];
    const suitePath = path.join(testsDir, suiteName);
    const t0 = performance.now();
    const res = spawnSync(process.execPath, [suitePath], {
      cwd: projectDir,
      // The host lives in apps/desktop. Node tests mock Electron from the renderer's install.
      env: { ...process.env, NODE_PATH: [path.join(projectDir, 'node_modules'), process.env.NODE_PATH]
        .filter(Boolean).join(path.delimiter) },
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
    const elapsedMs = Math.round(performance.now() - t0);
    const label = `[${String(i + 1).padStart(2, '0')}/${String(suites.length).padStart(2, '0')}]`;

    if (res.status === 0 && !res.error) {
      console.log(`${label} PASS  ${suiteName} (${elapsedMs} ms)`);
    } else {
      console.error(`${label} FAIL  ${suiteName} (${elapsedMs} ms, exit=${res.status})`);
      if (res.stdout) process.stderr.write(`${res.stdout}\n`);
      if (res.stderr) process.stderr.write(`${res.stderr}\n`);
      if (res.error) console.error(res.error);
      failures.push(suiteName);
    }
  }

  const totalSec = ((performance.now() - overallStart) / 1000).toFixed(2);
  console.log('----------------------------------------------------------------');
  if (failures.length > 0) {
    console.error(`FAILED: ${failures.length}/${suites.length} suite(s) failed in ${totalSec}s: ${failures.join(', ')}`);
    process.exit(1);
  }
  console.log(`ALL ${suites.length}/${suites.length} DESKTOP SUITES PASSED in ${totalSec}s`);
}

main();
