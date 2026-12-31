'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {ShellDex, validate, read, source, snapshot, mergeCatalog, install, cardMetadata, previewAction} = require('../shelldex_registry');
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

test('Shelldex accepts the former registry name and returns canonical GitHub URLs', () => {
  assert.equal(source, 'https://raw.githubusercontent.com/Set0ri/Shelldex/main/registry.json');
  const prior = JSON.parse(JSON.stringify(catalog).replaceAll('Set0ri/Shelldex/', 'Set0ri/GhostShell-shell-packs/'));
  prior.repository = 'https://github.com/Set0ri/GhostShell-shell-packs';
  assert.deepEqual(validate(prior), catalog);
  assert.throws(() => validate({...prior, repository: prior.repository + '-copy'}));
  for (const row of [prior.shells.find(x => x.downloadUrl.includes('/zips/')),
                     prior.shells.find(x => x.downloadUrl.includes('/releases/'))]) {
    assert.throws(() => validate(registry({...row, downloadUrl:row.downloadUrl.replace('Set0ri/', 'another-owner/')})));
  }
});

test('the public snapshot has no private rows, executable metadata or default lineup', () => {
  assert.deepEqual(require(snapshot), catalog);
  const local = { ...entry, localOnly:true, downloadUrl:'' };
  const clean = validate(registry({...entry, installed:true, starter:true, assetBasePath:'/tmp', capabilities:{}}));
  assert.deepEqual(clean.shells, [entry]);
  assert.deepEqual(mergeCatalog(catalog, registry(local), new Set()).shells[0], local);
  assert(!mergeCatalog(catalog, registry(), new Set([entry.slug])).shells.some(s => s.slug === entry.slug));
  const assets = path.resolve(__dirname, '../../../assets/characters');
  assert(fs.existsSync(path.join(assets, 'ghostshell/idle.gif')));
  // Only these bundled GIF starters have an optional HD upgrade under the same ID.
  const upgrades = catalog.shells.filter(s => fs.existsSync(path.join(assets, s.slug)));
  assert.deepEqual(upgrades.map(s => s.slug).sort(), ['kaajal', 'mother']);
});

test('Brio defaults to Lantern Ink and keeps Classic available on the same card', () => {
  const styles = require('../../../shared/shelldex/variants');
  const prints = require('../../../shared/mobile/prints/community.json');
  const editions = catalog.shells.filter(row => row.family === 'Brio');
  assert.equal(editions.length, 2);
  const ink = editions.find(row => row.slug === 'brio_lantern_ink');
  const classic = editions.find(row => row.slug === 'brio_24fps');
  for (const rows of [[classic, ink], [ink, classic]]) {
    const groups = styles.group(rows, null, null, () => true);
    assert.equal(groups.length, 1);
    const [brio] = groups;
    assert.equal(brio.current, ink);
    assert.deepEqual(brio.members.map(({id, slug, variation}) => {
      assert.equal(styles.key(id), 'Brio');
      assert.equal(styles.lookup(id).style, variation);
      return [id, variation, prints[slug].number];
    }), [
      ['brio_lantern_ink_shimeji', 'Lantern Ink', 101],
      ['brio_24fps_shimeji', 'Classic', 85],
    ]);
    assert.match(styles.portraits(brio), /Brio · Lantern Ink" aria-pressed="true"/);
  }
  assert.equal(styles.group(editions, classic.id)[0].current, classic);
  assert.equal(styles.group(editions, null, row => row === classic)[0].current, classic);
  assert.equal(styles.group([classic])[0].current, classic);
});

test('Mote editions share a picker while retaining their own selection and card number', () => {
  const styles = require('../../../shared/shelldex/variants');
  const prints = require('../../../shared/mobile/prints/community.json');
  const editions = catalog.shells.filter(row => row.family === 'Mote');
  assert.equal(editions.length, 2);
  for (const active of editions) {
    const groups = styles.group([...editions].reverse(), active.id);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].current.id, active.id);
    assert.deepEqual(groups[0].members.map(({id, slug, variation}) => {
      assert.equal(styles.key(id), 'Mote');
      assert.equal(styles.lookup(id).style, variation);
      return [id, variation, prints[slug].number];
    }), [
      ['mote_24fps_shimeji', 'Classic', 84],
      ['mote_ginkgo_shimeji', 'Ginkgo', 102],
    ]);
  }
});

test('included and downloadable Orbi styles agree with their respective app characters', () => {
  const styles = require('../../../shared/shelldex/variants');
  const orbis = [...catalog.included, ...catalog.shells].filter(row => row.slug.startsWith('orbi_'));
  assert.equal(orbis.length, 4);
  for (const {id, family, variation} of orbis) {
    assert.equal(family, styles.lookup(id).name);
    assert.equal(variation, styles.lookup(id).style);
  }
  for (const variation of [undefined, '<img>', '']) {
    assert.throws(() => validate({...catalog, included:[{...orbis[0], variation}]}), /Invalid ShellDex variation/);
  }
});

