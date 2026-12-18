/**
 * Verification test suite for:
 * - Default 100% shell scale (scale: 0.50) across Desktop & v2 settings
 * - OSS physical asset directory resolution (starlight_witch, cyber_ta, mentor_ta)
 * - Comprehensive Labs Behavior & Animation QA kinematics (all surfaces & hold mode)
 * - LabsComponent QA Test Bench rendering, action triggering, and strict zero-borders CSS
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

if (typeof window === 'undefined') {
  global.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

const data = require('../renderer/js/data.js');
const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
const { LabsComponent } = require('../renderer/js/components/labs.js');
const { StageComponent } = require('../renderer/js/components/stage.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  [OK] ${name}`);
}

console.log('=== GhostShell Labs Behavior QA & Default Parity Suite ===');

test('Default scale is 0.50 (100% / 60px) in Desktop and v2 settings', () => {
  const mainSrc = fs.readFileSync(path.join(__dirname, '../../apps/desktop/main.js'), 'utf-8');
  assert.ok(/scale\s*:\s*0\.50/.test(mainSrc), 'apps/desktop/main.js DEFAULT_SETTINGS.scale must be 0.50 (100%)');

  const v2SettingsSrc = fs.readFileSync(
    path.join(__dirname, '..', '..', 'apps', 'desktop', 'alternate', 'renderer', 'js', 'views', 'settings_cascade.js'),
    'utf-8'
  );
  assert.ok(/primaryScaleRatio\s*:\s*0\.50?/.test(v2SettingsSrc), 'v2 settings_cascade.js uiState.primaryScaleRatio must be 0.50 (100%)');
  assert.ok(/primaryScalePct\s*:\s*50/.test(v2SettingsSrc), 'v2 settings_cascade.js uiState.primaryScalePct must be 50 (100%)');
});

test('OSS character alias resolution resolves physical asset folders and preview/rest sprites cleanly', () => {
  assert.strictEqual(data.resolvePhysicalCharDir('antigravity_witch_24fps'), 'starlight_witch');
  assert.strictEqual(data.resolvePhysicalCharDir('antigravity_ta_24fps'), 'cyber_ta');
  assert.strictEqual(data.resolvePhysicalCharDir('hot_ta'), 'mentor_ta');
  assert.strictEqual(data.resolvePhysicalCharDir('starlight_witch'), 'starlight_witch');
  assert.strictEqual(data.resolvePhysicalCharDir('ghostshell'), 'ghostshell');

  const witchShell = data.findCompanion('antigravity_witch_24fps_shimeji') || { id: 'antigravity_witch_24fps_shimeji', assetDir: 'antigravity_witch_24fps' };
  const climbAvatar = StageComponent.prototype._getAvatarForState(witchShell, 'climb_left_wall');
  assert.ok(climbAvatar.includes('starlight_witch/'), `Expected physical dir path starlight_witch/, got: ${climbAvatar}`);
  assert.ok(climbAvatar.includes('climb'), `Expected climb sprite for climb_left_wall, got: ${climbAvatar}`);
});

test('ShimejiPhysicsEngine covers all directional floor/wall/ceiling/jump/float/land QA behaviors cleanly', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 440,
    height: 220,
    size: 76,
    scale: 0.65,
    floorY: 144,
    ceilingY: 0,
    leftWallX: 0,
    rightWallX: 364,
    hasGravity: true,
    cadenceMode: 'Active',
    characterDir: 'ghostshell'
  });

  engine.setQaHoldMode(true);

  engine.triggerAction('walk_left', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.WALK);
  assert.strictEqual(engine.isFacingRight, false);
  const walkLeftX0 = engine.x;
  for (let i = 0; i < 10; i++) engine.tick(1 / 24);
  assert.ok(engine.x < walkLeftX0, 'walk_left must advance leftward across ticks');
  assert.strictEqual(engine.state, ShimejiState.WALK, 'walk_left stays active in qaHoldMode');

  engine.triggerAction('walk_right', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.WALK);
  assert.strictEqual(engine.isFacingRight, true);
  const walkRightX0 = engine.x;
  engine.tick(1 / 24);
  assert.ok(engine.x > walkRightX0, 'walk_right must advance rightward across ticks');

  engine.triggerAction('move_left', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.RUN);
  assert.strictEqual(engine.isFacingRight, false);
  const runLeftX0 = engine.x;
  engine.tick(1 / 24);
  assert.ok(engine.x < runLeftX0, 'move_left must sprint leftward');

  engine.triggerAction('move_right', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.RUN);
  assert.strictEqual(engine.isFacingRight, true);
  const runRightX0 = engine.x;
  engine.tick(1 / 24);
  assert.ok(engine.x > runRightX0, 'move_right must sprint rightward');

  engine.triggerAction('dash_left', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.RUN);
  assert.strictEqual(engine.currentFallbackGif, 'dash.gif');
  assert.ok(engine.vx < 0, 'dash_left sets negative vx');

  engine.triggerAction('crawl_floor_left', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.FLOOR_CRAWL);
  const crawlLeftX0 = engine.x;
  for (let i = 0; i < 12; i++) engine.tick(1 / 24);
  assert.ok(engine.x < crawlLeftX0, 'crawl_floor_left must advance leftward');
  assert.strictEqual(engine.state, ShimejiState.FLOOR_CRAWL, 'FLOOR_CRAWL remains stable on floor');

  engine.triggerAction('crawl_floor_right', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.FLOOR_CRAWL);
  assert.strictEqual(engine.isFacingRight, true);
  const crawlRightX0 = engine.x;
  engine.tick(1 / 24);
  assert.ok(engine.x > crawlRightX0, 'crawl_floor_right must advance rightward');

  engine.triggerAction('climb_left_wall', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.x, engine.leftWallX);
  assert.strictEqual(engine.isFacingRight, false);
  const climbStartY = engine.y;
  for (let i = 0; i < 6; i++) engine.tick(1 / 24);
  assert.ok(engine.y < climbStartY, 'climb_left_wall must ascend up left wall');

  engine.triggerAction('climb_right_wall', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.x, engine.rightWallX);
  assert.strictEqual(engine.isFacingRight, true);

  engine.triggerAction('grab_left_wall', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  const grabY0 = engine.y;
  engine.tick(1 / 24);
  assert.strictEqual(engine.y, grabY0, 'grab_left_wall holds stationary y on left wall');

  engine.triggerAction('wall_jump_left', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.ok(engine.vx > 0 && engine.vy < 0, 'wall_jump_left launches right & upward');

  engine.triggerAction('wall_jump_right', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.ok(engine.vx < 0 && engine.vy < 0, 'wall_jump_right launches left & upward');

  engine.triggerAction('ceiling_crawl_left', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL);
  assert.strictEqual(engine.y, engine.ceilingY);
  const ceilLeftX0 = engine.x;
  engine.tick(1 / 24);
  assert.ok(engine.x < ceilLeftX0, 'ceiling_crawl_left must move left along ceiling');

  engine.triggerAction('ceiling_crawl_right', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL);
  assert.strictEqual(engine.y, engine.ceilingY);
  const ceilRightX0 = engine.x;
  engine.tick(1 / 24);
  assert.ok(engine.x > ceilRightX0, 'ceiling_crawl_right must move right along ceiling');

  engine.triggerAction('hang_ceiling', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL);
  const hangX0 = engine.x;
  engine.tick(1 / 24);
  assert.strictEqual(engine.x, hangX0, 'hang_ceiling holds stationary x on ceiling');

  engine.triggerAction('ceiling_drop', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.ok(engine.vy > 0);

  engine.triggerAction('jump', { qaHold: true, resetArena: true });
  const normJumpVy = engine.vy;
  engine.triggerAction('jump_very_high', { qaHold: true, resetArena: true });
  const highJumpVy = engine.vy;
  assert.ok(highJumpVy < normJumpVy, `jump_very_high vy (${highJumpVy}) must be stronger than normal jump vy (${normJumpVy})`);
});

test('float_down descends smoothly all the way down to floor without premature mid-air abort', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 440,
    height: 400,
    size: 76,
    scale: 0.65,
    floorY: 324,
    ceilingY: 0,
    leftWallX: 0,
    rightWallX: 364,
    hasGravity: true,
    cadenceMode: 'Active',
    characterDir: 'starlight_witch'
  });

  engine.setQaHoldMode(true);
  engine.triggerAction('float_down', { qaHold: true, resetArena: true });
  assert.strictEqual(engine.state, ShimejiState.BALLOON, 'float_down must enter BALLOON float state');

  let passedLowZoneFloating = false;
  for (let i = 0; i < 240; i++) {
    engine.tick(1 / 24);
    if (engine.y > engine.floorY - 120 && engine.y < engine.floorY - 10) {
      assert.strictEqual(engine.state, ShimejiState.BALLOON, 'float_down must NOT premature-deflate above floorY');
      passedLowZoneFloating = true;
    }
    if (engine.y >= engine.floorY) break;
  }
  assert.ok(passedLowZoneFloating, 'float_down must stay in BALLOON through lower 120px down to floor');
});

test('land holds during qaHoldMode and expires to IDLE when qaHoldMode is off', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 440,
    height: 220,
    size: 76,
    scale: 0.65,
    floorY: 144,
    characterDir: 'starlight_witch'
  });

  engine.setQaHoldMode(true);
  engine.triggerAction('land', { qaHold: true, resetArena: true });
  let landTicksHeld = 0;
  for (let i = 0; i < 22; i++) {
    engine.tick(1 / 24);
    if (engine.state === ShimejiState.LAND) landTicksHeld += 1;
  }
  assert.ok(landTicksHeld >= 12, `qaHoldMode must hold LAND on floor across frames (held ${landTicksHeld} ticks)`);

  engine.setQaHoldMode(false);
  engine.triggerAction('land', { qaHold: false, resetArena: true });
  for (let i = 0; i < 30; i++) engine.tick(1 / 24);
  assert.strictEqual(engine.state, ShimejiState.IDLE, 'Non-QA LAND returns cleanly to IDLE after impact');
});

test('LabsComponent QA Bench renders all requested tests, forwards IPC with qaHold, and CSS obeys zero-border rule', () => {
  const container = { innerHTML: '', scrollTop: 0, querySelector: () => null, querySelectorAll: () => [] };
  const origDoc = global.document;
  global.document = { getElementById: () => null };

  const dispatched = [];
  window.ghostShellApi = {
    triggerAction: (shellId, action, options) => dispatched.push({ shellId, action, options })
  };

  const mockApp = {
    getCurrentShell: () => ({ id: 'antigravity_witch_24fps_shimeji', name: 'Starlight Witch', shortName: 'Starlight Witch', assetDir: 'starlight_witch' })
  };

  const labs = new LabsComponent(mockApp);
  labs.container = container;
  labs.render();

  assert.strictEqual(labs.activeQaBehavior, 'Stand');
  assert.strictEqual(labs.activeQaGroup, 'poses');
  assert.strictEqual(labs._findQaBehaviorDef().label, 'Idle');
  assert.strictEqual(labs.qaEngine.state, ShimejiState.IDLE);
  assert.strictEqual(labs.qaEngine.vx, 0);
  assert.strictEqual(labs.qaEngine.x, (labs.qaEngine.leftWallX + labs.qaEngine.rightWallX) / 2);
  assert.deepStrictEqual(dispatched, [], 'opening Labs leaves the deployed shell alone');
  assert.ok(container.innerHTML.includes('id="labsQaBenchCard"'), 'Labs must render QA Bench card');
  assert.ok(container.innerHTML.includes('id="labsQaArena"'), 'Labs must render bounded live physics arena');
  assert.ok(container.innerHTML.includes('id="labsQaBaseSpriteImg"'), 'Labs must render raw Base Animation comparison image');
  ['Walk Left', 'Walk Right', 'Move Left', 'Move Right', 'Crawl Floor Left', 'Climb Left Wall', 'Climb Right Wall', 'On Ceiling Left', 'Jump Very High', 'Float All the Way Down', 'Land'].forEach(label => {
    assert.ok(container.innerHTML.includes(label), `Labs QA Bench must contain button: ${label}`);
  });

  const res = labs.runQaBehavior('climb_left_wall');
  assert.strictEqual(res.behavior, 'climb_left_wall');
  assert.strictEqual(res.engineState, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(dispatched.length, 1);
  assert.strictEqual(dispatched[0].action, 'climb_left_wall');
  assert.deepStrictEqual(dispatched[0].options, { qaHold: true });

  labs.destroy();
  delete window.ghostShellApi;
  if (origDoc === undefined) delete global.document;
  else global.document = origDoc;

  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');
  const badBorderMatches = [...styleCss.matchAll(/^\s*border\s*:([^;]+);/gm)]
    .filter((m) => {
      const val = m[1].replace(/!important/gi, '').trim().toLowerCase();
      return !['none', '0', '0px', 'inherit', 'initial', 'unset'].includes(val);
    });
  assert.strictEqual(badBorderMatches.length, 0, `CSS zero-border violation found: ${badBorderMatches.map(m => m[0].trim()).join(' | ')}`);
});

console.log(`ALL ${passed} LABS QA & PARITY TESTS PASSED!`);
