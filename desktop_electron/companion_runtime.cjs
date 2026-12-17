'use strict';

// Electron main owns one stdio connection. Renderers can request a plan only.
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const path = require('node:path');
const executable = process.platform === 'win32' ? 'host_bridge.exe' : 'host_bridge';

class CompanionRuntime {
  constructor(resources) {
    this.binary = resources
      ? path.join(resources, executable)
      : path.resolve(__dirname, '../v2/target/release', executable);
    this.pending = new Map();
    this.next = 0;
  }

  start() {
    const env = process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {};
    const child = spawn(this.binary, ['--ephemeral', '--no-default-spawn'], {
      env, cwd: path.dirname(this.binary), stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true
    });
    this.child = child;
    const fail = err => {
      if (this.child === child) this.close(err);
    };
    child.on('error', fail);
    child.stdin.on('error', fail);
    child.stdout.on('error', fail);
    child.once('close', () => fail(new Error('Companion runtime exited')));
    createInterface({ input: child.stdout }).on('line', line => {
      if (this.child !== child) return;
      let message;
      try { message = JSON.parse(line); } catch (error) { return fail(error); }
      const request = this.pending.get(message?.id);
      if (!request || message.jsonrpc !== '2.0') return fail(new Error('Invalid runtime response'));
      this.pending.delete(message.id);
      clearTimeout(request.timer);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    });
  }

  plan(params) { return this.request('runtime.plan', params); }
  info() { return this.request('runtime.info', {}); }

  async request(method, params) {
    if (this.pending.size >= 128) throw new Error('Companion runtime busy');
    const id = ++this.next;
    const line = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    if (Buffer.byteLength(line) > 65536) throw new Error('Oversized runtime request');
    if (!this.child) this.start();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.close(new Error('Companion runtime timed out')), 3000);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(line + '\n');
    });
  }

  close(error = new Error('Companion runtime closed')) {
    const child = this.child;
    this.child = null;
    for (const { timer, reject } of this.pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    this.pending.clear();
    child?.kill();
  }
}

module.exports = { CompanionRuntime };
