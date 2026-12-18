'use strict';
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { measureLedges } = require('./chrome/measure');
const invoke = promisify(execFile);
const shared = path.join(os.homedir(), '.ghostshell', 'page-geometry.json');

async function visibleWindows() {
  if (process.platform !== 'darwin') return [];
  const { stdout } = await invoke('/usr/bin/osascript', [
    '-l', 'JavaScript', path.join(__dirname, 'windows-mac.js'), String(process.pid),
  ], { timeout: 1100, maxBuffer: 65536 });
  return JSON.parse(stdout);
}

async function sharedPage() {
  const info = await fs.stat(shared);
  if (info.size > 32768 || Date.now() - info.mtimeMs > 1200) return null;
  const page = JSON.parse(await fs.readFile(shared, 'utf8'));
  return Array.isArray(page.items) ? page : null;
}

function project(windows, page, area) {
  const result = [];
  const covered = (x, y, count) => windows.slice(0, count).some(r =>
    x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
  for (const [i, w] of windows.entries()) {
    const top = w.y - area.y;
    const bottom = Math.min(area.height, top + w.height);
    const left = w.x - area.x;
    const right = left + w.width;
    if (top < 0 || top >= area.height || right <= 0 || left >= area.width) continue;
    // Reject occluded sides rather than climbing a window behind another one.
    const free = x => [w.y + 2, (bottom + area.y + w.y) / 2, bottom + area.y - 2]
      .every(y => !covered(x, y, i));
    result.push({ id: w.id, kind: 'window', top, bottom, left, right,
      leftOpen: free(w.x + 2), rightOpen: free(w.x + w.width - 2),
      centerOpen: !covered(w.x + w.width / 2, w.y + 2, i) });
  }
  if (!page) return result;
  const { frame, zoom, items } = page;
  const z = windows.findIndex(w => Math.abs(w.x - frame.x) < 4 && Math.abs(w.y - frame.y) < 4
    && Math.abs(w.width - frame.width) < 5 && Math.abs(w.height - frame.height) < 5);
  if (windows.length && z < 0) return result;
  for (const b of items.slice(0, 64)) {
    const x = frame.x + page.dx + b.x * zoom;
    const y = frame.y + page.dy + b.y * zoom;
    const width = b.width * zoom;
    if (covered(x + width / 2, y + 2, Math.max(0, z))) continue;
    result.push({ id: 'dom-' + b.id, kind: 'component', left: x - area.x, right: x + width - area.x,
      top: y - area.y, bottom: y + b.height * zoom - area.y, centerOpen: true });
  }
  return result;
}

async function desktopSurfaces(overlay, hub) {
  const area = overlay.getContentBounds();
  const [raw, sharedTab] = await Promise.all([visibleWindows().catch(() => []), sharedPage().catch(() => null)]);
  const windowId = w => 'win-' + w.getMediaSourceId?.().split(':')[1];
  const overlayId = windowId(overlay);
  const hubId = hub && !hub.isDestroyed() ? windowId(hub) : null;
  const windows = raw.filter(w => w.id !== overlayId && (!w.own || w.id === hubId));
  let page = sharedTab;
  if (hub && !hub.isDestroyed() && hub.isVisible() && !hub.isMinimized()) {
    const frame = hub.getBounds();
    if (!raw.length) windows.push({ ...frame, id: 'hub' });
    if (!page) {
      const content = hub.getContentBounds();
      const wc = hub.webContents;
      const code = '(' + measureLedges.toString() + ')()';
      const items = await wc.executeJavaScriptInIsolatedWorld(774, [{ code }]).catch(() => []);
      // Stage Manager can scale and offset a window independently of its
      // requested Electron bounds. Match the OS window ID before mapping DOM.
      const actual = windows.find(w => w.id === hubId) || frame;
      const scale = actual.width / frame.width;
      page = { frame: actual, items, zoom: wc.getZoomFactor() * scale,
        dx: (content.x - frame.x) * scale, dy: (content.y - frame.y) * scale };
    }
  }
  return project(windows, page, area);
}
module.exports = { desktopSurfaces, visibleWindows, project };
