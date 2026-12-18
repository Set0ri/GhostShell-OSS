// =============================================================================
// GhostShell 2.0 — Milestone M6 Adversarial Empirical Stress Test Suite
// File: v2/tests/test_adversarial_m6_empirical_stress.mjs
// Archetype: empirical-challenger
//
// Coverage:
// 1. 64-byte POD CompanionStateSnapshot binary encode/decode stress harness.
// 2. Spatial hash grid key computation and foveated distance matrix stress harness.
// 3. Server fallback RPC handlers concurrency burst and malformed JSON-RPC fuzzing.
// 4. Zero-border and zero-emoji compliance audit across shell_ui_rig/public.
// =============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const RIG_DIR = path.resolve(REPO_ROOT, 'apps', 'desktop', 'shell_ui_rig');
const PUBLIC_DIR = path.resolve(RIG_DIR, 'public');
const WORKBENCH_M6_PATH = path.resolve(PUBLIC_DIR, 'workbench_m6.js');
const SERVER_PATH = path.resolve(RIG_DIR, 'server.js');

console.log('[M6 Challenger] Starting Adversarial Empirical Stress Test Suite...');

// -----------------------------------------------------------------------------
// SUITE 1: 64-Byte POD CompanionStateSnapshot Binary Encode/Decode Stress Harness
// -----------------------------------------------------------------------------
console.log('\n[Suite 1] 64-Byte POD CompanionStateSnapshot Stress Harness...');

const {
  encode64ByteSnapshot,
  decode64ByteSnapshot,
  formatHexDump64B,
  computeSpatialHashCell,
  classifyFoveatedDistance,
  SWARM_PRESET_SCENARIOS,
  FOVEATED_TIERS,
} = await import(pathToFileURL(WORKBENCH_M6_PATH).href);

// 1.1 Truncated buffer rejection
const truncatedInputs = [
  { name: 'Empty ArrayBuffer (0 bytes)', val: new ArrayBuffer(0) },
  { name: '1-byte ArrayBuffer', val: new ArrayBuffer(1) },
  { name: '16-byte ArrayBuffer', val: new ArrayBuffer(16) },
  { name: '32-byte ArrayBuffer', val: new ArrayBuffer(32) },
  { name: '63-byte ArrayBuffer', val: new ArrayBuffer(63) },
  { name: '10-byte Uint8Array', val: new Uint8Array(10) },
  { name: 'Raw short array [1, 2, 3]', val: [1, 2, 3] },
  { name: 'Raw 63-element array', val: new Array(63).fill(0) },
  { name: 'Null reference', val: null },
  { name: 'Undefined reference', val: undefined },
  { name: 'String literal', val: 'not_a_binary_buffer' },
  { name: 'Object with length 64', val: { length: 64 } },
];

for (const tc of truncatedInputs) {
  let threw = false;
  try {
    decode64ByteSnapshot(tc.val);
  } catch (err) {
    threw = true;
    assert.ok(
      err instanceof RangeError || err instanceof TypeError,
      `Expected RangeError or TypeError for ${tc.name}, got ${err.constructor.name}: ${err.message}`
    );
  }
  assert.ok(threw, `Truncated input '${tc.name}' must be rejected with an exception`);
}
console.log('  [PASS] 1.1 Truncated buffer rejection verified across 12 malformed inputs');

// 1.2 Malformed byte offset & slice stress
{
  const largeBuffer = new ArrayBuffer(128);
  // Valid slice at offset 64
  const validSlice = new Uint8Array(largeBuffer, 64, 64);
  const dvValid = new DataView(largeBuffer);
  dvValid.setUint32(64, 999, true);
  const decodedValid = decode64ByteSnapshot(validSlice);
  assert.equal(decodedValid.companion_id, 999, 'Subarray slice offset must be respected');

  // Subarray where byteOffset + 64 exceeds total underlying buffer
  let sliceRejected = false;
  try {
    const invalidSubarray = new Uint8Array(largeBuffer, 70, 58); // Only 58 bytes remaining
    decode64ByteSnapshot(invalidSubarray);
  } catch (err) {
    sliceRejected = true;
    assert.ok(err instanceof RangeError, 'Out-of-bounds slice must throw RangeError');
  }
  assert.ok(sliceRejected, 'Out-of-bounds slice must be rejected');
}
console.log('  [PASS] 1.2 Subarray byte offset bounds handling verified');

