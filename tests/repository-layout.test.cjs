'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const registry = require('../shared/shelldex');
const {editionStats} = require('../tools/catalog/shelldex-stats.cjs');
const {projectCatalog} = require('../shared/shelldex/card/catalog.cjs');
const panorama = require('../shared/shelldex/card/panorama');

test('card serials and art survive a registry reorder, including aliases and evolving cards', () => {
  const catalog = registry.read(registry.snapshot);
  const growth = require('../apps/desktop/renderer/js/shell_growth');
  const actual = projectCatalog({...catalog, shells:[...catalog.shells].reverse()}, growth);
  const prints = require('../shared/shelldex/card/prints');
  assert.equal(prints, require('../apps/desktop/renderer/js/components/shelldex_prints'));
  assert.equal(actual.index.aria.art, prints.get('toko_shimeji').art);
  assert.deepEqual(actual.community.nightlight_pastoral_hd.evolutionLevels, growth.stages.map(s => s.level));
  for (const key of ['index', 'community']) {
    assert.deepEqual(JSON.parse(JSON.stringify(actual[key])), require('../shared/mobile/prints/' + key + '.json'));
  }
  assert.throws(() => projectCatalog({...catalog, shells:[{slug:'unassigned_fixture'}]}, growth), /unique card number/);
});

test('native and desktop Panorama share the same preview order and tray priorities', () => {
  assert.deepEqual(require('../shared/shelldex/panorama.json'), panorama.layout);
  assert.deepEqual(panorama.previews(['walk', 'custom', 'wave', 'walk']), ['idle','wave','walk','custom']);
  assert.deepEqual(panorama.highlights({downloads:0, actions:12, clips:53, forms:5, nature:'Bold'}),
    [['downloads',0], ['actions',12], ['forms',5]]);
  assert.deepEqual(panorama.highlights({downloads:-1, actions:0, clips:5, forms:1, signature:'Jump'}),
    [['clips',5], ['signature','Jump']]);
  assert.deepEqual(panorama.highlights({review:'Unspecified'}), []);
});

test('old desktop entry points delegate to the shared implementations', () => {
  assert.equal(require('../apps/desktop/pack_clips'), require('../shared/pack-format'));
  assert.equal(require('../apps/desktop/agent.cjs').rpc, require('../integrations/mcp/protocol.cjs').rpc);
  const desktop = require('../apps/desktop/shelldex_registry');
  for (const name of ['validate', 'read', 'save', 'pull', 'releaseAssets', 'releaseCount']) {
    assert.equal(desktop[name], registry[name], name);
  }
  assert.equal(registry.snapshot, path.resolve(__dirname, '../shared/shelldex/registry.json'));
});

test('all bundled shells have a mobile print and a playable idle', () => {
  const catalog = registry.read(registry.snapshot);
  const prints = require('../shared/mobile/prints/index.json');
  const community = require('../shared/mobile/prints/community.json');
  const installed = require('../apps/desktop/agent.cjs').library();
  // An offline starter with a downloadable HD edition has one card in index.
  const {editionForPack} = require('../apps/desktop/renderer/js/shell_roster');
  const upgrades = catalog.shells.filter(row => editionForPack(row.slug)?.bundled);
  const bundled = [...catalog.included, ...upgrades].map(row => row.slug);
  assert.deepEqual(Object.keys(prints).sort(), bundled.sort());
  assert.deepEqual(Object.keys(community).sort(), catalog.shells.map(row => row.slug)
    .filter(slug => !bundled.includes(slug)).sort());
  for (const {slug} of catalog.included) assert.ok(installed.get(slug)?.clips.includes('idle'), slug);
  assert.deepEqual(upgrades.map(row => row.slug).sort(), ['kaajal', 'mother']);
  for (const {slug, actions} of upgrades) {
    const base = path.resolve(__dirname, '../assets/characters', slug);
    const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json'), 'utf8'));
    assert.deepEqual(Object.keys(manifest.sprites).sort(), [...actions].sort());
    assert.equal(manifest.sprites.idle, 'idle.gif');
    // Clean checkouts have a preview. Prepared builds must have the entire pack.
    const preview = path.resolve(__dirname, '../assets/store_previews', slug, 'idle.gif');
    assert.match(fs.readFileSync(preview).toString('ascii', 0, 6), /^GIF8[79]a$/);
    if (fs.readdirSync(base).some(name => name.endsWith('.gif'))) {
      assert.deepEqual(installed.get(slug)?.clips, [...actions].sort(), slug);
    }
  }
});

