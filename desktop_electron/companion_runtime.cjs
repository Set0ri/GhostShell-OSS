'use strict';

// Only the main process loads native code. Renderer IPC exposes info and plan only.
const { CompanionSession } = require('./target/ghostshell.node');
class CompanionRuntime {
  call(method, params = {}) {
    this.session ??= new CompanionSession();
    const request = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
    // Preserve the renderer's existing 64 KiB planning limit. Private profile
    // documents and provider attachments have different size requirements.
    if (method === 'runtime.plan' && Buffer.byteLength(request) > 65536) {
      throw new Error('Oversized runtime request');
    }
    const raw = this.session.call(request);
    const { result, error } = JSON.parse(raw);
    if (error) throw new Error(error.message);
    return result;
  }
  async plan(params) { return this.call('runtime.plan', params); }
  async info() { return this.call('runtime.info'); }
  close() { this.session = null; }
}

module.exports = { CompanionRuntime };