test('local playback approval follows only the installed, matching archive across refreshes', async t => {
  const store = new ShellDex(temp(t));
  const pending = {...entry, status:'Playback pending'};
  const local = {shells:[{...entry, localOnly:true, name:'Studio', status:'Approved'}]};
  const browse = (available = new Set([entry.slug])) =>
    store.community(local, available, new Set()).find(shell => shell.slug === entry.slug);
  await store.refresh(async () => Response.json(registry(pending)));
  assert.deepEqual(browse(), {...pending, status:'Approved'});
  assert.deepEqual(browse(new Set()), pending);
  assert.equal(store.current().shells[0].status, 'Playback pending');
  const updated = {...pending, sha256:'a'.repeat(64)};
  await store.refresh(async () => Response.json(registry(updated)));
  assert.deepEqual(browse(), updated);
  const flagged = {...pending, status:'Needs work'};
  await store.refresh(async () => Response.json(registry(flagged)));
  assert.deepEqual(browse(), flagged);
});

test('one catalog covers included artwork, downloads and locally installed private shells', async t => {
  const store = new ShellDex(temp(t));
  const builtin = catalog.included.find(row => row.slug === 'aria');
  assert.equal(builtin.id, 'toko_shimeji');
  const extra = {slug:'my_private_shell', id:'my_private_shell_shimeji', localOnly:true};
  const local = {shells:[extra, {...entry, localOnly:true, name:'Another name'}]};
  const installed = new Set([entry.slug, extra.slug]);
  const folders = new Set(catalog.included.map(row => row.slug));
  const all = store.community(local, installed, folders);
  assert.equal(all.length, catalog.count + folders.size + 1);
  assert.equal(all.find(row => row.slug === entry.slug).name, entry.name);
  assert.equal(all.find(row => row.id === builtin.id).downloadUrl, undefined);
  assert(!store.community(local, new Set(), folders).some(row => row.slug === extra.slug));
  const {included, ...legacy} = registry(entry);
  await store.refresh(async () => Response.json(legacy));
  assert.equal(store.community(local, installed, folders).length, folders.size + 2);
  assert(!fs.readFileSync(store.cache, 'utf8').includes(extra.slug));
  for (const invalid of [{...builtin, id:entry.id}, {...builtin, slug:entry.slug},
    {...builtin, downloadUrl:entry.downloadUrl}, {...builtin, localOnly:true}, {...builtin, name:'<img>'}]) {
    assert.throws(() => validate({...legacy, included:[invalid]}));
  }
});

test('a stale catalog keeps installed starters visible without restoring withdrawn downloads', async t => {
  const store = new ShellDex(temp(t));
  const next = catalog.shells.find(row => row.previewRef && row.slug !== entry.slug);
  const installed = {slug:next.slug, id:next.id, name:'Installed edition', bundled:true};
  const local = {shells:[installed, {slug:'personal', bundled:true}]};
  const onDisk = new Set([next.slug, 'personal']);
  const browse = () => store.community(local, onDisk, new Set());
  const older = registry(entry);
  delete older.included;
  fs.writeFileSync(store.cache, JSON.stringify(older));
  const rows = browse();
  const offline = rows.find(row => row.slug === next.slug);
  assert.equal(offline?.name, installed.name);
  assert.equal(offline.localOnly, true);
  assert.equal(offline.downloadUrl, undefined);
  assert(!rows.some(row => row.slug === 'personal'));
  assert(!store.current().shells.some(row => row.slug === next.slug));
  assert(!store.community(local, new Set(), new Set()).some(row => row.slug === next.slug));
  await store.refresh(async () => Response.json(registry(entry, next)));
  assert.deepEqual(browse().filter(row => row.slug === next.slug), [next]);
});

test('a different archive or slug never inherits action samples or generation credits', () => {
  const index = require('../shelldex_credits.json');
  const original = catalog.shells.find(row => index[row.sha256]?.generation?.animation_pipeline);
  const meta = cardMetadata(original);
  assert(meta.actions.includes('idle'));
  assert(meta.rangeActions.length && meta.rangeActions.every(k => meta.actions.includes(k)));
  assert(meta.generation.animation_pipeline);
  for (const change of [{sha256:'f'.repeat(64)}, {slug:'different'}]) {
    const updated = cardMetadata({...original, ...change, actions:undefined, generation:undefined});
    assert.deepEqual(updated.rangeActions, []);
    assert.deepEqual(updated.generation, {});
    assert.deepEqual(updated.actions, []);
  }
  const extra = {previewRef:'b'.repeat(40), previewActions:['walk','wave'], tags:['watercolor'],
    generation:{image_model:'Example 2', image_tool:'Studio', unsafe:'discard'}};
  const published = cardMetadata(validate(registry({...entry,...extra})).shells[0]);
  assert.equal(published.generation.image_model, 'Example 2');
  assert.equal(published.generation.unsafe, undefined);
  assert.deepEqual(published.previewActions, ['walk','wave']);
  assert.deepEqual(published.tags, ['watercolor']);
});

