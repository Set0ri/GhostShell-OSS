'use strict';

// Only catalog local, regularly named GIFs that the pack actually supplies.
const fs = require('node:fs');
const path = require('node:path');

function readPackManifest(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) || {};
  } catch (_) {
    return {};
  }
}

function readPackClips(dir, manifest = readPackManifest(dir)) {
  try {
    const sprites = manifest && manifest.sprites;
    if (!sprites || typeof sprites !== 'object' || Array.isArray(sprites)) return null;
    const files = new Set(fs.readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isFile() && /^[a-z0-9][a-z0-9_-]*\.gif$/i.test(entry.name))
      .map(entry => entry.name));
    const clips = {};
    for (const [action, file] of Object.entries(sprites)) {
      if (/^[a-z0-9][a-z0-9_-]*$/i.test(action) && files.has(file)) {
        clips[action.toLowerCase()] = file;
      }
    }
    return clips.idle ? clips : null;
  } catch (_) {
    return null;
  }
}

// Expose transitions only when both poses and their on-disk artwork exist.
// Transition files are private to the player and stay out of the action picker.
function readPackMotion(dir, manifest, clips) {
  const spec = manifest?.motion;
  if (!clips || !spec || typeof spec !== 'object') return null;
  const poses = {}, durations = {}, bridges = {};
  const pose = s => typeof s === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(s);
  const keys = new Set();
  for (const file of new Set(Object.values(clips))) {
    const id = file.slice(0, -4);
    const pair = spec.poses?.[id];
    if (Array.isArray(pair) && pair.length === 2 && pair.every(pose)) {
      poses[file] = pair;
      keys.add(pair[0]);
      keys.add(pair[1]);
    }
    const ms = spec.durations?.[id];
    if (Number.isInteger(ms) && ms >= 80 && ms <= 30000) durations[file] = ms;
  }
  const cuts = {};
  for (const [from, targets] of Object.entries(spec.cuts || {})) {
    if (!poses[from + '.gif'] || !Array.isArray(targets)) continue;
    for (const to of targets) {
      if (typeof to === 'string' && poses[to + '.gif']) cuts[from + '.gif>' + to + '.gif'] = true;
    }
  }
  const files = new Set();
  // Chromium stretches very short GIF delays. A declared WebP sibling can
  // carry the same performance with millisecond timing and a GIF fallback.
  const alternates = {};
  const timedWebp = Object.keys(manifest.checksums || {}).filter(file => /^[a-z0-9_-]+\.webp$/i.test(file));
  if (timedWebp.length || (Array.isArray(spec.bridges) && spec.bridges.length)) {
    try {
      for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        if (f.isFile()) files.add(f.name);
      }
    } catch (_) {
      // A pack can be uninstalled while the catalog is being refreshed.
      return null;
    }
  }
  const declared = new Set(timedWebp);
  const step = b => ({
    file: b.webp === b.file.slice(0, -4) + '.webp' && declared.has(b.webp) && files.has(b.webp)
      ? b.webp : b.file,
    ms: b.ms
  });
  let phaseAware = false;
  for (const b of Array.isArray(spec.bridges) ? spec.bridges : []) {
    if (!keys.has(b?.from) || !keys.has(b?.to) || !files.has(b.file) ||
        !/^[a-z0-9_-]+\.gif$/.test(b.file) || !Number.isInteger(b.ms) || b.ms < 40 || b.ms > 500) continue;
    const bridge = step(b);
    // Variants are outgoing source times, never extra action keys. An
    // incomplete variant is optional and cannot invalidate the base GIF.
    for (const v of Array.isArray(b.phases) ? b.phases.slice(0, 8) : []) {
      if (!pose(v?.source)) continue;
      const source = v.source + '.gif';
      if (poses[source]?.[1] !== b.from || !durations[source] || !Number.isInteger(v.at) ||
          v.at <= 0 || v.at >= durations[source] || v.ms !== b.ms ||
          !files.has(v.file) || !/^[a-z0-9_-]+\.gif$/.test(v.file)) continue;
      (bridge.phases ||= []).push({ source, at: v.at, ...step(v) });
      phaseAware = true;
    }
    bridges[b.from + '>' + b.to] = bridge;
  }
  // A form is a timed replacement for the same physical action, with the
  // same clock. Only expose declared siblings of real, timed root clips.
  const forms = {};
  for (const file of timedWebp) {
    const match = /^(baby|adult|ancient|legendary)--([a-z0-9_]+)\.webp$/.exec(file);
    if (match && files.has(file) && durations[match[2] + '.gif']) {
      (forms[match[1]] ||= {})[match[2] + '.gif'] = file;
    }
    const gif = file.slice(0, -5) + '.gif';
    if (durations[gif] && files.has(file)) alternates[gif] = file;
  }
  for (const age of Object.keys(forms)) {
    if (!forms[age]['idle.gif']) delete forms[age];
  }
  // Reversible transformations share the base shell's action names and clock.
  // Keep them separate from age progression. Ignore partial or undeclared takes.
  const transformations = [];
  if (!Object.keys(forms).length && Array.isArray(spec.transformations)) {
    const required = ['idle', 'theme_transform', 'theme_move', 'theme_attack'].map(key => clips[key]);
    for (const item of spec.transformations) {
      const id = item?.id, name = item?.name;
      if (typeof id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) ||
          id.length > 48 || ['base', 'baby', 'adolescent', 'adult', 'ancient', 'legendary'].includes(id) ||
          id in forms || id === 'prototype') continue;
      if (typeof name !== 'string' || !name.trim() || name.length > 72 || /[<>&"'\x00-\x1f]/.test(name)) continue;
      const art = {};
      for (const gif of Object.keys(durations)) {
        const file = 'form-' + id + '--' + gif.slice(0, -4) + '.webp';
        if (declared.has(file) && files.has(file)) art[gif] = file;
      }
      if (new Set(required).size !== required.length || !required.every(file => art[file])) continue;
      forms[id] = art;
      const entry = { id, name: name.trim() };
      if (['challenge', 'focus', 'celebrate', 'explore'].includes(item.cue)) entry.cue = item.cue;
      transformations.push(entry);
    }
  }
  // Opt in by action name. Only actual timed clips can set the idle clock.
  const idleVariants = new Set();
  if (Array.isArray(spec.idleVariants) && durations[clips.idle]) {
    idleVariants.add(clips.idle);
    for (const key of spec.idleVariants.slice(0, 16)) {
      if (!pose(key) || !Object.hasOwn(clips, key)) continue;
      const file = clips[key];
      if (durations[file]) idleVariants.add(file);
    }
  }
  const sequences = {};
  // Packs can extend reviewed floor sequences using roles. Never evaluate pack code.
  for (const family of ['habit','rest','explore']) {
    const list = spec.sequences?.[family];
    if (!Array.isArray(list)) continue;
    const valid = list.slice(0,32).filter(seq => Array.isArray(seq) && seq.length && seq.length <= 6 &&
      seq.every(role => pose(role) && !['climb','pull_up','ledge_dangle'].includes(role)));
    if (valid.length) sequences[family] = valid;
  }
  return { poses, durations, cuts, bridges,
    ...(transformations.length ? { transformations } : {}),
    ...(phaseAware ? { phaseAware } : {}),
    ...(spec.overheadGrip === true && clips.ceiling && clips.climb_ceiling ? { overheadGrip: true } : {}),
    ...(Object.keys(sequences).length ? { sequences } : {}), ...(Object.keys(alternates).length ? { alternates } : {}),
    ...(idleVariants.size > 1 ? { idleVariants: [...idleVariants] } : {}),
    ...(Object.keys(forms).length ? { forms } : {}), floatOnFall: spec.floatOnFall === true && !!clips.balloon };
}

module.exports = { readPackClips, readPackManifest, readPackMotion };
