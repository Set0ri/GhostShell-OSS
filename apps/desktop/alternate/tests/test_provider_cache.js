const assert = require('node:assert/strict');
const { HostBridgeProcess } = require('../platform_hal.js');

async function run() {
  const bridge = new HostBridgeProcess({ binaryPath: 'synthetic' });
  bridge.proc = { stdin: { write() {} } };
  function issue(key) {
    const id = bridge.nextId;
    const reply = bridge.call('ai.set_key', { provider: 'gemini', key });
    const pending = bridge.pending.get(id);
    clearTimeout(pending.timer);
    bridge.pending.delete(id);
    return { reply, ...pending };
  }
  const save = issue('initial');
  assert.equal(bridge.cachedApiKeys.gemini, undefined);
  save.resolve({ success: true });
  await save.reply;
  for (const value of ['replacement', '']) {
    const failed = issue(value);
    failed.reject(new Error('save failed'));
    await assert.rejects(failed.reply, /save failed/);
    assert.equal(bridge.cachedApiKeys.gemini, 'initial');
  }
  const late = issue('stale');
  const remove = issue('');
  remove.resolve({ success: true, removed: true });
  await remove.reply;
  late.resolve({ success: true });
  await late.reply;
  assert.equal(bridge.cachedApiKeys.gemini, undefined);
  console.log('Only confirmed provider updates affect the voice cache.');
}
run().catch(err => { console.error(err); process.exitCode = 1; });
