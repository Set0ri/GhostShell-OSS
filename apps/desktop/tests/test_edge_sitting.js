'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine');
const { OverlayApp, CompanionInstance } = require('../renderer/js/overlay_app');
const { Director, repertoire } = require('../renderer/js/physics/physical_behavior');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu');
const { packActionLabel, packForm, resolvePackClip } = require('../renderer/js/data');
const library = require('../renderer/js/shell_library');

const low = { hwnd: 12, x: 220, y: 218, width: 550, height: 460, isForeground: true, zIndex: 0 };
const high = { ...low, y: 20 };
const panel = { x: 40, y: 204, width: 384, height: 206, left: true, right: true };

function fixture(assetDir = 'brio', ledge = ['ledge_sit', 'ledge_dangle']) {
  const keys = ['idle', 'walk', 'run', 'climb', 'jump', 'fall', 'sit', 'ceiling', ...ledge];
  const clips = Object.fromEntries(keys.map(k => [k, k + '.gif']));
  const shell = { id: assetDir + '_shimeji', assetDir, capabilities: { clips } };
  const p = new Engine({ shell, x: 40, width: 100, height: 100, windowWidth: 1280, windowHeight: 850, speedJitter: 1 });
  p.y = p.floorY;
  const c = { id: shell.id, shell, physics: p };
  const messages = [];
  const app = Object.assign(Object.create(OverlayApp.prototype), {
    windowSensingEnabled: true, updateAttachedUI() {},
    speechBubble: { show(text) { messages.push(text); } },
    companionManager: {
      companions: new Map([[c.id, c]]), getActiveCompanion: () => c,
      setDesktopWindows: w => p.setDesktopWindows(w)
    }
  });
  return { c, p, shell, app, messages, menu: new OverlayContextMenu(app) };
}

function settle(p) {
  for (let i = 0; i < 1200 && p.surfaceRoute?.phase !== 'perch'; i++) p.tick(1 / 60);
  assert.equal(p.surfaceRoute?.phase, 'perch');
  assert.equal(p.state, 'ledge_dangle');
  return resolvePackClip(p.shell, p.state, p);
}

function mockApi(t, ghostShellApi) {
  const before = global.window;
  global.window = { ghostShellApi };
  t.after(() => { if (before === undefined) delete global.window; else global.window = before; });
}

test('Visual Scan prefers an interior seat over a high window and still cycles through both', async t => {
  const { p, app, messages } = fixture();
  mockApi(t, { captureScreenThumbnail: async () => ({
    success: true, windows: [high], panelWindowId: high.hwnd, panels: [panel]
  }) });
  const first = await app.triggerVisionScan();
  assert.deepEqual([first.panel, first.hang, first.count], [true, false, 2]);
  assert.equal(first.climb, false);
  assert.match(messages.at(-1), /sit on the panel edge/);
  assert.equal(settle(p), 'ledge_sit.gif');
  assert.equal(p.y + 76, high.y + panel.y);
  const second = await app.triggerVisionScan();
  assert.equal(second.hang, true);
  assert.equal(settle(p), 'ceiling.gif');
});

function drag(p, x, y) {
  p.startDrag(x, y);
  p.dragTo(x, y);
  return p.dragLanding().target;
}

test('a moving drop can seat at the pointer, hips or feet without changing throws elsewhere', () => {
  for (const offset of [0, 26, 50]) {
    const { p, c } = fixture();
    p.setDesktopWindows([low]);
    const y = low.y - offset;
    p.isDeploymentDrop = true;
    p.startDrag(400, y + 15);
    p.dragHistory[0].t -= 50;
    p.dragTo(420, y);
    const { target, gentle } = p.dragLanding();
    assert(!gentle && target?.seatOnly);
    const guide = c._perchGuide = { style: {}, classList: { toggle(key, on) { this[key] = on; } } };
    p.on('tick', () => CompanionInstance.prototype._updatePerchGuide.call(c));
    p.tick(1 / 60);
    assert(!guide.hidden && guide.classList['can-sit']);
    p.endDrag(420, y);
    assert(guide.hidden);
    assert.equal(p.isDeploymentDrop, false);
    assert.equal(settle(p), 'ledge_sit.gif');
    assert.equal(p.y + 76, low.y);
    assert.equal(p.x + 50, 420);
    assert.equal(p.vx, 0);
    p.startDrag(80, y);
    p.dragHistory[0].t -= 50;
    p.dragTo(100, y);
    p.endDrag();
    assert.equal(p.surfaceRoute, null);
    assert(p.vx > 4);
  }
});