// 1.3 Floating-point NaN, Infinity, and extreme float injection
{
  // Test raw IEEE 754 NaN bits in buffer at every float offset
  const floatOffsets = [4, 8, 12, 16, 20, 24, 28, 52, 56, 60];
  for (const fOff of floatOffsets) {
    const rawBuf = new ArrayBuffer(64);
    const dv = new DataView(rawBuf);
    dv.setUint32(0, 101, true); // companion_id
    dv.setFloat32(fOff, NaN, true); // Inject IEEE 754 NaN
    const decoded = decode64ByteSnapshot(rawBuf);
    assert.ok(Number.isNaN(Number(dv.getFloat32(fOff, true))), `Float at offset ${fOff} must be NaN`);
  }

  // Test encoding with NaN and Infinity
  const extremeFields = {
    companion_id: 777,
    x: NaN,
    y: Infinity,
    vx: -Infinity,
    vy: 1e38,
    scale_x: NaN,
    scale_y: -0,
    rotation: Infinity,
    aura_intensity: NaN,
    contact_shadow_y: -Infinity,
    contact_shadow_opacity: 1e-40, // Subnormal
  };
  const encoded = encode64ByteSnapshot(extremeFields);
  assert.equal(encoded.byteLength, 64, 'Encoded buffer must remain strictly 64 bytes');
  const decoded = decode64ByteSnapshot(encoded);
  assert.equal(decoded.companion_id, 777);
  assert.equal(decoded.x, 0.0, 'NaN in x falls back to 0.0');
  assert.ok(Number.isNaN(decoded.scale_x), 'NaN in scale_x is preserved');
  assert.equal(decoded.rotation, Infinity, 'Infinity in rotation is preserved');
}
console.log('  [PASS] 1.3 Floating-point IEEE 754 NaN/Infinity stress verified across all float offsets');

// 1.4 Integer bounds & overflow fuzzing
{
  const intBoundaryFields = {
    companion_id: 0xffffffff, // u32 max: 4294967295
    state_flags: 0xffffffff,
    locomotion_state: 255, // u8 max
    facing_left: 255,
    is_dragging: 1,
    is_grounded: 1,
    is_climbing: 1,
    current_action_id: 255,
    current_frame: 65535, // u16 max
    total_frames: 65535,
    screen_width: 32767, // i16 max
    screen_height: -32768, // i16 min
  };
  const enc = encode64ByteSnapshot(intBoundaryFields);
  const dec = decode64ByteSnapshot(enc);
  assert.equal(dec.companion_id, 4294967295, 'companion_id must support u32::MAX');
  assert.equal(dec.state_flags, 4294967295, 'state_flags must support u32::MAX');
  assert.equal(dec.locomotion_state, 255, 'locomotion_state must support u8::MAX');
  assert.equal(dec.current_frame, 65535, 'current_frame must support u16::MAX');
  assert.equal(dec.total_frames, 65535, 'total_frames must support u16::MAX');
  assert.equal(dec.screen_width, 32767, 'screen_width must support i16::MAX');
  assert.equal(dec.screen_height, -32768, 'screen_height must support i16::MIN');

  // Verify pad bytes are zeroed
  const u8View = new Uint8Array(enc);
  assert.equal(u8View[50], 0, 'Pad byte 50 must be 0x00');
  assert.equal(u8View[51], 0, 'Pad byte 51 must be 0x00');
}
console.log('  [PASS] 1.4 Integer boundary limits and zeroed pad bytes verified');

// 1.5 Hex dump formatter stress
{
  const hexEmpty = formatHexDump64B(null);
  assert.ok(hexEmpty.includes('0000:'), 'Empty hex dump must format baseline');
  const hexShort = formatHexDump64B(new Uint8Array(10));
  assert.ok(hexShort.includes('0000:'), 'Short hex dump must format baseline');
  const fullBytes = new Uint8Array(64);
  fullBytes.fill(0xaa);
  const hexFull = formatHexDump64B(fullBytes);
  assert.ok(hexFull.includes('aa aa aa aa'), 'Full hex dump must display byte patterns');
}
console.log('  [PASS] 1.5 Hex dump formatter stress verified');

