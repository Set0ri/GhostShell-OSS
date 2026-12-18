#!/usr/bin/env node
// Offline HostRuntime contract check and stdio baseline. No installed app required.
'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { createInterface } = require('node:readline');

const binary = path.resolve(process.argv[2] || path.join(__dirname, '../engine/target/release',
  process.platform === 'win32' ? 'host_bridge.exe' : 'host_bridge'));
const warmup = 40;
const samples = 300;
const dt = 1 / 60;

function percentiles(values) {
  values.sort((a, b) => a - b);
  return Object.fromEntries([50, 95, 99].map(p =>
    ['p' + p, Number(values[Math.ceil(values.length * p / 100) - 1].toFixed(4))]));
}

// Probe lookup after timing so catalog enumeration cannot affect the sample.
async function checkCatalog(call) {
  const builtins = fs.readdirSync(path.join(__dirname, '../assets/characters'), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.ok(builtins.length > 0);
  const aliases = {
    ghostshell_shimeji: 'ghostshell',
    ghostshell_ghost_shimeji: 'ghostshell_ghost',
    toko_shimeji: 'aria',
    antigravity_ta_24fps_shimeji: 'cyber_ta',
    antigravity_witch_24fps_shimeji: 'starlight_witch',
  };
  const resolved = {};
  for (const shell_id of [...builtins, ...Object.keys(aliases)]) {
    const { reply } = await call('engine.spawn_companion', { shell_id });
    assert.equal(reply.result.shell_id, aliases[shell_id] ?? shell_id, shell_id);
    resolved[shell_id] = reply.result.shell_id;
  }
  return resolved;
}

// Use an identical decision on every sample to catch hidden state in the selector.
async function checkPlanner(call) {
  const policy = require('../shared/behavior/policy.json');
  const { runtime, protocol, ...spec } = (await call('runtime.info', {})).reply.result;
  assert.equal(runtime, 'rust');
  assert.equal(protocol, 1);
  assert.deepEqual(spec, policy);
  const request = {
    version: 1, profile: 'balanced', now: 8, trace: true,
    clips: ['idle', 'sit', 'walk', 'wave', 'jump', 'climb', 'run', 'yawn'],
    surfaces: true, peers: true, cursor: true, draws: [0.54, 0.2, 0.65, 0.75]
  };
  const timings = [];
  const first = (await call('runtime.plan', request)).reply.result;
  assert.ok(first.sequence.length && first.sequence.every(clip => request.clips.includes(clip)));
  for (let i = 0; i < warmup + samples; ++i) {
    const { reply, ms } = await call('runtime.plan', request);
    assert.deepEqual(reply.result, first);
    if (i >= warmup) timings.push(ms);
  }
  return percentiles(timings);
}

async function probe(count, catalog) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-runtime-'));
  const env = { HOME: dir, USERPROFILE: dir, APPDATA: dir, LOCALAPPDATA: dir,
    TMPDIR: dir, TMP: dir, TEMP: dir, XDG_CONFIG_HOME: dir, XDG_DATA_HOME: dir };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  const child = spawn(binary, ['--ephemeral', '--no-default-spawn', '--width', '1440', '--height', '900'],
    { cwd: dir, env, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]();
  const closed = once(child, 'close');
  let failure;
  const fail = err => { failure = err; child.kill(); };
  closed.catch(fail);
  child.stdin.on('error', fail);
  const timeout = setTimeout(() => fail(new Error('Bridge timed out')), 30000);
  let id = 0;
  async function call(method, params, expectedError) {
    const start = performance.now();
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const { value, done } = await lines.next();
    if (failure) throw failure;
    assert.ok(!done, 'Unexpected EOF on ' + method);
    const reply = JSON.parse(value);
    const ms = performance.now() - start;
    assert.equal(reply.jsonrpc, '2.0');
    assert.equal(reply.id, id);
    if (expectedError) assert.equal(reply.error?.code, expectedError);
    else assert.ok('result' in reply && !reply.error, JSON.stringify(reply.error));
    return { reply, ms, bytes: Buffer.byteLength(value) + 1 };
  }

  try {
    const planRoundTripMs = catalog ? await checkPlanner(call) : undefined;
    await call('engine.spawn_companion', { shell_id: 'unknown_runtime_probe' }, -32602);
    const actors = new Map();
    const ids = [['ghostshell_shimeji', 'ghostshell'], ['toko_shimeji', 'aria'], ['aria', 'aria']];
    for (let i = 0; i < count; ++i) {
      const [shell_id, canonical] = ids[i % ids.length];
      const { result } = (await call('engine.spawn_companion',
        { shell_id, x: 120 + 120 * i, y: 440 })).reply;
      assert.equal(result.shell_id, canonical);
      assert.ok(Number.isInteger(result.companion_id));
      actors.set(result.companion_id, canonical);
    }
    assert.equal(actors.size, count);
    const rpc = [], ticks = [], sizes = [];
    let snapshotBytes;
    for (let step = 1; step <= warmup + samples; ++step) {
      const params = { dt_seconds: dt, view: 'stage_v1', stage_receipt: step };
      const { reply, ms, bytes } = await call('engine.tick', params);
      const frame = reply.result;
      assert.ok(Math.abs(frame.elapsed_seconds - step * dt) < 0.0001, 'Clock drift or extra tick');
      assert.ok(Number.isFinite(frame.tick_ms) && frame.tick_ms >= 0);
      assert.equal(frame.companions.length, count);
      assert.equal(new Set(frame.companions.map(c => c.companion_id)).size, count);
      for (const actor of frame.companions) {
        assert.ok(actors.has(actor.companion_id));
        assert.equal(actor.shell_id, actors.get(actor.companion_id));
        assert.ok(Number.isFinite(actor.x) && Number.isFinite(actor.y));
        assert.ok(!('foveated_neighbors' in actor));
      }
      if (step === 1) {
        await call('engine.tick', params, -32009);
        const recovered = await call('bridge.recover_stage_tick', { stage_receipt: 1 });
        assert.deepEqual(JSON.parse(recovered.reply.result), reply);
        snapshotBytes = frame.snapshot_buffer_bytes;
        assert.ok(Number.isInteger(snapshotBytes) && snapshotBytes > 0);
      }
      if (step === 2) await call('bridge.recover_stage_tick', { stage_receipt: 1 }, -32004);
      if (step <= warmup) continue;
      rpc.push(ms);
      ticks.push(frame.tick_ms);
      sizes.push(bytes);
    }
    if (catalog) Object.assign(catalog, await checkCatalog(call));
    child.stdin.end();
    const [exitCode] = await closed;
    if (failure) throw failure;
    assert.equal(exitCode, 0);
    return { count, planRoundTripMs, roundTripMs: percentiles(rpc), engineTickMs: percentiles(ticks),
      replyBytes: percentiles(sizes), firstSnapshotBufferBytes: snapshotBytes };
  } finally {
    clearTimeout(timeout);
    if (child.exitCode === null && !child.signalCode) child.kill();
    await closed.catch(() => {});
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  if (!fs.existsSync(binary)) throw new Error(
    'Build host_bridge with cargo build --manifest-path engine/Cargo.toml --release --locked --bin host_bridge');
  const catalog = {};
  const { planRoundTripMs, ...single } = await probe(1, catalog);
  const results = [single, await probe(3), await probe(10)];
  console.log(JSON.stringify({ platform: process.platform, arch: process.arch, node: process.version,
    warmup, samples, dt, catalog, planRoundTripMs, results }, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