test('only a named transformation can borrow its base seat without losing its form', () => {
  const { p, shell } = fixture('seat_forms');
  shell.capabilities.motion = {
    poses: {}, bridges: {}, durations: {},
    transformations: [{ id: 'storm' }],
    forms: { storm: { 'idle.gif': 'storm-idle.webp' }, baby: { 'idle.gif': 'baby-idle.webp' } }
  };
  packForm(shell, 'storm');
  assert.deepEqual(repertoire(shell).roles.get('ledge_dangle'), ['ledge_sit']);
  assert(!repertoire(shell).has('walk'));
  p.setDesktopWindows([low]);
  drag(p, 420, low.y);
  p.endDrag();
  assert.equal(settle(p), 'ledge_sit.gif');
  assert.equal(packForm(shell), 'storm');
  packForm(shell, 'baby');
  assert(!repertoire(shell).has('ledge_dangle'));
  packForm(shell, 'adolescent');
});

test('Mac pickup refreshes bounds and mouseup seats at the final point between move events', async t => {
  const { p, c, app } = fixture();
  let queries = 0;
  mockApi(t, { platform: 'darwin', getDesktopWindows: async () => {
    queries++;
    return { windows: [low] };
  } });
  const handlers = {};
  window.addEventListener = (name, fn) => { handlers[name] = fn; };
  app.closeAllChromeToIdle = app.showDragCloseTarget = app.checkDragCloseCollision = app.hideDragCloseTarget = () => {};
  app.companionManager.focusCompanion = app.companionManager.updateAttachedUI = () => {};
  c._isPointerDown = true;
  c._dragStartPos = { x: 380, y: low.y + 65 };
  app._bindWindowDragListeners();
  handlers.mousemove({ clientX: 410, clientY: low.y + 35 });
  await Promise.resolve();
  assert.equal(queries, 1);
  assert.equal(p.dragLanding().target, null);
  p.dragHistory.forEach(sample => { sample.t -= 80; });
  handlers.mouseup({ clientX: 418, clientY: low.y });
  t.after(() => clearTimeout(c._ledgeTimer));
  assert.equal(settle(p), 'ledge_sit.gif');
  assert.equal(p.x + 50, 418);
  assert.equal(p.y + 76, low.y);
});

test('an interrupted or private drag cannot restore window bounds from a late query', async t => {
  const { p, c, app } = fixture();
  let reply, queries = 0;
  mockApi(t, { platform: 'darwin', getDesktopWindows: () => {
    queries++;
    return new Promise(resolve => { reply = resolve; });
  } });
  p.startDrag(400, low.y);
  app._scanTicket = 1;
  const pending = app._refreshDragWindows(c, 1);
  assert.equal(queries, 1);
  app._clearWindowMotion();
  reply({ windows: [low] });
  await pending;
  assert.equal(p.desktopWindows.length, 0);
  app.permissionGate = { privacyShieldPaused: true };
  await app._refreshDragWindows(c, app._scanTicket);
  app.permissionGate.privacyShieldPaused = false;
  app.windowSensingEnabled = false;
  await app._refreshDragWindows(c, app._scanTicket);
  assert.equal(queries, 1);
});

