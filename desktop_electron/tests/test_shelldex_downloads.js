'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {readCatalog, install} = require('../../shared/shelldex.cjs');
const {listShellModules} = require('../../apps/desktop/alternate/platform_hal');
const catalog = require('../../packs/registry.json');
const registered = new Set(listShellModules().modules.map(entry => entry.slug));
assert.deepEqual(registered, new Set(catalog.shells.map(entry => entry.slug)));
assert.equal(registered.size, catalog.count);
assert.deepEqual(catalog, require('../../assets/store_previews/registry.json'));

async function verify() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'shelldex-'));
  const root = path.join(base, 'app');
  const packs = path.join(root, 'packs');
  const folder = path.join(base, 'Shelldex', 'zips');
  const zip = path.join(folder, 'demo.zip');
  const registry = path.join(packs, 'registry.json');
  const write = sha256 => fs.writeFileSync(registry, JSON.stringify({
    shells: [{slug:'demo', sha256, sizeBytes:fs.statSync(zip).size}]
  }));
  try {
    fs.mkdirSync(folder, {recursive:true});
    fs.mkdirSync(packs, {recursive:true});
    execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', [
      'import json,sys,zipfile',
      'with zipfile.ZipFile(sys.argv[1], "w") as f:',
      '    f.writestr("manifest.json",json.dumps({"slug":"demo"}))',
      '    f.write(sys.argv[2],"idle.gif")'
    ].join('\n'), zip, path.resolve(__dirname,'../../assets/characters/ghostshell/idle.gif')]);
    write('0'.repeat(64));
    assert.equal(readCatalog(root).modules.length, 1);
    await assert.rejects(install(root, 'demo'), /SHA-256/);
    await assert.rejects(install(root, 'missing'), /entry/);
    assert(!fs.existsSync(path.join(packs, 'installed', 'demo')));
    write(createHash('sha256').update(fs.readFileSync(zip)).digest('hex'));
    const originalEntries = fs.readdirSync(packs);
    const profile = path.join(base, 'Profile name', 'packs');
    const profileDir = await install(root, 'demo', profile);
    assert(fs.existsSync(path.join(profileDir, 'idle.gif')));
    assert.deepEqual(fs.readdirSync(packs), originalEntries);
    assert(!fs.existsSync(path.join(packs, 'installed', 'demo')));
    const data = require('../renderer/js/data.js');
    const packBase = require('node:url').pathToFileURL(profile).href;
    data.registerModularShellCatalog([{slug:'demo', name:'Demo', packBase}]);
    data.markPackInstalled('demo');
    assert.equal(data.getShellAssetBasePath('demo'), packBase + '/installed/demo');
    const dir = await install(root, 'demo');
    assert(fs.existsSync(path.join(dir, 'idle.gif')));
    await assert.rejects(install(root, 'demo'), /already installed/);
    assert.equal(fs.readdirSync(packs).filter(n=>n.startsWith('.shelldex-')).length, 0);
  } finally {
    fs.rmSync(base, {recursive:true,force:true});
  }
}
verify().catch(e=>{console.error(e);process.exitCode=1});