test('the illustrated index links each published edition to its own portrait and gallery entry', () => {
  const {shells, included} = registry.read(registry.snapshot);
  const docs = path.join(__dirname, '../docs');
  const index = fs.readFileSync(path.join(docs, 'shells.md'), 'utf8');
  const cards = [...index.matchAll(/<a href="([^"]+)"><img src="([^"]+)"/g)];
  const editions = [...included, ...shells];
  assert.equal(cards.length, editions.length);
  const portraits = new Map(cards.map(([, link, src]) => [link, src]));
  for (const {slug, previewRef} of editions) {
    const src = portraits.get(registry.repository + '#shell-' + slug);
    assert.ok(src, 'Missing gallery entry for ' + slug);
    if (previewRef) {
      assert.equal(src, 'https://raw.githubusercontent.com/Set0ri/Shelldex/' + previewRef + '/previews/' + slug + '.png');
    } else {
      const asset = included.some(row => row.slug === slug)
        ? 'characters/' + slug + '/idle.png' : 'store_previews/' + slug + '/preview.png';
      assert.equal(src, '../assets/' + asset);
      assert.ok(fs.existsSync(path.resolve(docs, src)), src);
    }
  }
});

test('only matching release bytes can supply an offline download count', () => {
  const [entry] = registry.read(registry.snapshot).shells;
  const asset = {name: entry.slug + '.zip', size: entry.sizeBytes, digest: 'sha256:' + entry.sha256, download_count: 0};
  const assets = new Map([[entry.downloadUrl, asset]]);
  const {verified, editions} = editionStats([entry], assets);
  assert.equal(verified, 1);
  assert.equal(editions[entry.slug].downloads, 0);
  asset.size++;
  assert.throws(() => editionStats([entry], assets), /No matching release assets/);
});

test('both catalog command paths work offline from another directory without rewriting data', () => {
  const files = [registry.snapshot, path.join(path.dirname(registry.snapshot), 'panorama.json'), ...['index', 'community'].map(name =>
    path.resolve(__dirname, '../shared/mobile/prints', name + '.json'))];
  const timestamps = () => files.map(file => fs.statSync(file, {bigint:true}).mtimeNs);
  const before = timestamps();
  for (const [script, ...args] of [
    ['scripts/pull-shelldex.cjs', registry.snapshot],
    ['tools/catalog/pull-shelldex.cjs', registry.snapshot],
    ['scripts/oss/android-prints.cjs'],
    ['tools/catalog/mobile-prints.cjs']
  ]) {
    execFileSync(process.execPath, [path.resolve(__dirname, '..', script), ...args, '--check'], {cwd:__dirname});
  }
  assert.deepEqual(timestamps(), before);
});