test('a scanned panel can seat another shell at the guide until Hop down, without a second capture', async t => {
  const { app, p } = fixture();
  const { c, p: peer } = fixture('raven_paper_4x');
  app.companionManager.companions.set(c.id, c);
  app.companionManager.setDesktopWindows = wins => [p, peer].forEach(a => a.setDesktopWindows(wins));
  let captures = 0;
  mockApi(t, { captureScreenThumbnail: async () => {
    captures++;
    return { success: true, windows: [low], panels: [panel], panelWindowId: low.hwnd };
  } });
  await app.triggerVisionScan();
  assert.equal(settle(p), 'ledge_sit.gif');
  const x = low.x + panel.x + 42, y = low.y + panel.y;
  const target = drag(peer, x, y);
  assert(target.seatOnly && target.panel);
  const guide = c._perchGuide = { style: {} };
  CompanionInstance.prototype._updatePerchGuide.call(c);
  assert.equal(parseFloat(guide.style.top), y - 2);
  assert.equal(parseFloat(guide.style.left), low.x + panel.x);
  peer.endDrag();
  assert.equal(settle(peer), 'ledge_sit.gif');
  assert.equal(peer.x + peer.width / 2, x);
  for (let i = 0; i < 200; i++) {
    p.tick(.1);
    peer.tick(.1);
  }
  assert.equal(p.surfaceRoute, null);
  assert.equal(peer.surfaceRoute.phase, 'perch');
  peer.setDesktopWindows([{ ...low, x: low.x + 40, y: low.y + 30 }]);
  assert.equal(peer.x + peer.width / 2, x + 40);
  assert.equal(peer.y + 59.4, y + 30);
  peer.stopSurfaceVisit();
  assert.equal(peer.surfaceRoute, null);
  assert.equal(captures, 1);
});

test('a gentle placement on a live component works in Still and releases on removal', async t => {
  const { p, app } = fixture();
  let items = [panel];
  const director = new Director(app, {});
  director.configure({ physical_behavior: 'still', physical_engine: false });
  app.autoWindowVisits = false;
  p.setDesktopWindows([low]);
  let reads = 0;
  mockApi(t, { componentSurfaces: async manual => {
    assert.equal(manual, true);
    reads++;
    return { id: low.hwnd, items };
  } });
  assert.equal(drag(p, 414, low.y + panel.y), null);
  await director.observe(true);
  assert(p.dragLanding().target?.live);
  p.endDrag();
  assert.equal(settle(p), 'ledge_sit.gif');
  items = [];
  await director.observe(true);
  assert.equal(p.surfaceRoute, null);
  assert.equal(reads, 2);
  director.configure({ window_exploration: 'edges' });
  drag(p, 414, low.y + panel.y);
  await director.observe(true);
  assert.equal(reads, 2);
  assert.equal(p.dragLanding().target, null);
});

test('placement ignores stale, occluded, resized and closed panels, plus throws', () => {
  const { p } = fixture();
  const y = low.y + panel.y;
  for (const update of [
    () => { p.scannedPanels.until = 0; },
    () => p.setDesktopWindows([{ ...low, width: low.width - 1 }]),
    () => p.setDesktopWindows([{ ...low, hwnd: 22, zIndex: -1, y: y - 198 }, low]),
    () => { p.setDesktopWindows([]); p.setDesktopWindows([low]); },
    () => p.setTravelSettings({ window_sensing_enabled: false })
  ]) {
    p.setDesktopWindows([low]);
    p.rememberScan([panel], low.hwnd);
    assert(drag(p, 391, y)?.panel);
    update();
    assert.equal(p.dragLanding().target, null);
    p.endDrag();
    assert.equal(p.surfaceRoute, null);
  }
  p.setTravelSettings({ window_sensing_enabled: true });
  p.setDesktopWindows([low]);
  p.rememberScan([panel], low.hwnd);
  p.startDrag(280, y);
  p.dragHistory[0].t -= 55;
  p.dragTo(400, y);
  p.endDrag();
  assert(p.vx > 4);
  assert.equal(p.surfaceRoute, null);
});