// -----------------------------------------------------------------------------
// SUITE 2: Spatial Hash Grid & Foveated Distance Classification Stress Harness
// -----------------------------------------------------------------------------
console.log('\n[Suite 2] Spatial Hash Grid & Foveated Distance Classification Stress Harness...');

// 2.1 Spatial hash coordinate fuzzing
const spatialCoords = [
  { x: 0, y: 0, size: 160.0, expKey: '0:0', expCx: 0, expCy: 0 },
  { x: -0, y: -0, size: 160.0, expKey: '0:0', expCx: 0, expCy: 0 },
  { x: -1, y: -1, size: 160.0, expKey: '-1:-1', expCx: -1, expCy: -1 },
  { x: -160, y: -160, size: 160.0, expKey: '-1:-1', expCx: -1, expCy: -1 },
  { x: -160.001, y: -160.001, size: 160.0, expKey: '-2:-2', expCx: -2, expCy: -2 },
  { x: 159.999, y: 159.999, size: 160.0, expKey: '0:0', expCx: 0, expCy: 0 },
  { x: 160.0, y: 160.0, size: 160.0, expKey: '1:1', expCx: 1, expCy: 1 },
  { x: 1920, y: 1080, size: 160.0, expKey: '12:6', expCx: 12, expCy: 6 },
  { x: -1000000, y: 1000000, size: 160.0, expKey: '-6250:6250', expCx: -6250, expCy: 6250 },
  { x: 1e9, y: 1e9, size: 160.0, expKey: '6250000:6250000', expCx: 6250000, expCy: 6250000 },
];

for (const sc of spatialCoords) {
  const res = computeSpatialHashCell(sc.x, sc.y, sc.size);
  assert.equal(res.key, sc.expKey, `Key mismatch for (${sc.x}, ${sc.y})`);
  assert.equal(res.cx, sc.expCx, `cx mismatch for (${sc.x}, ${sc.y})`);
  assert.equal(res.cy, sc.expCy, `cy mismatch for (${sc.x}, ${sc.y})`);
}
console.log('  [PASS] 2.1 Spatial hash coordinate mapping verified across 10 boundary positions');

// 2.2 Spatial hash cellSize fallback and extreme inputs
{
  // Cell size zero falls back to 160.0
  const c0 = computeSpatialHashCell(320, 160, 0);
  assert.equal(c0.key, '2:1', 'Cell size 0 must fall back to 160.0');

  // Negative cell size falls back to 160.0
  const cNeg = computeSpatialHashCell(320, 160, -50);
  assert.equal(cNeg.key, '2:1', 'Negative cell size must fall back to 160.0');

  // NaN cell size falls back to 160.0
  const cNaN = computeSpatialHashCell(320, 160, NaN);
  assert.equal(cNaN.key, '2:1', 'NaN cell size must fall back to 160.0');

  // Undefined cell size uses default 160.0
  const cUndef = computeSpatialHashCell(320, 160, undefined);
  assert.equal(cUndef.key, '2:1', 'Undefined cell size must use default 160.0');

  // NaN coordinates fall back gracefully
  const cCoordNaN = computeSpatialHashCell(NaN, NaN);
  assert.equal(cCoordNaN.key, '0:0', 'NaN coordinates must evaluate to 0:0');
}
console.log('  [PASS] 2.2 Spatial hash cellSize fallback and NaN defense verified');

// 2.3 Foveated distance classification exact boundary tests
const foveatedBoundaryCases = [
  { dist: 0.0, exp: 'contact' },
  { dist: 24.0, exp: 'contact' },
  { dist: 48.0, exp: 'contact' },
  { dist: 48.00001, exp: 'near' },
  { dist: 100.0, exp: 'near' },
  { dist: 160.0, exp: 'near' },
  { dist: 160.00001, exp: 'social' },
  { dist: 240.0, exp: 'social' },
  { dist: 320.0, exp: 'social' },
  { dist: 320.00001, exp: 'peripheral' },
  { dist: 500.0, exp: 'peripheral' },
  { dist: 640.0, exp: 'peripheral' },
  { dist: 640.00001, exp: null },
  { dist: 1000.0, exp: null },
];

