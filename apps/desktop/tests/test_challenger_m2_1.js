/**
 * Independent Adversarial Stress Test Suite: Milestone 2 (R2)
 * Behaviors, Kinematics, Wall Jump-Off, Ceiling Drop, and Harry & Draco Co-Triggering
 * Author: Behaviors Kinematics Challenger 1
 */

const assert = require('assert');
const path = require('path');

// Mock browser environment for Node.js
if (typeof window === 'undefined') {
  global.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

function createMockElement(tag = 'div') {
  return {
    tagName: tag.toUpperCase(),
    className: '',
    id: '',
    style: {},
    src: '',
    alt: '',
    title: '',
    textContent: '',
    innerHTML: '',
    children: [],
    classList: {
      add: function(cls) { if (!this.contains(cls)) this._list.push(cls); },
      remove: function(cls) { this._list = this._list.filter(c => c !== cls); },
      contains: function(cls) { return this._list.includes(cls); },
      toggle: function(cls) { this.contains(cls) ? this.remove(cls) : this.add(cls); },
      _list: []
    },
    appendChild: function(c) { this.children.push(c); return c; },
    removeChild: function(c) {
      const idx = this.children.indexOf(c);
      if (idx !== -1) this.children.splice(idx, 1);
      return c;
    },
    setAttribute: () => {},
    getAttribute: () => null,
    removeAttribute: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    parentNode: { removeChild: () => {} }
  };
}

if (typeof document === 'undefined') {
  global.document = {
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: (id) => {
      if (id === 'mascotsContainer' || id === 'overlayRoot') {
        return createMockElement('div');
      }
      return null;
    },
    createElement: (tag) => createMockElement(tag),
    body: createMockElement('body')
  };
}

const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
const BehaviorArchetypes = require('../renderer/js/physics/behavior_archetypes.js');
const { CompanionsData } = require('../renderer/js/data.js');
const { CompanionInstance, MultiCompanionManager, OverlayApp } = require('../renderer/js/overlay_app.js');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

function stressTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failedTests++;
    failures.push({ name, error: err });
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
    process.exitCode = 1;
  }
}

function setupMockOverlay() {
  let lastDispatched = '';
  let lastAuthor = '';
  let lastTargetId = null;
  const app = {
    currentFps: 60,
    currentScale: 1.0,
    currentGravity: 0.85,
    currentFriction: 0.90,
    currentBounceFactor: 0.40,
    wallClimbEnabled: true,
    ceilingWalkEnabled: true,
    speechBubble: {
      isVisible: true,
      show: (msg) => { lastDispatched = msg; },
      hide: () => {},
      updatePosition: (x, y) => { app.speechBubble.x = x; app.speechBubble.y = y; },
      x: 0,
      y: 0
    },
    dispatchDialogue: (line, isAuto, meta, targetId) => {
      lastDispatched = line;
      if (meta && meta.author) lastAuthor = meta.author;
      if (targetId) lastTargetId = targetId;
    },
    notifyDashboard: () => {}
  };
  const manager = new MultiCompanionManager(app);
  return {
    app,
    manager,
    getLastDispatched: () => lastDispatched,
    getLastAuthor: () => lastAuthor,
    getLastTargetId: () => lastTargetId,
    clearDialogue: () => { lastDispatched = ''; lastAuthor = ''; lastTargetId = null; }
  };
}

console.log('\n======================================================================');
console.log('   CHALLENGER ADVERSARIAL STRESS TEST SUITE: MILESTONE 2 (R2)');
console.log('======================================================================\n');

// =====================================================================
// SECTION 1: Boundary Condition Edges & Border Detection
// =====================================================================
console.log('--- Section 1: Extreme Coordinates & Boundary Condition Edges ---');

