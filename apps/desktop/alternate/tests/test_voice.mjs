import { deferred } from './deferred.mjs';
import assert from 'node:assert/strict';
import { MultimodalSensoryController } from '../renderer/js/multimodal_ooda.js';

const calls = [];
const host = {rpc: async (method, params) => calls.push({method, params})};
globalThis.window = {ghostHost: host};
globalThis.document = {getElementById: () => null, createElement: () => ({})};
const mic = new MultimodalSensoryController();
const toggle = () => mic.toggleSpeechRecognition(4);
assert.equal((await toggle()).error, 'unsupported');
assert.equal(calls.length, 0);

// Simultaneous clicks share one permission request. A setup failure releases the stream.
let prompts = 0, stops = 0;
const mediaDevices = {
  async getUserMedia() {
    prompts++;
    return {getTracks: () => [{stop() { stops++; }}]};
  },
};
Object.defineProperty(globalThis, 'navigator', {value: {mediaDevices}, configurable: true});
host.transcribeAudio = async () => ({});
window.AudioContext = class { constructor() { throw new Error('device unavailable'); } };
const results = await Promise.all([toggle(), toggle()]);
assert.ok(results.every(r => !r.listening));
assert.equal(prompts, 1);
assert.equal(stops, 1);
mediaDevices.getUserMedia = async () => { throw new Error('denied'); };
assert.equal((await toggle()).error, 'denied');

// A rejected platform permission never opens a device. Retry issues a fresh
// request, and the short-lived grant ends even on a device failure.
const permissions = [];
let allowed = false;
host.setSensoryConsent = async (kind, start) => {
  permissions.push([kind, start]);
  return allowed;
};
mediaDevices.getUserMedia = async options => {
  assert.equal(options.video, false);
  prompts++;
  throw new Error('device refused');
};
assert.match((await toggle()).error, /not granted/);
assert.equal(prompts, 1);
allowed = true;
assert.equal((await toggle()).error, 'device refused');
assert.equal(prompts, 2);
assert.deepEqual(permissions, [['mic', true], ['mic', true], ['mic', false]]);
delete host.setSensoryConsent;

// Browsers may deliver the final result after a manual stop, then end late.
delete window.AudioContext;
window.SpeechRecognition = class { start() {} stop() {} };
assert.ok((await toggle()).listening);
const old = mic.recognition;
assert.equal(mic.micCapturing, false, 'permission pending');
old.onstart();
assert.equal(mic.micCapturing, true);
assert.equal((await toggle()).listening, false);
assert.equal(mic.micCapturing, false, 'stop before final transcript');
const speech = {results: [[{transcript: 'hello'}]]};
await old.onresult(speech);
await old.onresult(speech);
await toggle();
old.onstart();
old.onend();
assert.equal(mic.micCapturing, false, 'late start cannot mark a new session as listening');
await old.onresult(speech);
assert.ok(mic.micListening);
mic.recognition.onend();
assert.equal(mic.micListening, false);
assert.deepEqual(calls.filter(c => c.method === 'ai.chat').map(c => c.params),
  [{companion_id: 4, require_companion: true, message: 'hello'}]);
console.log('Voice permission, cleanup and final transcript checks passed.');

// Stopping from a different tray must not redirect the transcript or its bubble.
const replies = [];
const controller = new MultimodalSensoryController({ onTranscriptReply: result => replies.push(result) });
const audioNode = () => ({ connect() {}, disconnect() {} });
window.AudioContext = class {
  sampleRate = 48000;
  createMediaStreamSource = audioNode;
  createScriptProcessor = audioNode;
  async close() {}
};
const audioTrack = { stop() { stops++; } };
const stream = { getTracks: () => [audioTrack] };
mediaDevices.getUserMedia = async () => stream;
host.transcribeAudio = async () => ({ ok: true, transcript: 'good morning' });
host.rpc = async (method, params) => {
  calls.push({ method, params });
  return { reply: 'hi' };
};
async function startPcm() {
  assert.ok((await controller.toggleSpeechRecognition(4)).listening);
  assert.equal(controller.micCapturing, true);
  controller._audioProcessor.onaudioprocess({
    inputBuffer: { getChannelData: () => new Float32Array(4096) },
  });
}
await startPcm();
const ended = audioTrack.onended;
ended();
assert.equal(controller.micCapturing, false, 'an external device stop ends the pulse');
await startPcm();
ended();
assert.equal(controller.micCapturing, true, 'stale device callback cannot end another capture');
await controller.toggleSpeechRecognition(9);
assert.equal(calls.at(-1).params.companion_id, 4);
assert.deepEqual(replies, [{ companionId: 4, transcript: 'good morning', reply: 'hi', chatRes: { reply: 'hi' } }]);

const pendingPermission = deferred();
mediaDevices.getUserMedia = () => pendingPermission.promise;
const late = controller.toggleSpeechRecognition(4);
assert.equal(controller.micCapturing, false);
controller.cancelCaptures(4);
mediaDevices.getUserMedia = async () => stream;
await startPcm();
const before = stops;
pendingPermission.resolve(stream);
assert.equal((await late).cancelled, true);
assert.equal(stops, before + 1);
assert.ok(controller.micListening);

const transcribing = deferred();
const transcript = deferred();
host.transcribeAudio = () => { transcribing.resolve(); return transcript.promise; };
const finish = controller.toggleSpeechRecognition(9);
await transcribing.promise;
assert.equal(controller.micCapturing, false);
controller.cancelCaptures();
transcript.resolve({ ok: true, transcript: 'discard me' });
await finish;
assert.equal(replies.length, 1);
assert.equal(calls.filter(c => c.method === 'ai.chat').length, 2);
console.log('Voice ownership, permission races and cancelled transcription passed.');

const originalTimer = globalThis.setTimeout;
const timers = [];
try {
  globalThis.setTimeout = (fn, ms) => { if (ms === 5500) timers.push(fn); return 1; };
  const finished = deferred();
  host.transcribeAudio = async () => ({ ok: true, transcript: 'timer' });
  controller.onTranscriptReply = finished.resolve;
  await startPcm();
  controller.setTargetCompanion(9);
  timers.at(-1)();
  assert.equal((await controller.toggleSpeechRecognition(9)).busy, true);
  const reply = await finished.promise;
  assert.equal(reply.companionId, 4);
  assert.equal(calls.filter(c => c.method === 'ai.chat' && c.params.message === 'timer').length, 1);
} finally {
  globalThis.setTimeout = originalTimer;
}
console.log('Automatic Stop and a concurrent click deliver once to the recording owner.');