test('Panorama only shows evolution forms for the matching edition', () => {
  const growth = require('../renderer/js/shell_growth');
  const evolving = catalog.shells.filter(row => cardMetadata(row).formCount);
  assert.deepEqual(new Set(evolving.map(row => row.id)), new Set(growth.names.keys()));
  for (const row of evolving) {
    assert.equal(cardMetadata(row).formCount, growth.stages.length);
    assert.equal(cardMetadata({...row, sha256:'0'.repeat(64)}).formCount, undefined);
  }
});

test('only the indexed Oden archive keeps the original sizes of long growth clips', () => {
  const oden = catalog.shells.find(row => row.slug === 'nightlight_pastoral_hd');
  const meta = cardMetadata(oden);
  assert.equal(meta.originalSizes, true);
  assert.ok(Number.isSafeInteger(meta.downloads) && meta.downloads >= 0);
  assert.equal(meta.formCount, 5);
  assert.ok(meta.actions.includes('ledge_sit'));
  assert.equal(cardMetadata({...oden, sha256:'0'.repeat(64), originalSizes:true}).originalSizes, false);
  assert.equal(cardMetadata({...oden, slug:'another_shell'}).originalSizes, false);
  assert.equal(cardMetadata({...oden, resolutions:[{height:512}]}).originalSizes, false);
});

test('Panorama counts matching release downloads, distinguishes zero, and retains offline data', async t => {
  const store = new ShellDex(temp(t));
  const row = catalog.shells.find(p => cardMetadata(p).downloads != null);
  assert.ok(row);
  const asset = {name:row.slug + '.zip', browser_download_url:row.downloadUrl,
    size:row.sizeBytes, digest:'sha256:' + row.sha256, download_count:0};
  const count = () => cardMetadata(row, store.downloads).downloads;
  const bundled = count();
  let requests = 0;
  const fixture = async url => {
    assert.equal(new URL(url).hostname, 'api.github.com');
    requests++;
    return Response.json([{assets:[asset]}]);
  };
  await Promise.all([store.refreshDownloads(fixture), store.refreshDownloads(fixture)]);
  assert.equal(requests, 1);
  assert.equal(count(), 0);
  for (const change of [{sha256:'0'.repeat(64)}, {slug:'other'}, {downloadUrl:row.downloadUrl + '.old'}]) {
    assert.equal(cardMetadata({...row,...change},store.downloads).downloads, undefined);
  }
  for (const change of [{size:1}, {digest:null}, {download_count:-1}, {download_count:'77'}]) {
    store.downloads.assets.set(row.downloadUrl, {...asset,...change});
    assert.equal(count(), bundled);
  }
  assert.equal(cardMetadata({slug:'local',download_count:12345}).downloads, undefined);
});

test('previews reject unexpected URLs, ranges, responses and bytes before decoding', async () => {
  const [key] = cardMetadata(entry).rangeActions;
  const noFetch = () => assert.fail('Unexpected request');
  await assert.rejects(previewAction(entry, '../walk', noFetch), /Unknown preview/);
  await assert.rejects(previewAction({...entry, downloadUrl:'https:\/\/example.com'}, key, noFetch), /location/);
  let cancelled = false;
  await assert.rejects(previewAction(entry, key, async () => ({
    status:200, body:{cancel() { cancelled = true; }}
  })), /Partial previews/);
  assert(cancelled);
  await assert.rejects(previewAction(entry, key, async (url, options) => {
    assert.equal(url,entry.downloadUrl);
    const range = options.headers.Range.slice(6);
    const [start,end] = range.split('-').map(Number);
    assert(end - start < 1536 * 1024);
    return new Response(Buffer.alloc(end - start + 1), {status:206, headers:{
      'content-range':'bytes ' + range + '/' + entry.sizeBytes
    }});
  }), /checksum/);
});

