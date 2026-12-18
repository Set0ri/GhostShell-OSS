'use strict';
// Prefer the checkout's own history. A shallow checkout can use the pinned public tree.
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const revision = 'b1b96bbf87ae8b2686981beab661c64432351b60';
const root = path.resolve(__dirname, '../../..');
const folder = 'apps/desktop/renderer/assets/shelldex/hatch';

async function restore(name, digest) {
  if (!/^[a-z-]+\.webp$/.test(name)) throw new Error('Invalid hatch filename');
  const relative = 'desktop_electron/renderer/assets/shelldex/hatch/' + name;
  const target = path.join(root, folder, name);
  let data;
  const exists = fs.existsSync(target);
  if (exists) {
    data = fs.readFileSync(target);
  } else {
    const git = spawnSync('git', ['show', revision + ':' + relative], { cwd: root, maxBuffer: 2 ** 22 });
    if (git.status === 0) data = git.stdout;
    else {
      const url = 'https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/' + revision + '/' + relative;
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(name + ' download failed (' + response.status + ')');
      data = Buffer.from(await response.arrayBuffer());
    }
  }
  if (createHash('sha256').update(data).digest('hex') !== digest) throw new Error('Hatch checksum mismatch for ' + name);
  if (!exists) fs.writeFileSync(target, data, { flag: 'wx' });
}
Promise.all(Object.entries(require('./hatch.json')).map(([name, digest]) => restore(name, digest)))
  .catch(error => { console.error(error); process.exitCode = 1; });
