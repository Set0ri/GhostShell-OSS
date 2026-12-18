'use strict';

// Only the main process loads native code. Renderer IPC exposes info and plan only.
const { CompanionSession } = require('./target/ghostshell.node');
class CompanionRuntime {
  call(method, params = {}) {
    this.session ??= new CompanionSession();
    const raw = this.session.call(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }));
    const { result, error } = JSON.parse(raw);
    if (error) throw new Error(error.message);
    return result;
  }
  async plan(params) { return this.call('runtime.plan', params); }
  async info() { return this.call('runtime.info'); }
  close() { this.session = null; }
}

module.exports = { CompanionRuntime };
