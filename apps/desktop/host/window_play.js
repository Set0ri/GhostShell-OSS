'use strict';
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const fs = require('node:fs');

async function nativeWindow(action, record) {
  const mac = process.platform === 'darwin';
  if (!mac && process.platform !== 'win32') return null;
  const binary = path.join(__dirname, 'window-play');
  const built = mac && fs.existsSync(binary);
  const args = built ? [] : [path.join(__dirname, mac ? 'window_play.swift' : 'window_play.py')];
  const result = await promisify(execFile)(
    built ? binary : mac ? '/usr/bin/swift' : 'python',
    [...args, action, JSON.stringify(record)],
    { windowsHide: true, timeout: built ? 1500 : 8000, maxBuffer: 65536 }
  );
  return JSON.parse(result.stdout);
}

// App approvals and undo receipts exist for this session only. No title or screenshot is stored.
class WindowPlay {
  constructor(native = nativeWindow, now = Date.now) {
    this.native = native;
    this.now = now;
    this.approved = new Set();
    this.recent = new Map();
    this.receipts = [];
    this.after = 0;
    this.busy = false;
    this.generation = 0;
  }
  reset() {
    this.approved.clear();
    this.generation++;
  }
  observe(windows) {
    const now = this.now();
    for (const [id, until] of this.recent) if (until < now) this.recent.delete(id);
    for (const w of windows) if (w.isForeground) this.recent.set(w.hwnd, now + 90000);
  }
  async run(action, request, context) {
    if (this.busy) return { ok: false, message: 'A window operation is in progress.' };
    this.busy = true;
    const version = this.generation;
    const enabled = () => context.allowed() && version === this.generation;
    try {
      if (action === 'apps') {
        if (!enabled()) return { ok: false, message: 'Enable Window sensing and window movement first.' };
        const apps = await this.native('list', {});
        if (!enabled()) return { ok: false };
        return {
          ok: true,
          apps: apps
            .filter((app) => context.windows().some((w) => w.hwnd === app.id))
            .map(({ id, app, name }) => ({ id, app, name, allowed: this.approved.has(app) }))
        };
      }
      if (action === 'approve' && enabled()) {
        const app = (await this.native('list', {})).find((a) => a.id === request.id);
        if (!app || !enabled()) return { ok: false };
        if (request.approve && (await context.confirm(app.name)) && enabled()) this.approved.add(app.app);
        else this.approved.delete(app.app);
        return { ok: true };
      }
      if (action === 'undo' || action === 'restore') {
        let count = 0;
        for (const rec of [...this.receipts].reverse()) {
          // Native code verifies exact process, frame, focus and window identity again.
          if (
            !context.windows().some((w) => w.hwnd === rec.id && w.isForeground) &&
            (await this.native('restore', rec))?.ok
          ) {
            this.receipts.splice(this.receipts.indexOf(rec), 1);
            count++;
          }
          if (action === 'undo') break;
        }
        return {
          ok: count > 0,
          message: count ? 'Restored ' + count + ' window(s).' : 'No unchanged background window to restore.'
        };
      }
      if (action !== 'nudge' || !enabled() || !this.approved.size || this.now() < this.after)
        return { ok: false };
      const id = request.id,
        { sign } = request;
      const eligible = () =>
        enabled() &&
        !this.recent.has(id) &&
        [1, -1].includes(sign) &&
        context.windows().some((w) => w.hwnd === id && !w.isForeground && !context.sensitive(w));
      if (!eligible()) return { ok: false };
      const info = (await this.native('list', {})).find((a) => a.id === id);
      if (!info || !this.approved.has(info.app) || !eligible()) return { ok: false };
      const record = await this.native('move', { ...info, dx: sign * 12 });
      if (!record?.ok) return { ok: false };
      this.after = this.now() + 600000;
      this.receipts.push(record);
      if (!enabled()) {
        if ((await this.native('restore', record))?.ok) this.receipts.pop();
        return { ok: false };
      }
      context.notify();
      return { ok: true };
    } catch (_) {
      return {
        ok: false,
        message: 'Window controls unavailable. Check system permissions or use visual play.'
      };
    } finally {
      this.busy = false;
    }
  }
}
module.exports = { WindowPlay };