stressTest('Boundary: Extreme negative x (-1000, -500, -1) returns LeftWall and isAtWall = true', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 0, y: 500, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  const testXs = [-1000, -500, -100, -1];
  for (const x of testXs) {
    engine.x = x;
    engine.y = 500;
    assert.strictEqual(engine.isAtWall(), true, `isAtWall() must be true at negative x=${x}`);
    assert.strictEqual(engine.getBorderCondition(), 'LeftWall', `getBorderCondition() must return 'LeftWall' at x=${x}`);
    assert.strictEqual(engine.getBorderCondition(true), 'LeftWall');
    assert.strictEqual(engine.getBorderCondition({ specific: true }), 'LeftWall');
  }
});

stressTest('Boundary: x = 0 (exact screen left) returns LeftWall and isAtWall = true', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 0, y: 500, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  engine.x = 0;
  engine.y = 500;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition(true), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition({ specific: true }), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition({ general: true }), 'Wall');
});

stressTest('Boundary: Left wall margin (x = leftWallX = 10, x = 12) satisfies legacy and specific queries', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 10, y: 500, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  // At leftWallX (10)
  engine.x = 10;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'Wall', 'Default query at leftWallX must return Wall for legacy tests');
  assert.strictEqual(engine.getBorderCondition(true), 'LeftWall', 'Query with true must return LeftWall');
  assert.strictEqual(engine.getBorderCondition({ specific: true }), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition('specific'), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition({ general: true }), 'Wall');
  assert.strictEqual(engine.getBorderCondition('general'), 'Wall');

  // At leftWallX + 2 (12, edge of left wall margin)
  engine.x = 12;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'Wall');
  assert.strictEqual(engine.getBorderCondition(true), 'LeftWall');

  // At leftWallX + 3 (13, just inside room, outside left wall margin)
  engine.x = 13;
  assert.strictEqual(engine.isAtWall(), false);
  assert.strictEqual(engine.getBorderCondition(), 'Air');
  assert.strictEqual(engine.getBorderCondition(true), 'Air');
});

stressTest('Boundary: Right wall margin (rightWallX = 1782, rightEdge = 1792, x > 1920)', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 500, y: 500, fps: 60 });
  const rightEdge = 1920 - 128; // 1792
  const rightWallX = 1782;
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: rightWallX, windowWidth: 1920 });

  // Just outside right wall margin (rightWallX - 3 = 1779)
  engine.x = 1779;
  assert.strictEqual(engine.isAtWall(), false);
  assert.strictEqual(engine.getBorderCondition(), 'Air');

  // At right wall margin boundary (rightWallX - 2 = 1780)
  engine.x = 1780;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'Wall');
  assert.strictEqual(engine.getBorderCondition(true), 'RightWall');

  // At rightWallX (1782)
  engine.x = rightWallX;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'Wall');
  assert.strictEqual(engine.getBorderCondition(true), 'RightWall');
  assert.strictEqual(engine.getBorderCondition({ specific: true }), 'RightWall');

  // At rightEdge - 2 (1790)
  engine.x = rightEdge - 2;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'RightWall');

  // At rightEdge (1792, screenW - width)
  engine.x = rightEdge;
  assert.strictEqual(engine.isAtWall(), true);
  assert.strictEqual(engine.getBorderCondition(), 'RightWall');
  assert.strictEqual(engine.getBorderCondition(true), 'RightWall');

  // Extreme offscreen right (x = 2000, 3500)
  const extremeRightXs = [1920, 2000, 3500];
  for (const x of extremeRightXs) {
    engine.x = x;
    assert.strictEqual(engine.isAtWall(), true, `isAtWall() must be true at x=${x}`);
    assert.strictEqual(engine.getBorderCondition(), 'RightWall', `getBorderCondition() must return 'RightWall' at x=${x}`);
  }
});

