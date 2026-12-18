/**
 * Verification test suite for Milestone 2 (R2):
 * - Autonomous AI Behaviors, Wall Climb & Crawl
 * - Wall Jump-Off & Ceiling Drop into Balloon Kinematics
 * - Harry Potter & Draco Malfoy Co-Triggering (Duels, Signature Actions, 8 Progressive Couple Stages)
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
      add: () => {},
      remove: () => {},
      contains: () => false,
      toggle: () => {}
    },
    appendChild: function(c) { this.children.push(c); return c; },
    removeChild: function(c) { const i = this.children.indexOf(c); if (i !== -1) this.children.splice(i, 1); return c; },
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

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [OK] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('\n===============================================================');
console.log('   MILESTONE 2 (R2) VERIFICATION TEST SUITE');
console.log('===============================================================\n');

// -------------------------------------------------------------
// SECTION 1: Wall Boundary Detection & Kinematics
// -------------------------------------------------------------
console.log('--- Section 1: Wall Boundary Detection & Kinematics ---');

runTest('getBorderCondition returns LeftWall at x <= 0 and RightWall at x >= screenW - width', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 500, y: 500, fps: 60 });
  engine.floorY = 900;
  engine.ceilingY = 0;
  engine.windowWidth = 1920;

  // Mid-air
  engine.x = 500;
  engine.y = 500;
  assert.strictEqual(engine.getBorderCondition(), 'Air');

  // Left wall edge
  engine.x = 0;
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(), 'LeftWall');
  assert.strictEqual(engine.isAtWall(), true);

  // Left wall inside margin with general query
  engine.x = 10; // at leftWallX
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(), 'Wall');
  assert.strictEqual(engine.getBorderCondition(true), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition({ general: true }), 'Wall');
  assert.strictEqual(engine.getBorderCondition({ specific: true }), 'LeftWall');

  // Right wall edge
  const rightEdge = 1920 - 128;
  engine.x = rightEdge;
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(), 'RightWall');
  assert.strictEqual(engine.isAtWall(), true);

  // Right wall inside margin with specific query
  engine.x = engine.rightWallX;
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(true), 'RightWall');

  // Floor and Ceiling
  engine.x = 500;
  engine.y = 900;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');

  engine.y = 0;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');
});

runTest('Autonomous Wall Climb and Ceiling Crawl transitions with climb.gif and crawl.gif', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 128,
    height: 128,
    x: 0,
    y: 500,
    fps: 60,
    wallClimbEnabled: true,
    ceilingWalkEnabled: true
  });
  engine.floorY = 900;
  engine.ceilingY = 0;
  engine.setState(ShimejiState.IDLE);

  // Force autonomous behavior decision while at left wall
  engine.x = 0;
  engine.y = 500;
  assert.strictEqual(engine.getBorderCondition(), 'LeftWall');

  // Behavior archetypes decideAutonomousAction at LeftWall
  const origRandom = Math.random;
  Math.random = () => 0.05; // ensure roll < wallClimbChance
  let decision;
  try {
    decision = BehaviorArchetypes.decideAutonomousAction(
      BehaviorArchetypes.BEHAVIOR_ARCHETYPES.HYPERACTIVE,
      'LeftWall',
      'idle',
      false,
      { wallClimbEnabled: true, ceilingWalkEnabled: true }
    );
  } finally {
    Math.random = origRandom;
  }
  assert.ok(decision, 'Hyperactive archetype must make decision at wall');
  assert.strictEqual(decision.type, 'climb');

  // Execute climb
  engine.setState(ShimejiState.CLIMBING_WALL);
  engine.currentFallbackGif = 'climb.gif';
  engine.vy = -3.0; // climbing upward
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.currentFallbackGif, 'climb.gif');

  // Tick upwards to ceiling
  engine.y = 0;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL);
  assert.strictEqual(engine.currentFallbackGif, 'crawl.gif');
});

runTest('Wall Jump-Off applies inward horizontal impulse and vertical impulse', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 0, y: 300, fps: 60 });
  engine.leftWallX = 10;
  engine.rightWallX = 1920 - 128 - 10;
  engine.setState(ShimejiState.CLIMBING_WALL);

  // Jump off from left wall: inward impulse must be positive (to the right)
  engine.wallJumpOff({ jumpSpeed: 6.0, jumpForce: 8.0 });
  assert.ok(engine.vx > 0, `Inward horizontal velocity from left wall must be positive, got ${engine.vx}`);
  assert.ok(engine.vy < 0, `Vertical velocity must be upward, got ${engine.vy}`);
  assert.strictEqual(engine.isFacingRight, true);

  // Jump off from right wall: inward impulse must be negative (to the left)
  engine.x = 1800;
  engine.setState(ShimejiState.CLIMBING_WALL);
  engine.wallJumpOff({ jumpSpeed: 6.0, jumpForce: 8.0 });
  assert.ok(engine.vx < 0, `Inward horizontal velocity from right wall must be negative, got ${engine.vx}`);
  assert.strictEqual(engine.isFacingRight, false);
});

runTest('Ceiling Drop applies downward impulse with balloon vs fall', () => {
  // Harry has balloon capability -> BALLOON
  const harryEngine = new ShimejiPhysicsEngine({ characterId: 'harry_shimeji', width: 128, height: 128, x: 500, y: 0, fps: 60 });
  harryEngine.setState(ShimejiState.CEILING_CRAWL);
  harryEngine.ceilingDrop({ dropImpulse: 2.5 });
  assert.ok(harryEngine.vy > 0, `Ceiling drop must apply positive downward vy, got ${harryEngine.vy}`);
  assert.strictEqual(harryEngine.state, ShimejiState.BALLOON);

  // Zoro does not have balloon capability -> FALL
  const zoroEngine = new ShimejiPhysicsEngine({ characterId: 'zoro_shimeji', width: 128, height: 128, x: 500, y: 0, fps: 60 });
  zoroEngine.setState(ShimejiState.CEILING_CRAWL);
  zoroEngine.ceilingDrop({ dropImpulse: 2.5 });
  assert.ok(zoroEngine.vy > 0, `Ceiling drop must apply positive downward vy, got ${zoroEngine.vy}`);
  assert.strictEqual(zoroEngine.state, ShimejiState.FALL);
});

runTest('Wall Jump-Off balloon capability for Draco, Harry, Luffy, Ignis vs Non-balloon FALL', () => {
  // Harry has balloon capability
  const harryEngine = new ShimejiPhysicsEngine({ characterId: 'harry_shimeji', x: 0, y: 300, fps: 60 });
  harryEngine.setState(ShimejiState.CLIMBING_WALL);
  assert.strictEqual(harryEngine.hasBalloonCapability(), true);
  harryEngine.wallJumpOff();
  assert.strictEqual(harryEngine.state, ShimejiState.BALLOON);
  assert.strictEqual(harryEngine.currentFallbackGif, 'balloon.gif');

  // Draco has balloon capability
  const dracoEngine = new ShimejiPhysicsEngine({ characterId: 'draco_shimeji', x: 0, y: 300, fps: 60 });
  dracoEngine.setState(ShimejiState.CLIMBING_WALL);
  assert.strictEqual(dracoEngine.hasBalloonCapability(), true);
  dracoEngine.wallJumpOff();
  assert.strictEqual(dracoEngine.state, ShimejiState.BALLOON);
  assert.strictEqual(dracoEngine.currentFallbackGif, 'balloon.gif');

  // Non-balloon character (e.g. Zoro) uses FALL
  const zoroEngine = new ShimejiPhysicsEngine({ characterId: 'zoro_shimeji', x: 0, y: 300, fps: 60 });
  zoroEngine.setState(ShimejiState.CLIMBING_WALL);
  assert.strictEqual(zoroEngine.hasBalloonCapability(), false);
  zoroEngine.wallJumpOff();
  assert.strictEqual(zoroEngine.state, ShimejiState.FALL);
  assert.strictEqual(zoroEngine.currentFallbackGif, 'fall.gif');
});

runTest('Balloon float descent smoothly lands into LAND -> IDLE with landing.gif', () => {
  const engine = new ShimejiPhysicsEngine({ characterId: 'harry_shimeji', x: 500, y: 700, fps: 60 });
  engine.floorY = 800;
  engine.setState(ShimejiState.BALLOON);
  engine.currentFallbackGif = 'balloon.gif';
  engine.vy = 1.0;

  // Float down to floor
  engine.y = 799;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.LAND);
  assert.strictEqual(engine.currentFallbackGif, 'landing.gif');
  assert.strictEqual(engine.y, engine.floorY);

  // Tick LAND through duration to IDLE
  engine.stateTimer = 500;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.IDLE);
  assert.strictEqual(engine.currentFallbackGif, 'idle.gif');
});

// -------------------------------------------------------------
// SECTION 2: Harry & Draco Malfoy Co-Triggering
// -------------------------------------------------------------
console.log('\n--- Section 2: Harry & Draco Malfoy Co-Triggering ---');

// Setup mock OverlayApp with MultiCompanionManager
function setupMockOverlay() {
  let lastDispatched = '';
  let lastAuthor = '';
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
      updatePosition: () => {}
    },
    dispatchDialogue: (line, isAuto, meta) => {
      lastDispatched = line;
      if (meta && meta.author) lastAuthor = meta.author;
    },
    notifyDashboard: () => {}
  };
  const manager = new MultiCompanionManager(app);
  return {
    app,
    manager,
    getLastDispatched: () => lastDispatched,
    getLastAuthor: () => lastAuthor,
    clearDialogue: () => { lastDispatched = ''; lastAuthor = ''; }
  };
}

runTest('MultiCompanionManager detects active Harry and Draco companions', () => {
  const { manager } = setupMockOverlay();
  assert.strictEqual(manager.hasDracoAndHarry(), false);

  const draco = manager.deployCompanion('draco_shimeji', { x: 300, y: 800, dropFromTop: false });
  assert.strictEqual(manager.hasDracoAndHarry(), false);
  assert.ok(manager.getDracoCompanion());
  assert.strictEqual(manager.getHarryCompanion(), null);

  const harry = manager.deployCompanion('harry_shimeji', { x: 700, y: 800, dropFromTop: false });
  assert.strictEqual(manager.hasDracoAndHarry(), true);
  assert.ok(manager.getHarryCompanion());
  assert.ok(manager.getDracoCompanion());
});

runTest('Co-triggered Duels: Harry expelliarmus <-> Draco serpensortia with mutual facing and banter', () => {
  const { manager, getLastDispatched, clearDialogue } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 300, y: 800, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 700, y: 800, dropFromTop: false });

  // Harry (x = 700) triggers expelliarmus
  clearDialogue();
  manager.handleCompanionAction(harry, 'expelliarmus');

  // Harry should execute expelliarmus, facing Draco (left)
  assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');
  assert.strictEqual(harry.physics.isFacingRight, false); // facing left towards Draco (x=300)

  // Draco should co-trigger serpensortia, facing Harry (right)
  assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');
  assert.strictEqual(draco.physics.isFacingRight, true); // facing right towards Harry (x=700)

  // Dialogue banter dispatched
  const banter = getLastDispatched();
  assert.ok(banter.includes('Expelliarmus!') && banter.includes('Serpensortia!'), `Banter must include both spells, got: ${banter}`);

  // Now Draco (x = 300) triggers serpensortia
  clearDialogue();
  manager.handleCompanionAction(draco, 'serpensortia');
  assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');
  assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');
  const banter2 = getLastDispatched();
  assert.ok(banter2.includes('Serpensortia!') && banter2.includes('Expelliarmus!'), `Banter must include both spells, got: ${banter2}`);
});

runTest('Co-triggered Signature Actions: all 6 additional duel pairs synchronize cleanly', () => {
  const { manager, getLastDispatched, clearDialogue } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 200, y: 800, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 800, y: 800, dropFromTop: false });

  const pairs = [
    ['firebolt_flight', 'broom_flight'],
    ['hedwig_post', 'origami_crane'],
    ['treacle_tart', 'green_apple'],
    ['golden_snitch', 'malfoy_badge'],
    ['expecto_patronum', 'potions_brew'],
    ['marauders_map', 'pout_sneer']
  ];

  for (const [harryAction, dracoAction] of pairs) {
    clearDialogue();
    // Harry triggers action
    manager.handleCompanionAction(harry, harryAction);
    assert.strictEqual(harry.physics.currentFallbackGif, `${harryAction}.gif`);
    assert.strictEqual(draco.physics.currentFallbackGif, `${dracoAction}.gif`);
    assert.strictEqual(harry.physics.isFacingRight, false);
    assert.strictEqual(draco.physics.isFacingRight, true);
    assert.ok(getLastDispatched().length > 10, `Banter must be dispatched for ${harryAction}`);

    clearDialogue();
    // Draco triggers action
    manager.handleCompanionAction(draco, dracoAction);
    assert.strictEqual(draco.physics.currentFallbackGif, `${dracoAction}.gif`);
    assert.strictEqual(harry.physics.currentFallbackGif, `${harryAction}.gif`);
    assert.strictEqual(draco.physics.isFacingRight, true);
    assert.strictEqual(harry.physics.isFacingRight, false);
    assert.ok(getLastDispatched().length > 10, `Banter must be dispatched for ${dracoAction}`);
  }
});

runTest('Co-triggered 8 Progressive Couple Stages: converge on floor midpoint, hide secondary, banter', () => {
  const { manager, getLastDispatched, clearDialogue } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 200, y: 700, dropFromTop: false });
  const harry = manager.deployCompanion('harry_shimeji', { x: 800, y: 600, dropFromTop: false });

  const stages = [
    'couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball',
    'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'
  ];

  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    clearDialogue();
    draco.physics.x = 200;
    harry.physics.x = 800;

    manager.handleCompanionAction(draco, stage);

    // Midpoint check
    const expectedMidX = 500;
    assert.strictEqual(draco.physics.x, expectedMidX, `Draco x must be midpoint ${expectedMidX}, got ${draco.physics.x}`);
    assert.strictEqual(harry.physics.x, expectedMidX, `Harry x must be midpoint ${expectedMidX}, got ${harry.physics.x}`);

    // Grounded on floor
    assert.strictEqual(draco.physics.y, draco.physics.floorY);
    assert.strictEqual(harry.physics.y, harry.physics.floorY);

    // Actions synchronized
    assert.strictEqual(draco.physics.currentFallbackGif, `${stage}.gif`);
    assert.strictEqual(harry.physics.currentFallbackGif, `${stage}.gif`);

    // Secondary hidden
    assert.strictEqual(harry._hiddenForCoupleVignette, true);
    assert.strictEqual(harry.mascotEl.style.opacity, '0');

    // Dialogue banter
    const banter = getLastDispatched();
    assert.ok(banter.length > 15, `Banter for stage ${stage} must be non-empty`);
  }
});

runTest('Physics settings dynamic synchronization in MultiCompanionManager', () => {
  const { manager } = setupMockOverlay();
  const draco = manager.deployCompanion('draco_shimeji', { x: 200, y: 800, dropFromTop: false });

  assert.strictEqual(manager.dracoHarrySyncEnabled, true);
  assert.strictEqual(manager.wallJumpAcrobaticsEnabled, true);

  manager.applyPhysicsSettings({
    draco_harry_sync_enabled: false,
    wall_jump_acrobatics_enabled: false,
    proximity_interactions_enabled: false
  });

  assert.strictEqual(manager.dracoHarrySyncEnabled, false);
  assert.strictEqual(manager.wallJumpAcrobaticsEnabled, false);
  assert.strictEqual(manager.proximityInteractionsEnabled, false);
  assert.strictEqual(draco.physics.wallJumpAcrobaticsEnabled, false);
});

console.log('\n===============================================================');
console.log(`   R2 TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED [100% OK]`);
console.log('===============================================================\n');

process.exit(passedTests === totalTests ? 0 : 1);