test('seated bodies and braced hands meet the window or panel at the actual clip scale', () => {
  // Measured support rows in the original exports, including transparent padding.
  // Check the artwork independently of the engine's reported goal.contact.
  for (const [slug, row, height, form = 'adolescent'] of [
    ['nightlight_pastoral_hd', 1027, 1440], ['nightlight_pastoral_hd', 1073, 1440, 'baby'],
    ['nightlight_pastoral_hd', 1047, 1440, 'adult'], ['nightlight_pastoral_hd', 876, 1440, 'ancient'],
    ['nightlight_pastoral_hd', 978, 1440, 'legendary'], ['milk_pastoral_hd', 305, 512, 'legendary'],
    ['luffy_gear5_toon_6x', 307, 512], ['luffy_gear5_toon_6x', 333, 512, 'legendary'],
    ['cc_paper_lily_3x', 289, 512], ['cc_paper_lily_3x', 298, 512, 'legendary'],
    ['brio_24fps', 410, 512], ['mote_24fps', 449, 512], ['orbi_navy', 321, 400],
    ['boa_hancock_ink_pond', 305, 512], ['boa_hancock_amber_dream', 315, 512],
    ['antigravity_witch_24fps', 184, 256], ['lunar_lounger', 157, 256],
    ['ino_apricot_bloom', 846, 1440], ['ino_apricot_silk', 279, 512],
    ['ino_yamanaka', 308, 512], ['goku', 309, 512], ['hinata_24fps', 867, 1440],
    ['hinata_plum_blossom', 850, 1440]
  ]) {
    const { shell } = fixture(slug);
    if (form !== 'adolescent') {
      shell.capabilities.motion = { poses: {}, bridges: {}, durations: {},
        forms: { [form]: { 'idle.gif': 'form.webp', 'ledge_sit.gif': 'form-seat.webp' } } };
      packForm(shell, form);
    }
    const win = { ...low, y: 310 };
    for (const size of [60, 196, 300]) {
      const p = new Engine({ shell, x: 300, width: size, height: size, windowWidth: 1280, windowHeight: 900 });
      const contact = y => assert(Math.abs(p.y + size * row / height - y) <= 1, slug + ' at ' + size);
      p.setDesktopWindows([win]);
      p.rememberScan([panel], win.hwnd);
      for (const y of [win.y, win.y + panel.y]) {
        const target = drag(p, 450, y);
        assert(target?.seatOnly && target.edge.y === y, slug);
        p.endDrag();
        assert(p.surfaceRoute?.placed, slug);
        settle(p);
        contact(y);
      }
      p.setDesktopWindows([{ ...win, y: win.y + 35 }]);
      contact(win.y + panel.y + 35);
      p.stopSurfaceVisit();
      assert(p.visitSurface([panel], win.hwnd, 1, false));
      settle(p);
      contact(win.y + panel.y + 35);
    }
    if (form !== 'adolescent') packForm(shell, 'adolescent');
  }
});

test('original imported seats and their GIF-only editions use the matching support line', () => {
  for (const [assetDir, frame, contact] of [
    ['flame_chef', 16, .775], ['weather_navigator', 17, .86], ['soul_bard', 25, .928]
  ]) {
    const { p, shell } = fixture(assetDir);
    shell.capabilities = { hasShime1: true };
    p.setDesktopWindows([low]);
    for (const full of [true, false]) {
      shell.capabilities.hasShime1 = full;
      drag(p, 450, low.y);
      p.endDrag();
      assert.equal(p.surfaceRoute?.phase, 'perch');
      const source = library.fromState(shell, p.state, p, true);
      assert.equal(source, full ? 'shime' + frame + '.png' : 'idle.gif');
      assert(Math.abs(p.y + (full ? contact : .946) * p.height - low.y) < .01);
      p.stopSurfaceVisit();
    }
    assert.equal(library.fromState(shell, 'sit', {}), 'sit.gif');
    shell.capabilities = { clips: { idle: 'idle.gif', ledge_sit: 'seat.gif' } };
    assert.equal(library.legacyEdgeSeat(shell), null);
    assert.equal(library.edgeSeatKey(shell), 'ledge_sit');
  }
});

test('ordinary visits and manual window drops use the same seat and never turn into overhead poses', () => {
  const { p } = fixture();
  p.setDesktopWindows([low]);
  assert(p.visitWindow(false));
  assert.equal(settle(p), 'ledge_sit.gif');
  assert(drag(p, 390, low.y)?.seatOnly);
  p.endDrag();
  assert.equal(settle(p), 'ledge_sit.gif');
  p.setDesktopWindows([high]);
  assert.equal(p.surfaceRoute, null);
});