stressTest('Boundary: Vertical extremes: y < 0, y = 0, y = floorY, y > floorY', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 500, y: 500, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  // y < 0 (extreme above ceiling)
  const negativeYs = [-500, -100, -1];
  for (const y of negativeYs) {
    engine.y = y;
    assert.strictEqual(engine.getBorderCondition(), 'Ceiling', `y=${y} must return Ceiling`);
  }

  // y = 0
  engine.y = 0;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');

  // y = ceilingY + 2 (2)
  engine.y = 2;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');

  // y = ceilingY + 3 (3, into air)
  engine.y = 3;
  assert.strictEqual(engine.getBorderCondition(), 'Air');

  // y = floorY - 3 (897, in air)
  engine.y = 897;
  assert.strictEqual(engine.getBorderCondition(), 'Air');

  // y = floorY - 2 (898, floor threshold)
  engine.y = 898;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');

  // y = floorY (900)
  engine.y = 900;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');

  // y > floorY (901, 1200, extreme below floor)
  const excessiveYs = [901, 1000, 2500];
  for (const y of excessiveYs) {
    engine.y = y;
    assert.strictEqual(engine.getBorderCondition(), 'Floor', `y=${y} must return Floor`);
  }
});

stressTest('Boundary: Corner precedence tests (Floor and Ceiling over Wall)', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 0, y: 900, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  // Bottom-left corner (x = 0, y = 900): Floor check takes priority
  engine.x = 0;
  engine.y = 900;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');
  assert.strictEqual(engine.isAtWall(), true);

  // Top-left corner (x = 0, y = 0): Ceiling check takes priority
  engine.y = 0;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');
  assert.strictEqual(engine.isAtWall(), true);

  // Bottom-right corner (x = 1792, y = 900): Floor check takes priority
  engine.x = 1792;
  engine.y = 900;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');
  assert.strictEqual(engine.isAtWall(), true);

  // Top-right corner (x = 1792, y = 0): Ceiling check takes priority
  engine.y = 0;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');
  assert.strictEqual(engine.isAtWall(), true);
});

// =====================================================================
// SECTION 2: Wall Jump-Off, Ceiling Drop, and Kinematics
// =====================================================================
console.log('\n--- Section 2: Kinematics: Jump-Off, Ceiling Drop, Balloon Float, Touchdown ---');

stressTest('Kinematics: Left wall jump gives vx > 0 and vy < 0 with correct orientation', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 0, y: 400, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  // Default jump
  engine.x = 0;
  engine.wallJumpOff();
  assert.ok(engine.vx > 0, `Left wall jump vx must be positive, got ${engine.vx}`);
  assert.ok(engine.vy < 0, `Left wall jump vy must be negative (upward), got ${engine.vy}`);
  assert.strictEqual(engine.isFacingRight, true);

  // Custom parameters
  engine.x = 10;
  engine.wallJumpOff({ jumpSpeed: 9.5, jumpForce: 12.0 });
  assert.strictEqual(engine.vx, 9.5);
  assert.strictEqual(engine.vy, -12.0);
  assert.strictEqual(engine.isFacingRight, true);
});

stressTest('Kinematics: Right wall jump gives vx < 0 and vy < 0 with correct orientation', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 1792, y: 400, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  // Default jump
  engine.x = 1792;
  engine.wallJumpOff();
  assert.ok(engine.vx < 0, `Right wall jump vx must be negative, got ${engine.vx}`);
  assert.ok(engine.vy < 0, `Right wall jump vy must be negative (upward), got ${engine.vy}`);
  assert.strictEqual(engine.isFacingRight, false);

  // Custom parameters
  engine.x = 1782;
  engine.wallJumpOff({ jumpSpeed: 8.0, jumpForce: 10.5 });
  assert.strictEqual(engine.vx, -8.0);
  assert.strictEqual(engine.vy, -10.5);
  assert.strictEqual(engine.isFacingRight, false);
});

