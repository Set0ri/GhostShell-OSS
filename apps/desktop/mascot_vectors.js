'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');

// The renderer uses the logical PNG/GIF path to choose an action and its clock.
// Substitute only the bytes of matching built-ins, never custom packs or IPC reads.
function installMascotVectors(webRequest, desktop = __dirname) {
  if (!webRequest?.onBeforeRequest) return;
  const vectors = path.join(desktop, 'renderer/assets/mascots');
  const originals = path.join(desktop, '../../assets/characters');
  let files;
  try {
    files = JSON.parse(fs.readFileSync(path.join(vectors, 'index.json'), 'utf8')).files;
  } catch {
    return; // A source-only or legacy installation still has its original sprites.
  }
  const paths = new Map();
  const valid = /^ghostshell(?:_ghost)?\/(?:sheets\/)?[\w-]+\.(?:gif|png)$/;
  const svg = /^ghostshell(?:_ghost)?\/(?:sheets\/)?[\w-]+\.svg$/;
  for (const [name, entry] of Object.entries(files || {})) {
    if (!valid.test(name) || !svg.test(entry?.svg)) continue;
    const source = path.join(originals, name);
    const target = path.join(vectors, entry.svg);
    paths.set(pathToFileURL(source).href, { source, target, entry });
  }

  async function matches(file, digest) {
    const bytes = await fs.promises.readFile(file);
    return createHash('sha256').update(bytes).digest('hex') === digest;
  }
  async function resolve({ source, target, entry }) {
    try {
      const [original, traced] = await Promise.all([
        matches(source, entry.source), matches(target, entry.sha256)
      ]);
      if (original && traced) return { redirectURL: pathToFileURL(target).href };
    } catch {
      // Missing or unreadable sidecar. Use the raster requested by the client.
    }
    return {};
  }
  const urls = ['file:///*/characters/ghostshell/*', 'file:///*/characters/ghostshell_ghost/*'];
  webRequest.onBeforeRequest({ urls }, (request, callback) => {
    const item = request.resourceType === 'image' && paths.get(request.url.split(/[?#]/,1)[0]);
    if (!item) return callback({});
    item.result ??= resolve(item);
    item.result.then(callback);
  });
}

module.exports = { installMascotVectors };