test('the engine and app roots work without checkout-specific aliases', () => {
  const root = path.resolve(__dirname, '..');
  const source = file => fs.readFileSync(path.join(root, file), 'utf8');
  const members = [...source('engine/Cargo.toml').matchAll(/^\s*"(crates\/ghostnshell-[\w-]+)",/gm)]
    .map(match => match[1]);
  const crates = fs.readdirSync(path.join(root, 'engine/crates')).filter(name =>
    fs.existsSync(path.join(root, 'engine/crates', name, 'Cargo.toml')));
  assert.equal(new Set(members).size, 10);
  assert.deepEqual(members.slice().sort(), crates.map(name => 'crates/' + name).sort());
  for (const member of members) {
    const manifest = source('engine/' + member + '/Cargo.toml');
    assert.doesNotMatch(manifest, /v2\/|(?:\.\.\/)+engine\//);
    fs.accessSync(path.join(root, 'engine', member, 'src/lib.rs'));
  }
  for (const app of ['desktop']) {
    const entry = JSON.parse(source('apps/' + app + '/package.json')).main;
    fs.accessSync(path.join(root, 'apps', app, entry));
  }
  assert.equal(require.resolve('../apps/desktop'), path.join(root, 'apps/desktop/main.js'));
  fs.accessSync(path.join(root, 'apps/android/settings.gradle.kts'));
  assert.match(source('apps/android/app/build.gradle.kts'), /repo\.resolve\("engine"\)/);
  for (const file of ['scripts/build-runtime.cjs', 'apps/ios/build-runtime.sh']) {
    assert.match(source(file), /engine\/Cargo.toml/);
  }
  for (const [, resource] of source('apps/ios/project.yml').matchAll(/- path: (\.\.\/\S+)/g)) {
    fs.accessSync(path.resolve(root, 'apps/ios', resource));
  }
});

test('only the local Atelier page may load saved drawings from object URLs', () => {
  const {pathToFileURL} = require('node:url');
  const {installContentSecurity} = require('../apps/desktop/host/content_security');
  const studio = pathToFileURL(path.resolve(__dirname, '../apps/desktop/renderer/studio.html')).href;
  let handler;
  installContentSecurity({onHeadersReceived(fn) { handler = fn; }});
  function policy(url) {
    let value;
    handler({url, responseHeaders:{}}, ({responseHeaders}) => {
      value = responseHeaders['Content-Security-Policy'][0];
    });
    return value;
  }
  const editor = policy(studio);
  assert.equal(policy(studio + '?view=branches#concept'), editor);
  assert.match(editor, /img-src [^;]*blob:/);
  assert.doesNotMatch(editor.replace(/img-src [^;]+;/, ''), /blob:/);
  for (const url of [new URL('index.html', studio).href, 'file:///tmp/studio.html', 'https://example.org/studio.html']) {
    assert.doesNotMatch(policy(url), /blob:/);
  }
});

test('portable releases preload only the public starter set', () => {
  const {preset} = require('../tools/release/desktop-starters.cjs');
  const catalog = require('../shared/shelldex/registry.json');
  const {builtins, archives} = preset(catalog);
  assert.deepEqual(builtins, ['ghostshell','ghostshell_ghost','orbi_navy','orbi_pink','aria']);
  assert.equal(archives.length, 49);
  const slugs = new Set(archives.map(row => row.slug));
  for (const slug of ['ino_apricot_bloom','ino_apricot_silk','kirby_painted','yor_plugsuit_hd','brio_lantern_ink','mote_24fps','mote_ginkgo','kaajal','mother','nightlight_pastoral_hd','milk_pastoral_hd']) assert.ok(slugs.has(slug));
  assert.equal(archives.find(row => row.slug === 'ino_apricot_bloom').variation, 'Apricot Bloom');
  for (const slug of ['yor_thorn_dress_hd','yor_plugsuit']) assert.ok(!slugs.has(slug));
  for (const slug of ['mother', 'boa_hancock_ink_pond', 'boa_hancock_amber_dream', 'goku', 'ino_yamanaka', 'hinata_24fps', 'hinata_plum_blossom']) {
    assert.ok(slugs.has(slug), slug);
    assert.throws(() => preset({...catalog, shells:catalog.shells.filter(row=>row.slug!==slug)}), /Missing public starter/);
  }
});

test('the reviewed ShellLoom implementation is available outside a studio checkout', () => {
  const {verify, released} = require('../tools/atelier/verify-source.cjs');
  const release = require(released);
  assert.equal(release.pipeline, 'ShellLoom');
  assert.equal(release.standingIdle, 'steady-idle-4');
  assert.equal(release.outputSize, 1440);
  assert.equal(release.walk, 'walk-keys-1');
  for (const file of ['scripts/atelier-build.cjs', 'atelier/shellloom/hd24/loom.cjs', 'atelier/shellloom/hd24/extract.py',
    'atelier/design/turnaround.js', 'atelier/shellloom/gates.js', 'atelier/review/approval.js', 'atelier/binder/export.js']) {
    assert.match(release.sha256[file], /^[a-f0-9]{64}$/);
  }
  assert.equal(release.atelier, 'atelier-flow-5');
  for (const file of ['apps/desktop/renderer/studio/tasks.js', 'apps/desktop/tests/test_atelier_tasks.js',
    'tools/atelier/keyframe-video.cjs', 'tools/atelier/check-motion-video.py', 'tools/atelier/tests/keyframe-video.cjs']) {
    assert.match(release.sha256[file], /^[a-f0-9]{64}$/);
  }
  assert.match(release.sha256['apps/desktop/host/content_security.js'], /^[a-f0-9]{64}$/);
  for (const file of ['R22.webp', 'R22-idle.webp', 'R22-walk.webp', 'idle.gif', 'walk.gif']) {
    assert.match(release.sha256['apps/desktop/renderer/studio/example/' + file], /^[a-f0-9]{64}$/);
  }
  assert.equal(verify(released), 76);
});

test('every edition uses the same verified card-back files on all clients', () => {
  const {createHash} = require('node:crypto');
  const {assets} = require('../assets/PROVENANCE.json');
  const root = path.resolve(__dirname, '..');
  const directory = 'cards/card-backs/';
  const names = fs.readdirSync(path.join(root, 'assets', directory)).filter(name => /\.(png|webp)$/.test(name));
  assert.equal(names.length, 32);
  for (const name of names) {
    const bytes = fs.readFileSync(path.join(root, 'assets', directory, name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), assets[directory + name].sha256, name);
  }
  const css = fs.readFileSync(path.join(root, 'apps/desktop/renderer/css/card-backs.css'), 'utf8');
  for (const [, url] of css.matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok(url.includes(directory), url);
    fs.accessSync(path.resolve(root, 'apps/desktop/renderer/css', url));
  }
  for (const client of ['apps/ios/project.yml', 'apps/android/app/src/main/java/com/ghostnshell/mobile/ShellBack.kt']) {
    assert.ok(fs.readFileSync(path.join(root, client), 'utf8').includes('cards/card-backs'), client);
  }
});
