'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');

// Optional native-messaging geometry from the existing browser extension.
function projectPage(win, page) {
  const frame = page?.frame;
  if (
    !win?.isForeground ||
    !frame ||
    !Array.isArray(page.items) ||
    page.items.length > 64 ||
    ![page.dx, page.dy, page.zoom].every(Number.isFinite) ||
    page.zoom < 0.2 ||
    page.zoom > 6 ||
    !['x', 'y', 'width', 'height'].every((k) => Number.isFinite(frame[k]) && Math.abs(frame[k] - win[k]) < 4)
  )
    return null;
  const items = [];
  for (const b of page.items) {
    if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) continue;
    const x = frame.x - win.x + page.dx + b.x * page.zoom,
      y = frame.y - win.y + page.dy + b.y * page.zoom;
    const width = b.width * page.zoom,
      height = b.height * page.zoom;
    if (width < 100 || height < 36 || x < 0 || y < 48 || x + width > win.width || y + height > win.height)
      continue;
    items.push({ x, y, width, height, left: true, right: true });
  }
  return items.length ? { id: win.hwnd, items } : null;
}
async function browserSurfaces(win) {
  if (!win?.isForeground) return null;
  try {
    const file = path.join(os.homedir(), '.ghostshell', 'page-geometry.json');
    const stats = await fs.lstat(file);
    if (!stats.isFile() || stats.size > 32768 || Math.abs(Date.now() - stats.mtimeMs) > 1200) return null;
    return projectPage(win, JSON.parse(await fs.readFile(file, 'utf8')));
  } catch {
    return null;
  }
}
module.exports = { projectPage, browserSurfaces };