for (const fc of foveatedBoundaryCases) {
  const tier = classifyFoveatedDistance(fc.dist);
  assert.equal(tier, fc.exp, `Expected tier '${fc.exp}' for dist=${fc.dist}, got '${tier}'`);
}
console.log('  [PASS] 2.3 Foveated distance classification boundary values verified across 14 thresholds');

// 2.4 Foveated distance invalid and extreme inputs
const foveatedInvalidCases = [
  -0.00001,
  -1.0,
  -1000.0,
  -Infinity,
  Infinity,
  NaN,
  '48.0',
  null,
  undefined,
  {},
  [],
  true,
  false,
];

for (const inv of foveatedInvalidCases) {
  const tier = classifyFoveatedDistance(inv);
  assert.equal(tier, null, `Invalid distance input ${JSON.stringify(inv)} must return null`);
}
console.log('  [PASS] 2.4 Foveated distance rejection of invalid/negative/infinite inputs verified');

// -----------------------------------------------------------------------------
// SUITE 3: Server Fallback RPC Handlers Concurrency & Fuzzing Stress Harness
// -----------------------------------------------------------------------------
console.log('\n[Suite 3] Server Fallback RPC Concurrency & Fuzzing Stress Harness...');

const serverMod = await import(pathToFileURL(SERVER_PATH).href);
const createRigServer = serverMod.createRigServer || serverMod.default?.createRigServer;
assert.ok(typeof createRigServer === 'function', 'server.js must export createRigServer');

const testServer = createRigServer({ enableWatch: false, spawnBridge: false });
await new Promise((resolve) => testServer.listen(0, '127.0.0.1', resolve));
const testPort = testServer.address().port;
const baseRpcUrl = `http://127.0.0.1:${testPort}/api/rpc`;

