'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {ShellDex, validate, read, source, snapshot, mergeCatalog, install} = require('../shelldex_registry');
const catalog = read(snapshot);
const entry = catalog.shells[0];
function temp(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'shelldex-test-'));
  t.after(() => fs.rmSync(folder, {recursive:true, force:true}));
  return folder;
}
function registry(...shells) {
  return {...catalog, shells, count:shells.length};
}

test('both GitHub names resolve to the same canonical, verified archive URLs', () => {
  assert.equal(source, 'https://raw.githubusercontent.com/Set0ri/Shelldex/main/registry.json');
  assert.equal(catalog.repository, 'https://github.com/Set0ri/Shelldex');
  const prior = JSON.parse(JSON.stringify(catalog).replaceAll('Set0ri/Shelldex', 'Set0ri/GhostShell-shell-packs'));
  assert.deepEqual(validate(prior), catalog);
  assert.throws(() => validate({...prior, repository:prior.repository + '-copy'}));
  for (const row of [prior.shells.find(x => x.downloadUrl.includes('/zips/')),
                     prior.shells.find(x => x.downloadUrl.includes('/releases/'))]) {
    const downloadUrl = row.downloadUrl.replace('Set0ri/', 'another-owner/');
    assert.throws(() => validate(registry({...row, downloadUrl})), /location/);
  }
});

test('the public snapshot has no private rows, executable metadata or default lineup', () => {
  assert.deepEqual(require(snapshot), catalog);
  const local = { ...entry, localOnly:true, downloadUrl:'' };
  const clean = validate(registry({...entry, installed:true, starter:true, assetBasePath:'/tmp', capabilities:{}}));
  assert.deepEqual(clean.shells, [entry]);
  assert.deepEqual(mergeCatalog(catalog, registry(local), new Set()).shells[0], local);
  assert(!mergeCatalog(catalog, registry(), new Set([entry.slug])).shells.some(s => s.slug === entry.slug));
  const assets = path.resolve(__dirname, '../../assets/characters');
  assert(fs.existsSync(path.join(assets, 'ghostshell/idle.gif')));
  assert(!catalog.shells.some(s => fs.existsSync(path.join(assets, s.slug))));
});

test('reject unknown origins, corrupt rows, collisions and markup', () => {
  const previewRef = 'a'.repeat(40);
  assert.equal(validate(registry({...entry, previewRef})).shells[0].previewRef, previewRef);
  for (const change of [{localOnly:true}, {downloadUrl:'https://example.com/pack.zip'},
    {previewRef:'https://example.com/preview.png'}, {previewRef:'../x'},
    {downloadUrl:entry.downloadUrl+'?override'}, {slug:'../x'}, {name:'<img>'}, {id:'ghostshell_shimeji'},
    {sha256:'fff'}, {sizeBytes:-1}, {palette:{bg:'url(test)'}}]) {
    assert.throws(() => validate(registry({...entry,...change})));
  }
  assert.throws(() => validate(registry(entry,entry)));
  assert.throws(() => validate({...catalog, count:0}));
});

test('refresh is deduplicated and invalid or offline responses keep the last valid cache', async t => {
  const profile = temp(t);
  const store = new ShellDex(profile);
  assert.deepEqual(store.current(), catalog);
  let requests = 0;
  const fetchFixture = async url => {
    requests++;
    assert.equal(url, source);
    return Response.json(registry(entry));
  };
  await Promise.all([store.refresh(fetchFixture), store.refresh(fetchFixture)]);
  assert.equal(requests, 1);
  await assert.rejects(store.refresh(async () => Response.json({})));
  await assert.rejects(store.refresh(async () => { throw Error('offline'); }));
  assert.deepEqual(new ShellDex(profile).current(), registry(entry));
  fs.writeFileSync(store.cache, '{');
  assert.deepEqual(new ShellDex(profile).current(), catalog);
});

test('install streams verified data, validates the extracted pack and preserves existing files', async t => {
  const profile = temp(t);
  const dest = path.join(profile,'installed');
  const archive = path.join(profile, 'test.zip');
  function make(slug,extra = 'notes.txt') {
    execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', [
      'import sys, zipfile, json',
      'with zipfile.ZipFile(sys.argv[1],"w") as z:',
      ' z.writestr("manifest.json", json.dumps(dict(slug=sys.argv[2], schema_version=1)))',
      ' for key in ["idle","walk","run"]: z.writestr(key+".gif", b"GIF89a")',
      ' z.writestr(sys.argv[3],"note")'
    ].join('\n'), archive, slug, extra]);
    const bytes = fs.readFileSync(archive);
    return {...entry, sizeBytes:bytes.length, sha256:createHash('sha256').update(bytes).digest('hex')};
  }
  await assert.rejects(install(make('wrong'), dest, archive), /Wrong shell/);
  await assert.rejects(install(make(entry.slug,'../outside.txt'), dest, archive), /Unsafe pack/);
  await assert.rejects(install(make(entry.slug,'run.js'), dest, archive), /Unsupported/);
  const pack = make(entry.slug);
  await assert.rejects(install({...pack,sha256:'0'.repeat(64)}, dest, archive), /mismatch/);
  await assert.rejects(install({...pack,sizeBytes:1}, dest, archive), /size/);
  assert.deepEqual(fs.readdirSync(dest), []);
  await install(pack, dest, null, async url => {
    assert.equal(url, pack.downloadUrl);
    return new Response(fs.readFileSync(archive));
  });
  assert.deepEqual(fs.readdirSync(dest), [pack.slug]);
  await assert.rejects(install(pack, dest, archive), /already installed/);
  const file = path.join(dest,pack.slug,'manifest.json');
  assert.equal(JSON.parse(fs.readFileSync(file)).slug, pack.slug);
});

test('signed app playback resolves an installed pack from the user profile', () => {
  const data = require('../renderer/js/data');
  const slug = 'community_fixture';
  const base = 'file:///path%20with%20spaces/packs/'+slug;
  data.applyShellCatalog({shells:[{slug, name:'Community fixture', id:slug+'_shimeji',
    assetBasePath:base, packSource:'installed', installed:true}]});
  const shell = data.ALL_COMPANIONS.find(s => s.assetDir === slug);
  assert.equal(data.getShellAssetBasePath(shell), base);
  assert.equal(data.isCompanionAssetAvailable(shell), true);
});

test('upgrading a portable library keeps downloaded and authored paths separate', () => {
  const data = require('../renderer/js/data');
  const packBase = require('node:url').pathToFileURL(path.resolve(os.tmpdir(), 'Old profile', 'packs')).href;
  const slug = 'upgrade_fixture';
  const module = {slug, id:slug + '_shimeji', name:'Upgrade fixture', installed:true, packBase};
  data.registerModularShellCatalog([{...module, packSource:'local_imported'}]);
  assert.equal(data.getShellAssetBasePath(slug), packBase + '/local_imported/' + slug);
  data.registerModularShellCatalog([{...module, packSource:'installed'}]);
  assert.equal(data.getShellAssetBasePath(slug), packBase + '/installed/' + slug);
});
