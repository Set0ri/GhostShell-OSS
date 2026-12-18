import { deferred } from './deferred.mjs';
import assert from 'node:assert/strict';
import { StageTicks } from '../stage_ticks.js';
import { HostBridgeProcess } from '../platform_hal.js';
import { OverlayStageController } from '../renderer/js/overlay_runtime.js';

const owner = () => true;
const params = { dt_seconds: 0.0125, view: 'stage_v1' };

// Drop the first response *after* native execution. Reading the receipt
// must reproduce the complete original result without advancing again.
const native = new HostBridgeProcess({ ephemeral: true });
try {
  const coordinator = new StageTicks();
  const call = native.call.bind(native);
  const { companion_id } = await call('engine.spawn_companion', { shell_id: 'aria' });
  await call('swarm.drop_item', { x: 30, y: 50, item_type: 'coin' });
  const full = await call('engine.get_snapshots');
  assert.ok(full.items.length);
  assert.deepEqual(await call('engine.get_snapshots', { view: 'unknown' }), full);
  for (const c of full.companions) {
    assert.deepEqual(Object.keys(c.foveated_neighbors).sort(), ['contact', 'near', 'peripheral', 'social']);
    delete c.foveated_neighbors;
  }
  assert.deepEqual(await call('engine.get_snapshots', { view: 'stage_v1' }), full);
  const world = await call('engine.get_world_state', { view: 'stage_v1' });
  assert.ok(world.companions.every(c => c.foveated_neighbors));
  assert.deepEqual(world.items, full.items);
  await call('ui.push_message', { companion_id, message: 'Receipt check' });
  await call('ui.companion_control', { companion_id, command: 'set_action', action: 'Dance' });
  const methods = [];
  let lost;
  native.call = async (method, args) => {
    methods.push(method);
    const result = await call(method, args);
    if (method === 'engine.tick' && !lost) {
      lost = result;
      throw new Error('lost response');
    }
    return result;
  };
  const recovered = await coordinator.advance(native, params, owner);
  assert.deepEqual(methods, ['engine.tick', 'bridge.recover_stage_tick']);
  assert.ok(lost.hooks.length > 0);
  assert.ok(lost.companions.every(c => !('foveated_neighbors' in c)));
  assert.equal(lost.companions.find(c => c.id === companion_id).unread_count, 1);
  assert.deepEqual(recovered, lost);
  const next = await coordinator.advance(native, params, owner);
  assert.ok(Math.abs(next.elapsed_seconds - lost.elapsed_seconds - params.dt_seconds) < 1e-5);
  await assert.rejects(call('bridge.recover_stage_tick', { stage_receipt: 1 }), /unavailable/);
  native.stop();
  await assert.rejects(call('bridge.recover_stage_tick', { stage_receipt: 2 }), /unavailable/);
} finally {
  native.stop();
}

// A queued advance belonging to the previous window must never execute,
// even when ownership returns to it while a previous request is outstanding.
const gate = new StageTicks();
const first = deferred();
let calls = 0;
const bridge = { call: () => ++calls === 1 ? first.promise : { n: calls } };
const draining = gate.advance(bridge, params, owner);
await Promise.resolve();
const stale = gate.advance(bridge, params, owner);
gate.transfer();
gate.transfer();
const fresh = gate.advance(bridge, params, owner);
assert.equal(calls, 1);
first.resolve({ n: 1 });
assert.equal(await draining, null);
assert.equal(await stale, null);
assert.deepEqual(await fresh, { n: 2 });
assert.equal(calls, 2);

for (const restart of [true, false]) {
  const attempts = [];
  const failed = {
    proc: {},
    async call(method) {
      attempts.push(method);
      if (method === 'engine.get_snapshots') return { n: 3 };
      if (restart) this.proc = {};
      throw new Error('disconnected');
    },
  };
  const resync = await gate.advance(failed, params, owner);
  assert.deepEqual(resync, { n: 3, stage_gap: true });
  assert.deepEqual(attempts, restart
    ? ['engine.tick', 'engine.get_snapshots']
    : ['engine.tick', 'bridge.recover_stage_tick', 'engine.get_snapshots']);
}

// A four-step catch-up must stop at every asynchronous handoff boundary.
const host = {};
globalThis.window = { ghostHost: host };
globalThis.document = { getElementById: () => null, createElement: () => ({}) };
const originalTimer = globalThis.setTimeout;
try {
  globalThis.setTimeout = () => 1;
  for (const mode of ['normal', 'transfer', 'stop', 'restart', 'unknown', 'hidden']) {
    const sent = [], painted = [];
    const stage = Object.assign(Object.create(OverlayStageController.prototype), {
      running: true, runGeneration: 1, ownerGeneration: 1,
      isDesktopOverlayWindow: mode === 'hidden', overlayActive: false,
      physicsHz: 60, physicsAccumSec: 0, hasTickedOnce: true,
      elapsedLocalSec: 0, lastLoopPerfMs: performance.now() - 100,
      renderFrame: async frame => painted.push(frame),
    });
    host.rpc = async method => {
      sent.push(method);
      if (sent.length === 1) {
        if (mode === 'transfer') stage.setOverlayActive(true);
        if (mode === 'stop') stage.running = false;
        if (mode === 'restart') stage.runGeneration++;
        if (mode === 'unknown') throw new Error('missing receipt');
      }
      return { n: sent.length, hooks: [sent.length] };
    };
    await stage.loop();
    if (mode === 'normal') {
      assert.deepEqual(painted, [{ n: 4, hooks: [1, 2, 3, 4] }]);
    } else {
      assert.deepEqual(sent, mode === 'hidden' ? [] : ['engine.tick']);
      assert.deepEqual(painted, []);
      if (mode === 'unknown') {
        assert.equal(stage.physicsAccumSec, 0);
        await stage.loop();
        assert.deepEqual(sent, ['engine.tick', 'engine.get_snapshots']);
      }
    }
  }
} finally {
  globalThis.setTimeout = originalTimer;
}
console.log('Native reply recovery, handoff, restart, observer and ordered step checks passed.');
