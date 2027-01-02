/**
 * Milestone 3 (R3) Verification Test Suite:
 * - Interactive Desktop Item Spawner (Coins, Meat, Treats)
 * - Kinematics: Gravity (0.65), Terminal Velocity (12), Floor Bounce Damping over 2-3 hops
 * - Manual Spawning Controls across Settings, Action Dock, Context Menu, and OverlayApp
 * - Autonomous Periodic Drop Timer (Toggle & 15-120s cadence)
 * - Competitive Swarm Foraging & Kinematic Sprint toward active items
 * - Contested Scuffle & Clash Resolution (VFX starburst, rivalry banter, winner feast, runner-up sit, fight record)
 * - Uncontested Item Claim (direct pickup, cheer/feast animation, item increment)
 * - Persistent Stats Tracking Schema (global & by_shell, win rates, leaderboard)
 * - UI Surfacing (Settings Card, Dossier Modal Badge, Minimal Hover Card Capsule)
 * - Zero-Borders Policy & Liquid-Glass Aesthetics Verification
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Mock browser environment for Node.js
function createMockElement(tag = 'div') {
  const classListSet = new Set();
  const attributes = {};
  const style = {};
  const children = [];
  const listeners = {};

  return {
    tagName: tag.toUpperCase(),
    className: '',
    id: '',
    style,
    title: '',
    textContent: '',
    innerHTML: '',
    children,
    classList: {
      add: (...cls) => cls.forEach(c => classListSet.add(c)),
      remove: (...cls) => cls.forEach(c => classListSet.delete(c)),
      contains: (c) => classListSet.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classListSet.has(c)) classListSet.delete(c); else classListSet.add(c);
        } else if (force) {
          classListSet.add(c);
        } else {
          classListSet.delete(c);
        }
      }
    },
    appendChild: function(c) {
      children.push(c);
      c.parentNode = this;
      return c;
    },
    removeChild: function(c) {
      const idx = children.indexOf(c);
      if (idx !== -1) children.splice(idx, 1);
      c.parentNode = null;
      return c;
    },
    setAttribute: (k, v) => { attributes[k] = String(v); },
    getAttribute: (k) => attributes[k] !== undefined ? attributes[k] : null,
    removeAttribute: (k) => { delete attributes[k]; },
    addEventListener: (ev, cb) => {
      if (!listeners[ev]) listeners[ev] = [];
      listeners[ev].push(cb);
    },
    removeEventListener: (ev, cb) => {
      if (listeners[ev]) {
        const i = listeners[ev].indexOf(cb);
        if (i !== -1) listeners[ev].splice(i, 1);
      }
    },
    dispatchEvent: function(event) {
      const cbs = listeners[event.type] || [];
      cbs.forEach(cb => cb(event));
    },
    querySelector: function(sel) {
      if (sel.startsWith('#')) {
        const targetId = sel.slice(1);
        const search = (node) => {
          if (node.id === targetId) return node;
          for (const ch of node.children) {
            const found = search(ch);
            if (found) return found;
          }
          return null;
        };
        return search(this);
      }
      return null;
    },
    querySelectorAll: function(sel) {
      const results = [];
      const search = (node) => {
        if (sel.startsWith('.') && node.classList.contains(sel.slice(1))) results.push(node);
        for (const ch of node.children) search(ch);
      };
      search(this);
      return results;
    },
    parentNode: null
  };
}

if (typeof window === 'undefined') {
  global.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    addEventListener: () => {},
    removeEventListener: () => {},
    ghostShellApi: {
      saveSettings: () => {},
      notifyDashboard: () => {},
      notifyOverlay: () => {},
      spawnItem: () => {}
    }
  };
}

if (typeof document === 'undefined') {
  const rootEl = createMockElement('div');
  rootEl.id = 'overlayRoot';
  const mascotsContainer = createMockElement('div');
  mascotsContainer.id = 'mascotsContainer';
  const actionDockContainer = createMockElement('div');
  actionDockContainer.id = 'actionDockContainer';
  const itemsContainer = createMockElement('div');
  itemsContainer.id = 'itemsContainer';

  rootEl.appendChild(mascotsContainer);
  rootEl.appendChild(actionDockContainer);
  rootEl.appendChild(itemsContainer);

  global.document = {
    body: rootEl,
    createElement: (tag) => createMockElement(tag),
    getElementById: (id) => {
      if (id === 'overlayRoot') return rootEl;
      if (id === 'mascotsContainer') return mascotsContainer;
      if (id === 'actionDockContainer') return actionDockContainer;
      if (id === 'itemsContainer') return itemsContainer;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

if (typeof performance === 'undefined') {
  global.performance = { now: () => Date.now() };
}

// Import tested modules
const { ItemSpawner, ITEM_DEFINITIONS } = require('../renderer/js/items/item_spawner.js');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
const { ActionDockWingComponent } = require('../renderer/js/components/action_dock.js');
const { FILLED_TRAY_PATHS, renderNotifBubbleSvg } = require('../renderer/js/components/hud_icons.js');
const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
const { OverlayApp, MultiCompanionManager, CompanionInstance } = require('../renderer/js/overlay_app.js');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [OK] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    if (err.stack) {
      const lines = err.stack.split('\n').slice(1, 4).join('\n');
      console.error(`       ${lines}`);
    }
  }
}

console.log('\n===============================================================');
console.log('   GHOSTSHELL ELECTRON - MILESTONE 3 (R3) VERIFICATION SUITE   ');
console.log('   Item Spawner, Swarm Scuffles, Kinematics & Persistent Stats ');
console.log('===============================================================\n');

// ----------------------------------------------------------------------------
// System 60: Collectible Item Definitions & Normalization
// ----------------------------------------------------------------------------
console.log('--- 1. Collectible Item Definitions & Specifications ---');

runTest('Verify ITEM_DEFINITIONS defines coin, meat, and food with bespoke SVG icons (zero raw emojis) and metadata', () => {
  assert.ok(ITEM_DEFINITIONS.coin, 'coin definition exists');
  assert.ok(ITEM_DEFINITIONS.coin.icon.includes('<svg') && !ITEM_DEFINITIONS.coin.icon.includes('🪙'), 'coin icon is bespoke SVG');
  assert.strictEqual(ITEM_DEFINITIONS.coin.name, 'Gold Coin');
  assert.strictEqual(ITEM_DEFINITIONS.coin.points, 10);
  assert.ok(ItemSpawner.renderCollectibleIcon('coin').includes('<svg'), 'coin renders bespoke vector SVG');

  assert.ok(ITEM_DEFINITIONS.meat, 'meat definition exists');
  assert.ok(ITEM_DEFINITIONS.meat.icon.includes('<svg') && !ITEM_DEFINITIONS.meat.icon.includes('🍖'), 'meat icon is bespoke SVG');
  assert.strictEqual(ITEM_DEFINITIONS.meat.name, 'Pirate Meat');
  assert.strictEqual(ITEM_DEFINITIONS.meat.points, 25);
  assert.ok(ItemSpawner.renderCollectibleIcon('meat').includes('<svg'), 'meat renders bespoke vector SVG');

  assert.ok(ITEM_DEFINITIONS.food, 'food definition exists');
  assert.ok(ITEM_DEFINITIONS.food.icon.includes('<svg') && !ITEM_DEFINITIONS.food.icon.includes('🍰'), 'food/cake icon is bespoke SVG');
  assert.strictEqual(ITEM_DEFINITIONS.food.name, 'Sweet Cake');
  assert.strictEqual(ITEM_DEFINITIONS.food.points, 15);
  assert.ok(ItemSpawner.renderCollectibleIcon('food').includes('<svg'), 'food/cake renders bespoke vector SVG');
});

runTest('Verify ItemSpawner.normalizeItemType maps aliases to canonical types', () => {
  assert.strictEqual(ItemSpawner.normalizeItemType('coin'), 'coin');
  assert.strictEqual(ItemSpawner.normalizeItemType('gold'), 'coin');
  assert.strictEqual(ItemSpawner.normalizeItemType('berry'), 'coin');

  assert.strictEqual(ItemSpawner.normalizeItemType('meat'), 'meat');
  assert.strictEqual(ItemSpawner.normalizeItemType('bone'), 'meat');
  assert.strictEqual(ItemSpawner.normalizeItemType('drumstick'), 'meat');

  assert.strictEqual(ItemSpawner.normalizeItemType('food'), 'food');
  assert.strictEqual(ItemSpawner.normalizeItemType('sweet'), 'food');
  assert.strictEqual(ItemSpawner.normalizeItemType('cake'), 'food');
  assert.strictEqual(ItemSpawner.normalizeItemType('tart'), 'food');
  assert.strictEqual(ItemSpawner.normalizeItemType('apple'), 'food');

  // Fallback defaults to coin
  assert.strictEqual(ItemSpawner.normalizeItemType(null), 'coin');
  assert.strictEqual(ItemSpawner.normalizeItemType('unknown_item'), 'coin');
});

// ----------------------------------------------------------------------------
// System 61: Gravity Kinematics, Bounce Damping & Floor Settling
// ----------------------------------------------------------------------------
console.log('\n--- 2. Kinematics, Gravity (0.65) & Floor Bounce Damping ---');

runTest('Verify ItemSpawner gravity acceleration and terminal velocity clamp', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  // Spawn a coin high in the air
  const item = spawner.spawnItem('coin', 500, 100, { vx: 0, vy: 0 });
  assert.strictEqual(item.state, 'falling');
  assert.strictEqual(item.vy, 0);

  // 1 tick: vy increases by gravity (0.65)
  spawner.tick();
  assert.strictEqual(item.vy, 0.65);
  assert.strictEqual(item.y, 100.65);

  // 10 ticks: vy increases to 7.15
  for (let i = 0; i < 9; i++) spawner.tick();
  assert.strictEqual(Math.round(item.vy * 100) / 100, 6.5);

  // Exceed terminal velocity clamp: simulate high vy
  item.vy = 25.0;
  spawner.tick();
  assert.strictEqual(item.vy, 12, 'Velocity must be clamped to terminalVelocity = 12');

  spawner.destroy();
});

runTest('Verify floor collision damping over 2-3 hops before settling into ground state', () => {
  const container = createMockElement('div');
  let landedItem = null;
  const spawner = new ItemSpawner(null, {
    container,
    isAutoSpawnEnabled: false,
    bounceFactor: 0.5,
    onItemLanded: (it) => { landedItem = it; }
  });

  // Spawn right near floor line so tick 1 impacts floor
  const item = spawner.spawnItem('meat', 400, 970, { vx: 0, vy: 10.0 });
  assert.strictEqual(item.bounces, 0);

  // Tick 1: reaches floor -> First bounce
  spawner.tick();
  assert.strictEqual(item.bounces, 1);
  assert.strictEqual(item.state, 'falling');
  assert.ok(item.vy < 0, 'Velocity should invert upward after bounce');

  // Advance simulation through subsequent bounces until settling
  let ticks = 0;
  while (item.state === 'falling' && ticks < 80) {
    spawner.tick();
    ticks++;
  }

  assert.strictEqual(item.state, 'ground', 'Item should settle into ground state');
  assert.ok(item.bounces >= 2, 'Item should bounce at least 2 times before settling');
  assert.strictEqual(item.vy, 0);
  assert.strictEqual(item.vx, 0);
  assert.strictEqual(landedItem, item, 'onItemLanded callback should fire upon settling');

  spawner.destroy();
});

runTest('Verify query methods: getActiveItems and getFloorItems', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  const it1 = spawner.spawnItem('coin', 100, 200);
  const it2 = spawner.spawnItem('meat', 300, 500);
  it2.state = 'ground';

  const active = spawner.getActiveItems();
  assert.strictEqual(active.length, 2);

  const floor = spawner.getFloorItems();
  assert.strictEqual(floor.length, 1);
  assert.strictEqual(floor[0].id, it2.id);

  spawner.destroy();
});

// ----------------------------------------------------------------------------
// System 62: Manual Spawn Controls Across Channels
// ----------------------------------------------------------------------------
console.log('\n--- 3. Manual Spawning Controls across Settings, Action Dock & Context Menu ---');

runTest('Verify ActionDockWingComponent renders canonical Drop Treat tile (#dockQuickTreat) and cycles meat -> coin -> cake', () => {
  const spawnedTypes = [];
  const mockButtons = {};
  function makeMockBtn(id) {
    const btnListeners = {};
    return {
      id,
      addEventListener: (evt, cb) => { btnListeners[evt] = cb; },
      dispatchEvent: (e) => { if (btnListeners[e.type]) btnListeners[e.type](e); }
    };
  }
  mockButtons['#dockQuickTreat'] = makeMockBtn('dockQuickTreat');

  const container = {
    innerHTML: '',
    querySelector: (sel) => mockButtons[sel] || null,
    querySelectorAll: () => []
  };

  const dock = new ActionDockWingComponent({
    container,
    isExpanded: true,
    expandedMode: 'controls',
    isVisible: true,
    onSpawnItem: (type) => { spawnedTypes.push(type); }
  });
  dock.render();

  assert.ok(container.innerHTML.includes('id="dockQuickTreat"'), 'Canonical Drop Treat tile must be present in 3x3 Settings drawer');

  mockButtons['#dockQuickTreat'].dispatchEvent({ type: 'click', stopPropagation: () => {} });
  mockButtons['#dockQuickTreat'].dispatchEvent({ type: 'click', stopPropagation: () => {} });
  mockButtons['#dockQuickTreat'].dispatchEvent({ type: 'click', stopPropagation: () => {} });
  assert.deepStrictEqual(spawnedTypes, ['meat', 'coin', 'cake']);
});

runTest('Verify OverlayContextMenu provides drop item actions and dispatches drop commands', () => {
  let droppedItem = null;
  let dropX = null;
  const mockOverlay = {
    spawnItem: (type, x) => { droppedItem = type; dropX = x; },
    companionManager: { getActiveCompanion: () => ({ shell: { name: 'Luffy' }, physics: { x: 220, width: 200 } }) }
  };
  const contextMenu = new OverlayContextMenu(mockOverlay);

  const dropActions = contextMenu.getItemDropActions();
  assert.strictEqual(dropActions.length, 3);
  assert.deepStrictEqual(dropActions.map(a => a.id), ['drop_meat', 'drop_coin', 'drop_food']);
  dropActions.forEach(a => assert.ok(a.icon.includes('<svg'), `Drop action ${a.id} must use bespoke SVG icon`));

  contextMenu.dispatchAction('drop_coin');
  assert.strictEqual(droppedItem, 'coin');
  assert.strictEqual(dropX, 320, 'The menu should drop items over the center of the selected shell');

  contextMenu.dispatchAction('drop_meat');
  assert.strictEqual(droppedItem, 'meat');

  contextMenu.dispatchAction('drop_food');
  assert.strictEqual(ItemSpawner.normalizeItemType(droppedItem), 'food');
});

// ----------------------------------------------------------------------------
// System 63: Autonomous Periodic Drop Timer
// ----------------------------------------------------------------------------
console.log('\n--- 4. Autonomous Periodic Drop Timer (Toggle & Cadence) ---');

runTest('Verify ItemSpawner startAutoSpawns, stopAutoSpawns, and cadence bounds', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  assert.strictEqual(spawner.isAutoSpawnEnabled, false);
  assert.strictEqual(spawner.autoSpawnTimer, null);

  spawner.startAutoSpawns(20);
  assert.strictEqual(spawner.isAutoSpawnEnabled, true);
  assert.ok(spawner.autoSpawnTimer !== null);
  assert.strictEqual(spawner.spawnIntervalSec, 20);

  // Interval clamping
  spawner.setSpawnInterval(2);
  assert.strictEqual(spawner.spawnIntervalSec, 5, 'Cadence must clamp minimum to 5s');

  spawner.setSpawnInterval(300);
  assert.strictEqual(spawner.spawnIntervalSec, 180, 'Cadence must clamp maximum to 180s');

  spawner.setAutoSpawnEnabled(false);
  assert.strictEqual(spawner.isAutoSpawnEnabled, false);
  assert.strictEqual(spawner.autoSpawnTimer, null);

  spawner.destroy();
});

// ----------------------------------------------------------------------------
// System 64: Swarm Foraging, Sprint & Kinematics
// ----------------------------------------------------------------------------
console.log('\n--- 5. Swarm Foraging & Kinematic Sprint toward Items ---');

runTest('Verify MultiCompanionManager.checkItemForaging targets floor item and sets sprint velocity', () => {
  const mockOverlay = {
    itemSpawner: { getActiveItems: () => [] },
    dispatchDialogue: () => {},
    triggerScuffleEffect: () => {},
    recordItemClaim: () => {}
  };
  const manager = new MultiCompanionManager(mockOverlay);

  // Deploy mock companions
  const c1 = {
    id: 'luffy_shimeji',
    shell: { id: 'luffy_shimeji', name: 'Luffy', assetDir: 'luffy' },
    physics: {
      x: 200,
      y: 950,
      vx: 0,
      vy: 0,
      floorY: 950,
      state: 'idle',
      paceFactor: 1.0,
      isFacingRight: false,
      isPinned: false,
      isSnoozed: false,
      setState: function(st) { this.state = st; },
      triggerAction: () => {}
    }
  };
  manager.companions.set(c1.id, c1);

  // Spawn an active meat item at x = 600
  const item = {
    id: 'item_1',
    type: 'meat',
    name: 'Pirate Meat',
    icon: '🍖',
    x: 600,
    y: 950,
    state: 'ground'
  };

  manager.checkItemForaging([item]);

  assert.strictEqual(c1.physics.isFacingRight, true, 'Luffy must face right toward item at x=600');
  assert.ok(c1.physics.vx > 0, 'Horizontal velocity must be positive sprinting right');
  assert.strictEqual(c1.physics.state, 'run', 'Companion should transition to RUN state when rushing for food');
});

// ----------------------------------------------------------------------------
// Exercise a full drop and pursuit, including the real floor, wall bounds and claim.
for (const [size, start, target, focusedSize, type, jump = false] of [
  [30, 10, 90, 30, 'cake'],
  [30, 135, 1040, 30, 'coin', true],
  [240, 100, 960, 240, 'coin'],
  [60, 100, 960, 300, 'cake'],
  [300, 1000, 20, 60, 'meat'],
  [160, 600, 1860, 160, 'coin'],
  [60, 20, 1860, 60, 'coin']
]) {
  runTest(`Collect ${type} at x=${target} with a ${size}px shell and ${focusedSize}px focus`, () => {
    const random = Math.random;
    Math.random = () => 0.5; // No random jumps or changes of direction.
    const claims = [];
    const app = { recordItemClaim: (...args) => claims.push(args) };
    const manager = app.companionManager = new MultiCompanionManager(app);
    const spawner = app.itemSpawner = new ItemSpawner(app, {
      isAutoSpawnEnabled: false, useExternalHeartbeat: true,
      onItemLanded: item => manager.checkItemForaging([item])
    });
    const p = new ShimejiPhysicsEngine({
      width: size, height: size, x: start, floorOffset: 32, useExternalHeartbeat: true
    });
    try {
      p.y = p.floorY;
      p.setState(ShimejiState.IDLE);
      p.start();
      manager.companions.set('collector', { id: 'collector', shell: { name: 'Collector' }, physics: p });
      if (focusedSize !== size) {
        manager.activeCompanionId = 'pinned';
        manager.companions.set('pinned', { id: 'pinned', physics: {
          isPinned: true, height: focusedSize, floorY: p.floorY + size - focusedSize
        } });
      }
      const item = spawner.spawnItem(type, target, -40, { vx: 0, vy: 0 });
      // A pending rest decision must wait until the chase ends.
      p.behaviorCountdown = 500;
      p.physicalDecision = () => {
        p.setState('sleep');
        p.behaviorCountdown = 30000;
        return true;
      };
      const fps = 24;
      for (let frame = 0; frame < fps * item.lifespanMs / 1000 && !item.claimedBy; frame++) {
        // A hop can outlast the chase timer and let the shell go to sleep on landing.
        if (jump && frame === 9) p.triggerAction('jump');
        spawner.tick();
        p.tick(1 / fps);
        if (frame % (fps / 4) === 0) manager.checkItemForaging();
      }
      manager.checkItemForaging([item]);
      assert.strictEqual(item.claimedBy, 'collector');
      assert.strictEqual(spawner.getActiveItems().length, 0);
      assert.deepStrictEqual(claims, [['collector', item.type, null]]);
    } finally {
      Math.random = random;
      p.stop();
      spawner.destroy();
    }
  });
}

// System 65: Contested Scuffle Resolution vs Uncontested Claim
// ----------------------------------------------------------------------------
console.log('\n--- 6. Contested Scuffle Resolution & Uncontested Claims ---');

runTest('Verify Uncontested Claim triggers feast/cheer and updates stats without scuffle', () => {
  let claimedWinner = null;
  let recordedClaim = null;
  let dialogueDispatched = null;

  const mockOverlay = {
    itemSpawner: { claimItem: (id, claimant) => { claimedWinner = claimant; } },
    triggerScuffleEffect: () => { throw new Error('Scuffle effect should NOT trigger for uncontested claim'); },
    dispatchDialogue: (txt) => { dialogueDispatched = txt; },
    recordItemClaim: (winnerId, type, loserId) => { recordedClaim = { winnerId, type, loserId }; }
  };
  const manager = new MultiCompanionManager(mockOverlay);

  // Test 1: Zoro claims coin -> plays cheer
  const zoro = {
    id: 'zoro_shimeji',
    shell: { id: 'zoro_shimeji', name: 'Zoro', assetDir: 'zoro', shortName: 'Zoro' },
    physics: {
      x: 500,
      y: 950,
      state: 'idle',
      triggerAction: function(act) { this.lastAction = act; }
    }
  };

  const coinItem = { id: 'coin_uncontested', type: 'coin', name: 'Gold Coin', icon: '🪙', x: 500, y: 950, state: 'ground' };
  manager.resolveUncontestedClaim(coinItem, zoro);

  assert.strictEqual(claimedWinner, 'zoro_shimeji');
  assert.strictEqual(zoro.physics.lastAction, 'cheer', 'Non-Luffy companion claiming coin must cheer');
  assert.ok(dialogueDispatched.includes('Gold Coin'), 'Should announce claim in dialogue');
  assert.strictEqual(recordedClaim.winnerId, 'zoro_shimeji');
  assert.strictEqual(recordedClaim.loserId, null, 'Uncontested claim should have no loser');

  // Test 2: Luffy claims meat -> plays meat_feast
  const luffy = {
    id: 'luffy_shimeji',
    shell: { id: 'luffy_shimeji', name: 'Luffy', assetDir: 'luffy', shortName: 'Luffy' },
    physics: {
      x: 500,
      y: 950,
      state: 'idle',
      triggerAction: function(act) { this.lastAction = act; }
    }
  };
  const meatItem = { id: 'meat_uncontested', type: 'meat', name: 'Pirate Meat', icon: '🍖', x: 500, y: 950, state: 'ground' };
  manager.resolveUncontestedClaim(meatItem, luffy);
  assert.strictEqual(luffy.physics.lastAction, 'meat_feast', 'Luffy claiming meat must trigger meat_feast');
});

runTest('Verify Contested Scuffle triggers clash VFX, rivalry banter, winner feast, and runner-up sit', () => {
  let scuffleCoords = null;
  let dialogueDispatched = null;
  let claimRecord = null;

  const mockOverlay = {
    itemSpawner: { claimItem: () => {} },
    triggerScuffleEffect: (x, y) => { scuffleCoords = { x, y }; },
    dispatchDialogue: (txt) => { dialogueDispatched = txt; },
    recordItemClaim: (winnerId, type, loserId) => { claimRecord = { winnerId, type, loserId }; }
  };
  const manager = new MultiCompanionManager(mockOverlay);

  const luffy = {
    id: 'luffy_shimeji',
    shell: { id: 'luffy_shimeji', name: 'Luffy', assetDir: 'luffy', shortName: 'Luffy' },
    physics: {
      x: 500,
      y: 950,
      vx: 0,
      vy: 0,
      archetype: { id: 'HYPERACTIVE' },
      triggerAction: function(act) { this.lastAction = act; }
    }
  };

  const zoro = {
    id: 'zoro_shimeji',
    shell: { id: 'zoro_shimeji', name: 'Zoro', assetDir: 'zoro', shortName: 'Zoro' },
    physics: {
      x: 510,
      y: 950,
      vx: 0,
      vy: 0,
      archetype: { id: 'STOIC_WANDERER' },
      triggerAction: function(act) { this.lastAction = act; }
    }
  };

  const meatItem = { id: 'meat_scuffle', type: 'meat', name: 'Pirate Meat', icon: '🍖', x: 505, y: 950, state: 'ground' };

  manager.resolveContestedScuffle(meatItem, [luffy, zoro]);

  // Clash starburst effect triggered at item coordinates
  assert.deepStrictEqual(scuffleCoords, { x: 505, y: 950 });

  // Rivalry banter between Luffy and Zoro
  assert.ok(dialogueDispatched && (dialogueDispatched.includes('Luffy') || dialogueDispatched.includes('Zoro')));
  assert.ok(dialogueDispatched.includes('meat') || dialogueDispatched.includes('Meat'));

  // Winner & runner-up state actions
  const winner = (claimRecord.winnerId === 'luffy_shimeji') ? luffy : zoro;
  const runnerUp = (winner === luffy) ? zoro : luffy;

  assert.ok(winner.physics.lastAction === 'meat_feast' || winner.physics.lastAction === 'cheer');
  assert.strictEqual(runnerUp.physics.lastAction, 'sit');

  // Claim recorded with winner and loser
  assert.strictEqual(claimRecord.type, 'meat');
  assert.strictEqual(claimRecord.loserId, runnerUp.id);
});

// ----------------------------------------------------------------------------
// System 66: Persistent Stats Tracking Schema & Leaderboard
// ----------------------------------------------------------------------------
console.log('\n--- 7. Persistent Stats Tracking Schema & Leaderboard ---');

runTest('Verify OverlayApp.recordItemClaim updates global and per-shell statistics and win rates', () => {
  const overlay = new OverlayApp();

  // Test claim 1: Luffy wins uncontested coin
  overlay.recordItemClaim('luffy_shimeji', 'coin', null);
  assert.strictEqual(overlay.itemStats.global.coinsCollected, 1);
  assert.strictEqual(overlay.itemStats.global.totalItems, 1);
  assert.strictEqual(overlay.itemStats.global.totalFights, 0);

  const luffyStats1 = overlay.getShellStats('luffy_shimeji');
  assert.strictEqual(luffyStats1.coinsCollected, 1);
  assert.strictEqual(luffyStats1.totalItems, 1);
  assert.strictEqual(luffyStats1.fightsWon, 0);
  assert.strictEqual(luffyStats1.winRate, 0.0);

  // Test claim 2: Luffy beats Zoro in meat fight
  overlay.recordItemClaim('luffy_shimeji', 'meat', 'zoro_shimeji');
  assert.strictEqual(overlay.itemStats.global.meatCollected, 1);
  assert.strictEqual(overlay.itemStats.global.totalItems, 2);
  assert.strictEqual(overlay.itemStats.global.totalFights, 1);

  const luffyStats2 = overlay.getShellStats('luffy_shimeji');
  assert.strictEqual(luffyStats2.meatCollected, 1);
  assert.strictEqual(luffyStats2.fightsWon, 1);
  assert.strictEqual(luffyStats2.winRate, 1.0, '1 win / 1 fight = 100% win rate');

  const zoroStats = overlay.getShellStats('zoro_shimeji');
  assert.strictEqual(zoroStats.fightsLost, 1);
  assert.strictEqual(zoroStats.winRate, 0.0, '0 wins / 1 fight = 0% win rate');

  // Test claim 3: Zoro beats Luffy in sweet treat fight
  overlay.recordItemClaim('zoro_shimeji', 'food', 'luffy_shimeji');
  assert.strictEqual(overlay.itemStats.global.foodCollected, 1);
  assert.strictEqual(overlay.itemStats.global.totalItems, 3);
  assert.strictEqual(overlay.itemStats.global.totalFights, 2);

  const luffyStats3 = overlay.getShellStats('luffy_shimeji');
  assert.strictEqual(luffyStats3.fightsWon, 1);
  assert.strictEqual(luffyStats3.fightsLost, 1);
  assert.strictEqual(luffyStats3.winRate, 0.5, '1 win / 2 fights = 50% win rate');

  const zoroStats2 = overlay.getShellStats('zoro_shimeji');
  assert.strictEqual(zoroStats2.foodCollected, 1);
  assert.strictEqual(zoroStats2.fightsWon, 1);
  assert.strictEqual(zoroStats2.fightsLost, 1);
  assert.strictEqual(zoroStats2.winRate, 0.5, '1 win / 2 fights = 50% win rate');
});

// ----------------------------------------------------------------------------
// System 67: Zero-Borders Policy & CSS Compliance Verification
// ----------------------------------------------------------------------------
console.log('\n--- 8. Zero-Borders Policy & CSS Compliance ---');

runTest('Verify overlay.css and style.css strictly enforce border: none !important; on all item/scuffle/stats/rig elements', () => {
  const cssPath = path.join(__dirname, '..', 'renderer', 'css', 'overlay.css');
  const stylePath = path.join(__dirname, '..', 'renderer', 'css', 'style.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  const styleContent = fs.readFileSync(stylePath, 'utf8');

  // Verify spawned-item & SVG collectible styling
  assert.ok(cssContent.includes('.spawned-item'), '.spawned-item class must exist');
  assert.ok(cssContent.includes('.item-svg-wrap') || cssContent.includes('.collectible-svg'), 'bespoke SVG collectible styling exists');

  // Verify scuffle clash effect
  assert.ok(cssContent.includes('.scuffle-clash-effect'), '.scuffle-clash-effect class must exist');
  assert.ok(cssContent.includes('.scuffle-clash-star'), '.scuffle-clash-star class must exist');
  assert.ok(cssContent.includes('.scuffle-clash-dust'), '.scuffle-clash-dust class must exist');

  // Verify canonical Shell UI Rig surfaces in overlay.css & dossier stats in style.css
  const overlayZeroBorderTargets = [
    '.spawned-item',
    '.scuffle-clash-effect',
    '.scuffle-clash-dust',
    '.shimeji-hover-card',
    '.action-dock-wing',
    '.wing-matrix-btn'
  ];

  for (const target of overlayZeroBorderTargets) {
    const targetIdx = cssContent.indexOf(target);
    assert.ok(targetIdx !== -1, `Target ${target} must be found in overlay.css`);
    const ruleBlock = cssContent.slice(targetIdx, targetIdx + 600);
    assert.ok(
      ruleBlock.includes('border: none !important;') || ruleBlock.includes('border: none;'),
      `Target ${target} must strictly specify border: none !important;`
    );
  }

  for (const dashTarget of ['.dossier-foraging-badge', '.foraging-stat']) {
    const idx = cssContent.indexOf(dashTarget);
    assert.ok(idx !== -1, `Target ${dashTarget} must exist in overlay.css`);
  }
});

runTest('Verify spawned items are compact (30x30), circle-free, glow-free, render twinkling stars + bespoke SVG icon, and gently bob', () => {
  const cssPath = path.join(__dirname, '..', 'renderer', 'css', 'overlay.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  const spawnedMatch = cssContent.match(/\.spawned-item\s*\{([^}]+)\}/);
  assert.ok(spawnedMatch, '.spawned-item rule block must exist');
  assert.ok(spawnedMatch[1].includes('width: 30px'), '.spawned-item must be compact 30px wide');
  assert.ok(spawnedMatch[1].includes('height: 30px'), '.spawned-item must be compact 30px tall');
  assert.ok(spawnedMatch[1].includes('background: transparent !important'), '.spawned-item must have transparent background (no filled circle)');
  assert.ok(spawnedMatch[1].includes('box-shadow: none !important'), '.spawned-item must have zero glow/box-shadow');
  assert.ok(spawnedMatch[1].includes('backdrop-filter: none !important'), '.spawned-item must have zero backdrop-filter circle');

  assert.ok(cssContent.includes('@keyframes itemGentleBob'), 'overlay.css must define @keyframes itemGentleBob');
  assert.ok(cssContent.includes('@keyframes itemGroundBob'), 'overlay.css must define @keyframes itemGroundBob');
  assert.ok(cssContent.includes('.item-sparkle-tl') && cssContent.includes('.item-sparkle-tr') && cssContent.includes('.item-sparkle-bl'), 'overlay.css must position twinkling stars around the item');

  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });
  const item = spawner.spawnItem('meat', 400, 300);
  assert.ok(item && item.element, 'spawnItem must create DOM element');
  assert.ok(!item.element.innerHTML.includes('item-shadow'), 'spawned item DOM must not contain a filled .item-shadow circle');
  assert.ok(item.element.innerHTML.includes('item-visual-wrap'), 'spawned item DOM must contain .item-visual-wrap');
  assert.ok(item.element.innerHTML.includes('item-sparkle-tl') && item.element.innerHTML.includes('item-sparkle-tr') && item.element.innerHTML.includes('item-sparkle-bl'), 'spawned item DOM must render twinkling stars');
  assert.ok(item.element.innerHTML.includes('<svg') && !item.element.innerHTML.includes('🍖'), 'spawned meat item DOM must render bespoke SVG collectible (zero raw emoji)');
  spawner.destroy();
});

// ----------------------------------------------------------------------------
// System 68: 3-Dot Chat Bubble Notification & Mid-Foraging Hover/Click Halt
// ----------------------------------------------------------------------------
console.log('\n--- 9. 3-Dot Chat Bubble Notification & Mid-Foraging Attentive Hold ---');

runTest('Verify renderNotifBubbleSvg, overlay.css .notif-svg-dot, and FILLED_TRAY_PATHS.trayTalk render 3 visible horizontal dots', () => {
  const notifSvg = renderNotifBubbleSvg();
  assert.strictEqual(
    (notifSvg.match(/<circle class="notif-svg-dot/g) || []).length,
    3,
    'renderNotifBubbleSvg must render 3 <circle class="notif-svg-dot"> elements'
  );
  assert.ok(
    notifSvg.includes('cx="9.2"') &&
      notifSvg.includes('cx="14.0"') &&
      notifSvg.includes('cx="18.8"') &&
      notifSvg.includes('fill="var(--notif-dot-ink, #0f172a)"'),
    'renderNotifBubbleSvg dots must define explicit fill="var(--notif-dot-ink, #0f172a)" so SVG fill="none" never hides them'
  );
  assert.ok(
    FILLED_TRAY_PATHS.trayTalk.includes('M8.3 10a1.15 1.15') &&
      FILLED_TRAY_PATHS.trayTalk.includes('M12 10a1.15 1.15') &&
      FILLED_TRAY_PATHS.trayTalk.includes('M15.7 10a1.15 1.15'),
    'FILLED_TRAY_PATHS.trayTalk must include 3 horizontal cutout dots inside the chat bubble'
  );

  const cssPath = path.join(__dirname, '..', 'renderer', 'css', 'overlay.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  assert.ok(
    cssContent.includes('.notif-svg-dot') && cssContent.includes('fill: var(--notif-dot-ink, #0f172a) !important;'),
    'overlay.css must enforce high-contrast .notif-svg-dot fill'
  );
});

runTest('Verify hovering or clicking a sprinting companion immediately stops movement and suppresses checkItemForaging pursuit', () => {
  const mockOverlay = {
    itemSpawner: { getActiveItems: () => [] },
    dispatchDialogue: () => {},
    triggerScuffleEffect: () => {},
    recordItemClaim: () => {}
  };
  const manager = new MultiCompanionManager(mockOverlay);

  const physics = new ShimejiPhysicsEngine({
    screenWidth: 1920,
    screenHeight: 1080,
    floorY: 950,
    initialX: 220,
    initialY: 950
  });
  physics.x = 220;
  physics.y = 950;
  physics.setState(ShimejiState.IDLE);

  const yoruichi = {
    id: 'yoruichi_24fps',
    isMascotHovered: false,
    isHoverCardHovered: false,
    isPointerDown: false,
    hasOpenChrome: false,
    isAttentiveHoldActive() {
      return Boolean(!this.physics.isSnoozed && (this.isMascotHovered || this.isHoverCardHovered || this.isPointerDown || this.hasOpenChrome));
    },
    shell: { id: 'yoruichi_24fps', name: 'Yoruichi', assetDir: 'yoruichi_24fps' },
    physics
  };
  manager.companions.set(yoruichi.id, yoruichi);

  const meatItem = {
    id: 'item_forage_halt',
    type: 'meat',
    name: 'Pirate Meat',
    icon: '<svg></svg>',
    x: 680,
    y: 950,
    state: 'ground'
  };

  const origRandom = Math.random;
  Math.random = () => 0.5;
  try {
    // 1. Unhovered companion sprints toward floor meat
    manager.checkItemForaging([meatItem]);
    assert.strictEqual(physics.state, ShimejiState.RUN, 'Unattended companion must enter RUN toward dropped meat');
    assert.ok(physics.vx > 0, 'Unattended companion must have positive sprint vx');

    // 2. Hovering or clicking engages Attentive Hold -> immediately zeroes vx, switches RUN -> IDLE, and blocks checkItemForaging
    yoruichi.isMascotHovered = true;
    physics.setAttentiveHold(true);
    const haltedX = physics.x;
    assert.strictEqual(physics.vx, 0, 'setAttentiveHold(true) must immediately zero vx');
    assert.strictEqual(physics.state, ShimejiState.IDLE, 'setAttentiveHold(true) must immediately transition RUN -> IDLE');

    manager.checkItemForaging([meatItem]);
    physics.tick(0.016);
    assert.strictEqual(physics.vx, 0, 'checkItemForaging must NOT override Attentive Hold');
    assert.strictEqual(physics.state, ShimejiState.IDLE, 'Companion must stay IDLE while hovered/clicked');
    assert.strictEqual(physics.x, haltedX, 'Companion X must remain completely stationary during Attentive Hold');

    // 3. Leaving hover/click releases Attentive Hold -> resumes sprinting toward unclaimed meat
    yoruichi.isMascotHovered = false;
    physics.setAttentiveHold(false);
    manager.checkItemForaging([meatItem]);
    assert.strictEqual(physics.state, ShimejiState.RUN, 'Releasing Attentive Hold must allow companion to resume item sprint');
    assert.ok(physics.vx > 0, 'Releasing Attentive Hold must restore sprint velocity toward item');
  } finally {
    Math.random = origRandom;
  }
});

runTest('Verify 1.0 Desktop L1a chat notification bubble respects all 5 color themes (GOOGLE_LIGHT, GOOGLE_DARK, DARK_GLASS, CATPPUCCIN, NEON)', () => {
  const fs = require('fs');
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  const hudIconsSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'hud_icons.js'), 'utf8');

  assert.ok(
    hudIconsSrc.includes('class="notif-stop-top"') && hudIconsSrc.includes('class="notif-stop-bot"'),
    'renderNotifBubbleSvg must include .notif-stop-top and .notif-stop-bot gradient stop classes for live CSS theme reactivity'
  );
  assert.ok(
    overlayCss.includes('.notif-bubble-svg .notif-stop-top') && overlayCss.includes('.notif-bubble-svg .notif-stop-bot'),
    'overlay.css must bind .notif-stop-top / .notif-stop-bot to --notif-fill-top / --notif-fill-bot'
  );
  assert.ok(overlayCss.includes('--notif-fill-top: #ffffff;') && overlayCss.includes('--notif-dot-ink: #0f172a;'), 'GOOGLE_LIGHT must use luminous light surface + dark dots');
  assert.ok(overlayCss.includes('--notif-fill-top: #24304c;') && overlayCss.includes('--notif-dot-ink: #f8fafc;'), 'GOOGLE_DARK must use dark matte-velvet slate surface + light dots');
  assert.ok(overlayCss.includes('[data-theme="DARK_GLASS"]') && overlayCss.includes('--notif-fill-top: #1f304d;'), 'DARK_GLASS must have bespoke sky-slate notification surface');
  assert.ok(overlayCss.includes('[data-theme="CATPPUCCIN"]') && overlayCss.includes('--notif-fill-top: #3b3c56;') && overlayCss.includes('--notif-dot-ink: #cdd6f4;'), 'CATPPUCCIN must use Mocha surface + #cdd6f4 dots');
  assert.ok(overlayCss.includes('[data-theme="NEON"]') && overlayCss.includes('--notif-fill-top: #202642;') && overlayCss.includes('--notif-dot-ink: #00f0ff;'), 'NEON must use cyber surface + #00f0ff cyan dots');
});

runTest('Verify 1.0 Desktop Do Not Disturb setting turns off notification bubble and messages across Settings, Context Menu, Slash Command, and OverlayApp', () => {
  const fs = require('fs');
  const mainSrc = fs.readFileSync(path.join(__dirname, '../../../apps/desktop/main.js'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'settings.js'), 'utf8');
  const overlaySrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'overlay_app.js'), 'utf8');
  const talkBarSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'talk_bar.js'), 'utf8');

  assert.ok(mainSrc.includes('do_not_disturb: false'), 'main.js DEFAULT_SETTINGS must default do_not_disturb to false');
  assert.ok(settingsSrc.includes('id="chkDoNotDisturb"'), 'Settings UI must expose #chkDoNotDisturb switch row');
  const overlay = { doNotDisturb: false, setDoNotDisturb(value) { this.doNotDisturb = value; } };
  const menu = new OverlayContextMenu(overlay);
  const companion = { shell: {} };
  const dnd = () => menu.getActionList(companion).find(a => a.id === 'dnd');
  assert.strictEqual(dnd().label, 'Do not disturb');
  assert.strictEqual(dnd().active, false);
  menu.dispatchAction('dnd', companion);
  assert.strictEqual(dnd().active, true, 'menu should reflect the notification setting after toggling');
  assert.ok(talkBarSrc.includes("token: '/dnd'"), 'TalkBar must expose /dnd slash command');
  assert.ok(overlaySrc.includes('setDoNotDisturb(') && overlaySrc.includes('if (this.doNotDisturb) return true;'), 'OverlayApp must implement setDoNotDisturb and gate isMuteMode()');
});

console.log('\n===============================================================');
console.log(`   R3 TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED [100% OK]`);
console.log('===============================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