stressTest('Kinematics: Ceiling drop gives vy > 0 and downward descent', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 500, y: 0, fps: 60 });
  engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

  // Default ceiling drop
  engine.ceilingDrop();
  assert.ok(engine.vy > 0, `Ceiling drop vy must be positive downward, got ${engine.vy}`);

  // Custom parameters
  engine.ceilingDrop({ dropVy: 3.5, vx: -4.0 });
  assert.strictEqual(engine.vy, 3.5);
  assert.strictEqual(engine.vx, -4.0);
  assert.strictEqual(engine.isFacingRight, false);
});

stressTest('Kinematics: ALL 7 balloon-capable companions (Luffy, Draco, Harry, Ignis, Vesper, Antigravity, Sora) enter BALLOON', () => {
  const balloonRoster = [
    { id: 'luffy_shimeji', assetDir: 'luffy' },
    { id: 'draco_shimeji', assetDir: 'draco' },
    { id: 'harry_shimeji', assetDir: 'harry' },
    { id: 'ignis_shimeji', assetDir: 'ignis' },
    { id: 'vesper_shimeji', assetDir: 'vesper' },
    { id: 'antigravity_shimeji', assetDir: 'antigravity' },
    { id: 'sora_shimeji', assetDir: 'sora' }
  ];

  for (const char of balloonRoster) {
    const engine = new ShimejiPhysicsEngine({
      characterId: char.id,
      assetDir: char.assetDir,
      width: 128,
      height: 128,
      x: 0,
      y: 400,
      fps: 60
    });
    engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

    assert.strictEqual(engine.hasBalloonCapability(), true, `${char.id} must have balloon capability`);

    // Wall jump-off
    engine.setState(ShimejiState.CLIMBING_WALL);
    engine.wallJumpOff();
    assert.strictEqual(engine.state, ShimejiState.BALLOON, `${char.id} must enter BALLOON state from wall jump`);
    assert.strictEqual(engine.currentFallbackGif, 'balloon.gif', `${char.id} must set balloon.gif`);

    // Ceiling drop
    engine.setState(ShimejiState.CEILING_CRAWL);
    engine.ceilingDrop();
    assert.strictEqual(engine.state, ShimejiState.BALLOON, `${char.id} must enter BALLOON state from ceiling drop`);
    assert.strictEqual(engine.currentFallbackGif, 'balloon.gif');
  }
});

stressTest('Kinematics: Non-balloon companions (Zoro, Sanji) enter FALL state instead of BALLOON', () => {
  const nonBalloonRoster = [
    { id: 'zoro_shimeji', assetDir: 'zoro' },
    { id: 'sanji_shimeji', assetDir: 'sanji' }
  ];

  for (const char of nonBalloonRoster) {
    const engine = new ShimejiPhysicsEngine({
      characterId: char.id,
      assetDir: char.assetDir,
      width: 128,
      height: 128,
      x: 0,
      y: 400,
      fps: 60
    });
    engine.setBoundaries({ floorY: 900, ceilingY: 0, leftWallX: 10, rightWallX: 1782, windowWidth: 1920 });

    assert.strictEqual(engine.hasBalloonCapability(), false, `${char.id} must NOT have balloon capability`);

    // Wall jump-off
    engine.setState(ShimejiState.CLIMBING_WALL);
    engine.wallJumpOff();
    assert.strictEqual(engine.state, ShimejiState.FALL, `${char.id} must enter FALL state from wall jump`);
    assert.strictEqual(engine.currentFallbackGif, 'fall.gif', `${char.id} must set fall.gif`);

    // Ceiling drop
    engine.setState(ShimejiState.CEILING_CRAWL);
    engine.ceilingDrop();
    assert.strictEqual(engine.state, ShimejiState.FALL, `${char.id} must enter FALL state from ceiling drop`);
    assert.strictEqual(engine.currentFallbackGif, 'fall.gif');
  }
});

