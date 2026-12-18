'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const sharp = require('sharp');
const loom = require('../shell_loom');
const {run} = require('../shell');
const {readPackClips} = require('../pack_clips');

async function sheet(cols, green, colorNoise = false) {
  const width = cols * 32, height = 64;
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const x = i % 32, y = Math.floor(i / width) % 32;
    if (x >= 8 && x < 24 && y >= 5 && y < 27) {
      data.writeUInt32BE(x < 16 ? 0xdd2030ff : 0x2244eeff, i * 4);
      if (colorNoise) {
        const delta = Math.floor(i / 32) % 2 ? 4 : -4;
        data[i*4] += delta;
        data[i*4+2] -= delta;
      }
    } else if (green) data.writeUInt32BE(0x00ff00ff, i * 4);
  }
  return sharp(data, {raw:{width, height, channels:4}}).png().toBuffer();
}

async function test(folder) {
  const packs = path.join(folder, 'packs');
  const launches = [];
  const execute = args => run(args, {packs, deploy:slug => launches.push(slug)});
  assert.match(await execute(['plan']), /turnaround/);
  assert.throws(() => loom.identity('../outside'), /name/);
  assert.throws(() => loom.installed('../outside', packs), /shell ID/);
  await assert.rejects(loom.render('fake', Buffer.alloc(5)), /Unknown/);
  await assert.rejects(loom.render('idle', Buffer.from('broken')), /image|buffer/i);
  const empty = await sharp({create:{width:64, height:64, channels:4, background:'#00000000'}}).png().toBuffer();
  await assert.rejects(loom.render('idle', empty), /empty/);
  const preview = await loom.render('idle', await sheet(4, false, true));
  assert.equal(preview.frames, 8);
  assert(preview.post.chroma.samples > 0);
  assert(preview.post.chroma.after <= preview.post.chroma.before);
  assert.deepEqual((await loom.render('idle', preview.gif)).gif, preview.gif);
  const create = ['create','Test shell','--from',folder];
  await assert.rejects(execute(create), /idle.png/);
  assert(!fs.existsSync(packs));
  for (const key of loom.keys) {
    const {columns} = loom.plan.actions[key];
    fs.writeFileSync(path.join(folder, key + '.png'), await sheet(columns, key === 'run'));
  }
  await execute(create);
  assert.deepEqual(launches, []);
  const {target} = loom.installed('loom_test_shell', packs);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json')));
  assert.equal(manifest.generation.animation_pipeline,'ShellLoom');
  assert.deepEqual(readPackClips(target), {idle:'idle.gif',walk:'walk.gif',run:'run.gif'});
  for (const key of loom.keys) {
    const gif = fs.readFileSync(path.join(target, key + '.gif'));
    const image = sharp(gif);
    const meta = await sharp(gif, {animated:true}).metadata();
    assert.equal(meta.width, 1440);
    assert.equal(meta.pageHeight, 1440);
    assert.equal(meta.pages, key === 'idle' ? 8 : 12);
    assert.equal(meta.loop, 0);
    assert.equal(meta.delay.reduce((a,b) => a+b), {idle:1670, walk:1000, run:670}[key]);
    assert.equal(manifest.checksums[key + '.gif'], require('node:crypto').createHash('sha256').update(gif).digest('hex'));
    const rgba = await image.ensureAlpha().raw().toBuffer();
    assert.equal(rgba[3], 0, 'transparent margin');
    const p = 4 * (720 * 1440 + 560);
    assert.equal(rgba[p] > rgba[p+2], key === 'idle', 'flip travelling poses only');
  }
  await assert.rejects(execute([...create, '--deploy']), /already exists/);
  assert.deepEqual(launches, []);
  await execute(['deploy', 'loom_test_shell']);
  await execute(['create', 'Another', '--from', target, '--deploy']);
  assert.deepEqual(launches, ['loom_test_shell', 'loom_another']);
  assert.deepEqual(fs.readFileSync(path.join(target, 'walk.gif')),
    fs.readFileSync(path.join(packs, 'local_imported', 'loom_another', 'walk.gif')));
  await assert.rejects(execute(['deploy','loom_missing']), /complete/);
  console.log('ShellLoom registration, timing, GIF imports, pack creation and deployment passed');
}

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'loom-test-'));
test(folder).catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => fs.rmSync(folder, {recursive:true, force:true}));
