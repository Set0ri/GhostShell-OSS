'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Manifest paths refer to local pack files. Never treat a URL, a symlink
// outside the pack or a path through a parent directory as a sprite.
function manifestClips(dir) {
  const manifest = path.join(dir, 'manifest.json');
  const clips = Object.create(null);
  if (!fs.existsSync(manifest)) return clips;
  let sprites;
  try {
    sprites = JSON.parse(fs.readFileSync(manifest, 'utf8')).sprites;
  } catch {
    return clips;
  }
  if (!sprites || typeof sprites !== 'object' || Array.isArray(sprites)) return clips;
  const root = fs.realpathSync(dir) + path.sep;
  const files = new Map();
  for (const [key, file] of Object.entries(sprites)) {
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(key) || typeof file !== 'string'
        || !/^(?:[\w-]+\/)*[\w.-]+\.(gif|png|apng|webp)$/i.test(file)) continue;
    if (!files.has(file)) {
      const full = path.join(dir, file);
      try {
        if (!fs.statSync(full).isFile() || !fs.realpathSync(full).startsWith(root)) continue;
        files.set(file, pathToFileURL(full).href);
      } catch {
        continue; // Incomplete pack. Let filename discovery supply the fallback.
      }
    }
    clips[key.toLowerCase()] = files.get(file);
  }
  return clips;
}

// Resolve aliases once per pack load, outside the frame loop.
function collectClips(dir, entries, clips, overrides) {
  const manifest = manifestClips(dir);
  // Early editions aliased the feast to forage even after a dedicated clip
  // was added. Resolve it in this pack only, keeping explicit remaps intact.
  if (manifest.meat_feast && manifest.meat_feast === manifest.forage) {
    const feast = entries.find(entry => entry.isFile() && /^meat_feast\.gif$/i.test(entry.name));
    if (feast) manifest.meat_feast = pathToFileURL(path.join(dir, feast.name)).href;
  }
  for (const [key, url] of Object.entries(manifest)) {
    if (!clips[key]) overrides[key] ??= url;
  }
  for (const entry of entries) {
    const m = /^([a-z0-9][a-z0-9_-]*)\.(gif|apng|webp)$/i.exec(entry.name);
    if (!m || !entry.isFile() || /^preview/i.test(m[1])) continue;
    clips[m[1].toLowerCase()] ??= pathToFileURL(path.join(dir, entry.name)).href;
  }
}

// The live actor can map many gestures to one fallback. Panorama only lists
// real clips, once per file, with manifest labels ahead of filenames.
function cardClips(clips, overrides) {
  const files = new Set();
  const result = Object.create(null);
  for (const [key, url] of Object.entries({...overrides, ...clips})) {
    const target = overrides[key] || url;
    if (key === 'preview' || !/\.(gif|apng|webp)$/i.test(target) || files.has(target)) continue;
    files.add(target);
    result[key] = target;
  }
  return result;
}

module.exports = { collectClips, cardClips };