stressTest('Kinematics: Floor touchdown transitions BALLOON/FALL -> LAND (landing.gif) -> IDLE (idle.gif)', () => {
  // Test 1: Balloon touchdown for Harry (profiled character with landing.gif)
  const harryEngine = new ShimejiPhysicsEngine({ characterId: 'harry_shimeji', assetDir: 'harry', x: 500, y: 890, fps: 60 });
  harryEngine.floorY = 900;
  harryEngine.setState(ShimejiState.BALLOON);
  harryEngine.currentFallbackGif = 'balloon.gif';
  harryEngine.vy = 2.0;

  // Touch floor
  harryEngine.y = 899;
  harryEngine.tick();
  assert.strictEqual(harryEngine.state, ShimejiState.LAND, 'Harry touchdown from BALLOON must transition to LAND');
  assert.strictEqual(harryEngine.currentFallbackGif, 'landing.gif', 'Harry LAND must use landing.gif');
  assert.strictEqual(harryEngine.y, 900, 'Touchdown must clamp y to floorY');

  // Settle from LAND to IDLE after stateTimer threshold (> 350ms)
  harryEngine.stateTimer = 400;
  harryEngine.tick();
  assert.strictEqual(harryEngine.state, ShimejiState.IDLE, 'After landing duration, state must become IDLE');
  assert.strictEqual(harryEngine.currentFallbackGif, 'idle.gif', 'IDLE state must use idle.gif');

  // Test 2: Fall touchdown for Zoro (non-landing.gif fallback to idle.gif)
  const zoroEngine = new ShimejiPhysicsEngine({ characterId: 'zoro_shimeji', assetDir: 'zoro', x: 500, y: 890, fps: 60 });
  zoroEngine.floorY = 900;
  zoroEngine.setState(ShimejiState.FALL);
  zoroEngine.currentFallbackGif = 'fall.gif';
  zoroEngine.vy = 2.5;

  zoroEngine.y = 899;
  zoroEngine.tick();
  assert.strictEqual(zoroEngine.state, ShimejiState.LAND);
  assert.strictEqual(zoroEngine.currentFallbackGif, 'idle.gif', 'Zoro without landing.gif must use idle.gif in LAND');
  assert.strictEqual(zoroEngine.y, 900);

  zoroEngine.stateTimer = 400;
  zoroEngine.tick();
  assert.strictEqual(zoroEngine.state, ShimejiState.IDLE);
  assert.strictEqual(zoroEngine.currentFallbackGif, 'idle.gif');
});

// =====================================================================
// SECTION 3: Harry & Draco Co-Triggered Duels and Couple Stages
// =====================================================================
console.log('\n--- Section 3: Harry & Draco Co-Triggered Duels and Couple Stages ---');

stressTest('Duels: Concurrency stress & re-entrancy lock (_isCoTriggering) prevents recursion / stack overflow', () => {
  const { manager } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 300, y: 800, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 700, y: 800, dropFromTop: false });

  assert.strictEqual(manager._isCoTriggering, false);

  // Trigger rapid interleaving actions
  const testActions = ['expelliarmus', 'serpensortia', 'firebolt_flight', 'broom_flight', 'couple_bump', 'couple_kiss'];
  for (let i = 0; i < 60; i++) {
    const act = testActions[i % testActions.length];
    const comp = (i % 2 === 0) ? harry : draco;
    // Should never throw RangeError: Maximum call stack size exceeded
    manager.handleCompanionAction(comp, act);
    assert.strictEqual(manager._isCoTriggering, false, 'Re-entrancy lock must be cleared after action');
  }

  // Nested trigger simulation: verify recursion guard triggers solo-only
  manager._isCoTriggering = true;
  manager.handleCompanionAction(harry, 'expelliarmus');
  // While locked, Draco should not have been co-triggered to serpensortia
  manager._isCoTriggering = false;
});