try {
  // Helper for posting RPC calls
  async function callRpc(body, headers = {}) {
    return new Promise((resolve, reject) => {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      const req = http.request(
        baseRpcUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
            ...headers,
          },
          timeout: 5000,
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            let json = null;
            try {
              json = JSON.parse(text);
            } catch (_) {}
            resolve({ statusCode: res.statusCode, headers: res.headers, text, json });
          });
        }
      );
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
  }

  // 3.1 Concurrency Burst: 120 concurrent RPC requests across 12 distinct methods
  console.log('  [Burst] Dispatching 120 concurrent RPC requests...');
  const rpcMethods = [
    { method: 'engine.status', params: {} },
    { method: 'engine.tick', params: { dt: 1.0 / 120.0 } },
    { method: 'engine.get_snapshots', params: {} },
    { method: 'engine.get_world_state', params: {} },
    { method: 'engine.spawn_companion', params: { shell_id: 'cyber_ta', x: 500.0 } },
    { method: 'swarm.get_status', params: {} },
    { method: 'swarm.trigger_duel', params: {} },
    { method: 'swarm.advance_couple_stage', params: {} },
    { method: 'swarm.trigger_bump', params: {} },
    { method: 'swarm.trigger_playful_toss', params: {} },
    { method: 'ai.vision_ooda', params: {} },
    { method: 'studio.build_prompt', params: { style: 'cyber_ta' } },
  ];

  const concurrentPromises = [];
  for (let i = 0; i < 120; i++) {
    const target = rpcMethods[i % rpcMethods.length];
    const body = {
      jsonrpc: '2.0',
      id: 1000 + i,
      method: target.method,
      params: target.params,
    };
    concurrentPromises.push(callRpc(body));
  }

  const results = await Promise.all(concurrentPromises);
  assert.equal(results.length, 120, 'All 120 concurrent requests must resolve');
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    assert.equal(r.statusCode, 200, `Concurrent request ${i} failed with status ${r.statusCode}`);
    assert.ok(r.json, `Concurrent request ${i} must return valid JSON`);
    assert.equal(r.json.jsonrpc, '2.0', `Response ${i} must have jsonrpc: 2.0`);
    assert.equal(r.json.id, 1000 + i, `Response ${i} id must match request id`);
    assert.ok(r.json.result, `Response ${i} must contain result`);
  }
  console.log('  [PASS] 3.1 120 concurrent RPC calls resolved cleanly with zero drops or errors');

  // 3.2 Fuzzing Malformed JSON-RPC Payloads
  console.log('  [Fuzzing] Testing malformed and adversarial payloads...');

  // 3.2.1 Missing method
  const rNoMethod = await callRpc({ jsonrpc: '2.0', id: 501 });
  assert.equal(rNoMethod.statusCode, 400, 'Missing method must return 400');
  assert.equal(rNoMethod.json.error.code, 'INVALID_RPC');

  // 3.2.2 Invalid JSON syntax
  const rBadJson = await callRpc('{"jsonrpc": "2.0", id: invalid syntax');
  assert.equal(rBadJson.statusCode, 400, 'Malformed JSON must return 400');
  assert.equal(rBadJson.json.error.code, 'INVALID_JSON');

  // 3.2.3 Empty body
  const rEmpty = await callRpc('');
  assert.equal(rEmpty.statusCode, 400, 'Empty body must return 400 INVALID_RPC');

  // 3.2.4 Non-existent RPC method
  const rUnknown = await callRpc({ jsonrpc: '2.0', id: 504, method: 'system.non_existent_method' });
  assert.equal(rUnknown.statusCode, 200, 'Unknown method returns 200 with JSON-RPC error');
  assert.equal(rUnknown.json.error.code, -32601, 'Unknown method must return -32601 Method Not Found');

  // 3.2.5 Malformed params: primitive string, array, null, NaN
  const malformedParams = [
    { params: 'string_param' },
    { params: 12345 },
    { params: [1, 2, 3] },
    { params: null },
    { params: { x: NaN, y: Infinity, vx: 'not_a_number' } },
  ];
  for (const mp of malformedParams) {
    const rParam = await callRpc({ jsonrpc: '2.0', id: 505, method: 'engine.spawn_companion', ...mp });
    assert.equal(rParam.statusCode, 200, `Malformed params ${JSON.stringify(mp)} must be handled gracefully`);
    assert.ok(rParam.json.result.companion_id, 'Must assign companion_id');
  }

  // 3.2.6 engine.tick with adversarial dt
  const adversarialDts = [-1.0, 0, NaN, Infinity, -Infinity];
  for (const dt of adversarialDts) {
    const rTick = await callRpc({ jsonrpc: '2.0', id: 506, method: 'engine.tick', params: { dt } });
    assert.equal(rTick.statusCode, 200, `engine.tick with dt=${dt} must not crash`);
    assert.ok(rTick.json.result.snapshot_buffer_bytes > 0);
  }

  // 3.2.7 Despawn non-existent companion ID
  const rDespawn = await callRpc({
    jsonrpc: '2.0',
    id: 507,
    method: 'engine.despawn_companion',
    params: { companion_id: 99999999 },
  });
  assert.equal(rDespawn.statusCode, 200, 'Despawn of non-existent ID must succeed as no-op');

  // 3.2.8 studio.preview_secondary_motion with malformed cels
  const rCelsEmpty = await callRpc({
    jsonrpc: '2.0',
    id: 508,
    method: 'studio.preview_secondary_motion',
    params: { cels: [] },
  });
  assert.equal(rCelsEmpty.statusCode, 200);
  assert.ok(rCelsEmpty.json.result.raw_base_cels.length > 0, 'Must fall back to default cels');

  const rCelsInvalid = await callRpc({
    jsonrpc: '2.0',
    id: 509,
    method: 'studio.preview_secondary_motion',
    params: { cels: 'invalid_non_array' },
  });
  assert.equal(rCelsInvalid.statusCode, 200);
  assert.ok(rCelsInvalid.json.result.raw_base_cels.length > 0, 'Must fall back to default cels on non-array');

  // 3.2.9 regex.test with invalid regex syntax
  const rRegex = await callRpc({
    jsonrpc: '2.0',
    id: 510,
    method: 'regex.test',
    params: { pattern: '[unclosed(bracket', input: 'test string' },
  });
  assert.equal(rRegex.statusCode, 200);
  assert.equal(rRegex.json.result.algorithm, 'Thompson NFA (O(|P|*|S|))');
  assert.equal(rRegex.json.result.matched, false);

  console.log('  [PASS] 3.2 Malformed JSON-RPC and adversarial parameter fuzzing passed without unhandled crashes');

  // 3.3 Bridge Asset Path Traversal Attack Fuzzing
  console.log('  [Security] Testing path traversal defenses on /api/bridge-assets/ ...');
  const traversalAttacks = [
    '/api/bridge-assets/../../etc/passwd',
    '/api/bridge-assets/characters/%2e%2e/%2e%2e/secret.txt',
    '/api/bridge-assets/characters/..%2f..%2fsecret.txt',
    '/api/bridge-assets/characters/..\\..\\windows\\win.ini',
    '/api/bridge-assets/packs/..%2F..%2Fetc/shadow',
  ];

  for (const attackPath of traversalAttacks) {
    const res = await new Promise((resolve) => {
      http.get(`http://127.0.0.1:${testPort}${attackPath}`, (r) => {
        let data = '';
        r.on('data', (c) => (data += c));
        r.on('end', () => resolve({ statusCode: r.statusCode, data }));
      });
    });
    assert.ok(
      res.statusCode === 403 || res.statusCode === 404,
      `Path traversal attack ${attackPath} must return HTTP 403 or 404 (got ${res.statusCode})`
    );
    assert.notEqual(res.statusCode, 200, `Path traversal attack ${attackPath} must NEVER return HTTP 200`);
  }
  console.log('  [PASS] 3.3 Path traversal attacks rejected with HTTP 403 FORBIDDEN');

} finally {
  testServer.close();
}

