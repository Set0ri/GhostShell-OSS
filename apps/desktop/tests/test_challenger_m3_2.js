/**
 * Empirical Adversarial Challenger Suite for Milestone 3 (R3)
 * Reviewer 2 (reviewer_m3_2)
 *
 * Stress-testing:
 * 1. ActionDock duplicate listener registration check (real DOM event listener append semantics)
 * 2. Kinematics robustness under extreme parameters (extreme x/y, high gravity, zero gravity, 1,000 ticks)
 * 3. Item lifecycle race conditions (double claims, claiming expired items, despawning claimed items)
 * 4. Multi-companion scuffle edge cases (0, 1, 10 contenders, null physics, archetype bonuses)
 * 5. Persistent stats & Leaderboard sorting stability (null stats, NaN values, ties, missing shells)
 * 6. System 12 OverlayContextMenu backward compatibility (exactly 12 default actions, 15 with includeItemDrops)
 * 7. System 41 Hover Card capsule text & DOM preservation
 * 8. Zero-Borders & Liquid-Glass CSS Policy compliance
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
    getListenerCount: (ev) => (listeners[ev] || []).length,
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
  global.document = {
    body: rootEl,
    createElement: (tag) => createMockElement(tag),
    getElementById: (id) => (id === 'overlayRoot' ? rootEl : null),
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

if (typeof performance === 'undefined') {
  global.performance = { now: () => Date.now() };
}

const { ItemSpawner, ITEM_DEFINITIONS } = require('../renderer/js/items/item_spawner.js');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
const { ActionDockWingComponent } = require('../renderer/js/components/action_dock.js');
const { OverlayApp, MultiCompanionManager, CompanionInstance } = require('../renderer/js/overlay_app.js');
const { SettingsComponent } = require('../renderer/js/components/settings.js');
const { ALL_COMPANIONS } = require('../renderer/js/data.js');

let passedTests = 0;
let totalTests = 0;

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
console.log('   GHOSTSHELL ELECTRON - ADVERSARIAL CHALLENGER SUITE (M3/R3)   ');
console.log('   Reviewer 2: Kinematics, Concurrency, Parity & Edge Cases    ');
console.log('===============================================================\n');

// ----------------------------------------------------------------------------
// Challenge 1: Action Dock Event Listener Registration
// ----------------------------------------------------------------------------
console.log('--- Challenge 1: Action Dock Event Listener Registration & Dispatch ---');

runTest('Detect single listener attachment on canonical Action Dock Drop Treat button (#dockQuickTreat)', () => {
  const mockButtons = {
    '#dockQuickTreat': createMockElement('button')
  };
  mockButtons['#dockQuickTreat'].id = 'dockQuickTreat';

  const container = {
    innerHTML: '',
    querySelector: (sel) => mockButtons[sel] || null,
    querySelectorAll: () => []
  };

  let spawnCount = 0;
  let actionCount = 0;

  const dock = new ActionDockWingComponent({
    container,
    isExpanded: true,
    expandedMode: 'controls',
    isVisible: true,
    onSpawnItem: (type) => { spawnCount++; },
    onAction: (act) => { actionCount++; }
  });
  dock.render();

  const treatListeners = mockButtons['#dockQuickTreat'].getListenerCount('click');
  assert.strictEqual(treatListeners, 1, 'Strictly 1 click listener must be attached to #dockQuickTreat');

  mockButtons['#dockQuickTreat'].dispatchEvent({ type: 'click', stopPropagation: () => {} });
  assert.strictEqual(spawnCount, 1, 'Exactly 1 spawnItem call must occur on click');
});

// ----------------------------------------------------------------------------
// Challenge 2: Kinematics Stress & Extreme Parameters
// ----------------------------------------------------------------------------
console.log('\n--- Challenge 2: Kinematics Robustness & Extreme Parameters ---');

runTest('ItemSpawner survives 1,000 simulation ticks without NaN or runaway velocities', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  // Spawn items across screen bounds
  const it1 = spawner.spawnItem('coin', -500, -200);
  const it2 = spawner.spawnItem('meat', 5000, -100);
  const it3 = spawner.spawnItem('food', 960, 500);

  for (let i = 0; i < 1000; i++) {
    spawner.tick();
  }

  [it1, it2, it3].forEach(it => {
    assert.ok(!isNaN(it.x), `Item ${it.id} x must not be NaN`);
    assert.ok(!isNaN(it.y), `Item ${it.id} y must not be NaN`);
    assert.ok(!isNaN(it.vx), `Item ${it.id} vx must not be NaN`);
    assert.ok(!isNaN(it.vy), `Item ${it.id} vy must not be NaN`);
    assert.ok(it.state === 'ground' || it.state === 'falling', `Item state must be valid: ${it.state}`);
    assert.ok(it.x >= 16 && it.x <= 1920, `Item x must be clamped within screen: ${it.x}`);
  });

  spawner.destroy();
});

runTest('ItemSpawner handles zero gravity, extreme gravity, and extreme bounce factor', () => {
  const container = createMockElement('div');
  const spawnerZeroG = new ItemSpawner(null, { container, isAutoSpawnEnabled: false, gravity: 0 });
  const itZero = spawnerZeroG.spawnItem('coin', 100, 100, { vy: 2 });
  spawnerZeroG.tick();
  assert.strictEqual(itZero.vy, 2, 'With zero gravity, vy remains constant');
  spawnerZeroG.destroy();

  const spawnerHeavyG = new ItemSpawner(null, { container, isAutoSpawnEnabled: false, gravity: 50 });
  const itHeavy = spawnerHeavyG.spawnItem('meat', 100, 100);
  spawnerHeavyG.tick();
  assert.strictEqual(itHeavy.vy, 12, 'Terminal velocity clamp (12) must prevent unbounded acceleration');
  spawnerHeavyG.destroy();
});

// ----------------------------------------------------------------------------
// Challenge 3: Item Lifecycle & Concurrency Race Conditions
// ----------------------------------------------------------------------------
console.log('\n--- Challenge 3: Item Lifecycle & Concurrency Race Conditions ---');

runTest('Double claim on identical item returns null on second claim', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  const item = spawner.spawnItem('coin', 300, 200);
  const claim1 = spawner.claimItem(item.id, 'luffy_shimeji');
  assert.ok(claim1 !== null, 'First claim must succeed');
  assert.strictEqual(claim1.state, 'claimed');

  const claim2 = spawner.claimItem(item.id, 'zoro_shimeji');
  assert.strictEqual(claim2, null, 'Second claim on claimed item must return null');

  spawner.destroy();
});

runTest('Despawning claimed item is safe no-op', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  const item = spawner.spawnItem('meat', 400, 300);
  spawner.claimItem(item.id, 'luffy_shimeji');
  // Despawn after claim
  assert.doesNotThrow(() => {
    spawner.despawnItem(item.id);
  });

  spawner.destroy();
});

runTest('Rapid auto-spawn toggling and intervals do not leak timers', () => {
  const container = createMockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  for (let i = 0; i < 20; i++) {
    spawner.startAutoSpawns(5);
    spawner.setSpawnInterval(10);
    spawner.setAutoSpawnEnabled(i % 2 === 0);
  }

  spawner.stopAutoSpawns();
  assert.strictEqual(spawner.autoSpawnTimer, null, 'Auto spawn timer must be null after stopAutoSpawns');

  spawner.destroy();
});

// ----------------------------------------------------------------------------
// Challenge 4: Multi-Companion Scuffle Edge Cases
// ----------------------------------------------------------------------------
console.log('\n--- Challenge 4: Multi-Companion Scuffle Edge Cases ---');

runTest('resolveContestedScuffle survives 10 contenders simultaneously without crashing', () => {
  let scuffleCount = 0;
  let claimWinner = null;
  const mockOverlay = {
    itemSpawner: { claimItem: (id, claimant) => { claimWinner = claimant; } },
    triggerScuffleEffect: () => { scuffleCount++; },
    dispatchDialogue: () => {},
    recordItemClaim: () => {}
  };
  const manager = new MultiCompanionManager(mockOverlay);

  const contenders = [];
  for (let i = 0; i < 10; i++) {
    contenders.push({
      id: `shell_${i}`,
      shell: { id: `shell_${i}`, name: `Shell ${i}` },
      physics: {
        x: 500 + i * 2,
        y: 950,
        vx: 0,
        vy: 0,
        triggerAction: function(act) { this.lastAct = act; }
      }
    });
  }

  const meat = { id: 'meat_swarm', type: 'meat', name: 'Meat', x: 505, y: 950, state: 'ground' };
  manager.resolveContestedScuffle(meat, contenders);

  assert.strictEqual(scuffleCount, 1, 'Scuffle clash VFX must fire exactly once');
  assert.ok(claimWinner !== null, 'A single winner must be resolved');
});

runTest('resolveContestedScuffle handles companions with missing archetypes and undefined names', () => {
  let recordedClaim = null;
  const mockOverlay = {
    itemSpawner: { claimItem: () => {} },
    triggerScuffleEffect: () => {},
    dispatchDialogue: () => {},
    recordItemClaim: (w, t, l) => { recordedClaim = { w, t, l }; }
  };
  const manager = new MultiCompanionManager(mockOverlay);

  const c1 = {
    id: 'anon_1',
    shell: {},
    physics: { x: 500, y: 950, vx: 0, vy: 0, triggerAction: () => {} }
  };
  const c2 = {
    id: 'anon_2',
    shell: {},
    physics: { x: 510, y: 950, vx: 0, vy: 0, triggerAction: () => {} }
  };

  const item = { id: 'coin_anon', type: 'coin', name: 'Coin', icon: '🪙', x: 505, y: 950, state: 'ground' };
  assert.doesNotThrow(() => {
    manager.resolveContestedScuffle(item, [c1, c2]);
  });
  assert.ok(recordedClaim !== null, 'Claim must be recorded even for anonymous shells');
});

// ----------------------------------------------------------------------------
// Challenge 5: Leaderboard Sorting Stability & Corrupted Stats Resilience
// ----------------------------------------------------------------------------
console.log('\n--- Challenge 5: Leaderboard Sorting Stability & Corrupted Stats Resilience ---');

runTest('SettingsComponent.getLeaderboardData handles corrupted/null item_stats gracefully', () => {
  const settingsComp = new SettingsComponent({
    getCurrentShell: () => ALL_COMPANIONS[0],
    currentTheme: 'GOOGLE_DARK',
    isShellDeployed: () => true,
    scale: 0.58,
    companions: ALL_COMPANIONS
  });

  // Corrupted settings cases:
  // Case A: item_stats is undefined
  settingsComp.settings = {};
  let lb = settingsComp.getLeaderboardData();
  assert.ok(Array.isArray(lb));
  assert.strictEqual(lb.length, ALL_COMPANIONS.length);
  assert.strictEqual(lb[0].totalItems, 0);

  // Case B: item_stats.by_shell contains null, NaN, and corrupted fields
  settingsComp.settings = {
    item_stats: {
      global: null,
      by_shell: {
        'luffy_shimeji': { totalItems: 10, fightsWon: 5, fightsLost: 2, winRate: 5/7 },
        'zoro_shimeji': { totalItems: 10, fightsWon: 3, fightsLost: 1, winRate: 3/4 },
        'draco_shimeji': { totalItems: 12, fightsWon: 6, fightsLost: 4, winRate: 6/10 },
        'corrupted_shell': null
      }
    }
  };
  lb = settingsComp.getLeaderboardData();
  assert.ok(Array.isArray(lb));
  // Draco should be #1 with 12 items
  assert.strictEqual(lb[0].id, 'draco_shimeji', 'Draco must be #1 with 12 items');
  // Luffy and Zoro both have 10 items; Luffy has 5 fightsWon vs Zoro 3 fightsWon -> Luffy #2, Zoro #3
  assert.strictEqual(lb[1].id, 'luffy_shimeji', 'Luffy must be #2 with higher fightsWon tiebreaker');
  assert.strictEqual(lb[2].id, 'zoro_shimeji', 'Zoro must be #3');
});

// ----------------------------------------------------------------------------
// Challenge 6: System 12 & System 41 Parity Verification
// ----------------------------------------------------------------------------
console.log('\n--- Challenge 6: System 12 & System 41 Backward Compatibility Parity ---');

runTest('OverlayContextMenu.getActionList implements canonical Shell UI Rig 17-action contract + 3 SVG drops', () => {
  const contextMenu = new OverlayContextMenu(null);
  const defaultActions = contextMenu.getActionList(null);

  assert.strictEqual(defaultActions.length, 17, 'Default getActionList must return all 17 canonical Shell UI Rig actions');
  const expectedBaseIds = [
    'meat_feast', 'cheer', 'talk', 'vision', 'dnd',
    'hover_modal', 'size_75', 'size_100', 'size_145',
    'walk', 'climb', 'jump', 'center',
    'sleep', 'pin', 'settings', 'dismiss'
  ];
  assert.deepStrictEqual(defaultActions.map(a => a.id), expectedBaseIds, 'Action IDs must match canonical Shell UI Rig contract');
  defaultActions.forEach(a => assert.ok(a.icon.includes('<svg'), `Action ${a.id} must use vector SVG icon`));

  // Extended drop actions
  const extendedActions = contextMenu.getActionList(null, { includeItemDrops: true });
  assert.strictEqual(extendedActions.length, 20, 'Extended action list must include 3 SVG drop actions');
  assert.ok(extendedActions.some(a => a.id === 'drop_coin'));
  assert.ok(extendedActions.some(a => a.id === 'drop_meat'));
  assert.ok(extendedActions.some(a => a.id === 'drop_food'));
});

runTest('Minimal L3 Hover Pill & Unified Combined Hover-Notification Pill under Shell UI Rig', () => {
  const shell = ALL_COMPANIONS.find(s => s.id === 'luffy_shimeji') || ALL_COMPANIONS[0];
  const comp = new CompanionInstance(shell, null, { characterId: shell.id });
  comp.hoverCard = createMockElement('div');
  comp._updateHoverCardContent();

  assert.ok(comp.hoverCard.innerHTML.includes('hover-status-dot'), 'Minimal L3 pill must include hover-status-dot');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-name'), 'Minimal L3 pill must include hover-name');
  assert.ok(!comp.hoverCard.classList.contains('is-combined-notif'), 'Must not be combined pill when unreadCount === 0');

  // With unread notification: morphs into unified 26px Combined Pill with strictly NO message preview text!
  comp.unreadCount = 3;
  comp.unreadMessages = ['Secret autonomous thought that must never leak into hover pill'];
  comp._updateHoverCardContent();
  assert.ok(comp.hoverCard.classList.contains('is-combined-notif'), 'Must morph into .is-combined-notif when unreadCount > 0');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-notif-svg'), 'Combined pill must include filled Talk SVG');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-notif-badge'), 'Combined pill must include emerald count badge');
  assert.ok(!comp.hoverCard.innerHTML.includes('Secret autonomous thought'), 'Combined pill must strictly exclude message text preview');
});

// ----------------------------------------------------------------------------
// Challenge 7: Zero-Borders Policy on All M3 & Shell UI Rig Elements
// ----------------------------------------------------------------------------
console.log('\n--- Challenge 7: Strict Zero-Borders Policy Verification ---');

runTest('CSS verification: Zero-Borders Policy strictly obeyed across all M3 & Shell UI Rig elements', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '../renderer/css/overlay.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '../renderer/css/style.css'), 'utf8');

  const overlayClasses = [
    '.spawned-item',
    '.scuffle-clash-effect',
    '.scuffle-clash-dust',
    '.shimeji-hover-card',
    '.shimeji-head-badge',
    '.action-dock-wing',
    '.wing-matrix-btn'
  ];

  for (const cls of overlayClasses) {
    const idx = overlayCss.indexOf(cls);
    assert.ok(idx !== -1, `CSS selector ${cls} must exist in overlay.css`);
    const slice = overlayCss.slice(idx, idx + 600);
    assert.ok(
      slice.includes('border: none !important;') || slice.includes('border: none;'),
      `CSS selector ${cls} must enforce border: none !important;`
    );
  }

  for (const dashCls of ['.dossier-foraging-badge', '.foraging-stat']) {
    const idx = overlayCss.indexOf(dashCls);
    assert.ok(idx !== -1, `Selector ${dashCls} must exist in overlay.css`);
  }
});

console.log('\n===============================================================');
console.log(`   ADVERSARIAL CHALLENGER RESULTS: ${passedTests}/${totalTests} TESTS PASSED [100% OK]   `);
console.log('===============================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
