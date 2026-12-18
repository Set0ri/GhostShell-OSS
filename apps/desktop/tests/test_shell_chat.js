'use strict';

// Load the real IPC handlers in this test process without starting Electron,
// reading user settings, or contacting a provider.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const handlers = new Map();
require.cache[require.resolve('electron')] = { loaded: true, exports: {
  app: { on() {}, whenReady: () => new Promise(() => {}) },
  ipcMain: { on() {}, handle: (name, fn) => handlers.set(name, fn) }
} };
process.env.GHOSTSHELL_SETTINGS_PATH = path.join(__dirname, 'nonexistent', 'fixture.json');
process.env.GEMINI_API_KEY = 'mock';
process.env.OPENROUTER_API_KEY = 'mock';
require('../main');

function sender() {
  const sender = new EventEmitter();
  sender.mainFrame = { url: pathToFileURL(path.resolve(__dirname, '../renderer/overlay.html')).href };
  return { sender, senderFrame: sender.mainFrame };
}

async function run() {
  const overlay = sender();
  const dashboard = sender();
  const send = handlers.get('send-chat-message');
  const stop = handlers.get('cancel-chat-message');
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body), signal: options.signal });
    return { ok: true, json: async () => ({
      candidates: [{ content: { parts: [{ text: 'ok' }] } }],
      choices: [{ message: { content: 'ok' } }]
    }) };
  };
  const payload = { requestId: '1', text: 'hello' };
  const local = await send(dashboard, { ...payload, model: 'local-companion' });
  assert.ok(local.isLocalFallback);
  const unsupported = await send(dashboard, { ...payload, model: 'local-companion', screenshotBase64: 'abc' });
  assert.equal(unsupported.success, false);
  assert.equal(calls.length, 0, 'local mode must never use a provider even with keys configured');
  await send(overlay, { ...payload, model: 'Gemini 2.5 Pro', fileText: 'attached' });
  assert.match(calls[0].url, /gemini-2.5-pro:/);
  assert.match(calls[0].body.contents[0].parts[0].text, /attached/);
  await send(dashboard, { ...payload, model: 'gemini-2.5-flash', screenshotBase64: 'data:application/pdf;base64,aaaa' });
  assert.match(calls[1].url, /gemini-2.5-flash:/);
  assert.equal(calls[1].body.contents[0].parts[1].inlineData.mimeType, 'application/pdf');
  await send(overlay, { ...payload, model: 'Claude Sonnet 4.6' });
  assert.equal(calls[2].body.model, 'anthropic/claude-sonnet-4.6');
  global.fetch = (url, { signal }) => new Promise((resolve, reject) => {
    calls.push({ url, signal });
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  const pending = send(overlay, payload);
  stop(dashboard, payload.requestId);
  assert.equal(calls[3].signal.aborted, false, 'other windows cannot cancel a request');
  stop(overlay, payload.requestId);
  assert.equal(calls[3].signal.aborted, true);
  assert.ok((await pending).cancelled);
  assert.equal(calls.length, 4, 'cancelled requests must not fall through to OpenRouter');
  assert.equal(overlay.sender.listenerCount('destroyed'), 0);
  console.log('PASS chat routes, local-only mode, attachments, sender isolation and abort');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
