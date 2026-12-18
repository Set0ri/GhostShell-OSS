import assert from 'node:assert/strict';
import { HostBridgeProcess, resolveAllShellBundles } from '../platform_hal.js';
import { registerResolvedShellBundle, resolveCompanionSpriteFrame } from '../renderer/js/rpc_client.js';
import { landing, planRoute, SurfaceNavigator } from '../renderer/js/overlay/surface_routes.js';
import { project } from '../spatial/desktop_surfaces.js';
import { geometry } from '../spatial/page_host.js';

const area = { x: -120, y: 36, width: 720, height: 360 };
const win = { x: 120, y: 156, width: 300, height: 190, id: 'w1' };
const cover = { ...win, x: 72, y: 120, width: 110, id: 'w2' };
const page = geometry({ frame: win, zoom: 1.5, dx: 0, dy: 30,
  items: [{ x: 80, y: 20, width: 90, height: 30, id: 'test-1', text: 'not needed' }] });
assert.ok(!('text' in page.items[0]));
assert.throws(() => geometry({ ...page, zoom: Infinity }));
const [front, back, element] = project([cover, win], page, area);
assert.equal(front.left, 192);
assert.equal(back.top, 120);
assert.equal(back.leftOpen, false);
assert.equal(back.rightOpen, true);
assert.equal(element.left, 360);
assert.equal(element.top, 180);
assert.equal(landing(back, 'climb_window_left', 90, area), null);
assert.equal(landing({ ...back, top: 8 }, 'jump_to_window_ledge', 90, area), null);
assert.equal(project([cover], page, area).some(r => r.kind === 'component'), false);
const [wall] = project([win], null, area);
const layout = [260, 188, 116].map((top, i) => ({
  ...element, id: 'card-' + i, top, bottom: top + 42, left: 60 + 165*i, right: 168 + 165*i,
}));
// A header and a card with the same center can still be two distinct
// landing sites. Nested elements at virtually the same position are one.
const vertical = [120, 181, 182].map((top, i) => ({ ...element, top, id: 'row-' + i }));
assert.equal(planRoute(vertical, 'jump_components', { x: 200, y: 355, size_scale: 0.8 }, area).length, 2);
const native = new HostBridgeProcess({ ephemeral: true });
const call = native.call.bind(native);
try {
  await call('engine.resize', area);
  for (const c of (await call('engine.get_snapshots')).companions) {
    await call('engine.despawn_companion', { companion_id: c.id });
  }
  const { companion_id } = await call('engine.spawn_companion', { shell_id: 'ghostshell', x: 110, y: 360 });
  const send = (command, args = {}) => call('ui.companion_control', { companion_id, command, ...args });
  await send('set_scale', { scale: 0.75 });
  const tick = async () => (await call('engine.tick', { dt_seconds: 0.05, view: 'stage_v1' })).companions[0];
  let c = await tick();
  let rects = [wall];
  const nav = new SurfaceNavigator(async () => rects, call, () => area);
  let elapsed = 0;
  async function step() {
    c = await tick();
    nav.observe([c], elapsed += 50);
    await nav.pending;
    assert.ok(c.x >= 0 && c.x <= area.width && c.y >= 0 && c.y <= area.height);
  }
  for (const side of ['left', 'right']) {
    const command = 'climb_window_' + side;
    rects = [wall];
    const [target] = planRoute(rects, command, c, area);
    assert.equal(await nav.start(c, command), undefined);
    let climb = 0;
    for (let i = 0; i < 76; i++) {
      await step();
      if (c.locomotion_state === 6) {
        climb++;
        assert.equal(c.facing_left, side === 'right');
        assert.ok(Math.abs(c.x - target.edge[0]) < .01);
        assert.ok(c.vy < 0);
      }
    }
    assert.ok(climb > 5);
    assert.equal(c.active_action, 'SitDangleLegs');
    assert.ok(Math.abs(c.x - target.x) < .01);
    assert.equal(c.y, target.y);
    rects = [{ ...wall, left: wall.left - 16, right: wall.right - 16, top: wall.top + 12 }];
    for (let i = 0; i < 9; i++) await step();
    assert.equal(c.y, target.y + 12);
    assert.ok(Math.abs(c.x - target.x + 16) < .01);
    rects = [];
    for (let i = 0; i < 36; i++) await step();
    assert.ok(!c.surface_id);
    assert.equal(c.y, area.height);
  }
  rects = layout;
  await nav.start(c, 'jump_components');
  const seen = new Set();
  for (let i = 0; i < 91; i++) {
    await step();
    if (c.active_action === 'SitDangleLegs') {
      const card = layout.find(r => r.id === c.surface_id);
      assert.equal(c.y, landing(card, 'jump_components', 90, area).y);
      seen.add(c.surface_id);
    }
  }
  assert.equal(seen.size, 3);
  await send('set_action', { action: 'walk_left' });
  await step();
  assert.ok(!c.surface_id && c.facing_left && c.vx < 0);
  assert.equal((await send('navigate_surface', { points: [{ x: -12, y: 200, id: 'bad' }] })).ok, false);
  await send('navigate_surface', { points: [{ x: 130, y: 200, id: 'one' }, { x: 415, y: 155, id: 'two' }] });
  await tick();
  await send('refresh_surface', { points: [{ x: 415, y: 155, id: 'two' }] });
  assert.ok(!(await tick()).surface_id);
  await send('navigate_surface', { points: [{ x: 260, y: 140, id: 'stale' }] });
  for (let i = 0; i < 90; i++) c = await tick();
  assert.ok(!c.surface_id);
  assert.ok(c.is_grounded && Math.abs(c.y - area.height) < 1);
} finally {
  native.stop();
}
registerResolvedShellBundle('ghostshell', resolveAllShellBundles(['ghostshell']).ghostshell);
const sprite = resolveCompanionSpriteFrame('ghostshell', { locomotion_state: 8, active_action: 'SitDangleLegs' });
assert.match(sprite.url, /sit_and_dangle_legs_strip\.png$/);
assert.ok(sprite.isStrip24Fps);
console.log('Window climbing, moving ledges, DOM jumps, interruption and surface loss passed.');
