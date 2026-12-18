import { deferred } from './deferred.mjs';
import assert from 'node:assert/strict';
import { TrueAiOodaController, MultimodalSensoryController } from '../renderer/js/multimodal_ooda.js';

const host = {};
globalThis.document = { getElementById: () => null, createElement: () => ({}) };
globalThis.window = { ghostHost: host, addEventListener() {}, removeEventListener() {} };
const observation = { ok: true, width: 8, height: 8, perceptual_hash: 'aaaa0000', base64_jpeg: 'test' };
for (const step of ['capture', 'ui.multimodal', 'ai.vision_ooda']) {
  for (const change of ['none', 'disable', 'switch', 'snooze']) {
    let snoozed = false;
    const vision = new TrueAiOodaController({ isCompanionSnoozed: () => snoozed });
    const entered = deferred();
    const resume = deferred();
    const sent = [];
    host.rpc = async (method, params) => {
      if (method === 'engine.get_snapshots') return { companions: [{ id: 4 }, { id: 9 }] };
      if (method === 'ai.vision_ooda') sent.push(params.companion_id);
      if (method === step) { entered.resolve(); await resume.promise; }
      return method === 'capture' ? observation : { reply: 'hello' };
    };
    host.captureScreenshot = () => host.rpc('capture');
    vision.setTargetCompanion(4);
    vision.setEnabled(true);
    const cycle = vision.stepCycle();
    await entered.promise;
    if (change === 'disable') { vision.setEnabled(false); vision.setEnabled(true); }
    if (change === 'switch') { vision.setTargetCompanion(9); vision.setTargetCompanion(4); }
    if (change === 'snooze') snoozed = true;
    resume.resolve();
    const result = await cycle;
    vision.setEnabled(false);
    assert.deepEqual(sent, change === 'none' || step === 'ai.vision_ooda' ? [4] : []);
    assert.equal(vision.observationsSent, change === 'none' ? 1 : 0);
    if (change !== 'none') assert.equal(result.skipped, 'cancelled');
  }
}

const mediaDevices = {};
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices } });
const controller = new MultimodalSensoryController();
const requests = [];
host.rpc = async (method, params) => requests.push([method, params.action]);
const screen = deferred();
host.captureScreenshot = opts => {
  assert.equal(opts.userInitiated, true);
  return screen.promise;
};
const still = controller.captureScreenAndSend(4);
controller.cancelCaptures(4);
screen.resolve(observation);
assert.equal((await still).cancelled, true);
assert.deepEqual(requests, []);

mediaDevices.getDisplayMedia = async opts => {
  assert.equal(opts.audio, false);
  throw new Error('cancelled');
};
globalThis.MediaRecorder = class {};
assert.equal((await controller.recordScreenClip(4)).ok, false);
assert.equal((await controller.toggleLiveScreenShare(4)).active, false);
assert.deepEqual(requests, [], 'denied capture must not send a message or report success');
assert.equal(controller.clipCapturing, false);
assert.equal(controller.liveShareActive, false);
const picker = deferred();
const started = deferred();
const indicators = [];
const recording = new MultimodalSensoryController({ onUpdate() {
  indicators.push(recording.clipCapturing);
  if (recording.clipCapturing) started.resolve();
} });
globalThis.MediaRecorder = class {
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.onstop(); }
};
mediaDevices.getDisplayMedia = () => picker.promise;
const clip = recording.recordScreenClip(4);
assert.equal(recording.clipCapturing, false, 'picking a screen is not recording');
picker.resolve({ getTracks: () => [] });
await started.promise;
recording.setTargetCompanion(4);
const other = recording._begin('screen', 4);
recording.cancelScreenClip();
assert.equal(other.current(), true, 'stop clip must leave other operations running');
assert.equal((await clip).cancelled, true);
assert.deepEqual(indicators, [true, false], 'clear recording on cancellation');
delete globalThis.MediaRecorder;

let stopped = 0;
const display = deferred();
mediaDevices.getDisplayMedia = () => display.promise;
const share = controller.toggleLiveScreenShare(4);
assert.equal(controller.liveShareActive, false);
controller.cancelCaptures();
display.resolve({ getTracks: () => [{ stop() { stopped++; } }] });
assert.equal((await share).cancelled, true);
assert.equal(stopped, 1);
assert.equal(controller.liveShareTimer, null);
assert.deepEqual(requests, [['ui.multimodal', 'live_screenshare']]);
console.log('Screen cancellation, retargeting, snooze and late permission checks passed.');

// A failed live-share start must release its stream, without stopping audio.
const track = { stop() { stopped++; } };
mediaDevices.getDisplayMedia = async () => ({
  getTracks: () => [track], getVideoTracks: () => [track],
});
const shareStates = [];
controller.onUpdate = () => shareStates.push(controller.liveShareActive);
host.rpc = async () => { throw new Error('host offline'); };
assert.equal((await controller.toggleLiveScreenShare(4)).error, 'share_start_failed');
assert.equal(stopped, 2);
assert.deepEqual(shareStates, [true, false], 'stream start followed by host failure');
assert.equal(controller.liveShareActive, false);
assert.equal(controller.liveShareStream, null);

let screenshots = 0;
host.captureScreenshot = async () => { screenshots++; return observation; };
host.rpc = async () => {};
assert.equal((await controller.toggleLiveScreenShare(4)).active, true);
assert.equal(screenshots, 0, 'a missing frame never widens capture beyond the selected source');
track.onended();
assert.equal(controller.liveShareActive, false);
assert.equal(shareStates.at(-1), false);
assert.equal(controller.liveShareTimer, null);

const sending = deferred();
const resume = deferred();
host.rpc = async method => {
  assert.equal(method, 'ui.multimodal');
  sending.resolve();
  await resume.promise;
};
const attachment = controller.attachFilePayload({ name: 'sample.txt', size: 3 }, 4);
await sending.promise;
controller.cancelCaptures(4);
resume.resolve();
assert.equal((await attachment).cancelled, true);
assert.equal(controller.pendingAttachment, null);
console.log('Failed screen-share startup and cancelled file attachment passed.');
