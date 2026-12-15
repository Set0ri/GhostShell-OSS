'use strict';
// Optional Chrome native messaging host. A new snapshot replaces the previous
// one atomically. No listening socket, page text, names, URLs or image data.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(os.homedir(), '.ghostshell');
const output = path.join(dir, 'page-geometry.json');
const finite = n => Number.isFinite(n) && Math.abs(n) < 100000;
function rectangle({x,y,width,height}) {
  if (![x,y,width,height].every(finite) || width <= 0 || height <= 0) throw Error('Invalid rectangle');
  return { x,y,width,height };
}
function geometry({frame,items,zoom,dx,dy}) {
  if (![dx,dy,zoom].every(finite) || zoom < 0.2 || zoom > 6 || !Array.isArray(items) || items.length > 64) {
    throw Error('Invalid page');
  }
  return { frame: rectangle(frame), dx, dy, zoom, items: items.map(item => {
    if (typeof item.id !== 'string' || !/^[a-z0-9]{1,10}-\d{1,10}$/.test(item.id)) throw Error('Invalid element');
    return { ...rectangle(item), id: item.id };
  }) };
}

if (require.main === module) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  let pending = Buffer.alloc(0);
  let last;
  process.stdin.on('data', chunk => {
    pending = Buffer.concat([pending,chunk]);
    while (pending.length >= 4) {
      const length = pending.readUInt32LE();
      if (length > 32768) process.exit(1);
      if (pending.length < length + 4) return;
      const data = geometry(JSON.parse(pending.subarray(4, length + 4)));
      pending = pending.subarray(length + 4);
      const tmp = output + '.' + process.pid;
      fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
      fs.renameSync(tmp, output);
      last = fs.statSync(output).ino;
    }
  });
  process.stdin.on('end', () => {
    if (last && fs.statSync(output, {throwIfNoEntry:false})?.ino === last) fs.unlinkSync(output);
  });
}
module.exports = { geometry };