test('right-click seating uses only bounds, follows a moving edge and lets go if headroom disappears', async t => {
  const { c, p, app, menu, messages } = fixture();
  let windows = [high];
  let captures = 0;
  mockApi(t, { getDesktopWindows: async () => ({ windows }), captureScreenThumbnail: () => captures++ });
  const actions = () => menu.getActionList(c, { includeWindowActions: true });
  p.wallClimbEnabled = false;
  assert.equal(actions().find(a => a.id === 'window_sit').label, 'Sit on an edge');
  assert(!actions().some(a => a.id === 'window_climb'));
  const choose = async () => {
    assert(menu.dispatchAction('window_sit', c));
    await new Promise(resolve => setImmediate(resolve));
  };
  await choose();
  assert.equal(p.surfaceRoute, null);
  assert.match(messages.at(-1), /room to sit/);
  windows = [high, { ...low, hwnd: 13, isForeground: false, x: 800, width: 440, zIndex: 1 }];
  p.groupPlay = {};
  let interrupted = false;
  p.interruptPlan = () => { interrupted = true; };
  await choose();
  assert(interrupted);
  assert.equal(p.groupPlay, null);
  assert.equal(p.surfaceRoute.id, 13);
  assert(!p.surfaceRoute.useEdge);
  assert.equal(settle(p), 'ledge_sit.gif');
  const x = p.x;
  p.setDesktopWindows([{ ...windows[1], x: 780, y: 198 }]);
  assert.equal(p.x, x - 20);
  assert.equal(p.y + 76, 198);
  p.setDesktopWindows([{ ...windows[1], y: 68 }]);
  assert.equal(p.surfaceRoute, null);
  assert.equal(captures, 0);
  app.windowSensingEnabled = false;
  assert(!actions().some(a => a.id === 'window_sit'));
});

test('seat-only routes select the matching seated artwork and respect older packs', () => {
  for (const [assetDir, actions, expected] of [
    ['ruby_pastoral_hd', ['ledge_sit', 'ledge_dangle'], 'ledge_dangle'],
    ['brio', ['ledge_dangle', 'ledge_sit'], 'ledge_sit'],
    ['classic', ['sit_and_dangle_legs'], 'sit_and_dangle_legs'],
    ['simple', [], 'sit']
  ]) {
    const { p, shell } = fixture(assetDir, actions);
    p.setDesktopWindows([low]);
    assert(p.visitWindow(false, true));
    assert.equal(settle(p), expected + '.gif');
    if (actions.length) assert.equal(packActionLabel(expected, shell), 'Sit on an edge');
    assert.equal(resolvePackClip(shell, p.state, { ...p, perchTypingClip: 'typing.gif' }), 'typing.gif');
  }
  const seat = { surfaceRoute: { seatOnly: true } };
  assert.equal(library.fromState('ghostshell', 'ledge_dangle', seat), library.file('ghostshell', 'sit_and_dangle_legs'));
  const indexed = { assetDir: 'kaajal' };
  assert.equal(library.fromState(indexed, 'ledge_dangle', seat), 'ledge_sit.gif');
  assert.equal(packActionLabel('ledge_dangle', indexed), 'Hang from an edge');
});

test('Apricot cards distinguish hanging from sitting before and after installation', () => {
  const catalog = require('../../../shared/shelldex/registry.json');
  for (const assetDir of ['ino_apricot_silk', 'ino_apricot_bloom']) {
    const row = catalog.shells.find(entry => entry.slug === assetDir);
    assert(row.previewActions.includes('ledge_dangle'));
    const preview = {assetDir, actions:row.actions};
    const installed = fixture(assetDir).shell;
    for (const shell of [preview, installed]) {
      assert.equal(packActionLabel('ledge_dangle', shell), 'Hang from an edge');
      assert.equal(packActionLabel('ledge_sit', shell), 'Sit on an edge');
    }
  }
});

test('menu and animation picker agree without changing action IDs', () => {
  const { menu, c, shell } = fixture();
  const list = menu.getActionList(c, { includeWindowActions: true });
  const label = id => list.find(a => a.id === id).label;
  assert.equal(label('vision'), 'Visual Scan');
  assert.equal(label('window_sit'), packActionLabel('ledge_sit', shell));
  assert.notEqual(label('window_sit'), packActionLabel('ledge_dangle', shell));
});

test('a shutter closed while scanning prevents the late result from starting a route', async t => {
  const { p, app } = fixture();
  mockApi(t, { captureScreenThumbnail: async () => {
    app.permissionGate = { privacyShieldPaused: true };
    return { success: true, windows: [low] };
  } });
  await app.triggerVisionScan();
  assert.equal(p.surfaceRoute, null);
  assert.deepEqual(p.desktopWindows, []);
});