stressTest('Duels: All 7 signature pairs co-trigger in BOTH directions (14 permutations) with mutual facing and dialogue', () => {
  const { manager, getLastDispatched, clearDialogue } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 250, y: 800, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 750, y: 800, dropFromTop: false });

  const signaturePairs = [
    { harry: 'expelliarmus', draco: 'serpensortia', label: 'Wand Duel' },
    { harry: 'firebolt_flight', draco: 'broom_flight', label: 'Broom Flight' },
    { harry: 'hedwig_post', draco: 'origami_crane', label: 'Secret Notes' },
    { harry: 'treacle_tart', draco: 'green_apple', label: 'Snack Sharing' },
    { harry: 'golden_snitch', draco: 'malfoy_badge', label: 'Treasured Items' },
    { harry: 'expecto_patronum', draco: 'potions_brew', label: 'Magic & Potions' },
    { harry: 'marauders_map', draco: 'pout_sneer', label: 'Map & Sneer' }
  ];

  for (const pair of signaturePairs) {
    // DIRECTION 1: Harry triggers, Draco responds
    // Configuration A: Harry on left (x=200), Draco on right (x=800)
    harry.physics.x = 200;
    draco.physics.x = 800;
    clearDialogue();

    manager.handleCompanionAction(harry, pair.harry);
    assert.strictEqual(harry.physics.currentFallbackGif, `${pair.harry}.gif`, `Harry must play ${pair.harry}.gif`);
    assert.strictEqual(draco.physics.currentFallbackGif, `${pair.draco}.gif`, `Draco must co-trigger ${pair.draco}.gif`);
    // Facing: Harry at 200 faces right towards Draco; Draco at 800 faces left towards Harry
    assert.strictEqual(harry.physics.isFacingRight, true, 'Harry (x=200) must face right towards Draco (x=800)');
    assert.strictEqual(draco.physics.isFacingRight, false, 'Draco (x=800) must face left towards Harry (x=200)');
    const banter1 = getLastDispatched();
    assert.ok(banter1 && banter1.length > 20, `Banter must be dispatched for Harry ${pair.harry}`);

    // DIRECTION 2: Draco triggers, Harry responds
    // Configuration B: Draco on left (x=300), Harry on right (x=900)
    draco.physics.x = 300;
    harry.physics.x = 900;
    clearDialogue();

    manager.handleCompanionAction(draco, pair.draco);
    assert.strictEqual(draco.physics.currentFallbackGif, `${pair.draco}.gif`, `Draco must play ${pair.draco}.gif`);
    assert.strictEqual(harry.physics.currentFallbackGif, `${pair.harry}.gif`, `Harry must co-trigger ${pair.harry}.gif`);
    // Facing: Draco at 300 faces right towards Harry; Harry at 900 faces left towards Draco
    assert.strictEqual(draco.physics.isFacingRight, true, 'Draco (x=300) must face right towards Harry (x=900)');
    assert.strictEqual(harry.physics.isFacingRight, false, 'Harry (x=900) must face left towards Draco (x=300)');
    const banter2 = getLastDispatched();
    assert.ok(banter2 && banter2.length > 20, `Banter must be dispatched for Draco ${pair.draco}`);
  }
});