test('reject unknown origins, corrupt rows, collisions and markup', () => {
  const previewRef = 'a'.repeat(40);
  assert.equal(validate(registry({...entry, previewRef})).shells[0].previewRef, previewRef);
  for (const change of [{localOnly:true}, {downloadUrl:'https://example.com/pack.zip'},
    {previewRef:'https://example.com/preview.png'}, {previewRef:'../x'},
    {previewRef, previewActions:['../jump']}, {previewActions:['walk']}, {actions:['walk.gif']},
    {tags:['<img>']}, {generation:{image_model:'<script>'}},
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
      'import sys, zipfile, json, base64',
      'with zipfile.ZipFile(sys.argv[1],"w") as z:',
      ' z.writestr("manifest.json", json.dumps(dict(slug=sys.argv[2], schema_version=1)))',
      ' for key in ["idle","walk","run"]: z.writestr(key+".gif", base64.b64decode("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="))',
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
  const progress = [];
  await install(pack, dest, null, async url => {
    assert.equal(url, pack.downloadUrl);
    return new Response(fs.readFileSync(archive));
  }, undefined, (done, total, phase = 'prepare') => progress.push({done, total, phase}));
  assert.deepEqual([...new Set(progress.map(e => e.phase))], ['download','unpack','prepare','ready']);
  assert.deepEqual(progress[0], {done:0, total:pack.sizeBytes, phase:'download'});
  assert.equal(progress.filter(e => e.phase === 'download').at(-1).done, pack.sizeBytes);
  assert.deepEqual(progress.at(-1), {done:1,total:1,phase:'ready'});
  assert.deepEqual(fs.readdirSync(dest), [pack.slug]);
  await assert.rejects(install(pack, dest, archive), /already installed/);
  const file = path.join(dest,pack.slug,'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(file));
  assert.equal(manifest.slug, pack.slug);
  assert.equal(manifest.resolution.height, 1440);
  assert.equal(manifest.resolution.upscaled, true);
  for (const action of ['idle','walk','run']) for (const ext of ['webp','gif']) {
    const name = action + '.' + ext;
    const bytes = fs.readFileSync(path.join(dest,pack.slug,name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.checksums[name]);
    const m = await require('sharp')(bytes).metadata();
    assert.equal(m.width,1440);
    assert.equal(m.height,1440);
    assert.equal(m.format,ext);
  }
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

test('resizing an installed shell releases the source and output handles and preserves playback', async t => {
  const {saveCopy} = require('../shell_resolution');
  const parent = temp(t);
  const dir = path.join(parent, 'demo');
  fs.mkdirSync(dir);
  const source = path.join(dir, 'idle.gif');
  const original = fs.readFileSync(path.resolve(__dirname, '../../../assets/characters/ghostshell/idle.gif'));
  fs.writeFileSync(source, original);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({slug:'demo',sprites:{idle:'idle.gif'}}));
  const before = await require('sharp')(original, {animated:true}).metadata();
  const result = await saveCopy(dir, parent, 'demo', 512);
  assert.equal(result.height, 512);
  const copy = path.join(parent, 'demo-512p');
  await assert.rejects(saveCopy(dir, parent, 'demo', 512), /already exists/);
  assert.deepEqual(fs.readFileSync(source), original);
  for (const file of [source, path.join(copy,'idle.gif'), path.join(copy,'idle.webp')]) {
    fs.renameSync(file, file + '.moved');
    fs.renameSync(file + '.moved', file);
    const m = await require('sharp')(fs.readFileSync(file), {animated:true}).metadata();
    assert.equal(m.pages, before.pages);
    assert.deepEqual(m.delay, before.delay);
  }
});

test('optional classics install verified actions without admitting retired or unknown packs', async t => {
  const {classics, installClassic} = require('../shelldex_classics');
  const dest = temp(t);
  assert.deepEqual([...classics.keys()].sort(), ['antigravity','cyber_ta','cyra','ignis','starlight_witch','viper']);
  for (const {row, files} of classics.values()) {
    assert.ok(['walk','run','idle'].every(s => row.actions.includes(s)));
    for (const file of files) {
      const data = fs.readFileSync(path.join(__dirname,'../../../assets',file));
      assert.equal(createHash('sha256').update(data).digest('hex'), require('../../../assets/PROVENANCE.json').assets[file].sha256);
    }
  }
  await assert.rejects(installClassic('vesper', dest, 256), /Missing classic/);
  await assert.rejects(installClassic('cyra', dest, 256, null, async () => new Response('bad')), /mismatch/);
  assert.deepEqual(fs.readdirSync(dest), []);
  const row = classics.get('cyra').row;
  const result = await installClassic('cyra', dest, 512, null, async url => {
    assert.ok(url.startsWith('https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/' + row.classicRef + '/assets/characters/cyra/'));
    return new Response(fs.readFileSync(path.join(__dirname, '../../../assets/characters/cyra',path.basename(url))));
  });
  assert.equal(result.actions, row.actions.length);
  const clips = require('../pack_clips').readPackClips(path.join(dest,'cyra'));
  assert.deepEqual(Object.keys(clips).sort(), [...row.actions].sort());
});
