import assert from 'node:assert/strict';
import { HostBridgeProcess, resolveAllShellBundles } from '../platform_hal.js';
import { registerResolvedShellBundle, resolveCompanionSpriteFrame } from '../renderer/js/rpc_client.js';
import { SHIMEJI_37_BENCH_ACTIONS, LOCOMOTION_STATE as S } from '../renderer/js/shimeji_catalog.js';
import { spriteTransform } from '../renderer/js/sprite_orientation.js';

// Issue each action while the previous action is still active. This catches
// cases where the pose changes but velocity or the previous surface survives.
const native = new HostBridgeProcess({ ephemeral: true });
const call = native.call.bind(native);
const tick = async () => (await call('engine.tick', { dt_seconds: 1 / 60, view: 'stage_v1' })).companions[0];
const states = new Map([
  [S.IDLE, ['Stand', 'Spin', 'CastSpell', 'wand_duel', 'gear_5_transform', 'eva_entry_plug_boarding']],
  [S.WALK, ['Walk']], [S.RUN, ['Run', 'Dash', 'foraging_dash']],
  [S.JUMP, ['Jump', 'Bounce', 'Flip']], [S.FALL, ['Fall']], [S.LAND, ['Trip']],
  [S.CLIMBING_WALL, ['ClimbWall', 'GrabWall', 'PullWindow', 'PeekEdge']],
  [S.CEILING_CRAWL, ['CeilingCrawl', 'CeilingHang']],
  [S.SITTING, ['Sit', 'SitDangleLegs', 'SitLookUp', 'Yawn', 'Meditate', 'Read', 'eat_popcorn', 'DrinkTea', 'Blush']],
  [S.SLEEPING, ['Sleep', 'Sprawl']],
  [S.CHEER, ['Cheer', 'Dance', 'Wave', 'PoseVictory', 'SplitClone']],
]);
assert.deepEqual([...states.values()].flat().sort(), SHIMEJI_37_BENCH_ACTIONS.map(a => a.id).sort());
try {
  await call('engine.resize', { width: 960, height: 540 });
  for (const c of (await call('engine.get_snapshots')).companions) {
    await call('engine.despawn_companion', { companion_id: c.id });
  }
  for (const shell_id of ['ignis', 'cyber_ta', 'cyra', 'viper']) {
    const { companion_id } = await call('engine.spawn_companion', { shell_id, x: 480, y: 540 });
    const set = action => call('ui.companion_control', { companion_id, command: 'set_action', action, duration_secs: 5 });
    const bundle = resolveAllShellBundles([shell_id])[shell_id];
    registerResolvedShellBundle(shell_id, bundle);
    for (const [verb, state] of [['walk', S.WALK], ['run', S.RUN], ['dash', S.RUN],
      ['crawl', S.FLOOR_CRAWL], ['ceiling_crawl', S.CEILING_CRAWL], ['jump', S.JUMP]]) {
      for (const side of ['left', 'right']) {
        const left = side === 'left';
        const action = verb + '_' + side;
        await set('stand');
        const start = await tick();
        await set(action);
        let c;
        for (let i = 0; i < 6; i++) c = await tick();
        assert.equal(c.locomotion_state, state, action);
        assert.equal(c.facing_left, left, action);
        assert.ok(left ? c.x < start.x : c.x > start.x, action);
        assert.equal(Math.sign(c.vx), left ? -1 : 1);
        if (state === S.CEILING_CRAWL) assert.equal(c.y, 88);
        if (state === S.JUMP) assert.ok(c.y < start.y);
        const { url, descriptor } = resolveCompanionSpriteFrame(shell_id, c);
        assert.ok(url);
        const style = spriteTransform(shell_id, descriptor.key, url, left);
        if (['walk', 'run', 'dash'].includes(verb)) {
          const artFacesRight = verb === 'dash' && ['cyra', 'viper'].includes(shell_id);
          assert.equal(style.transform.includes('scale(-'), left === artFacesRight, shell_id + ' ' + action);
        }
      }
    }
    for (const [state, actions] of states) {
      for (const action of actions) {
        await set('walk_right');
        await set(action);
        const c = await tick();
        assert.equal(c.locomotion_state, state, action);
        if ([S.IDLE, S.SITTING, S.CHEER, S.SLEEPING, S.LAND].includes(state) ||
            ['GrabWall', 'PeekEdge', 'PullWindow', 'CeilingHang'].includes(action)) {
          assert.equal(c.vx, 0, action);
          assert.equal(c.vy, 0, action);
          const later = await tick();
          assert.deepEqual([later.x, later.y], [c.x, c.y], action);
        }
      }
    }
    for (const side of ['left', 'right']) {
      const left = side === 'left';
      await set(side + '_wall_climb');
      const c = (await call('engine.get_snapshots')).companions[0];
      assert.equal(c.x, left ? 44 : 916);
      assert.equal(c.facing_left, left);
      const next = await tick();
      assert.ok(next.y < c.y);
      await set('GrabWall');
      assert.equal((await tick()).y, next.y);
      await set('Jump');
      const jumping = await tick();
      assert.equal(jumping.facing_left, !left);
      assert.ok(left ? jumping.x > c.x : jumping.x < c.x);
    }
    await call('engine.despawn_companion', { companion_id });
  }
  // An individual command must preempt shared movement, even if the new
  // command is another Run and even after the next relay handoff.
  for (const group of ['orbi_sync_dash', 'group_stack', 'group_leapfrog', 'group_race']) {
    const twins = group === 'orbi_sync_dash';
    const ids = [];
    for (const shell_id of twins ? ['orbi_pink', 'orbi_navy'] : ['ignis', 'aria']) {
      const { companion_id } = await call('engine.spawn_companion', { shell_id, x: 270 + 80 * ids.length, y: 540 });
      ids.push(companion_id);
    }
    if (twins) await call('swarm.trigger_orbi_group', { action: group });
    else await call('swarm.trigger_group_behavior', { behavior: group });
    const step = async () => (await call('engine.tick', { dt_seconds: 0.05, view: 'stage_v1' })).companions[1];
    const before = await step();
    await call('ui.companion_control', { companion_id: ids[1], command: 'set_action', action: 'run_left', duration_secs: 5 });
    let after;
    for (let i = 0; i < 23; i++) after = await step();
    assert.ok(after.x < before.x && after.facing_left && after.y === 540, group);
    assert.equal(after.locomotion_state, S.RUN, group);
    for (const companion_id of ids) await call('engine.despawn_companion', { companion_id });
  }
} finally {
  native.stop();
}

for (const [state, key] of [[3, 'jump'], [4, 'fall'], [5, 'land'], [0, 'idle']]) {
  const sprite = resolveCompanionSpriteFrame('ignis', { active_action: 'Jump', locomotion_state: state });
  assert.equal(sprite.descriptor.key, key);
}
assert.equal(resolveCompanionSpriteFrame('ignis', { active_action: 'Stand', locomotion_state: 15 }).descriptor.key, 'dash');
assert.equal(resolveCompanionSpriteFrame('ignis', { active_action: 'Walk', is_dragging: true }).descriptor.key, 'dragged');
assert.equal(spriteTransform('cyber_ta', 'climb', 'climb_strip.png', true).transform, 'scale(-1.000, 1.000)');
assert.equal(spriteTransform('cyra', 'ceiling', 'walk.gif', true).transform, 'scale(1.000, -1.000)');
console.log('Directional controls and all bench actions passed for four shells.');