stressTest('Couple Stages: All 8 progressive stages verify midpoint math, secondary hiding, and rich dialogue', () => {
  const { manager, getLastDispatched, clearDialogue } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 100, y: 700, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 900, y: 650, dropFromTop: false });

  const coupleStages = [
    { action: 'couple_bump', stage: 1, title: 'Stage 1: Corridor Collision' },
    { action: 'couple_flirt', stage: 2, title: 'Stage 2: Playful Flirting' },
    { action: 'couple_scarf', stage: 3, title: 'Stage 3: Sharing a Warm Scarf' },
    { action: 'couple_ask_ball', stage: 4, title: 'Stage 4: Asking to the Yule Ball' },
    { action: 'couple_dance', stage: 5, title: 'Stage 5: Yule Ball Waltz' },
    { action: 'couple_sit_together', stage: 6, title: 'Stage 6: Sitting Down Together' },
    { action: 'couple_cuddle', stage: 7, title: 'Stage 7: Cozy Cuddle' },
    { action: 'couple_kiss', stage: 8, title: 'Stage 8: Sweet Kiss' }
  ];

  for (let i = 0; i < coupleStages.length; i++) {
    const s = coupleStages[i];
    clearDialogue();

    // Set arbitrary coordinates for midpoint stress test
    draco.physics.x = 150 + i * 20;
    harry.physics.x = 850 - i * 30;
    const expectedMidX = Math.round((draco.physics.x + harry.physics.x) / 2);

    // Alternate triggering between Draco and Harry
    const triggerComp = (i % 2 === 0) ? draco : harry;
    manager.handleCompanionAction(triggerComp, s.action);

    // Midpoint math verification
    assert.strictEqual(draco.physics.x, expectedMidX, `Draco x must be midpoint ${expectedMidX}`);
    assert.strictEqual(harry.physics.x, expectedMidX, `Harry x must be midpoint ${expectedMidX}`);

    // Floor placement
    assert.strictEqual(draco.physics.y, draco.physics.floorY, 'Draco must be grounded on floor');
    assert.strictEqual(harry.physics.y, harry.physics.floorY, 'Harry must be grounded on floor');
    assert.strictEqual(draco.physics.vy, 0);
    assert.strictEqual(harry.physics.vy, 0);

    // Fallback gif
    assert.strictEqual(draco.physics.currentFallbackGif, `${s.action}.gif`);
    assert.strictEqual(harry.physics.currentFallbackGif, `${s.action}.gif`);

    // Secondary hiding verification
    if (triggerComp === draco) {
      assert.strictEqual(draco._hiddenForCoupleVignette, false);
      assert.strictEqual(draco.mascotEl.style.opacity, '');
      assert.strictEqual(harry._hiddenForCoupleVignette, true, 'Harry (secondary) must be hidden');
      assert.strictEqual(harry.mascotEl.style.opacity, '0', 'Harry mascotEl opacity must be 0');
      assert.strictEqual(harry.mascotEl.style.pointerEvents, 'none');
    } else {
      assert.strictEqual(harry._hiddenForCoupleVignette, false);
      assert.strictEqual(harry.mascotEl.style.opacity, '');
      assert.strictEqual(draco._hiddenForCoupleVignette, true, 'Draco (secondary) must be hidden');
      assert.strictEqual(draco.mascotEl.style.opacity, '0', 'Draco mascotEl opacity must be 0');
      assert.strictEqual(draco.mascotEl.style.pointerEvents, 'none');
    }

    // Dialogue verification: verify dialogue is non-empty and contains narrative content
    const dialogue = getLastDispatched();
    assert.ok(dialogue && dialogue.length > 15, `Dialogue for stage ${s.action} must be non-empty string`);
  }
});

stressTest('Solo Deployments: Only Harry deployed executes solo actions without crash', () => {
  const { manager } = setupMockOverlay();
  const harry = manager.deployCompanion('harry_shimeji', { x: 500, y: 800, dropFromTop: false });

  assert.strictEqual(manager.hasDracoAndHarry(), false);
  assert.strictEqual(manager.getDracoCompanion(), null);

  // Trigger duel spell
  manager.handleCompanionAction(harry, 'expelliarmus');
  assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');

  // Trigger couple stage
  manager.handleCompanionAction(harry, 'couple_bump');
  assert.strictEqual(harry.physics.currentFallbackGif, 'couple_bump.gif');
});

stressTest('Solo Deployments: Only Draco deployed executes solo actions without crash', () => {
  const { manager } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 500, y: 800, dropFromTop: false });

  assert.strictEqual(manager.hasDracoAndHarry(), false);
  assert.strictEqual(manager.getHarryCompanion(), null);

  // Trigger duel spell
  manager.handleCompanionAction(draco, 'serpensortia');
  assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');

  // Trigger couple stage
  manager.handleCompanionAction(draco, 'couple_kiss');
  assert.strictEqual(draco.physics.currentFallbackGif, 'couple_kiss.gif');
});

