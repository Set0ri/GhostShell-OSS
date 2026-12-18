'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');
const { createInterface } = require('node:readline');

// Only run while a desktop overlay exists and the user has opted in.
function typingActivity(send, launch = spawn, platform = process.platform) {
  let processHandle = null;
  function update(enabled) {
    if (!enabled) {
      const prior = processHandle;
      processHandle = null;
      if (prior) {
        prior.kill();
        send(false);
      }
      return;
    }
    if (platform !== 'darwin' || processHandle) return;
    const child = processHandle = launch('/usr/bin/swift', [path.join(__dirname, 'typing_activity.swift')], {
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const done = () => {
      if (child !== processHandle) return;
      processHandle = null;
      send(false);
    };
    child.once('error', done);
    child.once('exit', done);
    createInterface({ input: child.stdout }).on('line', line => {
      if (child === processHandle && (line === '1' || line === '0')) send(line === '1');
    });
  }
  return { update };
}

module.exports = { typingActivity };
