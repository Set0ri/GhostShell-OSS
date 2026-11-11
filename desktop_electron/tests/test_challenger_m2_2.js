/**
 * Empirical Challenger Verification Harness for Milestone 2 (R2)
 * Adversarial stress tests:
 * 1. Swarm autonomous behavior distribution & cadence:
 *    - Multi-shell swarm (4-6 companions): archetype resolution across all registered characters.
 *    - Multi-tick kinematics: wallClimbChance, ceilingCrawlChance, wallJumpOff, ceilingDrop
 *      under high-tick stress (5,000 ticks) without NaN, undefined state, or crash.
 * 2. Harry & Draco partner mutual orientation:
 *    - Left/Right spatial relations: Harry at left (x=200) vs Draco at right (x=800) -> Harry right, Draco left.
 *    - Draco at left (x=300) vs Harry at right (x=900) -> Draco right, Harry left.
 *    - All 7 signature duel pairs in both positional configurations.
 *    - Midpoint convergence: both companions converge to Math.round((c1.x + c2.x) / 2) and rest at floorY.
 *    - Secondary companion sprite suppression (_hiddenForCoupleVignette, opacity: 0).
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
const { ALL_COMPANIONS } = require('../renderer/js/data.js');
const { CompanionInstance, MultiCompanionManager } = require('../renderer/js/overlay_app.js');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(err);
    process.exitCode = 1;
    throw err;
  }
}

console.log('\n===============================================================');
console.log('   CHALLENGER M2-2 ADVERSARIAL STRESS TEST SUITE');
console.log('===============================================================\n');

// -------------------------------------------------------------
// SECTION 1: Swarm Autonomous Behavior Distribution & Cadence
// -------------------------------------------------------------
console.log('--- Section 1: Swarm Autonomous Behavior Distribution & Archetypes ---');

runTest('Multi-shell swarm (4-6 companions) resolves distinct archetypes correctly', () => {
  const swarmIds = ['harry_shimeji', 'draco_shimeji', 'luffy_shimeji', 'zoro_shimeji', 'jinx_shimeji', 'vesper_shimeji'];
  const expectedMap = {
    harry_shimeji: 'DYNAMIC_RUSHER',
    draco_shimeji: 'ALOOF_CONFIDENT',
    luffy_shimeji: 'HYPERACTIVE',
    zoro_shimeji: 'STOIC_WANDERER',
    jinx_shimeji: 'HYPERACTIVE',
    vesper_shimeji: 'COSMIC_FLOAT'
  };

  const resolved = {};
  for (const id of swarmIds) {
    const arch = BehaviorArchetypes.getArchetypeForShell(id);
    assert.ok(arch, `Archetype must resolve for ${id}`);
    assert.strictEqual(arch.id, expectedMap[id], `Archetype for ${id} must be ${expectedMap[id]}, got ${arch.id}`);
    resolved[id] = arch.id;
  }

  // Verify diversity in archetypes across the 6-companion swarm
  const uniqueArchetypes = new Set(Object.values(resolved));
  assert.ok(uniqueArchetypes.size >= 4, `6-companion swarm must have at least 4 unique archetypes, got ${uniqueArchetypes.size}`);
});

runTest('All registered companions in ALL_COMPANIONS resolve to valid archetypes', () => {
  assert.ok(ALL_COMPANIONS && ALL_COMPANIONS.length >= 24, `ALL_COMPANIONS must have at least 24 companions, got ${ALL_COMPANIONS.length}`);
  
  for (const shell of ALL_COMPANIONS) {
    const arch = BehaviorArchetypes.getArchetypeForShell(shell);
    assert.ok(arch, `Archetype must not be null for ${shell.id}`);
    assert.ok(arch.id, `Archetype must have an id for ${shell.id}`);
    assert.ok(typeof arch.wallClimbChance === 'number', `wallClimbChance must be a number for ${shell.id}`);
    assert.ok(arch.wallClimbChance >= 0 && arch.wallClimbChance <= 1, `wallClimbChance must be in [0, 1] for ${shell.id}`);
    assert.ok(typeof arch.ceilingCrawlChance === 'number', `ceilingCrawlChance must be a number for ${shell.id}`);
    assert.ok(arch.ceilingCrawlChance >= 0 && arch.ceilingCrawlChance <= 1, `ceilingCrawlChance must be in [0, 1] for ${shell.id}`);
    assert.ok(Array.isArray(arch.dwellTimeRange) && arch.dwellTimeRange.length === 2, `dwellTimeRange must be array of 2 for ${shell.id}`);
  }
});

runTest('decideAutonomousAction respects wallClimbChance and ceilingCrawlChance under probability sampling', () => {
  const hyperactive = BehaviorArchetypes.BEHAVIOR_ARCHETYPES.HYPERACTIVE; // wallClimbChance = 0.45, ceilingCrawlChance = 0.50
  const stoic = BehaviorArchetypes.BEHAVIOR_ARCHETYPES.STOIC_WANDERER;     // wallClimbChance = 0.15, ceilingCrawlChance = 0.10
  const timid = BehaviorArchetypes.BEHAVIOR_ARCHETYPES.TIMID_CURIOUS;     // wallClimbChance = 0.70, ceilingCrawlChance = 0.35

  const sampleSize = 1000;

  // Function to count climb decisions
  function measureClimbRate(archetype, border) {
    let climbs = 0;
    for (let i = 0; i < sampleSize; i++) {
      const decision = BehaviorArchetypes.decideAutonomousAction(archetype, border, 'idle', false, { wallClimbEnabled: true });
      if (decision.type === 'climb') climbs++;
    }
    return climbs / sampleSize;
  }

  const hyperRate = measureClimbRate(hyperactive, 'LeftWall');
  const stoicRate = measureClimbRate(stoic, 'LeftWall');
  const timidRate = measureClimbRate(timid, 'RightWall');

  // Timid (>0.60) should climb significantly more than Stoic (<0.25)
  assert.ok(timidRate > 0.60 && timidRate < 0.80, `Timid climb rate expected ~0.70, got ${timidRate}`);
  assert.ok(stoicRate > 0.08 && stoicRate < 0.22, `Stoic climb rate expected ~0.15, got ${stoicRate}`);
  assert.ok(hyperRate > 0.35 && hyperRate < 0.55, `Hyperactive climb rate expected ~0.45, got ${hyperRate}`);
  assert.ok(timidRate > hyperRate && hyperRate > stoicRate, 'Timid > Hyperactive > Stoic climb frequency order must hold');
});

// -------------------------------------------------------------
// SECTION 2: Multi-Tick Kinematics & Stability Stress Test
// -------------------------------------------------------------
console.log('\n--- Section 2: Multi-Tick Kinematics & Stability Stress Test ---');

runTest('wallJumpOff and ceilingDrop impulses execute cleanly without NaN or corrupt velocities', () => {
  const testChars = ['luffy_shimeji', 'harry_shimeji', 'draco_shimeji', 'zoro_shimeji', 'antigravity_shimeji', 'vesper_shimeji'];

  for (const charId of testChars) {
    const engine = new ShimejiPhysicsEngine({
      characterId: charId,
      width: 128,
      height: 128,
      x: 0,
      y: 400,
      fps: 60,
      wallClimbEnabled: true,
      ceilingWalkEnabled: true
    });
    engine.floorY = 900;
    engine.ceilingY = 0;
    engine.leftWallX = 10;
    engine.rightWallX = 1920 - 128 - 10;

    // 1. Left Wall Jump-Off
    engine.x = 5;
    engine.y = 400;
    engine.setState(ShimejiState.CLIMBING_WALL);
    const leftRes = engine.wallJumpOff();
    assert.strictEqual(Number.isFinite(leftRes.vx), true, `${charId} vx must be finite`);
    assert.strictEqual(Number.isFinite(leftRes.vy), true, `${charId} vy must be finite`);
    assert.ok(leftRes.vx > 0, `${charId} inward vx from left wall must be positive`);
    assert.ok(leftRes.vy < 0, `${charId} vertical vy must be upward (negative)`);
    assert.strictEqual(engine.isFacingRight, true, `${charId} must face right jumping off left wall`);

    // 2. Right Wall Jump-Off
    engine.x = engine.rightWallX + 5;
    engine.y = 400;
    engine.setState(ShimejiState.CLIMBING_WALL);
    const rightRes = engine.wallJumpOff();
    assert.strictEqual(Number.isFinite(rightRes.vx), true, `${charId} vx must be finite`);
    assert.strictEqual(Number.isFinite(rightRes.vy), true, `${charId} vy must be finite`);
    assert.ok(rightRes.vx < 0, `${charId} inward vx from right wall must be negative`);
    assert.ok(rightRes.vy < 0, `${charId} vertical vy must be upward (negative)`);
    assert.strictEqual(engine.isFacingRight, false, `${charId} must face left jumping off right wall`);

    // 3. Ceiling Drop (Left half)
    engine.x = 400;
    engine.y = 0;
    engine.setState(ShimejiState.CEILING_CRAWL);
    const dropRes = engine.ceilingDrop();
    assert.strictEqual(Number.isFinite(dropRes.vx), true, `${charId} ceiling drop vx must be finite`);
    assert.strictEqual(Number.isFinite(dropRes.vy), true, `${charId} ceiling drop vy must be finite`);
    assert.ok(dropRes.vy > 0, `${charId} ceiling drop vy must be downward (positive)`);
  }
});

runTest('5,000 multi-tick continuous stress test across 6 companions produces 0 NaNs and valid states', () => {
  const swarmIds = ['harry_shimeji', 'draco_shimeji', 'luffy_shimeji', 'zoro_shimeji', 'vesper_shimeji', 'ignis_shimeji'];
  const engines = swarmIds.map((charId, idx) => {
    const eng = new ShimejiPhysicsEngine({
      characterId: charId,
      width: 128,
      height: 128,
      x: 100 + idx * 250,
      y: 850,
      fps: 60,
      wallClimbEnabled: true,
      ceilingWalkEnabled: true
    });
    eng.floorY = 900;
    eng.ceilingY = 0;
    eng.leftWallX = 10;
    eng.rightWallX = 1920 - 128 - 10;
    return eng;
  });

  const validStates = new Set(Object.values(ShimejiState));

  // Run 1,000 ticks per engine (total 6,000 ticks)
  for (let tick = 0; tick < 1000; tick++) {
    for (let i = 0; i < engines.length; i++) {
      const eng = engines[i];

      // Inject periodic boundary condition transitions
      if (tick === 50) {
        eng.x = 0;
        eng.y = 500;
        eng.setState(ShimejiState.CLIMBING_WALL);
      } else if (tick === 120) {
        eng.wallJumpOff();
      } else if (tick === 300) {
        eng.x = eng.rightWallX;
        eng.y = 0;
        eng.setState(ShimejiState.CEILING_CRAWL);
      } else if (tick === 400) {
        eng.ceilingDrop();
      }

      eng.tick();

      // Assert complete numerical integrity
      assert.strictEqual(Number.isFinite(eng.x), true, `Tick ${tick}: eng[${i}] x must be finite, got ${eng.x}`);
      assert.strictEqual(Number.isFinite(eng.y), true, `Tick ${tick}: eng[${i}] y must be finite, got ${eng.y}`);
      assert.strictEqual(Number.isFinite(eng.vx), true, `Tick ${tick}: eng[${i}] vx must be finite, got ${eng.vx}`);
      assert.strictEqual(Number.isFinite(eng.vy), true, `Tick ${tick}: eng[${i}] vy must be finite, got ${eng.vy}`);
      assert.ok(validStates.has(eng.state), `Tick ${tick}: eng[${i}] state must be valid ShimejiState, got ${eng.state}`);
      assert.ok(eng.currentFallbackGif && typeof eng.currentFallbackGif === 'string', `Tick ${tick}: fallback GIF must be string`);
    }
  }
});

// -------------------------------------------------------------
// SECTION 3: Harry & Draco Partner Mutual Orientation
// -------------------------------------------------------------
console.log('\n--- Section 3: Harry & Draco Partner Mutual Orientation & Synchronization ---');

function createTestHarness() {
  let dispatched = [];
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
      show: (msg) => { dispatched.push(msg); },
      hide: () => {},
      updatePosition: () => {}
    },
    dispatchDialogue: (line, isAuto, meta) => {
      dispatched.push({ line, meta });
    },
    notifyDashboard: () => {}
  };
  const manager = new MultiCompanionManager(app);
  return {
    app,
    manager,
    getDispatched: () => dispatched,
    clear: () => { dispatched = []; },
    destroy: () => {
      if (manager.proximityInterval) clearInterval(manager.proximityInterval);
      manager.destroy();
    }
  };
}

runTest('Harry left of Draco (x=200 vs x=800) expelliarmus -> Harry faces right (true), Draco faces left (false)', () => {
  const harness = createTestHarness();
  try {
    const draco = harness.manager.deployCompanion('draco_shimeji', { x: 800, y: 800, dropFromTop: false });
    const harry = harness.manager.deployCompanion('harry_shimeji', { x: 200, y: 800, dropFromTop: false });

    // Harry casts expelliarmus
    harness.manager.handleCompanionAction(harry, 'expelliarmus');

    // Harry (x=200) facing Draco (x=800) -> must face right (true)
    assert.strictEqual(harry.physics.isFacingRight, true, 'Harry must face right when Draco is to his right');
    assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');

    // Draco (x=800) facing Harry (x=200) -> must face left (false)
    assert.strictEqual(draco.physics.isFacingRight, false, 'Draco must face left when Harry is to his left');
    assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');
  } finally {
    harness.destroy();
  }
});

runTest('Harry right of Draco (x=900 vs x=300) serpensortia -> Draco faces right (true), Harry faces left (false)', () => {
  const harness = createTestHarness();
  try {
    const draco = harness.manager.deployCompanion('draco_shimeji', { x: 300, y: 800, dropFromTop: false });
    const harry = harness.manager.deployCompanion('harry_shimeji', { x: 900, y: 800, dropFromTop: false });

    // Draco casts serpensortia
    harness.manager.handleCompanionAction(draco, 'serpensortia');

    // Draco (x=300) facing Harry (x=900) -> must face right (true)
    assert.strictEqual(draco.physics.isFacingRight, true, 'Draco must face right when Harry is to his right');
    assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');

    // Harry (x=900) facing Draco (x=300) -> must face left (false)
    assert.strictEqual(harry.physics.isFacingRight, false, 'Harry must face left when Draco is to his left');
    assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');
  } finally {
    harness.destroy();
  }
});

runTest('Reversed spatial orientation: Harry right (x=1100), Draco left (x=400) casting expelliarmus', () => {
  const harness = createTestHarness();
  try {
    const draco = harness.manager.deployCompanion('draco_shimeji', { x: 400, y: 800, dropFromTop: false });
    const harry = harness.manager.deployCompanion('harry_shimeji', { x: 1100, y: 800, dropFromTop: false });

    // Harry casts expelliarmus from right side
    harness.manager.handleCompanionAction(harry, 'expelliarmus');

    // Harry (x=1100) facing Draco (x=400) -> must face left (false)
    assert.strictEqual(harry.physics.isFacingRight, false, 'Harry must face left when Draco is to his left');
    assert.strictEqual(draco.physics.isFacingRight, true, 'Draco must face right when Harry is to his right');
  } finally {
    harness.destroy();
  }
});

runTest('Reversed spatial orientation: Draco right (x=1200), Harry left (x=350) casting serpensortia', () => {
  const harness = createTestHarness();
  try {
    const draco = harness.manager.deployCompanion('draco_shimeji', { x: 1200, y: 800, dropFromTop: false });
    const harry = harness.manager.deployCompanion('harry_shimeji', { x: 350, y: 800, dropFromTop: false });

    // Draco casts serpensortia from right side
    harness.manager.handleCompanionAction(draco, 'serpensortia');

    // Draco (x=1200) facing Harry (x=350) -> must face left (false)
    assert.strictEqual(draco.physics.isFacingRight, false, 'Draco must face left when Harry is to his left');
    assert.strictEqual(harry.physics.isFacingRight, true, 'Harry must face right when Draco is to his right');
  } finally {
    harness.destroy();
  }
});

runTest('All 7 duel pairs maintain mutual orientation in both left/right configurations', () => {
  const harness = createTestHarness();
  try {
    const draco = harness.manager.deployCompanion('draco_shimeji', { x: 250, y: 800, dropFromTop: false });
    const harry = harness.manager.deployCompanion('harry_shimeji', { x: 750, y: 800, dropFromTop: false });

    const duelPairs = [
      ['expelliarmus', 'serpensortia'],
      ['firebolt_flight', 'broom_flight'],
      ['hedwig_post', 'origami_crane'],
      ['treacle_tart', 'green_apple'],
      ['golden_snitch', 'malfoy_badge'],
      ['expecto_patronum', 'potions_brew'],
      ['marauders_map', 'pout_sneer']
    ];

    for (const [hAct, dAct] of duelPairs) {
      // Configuration 1: Draco at left (x=250), Harry at right (x=750)
      draco.physics.x = 250;
      harry.physics.x = 750;
      harness.manager.handleCompanionAction(harry, hAct);
      assert.strictEqual(harry.physics.isFacingRight, false);
      assert.strictEqual(draco.physics.isFacingRight, true);
      assert.strictEqual(harry.physics.currentFallbackGif, `${hAct}.gif`);
      assert.strictEqual(draco.physics.currentFallbackGif, `${dAct}.gif`);

      // Configuration 2: Harry at left (x=250), Draco at right (x=750)
      harry.physics.x = 250;
      draco.physics.x = 750;
      harness.manager.handleCompanionAction(draco, dAct);
      assert.strictEqual(draco.physics.isFacingRight, false);
      assert.strictEqual(harry.physics.isFacingRight, true);
      assert.strictEqual(draco.physics.currentFallbackGif, `${dAct}.gif`);
      assert.strictEqual(harry.physics.currentFallbackGif, `${hAct}.gif`);
    }
  } finally {
    harness.destroy();
  }
});

runTest('Midpoint convergence: all 8 couple stages converge both companions to Math.round((c1.x + c2.x) / 2) at floorY', () => {
  const harness = createTestHarness();
  try {
    const draco = harness.manager.deployCompanion('draco_shimeji', { x: 180, y: 300, dropFromTop: false });
    const harry = harness.manager.deployCompanion('harry_shimeji', { x: 820, y: 450, dropFromTop: false });

    const coupleStages = [
      'couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball',
      'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'
    ];

    for (let i = 0; i < coupleStages.length; i++) {
      const stage = coupleStages[i];

      // Test varying coordinates including odd midpoints
      const x1 = 150 + i * 25;
      const x2 = 750 + i * 13;
      const expectedMidX = Math.round((x1 + x2) / 2);

      draco.physics.x = x1;
      draco.physics.y = 200; // airborne initially
      harry.physics.x = x2;
      harry.physics.y = 350; // airborne initially

      // Trigger couple stage on Harry
      harness.manager.handleCompanionAction(harry, stage);

      // Verify midpoint convergence
      assert.strictEqual(harry.physics.x, expectedMidX, `Harry x must equal midpoint ${expectedMidX}, got ${harry.physics.x}`);
      assert.strictEqual(draco.physics.x, expectedMidX, `Draco x must equal midpoint ${expectedMidX}, got ${draco.physics.x}`);

      // Verify ground resting at floorY
      assert.strictEqual(harry.physics.y, harry.physics.floorY, `Harry y must be at floorY (${harry.physics.floorY}), got ${harry.physics.y}`);
      assert.strictEqual(draco.physics.y, draco.physics.floorY, `Draco y must be at floorY (${draco.physics.floorY}), got ${draco.physics.y}`);
      assert.strictEqual(harry.physics.vy, 0, 'Harry vertical velocity must be zero');
      assert.strictEqual(draco.physics.vy, 0, 'Draco vertical velocity must be zero');

      // Verify animation GIF synchronization
      assert.strictEqual(harry.physics.currentFallbackGif, `${stage}.gif`);
      assert.strictEqual(draco.physics.currentFallbackGif, `${stage}.gif`);

      // Verify secondary avatar suppression (secondary is draco when triggered on harry)
      assert.strictEqual(draco._hiddenForCoupleVignette, true, 'Secondary companion must have _hiddenForCoupleVignette = true');
      assert.strictEqual(draco.mascotEl.style.opacity, '0', 'Secondary mascotEl style opacity must be 0');
      assert.strictEqual(harry._hiddenForCoupleVignette, false, 'Primary companion must have _hiddenForCoupleVignette = false');
      assert.strictEqual(harry.mascotEl.style.opacity, '', 'Primary mascotEl style opacity must be empty string');
    }
  } finally {
    harness.destroy();
  }
});

console.log('\n===============================================================');
console.log(`   CHALLENGER M2-2: ALL ${passedTests}/${totalTests} TESTS PASSED [100% OK]`);
console.log('===============================================================\n');

process.exit(0);