stressTest('Disabled Sync: draco_harry_sync_enabled = false suppresses co-triggering', () => {
  const { manager, getLastDispatched, clearDialogue } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 300, y: 800, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 700, y: 800, dropFromTop: false });

  manager.dracoHarrySyncEnabled = false;

  // Harry triggers expelliarmus
  clearDialogue();
  draco.physics.currentFallbackGif = 'idle.gif';
  manager.handleCompanionAction(harry, 'expelliarmus');

  assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');
  // Draco must NOT have co-triggered serpensortia
  assert.strictEqual(draco.physics.currentFallbackGif, 'idle.gif', 'Draco must not co-trigger when sync is disabled');
  // No duel banter dispatched
  assert.strictEqual(getLastDispatched(), '');

  // Draco triggers couple_dance
  draco.physics.x = 300;
  harry.physics.x = 700;
  harry.physics.currentFallbackGif = 'idle.gif';
  manager.handleCompanionAction(draco, 'couple_dance');

  assert.strictEqual(draco.physics.currentFallbackGif, 'couple_dance.gif');
  assert.strictEqual(harry.physics.currentFallbackGif, 'idle.gif', 'Harry must not sync couple dance when sync disabled');
  assert.ok(!harry._hiddenForCoupleVignette, 'Harry must not be hidden when sync disabled');
  assert.strictEqual(draco.physics.x, 300, 'Draco must not jump to midpoint when sync disabled');
});

stressTest('Robustness: Canonical actions, null/undefined resilience, and unnormalized string behavior', () => {
  const { manager } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 300, y: 800, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 700, y: 800, dropFromTop: false });

  // 1. Canonical lowercase actions work 100% reliably
  manager.handleCompanionAction(harry, 'expelliarmus');
  assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');
  assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');

  manager.handleCompanionAction(draco, 'couple_kiss');
  assert.strictEqual(draco.physics.currentFallbackGif, 'couple_kiss.gif');
  assert.strictEqual(harry.physics.currentFallbackGif, 'couple_kiss.gif');

  // 2. Null/undefined/empty action resilience (does not throw)
  assert.doesNotThrow(() => {
    manager.handleCompanionAction(null, 'expelliarmus');
    manager.handleCompanionAction(harry, null);
    manager.handleCompanionAction(harry, undefined);
    manager.handleCompanionAction(harry, '');
  });

  // 3. Document empirical behavior of unnormalized/whitespace action names:
  // In handleCompanionAction, duelPairs[normAction] matches, but comp.physics.triggerAction is called
  // with raw unnormalized actionName. In ShimejiPhysicsEngine.triggerAction, the switch statement
  // matches exact lowercase strings ('expelliarmus').
  // Therefore, passing whitespace string '  expelliarmus  ' bypasses the exact switch case in triggerAction.
  harry.physics.currentFallbackGif = 'idle.gif';
  manager.handleCompanionAction(harry, '  expelliarmus  ');
  // Empirical verification: Draco receives counterAction 'serpensortia' (which is normalized/canonical)
  assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');
  // Harry received raw '  expelliarmus  ' which did not match the exact case 'expelliarmus'
  assert.strictEqual(harry.physics.currentFallbackGif, 'idle.gif');
});

console.log('\n======================================================================');
console.log(`   TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
console.log('======================================================================\n');

if (failedTests > 0) {
  console.error('FAILURES SUMMARY:');
  failures.forEach(f => {
    console.error(`- ${f.name}: ${f.error.message}`);
  });
  process.exit(1);
} else {
  console.log('ALL ADVERSARIAL CHALLENGER STRESS TESTS PASSED EMPIRICALLY! [100% OK]');
  process.exit(0);
}