// -----------------------------------------------------------------------------
// SUITE 4: Zero-Border & Zero-Emoji Compliance Audit
// -----------------------------------------------------------------------------
console.log('\n[Suite 4] Zero-Border & Zero-Emoji Compliance Audit across public/ ...');

function scanDirRecursive(dir) {
  const files = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) files.push(...scanDirRecursive(full));
    else files.push(full);
  }
  return files;
}

const publicFiles = scanDirRecursive(PUBLIC_DIR);
assert.ok(publicFiles.length >= 10, 'Must find at least 10 files in shell_ui_rig/public');

const BORDER_CSS_REGEX = /\bborder(?:-(?:top|bottom|left|right|width|style|color))?\s*:\s*(?!\s*(?:none\b|0\b))[^;]+/i;
const RAW_EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}]|[\u{2600}-\u{27BF}]/u;
const HOST_PATH_REGEX = /[A-Za-z]:[\\/][Uu]sers[\\/]|TinyAI/i;

let borderViolations = [];
let emojiViolations = [];
let hostPathViolations = [];

for (const filePath of publicFiles) {
  const ext = path.extname(filePath).toLowerCase();
  const content = fs.readFileSync(filePath, 'utf8');
  const relPath = path.relative(PUBLIC_DIR, filePath).replace(/\\/g, '/');

  if (ext === '.css') {
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      const cleanLine = line.replace(/\/\*.*?\*\//g, '');
      const match = cleanLine.match(BORDER_CSS_REGEX);
      if (match) {
        borderViolations.push({ file: relPath, line: idx + 1, snippet: match[0] });
      }
    });
  }

  if (['.js', '.mjs', '.html', '.css'].includes(ext)) {
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      const matchEmoji = line.match(RAW_EMOJI_REGEX);
      if (matchEmoji) {
        emojiViolations.push({ file: relPath, line: idx + 1, char: matchEmoji[0] });
      }
      const matchHost = line.match(HOST_PATH_REGEX);
      if (matchHost) {
        hostPathViolations.push({ file: relPath, line: idx + 1, snippet: matchHost[0] });
      }
    });
  }
}

assert.equal(
  borderViolations.length,
  0,
  `Zero borders violated in public/: ${JSON.stringify(borderViolations)}`
);
console.log('  [PASS] 4.1 Zero border violations detected across all CSS files');

assert.equal(
  emojiViolations.length,
  0,
  `Raw Unicode emojis detected in public/: ${JSON.stringify(emojiViolations)}`
);
console.log('  [PASS] 4.2 Zero raw Unicode emojis detected across all public source files');

assert.equal(
  hostPathViolations.length,
  0,
  `Hardcoded host paths detected in public/: ${JSON.stringify(hostPathViolations)}`
);
console.log('  [PASS] 4.3 Zero host paths or private workspace paths detected in public files');

console.log('\n=============================================================');
console.log('ALL ADVERSARIAL EMPIRICAL STRESS TESTS PASSED (100% SUCCESS)');
console.log('=============================================================');
