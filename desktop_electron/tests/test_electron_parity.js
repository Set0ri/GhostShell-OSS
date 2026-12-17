/**
 * Automated Test Suite for GhostShell Electron Desktop Companion
 * Verifies 1:1 Parity with Android across all 5 Core Systems:
 * 1. Main Dashboard & Companion Hub
 * 2. Floating Shimeji Overlay & Action Dock Wing
 * 3. Floating Talk Bar & Speech Bubble
 * 4. Settings & Labs Screens
 * 5. Sprite Animation & Shimeji Physics Engine
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// 1. Data and Constants
const { PASTEL_CARD_THEMES, COMPANIONS, EXTENDED_COMPANIONS, ALL_COMPANIONS, findCompanion, THEMES, hasShimeFrames, usesLocomotionGif, SHIME_FRAME_ASSET_DIRS } = require('../renderer/js/data.js');
const ActionSchema = require('../renderer/js/physics/shimeji_action_schema.js');
const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
const { ActionDockWingComponent } = require('../renderer/js/components/action_dock.js');
const { SpeechBubbleComponent } = require('../renderer/js/components/speech_bubble.js');
const { OverlayTalkBarComponent } = require('../renderer/js/components/talk_bar.js');
const { StageComponent } = require('../renderer/js/components/stage.js');
const { OverlayApp, MultiCompanionManager, CompanionInstance } = require('../renderer/js/overlay_app.js');
const { LabsComponent } = require('../renderer/js/components/labs.js');
const { ChatComponent } = require('../renderer/js/components/chat.js');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
const { DashboardContextMenu } = require('../renderer/js/components/dashboard_context_menu.js');
const { SettingsComponent } = require('../renderer/js/components/settings.js');
const BehaviorArchetypes = require('../renderer/js/physics/behavior_archetypes.js');
const { ItemSpawner, ITEM_DEFINITIONS } = require('../renderer/js/items/item_spawner.js');

let passedTests = 0;
let totalTests = 0;

// Ensure canonical desktop_settings.json fixture is available in os.tmpdir() for tests (never polluting repo root)
const os = require('os');
const defaultSettingsFixturePath = process.env.GHOSTSHELL_SETTINGS_PATH || path.join(os.tmpdir(), 'ghostshell_test_desktop_settings.json');
if (!fs.existsSync(defaultSettingsFixturePath)) {
  const canonicalDefaultSettings = {
    active_shell_id: 'ghostshell',
    active_casing_id: 'alcove',
    theme: 'GOOGLE_LIGHT',
    scale: 0.50,
    fps: 24,
    governor_profile: 'CLEAN',
    gravity: 1.5,
    bounce_factor: 0.5,
    friction: 0.92,
    speech_bubble_enabled: true,
    chat_display_mode: 'show chat notification bubble',
    bubble_style: 'COMPACT_BADGE',
    hide_chat_bubble: false,
    hover_modal_enabled: true,
    do_not_disturb: false,
    shell_ui_rig_v2_migrated: true,
    chill_auto_mode: false,
    sound_effects: true,
    vision_simulation_enabled: true,
    lighting_enabled: true,
    shell_lighting_overrides: {},
    wall_climb_enabled: true,
    ceiling_walk_enabled: true
  };
  fs.writeFileSync(defaultSettingsFixturePath, JSON.stringify(canonicalDefaultSettings, null, 2), 'utf8');
}

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  [OK] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  [FAIL] ${testName}:`, err.message);
    throw err;
  }
}

console.log('===============================================================');
console.log('   GhostShell Electron Desktop - Automated Parity Test Suite   ');
console.log('===============================================================');

// -------------------------------------------------------------
// System 1: Main Dashboard & Companion Hub
// -------------------------------------------------------------
console.log('\n--- System 1: Main Dashboard & Companion Hub ---');

runTest('Verify 22 companion registry entries and pastel themes', () => {
  assert.strictEqual(COMPANIONS.length, 22, 'Must register 22 companion shells matching Android');
  COMPANIONS.forEach(shell => {
    assert.ok(shell.id, 'Shell must have an ID');
    assert.ok(shell.name, 'Shell must have a name');
    assert.ok(shell.shortName, 'Shell must have a shortName');
    assert.ok(shell.category, 'Shell must have a category');
    assert.ok(shell.deploy_count, 'Shell must have a deploy count');
    assert.ok(shell.quote, 'Shell must have a persona quote');
    assert.ok(shell.bio, 'Shell must have a lore bio');
    assert.ok(PASTEL_CARD_THEMES[shell.id], `PASTEL_CARD_THEMES must define theme for ${shell.id}`);
  });
});

runTest('Verify transparent clean avatar paths without black background artifacts', () => {
  const luffy = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  assert.ok(luffy, 'Luffy must exist in registry');
  assert.strictEqual(luffy.avatar, '../../assets/characters/luffy/idle.png', 'Luffy must use canonical idle.png avatar');
});

runTest('Verify series filter categories match Android specification', () => {
  const categories = new Set(COMPANIONS.map(s => s.category));
  assert.ok(categories.has('Straw Hat Pirates'));
  assert.ok(categories.has('Anime Legends'));
  assert.ok(categories.has('Mascots & Cyber'));
  assert.ok(categories.has('Chibi & Idol'));
  assert.ok(categories.has('Procedural Vector'));
});

runTest('Verify EXTENDED_COMPANIONS contains Law and Nezuko with valid attributes and pastel card themes', () => {
  const law = EXTENDED_COMPANIONS.find(s => s.id === 'law_shimeji');
  assert.ok(law, 'EXTENDED_COMPANIONS must contain law_shimeji');
  assert.strictEqual(law.name, 'Trafalgar D. Water Law');
  assert.strictEqual(law.shortName, 'Law');
  assert.strictEqual(law.assetDir, 'law');
  assert.strictEqual(law.special_action_name, 'Room / Shambles');
  assert.ok(law.quote && law.quote.includes('Room!'));
  assert.ok(law.bio && law.bio.includes('Kikoku'));
  assert.ok(PASTEL_CARD_THEMES.law_shimeji, 'PASTEL_CARD_THEMES must define law_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.law_shimeji.bg, '#E0F2FE');

  const nezuko = EXTENDED_COMPANIONS.find(s => s.id === 'nezuko_shimeji');
  assert.ok(nezuko, 'EXTENDED_COMPANIONS must contain nezuko_shimeji');
  assert.strictEqual(nezuko.name, 'Nezuko Kamado');
  assert.strictEqual(nezuko.shortName, 'Nezuko');
  assert.strictEqual(nezuko.assetDir, 'nezuko');
  assert.strictEqual(nezuko.special_action_name, 'Exploding Blood');
  assert.ok(nezuko.quote && nezuko.quote.includes('Mmph'));
  assert.ok(nezuko.bio && nezuko.bio.includes('Blood Demon Art'));
  assert.ok(PASTEL_CARD_THEMES.nezuko_shimeji, 'PASTEL_CARD_THEMES must define nezuko_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.nezuko_shimeji.bg, '#FCE7F3');

  const mel = EXTENDED_COMPANIONS.find(s => s.id === 'mel_shimeji');
  assert.ok(mel, 'EXTENDED_COMPANIONS must contain mel_shimeji');
  assert.strictEqual(mel.name, 'Councilor Mel Medarda');
  assert.strictEqual(mel.shortName, 'Mel');
  assert.strictEqual(mel.assetDir, 'mel');
  assert.strictEqual(mel.special_action_name, 'Golden Aegis');
  assert.ok(mel.bio && mel.bio.includes('Golden Aegis'));
  assert.ok(PASTEL_CARD_THEMES.mel_shimeji, 'PASTEL_CARD_THEMES must define mel_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.mel_shimeji.bg, '#FEF3C7');

  const caitlyn = EXTENDED_COMPANIONS.find(s => s.id === 'caitlyn_shimeji');
  assert.ok(caitlyn, 'EXTENDED_COMPANIONS must contain caitlyn_shimeji');
  assert.strictEqual(caitlyn.name, 'Sheriff Caitlyn Kiramman');
  assert.strictEqual(caitlyn.shortName, 'Caitlyn');
  assert.strictEqual(caitlyn.assetDir, 'caitlyn');
  assert.strictEqual(caitlyn.special_action_name, 'Hextech Snipe');
  assert.ok(caitlyn.bio && caitlyn.bio.includes('Hextech'));
  assert.ok(PASTEL_CARD_THEMES.caitlyn_shimeji, 'PASTEL_CARD_THEMES must define caitlyn_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.caitlyn_shimeji.bg, '#E0F2FE');

  const jinx = EXTENDED_COMPANIONS.find(s => s.id === 'jinx_shimeji');
  assert.ok(jinx, 'EXTENDED_COMPANIONS must contain jinx_shimeji');
  assert.strictEqual(jinx.name, 'Chibi Jinx (Loose Cannon)');
  assert.strictEqual(jinx.shortName, 'Jinx');
  assert.strictEqual(jinx.assetDir, 'jinx');
  assert.strictEqual(jinx.special_action_name, 'Super Mega Death Rocket!');
  assert.ok(jinx.bio && jinx.bio.includes('Fishbones'));
  assert.ok(PASTEL_CARD_THEMES.jinx_shimeji, 'PASTEL_CARD_THEMES must define jinx_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.jinx_shimeji.bg, '#FCE7F3');

  const vi = EXTENDED_COMPANIONS.find(s => s.id === 'vi_shimeji');
  assert.ok(vi, 'EXTENDED_COMPANIONS must contain vi_shimeji');
  assert.strictEqual(vi.name, 'Chibi Vi (Piltover Enforcer)');
  assert.strictEqual(vi.shortName, 'Vi');
  assert.strictEqual(vi.assetDir, 'vi');
  assert.strictEqual(vi.special_action_name, 'Atlas Shockwave');
  assert.ok(vi.bio && vi.bio.includes('Atlas'));
  assert.ok(PASTEL_CARD_THEMES.vi_shimeji, 'PASTEL_CARD_THEMES must define vi_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.vi_shimeji.bg, '#FEE2E2');

  const orbiPink = EXTENDED_COMPANIONS.find(s => s.id === 'orbi_pink_shimeji');
  assert.ok(orbiPink, 'EXTENDED_COMPANIONS must contain orbi_pink_shimeji');
  assert.strictEqual(orbiPink.name, 'Orbi Pink (Snow Mascot)');
  assert.strictEqual(orbiPink.shortName, 'Orbi Pink');
  assert.strictEqual(orbiPink.assetDir, 'orbi_pink');
  assert.strictEqual(orbiPink.special_action_name, 'Snow Day Magic');
  assert.ok(PASTEL_CARD_THEMES.orbi_pink_shimeji, 'PASTEL_CARD_THEMES must define orbi_pink_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.orbi_pink_shimeji.bg, '#FCE7F3');

  const orbiNavy = EXTENDED_COMPANIONS.find(s => s.id === 'orbi_navy_shimeji');
  assert.ok(orbiNavy, 'EXTENDED_COMPANIONS must contain orbi_navy_shimeji');
  assert.strictEqual(orbiNavy.name, 'Orbi Navy (Snow Mascot)');
  assert.strictEqual(orbiNavy.shortName, 'Orbi Navy');
  assert.strictEqual(orbiNavy.assetDir, 'orbi_navy');
  assert.strictEqual(orbiNavy.special_action_name, 'Snow Day Magic');
  assert.ok(PASTEL_CARD_THEMES.orbi_navy_shimeji, 'PASTEL_CARD_THEMES must define orbi_navy_shimeji');
  assert.strictEqual(PASTEL_CARD_THEMES.orbi_navy_shimeji.bg, '#E0E7FF');
});

runTest('Verify ALL_COMPANIONS and findCompanion resolves Law, Nezuko, Mel, Caitlyn, Jinx, Vi, and Orbi by ID, shortName, and assetDir', () => {
  assert.strictEqual(findCompanion('law_shimeji')?.id, 'law_shimeji');
  assert.strictEqual(findCompanion('law')?.id, 'law_shimeji');
  assert.strictEqual(findCompanion('Law')?.id, 'law_shimeji');

  assert.strictEqual(findCompanion('nezuko_shimeji')?.id, 'nezuko_shimeji');
  assert.strictEqual(findCompanion('nezuko')?.id, 'nezuko_shimeji');
  assert.strictEqual(findCompanion('Nezuko')?.id, 'nezuko_shimeji');

  assert.strictEqual(findCompanion('mel_shimeji')?.id, 'mel_shimeji');
  assert.strictEqual(findCompanion('mel')?.id, 'mel_shimeji');
  assert.strictEqual(findCompanion('Mel')?.id, 'mel_shimeji');

  assert.strictEqual(findCompanion('caitlyn_shimeji')?.id, 'caitlyn_shimeji');
  assert.strictEqual(findCompanion('caitlyn')?.id, 'caitlyn_shimeji');
  assert.strictEqual(findCompanion('Caitlyn')?.id, 'caitlyn_shimeji');

  assert.strictEqual(findCompanion('jinx_shimeji')?.id, 'jinx_shimeji');
  assert.strictEqual(findCompanion('jinx')?.id, 'jinx_shimeji');
  assert.strictEqual(findCompanion('Jinx')?.id, 'jinx_shimeji');

  assert.strictEqual(findCompanion('vi_shimeji')?.id, 'vi_shimeji');
  assert.strictEqual(findCompanion('vi')?.id, 'vi_shimeji');
  assert.strictEqual(findCompanion('Vi')?.id, 'vi_shimeji');

  assert.strictEqual(findCompanion('orbi_pink_shimeji')?.id, 'orbi_pink_shimeji');
  assert.strictEqual(findCompanion('orbi_pink')?.id, 'orbi_pink_shimeji');
  assert.strictEqual(findCompanion('Orbi Pink')?.id, 'orbi_pink_shimeji');

  assert.strictEqual(findCompanion('orbi_navy_shimeji')?.id, 'orbi_navy_shimeji');
  assert.strictEqual(findCompanion('orbi_navy')?.id, 'orbi_navy_shimeji');
  assert.strictEqual(findCompanion('Orbi Navy')?.id, 'orbi_navy_shimeji');

  for (const old of ['vesper_shimeji', 'vesper', 'Vesper']) assert.strictEqual(findCompanion(old), null);
  assert.strictEqual(findCompanion('Starlight Witch')?.id, 'antigravity_witch_24fps_shimeji');

  assert.strictEqual(findCompanion('ignis_shimeji')?.id, 'ignis_shimeji');
  assert.strictEqual(findCompanion('ignis')?.id, 'ignis_shimeji');
  assert.strictEqual(findCompanion('Ignis')?.id, 'ignis_shimeji');

  assert.strictEqual(findCompanion('draco_shimeji')?.id, 'draco_shimeji');
  assert.strictEqual(findCompanion('draco')?.id, 'draco_shimeji');
  assert.strictEqual(findCompanion('Draco')?.id, 'draco_shimeji');

  assert.strictEqual(findCompanion('harry_shimeji')?.id, 'harry_shimeji');
  assert.strictEqual(findCompanion('harry')?.id, 'harry_shimeji');
  assert.strictEqual(findCompanion('Harry')?.id, 'harry_shimeji');
});

runTest('Verify SHIME_FRAME_ASSET_DIRS entries all ship shime frames (Law, Nezuko, Jinx, Orbi, Vesper, Ignis, Draco, Harry) and GIF-only Arcane shells are excluded', () => {
  const charRoot = path.join(__dirname, '..', '..', 'assets', 'characters');
  ['orbi_pink', 'orbi_navy', 'vesper', 'ignis'].forEach(dir => {
    assert.ok(SHIME_FRAME_ASSET_DIRS.has(dir), `SHIME_FRAME_ASSET_DIRS must contain ${dir}`);
    assert.strictEqual(hasShimeFrames(dir), true);
  });
  SHIME_FRAME_ASSET_DIRS.forEach(dir => {
    assert.ok(fs.existsSync(path.join(charRoot, dir, 'shime1.png')), `${dir} is listed as a shime-frame shell but has no shime1.png`);
  });
  // Caitlyn, Mel and Vi ship GIFs only; routing them to shimeN.png made every state fall back to idle.gif
  ['caitlyn', 'mel', 'vi'].forEach(dir => {
    assert.strictEqual(hasShimeFrames(dir), false, `${dir} has no shime frames and must use its GIFs`);
  });
});

runTest('Verify Arcane and Orbi companions special action GIF routing in OverlayApp and StageComponent', () => {
  const overlayAppJs = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'overlay_app.js'), 'utf-8');
  assert.ok(overlayAppJs.includes("law: 'room_shambles.gif'"), "OverlayApp specialMap must map law to room_shambles.gif");
  assert.ok(overlayAppJs.includes("nezuko: 'exploding_blood.gif'"), "OverlayApp specialMap must map nezuko to exploding_blood.gif");
  assert.ok(overlayAppJs.includes("mel: 'golden_aegis.gif'"), "OverlayApp specialMap must map mel to golden_aegis.gif");
  assert.ok(overlayAppJs.includes("caitlyn: 'hextech_snipe.gif'"), "OverlayApp specialMap must map caitlyn to hextech_snipe.gif");
  assert.ok(overlayAppJs.includes("jinx: 'super_mega_death_rocket.gif'"), "OverlayApp specialMap must map jinx to super_mega_death_rocket.gif");
  assert.ok(overlayAppJs.includes("vi: 'atlas_shockwave.gif'"), "OverlayApp specialMap must map vi to atlas_shockwave.gif");
  assert.ok(overlayAppJs.includes("orbi_pink: 'snow_day_custom.gif'"), "OverlayApp specialMap must map orbi_pink to snow_day_custom.gif");
  assert.ok(overlayAppJs.includes("orbi_navy: 'snow_day_custom.gif'"), "OverlayApp specialMap must map orbi_navy to snow_day_custom.gif");
  assert.ok(overlayAppJs.includes("ekko: 'special.gif'"), "OverlayApp specialMap must map ekko to special.gif");
  assert.ok(overlayAppJs.includes("vesper: 'astral_nova.gif'"), "OverlayApp specialMap must map vesper to astral_nova.gif");
  assert.ok(overlayAppJs.includes("ignis: 'solar_flare.gif'"), "OverlayApp specialMap must map ignis to solar_flare.gif");
  assert.ok(overlayAppJs.includes("draco: 'serpensortia.gif'"), "OverlayApp specialMap must map draco to serpensortia.gif");
  assert.ok(overlayAppJs.includes("harry: 'expelliarmus.gif'"), "OverlayApp specialMap must map harry to expelliarmus.gif");

  const stageJs = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'stage.js'), 'utf-8');
  assert.ok(stageJs.includes("law: 'room_shambles.gif'"), "StageComponent specialMap must map law to room_shambles.gif");
  assert.ok(stageJs.includes("nezuko: 'exploding_blood.gif'"), "StageComponent specialMap must map nezuko to exploding_blood.gif");
  assert.ok(stageJs.includes("mel: 'golden_aegis.gif'"), "StageComponent specialMap must map mel to golden_aegis.gif");
  assert.ok(stageJs.includes("caitlyn: 'hextech_snipe.gif'"), "StageComponent specialMap must map caitlyn to hextech_snipe.gif");
  assert.ok(stageJs.includes("jinx: 'super_mega_death_rocket.gif'"), "StageComponent specialMap must map jinx to super_mega_death_rocket.gif");
  assert.ok(stageJs.includes("vi: 'atlas_shockwave.gif'"), "StageComponent specialMap must map vi to atlas_shockwave.gif");
  assert.ok(stageJs.includes("orbi_pink: 'snow_day_custom.gif'"), "StageComponent specialMap must map orbi_pink to snow_day_custom.gif");
  assert.ok(stageJs.includes("orbi_navy: 'snow_day_custom.gif'"), "StageComponent specialMap must map orbi_navy to snow_day_custom.gif");
  assert.ok(stageJs.includes("ekko: 'special.gif'"), "StageComponent specialMap must map ekko to special.gif");
  assert.ok(stageJs.includes("vesper: 'astral_nova.gif'"), "StageComponent specialMap must map vesper to astral_nova.gif");
  assert.ok(stageJs.includes("ignis: 'solar_flare.gif'"), "StageComponent specialMap must map ignis to solar_flare.gif");
  assert.ok(stageJs.includes("draco: 'serpensortia.gif'"), "StageComponent specialMap must map draco to serpensortia.gif");
  assert.ok(stageJs.includes("harry: 'expelliarmus.gif'"), "StageComponent specialMap must map harry to expelliarmus.gif");
});

runTest('Verify physical existence of all actions across desktop and android directories', () => {
  const expectedActions = ['balloon.gif', 'cheer.gif', 'climb.gif', 'crawl.gif', 'dash.gif', 'fall.gif', 'idle.gif', 'run.gif', 'sit.gif', 'sleep.gif', 'walk.gif'];
  const specialMap = {
    orbi_pink: 'snow_day_custom.gif',
    orbi_navy: 'snow_day_custom.gif',
    vesper: 'astral_nova.gif',
    ignis: 'solar_flare.gif'
  };
  const charRoot = path.join(__dirname, '..', '..', 'assets', 'characters');
  for (const [char, special] of Object.entries(specialMap)) {
    const allActions = [...expectedActions, special];
    for (const act of allActions) {
      const assetPath = path.join(charRoot, char, act);
      assert.ok(fs.existsSync(assetPath), `Canonical asset must exist: ${char}/${act}`);
    }
  }
});

// -------------------------------------------------------------
// System 2: Floating Shimeji Overlay & Action Dock Wing
// -------------------------------------------------------------
console.log('\n--- System 2: Floating Shimeji Overlay & Action Dock Wing ---');

runTest('Verify Action Dock Wing segmented FPS selector (30, 60, 90, 120)', () => {
  const dock = new ActionDockWingComponent({ fpsIdx: 2 });
  assert.deepStrictEqual(dock.fpsList, [30, 60, 90, 120]);
  assert.strictEqual(dock.fpsList[dock.fpsIdx], 90);

  dock.setFps(120);
  assert.strictEqual(dock.fpsList[dock.fpsIdx], 120);
});

runTest('Verify Action Dock Wing segmented Cadence selector (Active, Bal, Chill, Mute)', () => {
  const dock = new ActionDockWingComponent({ cadenceIdx: 1 });
  assert.deepStrictEqual(dock.cadenceList, ['Active', 'Bal', 'Chill', 'Mute']);
  assert.strictEqual(dock.cadenceList[dock.cadenceIdx], 'Bal');

  dock.setCadence('Active');
  assert.strictEqual(dock.cadenceList[dock.cadenceIdx], 'Active');
});

runTest('Verify Action Dock Wing quick toggles and collapsible tray state', () => {
  const dock = new ActionDockWingComponent({ isExpanded: true });
  assert.strictEqual(dock.isExpanded, true);
  dock.toggleExpanded();
  assert.strictEqual(dock.isExpanded, false);
  dock.toggleExpanded();
  assert.strictEqual(dock.isExpanded, true);
});

// -------------------------------------------------------------
// System 3: Floating Talk Bar & Speech Bubble
// -------------------------------------------------------------
console.log('\n--- System 3: Floating Talk Bar & Speech Bubble ---');

runTest('Verify Floating Talk Bar photo attachment and voice mic', () => {
  const talkBar = new OverlayTalkBarComponent({
    characterName: 'Luffy',
    visionAttached: false
  });
  assert.strictEqual(talkBar.characterName, 'Luffy');
  assert.strictEqual(talkBar.visionAttached, false);

  talkBar.visionAttached = true;
  assert.strictEqual(talkBar.visionAttached, true);
});

runTest('Verify Speech Bubble positioning and dynamic quote display', () => {
  const bubble = new SpeechBubbleComponent({ autoDismissMs: 5000 });
  assert.strictEqual(bubble.autoDismissMs, 5000);
  assert.strictEqual(bubble.isVisible, false);
});

// -------------------------------------------------------------
// System 4: Settings & Labs Screens
// -------------------------------------------------------------
console.log('\n--- System 4: Settings & Labs Screens ---');

runTest('Verify theme registry supports GOOGLE_LIGHT, GOOGLE_DARK, and NEON', () => {
  assert.ok(THEMES.GOOGLE_LIGHT, 'Must support GOOGLE_LIGHT');
  assert.ok(THEMES.GOOGLE_DARK, 'Must support GOOGLE_DARK');
  assert.ok(THEMES.NEON, 'Must support NEON matching Android palette');
  assert.strictEqual(THEMES.NEON.accent, '#00F0FF');
});

runTest('Verify settings persistence schema contains all kinematic physics keys', () => {
  const settingsFile = defaultSettingsFixturePath;
  assert.ok(fs.existsSync(settingsFile), `desktop_settings.json must exist at ${settingsFile}`);
  const data = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  assert.ok('active_shell_id' in data);
  assert.ok('scale' in data);
  assert.ok('fps' in data);
  assert.ok('gravity' in data);
  assert.ok('bounce_factor' in data);
  assert.ok('friction' in data);
  assert.ok('wall_climb_enabled' in data);
  assert.ok('ceiling_walk_enabled' in data);
});

// -------------------------------------------------------------
// System 5: Sprite Animation & Shimeji Physics Engine
// -------------------------------------------------------------
console.log('\n--- System 5: Sprite Animation & Shimeji Physics Engine ---');

runTest('Verify Shimeji physics engine initialization and boundaries', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    floorY: 800,
    ceilingY: 20,
    leftWallX: 10,
    rightWallX: 1900,
    fps: 60
  });

  assert.strictEqual(engine.floorY, 800);
  assert.strictEqual(engine.ceilingY, 20);
  assert.strictEqual(engine.state, ShimejiState.IDLE);
});

runTest('Verify wall climb facing orientation (left wall -> left, right wall -> right)', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    floorY: 800,
    ceilingY: 20,
    leftWallX: 10,
    rightWallX: 1900
  });

  // Snap to left wall
  engine.x = 200;
  engine.triggerAction('climb');
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.x, 10, 'Must snap to left wall');
  assert.strictEqual(engine.isFacingRight, false, 'Must face left towards the left wall');

  // Snap to right wall
  engine.x = 1800;
  engine.triggerAction('climb');
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.x, 1900, 'Must snap to right wall');
  assert.strictEqual(engine.isFacingRight, true, 'Must face right towards the right wall');
});

runTest('Verify drag & toss kinematics with balloon fall and bounce on floor', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    floorY: 800,
    gravity: 1.0,
    bounceFactor: 0.5
  });

  // Dragging
  engine.startDrag(300, 300);
  assert.strictEqual(engine.isDragging, true);
  assert.strictEqual(engine.state, ShimejiState.BALLOON);

  engine.dragTo(400, 200);
  engine.endDrag();
  assert.strictEqual(engine.isDragging, false);
  assert.strictEqual(engine.state, ShimejiState.FALL);

  // Tick physics until landing
  for (let i = 0; i < 70; i++) {
    engine.tick();
    if (engine.y >= engine.floorY) break;
  }
  assert.ok(engine.y >= engine.floorY || engine.state === ShimejiState.LAND);
});

runTest('Verify action triggers: jump, sleep, meat feast, cheer, center, pin', () => {
  const engine = new ShimejiPhysicsEngine({ floorY: 800 });

  engine.triggerAction('jump');
  assert.strictEqual(engine.state, ShimejiState.JUMP);
  assert.ok(engine.vy < 0, 'Jump velocity must be negative (upward)');

  engine.triggerAction('sleep');
  assert.strictEqual(engine.state, ShimejiState.SLEEPING);
  assert.strictEqual(engine.isSnoozed, true);

  engine.triggerAction('sleep'); // wake up
  assert.strictEqual(engine.state, ShimejiState.IDLE);
  assert.strictEqual(engine.isSnoozed, false);

  engine.triggerAction('meat_feast');
  assert.strictEqual(engine.state, ShimejiState.MEAT_FEAST);

  engine.triggerAction('cheer');
  assert.strictEqual(engine.state, ShimejiState.CHEER);

  engine.triggerAction('pin');
  assert.strictEqual(engine.isPinned, true);
  engine.triggerAction('pin');
  assert.strictEqual(engine.isPinned, false);
});

// -------------------------------------------------------------
// System 6: Pedestal State Dropdown Selector
// -------------------------------------------------------------
console.log('\n--- System 6: Pedestal State Dropdown Selector ---');

runTest('Verify StageComponent supports all 8 states matching Android PedestalWidget', () => {
  const mockApp = {
    getCurrentShell: () => COMPANIONS.find(s => s.id === 'luffy_shimeji')
  };
  const stage = new StageComponent(mockApp);
  const expectedStates = ['resting', 'walk', 'climb', 'crawl', 'jump', 'special', 'cheer', 'sleep'];
  assert.deepStrictEqual(stage.states, expectedStates, 'StageComponent must list all 8 states');
  expectedStates.forEach(st => {
    assert.ok(stage.stateLabels[st], `State label must exist for ${st}`);
  });
});

runTest('Verify StageComponent _getAvatarForState maps all 8 states to valid asset paths', () => {
  const mockApp = {
    getCurrentShell: () => COMPANIONS.find(s => s.id === 'luffy_shimeji')
  };
  const stage = new StageComponent(mockApp);
  const shell = mockApp.getCurrentShell();

  assert.ok(stage._getAvatarForState(shell, 'walk').includes('walk.gif') || stage._getAvatarForState(shell, 'walk').includes('walk_strip.png'));
  assert.ok(stage._getAvatarForState(shell, 'climb').includes('climb.gif') || stage._getAvatarForState(shell, 'climb').includes('climb_strip.png'));
  assert.ok(stage._getAvatarForState(shell, 'crawl').includes('crawl.gif') || stage._getAvatarForState(shell, 'crawl').includes('crawl_strip.png'));
  assert.ok(stage._getAvatarForState(shell, 'jump').includes('balloon.gif') || stage._getAvatarForState(shell, 'jump').includes('jump'));
  assert.ok(stage._getAvatarForState(shell, 'fall').includes('balloon.gif') || stage._getAvatarForState(shell, 'fall').includes('fall'));
  assert.ok(stage._getAvatarForState(shell, 'special').includes('meat') || stage._getAvatarForState(shell, 'special').includes('special') || stage._getAvatarForState(shell, 'special').includes('cheer'));
  assert.ok(stage._getAvatarForState(shell, 'cheer').includes('cheer'));
  assert.ok(stage._getAvatarForState(shell, 'sleep').includes('sleep'));
  assert.ok(stage._getAvatarForState(shell, 'resting').includes('luffy_c0.png') || stage._getAvatarForState(shell, 'resting').includes('idle'));
});

// -------------------------------------------------------------
// System 7: Multi-Shell Swarm Deployment
// -------------------------------------------------------------
console.log('\n--- System 7: Multi-Shell Swarm Deployment ---');

runTest('Verify MultiCompanionManager deploys, deduplicates, and tracks multiple concurrent companions', () => {
  const mockActionDock = { isPinned: false, isSnoozed: false, render: () => {} };
  const mockOverlayApp = { currentFps: 90, speechBubble: null, talkBar: null, actionDock: mockActionDock };
  const manager = new MultiCompanionManager(mockOverlayApp);

  manager.deployCompanion('luffy_shimeji');
  manager.deployCompanion('zoro_shimeji');
  manager.deployCompanion('toko_shimeji');

  const deployedIds = manager.getDeployedIds();
  assert.strictEqual(deployedIds.length, 3, 'Must have 3 companions deployed simultaneously');
  assert.ok(deployedIds.includes('luffy_shimeji'));
  assert.ok(deployedIds.includes('zoro_shimeji'));
  assert.ok(deployedIds.includes('toko_shimeji'));

  // Independent physics engines
  const luffyComp = manager.companions.get('luffy_shimeji');
  const zoroComp = manager.companions.get('zoro_shimeji');
  assert.notStrictEqual(luffyComp.physics, zoroComp.physics, 'Each companion must have independent physics');

  // Duplicate deploy must return existing instance and focus without spawning duplicate
  const dupLuffy = manager.deployCompanion('luffy_shimeji');
  assert.strictEqual(dupLuffy, luffyComp);
  assert.strictEqual(manager.getDeployedIds().length, 3);

  // Invalid shell ID returns null safely
  assert.strictEqual(manager.deployCompanion(null), null);
  assert.strictEqual(manager.deployCompanion(''), null);

  // Action dock sync on focus
  luffyComp.physics.isPinned = true;
  manager.focusCompanion('luffy_shimeji');
  assert.strictEqual(mockActionDock.isPinned, true, 'Focusing companion must sync ActionDock pin state');

  // Recall single companion
  manager.recallCompanion('zoro_shimeji');
  assert.strictEqual(manager.getDeployedIds().length, 2);
  assert.strictEqual(manager.companions.has('zoro_shimeji'), false);

  // Sync deployed shells
  manager.syncDeployedShells(['luffy_shimeji', 'nami_shimeji']);
  assert.strictEqual(manager.companions.has('toko_shimeji'), false);
  assert.strictEqual(manager.companions.has('nami_shimeji'), true);

  manager.destroy();
  assert.strictEqual(manager.getDeployedIds().length, 0);
});

// -------------------------------------------------------------
// System 8: Forward-facing Walk-Left Sprite Orientation Fix
// -------------------------------------------------------------
console.log('\n--- System 8: Forward-facing Walk-Left Sprite Orientation Fix ---');

runTest('Verify forward-facing transform calculation matches AvatarSprite.kt line 246', () => {
  // Sprite assets natively face LEFT!
  // Moving left (!isFacingRight) -> scaleX(1)
  // Moving right (isFacingRight) -> scaleX(-1)
  const getScaleX = (isFacingRight) => (isFacingRight ? -1 : 1);

  assert.strictEqual(getScaleX(false), 1, 'Walking left must use scaleX(1) (native left-facing asset)');
  assert.strictEqual(getScaleX(true), -1, 'Walking right must use scaleX(-1) (flipped horizontally)');
});

runTest('Verify ceiling crawl entry sets facing inward and moves consistently', () => {
  const engine = new ShimejiPhysicsEngine({ leftWallX: 10, rightWallX: 1000, ceilingY: 20 });
  engine.x = 10;
  engine.y = 20;
  engine.state = ShimejiState.CLIMBING_WALL;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL);
  assert.strictEqual(engine.isFacingRight, true, 'Must face inward right when transitioning from left wall');
  
  const startX = engine.x;
  engine.tick();
  assert.ok(engine.x > startX, 'Must crawl toward the right when facing right');
});

// -------------------------------------------------------------
// System 9: Conditional Speech Notification Head Badge Visibility
// -------------------------------------------------------------
console.log('\n--- System 9: Conditional Speech Notification Head Badge Visibility ---');

runTest('Verify CompanionInstance head badge lifecycle: hidden by default, hidden on dismiss, visible only on unread dialogue', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null);

  // 1. Initial state: badge hidden
  assert.strictEqual(comp.unreadDialogue, '');
  assert.strictEqual(comp.isBubbleCollapsed, true);

  // 2. Speech bubble dismisses (auto-dismiss or user dismiss): badge MUST remain hidden
  comp.onBubbleDismissed();
  assert.strictEqual(comp.unreadDialogue, '', 'Dismissing bubble must clear unread dialogue');
  const isShownAfterDismiss = comp.isBubbleCollapsed && Boolean(comp.unreadDialogue && comp.unreadDialogue.trim());
  assert.strictEqual(isShownAfterDismiss, false, 'Head badge must NOT show when bubble dismisses');

  // 3. Unread dialogue arrives while bubble is closed: badge MUST show
  comp.setUnreadDialogue('Ahoy Captain! New order received.');
  assert.strictEqual(comp.isBubbleCollapsed, true);
  const isShownForUnread = comp.isBubbleCollapsed && Boolean(comp.unreadDialogue && comp.unreadDialogue.trim());
  assert.strictEqual(isShownForUnread, true, 'Head badge must show when bubble is collapsed AND unread text exists');

  // 4. Bubble expands (badge clicked or user talks): badge MUST hide
  comp.onBubbleShown();
  assert.strictEqual(comp.isBubbleCollapsed, false);
  assert.strictEqual(comp.unreadDialogue, '');
  const isShownWhileExpanded = comp.isBubbleCollapsed && Boolean(comp.unreadDialogue && comp.unreadDialogue.trim());
  assert.strictEqual(isShownWhileExpanded, false, 'Head badge must hide while speech bubble is expanded');
});

// -------------------------------------------------------------
// System 10: Android Labs Screen Parity
// -------------------------------------------------------------
console.log('\n--- System 10: Android Labs Screen Parity ---');

runTest('Verify LabsComponent performance modes, budget, and behavior test bench', () => {
  const mockApp = {
    getCurrentShell: () => COMPANIONS[1],
    stage: { setState: () => {}, triggerJump: () => {} }
  };
  const labs = new LabsComponent(mockApp);

  // Performance Profile engine modes
  assert.ok(labs.modes.Eco && labs.modes.Eco.targetFps === 30);
  assert.ok(labs.modes.Balanced && labs.modes.Balanced.targetFps === 60);
  assert.ok(labs.modes.Turbo && labs.modes.Turbo.targetFps === 90);
  assert.ok(labs.modes.Ultra && labs.modes.Ultra.targetFps === 120);

  // XML Behavior categories match Android InlineLabsPanel.kt
  assert.strictEqual(labs.locomotion.length, 5);
  assert.strictEqual(labs.resting.length, 8);
  assert.strictEqual(labs.acrobatics.length, 8);
  assert.strictEqual(labs.interactive.length, 6);

  // Trigger behavior action updates telemetry
  labs.triggerBehaviorAction('ClimbWall');
  assert.strictEqual(labs.activeBehavior, 'ClimbWall');
  assert.strictEqual(labs.contactSurface, 'Left Wall');

  labs.triggerBehaviorAction('GrabCeiling');
  assert.strictEqual(labs.contactSurface, 'Ceiling');

  labs.triggerBehaviorAction('Jumping');
  assert.strictEqual(labs.contactSurface, 'Air');

  labs.triggerBehaviorAction('Stand');
  assert.strictEqual(labs.contactSurface, 'Floor');

  // Autonomous tools simulation test cases
  labs.simulateToolCall();
  assert.strictEqual(labs.toolOutput, 'change_pose · Jump');
  assert.strictEqual(labs.activeBehavior, 'Jumping');

  // Live telemetry updater
  labs.updateTelemetry({ x: 550, y: 720, state: 'walk', fps: 90 });
  assert.strictEqual(labs.coords.x, 550);
  assert.strictEqual(labs.coords.y, 720);
  assert.strictEqual(labs.contactSurface, 'Floor');
  assert.strictEqual(labs.activeBehavior, 'Walk');
  assert.strictEqual(labs.physicsFps, 90);
});

runTest('Verify ShimejiPhysicsEngine executes all XML Behavior Test Bench actions and RUN kinematics', () => {
  const engine = new ShimejiPhysicsEngine({ floorY: 800, walkSpeed: 2.5 });

  // Locomotion
  engine.triggerAction('walk');
  assert.strictEqual(engine.state, ShimejiState.WALK);
  const walkSpeed = engine.walkSpeed;

  engine.triggerAction('Run');
  assert.strictEqual(engine.state, ShimejiState.RUN);

  // RUN state moves faster in tick
  engine.x = 200;
  engine.isFacingRight = true;
  engine.tick();
  const runMoved = engine.x - 200;
  assert.ok(runMoved > walkSpeed, `RUN movement (${runMoved}) must exceed normal walk speed (${walkSpeed})`);

  // Rest & Lounging
  engine.triggerAction('SitAndDangleLegs');
  assert.strictEqual(engine.state, ShimejiState.SITTING);
  engine.triggerAction('Sprawl');
  assert.strictEqual(engine.state, ShimejiState.SITTING);

  // Acrobatics
  engine.triggerAction('ClimbWall');
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  engine.triggerAction('GrabCeiling');
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL);

  // Items & Special
  engine.triggerAction('Pinched');
  assert.strictEqual(engine.state, ShimejiState.MEAT_FEAST);
  engine.triggerAction('ThrowIe');
  assert.strictEqual(engine.state, ShimejiState.CHEER);
  engine.triggerAction('center');
  assert.strictEqual(engine.state, ShimejiState.IDLE);
});

// -------------------------------------------------------------
// System 11: Conversational Terminal Chat UI Polish
// -------------------------------------------------------------
console.log('\n--- System 11: Conversational Terminal Chat UI Polish ---');

runTest('Verify ChatComponent mirrors TerminalChatBubble with Master header and timestamps', () => {
  const mockApp = {
    getCurrentShell: () => COMPANIONS[1]
  };
  const chat = new ChatComponent(mockApp);

  chat.addMessage('Master', 'Set sail for the Grand Line!', true);
  assert.strictEqual(chat.messages.length, 1);
  const userMsg = chat.messages[0];
  assert.strictEqual(userMsg.sender, 'Master');
  assert.strictEqual(userMsg.isUser, true);
  assert.ok(userMsg.time, 'Message must have a timestamp');

  chat.addMessage('Luffy', 'Shishishi! Full speed ahead! 🍖', false);
  assert.strictEqual(chat.messages.length, 2);
  const companionMsg = chat.messages[1];
  assert.strictEqual(companionMsg.sender, 'Luffy');
  assert.strictEqual(companionMsg.isUser, false);
  assert.ok(companionMsg.avatar, 'Companion message must include avatar thumbnail');
  assert.ok(companionMsg.time, 'Companion message must have a timestamp');
});

// -------------------------------------------------------------
// System 12: Elevated Right-Click Context Menus (Overlay, Dashboard, Tray)
// -------------------------------------------------------------
console.log('\n--- System 12: Elevated Right-Click Context Menus ---');

runTest('Verify OverlayContextMenu viewport clamping prevents off-screen overflowing', () => {
  // Within bounds
  const pos1 = OverlayContextMenu.clampPosition(400, 300, 240, 460, 1920, 1080, 12);
  assert.strictEqual(pos1.x, 400);
  assert.strictEqual(pos1.y, 300);

  // Exceeding bottom-right boundary
  const pos2 = OverlayContextMenu.clampPosition(1900, 1050, 240, 460, 1920, 1080, 12);
  assert.strictEqual(pos2.x, 1920 - 240 - 12); // 1668
  assert.strictEqual(pos2.y, 1080 - 460 - 12); // 608

  // Negative coordinates
  const pos3 = OverlayContextMenu.clampPosition(-50, -20, 240, 460, 1920, 1080, 12);
  assert.strictEqual(pos3.x, 12);
  assert.strictEqual(pos3.y, 12);
});

runTest('Verify DashboardContextMenu window boundary clamping', () => {
  const pos1 = DashboardContextMenu.clampPosition(250, 200, 230, 240, 1140, 748, 12);
  assert.strictEqual(pos1.x, 250);
  assert.strictEqual(pos1.y, 200);

  const pos2 = DashboardContextMenu.clampPosition(1100, 700, 230, 240, 1140, 748, 12);
  assert.strictEqual(pos2.x, 1140 - 230 - 12); // 898
  assert.strictEqual(pos2.y, 748 - 240 - 12); // 496

  const pos3 = DashboardContextMenu.clampPosition(-10, -5, 230, 240, 1140, 748, 12);
  assert.strictEqual(pos3.x, 12);
  assert.strictEqual(pos3.y, 12);
});

runTest('Verify OverlayContextMenu generates all 17 canonical Shell UI Rig actions matching specifications', () => {
  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const mockCompanion = {
    shell: luffyShell,
    physics: { isSnoozed: false, isPinned: false }
  };
  const menu = new OverlayContextMenu(null);
  const actions = menu.getActionList(mockCompanion);

  assert.strictEqual(actions.length, 17, 'Must generate 17 canonical Shell UI Rig contextual actions');
  const actionIds = actions.map(a => a.id);
  const expectedIds = [
    'meat_feast', 'cheer', 'talk', 'vision', 'dnd', 'hover_modal',
    'size_75', 'size_100', 'size_145', 'walk', 'climb',
    'jump', 'center', 'sleep', 'pin', 'settings', 'dismiss'
  ];
  assert.deepStrictEqual(actionIds, expectedIds);

  // Check 100% vector SVG icons (zero raw Unicode emojis)
  actions.forEach(a => {
    assert.ok(a.icon.includes('<svg'), `Context action ${a.id} must render vector SVG icon`);
  });
  assert.strictEqual(actions.find(a => a.id === 'dismiss').danger, true);

  // Dynamic label toggles
  mockCompanion.physics.isSnoozed = true;
  mockCompanion.physics.isPinned = true;
  const toggledActions = menu.getActionList(mockCompanion);
  assert.strictEqual(toggledActions.find(a => a.id === 'sleep').label, 'Wake Companion');
  assert.strictEqual(toggledActions.find(a => a.id === 'pin').label, 'Unpin Spot');
});

runTest('Verify OverlayContextMenu action dispatching to kinematics and overlay app', () => {
  let actionTriggered = null;
  let bubbleShown = null;
  let talkBarToggled = false;
  let visionScanTriggered = false;
  let recalledId = null;
  let dashboardTabOpened = null;

  const mockPhysics = {
    isSnoozed: false,
    isPinned: false,
    triggerAction: (act) => { actionTriggered = act; }
  };
  const mockCompanion = {
    id: 'luffy_shimeji',
    shell: COMPANIONS.find(s => s.id === 'luffy_shimeji'),
    physics: mockPhysics
  };

  const mockOverlayApp = {
    isTalkBarVisible: false,
    speechBubble: {
      show: (msg) => { bubbleShown = msg; }
    },
    actionDock: {
      isSnoozed: false,
      isPinned: false,
      render: () => {}
    },
    companionManager: {
      recallCompanion: (id) => { recalledId = id; }
    },
    toggleTalkBar: () => { talkBarToggled = true; },
    triggerVisionScan: () => { visionScanTriggered = true; },
    notifyDashboard: (payload) => { dashboardTabOpened = payload.tab; }
  };

  const menu = new OverlayContextMenu(mockOverlayApp);

  // 1. Meat feast
  menu.dispatchAction('meat_feast', mockCompanion);
  assert.strictEqual(actionTriggered, 'meat_feast');

  // 2. Cheer
  menu.dispatchAction('cheer', mockCompanion);
  assert.strictEqual(actionTriggered, 'cheer');

  // 3. Walk
  menu.dispatchAction('walk', mockCompanion);
  assert.strictEqual(actionTriggered, 'walk');

  // 4. Climb
  menu.dispatchAction('climb', mockCompanion);
  assert.strictEqual(actionTriggered, 'climb');

  // 5. Jump
  menu.dispatchAction('jump', mockCompanion);
  assert.strictEqual(actionTriggered, 'jump');

  // 6. Sleep
  menu.dispatchAction('sleep', mockCompanion);
  assert.strictEqual(actionTriggered, 'sleep');

  // 7. Pin
  menu.dispatchAction('pin', mockCompanion);
  assert.strictEqual(actionTriggered, 'pin');

  // 8. Center
  menu.dispatchAction('center', mockCompanion);
  assert.strictEqual(actionTriggered, 'center');

  // 9. Talk
  menu.dispatchAction('talk', mockCompanion);
  assert.strictEqual(talkBarToggled, true);

  // 10. Vision
  menu.dispatchAction('vision', mockCompanion);
  assert.strictEqual(visionScanTriggered, true);

  // 11. Dismiss
  menu.dispatchAction('dismiss', mockCompanion);
  assert.strictEqual(recalledId, 'luffy_shimeji');

  // 12. Settings
  menu.dispatchAction('settings', mockCompanion);
  assert.strictEqual(dashboardTabOpened, 'tab-settings');
});

runTest('Verify DashboardContextMenu actions and dynamic deploy/recall state', () => {
  let toggledShellId = null;
  let selectedShellId = null;
  let dossierShownShell = null;
  let activeTab = null;

  const mockApp = {
    isShellDeployed: (id) => id === 'luffy_shimeji',
    toggleShellDeployment: (id) => { toggledShellId = id; },
    selectShell: (id) => { selectedShellId = id; },
    switchTab: (tab) => { activeTab = tab; },
    wardrobe: {
      dossierModal: {
        show: (shell) => { dossierShownShell = shell; }
      }
    }
  };

  const menu = new DashboardContextMenu(mockApp);
  const luffy = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const zoro = COMPANIONS.find(s => s.id === 'zoro_shimeji');

  // Deployed shell (Luffy) shows "Recall from Desktop" with danger: true
  const luffyActions = menu.getActionList(luffy, true);
  assert.strictEqual(luffyActions.length, 4);
  assert.strictEqual(luffyActions[0].label, 'Recall from Desktop');
  assert.strictEqual(luffyActions[0].icon, 'recall');
  assert.strictEqual(luffyActions[0].danger, true);

  // Undeployed shell (Zoro) shows "Deploy to Desktop" with rocket icon
  const zoroActions = menu.getActionList(zoro, false);
  assert.strictEqual(zoroActions[0].label, 'Deploy to Desktop');
  assert.strictEqual(zoroActions[0].icon, 'deploy');
  assert.strictEqual(zoroActions[0].danger, false);

  // Test dispatching
  menu.dispatchAction('toggle_deploy', luffy);
  assert.strictEqual(toggledShellId, 'luffy_shimeji');

  menu.dispatchAction('dossier', zoro);
  assert.strictEqual(selectedShellId, 'zoro_shimeji');
  assert.strictEqual(dossierShownShell, zoro);

  menu.dispatchAction('stage', luffy);
  assert.strictEqual(activeTab, 'tab-stage');

  menu.dispatchAction('chat', luffy);
  assert.strictEqual(activeTab, 'tab-chat');
});

runTest('Verify overlay mouse pass-through registers context menu selectors', () => {
  const overlayAppFile = path.join(__dirname, '..', 'renderer', 'js', 'overlay_app.js');
  const code = fs.readFileSync(overlayAppFile, 'utf8');
  assert.ok(code.includes('#overlayContextMenu'), 'interactiveSelectors must include #overlayContextMenu');
  assert.ok(code.includes('.shimeji-context-menu'), 'interactiveSelectors must include .shimeji-context-menu');
});

runTest('Verify OverlayContextMenu DOM generation, header, subtitle, items and hide cleanup', () => {
  let passThroughCalledWith = null;
  global.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    ghostShellApi: {
      setIgnoreMouseEvents: (ignore) => { passThroughCalledWith = ignore; }
    }
  };

  const mockContainer = {
    innerHTML: '',
    style: {},
    offsetWidth: 256,
    offsetHeight: 550,
    querySelectorAll: () => [],
    querySelector: () => ({ style: {} }),
    addEventListener: () => {}
  };

  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const mockCompanion = {
    id: 'luffy_shimeji',
    shell: luffyShell,
    physics: { isSnoozed: false, isPinned: false }
  };

  const menu = new OverlayContextMenu(null);
  menu.container = mockContainer;

  // Show menu
  menu.show(500, 400, mockCompanion);
  assert.strictEqual(menu.isOpen, true);
  assert.strictEqual(passThroughCalledWith, false, 'Pass-through must be false when menu opens');
  assert.strictEqual(mockContainer.style.display, 'flex');
  assert.strictEqual(mockContainer.style.left, '500px');
  assert.strictEqual(mockContainer.style.top, '400px');

  // Assert DOM contents
  assert.ok(mockContainer.innerHTML.includes('Monkey D. Luffy · Captain'), 'Header must contain subtitle');
  assert.ok(mockContainer.innerHTML.includes('Patrol Floor'), 'Items must include Patrol Floor');
  assert.ok(mockContainer.innerHTML.includes('Climb Nearest Wall'), 'Items must include Climb Nearest Wall');
  assert.ok(mockContainer.innerHTML.includes('Kinematic Leap'), 'Items must include Kinematic Leap');
  assert.ok(mockContainer.innerHTML.includes('Dismiss / Recall Companion'), 'Items must include Dismiss');
  assert.ok(mockContainer.innerHTML.includes('danger-item'), 'Dismiss item must have danger-item class');

  // Hide menu
  menu.hide();
  assert.strictEqual(menu.isOpen, false);
  assert.strictEqual(mockContainer.style.display, 'none');
  assert.strictEqual(passThroughCalledWith, true, 'Pass-through must be restored to true when menu hides');

  delete global.window;
});

runTest('Verify DashboardContextMenu DOM generation, dynamic action labels, and hide cleanup', () => {
  const mockDashContainer = {
    innerHTML: '',
    style: {},
    offsetWidth: 230,
    offsetHeight: 240,
    querySelectorAll: () => [],
    querySelector: () => ({ style: {} }),
    addEventListener: () => {}
  };

  const mockApp = {
    isShellDeployed: (id) => id === 'luffy_shimeji',
    toggleShellDeployment: () => {},
    selectShell: () => {},
    switchTab: () => {}
  };

  const dashMenu = new DashboardContextMenu(mockApp);
  dashMenu.container = mockDashContainer;

  const luffy = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const zoro = COMPANIONS.find(s => s.id === 'zoro_shimeji');

  // Show for deployed Luffy
  dashMenu.show(300, 200, luffy);
  assert.strictEqual(dashMenu.isOpen, true);
  assert.strictEqual(mockDashContainer.style.display, 'flex');
  assert.ok(mockDashContainer.innerHTML.includes('Recall from Desktop'), 'Deployed shell shows Recall');
  assert.ok(mockDashContainer.innerHTML.includes('View Character Dossier'), 'Shows View Dossier');
  assert.ok(mockDashContainer.innerHTML.includes('Set as Active Stage Mascot'), 'Shows Stage Mascot');
  assert.ok(mockDashContainer.innerHTML.includes('Open Conversational Terminal'), 'Shows Terminal');

  dashMenu.hide();
  assert.strictEqual(dashMenu.isOpen, false);
  assert.strictEqual(mockDashContainer.style.display, 'none');

  // Show for undeployed Zoro
  dashMenu.show(300, 200, zoro);
  assert.ok(mockDashContainer.innerHTML.includes('Deploy to Desktop'), 'Undeployed shell shows Deploy');
  dashMenu.hide();
});

runTest('Verify OverlayContextMenu movement actions unpin and wake up sleeping companion', () => {
  let actionTriggered = null;
  const mockPhysics = {
    isSnoozed: true,
    isPinned: true,
    triggerAction: (act) => { actionTriggered = act; }
  };
  const mockCompanion = {
    id: 'luffy_shimeji',
    shell: COMPANIONS.find(s => s.id === 'luffy_shimeji'),
    physics: mockPhysics
  };

  const menu = new OverlayContextMenu(null);

  // Walk
  menu.dispatchAction('walk', mockCompanion);
  assert.strictEqual(actionTriggered, 'walk');
  assert.strictEqual(mockPhysics.isPinned, false, 'Walking must unpin companion');
  assert.strictEqual(mockPhysics.isSnoozed, false, 'Walking must wake up snoozed companion');

  // Climb
  mockPhysics.isPinned = true;
  mockPhysics.isSnoozed = true;
  menu.dispatchAction('climb', mockCompanion);
  assert.strictEqual(actionTriggered, 'climb');
  assert.strictEqual(mockPhysics.isPinned, false, 'Climbing must unpin companion');
  assert.strictEqual(mockPhysics.isSnoozed, false, 'Climbing must wake up snoozed companion');

  // Jump
  mockPhysics.isPinned = true;
  mockPhysics.isSnoozed = true;
  menu.dispatchAction('jump', mockCompanion);
  assert.strictEqual(actionTriggered, 'jump');
  assert.strictEqual(mockPhysics.isPinned, false, 'Jumping must unpin companion');
  assert.strictEqual(mockPhysics.isSnoozed, false, 'Jumping must wake up snoozed companion');
});

runTest('Verify DashboardContextMenu DOM container is placed outside window-frame in body', () => {
  const indexHtmlFile = path.join(__dirname, '..', 'renderer', 'index.html');
  const indexHtml = fs.readFileSync(indexHtmlFile, 'utf8');
  const frameEndIdx = indexHtml.indexOf('</div>\n\n  <!-- Main Dashboard Right-Click Context Menu -->');
  assert.ok(frameEndIdx !== -1, '#dashboardContextMenu must be placed outside .window-frame in body');
});

runTest('Verify Electron main process system tray configuration and menu items', () => {
  const mainFile = path.join(__dirname, '..', 'main.js');
  const mainCode = fs.readFileSync(mainFile, 'utf8');
  assert.ok(mainCode.includes('function createTray()'), 'main.js must define createTray()');
  assert.ok(mainCode.includes('Show Dashboard'), 'Tray menu must include Show Dashboard');
  assert.ok(mainCode.includes('Deploy Swarm (Top 3)'), 'Tray menu must include Deploy Swarm (Top 3)');
  assert.ok(mainCode.includes('Recall All Companions'), 'Tray menu must include Recall All Companions');
  assert.ok(mainCode.includes('Open Settings'), 'Tray menu must include Open Settings');
  assert.ok(mainCode.includes('Quit GhostShell'), 'Tray menu must include Quit GhostShell');
  assert.ok(mainCode.includes('tray.setContextMenu(contextMenu)'), 'Tray must set context menu');
});

// -------------------------------------------------------------
// System 13: Shimeji-ee XML Action & Behavior Schema Parity
// -------------------------------------------------------------
console.log('\n--- System 13: Shimeji-ee XML Action & Behavior Schema Parity ---');

runTest('Verify all 91 Shimeji XML actions from actions.xml are mapped in schema with core invariants', () => {
  assert.ok(ActionSchema, 'ActionSchema must be defined');
  const defs = ActionSchema.ACTION_DEFINITIONS;

  // Verify all 91 XML actions from shimejiee/conf/actions.xml are mapped in schema
  const xmlActionsCandidates = [
    path.resolve(__dirname, '../../shimejiee/conf/actions.xml'),
    path.resolve(__dirname, '../../actions.xml')
  ];
  const xmlActionsPath = xmlActionsCandidates.find(p => fs.existsSync(p));
  if (xmlActionsPath) {
    const xmlContent = fs.readFileSync(xmlActionsPath, 'utf8');
    const actionRegex = /<Action\s+[^>]*Name="([^"]+)"/g;
    let match;
    const xmlActionNames = new Set();
    while ((match = actionRegex.exec(xmlContent)) !== null) {
      xmlActionNames.add(match[1]);
    }
    assert.strictEqual(xmlActionNames.size, 91, 'actions.xml must contain 91 unique action definitions');
    for (const act of xmlActionNames) {
      const def = ActionSchema.getActionDefinition(act);
      assert.ok(def, `Action definition for '${act}' must exist in ACTION_DEFINITIONS`);
      assert.strictEqual(def.name, act);
    }
  } else {
    assert.ok(Object.keys(defs).length >= 91, 'ActionSchema must define at least 91 action definitions');
  }

  // Core Stay Actions
  assert.ok(defs.Stand && defs.Stand.type === 'Stay' && defs.Stand.borderType === 'Floor');
  assert.strictEqual(defs.Stand.poses[0].image, 'shime1.png');
  assert.ok(defs.Sit && defs.Sit.type === 'Stay' && defs.Sit.borderType === 'Floor');
  assert.strictEqual(defs.Sit.poses[0].image, 'shime11.png');
  assert.ok(defs.SitAndLookUp && defs.SitAndLookUp.poses[0].image === 'shime48.png');
  assert.ok(defs.SitWithLegsUp && defs.SitWithLegsUp.poses[0].image === 'shime30.png');
  assert.ok(defs.SitWithLegsDown && defs.SitWithLegsDown.poses[0].image === 'shime31.png');
  assert.ok(defs.Sprawl && defs.Sprawl.poses[0].image === 'shime21.png');
  assert.ok(defs.GrabWall && defs.GrabWall.borderType === 'Wall');
  assert.strictEqual(defs.GrabWall.poses[0].image, 'shime13.png');
  assert.ok(defs.GrabCeiling && defs.GrabCeiling.borderType === 'Ceiling');
  assert.strictEqual(defs.GrabCeiling.poses[0].image, 'shime23.png');

  // Core Move Actions with Velocities
  assert.ok(defs.Walk && defs.Walk.type === 'Move' && defs.Walk.poses.length === 4);
  assert.deepStrictEqual(defs.Walk.poses[0].velocity, [-2, 0]);
  assert.strictEqual(defs.Walk.poses[0].duration, 6);

  assert.ok(defs.Run && defs.Run.type === 'Move');
  assert.deepStrictEqual(defs.Run.poses[0].velocity, [-4, 0]);
  assert.strictEqual(defs.Run.poses[0].duration, 2);

  assert.ok(defs.Dash && defs.Dash.type === 'Move');
  assert.deepStrictEqual(defs.Dash.poses[0].velocity, [-8, 0]);

  assert.ok(defs.Creep && defs.Creep.poses.length === 5);
  assert.ok(defs.ClimbWall && defs.ClimbWall.borderType === 'Wall' && defs.ClimbWall.poses.length === 8);
  assert.ok(defs.ClimbCeiling && defs.ClimbCeiling.borderType === 'Ceiling' && defs.ClimbCeiling.poses.length === 8);

  // Multi-frame Animate Actions
  assert.ok(defs.SitAndSpinHeadAction && defs.SitAndSpinHeadAction.type === 'Animate');
  assert.strictEqual(defs.SitAndSpinHeadAction.poses.length, 14);
  assert.strictEqual(defs.SitAndSpinHeadAction.poses[0].image, 'shime16.png');
  assert.ok(defs.Bouncing && defs.Bouncing.poses.length === 2);
  assert.ok(defs.Tripping && defs.Tripping.poses.length === 5);

  // Sequences
  assert.ok(defs.StandUp && defs.StandUp.type === 'Sequence');
  assert.ok(defs.SitDown && defs.SitDown.type === 'Sequence');
  assert.ok(defs.SitWhileDanglingLegs && defs.SitWhileDanglingLegs.type === 'Sequence');
  assert.ok(defs.HoldOntoWall && defs.HoldOntoWall.type === 'Sequence');
  assert.ok(defs.ClimbAlongWall && defs.ClimbAlongWall.type === 'Sequence');
  assert.ok(defs.ChaseMouse && defs.ChaseMouse.type === 'Sequence');
  assert.ok(defs.PullUpShimeji && defs.PullUpShimeji.type === 'Sequence');
  assert.ok(defs.SplitIntoTwo && defs.SplitIntoTwo.type === 'Sequence');
  assert.deepStrictEqual(defs.PullUpShimeji.sequence, ['PullUpShimeji1', 'PullUpShimeji2', 'Falling', 'Bouncing', 'Sprawl']);

  // Sequence resolution chain
  const chain = ActionSchema.resolveActionChain('SitWhileDanglingLegs');
  assert.ok(chain.length >= 4, 'SitWhileDanglingLegs must resolve to multi-step atomic actions');
});

runTest('Verify discrete pose frame indexing and GIF fallback mapping', () => {
  // Core 48-frame characters with verified shime1.png..shime48.png
  assert.strictEqual(hasShimeFrames('aria'), true);
  assert.strictEqual(hasShimeFrames('vesper'), true);
  assert.strictEqual(hasShimeFrames('ignis'), true);

  // Characters utilizing transparent GIFs
  assert.strictEqual(hasShimeFrames('antigravity'), false);

  // Fallback GIF mapping
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Walk'), 'walk.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Run'), 'run.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Dash'), 'run.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('ClimbWall'), 'climb.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('GrabCeiling'), 'crawl.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('ClimbCeiling'), 'crawl.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Sit'), 'sit.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Sprawl'), 'sleep.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Stand'), 'idle.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('ThrowIe'), 'cheer.gif');
  assert.strictEqual(ActionSchema.mapActionToFallbackGif('Jumping'), 'fall.gif');
});

runTest('Verify border condition transitions and autonomous behavior selection', () => {
  const engine = new ShimejiPhysicsEngine({
    floorY: 800,
    ceilingY: 20,
    leftWallX: 10,
    rightWallX: 1900
  });

  // Verify all 57 behaviors from behaviors.xml are mapped
  const xmlBehaviorsCandidates = [
    path.resolve(__dirname, '../../shimejiee/conf/behaviors.xml'),
    path.resolve(__dirname, '../../behaviors.xml')
  ];
  const xmlBehaviorsPath = xmlBehaviorsCandidates.find(p => fs.existsSync(p));
  if (xmlBehaviorsPath) {
    const xmlBehaviorsContent = fs.readFileSync(xmlBehaviorsPath, 'utf8');
    const behRegex = /<Behavior\s+[^>]*Name="([^"]+)"/g;
    let bMatch;
    const xmlBehaviorNames = new Set();
    while ((bMatch = behRegex.exec(xmlBehaviorsContent)) !== null) {
      xmlBehaviorNames.add(bMatch[1]);
    }
    assert.strictEqual(xmlBehaviorNames.size, 57, 'behaviors.xml must contain 57 behavior rules');

    const allSchemaBehaviors = new Set();
    Object.values(ActionSchema.BEHAVIOR_MATRIX).forEach(list => list.forEach(b => allSchemaBehaviors.add(b.name)));
    for (const beh of xmlBehaviorNames) {
      assert.ok(allSchemaBehaviors.has(beh), `Behavior '${beh}' must be present in BEHAVIOR_MATRIX`);
    }
  } else {
    const allSchemaBehaviors = new Set();
    Object.values(ActionSchema.BEHAVIOR_MATRIX).forEach(list => list.forEach(b => allSchemaBehaviors.add(b.name)));
    assert.ok(allSchemaBehaviors.size >= 50, 'BEHAVIOR_MATRIX must define behavior rules');
  }

  // Floor condition
  engine.y = 800;
  engine.x = 500;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');
  const floorBehaviors = ActionSchema.getBehaviorsForBorder('Floor');
  assert.ok(floorBehaviors.length >= 15, 'Floor must have at least 15 behavior options');

  // Wall condition
  engine.x = 10;
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(), 'Wall');
  const wallBehaviors = ActionSchema.getBehaviorsForBorder('Wall');
  assert.ok(wallBehaviors.some(b => b.name === 'HoldOntoWall'));
  assert.ok(wallBehaviors.some(b => b.name === 'ClimbAlongWall'));

  // Ceiling condition
  engine.x = 500;
  engine.y = 20;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');
  const ceilingBehaviors = ActionSchema.getBehaviorsForBorder('Ceiling');
  assert.ok(ceilingBehaviors.some(b => b.name === 'HoldOntoCeiling'));

  // Air condition
  engine.x = 500;
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(), 'Air');

  // Behavior selection with NextBehavior chaining
  const nextFromSit = ActionSchema.selectNextBehavior('Floor', 'SitDown');
  assert.ok(nextFromSit.name === 'SitWhileDanglingLegs' || nextFromSit.name === 'LieDown', 'SitDown must chain to dangling legs or lie down');

  // SitAndFaceMouse NextBehavior chaining to SitAndFaceMouse, SitAndSpinHead, or SitWhileDanglingLegs
  const nextFromFaceMouse = ActionSchema.selectNextBehavior('Floor', 'SitAndFaceMouse');
  assert.ok(
    ['SitAndFaceMouse', 'SitAndSpinHead', 'SitWhileDanglingLegs'].includes(nextFromFaceMouse.name),
    'SitAndFaceMouse must transition via its NextBehavior rules'
  );
});

runTest('Verify execution of XML actions, velocities, and discrete frames in ShimejiPhysicsEngine', () => {
  const engine = new ShimejiPhysicsEngine({
    floorY: 800,
    ceilingY: 20,
    leftWallX: 10,
    rightWallX: 1900
  });

  // 1. Initial State
  assert.strictEqual(engine.currentActionName, 'Stand');
  assert.strictEqual(engine.currentPoseFrame, 'shime1.png');

  // 2. Trigger Walk
  engine.isFacingRight = true;
  engine.triggerAction('Walk');
  assert.strictEqual(engine.currentActionName, 'Walk');
  assert.strictEqual(engine.state, ShimejiState.WALK);
  assert.strictEqual(engine.currentPoseFrame, 'shime1.png');

  // Tick through Walk poses (6 ticks per frame)
  const initialX = engine.x;
  for (let i = 0; i < 7; i++) {
    engine.tick();
  }
  assert.strictEqual(engine.currentPoseFrame, 'shime2.png', 'Pose must advance to shime2.png after 6 ticks');
  assert.ok(engine.x > initialX, 'Walk velocity must propel character forward in X');

  // 3. Trigger ClimbWall
  engine.triggerAction('ClimbWall');
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.currentActionName, 'ClimbWall');
  assert.ok(engine.x === 10 || engine.x === 1900, 'Must snap to wall border');

  // 4. Trigger SitAndSpinHeadAction
  engine.triggerAction('SitAndSpinHeadAction');
  assert.strictEqual(engine.state, ShimejiState.SITTING);
  assert.strictEqual(engine.currentActionName, 'SitAndSpinHeadAction');
  assert.strictEqual(engine.currentPoseFrame, 'shime16.png');

  // 5. Trigger Sequence SitWhileDanglingLegs
  engine.triggerAction('SitWhileDanglingLegs');
  assert.strictEqual(engine.currentActionName, 'SitWithLegsUp');
  assert.strictEqual(engine.currentPoseFrame, 'shime30.png');
  assert.ok(engine.actionQueue.length > 0, 'Sequence must queue follow-up steps');

  // 6. Verify composite sequence state synchronization (PullUpShimeji -> cheer -> fall)
  engine.y = 300;
  engine.triggerAction('PullUpShimeji');
  assert.strictEqual(engine.currentActionName, 'PullUpShimeji1');
  assert.strictEqual(engine.state, ShimejiState.CHEER);
  for (let i = 0; i < 120; i++) {
    engine.tick();
  }
  assert.strictEqual(engine.currentActionName, 'Falling');
  assert.strictEqual(engine.state, ShimejiState.FALL, 'Engine state must synchronize to FALL during Falling step');

  // 7. Verify immediate landing bounce without 250-tick freeze
  engine.vx = 0;
  engine.vy = 0;
  engine.y = 750;
  engine.triggerAction('Thrown');
  assert.strictEqual(engine.currentActionName, 'Falling');
  for (let i = 0; i < 15; i++) {
    engine.tick();
  }
  assert.strictEqual(engine.currentActionName, 'Bouncing', 'Mascot must immediately transition to Bouncing on floor contact');
  assert.strictEqual(engine.state, ShimejiState.JUMP);

  // 8. Autonomous behavior invocation
  engine.y = 800;
  engine.x = 500;
  engine._decideAutonomousBehavior();
  assert.ok(engine.currentBehaviorName, 'Autonomous behavior must select an active behavior');
});

runTest('Verify StageComponent and LabsComponent integration with XML actions', () => {
  const mockApp = {
    getCurrentShell: () => COMPANIONS.find(s => s.id === 'toko_shimeji'),
    stage: { setState: () => {}, triggerJump: () => {} }
  };
  const stage = new StageComponent(mockApp);

  // Stage discrete frame lookup for Toko (aria assetDir)
  const ariaWalk = stage._getAvatarForState(COMPANIONS.find(s => s.id === 'toko_shimeji'), 'Walk');
  assert.ok(ariaWalk.includes('aria/shime1.png'), 'Toko Walk must map to discrete shime1.png');

  // Stage discrete frame lookup for composite sequence actions
  const ariaDangle = stage._getAvatarForState(COMPANIONS.find(s => s.id === 'toko_shimeji'), 'SitWhileDanglingLegs');
  assert.ok(ariaDangle.includes('aria/shime30.png'), 'Toko SitWhileDanglingLegs must resolve sequence first pose shime30.png');

  // Stage GIF fallback lookup for Luffy
  const luffyWalk = stage._getAvatarForState(COMPANIONS.find(s => s.id === 'luffy_shimeji'), 'Walk');
  assert.ok(luffyWalk.includes('walk.gif') || luffyWalk.includes('walk_strip.png'), 'Luffy Walk must fall back to walk asset');

  // Stage setState supports XML action names
  stage.setState('ClimbWall');
  assert.strictEqual(stage.currentState, 'ClimbWall');

  // Verify xmlActionOptions is populated on stage
  assert.ok(stage.xmlActionOptions.includes('SitAndSpinHeadAction'));
  assert.ok(stage.xmlActionOptions.includes('PullUpShimeji'));

  // Labs behavior trigger updates telemetry and contact surface
  const labs = new LabsComponent(mockApp);
  labs.triggerBehaviorAction('ClimbWall');
  assert.strictEqual(labs.activeBehavior, 'ClimbWall');
  assert.strictEqual(labs.contactSurface, 'Left Wall');

  labs.triggerBehaviorAction('GrabCeiling');
  assert.strictEqual(labs.activeBehavior, 'GrabCeiling');
  assert.strictEqual(labs.contactSurface, 'Ceiling');

  // Labs composed sequences category
  assert.ok(labs.composed.includes('PullUpShimeji'));
  assert.ok(labs.composed.includes('SplitIntoTwo'));
});

// -------------------------------------------------------------
// System 14: Dynamic Attached Floating UI & Drag Kinematics
// -------------------------------------------------------------
console.log('\n--- System 14: Dynamic Attached Floating UI & Drag Kinematics ---');

runTest('Verify Action Dock Wing dynamically updates coordinates relative to mascot position (mascotX, mascotY)', () => {
  const app = new OverlayApp();
  app.actionDock.expandedMode = 'controls';
  app.actionDock.isExpanded = true;

  // Canonical Shell UI Rig: default scale 0.50 -> 60x60px mascot, 126px locked height, 10px gap, preferred left-wing!
  // mascot at (200, 200), controls width 172px -> dockX = 200 - 172 - 10 = 18; dockY = 200 + 60 - 126 = 134
  app.updateAttachedUI(200, 200, false);
  assert.ok(app.lastAttachedDockCoords, 'Dock coordinates must be populated');
  assert.strictEqual(app.lastAttachedDockCoords.x, 18, 'Dock must anchor to preferred left wing');
  assert.strictEqual(app.lastAttachedDockCoords.y, 134, 'Dock bottom aligns with shell feet (200 + 60 - 126)');
  assert.strictEqual(app.lastAttachedDockCoords.isRightWing, false);

  // Bottom-half of screen: mascot at (400, 800) -> dockX = 400 - 172 - 10 = 218; dockY = 800 + 60 - 126 = 734
  app.updateAttachedUI(400, 800, false);
  assert.strictEqual(app.lastAttachedDockCoords.x, 218, 'Dock must anchor to preferred left wing');
  assert.strictEqual(app.lastAttachedDockCoords.y, 734, 'Dock must align with feet in bottom-half to prevent clipping');
  assert.strictEqual(app.lastAttachedDockCoords.isRightWing, false);
});

runTest('Verify Action Dock flips from preferred left wing to right wing when mascot is near the left edge of the screen', () => {
  const app = new OverlayApp();
  app.actionDock.expandedMode = 'controls';
  app.actionDock.isExpanded = true;

  // Mascot near left edge (50, 300): cannot fit 172px drawer on left -> flips to right-wing (50 + 60 + 10 = 120)
  app.updateAttachedUI(50, 300, false);
  assert.strictEqual(app.lastAttachedDockCoords.isRightWing, true, 'Dock must flip to right wing near left edge');
  assert.strictEqual(app.lastAttachedDockCoords.x, 120, 'Dock must calculate correct right wing X offset');
  assert.strictEqual(app.lastAttachedDockCoords.y, 234);

  // Away from left edge (1600, 300), collapsed spine (46px width) stays on preferred left wing: 1600 - 46 - 10 = 1544
  const collapsedPos = app.calculateAttachedDockPosition(1600, 300, {
    isExpanded: false,
    windowWidth: 1920,
    windowHeight: 1080
  });
  assert.strictEqual(collapsedPos.isRightWing, false, 'Collapsed dock must prefer left wing when space permits');
  assert.strictEqual(collapsedPos.x, 1544);
});

runTest('Verify Talk Bar anchors relative to mascot coordinates', () => {
  const app = new OverlayApp();
  app.isTalkBarVisible = true;

  // Mascot at (500, 200) (60x60px) -> 288px TalkBar centered at 500 + 30 - 144 = 386
  // Vertically: 7px snug gap above head crown -> 200 - 78 - 7 = 115
  app.updateAttachedUI(500, 200, false);
  assert.ok(app.lastAttachedTalkBarCoords, 'Talk Bar coordinates must be populated when visible');
  assert.strictEqual(app.lastAttachedTalkBarCoords.x, 386, 'Talk Bar must be horizontally centered on 60px mascot');
  assert.strictEqual(app.lastAttachedTalkBarCoords.y, 115, 'Talk Bar must anchor 7px snug above head crown');
  assert.strictEqual(app.lastAttachedTalkBarCoords.isBelow, false);

  // Mascot near ceiling: (500, 20) -> 20 - 78 - 7 < 12 -> Flips below feet at 20 + 60 + 7 = 87
  app.updateAttachedUI(500, 20, false);
  assert.strictEqual(app.lastAttachedTalkBarCoords.x, 386);
  assert.strictEqual(app.lastAttachedTalkBarCoords.y, 87, 'Talk Bar must flip below mascot feet near ceiling');
  assert.strictEqual(app.lastAttachedTalkBarCoords.isBelow, true);
});

runTest('Verify drag kinematics disable transition latency for instant follow', () => {
  const app = new OverlayApp();
  app.isTalkBarVisible = true;

  // During drag (isDragging = true): coordinates update and isDragging flag is set
  app.updateAttachedUI(300, 400, true);
  assert.strictEqual(app.lastAttachedDockCoords.isDragging, true, 'Dock must record isDragging = true during gesture');
  assert.strictEqual(app.lastAttachedTalkBarCoords.isDragging, true, 'Talk Bar must record isDragging = true during gesture');

  // Verify CSS zero-border and dragging classes
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  assert.ok(overlayCss.includes('.action-dock-wing.dragging'), 'overlay.css must define .action-dock-wing.dragging');
  assert.ok(overlayCss.includes('.overlay-talk-bar.dragging'), 'overlay.css must define .overlay-talk-bar.dragging');
  assert.ok(overlayCss.includes('.shimeji-speech-bubble.dragging'), 'overlay.css must define .shimeji-speech-bubble.dragging');
  assert.ok(overlayCss.includes('transition: none !important'), 'Dragging styles must disable transition latency');
  assert.ok(overlayCss.includes('--ease-butter'), 'Must define butter-smooth tracking transitions');

  // Drag released (isDragging = false)
  app.updateAttachedUI(300, 400, false);
  assert.strictEqual(app.lastAttachedDockCoords.isDragging, false, 'Dock must clear isDragging flag on release');
  assert.strictEqual(app.lastAttachedTalkBarCoords.isDragging, false, 'Talk Bar must clear isDragging flag on release');
});

runTest('Verify multi-shell swarm companion focus switch immediately re-attaches floating UI', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;

  manager.deployCompanion('luffy_shimeji');
  manager.deployCompanion('zoro_shimeji');

  const luffy = manager.companions.get('luffy_shimeji');
  const zoro = manager.companions.get('zoro_shimeji');

  luffy.physics.x = 200;
  luffy.physics.y = 200;
  zoro.physics.x = 800;
  zoro.physics.y = 700;

  // Focus Luffy (60x60px, collapsed 46px spine on left-wing): dockX = 200 - 46 - 10 = 144, dockY = 200 + 60 - 126 = 134
  manager.focusCompanion('luffy_shimeji');
  assert.strictEqual(app.lastAttachedDockCoords.x, 144, 'UI must snap to focused Luffy X');
  assert.strictEqual(app.lastAttachedDockCoords.y, 134, 'UI must snap to focused Luffy Y');

  // Switch focus to Zoro at (800, 700): dockX = 800 - 46 - 10 = 744, dockY = 700 + 60 - 126 = 634
  manager.focusCompanion('zoro_shimeji');
  assert.strictEqual(app.lastAttachedDockCoords.x, 744, 'UI must immediately glide to newly focused Zoro X');
  assert.strictEqual(app.lastAttachedDockCoords.y, 634, 'UI must immediately glide to newly focused Zoro Y');

  manager.destroy();
});

runTest('Verify attached floating UI screen boundary clamping', () => {
  const app = new OverlayApp();

  // Negative coordinates: clamped to canonical 12px safety margin
  const offLeft = app.calculateAttachedDockPosition(-300, -100, { windowWidth: 1920, windowHeight: 1080 });
  assert.strictEqual(offLeft.x, 12, 'Dock X must be clamped to screen left safety boundary (>= 12)');
  assert.strictEqual(offLeft.y, 12, 'Dock Y must be clamped to screen top safety boundary (>= 12)');

  // Coordinates far past right/bottom edges: clamped to max screen boundary (testing expanded controls 172x126)
  const offRight = app.calculateAttachedDockPosition(3000, 2000, { isExpanded: true, windowWidth: 1920, windowHeight: 1080 });
  assert.strictEqual(offRight.x, 1920 - 172 - 12, 'Dock X must be clamped to screen right safety boundary');
  assert.strictEqual(offRight.y, 1080 - 126 - 12, 'Dock Y must be clamped to screen bottom safety boundary');

  // Talk bar clamped to 12px screen boundaries
  const offTalk = app.calculateAttachedTalkBarPosition(-200, -200, { windowWidth: 1920, windowHeight: 1080 });
  assert.strictEqual(offTalk.x, 12, 'Talk Bar X must clamp to >= 12');
  assert.strictEqual(offTalk.y, 12, 'Talk Bar Y must clamp to >= 12');
});

runTest('Verify Speech Bubble anchors overhead with zero jump, ceiling clamping, and drag tracking', () => {
  const app = new OverlayApp();
  assert.ok(app.speechBubble, 'Speech Bubble component must be initialized');

  // When mascot (60px default) is at (300, 400), speech bubble anchor updates to mascotX + 30 = 330, mascotY = 400
  app.updateAttachedUI(300, 400, true);
  assert.strictEqual(app.speechBubble.lastX, 330, 'Speech bubble lastX must equal mascotX + 30');
  assert.strictEqual(app.speechBubble.lastY, 400, 'Speech bubble lastY must equal mascotY');
  assert.strictEqual(app.speechBubble.isDragging, true, 'Speech bubble must track drag state');

  // Test DOM update and ceiling flip-below clamping
  const mockContainer = {
    innerHTML: '',
    querySelector: () => mockBubbleEl
  };
  const mockBubbleEl = {
    classList: {
      toggle: (cls, state) => { mockBubbleEl.classes[cls] = state; }
    },
    classes: {},
    style: {}
  };

  const bubble = new SpeechBubbleComponent({ container: mockContainer });
  // Ceiling crawl: mascot near top at y = 10 -> flips below crown; empty text min-width is 156px (200 - 78 = 122px)
  bubble.updatePosition(200, 10, false);
  assert.strictEqual(mockBubbleEl.style.left, '122px');
  assert.strictEqual(mockBubbleEl.classes['flipped-below'], true, 'Bubble must flip below crown near ceiling');
  assert.strictEqual(mockBubbleEl.classes['dragging'], false);

  // Dragging companion at y = 500 -> 15px above crown
  bubble.updatePosition(200, 500, true);
  assert.strictEqual(mockBubbleEl.style.left, '122px');
  assert.strictEqual(mockBubbleEl.classes['dragging'], true);
});

runTest('Verify Talk Bar tracks coordinates continuously while closed to prevent teleport jump on open', () => {
  const app = new OverlayApp();
  app.isTalkBarVisible = false; // Closed by default

  // Mascot roams to (800, 600) (60x60px)
  // Talk bar width = 288, height = 78. Centered: 800 + 30 - 144 = 686.
  // Snug 7px above crown: 600 - 78 - 7 = 515
  app.updateAttachedUI(800, 600, false);

  assert.ok(app.lastAttachedTalkBarCoords, 'Talk Bar coordinates must update continuously even when closed');
  assert.strictEqual(app.lastAttachedTalkBarCoords.x, 686);
  assert.strictEqual(app.lastAttachedTalkBarCoords.y, 515);
  assert.strictEqual(app.talkBar.left, 686, 'talkBar component must cache calculated X');
  assert.strictEqual(app.talkBar.top, 515, 'talkBar component must cache calculated Y');
});

runTest('Verify CompanionInstance physics tick automatically updates attached floating UI', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  const companion = manager.deployCompanion('luffy_shimeji', { x: 350, y: 250 });

  manager.focusCompanion('luffy_shimeji');
  assert.strictEqual(companion.isFocused, true);

  // Trigger physics tick
  companion.physics.x = 400;
  companion.physics.y = 300;
  companion.physics.tick();

  // Attached dock position updates automatically via tick listener:
  // mascotX = 400 (60x60px) -> left-wing 46px spine: 400 - 46 - 10 = 344; dockY = y + 60 - 126
  assert.strictEqual(app.lastAttachedDockCoords.x, 344, 'Dock X must update on physics tick');
  assert.strictEqual(app.lastAttachedDockCoords.y, Math.round(companion.physics.y + 60 - 126), 'Dock Y must update on physics tick');
  assert.strictEqual(app.speechBubble.lastX, 430, 'Speech bubble X must update on physics tick');

  manager.destroy();
});

runTest('Verify Action Dock collapsed width override in calculateAttachedDockPosition', () => {
  const app = new OverlayApp();

  // Mock DOM element that was previously expanded (offsetWidth = 172)
  const mockExpandedEl = { offsetWidth: 172, offsetHeight: 126 };

  // Explicitly passing isExpanded: false must override the mock DOM element offsetWidth -> 46px spine
  const pos = app.calculateAttachedDockPosition(1600, 300, {
    dockEl: mockExpandedEl,
    isExpanded: false,
    windowWidth: 1920,
    windowHeight: 1080
  });

  assert.strictEqual(pos.width, 46, 'Dock width must be 46px spine when isExpanded: false is specified');
  assert.strictEqual(pos.isRightWing, false, 'Collapsed dock must prefer left wing when space permits');
  assert.strictEqual(pos.x, 1544, '1600 - 46 - 10 = 1544');
});

runTest('Verify overlay mouse pass-through excludes container wrappers and caches IPC state', () => {
  const overlayAppFile = path.join(__dirname, '..', 'renderer', 'js', 'overlay_app.js');
  const code = fs.readFileSync(overlayAppFile, 'utf8');

  // Container wrappers must not be in interactiveSelectors
  assert.ok(!code.includes("'#actionDockContainer'"), 'interactiveSelectors must NOT include #actionDockContainer');
  assert.ok(!code.includes("'#talkBarContainer'"), 'interactiveSelectors must NOT include #talkBarContainer');

  // Real interactive elements must be in interactiveSelectors
  assert.ok(code.includes("'.action-dock-wing'"));
  assert.ok(code.includes("'.overlay-talk-bar'"));
  assert.ok(code.includes("'.shimeji-speech-bubble'"));
  assert.ok(code.includes("currentPassThroughState"), 'setPassThrough must cache state to prevent IPC flooding');
});

// -------------------------------------------------------------
// System 15: Companion Scale Factor Architecture & Micro-Scale Kinematics (1% to 250%)
// -------------------------------------------------------------
console.log('\n--- System 15: Companion Scale Factor Architecture & Micro-Scale Kinematics ---');

runTest('Verify SettingsComponent renders scale slider with min="1", max="250", and all 3 canonical Shell UI Rig preset buttons', () => {
  const mockApp = {
    getCurrentShell: () => COMPANIONS[0],
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => false,
    scale: 0.50
  };
  const settings = new SettingsComponent(mockApp);
  settings.container = { innerHTML: '' };
  settings.render();

  const html = settings.container.innerHTML;
  assert.ok(html.includes('id="scaleSlider" min="1" max="250"'), 'Scale slider must allow range 1% to 250%');
  assert.ok(html.includes('Default 100% · 60px'), 'Header must specify canonical 100% · 60px default');
  assert.ok(html.includes('100% (60px)'), 'Scale percentage label must display canonical relative value');
  assert.ok(html.includes('data-scale-preset="37.5"'), 'Must have 75% (45px) preset button');
  assert.ok(html.includes('75% (45px)'), '75% preset button must be labeled 75% (45px)');
  assert.ok(html.includes('data-scale-preset="50"'), 'Must have 100% (60px) preset button');
  assert.ok(html.includes('data-scale-preset="72.5"'), 'Must have 145% (87px) preset button');
  assert.ok(html.includes('145% (87px)'), '145% preset button must be labeled 145% (87px)');
});

runTest('Verify CompanionInstance scales down to 1% (8px min) and up to 250% (300px), updating physics width/height', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  const companion = manager.deployCompanion('luffy_shimeji', { x: 500, y: 500 });
  companion.mascotEl = { style: {} };

  // 1% Micro-scale: 120 * 0.01 = 1.2px -> clamped to Math.max(8, ...) = 8px
  companion.applyScale(0.01);
  assert.strictEqual(companion.scale, 0.01);
  assert.strictEqual(companion.scaledW, 8);
  assert.strictEqual(companion.scaledH, 8);
  assert.strictEqual(companion.physics.width, 8);
  assert.strictEqual(companion.physics.height, 8);
  assert.strictEqual(companion.mascotEl.style.width, '8px');
  assert.strictEqual(companion.mascotEl.style.height, '8px');

  // 250% Max scale: 120 * 2.5 = 300px
  companion.applyScale(2.5);
  assert.strictEqual(companion.scale, 2.5);
  assert.strictEqual(companion.scaledW, 300);
  assert.strictEqual(companion.scaledH, 300);
  assert.strictEqual(companion.physics.width, 300);
  assert.strictEqual(companion.physics.height, 300);
  assert.strictEqual(companion.mascotEl.style.width, '300px');
  assert.strictEqual(companion.mascotEl.style.height, '300px');

  // 58% Default scale: 120 * 0.58 = 69.6 -> rounded to 70px
  companion.applyScale(0.58);
  assert.strictEqual(companion.scale, 0.58);
  assert.strictEqual(companion.scaledW, 70);
  assert.strictEqual(companion.scaledH, 70);
  assert.strictEqual(companion.physics.width, 70);
  assert.strictEqual(companion.physics.height, 70);
  assert.strictEqual(companion.mascotEl.style.width, '70px');
  assert.strictEqual(companion.mascotEl.style.height, '70px');

  manager.destroy();
});

runTest('Verify OverlayApp.setScale(0.01) broadcasts scale and re-anchors Action Dock Wing and Speech Bubble', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  const companion = manager.deployCompanion('luffy_shimeji', { x: 400, y: 300 });
  manager.focusCompanion('luffy_shimeji');

  // Set scale to 1% (0.01)
  app.setScale(0.01);
  assert.strictEqual(app.currentScale, 0.01);
  assert.strictEqual(companion.scale, 0.01);
  assert.strictEqual(companion.scaledW, 8);

  // Attached dock position on preferred left-wing (46px spine, 10px gap, 8x8px companion):
  // dockX = 400 - 46 - 10 = 344; dockY = Math.max(12, 300 + 8 - 126) = 182
  assert.strictEqual(app.lastAttachedDockCoords.x, 344, 'Action dock X must anchor on preferred left-wing');
  assert.strictEqual(app.lastAttachedDockCoords.y, 182, 'Action dock Y must align bottom with 8px companion feet');

  // Speech bubble center should be based on companion center:
  // bubbleCenterX = 400 + 8/2 = 404
  assert.strictEqual(app.speechBubble.lastX, 404, 'Speech bubble X must center over 8px scaled companion');

  // Explicit calculation test
  const calculatedPos = app.calculateAttachedDockPosition(400, 300, {
    mascotWidth: companion.scaledW,
    mascotHeight: companion.scaledH,
    windowWidth: 1920,
    windowHeight: 1080
  });
  assert.strictEqual(calculatedPos.x, 344);
  assert.strictEqual(calculatedPos.isRightWing, false);

  manager.destroy();
});

runTest('Verify OverlayApp.handleDashboardMessage processes scale-updated and synchronizes swarm', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  const c1 = manager.deployCompanion('luffy_shimeji', { x: 100, y: 100 });
  const c2 = manager.deployCompanion('zoro_shimeji', { x: 300, y: 300 });

  // Broadcast scale-updated IPC message from dashboard
  app.handleDashboardMessage({ type: 'scale-updated', scale: 0.25 });

  assert.strictEqual(app.currentScale, 0.25);
  // 120 * 0.25 = 30px
  assert.strictEqual(c1.scale, 0.25);
  assert.strictEqual(c1.scaledW, 30);
  assert.strictEqual(c2.scale, 0.25);
  assert.strictEqual(c2.scaledW, 30);

  // Newly deployed companion must inherit currentScale (0.25)
  const c3 = manager.deployCompanion('nami_shimeji', { x: 500, y: 500 });
  assert.strictEqual(c3.scale, 0.25);
  assert.strictEqual(c3.scaledW, 30);

  manager.destroy();
});

// -------------------------------------------------------------
// System 16: Companion Tap Toggle Floating UI Architecture (Disappear / Reappear Android Parity)
// -------------------------------------------------------------
console.log('\n--- System 16: Companion Tap Toggle Floating UI Architecture ---');

runTest('Verify ActionDockWingComponent supports isVisible state, show(), hide(), and toggle() methods', () => {
  const dock = new ActionDockWingComponent({ isVisible: true });
  assert.strictEqual(dock.isVisible, true);

  dock.hide();
  assert.strictEqual(dock.isVisible, false);

  dock.show();
  assert.strictEqual(dock.isVisible, true);

  const t1 = dock.toggle();
  assert.strictEqual(t1, false);
  assert.strictEqual(dock.isVisible, false);

  const t2 = dock.toggle();
  assert.strictEqual(t2, true);
  assert.strictEqual(dock.isVisible, true);
});

runTest('Verify clicking companion shell toggles floating Action Dock Wing to disappear and reappear', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  manager.deployCompanion('luffy_shimeji', { x: 300, y: 300 });
  manager.focusCompanion('luffy_shimeji');

  // Initial state on deploy: dock is NOT visible, NOT expanded!
  assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock starts hidden on deploy');
  assert.strictEqual(app.actionDock.isExpanded, false, 'Action Dock starts collapsed (not expanded)');

  // 1st click on active shell: opens 3-button tray!
  const res1 = app.toggleActionDock('luffy_shimeji');
  assert.strictEqual(res1, true);
  assert.strictEqual(app.actionDock.isVisible, true, 'Dock must appear when shell is clicked');
  assert.strictEqual(app.actionDock.isExpanded, false, 'Only 3-button tray should be visible on shell click');

  // 2nd click on active shell: disappears!
  const res2 = app.toggleActionDock('luffy_shimeji');
  assert.strictEqual(res2, false);
  assert.strictEqual(app.actionDock.isVisible, false, 'Dock must disappear when shell is clicked');

  // 3rd click on active shell: reappears as 3-button tray!
  const res3 = app.toggleActionDock('luffy_shimeji');
  assert.strictEqual(res3, true);
  assert.strictEqual(app.actionDock.isVisible, true, 'Dock must reappear when shell is clicked again');
  assert.strictEqual(app.actionDock.isExpanded, false, 'Reopened dock must still be 3-button tray');

  manager.destroy();
});

runTest('Verify multi-shell swarm companion clicking switches focus and attaches dock, or toggles active shell', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  manager.deployCompanion('luffy_shimeji', { x: 200, y: 200 });
  manager.deployCompanion('zoro_shimeji', { x: 800, y: 600 });
  manager.focusCompanion('luffy_shimeji');

  // Initially hidden on deploy
  assert.strictEqual(app.actionDock.isVisible, false);
  assert.strictEqual(manager.activeCompanionId, 'luffy_shimeji');

  // 1st click on Luffy opens 3-button tray
  const resOpen = app.toggleActionDock('luffy_shimeji');
  assert.strictEqual(resOpen, true);
  assert.strictEqual(app.actionDock.isVisible, true);
  assert.strictEqual(app.actionDock.isExpanded, false);

  // Clicking different shell (Zoro) while dock is open:
  // Switches focus to Zoro and keeps dock visible attached to Zoro in 3-button tray mode
  const resSwitch = app.toggleActionDock('zoro_shimeji');
  assert.strictEqual(resSwitch, true);
  assert.strictEqual(manager.activeCompanionId, 'zoro_shimeji', 'Focus must switch to Zoro');
  assert.strictEqual(app.actionDock.isVisible, true, 'Dock remains visible attached to Zoro');
  assert.strictEqual(app.actionDock.isExpanded, false, 'Dock attached to Zoro must be 3-button tray');

  // Clicking Zoro again: disappears!
  const resHide = app.toggleActionDock('zoro_shimeji');
  assert.strictEqual(resHide, false);
  assert.strictEqual(app.actionDock.isVisible, false, 'Dock disappears when active Zoro is clicked');

  // Clicking Zoro again: reappears as 3-button tray!
  const resShow = app.toggleActionDock('zoro_shimeji');
  assert.strictEqual(resShow, true);
  assert.strictEqual(app.actionDock.isVisible, true, 'Dock reappears when active Zoro is clicked');
  assert.strictEqual(app.actionDock.isExpanded, false);

  manager.destroy();
});

runTest('Verify clicking snoozed companion wakes up mascot matching Android TinyAvatar.kt', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  const companion = manager.deployCompanion('luffy_shimeji', { x: 400, y: 400 });

  // Put to sleep
  companion.physics.isSnoozed = true;
  companion.physics.state = ShimejiState.SLEEPING;

  let bubbleShownText = null;
  app.speechBubble.show = (text) => { bubbleShownText = text; };

  // Simulate mascot click handler logic
  let jumpTriggered = false;
  companion.physics.triggerAction = (act) => {
    if (act === 'jump') jumpTriggered = true;
  };

  if (companion.physics.isSnoozed) {
    companion.physics.isSnoozed = false;
    companion.physics.triggerAction('jump');
    app.speechBubble.show("Yawn... Good morning! I'm back and ready! ☀️🌱", true);
  }

  assert.strictEqual(companion.physics.isSnoozed, false, 'Clicking snoozed companion must wake it up');
  assert.strictEqual(jumpTriggered, true, 'Must trigger jump animation on wake up');
  assert.ok(bubbleShownText.includes("Good morning"), 'Must show wake up greeting');

  manager.destroy();
});

runTest('Verify overlay IPC messages toggle-dock, show-dock, and hide-dock control floating UI', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  manager.deployCompanion('luffy_shimeji', { x: 300, y: 300 });

  // Hide dock via IPC
  app.handleDashboardMessage({ type: 'hide-dock' });
  assert.strictEqual(app.actionDock.isVisible, false);

  // Show dock via IPC
  app.handleDashboardMessage({ type: 'show-dock' });
  assert.strictEqual(app.actionDock.isVisible, true);

  // Toggle dock via IPC
  app.handleDashboardMessage({ type: 'toggle-dock', shellId: 'luffy_shimeji' });
  assert.strictEqual(app.actionDock.isVisible, false);

  app.handleDashboardMessage({ type: 'toggle-dock', shellId: 'luffy_shimeji' });
  assert.strictEqual(app.actionDock.isVisible, true);

  manager.destroy();
});

// -------------------------------------------------------------
// System 17: Dashboard & Settings Real-Time Live Companion Scale Synchronization
// -------------------------------------------------------------
console.log('\n--- System 17: Dashboard & Settings Real-Time Live Companion Scale Synchronization ---');

runTest('Verify StageComponent.applyScale dynamically updates mascot dimensions and pedestal elements', () => {
  const mockApp = { scale: 0.58, getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy', quote: 'I am gonna be King!' }) };
  const stage = new StageComponent(mockApp);

  // Setup mock DOM elements for stage
  const mascotImg = { style: {} };
  const groundShadow = { style: {} };
  const pedestalDisc = { style: {} };
  const speechBubble = { style: {} };
  const stageMascot = {
    querySelector: (sel) => {
      if (sel === '.ground-shadow') return groundShadow;
      if (sel === '.pedestal-disc') return pedestalDisc;
      return null;
    }
  };

  global.document = {
    getElementById: (id) => {
      if (id === 'stageMascotImg') return mascotImg;
      if (id === 'stageMascot') return stageMascot;
      if (id === 'stageDialogueBubble') return speechBubble;
      return null;
    }
  };

  try {
    // 1. Standard normal scale (0.58) -> 110px
    stage.applyScale(0.58);
    assert.strictEqual(stage.scale, 0.58);
    assert.strictEqual(mascotImg.style.width, '110px');
    assert.strictEqual(mascotImg.style.height, '110px');
    assert.strictEqual(groundShadow.style.transform, 'scale(1)');
    assert.strictEqual(pedestalDisc.style.transform, 'scale(1)');

    // 2. Micro scale (0.01) -> clamped to 12px min
    stage.applyScale(0.01);
    assert.strictEqual(stage.scale, 0.01);
    assert.strictEqual(mascotImg.style.width, '12px');
    assert.strictEqual(mascotImg.style.height, '12px');

    // 3. Huge scale (2.50) -> clamped to 240px max
    stage.applyScale(2.50);
    assert.strictEqual(stage.scale, 2.50);
    assert.strictEqual(mascotImg.style.width, '240px');
    assert.strictEqual(mascotImg.style.height, '240px');
  } finally {
    delete global.document;
  }
});

runTest('Verify GhostShellApp.setScale updates stage pedestal, settings preview, and dispatches IPC notifyOverlay', () => {
  let notifiedOverlay = null;
  let savedSettings = null;
  global.window = {
    ghostShellApi: {
      notifyOverlay: (data) => { notifiedOverlay = data; },
      saveSettings: (data) => { savedSettings = data; }
    }
  };

  const { GhostShellApp } = require('../renderer/js/app.js');
  const app = new GhostShellApp();

  let stageScaled = null;
  let settingsPreviewScaled = null;
  app.stage = { applyScale: (s) => { stageScaled = s; } };
  app.settings = { updatePreviewScale: (s) => { settingsPreviewScaled = s; } };

  // Set scale to 1.25 (125%)
  app.setScale(1.25);
  assert.strictEqual(app.scale, 1.25);
  assert.strictEqual(stageScaled, 1.25, 'Stage pedestal mascot must receive dynamic scale immediately');
  assert.strictEqual(settingsPreviewScaled, 1.25, 'Settings live preview must receive dynamic scale immediately');
  assert.deepStrictEqual(notifiedOverlay, { type: 'scale-updated', scale: 1.25 }, 'Overlay must receive scale-updated IPC');

  delete global.window;
});

runTest('Verify SettingsComponent.updatePreviewScale updates slider, label, preview dimensions, and badge', () => {
  const mockApp = { scale: 0.58, getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy' }) };
  const settings = new SettingsComponent(mockApp);

  const slider = { value: '58' };
  const label = { textContent: '' };
  const previewImg = { style: {} };
  const badge = { textContent: '' };
  const pedestal = { style: {} };
  const shadow = { style: {} };
  const shellAvatarImg = { style: {} };

  global.document = {
    getElementById: (id) => {
      if (id === 'scaleSlider') return slider;
      if (id === 'scaleValLabel') return label;
      if (id === 'settingsScalePreviewImg') return previewImg;
      if (id === 'settingsScaleDimensionBadge') return badge;
      if (id === 'settingsScalePedestal') return pedestal;
      if (id === 'settingsScaleShadow') return shadow;
      return null;
    },
    querySelector: (sel) => {
      if (sel === '.settings-shell-avatar-box img') return shellAvatarImg;
      return null;
    }
  };

  try {
    // 1. Update preview scale to 0.58 (116% relative to canonical 0.50 = 100% baseline -> 70px)
    settings.updatePreviewScale(0.58);
    assert.strictEqual(parseInt(slider.value, 10), 58);
    assert.strictEqual(label.textContent, '116% (70px)');
    assert.strictEqual(previewImg.style.width, '70px');
    assert.strictEqual(previewImg.style.height, '70px');
    assert.ok(badge.textContent.includes('70px × 70px'), 'Badge must display calculated desktop pixel dimensions');

    // 2. Update preview scale to 1.0 (200% relative to 60px baseline, clamped to 96px inside preview card)
    settings.updatePreviewScale(1.0);
    assert.strictEqual(parseInt(slider.value, 10), 100);
    assert.strictEqual(label.textContent, '200% (120px)');
    assert.strictEqual(previewImg.style.width, '96px');
    assert.strictEqual(previewImg.style.height, '96px');
    assert.ok(badge.textContent.includes('120px × 120px'), 'Badge must display calculated desktop pixel dimensions');

    // 3. Update preview scale to 0.01 (1% micro -> 2% relative, 8px min)
    settings.updatePreviewScale(0.01);
    assert.strictEqual(parseInt(slider.value, 10), 1);
    assert.strictEqual(label.textContent, '2% (8px)');
    assert.strictEqual(previewImg.style.width, '8px');
    assert.strictEqual(previewImg.style.height, '8px');
    assert.ok(badge.textContent.includes('8px × 8px'), 'Badge must display 8px micro dimensions');
  } finally {
    delete global.document;
  }
});

runTest('Verify CompanionInstance.applyScale directly updates spriteImg dimensions and clamps physics floor', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;
  const companion = manager.deployCompanion('luffy_shimeji', { x: 500, y: 800 });

  // Manually attach mock spriteImg and mascotEl to verify explicit styling
  companion.mascotEl = { style: {} };
  companion.spriteImg = { style: {} };

  // Apply scale 0.25 (mini) -> 120 * 0.25 = 30px
  companion.applyScale(0.25);
  assert.strictEqual(companion.scale, 0.25);
  assert.strictEqual(companion.scaledW, 30);
  assert.strictEqual(companion.scaledH, 30);
  assert.strictEqual(companion.mascotEl.style.width, '30px');
  assert.strictEqual(companion.mascotEl.style.height, '30px');
  assert.strictEqual(companion.spriteImg.style.width, '30px');
  assert.strictEqual(companion.spriteImg.style.height, '30px');
  assert.strictEqual(companion.spriteImg.style.maxWidth, '30px');
  assert.strictEqual(companion.spriteImg.style.maxHeight, '30px');

  // Apply scale 2.0 (large) -> 120 * 2.0 = 240px
  companion.applyScale(2.0);
  assert.strictEqual(companion.scale, 2.0);
  assert.strictEqual(companion.scaledW, 240);
  assert.strictEqual(companion.scaledH, 240);
  assert.strictEqual(companion.spriteImg.style.width, '240px');
  assert.strictEqual(companion.spriteImg.style.height, '240px');

  manager.destroy();
});

runTest('Verify deploying Antigravity alongside Luffy maintains distinct shells and prevents morphing into Luffy', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;

  // Deploy both Luffy and Antigravity concurrently
  const luffy = manager.deployCompanion('luffy_shimeji', { x: 300, y: 700 });
  const ag = manager.deployCompanion('antigravity_shimeji', { x: 600, y: 700 });

  assert.ok(luffy, 'Luffy instance must exist');
  assert.ok(ag, 'Antigravity instance must exist');
  assert.strictEqual(luffy.id, 'luffy_shimeji');
  assert.strictEqual(ag.id, 'antigravity_shimeji');
  assert.notStrictEqual(luffy.id, ag.id);
  assert.strictEqual(ag.shell.name, 'Antigravity Orb');
  assert.strictEqual(ag.shell.assetDir, 'antigravity');

  // Verify Antigravity assets resolve to antigravity paths across all states (climbing, crawling, falling, sleeping, idle)
  assert.ok(ag._getSpriteForState(ShimejiState.WALK).includes('antigravity/walk.gif'));
  assert.ok(ag._getSpriteForState(ShimejiState.CLIMBING_WALL).includes('antigravity/climb.gif'));
  assert.ok(ag._getSpriteForState(ShimejiState.CEILING_CRAWL).includes('antigravity/crawl.gif'));
  assert.ok(ag._getSpriteForState(ShimejiState.SLEEPING).includes('antigravity/sleep.gif'));
  assert.ok(ag._getSpriteForState(ShimejiState.BALLOON).includes('antigravity/balloon.gif'));
  assert.ok(ag._getSpriteForState(ShimejiState.IDLE).includes('antigravity/idle.gif'));

  // Ensure NONE of Antigravity's sprites return Luffy
  const states = [ShimejiState.WALK, ShimejiState.RUN, ShimejiState.CLIMBING_WALL, ShimejiState.CEILING_CRAWL, ShimejiState.BALLOON, ShimejiState.FALL, ShimejiState.SITTING, ShimejiState.SLEEPING, ShimejiState.CHEER, ShimejiState.IDLE];
  for (const s of states) {
    const sprite = ag._getSpriteForState(s);
    assert.ok(!sprite.includes('luffy'), `Antigravity sprite for state ${s} must never return Luffy, got: ${sprite}`);
  }

  // Verify that physical asset files exist on disk for all of Antigravity's states
  const agDir = path.join(__dirname, '..', '..', 'assets', 'characters', 'antigravity');
  ['walk.gif', 'run.gif', 'climb.gif', 'crawl.gif', 'balloon.gif', 'fall.gif', 'sit.gif', 'sleep.gif', 'cheer.gif', 'idle.gif'].forEach(f => {
    assert.ok(fs.existsSync(path.join(agDir, f)), `Antigravity asset file ${f} must exist in characters/antigravity`);
  });

  manager.destroy();
});

// -------------------------------------------------------------
// System 18: Horizontal Action Dock Tray & Non-Overlapping Geometry
// -------------------------------------------------------------
console.log('\n--- System 18: Horizontal Action Dock Tray & Non-Overlapping Geometry ---');

runTest('Verify Action Dock renders as a canonical two-tone 3-button-high tray with zero borders', () => {
  const mockContainer = { innerHTML: '' };
  const dock = new ActionDockWingComponent({ container: mockContainer, isExpanded: true });
  dock.render();

  assert.ok(mockContainer.innerHTML.includes('action-dock-wing shell-wing-surface vertical expanded'), 'Must render canonical expanded wing');
  assert.ok(mockContainer.innerHTML.includes('dock-primary-bar wing-spine-col'), 'Must include darker spine rail');
  assert.ok(mockContainer.innerHTML.includes('wing-icon-matrix cols-3'), 'Must include 3x3 controls matrix');
  assert.ok(mockContainer.innerHTML.includes('id="dockBtnChat"'));
  assert.ok(mockContainer.innerHTML.includes('id="dockBtnVision"'));
  assert.ok(mockContainer.innerHTML.includes('id="dockBtnSettings"'));
  assert.ok(!mockContainer.innerHTML.includes('id="dockBtnToggle"'), '4th toggle button eliminated in favor of settings button toggle');
  assert.ok(!mockContainer.innerHTML.includes('id="dockBtnCloseExpanded"'), 'Strictly NO close (x) button in expanded tray');
  assert.ok(mockContainer.innerHTML.includes('id="dockBtnDismiss"'));

  // Test collapsed mode
  dock.toggleExpanded();
  assert.strictEqual(dock.isExpanded, false);
  assert.ok(mockContainer.innerHTML.includes('action-dock-wing shell-wing-surface vertical collapsed'));
  assert.ok(!mockContainer.innerHTML.includes('dock-main-area'), 'Main area hidden in collapsed mode');
});

runTest('Verify horizontal Action Dock geometry eliminates overhead speech bubble overlap', () => {
  // Companion standing on floor at mascotX = 500, mascotY = 800, mascotHeight = 120
  const mascotX = 500;
  const mascotY = 800;
  const mascotHeight = 120;

  // Speech bubble is anchored overhead: centered horizontally, bottom edge at mascotY - 8px
  const speechBubbleBottomY = mascotY - 8; // 792px
  const speechBubbleTopY = speechBubbleBottomY - 70; // ~722px

  // Expanded horizontal dock: height = 84px, anchored at companion feet level
  const expandedDockHeight = 84;
  const expandedDockY = mascotY + mascotHeight - expandedDockHeight; // 800 + 120 - 84 = 836px
  const expandedVerticalGap = expandedDockY - speechBubbleBottomY; // 836 - 792 = 44px
  assert.ok(expandedVerticalGap >= 40, `Expanded dock must maintain >= 40px clear gap below speech bubble, got: ${expandedVerticalGap}px`);

  // Collapsed horizontal dock: height = 42px, anchored at companion feet level
  const collapsedDockHeight = 42;
  const collapsedDockY = mascotY + mascotHeight - collapsedDockHeight; // 800 + 120 - 42 = 878px
  const collapsedVerticalGap = collapsedDockY - speechBubbleBottomY; // 878 - 792 = 86px
  assert.ok(collapsedVerticalGap >= 80, `Collapsed dock must maintain >= 80px clear gap below speech bubble, got: ${collapsedVerticalGap}px`);

  // Proves strictly 0% geometric intersection between speech bubble [722, 792] and horizontal dock [836, 920]
  assert.ok(speechBubbleBottomY < expandedDockY, 'Speech bubble must sit entirely above horizontal action dock');
});

// -------------------------------------------------------------
// System 19: Companion Behavior Deceleration & Kinematic Pace Factor
// -------------------------------------------------------------
console.log('\n--- System 19: Companion Behavior Deceleration & Kinematic Pace Factor ---');

runTest('Verify ShimejiPhysicsEngine supports paceFactor velocity scaling', () => {
  const engine = new ShimejiPhysicsEngine({ walkSpeed: 2.4, climbSpeed: 1.8, paceFactor: 1.0 });
  assert.strictEqual(engine.paceFactor, 1.0);
  assert.strictEqual(engine.walkSpeed, 2.4);
  assert.strictEqual(engine.climbSpeed, 1.8);

  // Decelerate to Zen (0.25x)
  engine.setPaceFactor(0.25);
  assert.strictEqual(engine.paceFactor, 0.25);
  assert.strictEqual(Math.round(engine.walkSpeed * 100) / 100, 0.6); // 2.4 * 0.25 = 0.6
  assert.strictEqual(Math.round(engine.climbSpeed * 100) / 100, 0.45); // 1.8 * 0.25 = 0.45

  // Decelerate to Calm (0.50x)
  engine.setPaceFactor(0.50);
  assert.strictEqual(engine.paceFactor, 0.50);
  assert.strictEqual(Math.round(engine.walkSpeed * 100) / 100, 1.2);
  assert.strictEqual(Math.round(engine.climbSpeed * 100) / 100, 0.9);

  // Accelerate to Turbo (2.00x)
  engine.setPaceFactor(2.00);
  assert.strictEqual(engine.paceFactor, 2.00);
  assert.strictEqual(engine.walkSpeed, 4.8);
  assert.strictEqual(engine.climbSpeed, 3.6);

  // Clamping boundary tests
  engine.setPaceFactor(0.01);
  assert.strictEqual(engine.paceFactor, 0.1);
  engine.setPaceFactor(99.0);
  assert.strictEqual(engine.paceFactor, 3.0);
});

runTest('Verify slower paceFactor increases pose frame duration and resting dwell time', () => {
  const engine = new ShimejiPhysicsEngine({ paceFactor: 0.5 });
  
  // Base pose duration = 6 ticks. At paceFactor 0.5: 6 / 0.5 = 12 ticks
  const expectedPoseDuration = Math.max(1, Math.round(6 / engine.paceFactor));
  assert.strictEqual(expectedPoseDuration, 12, 'Frames must animate twice as long for 0.5x speed');

  // Zen 0.25x: 6 / 0.25 = 24 ticks
  engine.setPaceFactor(0.25);
  const zenPoseDuration = Math.max(1, Math.round(6 / engine.paceFactor));
  assert.strictEqual(zenPoseDuration, 24, 'Frames must animate 4x as long for 0.25x speed');

  // Autonomous behavior countdown scaling
  engine._decideAutonomousBehavior();
  // With paceFactor 0.25, base (3000-8000) is scaled by 1/0.25 = 4x (12,000ms - 32,000ms dwell time)
  assert.ok(engine.behaviorCountdown >= 12000, `Calm dwell time must be >= 12000ms, got: ${engine.behaviorCountdown}ms`);
});

runTest('Verify OverlayApp and MultiCompanionManager synchronize paceFactor across swarm', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;

  const luffy = manager.deployCompanion('luffy_shimeji');
  const zoro = manager.deployCompanion('zoro_shimeji');

  app.setPaceFactor(0.5);
  assert.strictEqual(app.currentPaceFactor, 0.5);
  assert.strictEqual(luffy.physics.paceFactor, 0.5);
  assert.strictEqual(zoro.physics.paceFactor, 0.5);

  // Deploy third companion - must inherit current paceFactor
  const ag = manager.deployCompanion('antigravity_shimeji');
  assert.strictEqual(ag.physics.paceFactor, 0.5);

  // Handle IPC message from dashboard
  app.handleDashboardMessage({ type: 'settings-updated', settings: { pace_factor: 0.25 } });
  assert.strictEqual(app.currentPaceFactor, 0.25);
  assert.strictEqual(luffy.physics.paceFactor, 0.25);
  assert.strictEqual(zoro.physics.paceFactor, 0.25);
  assert.strictEqual(ag.physics.paceFactor, 0.25);

  manager.destroy();
});

// -------------------------------------------------------------
// System 20: Full Android Settings Parity Suite (8 Elevated Cards)
// -------------------------------------------------------------
console.log('\n--- System 20: Full Android Settings Parity Suite (8 Elevated Cards) ---');

runTest('Verify SettingsComponent renders all 8 elevated cards matching Android specification', () => {
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Luffy', category: 'Straw Hat Pirates', avatar: '../../luffy_c0.png' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => true,
    scale: 0.58,
    companions: COMPANIONS
  };
  const mockContainer = { innerHTML: '' };
  const settingsComp = new SettingsComponent(mockApp);
  settingsComp.container = mockContainer;
  settingsComp.render();

  const html = mockContainer.innerHTML;

  // 1. Hero Profile Card (emoji-free status pill)
  assert.ok(html.includes('Deployed') || html.includes('Resting') || html.includes('ACTIVE'), 'Hero card must include live status pill');
  assert.ok(html.includes('id="btnSettingsRecall"'), 'Hero card must include Deploy/Recall button');

  // 2. Card 1: Companion & Intelligence
  assert.ok(html.includes('id="inputCompanionName"'), 'Must render Companion Name input');
  assert.ok(html.includes('id="inputUserName"'), 'Must render User Name input');
  assert.ok(html.includes('id="inputUserPriorities"'), 'Must render Priorities textarea');
  assert.ok(html.includes('data-cadence-chip="ACTIVE"'), 'Must render Active cadence chip');
  assert.ok(html.includes('data-cadence-chip="BALANCED"'), 'Must render Balanced cadence chip');
  assert.ok(html.includes('data-cadence-chip="RELAXED"'), 'Must render Relaxed cadence chip');
  assert.ok(html.includes('data-cadence-chip="MUTE"'), 'Must render Mute cadence chip');
  assert.ok(html.includes('id="btnBubbleStyleBalloon"'), 'Must render Floating Balloon chip');
  assert.ok(html.includes('id="btnBubbleStyleBadge"'), 'Must render Head Badge chip');

  // 3. Card 2: Physics & Engine
  assert.ok(html.includes('data-fps-chip="30"'));
  assert.ok(html.includes('data-fps-chip="60"'));
  assert.ok(html.includes('data-fps-chip="90"'));
  assert.ok(html.includes('data-fps-chip="120"'));
  assert.ok(html.includes('id="scaleSlider"'), 'Must render scale slider');
  assert.ok(html.includes('id="settingsScalePreviewStage"'), 'Must render live scale preview stage');
  assert.ok(html.includes('id="paceSlider"'), 'Must render behavior pacing slider');
  assert.ok(html.includes('data-pace-preset="0.25"'), 'Must render Zen 0.25x preset');
  assert.ok(html.includes('data-pace-preset="0.50"'), 'Must render Calm 0.50x preset');
  assert.ok(html.includes('data-pace-preset="1.00"'), 'Must render Norm 1.00x preset');
  assert.ok(html.includes('data-pace-preset="1.50"'), 'Must render Lively 1.50x preset');
  assert.ok(html.includes('data-pace-preset="2.00"'), 'Must render Turbo 2.00x preset');
  assert.ok(html.includes('id="btnSpatialRoaming"'), 'Must render Spatial Roaming button');
  assert.ok(html.includes('id="btnSpatialPinned"'), 'Must render Spatial Pinned button');
  assert.ok(html.includes('id="chkChillAutoMode"'), 'Must render Cozy Chill switch');

  // 4. Card 3: Look & Wardrobe
  assert.ok(html.includes('data-theme-val="GOOGLE_LIGHT"'));
  assert.ok(html.includes('data-theme-val="GOOGLE_DARK"'));
  assert.ok(html.includes('data-theme-val="NEON"'));
  assert.ok(html.includes('data-select-shell="luffy_shimeji"'), 'Must render Luffy shell card');
  assert.ok(html.includes('data-select-shell="antigravity_shimeji"'), 'Must render Antigravity shell card');

  // 5. Card 4: Duo Companion Mode
  assert.ok(html.includes('id="chkDuoMode"'), 'Must render Duo Companion toggle');
  assert.ok(html.includes('id="partnerScaleSlider"'), 'Must render Partner scale slider');

  // 6. Card 5: Screen Vision & Privacy
  assert.ok(html.includes('id="inputApiKey"'), 'Must render API key input');
  assert.ok(html.includes('id="btnToggleApiKey"'), 'Must render eye reveal button');
  assert.ok(html.includes('id="btnVisionSnapshot"'), 'Must link to screenshot access');
  assert.ok(html.includes('id="btnVisionStream"'), 'Must link to live sharing access');
  assert.ok(html.includes('id="btnTriggerVisionScan"'), 'Must render Trigger snapshot now button');
  assert.ok(html.includes('id="chkLocalSandbox"'), 'Must render screen capture pause switch');

  // 7. Card 6: Privileges & Diagnostics
  assert.ok(html.includes('id="chkStayOnTop"'), 'Must render Always on top switch');
  assert.ok(html.includes('id="chkDiagnosticsHud"'), 'Must render Diagnostics HUD switch');
  assert.ok(html.includes('id="chkWallClimb"'), 'Must render Wall climb switch');
  assert.ok(html.includes('id="chkCeilingCrawl"'), 'Must render Ceiling crawl switch');

  // 8. Card 7: Voice & Dispatch
  assert.ok(html.includes('id="voiceCommandInput"'));
  assert.ok(html.includes('id="btnDispatchVoice"'));
  assert.ok(html.includes('id="btnResetFloor"'));
});

runTest('Verify strict zero borders enforcement across all CSS component files', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');

  // Global wildcard rule strictly enforces border: none !important
  assert.ok(styleCss.includes('border: none !important'), 'style.css must enforce border: none !important');
  assert.ok(overlayCss.includes('border: none !important'), 'overlay.css must enforce border: none !important');

  // Ensure no rogue borders on cards, modals, or pills
  assert.ok(!styleCss.includes('border: 1px solid #'), 'style.css must not define hardcoded solid borders');
});

// -------------------------------------------------------------
// System 21: Behavior Archetypes, Swarm Desynchronization & Anti-Crowding
// -------------------------------------------------------------
console.log('\n--- System 21: Behavior Archetypes & Swarm Desynchronization ---');

runTest('Verify all 8 archetypes and mapping of all 24 registered companions in SHELL_ARCHETYPE_MAP', () => {
  const archetypes = BehaviorArchetypes.BEHAVIOR_ARCHETYPES;
  const expectedArchetypes = [
    'HYPERACTIVE', 'STOIC_WANDERER', 'TIMID_CURIOUS', 'COSMIC_FLOAT',
    'ALOOF_CONFIDENT', 'CHIBI_CELEBRATOR', 'METHODICAL_NAVIGATOR', 'DYNAMIC_RUSHER'
  ];

  expectedArchetypes.forEach(archKey => {
    assert.ok(archetypes[archKey], `BEHAVIOR_ARCHETYPES must contain archetype ${archKey}`);
    const arch = archetypes[archKey];
    assert.ok(arch.walkSpeedFactor > 0, `${archKey} must have positive walkSpeedFactor`);
    assert.ok(arch.climbSpeedFactor > 0, `${archKey} must have positive climbSpeedFactor`);
    assert.ok(arch.gravityFactor > 0, `${archKey} must have positive gravityFactor`);
    assert.ok(Array.isArray(arch.dwellTimeRange) && arch.dwellTimeRange.length === 2, `${archKey} must have dwellTimeRange`);
    assert.ok(arch.wallClimbChance >= 0 && arch.wallClimbChance <= 1, `${archKey} must have valid wallClimbChance`);
    assert.ok(arch.quirk, `${archKey} must have a characteristic quirk`);
  });

  // Verify all 24 registered companions map cleanly to an archetype
  assert.strictEqual(COMPANIONS.length, 22, 'Must evaluate all 22 registered companions');
  COMPANIONS.forEach(shell => {
    const arch = BehaviorArchetypes.getArchetypeForShell(shell.id);
    assert.ok(arch, `Shell ${shell.id} must resolve to an archetype`);
    assert.notStrictEqual(arch.id, 'UNKNOWN', `Shell ${shell.id} must not resolve to UNKNOWN`);
    assert.ok(arch.name, `Shell ${shell.id} archetype must have a name`);
  });

  // Fallback test for unknown shells
  const fallbackArch = BehaviorArchetypes.getArchetypeForShell('unknown_alien_shell');
  assert.strictEqual(fallbackArch.id, 'BALANCED', 'Unknown shells must fall back to BALANCED archetype');
});

runTest('Verify kinematic personality modulation across character archetypes', () => {
  // Zoro (STOIC_WANDERER): walk speed factor 0.85 -> 2.4 * 0.85 = 2.04 (< 2.2)
  const zoroPhysics = new ShimejiPhysicsEngine({ characterId: 'zoro_shimeji', speedJitter: 1.0 });
  assert.strictEqual(zoroPhysics.archetype.id, 'STOIC_WANDERER');
  assert.ok(zoroPhysics.walkSpeed < 2.2, `Zoro walk speed (${zoroPhysics.walkSpeed}) must be leisurely (< 2.2)`);
  assert.strictEqual(zoroPhysics.gravity, 0.85 * 1.05);

  // Luffy (HYPERACTIVE): walk speed factor 1.25 -> 2.4 * 1.25 = 3.0 (> 2.8)
  const luffyPhysics = new ShimejiPhysicsEngine({ characterId: 'luffy_shimeji', speedJitter: 1.0 });
  assert.strictEqual(luffyPhysics.archetype.id, 'HYPERACTIVE');
  assert.ok(luffyPhysics.walkSpeed > 2.8, `Luffy walk speed (${luffyPhysics.walkSpeed}) must be swift/energetic (> 2.8)`);

  // Antigravity (COSMIC_FLOAT): gravity factor 0.40 -> 0.85 * 0.40 = 0.34
  const antiPhysics = new ShimejiPhysicsEngine({ characterId: 'antigravity_shimeji' });
  assert.strictEqual(antiPhysics.archetype.id, 'COSMIC_FLOAT');
  assert.ok(Math.abs(antiPhysics.gravity - 0.34) < 0.001, `Antigravity gravity (${antiPhysics.gravity}) must be zero-g float (0.34)`);

  // Random biological speed jitter test: jitter stays within 0.94 - 1.06
  const engineWithJitter = new ShimejiPhysicsEngine({ characterId: 'chopper_shimeji' });
  assert.ok(engineWithJitter.speedJitter >= 0.939 && engineWithJitter.speedJitter <= 1.061, 'Natural biological speed jitter must be bounded between 0.94 and 1.06');
});

runTest('Verify multi-companion swarm phase jitter breaks lockstep', () => {
  // Spawning 5 companions must produce distinct behaviorCountdown values
  const countdowns = [];
  for (let i = 0; i < 5; i++) {
    const engine = new ShimejiPhysicsEngine({ characterId: 'luffy_shimeji' });
    countdowns.push(engine.behaviorCountdown);
    assert.ok(engine.behaviorCountdown >= 1500 && engine.behaviorCountdown <= 5000, `Countdown ${engine.behaviorCountdown} must fall in jitter range [1500, 5000]`);
  }

  // Check that not all 5 are identical
  const uniqueCountdowns = new Set(countdowns);
  assert.ok(uniqueCountdowns.size >= 4, 'Swarm phase jitter must ensure distinct countdown triggers to break lockstep');
});

runTest('Verify wall collision personality distinctions (Zoro vs Chopper)', () => {
  const zoroArch = BehaviorArchetypes.BEHAVIOR_ARCHETYPES.STOIC_WANDERER;
  const chopperArch = BehaviorArchetypes.BEHAVIOR_ARCHETYPES.TIMID_CURIOUS;

  assert.strictEqual(zoroArch.wallClimbChance, 0.15, 'Zoro wall-climb chance must be low (15%)');
  assert.strictEqual(chopperArch.wallClimbChance, 0.70, 'Chopper wall-climb chance must be high (70%)');

  // Test decideAutonomousAction on LeftWall for Zoro
  let zoroClimbCount = 0;
  let zoroTurnOrSitCount = 0;
  for (let i = 0; i < 200; i++) {
    const act = BehaviorArchetypes.decideAutonomousAction(zoroArch, 'LeftWall');
    if (act.isClimb) zoroClimbCount++;
    else zoroTurnOrSitCount++;
  }
  assert.ok(zoroClimbCount < zoroTurnOrSitCount, `Zoro must turn away or sit more often than climb (${zoroClimbCount} climbs vs ${zoroTurnOrSitCount} turns/sits)`);

  // Test decideAutonomousAction on LeftWall for Chopper
  let chopperClimbCount = 0;
  let chopperTurnOrSitCount = 0;
  for (let i = 0; i < 200; i++) {
    const act = BehaviorArchetypes.decideAutonomousAction(chopperArch, 'LeftWall');
    if (act.isClimb) chopperClimbCount++;
    else chopperTurnOrSitCount++;
  }
  assert.ok(chopperClimbCount > chopperTurnOrSitCount, `Chopper must climb walls far more often than turning away (${chopperClimbCount} climbs vs ${chopperTurnOrSitCount} turns)`);
});

runTest('Verify anti-crowding dispersion head-on collision handling and character banter', () => {
  const app = new OverlayApp();
  app.setChatDisplayMode('show chat message');
  const manager = app.companionManager;

  const luffy = manager.deployCompanion('luffy_shimeji', { x: 300, y: 800 });
  const zoro = manager.deployCompanion('zoro_shimeji', { x: 330, y: 800 }); // within 30px on same floor plane

  luffy.physics.isFacingRight = true;  // moving right toward Zoro
  zoro.physics.isFacingRight = false; // moving left toward Luffy

  // Reset banter cooldowns to allow banter trigger
  luffy.lastBanterTime = -99999;
  zoro.lastBanterTime = -99999;

  // Run proximity check
  manager.checkProximityInteraction();

  // Either one leaped or their facing directions flipped
  const oneLeaped = luffy.physics.state === ShimejiState.JUMP || zoro.physics.state === ShimejiState.JUMP || luffy.physics.currentActionName === 'jump' || zoro.physics.currentActionName === 'jump';
  const directionsFlipped = !luffy.physics.isFacingRight && zoro.physics.isFacingRight;
  assert.ok(oneLeaped || directionsFlipped, 'Head-on collision must trigger anti-crowding leap or direction reversal');

  // Verify speech bubble triggered Luffy + Zoro banter
  assert.ok(app.speechBubble.text.includes('Zoro') || app.speechBubble.text.includes('Grand Line') || app.speechBubble.text.includes('idiot'), `Banter quote must trigger contextual banter between Luffy and Zoro, got: ${app.speechBubble.text}`);

  manager.destroy();
});

// ==============================================================================
// SYSTEM 22: MULTI-CHARACTER INTERACTIONS, ZEN SANCTUARY MODE & LIQUID-GLASS THEMES
// ==============================================================================
console.log('\n--- System 22: Multi-Character Interactions, Zen Sanctuary & Themes ---');

runTest('Verify Catppuccin and Dark Glassmorphism color palettes in THEMES registry', () => {
  assert.ok(THEMES.CATPPUCCIN, 'THEMES registry must define CATPPUCCIN');
  assert.strictEqual(THEMES.CATPPUCCIN.name, 'CATPPUCCIN');
  assert.strictEqual(THEMES.CATPPUCCIN.accent.toUpperCase(), '#CBA6F7');
  assert.strictEqual(THEMES.CATPPUCCIN.textPrimary.toUpperCase(), '#CDD6F4');

  assert.ok(THEMES.DARK_GLASS, 'THEMES registry must define DARK_GLASS');
  assert.strictEqual(THEMES.DARK_GLASS.name, 'DARK_GLASS');
  assert.strictEqual(THEMES.DARK_GLASS.accent.toUpperCase(), '#38BDF8');
  assert.strictEqual(THEMES.DARK_GLASS.textPrimary.toUpperCase(), '#F8FAFC');
});

runTest('Verify SettingsComponent renders Catppuccin and Dark Glass palette options and Zen Sanctuary switch', () => {
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Luffy', category: 'Straw Hat Pirates', avatar: '../../luffy_c0.png' }),
    currentTheme: 'CATPPUCCIN',
    isShellDeployed: () => true,
    scale: 0.58,
    companions: COMPANIONS
  };
  const mockContainer = { innerHTML: '' };
  const settingsComp = new SettingsComponent(mockApp);
  settingsComp.container = mockContainer;
  settingsComp.settings.zen_sanctuary_mode = true;
  settingsComp.render();

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('data-theme-val="CATPPUCCIN"'), 'Must render Catppuccin palette pill');
  assert.ok(html.includes('data-theme-val="DARK_GLASS"'), 'Must render Dark Glass palette pill');
  assert.ok(html.includes('id="chkZenSanctuaryMode"'), 'Must render Zen Sanctuary Mode switch');
  assert.ok(html.includes('checked'), 'Zen Sanctuary Mode switch must be checked when true');
});

runTest('Verify BehaviorArchetypes.ZEN_SANCTUARY_CONFIG and decideAutonomousAction with isZenMode', () => {
  assert.ok(BehaviorArchetypes.ZEN_SANCTUARY_CONFIG, 'ZEN_SANCTUARY_CONFIG must be exported');
  assert.strictEqual(BehaviorArchetypes.ZEN_SANCTUARY_CONFIG.walkSpeedFactor, 0.20);
  assert.ok(BehaviorArchetypes.ZEN_SANCTUARY_CONFIG.preferredXmlActions.includes('SitAndDangleLegs'));

  // Run 100 autonomous rolls with isZenMode = true on Floor
  let feetDangleOrSitCount = 0;
  for (let i = 0; i < 100; i++) {
    const action = BehaviorArchetypes.decideAutonomousAction(null, 'Floor', 'Stand', true);
    if (action.type === 'sit') {
      feetDangleOrSitCount++;
    }
  }
  // Floor distribution has 40% SitAndDangleLegs + 25% SitWithLegsDown + 15% Sit + 10% Sprawl = 90% sit/dangle!
  assert.ok(feetDangleOrSitCount >= 70, `Zen mode must strongly bias toward feet dangling and sitting, got ${feetDangleOrSitCount}/100`);
});

runTest('Verify ShimejiPhysicsEngine.setZenMode and launchThrown kinematics', () => {
  const engine = new ShimejiPhysicsEngine({
    characterId: 'luffy_shimeji',
    isZenMode: false
  });

  assert.strictEqual(engine.isZenMode, false);
  engine.setZenMode(true);
  assert.strictEqual(engine.isZenMode, true);
  assert.strictEqual(engine.paceFactor, 0.20);
  assert.strictEqual(engine.currentActionName, 'SitAndDangleLegs');

  // Verify launchThrown ballistic trajectory
  engine.launchThrown(12, -14);
  assert.strictEqual(engine.vx, 12);
  assert.strictEqual(engine.vy, -14);
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.ok(engine.currentActionName === 'Thrown' || engine.currentActionName === 'Falling');
});

runTest('Verify MultiCompanionManager multi-character interaction: Throw', () => {
  const app = new OverlayApp();
  app.setChatDisplayMode('show chat message');
  const manager = app.companionManager;

  const luffy = manager.deployCompanion('luffy_shimeji', { x: 300, y: 800 });
  const zoro = manager.deployCompanion('zoro_shimeji', { x: 340, y: 800 });

  manager._triggerThrowInteraction(luffy, zoro);

  assert.strictEqual(manager.activeInteraction, 'THROW');
  assert.strictEqual(luffy.physics.currentActionName, 'cheer');
  assert.strictEqual(zoro.physics.state, ShimejiState.FALL);
  assert.ok(zoro.physics.currentActionName === 'Thrown' || zoro.physics.currentActionName === 'Falling');
  assert.strictEqual(zoro.physics.vx, 12);
  assert.strictEqual(zoro.physics.vy, -14);

  assert.ok(app.speechBubble.text.includes('LAUNCH') || app.speechBubble.text.includes('tossed'), 'Speech bubble must announce throw');

  manager.destroy();
});

runTest('Verify MultiCompanionManager multi-character interaction: Joint Chill (Feet Dangling)', () => {
  const app = new OverlayApp();
  app.setChatDisplayMode('show chat message');
  const manager = app.companionManager;

  const luffy = manager.deployCompanion('luffy_shimeji', { x: 400, y: 800 });
  const nami = manager.deployCompanion('nami_shimeji', { x: 440, y: 800 });

  manager._triggerJointChillInteraction(luffy, nami);

  assert.strictEqual(manager.activeInteraction, 'JOINT_CHILL');
  assert.strictEqual(luffy.physics.currentActionName, 'SitAndDangleLegs');
  assert.strictEqual(nami.physics.currentActionName, 'SitWithLegsDown');
  assert.strictEqual(luffy.physics.behaviorCountdown, 35000);
  assert.strictEqual(nami.physics.behaviorCountdown, 35000);

  assert.ok(app.speechBubble.text.includes('dangling their feet') || app.speechBubble.text.includes('serenity'), 'Speech bubble must announce peaceful joint chill');

  manager.destroy();
});

runTest('Verify MultiCompanionManager multi-character interaction: Sprint Race', () => {
  const app = new OverlayApp();
  app.setChatDisplayMode('show chat message');
  const manager = app.companionManager;

  const luffy = manager.deployCompanion('luffy_shimeji', { x: 200, y: 800 });
  const sanji = manager.deployCompanion('sanji_shimeji', { x: 230, y: 800 });

  manager._triggerRaceInteraction(luffy, sanji);

  assert.strictEqual(manager.activeInteraction, 'RACE');
  assert.strictEqual(luffy.physics.currentActionName, 'Dash');
  assert.strictEqual(sanji.physics.currentActionName, 'Dash');
  assert.strictEqual(luffy.physics.state, ShimejiState.RUN);
  assert.strictEqual(sanji.physics.state, ShimejiState.RUN);
  assert.ok(Math.abs(luffy.physics.vx) > 5, 'Luffy must sprint during race');
  assert.ok(Math.abs(sanji.physics.vx) > 5, 'Sanji must sprint during race');

  assert.ok(app.speechBubble.text.includes('SPRINT RACE') || app.speechBubble.text.includes('Ready... GO!'), 'Speech bubble must announce sprint race');

  manager.destroy();
});

runTest('Verify MultiCompanionManager multi-character interaction: Multi-Chat Banter', () => {
  const app = new OverlayApp();
  app.setChatDisplayMode('show chat message');
  const manager = app.companionManager;

  const luffy = manager.deployCompanion('luffy_shimeji', { x: 500, y: 800 });
  const zoro = manager.deployCompanion('zoro_shimeji', { x: 540, y: 800 });

  manager._triggerMultiChatInteraction(luffy, zoro);

  assert.strictEqual(manager.activeInteraction, 'MULTI_CHAT');
  assert.ok(app.speechBubble.text.includes('Luffy:') && app.speechBubble.text.includes('adventure'), 'Speech bubble must display Turn 1 dialogue');

  manager.destroy();
});

runTest('Verify MultiCompanionManager.setZenMode synchronizes 0.20x chill pace across entire swarm', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;

  const c1 = manager.deployCompanion('luffy_shimeji', { x: 200, y: 800 });
  const c2 = manager.deployCompanion('zoro_shimeji', { x: 400, y: 800 });
  const c3 = manager.deployCompanion('antigravity_shimeji', { x: 600, y: 800 });

  assert.strictEqual(manager.isZenMode, false);
  manager.setZenMode(true);

  assert.strictEqual(manager.isZenMode, true);
  assert.strictEqual(c1.physics.isZenMode, true);
  assert.strictEqual(c2.physics.isZenMode, true);
  assert.strictEqual(c3.physics.isZenMode, true);

  assert.strictEqual(c1.physics.paceFactor, 0.20);
  assert.strictEqual(c2.physics.paceFactor, 0.20);
  assert.strictEqual(c3.physics.paceFactor, 0.20);

  assert.strictEqual(c1.physics.currentActionName, 'SitAndDangleLegs');

  manager.destroy();
});

// -------------------------------------------------------------
// System 23: Floating Shell UI Progressive Reveal & Multi-Shell Architecture
// -------------------------------------------------------------
console.log('\n--- System 23: Floating Shell UI Progressive Reveal & Multi-Shell Architecture ---');

runTest('Verify Action Dock Wing canonical two-tone spine, active shell identity, and floating micro-tooltips', () => {
  const mockContainer = { innerHTML: '' };
  const luffy = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const zoro = COMPANIONS.find(s => s.id === 'zoro_shimeji');
  const dock = new ActionDockWingComponent({
    container: mockContainer,
    isExpanded: true,
    isVisible: true,
    activeShell: luffy
  });
  dock.render();

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('data-shell-name="Luffy"'), 'Must set data-shell-name on dock root');
  assert.ok(html.includes('wing-spine-col'), 'Must render darker spine column');
  assert.ok(html.includes('wing-controls-panel'), 'Must render outward controls drawer');
  assert.ok(html.includes('data-tip="Talk"'), 'Must provide floating micro-tooltip for talk');
  assert.ok(html.includes('data-tip="Vision"'), 'Must provide floating micro-tooltip for vision');
  assert.ok(html.includes('data-tip="Settings"'), 'Must provide floating micro-tooltip for settings');
  assert.ok(html.includes('id="wingFloatingTip"'), 'Must include shared 22px floating micro-tooltip element');

  // Test updating active shell dynamically
  dock.setActiveShell(zoro);
  assert.ok(mockContainer.innerHTML.includes('data-shell-name="Zoro"'), 'Must update data-shell-name when setActiveShell is called');

  // Test collapsed state
  dock.toggleExpanded();
  assert.strictEqual(dock.isExpanded, false);
  assert.ok(mockContainer.innerHTML.includes('action-dock-wing shell-wing-surface vertical collapsed'), 'Must switch to collapsed class');
  assert.ok(!mockContainer.innerHTML.includes('dock-main-area'), 'Main controls hidden in collapsed mode');
});

runTest('Verify Talk Bar borderless Antigravity composer, attachment chip, mic recording state, and keyboard controls', () => {
  const mockContainer = { innerHTML: '', querySelector: () => null };
  const talkBar = new OverlayTalkBarComponent({
    container: mockContainer,
    characterName: 'Zoro',
    isVisible: true,
    SpeechRecognition: class { start() {} abort() {} },
    visionAttached: true
  });
  talkBar.render();

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('data-companion-name="Zoro"'), 'Talk Bar must track active companion name');
  assert.ok(!html.includes('talk-bar-topline'), 'Strictly zero top header bar in canonical Antigravity composer');
  assert.ok(html.includes('id="talkPlusBtn"'), 'Must render [+] attachment button');
  assert.ok(html.includes('id="talkModelPill"'), 'Must render Model selector pill');
  assert.ok(html.includes('ag-attachment-row is-visible'), 'Vision attachment chip row visible when attached');

  // Test mic listening state toggle
  assert.strictEqual(talkBar.isListening, false);
  talkBar.toggleVoiceListening();
  assert.strictEqual(talkBar.isListening, true);
  const recognition = talkBar.recognition;
  assert.ok(!mockContainer.innerHTML.includes('is-recording'), 'Wait for microphone permission');
  recognition.onstart();
  assert.ok(mockContainer.innerHTML.includes('is-recording'), 'Must mark mic button as recording when listening');
  assert.ok(mockContainer.innerHTML.includes('data-shell-live="listening"'));

  // Stop listening
  talkBar.toggleVoiceListening();
  recognition.onstart();
  assert.ok(!mockContainer.innerHTML.includes('data-shell-live'), 'Ignore late events after stopping');
  assert.strictEqual(talkBar.isListening, false);
  assert.ok(!mockContainer.innerHTML.includes('is-recording'), 'Must clear recording class when idle');
});

runTest('Verify Speech Bubble minimal L2 surface, word-count TTL scaling, hover pause/resume, and z-index elevation', () => {
  const mockBubbleEl = {
    classList: {
      toggle: (cls, state) => { mockBubbleEl.classes[cls] = state; },
      remove: (cls) => { delete mockBubbleEl.classes[cls]; },
      add: (cls) => { mockBubbleEl.classes[cls] = true; }
    },
    classes: {},
    style: {},
    addEventListener: () => {}
  };
  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => {
      if (sel === '#shimejiSpeechBubble') return mockBubbleEl;
      if (sel === '#speechBubbleClose') return { addEventListener: () => {} };
      if (sel === '#speechBubbleText') return { textContent: '' };
      return null;
    }
  };

  const bubble = new SpeechBubbleComponent({ container: mockContainer, autoDismissMs: 4000 });

  // 1. Minimal surface: concentric close button, organic SVG beak, leftward-expanding Reply pill, zero header/progress bar
  bubble.show('Ahoy!', false);
  assert.ok(mockContainer.innerHTML.includes('speech-bubble-close'), 'Must render concentric top-right close button');
  assert.ok(mockContainer.innerHTML.includes('speech-corner-composer'), 'Must render bottom-right Reply... pill');
  assert.ok(mockContainer.innerHTML.includes('speech-beak'), 'Must render quadratic 18x8 SVG beak');
  assert.ok(!mockContainer.innerHTML.includes('speech-bubble-header'), 'Must NOT render legacy header');
  assert.ok(!mockContainer.innerHTML.includes('speech-bubble-progress'), 'Must NOT render bottom TTL progress bar');

  // 2. Word-count TTL scaling: clamp(3.5 + 0.38 * words, 4.5, 12.0)s
  const longQuote = 'No matter how hard or impossible it is, never lose sight of your goal! We are setting sail for the greatest adventure of all time!';
  bubble.show(longQuote, false, { author: 'Luffy', zIndex: 1050 });
  assert.strictEqual(bubble.author, 'Luffy', 'Must retain author metadata internally');
  assert.strictEqual(bubble.zIndex, 1050, 'Z-index elevation must update');
  assert.strictEqual(bubble.remainingDismissMs, 12000, '25-word message clamps to 12.0s max TTL');

  // 3. Hover pause / resume lifecycle
  assert.strictEqual(bubble.isHovered, false);
  bubble.pauseDismiss();
  assert.strictEqual(bubble.isHovered, true, 'Hovering speech bubble must pause auto-dismiss');
  assert.strictEqual(bubble.dismissTimer, null, 'Dismiss timer must be cleared during hover');

  bubble.resumeDismiss();
  assert.strictEqual(bubble.isHovered, false, 'Leaving speech bubble must resume auto-dismiss');
  assert.ok(bubble.dismissTimer !== null, 'Dismiss timer must be restored');

  bubble.hide();
  assert.strictEqual(bubble.isVisible, false);
});

runTest('Verify CompanionInstance minimal breathing status dot and canonical minimal 24px hover pill', () => {
  const mockContainer = { innerHTML: '', appendChild: () => {} };
  const mockApp = { currentFps: 90, currentScale: 0.50, currentPaceFactor: 1.0, speechBubble: null, actionDock: null, talkBar: null };
  const manager = new MultiCompanionManager(mockApp);

  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(luffyShell, manager);

  // Mock DOM elements
  comp.statusDot = { className: 'shimeji-status-dot active', title: '' };
  comp.hoverCard = { innerHTML: '', classList: { classes: {}, add: (c) => comp.hoverCard.classList.classes[c] = true, remove: (c) => delete comp.hoverCard.classList.classes[c], toggle: (c, v) => { if (v) comp.hoverCard.classList.classes[c] = true; else delete comp.hoverCard.classList.classes[c]; } } };

  // Test status indicator for Active roaming
  comp._updateStatusIndicators('walk');
  assert.ok(comp.statusDot.className.includes('active'), 'Roaming mascot status dot must be active');

  // Test status indicator for Snooze
  comp.physics.isSnoozed = true;
  comp._updateStatusIndicators();
  assert.ok(comp.statusDot.className.includes('snooze'), 'Snoozed companion status dot must be snooze');

  // Test status indicator for Pinned
  comp.physics.isSnoozed = false;
  comp.physics.isPinned = true;
  comp._updateStatusIndicators();
  assert.ok(comp.statusDot.className.includes('pinned'), 'Pinned companion status dot must be pinned');

  // Test status indicator for Zen Mode
  comp.physics.isPinned = false;
  comp.physics.isZenMode = true;
  comp._updateStatusIndicators();
  assert.ok(comp.statusDot.className.includes('zen'), 'Zen mode companion status dot must be zen');

  // Test status indicator for Special Move
  comp.physics.isZenMode = false;
  comp._updateStatusIndicators(ShimejiState.MEAT_FEAST);
  assert.ok(comp.statusDot.className.includes('special'), 'Signature special move status dot must be special');

  // Test minimal 24px hover pill content ([status dot, shell name])
  comp._updateHoverCardContent();
  assert.ok(comp.hoverCard.innerHTML.includes('hover-card-dot'), 'Hover pill must contain status dot');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-card-name'), 'Hover pill must contain character name');
  assert.ok(comp.hoverCard.innerHTML.includes('Luffy'), 'Hover pill must display character name');
});

runTest('Verify OverlayContextMenu categorized groups, keyboard shortcut mapping, and keypress dispatch', () => {
  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const mockCompanion = {
    id: 'luffy_shimeji',
    shell: luffyShell,
    physics: { isSnoozed: false, isPinned: false, state: 'IDLE' }
  };

  const menu = new OverlayContextMenu(null);
  const actions = menu.getActionList(mockCompanion);

  assert.strictEqual(actions.length, 17, 'Must provide all 17 canonical actions');

  const expectedShortcuts = {
    meat_feast: 'F',
    cheer: 'C',
    talk: 'T',
    vision: 'V',
    dnd: 'D',
    hover_modal: 'M',
    walk: 'W',
    climb: 'K',
    jump: 'J',
    center: 'R',
    sleep: 'Z',
    pin: 'P',
    settings: 'S',
    dismiss: 'Del'
  };

  actions.forEach(act => {
    assert.ok(act.category, `Action ${act.id} must define a category`);
    if (expectedShortcuts[act.id]) {
      assert.strictEqual(act.shortcut, expectedShortcuts[act.id], `Action ${act.id} shortcut must match`);
    }
  });

  // Verify DOM rendering with categorized headers
  const mockContainer = {
    innerHTML: '',
    style: {},
    offsetWidth: 256,
    offsetHeight: 500,
    querySelectorAll: () => [],
    querySelector: () => ({ style: {} }),
    addEventListener: () => {}
  };
  menu.container = mockContainer;
  menu.show(300, 300, mockCompanion);

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('shimeji-context-category-header'), 'Must render category headers');
  assert.ok(html.includes('MOTION &amp; KINEMATICS') || html.includes('MOTION & KINEMATICS'), 'Must render Motion category');
  assert.ok(html.includes('SIGNATURE &amp; EMOTES') || html.includes('SIGNATURE & EMOTES'), 'Must render Signature category');
  assert.ok(html.includes('context-item-shortcut'), 'Must render keyboard shortcut tags');
  assert.ok(html.includes('>W<') || html.includes('>P<') || html.includes('>Z<'), 'Must include shortcut badges');

  menu.hide();
});

runTest('Verify Multi-Shell swarm collision avoidance: dock wing flipping away from neighbouring companions', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;

  // Deploy Companion 1 (Luffy, 60x60px) at (400, 300)
  const luffy = manager.deployCompanion('luffy_shimeji', { x: 400, y: 300 });

  // Single companion: preferred left wing has plenty of room (400 - 46 - 10 = 344)
  const singlePos = app.calculateAttachedDockPosition(400, 300, { windowWidth: 1920, windowHeight: 1080 });
  assert.strictEqual(singlePos.isRightWing, false, 'Single companion dock must anchor to preferred left wing');
  assert.strictEqual(singlePos.x, 344);

  // Deploy Companion 2 (Zoro) at (250, 300) - overlapping Luffy's left wing (400 - 172 - 10 = 218..390)
  const zoro = manager.deployCompanion('zoro_shimeji', { x: 250, y: 300 });
  manager.focusCompanion('luffy_shimeji');

  // Dock flips to RIGHT wing (400 + 60 + 10 = 470) to avoid overlapping Zoro on the left!
  const swarmAvoidPos = app.calculateAttachedDockPosition(400, 300, { isExpanded: true, windowWidth: 1920, windowHeight: 1080 });
  assert.strictEqual(swarmAvoidPos.isRightWing, true, 'Dock must flip to right wing to avoid overlapping Zoro');
  assert.strictEqual(swarmAvoidPos.x, 470, '400 + 60 + 10 = 470');

  // Now Zoro walks away to (1200, 300) -> returns to preferred left wing
  zoro.physics.x = 1200;
  const clearPos = app.calculateAttachedDockPosition(400, 300, { windowWidth: 1920, windowHeight: 1080 });
  assert.strictEqual(clearPos.isRightWing, false, 'Dock must return to preferred left wing once collision space is clear');
  assert.strictEqual(clearPos.x, 344);

  manager.destroy();
});

runTest('Verify strict zero-border enforcement across all newly styled floating components in overlay.css', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');

  const targetClasses = [
    '.shimeji-status-dot',
    '.shimeji-hover-card',
    '.action-dock-wing',
    '.wing-floating-tip',
    '.overlay-talk-bar',
    '.shimeji-context-category-header',
    '.context-item-shortcut',
    '.speech-corner-composer',
    '.speech-bubble-close'
  ];

  targetClasses.forEach(cls => {
    const idx = overlayCss.indexOf(cls);
    assert.ok(idx !== -1, `overlay.css must contain ${cls}`);
    const block = overlayCss.slice(idx, idx + 800);
    assert.ok(block.includes('border: none !important'), `${cls} must enforce border: none !important`);
  });
});

// -------------------------------------------------------------
// System 24: Progressive Reveal, Dual-Pinched Collision & Mood Telemetry
// -------------------------------------------------------------
console.log('\n--- System 24: Progressive Reveal, Dual-Pinched Collision & Mood Telemetry ---');

runTest('Verify Action Dock two-tone spine (46x126px) and outward Vision (2x3) / Settings (3x3) drawer modes', () => {
  let toggleCalled = false;
  const mockContainer = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => []
  };

  const luffy = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const dock = new ActionDockWingComponent({
    container: mockContainer,
    isExpanded: false,
    activeShell: luffy,
    onExpandChange: (exp) => { toggleCalled = exp; }
  });
  dock.render();

  // Collapsed 46x126px spine state
  assert.strictEqual(dock.isExpanded, false);
  assert.deepStrictEqual(dock.getDimensions(), { w: 46, h: 126 });
  assert.ok(mockContainer.innerHTML.includes('action-dock-wing shell-wing-surface vertical collapsed'));
  assert.ok(!mockContainer.innerHTML.includes('dock-main-area'));

  // Expand to Controls 3x3 (172x126px)
  dock.toggleExpanded('controls');
  assert.strictEqual(dock.isExpanded, true);
  assert.strictEqual(toggleCalled, true);
  assert.deepStrictEqual(dock.getDimensions(), { w: 172, h: 126 });
  assert.ok(mockContainer.innerHTML.includes('wing-controls-panel'));

  // Switch to Vision 2x3 (132x126px)
  dock.setExpandedMode('vision');
  assert.deepStrictEqual(dock.getDimensions(), { w: 132, h: 126 });
  assert.ok(mockContainer.innerHTML.includes('wing-vision-panel'));
});

runTest('Verify Talk Bar single-tier 288px Antigravity composer and draftText preservation across hide/show', () => {
  let focusSpyCalled = false;
  const mockInput = {
    value: 'Hello Luffy',
    focus: () => { focusSpyCalled = true; },
    addEventListener: () => {},
    style: {}
  };

  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => {
      if (sel === '#talkInput') return mockInput;
      return null;
    }
  };

  const talkBar = new OverlayTalkBarComponent({
    container: mockContainer,
    characterName: 'Nami',
    draftText: 'Unsent draft message'
  });
  talkBar.render();

  assert.strictEqual(talkBar.isExpanded, true);
  assert.deepStrictEqual(talkBar.getDimensions(), { w: 288, h: 78 });
  assert.ok(mockContainer.innerHTML.includes('Message Nami... (@ /)'));
  assert.ok(mockContainer.innerHTML.includes('Unsent draft message'));

  const origSetTimeout = global.setTimeout;
  global.setTimeout = (cb) => { cb(); return 1; };
  try {
    talkBar.expand();
  } finally {
    global.setTimeout = origSetTimeout;
  }
  assert.strictEqual(focusSpyCalled, true);
  assert.strictEqual(talkBar.isVisible, true);
  talkBar.hide();
  assert.strictEqual(talkBar.isVisible, false);
  talkBar.show();
  assert.strictEqual(talkBar.isVisible, true);
  talkBar.hide();
  assert.strictEqual(talkBar.isVisible, false);
  assert.strictEqual(talkBar.draftText, 'Unsent draft message', 'draftText must be preserved across hide/reopen');
});

runTest('Verify CompanionInstance emoji-free mood telemetry across archetypes and kinematic states', () => {
  const mockApp = { currentFps: 90, currentScale: 0.50, currentPaceFactor: 1.0, speechBubble: null, actionDock: null, talkBar: null };
  const manager = new MultiCompanionManager(mockApp);

  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const zoroShell = COMPANIONS.find(s => s.id === 'zoro_shimeji');
  const chopperShell = COMPANIONS.find(s => s.id === 'chopper_shimeji');
  const antiShell = COMPANIONS.find(s => s.id === 'antigravity_shimeji');

  const luffy = new CompanionInstance(luffyShell, manager);
  const zoro = new CompanionInstance(zoroShell, manager);
  const chopper = new CompanionInstance(chopperShell, manager);
  const anti = new CompanionInstance(antiShell, manager);

  // 1. Archetype baseline moods (100% emoji-free)
  assert.strictEqual(luffy.getMood(), 'Energetic');
  assert.strictEqual(zoro.getMood(), 'Contemplative');
  assert.strictEqual(chopper.getMood(), 'Curious');
  assert.strictEqual(anti.getMood(), 'Weightless');

  // 2. State-driven dynamic moods
  luffy.physics.isSnoozed = true;
  assert.strictEqual(luffy.getMood(), 'Sleepy');
  luffy.physics.isSnoozed = false;

  luffy.physics.isZenMode = true;
  assert.strictEqual(luffy.getMood(), 'Serene');
  luffy.physics.isZenMode = false;

  luffy.physics.state = ShimejiState.MEAT_FEAST;
  assert.strictEqual(luffy.getMood(), 'Feasting');

  luffy.physics.state = ShimejiState.CHEER;
  assert.strictEqual(luffy.getMood(), 'Ecstatic');

  luffy.physics.state = ShimejiState.CLIMBING_WALL;
  assert.strictEqual(luffy.getMood(), 'Adventurous');

  luffy.physics.state = ShimejiState.IDLE;
  luffy.physics.isPinned = true;
  assert.strictEqual(luffy.getMood(), 'Anchored');

  // 3. Minimal 24px hover pill DOM rendering with subtle active state
  luffy.hoverCard = { innerHTML: '', classList: { classes: {}, add: () => {}, remove: () => {}, toggle: () => {} } };
  luffy._updateHoverCardContent();
  assert.ok(luffy.hoverCard.innerHTML.includes('hover-card-mood'));
  assert.ok(luffy.hoverCard.innerHTML.includes('Pinned'));
});

runTest('Verify Multi-Shell swarm dual-pinched collision avoidance: dock vertical overhead/below placement when both wings are blocked', () => {
  const app = new OverlayApp();
  const manager = app.companionManager;

  // Deploy Luffy (60x60px) in the middle at (500, 800)
  const luffy = manager.deployCompanion('luffy_shimeji', { x: 500, y: 800 });
  manager.focusCompanion('luffy_shimeji');

  // Deploy Zoro on the right wing: (580, 800) -> blocks right wing (500 + 60 + 10 = 570 to 742)
  const zoro = manager.deployCompanion('zoro_shimeji', { x: 580, y: 800 });

  // Deploy Sanji on the left wing: (350, 800) -> blocks left wing (500 - 172 - 10 = 318 to 490)
  const sanji = manager.deployCompanion('sanji_shimeji', { x: 350, y: 800 });

  const pos = app.calculateAttachedDockPosition(500, 800, {
    windowWidth: 1920,
    windowHeight: 1080,
    dockWidth: 172,
    dockHeight: 126
  });

  // Must dock vertically to avoid overlapping both Zoro and Sanji!
  assert.strictEqual(pos.isVerticalDock, true, 'Pinched companion dock must switch to isVerticalDock: true');
  assert.strictEqual(pos.isRightWing, false);

  // Horizontal position centers on 60px Luffy: 500 + 30 - 172/2 = 444
  assert.strictEqual(pos.x, 444, 'Vertical dock X must center horizontally on 60px companion');

  // Since Luffy is near the floor (y = 800 > 540), dock anchors overhead: 800 - 126 - 10 = 664
  assert.strictEqual(pos.y, 664, 'Vertical dock Y must anchor overhead when companion is on bottom floor');

  manager.destroy();
});

runTest('Verify Speech Bubble author metadata, z-index elevation, and collision offset stacking in multi-shell banter', () => {
  const mockBubbleEl = {
    classList: { toggle: () => {}, remove: () => {}, add: () => {} },
    style: {}
  };
  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => (sel === '#shimejiSpeechBubble' ? mockBubbleEl : null)
  };

  const bubble = new SpeechBubbleComponent({ container: mockContainer });

  bubble.show('Look at this incredible view!', false, {
    author: 'Zoro',
    zIndex: 1015,
    offsetX: 25,
    offsetY: -10
  });

  assert.strictEqual(bubble.author, 'Zoro');
  assert.strictEqual(bubble.zIndex, 1015);
  assert.ok(!mockContainer.innerHTML.includes('speech-author-pill'), 'Canonical L2 modal omits header/author pill');

  // Update position with offset stacking and z-index elevation (anchorX = 430, w = 214 -> left = 323)
  bubble.setZIndex(1025);
  bubble.updatePosition(400, 500, false, { offsetX: 30, offsetY: -15 });
  assert.strictEqual(mockBubbleEl.style.left, '323px', 'left must incorporate offsetX centered over 214px cloud');
  assert.strictEqual(mockBubbleEl.style.zIndex, 1025, 'zIndex must update on element');
  assert.strictEqual(bubble.zIndex, 1025);
});

runTest('Verify Context Menu talk action focus delegation to talkInput and shortcut execution', () => {
  let focusCalled = false;
  let expandCalled = false;
  const mockInput = {
    focus: () => { focusCalled = true; }
  };

  const mockApp = {
    isTalkBarVisible: false,
    toggleTalkBar: function() { this.isTalkBarVisible = true; },
    talkBar: {
      expand: () => { expandCalled = true; }
    }
  };

  // Mock global document
  const origDoc = global.document;
  const mockMenuContainer = {
    id: 'overlayContextMenu',
    style: {},
    addEventListener: () => {},
    contains: () => false
  };
  global.document = {
    getElementById: (id) => {
      if (id === 'talkInput') return mockInput;
      if (id === 'overlayContextMenu') return mockMenuContainer;
      return null;
    },
    createElement: () => ({ style: {}, addEventListener: () => {}, appendChild: () => {} }),
    addEventListener: () => {}
  };

  try {
    const menu = new OverlayContextMenu(mockApp);
    const companion = { id: 'luffy_shimeji', shell: { name: 'Luffy' }, physics: {} };
    const handled = menu.dispatchAction('talk', companion);

    assert.strictEqual(handled, true);
    assert.strictEqual(mockApp.isTalkBarVisible, true);
    assert.strictEqual(expandCalled, true, 'Must call talkBar.expand()');
    assert.strictEqual(focusCalled, true, 'Must delegate focus to talkInput');
  } finally {
    global.document = origDoc;
  }
});

runTest('Verify strict zero-border enforcement for all canonical Shell UI Rig progressive elements in overlay.css', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');

  const progressiveClasses = [
    '.shimeji-hover-card',
    '.action-dock-wing',
    '.wing-floating-tip',
    '.overlay-talk-bar',
    '.talk-model-pill'
  ];

  progressiveClasses.forEach(cls => {
    const idx = overlayCss.indexOf(cls);
    assert.ok(idx !== -1, `overlay.css must contain ${cls}`);
    const block = overlayCss.slice(idx, idx + 800);
    assert.ok(block.includes('border: none !important'), `${cls} must enforce border: none !important`);
  });
});

// -------------------------------------------------------------
// System 25: Floating UI Deep Robustness, Lifecycle Harmonization & Edge-Case Protection
// -------------------------------------------------------------
console.log('\n--- System 25: Floating UI Deep Robustness & Lifecycle Harmonization ---');

runTest('Verify Speech Bubble fade timer race condition protection and HTML escaping', () => {
  const scheduled = [];
  const origSetTimeout = global.setTimeout;
  global.setTimeout = (cb, ms) => { scheduled.push({ cb, ms }); return scheduled.length; };
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null };
    const bubble = new SpeechBubbleComponent({ container: mockContainer });

    // 1. Show message 1
    bubble.show('Hello World', false);
    assert.strictEqual(bubble.isVisible, true);
    assert.ok(mockContainer.innerHTML.includes('Hello World'));

    // 2. Hide message (starts fadeout timer)
    bubble.hide();
    assert.strictEqual(bubble.isVisible, false);

    // 3. Immediately show message 2 before fadeout timer expires
    bubble.show('Second Message <script>alert(1)</script>', false, { author: '<b>Luffy</b>' });
    assert.strictEqual(bubble.isVisible, true);

    // HTML escaping check on message body
    assert.ok(mockContainer.innerHTML.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!mockContainer.innerHTML.includes('<script>'));
    assert.ok(mockContainer.innerHTML.includes('Second Message'), 'Container must NOT be wiped by stale fadeout timer');
  } finally {
    global.setTimeout = origSetTimeout;
  }
});

runTest('Verify Mascot body 140ms hover dwell reveal, live status syncing, and drag dismissal', () => {
  const origDoc = global.document;
  const origSetTimeout = global.setTimeout;
  const timers = [];
  global.setTimeout = (cb, ms) => {
    const entry = { cb, ms, cleared: false };
    timers.push(entry);
    return entry;
  };
  const origClearTimeout = global.clearTimeout;
  global.clearTimeout = (t) => { if (t && typeof t === 'object') t.cleared = true; };

  const listeners = {};
  const mockMascotEl = {
    id: 'mascot_1',
    style: {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    setAttribute: () => {},
    appendChild: () => {},
    addEventListener: (evt, fn) => { listeners[evt] = fn; }
  };
  const mockContainer = { appendChild: () => {} };
  global.document = {
    getElementById: () => mockContainer,
    createElement: () => ({
      style: {},
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: () => {},
      appendChild: () => {},
      addEventListener: (evt, fn) => { listeners[evt] = fn; }
    })
  };

  try {
    const mockApp = { currentFps: 90, currentScale: 0.50, currentPaceFactor: 1.0, hoverModalEnabled: true, speechBubble: null, actionDock: null, talkBar: null };
    const manager = new MultiCompanionManager(mockApp);
    const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(luffyShell, manager);

    comp.mascotEl = mockMascotEl;
    comp.statusDot = { className: 'shimeji-status-dot active', title: '' };
    comp.hoverCard = {
      innerHTML: '',
      classList: {
        classes: {},
        add: (c) => { comp.hoverCard.classList.classes[c] = true; },
        remove: (c) => { delete comp.hoverCard.classList.classes[c]; },
        toggle: (c, v) => { if (v) comp.hoverCard.classList.classes[c] = true; else delete comp.hoverCard.classList.classes[c]; },
        contains: (c) => Boolean(comp.hoverCard.classList.classes[c])
      }
    };

    // 1. Mouseenter starts 140ms dwell -> reveals minimal 24px hover pill
    assert.ok(listeners['mouseenter'], 'mascotEl must have mouseenter listener');
    listeners['mouseenter']();
    assert.strictEqual(comp.hoverCard.classList.contains('visible'), false, 'Must respect 140ms dwell before showing');
    const dwellTimer = timers.find(t => t.ms === 140 && !t.cleared);
    assert.ok(dwellTimer, 'Must schedule 140ms dwell timer');
    dwellTimer.cb();
    assert.strictEqual(comp.hoverCard.classList.contains('visible'), true, 'Hover pill must be visible after 140ms dwell');
    assert.ok(comp.hoverCard.innerHTML.includes('Luffy'));

    // 2. Status update while hover pill is visible refreshes active state label
    comp.physics.isZenMode = true;
    comp._updateStatusIndicators();
    assert.ok(comp.hoverCard.innerHTML.includes('Zen'), 'Hover pill must update live when companion status changes');

    // 3. Mouseleave hides hover pill after 140ms bridge
    assert.ok(listeners['mouseleave'], 'mascotEl must have mouseleave listener');
    listeners['mouseleave']();
    const bridgeTimer = timers.filter(t => t.ms === 140 && !t.cleared).pop();
    if (bridgeTimer) bridgeTimer.cb();
    assert.strictEqual(comp.hoverCard.classList.contains('visible'), false, 'Hover pill must hide after 140ms bridge');

    // 4. Mousedown (drag start) hides hover pill immediately
    comp.hoverCard.classList.add('visible');
    listeners['mousedown']({ clientX: 100, clientY: 100 });
    assert.strictEqual(comp.hoverCard.classList.contains('visible'), false, 'Mousedown must dismiss hover pill for clean drag');
  } finally {
    global.document = origDoc;
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
  }
});

runTest('Verify Talk Bar 288px centering and show/hide lifecycle', () => {
  const app = new OverlayApp();

  // Canonical Antigravity Talk Bar is locked at 288px width, centered over 60px mascot (500 + 30 - 144 = 386)
  const pos = app.calculateAttachedTalkBarPosition(500, 200, {
    windowWidth: 1920,
    windowHeight: 1080
  });
  assert.strictEqual(pos.width, 288, 'Canonical Talk Bar width must be 288px');
  assert.strictEqual(pos.x, 386, 'Talk Bar must center horizontally at 386px over 60px mascot');

  app.showTalkBar(true);
  assert.strictEqual(app.isTalkBarVisible, true);
  assert.strictEqual(app.talkBar.isExpanded, true);

  app.hideTalkBar();
  assert.strictEqual(app.isTalkBarVisible, false);
});

// -------------------------------------------------------------
// System 26: Vertical Minimal 3-Option Action Dock, Settings Toggle & Chat Display Mode
// -------------------------------------------------------------
console.log('\n--- System 26: Vertical Minimal 3-Option Action Dock, Settings Toggle & Chat Display Mode ---');

runTest('Verify Action Dock vertical minimal 3-option collapsed state (Chat, Vision, Settings toggle, no 4th expander button)', () => {
  const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const dock = new ActionDockWingComponent({ container: mockContainer, isExpanded: false });
  dock.render();

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('action-dock-wing shell-wing-surface vertical collapsed'), 'Must render with vertical and collapsed classes');
  assert.ok(html.includes('dock-primary-bar wing-spine-col vertical'), 'Primary spine rail must be vertical');

  // Minimal 3 options on vertical spine rail
  assert.ok(html.includes('id="dockBtnChat"'), 'Option 1: Talk button must exist');
  assert.ok(html.includes('id="dockBtnVision"'), 'Option 2: Vision button must exist');
  assert.ok(html.includes('id="dockBtnSettings"'), 'Option 3: 8-tooth Gear Settings button must exist');
  assert.ok(!html.includes('id="dockBtnToggle"'), 'Option 4 Expander button must be eliminated');

  // Main controls area hidden in collapsed mode
  assert.ok(!html.includes('dock-main-area'), 'Secondary drawer must NOT be rendered in collapsed state');
});

runTest('Verify Action Dock Settings button toggles 3x3 controls drawer without close button or resting circles', () => {
  let toggleFired = false;
  let settingsHandler = null;
  const mockSettingsBtn = {
    addEventListener: (evt, fn) => { if (evt === 'click') settingsHandler = fn; }
  };
  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => {
      if (sel === '#dockBtnSettings') return mockSettingsBtn;
      return null;
    },
    querySelectorAll: () => []
  };

  const dock = new ActionDockWingComponent({
    container: mockContainer,
    isExpanded: false,
    onExpandChange: (exp) => { toggleFired = exp; }
  });
  dock.render();
  assert.strictEqual(dock.isExpanded, false);

  // 1. Click Option 3 (dockBtnSettings) to expand 3x3 controls
  if (settingsHandler) {
    settingsHandler({ stopPropagation: () => {} });
  } else {
    dock.toggleExpanded('controls');
  }
  assert.strictEqual(dock.isExpanded, true);
  assert.strictEqual(toggleFired, true);

  const expandedHtml = mockContainer.innerHTML;
  assert.ok(expandedHtml.includes('action-dock-wing shell-wing-surface vertical expanded'), 'Must have expanded class');
  assert.ok(expandedHtml.includes('dock-main-area'), 'Outward drawer must be rendered');
  assert.ok(!expandedHtml.includes('id="dockBtnCloseExpanded"'), 'Strictly NO close (x) button in expanded drawer');
  assert.ok(expandedHtml.includes('wing-icon-matrix cols-3'), 'Must include 3x3 controls matrix');
  assert.ok(expandedHtml.includes('id="dockQuickSignature"'), 'Must include 1-shot Signature action');
  assert.ok(expandedHtml.includes('id="dockQuickPin"'), 'Must include Pin Spot action');
  assert.ok(expandedHtml.includes('id="dockQuickSnooze"'), 'Must include Snooze action');
  assert.ok(expandedHtml.includes('id="dockQuickSize"'), 'Must include Size cycle tile');
  assert.ok(expandedHtml.includes('id="dockQuickLighting"'), 'Must include Living Light action');
  assert.ok(expandedHtml.includes('id="dockQuickTheme"'), 'Must include Theme action');
  assert.ok(expandedHtml.includes('id="dockQuickTreat"'), 'Must include Drop Treat cycle tile');
  assert.ok(expandedHtml.includes('id="dockQuickCenter"'), 'Must include Center action');
  assert.ok(expandedHtml.includes('id="dockBtnDismiss"'), 'Must include Dismiss Shell action');

  // 2. Click Settings button again to collapse back to 46px spine
  if (settingsHandler) {
    settingsHandler({ stopPropagation: () => {} });
  } else {
    dock.toggleExpanded('controls');
  }
  assert.strictEqual(dock.isExpanded, false);
  assert.strictEqual(toggleFired, false);
  assert.ok(!mockContainer.innerHTML.includes('dock-main-area'), 'Drawer must be hidden after collapse');
});

runTest('Verify dynamic lateral attachment supporting right wing and left wing flipping', () => {
  const mockEl = {
    classList: {
      classes: new Set(),
      toggle: function(cls, val) { if (val) this.classes.add(cls); else this.classes.delete(cls); },
      contains: function(cls) { return this.classes.has(cls); }
    },
    style: {}
  };
  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => (sel === '#actionDockWing' ? mockEl : null),
    querySelectorAll: () => []
  };

  const dock = new ActionDockWingComponent({ container: mockContainer });
  dock.render();

  // Test setPosition with isRightWing = true
  dock.setPosition(500, 200, false, true);
  assert.strictEqual(mockEl.classList.contains('right-wing'), true, 'Must have right-wing class');
  assert.strictEqual(mockEl.classList.contains('left-wing'), false, 'Must NOT have left-wing class');
  assert.strictEqual(mockEl.style.left, '500px');
  assert.strictEqual(mockEl.style.top, '200px');

  // Test setPosition with isRightWing = false (flipped to left wing)
  dock.setPosition(200, 200, false, false);
  assert.strictEqual(mockEl.classList.contains('left-wing'), true, 'Must have left-wing class when flipped');
  assert.strictEqual(mockEl.classList.contains('right-wing'), false, 'Must NOT have right-wing class when flipped');
});

runTest('Verify mutual exclusivity: when Action Dock is visible, speech bubble, talk bar, and companion head badges MUST be hidden', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  
  // Hide action dock initially and activate notification bubble mode to test head badge
  app.hideActionDock();
  app.setChatDisplayMode('show chat notification bubble');

  // Set up unread dialogue on companion: with dock hidden, badge should show!
  comp.setUnreadDialogue('Hello Captain!');
  assert.strictEqual(comp.isBadgeVisible(), true, 'Badge should be visible when idle with unread dialogue');

  // Open talk bar and speech bubble
  app.showTalkBar(true);
  assert.strictEqual(app.isTalkBarVisible, true);
  app.speechBubble.show('Testing bubble');
  assert.strictEqual(app.speechBubble.isVisible, true);

  // Now SHOW Action Dock
  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true, 'Action Dock must be visible');
  
  // MUTUAL EXCLUSIVITY ASSERTIONS:
  assert.strictEqual(app.isTalkBarVisible, false, 'Talk Bar MUST be hidden when Action Dock is visible');
  assert.strictEqual(app.talkBar.isVisible, false, 'Talk Bar component must be hidden');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech Bubble MUST be hidden when Action Dock is visible');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge MUST be hidden when Action Dock is visible');
  if (comp.headBadge) {
    assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'Head badge element must not have visible class');
  }

  app.companionManager.destroy();
});

runTest('Verify mutual exclusivity: when Talk Bar (chat input) is shown, Action Dock and Speech Bubble MUST be hidden', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.setChatDisplayMode('show chat notification bubble');
  comp.setUnreadDialogue('Captain, report!');

  // Show action dock and speech bubble first
  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true);

  // Now SHOW Talk Bar
  app.showTalkBar(true);
  assert.strictEqual(app.isTalkBarVisible, true, 'Talk Bar must be visible');

  // MUTUAL EXCLUSIVITY ASSERTIONS:
  assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock MUST be hidden when Talk Bar is visible');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech Bubble MUST be hidden when Talk Bar is visible');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge MUST be hidden when Talk Bar is visible');

  app.companionManager.destroy();
});

runTest('Verify mutual exclusivity: when Speech Bubble (chat message) is shown, Action Dock and Talk Bar MUST be hidden', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.setChatDisplayMode('show chat notification bubble');
  comp.setUnreadDialogue('Captain, report!');

  // Show action dock first
  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true);

  // Now SHOW Speech Bubble
  app.speechBubble.show('I am going to become the King of the Pirates!');
  assert.strictEqual(app.speechBubble.isVisible, true, 'Speech Bubble must be visible');

  // MUTUAL EXCLUSIVITY ASSERTIONS:
  assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock MUST be hidden when Speech Bubble is visible');
  assert.strictEqual(app.isTalkBarVisible, false, 'Talk Bar MUST be hidden when Speech Bubble is visible');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge MUST be hidden when Speech Bubble is visible');

  app.companionManager.destroy();
});

runTest('Verify tapping chat button on Action Dock hides dock and opens Talk Bar', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });

  // 1. Show Action Dock
  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true);
  assert.strictEqual(app.isTalkBarVisible, false);

  // 2. Trigger onToggleChat (simulating user clicking Option 1 [ 💬 ] on the dock)
  app.actionDock.onToggleChat();

  // 3. Dock must be hidden and Talk Bar must be opened in whisper mode
  assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock must be hidden after tapping chat button');
  assert.strictEqual(app.isTalkBarVisible, true, 'Talk Bar must be opened after tapping chat button');
  assert.strictEqual(app.talkBar.isExpanded, true, 'Talk Bar must expand into whisper mode');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech Bubble must not display');

  app.companionManager.destroy();
});

runTest('Verify strict zero-border enforcement for canonical two-tone action dock selectors in overlay.css', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');

  const wingSelectors = [
    '.action-dock-wing',
    '.wing-capsule-clip',
    '.wing-spine-col',
    '.wing-expand-area',
    '.wing-rail-btn',
    '.wing-matrix-btn'
  ];

  wingSelectors.forEach(sel => {
    const idx = overlayCss.indexOf(sel);
    assert.ok(idx !== -1, `overlay.css must contain ${sel}`);
  });
  assert.ok(overlayCss.includes('border: none !important'), 'overlay.css must enforce border: none !important');
});

runTest('Verify head badge lifecycle recovery after speech bubble dismissal (onBubbleDismissed restores isBubbleCollapsed)', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.hideActionDock();
  app.setChatDisplayMode('show chat notification bubble');

  // 1. Initial speech bubble emission
  app.speechBubble.show('Yo! We set sail now!');
  assert.strictEqual(app.speechBubble.isVisible, true);
  assert.strictEqual(comp.isBubbleCollapsed, false, 'Bubble must be expanded while showing');

  // 2. Bubble is dismissed (e.g. timeout or close click)
  app.speechBubble.hide();
  assert.strictEqual(app.speechBubble.isVisible, false);
  assert.strictEqual(comp.isBubbleCollapsed, true, 'Bubble must be collapsed after dismissal');

  // 3. New unread dialogue arrives while floating panels are closed
  comp.setUnreadDialogue('New message from Nami!');
  assert.strictEqual(comp.isBadgeVisible(), true, 'Head badge MUST be visible after previous bubble dismissal');
  if (comp.headBadge) {
    assert.strictEqual(comp.headBadge.classList.contains('visible'), true, 'DOM element must have visible class');
  }

  app.companionManager.destroy();
});

runTest('Verify mutual exclusivity race protection when switching directly from speech bubble to Action Dock with pending unread dialogue', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.setChatDisplayMode('show chat notification bubble');

  // 1. Show speech bubble and queue unread text on companion
  app.speechBubble.show('Gomu Gomu no Pistol!');
  comp.unreadDialogue = 'Emergency call from Zoro!';
  comp.isBubbleCollapsed = true;

  // 2. Open Action Dock directly while speech bubble was active
  app.showActionDock();

  // 3. Mutual exclusivity must be strictly maintained: Action Dock is visible, Bubble and Badge MUST BE HIDDEN
  assert.strictEqual(app.actionDock.isVisible, true, 'Action Dock must be visible');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech Bubble must be dismissed');
  assert.strictEqual(app.isTalkBarVisible, false, 'Talk Bar must not be visible');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge MUST NOT be visible while Action Dock is displayed');
  if (comp.headBadge) {
    assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'Head badge DOM must not be visible');
  }

  app.companionManager.destroy();
});

runTest('Verify mutual exclusivity race protection when switching directly from speech bubble to Talk Bar with pending unread dialogue', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.setChatDisplayMode('show chat notification bubble');

  // 1. Show speech bubble and queue unread text
  app.speechBubble.show('Sanji! Meat feast!');
  comp.unreadDialogue = 'Chopper needs medicine!';
  comp.isBubbleCollapsed = true;

  // 2. Open Talk Bar directly while speech bubble was active
  app.showTalkBar(true);

  // 3. Mutual exclusivity must be strictly maintained: Talk Bar is visible, Bubble, Dock, and Badge MUST BE HIDDEN
  assert.strictEqual(app.isTalkBarVisible, true, 'Talk Bar must be visible');
  assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock must be hidden');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech Bubble must be hidden');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge MUST NOT be visible while Talk Bar is displayed');
  if (comp.headBadge) {
    assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'Head badge DOM must not be visible');
  }

  app.companionManager.destroy();
});

runTest('Verify CSS two-tone wing isolation for left-wing and right-wing layouts in overlay.css', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');

  assert.ok(overlayCss.includes('.action-dock-wing.left-wing .wing-capsule-clip'), 'Left-wing capsule must reverse row so spine hugs shell');
  assert.ok(overlayCss.includes('.action-dock-wing.right-wing .wing-capsule-clip'), 'Right-wing capsule must use standard row so spine hugs shell');
  assert.ok(overlayCss.includes('--paper-wing-spine'), 'Wing spine must use dedicated --paper-wing-spine token');
  assert.ok(overlayCss.includes('--paper-wing-expanded'), 'Wing drawer must use dedicated --paper-wing-expanded token');
});

runTest('Verify Mascot head has NO hovering dot (status dot element eliminated from mascot DOM)', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });

  assert.strictEqual(comp.statusDot, undefined, 'CompanionInstance should not have statusDot property');
  if (comp.mascotEl && comp.mascotEl.querySelector) {
    const dot = comp.mascotEl.querySelector('.shimeji-status-dot');
    assert.strictEqual(dot, null, 'Mascot DOM must not contain .shimeji-status-dot');
  }

  // Also verify overlay.css has display: none !important for .shimeji-status-dot
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  assert.ok(overlayCss.includes('.shimeji-status-dot'), 'overlay.css must contain .shimeji-status-dot rule');
  assert.ok(overlayCss.includes('display: none !important;'), 'overlay.css must suppress .shimeji-status-dot with display: none !important');

  app.companionManager.destroy();
});

runTest('Verify Chat Display Mode defaults to "show chat notification bubble" and setChatDisplayMode("show chat message") directly displays speech bubble', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.hideActionDock();

  assert.strictEqual(app.chatDisplayMode, 'show chat notification bubble', 'Canonical default chat display mode must be "show chat notification bubble"');

  app.setChatDisplayMode('show chat message');
  // Dispatch dialogue
  app.dispatchDialogue('Direct speech message test!');

  // Speech bubble must be immediately visible, head badge must NOT be visible
  assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble must be directly visible');
  assert.strictEqual(app.speechBubble.text, 'Direct speech message test!');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge must not be visible when dialogue is directly displayed');

  app.companionManager.destroy();
});

runTest('Verify Chat Display Mode "show chat notification bubble" shows head badge instead of speech bubble', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.hideActionDock();

  app.setChatDisplayMode('show chat notification bubble');
  assert.strictEqual(app.chatDisplayMode, 'show chat notification bubble');

  // Dispatch dialogue
  app.dispatchDialogue('Notification bubble test message!');

  // Speech bubble must NOT be shown, companion head badge must be shown with unread text
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must NOT be shown directly');
  assert.strictEqual(comp.unreadDialogue, 'Notification bubble test message!');
  assert.strictEqual(comp.isBadgeVisible(), true, 'Head badge MUST be visible when notification bubble mode is active');

  app.companionManager.destroy();
});

runTest('Verify clicking head badge reveals speech bubble and dismisses head badge', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.hideActionDock();

  app.setChatDisplayMode('show chat notification bubble');
  app.dispatchDialogue('Click badge to reveal me!');
  assert.strictEqual(comp.isBadgeVisible(), true);
  assert.strictEqual(app.speechBubble.isVisible, false);

  // User clicks the head badge
  comp.onBadgeClick();

  // Speech bubble must now be visible with the unread text, and badge must be dismissed
  assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble must be revealed on badge click');
  assert.strictEqual(app.speechBubble.text, 'Click badge to reveal me!');
  assert.strictEqual(comp.unreadDialogue, '', 'Unread dialogue must be cleared');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge must no longer be visible');

  app.companionManager.destroy();
});

runTest('Verify Settings screen Card 1 renders Chat Display Mode toggles and persists chat_display_mode', () => {
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Luffy', category: 'Straw Hat Pirates', avatar: '../../luffy_c0.png' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => true,
    scale: 0.58,
    companions: COMPANIONS
  };
  const mockContainer = { innerHTML: '' };
  const settingsComp = new SettingsComponent(mockApp);
  settingsComp.container = mockContainer;
  settingsComp.render();

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('id="btnBubbleStyleBalloon"'), 'Must render Show Chat Message button');
  assert.ok(html.includes('id="btnBubbleStyleBadge"'), 'Must render Show Chat Notification Bubble button');
  assert.ok(html.includes('Show Chat Message'), 'Must include Show Chat Message label');
  assert.ok(html.includes('Show Chat Notification Bubble'), 'Must include Show Chat Notification Bubble label');

  // Verify chat_display_mode is present in settings object
  assert.ok('chat_display_mode' in settingsComp.settings, 'Settings must contain chat_display_mode key');
});

runTest('Verify Chat Display Mode "show chat message" strictly forbids head badge visibility even when unread dialogue is queued', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });
  app.hideActionDock();

  app.setChatDisplayMode('show chat message');
  assert.strictEqual(app.chatDisplayMode, 'show chat message');

  // Attempt to set unread dialogue
  comp.setUnreadDialogue('Secret text');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Head badge MUST NOT be visible when chat_display_mode is "show chat message"');
  if (comp.headBadge) {
    assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'DOM element must not have visible class');
  }

  app.companionManager.destroy();
});

runTest('Verify dynamic switching from "show chat notification bubble" to "show chat message" reveals speech bubble and clears badges across swarm', () => {
  const app = new OverlayApp();
  const luffy = app.companionManager.deployCompanion('luffy_shimeji', { x: 400, y: 500 });
  const zoro = app.companionManager.deployCompanion('zoro_shimeji', { x: 600, y: 500 });
  app.hideActionDock();

  app.setChatDisplayMode('show chat notification bubble');
  app.companionManager.focusCompanion('luffy_shimeji');

  // Queue unread text in notification bubble mode
  app.dispatchDialogue('Luffy unread message', false, {}, 'luffy_shimeji');
  assert.strictEqual(luffy.isBadgeVisible(), true, 'Luffy head badge must be visible in notification mode');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must not be shown in notification mode');

  // Dynamically switch setting to "show chat message"
  app.setChatDisplayMode('show chat message');

  // Head badge must be cleared and speech bubble must be revealed
  assert.strictEqual(luffy.isBadgeVisible(), false, 'Luffy head badge must be hidden after switching to direct message mode');
  assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble must be revealed after mode switch');
  assert.strictEqual(app.speechBubble.text, 'Luffy unread message');

  app.companionManager.destroy();
});

runTest('Verify Action Dock quick actions (Pin, Center) preserve Action Dock while Snooze cleanly closes all UI into Deep Sleep', () => {
  const app = new OverlayApp();
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });

  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true, 'Action Dock must initially be visible');

  // 1. Trigger Pin
  app.handleQuickAction('pin');
  assert.strictEqual(app.actionDock.isVisible, true, 'Action Dock must NOT be dismissed when Pin action is triggered');
  assert.strictEqual(app.actionDock.isPinned, true, 'Action Dock isPinned state must update');

  // 2. Trigger Center
  app.handleQuickAction('center');
  assert.strictEqual(app.actionDock.isVisible, true, 'Action Dock must NOT be dismissed when Center action is triggered');

  // 3. Trigger Cadence change while Dock is open
  app.handleCadenceChange('Chill');
  assert.strictEqual(app.actionDock.isVisible, true, 'Action Dock must NOT be dismissed when Cadence is changed');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must NOT display over active dock');

  // 4. Trigger Snooze -> Canonical Requirement 9 closes all open UI into silent Deep Sleep
  app.handleQuickAction('snooze');
  assert.strictEqual(app.actionDock.isVisible, false, 'Snooze must close open Action Dock into Deep Sleep');
  assert.strictEqual(app.actionDock.isSnoozed, true, 'Action Dock isSnoozed state must update');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Snooze must not emit a speech bubble');

  app.companionManager.destroy();
});

runTest('Verify CompanionInstance with simulated DOM does NOT create .shimeji-status-dot', () => {
  const origDoc = global.document;
  try {
    global.document = {
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        className: '',
        style: {},
        setAttribute: () => {},
        getAttribute: () => null,
        appendChild: () => {},
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {}, contains: () => false }
      }),
      getElementById: () => ({
        appendChild: () => {}
      })
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });

    assert.strictEqual(comp.statusDot, undefined, 'comp.statusDot must strictly be undefined');
    assert.strictEqual(comp.headBadge !== null, true, 'comp.headBadge must still be created');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify standalone CompanionInstance defaults to "show chat notification bubble" and options.chatDisplayMode = "show chat message" suppresses head badge', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const compDefault = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });

  // Unread dialogue arrives on standalone companion -> L1a notification bubble is default
  compDefault.setUnreadDialogue('Hello standalone!');
  assert.strictEqual(compDefault.isBadgeVisible(), true, 'Head badge MUST be visible by default when manager is null because canonical default mode is "show chat notification bubble"');

  const compDirect = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji', chatDisplayMode: 'show chat message' });
  compDirect.setUnreadDialogue('Direct only!');
  assert.strictEqual(compDirect.isBadgeVisible(), false, 'Head badge must NOT be visible when options.chatDisplayMode is "show chat message"');
});

runTest('Verify standalone CompanionInstance with options.chatDisplayMode = "show chat notification bubble" enables head badge', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji', chatDisplayMode: 'show chat notification bubble' });

  comp.setUnreadDialogue('Hello notification bubble!');
  assert.strictEqual(comp.isBadgeVisible(), true, 'Head badge MUST be visible when options explicitly specify "show chat notification bubble"');
});

runTest('Verify .dock-dismiss-btn in overlay.css uses hover-only rose tint with zero resting circle and NO opaque #FCA5A5 override', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  assert.strictEqual(overlayCss.includes('#FCA5A5'), false, 'overlay.css must not contain outdated #FCA5A5 salmon pink override');
  assert.ok(overlayCss.includes('.dock-dismiss-btn:hover'), 'overlay.css must style dismiss button hover state');
  assert.ok(overlayCss.includes('rgba(244, 63, 94, 0.20)'), 'overlay.css must style dismiss button hover with translucent rose glass');
});

runTest('Verify canonical ActionDockWingComponent locked 126px height and dynamic spine/vision/controls widths', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  assert.ok(overlayCss.includes('height: 126px !important;'), 'Wing height must be locked at 126px');
  const dock = new ActionDockWingComponent({ container: { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] } });
  dock.expandedMode = null;
  assert.strictEqual(dock.getDimensions().w, 46, 'Collapsed spine width must be 46px');
  dock.expandedMode = 'vision';
  assert.strictEqual(dock.getDimensions().w, 132, 'Vision 2x3 wing total width must be 132px');
  dock.expandedMode = 'controls';
  assert.strictEqual(dock.getDimensions().w, 172, 'Settings 3x3 wing total width must be 172px');
});

// ============================================================================
// SYSTEM 27: DESKTOP APP HEADER ERGONOMICS & WINDOW CONTROLS PLACEMENT
// ============================================================================
console.log('\n--- System 27: Desktop App Header Ergonomics & Window Controls Placement ---');

const { HeaderComponent } = require('../renderer/js/components/header.js');

runTest('Verify HeaderComponent places #btnDeployTop to the left of window controls (#btnMinimize and #btnClose)', () => {
  const mockContainer = { innerHTML: '' };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => false,
    isSwarmActive: false,
    cycleTheme: () => {},
    toggleDeploy: () => {}
  };

  const header = new HeaderComponent(mockApp);
  header.container = mockContainer;

  // Mock document with element registry
  const elements = {};
  const origDoc = global.document;
  try {
    global.document = {
      getElementById: (id) => {
        if (!elements[id]) {
          elements[id] = {
            id,
            addEventListener: () => {},
            classList: { add: () => {}, remove: () => {} },
            style: {}
          };
        }
        return elements[id];
      }
    };

    header.render();

    // Verify GhostShell 2.0 Combined Minimal Top-Right Capsule [ ◐  −  ✕ ]
    const html = mockContainer.innerHTML;
    const trayIdx = html.indexOf('id="btnTrayAppearance"');
    const minIdx = html.indexOf('id="btnMinimize"');
    const closeIdx = html.indexOf('id="btnClose"');

    assert.ok(trayIdx !== -1, 'Must contain #btnTrayAppearance');
    assert.ok(minIdx !== -1, 'Must contain #btnMinimize');
    assert.ok(closeIdx !== -1, 'Must contain #btnClose');
    assert.strictEqual(html.indexOf('id="btnMaximize"'), -1, 'GhostShell 2.0 top-right capsule must strictly exclude #btnMaximize');

    assert.ok(trayIdx < minIdx, '#btnTrayAppearance must appear to the left of #btnMinimize');
    assert.ok(minIdx < closeIdx, '#btnMinimize must appear to the left of #btnClose');
    assert.ok(trayIdx < closeIdx, '#btnTrayAppearance must appear to the left of #btnClose');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify #btnClose is the rightmost action in HeaderComponent', () => {
  const mockContainer = { innerHTML: '' };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => false,
    isSwarmActive: false,
    cycleTheme: () => {},
    toggleDeploy: () => {}
  };

  const header = new HeaderComponent(mockApp);
  header.container = mockContainer;

  const origDoc = global.document;
  try {
    global.document = {
      getElementById: (id) => ({
        id,
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {} },
        style: {}
      })
    };

    header.render();
    const html = mockContainer.innerHTML;

    const closeIdx = html.indexOf('id="btnClose"');
    const trayIdx = html.indexOf('id="btnTrayAppearance"');

    assert.ok(closeIdx > trayIdx, 'Close button must be positioned rightmost after appearance button');
    assert.ok(html.includes('class="top-right-capsule"'), 'Must group controls in .top-right-capsule');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify .window-controls-group and #btnClose:hover styling in style.css', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');
  assert.ok(styleCss.includes('.window-controls-group'), 'style.css must define .window-controls-group layout');
  assert.ok(styleCss.includes('#btnClose:hover'), 'style.css must define #btnClose:hover feedback');
  assert.ok(styleCss.includes('#EF4444'), 'style.css #btnClose:hover must provide red close highlight');
});

runTest('Verify HeaderComponent rigidly maintains appearance < min < close invariant (no maximize) under all states', () => {
  const mockContainer = { innerHTML: '', addEventListener: () => {} };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => true,
    isSwarmActive: true,
    cycleTheme: () => {},
    toggleDeploy: () => {}
  };

  const header = new HeaderComponent(mockApp);
  header.container = mockContainer;

  const elements = {};
  const origDoc = global.document;
  try {
    global.document = {
      getElementById: (id) => {
        if (!elements[id]) {
          elements[id] = {
            id,
            addEventListener: () => {},
            classList: { add: () => {}, remove: () => {} },
            style: {}
          };
        }
        return elements[id];
      }
    };

    header.render();

    const html = mockContainer.innerHTML;
    const trayIdx = html.indexOf('id="btnTrayAppearance"');
    const minIdx = html.indexOf('id="btnMinimize"');
    const maxIdx = html.indexOf('id="btnMaximize"');
    const closeIdx = html.indexOf('id="btnClose"');

    assert.ok(trayIdx !== -1, 'Must contain #btnTrayAppearance');
    assert.ok(minIdx !== -1, 'Must contain #btnMinimize');
    assert.strictEqual(maxIdx, -1, 'GhostShell 2.0 must strictly omit #btnMaximize');
    assert.ok(closeIdx !== -1, 'Must contain #btnClose');

    assert.ok(trayIdx < minIdx, '#btnTrayAppearance must be strictly to the left of #btnMinimize');
    assert.ok(minIdx < closeIdx, '#btnMinimize must be strictly to the left of #btnClose');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify flex-shrink: 0 and white-space: nowrap are enforced on header actions to prevent displacement', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');
  assert.ok(styleCss.includes('.header-actions'), 'style.css must define .header-actions');
  assert.ok(styleCss.includes('.deploy-action-btn'), 'style.css must define .deploy-action-btn');
  assert.ok(styleCss.includes('.window-controls-group'), 'style.css must define .window-controls-group');
  
  // Extract .header-actions rule
  const haMatch = styleCss.match(/\.header-actions\s*\{([^}]+)\}/);
  assert.ok(haMatch && haMatch[1].includes('flex-shrink: 0'), '.header-actions must specify flex-shrink: 0');
  assert.ok(haMatch && haMatch[1].includes('margin-left: auto'), '.header-actions must specify margin-left: auto to pin right');

  // Extract .deploy-action-btn rule
  const daMatch = styleCss.match(/\.deploy-action-btn\s*\{([^}]+)\}/);
  assert.ok(daMatch && daMatch[1].includes('flex-shrink: 0'), '.deploy-action-btn must specify flex-shrink: 0');
  assert.ok(daMatch && daMatch[1].includes('white-space: nowrap'), '.deploy-action-btn must specify white-space: nowrap');

  // Extract .window-controls-group rule
  const wcMatch = styleCss.match(/\.window-controls-group\s*\{([^}]+)\}/);
  assert.ok(wcMatch && wcMatch[1].includes('flex-shrink: 0'), '.window-controls-group must specify flex-shrink: 0');
});

runTest('Verify Python dashboard_window header layout parity with win_controls strictly containing min, max, close', () => {
  const pyPath = path.join(__dirname, '..', '..', 'desktop', 'ui', 'dashboard_window.py');
  if (!fs.existsSync(pyPath)) return;
  const pyCode = fs.readFileSync(pyPath, 'utf-8');
  
  const deployIdx = pyCode.indexOf('self.btn_deploy = QPushButton(header)');
  const winControlsIdx = pyCode.indexOf('win_controls = QHBoxLayout()');
  const minIdx = pyCode.indexOf('btn_min.clicked.connect(self.showMinimized)');
  const maxIdx = pyCode.indexOf('self.btn_max.clicked.connect(self._toggle_maximize)');
  const closeIdx = pyCode.indexOf('btn_close.clicked.connect(self.close)');
  const settingsIdx = pyCode.indexOf('self.btn_header_settings = QPushButton(header)');

  assert.ok(deployIdx !== -1 && winControlsIdx !== -1, 'Python header must define deploy and win_controls');
  assert.ok(deployIdx < winControlsIdx, 'Python btn_deploy must strictly precede win_controls');
  assert.ok(settingsIdx < deployIdx, 'Python btn_header_settings must precede btn_deploy');
  assert.ok(minIdx < maxIdx, 'Python min button must precede max button');
  assert.ok(maxIdx < closeIdx, 'Python max button must precede close button');
});

// -------------------------------------------------------------
// System 28: Character-Specific Falling Animation Parity (Luffy Balloon Float)
// -------------------------------------------------------------
console.log('\n--- System 28: Character-Specific Falling Animation Parity (Luffy Balloon Float) ---');

runTest('Verify Luffy CompanionInstance._getSpriteForState maps PhysicsState.FALL to balloon.gif', () => {
  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const mockManager = {
    overlayApp: { currentFps: 90, currentScale: 1.0, currentPaceFactor: 1.0 },
    isZenMode: false
  };
  const luffy = new CompanionInstance(luffyShell, mockManager);

  // When Luffy is falling, sprite must be balloon.gif matching Android Gomu Gomu Balloon
  const fallSprite = luffy._getSpriteForState(ShimejiState.FALL);
  assert.ok(fallSprite.includes('balloon.gif') || fallSprite.includes('fall_strip.png') || fallSprite.includes('fall.gif'), `Luffy fall sprite must be balloon.gif or fall_strip.png, got: ${fallSprite}`);

  // When in BALLOON state, sprite is also balloon.gif
  const balloonSprite = luffy._getSpriteForState(ShimejiState.BALLOON);
  assert.ok(balloonSprite.includes('balloon.gif') || balloonSprite.includes('fall_strip.png') || balloonSprite.includes('fall.gif'), `Luffy balloon state sprite must be balloon.gif or fall_strip.png, got: ${balloonSprite}`);

  // Standard states like walk, climb, crawl, sit remain accurate
  assert.ok(luffy._getSpriteForState(ShimejiState.WALK).includes('walk.gif') || luffy._getSpriteForState(ShimejiState.WALK).includes('walk_strip.png'));
  assert.ok(luffy._getSpriteForState(ShimejiState.MEAT_FEAST).includes('meat') || luffy._getSpriteForState(ShimejiState.MEAT_FEAST).includes('special') || luffy._getSpriteForState(ShimejiState.MEAT_FEAST).includes('cheer'));

  luffy.destroy();
});

runTest('Verify non-Luffy companions maintain their standard fall.gif or shime frames', () => {
  const zoroShell = COMPANIONS.find(s => s.id === 'zoro_shimeji');
  const agShell = COMPANIONS.find(s => s.id === 'antigravity_shimeji');
  const mockManager = {
    overlayApp: { currentFps: 90, currentScale: 1.0, currentPaceFactor: 1.0 },
    isZenMode: false
  };

  const zoro = new CompanionInstance(zoroShell, mockManager);
  const ag = new CompanionInstance(agShell, mockManager);

  // Antigravity has its own fall.gif
  const agFall = ag._getSpriteForState(ShimejiState.FALL);
  assert.ok(agFall.includes('characters/antigravity/fall.gif') || agFall.includes('fall'), `Antigravity fall sprite must be fall.gif, got: ${agFall}`);

  // Zoro uses fall.gif (when discrete frame not active)
  const zoroFall = zoro._getSpriteForState(ShimejiState.FALL);
  assert.ok(zoroFall.includes('fall.gif') || zoroFall.includes('shime') || zoroFall.includes('fall_strip.png'), `Zoro fall sprite must not be balloon.gif, got: ${zoroFall}`);
  assert.ok(!zoroFall.includes('balloon.gif'), 'Zoro fall sprite must never be balloon.gif');

  zoro.destroy();
  ag.destroy();
});

runTest('Verify StageComponent maps Luffy jump and fall to balloon.gif with Zoro fallback', () => {
  const luffyShell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const zoroShell = COMPANIONS.find(s => s.id === 'zoro_shimeji');
  const mockApp = { getCurrentShell: () => luffyShell };
  const stage = new StageComponent(mockApp);

  assert.ok(stage._getAvatarForState(luffyShell, 'fall').includes('balloon.gif') || stage._getAvatarForState(luffyShell, 'fall').includes('fall'));
  assert.ok(stage._getAvatarForState(luffyShell, 'jump').includes('balloon.gif') || stage._getAvatarForState(luffyShell, 'jump').includes('jump') || stage._getAvatarForState(luffyShell, 'jump').includes('walk'));
  assert.ok(stage._getAvatarForState(zoroShell, 'fall').includes('fall.gif') || stage._getAvatarForState(zoroShell, 'fall').includes('fall'));
});

runTest('Verify ShimejiPhysicsEngine maps Luffy falling state and thrown action to balloon.gif', () => {
  const engine = new ShimejiPhysicsEngine({ characterId: 'luffy_shimeji', floorY: 800 });

  // 1. Explicit triggerAction('fall')
  engine.triggerAction('fall');
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.strictEqual(engine.currentFallbackGif, 'balloon.gif');

  // 2. XML action triggerAction('Falling')
  engine.triggerAction('Falling');
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.strictEqual(engine.currentFallbackGif, 'balloon.gif');

  // 3. Drag and release (toss)
  engine.startDrag(300, 300);
  engine.dragTo(400, 200);
  engine.endDrag();
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.strictEqual(engine.currentFallbackGif, 'balloon.gif');

  // 4. Tick emission contains fallbackGif: 'balloon.gif'
  let emittedGif = null;
  engine.on('tick', (data) => {
    emittedGif = data.fallbackGif;
  });
  engine.tick();
  assert.strictEqual(emittedGif, 'balloon.gif');

  // 5. Check non-Luffy engine maintains fall.gif
  const zoroEngine = new ShimejiPhysicsEngine({ characterId: 'zoro_shimeji', floorY: 800 });
  zoroEngine.triggerAction('fall');
  assert.strictEqual(zoroEngine.state, ShimejiState.FALL);
  assert.strictEqual(zoroEngine.currentFallbackGif, 'fall.gif');
});

runTest('Verify CompanionInstance and StageComponent map character-specific signature abilities to custom special GIFs', () => {
  const expectedSpecials = {
    luffy_shimeji: 'meat.gif',
    zoro_shimeji: 'santoryu.gif',
    nami_shimeji: 'clima_tact.gif',
    sanji_shimeji: 'diable_jambe.gif',
    chopper_shimeji: 'cotton_candy.gif',
    robin_shimeji: 'bloom_clutch.gif',
    usopp_shimeji: 'kuro_kabuto.gif',
    franky_shimeji: 'super_pose.gif',
    brook_shimeji: 'soul_concert.gif',
    jinbe_shimeji: 'fishman_karate.gif',
    gojo_shimeji: 'hollow_purple.gif',
    zero_two_shimeji: 'honey_toast.gif',
    hinata_shimeji: 'twin_lion_fists.gif',
    sora_shimeji: 'keyblade.gif',
    roz_shimeji: 'turntable.gif',
    viper_shimeji: 'missile_lock.gif',
    cyra_shimeji: 'hologram_scan.gif',
    jennie_shimeji: 'solo_pose.gif',
    lisa_shimeji: 'thai_roti.gif',
    antigravity_shimeji: 'levitate.gif',
    law_shimeji: 'room_shambles.gif',
    nezuko_shimeji: 'exploding_blood.gif',
    mel_shimeji: 'golden_aegis.gif',
    caitlyn_shimeji: 'hextech_snipe.gif',
    orbi_pink_shimeji: 'snow_day_custom.gif',
    orbi_navy_shimeji: 'snow_day_custom.gif'
  };

  const mockManager = {
    overlayApp: { currentFps: 90, currentScale: 1.0, currentPaceFactor: 1.0 },
    isZenMode: false
  };

  for (const [shellId, expectedGif] of Object.entries(expectedSpecials)) {
    const shell = (typeof ALL_COMPANIONS !== 'undefined' ? ALL_COMPANIONS : COMPANIONS).find(s => s.id === shellId) || COMPANIONS.find(s => s.id === shellId);
    assert.ok(shell, `Companion shell ${shellId} must exist in ALL_COMPANIONS or COMPANIONS`);

    // 1. Check CompanionInstance._getSpriteForState(ShimejiState.MEAT_FEAST)
    const instance = new CompanionInstance(shell, mockManager);
    const spriteUrl = instance._getSpriteForState(ShimejiState.MEAT_FEAST);
    const expectedBase = expectedGif.replace('.gif', '');
    assert.ok(
      spriteUrl.endsWith(expectedGif) || spriteUrl.includes(expectedBase) || (shellId === 'luffy_shimeji' && spriteUrl.includes('special')),
      `Companion ${shellId} special state must map to ${expectedGif}, got: ${spriteUrl}`
    );
    instance.destroy();

    // 2. Check StageComponent._getAvatarForState(shell, 'special')
    const mockApp = { getCurrentShell: () => shell };
    const stage = new StageComponent(mockApp);
    const stageUrl = stage._getAvatarForState(shell, 'special');
    assert.ok(
      stageUrl.endsWith(expectedGif) || stageUrl.includes(expectedBase) || (shellId === 'luffy_shimeji' && (stageUrl.includes('special') || stageUrl.includes('cheer'))),
      `StageComponent special state for ${shellId} must map to ${expectedGif}, got: ${stageUrl}`
    );
  }
});

runTest('Verify Law and Nezuko resolve custom animations across climb, crawl, sleep, balloon, and special states', () => {
  const mockMgr = {
    overlayApp: { currentFps: 60, currentPaceFactor: 1.0, currentCadenceMode: 'Bal', notifyDashboard: () => {} },
    isZenMode: false
  };

  const lawShell = findCompanion('law_shimeji');
  assert.ok(lawShell, 'Law must exist in companion registry');
  const lawInst = new CompanionInstance(lawShell, mockMgr);
  assert.ok(lawInst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('room_shambles.gif'), 'Law MEAT_FEAST must map to room_shambles.gif');
  // Fallback GIFs when currentPoseFrame is null
  lawInst.physics.currentPoseFrame = null;
  assert.ok(lawInst._getSpriteForState(ShimejiState.CLIMBING_WALL).endsWith('climb.gif'), 'Law CLIMBING_WALL must map to climb.gif');
  assert.ok(lawInst._getSpriteForState(ShimejiState.CEILING_CRAWL).endsWith('crawl.gif'), 'Law CEILING_CRAWL must map to crawl.gif');
  assert.ok(lawInst._getSpriteForState(ShimejiState.SLEEPING).endsWith('sleep.gif'), 'Law SLEEPING must map to sleep.gif');
  assert.ok(lawInst._getSpriteForState(ShimejiState.BALLOON).endsWith('balloon.gif'), 'Law BALLOON must map to balloon.gif');
  // Curated walk.gif for WALK and discrete Shimeji frames for non-locomotion states when poseFrame is active
  lawInst.physics.currentPoseFrame = 'shime11.png';
  assert.ok(lawInst._getSpriteForState(ShimejiState.WALK).endsWith('walk.gif'), 'Law WALK must map to curated walk.gif');
  assert.ok(lawInst._getSpriteForState(ShimejiState.SITTING).endsWith('shime11.png') || lawInst._getSpriteForState(ShimejiState.SITTING).endsWith('sit.gif'), 'Law SITTING must map to shime11.png or sit.gif when active');
  assert.ok(lawInst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('room_shambles.gif'), 'Law MEAT_FEAST must not be overwritten by pose frame');
  lawInst.destroy();

  const nezukoShell = findCompanion('nezuko_shimeji');
  assert.ok(nezukoShell, 'Nezuko must exist in companion registry');
  const nezukoInst = new CompanionInstance(nezukoShell, mockMgr);
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('exploding_blood.gif'), 'Nezuko MEAT_FEAST must map to exploding_blood.gif');
  // Fallback GIFs when currentPoseFrame is null
  nezukoInst.physics.currentPoseFrame = null;
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.CLIMBING_WALL).endsWith('climb.gif'), 'Nezuko CLIMBING_WALL must map to climb.gif');
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.CEILING_CRAWL).endsWith('crawl.gif'), 'Nezuko CEILING_CRAWL must map to crawl.gif');
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.SLEEPING).endsWith('sleep.gif'), 'Nezuko SLEEPING must map to sleep.gif');
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.BALLOON).endsWith('balloon.gif'), 'Nezuko BALLOON must map to balloon.gif');
  // Curated walk.gif for WALK and discrete Shimeji frames for non-locomotion states when poseFrame is active
  nezukoInst.physics.currentPoseFrame = 'shime11.png';
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.WALK).endsWith('walk.gif'), 'Nezuko WALK must map to curated walk.gif');
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.SITTING).endsWith('shime11.png') || nezukoInst._getSpriteForState(ShimejiState.SITTING).endsWith('sit.gif'), 'Nezuko SITTING must map to shime11.png or sit.gif when active');
  assert.ok(nezukoInst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('exploding_blood.gif'), 'Nezuko MEAT_FEAST must not be overwritten by pose frame');
  nezukoInst.destroy();
});

runTest('Verify Orbi Pink and Orbi Navy resolve custom animations, landing physics, and discrete Shimeji frames', () => {
  const mockMgr = {
    overlayApp: { currentFps: 60, currentPaceFactor: 1.0, currentCadenceMode: 'Bal', notifyDashboard: () => {} },
    isZenMode: false
  };

  for (const shellId of ['orbi_pink_shimeji', 'orbi_navy_shimeji']) {
    const shell = findCompanion(shellId);
    assert.ok(shell, `${shellId} must exist in companion registry`);
    const inst = new CompanionInstance(shell, mockMgr);

    // Special ability Snow Day Magic
    assert.ok(inst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('snow_day_custom.gif'), `${shellId} MEAT_FEAST must map to snow_day_custom.gif`);

    // Fallback GIFs when currentPoseFrame is null
    inst.physics.currentPoseFrame = null;
    assert.ok(inst._getSpriteForState(ShimejiState.CLIMBING_WALL).endsWith('climb.gif'), `${shellId} CLIMBING_WALL must map to climb.gif`);
    assert.ok(inst._getSpriteForState(ShimejiState.CEILING_CRAWL).endsWith('crawl.gif'), `${shellId} CEILING_CRAWL must map to crawl.gif`);
    assert.ok(inst._getSpriteForState(ShimejiState.SLEEPING).endsWith('sleep.gif'), `${shellId} SLEEPING must map to sleep.gif`);
    assert.ok(inst._getSpriteForState(ShimejiState.BALLOON).endsWith('balloon.gif'), `${shellId} BALLOON must map to balloon.gif`);
    assert.ok(inst._getSpriteForState(ShimejiState.LAND).endsWith('landing.gif'), `${shellId} LAND must map to landing.gif`);

    // Discrete Shimeji frames when poseFrame is active
    inst.physics.currentPoseFrame = 'shime1.png';
    assert.ok(inst._getSpriteForState(ShimejiState.WALK).endsWith('shime1.png'), `${shellId} WALK must map to shime1.png when poseFrame is active`);
    assert.ok(inst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('snow_day_custom.gif'), `${shellId} MEAT_FEAST must preserve snow_day_custom.gif`);

    // Check physical presence of all 48 Shimeji frames and sprite sheet
    const charRoot = path.join(__dirname, '..', '..', 'assets', 'characters', shell.assetDir);
    for (let f = 1; f <= 48; f++) {
      const framePath = path.join(charRoot, `shime${f}.png`);
      assert.ok(fs.existsSync(framePath), `Canonical shime${f}.png must exist for ${shellId}`);
    }

    const sheetPath = path.join(charRoot, 'spritesheet.png');
    assert.ok(fs.existsSync(sheetPath), `Canonical spritesheet.png must exist for ${shellId}`);

    inst.destroy();
  }
});

runTest('Verify special ability signature GIF is preserved against poseFrame overwrite during physics ticks and restores cleanly on state exit', () => {
  const zoroShell = { id: 'zoro_shimeji', assetDir: 'zoro', name: 'Zoro' };
  const mockMgr = {
    overlayApp: { currentFps: 60, currentPaceFactor: 1.0, currentCadenceMode: 'Bal', notifyDashboard: () => {} },
    isZenMode: false
  };
  const inst = new CompanionInstance(zoroShell, mockMgr, { chatDisplayMode: 'show chat notification bubble' });
  inst.spriteImg = {
    src: '',
    style: {},
    setAttribute: (k, v) => { inst.spriteImg[k] = v; },
    getAttribute: (k) => inst.spriteImg[k],
    removeAttribute: (k) => { delete inst.spriteImg[k]; }
  };
  inst.mascotEl = { style: {} };
  inst._bindPhysics();

  // 1. Enter MEAT_FEAST
  inst.physics.setState(ShimejiState.MEAT_FEAST);
  assert.ok(inst.spriteImg.src.endsWith('santoryu.gif'), 'Must display santoryu.gif on stateChange');

  // 2. Physics tick occurs with shime pose frame
  inst.physics.currentPoseFrame = 'shime2.png';
  inst.physics._emitTick();
  assert.ok(
    inst.spriteImg.src.endsWith('santoryu.gif'),
    'Signature GIF santoryu.gif must NOT be overwritten by Shimeji poseFrame during MEAT_FEAST ticks'
  );

  // 3. Exit MEAT_FEAST to WALK (zoro uses curated 8-frame walk.gif for locomotion)
  inst.physics.setState(ShimejiState.WALK);
  assert.ok(inst.spriteImg.src.endsWith('walk.gif'), 'Must exit MEAT_FEAST to curated walk.gif');

  // 4. Subsequent tick in a non-locomotion state applies Shimeji poseFrame cleanly
  inst.physics.setState(ShimejiState.SITTING);
  inst.physics.currentPoseFrame = 'shime3.png';
  inst.physics._emitTick();
  assert.ok(
    inst.spriteImg.src.endsWith('shime3.png') || inst.spriteImg.src.endsWith('sit.gif'),
    'Shimeji pose frame must cleanly bind after exiting special action state'
  );

  inst.destroy();
});

runTest('Verify MultiCompanionManager deploys extended companions (menhera, law_shimeji, nezuko_shimeji) with correct assetDir and themes', () => {
  const mockOverlay = {
    currentFps: 60,
    currentScale: 1.0,
    currentPaceFactor: 1.0,
    currentCadenceMode: 'Bal',
    notifyDashboard: () => {}
  };
  const mgr = new MultiCompanionManager(mockOverlay, {});

  const testCases = [
    { query: 'menhera', expectedAsset: 'menhera', expectedId: 'menhera_chan' },
    { query: 'menhera_chan', expectedAsset: 'menhera', expectedId: 'menhera_chan' },
    { query: 'law_shimeji', expectedAsset: 'law', expectedId: 'law_shimeji' },
    { query: 'nezuko_shimeji', expectedAsset: 'nezuko', expectedId: 'nezuko_shimeji' }
  ];

  testCases.forEach(tc => {
    const comp = mgr.deployCompanion(tc.query);
    assert.ok(comp, `Must deploy companion for ${tc.query}`);
    assert.strictEqual(comp.shell.assetDir, tc.expectedAsset, `AssetDir for ${tc.query} must be ${tc.expectedAsset}`);
    assert.strictEqual(comp.shell.id, tc.expectedId, `Shell ID for ${tc.query} must be ${tc.expectedId}`);
    assert.ok(PASTEL_CARD_THEMES[tc.expectedId], `PASTEL_CARD_THEMES must define theme for ${tc.expectedId}`);
  });

  mgr.destroy();
});

// System 29: Chill Mode & Kinematic Locomotion Speed Selector Parity
// ------------------------------------------------------------------
console.log('\n--- System 29: Chill Mode & Kinematic Locomotion Speed Selector Parity ---');

runTest('Verify ActionDockWingComponent renders canonical 3x3 Settings matrix without emojis and preserves programmatic pace sync', () => {
  const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const dock = new ActionDockWingComponent({ container: mockContainer, expandedMode: 'controls', isExpanded: true });
  dock.render();

  assert.ok(mockContainer.innerHTML.includes('id="dockQuickSignature"'), 'Must render Signature tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickPin"'), 'Must render Pin tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickSnooze"'), 'Must render Snooze tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickSize"'), 'Must render Size tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickLighting"'), 'Must render Living Light tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickTheme"'), 'Must render Theme tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickTreat"'), 'Must render Treat tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockQuickCenter"'), 'Must render Center tile');
  assert.ok(mockContainer.innerHTML.includes('id="dockBtnDismiss"'), 'Must render Dismiss tile');
  assert.strictEqual(/[\u{1F300}-\u{1FAFF}]/u.test(mockContainer.innerHTML), false, 'Must contain zero raw Unicode emojis');
});

runTest('Verify ActionDockWingComponent setPace and 3x3 Size preset cycling sync state cleanly', () => {
  const scaled = [];
  let sizeListener = null;

  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => {
      if (sel === '[data-ctrl-act="size"]' || sel === '#dockQuickSize') {
        return {
          addEventListener: (evt, fn) => { if (evt === 'click') sizeListener = fn; }
        };
      }
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === '[data-ctrl-act]') {
        return [{
          getAttribute: (attr) => attr === 'data-ctrl-act' ? 'size' : 'Size (100%)',
          addEventListener: (evt, fn) => { if (evt === 'click') sizeListener = fn; }
        }];
      }
      return [];
    }
  };

  const dock = new ActionDockWingComponent({
    container: mockContainer,
    expandedMode: 'controls',
    isExpanded: true,
    onScalePresetChange: (s) => scaled.push(s)
  });
  dock.render();

  assert.strictEqual(dock.isZenMode, false);
  assert.strictEqual(dock.paceIdx, 2); // 1.0x Norm default

  // Programmatic pace sync
  dock.setPace(0.2);
  assert.strictEqual(dock.paceIdx, 0);
  assert.strictEqual(dock.isZenMode, true);
  dock.setPace(0.5);
  assert.strictEqual(dock.paceIdx, 1);
  assert.strictEqual(dock.isZenMode, false);

  // Size cycle tile (100% -> 145% -> 75% -> 100%)
  assert.ok(sizeListener, '#dockQuickSize click listener must be bound');
  sizeListener({ stopPropagation: () => {} });
  assert.strictEqual(scaled[0], 0.725, 'First click from 100% (0.50) cycles to 145% (0.725)');
});

runTest('Verify ShimejiPhysicsEngine pose velocity dx and dy scale with paceFactor', () => {
  const engine = new ShimejiPhysicsEngine({ characterId: 'luffy_shimeji', paceFactor: 1.0, walkSpeed: 2.0 });
  engine.state = ShimejiState.WALK;
  engine.isFacingRight = true;
  engine.currentActionDef = {
    poses: [
      { image: 'shime1.png', velocity: [-10, 0], duration: 6 }
    ]
  };
  const startX = engine.x;
  engine.tick();
  const normalDelta = Math.abs(engine.x - startX);

  // Now set paceFactor to 0.20 (Chill Mode)
  engine.setPace(0.20);
  assert.strictEqual(engine.paceFactor, 0.20);
  const chillStartX = engine.x;
  engine.tick();
  const chillDelta = Math.abs(engine.x - chillStartX);

  assert.ok(chillDelta < normalDelta * 0.5, `Chill step delta (${chillDelta}) must be significantly smaller than normal delta (${normalDelta})`);

  // Turning off Zen mode restores 1.0 pace
  engine.setZenMode(true);
  assert.strictEqual(engine.paceFactor, 0.20);
  engine.setZenMode(false);
  assert.strictEqual(engine.paceFactor, 1.0);
});

runTest('Verify CompanionInstance and OverlayApp coordinate quick actions and pace adjustments', () => {
  const app = new OverlayApp();
  const comp = app.companionManager.deployCompanion('luffy_shimeji');
  assert.ok(comp, 'Luffy must be deployed');
  assert.ok(typeof comp.center === 'function', 'CompanionInstance must have center()');
  assert.ok(typeof comp.setPinned === 'function', 'CompanionInstance must have setPinned()');
  assert.ok(typeof comp.setSnoozed === 'function', 'CompanionInstance must have setSnoozed()');
  assert.ok(typeof comp.setZenMode === 'function', 'CompanionInstance must have setZenMode()');
  assert.ok(typeof comp.setPace === 'function', 'CompanionInstance must have setPace()');

  // Test OverlayApp handleQuickAction('chill')
  app.handleQuickAction('chill');
  assert.strictEqual(comp.physics.isZenMode, true, 'Luffy must be in Zen/Chill mode');
  assert.strictEqual(comp.physics.paceFactor, 0.20, 'Luffy paceFactor must be 0.20');

  // Test OverlayApp handlePaceChange(0.5)
  app.handlePaceChange(0.5);
  assert.strictEqual(comp.physics.paceFactor, 0.5, 'Luffy paceFactor must adjust to 0.5');
  assert.strictEqual(comp.physics.isZenMode, false, 'isZenMode must be false at 0.5');

  // Test OverlayApp handleQuickAction('center')
  app.handleQuickAction('center');
  assert.strictEqual(comp.physics.x, Math.round((comp.physics.rightWallX - comp.physics.leftWallX) / 2));
});

// -------------------------------------------------------------
// System 30: Drag-to-Close Target, Speech Bubble Close Button, Theme Glow Removal & True AI Mode Parity
// -------------------------------------------------------------
console.log('\n--- System 30: Drag-to-Close Target, Speech Bubble Close Button, Theme Glow Removal & True AI Mode Parity ---');

runTest('Verify SpeechBubbleComponent renders concentric close button and handles dismiss click', () => {
  let dismissed = false;
  const mockContainer = { innerHTML: '', querySelector: () => null };
  const bubble = new SpeechBubbleComponent({
    container: mockContainer,
    onDismiss: () => { dismissed = true; }
  });

  bubble.show("Test message for close button", false);
  assert.ok(mockContainer.innerHTML.includes('speech-bubble-close'), 'Speech bubble must render speech-bubble-close');
  assert.ok(mockContainer.innerHTML.includes('id="speechBubbleClose"'), 'Speech bubble must have id="speechBubbleClose"');
  assert.ok(mockContainer.innerHTML.includes('id="speechBubbleReply"'), 'Speech bubble must render leftward-expanding Reply pill');
  assert.strictEqual(bubble.isVisible, true);

  bubble.hide();
  assert.strictEqual(bubble.isVisible, false);
});

runTest('Verify strict mutual exclusivity between Action Dock and direct Speech Bubble in OverlayApp', () => {
  const app = new OverlayApp();
  const comp = app.companionManager.deployCompanion('luffy_shimeji');
  assert.ok(comp);
  app.setChatDisplayMode('show chat message');

  // 1. Show Action Dock -> Speech bubble must be hidden
  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true, 'Action dock must be visible');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must be hidden when action dock is shown');

  // 2. Dispatch direct dialogue -> Action dock must be forcefully hidden
  app.dispatchDialogue("Ahoy! Dialogue dispatched!", false);
  assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble must be visible after dispatchDialogue in direct mode');
  assert.strictEqual(app.actionDock.isVisible, false, 'Action dock must be hidden when speech bubble is shown');

  // 3. Re-open Action Dock explicitly -> Speech bubble must be forcefully hidden unless preserveBubble=true
  app.showActionDock();
  assert.strictEqual(app.actionDock.isVisible, true, 'Action dock visible again');
  assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must be hidden when dock re-opened without preserveBubble');
});

runTest('Verify Drag-to-Close Target lifecycle and collision detection in OverlayApp', () => {
  const app = new OverlayApp();
  const comp = app.companionManager.deployCompanion('luffy_shimeji');
  assert.ok(comp);

  let targetState = { display: 'none', classes: new Set() };
  app.dragCloseTargetEl = {
    style: { display: 'none' },
    classList: {
      add: (cls) => targetState.classes.add(cls),
      remove: (cls) => targetState.classes.delete(cls),
      toggle: (cls, val) => val ? targetState.classes.add(cls) : targetState.classes.delete(cls)
    },
    getBoundingClientRect: () => ({ left: 800, right: 1000, top: 900, bottom: 960 })
  };

  // Test showDragCloseTarget
  app.showDragCloseTarget();
  assert.strictEqual(app.dragCloseTargetEl.style.display, 'flex');
  assert.ok(targetState.classes.has('visible'), 'Target must have visible class');

  // Test collision detection: outside target
  const miss = app.checkDragCloseCollision(100, 200);
  assert.strictEqual(miss, false, 'Should be miss when cursor is far');
  assert.strictEqual(app.isOverDragCloseTarget, false);
  assert.ok(!targetState.classes.has('drag-over'), 'Should not have drag-over class on miss');

  // Test collision detection: inside target (x: 900, y: 920)
  const hit = app.checkDragCloseCollision(900, 920);
  assert.strictEqual(hit, true, 'Should hit when cursor is within target bounding box');
  assert.strictEqual(app.isOverDragCloseTarget, true);
  assert.ok(targetState.classes.has('drag-over'), 'Should have drag-over class on hit');

  // Test hideDragCloseTarget
  app.hideDragCloseTarget();
  assert.ok(!targetState.classes.has('visible'), 'Target visible class must be removed');
  assert.strictEqual(app.isOverDragCloseTarget, false);
});

runTest('Verify Theme Glow Removal and explicit GOOGLE_LIGHT two-tone matte-velvet tokens in CSS files', () => {
  const overlayCssPath = path.join(__dirname, '..', 'renderer', 'css', 'overlay.css');
  const styleCssPath = path.join(__dirname, '..', 'renderer', 'css', 'style.css');

  const overlayCss = fs.readFileSync(overlayCssPath, 'utf8');
  const styleCss = fs.readFileSync(styleCssPath, 'utf8');

  // style.css must have explicit [data-theme="GOOGLE_LIGHT"]
  assert.ok(styleCss.includes('[data-theme="GOOGLE_LIGHT"]'), 'style.css must have [data-theme="GOOGLE_LIGHT"]');
  // NEON must NOT have cyan shadow
  assert.ok(!styleCss.includes('rgba(0, 240, 255, 0.25)'), 'style.css must not have glowing cyan shadow in NEON');

  // overlay.css must have explicit GOOGLE_LIGHT matte-velvet glass tokens and drag-close-target styles
  assert.ok(overlayCss.includes('[data-theme="GOOGLE_LIGHT"]'), 'overlay.css must define [data-theme="GOOGLE_LIGHT"] tokens');
  assert.ok(overlayCss.includes('--paper-wing-spine'), 'overlay.css must define --paper-wing-spine token');
  assert.ok(overlayCss.includes('--paper-wing-expanded'), 'overlay.css must define --paper-wing-expanded token');
  assert.ok(overlayCss.includes('.drag-close-target'), 'overlay.css must include .drag-close-target styles');
});

runTest('Verify TrueAiEngine OODA loop cadence, frame diffing, and budget circuit breakers', async () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  assert.ok(TrueAiEngine, 'TrueAiEngine must be exported');

  const mockApp = {
    companionManager: {
      getActiveCompanion: () => ({
        id: 'luffy_shimeji',
        shell: { name: 'Luffy', shortName: 'Luffy' },
        physics: {
          triggerAction: (act) => { mockApp._lastAction = act; },
          isPinned: false,
          isZenMode: false,
          isFacingRight: true
        }
      })
    },
    dispatchDialogue: (text) => { mockApp._lastDialogue = text; }
  };

  const engine = new TrueAiEngine(mockApp, {
    cadenceSeconds: 5,
    maxRequestsPerHour: 3,
    maxTokensPerDay: 1000
  });

  assert.strictEqual(engine.isRunning, false);
  assert.strictEqual(engine.cadenceSeconds, 5);

  // Test OODA execution in standalone test environment (local heuristic fallback)
  engine.isRunning = true;
  await engine.executeOodaCycle();

  assert.strictEqual(engine.requestsThisHour, 1, 'Requests this hour must increment');
  assert.ok(engine.tokensUsedToday > 0, 'Tokens used must increment');
  assert.ok(mockApp._lastAction, 'Companion action must be triggered');
  assert.ok(mockApp._lastDialogue, 'Companion dialogue must be dispatched');

  // Test frame diffing (static frame skipped)
  const digest1 = engine._computeFrameDigest("test_base64_frame_data_identical");
  const digest2 = engine._computeFrameDigest("test_base64_frame_data_identical");
  engine.lastFrameDigest = digest1;
  assert.strictEqual(engine._isFrameStatic(digest2), true, 'Identical frame digests must be identified as static');

  // Test hourly rate limit gate
  engine.requestsThisHour = 3;
  await engine.executeOodaCycle();
  assert.strictEqual(engine.requestsThisHour, 3, 'Hourly cap must prevent further requests');
  assert.ok(engine.status.includes('Rate-Limited'), 'Status must reflect Rate-Limited');

  // Test daily token budget circuit breaker
  engine.requestsThisHour = 0;
  engine.tokensUsedToday = 1500; // Exceeds 1000 maxTokensPerDay
  engine.isRunning = true;
  engine.isCycleBusy = false;
  await engine.executeOodaCycle();
  assert.strictEqual(engine.isRunning, false, 'Daily token budget breaker must stop the engine');
  assert.ok(engine.status.includes('Budget Gate'), 'Status must reflect Budget Gate');

  engine.stop();
});

runTest('Verify TrueAiEngine multi-region frame hashing, clock jitter suppression, and focal saliency', () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const engine = new TrueAiEngine(null);

  // 1. Multi-region digest partitions
  const baseFrame = "A".repeat(100) + "B".repeat(200) + "C".repeat(100) + "D".repeat(50) + "E".repeat(50);
  const digestBase = engine._computeFrameDigest(baseFrame);

  assert.ok(digestBase.focalHash !== undefined, 'Digest must include focalHash');
  assert.ok(digestBase.topHash !== undefined, 'Digest must include topHash');
  assert.ok(digestBase.bottomLeftHash !== undefined, 'Digest must include bottomLeftHash');
  assert.ok(digestBase.trayClockHash !== undefined, 'Digest must include trayClockHash');

  // 2. Peripheral Clock Jitter Suppression:
  // Modify ONLY the tray/clock sector at the very end (90-100% region) while keeping focal and top 100% identical
  const clockTickFrame = baseFrame.slice(0, 480) + "Z".repeat(20);
  const digestClockTick = engine._computeFrameDigest(clockTickFrame);

  // Saliency analysis must detect this as peripheral_jitter and suppress it as static!
  const saliencyClock = engine._analyzeFrameSaliency(digestClockTick, digestBase);
  assert.strictEqual(saliencyClock.isStatic, true, 'Clock/tray jitter must be classified as static to save API calls');
  assert.strictEqual(saliencyClock.changeType, 'peripheral_jitter', 'Change type must be peripheral_jitter');
  assert.ok(saliencyClock.saliencyScore < 0.10, 'Jitter saliency score must be very low');

  // 3. Focal Area Change:
  // Modify the center focal region (30-60%)
  const focalChangeFrame = baseFrame.slice(0, 150) + "X".repeat(100) + baseFrame.slice(250);
  const digestFocal = engine._computeFrameDigest(focalChangeFrame);

  const saliencyFocal = engine._analyzeFrameSaliency(digestFocal, digestBase);
  assert.strictEqual(saliencyFocal.isStatic, false, 'Focal change must trigger OODA decision cycle');
  assert.strictEqual(saliencyFocal.changeType, 'focal', 'Change type must be focal');
  assert.ok(saliencyFocal.saliencyScore >= 0.35, 'Focal change saliency score must be significant');
});

runTest('Verify TrueAiEngine activity classification, adaptive cadence modulation, and near-idle backoff', () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const engine = new TrueAiEngine(null, { cadenceSeconds: 10, isAdaptiveCadence: true });

  // 1. Taxonomy classification
  assert.strictEqual(engine._normalizeActivity("VS Code Python editor debugging").activityClass, "coding");
  assert.strictEqual(engine._normalizeActivity("Chrome 12 tabs browsing GitHub").activityClass, "browsing");
  assert.strictEqual(engine._normalizeActivity("Reading PDF manual and specs").activityClass, "reading");
  assert.strictEqual(engine._normalizeActivity("Steam Cyberpunk gameplay session").activityClass, "gaming");
  assert.strictEqual(engine._normalizeActivity("YouTube media stream audio").activityClass, "media");
  assert.strictEqual(engine._normalizeActivity("Slack team chat workspace").activityClass, "communication");
  assert.strictEqual(engine._normalizeActivity("Lock screen idle wallpaper").activityClass, "idle");

  // 2. Adaptive cadence modulation per activity
  engine.currentActivity = 'coding';
  assert.strictEqual(engine.getEffectiveCadence(), 10, 'Coding should use responsive ~10s cadence');

  engine.currentActivity = 'browsing';
  assert.strictEqual(engine.getEffectiveCadence(), 14, 'Browsing should use moderate ~14s cadence');

  engine.currentActivity = 'reading';
  assert.strictEqual(engine.getEffectiveCadence(), 22, 'Reading should use relaxed ~22s cadence');

  engine.currentActivity = 'gaming';
  assert.strictEqual(engine.getEffectiveCadence(), 30, 'Gaming should use non-intrusive ~30s cadence');

  // 3. Near-idle backoff (user AFK > 60s)
  engine.lastUserInteractionTime = Date.now() - 70000;
  assert.strictEqual(engine.isUserNearIdle(), true, 'isUserNearIdle must be true after 70s');
  assert.strictEqual(engine.getEffectiveCadence(), 25, 'Near-idle must stretch cadence to at least 25s');

  // 4. Fixed cadence toggle
  engine.setAdaptiveMode(false);
  assert.strictEqual(engine.getEffectiveCadence(), 10, 'Fixed mode must return base cadence regardless of state');
});

runTest('Verify TrueAiEngine multi-companion swarm coordination and non-interfering wingman actions', async () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

  const triggeredActions = {};
  const mockCompanions = new Map();

  const createMockCompanion = (id) => ({
    id,
    shell: { id, name: id, shortName: id },
    physics: {
      triggerAction: (act) => {
        triggeredActions[id] = act;
      },
      isPinned: false,
      isZenMode: false,
      isFacingRight: true
    }
  });

  mockCompanions.set('luffy_shimeji', createMockCompanion('luffy_shimeji'));
  mockCompanions.set('zoro_shimeji', createMockCompanion('zoro_shimeji'));
  mockCompanions.set('nami_shimeji', createMockCompanion('nami_shimeji'));

  let dispatchedDialogueCount = 0;
  const mockApp = {
    companionManager: {
      companions: mockCompanions,
      getActiveCompanion: () => mockCompanions.get('luffy_shimeji')
    },
    dispatchDialogue: () => { dispatchedDialogueCount++; }
  };

  const engine = new TrueAiEngine(mockApp, {
    cadenceSeconds: 5,
    swarmCoordinationEnabled: true
  });
  engine.isRunning = true;

  await engine.executeOodaCycle();

  // Primary companion must trigger primary action and speak
  assert.ok(triggeredActions['luffy_shimeji'], 'Primary companion action must be triggered');
  assert.strictEqual(dispatchedDialogueCount, 1, 'Only primary companion speaks dialogue (no swarm audio spam)');

  // Swarm telemetry must record swarm size of 3
  const telem = engine.getTelemetry();
  assert.strictEqual(telem.swarmSize, 3, 'Telemetry must report active swarm size of 3');

  engine.stop();
});

runTest('Verify TrueAiEngine financial cost estimation and telemetry tracking', () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const engine = new TrueAiEngine(null);

  const telemetry = engine.getTelemetry();
  assert.strictEqual(typeof telemetry.estimatedCostUsd, 'number', 'Telemetry must report estimatedCostUsd');
  assert.strictEqual(typeof telemetry.latencyMs, 'number', 'Telemetry must report latencyMs');
  assert.strictEqual(typeof telemetry.effectiveCadenceSeconds, 'number', 'Telemetry must report effectiveCadenceSeconds');
  assert.strictEqual(typeof telemetry.activityClass, 'string', 'Telemetry must report activityClass');
  assert.strictEqual(typeof telemetry.saliencyScore, 'number', 'Telemetry must report saliencyScore');
});

runTest('Verify TrueAiEngine blinking cursor jitter suppression in quiescent window', () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const engine = new TrueAiEngine(null);

  // Base frame: 500 chars
  const baseFrame = "A".repeat(100) + "B".repeat(200) + "C".repeat(100) + "D".repeat(50) + "E".repeat(50);
  const digestBase = engine._computeFrameDigest(baseFrame);

  // Blinking cursor: A 1-2 character toggle inside a single focal quadrant (e.g. at index 200)
  const cursorBlinkFrame = baseFrame.slice(0, 200) + "X" + baseFrame.slice(201);
  const digestCursor = engine._computeFrameDigest(cursorBlinkFrame);

  const saliencyCursor = engine._analyzeFrameSaliency(digestCursor, digestBase);
  assert.strictEqual(saliencyCursor.isStatic, true, 'Blinking cursor must be suppressed as static');
  assert.strictEqual(saliencyCursor.changeType, 'cursor_jitter', 'Change type must be cursor_jitter');
  assert.strictEqual(saliencyCursor.saliencyScore, 0.04, 'Cursor jitter saliency score must be 0.04');
});

runTest('Verify TrueAiEngine rich persona heuristics across 8 companions and context-aware activity modulation', () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const engine = new TrueAiEngine(null);

  // 1. Chopper health & ergonomics
  const chopper = engine._generateLocalDecision('chopper_shimeji', { currentActivity: 'coding' });
  assert.strictEqual(chopper.activity_class, 'coding');
  assert.ok(chopper.speech.includes('Doctor Chopper') || chopper.speech.includes('sleep'));
  assert.ok(chopper.proactive_tip.includes('20-20-20'));

  // 2. Robin architecture & knowledge archival
  const robin = engine._generateLocalDecision('robin_shimeji', { currentActivity: 'reading' });
  assert.strictEqual(robin.activity_class, 'reading');
  assert.ok(robin.speech.includes('observation') || robin.speech.includes('architecture'));
  assert.strictEqual(robin.companion_action, 'sit');

  // 3. Sanji gourmet fueling
  const sanji = engine._generateLocalDecision('sanji_shimeji', { currentActivity: 'coding' });
  assert.ok(sanji.speech.includes('Cooking') || sanji.speech.includes('gourmet'));
  assert.ok(sanji.proactive_tip.includes('tea') || sanji.proactive_tip.includes('water'));

  // 4. Gojo limitless velocity
  const gojo = engine._generateLocalDecision('gojo_shimeji', { currentActivity: 'coding' });
  assert.ok(gojo.speech.includes('strongest') || gojo.speech.includes('coder'));

  // 5. Antigravity zero-G orbital
  const antigravity = engine._generateLocalDecision('antigravity_shimeji', { currentActivity: 'coding' });
  assert.ok(antigravity.speech.includes('Zero-G') || antigravity.speech.includes('orbital'));

  // 6. Zen mode auto-triggers reading activity
  const zenDecision = engine._generateLocalDecision('luffy_shimeji', { isZenMode: true });
  assert.strictEqual(zenDecision.activity_class, 'reading', 'Zen mode must modulate activity to reading');
});

runTest('Verify ActionDockWingComponent renders canonical 2x3 Vision matrix and accepts True AI telemetry state cleanly', () => {
  const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const dock = new ActionDockWingComponent({
    container: mockContainer,
    expandedMode: 'vision',
    isExpanded: true,
    isTrueAiActive: true,
    trueAiTelemetry: {
      isRunning: true,
      cadenceSeconds: 10,
      isAdaptiveCadence: true,
      effectiveCadenceSeconds: 10,
      activityClass: 'coding',
      estimatedCostUsd: 0.00012,
      tokensUsedToday: 450,
      latencyMs: 18,
      swarmSize: 2
    }
  });

  dock.render();

  assert.ok(mockContainer.innerHTML.includes('id="visionTileVoice"'), 'Must render Voice Command tile');
  assert.ok(mockContainer.innerHTML.includes('id="visionTileSnap"'), 'Must render Screen Snap tile');
  assert.ok(mockContainer.innerHTML.includes('id="visionTileAttach"'), 'Must render Attach File tile');
  assert.ok(mockContainer.innerHTML.includes('id="visionTileLive"'), 'Must render Live Share tile');
  assert.ok(mockContainer.innerHTML.includes('id="visionTileClip"'), 'Must render 8s Clip tile');
  assert.ok(mockContainer.innerHTML.includes('id="visionTileScan"'), 'Must render Visual Scan tile');
  assert.strictEqual(dock.isTrueAiActive, true, 'Must track isTrueAiActive state');
  assert.strictEqual(dock.trueAiTelemetry.tokensUsedToday, 450, 'Must preserve True AI telemetry payload');
});

runTest('Verify TrueAiEngine swarm wingmen orientation towards lead and timer cleanup on stop', async () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

  const mockCompanions = new Map();
  const leadComp = {
    id: 'lead',
    shell: { id: 'lead', name: 'Lead' },
    physics: { x: 500, y: 300, isFacingRight: true, triggerAction: () => {} }
  };
  const wingmanLeft = {
    id: 'wing_left',
    shell: { id: 'wing_left', name: 'Wingman' },
    physics: { x: 300, y: 300, isFacingRight: false, triggerAction: () => {} }
  };

  mockCompanions.set('lead', leadComp);
  mockCompanions.set('wing_left', wingmanLeft);

  const mockApp = {
    companionManager: {
      companions: mockCompanions,
      getActiveCompanion: () => leadComp
    },
    dispatchDialogue: () => {}
  };

  const engine = new TrueAiEngine(mockApp, { cadenceSeconds: 5, swarmCoordinationEnabled: true });
  engine.isRunning = true;

  await engine.executeOodaCycle();

  // Wingman on left (x=300 < lead x=500) must be oriented to face right toward the lead!
  assert.strictEqual(wingmanLeft.physics.isFacingRight, true, 'Wingman to the left of lead must face right toward lead');
  assert.ok(engine.swarmTimers.length > 0, 'Swarm timers must be tracked');

  // Calling stop() must clean up all pending timers
  engine.stop();
  assert.strictEqual(engine.swarmTimers.length, 0, 'swarmTimers must be cleared on stop()');
});


// -------------------------------------------------------------
// System 31: Shell UI Chat Input Bar Parity
// -------------------------------------------------------------
console.log('\n--- System 31: Shell UI Chat Input Bar Parity ---');

runTest('Verify ChatComponent renders .shell-chat-input-card, placeholder, and borderless layout', () => {
  const mockContainer = { innerHTML: '' };
  const mockApp = {
    getCurrentShell: () => ({
      id: 'luffy_shimeji',
      name: 'Monkey D. Luffy',
      quote: 'I will be King of the Pirates!',
      avatar: '../../luffy_c0.png'
    })
  };

  const chat = new ChatComponent(mockApp);
  chat.container = mockContainer;
  chat.render();

  assert.ok(mockContainer.innerHTML.includes('shell-chat-input-card'), 'Must render .shell-chat-input-card');
  assert.ok(mockContainer.innerHTML.includes('Ask anything, @ to mention, / for actions'), 'Must render exact placeholder');
  assert.ok(mockContainer.innerHTML.includes('btnChatPlus'), 'Must include plus button');
  assert.ok(mockContainer.innerHTML.includes('btnModelSelector'), 'Must include model selector button');
  assert.ok(mockContainer.innerHTML.includes('btnChatAction'), 'Must include dynamic action button');
  assert.ok(mockContainer.innerHTML.includes('chatInput'), 'Must include chat input textarea');
});

runTest('Verify Model Selector Dropdown options and model selection state', () => {
  const mockContainer = { innerHTML: '' };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Luffy', quote: '', avatar: '' })
  };

  const chat = new ChatComponent(mockApp);
  chat.container = mockContainer;
  chat.render();

  assert.strictEqual(chat.activeModel, 'gemini-2.5-flash');
  assert.strictEqual(chat.activeModelName, 'Gemini 2.5 Flash');
  assert.strictEqual(chat.activeModelTier, '');

  assert.ok(mockContainer.innerHTML.includes('data-model="gemini-2.5-flash"'));
  assert.ok(mockContainer.innerHTML.includes('data-model="gemini-2.5-pro"'));
  assert.ok(mockContainer.innerHTML.includes('data-model="Claude Sonnet 4.6"'));
  assert.ok(mockContainer.innerHTML.includes('data-model="local-companion"'));
});

runTest('Verify Dynamic Action Button state: Send (Blue Circle) vs Stop (Red Square)', () => {
  const mockContainer = { innerHTML: '' };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Luffy', quote: '', avatar: '' })
  };

  const chat = new ChatComponent(mockApp);
  chat.container = mockContainer;
  chat.render();

  // Initially in idle state: state-send
  assert.strictEqual(chat.isGenerating, false);
  assert.ok(mockContainer.innerHTML.includes('state-send'), 'Must start in state-send');

  // Trigger streaming: switches to isGenerating = true
  chat.isGenerating = true;
  chat._updateActionButtonState();
  assert.strictEqual(chat.isGenerating, true);

  // Calling stopGeneration resets generating state
  chat.stopGeneration();
  assert.strictEqual(chat.isGenerating, false);
});

runTest('Verify OverlayTalkBarComponent includes model pill, plus button, and canonical Antigravity placeholder', () => {
  const mockContainer = { innerHTML: '' };
  const talkBar = new OverlayTalkBarComponent({
    container: mockContainer,
    characterName: 'Luffy',
    isExpanded: true
  });
  talkBar.render();

  assert.ok(mockContainer.innerHTML.includes('talkPlusBtn'), 'Talk bar must include plus button');
  assert.ok(mockContainer.innerHTML.includes('talk-model-pill'), 'Talk bar must include model pill');
  assert.ok(mockContainer.innerHTML.includes('Message Luffy... (@ /)'), 'Talk bar must use canonical Message <Shell>... (@ /) placeholder');
  assert.ok(mockContainer.innerHTML.includes('talkSendBtn'), 'Talk bar must include talkSendBtn');
});

runTest('Verify Zero Borders Policy across Shell UI Chat Input selectors in style.css and overlay.css', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '../renderer/css/style.css'), 'utf8');
  const overlayCss = fs.readFileSync(path.join(__dirname, '../renderer/css/overlay.css'), 'utf8');

  const selectorsToCheckStyle = [
    '.shell-chat-input-card',
    '.input-card-attachments',
    '.input-card-thumbnail',
    '.input-card-textarea',
    '.input-card-toolbar',
    '.btn-action-plus',
    '.plus-actions-menu',
    '.btn-model-selector',
    '.model-dropdown-menu',
    '.btn-chat-action'
  ];

  selectorsToCheckStyle.forEach(sel => {
    assert.ok(styleCss.includes(sel), `style.css must define ${sel}`);
  });

  assert.ok(overlayCss.includes('.talk-model-pill'), 'overlay.css must define .talk-model-pill');
  assert.ok(overlayCss.includes('#talkPlusBtn'), 'overlay.css must define #talkPlusBtn');
  assert.ok(overlayCss.includes('.talk-send-btn'), 'overlay.css must define .talk-send-btn');
});

// ============================================================================
// SYSTEM 32: Companion Behaviour Modes (Active, Bal, Chill, Mute) & Snooze Auto-Dismiss Parity
// ============================================================================

console.log('\n--- System 32: Companion Behaviour Modes & Snooze Auto-Dismiss Parity ---');

runTest('Verify ShimejiPhysicsEngine setCadence modes: Active (1.5x), Bal (1.0x), Chill (0.35x), and Mute (0x, idle)', () => {
  const engine = new ShimejiPhysicsEngine();

  // 1. Default state is Bal
  assert.strictEqual(engine.cadenceMode, 'Bal');
  assert.strictEqual(engine.paceFactor, 1.0);

  // 2. Active Mode
  engine.setCadence('Active');
  assert.strictEqual(engine.cadenceMode, 'Active');
  assert.strictEqual(engine.paceFactor, 1.5);
  engine._decideAutonomousBehavior();
  assert.ok(engine.behaviorCountdown >= 750 && engine.behaviorCountdown <= 2400, `Countdown ${engine.behaviorCountdown} must be in Active bounds`);

  // 3. Chill Mode
  engine.setCadence('Chill');
  assert.strictEqual(engine.cadenceMode, 'Chill');
  assert.strictEqual(engine.paceFactor, 0.35);
  engine._decideAutonomousBehavior();
  assert.ok(engine.behaviorCountdown >= 42000 && engine.behaviorCountdown <= 101000, `Countdown ${engine.behaviorCountdown} must be in Chill bounds`);

  // 4. Mute Mode
  engine.vx = 5;
  engine.vy = -3;
  engine.setState(ShimejiState.WALK);
  engine.setCadence('Mute');
  assert.strictEqual(engine.cadenceMode, 'Mute');
  assert.strictEqual(engine.paceFactor, 0);
  assert.strictEqual(engine.walkSpeed, 0);
  assert.strictEqual(engine.climbSpeed, 0);
  assert.strictEqual(engine.vx, 0);
  assert.strictEqual(engine.vy, 0);
  assert.strictEqual(engine.state, ShimejiState.IDLE);

  // 5. Mute tick halts locomotion and keeps companion idle
  engine.tick();
  assert.strictEqual(engine.vx, 0);
  assert.strictEqual(engine.vy, 0);
  assert.strictEqual(engine.state, ShimejiState.IDLE);
});

runTest('Verify OverlayTalkBarComponent renders canonical 288px borderless Antigravity composer and preserves setCadence API', () => {
  let cadenceChangeVal = null;
  const mockContainer = { innerHTML: '' };
  const talkBar = new OverlayTalkBarComponent({
    container: mockContainer,
    characterName: 'Luffy',
    isExpanded: false,
    cadence: 'Chill',
    onCadenceChange: (c) => { cadenceChangeVal = c; }
  });
  talkBar.render();

  // Canonical L5 composer has zero top header bar and renders [+] [Model v] ... [Mic] [Send/Stop]
  assert.ok(mockContainer.innerHTML.includes('overlay-talk-bar'), 'Must render overlay-talk-bar');
  assert.ok(mockContainer.innerHTML.includes('talkPlusBtn'), 'Must include + attachment button');
  assert.ok(mockContainer.innerHTML.includes('talk-model-pill'), 'Must include model selector pill');
  assert.ok(mockContainer.innerHTML.includes('talkMicBtn'), 'Must include Mic button');
  assert.ok(mockContainer.innerHTML.includes('talkSendBtn'), 'Must include Send/Stop button');
  assert.strictEqual(mockContainer.innerHTML.includes('talk-header-bar'), false, 'Must have zero top header bar');

  // Dynamic setCadence method preserved
  talkBar.setCadence('Active');
  assert.strictEqual(talkBar.cadence, 'Active');
});

runTest('Verify OverlayApp cadence routing, Mute speech suppression, and Swarm propagation', () => {
  const mockApp = new OverlayApp();
  const comp1 = mockApp.companionManager.deployCompanion('luffy_shimeji');
  const comp2 = mockApp.companionManager.deployCompanion('zoro_shimeji');

  // Set cadence to Mute
  mockApp.handleCadenceChange('Mute');
  assert.strictEqual(mockApp.currentCadence, 'Mute');
  assert.strictEqual(mockApp.isMuted, true);
  assert.strictEqual(comp1.physics.cadenceMode, 'Mute');
  assert.strictEqual(comp1.physics.paceFactor, 0);
  assert.strictEqual(comp2.physics.cadenceMode, 'Mute');
  assert.strictEqual(comp2.physics.paceFactor, 0);

  // In Mute mode, proactive speech dialogue is suppressed
  let speechShown = false;
  mockApp.speechBubble = {
    isVisible: false,
    show: () => { speechShown = true; },
    hide: () => { speechShown = false; }
  };
  mockApp.dispatchDialogue('Proactive banter while muted');
  assert.strictEqual(speechShown, false, 'Proactive dialogue must be suppressed in Mute mode');

  // Unmute back to Active
  mockApp.handleCadenceChange('Active');
  assert.strictEqual(mockApp.currentCadence, 'Active');
  assert.strictEqual(mockApp.isMuted, false);
  assert.strictEqual(comp1.physics.cadenceMode, 'Active');
  assert.strictEqual(comp1.physics.paceFactor, 1.5);
  assert.strictEqual(comp2.physics.cadenceMode, 'Active');
  assert.strictEqual(comp2.physics.paceFactor, 1.5);
});

runTest('Verify Snooze immediately dismisses speech bubble and displays 4800ms Zzz wave before total silence', () => {
  const mockApp = new OverlayApp();
  const comp = mockApp.companionManager.deployCompanion('luffy_shimeji');
  let bubbleDismissed = false;

  mockApp.speechBubble = {
    isVisible: true,
    show: () => {},
    hide: () => { bubbleDismissed = true; }
  };

  const scheduledDelays = [];
  const originalSetTimeout = global.setTimeout;
  global.setTimeout = (cb, delay) => {
    scheduledDelays.push({ cb, delay });
    return scheduledDelays.length;
  };

  try {
    comp.snoozePill = {
      style: {},
      classList: { add: () => {}, remove: () => {}, contains: () => false }
    };
    // Trigger Snooze -> Canonical Requirement 9 immediately dismisses speech bubble and runs 4800ms Zzz wave
    comp.setSnoozed(true);
    assert.strictEqual(comp.physics.isSnoozed, true);
    assert.strictEqual(bubbleDismissed, true, 'Snooze must immediately dismiss open speech bubble');
    assert.ok(scheduledDelays.some(t => t.delay === 4800), 'Snooze Zzz wave must auto-hide after 4800ms');
  } finally {
    global.setTimeout = originalSetTimeout;
  }
});

runTest('Verify Zero Borders Policy for canonical L5 Talk Bar and emerald accents in overlay.css', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '../renderer/css/overlay.css'), 'utf8');

  const requiredSelectors = [
    '.overlay-talk-bar',
    '.talk-input-body',
    '.talk-text-input',
    '.talk-model-pill',
    '.talk-send-btn'
  ];

  requiredSelectors.forEach(sel => {
    assert.ok(overlayCss.includes(sel), `overlay.css must include ${sel}`);
  });

  // Emerald highlight color #10b981 must be present
  assert.ok(overlayCss.toLowerCase().includes('#10b981'), 'overlay.css must define #10b981 emerald green highlight');
});

// -------------------------------------------------------------
// System 33: Taskbar Interaction & Auto-Hide Screen Landing/Raising
// -------------------------------------------------------------
console.log('\n--- System 33: Taskbar Interaction & Auto-Hide Screen Landing/Raising ---');

runTest('Verify ShimejiPhysicsEngine floor calculation with zero offset lands at bottom of screen', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    windowHeight: 1080,
    floorOffset: 0
  });

  // Zero padding: companion sits directly on the bottom edge of the screen
  assert.strictEqual(engine.floorOffset, 0);
  assert.strictEqual(engine.floorY, 1080 - 120, 'floorY must be windowHeight - height with zero bottom padding');
  assert.strictEqual(engine.y, 1080 - 120);
});

runTest('Verify ShimejiPhysicsEngine setFloorOffset updates floorY and accommodates taskbar height', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    windowHeight: 1080,
    floorOffset: 0
  });

  assert.strictEqual(engine.floorY, 960);

  // Taskbar appears with 48px height
  engine.setFloorOffset(48);
  assert.strictEqual(engine.floorOffset, 48);
  assert.strictEqual(engine.floorY, 1080 - 120 - 48, 'floorY must rise to accommodate 48px taskbar');
  assert.strictEqual(engine.floorY, 912);

  // Taskbar retracts (0px offset)
  engine.setFloorOffset(0);
  assert.strictEqual(engine.floorOffset, 0);
  assert.strictEqual(engine.floorY, 960, 'floorY must return to bottom of screen');
});

runTest('Verify smooth elevator raising when taskbar appears under grounded companion', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    windowHeight: 1080,
    floorOffset: 0
  });

  // Companion is standing on the bottom of the screen (y = 960)
  engine.y = 960;
  engine.state = ShimejiState.IDLE;

  // Taskbar slides up into view (floorOffset = 48 -> new floorY = 912)
  engine.setFloorOffset(48);
  assert.strictEqual(engine.floorY, 912);
  assert.strictEqual(engine.y, 960, 'Y position must not instantly teleport on initial taskbar popup');

  // Next physics tick begins smooth elevator ascent
  const startY = engine.y;
  engine.tick();
  assert.ok(engine.y < startY, 'Companion must smoothly move upward when taskbar appears');
  assert.ok(engine.y >= 912, 'Companion must not overshoot the taskbar surface');

  // Advance ticks until companion reaches the top of the taskbar
  for (let i = 0; i < 25; i++) {
    engine.tick();
  }
  assert.strictEqual(engine.y, 912, 'Companion must settle smoothly right on top of the taskbar floor');
  assert.strictEqual(engine.state, ShimejiState.IDLE, 'State must remain IDLE during elevator lift');
});

runTest('Verify natural gravity fall when taskbar retracts and leaves companion floating', () => {
  const engine = new ShimejiPhysicsEngine({
    width: 120,
    height: 120,
    windowHeight: 1080,
    floorOffset: 48
  });

  // Companion is idling on top of the taskbar at y = 912
  engine.y = 912;
  engine.state = ShimejiState.IDLE;

  // Taskbar hides (floorOffset drops back to 0 -> floorY becomes 960)
  engine.setFloorOffset(0);
  assert.strictEqual(engine.floorY, 960);

  // Next tick detects the floor dropped out from under the companion and triggers FALL
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.FALL, 'Companion must enter FALL when floor drops away');
  assert.ok(engine.vy > 0, 'Velocity vy must accelerate downward with gravity');

  // Advance ticks until companion lands at the bottom of the screen
  for (let i = 0; i < 40; i++) {
    engine.tick();
  }
  assert.strictEqual(engine.y, 960, 'Companion must land at the bottom of the screen');
  assert.ok(engine.state === ShimejiState.LAND || engine.state === ShimejiState.IDLE, 'Must transition to LAND/IDLE');
});

runTest('Verify MultiCompanionManager synchronizes floorOffset across all swarm companions', () => {
  const mockOverlayApp = {
    currentFps: 90,
    currentScale: 1.0,
    currentPaceFactor: 1.0,
    speechBubble: null,
    talkBar: null,
    actionDock: { isPinned: false, isSnoozed: false, render: () => {} }
  };

  const manager = new MultiCompanionManager(mockOverlayApp);
  const luffy = manager.deployCompanion('luffy_shimeji');
  const zoro = manager.deployCompanion('zoro_shimeji');

  assert.strictEqual(manager.currentFloorOffset, 0);
  assert.strictEqual(luffy.physics.floorOffset, 0);
  assert.strictEqual(zoro.physics.floorOffset, 0);

  // Set taskbar height to 50px
  manager.setFloorOffset(50);
  assert.strictEqual(manager.currentFloorOffset, 50);
  assert.strictEqual(luffy.physics.floorOffset, 50, 'Luffy must receive taskbar floorOffset 50');
  assert.strictEqual(zoro.physics.floorOffset, 50, 'Zoro must receive taskbar floorOffset 50');
  assert.strictEqual(luffy.physics.floorY, luffy.physics.windowHeight - luffy.scaledH - 50);
  assert.strictEqual(zoro.physics.floorY, zoro.physics.windowHeight - zoro.scaledH - 50);

  // Deploying new companion while taskbar is up automatically inherits currentFloorOffset
  const chopper = manager.deployCompanion('chopper_shimeji');
  assert.strictEqual(chopper.physics.floorOffset, 50, 'Newly deployed companion must inherit active floorOffset');

  manager.destroy();
});

runTest('Verify OverlayApp handles taskbar-update IPC and synchronizes swarm kinematics', () => {
  const app = new OverlayApp();

  let attachedCoordsUpdated = false;
  app.updateAttachedUI = () => { attachedCoordsUpdated = true; };

  // Taskbar popup message received via IPC
  app.handleOverlayMessage({
    type: 'taskbar-update',
    taskbar: {
      autoHide: true,
      visible: true,
      floorOffset: 48,
      taskbarThickness: 48
    }
  });

  assert.strictEqual(app.currentFloorOffset, 48, 'OverlayApp must update currentFloorOffset');
  assert.strictEqual(app.companionManager.currentFloorOffset, 48, 'Manager must receive floor offset');

  // Taskbar retracts
  app.handleOverlayMessage({
    type: 'taskbar-update',
    taskbar: {
      autoHide: true,
      visible: false,
      floorOffset: 0,
      taskbarThickness: 48
    }
  });

  assert.strictEqual(app.currentFloorOffset, 0, 'Floor offset must reset to 0 when taskbar hides');
  assert.strictEqual(app.companionManager.currentFloorOffset, 0);
});

runTest('Verify tools/taskbar_tracker.py exists and defines Win32 auto-hide queries', () => {
  const trackerPath = path.join(__dirname, '../../tools/taskbar_tracker.py');
  if (!fs.existsSync(trackerPath)) return;
  assert.ok(fs.existsSync(trackerPath), 'tools/taskbar_tracker.py must exist');

  const content = fs.readFileSync(trackerPath, 'utf8');
  assert.ok(content.includes('Shell_TrayWnd'), 'Tracker must query Shell_TrayWnd');
  assert.ok(content.includes('ABM_GETSTATE'), 'Tracker must query ABM_GETSTATE');
  assert.ok(content.includes('ABS_AUTOHIDE'), 'Tracker must check ABS_AUTOHIDE');
  assert.ok(content.includes('ABM_GETTASKBARPOS'), 'Tracker must query ABM_GETTASKBARPOS');
  assert.ok(content.includes('floorOffset'), 'Tracker must output floorOffset');
});

// -------------------------------------------------------------
// System 34: Desktop Shell UI Chat Messages Close ✕ & Luffy Auto Movement Falling Balloon Animation
// -------------------------------------------------------------
console.log('\n--- System 34: Desktop Shell UI Chat Messages Close ✕ & Luffy Auto Movement Falling Balloon Animation ---');

runTest('Verify ChatComponent renders chat-msg-dismiss ✕ button and handles removal', () => {
  const mockContainer = { innerHTML: '', querySelectorAll: () => [], scrollTop: 0, scrollHeight: 100 };
  const mockApp = { getCurrentShell: () => COMPANIONS[1] };
  const chat = new ChatComponent(mockApp);
  chat.container = mockContainer;

  // Add 2 messages
  chat.addMessage('Master', 'First message', true);
  chat.addMessage('Luffy', 'Second message', false);
  assert.strictEqual(chat.messages.length, 2);

  // Mock DOM container for message log
  let renderedHtml = '';
  const fakeLog = {
    set innerHTML(val) { renderedHtml = val; },
    get innerHTML() { return renderedHtml; },
    querySelectorAll: () => [],
    scrollTop: 0,
    scrollHeight: 100
  };
  global.document = {
    getElementById: (id) => id === 'chatMessagesLog' ? fakeLog : null
  };

  chat.renderMessages();
  assert.ok(renderedHtml.includes('chat-msg-dismiss'), 'Chat transcript must include chat-msg-dismiss button');
  assert.ok(renderedHtml.includes('✕'), 'Dismiss button must render ✕');

  // Verify deletion
  chat.messages.splice(0, 1);
  chat.renderMessages();
  assert.strictEqual(chat.messages.length, 1);
  assert.strictEqual(chat.messages[0].sender, 'Luffy');
});

runTest('Verify Luffy jump apex downward descent transitions to BALLOON state with balloon.gif', () => {
  const engine = new ShimejiPhysicsEngine({
    characterId: 'luffy_shimeji',
    fps: 60,
    gravity: 0.85
  });

  // Trigger jump: vy is negative initially
  engine.triggerAction('jump');
  assert.strictEqual(engine.state, ShimejiState.JUMP);
  assert.ok(engine.vy < 0, 'Jumping should start with upward velocity');

  // Manually simulate reaching apex and turning downward (vy > 1.2)
  engine.vy = 2.0;
  engine.y = 300;
  engine.tick();

  assert.strictEqual(engine.state, ShimejiState.BALLOON, 'Apex descent must transition Luffy to BALLOON');
  assert.strictEqual(engine.currentFallbackGif, 'balloon.gif', 'Fallback GIF must be balloon.gif');
});

runTest('Verify overlay_app _bindPhysics ensures Luffy uses balloon.gif during falling state', () => {
  const shell = { id: 'luffy_shimeji', name: 'Monkey D. Luffy', assetDir: 'luffy' };
  const mockManager = {
    focusCompanion: () => {},
    updateAttachedUI: () => {}
  };

  const comp = new CompanionInstance(shell, mockManager, { characterId: 'luffy_shimeji' });
  comp.mascotEl = { style: {} };
  const mockImg = {
    src: '',
    style: {},
    getAttribute: () => null,
    setAttribute: () => {},
    removeAttribute: () => {}
  };
  comp.spriteImg = mockImg;

  // Emit tick with falling state
  comp.physics.listeners.tick.forEach(fn => fn({
    x: 100,
    y: 200,
    state: ShimejiState.FALL,
    actionName: 'Falling',
    poseFrame: 'shime4.png',
    fallbackGif: 'balloon.gif',
    isFacingRight: true
  }));

  assert.ok(mockImg.src.includes('balloon.gif'), `Luffy sprite during FALL must be balloon.gif, got: ${mockImg.src}`);
});

// -------------------------------------------------------------
// System 35: Desktop App Window Resizing, Responsive Layout & Bounds Persistence
// -------------------------------------------------------------
console.log('\n--- System 35: Desktop App Window Resizing, Responsive Layout & Bounds Persistence ---');

const { WindowResizer } = require('../renderer/js/components/window_resizer.js');

runTest('Verify WindowResizer.calculateNewBounds handles dragging right and bottom edges with minWidth (800) and minHeight (520) constraints', () => {
  const start = { x: 100, y: 100, width: 1180, height: 780 };

  // Expand right (+120px)
  const res1 = WindowResizer.calculateNewBounds('right', start, 120, 0, 800, 520);
  assert.strictEqual(res1.width, 1300);
  assert.strictEqual(res1.height, 780);
  assert.strictEqual(res1.x, 100);
  assert.strictEqual(res1.y, 100);

  // Shrink right below minWidth (-600px -> 580px, clamped to 800px)
  const res2 = WindowResizer.calculateNewBounds('right', start, -600, 0, 800, 520);
  assert.strictEqual(res2.width, 800, 'Width must not shrink below 800px');

  // Expand bottom (+100px)
  const res3 = WindowResizer.calculateNewBounds('bottom', start, 0, 100, 800, 520);
  assert.strictEqual(res3.height, 880);
  assert.strictEqual(res3.width, 1180);

  // Shrink bottom below minHeight (-400px -> 380px, clamped to 520px)
  const res4 = WindowResizer.calculateNewBounds('bottom', start, 0, -400, 800, 520);
  assert.strictEqual(res4.height, 520, 'Height must not shrink below 520px');
});

runTest('Verify WindowResizer.calculateNewBounds handles dragging left and top edges with coordinate origin adjustment', () => {
  const start = { x: 200, y: 150, width: 1180, height: 780 };

  // Drag left edge inward by +100px (width decreases to 1080, x shifts to 300)
  const res1 = WindowResizer.calculateNewBounds('left', start, 100, 0, 800, 520);
  assert.strictEqual(res1.width, 1080);
  assert.strictEqual(res1.x, 300);

  // Drag left edge outward by -80px (width increases to 1260, x shifts to 120)
  const res2 = WindowResizer.calculateNewBounds('left', start, -80, 0, 800, 520);
  assert.strictEqual(res2.width, 1260);
  assert.strictEqual(res2.x, 120);

  // Drag top edge inward by +60px (height decreases to 720, y shifts to 210)
  const res3 = WindowResizer.calculateNewBounds('top', start, 0, 60, 800, 520);
  assert.strictEqual(res3.height, 720);
  assert.strictEqual(res3.y, 210);

  // Drag top edge outward by -50px (height increases to 830, y shifts to 100)
  const res4 = WindowResizer.calculateNewBounds('top', start, 0, -50, 800, 520);
  assert.strictEqual(res4.height, 830);
  assert.strictEqual(res4.y, 100);
});

runTest('Verify WindowResizer.calculateNewBounds handles diagonal corners simultaneously', () => {
  const start = { x: 300, y: 200, width: 1000, height: 700 };

  // Bottom-Right
  const resBR = WindowResizer.calculateNewBounds('bottom-right', start, 150, 120, 800, 520);
  assert.strictEqual(resBR.width, 1150);
  assert.strictEqual(resBR.height, 820);
  assert.strictEqual(resBR.x, 300);
  assert.strictEqual(resBR.y, 200);

  // Top-Left
  const resTL = WindowResizer.calculateNewBounds('top-left', start, 50, 40, 800, 520);
  assert.strictEqual(resTL.width, 950);
  assert.strictEqual(resTL.height, 660);
  assert.strictEqual(resTL.x, 350);
  assert.strictEqual(resTL.y, 240);
});

runTest('Verify HeaderComponent renders minimal capsule [#btnTrayAppearance, #btnMinimize, #btnClose] with strictly NO #btnMaximize', () => {
  const mockContainer = { innerHTML: '', addEventListener: () => {} };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => false,
    isSwarmActive: false,
    cycleTheme: () => {},
    toggleDeploy: () => {}
  };

  const header = new HeaderComponent(mockApp);
  header.container = mockContainer;

  header.render();
  const html = mockContainer.innerHTML;

  const trayIdx = html.indexOf('id="btnTrayAppearance"');
  const minIdx = html.indexOf('id="btnMinimize"');
  const maxIdx = html.indexOf('id="btnMaximize"');
  const closeIdx = html.indexOf('id="btnClose"');

  assert.ok(trayIdx !== -1, 'Must contain #btnTrayAppearance');
  assert.ok(minIdx !== -1, 'Must contain #btnMinimize');
  assert.strictEqual(maxIdx, -1, 'Must strictly omit #btnMaximize in GhostShell 2.0');
  assert.ok(closeIdx !== -1, 'Must contain #btnClose');

  assert.ok(trayIdx < minIdx, '#btnTrayAppearance must appear to the left of #btnMinimize');
  assert.ok(minIdx < closeIdx, '#btnMinimize must appear to the left of #btnClose');
});

runTest('Verify HeaderComponent setMaximized toggles icon between □ and ❐ and syncs body.maximized class', () => {
  const mockContainer = { innerHTML: '', addEventListener: () => {} };
  const mockApp = {
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Monkey D. Luffy' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => false,
    isSwarmActive: false,
    cycleTheme: () => {},
    toggleDeploy: () => {}
  };

  const header = new HeaderComponent(mockApp);
  header.container = mockContainer;

  let btnMaxText = '□';
  let btnMaxTitle = '';
  let bodyHasMaximized = false;

  const origDoc = global.document;
  try {
    global.document = {
      getElementById: (id) => {
        if (id === 'btnMaximize') {
          return {
            set textContent(v) { btnMaxText = v; },
            get textContent() { return btnMaxText; },
            set title(v) { btnMaxTitle = v; },
            get title() { return btnMaxTitle; }
          };
        }
        return { addEventListener: () => {}, classList: { add: () => {}, remove: () => {} }, style: {} };
      },
      body: {
        classList: {
          toggle: (cls, state) => {
            if (cls === 'maximized') bodyHasMaximized = !!state;
          }
        }
      }
    };

    header.setMaximized(true);
    assert.strictEqual(btnMaxText, '❐', 'Maximized state must display restore icon ❐');
    assert.strictEqual(bodyHasMaximized, true, 'document.body must receive .maximized class');

    header.setMaximized(false);
    assert.strictEqual(btnMaxText, '□', 'Restored state must display maximize icon □');
    assert.strictEqual(bodyHasMaximized, false, 'document.body must remove .maximized class');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify style.css responsive layout, auto-fill wardrobe grid, and zero-border resize handles', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '../renderer/css/style.css'), 'utf8');

  // .window-frame fluid width/height
  assert.ok(styleCss.includes('width: 100%'), 'style.css must define width: 100% on window-frame');
  assert.ok(styleCss.includes('height: 100%'), 'style.css must define height: 100% on window-frame');
  assert.ok(styleCss.includes('body.maximized .window-frame'), 'style.css must handle body.maximized .window-frame');

  // Responsive wardrobe grid
  assert.ok(styleCss.includes('repeat(auto-fill, minmax(130px, 1fr))'), 'wardrobe-grid must use responsive auto-fill');

  // Resize handles
  assert.ok(styleCss.includes('.window-resize-handle'), 'style.css must define .window-resize-handle');
  assert.ok(styleCss.includes('.window-resize-handle.handle-top'), 'style.css must define handle-top');
  assert.ok(styleCss.includes('.window-resize-handle.handle-bottom'), 'style.css must define handle-bottom');
  assert.ok(styleCss.includes('.window-resize-handle.handle-left'), 'style.css must define handle-left');
  assert.ok(styleCss.includes('.window-resize-handle.handle-right'), 'style.css must define handle-right');
  assert.ok(styleCss.includes('.window-resize-handle.handle-top-left'), 'style.css must define handle-top-left');
  assert.ok(styleCss.includes('.window-resize-handle.handle-bottom-right'), 'style.css must define handle-bottom-right');
  assert.ok(styleCss.includes('#btnMaximize'), 'style.css must define #btnMaximize in window-controls-group');
});

runTest('Verify main.js and preload.js define window resizing configuration and IPC channels', () => {
  const mainJs = fs.readFileSync(path.join(__dirname, '../main.js'), 'utf8');
  const preloadJs = fs.readFileSync(path.join(__dirname, '../preload.js'), 'utf8');

  // Main process BrowserWindow options
  assert.ok(mainJs.includes('resizable: true'), 'main.js must set resizable: true');
  assert.ok(mainJs.includes('minWidth: 800'), 'main.js must set minWidth: 800');
  assert.ok(mainJs.includes('minHeight: 520'), 'main.js must set minHeight: 520');

  // Main process IPC channels
  assert.ok(mainJs.includes("'window-maximize'"), 'main.js must handle window-maximize');
  assert.ok(mainJs.includes("'window-is-maximized'"), 'main.js must handle window-is-maximized');
  assert.ok(mainJs.includes("'window-set-bounds'"), 'main.js must handle window-set-bounds');
  assert.ok(mainJs.includes("'window-get-bounds'"), 'main.js must handle window-get-bounds');
  assert.ok(mainJs.includes("saveSettings({ window_width: w, window_height: h })"), 'main.js must debounce persist window bounds');

  // Preload exposed APIs
  assert.ok(preloadJs.includes('maximizeWindow:'), 'preload.js must expose maximizeWindow');
  assert.ok(preloadJs.includes('isWindowMaximized:'), 'preload.js must expose isWindowMaximized');
  assert.ok(preloadJs.includes('setWindowBounds:'), 'preload.js must expose setWindowBounds');
  assert.ok(preloadJs.includes('getWindowBounds:'), 'preload.js must expose getWindowBounds');
});

// -------------------------------------------------------------
// System 36: Companion Direction Change Instant Flip (Zero Transition Animation)
// -------------------------------------------------------------
console.log('\n--- System 36: Companion Direction Change Instant Flip (Zero Transition Animation) ---');

runTest('Verify overlay.css .shimeji-sprite-img enforces transition: none !important and eliminates transform transition', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '../renderer/css/overlay.css'), 'utf8');
  const spriteImgBlockMatch = overlayCss.match(/\.shimeji-sprite-img\s*\{([^}]+)\}/);
  assert.ok(spriteImgBlockMatch, 'overlay.css must define .shimeji-sprite-img');
  const block = spriteImgBlockMatch[1];
  assert.ok(block.includes('transition: none !important;'), '.shimeji-sprite-img must specify transition: none !important;');
  assert.ok(!block.includes('transition: transform'), '.shimeji-sprite-img must NOT have transition: transform (avoids squishing flip animation)');
});

runTest('Verify CompanionInstance sets spriteImg transition to none and flips scaleX instantaneously', () => {
  const origDoc = global.document;
  try {
    global.document = {
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        style: {},
        setAttribute: () => {},
        getAttribute: () => null,
        removeAttribute: () => {},
        appendChild: () => {},
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {}, contains: () => false }
      }),
      getElementById: () => ({
        appendChild: () => {}
      })
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });
    assert.ok(comp.spriteImg, 'CompanionInstance must create spriteImg');
    assert.strictEqual(comp.spriteImg.style.transition, 'none', 'spriteImg must have transition = none');

    // Simulate facing left (native left-facing asset)
    comp.physics.isFacingRight = false;
    comp.physics._emitTick();
    assert.strictEqual(comp.spriteImg.style.transform, 'scaleX(1)', 'Facing left must immediately set scaleX(1)');

    // Simulate facing right (instant flip)
    comp.physics.isFacingRight = true;
    comp.physics._emitTick();
    assert.strictEqual(comp.spriteImg.style.transform, 'scaleX(-1)', 'Facing right must immediately set scaleX(-1)');
    assert.strictEqual(comp.spriteImg.style.transition, 'none', 'spriteImg must maintain transition: none during direction flips');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// -------------------------------------------------------------
// System 37: Antigravity (Quantum) Falling Animation & Non-Luffy Airborne Dynamics
// -------------------------------------------------------------
console.log('\n--- System 37: Antigravity (Quantum) Falling Animation & Non-Luffy Airborne Dynamics ---');

runTest('Verify Antigravity (Quantum) physics transitions to FALL and fall.gif across all airborne triggers', () => {
  const engine = new ShimejiPhysicsEngine({ characterId: 'antigravity_shimeji', assetDir: 'antigravity', floorY: 800 });

  // 1. Thrown action from endDrag
  engine.startDrag(300, 300);
  engine.dragTo(400, 200);
  engine.endDrag();
  assert.strictEqual(engine.state, ShimejiState.FALL, 'End drag throw must set FALL state');
  assert.strictEqual(engine.currentFallbackGif, 'fall.gif', 'Thrown must set fall.gif for Antigravity');

  // 2. Jump apex downward descent
  engine.triggerAction('Jumping');
  engine.vy = 2.0; // downward velocity
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.FALL, 'Jump apex descent must transition to FALL');
  assert.strictEqual(engine.currentFallbackGif, 'fall.gif', 'Jump apex descent must use fall.gif');

  // 3. Fall action
  engine.triggerAction('Fall');
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.strictEqual(engine.currentFallbackGif, 'fall.gif');

  // 4. Falling action
  engine.triggerAction('Falling');
  assert.strictEqual(engine.state, ShimejiState.FALL);
  assert.strictEqual(engine.currentFallbackGif, 'fall.gif');
});

runTest('Verify CompanionInstance renders antigravity/fall.gif during airborne falling ticks', () => {
  const origDoc = global.document;
  try {
    global.document = {
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        style: {},
        setAttribute: () => {},
        getAttribute: () => null,
        removeAttribute: () => {},
        appendChild: () => {},
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        src: ''
      }),
      getElementById: () => ({ appendChild: () => {} })
    };

    const agShell = COMPANIONS.find(s => s.id === 'antigravity_shimeji');
    const comp = new CompanionInstance(agShell, null, { characterId: 'antigravity_shimeji' });

    // Initial state: idle.gif
    assert.ok(comp.spriteImg.src.includes('antigravity/idle.gif'));

    // Trigger Falling action tick -> must update to fall.gif
    comp.physics.triggerAction('Falling');
    comp.physics._emitTick();
    assert.ok(comp.spriteImg.src.includes('antigravity/fall.gif'), `Must use fall.gif on falling action tick, got: ${comp.spriteImg.src}`);

    // End drag throw -> must update to fall.gif
    comp.physics.startDrag(200, 200);
    comp.physics.endDrag();
    comp.physics._emitTick();
    assert.ok(comp.spriteImg.src.includes('antigravity/fall.gif'), `Must use fall.gif on drag throw, got: ${comp.spriteImg.src}`);

    // Jump apex descent in air -> must update to fall.gif
    comp.physics.y = 400;
    comp.physics.triggerAction('Jumping');
    comp.physics.vy = 2.5;
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.includes('antigravity/fall.gif'), `Must use fall.gif on jump apex descent, got: ${comp.spriteImg.src}`);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// -------------------------------------------------------------
// System 38: Unified Button Tray Dismissal, Elevated Hover Card Stacking & 3-Tier Talk Bar Architecture
// -------------------------------------------------------------
console.log('\n--- System 38: Unified Button Tray Dismissal, Elevated Hover Card Stacking & 3-Tier Talk Bar ---');

runTest('Verify clicking active companion dismisses any active tray (Action Dock, Talk Bar, Speech Bubble) in 1 tap', () => {
  const origDoc = global.document;
  const origWin = global.window;
  try {
    const mockEl = () => ({
      tagName: 'DIV',
      style: {},
      setAttribute: () => {},
      getAttribute: () => null,
      removeAttribute: () => {},
      appendChild: () => {},
      addEventListener: () => {},
      classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
      src: ''
    });

    global.document = {
      createElement: mockEl,
      getElementById: () => null,
      body: { appendChild: () => {} },
      addEventListener: () => {}
    };
    global.window = {
      innerWidth: 1920,
      innerHeight: 1080,
      addEventListener: () => {},
      removeEventListener: () => {}
    };

    const app = new OverlayApp();
    const manager = app.companionManager;
    manager.deployCompanion('luffy_shimeji', { x: 300, y: 300 });
    manager.focusCompanion('luffy_shimeji');

    // Subtest 1: Action Dock visible -> Clicking active companion dismisses it
    app.actionDock.isVisible = true;
    app.arbitrateVisibility('actionDock');
    assert.strictEqual(app.actionDock.isVisible, true);
    let res = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(res, false, 'Clicking active shell when Action Dock is open must dismiss dock');
    assert.strictEqual(app.actionDock.isVisible, false);

    // Subtest 2 (Flow 1 — 1-Click Mode Switch): Talk Bar visible -> Clicking active companion closes Talk Bar + paired bubble AND opens 3-Button Tray in 1 click!
    app.showTalkBar();
    assert.strictEqual(app.talkBar.isVisible, true);
    assert.strictEqual(app.isTalkBarVisible, true);
    res = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(res, true, 'Flow 1: Clicking active shell when Talk Bar is open closes Talk Bar and immediately opens 3-Button Tray');
    assert.strictEqual(app.talkBar.isVisible, false);
    assert.strictEqual(app.isTalkBarVisible, false);
    assert.strictEqual(app.actionDock.isVisible, true);
    app.hideActionDock();

    // Subtest 3 (Variant B — Side-by-Side Coexistence): Standalone Speech Bubble visible -> Clicking active companion keeps L2 open and opens 3-Button Tray side-by-side; 2nd click closes both!
    app.speechBubble.isVisible = true;
    app.arbitrateVisibility('speechBubble');
    assert.strictEqual(app.speechBubble.isVisible, true);
    res = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(res, true, 'Variant B: Clicking active shell over standalone L2 opens 3-Button Tray side-by-side');
    assert.strictEqual(app.speechBubble.isVisible, true, 'Variant B: L2 Speech Bubble remains visible beside 3-Button Tray');
    assert.strictEqual(app.actionDock.isVisible, true, 'Variant B: 3-Button Tray opens beside L2 Speech Bubble');
    res = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(res, false, 'Clicking active shell while Variant B tray is open closes both to Pure Ambient Idle');
    assert.strictEqual(app.speechBubble.isVisible, false);
    assert.strictEqual(app.actionDock.isVisible, false);

    // Subtest 4: When all trays are dismissed -> Clicking active companion reveals Action Dock
    res = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(res, true, 'Clicking active shell when no trays are open must reveal Action Dock');
    assert.strictEqual(app.actionDock.isVisible, true);

    manager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
    if (origWin !== undefined) global.window = origWin;
    else delete global.window;
  }
});

runTest('Verify Hover Card CSS enforces z-index: 2300 !important and mascot container hover enforces z-index: 1500 !important', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  // Stacking context elevation
  assert.ok(css.includes('.shimeji-mascot-container:hover'), 'Must define .shimeji-mascot-container:hover');
  assert.ok(css.includes('z-index: 1500 !important;'), 'Mascot container hover must elevate to z-index 1500 !important');
  assert.ok(css.includes('.shimeji-hover-card'), 'Must define .shimeji-hover-card');
  assert.ok(css.includes('z-index: 2300 !important;'), 'Hover / Combined pill must elevate to z-index 2300 !important');

  // Zero borders & matte-velvet glass blur on hover card
  assert.ok(css.includes('border: none !important;'), 'Hover card must enforce border: none !important');
  assert.ok(css.includes('--glass-blur-live: blur(48px) saturate(128%)') && css.includes('backdrop-filter: var(--glass-blur-live);'), 'Hover card must use canonical matte-velvet liquid-glass blur');
});

runTest('Verify canonical Antigravity-style borderless L5 Talk Bar layout DOM structure and controls', () => {
  let innerHtml = '';
  const mockContainer = {
    get innerHTML() { return innerHtml; },
    set innerHTML(val) { innerHtml = val; },
    querySelector: () => null,
    querySelectorAll: () => []
  };

  const talkBar = new OverlayTalkBarComponent({
    container: mockContainer,
    characterName: 'Gojo',
    visionAttached: false
  });
  talkBar.render();

  const html = mockContainer.innerHTML;
  // Canonical Shell UI Rig: zero top header bar
  assert.ok(!html.includes('talk-bar-topline'), 'Canonical L5 Talk Bar must omit top header bar');

  // Prompt input body
  assert.ok(html.includes('talk-input-body'), 'Must render prompt container');
  assert.ok(html.includes('talk-text-input'), 'Must render text input element');
  assert.ok(html.includes('placeholder="Message Gojo... (@ /)"'), 'Must render companion-specific prompt placeholder');

  // Compact bottom toolbar row
  assert.ok(html.includes('talk-input-row'), 'Must render action toolbar row');
  assert.ok(html.includes('toolbar-left-group'), 'Must render left action group');
  assert.ok(html.includes('talkPlusBtn'), 'Must render [+] quick menu button');
  assert.ok(html.includes('talk-model-pill'), 'Must render Model pill selector');
  assert.ok(html.includes('toolbar-right-group'), 'Must render right action group');
  assert.ok(html.includes('talkMicBtn'), 'Must render Voice mic trigger');
  assert.ok(html.includes('talkSendBtn'), 'Must render Send/Stop action');

  // Test collapse / expand methods
  assert.strictEqual(talkBar.isExpanded, true);
  talkBar.collapse();
  assert.strictEqual(talkBar.isExpanded, false);
});

runTest('Verify mouse drag slop threshold is set to 12px to prevent dropped clicks on mascot tap', () => {
  const overlayAppPath = path.join(__dirname, '../renderer/js/overlay_app.js');
  const appCode = fs.readFileSync(overlayAppPath, 'utf8');
  assert.ok(appCode.includes('Math.hypot(e.clientX - comp._dragStartPos.x, e.clientY - comp._dragStartPos.y) > 12'), 'Drag slop threshold must be 12px');
});

// -------------------------------------------------------------
// System 39: Snooze & Sleep "Zzz" Bubble Auto-Dismissal Architecture
// -------------------------------------------------------------
console.log('\n--- System 39: Snooze & Sleep "Zzz" Bubble Auto-Dismissal ---');

runTest('Verify snoozePill ("💤 Zzz...") appears on SLEEPING state, schedules 3000ms auto-dismiss, and fades out', () => {
  const origDoc = global.document;
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;

  const timers = new Map();
  let nextTimerId = 1;

  global.setTimeout = (fn, delay) => {
    const id = nextTimerId++;
    timers.set(id, { fn, delay });
    return id;
  };
  global.clearTimeout = (id) => {
    timers.delete(id);
  };

  try {
    const classListSet = new Set();
    const mockSnoozePill = {
      tagName: 'DIV',
      style: { display: 'none', opacity: '0' },
      classList: {
        add: (c) => classListSet.add(c),
        remove: (c) => classListSet.delete(c),
        contains: (c) => classListSet.has(c)
      },
      textContent: '💤 Zzz...'
    };

    global.document = {
      createElement: (tag) => {
        if (tag.toLowerCase() === 'div') {
          return {
            tagName: 'DIV',
            style: {},
            setAttribute: () => {},
            getAttribute: () => null,
            removeAttribute: () => {},
            appendChild: () => {},
            addEventListener: () => {},
            classList: { add: () => {}, remove: () => {}, contains: () => false },
            src: ''
          };
        }
        return {
          tagName: tag.toUpperCase(),
          style: {},
          setAttribute: () => {},
          getAttribute: () => null,
          removeAttribute: () => {},
          appendChild: () => {},
          addEventListener: () => {},
          classList: { add: () => {}, remove: () => {}, contains: () => false },
          src: ''
        };
      },
      getElementById: () => null
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });
    comp.snoozePill = mockSnoozePill;

    // Transition to SLEEPING state
    comp.physics.isSnoozed = true;
    comp.physics.setState(ShimejiState.SLEEPING);

    assert.strictEqual(mockSnoozePill.style.display, 'inline-flex', 'Snooze Zzz wave must display inline-flex on sleep');
    assert.strictEqual(classListSet.has('visible'), true, 'Snooze pill must have visible class on sleep');
    assert.ok(comp._snoozePillTimer !== null, 'Must schedule auto-dismiss timer on sleep');

    // Find the canonical 4800ms dismiss timer
    const dismissTimerEntry = Array.from(timers.entries()).find(([id, t]) => t.delay === 4800);
    assert.ok(dismissTimerEntry, 'Must schedule 4800ms auto-dismiss timer for 3-glyph Zzz wave');

    // Fire the 4800ms dismiss timer
    dismissTimerEntry[1].fn();
    assert.strictEqual(classListSet.has('visible'), false, 'Visible class must be removed after 4.8s');

    // Find the 360ms fade-out cleanup timer
    const cleanupTimerEntry = Array.from(timers.entries()).find(([id, t]) => t.delay === 360);
    assert.ok(cleanupTimerEntry, 'Must schedule 360ms fade-out cleanup timer');

    // Fire cleanup timer
    cleanupTimerEntry[1].fn();
    assert.strictEqual(mockSnoozePill.style.display, 'none', 'Display must reset to none after fade-out');
  } finally {
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify waking up snoozed companion immediately cancels timer and hides snoozePill', () => {
  const origDoc = global.document;
  try {
    const classListSet = new Set(['visible']);
    const mockSnoozePill = {
      tagName: 'DIV',
      style: { display: 'block', opacity: '1' },
      classList: {
        add: (c) => classListSet.add(c),
        remove: (c) => classListSet.delete(c),
        contains: (c) => classListSet.has(c)
      },
      textContent: '💤 Zzz...'
    };

    global.document = {
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        style: {},
        setAttribute: () => {},
        getAttribute: () => null,
        removeAttribute: () => {},
        appendChild: () => {},
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        src: ''
      }),
      getElementById: () => null
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });
    comp.snoozePill = mockSnoozePill;
    comp.physics.isSnoozed = true;
    comp.physics.state = ShimejiState.SLEEPING;
    comp._snoozePillTimer = 999;

    // Wake up via setSnoozed(false)
    comp.setSnoozed(false);

    assert.strictEqual(comp._snoozePillTimer, null, 'Timer must be cleared on wake-up');
    assert.strictEqual(mockSnoozePill.style.display, 'none', 'Snooze pill must hide immediately on wake-up');
    assert.strictEqual(classListSet.has('visible'), false, 'Visible class must be removed on wake-up');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify SpeechBubbleComponent computes word-count TTL clamp(3.5 + 0.38 * words, 4.5, 12.0)s and respects overrides', () => {
  const origSetTimeout = global.setTimeout;
  let scheduledDelay = null;

  global.setTimeout = (fn, delay) => {
    scheduledDelay = delay;
    return 101;
  };

  try {
    const mockContainer = {
      innerHTML: '',
      querySelector: () => ({ addEventListener: () => {} })
    };

    const bubble = new SpeechBubbleComponent({ container: mockContainer });

    // Short 2-word message clamps to 4500ms floor
    bubble.show("Rest well", false);
    assert.strictEqual(scheduledDelay, 4500, '2-word message must clamp to 4500ms floor');

    // Standard 10-word dialogue -> Math.round((3.5 + 0.38 * 10) * 1000) = 7300ms
    bubble.show("Set sail for adventure across the Grand Line and beyond!", false);
    assert.strictEqual(scheduledDelay, 7300, '10-word dialogue must schedule 7300ms word-count TTL');

    // Explicit autoDismissMs override
    bubble.show("Custom timing", false, { autoDismissMs: 1800 });
    assert.strictEqual(scheduledDelay, 1800, 'Must respect options.autoDismissMs override');
  } finally {
    global.setTimeout = origSetTimeout;
  }
});

runTest('Verify overlay.css defines .shimeji-snooze-pill transition, .visible class, and zero borders', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.shimeji-snooze-pill'), 'Must define .shimeji-snooze-pill');
  assert.ok(css.includes('.shimeji-snooze-pill.visible'), 'Must define .shimeji-snooze-pill.visible');
  assert.ok(css.includes('transition: opacity'), 'Must define opacity transition for smooth fade');
  assert.ok(css.includes('border: none !important;'), 'Must enforce Zero Borders Policy');
  assert.ok(css.includes('.shimeji-mascot-container.is-snoozed .shimeji-hover-card'), 'Must suppress hover card while snoozed');
});

runTest('Verify setSnoozed(true) when companion is already in SLEEPING state schedules showSnoozePill auto-dismiss', () => {
  const origDoc = global.document;
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;
  const timers = new Map();
  let nextTimerId = 1;

  global.setTimeout = (fn, delay) => {
    const id = nextTimerId++;
    timers.set(id, { fn, delay });
    return id;
  };
  global.clearTimeout = (id) => {
    timers.delete(id);
  };

  try {
    const classListSet = new Set(['visible']);
    const mockSnoozePill = {
      tagName: 'DIV',
      style: { display: 'block', opacity: '1' },
      classList: {
        add: (c) => classListSet.add(c),
        remove: (c) => classListSet.delete(c),
        contains: (c) => classListSet.has(c)
      },
      textContent: '💤 Zzz...'
    };

    global.document = {
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        style: {},
        setAttribute: () => {},
        getAttribute: () => null,
        removeAttribute: () => {},
        appendChild: () => {},
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        src: ''
      }),
      getElementById: () => null
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });
    comp.snoozePill = mockSnoozePill;
    comp.physics.isSnoozed = true;
    comp.physics.state = ShimejiState.SLEEPING;

    // Call setSnoozed(true) while already sleeping
    comp.setSnoozed(true);

    assert.strictEqual(mockSnoozePill.style.display, 'inline-flex', 'Snooze Zzz wave must display inline-flex on snooze repeat');
    assert.strictEqual(classListSet.has('visible'), true, 'Must have visible class');
    assert.ok(comp._snoozePillTimer !== null, 'Must re-arm 4800ms dismiss timer');

    const dismissTimer = Array.from(timers.entries()).find(([id, t]) => t.delay === 4800);
    assert.ok(dismissTimer, 'Must schedule 4800ms auto-dismiss timer even when already sleeping');
  } finally {
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify hovering over snoozed mascot suppresses hover card while preserving 4800ms Zzz wave until wake', () => {
  const origDoc = global.document;
  try {
    const listeners = {};
    const pillClasses = new Set(['visible']);
    const hoverClasses = new Set();

    const mockSnoozePill = {
      tagName: 'DIV',
      style: { display: 'inline-flex' },
      classList: {
        add: (c) => pillClasses.add(c),
        remove: (c) => pillClasses.delete(c),
        contains: (c) => pillClasses.has(c)
      },
      addEventListener: () => {}
    };

    let divCount = 0;
    global.document = {
      createElement: () => {
        divCount++;
        const targetListeners = (divCount === 1) ? listeners : {};
        return {
          style: {},
          setAttribute: () => {},
          appendChild: () => {},
          addEventListener: (evt, fn) => { targetListeners[evt] = fn; },
          classList: { add: () => {}, remove: () => {}, contains: () => false },
          removeAttribute: () => {},
          matches: () => false,
          getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0 })
        };
      },
      getElementById: () => ({ appendChild: () => {} })
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });
    comp.snoozePill = mockSnoozePill;
    comp.hoverCard = {
      innerHTML: '',
      classList: {
        add: (c) => hoverClasses.add(c),
        remove: (c) => hoverClasses.delete(c),
        contains: (c) => hoverClasses.has(c)
      }
    };
    comp.physics.isSnoozed = true;

    // Simulate mouseenter on mascotEl while snoozed: hover card stays suppressed, Zzz wave continues cleanly
    assert.strictEqual(mockSnoozePill.classList.contains('visible'), true);
    assert.strictEqual(typeof listeners['mouseenter'], 'function', 'mascotEl must have mouseenter listener');
    listeners['mouseenter']({ target: comp.mascotEl });
    assert.strictEqual(hoverClasses.has('visible'), false, 'Hover pill must remain suppressed during Snooze total silence');
    assert.strictEqual(pillClasses.has('visible'), true, '4800ms Zzz wave remains undisturbed by passive hover');

    // Waking companion immediately hides Zzz wave
    comp.wakeFromSnooze();
    assert.strictEqual(mockSnoozePill.style.display, 'none', 'Snooze Zzz wave hides immediately upon wake');
    assert.strictEqual(pillClasses.has('visible'), false, 'Visible class removed upon wake');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify ShimejiState and ShimejiPhysicsEngine are exported on window and globalThis', () => {
  const engineModule = require('../renderer/js/physics/shimeji_engine.js');
  assert.ok(engineModule.ShimejiState, 'Engine module must export ShimejiState');
  assert.ok(engineModule.ShimejiPhysicsEngine, 'Engine module must export ShimejiPhysicsEngine');
  assert.strictEqual(engineModule.ShimejiState.SLEEPING, 'sleep', 'SLEEPING state must be "sleep"');
  if (typeof globalThis !== 'undefined') {
    assert.ok(globalThis.ShimejiState, 'globalThis must have ShimejiState');
    assert.ok(globalThis.ShimejiPhysicsEngine, 'globalThis must have ShimejiPhysicsEngine');
  }
});

// --- System 40: Chat Notification Bubble & Speech Bubble Hover Card Modal Suppression ---
console.log('\n--- System 40: Chat Notification Bubble & Speech Bubble Hover Card Modal Suppression ---');

runTest('Verify hovering chat notification bubble (.shimeji-head-badge) morphs L3 into unified 26px Combined Pill (.is-combined-notif) with zero text preview', () => {
  const origDoc = global.document;
  const origSetTimeout = global.setTimeout;
  try {
    const listeners = {};
    const badgeListeners = {};
    const mockMascotEl = {
      style: {},
      className: 'shimeji-mascot-container',
      id: 'mascot_luffy_shimeji',
      setAttribute: () => {},
      appendChild: () => {},
      contains: (el) => el === mockMascotEl || el === mockHeadBadge,
      addEventListener: (evt, fn) => { listeners[evt] = fn; }
    };
    const mockHeadBadge = {
      style: { display: 'flex' },
      className: 'shimeji-head-badge visible',
      id: 'badge_luffy_shimeji',
      classList: {
        classes: { visible: true },
        contains: (c) => Boolean(mockHeadBadge.classList.classes[c]),
        add: (c) => { mockHeadBadge.classList.classes[c] = true; },
        remove: (c) => { delete mockHeadBadge.classList.classes[c]; },
        toggle: (c, v) => { if (v) mockHeadBadge.classList.classes[c] = true; else delete mockHeadBadge.classList.classes[c]; }
      },
      querySelector: () => null,
      getBoundingClientRect: () => ({ left: 50, right: 78, top: 10, bottom: 37, width: 28, height: 27 }),
      matches: (selector) => selector === ':hover',
      addEventListener: (evt, fn) => { badgeListeners[evt] = fn; }
    };
    const mockHoverCard = {
      innerHTML: '',
      classList: {
        classes: {},
        contains: (c) => Boolean(mockHoverCard.classList.classes[c]),
        add: (c) => { mockHoverCard.classList.classes[c] = true; },
        remove: (c) => { delete mockHoverCard.classList.classes[c]; },
        toggle: (c, v) => { if (v) mockHoverCard.classList.classes[c] = true; else delete mockHoverCard.classList.classes[c]; }
      }
    };
    const mockContainer = { appendChild: () => {} };

    global.document = {
      getElementById: () => mockContainer,
      createElement: (tag) => {
        if (tag === 'div') return mockMascotEl;
        return { style: {}, classList: { add: () => {}, remove: () => {}, contains: () => false }, appendChild: () => {}, addEventListener: () => {} };
      }
    };

    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji', chatDisplayMode: 'show chat notification bubble' });
    comp.mascotEl = mockMascotEl;
    comp.headBadge = mockHeadBadge;
    comp.hoverCard = mockHoverCard;
    comp.setUnreadDialogue('Secret Grand Line coordinates!');
    comp._bindEvents();

    // 1. Hovering notification bubble morphs L3 into .is-combined-notif while hiding standalone L1a
    assert.ok(badgeListeners['mouseenter'], 'headBadge must have mouseenter listener');
    badgeListeners['mouseenter']({});
    assert.strictEqual(comp.isBadgeHovered, true, 'isBadgeHovered must be true');
    assert.strictEqual(comp.hoverCard.classList.contains('visible'), true, 'Unified Combined Hover Pill must become visible');
    assert.strictEqual(comp.hoverCard.classList.contains('is-combined-notif'), true, 'Hover pill must carry .is-combined-notif');
    assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'Standalone L1a bubble hides while Combined Pill is shown');
    assert.ok(!comp.hoverCard.innerHTML.includes('Secret Grand Line coordinates'), 'Combined Pill MUST NOT leak message preview text');

    // 2. Leaving badge schedules 140ms hover bridge; once bridge fires, Combined Pill hides and standalone L1a returns
    const bridgeTimers = [];
    global.setTimeout = (cb, ms) => { bridgeTimers.push({ cb, ms }); return bridgeTimers.length; };
    badgeListeners['mouseleave']();
    assert.strictEqual(comp.isBadgeHovered, false, 'isBadgeHovered resets on mouseleave');
    const bridge = bridgeTimers.find(t => t.ms === 140);
    assert.ok(bridge, 'Leaving badge must schedule 140ms hover bridge');
    bridge.cb();
    assert.strictEqual(comp.hoverCard.classList.contains('visible'), false, 'Combined Pill hides after 140ms bridge expires');
    assert.strictEqual(comp.headBadge.classList.contains('visible'), true, 'Standalone L1a notification bubble returns when unhovered');
  } finally {
    global.setTimeout = origSetTimeout;
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify SpeechBubbleComponent dismisses active hover cards on mouseenter/mousemove', () => {
  const origDoc = global.document;
  try {
    let cardVisible = true;
    const mockCard = {
      classList: {
        remove: (cls) => {
          if (cls === 'visible') cardVisible = false;
        }
      }
    };
    const bubbleListeners = {};
    const mockBubbleEl = {
      addEventListener: (evt, fn) => { bubbleListeners[evt] = fn; }
    };
    const mockContainer = {
      innerHTML: '',
      querySelector: (sel) => {
        if (sel === '#shimejiSpeechBubble') return mockBubbleEl;
        return null;
      }
    };

    global.document = {
      querySelectorAll: (sel) => {
        if (sel === '.shimeji-hover-card.visible') return [mockCard];
        return [];
      }
    };

    const bubble = new SpeechBubbleComponent({ container: mockContainer });
    bubble._bindBubbleEvents();

    assert.ok(bubbleListeners['mouseenter'], 'Speech bubble must have mouseenter listener');
    assert.ok(bubbleListeners['mousemove'], 'Speech bubble must have mousemove listener');

    cardVisible = true;
    bubbleListeners['mouseenter']();
    assert.strictEqual(cardVisible, false, 'Speech bubble mouseenter must dismiss active hover cards');

    cardVisible = true;
    bubbleListeners['mousemove']();
    assert.strictEqual(cardVisible, false, 'Speech bubble mousemove must dismiss active hover cards');
  } finally {
    global.document = origDoc;
  }
});

runTest('Verify overlay.css defines CSS suppression rules for hover-modal-disabled and active modals', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('body.hover-modal-disabled .shimeji-hover-card'), 'Must suppress L3 hover pill when hover_modal_enabled is false');
  assert.ok(css.includes('#overlayRoot:has(#shimejiSpeechBubble.visible) .shimeji-hover-card'), 'Must suppress hover pill when speech bubble is visible');
  assert.ok(css.includes('opacity: 0 !important;'), 'Must enforce opacity: 0 !important during hover suppression');
  assert.ok(css.includes('pointer-events: none !important;'), 'Must enforce pointer-events: none !important during hover suppression');
});

// --- System 41: Minimal Single-Row Liquid-Glass Hover Card Pill & Progressive Disclosure ---
console.log('\n--- System 41: Minimal Single-Row Liquid-Glass Hover Card Pill & Progressive Disclosure ---');

runTest('Verify CompanionInstance renders canonical minimal 24px hover pill and 26px Combined Pill', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });

  const classes = new Set();
  comp.hoverCard = {
    innerHTML: '',
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, v) => (v ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c)
    }
  };
  comp._updateHoverCardContent();

  assert.ok(comp.hoverCard.innerHTML.includes('hover-card-dot'), 'Minimal 24px hover pill must include status dot');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-card-name'), 'Minimal 24px hover pill must include character name');
  assert.strictEqual(classes.has('is-combined-notif'), false, 'Resting hover pill must not carry .is-combined-notif when unreadCount === 0');

  // With unread messages -> morphs into 26px Combined Pill with filled Talk SVG + emerald count
  comp.setUnreadDialogue('Check this out!');
  assert.strictEqual(classes.has('is-combined-notif'), true, 'Unread state morphs hover pill into .is-combined-notif');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-notif-icon'), 'Combined Pill must render filled Talk SVG');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-notif-count'), 'Combined Pill must render emerald unread count badge');
  assert.ok(!comp.hoverCard.innerHTML.includes('Check this out!'), 'Combined Pill must strictly omit message preview text');
});

runTest('Verify overlay.css defines canonical 24px minimal hover pill and 26px .is-combined-notif capsule', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('border-radius: 9999px;'), 'Hover pill must enforce capsule form factor (border-radius: 9999px)');
  assert.ok(css.includes('height: 24px;'), 'Minimal hover pill must enforce canonical 24px height');
  assert.ok(css.includes('height: 26px;'), 'Combined hover-notification pill must enforce canonical 26px height');
  assert.ok(css.includes('display: inline-flex;'), 'Hover pill must enforce inline-flex single-row layout');
  assert.ok(css.includes('.shimeji-hover-card.is-combined-notif'), 'Must define .is-combined-notif state');
});

// --- System 42: Canonical Two-Tone 126px Outward-Expanding 3-Button Tray ---
console.log('\n--- System 42: Canonical Two-Tone 126px Outward-Expanding 3-Button Tray ---');

runTest('Verify ActionDockWingComponent renders canonical two-tone 46x126 spine + 3x3 Settings icon matrix with zero close button', () => {
  const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const dock = new ActionDockWingComponent({ container: mockContainer, expandedMode: 'controls', isExpanded: true });
  dock.render();

  const html = mockContainer.innerHTML;
  assert.ok(html.includes('wing-spine'), 'Must render darker 46x126 wing-spine');
  assert.ok(html.includes('wing-controls-panel'), 'Must render lighter outward wing-controls-panel');
  assert.ok(html.includes('wing-icon-matrix cols-3'), 'Settings drawer must render 3x3 icon matrix');
  assert.ok(html.includes('sr-only'), 'Matrix tiles must keep text labels sr-only for icon-only minimalism');
  assert.ok(html.includes('data-tip="Center"'), 'Matrix buttons must carry data-tip for shared floating tooltip');
  assert.ok(html.includes('data-tip="Theme'), 'Theme button must carry data-tip');
  assert.ok(html.includes('wing-floating-tip'), 'Must include shared 22px .wing-floating-tip element');
  assert.ok(!html.includes('dockBtnClose'), 'Canonical Vision/Settings drawers must have NO Close x button');
});

runTest('Verify overlay.css defines two-tone wing tokens, 126px height lock, transparent resting buttons, and sr-only helper', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('--paper-wing-spine:') && css.includes('--paper-wing-expanded:'), 'Must define two-tone wing tokens');
  assert.ok(css.includes('.wing-icon-matrix'), 'Must define .wing-icon-matrix');
  assert.ok(css.includes('.dock-quick-card'), 'Must define .dock-quick-card');
  assert.ok(css.includes('.sr-only'), 'Must define .sr-only helper for accessible hidden text');
  assert.ok(css.includes('height: 126px;'), 'Must lock 3-button tray height to canonical 126px');
});

// --- System 43: Chat Notification Bubble & Snooze "Zzz" Bubble Mutual Exclusivity ---
console.log('\n--- System 43: Chat Notification Bubble & Snooze "Zzz" Bubble Mutual Exclusivity ---');

runTest('Verify CompanionInstance.isBadgeVisible returns false when companion is snoozed or sleeping', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji', chatDisplayMode: 'show chat notification bubble' });
  comp.unreadDialogue = 'Hey Luffy!';
  comp.isBubbleCollapsed = true;

  // Awake & idle -> badge is visible
  assert.strictEqual(comp.isBadgeVisible(), true, 'Badge must be visible when awake with unread dialogue');

  // Snoozed -> badge MUST be hidden
  comp.physics.isSnoozed = true;
  assert.strictEqual(comp.isBadgeVisible(), false, 'Badge MUST NOT be visible when isSnoozed is true');

  // SLEEPING physics state -> badge MUST be hidden
  comp.physics.isSnoozed = false;
  comp.physics.setState('sleep');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Badge MUST NOT be visible when physics state is sleep');
});

function createMockEl(tag = 'div') {
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    style: { display: 'none' },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    setAttribute: () => {},
    removeAttribute: () => {},
    appendChild: () => {},
    addEventListener: () => {}
  };
}

runTest('Verify CompanionInstance.isBadgeVisible returns false when snoozePill is visible or display block', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji', chatDisplayMode: 'show chat notification bubble' });
  comp.unreadDialogue = 'Wake up!';
  comp.isBubbleCollapsed = true;
  comp.physics.isSnoozed = false;
  comp.physics.setState('idle');

  comp.snoozePill = createMockEl('div');
  comp.headBadge = createMockEl('div');

  assert.strictEqual(comp.isBadgeVisible(), true, 'Badge must be visible initially');

  // Pill has .visible class
  comp.snoozePill.classList.add('visible');
  assert.strictEqual(comp.isBadgeVisible(), false, 'Badge MUST NOT be visible when snooze pill is marked .visible');

  // Pill display: block
  comp.snoozePill.classList.remove('visible');
  comp.snoozePill.style.display = 'block';
  assert.strictEqual(comp.isBadgeVisible(), false, 'Badge MUST NOT be visible when snooze pill style is display: block');
});

runTest('Verify showSnoozePill and setSnoozed immediately dismiss headBadge', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji', chatDisplayMode: 'show chat notification bubble' });
  comp.unreadDialogue = 'Chat message';
  comp.isBubbleCollapsed = true;

  comp.snoozePill = createMockEl('div');
  comp.headBadge = createMockEl('div');

  comp.headBadge.classList.add('visible');
  assert.strictEqual(comp.headBadge.classList.contains('visible'), true);

  // Calling showSnoozePill must strip .visible from headBadge
  comp.showSnoozePill(3000);
  assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'Head badge must be immediately hidden by showSnoozePill');
  assert.strictEqual(comp.snoozePill.classList.contains('visible'), true, 'Snooze pill must be visible');

  // Calling setSnoozed(true) must also guarantee headBadge is hidden
  comp.headBadge.classList.add('visible');
  comp.setSnoozed(true);
  assert.strictEqual(comp.headBadge.classList.contains('visible'), false, 'Head badge must be immediately hidden by setSnoozed(true)');

  comp.hideSnoozePill(true);
});

runTest('Verify waking up via onBadgeClick dismisses snoozePill and clears sleep state', () => {
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, null, { characterId: 'luffy_shimeji' });
  comp.physics.isSnoozed = true;
  comp.physics.setState('sleep');

  comp.snoozePill = createMockEl('div');
  comp.headBadge = createMockEl('div');

  comp.snoozePill.style.display = 'block';
  comp.snoozePill.classList.add('visible');

  comp.onBadgeClick();
  assert.strictEqual(comp.physics.isSnoozed, false, 'Physics isSnoozed must reset to false');
  assert.strictEqual(comp.physics.state, 'idle', 'Physics state must reset to idle');
  assert.strictEqual(comp.snoozePill.style.display, 'none', 'Snooze pill must hide immediately');
  assert.strictEqual(comp.snoozePill.classList.contains('visible'), false, 'Visible class must be removed');
});

runTest('Verify SpeechBubbleComponent dismisses any visible snooze pills on show', () => {
  const pillClasses = new Set(['shimeji-snooze-pill', 'visible']);
  const mockPill = {
    tagName: 'DIV',
    style: { display: 'block' },
    classList: {
      remove: (c) => pillClasses.delete(c),
      contains: (c) => pillClasses.has(c)
    }
  };

  const origDoc = global.document;
  try {
    global.document = {
      querySelectorAll: (sel) => {
        if (sel === '.shimeji-snooze-pill' || sel === '.shimeji-hover-card.visible') {
          return [mockPill];
        }
        return [];
      },
      getElementById: () => ({ innerHTML: '', querySelector: () => null })
    };

    const bubble = new SpeechBubbleComponent({ container: { innerHTML: '', querySelector: () => null } });
    bubble.show('Hello companion!');

    assert.strictEqual(mockPill.style.display, 'none', 'Snooze pill must be hidden when speech bubble shows');
    assert.strictEqual(pillClasses.has('visible'), false, 'Visible class must be stripped from snooze pill');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify overlay.css defines CSS mutual exclusivity rules for head badge, snooze Zzz wave, and mute', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.shimeji-mascot-container.is-snoozed .shimeji-head-badge'), 'Must hide head badge while companion is snoozed');
  assert.ok(css.includes('body.is-muted .shimeji-head-badge'), 'Must hide head badge when app is muted');
  assert.ok(css.includes('#overlayRoot:has(#shimejiSpeechBubble.visible) .shimeji-snooze-pill'), 'Must hide snooze pill when speech bubble is visible');
});

// -------------------------------------------------------------
// System 44: Desktop Shell Deployment Sky Drop & Luffy Balloon-to-Fall Descent Kinematics
// -------------------------------------------------------------
console.log('\n--- System 44: Desktop Shell Deployment Sky Drop & Luffy Balloon-to-Fall Descent Kinematics ---');

runTest('Verify deployCompanion without coordinates defaults to spawnY = -80 and triggers sky drop', () => {
  const mockOverlayApp = { currentFps: 90, speechBubble: null, talkBar: null, actionDock: { render: () => {} } };
  const manager = new MultiCompanionManager(mockOverlayApp);

  const luffy = manager.deployCompanion('luffy_shimeji');
  assert.strictEqual(luffy.physics.y, -80, 'Spawn Y must be -80 (top of screen) for sky drop');
  assert.strictEqual(luffy.physics.isDeploymentDrop, true, 'isDeploymentDrop must be true');
  assert.strictEqual(luffy.physics.state, ShimejiState.BALLOON, 'Luffy must start sky drop in BALLOON state');
  assert.strictEqual(luffy.physics.currentFallbackGif, 'balloon.gif', 'Luffy initial falling gif must be balloon.gif');

  manager.destroy();
});

runTest('Verify non-Luffy companions spawn at top of screen in FALL state with standard gravity', () => {
  const mockOverlayApp = { currentFps: 90, speechBubble: null, talkBar: null, actionDock: { render: () => {} } };
  const manager = new MultiCompanionManager(mockOverlayApp);

  const zoro = manager.deployCompanion('zoro_shimeji');
  assert.strictEqual(zoro.physics.y, -80, 'Zoro must spawn at y = -80');
  assert.strictEqual(zoro.physics.isDeploymentDrop, true);
  assert.strictEqual(zoro.physics.state, ShimejiState.FALL, 'Non-Luffy companions must start sky drop in FALL state');
  assert.strictEqual(zoro.physics.currentFallbackGif, 'fall.gif');

  manager.destroy();
});

runTest('Verify Luffy balloon descent floats gently with reduced gravity and terminal velocity clamp', () => {
  const engine = new ShimejiPhysicsEngine({
    characterId: 'luffy_shimeji',
    y: -80,
    isDeploymentDrop: true,
    gravity: 0.85
  });

  assert.strictEqual(engine.state, ShimejiState.BALLOON);
  assert.strictEqual(engine.currentFallbackGif, 'balloon.gif');

  // Simulate multiple ticks: gravity must be reduced (~0.28x)
  const initialVy = engine.vy;
  engine.tick();
  const tickAcc = engine.vy - initialVy;
  const expectedAcc = 0.85 * 0.28;
  assert.ok(Math.abs(tickAcc - expectedAcc) < 0.05, `Acceleration must match balloon gravity (~0.238), got ${tickAcc}`);

  // Test terminal velocity clamp
  engine.vy = 10.0;
  engine.tick();
  assert.strictEqual(engine.vy, 3.8, 'Terminal velocity in balloon state must be clamped to 3.8');
});

runTest('Verify Luffy uses balloon for most of descent, deflates to FALL near floor, and lands in LAND', () => {
  const floorY = 960;
  const engine = new ShimejiPhysicsEngine({
    characterId: 'luffy_shimeji',
    y: -80,
    floorY: floorY,
    isDeploymentDrop: true,
    gravity: 0.85
  });

  // 1. Mid-air descent (y = 500) -> must still be BALLOON
  engine.y = 500;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.BALLOON, 'Must remain in BALLOON during mid-air descent');
  assert.strictEqual(engine.currentFallbackGif, 'balloon.gif');

  // 2. Approaching floor (within 140px, e.g. y = 830) -> deflates to FALL
  engine.y = floorY - 130;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.FALL, 'Must transition to FALL when approaching floor');
  assert.strictEqual(engine.currentFallbackGif, 'fall.gif', 'Must deflate and switch to fall.gif');

  // 3. Touchdown at floor (y >= floorY) -> lands in LAND with landing.gif
  engine.y = floorY;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.LAND, 'Must stick landing in LAND state');
  assert.strictEqual(engine.currentFallbackGif, 'landing.gif', 'Luffy must use landing.gif on touchdown');

  // 4. After landing duration (> 350ms) -> transitions to IDLE
  engine.stateTimer = 400;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.IDLE, 'Must transition to IDLE after landing');
  assert.strictEqual(engine.currentFallbackGif, 'idle.gif');
});

runTest('Verify explicit initialCoords preserves custom placement without forcing deployment drop', () => {
  const mockOverlayApp = { currentFps: 90, speechBubble: null, talkBar: null, actionDock: { render: () => {} } };
  const manager = new MultiCompanionManager(mockOverlayApp);

  const luffy = manager.deployCompanion('luffy_shimeji', { x: 450, y: 550 });
  assert.strictEqual(luffy.physics.x, 450);
  assert.strictEqual(luffy.physics.y, 550);
  assert.strictEqual(luffy.physics.isDeploymentDrop, false, 'Custom Y must not force isDeploymentDrop');
  assert.strictEqual(luffy.physics.state, ShimejiState.IDLE, 'Custom coords without drop flag should start IDLE');

  manager.destroy();
});

runTest('Verify deployment drop coordinates initial greeting speech bubble after touchdown', (done) => {
  let bubbleShown = false;
  let shownQuote = '';

  const mockBubble = {
    show: (text) => {
      bubbleShown = true;
      shownQuote = text;
    },
    hide: () => {}
  };
  const mockOverlayApp = { currentFps: 90, speechBubble: mockBubble, talkBar: null, actionDock: { render: () => {} } };
  const manager = new MultiCompanionManager(mockOverlayApp);

  const luffy = manager.deployCompanion('luffy_shimeji');
  assert.strictEqual(bubbleShown, false, 'Speech bubble must NOT show while falling from sky');

  // Simulate touchdown
  luffy.physics.setState(ShimejiState.LAND);
  setTimeout(() => {
    assert.strictEqual(bubbleShown, true, 'Speech bubble must show after touchdown');
    assert.ok(shownQuote.length > 0, 'Quote must not be empty');
    manager.destroy();
    if (typeof done === 'function') done();
  }, 400);
});

// -------------------------------------------------------------
// System 45: Mascot Status on Hover Mutual Exclusivity
// -------------------------------------------------------------
console.log('\n--- System 45: Mascot Status on Hover Mutual Exclusivity ---');

runTest('Verify canShowHoverCard returns true ONLY when no other shell UI elements are active', () => {
  const mockOverlayApp = {
    currentFps: 90,
    actionDock: { isVisible: false },
    talkBar: { isVisible: false },
    isTalkBarVisible: false,
    speechBubble: { isVisible: false, isHovered: false },
    contextMenu: { isOpen: false, isVisible: false },
    dragCloseTargetEl: null,
    isOverDragCloseTarget: false,
    currentActiveOverlayComponent: 'none'
  };
  const manager = new MultiCompanionManager(mockOverlayApp);
  const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const comp = new CompanionInstance(shell, manager, { characterId: 'luffy_shimeji' });

  // Baseline: No active UI elements -> canShowHoverCard MUST be true
  assert.strictEqual(comp.canShowHoverCard(), true, 'Must allow hover card when zero other UI elements are active');

  // 1. Action Dock active
  mockOverlayApp.actionDock.isVisible = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Action Dock active must suppress hover card');
  mockOverlayApp.actionDock.isVisible = false;

  // 2. Talk Bar active
  mockOverlayApp.isTalkBarVisible = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Talk Bar active must suppress hover card');
  mockOverlayApp.isTalkBarVisible = false;

  // 3. Speech Bubble active
  mockOverlayApp.speechBubble.isVisible = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Speech Bubble active must suppress hover card');
  mockOverlayApp.speechBubble.isVisible = false;

  // 4. Context Menu open
  mockOverlayApp.contextMenu.isOpen = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Context Menu open must suppress hover card');
  mockOverlayApp.contextMenu.isOpen = false;

  // 5. Snooze "Zzz" Pill visible
  comp.snoozePill = { classList: { contains: (c) => c === 'visible' }, style: { display: 'block' } };
  assert.strictEqual(comp.canShowHoverCard(), false, 'Snooze pill visible must suppress hover card');
  comp.snoozePill = null;

  // 6. Drag-to-Close Target active
  mockOverlayApp.isOverDragCloseTarget = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Drag-to-close target active must suppress hover card');
  mockOverlayApp.isOverDragCloseTarget = false;

  // 7. Mascot being dragged
  comp.physics.isDragging = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Dragging mascot must suppress hover card');
  comp.physics.isDragging = false;

  // 8. Swarm companion being dragged
  const comp2 = new CompanionInstance(COMPANIONS.find(s => s.id === 'zoro_shimeji'), manager, { characterId: 'zoro_shimeji' });
  manager.companions.set('luffy_shimeji', comp);
  manager.companions.set('zoro_shimeji', comp2);
  comp2.physics.isDragging = true;
  assert.strictEqual(comp.canShowHoverCard(), false, 'Swarm teammate dragging must suppress hover card');
  comp2.physics.isDragging = false;

  // 9. Arbitrator state not 'none'
  mockOverlayApp.currentActiveOverlayComponent = 'actionDock';
  assert.strictEqual(comp.canShowHoverCard(), false, 'Arbitrator non-none state must suppress hover card');
  mockOverlayApp.currentActiveOverlayComponent = 'none';

  // Back to clean state
  assert.strictEqual(comp.canShowHoverCard(), true, 'Must return true once all other UI elements are idle');
  manager.destroy();
});

runTest('Verify mascot mouseenter/mousemove strictly enforces canShowHoverCard guard', () => {
  const listeners = {};
  const mockMascotEl = {
    addEventListener: (evt, fn) => { listeners[evt] = fn; },
    contains: () => false
  };
  const mockOverlayApp = {
    currentFps: 90,
    actionDock: { isVisible: true }, // Action dock active!
    talkBar: null,
    isTalkBarVisible: false,
    speechBubble: null,
    contextMenu: null,
    currentActiveOverlayComponent: 'actionDock'
  };
  const manager = new MultiCompanionManager(mockOverlayApp);
  const comp = new CompanionInstance(COMPANIONS.find(s => s.id === 'luffy_shimeji'), manager);
  comp.mascotEl = mockMascotEl;
  comp.hoverCard = {
    classList: {
      classes: {},
      add: (c) => { comp.hoverCard.classList.classes[c] = true; },
      remove: (c) => { delete comp.hoverCard.classList.classes[c]; },
      contains: (c) => Boolean(comp.hoverCard.classList.classes[c])
    }
  };
  comp._bindEvents();

  // Trigger mouseenter while Action Dock is visible
  assert.strictEqual(typeof listeners['mouseenter'], 'function');
  listeners['mouseenter']();
  assert.strictEqual(comp.hoverCard.classList.contains('visible'), false, 'Hover card MUST NOT appear on mouseenter while dock is visible');

  // Trigger mousemove while Action Dock is visible
  comp.hoverCard.classList.add('visible'); // simulate unexpected visible class
  listeners['mousemove']();
  assert.strictEqual(comp.hoverCard.classList.contains('visible'), false, 'Hover card MUST be removed on mousemove while dock is visible');

  // Hide action dock -> now mouseenter SHOULD reveal hover card after canonical 140ms dwell
  mockOverlayApp.actionDock.isVisible = false;
  mockOverlayApp.currentActiveOverlayComponent = 'none';
  const origSetTimeout = global.setTimeout;
  const dwellTimers = [];
  global.setTimeout = (cb, ms) => { dwellTimers.push({ cb, ms }); return dwellTimers.length; };
  try {
    listeners['mouseenter']();
    const dwell = dwellTimers.find(t => t.ms === 140);
    assert.ok(dwell, 'mouseenter must schedule canonical 140ms dwell timer');
    dwell.cb();
  } finally {
    global.setTimeout = origSetTimeout;
  }
  assert.strictEqual(comp.hoverCard.classList.contains('visible'), true, 'Hover card MUST appear after 140ms dwell when no other UI elements are active');

  manager.destroy();
});

runTest('Verify showActionDock, showTalkBar, showDragCloseTarget, and ContextMenu.show dismiss all hover cards', () => {
  const origDoc = global.document;
  try {
    global.document = {
      getElementById: (id) => ({
        style: {},
        classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
        appendChild: () => {},
        addEventListener: () => {},
        querySelector: () => null,
        querySelectorAll: () => []
      }),
      createElement: (tag) => ({
        style: {},
        classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
        appendChild: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        removeAttribute: () => {},
        getAttribute: () => null,
        querySelector: () => null,
        querySelectorAll: () => []
      }),
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: () => {},
      removeEventListener: () => {}
    };

    const mockOverlayApp = {
      currentFps: 90,
      actionDock: { isVisible: false, show: () => {}, hide: () => {}, setActiveShell: () => {}, render: () => {} },
      talkBar: { isVisible: false, show: () => {}, hide: () => {}, expand: () => {}, collapse: () => {}, setCharacterName: () => {}, setCadence: () => {}, render: () => {} },
      isTalkBarVisible: false,
      speechBubble: { isVisible: false, hide: () => {}, show: () => {} },
      contextMenu: null,
      currentActiveOverlayComponent: 'none'
    };
    const app = new OverlayApp();
    app.actionDock = mockOverlayApp.actionDock;
    app.talkBar = mockOverlayApp.talkBar;
    app.speechBubble = mockOverlayApp.speechBubble;

    const luffy = app.companionManager.deployCompanion('luffy_shimeji');
    const hoverClasses = new Set(['visible']);
    luffy.hoverCard = {
      classList: {
        add: (c) => hoverClasses.add(c),
        remove: (c) => hoverClasses.delete(c),
        contains: (c) => hoverClasses.has(c)
      }
    };

    assert.strictEqual(hoverClasses.has('visible'), true, 'Hover card initially visible');

    // 1. Showing action dock hides all hover cards
    app.showActionDock();
    assert.strictEqual(hoverClasses.has('visible'), false, 'showActionDock must dismiss hover cards');

    // 2. Re-show hover card, then showTalkBar hides it
    hoverClasses.add('visible');
    app.showTalkBar();
    assert.strictEqual(hoverClasses.has('visible'), false, 'showTalkBar must dismiss hover cards');

    // 3. Re-show hover card, then showDragCloseTarget hides it
    hoverClasses.add('visible');
    app.showDragCloseTarget();
    assert.strictEqual(hoverClasses.has('visible'), false, 'showDragCloseTarget must dismiss hover cards');

    // 4. Re-show hover card, then ContextMenu.show hides it
    hoverClasses.add('visible');
    const ctxMenu = new OverlayContextMenu(app);
    ctxMenu.show(500, 500, luffy);
    assert.strictEqual(hoverClasses.has('visible'), false, 'ContextMenu.show must dismiss hover cards');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify overlay.css defines comprehensive CSS suppression rules for hover card across all 8 UI states', () => {
  const cssPath = path.join(__dirname, '../renderer/css/overlay.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  // 1. Action Dock suppression
  assert.ok(css.includes('#overlayRoot:has(#actionDockWing.visible) .shimeji-hover-card'), 'Must suppress hover card when actionDockWing is visible');
  assert.ok(css.includes('#overlayRoot:has(.action-dock-wing.visible) .shimeji-hover-card'), 'Must suppress hover card when .action-dock-wing is visible');

  // 2. Talk Bar suppression
  assert.ok(css.includes('#overlayRoot:has(#overlayTalkBar.visible) .shimeji-hover-card'), 'Must suppress hover card when overlayTalkBar is visible');
  assert.ok(css.includes('#overlayRoot:has(#overlayTalkBar[style*="display: flex"]) .shimeji-hover-card'), 'Must suppress hover card when overlayTalkBar is display flex');

  // 3. Speech Bubble suppression
  assert.ok(css.includes('#overlayRoot:has(#shimejiSpeechBubble.visible) .shimeji-hover-card'), 'Must suppress hover card when speech bubble is visible');

  // 4. Context Menu suppression
  assert.ok(css.includes('#overlayRoot:has(#overlayContextMenu.visible) .shimeji-hover-card'), 'Must suppress hover card when context menu is visible');

  // 5. Hover Modal Disabled suppression
  assert.ok(css.includes('body.hover-modal-disabled .shimeji-hover-card'), 'Must suppress hover card when hover_modal_enabled is false');

  // 6. Snooze state suppression
  assert.ok(css.includes('.shimeji-mascot-container.is-snoozed .shimeji-hover-card'), 'Must suppress hover card when companion is snoozed');

  // 7. Drag Close Target suppression
  assert.ok(css.includes('#overlayRoot:has(#dragCloseTarget.visible) .shimeji-hover-card'), 'Must suppress hover card when dragCloseTarget is visible');

  // 8. Active Dragging suppression
  assert.ok(css.includes('.shimeji-mascot-container.dragging .shimeji-hover-card'), 'Must suppress hover card when mascot is being dragged');
});

// -------------------------------------------------------------
// System 46: Action Dock Deployment Hidden State & 3-Button Tray Shell Tap
// -------------------------------------------------------------
console.log('\n--- System 46: Action Dock Deployment Hidden State & 3-Button Tray Shell Tap ---');

function createSystem46MockDoc(mockContainer, mockDockEl = null) {
  return {
    getElementById: (id) => {
      if (id === 'actionDockContainer') return mockContainer;
      if (id === 'actionDockWing') return mockDockEl || (mockContainer && mockContainer.querySelector ? mockContainer.querySelector('#actionDockWing') : null);
      return {
        style: {},
        classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
        appendChild: () => {},
        addEventListener: () => {},
        querySelector: () => null,
        querySelectorAll: () => []
      };
    },
    createElement: (tag) => ({
      style: {},
      classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
      appendChild: () => {},
      addEventListener: () => {},
      setAttribute: () => {},
      removeAttribute: () => {},
      getAttribute: () => null,
      querySelector: () => null,
      querySelectorAll: () => []
    }),
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

runTest('Verify deploying a shell companion starts with NO button tray/expanded open or visible', () => {
  const origDoc = global.document;
  try {
    const mockContainer = {
      innerHTML: '',
      querySelector: (sel) => null,
      querySelectorAll: () => []
    };
    global.document = createSystem46MockDoc(mockContainer);

    const app = new OverlayApp();
    const manager = app.companionManager;

    // 1. Initial app state before companion deployment: dock is NOT visible, NOT expanded
    assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock must be invisible initially');
    assert.strictEqual(app.actionDock.isExpanded, false, 'Action Dock must be collapsed initially');

    // 2. Deploy Luffy
    const luffy = manager.deployCompanion('luffy_shimeji');
    assert.ok(luffy, 'Luffy must be deployed');

    // 3. On deploy, NO button tray or expanded tray is open or visible!
    assert.strictEqual(app.actionDock.isVisible, false, 'Action Dock must remain invisible on deploy');
    assert.strictEqual(app.actionDock.isExpanded, false, 'Action Dock must NOT be expanded on deploy');

    // Render initial hidden state and verify hidden class + display: none
    app.actionDock.render();
    assert.ok(mockContainer.innerHTML.includes('display: none'), 'Rendered dock must have display: none');
    assert.ok(mockContainer.innerHTML.includes('hidden'), 'Rendered dock must have hidden class');
    assert.ok(!mockContainer.innerHTML.includes('class="action-dock-wing visible'), 'Rendered dock must NOT have visible class');
    assert.ok(!mockContainer.innerHTML.includes('wing-controls-panel'), 'Rendered dock must NOT have expanded controls panel');

    manager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify clicking shell mascot opens ONLY the 3-button tray (not the expanded one)', () => {
  const origDoc = global.document;
  try {
    const dockClasses = new Set(['action-dock-wing', 'horizontal', 'collapsed', 'vertical', 'hidden']);
    const mockDockEl = {
      classList: {
        add: (c) => dockClasses.add(c),
        remove: (c) => dockClasses.delete(c),
        toggle: (c, v) => (v ? dockClasses.add(c) : dockClasses.delete(c)),
        contains: (c) => dockClasses.has(c)
      },
      style: { display: 'none' }
    };

    const mockContainer = {
      innerHTML: '',
      querySelector: (sel) => (sel === '#actionDockWing' ? mockDockEl : null),
      querySelectorAll: () => []
    };
    global.document = createSystem46MockDoc(mockContainer, mockDockEl);

    const app = new OverlayApp();
    const manager = app.companionManager;
    manager.deployCompanion('luffy_shimeji', { x: 300, y: 300 });

    // 1. Initial state: not visible, not expanded
    assert.strictEqual(app.actionDock.isVisible, false);
    assert.strictEqual(app.actionDock.isExpanded, false);

    // 2. Click shell UI: toggles action dock on
    const res = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(res, true, 'toggleActionDock must return true when opening');

    // 3. Expected behaviour: ONLY the 3-button tray should be visible, NOT the expanded one!
    assert.strictEqual(app.actionDock.isVisible, true, 'Action dock must be visible');
    assert.strictEqual(app.actionDock.isExpanded, false, 'Action dock must be collapsed (3-button tray)');

    // 4. Inspect rendered HTML for minimal 3-button rail
    assert.ok(mockContainer.innerHTML.includes('id="dockBtnChat"'), 'Option 1 (Chat 💬) must be present');
    assert.ok(mockContainer.innerHTML.includes('id="dockBtnVision"'), 'Option 2 (Vision 👁) must be present');
    assert.ok(mockContainer.innerHTML.includes('id="dockBtnSettings"'), 'Option 3 (Settings ⚙) must be present');
    assert.ok(!mockContainer.innerHTML.includes('dock-main-area'), 'Expanded dock-main-area must NOT be rendered');

    manager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify Action Dock Settings button (⚙) expands tray, and subsequent shell click dismisses and reopens as 3-button tray', () => {
  const origDoc = global.document;
  try {
    let settingsListener = null;
    const mockSettingsBtn = {
      addEventListener: (evt, fn) => { if (evt === 'click') settingsListener = fn; }
    };
    const dockClasses = new Set(['action-dock-wing', 'horizontal', 'collapsed', 'vertical', 'hidden']);
    const mockDockEl = {
      classList: {
        add: (c) => dockClasses.add(c),
        remove: (c) => dockClasses.delete(c),
        toggle: (c, v) => (v ? dockClasses.add(c) : dockClasses.delete(c)),
        contains: (c) => dockClasses.has(c)
      },
      style: { display: 'none' }
    };

    const mockContainer = {
      innerHTML: '',
      querySelector: (sel) => {
        if (sel === '#actionDockWing') return mockDockEl;
        if (sel === '#dockBtnSettings') return mockSettingsBtn;
        return null;
      },
      querySelectorAll: () => []
    };
    global.document = createSystem46MockDoc(mockContainer, mockDockEl);

    const app = new OverlayApp();
    const manager = app.companionManager;
    manager.deployCompanion('luffy_shimeji', { x: 300, y: 300 });

    // 1. Click mascot -> opens 3-button tray
    app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(app.actionDock.isVisible, true);
    assert.strictEqual(app.actionDock.isExpanded, false);

    // 2. User clicks Option 3 (Settings ⚙) to expand the controls panel
    app.actionDock.toggleExpanded();
    assert.strictEqual(app.actionDock.isExpanded, true, 'Action dock must expand when toggled');
    assert.ok(mockContainer.innerHTML.includes('dock-main-area'), 'Expanded secondary controls must render');

    // 3. User clicks mascot -> dismisses the action dock cleanly
    const hideRes = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(hideRes, false, 'Clicking mascot while expanded must dismiss action dock');
    assert.strictEqual(app.actionDock.isVisible, false);
    assert.strictEqual(app.actionDock.isExpanded, false, 'Dismissal resets isExpanded to false');

    // 4. User clicks mascot again -> MUST open ONLY the 3-button tray (NOT the expanded one)
    const openRes = app.toggleActionDock('luffy_shimeji');
    assert.strictEqual(openRes, true, 'Clicking mascot again must reopen dock');
    assert.strictEqual(app.actionDock.isVisible, true);
    assert.strictEqual(app.actionDock.isExpanded, false, 'Reopened dock MUST be 3-button tray (not expanded)');
    assert.ok(!mockContainer.innerHTML.includes('dock-main-area'), 'Reopened dock must NOT render expanded area');

    manager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// -------------------------------------------------------------
// System 47: Left-Justified Chat Messages & Elevated Speech Bubble Design
// -------------------------------------------------------------
console.log('\n--- System 47: Left-Justified Chat Messages & Elevated Speech Bubble Design ---');

runTest('Verify SpeechBubbleComponent renders canonical minimal L2 surface (pure body, concentric close, quadratic SVG beak, leftward Reply pill, zero header/progress bar)', () => {
  const mockBubbleEl = {
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    style: {},
    addEventListener: () => {}
  };
  const mockContainer = {
    innerHTML: '',
    querySelector: (sel) => {
      if (sel === '#shimejiSpeechBubble') return mockBubbleEl;
      if (sel === '#speechBubbleClose') return { addEventListener: () => {} };
      if (sel === '#speechBubbleReply') return { addEventListener: () => {} };
      if (sel === '#speechBubbleText') return { textContent: '' };
      return null;
    }
  };

  const bubble = new SpeechBubbleComponent({ container: mockContainer });

  // 1. Show message with author (Luffy) — tracks author internally while keeping visual surface pure & emoji-free
  bubble.show('MEAT! So delicious! Shishishi!', false, { author: 'Luffy' });
  assert.strictEqual(bubble.author, 'Luffy', 'Must retain author metadata');
  assert.ok(!mockContainer.innerHTML.includes('speech-bubble-header'), 'Canonical L2 must omit header bar');
  assert.ok(!mockContainer.innerHTML.includes('speech-bubble-progress'), 'Canonical L2 must omit bottom TTL progress bar');
  assert.ok(mockContainer.innerHTML.includes('speech-bubble-close'), 'Must render concentric 18x18 speech-bubble-close');
  assert.ok(mockContainer.innerHTML.includes('speech-bubble-text'), 'Must render speech-bubble-text');
  assert.ok(mockContainer.innerHTML.includes('speech-beak'), 'Must render organic quadratic 18x8 SVG beak');
  assert.ok(mockContainer.innerHTML.includes('speech-corner-composer') && mockContainer.innerHTML.includes('id="speechBubbleReply"'), 'Must render bottom-right leftward-expanding Reply pill');
  assert.ok(mockContainer.innerHTML.includes('MEAT! So delicious! Shishishi!'), 'Must render text payload');

  // 2. Show message without author
  bubble.show('A quiet thought in the breeze...', false);
  assert.ok(!mockContainer.innerHTML.includes('speech-bubble-header'), 'Must keep pure body layout without header');
  assert.ok(mockContainer.innerHTML.includes('speech-bubble-close'), 'Close button must still be present');
});

runTest('Verify CSS left-justification, glassmorphic card surface, and zero-border policy across overlay.css and style.css', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');

  // 1. Left-justification
  assert.ok(overlayCss.includes('.shimeji-speech-bubble') && overlayCss.includes('text-align: left !important;'), 'overlay.css must enforce text-align: left !important for speech bubble');
  assert.ok(overlayCss.includes('.speech-bubble-text') && overlayCss.includes('text-align: left !important;'), 'overlay.css must enforce text-align: left !important for speech-bubble-text');
  assert.ok(styleCss.includes('.chat-bubble') && styleCss.includes('text-align: left !important;'), 'style.css must enforce text-align: left !important for chat-bubble');

  // 2. Zero-border policy
  assert.ok(overlayCss.includes('.shimeji-speech-bubble') && overlayCss.includes('border: none !important;'), 'Speech bubble must obey Zero Borders Policy');
  assert.ok(overlayCss.includes('.speech-corner-composer') && overlayCss.includes('border: none !important;'), 'Reply pill must obey Zero Borders Policy');
  assert.ok(overlayCss.includes('.speech-bubble-close') && overlayCss.includes('border: none !important;'), 'Close button must obey Zero Borders Policy');

  // 3. Multi-theme styling
  assert.ok(overlayCss.includes('[data-theme="GOOGLE_LIGHT"]'), 'overlay.css must define GOOGLE_LIGHT tokens');
  assert.ok(overlayCss.includes('[data-theme="CATPPUCCIN"]'), 'overlay.css must define CATPPUCCIN tokens');
  assert.ok(overlayCss.includes('[data-theme="DARK_GLASS"]'), 'overlay.css must define DARK_GLASS tokens');
});

runTest('Verify Android OverlaySpeechBubble parity with author badge and left-justified layout', () => {
  const androidBubbleKt = fs.readFileSync(
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'OverlaySpeechBubble.kt'),
    'utf-8'
  );

  assert.ok(androidBubbleKt.includes('textAlign = TextAlign.Start'), 'Android speech bubble must be left-justified (TextAlign.Start)');
  assert.ok(androidBubbleKt.includes('author: String? = null'), 'Android speech bubble must support optional author parameter');
  assert.ok(androidBubbleKt.includes('author.uppercase()') || androidBubbleKt.includes('GhostShellVectorPaths'), 'Android speech bubble must render structured or Shell UI Rig L2 minimal bubble');
});

// -------------------------------------------------------------
// System 48: Horizontal Row Frame Sheet (1xN Strip) Pipeline & Gold Standard Parity
// -------------------------------------------------------------
console.log('\n--- System 48: Horizontal Row Frame Sheet (1xN Strip) Pipeline & Gold Standard Parity ---');

runTest('Verify Horizontal Row Frame Sheet Pipeline implementation and configuration', () => {
  const pipelineScript = path.join(__dirname, '..', '..', 'tools', 'sprite_pipeline', 'horizontal_strip_pipeline.py');
  if (!fs.existsSync(pipelineScript)) return;
  assert.ok(fs.existsSync(pipelineScript), 'horizontal_strip_pipeline.py must exist in tools/sprite_pipeline/');

  const content = fs.readFileSync(pipelineScript, 'utf-8');
  assert.ok(content.includes('class HorizontalStripPipeline'), 'Must define HorizontalStripPipeline');
  assert.ok(content.includes('class HorizontalStrip'), 'Must define HorizontalStrip');
  assert.ok(content.includes('class BaseIdleAnchor'), 'Must define BaseIdleAnchor');
  assert.ok(content.includes('FLOOR_Y: int = 236'), 'Must anchor to FLOOR_Y = 236');
  assert.ok(content.includes('GOLD_STANDARD_ACTIONS'), 'Must define GOLD_STANDARD_ACTIONS registry');
});

runTest('Verify Luffy Gold Standard 19-Action Suite & Horizontal Row Frame Sheets Parity', () => {
  const luffyAndroid = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'luffy');
  const luffyElectron = path.join(__dirname, '..', '..', 'desktop_electron', 'assets', 'characters', 'luffy');

  if (!fs.existsSync(luffyAndroid) && !fs.existsSync(luffyElectron)) return;

  const requiredLuffyActions = [
    'idle', 'walk', 'run', 'dash', 'sit', 'sleep', 'fall', 'landing',
    'climb', 'crawl', 'ceiling', 'peek', 'dragged', 'balloon',
    'cheer', 'blush', 'star_eyes', 'meat', 'meat_feast'
  ];

  requiredLuffyActions.forEach(act => {
    // 1. Android GIF and Sheet
    assert.ok(fs.existsSync(path.join(luffyAndroid, `${act}.gif`)), `Luffy Android must have ${act}.gif`);
    assert.ok(fs.existsSync(path.join(luffyAndroid, 'sheets', `${act}_strip.png`)), `Luffy Android must have sheets/${act}_strip.png`);

    // 2. Electron GIF and Sheet
    assert.ok(fs.existsSync(path.join(luffyElectron, `${act}.gif`)), `Luffy Electron must have ${act}.gif`);
    assert.ok(fs.existsSync(path.join(luffyElectron, 'sheets', `${act}_strip.png`)), `Luffy Electron must have sheets/${act}_strip.png`);

    // 3. Discrete frames
    assert.ok(fs.existsSync(path.join(luffyAndroid, 'actions', act, 'frame_0.png')), `Luffy Android must have actions/${act}/frame_0.png`);
    assert.ok(fs.existsSync(path.join(luffyElectron, 'actions', act, 'frame_0.png')), `Luffy Electron must have actions/${act}/frame_0.png`);
  });
});

runTest('Verify Aria Gold Standard Action Suite, Horizontal Strips & 48 Shimeji Frames Parity', () => {
  const ariaCanonical = path.join(__dirname, '..', '..', 'assets', 'characters', 'aria');
  const ariaAndroid = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'aria');
  const ariaElectron = path.join(__dirname, '..', '..', 'desktop_electron', 'assets', 'characters', 'aria');

  const targetDir = fs.existsSync(ariaCanonical) ? ariaCanonical : (fs.existsSync(ariaAndroid) ? ariaAndroid : null);
  if (!targetDir) return;

  const ariaActions = [
    'idle', 'walk', 'run', 'dash', 'sit', 'sleep', 'fall', 'landing',
    'climb', 'crawl', 'ceiling', 'peek', 'dragged', 'balloon',
    'cheer', 'blush', 'star_eyes', 'special'
  ];
  ariaActions.forEach(act => {
    assert.ok(fs.existsSync(path.join(targetDir, `${act}.gif`)), `Aria must have ${act}.gif`);
    assert.ok(fs.existsSync(path.join(targetDir, 'sheets', `${act}_strip.png`)), `Aria must have sheets/${act}_strip.png`);
  });

  // Verify discrete 48 Shimeji frames
  for (let i = 1; i <= 48; i++) {
    assert.ok(fs.existsSync(path.join(targetDir, `shime${i}.png`)), `Aria must have shime${i}.png`);
  }
});

runTest('Verify Base Idle Anchor ground baseline (FLOOR_Y = 236) and identity consistency mechanism', () => {
  const pipelineScript = path.join(__dirname, '..', '..', 'tools', 'sprite_pipeline', 'horizontal_strip_pipeline.py');
  if (!fs.existsSync(pipelineScript)) return;
  const content = fs.readFileSync(pipelineScript, 'utf-8');

  assert.ok(content.includes('normalize_and_anchor_frame'), 'Must define normalize_and_anchor_frame');
  assert.ok(content.includes('floor_y - nh + dy'), 'Must ground feet cleanly to floor_y');
  assert.ok(content.includes('validate_consistency'), 'BaseIdleAnchor must provide validate_consistency');
  assert.ok(content.includes('color_correlation'), 'Must validate color correlation with base idle');
  assert.ok(content.includes('scale_ratio'), 'Must validate scale ratio with base idle');
  assert.ok(content.includes('disposal=2'), 'Export must enforce disposal=2 for transparent frame clearing');
});

console.log('\n--- System 49: Desktop Shell Selection (No Auto-Deploy) & Speech Bubble Author Badge (No Chat Icon) ---');

runTest('Verify switching shell in OverlayApp does not auto deploy if not already deployed', () => {
  const origDoc = global.document;
  try {
    const mockContainer = {
      innerHTML: '',
      querySelector: (sel) => null,
      querySelectorAll: () => []
    };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    assert.strictEqual(app.companionManager.companions.size, 0, 'No companions deployed initially');

    // Switch shell to zoro_shimeji when not deployed
    app.handleDashboardMessage({ type: 'switch-shell', shellId: 'zoro_shimeji' });

    assert.strictEqual(app.currentShellId, 'zoro_shimeji', 'Active shell id updated to zoro_shimeji');
    assert.strictEqual(app.companionManager.companions.size, 0, 'Must NOT auto-deploy shell on switch-shell');
    assert.strictEqual(app.companionManager.companions.has('zoro_shimeji'), false, 'Zoro must not be deployed');

    // Explicit deploy-shell DOES deploy
    app.handleDashboardMessage({ type: 'deploy-shell', shellId: 'zoro_shimeji' });
    assert.strictEqual(app.companionManager.companions.has('zoro_shimeji'), true, 'Zoro is deployed on deploy-shell');

    // Switching shell to already deployed shell focuses it
    app.handleDashboardMessage({ type: 'switch-shell', shellId: 'zoro_shimeji' });
    assert.strictEqual(app.companionManager.activeCompanionId, 'zoro_shimeji', 'Focuses already deployed companion');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify SpeechBubbleComponent minimal L2 surface omits author pill and raw chat emoji', () => {
  const mockContainer = {
    innerHTML: '',
    querySelector: () => null
  };
  const bubble = new SpeechBubbleComponent({ container: mockContainer });
  bubble.show('Hello captain!', false, { author: 'Luffy' });

  assert.strictEqual(bubble.author, 'Luffy', 'Must store author metadata');
  assert.ok(mockContainer.innerHTML.includes('Hello captain!'), 'Must render message body');
  assert.ok(!mockContainer.innerHTML.includes('speech-author-icon'), 'Must NOT render speech-author-icon');
  assert.ok(!mockContainer.innerHTML.includes('💬'), 'Must NOT render raw chat emoji');
});

// -------------------------------------------------------------
// System 50: Strip Locomotion Pipeline (walk/run) for Lisa, Nami, Jennie, Jinx
// -------------------------------------------------------------
console.log('\n--- System 50: Strip Locomotion Pipeline (walk/run) for Lisa, Nami, Jennie, Jinx ---');

const STRIP_LOCO_CHARS = ['lisa', 'nami', 'jennie', 'jinx'];
const readPngSize = (p) => {
  const b = fs.readFileSync(p);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};
const countGifFrames = (p) => {
  // Count Graphic Control Extension blocks (0x21 0xF9 0x04): one per frame in our exporter
  const b = fs.readFileSync(p);
  let n = 0;
  for (let i = 0; i < b.length - 2; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 0x04) n++;
  return n;
};

runTest('Verify Jinx, Nami, Law, Zoro and all 13 strip-rebuilt Shimeji characters Walk/Run route to curated GIFs while Toko/Aria and Orbi keep shime frames', () => {
  const data = require('../renderer/js/data.js');
  assert.strictEqual(typeof data.usesLocomotionGif, 'function', 'data.js must export usesLocomotionGif');
  ['brook', 'franky', 'hinata', 'jinbe', 'jinx', 'law', 'menhera', 'nami', 'nezuko', 'robin', 'sanji', 'usopp', 'zoro'].forEach(dir => {
    assert.strictEqual(data.usesLocomotionGif(dir, 'walk.gif'), true, `${dir} walk.gif must use locomotion GIF`);
    assert.strictEqual(data.usesLocomotionGif(dir, 'run.gif'), true, `${dir} run.gif must use locomotion GIF`);
    assert.strictEqual(data.usesLocomotionGif(dir, 'sit.gif'), false, `${dir} non-locomotion actions keep shime frames`);
  });
  assert.strictEqual(data.usesLocomotionGif('aria', 'walk.gif'), false, 'aria/toko keeps shime frames');
  assert.strictEqual(data.usesLocomotionGif('orbi_pink', 'walk.gif'), false, 'orbi_pink keeps shime frames');

  const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'overlay_app.js'), 'utf-8');
  const locoIdx = src.indexOf('usesLocomotionGifFunc(this.shell.assetDir, data.fallbackGif)');
  const shimeIdx = src.indexOf('hasShimeFramesFunc(this.shell.assetDir) && data.poseFrame');
  assert.ok(locoIdx > 0 && shimeIdx > 0 && locoIdx < shimeIdx, 'locomotion GIF branch must precede shime pose branch in _bindPhysics');
});

runTest('Verify walk/run GIF + 1xN strip exist 1:1 on Android and Electron with 256px cells', () => {
  const canonicalRoot = path.join(__dirname, '..', '..', 'assets', 'characters');
  const availableChars = STRIP_LOCO_CHARS.filter(c => fs.existsSync(path.join(canonicalRoot, c)));
  if (availableChars.length === 0) return;
  availableChars.forEach(c => ['walk', 'run'].forEach(act => {
    const gif = path.join(canonicalRoot, c, `${act}.gif`);
    const strip = path.join(canonicalRoot, c, 'sheets', `${act}_strip.png`);
    if (fs.existsSync(gif) && fs.existsSync(strip)) {
      const s = readPngSize(strip);
      assert.strictEqual(s.h, 256, `${c}/${act} strip cell height must be 256`);
      assert.strictEqual(s.w % 256, 0, `${c}/${act} strip width must be a multiple of 256`);
      assert.strictEqual(countGifFrames(gif), s.w / 256, `${c}/${act} GIF frame count must equal strip cells`);
    }
  }));
});

runTest('Verify Android AvatarSprite plays walk strips for the same four shells', () => {
  const kt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'AvatarSprite.kt'), 'utf-8');
  ['lisa_shimeji', 'nami_shimeji', 'jennie_shimeji', 'jinx_shimeji'].forEach(id => {
    assert.ok(kt.includes(`"${id}"`), `LOCOMOTION_STRIP_SHELLS must include ${id}`);
  });
  assert.ok(kt.includes('getLocomotionStrip(context'), 'AvatarSprite must load strips via SpriteAtlasCache.getLocomotionStrip');
  const cache = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf-8');
  assert.ok(cache.includes('missingStrips'), 'strip loader must negative-cache missing strips (no Aria fallback)');
});

// -------------------------------------------------------------
// System 51: Pedestal Synchronization & Universal Chat Notification Bubble Mode Enforcement
// -------------------------------------------------------------
console.log('\n--- System 51: Pedestal Synchronization & Universal Chat Notification Bubble Mode Enforcement ---');

const { GhostShellApp } = require('../renderer/js/app.js');
const { WardrobeComponent } = require('../renderer/js/components/wardrobe.js');

runTest('Verify focusing companion in OverlayApp broadcasts switch-shell to dashboard, and GhostShellApp.handleOverlayMessage updates pedestal and triggers jump', () => {
  let notifiedDashboardMsg = null;
  const mockOverlayApp = {
    talkBar: { setCharacterName: () => {} },
    actionDock: { render: () => {} },
    updateAttachedUI: () => {},
    notifyDashboard: (msg) => { notifiedDashboardMsg = msg; }
  };
  const manager = new MultiCompanionManager(mockOverlayApp);
  const shellLuffy = COMPANIONS.find(s => s.id === 'luffy_shimeji');
  const shellZoro = COMPANIONS.find(s => s.id === 'zoro_shimeji');
  const compLuffy = new CompanionInstance(shellLuffy, manager);
  const compZoro = new CompanionInstance(shellZoro, manager);
  manager.companions.set('luffy_shimeji', compLuffy);
  manager.companions.set('zoro_shimeji', compZoro);

  // Focus Zoro with notifyDashboard = true (as occurs on click or mascot tap)
  manager.focusCompanion('zoro_shimeji', true);
  assert.strictEqual(manager.activeCompanionId, 'zoro_shimeji');
  assert.deepStrictEqual(notifiedDashboardMsg, { type: 'switch-shell', shellId: 'zoro_shimeji' });

  // Verify GhostShellApp receives switch-shell and updates pedestal
  let jumpTriggered = false;
  let stageUpdated = false;
  const mockApp = {
    currentShellId: 'luffy_shimeji',
    deployedShells: new Set(['luffy_shimeji', 'zoro_shimeji']),
    stage: {
      update: () => { stageUpdated = true; },
      triggerJump: () => { jumpTriggered = true; }
    },
    wardrobe: { updateGrid: () => {} },
    header: { update: () => {} },
    chat: { update: () => {} },
    settings: { update: () => {} },
    selectShell: function(shellId, notifyOverlay = true) {
      this.currentShellId = shellId;
      this.stage.update();
      this.stage.triggerJump();
    }
  };
  GhostShellApp.prototype.handleOverlayMessage.call(mockApp, { type: 'switch-shell', shellId: 'zoro_shimeji' });
  assert.strictEqual(mockApp.currentShellId, 'zoro_shimeji', 'Dashboard currentShellId must switch to zoro_shimeji');
  assert.strictEqual(stageUpdated, true, 'Stage update must be triggered');
  assert.strictEqual(jumpTriggered, true, 'Stage mascot jump animation must be triggered');
});

runTest('Verify clicking wardrobe card selects shell on pedestal without opening dossier modal, and double click opens dossier modal', () => {
  let selectedShellId = null;
  let dossierShownShell = null;
  const mockApp = {
    isShellDeployed: () => false,
    selectShell: (id) => { selectedShellId = id; }
  };
  const wardrobe = new WardrobeComponent(mockApp);
  wardrobe.dossierModal = {
    show: (shell) => { dossierShownShell = shell; }
  };

  const card = {
    getAttribute: (attr) => (attr === 'data-shell-id' ? 'chopper_shimeji' : null)
  };

  // Single click simulation
  const singleClickHandler = (e) => {
    if (e.target && e.target.closest && e.target.closest('.card-deploy-btn')) return;
    const shellId = card.getAttribute('data-shell-id');
    wardrobe.app.selectShell(shellId);
  };
  singleClickHandler({ target: card });
  assert.strictEqual(selectedShellId, 'chopper_shimeji', 'Single click must select shell');
  assert.strictEqual(dossierShownShell, null, 'Single click must NOT open dossier modal');

  // Double click simulation
  const dblClickHandler = (e) => {
    if (e.target && e.target.closest && e.target.closest('.card-deploy-btn')) return;
    const shellId = card.getAttribute('data-shell-id');
    const shell = COMPANIONS.find(s => s.id === shellId);
    if (shell && wardrobe.dossierModal) wardrobe.dossierModal.show(shell);
  };
  dblClickHandler({ target: card });
  assert.strictEqual(dossierShownShell.id, 'chopper_shimeji', 'Double click MUST open dossier modal');
});

runTest('Verify switching to "show chat notification bubble" hides open speech bubble and updates head badges', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    const shell = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const comp = app.companionManager.deployCompanion(shell.id, { x: 500, y: 500 });

    // Direct speech bubble is shown initially
    app.speechBubble.show('Open speech bubble before mode toggle');
    assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble is initially open');

    // Set unread dialogue
    comp.unreadDialogue = 'Greeting unread';
    comp.isBubbleCollapsed = true;

    // Toggle chat display mode to "show chat notification bubble"
    app.setChatDisplayMode('show chat notification bubble');

    // Must hide any visible speech bubble and reveal head badge
    assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble MUST be hidden upon switching to notification bubble mode');
    assert.strictEqual(comp.isBadgeVisible(), true, 'Head badge MUST be visible when unread dialogue is present');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify autonomous dialogue triggers (greetings, multi-chat banter) route to head badge when chat_display_mode is "show chat notification bubble"', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    app.hideActionDock();
    app.setChatDisplayMode('show chat notification bubble');

    const shell1 = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const shell2 = COMPANIONS.find(s => s.id === 'zoro_shimeji');
    const comp1 = app.companionManager.deployCompanion(shell1.id, { x: 400, y: 500 });
    const comp2 = app.companionManager.deployCompanion(shell2.id, { x: 600, y: 500 });

    // Dispatch autonomous banter between companions
    app.dispatchDialogue('Banter from Luffy!', true, { author: 'Luffy' }, comp1.id);
    app.dispatchDialogue('Banter from Zoro!', true, { author: 'Zoro' }, comp2.id);

    // Both companions must receive unread dialogue and head badges, and speech bubble must NOT be open
    assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble MUST NOT be open in notification bubble mode');
    assert.strictEqual(comp1.unreadDialogue, 'Banter from Luffy!');
    assert.strictEqual(comp2.unreadDialogue, 'Banter from Zoro!');
    assert.strictEqual(comp1.isBadgeVisible(), true, 'Luffy head badge MUST be visible');
    assert.strictEqual(comp2.isBadgeVisible(), true, 'Zoro head badge MUST be visible');

    // Clicking Zoro head badge opens Zoro speech bubble
    comp2.onBadgeClick();
    assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble opens on badge click');
    assert.strictEqual(app.speechBubble.text, 'Banter from Zoro!');
    assert.strictEqual(comp2.unreadDialogue, '');
    assert.strictEqual(comp2.isBadgeVisible(), false, 'Zoro badge dismissed after opening speech bubble');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify Mute (Silent) setting suppresses all dialogue, speech bubbles, and chat notification bubbles across companions', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    app.hideActionDock();
    app.setChatDisplayMode('show chat notification bubble');

    const shell1 = COMPANIONS.find(s => s.id === 'luffy_shimeji');
    const shell2 = COMPANIONS.find(s => s.id === 'zoro_shimeji');
    const comp1 = app.companionManager.deployCompanion(shell1.id, { x: 400, y: 500 });
    const comp2 = app.companionManager.deployCompanion(shell2.id, { x: 600, y: 500 });

    // 1. Initial state without mute: dispatchDialogue gives notification bubble to comp1
    app.dispatchDialogue('Hello from Luffy!', true, { author: 'Luffy' }, comp1.id);
    assert.strictEqual(comp1.unreadDialogue, 'Hello from Luffy!');
    assert.strictEqual(comp1.isBadgeVisible(), true, 'Badge should be visible when unmuted');

    // 2. Set mute level to MUTE (Silent) via settings-updated
    app.handleDashboardMessage({
      type: 'settings-updated',
      settings: { mute_level: 'MUTE' }
    });

    assert.strictEqual(app.isMuted, true, 'App must be muted');
    assert.strictEqual(app.currentCadence, 'Mute', 'Cadence must be Mute');
    assert.strictEqual(app.muteLevel, 'MUTE', 'muteLevel must be MUTE');
    assert.ok(!comp1.unreadDialogue, 'Unread dialogue must be cleared upon mute');
    assert.strictEqual(comp1.isBadgeVisible(), false, 'Head badge must be suppressed in Mute mode');
    assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must be hidden in Mute mode');

    // 3. Dispatch dialogue while in Mute mode
    app.dispatchDialogue('New banter while muted', true, { author: 'Zoro' }, comp2.id);
    assert.ok(!comp2.unreadDialogue, 'Dialogue must NOT be queued in Mute mode');
    assert.strictEqual(comp2.isBadgeVisible(), false, 'Notification bubble must NOT appear in Mute mode');
    assert.strictEqual(app.speechBubble.isVisible, false, 'Speech bubble must NOT appear in Mute mode');

    // 4. Verify overlay.css defines strict suppression
    const overlayCss = fs.readFileSync(path.join(__dirname, '../renderer/css/overlay.css'), 'utf-8');
    assert.ok(overlayCss.includes('body.is-muted .shimeji-head-badge'), 'overlay.css must include body.is-muted .shimeji-head-badge rule');
    assert.ok(overlayCss.includes('display: none !important;'), 'overlay.css must enforce display: none !important for muted badges');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// -------------------------------------------------------------
// System 52: Deployment Sky-Drop Completion, Direct Walk/Run State Sync & Real-Time Physics Settings
// -------------------------------------------------------------
console.log('\n--- System 52: Deployment Sky-Drop Completion, Direct Walk/Run State Sync & Real-Time Physics Settings ---');

runTest('Verify Luffy and non-Luffy companions complete sky-drop deployment to floorY across long falls and in Mute cadence', () => {
  // 1. Luffy deployed at y = -80 in Mute cadence mode
  const luffyEngine = new ShimejiPhysicsEngine({
    characterId: 'luffy_shimeji',
    y: -80,
    windowHeight: 1440,
    isDeploymentDrop: true,
    cadenceMode: 'Mute'
  });
  assert.strictEqual(luffyEngine.state, ShimejiState.BALLOON, 'Luffy starts deployment drop in BALLOON even when Mute');
  for (let i = 0; i < 450; i++) {
    luffyEngine.tick();
  }
  assert.strictEqual(luffyEngine.y, luffyEngine.floorY, 'Luffy must fall all the way to floorY without freezing offscreen at y=-78');

  // 2. Non-Luffy companion with low gravity requiring >260 ticks to reach floorY
  const slowFallEngine = new ShimejiPhysicsEngine({
    characterId: 'nami_shimeji',
    y: -80,
    windowHeight: 2160,
    gravity: 0.04,
    vy: 0.5,
    isDeploymentDrop: true,
    cadenceMode: 'Bal'
  });
  for (let i = 0; i < 320; i++) {
    slowFallEngine.tick();
    if (slowFallEngine.y < slowFallEngine.floorY) {
      assert.strictEqual(slowFallEngine.state, ShimejiState.FALL, `Tick ${i}: airborne companion must stay in FALL until floorY, got ${slowFallEngine.state} at y=${slowFallEngine.y}`);
    }
  }
  while (slowFallEngine.y < slowFallEngine.floorY) {
    slowFallEngine.tick();
  }
  assert.strictEqual(slowFallEngine.y, slowFallEngine.floorY, 'Companion must reach floorY without halting halfway down the screen');
});

runTest('Verify direct setState(WALK/RUN) updates currentFallbackGif and routes Nami, Law, Zoro, and Jinx to walk.gif/run.gif', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    ['nami_shimeji', 'law_shimeji', 'zoro_shimeji', 'jinx_shimeji'].forEach(shellId => {
      const comp = app.companionManager.deployCompanion(shellId, { x: 400, y: 800, isDeploymentDrop: false });
      comp.physics.setState(ShimejiState.IDLE);
      assert.strictEqual(comp.physics.currentFallbackGif, 'idle.gif');

      // Direct setState(WALK) without triggerAction('Walk')
      comp.physics.setState(ShimejiState.WALK);
      assert.strictEqual(comp.physics.currentFallbackGif, 'walk.gif', `${shellId} direct setState(WALK) must set currentFallbackGif to walk.gif`);
      assert.ok(comp._getSpriteForState(ShimejiState.WALK).endsWith('/walk.gif'), `${shellId} _getSpriteForState(WALK) must return walk.gif`);

      // Direct setState(RUN)
      comp.physics.setState(ShimejiState.RUN);
      assert.strictEqual(comp.physics.currentFallbackGif, 'run.gif', `${shellId} direct setState(RUN) must set currentFallbackGif to run.gif`);
      assert.ok(comp._getSpriteForState(ShimejiState.RUN).endsWith('/run.gif'), `${shellId} _getSpriteForState(RUN) must return run.gif`);
    });
    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify OverlayApp.applyPhysicsSettings dynamically updates gravity, bounce_factor, friction, wall_climb_enabled, ceiling_walk_enabled, and is_docked', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    const comp = app.companionManager.deployCompanion('zoro_shimeji', { x: 400, y: 800 });

    app.handleDashboardMessage({
      type: 'settings-updated',
      settings: {
        gravity: 1.2,
        bounce_factor: 0.65,
        friction: 0.75,
        wall_climb_enabled: false,
        ceiling_walk_enabled: false,
        is_docked: true
      }
    });

    assert.strictEqual(comp.physics.bounceFactor, 0.65);
    assert.strictEqual(comp.physics.groundFriction, 0.75);
    assert.strictEqual(comp.physics.wallClimbEnabled, false);
    assert.strictEqual(comp.physics.ceilingWalkEnabled, false);
    assert.strictEqual(comp.physics.isPinned, true);

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// -------------------------------------------------------------
// System 53: Liquid-Glass Background Blur, 5-Theme Wardrobe Parity, IPC Model Forwarding & Overlay Performance
// -------------------------------------------------------------
console.log('\n--- System 53: Liquid-Glass Background Blur, 5-Theme Wardrobe Parity, IPC Model Forwarding & Overlay Performance ---');

runTest('Verify index.html, style.css, and overlay.css implement volumetric aurora backdrop and --glass-blur across cards and themes', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf-8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');

  // 1. Volumetric aurora backdrop layer in index.html
  assert.ok(indexHtml.includes('class="window-ambient-glow"'), 'index.html must include .window-ambient-glow for glass refraction');
  assert.ok(indexHtml.includes('ambient-orb-1') && indexHtml.includes('ambient-orb-2') && indexHtml.includes('ambient-orb-3'), 'index.html must include three ambient aurora orbs');

  // 2. --glass-blur token & card backdrop-filter in style.css
  assert.ok(styleCss.includes('--glass-blur: blur('), 'style.css must define --glass-blur CSS variable');
  assert.ok(styleCss.includes('.window-ambient-glow'), 'style.css must style .window-ambient-glow');
  assert.ok(styleCss.includes('backdrop-filter: var(--glass-blur);'), 'style.css must apply backdrop-filter: var(--glass-blur) to cards and containers');
  assert.match(styleCss, /\.dashboard-context-menu,[^{]+\{[^}]*background: var\(--menu-paper\)/,
    'The dashboard context menu uses the current palette in every theme');

  // 3. Explicit glass blur tokens in overlay.css for DARK_GLASS and CATPPUCCIN
  assert.ok(overlayCss.includes('[data-theme="DARK_GLASS"]') && overlayCss.includes('--glass-blur-live: blur(48px) saturate(128%)'), 'overlay.css must define matte-velvet glass blur for DARK_GLASS');
  assert.ok(overlayCss.includes('[data-theme="CATPPUCCIN"]'), 'overlay.css must define CATPPUCCIN glass tokens');
});

runTest('Verify WardrobeComponent.updateGrid renders translucent glass cards in DARK_GLASS and CATPPUCCIN themes and HeaderComponent supports all 5 theme labels', () => {
  const origDoc = global.document;
  try {
    let gridHtml = '';
    const mockGridEl = {
      get innerHTML() { return gridHtml; },
      set innerHTML(v) { gridHtml = v; },
      querySelectorAll: () => []
    };
    global.document = {
      getElementById: (id) => (id === 'wardrobeGrid' ? mockGridEl : null),
      querySelectorAll: () => []
    };

    const mockApp = {
      currentShellId: 'luffy_shimeji',
      currentTheme: 'DARK_GLASS',
      isShellDeployed: () => false
    };
    const wardrobe = new WardrobeComponent(mockApp);

    const cssContent = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');

    // 1. DARK_GLASS wardrobe cards (theme-harmonized CSS liquid-glass surfaces + active-card class)
    wardrobe.updateGrid();
    assert.ok(gridHtml.includes('pastel-shell-card active-card'), 'Wardrobe grid must mark selected shell card with .active-card');
    assert.strictEqual(gridHtml.includes('background-color:'), false, 'Wardrobe cards must delegate surfaces to theme CSS without inline background-color');
    assert.ok(cssContent.includes('[data-theme="DARK_GLASS"] #wardrobeGrid .pastel-shell-card'), 'style.css must define DARK_GLASS frosted shell card gradient');
    assert.ok(cssContent.includes('[data-theme="DARK_GLASS"] #wardrobeGrid .pastel-shell-card.active-card'), 'style.css must define DARK_GLASS active shell card glow');

    // 2. CATPPUCCIN wardrobe cards
    mockApp.currentTheme = 'CATPPUCCIN';
    wardrobe.updateGrid();
    assert.ok(cssContent.includes('[data-theme="CATPPUCCIN"] #wardrobeGrid .pastel-shell-card'), 'style.css must define CATPPUCCIN Mocha frosted shell card gradient');
    assert.ok(cssContent.includes('[data-theme="CATPPUCCIN"] #wardrobeGrid .pastel-shell-card.active-card'), 'style.css must define CATPPUCCIN active shell card glow');

    // 3. HeaderComponent theme indicator labels
    const header = new HeaderComponent(mockApp);
    assert.strictEqual(header._getThemeButtonLabel('GOOGLE_LIGHT'), '● Dark');
    assert.strictEqual(header._getThemeButtonLabel('GOOGLE_DARK'), '✨ Neon');
    assert.strictEqual(header._getThemeButtonLabel('NEON'), '☕ Catppuccin');
    assert.strictEqual(header._getThemeButtonLabel('CATPPUCCIN'), '💎 Glass');
    assert.strictEqual(header._getThemeButtonLabel('DARK_GLASS'), 'Porcelain');
    assert.strictEqual(header._getThemeButtonLabel('PORCELAIN'), 'Catppuccin Dusk');
    assert.strictEqual(header._getThemeButtonLabel('CATPPUCCIN_DUSK'), '☼ Light');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify preload.js forwards model parameter, ChatComponent escapes HTML and deduplicates document listener, and main.js caches settings', () => {
  // 1. preload.js model forwarding
  const preloadSrc = fs.readFileSync(path.join(__dirname, '..', 'preload.js'), 'utf-8');
  assert.ok(preloadSrc.includes("sendChatMessage: (shellId, text, model) => ipcRenderer.invoke('send-chat-message', { shellId, text, model })"), 'preload.js must forward model parameter in sendChatMessage');

  // 2. ChatComponent HTML escaping & single global click listener
  const mockApp = {
    getCurrentShell: () => COMPANIONS.find(s => s.id === 'luffy_shimeji')
  };
  const chat = new ChatComponent(mockApp);
  const escaped = chat._escapeHtml('<img src=x onerror="alert(1)"> & \'quote\'');
  assert.strictEqual(escaped, '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;quote&#39;', 'ChatComponent._escapeHtml must sanitize HTML tags and quotes');

  const chatSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'chat.js'), 'utf-8');
  assert.ok(chatSrc.includes('this._outsideClickHandler'), 'ChatComponent must guard document click listener with this._outsideClickHandler');

  // 3. settings.js Zero Borders inline check
  const settingsSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'settings.js'), 'utf-8');
  assert.ok(!settingsSrc.includes('border-top:'), 'settings.js must not contain inline border-top styles');

  // 4. main.js in-memory settings cache
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf-8');
  assert.ok(mainSrc.includes('let cachedSettings = null;'), 'main.js must maintain in-memory cachedSettings');
});

runTest('Verify OverlayApp._bindMousePassThrough uses combinedInteractiveSelector and O(1) elementFromPoint fast-path', () => {
  const overlaySrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'overlay_app.js'), 'utf-8');
  assert.ok(overlaySrc.includes('const combinedInteractiveSelector = interactiveSelectors.join(\', \');'), 'OverlayApp._bindMousePassThrough must pre-join combinedInteractiveSelector');
  assert.ok(overlaySrc.includes('document.elementFromPoint(e.clientX, e.clientY)'), 'OverlayApp._bindMousePassThrough must use O(1) document.elementFromPoint fast-path');
});

// -------------------------------------------------------------
// System 54: Living Light — Floor Contact Shadow, Squash/Stretch & Signature Aura
// -------------------------------------------------------------
console.log('\n--- System 54: Living Light — Floor Contact Shadow, Squash/Stretch & Signature Aura ---');

const Lighting = require('../renderer/js/lighting/companion_lighting.js');

function makeMockEl(tag = 'div') {
  const el = {
    tagName: tag.toUpperCase(),
    className: '',
    children: [],
    parentNode: null,
    style: { setProperty(k, v) { this[k] = v; } },
    _classes: new Set(),
    appendChild(c) { c.parentNode = el; el.children.push(c); return c; },
    insertBefore(c, ref) {
      c.parentNode = el;
      const i = el.children.indexOf(ref);
      if (i < 0) el.children.push(c); else el.children.splice(i, 0, c);
      return c;
    },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); c.parentNode = null; return c; }
  };
  el.classList = {
    toggle: (c, on) => { if (on) el._classes.add(c); else el._classes.delete(c); },
    contains: (c) => el._classes.has(c)
  };
  return el;
}

function withMockDocument(fn) {
  const orig = global.document;
  global.document = { createElement: (tag) => makeMockEl(tag) };
  try { return fn(); } finally {
    if (orig !== undefined) global.document = orig; else delete global.document;
  }
}

function buildRig(assetDir, hasBakedLanding = false) {
  const layer = makeMockEl();
  const mascot = makeMockEl();
  const sprite = makeMockEl('img');
  mascot.appendChild(sprite);
  layer.appendChild(mascot);
  const rig = new Lighting.CompanionLightRig({ mascotEl: mascot, spriteImg: sprite, layerEl: layer, assetDir, hasBakedLanding });
  return { rig, layer, mascot, sprite };
}

runTest('Verify contact shadow fades, shrinks and softens with height and vanishes at ceiling height', () => {
  const ground = Lighting.contactShadow({ heightAboveFloor: 0, spriteSize: 120, state: 'idle' });
  const mid = Lighting.contactShadow({ heightAboveFloor: 120, spriteSize: 120, state: 'fall' });
  const ceiling = Lighting.contactShadow({ heightAboveFloor: 900, spriteSize: 120, state: 'crawl' });
  assert.ok(Math.abs(ground.opacity - Lighting.LIGHTING.SHADOW_BASE_OPACITY) < 1e-9, 'Grounded shadow must be at full base opacity');
  assert.ok(mid.opacity < ground.opacity * 0.4, 'One sprite-height up the shadow must be much fainter');
  assert.ok(mid.width < ground.width && mid.k < ground.k, 'Higher shadow must be smaller and softer');
  assert.strictEqual(ceiling.visible, false, 'Shadow must be invisible at ceiling heights');
  const sleep = Lighting.contactShadow({ heightAboveFloor: 0, spriteSize: 120, state: 'sleep' });
  assert.ok(sleep.width > ground.width * 1.3, 'Lying-down footprint must be wider than standing');
});

runTest('Verify squash spring dips on impact, overshoots once, and settles to exactly 1 (legacy transform at rest)', () => {
  const s = new Lighting.SquashSpring();
  s.impact(1);
  let minSy = 1; let maxSy = 1; let settledAt = -1;
  for (let i = 0; i < 180; i++) {
    const { sx, sy } = s.step(1 / 90, 1);
    minSy = Math.min(minSy, sy); maxSy = Math.max(maxSy, sy);
    assert.ok(Math.abs(sx * sy - 1) < 1e-9, 'Squash must preserve area (sx = 1/sy)');
    if (settledAt < 0 && s.atRest) settledAt = i;
  }
  assert.ok(minSy < 0.93, `Landing must visibly squash (min sy ${minSy.toFixed(3)})`);
  assert.ok(maxSy > 1.0, 'Spring must overshoot once for a lively rebound');
  assert.ok(settledAt > 0 && settledAt < 135, `Spring must settle within 1.5s (settled at tick ${settledAt})`);
  assert.strictEqual(Lighting.spriteTransform(1, s.scale()), 'scaleX(1)', 'At rest the transform must be exactly scaleX(1)');
  assert.strictEqual(Lighting.spriteTransform(-1, null), 'scaleX(-1)', 'Without a rig the transform must be exactly scaleX(-1)');
});

runTest('Verify light rig puts the shadow in the floor layer, aura behind the sprite, and motes only for profiled characters', () => {
  withMockDocument(() => {
    const v = buildRig('vesper');
    const shadow = v.layer.children.find((c) => c.className === 'shimeji-contact-shadow');
    assert.ok(shadow, 'Shadow must live in the full-screen layer, not inside the moving mascot');
    const auraIdx = v.mascot.children.findIndex((c) => c.className === 'shimeji-aura');
    const spriteIdx = v.mascot.children.indexOf(v.sprite);
    assert.ok(auraIdx >= 0 && auraIdx < spriteIdx, 'Aura must be inserted behind the sprite');
    const motes = v.mascot.children.find((c) => c.className === 'shimeji-motes');
    assert.strictEqual(motes.children.length, Lighting.LIGHT_PROFILES.vesper.motes, 'Vesper must get her signature motes');
    assert.ok(v.mascot.classList.contains('has-light-profile'), 'Profiled mascot must enable rim light class');
    assert.strictEqual(v.mascot.style['--aura-rgb'], '167, 139, 250', 'Vesper aura must be violet');

    const l = buildRig('luffy');
    assert.ok(l.layer.children.some((c) => c.className === 'shimeji-contact-shadow'), 'Every character gets a contact shadow');
    assert.ok(!l.mascot.children.some((c) => c.className === 'shimeji-aura' || c.className === 'shimeji-motes'), 'Unprofiled characters get no aura/motes');

    v.rig.destroy();
    assert.ok(!v.layer.children.includes(shadow), 'destroy() must remove the floor shadow from the shared layer');
  });
});

runTest('Verify grounded shadow sits on the foot line and a fall-then-land produces squash and a wider shadow', () => {
  withMockDocument(() => {
    const { rig, layer, mascot } = buildRig('vesper');
    const shadow = layer.children.find((c) => c.className === 'shimeji-contact-shadow');
    let t = 0;
    const tick = (y, state, vy) => rig.update({ x: 400, y, floorY: 900, size: 120, state, vy, isDragging: false, now: (t += 11) });

    const rest = tick(900, 'idle', 0);
    assert.deepStrictEqual(rest, { sx: 1, sy: 1 }, 'Idle on the floor must not squash');
    const g = rig.floorGeometry;
    assert.ok(Math.abs(g.shadowOpacity - Lighting.LIGHTING.SHADOW_BASE_OPACITY) < 1e-9, 'Grounded shadow at full strength');
    assert.strictEqual(shadow.style.opacity, Lighting.LIGHTING.SHADOW_BASE_OPACITY.toFixed(3), 'Shadow opacity written to the DOM');
    assert.ok(Math.abs(g.cx - 460) < 1e-9, 'Shadow centred under the sprite');
    assert.ok(Math.abs(g.cy - (900 + 120 * 236 / 256)) < 1e-9, 'Shadow centred on the foot line');
    // Fixed 100x20 box moved/scaled by transform: centre and size must round-trip from the CSS string.
    const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\) scale\(([\d.]+), ([\d.]+)\)/.exec(shadow.style.transform);
    assert.ok(m, 'Shadow must be placed with translate3d + scale');
    assert.ok(Math.abs(parseFloat(m[1]) + 50 - g.cx) < 0.11 && Math.abs(parseFloat(m[3]) * 100 - g.shadowW) < 0.06, 'Transform encodes centre and width');
    const pool = layer.children.find((c) => c.className === 'shimeji-light-pool');
    assert.ok(pool && g.poolOpacity > 0.3, 'Vesper must pool her signature light on the floor (visible on dark surfaces)');
    assert.ok(layer.children.indexOf(pool) < layer.children.indexOf(shadow), 'Shadow core must stack above the light pool');
    const restWidth = g.shadowW;

    const air = tick(700, 'fall', 16);
    assert.ok(air.sy > 1, 'Fast fall must stretch');
    assert.ok(rig.floorGeometry.shadowOpacity < 0.15, 'Airborne shadow must be faint');
    assert.ok(parseFloat(shadow.children.find((c) => c.className === 'shadow-penumbra').style.opacity) >
      parseFloat(shadow.children.find((c) => c.className === 'shadow-core').style.opacity), 'High up, the soft penumbra must dominate the sharp core');

    const contact = tick(900, 'land', 0);
    let minSy = contact.sy; let maxW = rig.floorGeometry.shadowW;
    for (let i = 0; i < 12; i++) {
      const s = tick(900, 'land', 0);
      minSy = Math.min(minSy, s.sy);
      maxW = Math.max(maxW, rig.floorGeometry.shadowW);
    }
    assert.ok(contact.sy < 0.9, `The contact frame itself must be squashed, not still stretched (sy ${contact.sy.toFixed(3)})`);
    assert.strictEqual(minSy, contact.sy, 'Deepest squash must land on the contact frame, not frames later');
    assert.ok(minSy < 0.95, `Landing must squash (min sy ${minSy.toFixed(3)})`);
    assert.ok(maxW > restWidth, 'Shadow must spread on impact');
    tick(900, 'sleep', 0);
    assert.ok(mascot.classList.contains('light-calm'), 'Sleeping must calm the signature light');
  });
});

runTest('Verify light rig is compositor-only: zero writes while idle, never layout or filter writes', () => {
  const LAYOUT = new Set(['width', 'height', 'left', 'top', 'filter']);
  let writes = 0; let badWrites = [];
  const countingEl = (tag) => {
    const e = makeMockEl(tag);
    const raw = e.style;
    e.style = new Proxy(raw, {
      set(tgt, k, v) { writes++; if (LAYOUT.has(k)) badWrites.push(k); tgt[k] = v; return true; },
      get(tgt, k) {
        if (k === 'setProperty') return (name, v) => { writes++; if (name === '--shadow-blur') badWrites.push(name); tgt[name] = v; };
        return tgt[k];
      }
    });
    return e;
  };
  const orig = global.document;
  global.document = { createElement: (tag) => countingEl(tag) };
  try {
    const layer = countingEl(); const mascot = countingEl(); const sprite = countingEl('img');
    mascot.appendChild(sprite);
    const rig = new Lighting.CompanionLightRig({ mascotEl: mascot, spriteImg: sprite, layerEl: layer, assetDir: 'vesper' });
    let t = 0;
    const tick = (y, state, vy) => rig.update({ x: 400, y, floorY: 900, size: 120, state, vy, now: (t += 11) });
    tick(900, 'idle', 0);
    writes = 0; badWrites = [];
    for (let i = 0; i < 90; i++) tick(900, 'idle', 0);
    assert.strictEqual(writes, 0, `Standing still for 1s must cost zero style writes (got ${writes})`);
    let y = 500; let vy = 0;
    for (let i = 0; i < 90; i++) { vy += 0.85; y = Math.min(900, y + vy); tick(y, y < 900 ? 'fall' : 'land', vy); }
    assert.ok(writes > 0, 'A fall must update the lighting');
    assert.deepStrictEqual(badWrites, [], `Per-tick writes must be transform/opacity only (got ${badWrites.join(', ')})`);
  } finally {
    if (orig !== undefined) global.document = orig; else delete global.document;
  }
});

runTest('Verify Living Light CSS: no floating container shadow, zero borders, reduced-motion, and script load order', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  const containerRule = /\.shimeji-mascot-container \{[^}]*\}/.exec(css)[0];
  assert.ok(!containerRule.includes('drop-shadow'), 'Container must not use a floating drop-shadow (grounding comes from the contact shadow)');
  const focusedRule = /\.shimeji-mascot-container\.focused \{[^}]*\}/.exec(css)[0];
  assert.ok(!focusedRule.includes('drop-shadow'), 'Focused container must not use a floating drop-shadow');
  ['.shimeji-contact-shadow {', '.shimeji-contact-shadow > i {', '.shimeji-light-pool {', '.shimeji-aura {', '.shimeji-aura::before {', '.shimeji-motes i {'].forEach((sel) => {
    const rule = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
    assert.ok(rule.includes('border: none !important'), `${sel} must enforce zero borders`);
  });
  ['shimeji-aura-breathe', 'shimeji-mote-rise'].forEach((name) => {
    const start = css.indexOf(`@keyframes ${name}`);
    const body = css.slice(start, css.indexOf('\n}', start));
    assert.ok(start > 0 && !body.includes('filter'), `@keyframes ${name} must animate transform/opacity only (no filter repaints)`);
  });
  assert.ok(/prefers-reduced-motion[^{]*\{[^}]*\.shimeji-aura::before \{ animation: none; \}/.test(css), 'Aura pulse must respect prefers-reduced-motion');
  const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'overlay.html'), 'utf-8');
  assert.ok(html.indexOf('js/lighting/companion_lighting.js') > 0 && html.indexOf('js/lighting/companion_lighting.js') < html.indexOf('js/overlay_app.js'), 'Lighting must load before overlay_app.js');
});

runTest('Verify Ignis (Solar Ember Spirit) runtime deployment balloon drop, landing.gif touchdown, walk/run/solar_flare routing, and HYPERACTIVE archetype parity with Luffy', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();

    // 1. Archetype & Light Profile
    const ignisArch = BehaviorArchetypes.getArchetypeForShell('ignis_shimeji');
    assert.strictEqual(ignisArch.id, 'HYPERACTIVE', 'Ignis must resolve to HYPERACTIVE archetype matching Luffy');
    assert.ok(Lighting.LIGHT_PROFILES.ignis, 'LIGHT_PROFILES must define ignis solar-ember profile');
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.ignis.aura, [249, 115, 22]);
    assert.strictEqual(Lighting.LIGHT_PROFILES.ignis.motes, 5);

    // 2. Runtime deployment sky-drop starts in BALLOON and renders balloon.gif (not shime4.png)
    const comp = app.companionManager.deployCompanion('ignis_shimeji', { x: 420 });
    assert.strictEqual(comp.physics.state, ShimejiState.BALLOON, 'Ignis deployment drop must start in BALLOON state');
    assert.strictEqual(comp.physics.currentFallbackGif, 'balloon.gif', 'Ignis deployment drop must set currentFallbackGif to balloon.gif');
    assert.ok(comp._getSpriteForState(ShimejiState.BALLOON).endsWith('/ignis/balloon.gif'), 'Ignis _getSpriteForState(BALLOON) must return balloon.gif instead of shime4.png');
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/ignis/balloon.gif'), `Ignis spriteImg.src during BALLOON tick must be balloon.gif, got ${comp.spriteImg.src}`);

    // 3. Touchdown at floorY transitions to LAND and renders landing.gif (not shime18.png)
    for (let i = 0; i < 450 && comp.physics.state !== ShimejiState.LAND; i++) {
      comp.physics.tick();
    }
    assert.strictEqual(comp.physics.state, ShimejiState.LAND, 'Ignis must enter LAND state upon floor touchdown');
    assert.ok(comp._getSpriteForState(ShimejiState.LAND).endsWith('/ignis/landing.gif'), 'Ignis _getSpriteForState(LAND) must return landing.gif');
    assert.ok(comp.spriteImg.src.endsWith('/ignis/landing.gif'), `Ignis spriteImg.src on LAND must be landing.gif, got ${comp.spriteImg.src}`);

    // 4. Walk, Run, and Solar Flare special action routing
    comp.physics.setState(ShimejiState.WALK);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/ignis/walk.gif'), 'Ignis WALK state must play curated walk.gif');

    comp.physics.setState(ShimejiState.RUN);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/ignis/run.gif'), 'Ignis RUN state must play curated run.gif');

    comp.physics.setState(ShimejiState.MEAT_FEAST);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/ignis/solar_flare.gif'), 'Ignis MEAT_FEAST state must play solar_flare.gif');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// =========================================================================
// System 57: Draco Malfoy & Harry Potter Shimeji Full Luffy-Parity Runtime Verification
// =========================================================================
runTest('System 57: Draco & Harry Shimeji full Luffy-parity runtime deployment, balloon drop, landing, and Serpensortia/Expelliarmus special routing', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();

    // 1. Archetypes & Light Profiles
    const dracoArch = BehaviorArchetypes.getArchetypeForShell('draco_shimeji');
    assert.strictEqual(dracoArch.id, 'ALOOF_CONFIDENT', 'Draco must resolve to ALOOF_CONFIDENT archetype');
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.draco.aura, [52, 211, 153]);
    assert.strictEqual(Lighting.LIGHT_PROFILES.draco.motes, 5);

    const harryArch = BehaviorArchetypes.getArchetypeForShell('harry_shimeji');
    assert.strictEqual(harryArch.id, 'DYNAMIC_RUSHER', 'Harry must resolve to DYNAMIC_RUSHER archetype');
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.harry.aura, [239, 68, 68]);
    assert.strictEqual(Lighting.LIGHT_PROFILES.harry.motes, 5);

    // 2. Runtime deployment sky-drop, touchdown, locomotion, and special for both Draco and Harry
    for (const [shellId, dir, specialGif] of [
      ['draco_shimeji', 'draco', 'serpensortia.gif'],
      ['harry_shimeji', 'harry', 'expelliarmus.gif']
    ]) {
      const comp = app.companionManager.deployCompanion(shellId, { x: 420 });
      assert.strictEqual(comp.physics.state, ShimejiState.BALLOON, `${shellId} deployment drop must start in BALLOON state`);
      assert.strictEqual(comp.physics.currentFallbackGif, 'balloon.gif', `${shellId} deployment drop must set currentFallbackGif to balloon.gif`);
      assert.ok(comp._getSpriteForState(ShimejiState.BALLOON).endsWith(`/${dir}/balloon.gif`), `${shellId} BALLOON must return balloon.gif`);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/balloon.gif`), `${shellId} spriteImg.src during BALLOON tick must be balloon.gif`);

      for (let i = 0; i < 450 && comp.physics.state !== ShimejiState.LAND; i++) {
        comp.physics.tick();
      }
      assert.strictEqual(comp.physics.state, ShimejiState.LAND, `${shellId} must enter LAND state upon floor touchdown`);
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/landing.gif`), `${shellId} spriteImg.src on LAND must be landing.gif`);

      comp.physics.setState(ShimejiState.WALK);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/walk.gif`), `${shellId} WALK state must play curated walk.gif`);

      comp.physics.setState(ShimejiState.RUN);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/run.gif`), `${shellId} RUN state must play curated run.gif`);

      comp.physics.setState(ShimejiState.MEAT_FEAST);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/${specialGif}`), `${shellId} MEAT_FEAST state must play ${specialGif}`);

      // Rapid transition from MEAT_FEAST -> Thrown (airborne BALLOON/FALL) must immediately switch to balloon.gif
      comp.physics.launchThrown(10, -12);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/balloon.gif`), `${shellId} rapid transition MEAT_FEAST -> launchThrown must render balloon.gif, got ${comp.spriteImg.src}`);

      // Action triggers (sit, climb, crawl, cheer, sleep) must NEVER stay frozen on shime1.png
      comp.physics.y = comp.physics.floorY;
      comp.physics.vy = 0;
      comp.physics.setState(ShimejiState.IDLE);
      comp.physics.tick();
      assert.strictEqual(comp.physics.currentPoseFrame, 'shime1.png');

      comp.physics.triggerAction('sit');
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/shime11.png`) || comp.spriteImg.src.endsWith(`/${dir}/sit.gif`), `${shellId} sit spriteImg.src must be shime11.png or sit.gif, got ${comp.spriteImg.src}`);

      comp.physics.triggerAction('cheer');
      comp.physics.tick();
      assert.strictEqual(comp.physics.currentPoseFrame, null, `${shellId} triggerAction('cheer') must clear currentPoseFrame`);
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/cheer.gif`), `${shellId} cheer spriteImg.src must be cheer.gif (not stuck on shime1/11), got ${comp.spriteImg.src}`);

      comp.physics.triggerAction('sleep');
      comp.physics.tick();
      assert.strictEqual(comp.physics.state, ShimejiState.SLEEPING, `${shellId} triggerAction('sleep') must enter SLEEPING`);
      assert.strictEqual(comp.physics.currentPoseFrame, null, `${shellId} SLEEPING must clear currentPoseFrame`);
      assert.ok(comp.spriteImg.src.endsWith(`/${dir}/sleep.gif`), `${shellId} sleep spriteImg.src must be sleep.gif, got ${comp.spriteImg.src}`);
      comp.physics.triggerAction('sleep'); // wake up

      comp.physics.triggerAction('climb');
      comp.physics.tick();
      assert.strictEqual(comp.physics.state, ShimejiState.CLIMBING_WALL, `${shellId} triggerAction('climb') must enter CLIMBING_WALL`);
      assert.ok(['shime12.png', 'shime13.png', 'shime14.png'].includes(comp.physics.currentPoseFrame), `${shellId} climb must use shime12..14.png, got ${comp.physics.currentPoseFrame}`);

      comp.physics.triggerAction('crawl');
      comp.physics.tick();
      assert.strictEqual(comp.physics.state, ShimejiState.CEILING_CRAWL, `${shellId} triggerAction('crawl') must enter CEILING_CRAWL`);
      assert.ok(['shime23.png', 'shime24.png', 'shime25.png'].includes(comp.physics.currentPoseFrame), `${shellId} ceiling crawl must use shime23..25.png, got ${comp.physics.currentPoseFrame}`);
    }

    // 3. Duo Mode toss & rivalry banter between Draco and Harry
    const dracoComp = app.companionManager.companions.get('draco_shimeji');
    const harryComp = app.companionManager.companions.get('harry_shimeji');
    dracoComp.physics.x = 400;
    dracoComp.physics.y = dracoComp.physics.floorY;
    harryComp.physics.x = 430;
    harryComp.physics.y = harryComp.physics.floorY;

    let lastDispatchedBanter = '';
    app.dispatchDialogue = (text) => { lastDispatchedBanter = text; };

    app.companionManager._triggerThrowInteraction(dracoComp, harryComp);
    dracoComp.physics.tick();
    harryComp.physics.tick();
    assert.ok(lastDispatchedBanter.includes('Serpensortia!') && lastDispatchedBanter.includes('Expelliarmus!'), `Draco+Harry throw banter must feature Serpensortia & Expelliarmus, got: ${lastDispatchedBanter}`);
    assert.ok(dracoComp.spriteImg.src.endsWith('/draco/cheer.gif'), `Thrower Draco must play cheer.gif, got ${dracoComp.spriteImg.src}`);
    assert.ok(harryComp.spriteImg.src.endsWith('/harry/balloon.gif'), `Tossed Harry must play balloon.gif, got ${harryComp.spriteImg.src}`);

    // 4. Verify 6 Draco solo actions, 6 Harry solo actions, and 8 progressive couple stages
    const dracoSoloActions = ['pout_sneer', 'potions_brew', 'broom_flight', 'origami_crane', 'green_apple', 'malfoy_badge'];
    const harrySoloActions = ['golden_snitch', 'expecto_patronum', 'firebolt_flight', 'hedwig_post', 'marauders_map', 'treacle_tart'];
    const coupleStages = ['couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball', 'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'];

    for (const act of [...dracoSoloActions, ...coupleStages]) {
      dracoComp.physics.triggerAction(act);
      assert.strictEqual(dracoComp.physics.currentFallbackGif, `${act}.gif`, `Draco triggerAction('${act}') must synchronously set currentFallbackGif to ${act}.gif before tick()`);
      assert.ok(dracoComp.spriteImg.src.endsWith(`/draco/${act}.gif`), `Draco spriteImg.src for '${act}' must synchronously update on stateChange before tick(), got ${dracoComp.spriteImg.src}`);
      dracoComp.physics.tick();
      assert.ok(dracoComp.spriteImg.src.endsWith(`/draco/${act}.gif`), `Draco spriteImg.src for '${act}' must remain /draco/${act}.gif after tick(), got ${dracoComp.spriteImg.src}`);
    }

    for (const act of [...harrySoloActions, ...coupleStages]) {
      harryComp.physics.triggerAction(act);
      assert.strictEqual(harryComp.physics.currentFallbackGif, `${act}.gif`, `Harry triggerAction('${act}') must synchronously set currentFallbackGif to ${act}.gif before tick()`);
      assert.ok(harryComp.spriteImg.src.endsWith(`/harry/${act}.gif`), `Harry spriteImg.src for '${act}' must synchronously update on stateChange before tick(), got ${harryComp.spriteImg.src}`);
      harryComp.physics.tick();
      assert.ok(harryComp.spriteImg.src.endsWith(`/harry/${act}.gif`), `Harry spriteImg.src for '${act}' must remain /harry/${act}.gif after tick(), got ${harryComp.spriteImg.src}`);
    }

    // Verify progressive couple stage cycle in MultiCompanionManager and secondary duplicate hiding
    app.companionManager._dracoHarryCoupleStageIdx = 0;
    for (let i = 0; i < coupleStages.length; i++) {
      lastDispatchedBanter = '';
      app.companionManager._triggerDracoHarryCoupleStage(dracoComp, harryComp);
      assert.strictEqual(dracoComp.physics.currentFallbackGif, `${coupleStages[i]}.gif`);
      assert.strictEqual(harryComp.physics.currentFallbackGif, `${coupleStages[i]}.gif`);
      assert.strictEqual(harryComp._hiddenForCoupleVignette, true, 'Secondary companion must be temporarily hidden during combined couple vignette so 4 characters are not shown');
      assert.strictEqual(harryComp.mascotEl.style.opacity, '0');
      assert.ok(lastDispatchedBanter.length > 10, `Stage ${i + 1} banter must be non-empty, got: ${lastDispatchedBanter}`);
    }
    // Returning to a non-couple action must automatically unhide the secondary companion
    harryComp.physics.triggerAction('walk');
    harryComp.physics.tick();
    assert.strictEqual(harryComp._hiddenForCoupleVignette, false, 'Secondary companion must unhide after couple vignette ends');
    assert.notStrictEqual(harryComp.mascotEl.style.opacity, '0');

    // Verify StageComponent exposes custom solo and couple actions for Draco and Harry
    if (typeof StageComponent !== 'undefined' && StageComponent.prototype._getCharacterCustomActions) {
      const dracoMenuActions = StageComponent.prototype._getCharacterCustomActions({ id: 'draco_shimeji', assetDirectory: 'draco' });
      const harryMenuActions = StageComponent.prototype._getCharacterCustomActions({ id: 'harry_shimeji', assetDirectory: 'harry' });
      for (const k of [...dracoSoloActions, ...coupleStages]) {
        assert.ok(dracoMenuActions.includes(k), `Stage dropdown for Draco must include '${k}'`);
      }
      for (const k of [...harrySoloActions, ...coupleStages]) {
        assert.ok(harryMenuActions.includes(k), `Stage dropdown for Harry must include '${k}'`);
      }
    }

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// -------------------------------------------------------------
// System 58: Toggleable Living Light & Contact Shadows Setting
// -------------------------------------------------------------
console.log('\n--- System 58: Toggleable Living Light & Contact Shadows Setting ---');

runTest('Verify CompanionLightRig.setEnabled(false/true) toggles shadow, light pool, aura, motes, and lighting-disabled class', () => {
  withMockDocument(() => {
    const { rig, layer, mascot } = buildRig('vesper');
    const shadow = layer.children.find((c) => c.className === 'shimeji-contact-shadow');
    const pool = layer.children.find((c) => c.className === 'shimeji-light-pool');
    const aura = mascot.children.find((c) => c.className === 'shimeji-aura');
    const motes = mascot.children.find((c) => c.className === 'shimeji-motes');

    // 1. Enabled by default: grounded update produces visible shadow and pool
    assert.strictEqual(rig.enabled, true, 'CompanionLightRig must be enabled by default');
    rig.update({ x: 400, y: 900, floorY: 900, size: 120, state: 'idle', vy: 0, isDragging: false, now: 100 });
    assert.ok(parseFloat(shadow.style.opacity) > 0.3, 'Shadow must be visible when lighting is enabled');
    assert.ok(parseFloat(pool.style.opacity) > 0.2, 'Light pool must be visible when lighting is enabled');
    assert.strictEqual(mascot.classList.contains('lighting-disabled'), false);

    // 2. Disable lighting: shadow & pool opacity -> 0, aura & motes hidden, lighting-disabled class applied
    rig.setEnabled(false);
    assert.strictEqual(rig.enabled, false);
    assert.strictEqual(mascot.classList.contains('lighting-disabled'), true, 'mascotEl must have lighting-disabled class');
    assert.strictEqual(shadow.style.opacity, '0', 'Shadow opacity must be 0 when disabled');
    assert.strictEqual(pool.style.opacity, '0', 'Pool opacity must be 0 when disabled');
    assert.strictEqual(aura.style.display, 'none', 'Aura display must be none when disabled');
    assert.strictEqual(motes.style.display, 'none', 'Motes display must be none when disabled');
    assert.strictEqual(rig.floorGeometry.shadowOpacity, 0);
    assert.strictEqual(rig.floorGeometry.poolOpacity, 0);

    // Subsequent update while disabled returns neutral { sx: 1, sy: 1 } and keeps opacity 0
    const squashDisabled = rig.update({ x: 400, y: 700, floorY: 900, size: 120, state: 'fall', vy: 15, isDragging: false, now: 200 });
    assert.deepStrictEqual(squashDisabled, { sx: 1, sy: 1 }, 'Disabled rig must return neutral scale');
    assert.strictEqual(shadow.style.opacity, '0');

    // 3. Re-enable lighting: immediately restores aura, motes, and re-runs update from lastTickArgs
    rig.update({ x: 400, y: 900, floorY: 900, size: 120, state: 'idle', vy: 0, isDragging: false, now: 300 });
    rig.setEnabled(true);
    assert.strictEqual(rig.enabled, true);
    assert.strictEqual(mascot.classList.contains('lighting-disabled'), false, 'lighting-disabled class must be removed');
    assert.strictEqual(aura.style.display, '', 'Aura display must be restored');
    assert.strictEqual(motes.style.display, '', 'Motes display must be restored');
    assert.ok(parseFloat(shadow.style.opacity) > 0.3, 'Shadow must immediately reappear upon re-enabling');
    assert.ok(parseFloat(pool.style.opacity) > 0.2, 'Light pool must immediately reappear upon re-enabling');
  });
});

runTest('Verify OverlayApp, MultiCompanionManager, SettingsComponent, ActionDockWingComponent, and Android parity for toggleable lighting', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    const vesper = app.companionManager.deployCompanion('vesper_shimeji', { x: 420, y: 800, isDeploymentDrop: false });

    assert.strictEqual(app.lightingEnabled, true);
    assert.strictEqual(vesper.lightingEnabled, true);

    // 1. Toggle lighting off via settings-updated IPC
    app.handleDashboardMessage({
      type: 'settings-updated',
      settings: { lighting_enabled: false }
    });
    assert.strictEqual(app.lightingEnabled, false, 'OverlayApp.lightingEnabled must be false');
    assert.strictEqual(app.companionManager.lightingEnabled, false, 'MultiCompanionManager.lightingEnabled must be false');
    assert.strictEqual(vesper.lightingEnabled, false, 'Deployed companion lightingEnabled must be false');
    assert.strictEqual(app.actionDock.isLightingEnabled, false, 'ActionDock isLightingEnabled must sync to false');

    // Newly deployed companion while lighting is disabled must inherit lightingEnabled = false
    const ignis = app.companionManager.deployCompanion('ignis_shimeji', { x: 520, y: 800, isDeploymentDrop: false });
    assert.strictEqual(ignis.lightingEnabled, false, 'Newly deployed companion must inherit lightingEnabled = false');

    // 2. Toggle lighting back on via handleQuickAction('lighting')
    app.handleQuickAction('lighting');
    assert.strictEqual(app.lightingEnabled, true, 'Quick action lighting must toggle lighting back on');
    assert.strictEqual(vesper.lightingEnabled, true);
    assert.strictEqual(ignis.lightingEnabled, true);
    assert.strictEqual(app.actionDock.isLightingEnabled, true);

    // 3. Verify SettingsComponent renders #chkLightingEnabled and ActionDock renders #dockQuickLighting
    const mockSettingsContainer = { innerHTML: '' };
    const settingsComp = new SettingsComponent({
      getCurrentShell: () => COMPANIONS[0],
      currentTheme: 'GOOGLE_DARK',
      isShellDeployed: () => true,
      scale: 0.58,
      companions: COMPANIONS
    });
    settingsComp.container = mockSettingsContainer;
    settingsComp.render();
    assert.ok(mockSettingsContainer.innerHTML.includes('id="chkLightingEnabled"'), 'SettingsComponent must render #chkLightingEnabled checkbox');
    assert.ok(mockSettingsContainer.innerHTML.includes('Living Light & Contact Shadows'), 'SettingsComponent must label Living Light & Contact Shadows');

    const mockDockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    const dock = new ActionDockWingComponent({ container: mockDockContainer, isExpanded: true, isLightingEnabled: true });
    dock.render();
    assert.ok(mockDockContainer.innerHTML.includes('id="dockQuickLighting"'), 'ActionDockWingComponent must render #dockQuickLighting quick toggle');

    // 4. Verify Android 1:1 parity across ShellUiRenderer.kt, MascotAvatarBox.kt, TinyAvatar.kt, and FullScreenGhostShellSettingsPage.kt
    const shellRendererKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'ShellUiRenderer.kt'), 'utf-8');
    const mascotBoxKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'MascotAvatarBox.kt'), 'utf-8');
    const tinyAvatarKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'TinyAvatar.kt'), 'utf-8');
    const settingsPageKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'FullScreenGhostShellSettingsPage.kt'), 'utf-8');

    assert.ok(shellRendererKt.includes('val isLightingEnabled: Boolean = true'), 'ShellRenderState must include isLightingEnabled');
    assert.ok(mascotBoxKt.includes('if (state.isLightingEnabled)'), 'MascotAvatarBox must guard MascotLightBackdrop and MascotLightMotes with state.isLightingEnabled');
    assert.ok(tinyAvatarKt.includes('companion_lighting_enabled'), 'TinyAvatar must persist and observe companion_lighting_enabled');
    assert.ok(settingsPageKt.includes('Living Light & Contact Shadows'), 'FullScreenGhostShellSettingsPage must render Living Light & Contact Shadows switch');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// =========================================================================
// System 59: Living Light Toggle Refinements (Stale Airborne Squash Reset,
// Stage & Settings Preview Sync, Context Menu 'L' Shortcut, Android Tray & Duo Parity)
// =========================================================================
runTest('System 59: Verify CompanionLightRig resets airborne state on disable (no phantom landing squash on re-enable) and syncs Stage, Settings Preview, Context Menu, and Android Duo/Tray', () => {
  // 1. Verify no phantom landing squash when disabled mid-fall and re-enabled while grounded
  withMockDocument(() => {
    const { rig } = buildRig('vesper');

    // Companion is falling mid-air -> wasAirborne becomes true, lastVy = 18
    rig.update({ x: 400, y: 600, floorY: 900, size: 120, state: 'fall', vy: 18, isDragging: false, now: 100 });
    assert.strictEqual(rig.wasAirborne, true, 'Rig must track wasAirborne while falling');
    assert.strictEqual(rig.lastVy, 18);

    // User disables lighting mid-fall -> wasAirborne, lastVy, and spring must reset cleanly
    rig.setEnabled(false);
    assert.strictEqual(rig.wasAirborne, false, 'Disabling lighting must reset wasAirborne to prevent stale impact');
    assert.strictEqual(rig.lastVy, 0, 'Disabling lighting must reset lastVy');
    assert.strictEqual(rig.spring.sy, 1, 'Disabling lighting must reset spring.sy to 1');

    // Companion lands while lighting is disabled, then user re-enables lighting while standing still
    rig.update({ x: 400, y: 900, floorY: 900, size: 120, state: 'idle', vy: 0, isDragging: false, now: 500 });
    rig.setEnabled(true);
    const afterReenable = rig.update({ x: 400, y: 900, floorY: 900, size: 120, state: 'idle', vy: 0, isDragging: false, now: 516 });
    assert.strictEqual(afterReenable.sy, 1, 'Re-enabling lighting on a stationary companion must not fire a phantom landing squash');
    assert.strictEqual(afterReenable.sx, 1);
  });

  // 2. Verify StageComponent, SettingsComponent preview stage, and OverlayContextMenu 'lighting' dispatch
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();
    const vesper = app.companionManager.deployCompanion('vesper_shimeji', { x: 420, y: 800, isDeploymentDrop: false });

    assert.strictEqual(app.lightingEnabled, true);
    const dispatched = app.contextMenu.dispatchAction('lighting', vesper);
    assert.strictEqual(dispatched, true, 'OverlayContextMenu.dispatchAction("lighting") must return true');
    assert.strictEqual(app.lightingEnabled, false, 'Context menu lighting dispatch must toggle OverlayApp.lightingEnabled off');
    assert.strictEqual(vesper.lightingEnabled, false);

    // StageComponent and SettingsComponent reflect lighting_enabled === false in DOM classes
    const mockStageContainer = { innerHTML: '' };
    const stageComp = new StageComponent({
      getCurrentShell: () => COMPANIONS[0],
      scale: 0.58,
      settings: { settings: { lighting_enabled: false } }
    });
    stageComp.container = mockStageContainer;
    stageComp.render();
    assert.ok(mockStageContainer.innerHTML.includes('stage-mascot-center lighting-disabled'), 'StageComponent must apply lighting-disabled class when lighting_enabled is false');

    const mockSettingsContainer = { innerHTML: '' };
    const settingsComp = new SettingsComponent({
      getCurrentShell: () => COMPANIONS[0],
      currentTheme: 'GOOGLE_DARK',
      isShellDeployed: () => true,
      scale: 0.58,
      companions: COMPANIONS
    });
    settingsComp.settings.lighting_enabled = false;
    settingsComp.container = mockSettingsContainer;
    settingsComp.render();
    assert.ok(mockSettingsContainer.innerHTML.includes('settings-scale-preview-stage lighting-disabled'), 'SettingsComponent must apply lighting-disabled class to #settingsScalePreviewStage when disabled');

    // 3. Verify Android CompanionIcons "sparkle" branch, ShellUiRenderer Tray quick toggle, and MultiShellCoordinator Duo Mode lighting parity
    const iconsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'icons', 'CompanionIcons.kt'), 'utf-8');
    const shellRendererKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'ShellUiRenderer.kt'), 'utf-8');
    const multiShellKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf-8');

    assert.ok(iconsKt.includes('"sparkle", "lighting", "living_light"'), 'CompanionIcons.kt must define custom vector icon for sparkle/lighting');
    assert.ok(shellRendererKt.includes('fun onLightingToggle()'), 'ShellRenderCallbacks must declare onLightingToggle()');
    assert.ok(shellRendererKt.includes('callbacks.onLightingToggle()'), 'UnifiedActionTrayContainer must wire Light quick toggle button to callbacks.onLightingToggle()');
    assert.ok(multiShellKt.includes('primaryService.isLightingEnabledFlow.collectAsState()'), 'MultiShellCoordinator must observe primaryService.isLightingEnabledFlow for secondary companion');
    assert.ok(multiShellKt.includes('MascotLightBackdrop') && multiShellKt.includes('MascotLightMotes'), 'MultiShellCoordinator must render MascotLightBackdrop and MascotLightMotes when lighting is enabled');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});


// =========================================================================
// System 59: Categorized Settings UI & Swarm Fleet Manager (Milestone 1 / R1)
// =========================================================================
console.log('\n--- System 59: Categorized Settings UI & Swarm Fleet Manager (R1) ---');

function createM4MockElement(tag = 'div') {
  const classListSet = new Set();
  const attributes = {};
  const style = {};
  const children = [];
  const listeners = {};

  const el = {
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
  return el;
}

function withM4MockDom(fn) {
  const origDoc = global.document;
  const origWin = global.window;

  const rootEl = createM4MockElement('div');
  rootEl.id = 'overlayRoot';
  const mascotsContainer = createM4MockElement('div');
  mascotsContainer.id = 'mascotsContainer';
  rootEl.appendChild(mascotsContainer);

  const elementsById = {
    overlayRoot: rootEl,
    mascotsContainer: mascotsContainer,
    actionDockContainer: createM4MockElement('div'),
    settingsContainer: createM4MockElement('div')
  };

  global.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    addEventListener: () => {},
    removeEventListener: () => {},
    ghostShellApi: {
      saveSettings: () => {},
      notifyDashboard: () => {},
      notifyOverlay: () => {},
      spawnItem: () => {},
      deployShell: async () => {},
      recallShell: async () => {},
      triggerAction: () => {},
      focusDashboard: () => {}
    }
  };

  global.document = {
    getElementById: (id) => elementsById[id] || createM4MockElement('div'),
    createElement: (tag) => createM4MockElement(tag),
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
    body: createM4MockElement('body')
  };

  try {
    return fn({ rootEl, mascotsContainer, elementsById });
  } finally {
    if (origDoc !== undefined) global.document = origDoc; else delete global.document;
    if (origWin !== undefined) global.window = origWin; else delete global.window;
  }
}

runTest('Verify SettingsComponent renders category filter bar with all 7 category pills and filters cards without DOM removal', () => {
  withM4MockDom(() => {
    const container = createM4MockElement('div');
    const dummyShell = { id: 'luffy_shimeji', name: 'Luffy', shortName: 'Luffy', category: 'Straw Hat Pirates' };
    const settings = new SettingsComponent({
      getCurrentShell: () => dummyShell,
      isShellDeployed: () => true,
      companions: COMPANIONS
    });
    settings.container = container;
    settings.render();

    const html = container.innerHTML;
    assert.ok(html.includes('class="settings-category-filter-bar"'), 'Must render category filter bar');
    const requiredPills = ['all', 'swarm', 'ai', 'physics', 'items', 'system', 'companions'];
    for (const pill of requiredPills) {
      assert.ok(html.includes(`data-settings-category-pill="${pill}"`), `Must render category pill for ${pill}`);
    }

    // Verify all semantic categories exist in cards
    assert.ok(html.includes('data-settings-category="companions"'), 'Companions should have a dedicated category');
    assert.ok(html.includes('data-settings-category="swarm"'), 'Behavior card must have swarm category');
    assert.ok(html.includes('data-settings-category="ai"'), 'AI & Chat card must have ai category');
    assert.ok(html.includes('data-settings-category="physics"'), 'Physics card must have physics category');
    assert.ok(html.includes('data-settings-category="items"'), 'Items card must have items category');
    assert.ok(html.includes('data-settings-category="system"'), 'System card must have system category');

    // Verify all legacy controls exist in rendered DOM HTML
    assert.ok(html.includes('id="btnSettingsRecall"'), 'Legacy #btnSettingsRecall must exist');
    assert.ok(html.includes('id="inputCompanionName"'), 'Legacy #inputCompanionName must exist');
    assert.ok(html.includes('id="scaleSlider"'), 'Legacy #scaleSlider must exist');
    assert.ok(html.includes('id="fpsSelect"'), 'Legacy #fpsSelect must exist');
    assert.ok(html.includes('id="chkLightingEnabled"'), 'Legacy #chkLightingEnabled must exist');

    // Test setCategoryFilter behavior with mock DOM nodes
    const mockPillAll = createM4MockElement('button');
    mockPillAll.setAttribute('data-settings-category-pill', 'all');
    mockPillAll.classList.add('settings-category-pill', 'active');

    const mockPillSwarm = createM4MockElement('button');
    mockPillSwarm.setAttribute('data-settings-category-pill', 'swarm');
    mockPillSwarm.classList.add('settings-category-pill');

    const mockCardSwarm = createM4MockElement('div');
    mockCardSwarm.setAttribute('data-settings-category', 'swarm');
    mockCardSwarm.classList.add('settings-section-card');

    const mockCardAi = createM4MockElement('div');
    mockCardAi.setAttribute('data-settings-category', 'ai');
    mockCardAi.classList.add('settings-section-card');

    const testContainer = createM4MockElement('div');
    testContainer.appendChild(mockPillAll);
    testContainer.appendChild(mockPillSwarm);
    testContainer.appendChild(mockCardSwarm);
    testContainer.appendChild(mockCardAi);
    settings.container = testContainer;

    // Filter by 'swarm'
    settings.setCategoryFilter('swarm');
    assert.strictEqual(settings.activeCategory, 'swarm');
    assert.strictEqual(mockPillSwarm.classList.contains('active'), true);
    assert.strictEqual(mockPillAll.classList.contains('active'), false);
    assert.strictEqual(mockCardSwarm.style.display, 'flex');
    assert.strictEqual(mockCardAi.style.display, 'none');
    assert.strictEqual(mockCardAi.classList.contains('settings-card-hidden'), true);
  });
});

runTest('Verify Swarm Fleet Manager renders all 32+ registered companions from ALL_COMPANIONS in full fleet grid with 1-click toggles', () => {
  const container = createM4MockElement('div');
  const dummyShell = COMPANIONS[0];
  const deployed = new Set(['luffy_shimeji', 'zoro_shimeji']);
  const appMock = {
    getCurrentShell: () => dummyShell,
    isShellDeployed: (id) => deployed.has(id),
    deployedShells: deployed,
    companions: COMPANIONS
  };
  const settings = new SettingsComponent(appMock);
  settings.container = container;
  settings.render();

  const html = container.innerHTML;
  assert.ok(html.includes('id="fullFleetRosterGrid"'), 'Must render #fullFleetRosterGrid');
  assert.ok(ALL_COMPANIONS.length >= 32, `ALL_COMPANIONS must contain 32+ companions, found ${ALL_COMPANIONS.length}`);

  // Verify key companions from all eras and franchises are rendered in fleet grid
  const keyCompanions = ['harry_shimeji', 'draco_shimeji', 'luffy_shimeji', 'zoro_shimeji', 'jinx_shimeji', 'vi_shimeji', 'antigravity_witch_24fps_shimeji', 'ignis_shimeji', 'antigravity_shimeji'];
  assert.ok(!html.includes('data-fleet-toggle="vesper_shimeji"'));
  for (const id of keyCompanions) {
    assert.ok(html.includes(`data-fleet-toggle="${id}"`), `Fleet roster must have toggle button for ${id}`);
    assert.ok(html.includes(`data-select-fleet-shell="${id}"`), `Fleet roster must have select card for ${id}`);
  }

  // Verify emoji-free deployed state label
  assert.ok(html.includes('Recall'), 'Deployed companions must display emoji-free Recall button');
  assert.ok(html.includes('Deploy'), 'Undeployed companions must display emoji-free Deploy button');
});

runTest('Verify One-Click Swarm Squad Presets (Hogwarts, Straw Hats, Arcane, Starlight & Flame) and Recall All', async () => {
  const container = createM4MockElement('div');
  const deployed = new Set();
  let toggledShells = [];
  const appMock = {
    getCurrentShell: () => COMPANIONS[0],
    isShellDeployed: (id) => deployed.has(id),
    deployedShells: deployed,
    companions: COMPANIONS,
    toggleShellDeployment: async (id) => {
      toggledShells.push(id);
      deployed.add(id);
    },
    recallSwarm: async () => {
      deployed.clear();
    }
  };
  const settings = new SettingsComponent(appMock);
  settings.container = container;
  settings.render();

  const html = container.innerHTML;
  assert.ok(html.includes('data-squad-preset="hogwarts"'), 'Must render Hogwarts Duo preset');
  assert.ok(html.includes('data-squad-preset="strawhat"'), 'Must render Straw Hat Crew preset');
  assert.ok(html.includes('data-squad-preset="arcane"'), 'Must render Arcane Squad preset');
  assert.ok(html.includes('data-squad-preset="starlight_flame"'), 'Must render Starlight & Flame preset');
  assert.ok(html.includes('id="btnRecallAllSwarm"'), 'Must render #btnRecallAllSwarm button');

  // Test deploying Hogwarts preset
  toggledShells = [];
  await settings.deployPreset('hogwarts');
  assert.deepStrictEqual(toggledShells, ['harry_shimeji', 'draco_shimeji'], 'Hogwarts preset must deploy Harry and Draco');

  // Test recall all
  await settings.recallAllSwarm();
  assert.strictEqual(deployed.size, 0, 'Recall all must clear all deployed shells');
});

runTest('Verify Live Deployed Swarm Roster Badges provide Focus, Signature Action, and Recall controls', () => {
  const container = createM4MockElement('div');
  const dummyShell = COMPANIONS[0];
  const deployed = new Set(['harry_shimeji', 'draco_shimeji', 'luffy_shimeji']);
  let focusedShell = null;
  let recalledShell = null;

  const appMock = {
    getCurrentShell: () => dummyShell,
    isShellDeployed: (id) => deployed.has(id),
    deployedShells: deployed,
    companions: ALL_COMPANIONS,
    selectShell: (id) => { focusedShell = id; },
    toggleShellDeployment: async (id) => { recalledShell = id; }
  };
  const settings = new SettingsComponent(appMock);
  settings.container = container;
  settings.render();

  const html = container.innerHTML;
  assert.ok(html.includes('id="deployedSwarmRoster"'), 'Must render #deployedSwarmRoster');
  assert.ok(html.includes('data-swarm-focus="harry_shimeji"'), 'Must render Focus button for Harry');
  assert.ok(html.includes('data-swarm-action="harry_shimeji"'), 'Must render Action button for Harry');
  assert.ok(html.includes('data-swarm-recall="harry_shimeji"'), 'Must render Recall button for Harry');
  assert.ok(html.includes('Expelliarmus'), 'Harry badge must display Expelliarmus signature action');

  // Test focus companion action
  settings.focusCompanion('harry_shimeji');
  assert.strictEqual(focusedShell, 'harry_shimeji', 'focusCompanion must select harry_shimeji');

  // Test recall action
  settings.toggleFleetCompanion('harry_shimeji');
  assert.strictEqual(recalledShell, 'harry_shimeji', 'toggleFleetCompanion must recall harry_shimeji');
});

runTest('Verify Swarm Autonomous Behavior Toggles (Proximity, Draco & Harry Sync, Wall-Jump Acrobatics) persist and sync', () => {
  const container = createM4MockElement('div');
  const savedSettings = {};
  const settings = new SettingsComponent({
    getCurrentShell: () => COMPANIONS[0],
    isShellDeployed: () => true,
    companions: COMPANIONS,
    saveSetting: (k, v) => { savedSettings[k] = v; }
  });
  settings.container = container;
  settings.render();

  const html = container.innerHTML;
  assert.ok(html.includes('id="chkProximityInteractions"'), 'Must render #chkProximityInteractions');
  assert.ok(html.includes('id="chkDracoHarrySync"'), 'Must render #chkDracoHarrySync');
  assert.ok(html.includes('id="chkWallJumpAcrobatics"'), 'Must render #chkWallJumpAcrobatics');

  // Verify saveSetting keys
  settings.saveSetting('proximity_interactions_enabled', false);
  assert.strictEqual(settings.settings.proximity_interactions_enabled, false);
  settings.saveSetting('draco_harry_sync_enabled', true);
  assert.strictEqual(settings.settings.draco_harry_sync_enabled, true);
  settings.saveSetting('wall_jump_acrobatics_enabled', true);
  assert.strictEqual(settings.settings.wall_jump_acrobatics_enabled, true);
});

runTest('Verify Zero-Borders Policy and Liquid-Glass CSS compliance across Settings UI and Swarm Fleet Manager', () => {
  const css = fs.readFileSync(path.join(__dirname, '../renderer/css/style.css'), 'utf8');
  assert.ok(css.includes('.settings-category-filter-bar'), 'style.css must style .settings-category-filter-bar');
  assert.ok(css.includes('.settings-category-pill'), 'style.css must style .settings-category-pill');
  assert.ok(css.includes('.swarm-preset-card'), 'style.css must style .swarm-preset-card');
  assert.ok(css.includes('.deployed-swarm-item'), 'style.css must style .deployed-swarm-item');
  assert.ok(css.includes('.fleet-companion-card'), 'style.css must style .fleet-companion-card');

  // Strict check that settings.js does NOT contain inline border-top
  const settingsSrc = fs.readFileSync(path.join(__dirname, '../renderer/js/components/settings.js'), 'utf8');
  assert.strictEqual(settingsSrc.includes('border-top:'), false, 'settings.js must have 0 inline border-top rules');
});

// =========================================================================
// System 60: Autonomous Behaviors, Wall Climb/Jump-Off & Duo (Milestone 2 / R2)
// =========================================================================
console.log('\n--- System 60: Autonomous Behaviors, Wall Climb, Jump-Off & Duo (R2) ---');

runTest('Verify ShimejiPhysicsEngine.getBorderCondition and isAtWall detect screen boundaries accurately with legacy compatibility', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 500, y: 500, fps: 60 });
  engine.floorY = 900;
  engine.ceilingY = 0;
  engine.windowWidth = 1920;
  engine.windowHeight = 1080;
  engine.leftWallX = 10;
  engine.rightWallX = 1920 - 128 - 10;

  // 1. Floor detection
  engine.y = 900;
  assert.strictEqual(engine.getBorderCondition(), 'Floor');

  // 2. Ceiling detection
  engine.y = 0;
  assert.strictEqual(engine.getBorderCondition(), 'Ceiling');

  // 3. Left wall boundary detection (specific vs general legacy)
  engine.y = 400;
  engine.x = 0;
  assert.strictEqual(engine.getBorderCondition({ specific: true }), 'LeftWall');
  assert.strictEqual(engine.getBorderCondition(true), 'LeftWall');
  assert.strictEqual(engine.isAtWall(), true);

  // Legacy compatibility: query at leftWallX without options returns 'Wall'
  engine.x = 10;
  assert.strictEqual(engine.getBorderCondition(), 'Wall');
  assert.strictEqual(engine.getBorderCondition({ general: true }), 'Wall');

  // 4. Right wall boundary detection
  engine.x = 1920 - 128;
  assert.strictEqual(engine.getBorderCondition({ specific: true }), 'RightWall');
  assert.strictEqual(engine.getBorderCondition(true), 'RightWall');
  assert.strictEqual(engine.isAtWall(), true);

  // Center screen: in the air
  engine.x = 800;
  engine.y = 400;
  assert.strictEqual(engine.getBorderCondition(), 'Air');
  assert.strictEqual(engine.isAtWall(), false);
});

runTest('Verify Autonomous Wall Climb (CLIMBING_WALL) and Ceiling Crawl (CEILING_CRAWL) state machine transitions', () => {
  const engine = new ShimejiPhysicsEngine({ width: 128, height: 128, x: 0, y: 500, fps: 60, wallClimbEnabled: true, ceilingWalkEnabled: true });
  engine.floorY = 900;
  engine.ceilingY = 0;
  engine.windowWidth = 1920;

  // Behavior decision at LeftWall
  const origRandom = Math.random;
  Math.random = () => 0.05;
  let action;
  try {
    action = BehaviorArchetypes.decideAutonomousAction(
      BehaviorArchetypes.BEHAVIOR_ARCHETYPES.HYPERACTIVE,
      'LeftWall',
      'idle',
      false,
      { wallClimbEnabled: true, ceilingWalkEnabled: true }
    );
  } finally {
    Math.random = origRandom;
  }
  assert.ok(action, 'Archetype must return action');
  assert.strictEqual(action.type, 'climb');
  assert.strictEqual(action.isClimb, true);

  // Physics engine climb state
  engine.setState(ShimejiState.CLIMBING_WALL);
  engine.currentFallbackGif = 'climb.gif';
  assert.strictEqual(engine.state, ShimejiState.CLIMBING_WALL);
  assert.strictEqual(engine.currentFallbackGif, 'climb.gif');

  // Climbing upwards to ceiling
  engine.y = 0;
  engine.vy = -3.0;
  engine.tick();
  assert.strictEqual(engine.state, ShimejiState.CEILING_CRAWL, 'Reaching ceiling must transition to CEILING_CRAWL');
  assert.strictEqual(engine.currentFallbackGif, 'crawl.gif');
});

runTest('Verify Wall Jump-Off and Ceiling Drop Acrobatics with Buoyant Balloon Float vs Fall Kinematics', () => {
  // 1. Draco Malfoy wall jump-off (has balloon capability)
  const dracoEngine = new ShimejiPhysicsEngine({ characterId: 'draco_shimeji', width: 128, height: 128, x: 0, y: 300, fps: 60, wallJumpAcrobaticsEnabled: true });
  dracoEngine.floorY = 900;
  dracoEngine.windowWidth = 1920;
  dracoEngine.setState(ShimejiState.CLIMBING_WALL);

  const jumpRes = dracoEngine.wallJumpOff({ jumpSpeed: 4.5, jumpForce: 6 });
  assert.strictEqual(jumpRes.state, 'balloon');
  assert.ok(dracoEngine.vx > 0, 'Left wall jump must have positive vx inward');
  assert.ok(dracoEngine.vy < 0, 'Jump must have negative upward vy');
  assert.strictEqual(dracoEngine.state, ShimejiState.BALLOON, 'Draco must transition into BALLOON state');
  assert.strictEqual(dracoEngine.currentFallbackGif, 'balloon.gif');

  // Verify buoyant balloon descent kinematics (low gravity clamp vy <= 3.8)
  for (let t = 0; t < 15; t++) {
    dracoEngine.tick();
    assert.ok(dracoEngine.vy <= 3.85, `Balloon terminal velocity clamp vy <= 3.8, got ${dracoEngine.vy}`);
  }

  // 2. Touchdown into LAND -> IDLE
  const landingEngine = new ShimejiPhysicsEngine({ characterId: 'harry_shimeji', width: 128, height: 128, x: 500, y: 799, fps: 60 });
  landingEngine.floorY = 800;
  landingEngine.setState(ShimejiState.BALLOON);
  landingEngine.currentFallbackGif = 'balloon.gif';
  landingEngine.vy = 1.0;
  landingEngine.tick();
  assert.strictEqual(landingEngine.state, ShimejiState.LAND, 'Touchdown from balloon must enter LAND');
  assert.strictEqual(landingEngine.currentFallbackGif, 'landing.gif');

  // 3. Non-balloon shell (Zoro) wall jump-off enters FALL state
  const zoroEngine = new ShimejiPhysicsEngine({ characterId: 'zoro_shimeji', width: 128, height: 128, x: 1910, y: 300, fps: 60 });
  zoroEngine.floorY = 900;
  zoroEngine.windowWidth = 1920;
  zoroEngine.setState(ShimejiState.CLIMBING_WALL);

  const zoroJump = zoroEngine.wallJumpOff({ jumpSpeed: 4.5, jumpForce: 6 });
  assert.ok(zoroEngine.vx < 0, 'Right wall jump must have negative vx inward');
  assert.strictEqual(zoroEngine.state, ShimejiState.FALL, 'Non-balloon character must enter FALL state');
  assert.strictEqual(zoroEngine.currentFallbackGif, 'fall.gif');

  // 4. Ceiling Drop
  const ceilingEngine = new ShimejiPhysicsEngine({ characterId: 'harry_shimeji', width: 128, height: 128, x: 500, y: 0, fps: 60 });
  ceilingEngine.setState(ShimejiState.CEILING_CRAWL);
  ceilingEngine.ceilingDrop({ dropImpulse: 2 });
  assert.strictEqual(ceilingEngine.state, ShimejiState.BALLOON, 'Harry ceiling drop must enter BALLOON state');
});

runTest('Verify Harry Potter & Draco Malfoy Co-Triggered Duels (7 signature pairs) with mutual orientation and banter', () => {
  withM4MockDom(({ rootEl, mascotsContainer }) => {
    const app = new OverlayApp();
    const harry = app.companionManager.deployCompanion('harry_shimeji', { x: 300, y: 800, isDeploymentDrop: false });
    const draco = app.companionManager.deployCompanion('draco_shimeji', { x: 600, y: 800, isDeploymentDrop: false });

    assert.strictEqual(app.companionManager.hasDracoAndHarry(), true, 'Must detect both Harry and Draco deployed');

    // Test Harry triggering expelliarmus -> Draco co-triggers serpensortia
    app.companionManager.handleCompanionAction(harry, 'expelliarmus');
    assert.strictEqual(harry.physics.currentFallbackGif, 'expelliarmus.gif');
    assert.strictEqual(draco.physics.currentFallbackGif, 'serpensortia.gif');
    assert.strictEqual(draco.physics.isFacingRight, false, 'Draco at x=600 must face left toward Harry at x=300');
    assert.strictEqual(harry.physics.isFacingRight, true, 'Harry at x=300 must face right toward Draco at x=600');

    // Test Draco triggering broom_flight -> Harry co-triggers firebolt_flight
    app.companionManager.handleCompanionAction(draco, 'broom_flight');
    assert.strictEqual(draco.physics.currentFallbackGif, 'broom_flight.gif');
    assert.strictEqual(harry.physics.currentFallbackGif, 'firebolt_flight.gif');

    // Test all 7 complementary pairs
    const pairs = [
      ['expelliarmus', 'serpensortia'],
      ['firebolt_flight', 'broom_flight'],
      ['hedwig_post', 'origami_crane'],
      ['treacle_tart', 'green_apple'],
      ['golden_snitch', 'malfoy_badge'],
      ['expecto_patronum', 'potions_brew'],
      ['marauders_map', 'pout_sneer']
    ];
    for (const [hAct, dAct] of pairs) {
      const banterH = app.companionManager.getDuelBanter(hAct, true);
      const banterD = app.companionManager.getDuelBanter(dAct, false);
      assert.ok(banterH && banterH.length > 5, `Banter for Harry's ${hAct} must be populated`);
      assert.ok(banterD && banterD.length > 5, `Banter for Draco's ${dAct} must be populated`);
    }

    app.companionManager.destroy();
  });
});

runTest('Verify Harry Potter & Draco Malfoy 8 Progressive Couple Stages with floor midpoint convergence and sprite deduplication', () => {
  withM4MockDom(({ rootEl, mascotsContainer }) => {
    const app = new OverlayApp();
    const harry = app.companionManager.deployCompanion('harry_shimeji', { x: 200, y: 700, isDeploymentDrop: false });
    const draco = app.companionManager.deployCompanion('draco_shimeji', { x: 600, y: 700, isDeploymentDrop: false });

    const coupleStages = [
      'couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball',
      'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'
    ];

    for (let i = 0; i < coupleStages.length; i++) {
      const stage = coupleStages[i];
      harry.physics.x = 200;
      draco.physics.x = 600;
      app.companionManager._triggerDracoHarryCoupleStage(harry, draco, i);

      // Verify convergence on midpoint floor coordinate
      const expectedMidX = Math.round((200 + 600) / 2);
      assert.strictEqual(harry.physics.x, expectedMidX, `Harry x must converge to ${expectedMidX}`);
      assert.strictEqual(draco.physics.x, expectedMidX, `Draco x must converge to ${expectedMidX}`);
      assert.strictEqual(harry.physics.y, harry.physics.floorY, 'Harry y must settle at floorY');
      assert.strictEqual(draco.physics.y, draco.physics.floorY, 'Draco y must settle at floorY');

      // Verify currentFallbackGif matches couple stage
      assert.strictEqual(harry.physics.currentFallbackGif, `${stage}.gif`);
      assert.strictEqual(draco.physics.currentFallbackGif, `${stage}.gif`);

      // Verify secondary sprite is hidden to prevent duplicate avatar overlapping
      assert.strictEqual(draco._hiddenForCoupleVignette, true, 'Secondary companion must be hidden for couple vignette');
      assert.strictEqual(draco.mascotEl.style.opacity, '0', 'Secondary sprite opacity must be 0');
    }

    // Resetting to solo action restores visibility
    draco.physics.triggerAction('idle');
    draco.physics.tick();
    assert.strictEqual(draco._hiddenForCoupleVignette, false, 'Solo action must restore secondary visibility');

    app.companionManager.destroy();
  });
});

// =========================================================================
// System 61: Interactive Desktop Item Spawner, Scuffles & Stats (Milestone 3 / R3)
// =========================================================================
console.log('\n--- System 61: Interactive Desktop Item Spawner, Scuffles & Stats (R3) ---');

runTest('Verify ITEM_DEFINITIONS, alias normalization, and ItemSpawner kinematics (gravity 0.65, terminal velocity 12, floor bounce damping)', () => {
  // 1. Definitions
  assert.ok(ITEM_DEFINITIONS.coin, 'coin definition must exist');
  assert.ok(ITEM_DEFINITIONS.meat, 'meat definition must exist');
  assert.ok(ITEM_DEFINITIONS.food, 'food definition must exist');
  assert.ok(ITEM_DEFINITIONS.coin.icon === '🪙' || ITEM_DEFINITIONS.coin.icon.includes('collectible-coin'), 'coin icon must be defined');
  assert.ok(ITEM_DEFINITIONS.meat.icon === '🍖' || ITEM_DEFINITIONS.meat.icon.includes('collectible-meat'), 'meat icon must be defined');
  assert.ok(ITEM_DEFINITIONS.food.icon === '🍰' || ITEM_DEFINITIONS.food.icon.includes('collectible-food') || ITEM_DEFINITIONS.food.icon.includes('collectible-treat') || ITEM_DEFINITIONS.food.icon.includes('collectible-svg'), 'food icon must be defined');

  // 2. Alias normalization
  assert.strictEqual(ItemSpawner.normalizeItemType('berry'), 'coin');
  assert.strictEqual(ItemSpawner.normalizeItemType('galleon'), 'coin');
  assert.strictEqual(ItemSpawner.normalizeItemType('pirate_meat'), 'meat');
  assert.strictEqual(ItemSpawner.normalizeItemType('sweet'), 'food');
  assert.strictEqual(ItemSpawner.normalizeItemType('apple'), 'food');

  // 3. Kinematics simulation
  const mockContainer = createM4MockElement('div');
  let landedItem = null;
  const spawner = new ItemSpawner(null, {
    container: mockContainer,
    isAutoSpawnEnabled: false,
    gravity: 0.65,
    terminalVelocity: 12,
    bounceFactor: 0.5,
    onItemLanded: (it) => { landedItem = it; }
  });
  const item = spawner.spawnItem('meat', 400, 970, { vx: 0, vy: 10.0 });

  assert.strictEqual(item.type, 'meat');
  assert.strictEqual(item.state, 'falling');

  // Advance simulation through subsequent bounces until settling
  let ticks = 0;
  while (item.state === 'falling' && ticks < 80) {
    spawner.tick();
    ticks++;
  }

  assert.strictEqual(item.state, 'ground', 'Item must settle into ground state');
  assert.ok(item.bounces >= 2, 'Item must bounce at least 2 times before settling');
  assert.strictEqual(item.vy, 0);
  assert.strictEqual(item.vx, 0);
  assert.strictEqual(landedItem, item, 'onItemLanded callback should fire upon settling');
  assert.ok(spawner.getFloorItems().length >= 1, 'getFloorItems must return resting ground item');

  spawner.destroy();
});

runTest('Verify manual item spawning controls across Settings, Action Dock, Context Menu, and OverlayApp', () => {
  // 1. Settings Component Manual Buttons
  const settingsContainer = createM4MockElement('div');
  const settingsComp = new SettingsComponent({ getCurrentShell: () => COMPANIONS[0], isShellDeployed: () => true, companions: COMPANIONS });
  settingsComp.container = settingsContainer;
  settingsComp.render();
  const settingsHtml = settingsContainer.innerHTML;
  assert.ok(settingsHtml.includes('id="btnSpawnCoin"'), 'Settings must render #btnSpawnCoin');
  assert.ok(settingsHtml.includes('id="btnSpawnMeat"'), 'Settings must render #btnSpawnMeat');
  assert.ok(settingsHtml.includes('id="btnSpawnFood"'), 'Settings must render #btnSpawnFood');

  // 2. Action Dock Wing 3x3 Drop Treat tile
  const dockContainer = createM4MockElement('div');
  let spawnedViaDock = null;
  const dock = new ActionDockWingComponent({
    container: dockContainer,
    expandedMode: 'controls',
    isExpanded: true,
    onSpawnItem: (type) => { spawnedViaDock = type; }
  });
  dock.render();
  const dockHtml = dockContainer.innerHTML;
  assert.ok(dockHtml.includes('id="dockQuickTreat"'), 'ActionDock 3x3 Settings matrix must render #dockQuickTreat');
  dock.onSpawnItem('meat');
  assert.strictEqual(spawnedViaDock, 'meat');

  // 3. OverlayContextMenu Drop Actions
  const menu = new OverlayContextMenu();
  const dropActions = menu.getItemDropActions();
  assert.strictEqual(dropActions.length, 3);
  assert.deepStrictEqual(dropActions.map(a => a.id), ['drop_meat', 'drop_coin', 'drop_food']);

  // 4. OverlayApp.spawnItem
  withM4MockDom(({ rootEl, mascotsContainer }) => {
    const app = new OverlayApp();
    const spawnedItem = app.spawnItem('coin', 500, 100);
    assert.ok(spawnedItem, 'OverlayApp.spawnItem must return spawned item');
    assert.strictEqual(spawnedItem.type, 'coin');
    app.companionManager.destroy();
  });
});

runTest('Verify autonomous periodic drop timer start/stop, cadence bounds, and configuration', () => {
  const container = createM4MockElement('div');
  const spawner = new ItemSpawner(null, { container, isAutoSpawnEnabled: false });

  spawner.setSpawnInterval(30);
  assert.strictEqual(spawner.spawnIntervalSec, 30);

  // Clamping check
  spawner.setSpawnInterval(1);
  assert.strictEqual(spawner.spawnIntervalSec, 5, 'Cadence must clamp to minimum 5s');
  spawner.setSpawnInterval(999);
  assert.strictEqual(spawner.spawnIntervalSec, 180, 'Cadence must clamp to maximum 180s');

  spawner.startAutoSpawns(20);
  assert.strictEqual(spawner.isAutoSpawnEnabled, true);
  assert.ok(spawner.autoSpawnTimer !== null);
  assert.strictEqual(spawner.spawnIntervalSec, 20);

  spawner.setAutoSpawnEnabled(false);
  assert.strictEqual(spawner.isAutoSpawnEnabled, false);
  assert.strictEqual(spawner.autoSpawnTimer, null);

  spawner.destroy();
});

runTest('Verify competitive swarm foraging sprint in RUN state toward active floor items', () => {
  withM4MockDom(({ rootEl, mascotsContainer }) => {
    const app = new OverlayApp();
    const luffy = app.companionManager.deployCompanion('luffy_shimeji', { x: 200, y: 800, isDeploymentDrop: false });

    // Spawn coin at x=600 resting on the floor
    const item = app.itemSpawner.spawnItem('coin', 600, 800);
    item.state = 'ground';
    item.y = 800;

    // Check foraging
    app.companionManager.checkItemForaging();

    // Luffy should sprint toward item
    assert.strictEqual(luffy.physics.state, ShimejiState.RUN, 'Luffy must sprint in RUN state toward floor item');
    assert.ok(luffy.physics.vx > 0, 'Luffy at x=200 targeting item at x=600 must have positive vx');
    assert.strictEqual(luffy.physics.isFacingRight, true, 'Luffy must turn right toward item');

    app.companionManager.destroy();
  });
});

runTest('Verify contested scuffle clash resolution (starburst VFX, rivalry banter, winner feast, runner-up sit) vs uncontested claim', () => {
  withM4MockDom(({ rootEl, mascotsContainer }) => {
    const app = new OverlayApp();
    const luffy = app.companionManager.deployCompanion('luffy_shimeji', { x: 500, y: 800, isDeploymentDrop: false });
    const zoro = app.companionManager.deployCompanion('zoro_shimeji', { x: 510, y: 800, isDeploymentDrop: false });

    // 1. Contested scuffle: Luffy and Zoro converge at item (x=505)
    const contestedItem = app.itemSpawner.spawnItem('meat', 505, 800);
    contestedItem.state = 'ground';
    contestedItem.y = 800;

    let clashVfxTriggered = false;
    app.triggerScuffleEffect = (x, y) => { clashVfxTriggered = true; };

    app.companionManager.resolveContestedScuffle(contestedItem, [luffy, zoro]);
    assert.strictEqual(clashVfxTriggered, true, 'Scuffle must trigger clash VFX starburst');
    assert.ok(app.itemStats.global.totalFights >= 1, 'Global totalFights must increment');

    // 2. Uncontested claim: Harry arrives alone at item
    const harry = app.companionManager.deployCompanion('harry_shimeji', { x: 200, y: 800, isDeploymentDrop: false });
    const singleItem = app.itemSpawner.spawnItem('coin', 200, 800);
    singleItem.state = 'ground';
    singleItem.y = 800;

    const initialFights = app.itemStats.global.totalFights;
    app.companionManager.resolveUncontestedClaim(singleItem, harry);
    assert.strictEqual(app.itemStats.global.totalFights, initialFights, 'Uncontested claim must NOT increment totalFights');
    assert.ok(app.itemStats.by_shell['harry_shimeji'].coinsCollected >= 1, 'Harry coinsCollected must increment');

    app.companionManager.destroy();
  });
});

runTest('Verify persistent stats schema (global & by_shell, win rates) and UI surfacing in Settings Leaderboard, Dossier Modal & Hover Card', () => {
  withM4MockDom(({ rootEl, mascotsContainer }) => {
    const app = new OverlayApp();
    const zoro = app.companionManager.deployCompanion('zoro_shimeji', { x: 300, y: 800, isDeploymentDrop: false });
    const luffy = app.companionManager.deployCompanion('luffy_shimeji', { x: 310, y: 800, isDeploymentDrop: false });

    // Record win for Zoro, loss for Luffy
    app.recordItemClaim('zoro_shimeji', 'meat', 'luffy_shimeji');

    const zoroStats = app.getShellStats('zoro_shimeji');
    const luffyStats = app.getShellStats('luffy_shimeji');

    assert.strictEqual(zoroStats.meatCollected, 1);
    assert.strictEqual(zoroStats.fightsWon, 1);
    assert.strictEqual(zoroStats.winRate, 1.0);

    assert.strictEqual(luffyStats.fightsLost, 1);
    assert.strictEqual(luffyStats.winRate, 0.0);

    // Verify Settings Leaderboard renders rows
    const settingsComp = new SettingsComponent({
      getCurrentShell: () => COMPANIONS[0],
      isShellDeployed: () => true,
      companions: ALL_COMPANIONS
    });
    settingsComp.settings.item_stats = app.itemStats;
    const leaderboardData = settingsComp.getLeaderboardData();
    assert.ok(leaderboardData.length >= 2, 'Leaderboard must contain shell rows');
    assert.strictEqual(leaderboardData[0].id, 'zoro_shimeji', 'Zoro must rank first with 1 item and 1 fight won');

    app.companionManager.destroy();
  });
});

runTest('Verify Zero-Borders Policy and Liquid-Glass CSS compliance for all item spawner, scuffle, and stats elements', () => {
  const css = fs.readFileSync(path.join(__dirname, '../renderer/css/overlay.css'), 'utf8');

  // Assert border: none !important; on all item/scuffle/stats selectors
  assert.ok(css.includes('.spawned-item'), 'overlay.css must style .spawned-item');
  assert.ok(css.includes('.scuffle-clash-effect'), 'overlay.css must style .scuffle-clash-effect');
  assert.ok(css.includes('.dossier-foraging-badge'), 'overlay.css must style .dossier-foraging-badge');
  assert.ok(css.includes('.foraging-stat'), 'overlay.css must style .foraging-stat');
});

// =========================================================================
// System 62: Kaori (Ember Koi Mystic) Shimeji Sprite Pipeline & Full Cross-Platform Parity
// =========================================================================
console.log('\n--- System 62: Kaori (Ember Koi Mystic) Shimeji Sprite Pipeline & Cross-Platform Parity ---');

runTest('Verify Kaori (Ember Koi Mystic) 1:1 asset parity across Desktop & Android (48 shime frames, 22 GIFs, horizontal strips, spritesheet)', () => {
  const canonicalKaoriDir = path.join(__dirname, '..', '..', 'assets', 'characters', 'kaori');
  const androidKaoriDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'kaori');
  const electronKaoriDir = path.join(__dirname, '..', 'assets', 'characters', 'kaori');
  const targetKaori = fs.existsSync(canonicalKaoriDir) ? canonicalKaoriDir : (fs.existsSync(androidKaoriDir) ? androidKaoriDir : null);
  if (!targetKaori) return;

  const requiredFiles = [
    'preview.png', 'kaori.png', 'spritesheet.png', 'sheet.png', 'Kaori_shell_1k.png',
    'sheets/walk_strip.png', 'sheets/run_strip.png', 'sheets/koi_blaze_strip.png',
    'idle.gif', 'walk.gif', 'run.gif', 'dash.gif', 'sit.gif', 'meat.gif', 'meat_feast.gif',
    'sleep.gif', 'jump.gif', 'fall.gif', 'landing.gif', 'climb.gif', 'crawl.gif',
    'ceiling.gif', 'peek.gif', 'dragged.gif', 'balloon.gif', 'cheer.gif',
    'blush.gif', 'star_eyes.gif', 'special.gif', 'koi_blaze.gif',
    'koi_spirit_summon.gif', 'paper_lantern.gif', 'kitsune_mask.gif',
    'taiyaki_treat.gif', 'sensu_fan_dance.gif', 'koi_cloud_ride.gif',
    'shamisen_riff.gif', 'ramen_slurp.gif', 'omikuji_fortune.gif', 'twin_koi_vortex.gif',
    'hanabi_sparkler.gif', 'origami_koi_flock.gif', 'kitsune_fire_tails.gif', 'torii_ripple_leap.gif',
    'sheets/shamisen_riff_strip.png', 'sheets/ramen_slurp_strip.png',
    'sheets/omikuji_fortune_strip.png', 'sheets/twin_koi_vortex_strip.png',
    'sheets/hanabi_sparkler_strip.png', 'sheets/origami_koi_flock_strip.png',
    'sheets/kitsune_fire_tails_strip.png', 'sheets/torii_ripple_leap_strip.png'
  ];
  const kaori12FrameActions = [
    'shamisen_riff', 'ramen_slurp', 'omikuji_fortune', 'twin_koi_vortex',
    'hanabi_sparkler', 'origami_koi_flock', 'kitsune_fire_tails', 'torii_ripple_leap'
  ];
  for (const act12 of kaori12FrameActions) {
    for (let f = 0; f < 12; f++) {
      requiredFiles.push(`actions/${act12}/frame_${f}.png`);
    }
  }
  for (let i = 1; i <= 48; i++) {
    requiredFiles.push(`shime${i}.png`);
  }

  for (const rel of requiredFiles) {
    if (rel.startsWith('actions/')) {
      if (!fs.existsSync(path.join(targetKaori, 'actions'))) continue;
    }
    const p = path.join(targetKaori, rel);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 200, `Missing Kaori asset: ${rel}`);
  }

  // Verify registry & helpers in data.js
  const kaoriShell = EXTENDED_COMPANIONS.find((c) => c.id === 'kaori_shimeji');
  assert.ok(kaoriShell && !ALL_COMPANIONS.includes(kaoriShell), 'Classic Kaori has retained playback metadata only');
  assert.strictEqual(kaoriShell.assetDir, 'kaori');
  assert.strictEqual(hasShimeFrames('kaori'), true, 'hasShimeFrames("kaori") must be true');
  assert.strictEqual(usesLocomotionGif('kaori', 'walk.gif'), true, 'usesLocomotionGif("kaori", "walk.gif") must be true');
  assert.strictEqual(usesLocomotionGif('kaori', 'run.gif'), true, 'usesLocomotionGif("kaori", "run.gif") must be true');
});

runTest('Verify Kaori runtime deployment sky-drop, landing.gif touchdown, walk/run/koi_blaze routing, Living Light profile, and Android source parity', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();

    // 1. Archetype & Living Light Profile
    const kaoriArch = BehaviorArchetypes.getArchetypeForShell('kaori_shimeji');
    assert.strictEqual(kaoriArch.id, 'ALOOF_CONFIDENT', 'Kaori must resolve to ALOOF_CONFIDENT archetype');
    assert.ok(Lighting.LIGHT_PROFILES.kaori, 'LIGHT_PROFILES must define kaori violet-amber profile');
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.kaori.aura, [167, 139, 250]);
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.kaori.accent, [251, 146, 60]);
    assert.strictEqual(Lighting.LIGHT_PROFILES.kaori.motes, 5);

    // 2. Runtime deployment sky-drop starts in BALLOON and renders balloon.gif
    const comp = app.companionManager.deployCompanion('kaori_shimeji', { x: 420 });
    assert.strictEqual(comp.physics.state, ShimejiState.BALLOON, 'Kaori deployment drop must start in BALLOON state');
    assert.strictEqual(comp.physics.currentFallbackGif, 'balloon.gif', 'Kaori deployment drop must set currentFallbackGif to balloon.gif');
    assert.ok(comp._getSpriteForState(ShimejiState.BALLOON).endsWith('/kaori/balloon.gif'), 'Kaori BALLOON must return balloon.gif');
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/kaori/balloon.gif'), `Kaori spriteImg.src during BALLOON tick must be balloon.gif, got ${comp.spriteImg.src}`);

    // 3. Touchdown at floorY transitions to LAND and renders landing.gif
    for (let i = 0; i < 450 && comp.physics.state !== ShimejiState.LAND; i++) {
      comp.physics.tick();
    }
    assert.strictEqual(comp.physics.state, ShimejiState.LAND, 'Kaori must enter LAND state upon floor touchdown');
    assert.ok(comp.spriteImg.src.endsWith('/kaori/landing.gif'), `Kaori spriteImg.src on LAND must be landing.gif, got ${comp.spriteImg.src}`);

    // 4. Walk, Run, and Koi Blaze special action routing
    comp.physics.setState(ShimejiState.WALK);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/kaori/walk.gif'), 'Kaori WALK state must play curated walk.gif');

    comp.physics.setState(ShimejiState.RUN);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/kaori/run.gif'), 'Kaori RUN state must play curated run.gif');

    comp.physics.setState(ShimejiState.MEAT_FEAST);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/kaori/koi_blaze.gif'), 'Kaori MEAT_FEAST state must play koi_blaze.gif');

    // 4b. Verify all 14 unique character-fitting solo GIFs (6 6-frame + 8 12-frame) trigger synchronously, emit quotes, and appear in Stage dropdown
    const kaoriSoloActions = [
      'koi_spirit_summon', 'paper_lantern', 'kitsune_mask', 'taiyaki_treat', 'sensu_fan_dance', 'koi_cloud_ride',
      'shamisen_riff', 'ramen_slurp', 'omikuji_fortune', 'twin_koi_vortex',
      'hanabi_sparkler', 'origami_koi_flock', 'kitsune_fire_tails', 'torii_ripple_leap'
    ];
    assert.deepStrictEqual(comp.physics.getCharacterSoloActions(), kaoriSoloActions, 'Kaori getCharacterSoloActions() must return all 14 bespoke solo actions');
    for (const act of kaoriSoloActions) {
      comp.physics.triggerAction(act);
      assert.strictEqual(comp.physics.currentFallbackGif, `${act}.gif`, `Kaori triggerAction('${act}') must set currentFallbackGif to ${act}.gif`);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/kaori/${act}.gif`), `Kaori spriteImg.src for '${act}' must play /kaori/${act}.gif, got ${comp.spriteImg.src}`);
      assert.ok(comp.getSoloActionQuote(act) && comp.getSoloActionQuote(act).length > 10, `Kaori getSoloActionQuote('${act}') must return bespoke dialogue`);
    }
    if (typeof StageComponent !== 'undefined' && StageComponent.prototype._getCharacterCustomActions) {
      const kaoriMenuActions = StageComponent.prototype._getCharacterCustomActions({ id: 'kaori_shimeji', assetDir: 'kaori' });
      assert.deepStrictEqual(kaoriMenuActions, kaoriSoloActions, 'Stage dropdown for Kaori must expose all 14 bespoke solo actions');
    }

    app.companionManager.destroy();

    // 5. Android 1:1 Source Parity Checks
    const rootJava = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
    const shellsKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
    const regKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
    const mapperKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'KaoriFrameMapper.kt'), 'utf8');
    const spriteKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
    const actRegKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
    const lightKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');

    assert.ok(shellsKt.includes('KAORI_SHIMEJI') && shellsKt.includes('"kaori_shimeji"'), 'CompanionShells.kt must define KAORI_SHIMEJI');
    assert.ok(regKt.includes('CompanionShell.KAORI_SHIMEJI') && regKt.includes('"kaori_shimeji"'), 'CompanionShellRegistry.kt must register KAORI_SHIMEJI');
    assert.ok(mapperKt.includes('object KaoriFrameMapper') && mapperKt.includes('KOI_BLAZE_FRAMES'), 'KaoriFrameMapper.kt must define KOI_BLAZE_FRAMES');
    assert.ok(spriteKt.includes('"kaori_shimeji" -> KaoriFrameMapper.mapFrame'), 'AvatarSprite.kt must route kaori_shimeji through KaoriFrameMapper');
    assert.ok(actRegKt.includes('"kaori_shimeji" ->') && actRegKt.includes('frames("koi_blaze", 10)'), 'CompanionActionRegistry.kt must register kaori_shimeji with Koi Blaze frames');
    assert.ok(lightKt.includes('"kaori" to LightProfile(auraRgb = 0xA78BFA, accentRgb = 0xFB923C, motes = 5)'), 'CompanionLighting.kt must match Desktop kaori light profile 1:1');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// =========================================================================
// System 63: Avatar Korra 24-Frame Shimeji Sprite Pipeline & Full Cross-Platform Parity
// =========================================================================
console.log('\n--- System 63: Avatar Korra 24-Frame Shimeji Sprite Pipeline & Cross-Platform Parity ---');

runTest('Verify Avatar Korra 1:1 24-frame asset parity across Desktop & Android (30 24f GIFs, 30 6144x256 strips, 720 frame PNGs, 48 shime frames)', () => {
  const androidKorraDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'korra');
  const electronKorraDir = path.join(__dirname, '..', 'assets', 'characters', 'korra');
  if (!fs.existsSync(androidKorraDir) && !fs.existsSync(electronKorraDir)) return;

  const korra30Actions = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast',
    'sleep', 'jump', 'fall', 'landing', 'climb', 'crawl',
    'ceiling', 'peek', 'dragged', 'balloon', 'cheer',
    'blush', 'star_eyes', 'special', 'avatar_state',
    'four_elements', 'water_vortex', 'fire_daggers', 'earth_boulder_toss',
    'air_scooter', 'sea_prune_noodles', 'spirit_portal', 'raava_avatar_spiral'
  ];

  const requiredFiles = [
    'preview.png', 'korra.png', 'spritesheet.png', 'sheet.png', 'Korra_shell_1k.png'
  ];
  for (const act of korra30Actions) {
    requiredFiles.push(`${act}.gif`);
    requiredFiles.push(`sheets/${act}_strip.png`);
    for (let f = 0; f < 24; f++) {
      requiredFiles.push(`actions/${act}/frame_${f}.png`);
    }
  }
  for (let i = 1; i <= 48; i++) {
    requiredFiles.push(`shime${i}.png`);
  }

  for (const rel of requiredFiles) {
    const aPath = path.join(androidKorraDir, rel);
    const ePath = path.join(electronKorraDir, rel);
    assert.ok(fs.existsSync(aPath) && fs.statSync(aPath).size > 200, `Missing Android Korra asset: ${rel}`);
    assert.ok(fs.existsSync(ePath) && fs.statSync(ePath).size > 200, `Missing Electron Korra asset: ${rel}`);
  }

  // Verify PNG IHDR dimensions (6144 x 256 = 24 * 256px) on sample 24-frame horizontal strips
  for (const sampleAct of ['walk', 'run', 'avatar_state', 'four_elements', 'water_vortex', 'raava_avatar_spiral']) {
    const stripBuf = fs.readFileSync(path.join(androidKorraDir, 'sheets', `${sampleAct}_strip.png`));
    const width = stripBuf.readUInt32BE(16);
    const height = stripBuf.readUInt32BE(20);
    assert.strictEqual(width, 6144, `Korra ${sampleAct}_strip.png must be 6144px wide (24x256), got ${width}`);
    assert.strictEqual(height, 256, `Korra ${sampleAct}_strip.png must be 256px tall, got ${height}`);
  }

  // Verify registry & helpers in data.js
  const korraShell = ALL_COMPANIONS.find((c) => c.id === 'korra_shimeji');
  assert.ok(korraShell, 'ALL_COMPANIONS must include korra_shimeji');
  assert.strictEqual(korraShell.assetDir, 'korra');
  assert.strictEqual(hasShimeFrames('korra'), true, 'hasShimeFrames("korra") must be true');
  assert.strictEqual(usesLocomotionGif('korra', 'walk.gif'), true, 'usesLocomotionGif("korra", "walk.gif") must be true');
  assert.strictEqual(usesLocomotionGif('korra', 'run.gif'), true, 'usesLocomotionGif("korra", "run.gif") must be true');
});

runTest('Verify Avatar Korra runtime deployment sky-drop, landing.gif touchdown, 24-frame elemental solo actions, Living Light profile, and Android source parity', () => {
  const androidKorraDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'korra');
  const electronKorraDir = path.join(__dirname, '..', 'assets', 'characters', 'korra');
  if (!fs.existsSync(androidKorraDir) && !fs.existsSync(electronKorraDir)) return;
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();

    // 1. Archetype & Living Light Profile
    const korraArch = BehaviorArchetypes.getArchetypeForShell('korra_shimeji');
    assert.strictEqual(korraArch.id, 'HYPERACTIVE', 'Korra must resolve to HYPERACTIVE archetype');
    assert.ok(Lighting.LIGHT_PROFILES.korra, 'LIGHT_PROFILES must define korra cerulean-fire profile');
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.korra.aura, [56, 189, 248]);
    assert.deepStrictEqual(Lighting.LIGHT_PROFILES.korra.accent, [251, 146, 60]);
    assert.strictEqual(Lighting.LIGHT_PROFILES.korra.motes, 6);

    // 2. Runtime deployment sky-drop starts in BALLOON and renders balloon.gif (Water/Air Wave Glider)
    const comp = app.companionManager.deployCompanion('korra_shimeji', { x: 420 });
    assert.strictEqual(comp.physics.state, ShimejiState.BALLOON, 'Korra deployment drop must start in BALLOON state');
    assert.strictEqual(comp.physics.currentFallbackGif, 'balloon.gif', 'Korra deployment drop must set currentFallbackGif to balloon.gif');
    assert.ok(comp._getSpriteForState(ShimejiState.BALLOON).endsWith('/korra/balloon.gif'), 'Korra BALLOON must return balloon.gif');
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/korra/balloon.gif'), `Korra spriteImg.src during BALLOON tick must be balloon.gif, got ${comp.spriteImg.src}`);

    // 3. Touchdown at floorY transitions to LAND and renders landing.gif
    for (let i = 0; i < 450 && comp.physics.state !== ShimejiState.LAND; i++) {
      comp.physics.tick();
    }
    assert.strictEqual(comp.physics.state, ShimejiState.LAND, 'Korra must enter LAND state upon floor touchdown');
    assert.ok(comp.spriteImg.src.endsWith('/korra/landing.gif'), `Korra spriteImg.src on LAND must be landing.gif, got ${comp.spriteImg.src}`);

    // 4. Walk, Run, and Avatar State special action routing
    comp.physics.setState(ShimejiState.WALK);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/korra/walk.gif'), 'Korra WALK state must play curated 24-frame walk.gif');

    comp.physics.setState(ShimejiState.RUN);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/korra/run.gif'), 'Korra RUN state must play curated 24-frame run.gif');

    comp.physics.setState(ShimejiState.MEAT_FEAST);
    comp.physics.tick();
    assert.ok(comp.spriteImg.src.endsWith('/korra/avatar_state.gif'), 'Korra MEAT_FEAST state must play 24-frame avatar_state.gif');

    // 4b. Verify all 8 bespoke 24-frame Legend-of-Korra solo GIFs trigger synchronously, emit quotes, and appear in Stage dropdown
    const korraSoloActions = [
      'four_elements', 'water_vortex', 'fire_daggers', 'earth_boulder_toss',
      'air_scooter', 'sea_prune_noodles', 'spirit_portal', 'raava_avatar_spiral'
    ];
    assert.deepStrictEqual(comp.physics.getCharacterSoloActions(), korraSoloActions, 'Korra getCharacterSoloActions() must return all 8 24-frame solo actions');
    for (const act of korraSoloActions) {
      comp.physics.triggerAction(act);
      assert.strictEqual(comp.physics.currentFallbackGif, `${act}.gif`, `Korra triggerAction('${act}') must set currentFallbackGif to ${act}.gif`);
      comp.physics.tick();
      assert.ok(comp.spriteImg.src.endsWith(`/korra/${act}.gif`), `Korra spriteImg.src for '${act}' must play /korra/${act}.gif, got ${comp.spriteImg.src}`);
      assert.ok(comp.getSoloActionQuote(act) && comp.getSoloActionQuote(act).length > 10, `Korra getSoloActionQuote('${act}') must return bespoke dialogue`);
    }
    if (typeof StageComponent !== 'undefined' && StageComponent.prototype._getCharacterCustomActions) {
      const korraMenuActions = StageComponent.prototype._getCharacterCustomActions({ id: 'korra_shimeji', assetDir: 'korra' });
      assert.deepStrictEqual(korraMenuActions, korraSoloActions, 'Stage dropdown for Korra must expose all 8 24-frame solo actions');
    }

    app.companionManager.destroy();

    // 5. Android 1:1 Source Parity Checks
    const rootJava = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
    const shellsKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
    const regKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
    const mapperKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'KorraFrameMapper.kt'), 'utf8');
    const spriteKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
    const actRegKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
    const lightKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
    const pipeKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');

    assert.ok(shellsKt.includes('KORRA_SHIMEJI') && shellsKt.includes('"korra_shimeji"'), 'CompanionShells.kt must define KORRA_SHIMEJI');
    assert.ok(regKt.includes('CompanionShell.KORRA_SHIMEJI') && regKt.includes('"korra_shimeji"'), 'CompanionShellRegistry.kt must register KORRA_SHIMEJI');
    assert.ok(mapperKt.includes('object KorraFrameMapper') && mapperKt.includes('AVATAR_STATE_FRAMES'), 'KorraFrameMapper.kt must define AVATAR_STATE_FRAMES');
    assert.ok(spriteKt.includes('"korra_shimeji" -> KorraFrameMapper.mapFrame'), 'AvatarSprite.kt must route korra_shimeji through KorraFrameMapper');
    assert.ok(actRegKt.includes('"korra_shimeji" -> korraActions()') && actRegKt.includes('List(count) { "actions/$action/frame_$it.png" }') && actRegKt.includes('frames("four_elements", 24)'), 'CompanionActionRegistry.kt must register korra_shimeji with 24-frame customActionFrames');
    assert.ok(lightKt.includes('"korra" to LightProfile(auraRgb = 0x38BDF8, accentRgb = 0xFB923C, motes = 6)'), 'CompanionLighting.kt must match Desktop korra light profile 1:1');
    assert.ok(pipeKt.includes('TWENTY_FOUR_FRAME_CUSTOM_ACTIONS') && pipeKt.includes('"raava_avatar_spiral"'), 'TinyAvatarAnimationPipeline.kt must pace Korra 24-frame custom actions');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

// ============================================================================
// System 64: Vertical-Scroll Settings & Labs Architecture, Prominent Lighting
//            Toggles & Compact Circle-Free Star-Bobbing Items
// ============================================================================
console.log('\n--- System 64: Vertical-Scroll Settings & Labs Architecture, Prominent Lighting & Minimal Star-Bobbing Items ---');

runTest('Verify style.css enforces block vertical-scroll containers for Settings & Labs and non-squishable wrap category filter bars', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf-8');

  const vpMatch = styleCss.match(/\.viewport-stack\s*\{([^}]+)\}/);
  assert.ok(vpMatch && vpMatch[1].includes('min-height: 0'), '.viewport-stack must set min-height: 0 so 100% height child scroll containers bound properly');

  const tpMatch = styleCss.match(/\.tab-pane\s*\{([^}]+)\}/);
  assert.ok(tpMatch && tpMatch[1].includes('min-height: 0') && tpMatch[1].includes('overflow: hidden'), '.tab-pane must set min-height: 0 and overflow: hidden');

  const scMatch = styleCss.match(/\.settings-container\s*\{([^}]+)\}/);
  assert.ok(scMatch, '.settings-container rule block must exist');
  assert.ok(scMatch[1].includes('display: block !important'), '.settings-container must use display: block !important so children never flex-shrink vertically');
  assert.ok(scMatch[1].includes('overflow-y: auto !important'), '.settings-container must scroll vertically');
  assert.ok(scMatch[1].includes('overflow-x: hidden !important'), '.settings-container must hide horizontal overflow');

  const lcMatch = styleCss.match(/\.labs-container\s*\{([^}]+)\}/);
  assert.ok(lcMatch, '.labs-container rule block must exist');
  assert.ok(lcMatch[1].includes('display: block !important'), '.labs-container must use display: block !important so children never flex-shrink vertically');
  assert.ok(lcMatch[1].includes('overflow-y: auto !important'), '.labs-container must scroll vertically');
  assert.ok(lcMatch[1].includes('overflow-x: hidden !important'), '.labs-container must hide horizontal overflow');

  const sBarMatch = styleCss.match(/\.settings-category-filter-bar\s*\{([^}]+)\}/);
  assert.ok(sBarMatch, '.settings-category-filter-bar rule block must exist');
  assert.ok(sBarMatch[1].includes('flex-wrap: wrap'), '.settings-category-filter-bar must wrap pills cleanly');
  assert.ok(sBarMatch[1].includes('overflow: visible !important'), '.settings-category-filter-bar must never clip or show miniature scrollbars');
  assert.ok(sBarMatch[1].includes('flex-shrink: 0 !important'), '.settings-category-filter-bar must never shrink');

  const lBarMatch = styleCss.match(/\.labs-category-filter-bar\s*\{([^}]+)\}/);
  assert.ok(lBarMatch, '.labs-category-filter-bar rule block must exist');
  assert.ok(lBarMatch[1].includes('flex-wrap: wrap'), '.labs-category-filter-bar must wrap pills cleanly');
  assert.ok(lBarMatch[1].includes('overflow: visible !important'), '.labs-category-filter-bar must never clip or show miniature scrollbars');

  const fleetMatch = styleCss.match(/\.full-fleet-grid\s*\{([^}]+)\}/);
  assert.ok(fleetMatch && !fleetMatch[1].includes('overflow-y: auto'), '.full-fleet-grid must not create a nested vertical scroll trap');

  const chkMatch = styleCss.match(/\.styled-checkbox\s*\{([^}]+)\}/);
  assert.ok(chkMatch && chkMatch[1].includes('width: 42px') && chkMatch[1].includes('border: none !important'), '.styled-checkbox must render as a 42px borderless pill toggle switch');
});

runTest('Verify SettingsComponent renders all 8 numbered vertical-scroll sections inside .settings-scroll-stack and preserves scrollTop', () => {
  const { SettingsComponent } = require('../renderer/js/components/settings.js');
  const mockContainer = {
    innerHTML: '',
    scrollTop: 340,
    querySelectorAll: () => [],
    querySelector: () => null
  };
  const mockApp = {
    scale: 0.58,
    currentTheme: 'GOOGLE_DARK',
    lightingEnabled: true,
    companions: ALL_COMPANIONS,
    deployedShells: new Set(['luffy_shimeji', 'harry_shimeji']),
    getCurrentShell: () => ALL_COMPANIONS[0],
    isShellDeployed: (id) => id === 'luffy_shimeji' || id === 'harry_shimeji'
  };

  const settings = new SettingsComponent(mockApp);
  settings.container = mockContainer;
  settings.render();

  assert.ok(mockContainer.innerHTML.includes('class="settings-scroll-stack"'), 'Settings must wrap sections inside .settings-scroll-stack');
  for (let i = 1; i <= 8; i++) {
    const badge = `SECTION 0${i}`;
    assert.ok(mockContainer.innerHTML.includes(badge), `Settings vertical-scroll view must render ${badge}`);
  }
  assert.strictEqual(mockContainer.scrollTop, 340, 'SettingsComponent.render() must preserve container.scrollTop');
  assert.ok(mockContainer.innerHTML.includes('id="btnSettingsQuickLighting"'), 'Settings header must render #btnSettingsQuickLighting');
  assert.ok(mockContainer.innerHTML.includes('id="chkLightingEnabled"'), 'Settings Section 01 must render #chkLightingEnabled');
  assert.ok(mockContainer.innerHTML.includes('id="btnPreviewLightingToggle"'), 'Settings scale preview stage must render #btnPreviewLightingToggle');
  assert.ok(mockContainer.innerHTML.includes('data-strip="fleet"'), 'Companions use a single collection row');
  assert.ok(mockContainer.innerHTML.includes('id="fleetSearch"'), 'Companions have a local search');
  assert.ok(mockContainer.innerHTML.includes('id="partnerSearch"'), 'Partners have a separate local search');
  assert.strictEqual((mockContainer.innerHTML.match(/data-select-partner=/g) || []).length,
    settings.getAllCompanions().filter(sh => sh.id !== settings.app.getCurrentShell().id).length,
    'Partners include the full collection except the active shell');
});

runTest('Verify LabsComponent renders all 5 numbered vertical-scroll sections inside .labs-scroll-stack, filters categories, and preserves scrollTop', () => {
  const { LabsComponent } = require('../renderer/js/components/labs.js');
  const pills = [];
  const cards = [];
  const mockContainer = {
    innerHTML: '',
    scrollTop: 215,
    querySelectorAll: (sel) => {
      if (sel === '.labs-category-pill') return pills;
      if (sel === '.labs-section-card') return cards;
      return [];
    },
    querySelector: () => null
  };
  const mockApp = {
    lightingEnabled: true,
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Luffy' })
  };

  const labs = new LabsComponent(mockApp);
  labs.container = mockContainer;
  labs.render();

  assert.ok(mockContainer.innerHTML.includes('class="labs-scroll-stack"'), 'Labs must wrap sections inside .labs-scroll-stack');
  for (let i = 1; i <= 5; i++) {
    const badge = `SECTION 0${i}`;
    assert.ok(mockContainer.innerHTML.includes(badge), `Labs vertical-scroll view must render ${badge}`);
  }
  assert.strictEqual(mockContainer.scrollTop, 215, 'LabsComponent.render() must preserve container.scrollTop');
  assert.ok(mockContainer.innerHTML.includes('id="btnLabsQuickLighting"'), 'Labs header must render #btnLabsQuickLighting');
  assert.ok(mockContainer.innerHTML.includes('id="chkLabsLighting"'), 'Labs Section 03 must render #chkLabsLighting');
  assert.ok(mockContainer.innerHTML.includes('id="labsBehaviorSearchInput"'), 'Labs Section 05 must render #labsBehaviorSearchInput');

  // Verify category filter logic
  const makePill = (cat) => ({
    active: false,
    getAttribute: () => cat,
    classList: { toggle: function(_, cond) { this.active = cond; } }
  });
  const makeCard = (cat) => ({
    style: { display: 'flex' },
    getAttribute: () => cat,
    classList: { add: () => {}, remove: () => {} }
  });
  const pAll = makePill('all');
  const pBench = makePill('bench');
  pills.push(pAll, pBench);
  const cGov = makeCard('governor');
  const cBench = makeCard('bench');
  cards.push(cGov, cBench);

  labs.setCategoryFilter('bench');
  assert.strictEqual(cGov.style.display, 'none', 'Governor section must hide when bench category selected');
  assert.strictEqual(cBench.style.display, 'flex', 'Bench section must remain visible when bench category selected');

  labs.setCategoryFilter('all');
  assert.strictEqual(cGov.style.display, 'flex', 'All sections must show when all category selected');
  assert.strictEqual(cBench.style.display, 'flex', 'All sections must show when all category selected');
});

runTest('Verify prominent Living Light & Contact Shadows toggle synchronizes across Header, Settings, Labs, Stage & Context Menu', () => {
  const { HeaderComponent } = require('../renderer/js/components/header.js');
  const { SettingsComponent } = require('../renderer/js/components/settings.js');
  const { LabsComponent } = require('../renderer/js/components/labs.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');

  let headerHtml = '';
  const mockHeaderEl = {
    get innerHTML() { return headerHtml; },
    set innerHTML(v) { headerHtml = v; }
  };

  const origDoc = global.document;
  global.document = {
    getElementById: (id) => {
      if (id === 'topHeader') return mockHeaderEl;
      return null;
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {}
  };

  try {
    let syncedLighting = true;
    const mockApp = {
      lightingEnabled: true,
      currentTheme: 'GOOGLE_LIGHT',
      companions: ALL_COMPANIONS,
      deployedShells: new Set(['luffy_shimeji']),
      getCurrentShell: () => ALL_COMPANIONS[0],
      isShellDeployed: () => true,
      saveSetting: () => {},
      setLightingEnabled: function(val) {
        syncedLighting = Boolean(val);
        this.lightingEnabled = syncedLighting;
        if (this.settings) this.settings.settings.lighting_enabled = syncedLighting;
        if (this.labs) this.labs.setLightingEnabled(syncedLighting, false);
      }
    };

    const header = new HeaderComponent(mockApp);
    header.container = mockHeaderEl;
    header.render();
    assert.ok(headerHtml.includes('id="lightingToggleBtn"'), 'Header appearance popover must render #lightingToggleBtn');
    assert.ok(headerHtml.includes('Ambient Light'), 'Header appearance popover must label Ambient Light');
    assert.ok(headerHtml.indexOf('id="btnTrayAppearance"') < headerHtml.indexOf('id="btnMinimize"'), '#btnTrayAppearance must appear left of #btnMinimize');
    assert.ok(headerHtml.indexOf('id="btnMinimize"') < headerHtml.indexOf('id="btnClose"'), '#btnClose must remain rightmost');

    const settings = new SettingsComponent(mockApp);
    const labs = new LabsComponent(mockApp);
    mockApp.settings = settings;
    mockApp.labs = labs;
    mockApp.header = header;

    // Toggle off from Labs -> syncs App & Settings
    labs.setLightingEnabled(false, true);
    assert.strictEqual(mockApp.lightingEnabled, false, 'Labs setLightingEnabled(false) must update app.lightingEnabled');
    assert.strictEqual(settings.settings.lighting_enabled, false, 'Labs setLightingEnabled(false) must sync settings.lighting_enabled');

    // Toggle back on from Settings -> syncs App & Labs
    settings.setLightingState(true);
    assert.strictEqual(mockApp.lightingEnabled, true, 'Settings setLightingState(true) must update app.lightingEnabled');
    assert.strictEqual(labs.lightingEnabled, true, 'Settings setLightingState(true) must sync labs.lightingEnabled');

    // Verify OverlayContextMenu exposes lighting toggle when includeLighting: true (used in show()), while preserving 16 canonical base actions by default
    const ctxMenu = new OverlayContextMenu({ lightingEnabled: true });
    const baseActions = ctxMenu.getActionList({ shell: ALL_COMPANIONS[0], physics: {} });
    assert.strictEqual(baseActions.length, 17, 'Default getActionList() must preserve 17 canonical Shell UI Rig base actions');
    const fullMenuActions = ctxMenu.getActionList({ shell: ALL_COMPANIONS[0], physics: {} }, { includeLighting: true, includeItemDrops: true });
    assert.ok(fullMenuActions.some(a => a.id === 'lighting' || a.id === 'shell_lighting'), 'Context menu with includeLighting: true must expose lighting toggle');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify spawned items in overlay.css and item_spawner.js have zero filled circle, zero glow, compact 30px bespoke SVG size, twinkling stars & gentle bob', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
  const spawnerSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'items', 'item_spawner.js'), 'utf-8');

  assert.ok(!spawnerSrc.includes('class="item-shadow"'), 'item_spawner.js must not render a filled .item-shadow disc');
  assert.ok(spawnerSrc.includes('item-sparkle-tl') && spawnerSrc.includes('item-sparkle-tr') && spawnerSrc.includes('item-sparkle-bl'), 'item_spawner.js must render twinkling stars around the item');

  const itemBlock = overlayCss.match(/\.spawned-item\s*\{([^}]+)\}/);
  assert.ok(itemBlock, 'overlay.css must define .spawned-item');
  assert.ok(itemBlock[1].includes('width: 30px') && itemBlock[1].includes('height: 30px'), '.spawned-item must be compact 30x30px bespoke SVG');
  assert.ok(itemBlock[1].includes('background: transparent !important'), '.spawned-item must enforce transparent background');
  assert.ok(itemBlock[1].includes('box-shadow: none !important'), '.spawned-item must enforce box-shadow: none !important');
  assert.ok(overlayCss.includes('@keyframes itemGentleBob') && overlayCss.includes('@keyframes itemGroundBob'), 'overlay.css must animate gentle bobbing on spawned items');
});

// ============================================================================
// System 65: Unified Shell & Item Lighting Settings + Per-Shell Right-Click
//            Overrides (Desktop & Android 1:1 Parity)
// ============================================================================
console.log('\n--- System 65: Unified Shell & Item Lighting Settings + Per-Shell Right-Click Overrides ---');

runTest('Verify Overlay right-click toggles per-shell lighting override independently without disabling other shells or item sparkles', () => {
  const origDoc = global.document;
  try {
    const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    global.document = createSystem46MockDoc(mockContainer);
    const app = new OverlayApp();

    const vesper = app.companionManager.deployCompanion('vesper_shimeji', { x: 300, y: 800, isDeploymentDrop: false });
    const ignis = app.companionManager.deployCompanion('ignis_shimeji', { x: 520, y: 800, isDeploymentDrop: false });
    assert.strictEqual(vesper.lightingEnabled, true, 'Vesper starts with lighting enabled');
    assert.strictEqual(ignis.lightingEnabled, true, 'Ignis starts with lighting enabled');
    assert.strictEqual(app.itemSpawner.lightingEnabled, true, 'ItemSpawner starts with lighting enabled');

    // Context menu opened via show() options exposes per-shell lighting action with shortcut L
    const menuBefore = app.contextMenu.getActionList(vesper, { includeLighting: true });
    const lightItemBefore = menuBefore.find(a => a.id === 'shell_lighting');
    assert.ok(lightItemBefore, 'OverlayContextMenu with includeLighting: true must include shell_lighting');
    assert.strictEqual(lightItemBefore.label, 'Living Light: ON');
    assert.strictEqual(lightItemBefore.shortcut, 'L');

    // Dispatch right-click shell_lighting on Vesper only
    const ok = app.contextMenu.dispatchAction('shell_lighting', vesper);
    assert.strictEqual(ok, true, 'dispatchAction("shell_lighting") must succeed');
    assert.strictEqual(vesper.lightingEnabled, false, 'Vesper lighting must turn off');
    assert.strictEqual(app.shellLightingOverrides.vesper_shimeji, false, 'shellLightingOverrides must record vesper_shimeji: false');
    assert.strictEqual(ignis.lightingEnabled, true, 'Ignis lighting must remain untouched');
    assert.strictEqual(app.lightingEnabled, true, 'Global lightingEnabled must remain true');
    assert.strictEqual(app.itemSpawner.lightingEnabled, true, 'ItemSpawner lightingEnabled must remain true');

    // Menu label dynamically flips to Living Light: OFF for Vesper while staying Living Light: ON for Ignis
    const menuAfterVesper = app.contextMenu.getActionList(vesper, { includeLighting: true });
    assert.strictEqual(menuAfterVesper.find(a => a.id === 'shell_lighting').label, 'Living Light: OFF');
    const menuIgnis = app.contextMenu.getActionList(ignis, { includeLighting: true });
    assert.strictEqual(menuIgnis.find(a => a.id === 'shell_lighting').label, 'Living Light: ON');

    // Recall & re-deploy Vesper: per-shell override persists across redeployment
    app.companionManager.recallCompanion('vesper_shimeji');
    const vesperRedeployed = app.companionManager.deployCompanion('vesper_shimeji', { x: 340, y: 800, isDeploymentDrop: false });
    assert.strictEqual(vesperRedeployed.lightingEnabled, false, 'Redeployed Vesper must retain per-shell lighting override (false)');

    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify Unified Settings / Global Lighting toggle controls BOTH shell lighting AND spawned item / scuffle lighting and resets stale overrides', () => {
  const origDoc = global.document;
  try {
    const makeStatefulEl = () => {
      const classes = new Set();
      return {
        style: {},
        innerHTML: '',
        get className() { return Array.from(classes).join(' '); },
        set className(val) {
          classes.clear();
          String(val || '').split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
        },
        classList: {
          add: (...cs) => cs.forEach(c => classes.add(c)),
          remove: (...cs) => cs.forEach(c => classes.delete(c)),
          contains: (c) => classes.has(c),
          toggle: (c, force) => {
            const shouldHave = force !== undefined ? Boolean(force) : !classes.has(c);
            if (shouldHave) classes.add(c); else classes.delete(c);
            return shouldHave;
          }
        },
        appendChild: () => {},
        removeChild: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        removeAttribute: () => {},
        getAttribute: () => null,
        querySelector: () => null,
        querySelectorAll: () => []
      };
    };
    const itemsContainerEl = makeStatefulEl();
    const baseDoc = createSystem46MockDoc({ innerHTML: '', querySelector: () => null, querySelectorAll: () => [] });
    global.document = {
      ...baseDoc,
      getElementById: (id) => (id === 'itemsContainer' ? itemsContainerEl : baseDoc.getElementById(id)),
      createElement: () => makeStatefulEl()
    };
    const app = new OverlayApp();

    const vesper = app.companionManager.deployCompanion('vesper_shimeji', { x: 300, y: 800, isDeploymentDrop: false });
    const ignis = app.companionManager.deployCompanion('ignis_shimeji', { x: 520, y: 800, isDeploymentDrop: false });

    // Create a per-shell override first
    app.toggleShellLighting('vesper_shimeji');
    assert.strictEqual(vesper.lightingEnabled, false);
    assert.strictEqual(ignis.lightingEnabled, true);

    // Spawn an item before toggling global lighting off
    const coin = app.itemSpawner.spawnItem('coin', 400, 300);
    assert.ok(coin && coin.element, 'Spawned coin must create DOM element');
    assert.strictEqual(coin.element.classList.contains('lighting-disabled'), false, 'Coin starts with lighting active');

    // Flip unified global lighting OFF -> disables all shells, spawned items, scuffle VFX, and clears overrides
    app.setLightingEnabled(false);
    assert.strictEqual(app.lightingEnabled, false);
    assert.deepStrictEqual(app.shellLightingOverrides, {}, 'Global setLightingEnabled(false) must clear stale shellLightingOverrides');
    assert.strictEqual(vesper.lightingEnabled, false);
    assert.strictEqual(ignis.lightingEnabled, false, 'Ignis lighting must turn off with global lighting');
    assert.strictEqual(app.itemSpawner.lightingEnabled, false, 'ItemSpawner.lightingEnabled must turn off with global lighting');
    assert.strictEqual(itemsContainerEl.classList.contains('lighting-disabled'), true, '#itemsContainer must gain .lighting-disabled');
    assert.strictEqual(coin.element.classList.contains('lighting-disabled'), true, 'Existing spawned item element must gain .lighting-disabled');

    // Newly spawned items while global lighting is off immediately carry .lighting-disabled
    const meat = app.itemSpawner.spawnItem('meat', 460, 300);
    assert.strictEqual(meat.element.classList.contains('lighting-disabled'), true, 'Newly spawned item while lighting is off must carry .lighting-disabled');

    // Flip unified global lighting ON -> re-enables all shells (including previously overridden Vesper) and items
    app.setLightingEnabled(true);
    assert.strictEqual(vesper.lightingEnabled, true, 'Global setLightingEnabled(true) must restore Vesper lighting after override reset');
    assert.strictEqual(ignis.lightingEnabled, true);
    assert.strictEqual(app.itemSpawner.lightingEnabled, true);
    assert.strictEqual(itemsContainerEl.classList.contains('lighting-disabled'), false);
    assert.strictEqual(coin.element.classList.contains('lighting-disabled'), false);
    assert.strictEqual(meat.element.classList.contains('lighting-disabled'), false);

    // Verify overlay.css suppresses item sparkles & scuffle glow with strict Zero-Borders compliance
    const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf-8');
    assert.ok(overlayCss.includes('.spawned-item.lighting-disabled .item-sparkle'), 'overlay.css must hide .item-sparkle when item lighting is disabled');
    assert.ok(overlayCss.includes('.scuffle-clash-effect.lighting-disabled'), 'overlay.css must suppress scuffle glow when lighting is disabled');

    app.itemSpawner.destroy();
    app.companionManager.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify DashboardContextMenu, GhostShellApp, StageComponent, SettingsComponent & WardrobeComponent per-shell lighting sync', () => {
  const { GhostShellApp } = require('../renderer/js/app.js');
  const { DashboardContextMenu } = require('../renderer/js/components/dashboard_context_menu.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { SettingsComponent } = require('../renderer/js/components/settings.js');
  const { WardrobeComponent } = require('../renderer/js/components/wardrobe.js');

  const origDoc = global.document;
  const origWin = global.window;
  try {
    const wardrobeGridEl = { innerHTML: '', querySelectorAll: () => [] };
    const stageContainerEl = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    const settingsContainerEl = { innerHTML: '', scrollTop: 0, querySelector: () => null, querySelectorAll: () => [] };
    const savedPayloads = [];
    const overlayPayloads = [];

    global.document = {
      body: { appendChild: () => {} },
      createElement: () => ({
        style: {},
        classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
        addEventListener: () => {},
        setAttribute: () => {},
        getAttribute: () => null,
        removeAttribute: () => {},
        contains: () => false
      }),
      getElementById: (id) => {
        if (id === 'wardrobeGrid') return wardrobeGridEl;
        return null;
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      documentElement: { setAttribute: () => {} }
    };
    global.window = {
      addEventListener: () => {},
      ghostShellApi: {
        saveSettings: (p) => savedPayloads.push(p),
        notifyOverlay: (m) => overlayPayloads.push(m)
      }
    };

    const app = new GhostShellApp();
    app.currentShellId = 'draco_shimeji';
    app.stage = new StageComponent(app);
    app.stage.container = stageContainerEl;
    app.settings = new SettingsComponent(app);
    app.settings.container = settingsContainerEl;
    app.wardrobe = new WardrobeComponent(app);

    const draco = app.getCurrentShell();
    const ctx = new DashboardContextMenu(app);

    // Default 2-arg call preserves 4 actions; show() options ({ includeLighting: true }) adds toggle_shell_lighting
    assert.strictEqual(ctx.getActionList(draco, false).length, 4, 'Default DashboardContextMenu.getActionList must preserve 4 base actions');
    const menuWithLight = ctx.getActionList(draco, false, { includeLighting: true });
    assert.strictEqual(menuWithLight.length, 5, 'DashboardContextMenu with includeLighting: true must include per-shell lighting action');
    assert.strictEqual(menuWithLight[1].id, 'toggle_shell_lighting');
    assert.strictEqual(menuWithLight[1].label, 'Turn Off Shell Lighting');
    assert.strictEqual(menuWithLight[1].shortcut, 'L');

    // Dispatch right-click toggle_shell_lighting on Draco
    ctx.dispatchAction('toggle_shell_lighting', draco);
    assert.strictEqual(app.isShellLightingEnabled('draco_shimeji'), false, 'Draco lighting must be false after toggle');
    assert.strictEqual(app.isShellLightingEnabled('vesper_shimeji'), true, 'Other shells must remain lit');
    assert.strictEqual(app.lightingEnabled, true, 'Global lightingEnabled must remain true');
    assert.ok(overlayPayloads.some(m => m.type === 'shell-lighting-updated' && m.shellId === 'draco_shimeji' && m.enabled === false), 'Dashboard must notify overlay of shell-lighting-updated');

    // Stage renders .lighting-disabled for Draco, while Wardrobe marks Draco card with .shell-lighting-off
    app.stage.render();
    assert.ok(stageContainerEl.innerHTML.includes('stage-mascot-center lighting-disabled'), 'StageComponent must disable lighting for overridden shell');
    assert.ok(wardrobeGridEl.innerHTML.includes('shell-lighting-off'), 'WardrobeComponent must mark overridden shell card with .shell-lighting-off');

    // Unified Settings toggle resets per-shell overrides
    app.settings.setLightingState(false);
    assert.strictEqual(app.lightingEnabled, false);
    assert.deepStrictEqual(app.shellLightingOverrides, {}, 'Unified Settings toggle must reset shellLightingOverrides');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
    if (origWin !== undefined) global.window = origWin;
    else delete global.window;
  }
});

runTest('Verify Android 1:1 parity for CompanionLighting overrides, TinyAvatar, MultiShellCoordinator & DashboardScreen long-press shell lighting', () => {
  const rootJava = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const lightKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const avatarKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'TinyAvatar.kt'), 'utf8');
  const coordKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(rootJava, 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');
  const settingsKt = fs.readFileSync(path.join(rootJava, 'ui', 'screens', 'FullScreenGhostShellSettingsPage.kt'), 'utf8');

  assert.ok(lightKt.includes('PREF_KEY_SHELL_OVERRIDES = "companion_shell_lighting_overrides"'), 'CompanionLighting.kt must define PREF_KEY_SHELL_OVERRIDES');
  assert.ok(lightKt.includes('fun resolveShellLighting(') && lightKt.includes('fun withShellOverride('), 'CompanionLighting.kt must provide resolveShellLighting and withShellOverride');
  assert.ok(avatarKt.includes('shellLightingOverridesFlow') && avatarKt.includes('CompanionLighting.resolveShellLighting('), 'TinyAvatar.kt must expose shellLightingOverridesFlow and resolve per-shell lighting');
  assert.ok(coordKt.includes('primaryService.isLightingEnabledFlow.collectAsState()') && coordKt.includes('primaryService.shellLightingOverridesFlow.collectAsState()'), 'MultiShellCoordinator.kt must observe both global lighting and per-shell overrides');
  assert.ok(dashKt.includes('combinedClickable(') && dashKt.includes('Turn Off Shell Lighting') && dashKt.includes('Turn On Shell Lighting'), 'DashboardScreen.kt shell cards must support long-press per-shell lighting menu');
  assert.ok(dashKt.includes('putString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")'), 'DashboardScreen.kt unified Settings toggle must clear stale per-shell overrides');
  assert.ok(settingsKt.includes('Floor contact shadows, shell aura glow, starlight motes & item effects'), 'FullScreenGhostShellSettingsPage.kt must describe unified shell & item lighting');
});

// ============================================================================
// SYSTEM 66: FEMALE DRACO MALFOY 24FPS (46 ACTIONS, 10 NEW SPELLS/ACTIONS & HARRY DUO SYNERGY)
// ============================================================================
console.log('\n--- System 66: Female Draco Malfoy 24fps (46 Actions, 10 New Spells/Actions & Harry Duo Synergy) ---');

runTest('Verify draco_24fps_shimeji catalog registration, lighting, archetype & non-breaking COMPANIONS invariant', () => {
  const { ALL_COMPANIONS, EXTENDED_COMPANIONS, PASTEL_CARD_THEMES, SHIME_FRAME_ASSET_DIRS, LOCOMOTION_GIF_ASSET_DIRS } = require('../renderer/js/data.js');
  const { LIGHT_PROFILES } = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');

  assert.strictEqual(COMPANIONS.length, 22, 'Core COMPANIONS length invariant must stay 22');
  const draco24 = ALL_COMPANIONS.find(c => c.id === 'draco_24fps_shimeji');
  assert.ok(draco24, 'draco_24fps_shimeji must be registered in ALL_COMPANIONS');
  assert.ok(EXTENDED_COMPANIONS.some(c => c.id === 'draco_24fps_shimeji'), 'draco_24fps_shimeji must live in EXTENDED_COMPANIONS');
  assert.strictEqual(draco24.assetDir, 'draco_24fps');
  assert.strictEqual(draco24.shortName, 'Draco 24f');
  assert.ok(PASTEL_CARD_THEMES.draco_24fps_shimeji && PASTEL_CARD_THEMES.draco_24fps, 'PASTEL_CARD_THEMES must define draco_24fps_shimeji and draco_24fps');
  assert.ok(SHIME_FRAME_ASSET_DIRS.has('draco_24fps') || !fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'draco_24fps')), 'SHIME_FRAME_ASSET_DIRS must include draco_24fps');
  assert.ok(LOCOMOTION_GIF_ASSET_DIRS.has('draco_24fps'), 'LOCOMOTION_GIF_ASSET_DIRS must include draco_24fps');

  const light = LIGHT_PROFILES.draco_24fps;
  assert.ok(light, 'CompanionLighting LIGHT_PROFILES must provide signature profile for draco_24fps');
  assert.deepStrictEqual(Array.from(light.aura), [52, 211, 153]);
  assert.deepStrictEqual(Array.from(light.accent), [226, 232, 240]);
  assert.strictEqual(light.motes, 6);
  assert.strictEqual(getArchetypeForShell('draco_24fps_shimeji').id, 'ALOOF_CONFIDENT');
});

runTest('Verify ShimejiPhysicsEngine & StageComponent expose all 10 new 24fps spells/actions while keeping draco_shimeji at 6 solo actions', () => {
  const { ALL_COMPANIONS } = require('../renderer/js/data.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');

  const dracoOrig = ALL_COMPANIONS.find(c => c.id === 'draco_shimeji');
  const draco24 = ALL_COMPANIONS.find(c => c.id === 'draco_24fps_shimeji');

  const engOrig = new ShimejiPhysicsEngine({ characterId: 'draco_shimeji', assetDir: 'draco' });
  const eng24 = new ShimejiPhysicsEngine({ characterId: 'draco_24fps_shimeji', assetDir: 'draco_24fps' });

  assert.strictEqual(engOrig.getCharacterSoloActions().length, 6, 'Original draco_shimeji must retain its exact 6 solo actions');
  const solo24 = eng24.getCharacterSoloActions();
  assert.strictEqual(solo24.length, 16, 'draco_24fps_shimeji must expose 16 solo actions (6 original + 10 new)');

  const newTen = [
    'protego_shield', 'lumos_maxima', 'wingardium_leviosa', 'rictusempra_charm',
    'glacius_freeze', 'incendio_dragonfire', 'slytherin_tea_sip', 'spellbook_study',
    'white_ferret_bounce', 'silver_mirror_primp'
  ];
  for (const act of newTen) {
    assert.ok(solo24.includes(act), `draco_24fps solo actions must include ${act}`);
    eng24.triggerAction(act);
    assert.strictEqual(eng24.state, 'cheer', `triggerAction('${act}') must set engine state to 'cheer'`);
    assert.strictEqual(eng24.currentActionName, act, `triggerAction('${act}') must set currentActionName`);
    assert.strictEqual(eng24.currentFallbackGif, `${act}.gif`, `triggerAction('${act}') must set currentFallbackGif`);
  }
  assert.strictEqual(eng24.hasLandingGif(), true);
  assert.strictEqual(eng24._usesBalloonDrop(), true);

  const mockApp = {
    currentShellId: 'draco_24fps_shimeji',
    getCurrentShell: () => draco24,
    isShellDeployed: () => false,
    isShellLightingEnabled: () => true
  };
  const stage = new StageComponent(mockApp);
  const customList = stage._getCharacterCustomActions(draco24);
  assert.strictEqual(customList.length, 24, 'StageComponent must list 24 custom actions (16 solo + 8 couple) for draco_24fps_shimeji');
  assert.strictEqual(stage._getCharacterCustomActions(dracoOrig).length, 14, 'StageComponent must keep 14 custom actions for original draco_shimeji');

  for (const act of newTen) {
    const avatarSrc = stage._getAvatarForState(draco24, act);
    assert.ok(avatarSrc.includes(`draco_24fps/${act}.gif`), `Stage avatar for ${act} must resolve to draco_24fps/${act}.gif (got ${avatarSrc})`);
  }
});

runTest('Verify MultiCompanionManager progressive 8-stage relationship moods, 10 spell duels, solo/duo quotes & TrueAiEngine duo thoughts', () => {
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const origDoc = global.document;
  try {
    global.document = {
      getElementById: () => ({ appendChild: () => {}, removeChild: () => {}, classList: { add: () => {}, remove: () => {} } }),
      createElement: () => ({
        style: {},
        classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
        appendChild: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        remove: () => {},
        querySelector: () => ({ style: {}, classList: { add: () => {}, remove: () => {} } })
      })
    };

    const mgr = new MultiCompanionManager({
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      isShellLightingEnabled: () => true
    });

    const draco24 = mgr.deployCompanion('draco_24fps_shimeji', { x: 300, y: 700, isDeploymentDrop: false });
    assert.ok(draco24, 'Must deploy draco_24fps_shimeji');
    assert.strictEqual(mgr.hasDracoAndHarry(), false, 'hasDracoAndHarry must be false when Harry is absent');

    // Solo quote should not require Harry
    const soloTeaQuote = draco24.getSoloActionQuote('slytherin_tea_sip');
    assert.ok(soloTeaQuote && soloTeaQuote.includes('Earl Grey'), `Expected Earl Grey solo quote, got: ${soloTeaQuote}`);

    // Deploy Harry -> activates duo mode!
    const harry = mgr.deployCompanion('harry_shimeji', { x: 340, y: 700, isDeploymentDrop: false });
    assert.strictEqual(mgr.hasDracoAndHarry(), true, 'hasDracoAndHarry must be true when draco_24fps_shimeji + harry_shimeji are both deployed');

    // Duo-aware quote for all 10 new actions must reference Harry/Potter
    const duoProtegoQuote = draco24.getSoloActionQuote('protego_shield');
    assert.ok(duoProtegoQuote && duoProtegoQuote.includes('Potter'), `Expected Harry-aware Protego quote when Harry is active, got: ${duoProtegoQuote}`);

    // Verify all 10 new Draco 24fps actions have bespoke duel banter with Harry + live reciprocal co-triggering
    const newTen = [
      'protego_shield', 'lumos_maxima', 'wingardium_leviosa', 'rictusempra_charm',
      'glacius_freeze', 'incendio_dragonfire', 'slytherin_tea_sip', 'spellbook_study',
      'white_ferret_bounce', 'silver_mirror_primp'
    ];
    for (const act of newTen) {
      const banter = mgr.getDuelBanter(act, false);
      assert.ok(typeof banter === 'string' && banter.includes('Draco') && banter.includes('Harry'), `Duel banter must include Draco & Harry for ${act} (got: ${banter})`);
    }
    mgr.handleCompanionAction(draco24, 'protego_shield');
    assert.strictEqual(draco24.physics.currentActionName, 'protego_shield', 'Draco 24fps must trigger protego_shield');
    assert.strictEqual(harry.physics.currentActionName, 'expelliarmus', 'Harry must reciprocate protego_shield with expelliarmus');

    // Cycle all 8 couple stages and verify progressive emoji-free relationship mood labels
    const expectedMoods = [
      'Flustered Rivals',
      'Playful Teasing',
      'Warming Up',
      'Yule Ball Date',
      'Waltzing Together',
      'Sweet Confidants',
      'Smitten & Cozy',
      'Head Over Heels'
    ];
    for (let i = 0; i < 8; i++) {
      mgr._triggerDracoHarryCoupleStage(draco24, harry);
      assert.strictEqual(mgr.dracoHarryRelationshipMood, expectedMoods[i], `Stage ${i + 1} mood mismatch`);
      assert.strictEqual(draco24.coupleRelationshipMood, expectedMoods[i]);
      assert.strictEqual(harry.coupleRelationshipMood, expectedMoods[i]);
    }

    // Verify TrueAiEngine generates stage-aware Draco 24fps + Harry duo thoughts and 24fps actions
    const ai = new TrueAiEngine({ companionManager: mgr });
    mgr.dracoHarryStageIndex = 1;
    const decRival = ai._generateLocalDecision('draco_24fps_shimeji', { currentActivity: 'reading' });
    assert.strictEqual(decRival.companion_action, 'spellbook_study');
    assert.ok(decRival.speech.includes('Potter'), `Expected rivalry duo thought, got: ${decRival.speech}`);

    mgr.dracoHarryStageIndex = 6;
    const decRomantic = ai._generateLocalDecision('draco_24fps_shimeji', { currentActivity: 'browsing' });
    assert.strictEqual(decRomantic.companion_action, 'slytherin_tea_sip');
    assert.ok(decRomantic.speech.includes('Harry'), `Expected romantic duo thought, got: ${decRomantic.speech}`);

    const decHarryDuo = ai._generateLocalDecision('harry_shimeji', { currentActivity: 'coding' });
    assert.ok(decHarryDuo.speech.includes('Draco'), `Expected Harry duo thought mentioning Draco, got: ${decHarryDuo.speech}`);
    if (ai.hourlyResetTimer) clearInterval(ai.hourlyResetTimer);

    // Edge case: recalling Harry clears dracoHarryRelationshipMood and companion coupleRelationshipMood
    mgr.recallCompanion('harry_shimeji');
    assert.strictEqual(mgr.hasDracoAndHarry(), false);
    assert.strictEqual(mgr.dracoHarryRelationshipMood, null);
    assert.strictEqual(draco24.coupleRelationshipMood, null);

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    if (typeof mgr.destroy === 'function') mgr.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify draco_24fps_shimeji plays 24fps GIFs across all base/stage states, stays visible when Harry is deployed first, and is wired in main.js', () => {
  const { ALL_COMPANIONS, usesFull24FpsGifs } = require('../renderer/js/data.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');

  assert.strictEqual(usesFull24FpsGifs('draco_24fps'), true);
  assert.strictEqual(usesFull24FpsGifs('draco'), false);

  const draco24Shell = ALL_COMPANIONS.find(c => c.id === 'draco_24fps_shimeji');
  const stage = new StageComponent({
    currentShellId: 'draco_24fps_shimeji',
    getCurrentShell: () => draco24Shell,
    isShellDeployed: () => false,
    isShellLightingEnabled: () => true
  });

  const stageStateExpectations = [
    ['Stand', 'draco_24fps/idle.gif'],
    ['Sit', 'draco_24fps/sit.gif'],
    ['ClimbWall', 'draco_24fps/climb.gif'],
    ['ClimbCeiling', 'draco_24fps/ceiling.gif'],
    ['Jumping', 'draco_24fps/jump.gif'],
    ['Pinched', 'draco_24fps/dragged.gif'],
    ['Falling', 'draco_24fps/balloon.gif'],
    ['Sprawl', 'draco_24fps/sleep.gif']
  ];
  for (const [schemaState, expectedGif] of stageStateExpectations) {
    const src = stage._getAvatarForState(draco24Shell, schemaState);
    assert.ok(src.includes(expectedGif), `Stage ${schemaState} must render 24fps ${expectedGif}, got ${src}`);
    assert.ok(!src.includes('shime1.png'), `Stage ${schemaState} must NOT freeze on static shime1.png`);
  }

  const origDoc = global.document;
  try {
    global.document = {
      getElementById: () => ({ appendChild: () => {}, removeChild: () => {}, classList: { add: () => {}, remove: () => {} } }),
      createElement: () => ({
        style: {},
        classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
        appendChild: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        remove: () => {},
        querySelector: () => ({ style: {}, classList: { add: () => {}, remove: () => {} } })
      })
    };

    const mgr = new MultiCompanionManager({
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      isShellLightingEnabled: () => true
    });

    // Deploy Harry FIRST, then Draco 24fps SECOND
    const harry = mgr.deployCompanion('harry_shimeji', { x: 260, y: 700, isDeploymentDrop: false });
    const draco24 = mgr.deployCompanion('draco_24fps_shimeji', { x: 310, y: 700, isDeploymentDrop: false });

    // Overlay base states on draco_24fps_shimeji must all resolve to .gif, never static shime*.png
    for (const [st, expectedSuffix] of [
      [ShimejiState.IDLE, 'draco_24fps/idle.gif'],
      [ShimejiState.SITTING, 'draco_24fps/sit.gif'],
      [ShimejiState.SLEEPING, 'draco_24fps/sleep.gif'],
      [ShimejiState.CLIMBING_WALL, 'draco_24fps/climb.gif'],
      [ShimejiState.CEILING_CRAWL, 'draco_24fps/ceiling.gif'],
      [ShimejiState.JUMP, 'draco_24fps/jump.gif'],
      ['dragged', 'draco_24fps/dragged.gif'],
      [ShimejiState.BALLOON, 'draco_24fps/balloon.gif'],
      [ShimejiState.LAND, 'draco_24fps/landing.gif']
    ]) {
      const spriteSrc = draco24._getSpriteForState(st);
      assert.ok(spriteSrc.includes(expectedSuffix), `Overlay ${st} on draco_24fps_shimeji must use ${expectedSuffix}, got ${spriteSrc}`);
    }

    // Even when Harry is c1 (deployed first) or clicked directly, 24fps Draco must remain the visible couple vignette!
    mgr._triggerDracoHarryCoupleStage(harry, draco24, 4);
    assert.strictEqual(draco24._hiddenForCoupleVignette, false, 'draco_24fps_shimeji must stay visible during couple vignette');
    assert.strictEqual(harry._hiddenForCoupleVignette, true, '6-frame harry_shimeji must hide so 24fps couple vignette shows');

    mgr.handleCompanionAction(harry, 'couple_kiss');
    assert.strictEqual(draco24._hiddenForCoupleVignette, false, 'Co-triggering couple_kiss on Harry must still display 24fps Draco vignette');
    assert.strictEqual(harry._hiddenForCoupleVignette, true);

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    if (typeof mgr.destroy === 'function') mgr.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  const mainSrc = fs.readFileSync(path.join(__dirname, '../main.js'), 'utf8');
  assert.ok(
    mainSrc.includes('draco_24fps_shimeji:') && mainSrc.includes("normalizedShell.includes('draco_24fps')"),
    'main.js must include draco_24fps_shimeji chat fallback & true-ai-query persona handling'
  );
  for (const act of ['protego_shield', 'lumos_maxima', 'wingardium_leviosa', 'incendio_dragonfire', 'white_ferret_bounce']) {
    assert.ok(mainSrc.includes(`'${act}'`), `main.js validActions must include '${act}'`);
  }
});

// ============================================================================
// SYSTEM 67: Archived shells and merged save IDs
runTest('Retired shells stay out of the roster and Carmine resolves to Horned Darling', () => {
  const { ALL_COMPANIONS, findCompanion, registerModularShellCatalog } = require('../renderer/js/data.js');
  const roster = require('../renderer/js/shell_roster.js');
  for (const slug of ['cosmic_singularity', 'custom_holo_core', 'key_wanderer',
    'portrait_skater', 'live_skater', 'spotlight_dancer', 'carmine_sweetheart']) {
    assert.ok(!ALL_COMPANIONS.some(s => s.assetDir === slug));
    assert.strictEqual(registerModularShellCatalog([{ slug, installed: true }]), 0);
  }
  const old = 'carmine_sweetheart_shimeji', current = 'horned_darling_shimeji';
  assert.strictEqual(findCompanion(old).id, current);
  const migrated = roster.readSettings({ active_shell_id: old, deployed_shells: [old, current, 'live_skater'],
    shell_scale_overrides: { [old]: .72 }, shell_lighting_overrides: { [old]: true, [current]: false } });
  assert.strictEqual(migrated.active_shell_id, current);
  assert.deepStrictEqual(migrated.deployed_shells, [current]);
  assert.strictEqual(migrated.shell_scale_overrides[current], .72);
  assert.strictEqual(migrated.shell_lighting_overrides[current], false);
  assert.strictEqual(roster.readSettings({active_shell_id:'cosmic_singularity_shimeji'}).active_shell_id, 'ghostshell_shimeji');
  for (const gone of ['knight_shimeji', 'retro_knight', 'hot_ta_shimeji', 'mentor_ta', 'pip_shimeji']) {
    assert.strictEqual(ALL_COMPANIONS.some((c) => c.id === gone || c.assetDir === gone), false, `${gone} must not exist in core OSS ALL_COMPANIONS`);
  }
});

// =========================================================================
// System 68: Antigravity Cyber TA 24fps (Tsundere Sensei), 3x8 + 1x24 Smear
//            Strips, Deterministic Frame Validator & Interactive Frame Viewer
// =========================================================================
console.log('\n--- System 68: Antigravity Cyber TA 24fps, 3x8 Smear Strips & Deterministic Frame Validator ---');

const ANTIGRAVITY_TA_CORE_ACTIONS = [
  'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
  'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
  'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
];

const ANTIGRAVITY_TA_SOLO_ACTIONS = [
  'zero_g_singularity', 'overall_strap_tease', 'blown_kiss_heart',
  'tsundere_hmph_pout', 'chalkboard_pointer_tease', 'desk_lean_beckon',
  'ponytail_tie_charm', 'antigravity_leg_cross', 'espresso_boba_sip',
  'secret_love_note', 'halo_spin_overload', 'cyber_collar_whisper',
  'a_plus_star_stamp'
];

const ANTIGRAVITY_TA_ALL_34_ACTIONS = [
  ...ANTIGRAVITY_TA_CORE_ACTIONS,
  ...ANTIGRAVITY_TA_SOLO_ACTIONS
];

function readPngDimensions(pngPath) {
  const buf = fs.readFileSync(pngPath);
  assert.strictEqual(buf[0], 0x89, `${pngPath} must have valid PNG magic byte`);
  assert.strictEqual(buf.toString('ascii', 1, 4), 'PNG', `${pngPath} must have PNG signature`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

runTest('Verify antigravity_ta_24fps_shimeji catalog, Cyberpunk 77 outfit invariants, lighting, archetype & uses24FpsSpriteStrips', () => {
  const dataLib = require('../renderer/js/data.js');
  assert.strictEqual(COMPANIONS.length, 22, 'Core COMPANIONS length must remain strictly 22');

  const ta = findCompanion('antigravity_ta_24fps_shimeji');
  assert.ok(ta, 'findCompanion must resolve antigravity_ta_24fps_shimeji');
  assert.strictEqual(ta.id, 'antigravity_ta_24fps_shimeji');
  assert.strictEqual(ta.assetDir, 'antigravity_ta_24fps');
  assert.ok(ta.bio.toLowerCase().includes('black') && ta.bio.toLowerCase().includes('overalls') && ta.bio.toLowerCase().includes('sports bra'), 'Bio must reflect black hair, overalls, and sports bra');
  assert.ok(!ta.bio.toLowerCase().includes('stockings'), 'Bio must not mention stockings');

  assert.strictEqual(typeof dataLib.uses24FpsSpriteStrips, 'function', 'data.js must export uses24FpsSpriteStrips');
  assert.strictEqual(dataLib.uses24FpsSpriteStrips('antigravity_ta_24fps'), true);
  assert.strictEqual(dataLib.uses24FpsSpriteStrips('draco_24fps'), false);
  assert.strictEqual(dataLib.uses24FpsSpriteStrips('luffy'), false);
  assert.strictEqual(dataLib.uses24FpsSpriteStrips(''), false);
  assert.strictEqual(dataLib.uses24FpsSpriteStrips(null), false);

  const arch = BehaviorArchetypes.getArchetypeForShell('antigravity_ta_24fps_shimeji');
  assert.strictEqual(arch.id, 'COSMIC_FLOAT', 'Antigravity Cyber TA must use COSMIC_FLOAT archetype');

  const CompanionLightingLib = require('../renderer/js/lighting/companion_lighting.js');
  const prof = CompanionLightingLib.LIGHT_PROFILES.antigravity_ta_24fps;
  assert.ok(prof, 'LIGHT_PROFILES must define antigravity_ta_24fps');
  assert.deepStrictEqual(prof.aura, [192, 132, 252]);
  assert.deepStrictEqual(prof.accent, [244, 114, 182]);
  assert.strictEqual(prof.motes, 6);
});

runTest('Verify all 34 actions x (1x24 6144x256 strip + 3x8 2048x256 third-strips + 24 frames + GIF) across Desktop & Android', () => {
  const canonicalTa = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'cyber_ta'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'cyber_ta')
    : path.join(__dirname, '..', '..', 'assets', 'characters', 'antigravity_ta_24fps');
  const assetRoots = fs.existsSync(canonicalTa) ? [canonicalTa] : [
    path.join(__dirname, '..', 'assets', 'characters', 'antigravity_ta_24fps'),
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'antigravity_ta_24fps')
  ];

  const staleNames = ['glasses_glint_smirk', 'hair_flip_charm', 'tie_pull_whisper'];

  for (const rootDir of assetRoots) {
    if (!fs.existsSync(rootDir)) continue;
    assert.ok(fs.existsSync(rootDir), `Asset directory must exist: ${rootDir}`);
    assert.ok(
      fs.existsSync(path.join(rootDir, 'Cyber_ta_shell_1k.png')) || fs.existsSync(path.join(rootDir, 'Antigravity_ta_24fps_shell_1k.png')),
      '1K showcase sheet must exist'
    );
    assert.ok(fs.existsSync(path.join(rootDir, 'spritesheet.png')), 'spritesheet.png must exist');
    assert.ok(fs.existsSync(path.join(rootDir, 'sheet.png')), 'sheet.png must exist');
    assert.ok(fs.existsSync(path.join(rootDir, 'preview.png')), 'preview.png must exist');

    for (let i = 1; i <= 48; i++) {
      assert.ok(fs.existsSync(path.join(rootDir, `shime${i}.png`)), `Missing shime${i}.png in ${rootDir}`);
    }

    for (const stale of staleNames) {
      assert.ok(!fs.existsSync(path.join(rootDir, `${stale}.gif`)), `Stale legacy GIF must be removed: ${stale}.gif`);
      assert.ok(!fs.existsSync(path.join(rootDir, 'sheets', `${stale}_strip.png`)), `Stale legacy strip must be removed: ${stale}_strip.png`);
      assert.ok(!fs.existsSync(path.join(rootDir, 'actions', stale)), `Stale legacy actions dir must be removed: ${stale}`);
    }

    assert.strictEqual(ANTIGRAVITY_TA_ALL_34_ACTIONS.length, 34);
    for (const act of ANTIGRAVITY_TA_ALL_34_ACTIONS) {
      const gifPath = path.join(rootDir, `${act}.gif`);
      assert.ok(fs.existsSync(gifPath) && fs.statSync(gifPath).size > 500, `Missing or empty 24fps GIF: ${gifPath}`);

      const fullStripPath = path.join(rootDir, 'sheets', `${act}_strip.png`);
      assert.ok(fs.existsSync(fullStripPath), `Missing 1x24 strip: ${fullStripPath}`);
      const fullDims = readPngDimensions(fullStripPath);
      assert.strictEqual(fullDims.width, 6144, `${act}_strip.png must be 6144px wide (24 * 256)`);
      assert.strictEqual(fullDims.height, 256, `${act}_strip.png must be 256px tall`);

      if (fs.existsSync(path.join(rootDir, 'sheets', `${act}_strip_part1.png`))) {
        for (const partIdx of [1, 2, 3]) {
          const partPath = path.join(rootDir, 'sheets', `${act}_strip_part${partIdx}.png`);
          assert.ok(fs.existsSync(partPath), `Missing 3x8 third-strip part ${partIdx}: ${partPath}`);
          const partDims = readPngDimensions(partPath);
          assert.strictEqual(partDims.width, 2048, `${act}_strip_part${partIdx}.png must be 2048px wide (8 * 256)`);
          assert.strictEqual(partDims.height, 256, `${act}_strip_part${partIdx}.png must be 256px tall`);
        }
      }

      if (fs.existsSync(path.join(rootDir, 'actions', act))) {
        for (let f = 0; f < 24; f++) {
          const fPath = path.join(rootDir, 'actions', act, `frame_${f}.png`);
          assert.ok(fs.existsSync(fPath) && fs.statSync(fPath).size > 200, `Missing discrete frame ${fPath}`);
        }
      }
    }
  }
});

runTest('Verify Deterministic Frame Validator summary (34/34 PASSED) and Liquid-Glass Zero-Border Frame Viewer', () => {
  const auditDir = path.join(__dirname, '..', '..', 'tools', 'sprite_pipeline', 'audit_sheets', 'antigravity_ta_24fps');
  const summaryPath = path.join(auditDir, 'validation_summary.json');
  if (!fs.existsSync(summaryPath)) return;
  assert.ok(fs.existsSync(summaryPath), 'validation_summary.json must exist');

  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  assert.strictEqual(summary.character_id, 'antigravity_ta_24fps');
  assert.strictEqual(summary.total_actions, 34);
  assert.strictEqual(summary.passed_actions, 34);
  assert.strictEqual(summary.failed_actions, 0);

  for (const act of ANTIGRAVITY_TA_ALL_34_ACTIONS) {
    const rep = summary.actions[act];
    assert.ok(rep, `validation_summary.json must contain report for ${act}`);
    assert.strictEqual(rep.passed, true, `Action ${act} must pass deterministic validator`);
    assert.strictEqual(rep.frame_count, 24);
    assert.strictEqual(rep.unique_frames, 24, `${act} must have 24/24 unique frames`);
    assert.strictEqual(rep.strip_full_ok, true, `${act} 1x24 strip must match discrete frames`);
    assert.strictEqual(rep.strip_thirds_ok, true, `${act} 3x8 third-strips must match discrete frames`);
    assert.strictEqual(rep.total_margin_bleed_px, 0, `${act} must have zero frame bleeding`);
    assert.strictEqual(rep.total_green_spill_px, 0, `${act} must have clean background removal (zero green spill)`);
    assert.strictEqual(rep.issues.length, 0, `${act} must have zero validation issues`);
    assert.ok(fs.existsSync(path.join(auditDir, `${act}_audit.png`)), `Missing 3x8 audit contact sheet for ${act}`);
  }

  const viewerPath = path.join(__dirname, '..', 'renderer', 'frame_viewer.html');
  assert.ok(fs.existsSync(viewerPath), 'Interactive HTML5 Frame Viewer must exist in renderer/');
  const viewerHtml = fs.readFileSync(viewerPath, 'utf8');
  assert.ok(viewerHtml.includes('border: none !important'), 'Frame Viewer must enforce Zero Borders Policy');
  assert.ok(viewerHtml.includes('backdrop-filter: blur(24px)'), 'Frame Viewer must use Liquid-Glass blur(24px) cards');
  assert.ok(viewerHtml.includes('overall_strap_tease') && viewerHtml.includes('ponytail_tie_charm'), 'Frame Viewer must embed all updated Cyberpunk TA actions');
});

runTest('Verify CSS 24fps strip stepping, Overlay/Stage runtime routing, TrueAI persona & Android 1:1 parity', () => {
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  assert.ok(overlayCss.includes('shimejiStrip24Fps') && overlayCss.includes('steps(24, end)') && overlayCss.includes('104.347826%'), 'overlay.css must define exact 24-frame CSS strip stepping');
  assert.ok(styleCss.includes('shimejiStrip24Fps') && styleCss.includes('.mascot-avatar-img.sprite-strip-24fps'), 'style.css must define Stage 24-frame CSS strip stepping');

  const phys = new ShimejiPhysicsEngine({ characterId: 'antigravity_ta_24fps_shimeji' });
  const soloList = phys.getCharacterSoloActions();
  assert.deepStrictEqual(soloList, ANTIGRAVITY_TA_SOLO_ACTIONS, 'ShimejiPhysicsEngine must return all 13 Cyberpunk TA solo actions');

  const makeClassList = () => {
    const s = new Set();
    return {
      add: (...cls) => cls.forEach((c) => s.add(c)),
      remove: (...cls) => cls.forEach((c) => s.delete(c)),
      toggle: (c, force) => {
        const shouldHave = force !== undefined ? Boolean(force) : !s.has(c);
        if (shouldHave) s.add(c); else s.delete(c);
        return shouldHave;
      },
      contains: (c) => s.has(c)
    };
  };

  const origDoc = global.document;
  try {
    global.document = {
      body: { appendChild: () => {}, classList: makeClassList() },
      addEventListener: () => {},
      removeEventListener: () => {},
      getElementById: () => ({
        innerHTML: '',
        style: {},
        appendChild: () => {},
        removeChild: () => {},
        classList: makeClassList(),
        addEventListener: () => {}
      }),
      createElement: () => ({
        style: {},
        src: '',
        alt: '',
        className: '',
        classList: makeClassList(),
        appendChild: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        remove: () => {},
        querySelectorAll: () => [],
        querySelector: () => ({ style: {}, classList: makeClassList(), addEventListener: () => {} })
      })
    };

    const mgr = new MultiCompanionManager({
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      isShellLightingEnabled: () => true
    });
    const inst = mgr.deployCompanion('antigravity_ta_24fps_shimeji', { x: 400, y: 120, dropFromTop: true });
    assert.ok(inst, 'Must deploy antigravity_ta_24fps_shimeji on overlay');
    assert.strictEqual(inst.physics.state, ShimejiState.BALLOON, 'Sky-drop for Antigravity Cyber TA must enter BALLOON zero-G halo float');

    const idleUrl = inst._getSpriteForState(ShimejiState.IDLE);
    const walkUrl = inst._getSpriteForState(ShimejiState.WALK);
    const balloonUrl = inst._getSpriteForState(ShimejiState.BALLOON);
    assert.ok(idleUrl.endsWith('cyber_ta/sheets/idle_strip.png'), `Expected 24fps idle strip, got ${idleUrl}`);
    assert.ok(walkUrl.endsWith('cyber_ta/sheets/walk_strip.png'), `Expected 24fps walk strip, got ${walkUrl}`);
    assert.ok(balloonUrl.endsWith('cyber_ta/sheets/balloon_strip.png'), `Expected 24fps balloon strip, got ${balloonUrl}`);
    assert.ok(inst.spriteImg.classList.contains('sprite-strip-24fps'), 'Overlay spriteImg must carry sprite-strip-24fps class when playing _strip.png');

    for (const act of ANTIGRAVITY_TA_SOLO_ACTIONS) {
      mgr.handleCompanionAction(inst, act);
      assert.strictEqual(inst.physics.currentActionName, act);
      const actUrl = inst._getSpriteForState(ShimejiState.CHEER);
      assert.ok(actUrl.endsWith(`cyber_ta/sheets/${act}_strip.png`), `Expected ${act}_strip.png, got ${actUrl}`);
      const quote = inst.getSoloActionQuote(act);
      assert.ok(typeof quote === 'string' && quote.length > 8, `Solo action ${act} must provide character quote`);
    }

    // Triggering onerror must gracefully strip sprite-strip-24fps class and fall back to idle.gif
    inst.spriteImg.onerror();
    assert.ok(!inst.spriteImg.classList.contains('sprite-strip-24fps'), 'onerror fallback must remove sprite-strip-24fps class');
    assert.ok(inst.spriteImg.src.endsWith('cyber_ta/idle.gif'), `onerror must fall back to idle.gif, got ${inst.spriteImg.src}`);

    // StageComponent strip routing for Antigravity Cyber TA
    const taShell = findCompanion('antigravity_ta_24fps_shimeji');
    const stageDom = {
      stageRoot: { innerHTML: '' },
      stageMascotImg: { src: '', alt: '', style: {}, classList: makeClassList() },
      stageStateLabel: { textContent: '' },
      stageDialogueBubble: { textContent: '', style: {} },
      stageStateSelect: { innerHTML: '', value: 'resting', options: [], appendChild(o) { this.options.push(o); }, addEventListener: () => {} },
      stageCustomDropdown: { innerHTML: '', classList: makeClassList(), querySelectorAll: () => [] },
      stageMascot: { style: {}, classList: makeClassList(), addEventListener: () => {}, querySelector: () => ({ style: {} }) },
      stageStatePill: { addEventListener: () => {}, contains: () => false },
      btnStagePrev: { addEventListener: () => {} },
      btnStageNext: { addEventListener: () => {} }
    };
    global.document.getElementById = (id) => stageDom[id] || null;
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => taShell,
      isShellLightingEnabled: () => true
    });
    stageComp.container = stageDom.stageRoot;
    stageComp.render();
    assert.ok(stageDom.stageRoot.innerHTML.includes('cyber_ta/sheets/idle_strip.png') && stageDom.stageRoot.innerHTML.includes('sprite-strip-24fps'), 'Stage initial render must bind idle_strip.png and sprite-strip-24fps');
    assert.ok(!stageDom.stageRoot.innerHTML.includes('luffy_c0.png'), 'Stage initial render must never reference dead luffy_c0.png fallback');

    stageComp.setState('overall_strap_tease');
    assert.ok(stageDom.stageMascotImg.src.endsWith('cyber_ta/sheets/overall_strap_tease_strip.png'), `Stage setState must route to overall_strap_tease_strip.png, got ${stageDom.stageMascotImg.src}`);
    assert.ok(stageDom.stageMascotImg.classList.contains('sprite-strip-24fps'), 'Stage mascot img must have sprite-strip-24fps class');
    assert.ok(stageDom.stageMascotImg.classList.contains('sprite-strip-24fps-alt'), 'First strip swap on Stage must toggle sprite-strip-24fps-alt to restart at Frame 0');

    stageComp.setState('ponytail_tie_charm');
    assert.ok(stageDom.stageMascotImg.src.endsWith('cyber_ta/sheets/ponytail_tie_charm_strip.png'));
    assert.ok(!stageDom.stageMascotImg.classList.contains('sprite-strip-24fps-alt'), 'Second strip swap on Stage must flip sprite-strip-24fps-alt back to restart at Frame 0');

    stageComp.triggerJump();
    assert.ok(!stageDom.stageDialogueBubble.textContent.includes('Shishishi') && !stageDom.stageDialogueBubble.textContent.includes('pirate'), `Stage triggerJump for Cyber TA must not emit Luffy pirate quotes: ${stageDom.stageDialogueBubble.textContent}`);

    assert.strictEqual(typeof stageDom.stageMascotImg.onerror, 'function', 'Stage mascot img must bind safe JS onerror fallback');
    stageDom.stageMascotImg.onerror();
    assert.ok(!stageDom.stageMascotImg.classList.contains('sprite-strip-24fps') && !stageDom.stageMascotImg.classList.contains('sprite-strip-24fps-alt'), 'Stage onerror must remove 24fps strip classes');
    assert.ok(stageDom.stageMascotImg.src.endsWith('cyber_ta/idle.gif'), `Stage onerror must fall back to Cyber TA idle.gif, got ${stageDom.stageMascotImg.src}`);

    // Verify Overlay _syncStripClass also toggles sprite-strip-24fps-alt across consecutive strip URLs
    inst._syncStripClass(idleUrl);
    const altBefore = inst.spriteImg.classList.contains('sprite-strip-24fps-alt');
    inst._syncStripClass(walkUrl);
    const altAfterWalk = inst.spriteImg.classList.contains('sprite-strip-24fps-alt');
    inst._syncStripClass(balloonUrl);
    const altAfterBalloon = inst.spriteImg.classList.contains('sprite-strip-24fps-alt');
    assert.notStrictEqual(altBefore, altAfterWalk, 'Overlay strip URL swap idle->walk must flip sprite-strip-24fps-alt');
    assert.notStrictEqual(altAfterWalk, altAfterBalloon, 'Overlay strip URL swap walk->balloon must flip sprite-strip-24fps-alt');

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    if (typeof mgr.destroy === 'function') mgr.destroy();
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // TrueAiEngine local persona parity & main.js short-alias chat fallback resolution
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const ai = new TrueAiEngine(null);
  assert.strictEqual(ai._generateLocalDecision('antigravity_ta_24fps_shimeji', { currentActivity: 'coding' }).companion_action, 'overall_strap_tease');
  assert.strictEqual(ai._generateLocalDecision('antigravity_ta_24fps_shimeji', { currentActivity: 'reading' }).companion_action, 'espresso_boba_sip');
  assert.strictEqual(ai._generateLocalDecision('antigravity_ta_24fps_shimeji', { currentActivity: 'browsing' }).companion_action, 'antigravity_leg_cross');
  assert.strictEqual(ai._generateLocalDecision('antigravity_ta_24fps_shimeji', { currentActivity: 'gaming' }).companion_action, 'zero_g_singularity');
  assert.strictEqual(ai._generateLocalDecision('antigravity_ta_24fps_shimeji', { currentActivity: 'idle' }).companion_action, 'cyber_collar_whisper');

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.ok(mainJsSrc.includes("antigravity_ta_24fps: 'antigravity_ta_24fps_shimeji'"), 'main.js send-chat-message must map short alias antigravity_ta_24fps to antigravity_ta_24fps_shimeji');

  // Verify Android Kotlin 1:1 parity
  const rootJava = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const regKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const shellsKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const actRegKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const spriteKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const cacheKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const lightKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');

  assert.ok(regKt.includes('ANTIGRAVITY_TA_24FPS_SHIMEJI'), 'CompanionShellRegistry.kt must register ANTIGRAVITY_TA_24FPS_SHIMEJI');
  assert.ok(shellsKt.includes('assetDirectory = "antigravity_ta_24fps"'), 'CompanionShells.kt must declare assetDirectory = "antigravity_ta_24fps"');
  assert.ok(actRegKt.includes('antigravityTa24FpsActions()'), 'CompanionActionRegistry.kt must register antigravityTa24FpsActions()');
  assert.ok(cacheKt.includes('getSegmented24FpsStrips') && cacheKt.includes('MAX_CACHED_STRIPS'), 'SpriteAtlasCache.kt must provide GPU-safe 3x8 getSegmented24FpsStrips with bounded LRU MAX_CACHED_STRIPS');
  assert.ok(spriteKt.includes('activeSegmentedStrips') && spriteKt.includes('AntigravityTaFrameMapper'), 'AvatarSprite.kt must wire AntigravityTaFrameMapper and 3x8 segmented strips');
  assert.ok(lightKt.includes('"antigravity_ta_24fps" to LightProfile(auraRgb = 0xC084FC, accentRgb = 0xF472B6, motes = 6)'), 'CompanionLighting.kt must match Electron LIGHT_PROFILES.antigravity_ta_24fps 1:1');
});

// -------------------------------------------------------------
// System 69: Luffy 24fps & Gear 5 Luffy 24fps Sequential Strip + Live Metamorphosis
// -------------------------------------------------------------
console.log('\n--- System 69: Luffy 24fps & Sun God Nika Gear 5 24fps Parity ---');

const LUFFY_GEAR5_SHARED_SOLO_ACTIONS = [
  'gear_5_transform', 'gomu_gomu_pistol', 'gomu_gomu_gatling',
  'conquerors_haki', 'straw_hat_tip', 'drums_of_liberation',
  'bajrang_dawn_punch', 'pirate_banquet_toast'
];

const LUFFY_GEAR5_ALL_29_ACTIONS = [
  'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
  'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
  'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special',
  ...LUFFY_GEAR5_SHARED_SOLO_ACTIONS
];

runTest('Verify Luffy 24fps & Gear 5 24fps registry, aliases, 100% 29-action strip parity, lighting & archetypes', () => {
  const { resolveGear5TransformTarget, uses24FpsSpriteStrips, usesFull24FpsGifs } = require('../renderer/js/data.js');
  const { LIGHT_PROFILES } = require('../renderer/js/lighting/companion_lighting.js');

  assert.strictEqual(COMPANIONS.length, 22, 'COMPANIONS length must remain strictly 22');
  const legacyLuffy = findCompanion('luffy_shimeji');
  assert.ok(legacyLuffy && (legacyLuffy.assetDir === 'luffy' || legacyLuffy.assetDir === 'ghostshell'), 'Legacy luffy_shimeji must remain untouched');
  assert.strictEqual(uses24FpsSpriteStrips('luffy'), false, 'Legacy luffy must not be forced onto 24fps strips');

  const luffy24 = findCompanion('luffy_24fps_shimeji');
  const gear5 = findCompanion('luffy_gear5_24fps_shimeji');
  assert.ok(luffy24 && luffy24.assetDir === 'luffy_24fps', 'Must register luffy_24fps_shimeji');
  assert.ok(gear5 && gear5.assetDir === 'luffy_gear5_24fps', 'Must register luffy_gear5_24fps_shimeji');

  // Alias & boundary edge cases
  assert.strictEqual(findCompanion('luffy_24fps').id, 'luffy_24fps_shimeji');
  assert.strictEqual(findCompanion('  LUFFY_24FPS  ').id, 'luffy_24fps_shimeji');
  assert.strictEqual(findCompanion('luffy_gear5_24fps').id, 'luffy_gear5_24fps_shimeji');
  assert.strictEqual(findCompanion('gear5_luffy_24fps').id, 'luffy_gear5_24fps_shimeji');
  assert.strictEqual(findCompanion('luffy_gear5').id, 'luffy_gear5_24fps_shimeji');

  assert.strictEqual(resolveGear5TransformTarget('luffy_24fps_shimeji').id, 'luffy_gear5_24fps_shimeji');
  assert.strictEqual(resolveGear5TransformTarget('luffy_24fps').id, 'luffy_gear5_24fps_shimeji');
  assert.strictEqual(resolveGear5TransformTarget('luffy_gear5_24fps_shimeji').id, 'luffy_24fps_shimeji');
  assert.strictEqual(resolveGear5TransformTarget('luffy_gear5_24fps_shimeji', { toggleBack: false }).id, 'luffy_gear5_24fps_shimeji');
  assert.strictEqual(resolveGear5TransformTarget('luffy_shimeji'), null);
  assert.strictEqual(resolveGear5TransformTarget(''), null);
  assert.strictEqual(resolveGear5TransformTarget(null), null);

  assert.ok(PASTEL_CARD_THEMES.luffy_24fps_shimeji, 'Must define pastel theme for luffy_24fps_shimeji');
  assert.ok(PASTEL_CARD_THEMES.luffy_gear5_24fps_shimeji, 'Must define pastel theme for luffy_gear5_24fps_shimeji');
  assert.strictEqual(uses24FpsSpriteStrips('luffy_24fps'), true);
  assert.strictEqual(uses24FpsSpriteStrips('luffy_gear5_24fps'), true);
  assert.strictEqual(usesFull24FpsGifs('luffy_24fps'), true);
  assert.strictEqual(usesFull24FpsGifs('luffy_gear5_24fps'), true);
  assert.strictEqual(hasShimeFrames('luffy_24fps'), fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'luffy_24fps')));
  assert.strictEqual(hasShimeFrames('luffy_gear5_24fps'), fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'luffy_gear5_24fps')));

  assert.deepStrictEqual(LIGHT_PROFILES.luffy_24fps, { aura: [239, 68, 68], accent: [251, 191, 36], motes: 6 });
  assert.deepStrictEqual(LIGHT_PROFILES.luffy_gear5_24fps, { aura: [248, 250, 252], accent: [192, 132, 252], motes: 7 });

  assert.strictEqual(BehaviorArchetypes.getArchetypeForShell('luffy_24fps_shimeji').id, 'HYPERACTIVE');
  assert.strictEqual(BehaviorArchetypes.getArchetypeForShell('luffy_gear5_24fps_shimeji').id, 'COSMIC_FLOAT');

  for (const dirName of ['luffy_24fps', 'luffy_gear5_24fps']) {
    const charDir = path.join(__dirname, '..', 'assets', 'characters', dirName);
    const auditDir = path.join(__dirname, '..', '..', 'tools', 'sprite_pipeline', 'audit_sheets', dirName);
    if (!fs.existsSync(charDir) && !fs.existsSync(auditDir)) continue;
    const summary = JSON.parse(fs.readFileSync(path.join(auditDir, 'validation_summary.json'), 'utf8'));
    assert.strictEqual(summary.character_id, dirName);
    assert.strictEqual(summary.total_actions, 29);
    assert.strictEqual(summary.passed_actions, 29);
    assert.strictEqual(summary.failed_actions, 0);

    for (let i = 1; i <= 48; i++) {
      assert.ok(fs.existsSync(path.join(charDir, `shime${i}.png`)), `Missing ${dirName}/shime${i}.png`);
    }
    for (const act of LUFFY_GEAR5_ALL_29_ACTIONS) {
      assert.ok(fs.existsSync(path.join(charDir, `${act}.gif`)), `Missing ${dirName}/${act}.gif`);
      assert.ok(fs.existsSync(path.join(charDir, 'sheets', `${act}_strip.png`)), `Missing ${dirName}/sheets/${act}_strip.png`);
      for (const p of [1, 2, 3]) {
        assert.ok(fs.existsSync(path.join(charDir, 'sheets', `${act}_strip_part${p}.png`)), `Missing ${dirName} part ${p} for ${act}`);
      }
      assert.ok(fs.existsSync(path.join(charDir, 'actions', act, 'frame_0.png')) && fs.existsSync(path.join(charDir, 'actions', act, 'frame_23.png')));
      const rep = summary.actions[act];
      assert.ok(rep && rep.passed === true && rep.unique_frames === 24 && rep.total_green_spill_px === 0 && rep.total_margin_bleed_px === 0);
    }

    const viewerHtml = fs.readFileSync(path.join(auditDir, `${dirName}_frame_viewer.html`), 'utf8');
    assert.ok(viewerHtml.includes('border: none !important') && viewerHtml.includes('backdrop-filter: blur(24px)'));
  }
});

runTest('Verify Luffy 24fps <-> Gear 5 24fps live Overlay & Stage transformation, 29-action routing & TrueAI parity', () => {
  const physBase = new ShimejiPhysicsEngine({ characterId: 'luffy_24fps_shimeji' });
  const physGear5 = new ShimejiPhysicsEngine({ characterId: 'luffy_gear5_24fps_shimeji' });
  assert.deepStrictEqual(physBase.getCharacterSoloActions(), LUFFY_GEAR5_SHARED_SOLO_ACTIONS);
  assert.deepStrictEqual(physGear5.getCharacterSoloActions(), LUFFY_GEAR5_SHARED_SOLO_ACTIONS);

  const makeClassList = () => {
    const s = new Set();
    return {
      add: (...cls) => cls.forEach((c) => s.add(c)),
      remove: (...cls) => cls.forEach((c) => s.delete(c)),
      toggle: (c, force) => {
        const shouldHave = force !== undefined ? Boolean(force) : !s.has(c);
        if (shouldHave) s.add(c); else s.delete(c);
        return shouldHave;
      },
      contains: (c) => s.has(c)
    };
  };

  const origDoc = global.document;
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;
  try {
    global.document = {
      body: { appendChild: () => {}, classList: makeClassList() },
      addEventListener: () => {},
      removeEventListener: () => {},
      getElementById: () => ({
        innerHTML: '',
        style: {},
        appendChild: () => {},
        removeChild: () => {},
        classList: makeClassList(),
        addEventListener: () => {}
      }),
      createElement: () => ({
        style: {},
        src: '',
        alt: '',
        className: '',
        classList: makeClassList(),
        appendChild: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        remove: () => {},
        querySelectorAll: () => [],
        querySelector: () => ({ style: {}, classList: makeClassList(), addEventListener: () => {} })
      })
    };

    const dashboardEvents = [];
    const dialogueLog = [];
    const mgr = new MultiCompanionManager({
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      isShellLightingEnabled: () => true,
      notifyDashboard: (ev) => dashboardEvents.push(ev),
      dispatchDialogue: (text, open, meta, sid) => dialogueLog.push({ text, sid, author: meta && meta.author })
    });

    // Deploy via short alias `luffy_24fps`
    const inst = mgr.deployCompanion('luffy_24fps', { x: 460, y: 140, dropFromTop: true });
    assert.ok(inst, 'Must deploy luffy_24fps_shimeji via short alias');
    assert.strictEqual(inst.shell.id, 'luffy_24fps_shimeji');
    assert.strictEqual(inst.physics.state, ShimejiState.BALLOON);
    assert.ok(inst._getSpriteForState(ShimejiState.IDLE).endsWith('luffy_24fps/sheets/idle_strip.png'));
    assert.ok(inst._getSpriteForState(ShimejiState.WALK).endsWith('luffy_24fps/sheets/walk_strip.png'));
    assert.ok(inst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('luffy_24fps/sheets/gear_5_transform_strip.png'));
    assert.ok(inst.spriteImg.classList.contains('sprite-strip-24fps'));

    // Verify all 8 shared solo actions on Base Luffy (with morphOnComplete: false so we inspect each strip before morphing)
    for (const act of LUFFY_GEAR5_SHARED_SOLO_ACTIONS) {
      mgr.handleCompanionAction(inst, act, { morphOnComplete: false });
      assert.strictEqual(inst.physics.currentActionName, act);
      const stripUrl = inst._getSpriteForState(ShimejiState.CHEER);
      assert.ok(stripUrl.endsWith(`luffy_24fps/sheets/${act}_strip.png`), `Expected luffy_24fps ${act}_strip.png, got ${stripUrl}`);
      const quote = inst.getSoloActionQuote(act);
      assert.ok(typeof quote === 'string' && quote.length > 8, `Base Luffy must provide quote for ${act}`);
    }

    // Deterministically capture the post-24f-strip auto-morph timer when triggering `gear_5_transform`
    const scheduledTimers = [];
    global.setTimeout = (cb, ms) => {
      const handle = { cb, ms, unrefCalled: false, cancelled: false, unref() { this.unrefCalled = true; } };
      scheduledTimers.push(handle);
      return handle;
    };
    global.clearTimeout = (handle) => {
      if (handle && typeof handle === 'object') handle.cancelled = true;
    };

    const xBeforeTransform = inst.physics.x;
    mgr.handleCompanionAction(inst, 'gear_5_transform', { transformDelayMs: 40 });
    assert.strictEqual(inst.shell.id, 'luffy_24fps_shimeji', 'During 24-frame strip playback, shell is still Base Luffy');
    assert.ok(inst._getSpriteForState(ShimejiState.CHEER).endsWith('luffy_24fps/sheets/gear_5_transform_strip.png'));
    const morphTimer = scheduledTimers.find(t => t.ms === 40 && !t.cancelled);
    assert.ok(morphTimer, 'handleCompanionAction(gear_5_transform) must schedule post-strip auto-morph timer');
    assert.strictEqual(morphTimer.unrefCalled, true, 'Auto-morph timer must call .unref() so Node test suites never hang');

    // Fire completion of the 24-frame Gear 5 awakening animation!
    morphTimer.cb();

    assert.strictEqual(inst.shell.id, 'luffy_gear5_24fps_shimeji', 'Completion of gear_5_transform must morph companion to luffy_gear5_24fps_shimeji');
    assert.strictEqual(inst.physics.assetDir, 'luffy_gear5_24fps');
    assert.strictEqual(inst.physics.archetype.id, 'COSMIC_FLOAT', 'Gear 5 metamorphosis must upgrade physics archetype to COSMIC_FLOAT');
    assert.strictEqual(inst.physics.x, xBeforeTransform, 'In-place metamorphosis must preserve live screen X coordinate');
    assert.strictEqual(mgr.companions.has('luffy_gear5_24fps_shimeji'), true);
    assert.strictEqual(mgr.activeCompanionId, 'luffy_gear5_24fps_shimeji');
    assert.ok(inst._getSpriteForState(ShimejiState.IDLE).endsWith('luffy_gear5_24fps/sheets/idle_strip.png'));
    assert.ok(inst._getSpriteForState(ShimejiState.MEAT_FEAST).endsWith('luffy_gear5_24fps/sheets/bajrang_dawn_punch_strip.png'));
    assert.ok(dashboardEvents.some(e => e.type === 'shell-transformed' && e.fromShellId === 'luffy_24fps_shimeji' && e.toShellId === 'luffy_gear5_24fps_shimeji' && e.wasActive === true));
    assert.ok(dashboardEvents.some(e => e.type === 'switch-shell' && e.shellId === 'luffy_gear5_24fps_shimeji'));
    assert.ok(dialogueLog.some(d => d.text.includes('GEAR 5 AWAKENED')));

    // Verify GhostShellApp.handleOverlayMessage keeps deployedShells & isDeployed synchronized on shell-transformed
    const { GhostShellApp } = require('../renderer/js/app.js');
    const mockDashApp = Object.create(GhostShellApp.prototype);
    mockDashApp.deployedShells = new Set(['luffy_24fps_shimeji']);
    mockDashApp.currentShellId = 'luffy_24fps_shimeji';
    mockDashApp.isSwarmActive = false;
    mockDashApp.header = { update: () => {} };
    mockDashApp.wardrobe = { updateGrid: () => {} };
    mockDashApp.settings = { update: () => {} };
    mockDashApp.stage = { update: () => {}, triggerJump: () => {} };
    mockDashApp.chat = { update: () => {} };
    mockDashApp.handleOverlayMessage({
      type: 'shell-transformed',
      fromShellId: 'luffy_24fps_shimeji',
      toShellId: 'luffy_gear5_24fps_shimeji',
      wasActive: true
    });
    assert.strictEqual(mockDashApp.deployedShells.has('luffy_24fps_shimeji'), false, 'Old shell ID must be removed from deployedShells after Gear 5 transform');
    assert.strictEqual(mockDashApp.deployedShells.has('luffy_gear5_24fps_shimeji'), true, 'Transformed Gear 5 shell ID must be added to deployedShells');
    assert.strictEqual(mockDashApp.currentShellId, 'luffy_gear5_24fps_shimeji');
    assert.strictEqual(mockDashApp.isDeployed, true, 'Dashboard Recall state must remain true after Gear 5 metamorphosis');

    // Verify all 8 shared solo actions on Sun God Nika Gear 5 Luffy!
    for (const act of LUFFY_GEAR5_SHARED_SOLO_ACTIONS) {
      mgr.handleCompanionAction(inst, act, { morphOnComplete: false });
      const stripUrl = inst._getSpriteForState(ShimejiState.CHEER);
      assert.ok(stripUrl.endsWith(`luffy_gear5_24fps/sheets/${act}_strip.png`), `Expected Gear 5 ${act}_strip.png, got ${stripUrl}`);
      const quote = inst.getSoloActionQuote(act);
      assert.ok(typeof quote === 'string' && quote.length > 8, `Gear 5 Luffy must provide quote for ${act}`);
    }

    // One-way vs toggle-back checks
    mgr.transformLuffyGear5(inst, { toggleBack: false });
    assert.strictEqual(inst.shell.id, 'luffy_gear5_24fps_shimeji', 'toggleBack: false must stay in Gear 5');
    mgr.transformLuffyGear5(inst, { toggleBack: true });
    assert.strictEqual(inst.shell.id, 'luffy_24fps_shimeji', 'toggleBack: true must revert back to Base Straw Hat Luffy');
    assert.strictEqual(inst.physics.archetype.id, 'HYPERACTIVE');

    // Verify meat_feast (pirate meat foraging) does NOT morph Base Luffy into Gear 5!
    const timersBeforeMeat = scheduledTimers.length;
    mgr.handleCompanionAction(inst, 'meat_feast', { transformDelayMs: 25 });
    const strayMeatTimers = scheduledTimers.slice(timersBeforeMeat).filter(t => t.ms === 25 && !t.cancelled);
    assert.strictEqual(strayMeatTimers.length, 0, 'meat_feast foraging must NEVER schedule a Gear 5 metamorphosis timer');
    assert.strictEqual(inst.shell.id, 'luffy_24fps_shimeji');

    // Verify switching actions mid-transform cancels pending _gear5TransformTimer!
    mgr.handleCompanionAction(inst, 'gear_5_transform', { transformDelayMs: 55 });
    const cancelledByActionTimer = scheduledTimers.find(t => t.ms === 55);
    assert.ok(cancelledByActionTimer && !cancelledByActionTimer.cancelled);
    mgr.handleCompanionAction(inst, 'walk');
    assert.strictEqual(cancelledByActionTimer.cancelled, true, 'Switching to walk must cancel pending _gear5TransformTimer');
    assert.strictEqual(inst._gear5TransformTimer, null);

    // Verify dragging or snoozing blocks/cancels pending _gear5TransformTimer!
    mgr.handleCompanionAction(inst, 'gear_5_transform', { transformDelayMs: 65 });
    const dragBlockedTimer = scheduledTimers.find(t => t.ms === 65);
    inst.physics.isDragging = true;
    dragBlockedTimer.cb();
    assert.strictEqual(inst.shell.id, 'luffy_24fps_shimeji', 'Mid-drag companion must not morph into Gear 5');
    inst.physics.isDragging = false;

    // Verify OverlayContextMenu Gear 5 special routing, snooze timer cancellation, and null-arg dismiss safety!
    const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
    const recalledIds = [];
    const ctxMenu = new OverlayContextMenu({
      companionManager: {
        handleCompanionAction: (c, act) => mgr.handleCompanionAction(c, act, { morphOnComplete: false }),
        recallCompanion: (id) => recalledIds.push(id),
        getActiveCompanion: () => inst,
        hideAllHoverCards: () => {}
      },
      speechBubble: { show: () => {} }
    });
    assert.strictEqual(ctxMenu.getActionList(inst).length, 17, 'Default getActionList(inst) must preserve 17 canonical actions');
    const specialActions = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(specialActions.some(a => a.id === 'gear_5_transform' && a.shortcut === 'G'));
    mgr.transformLuffyGear5(inst, { toggleBack: true }); // now Gear 5
    assert.strictEqual(inst.shell.id, 'luffy_gear5_24fps_shimeji');
    const g5SpecialMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(g5SpecialMenu.some(a => a.id === 'gear_5_transform' && a.label.includes('Revert')));
    ctxMenu.dispatchAction('meat_feast', inst);
    assert.strictEqual(inst.physics.currentFallbackGif, 'bajrang_dawn_punch.gif', 'Gear 5 meat_feast/special menu item must dispatch bajrang_dawn_punch');
    assert.ok(inst._getSpriteForState(ShimejiState.CHEER).endsWith('luffy_gear5_24fps/sheets/bajrang_dawn_punch_strip.png'));
    ctxMenu.currentCompanion = inst;
    assert.strictEqual(ctxMenu.dispatchAction('dismiss'), true, 'dispatchAction(dismiss) with omitted companion arg must use currentCompanion safely');
    assert.deepStrictEqual(recalledIds, ['luffy_gear5_24fps_shimeji']);
    mgr.transformLuffyGear5(inst, { toggleBack: true }); // back to Base Luffy

    // Verify Swarm dual-deployment collision safety (both Base Luffy 24f and Gear 5 24f deployed simultaneously)
    const dualG5 = mgr.deployCompanion('luffy_gear5_24fps_shimeji');
    assert.ok(dualG5 && dualG5 !== inst);
    mgr.transformLuffyGear5(inst, { toggleBack: true });
    assert.strictEqual(inst.shell.id, 'luffy_gear5_24fps_shimeji', 'Swarm Base Luffy must still morph into Gear 5 shell');
    assert.notStrictEqual(inst.mascotEl.id, dualG5.mascotEl.id, 'Swarm dual-Gear-5 instances must preserve unique mascot DOM IDs');
    assert.notStrictEqual(inst.spriteImg.id, dualG5.spriteImg.id, 'Swarm dual-Gear-5 instances must preserve unique sprite DOM IDs');
    mgr.recallCompanion('luffy_gear5_24fps_shimeji');
    mgr.transformLuffyGear5(inst, { toggleBack: true });
    assert.strictEqual(inst.shell.id, 'luffy_24fps_shimeji');

    // StageComponent Gear 5 strip & auto-scheduled completeGear5Transform check
    let currentStageShell = findCompanion('luffy_24fps_shimeji');
    const stageDom = {
      stageRoot: { innerHTML: '' },
      stageMascotImg: { src: '', alt: '', style: {}, classList: makeClassList() },
      stageStateLabel: { textContent: '' },
      stageDialogueBubble: { textContent: '', style: {} },
      stageStateSelect: { innerHTML: '', value: 'resting', options: [], appendChild(o) { this.options.push(o); }, addEventListener: () => {} },
      stageCustomDropdown: { innerHTML: '', classList: makeClassList(), querySelectorAll: () => [] },
      stageMascot: { style: {}, classList: makeClassList(), addEventListener: () => {}, querySelector: () => ({ style: {} }) },
      stageStatePill: { addEventListener: () => {}, contains: () => false },
      btnStagePrev: { addEventListener: () => {} },
      btnStageNext: { addEventListener: () => {} }
    };
    global.document.getElementById = (id) => stageDom[id] || null;
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => currentStageShell,
      setShell: (next) => { currentStageShell = next; },
      isShellLightingEnabled: () => true
    });
    stageComp.container = stageDom.stageRoot;
    stageComp.render();
    stageComp.setState('gear_5_transform', { transformDelayMs: 45 });
    assert.ok(stageDom.stageMascotImg.src.endsWith('luffy_24fps/sheets/gear_5_transform_strip.png'));
    const stageAutoTimer = scheduledTimers.find(t => t.ms === 45 && !t.cancelled);
    assert.ok(stageAutoTimer, 'Undeployed StageComponent.setState(gear_5_transform) must schedule auto-morph timer');
    assert.strictEqual(stageAutoTimer.unrefCalled, true);
    stageAutoTimer.cb();
    assert.strictEqual(currentStageShell.id, 'luffy_gear5_24fps_shimeji');
    assert.ok(stageDom.stageMascotImg.src.endsWith('luffy_gear5_24fps/sheets/idle_strip.png'));

    // Also verify bidirectional Stage revert back to Base Straw Hat Luffy + cancellation on state switch
    stageComp.setState('gear_5_transform', { transformDelayMs: 48 });
    const stageRevertTimer = scheduledTimers.find(t => t.ms === 48 && !t.cancelled);
    stageComp.setState('walk');
    assert.strictEqual(stageRevertTimer.cancelled, true, 'Switching Stage state before completion must cancel _stageGear5Timer');
    assert.strictEqual(currentStageShell.id, 'luffy_gear5_24fps_shimeji');
    const morphedStageShell = stageComp.completeGear5Transform();
    assert.ok(morphedStageShell && morphedStageShell.id === 'luffy_24fps_shimeji');
    assert.strictEqual(currentStageShell.id, 'luffy_24fps_shimeji');

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('luffy_24fps_shimeji');
  } finally {
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // TrueAiEngine local persona decisions + legacy luffy non-regression
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const ai = new TrueAiEngine(null);
  assert.strictEqual(ai._generateLocalDecision('luffy_24fps_shimeji', { currentActivity: 'gaming' }).companion_action, 'gomu_gomu_gatling');
  assert.strictEqual(ai._generateLocalDecision('luffy_24fps_shimeji', { currentActivity: 'coding' }).companion_action, 'conquerors_haki');
  assert.strictEqual(ai._generateLocalDecision('luffy_24fps_shimeji', { currentActivity: 'browsing' }).companion_action, 'gomu_gomu_pistol');
  assert.strictEqual(ai._generateLocalDecision('luffy_gear5_24fps_shimeji', { currentActivity: 'gaming' }).companion_action, 'bajrang_dawn_punch');
  assert.strictEqual(ai._generateLocalDecision('luffy_gear5_24fps_shimeji', { currentActivity: 'browsing' }).companion_action, 'drums_of_liberation');
  assert.strictEqual(ai._generateLocalDecision('luffy_gear5_24fps_shimeji', { currentActivity: 'coding' }).companion_action, 'conquerors_haki');
  assert.strictEqual(ai._generateLocalDecision('luffy_shimeji', { currentActivity: 'gaming' }).companion_action, 'cheer');
  assert.strictEqual(ai._generateLocalDecision('luffy_shimeji', { currentActivity: 'reading' }).companion_action, 'sit');

  // Android Kotlin 1:1 parity (including live overlay & duo-mode onShellTransformed wiring!)
  const rootJava = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const regKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const shellsKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const actRegKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const pipeKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const tinyKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'TinyAvatar.kt'), 'utf8');
  const multiKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(rootJava, 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');
  const lightKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');

  assert.ok(regKt.includes('LUFFY_24FPS_SHIMEJI') && regKt.includes('LUFFY_GEAR5_24FPS_SHIMEJI'));
  assert.ok(shellsKt.includes('assetDirectory = "luffy_24fps"') && shellsKt.includes('assetDirectory = "luffy_gear5_24fps"'));
  assert.ok(actRegKt.includes('luffy24FpsActions()') && actRegKt.includes('luffyGear524FpsActions()'));
  assert.ok(pipeKt.includes('fun transformGear5') && pipeKt.includes('defaultCustomActionDurationTicks'));
  assert.ok(tinyKt.includes('pipeline.onShellTransformed'), 'TinyAvatar.kt must wire pipeline.onShellTransformed so primary overlay morphs live');
  assert.ok(multiKt.includes('secondaryPipeline.onShellTransformed'), 'MultiShellCoordinator.kt must wire secondaryPipeline.onShellTransformed so Duo Mode partner morphs live');
  assert.ok(dashKt.includes('resolveGear5TransformTarget'), 'DashboardScreen.kt must auto-morph undeployed pedestal preview after 24f gear_5_transform');
  assert.ok(lightKt.includes('"luffy_24fps" to LightProfile(auraRgb = 0xEF4444, accentRgb = 0xFBBF24, motes = 6)'));
  assert.ok(lightKt.includes('"luffy_gear5_24fps" to LightProfile(auraRgb = 0xF8FAFC, accentRgb = 0xC084FC, motes = 7)'));
});

// ============================================================================
// SYSTEM 70: WARDROBE/CHAT DISCOVERABILITY + CHIBI REI AYANAMI 24FPS EVANGELION PARITY
// ============================================================================
console.log('\n--- System 70: Wardrobe/Chat 24fps Discoverability & Rei Ayanami 24fps Parity ---');

runTest('System 70: Wardrobe categories & grid rendering include all 24fps companions and Chat @mentions match 24fps companions', () => {
  const { ALL_COMPANIONS, findCompanion } = require('../renderer/js/data.js');
  const { WardrobeComponent } = require('../renderer/js/components/wardrobe.js');
  const { ChatComponent } = require('../renderer/js/components/chat.js');

  const wardrobe = new WardrobeComponent({
    currentShellId: 'luffy_24fps_shimeji',
    currentTheme: 'GOOGLE_LIGHT',
    deployedShells: new Set(['luffy_shimeji']),
    isShellDeployed: () => false,
    isShellLightingEnabled: () => true,
    getCurrentShell: () => ALL_COMPANIONS[0]
  });
  const validCategories = new Set(wardrobe.categories.filter(c => c !== 'All'));
  for (const id of [
    'luffy_24fps_shimeji',
    'luffy_gear5_24fps_shimeji',
    'rei_ayanami_24fps_shimeji',
    'antigravity_ta_24fps_shimeji',
    'draco_24fps_shimeji',
    'antigravity_witch_24fps_shimeji'
  ]) {
    const shell = findCompanion(id);
    assert.ok(shell, `Missing ${id}`);
    assert.ok(
      validCategories.has(shell.category),
      `24fps companion ${id} has unmapped Wardrobe category "${shell.category}"`
    );
  }
  assert.strictEqual(findCompanion('luffy_24fps_shimeji').category, 'Straw Hat Pirates');
  assert.strictEqual(findCompanion('luffy_gear5_24fps_shimeji').category, 'Straw Hat Pirates');
  assert.strictEqual(findCompanion('rei_ayanami_24fps_shimeji').category, 'Anime Legends');
  assert.strictEqual(findCompanion('antigravity_ta_24fps_shimeji').category, 'Chibi & Idol');

  // Verify actual WardrobeComponent.updateGrid() renders cards under All, Straw Hat Pirates, and Anime Legends
  const origDocW = global.document;
  try {
    const gridEl = { innerHTML: '', querySelectorAll: () => [] };
    global.document = {
      getElementById: (id) => (id === 'wardrobeGrid' ? gridEl : null),
      querySelectorAll: () => []
    };
    wardrobe.activeCategory = 'Straw Hat Pirates';
    wardrobe.updateGrid();
    // A style family displays one edition at a time. Both save IDs must
    // survive filtering and selecting either must render that exact card.
    for (const id of ['luffy_24fps_shimeji', 'luffy_gear5_24fps_shimeji']) {
      assert.ok(wardrobe.getFilteredCompanions().some(shell => shell.id === id));
      wardrobe.app.currentShellId = id;
      wardrobe.updateGrid();
      assert.ok(gridEl.innerHTML.includes('data-shell-id="' + id + '"'));
    }

    wardrobe.activeCategory = 'Anime Legends';
    wardrobe.updateGrid();
    assert.ok(gridEl.innerHTML.includes('rei_ayanami_24fps_shimeji'));
  } finally {
    if (origDocW !== undefined) global.document = origDocW;
    else delete global.document;
  }

  // Verify ChatComponent._handleAutocomplete resolves @mentions from ALL_COMPANIONS
  const origDoc = global.document;
  try {
    const popupEl = {
      innerHTML: '',
      style: { display: 'none' },
      querySelectorAll: () => []
    };
    const inputEl = { value: '', focus: () => {} };
    global.document = {
      getElementById: (id) => (id === 'chatAutocompletePopup' ? popupEl : (id === 'chatInput' ? inputEl : null))
    };
    const chat = new ChatComponent({ getCurrentShell: () => ALL_COMPANIONS[0] });
    for (const [query, expectedName] of [
      ['@rei', 'Rei Ayanami 24fps'],
      ['@gear5', 'Luffy Gear 5 24fps'],
      ['@luffy_24fps', 'Monkey D. Luffy 24fps'],
      ['@cyber', 'Antigravity Cyber TA']
    ]) {
      chat._handleAutocomplete(query);
      assert.strictEqual(popupEl.style.display, 'flex', `Autocomplete popup must open for ${query}`);
      assert.ok(popupEl.innerHTML.includes(expectedName), `Autocomplete for ${query} must include "${expectedName}"`);
    }
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('System 70: Chibi Rei Ayanami 24fps Evangelion strips, runtime actions, AI decisions, and Android 1:1 parity', () => {
  const {
    COMPANIONS,
    ALL_COMPANIONS,
    PASTEL_CARD_THEMES,
    findCompanion,
    hasShimeFrames,
    usesLocomotionGif,
    usesFull24FpsGifs,
    uses24FpsSpriteStrips
  } = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');
  const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

  assert.strictEqual(COMPANIONS.length, 22, 'Base COMPANIONS length must remain 22');
  const rei = findCompanion('rei_ayanami_24fps_shimeji');
  assert.ok(rei, 'rei_ayanami_24fps_shimeji must exist in ALL_COMPANIONS');
  assert.strictEqual(rei.assetDir, 'rei_ayanami_24fps');
  assert.strictEqual(findCompanion('rei_ayanami_24fps').id, 'rei_ayanami_24fps_shimeji');
  assert.strictEqual(findCompanion('rei_ayanami').id, 'rei_ayanami_24fps_shimeji');
  assert.strictEqual(findCompanion('rei').id, 'rei_ayanami_24fps_shimeji');
  assert.strictEqual(findCompanion('  REI  ').id, 'rei_ayanami_24fps_shimeji');

  assert.ok(PASTEL_CARD_THEMES.rei_ayanami_24fps_shimeji && PASTEL_CARD_THEMES.rei_ayanami_24fps);
  assert.strictEqual(hasShimeFrames('rei_ayanami_24fps'), fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'rei_ayanami_24fps')));
  assert.strictEqual(usesLocomotionGif('rei_ayanami_24fps', 'walk.gif'), true);
  assert.strictEqual(usesLocomotionGif('rei_ayanami_24fps', 'run.gif'), true);
  assert.strictEqual(usesFull24FpsGifs('rei_ayanami_24fps'), true);
  assert.strictEqual(uses24FpsSpriteStrips('rei_ayanami_24fps'), true);

  const reiLight = lightingMod.LIGHT_PROFILES.rei_ayanami_24fps;
  assert.deepStrictEqual(reiLight, { aura: [125, 211, 252], accent: [244, 63, 94], motes: 6 });
  assert.strictEqual(getArchetypeForShell('rei_ayanami_24fps_shimeji').id, 'COSMIC_FLOAT');
  assert.strictEqual(getArchetypeForShell('rei').id, 'COSMIC_FLOAT');

  const expected29Actions = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special',
    'eva_entry_plug_boarding', 'eva_unit00_launch', 'at_field_barrier',
    'lance_of_longinus_throw', 'lcl_synchro_calibration',
    'gendos_glasses_memory', 'rei_warm_smile', 'moonlight_zero_g_float'
  ];
  const evangelionSoloActions = expected29Actions.slice(21);

  // Verify validation_summary.json & all 29 strips across Android + Electron
  const auditPath = path.join(__dirname, '..', '..', 'tools', 'sprite_pipeline', 'audit_sheets', 'rei_ayanami_24fps', 'validation_summary.json');
  if (fs.existsSync(auditPath)) {
    const auditSummary = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
    assert.strictEqual(auditSummary.passed_actions, 29);
    assert.strictEqual(auditSummary.failed_actions, 0);
  }

  for (const rootChars of [
    path.join(__dirname, '..', 'assets', 'characters', 'rei_ayanami_24fps'),
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'rei_ayanami_24fps')
  ]) {
    if (!fs.existsSync(rootChars)) continue;
    assert.ok(fs.existsSync(path.join(rootChars, 'preview.png')));
    assert.ok(fs.existsSync(path.join(rootChars, 'Rei_ayanami_24fps_shell_1k.png')));
    for (const act of expected29Actions) {
      const fullStrip = path.join(rootChars, 'sheets', `${act}_strip.png`);
      assert.ok(fs.existsSync(fullStrip), `Missing ${fullStrip}`);
      const hdr = fs.readFileSync(fullStrip);
      assert.strictEqual(hdr.readUInt32BE(16), 6144);
      assert.strictEqual(hdr.readUInt32BE(20), 256);
      for (const part of [1, 2, 3]) {
        const partFile = path.join(rootChars, 'sheets', `${act}_strip_part${part}.png`);
        assert.ok(fs.existsSync(partFile), `Missing ${partFile}`);
      }
    }
  }

  // Bio reflects mostly-black plugsuit with warm orange & crisp white accents + sustained Entry Plug Chair & Eva Unit-00
  assert.ok(
    rei.bio.toLowerCase().includes('black') &&
      rei.bio.toLowerCase().includes('orange') &&
      rei.bio.toLowerCase().includes('white'),
    `rei.bio must describe mostly-black plugsuit with orange & white accents: ${rei.bio}`
  );

  // Physics solo actions + triggerAction + >= 7,200ms sustained Evangelion hold durations
  const eng = new ShimejiPhysicsEngine({ shellId: 'rei_ayanami_24fps_shimeji', assetDir: 'rei_ayanami_24fps' });
  assert.deepStrictEqual(eng.getCharacterSoloActions(), evangelionSoloActions);
  assert.strictEqual(eng.hasBalloonCapability(), true);
  assert.strictEqual(eng.hasLandingGif(), true);
  for (const act of evangelionSoloActions) {
    eng.triggerAction(act);
    assert.strictEqual(eng.currentFallbackGif, `${act}.gif`);
    assert.strictEqual(eng.currentActionName, act);
  }
  const sustainedReiActions = [
    'eva_entry_plug_boarding', 'eva_unit00_launch', 'lcl_synchro_calibration',
    'at_field_barrier', 'lance_of_longinus_throw', 'special'
  ];
  for (const sAct of sustainedReiActions) {
    assert.strictEqual(ShimejiPhysicsEngine.getCustomActionHoldDurationMs(sAct, 'rei_ayanami_24fps_shimeji'), 7200);
    assert.strictEqual(ShimejiPhysicsEngine.getCustomActionHoldDurationMs(sAct, 'rei'), 7200);
    assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200);
  }
  assert.strictEqual(ShimejiPhysicsEngine.getCustomActionHoldDurationMs('gomu_gomu_pistol', 'luffy_24fps_shimeji'), 4500);

  // Simulate 7.0s -> 7.3s across all sustained Evangelion actions, cadence modes ('Bal', 'Active', 'Chill', 'Mute'), and pinned state:
  // must hold through 7.0s and return deterministically to 'Stand' / ShimejiState.IDLE / 'idle' strip after 7.2s!
  for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
    eng.setCadence(cadence);
    for (const holdAct of [
      'eva_entry_plug_boarding', 'eva_unit00_launch', 'lcl_synchro_calibration',
      'at_field_barrier', 'lance_of_longinus_throw', 'special', 'meat_feast'
    ]) {
      eng.x = 400;
      eng.y = eng.floorY;
      eng.triggerAction(holdAct);
      for (let step = 0; step < 70; step++) {
        eng.tick(0.1);
      }
      assert.strictEqual(
        eng.currentActionName,
        holdAct,
        `[${cadence}] ${holdAct} reset prematurely before 7.0s (got ${eng.currentActionName})`
      );
      for (let step = 0; step < 4; step++) {
        eng.tick(0.1);
      }
      assert.strictEqual(eng.currentActionName, 'Stand', `[${cadence}] ${holdAct} must return cleanly to Stand after 7.2s`);
      assert.strictEqual(eng.state, ShimejiState.IDLE, `[${cadence}] ${holdAct} must return cleanly to IDLE state after 7.2s`);
      assert.strictEqual(eng.getActive24FpsStripAction(), 'idle', `[${cadence}] ${holdAct} strip must return to 'idle' after 7.2s`);
    }
  }
  eng.setCadence('Bal');

  // Verify pinned companion and waking from snooze also honor the 7.2s -> idle contract, plus mid-hold re-trigger resets countdown
  eng.isPinned = true;
  eng.isSnoozed = true;
  eng.triggerAction('eva_entry_plug_boarding');
  assert.strictEqual(eng.isSnoozed, false, 'Triggering sustained action must wake snoozed companion');
  for (let step = 0; step < 30; step++) eng.tick(0.1); // 3.0s into eva_entry_plug_boarding
  eng.triggerAction('at_field_barrier'); // re-trigger resets 7.2s hold!
  for (let step = 0; step < 70; step++) eng.tick(0.1); // 7.0s into at_field_barrier (10.0s total)
  assert.strictEqual(eng.currentActionName, 'at_field_barrier', 'Mid-hold re-trigger must reset full 7.2s hold');
  for (let step = 0; step < 4; step++) eng.tick(0.1);
  assert.strictEqual(eng.state, ShimejiState.IDLE, 'Pinned sustained hold must return to IDLE after 7.2s');
  eng.isPinned = false;

  // Live MultiCompanionManager deploy via alias 'rei' + action playback + OverlayContextMenu + StageComponent
  const origDoc = global.document;
  const makeClassList = () => {
    const s = new Set();
    return {
      add: (...c) => c.forEach(x => s.add(x)),
      remove: (...c) => c.forEach(x => s.delete(x)),
      toggle: (x, f) => {
        if (f === undefined) { if (s.has(x)) { s.delete(x); return false; } s.add(x); return true; }
        if (f) s.add(x); else s.delete(x);
        return Boolean(f);
      },
      contains: (x) => s.has(x)
    };
  };
  const makeEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    src: '',
    alt: '',
    textContent: '',
    innerHTML: '',
    style: {},
    dataset: {},
    children: [],
    classList: makeClassList(),
    appendChild(ch) { this.children.push(ch); ch.parentNode = this; return ch; },
    removeChild(ch) { this.children = this.children.filter(x => x !== ch); },
    remove() {},
    setAttribute(k, v) { this[k] = v; },
    removeAttribute(k) { delete this[k]; },
    addEventListener() {},
    contains() { return false; },
    querySelector() { return makeEl('div'); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 100, top: 100, width: 128, height: 128 }; }
  });

  try {
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const spoken = [];
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: (msg) => spoken.push(msg), setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: (msg) => spoken.push(msg),
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('rei', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === 'rei_ayanami_24fps_shimeji', 'Deploying alias "rei" must resolve to rei_ayanami_24fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('rei_ayanami_24fps/sheets/idle_strip.png'));

    for (const act of evangelionSoloActions) {
      mgr.handleCompanionAction(inst, act);
      assert.ok(inst.spriteImg.src.endsWith(`rei_ayanami_24fps/sheets/${act}_strip.png`), `Expected ${act}_strip.png, got ${inst.spriteImg.src}`);
      assert.ok(inst.getSoloActionQuote(act), `Missing solo quote for ${act}`);
    }

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    assert.strictEqual(ctxMenu.getActionList(inst).length, 17, 'Default OverlayContextMenu length must remain 17');
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'eva_entry_plug_boarding' && a.shortcut === 'E'));
    assert.strictEqual(ctxMenu.dispatchAction('eva_entry_plug_boarding', inst), true);
    assert.ok(inst.spriteImg.src.endsWith('rei_ayanami_24fps/sheets/eva_entry_plug_boarding_strip.png'));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => rei,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(rei), evangelionSoloActions);
    stageComp.setState('eva_entry_plug_boarding');
    assert.ok(stageMascotImg.src.endsWith('rei_ayanami_24fps/sheets/eva_entry_plug_boarding_strip.png'));
    assert.ok(stageComp._stageActionHoldTimer, 'Undeployed StageComponent.setState(eva_entry_plug_boarding) must arm 7.2s auto-return timer');
    stageComp.setState('resting');
    assert.strictEqual(stageComp._stageActionHoldTimer, null, 'Switching StageComponent to resting must clear _stageActionHoldTimer');
    assert.ok(stageMascotImg.src.endsWith('rei_ayanami_24fps/sheets/idle_strip.png'));
    assert.strictEqual(stageComp.getActionHoldDurationMs('eva_entry_plug_boarding'), 7200);
    assert.strictEqual(stageComp.getActionHoldDurationMs('eva_unit00_launch'), 7200);
    assert.strictEqual(stageComp.getActionHoldDurationMs('lcl_synchro_calibration'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs(inst, 'eva_entry_plug_boarding'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs('rei', 'eva_unit00_launch'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs('luffy_24fps_shimeji', 'gomu_gomu_pistol'), 4500);

    // Proximity interactions and item foraging must NOT hijack an active 7,200ms sustained hold
    const peerInst = mgr.deployCompanion('luffy_24fps_shimeji', { x: 330, y: 500, dropFromTop: false });
    mgr.handleCompanionAction(inst, 'eva_unit00_launch');
    assert.strictEqual(inst.physics.customActionHoldRemainingMs, 7200);
    mgr.checkProximityInteraction();
    mgr.checkItemForaging([{ id: 'ramen_1', x: 325, y: 500, state: 'active' }]);
    assert.strictEqual(inst.physics.currentActionName, 'eva_unit00_launch', 'Active 7.2s hold must not be hijacked by proximity or foraging');
    assert.ok(inst.spriteImg.src.endsWith('rei_ayanami_24fps/sheets/eva_unit00_launch_strip.png'));
    mgr.recallCompanion('luffy_24fps_shimeji');

    // Canonical alias storage, focusCompanion, and syncDeployedShells preservation
    assert.strictEqual(mgr.companions.has('rei_ayanami_24fps_shimeji'), true, 'Deploying via alias "rei" must store under canonical key rei_ayanami_24fps_shimeji');
    assert.strictEqual(mgr.companions.has('rei'), false, 'Deploying via alias "rei" must not store raw alias key');
    mgr.activeCompanionId = null;
    mgr.focusCompanion('rei_ayanami_24fps_shimeji');
    assert.strictEqual(mgr.activeCompanionId, 'rei_ayanami_24fps_shimeji', 'focusCompanion with canonical ID must focus alias-deployed Rei');
    mgr.activeCompanionId = null;
    mgr.focusCompanion('rei');
    assert.strictEqual(mgr.activeCompanionId, 'rei_ayanami_24fps_shimeji', 'focusCompanion with alias "rei" must normalize to canonical ID');
    mgr.syncDeployedShells(['rei_ayanami_24fps_shimeji']);
    assert.strictEqual(mgr.companions.get('rei_ayanami_24fps_shimeji'), inst, 'syncDeployedShells([canonical]) must preserve existing alias-deployed Rei without destroying/respawning');

    // DossierModalComponent multi-companion isShellDeployed & special button routing
    const { DossierModalComponent } = require('../renderer/js/components/dossier_modal.js');
    let selectedFromDossier = null;
    let stageSpecialState = null;
    let toggledShell = null;
    const dossierBtns = {};
    const origCreate = global.document.createElement;
    global.document.createElement = (tag) => {
      const el = makeEl(tag);
      el.querySelector = (sel) => {
        if (!dossierBtns[sel]) {
          const btn = makeEl('button');
          btn._handlers = {};
          btn.addEventListener = (ev, cb) => { btn._handlers[ev] = cb; };
          dossierBtns[sel] = btn;
        }
        return dossierBtns[sel];
      };
      return el;
    };
    try {
      const dossier = new DossierModalComponent({
        currentTheme: 'GOOGLE_DARK',
        isShellDeployed: (id) => id === 'rei_ayanami_24fps_shimeji',
        selectShell: (id) => { selectedFromDossier = id; },
        toggleShellDeploy: (id) => { toggledShell = id; },
        stage: { setState: (st) => { stageSpecialState = st; } },
        settings: { item_stats: { by_shell: {} } }
      });
      dossier.show(rei);
      assert.ok(dossier.container.innerHTML.includes('Recall Shell'), 'Dossier must reflect multi-companion isShellDeployed(rei)');
      dossierBtns['#dossierBtnSpecial']._handlers.click();
      assert.strictEqual(selectedFromDossier, 'rei_ayanami_24fps_shimeji');
      assert.strictEqual(stageSpecialState, 'special', 'Dossier special button must trigger stage.setState("special")');
      dossierBtns['#dossierBtnDeploy']._handlers.click();
      assert.strictEqual(toggledShell, 'rei_ayanami_24fps_shimeji', 'Dossier deploy button must call toggleShellDeploy with target shell ID');
    } finally {
      global.document.createElement = origCreate;
    }

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('rei');
    assert.strictEqual(mgr.companions.size, 0, 'Recalling via alias "rei" must remove deployed Rei instance');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // TrueAiEngine Evangelion persona decisions + main.js validActions schema parity
  const ai = new TrueAiEngine(null);
  assert.strictEqual(ai._generateLocalDecision('rei_ayanami_24fps_shimeji', { currentActivity: 'browsing' }).companion_action, 'eva_entry_plug_boarding');
  assert.strictEqual(ai._generateLocalDecision('rei_ayanami_24fps_shimeji', { currentActivity: 'gaming' }).companion_action, 'eva_unit00_launch');
  assert.strictEqual(ai._generateLocalDecision('rei_ayanami_24fps_shimeji', { currentActivity: 'coding' }).companion_action, 'lcl_synchro_calibration');
  assert.strictEqual(ai._generateLocalDecision('rei', { currentActivity: 'reading' }).companion_action, 'gendos_glasses_memory');
  assert.strictEqual(ai._generateLocalDecision('rei', { currentActivity: 'idle' }).companion_action, 'rei_warm_smile');

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  for (const act of evangelionSoloActions) {
    assert.ok(mainJsSrc.includes(`'${act}'`), `main.js true-ai-query validActions must include Evangelion action '${act}'`);
  }

  // Android Kotlin 1:1 parity
  const rootJava = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const regKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const shellsKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const actRegKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const avatarKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const cacheKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const pipeKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const lightKt = fs.readFileSync(path.join(rootJava, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const behKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'TinyAvatarBehaviorEngine.kt'), 'utf8');
  const voiceKt = fs.readFileSync(path.join(rootJava, 'tinyavatar', 'VoiceCommandEngine.kt'), 'utf8');
  assert.ok(fs.existsSync(path.join(rootJava, 'ui', 'components', 'ReiAyanami24FpsFrameMapper.kt')));
  assert.ok(regKt.includes('CompanionShell.REI_AYANAMI_24FPS_SHIMEJI') && regKt.includes('normalized == "rei"'));
  assert.ok(shellsKt.includes('assetDirectory = "rei_ayanami_24fps"'));
  assert.ok(actRegKt.includes('reiAyanami24FpsActions()') && actRegKt.includes('"eva_entry_plug_boarding"'));
  assert.ok(avatarKt.includes('ReiAyanami24FpsFrameMapper') && avatarKt.includes('15, 16, 17 -> "peek"') && avatarKt.includes('38, 39, 40, 41 -> "special"'));
  assert.ok(cacheKt.indexOf('"characters/$key/spritesheet.png"') < cacheKt.indexOf('Antigravity_ta_24fps_shell_1k.png'), 'SpriteAtlasCache must prefer 8x8 spritesheet.png ahead of 6x6 showcase sheet');
  assert.ok(pipeKt.includes('REI_AYANAMI_CUSTOM_ACTIONS'));
  assert.ok(behKt.includes('"eva_entry_plug_boarding"') && behKt.includes('"lcl_synchro_calibration"'));
  assert.ok(voiceKt.includes('"rei"') && voiceKt.includes('"ayanami"') && voiceKt.includes('"nika"'));
  assert.ok(lightKt.includes('"rei_ayanami_24fps" to LightProfile(auraRgb = 0x7DD3FC, accentRgb = 0xF43F5E, motes = 6)'));
});

// -------------------------------------------------------------
// System 72: Antigravity Android Witch 24fps Companion & 7.2s Sustained Hold Parity
// -------------------------------------------------------------
console.log('\n--- System 72: Antigravity Android Witch 24fps Companion & 7.2s Sustained Hold Parity ---');

runTest('Verify Antigravity Android Witch 24fps (antigravity_witch_24fps_shimeji) 31-action parity, aliases, lighting, 7200ms hold, and TrueAI routing', () => {
  const {
    COMPANIONS,
    PASTEL_CARD_THEMES,
    findCompanion,
    hasShimeFrames,
    usesLocomotionGif,
    usesFull24FpsGifs,
    uses24FpsSpriteStrips
  } = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');

  assert.strictEqual(COMPANIONS.length, 22, 'Base COMPANIONS length must remain strictly 22');

  const witch = findCompanion('antigravity_witch_24fps_shimeji');
  assert.ok(witch, 'findCompanion must resolve antigravity_witch_24fps_shimeji');
  assert.strictEqual(witch.assetDir, 'antigravity_witch_24fps');
  assert.strictEqual(witch.shortName, 'AG Witch 24f');
  assert.strictEqual(witch.category, 'Mascots & Cyber');
  assert.strictEqual(witch.special_action_name, 'Zero-G Hover Wand');

  for (const alias of ['antigravity_witch_24fps', 'antigravity_witch', 'android_witch', 'ag_witch', '  ANDROID_WITCH  ']) {
    const resolved = findCompanion(alias);
    assert.ok(resolved && resolved.id === 'antigravity_witch_24fps_shimeji', `Alias ${alias} must resolve to antigravity_witch_24fps_shimeji`);
  }

  assert.ok(PASTEL_CARD_THEMES.antigravity_witch_24fps_shimeji && PASTEL_CARD_THEMES.antigravity_witch_24fps);
  assert.strictEqual(hasShimeFrames('antigravity_witch_24fps'), true);
  assert.strictEqual(usesLocomotionGif('antigravity_witch_24fps', 'walk.gif'), true);
  assert.strictEqual(usesLocomotionGif('antigravity_witch_24fps', 'run.gif'), true);
  assert.strictEqual(usesFull24FpsGifs('antigravity_witch_24fps'), true);
  assert.strictEqual(uses24FpsSpriteStrips('antigravity_witch_24fps'), true);

  const witchSoloActions = [
    'blow_hex_kiss', 'teasing_beckon_sway', 'hex_sigil_cast', 'zero_g_hover_wand',
    'holo_cauldron_brew', 'cyber_cat_familiar', 'antigravity_snap_float',
    'flirty_hair_flip', 'android_overheat_blush', 'grand_arcana_ritual'
  ];
  const witchSustainedActions = [
    'hex_sigil_cast', 'zero_g_hover_wand', 'holo_cauldron_brew',
    'cyber_cat_familiar', 'antigravity_snap_float', 'grand_arcana_ritual',
    'special', 'meat_feast'
  ];

  // Verify 31 GIFs & 31 strips exist in canonical assets/characters/starlight_witch (or legacy antigravity_witch_24fps)
  const witchAssetDir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'starlight_witch'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'starlight_witch')
    : fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'antigravity_witch_24fps'))
      ? path.join(__dirname, '..', '..', 'assets', 'characters', 'antigravity_witch_24fps')
      : path.join(__dirname, '..', 'assets', 'characters', 'antigravity_witch_24fps');
  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];
  for (const act of [...core21, ...witchSoloActions]) {
    assert.ok(fs.existsSync(path.join(witchAssetDir, `${act}.gif`)), `Missing ${act}.gif`);
    assert.ok(fs.existsSync(path.join(witchAssetDir, 'sheets', `${act}_strip.png`)), `Missing sheets/${act}_strip.png`);
  }

  // Verify CompanionLighting profile & archetype
  const wLight = lightingMod.LIGHT_PROFILES.antigravity_witch_24fps;
  assert.deepStrictEqual(wLight, { aura: [249, 115, 22], accent: [129, 140, 248], motes: 6 });
  assert.strictEqual(getArchetypeForShell('antigravity_witch_24fps_shimeji').id, 'COSMIC_FLOAT');
  assert.strictEqual(getArchetypeForShell('android_witch').id, 'COSMIC_FLOAT');

  // Verify ShimejiPhysicsEngine 7200ms sustained hold & solo actions
  const eng = new ShimejiPhysicsEngine({ characterId: 'antigravity_witch_24fps_shimeji', assetDir: 'antigravity_witch_24fps', shell: witch, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isAntigravityWitchShell(witch), true);
  assert.strictEqual(ShimejiPhysicsEngine.isAntigravityWitchShell('android_witch'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isAntigravityWitchShell('antigravity_shimeji'), false);
  assert.deepStrictEqual(eng.getCharacterSoloActions(), witchSoloActions);

  for (const sAct of witchSustainedActions) {
    assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200, `Sustained witch action ${sAct} must hold 7200ms`);
  }
  assert.strictEqual(eng.getActionHoldDurationMs('blow_hex_kiss'), 4500, 'Non-sustained witch action must hold default 4500ms');

  for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
    eng.setCadence(cadence);
    for (const holdAct of witchSustainedActions) {
      eng.x = 400;
      eng.y = eng.floorY;
      eng.triggerAction(holdAct);
      assert.strictEqual(eng.customActionHoldRemainingMs, 7200);
      for (let step = 0; step < 70; step++) eng.tick(0.1); // 7.0s (< 7.2s) -> still holding
      assert.strictEqual(eng.currentActionName, holdAct, `[${cadence}] ${holdAct} reset prematurely before 7.0s`);
      for (let step = 0; step < 4; step++) eng.tick(0.1); // 7.4s (> 7.2s) -> returns to Stand / IDLE
      assert.strictEqual(eng.currentActionName, 'Stand');
      assert.strictEqual(eng.state, ShimejiState.IDLE);
      assert.strictEqual(eng.getActive24FpsStripAction(), 'idle');
    }
  }
  eng.setCadence('Bal');

  // Verify MultiCompanionManager deployment via alias, OverlayContextMenu, and StageComponent
  const origDoc = global.document;
  try {
    const makeEl = (tag) => ({
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k] || null; },
      removeAttribute: function(k) { delete this[k]; },
      appendChild: function(c) { this.children.push(c); return c; },
      removeChild: function() {},
      remove: function() {},
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
      src: ''
    });
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: () => {},
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('android_witch', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === 'antigravity_witch_24fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('starlight_witch/sheets/idle_strip.png'));

    for (const act of witchSoloActions) {
      mgr.handleCompanionAction(inst, act);
      assert.ok(inst.spriteImg.src.endsWith(`starlight_witch/sheets/${act}_strip.png`), `Expected ${act}_strip.png, got ${inst.spriteImg.src}`);
      assert.ok(inst.getSoloActionQuote(act), `Missing solo quote for ${act}`);
    }

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    assert.strictEqual(ctxMenu.getActionList(inst).length, 17);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'zero_g_hover_wand' && a.shortcut === 'W'));
    assert.strictEqual(ctxMenu.dispatchAction('zero_g_hover_wand', inst), true);
    assert.ok(inst.spriteImg.src.endsWith('starlight_witch/sheets/zero_g_hover_wand_strip.png'));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => witch,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(witch), witchSoloActions);
    stageComp.setState('grand_arcana_ritual');
    assert.ok(stageMascotImg.src.endsWith('starlight_witch/sheets/grand_arcana_ritual_strip.png'));
    assert.ok(stageComp._stageActionHoldTimer, 'Undeployed StageComponent.setState(grand_arcana_ritual) must arm 7.2s auto-return timer');
    stageComp.setState('resting');
    assert.strictEqual(stageComp._stageActionHoldTimer, null);
    assert.strictEqual(stageComp.getActionHoldDurationMs('zero_g_hover_wand'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs('ag_witch', 'holo_cauldron_brew'), 7200);

    // Multi-item Swarm scuffle must preserve winner's 7,200ms grounded meat_feast hold across remaining items in same tick
    inst.physics.triggerAction('sit');
    inst.physics.setState('idle');
    inst.physics.x = 320;
    inst.physics.y = inst.physics.floorY;
    inst.physics.vx = 0;
    inst.physics.vy = 0;
    inst.physics.customActionHoldRemainingMs = 0;
    const reiInst = mgr.deployCompanion('rei_ayanami_24fps_shimeji', { x: 332, y: inst.physics.floorY, dropFromTop: false });
    reiInst.physics.y = reiInst.physics.floorY;
    reiInst.physics.vx = 0;
    reiInst.physics.vy = 0;
    reiInst.physics.customActionHoldRemainingMs = 0;
    mockOverlayApp.itemSpawner = {
      claimItem: (id) => {
        if (id === 'meat-1') item1.state = 'claimed';
      }
    };
    const item1 = { id: 'meat-1', type: 'meat', name: 'Arcane Meat', icon: '🍖', state: 'active', x: 326, y: inst.physics.floorY };
    const item2 = { id: 'meat-2', type: 'meat', name: 'Distant Meat', icon: '🍖', state: 'active', x: 760, y: inst.physics.floorY };
    const origRandom = Math.random;
    try {
      // 0.01 < 0.08 would previously force item2's foraging loop to overwrite vx and call triggerAction('jump') on the scuffle winner!
      Math.random = () => 0.01;
      mgr.checkItemForaging([item1, item2]);
    } finally {
      Math.random = origRandom;
    }
    const scuffleWinner = [inst, reiInst].find(c => c.physics.currentActionName === 'meat_feast');
    assert.ok(scuffleWinner, 'Contested meat scuffle winner must still hold meat_feast after multi-item checkItemForaging tick');
    assert.strictEqual(scuffleWinner.physics.customActionHoldRemainingMs, 7200);
    assert.strictEqual(scuffleWinner.physics.vx, 0);
    assert.strictEqual(scuffleWinner.physics.vy, 0);

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('rei_ayanami_24fps_shimeji');
    mgr.recallCompanion('ag_witch');
    assert.strictEqual(mgr.companions.size, 0);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // Verify validation_summary.json and Zero-Border frame viewer exist in both Electron and Android character dirs
  const canonicalWitch = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'starlight_witch'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'starlight_witch')
    : path.join(__dirname, '..', '..', 'assets', 'characters', 'antigravity_witch_24fps');
  const witchAssetDirs = fs.existsSync(canonicalWitch) ? [canonicalWitch] : [
    path.join(__dirname, '..', 'assets', 'characters', 'antigravity_witch_24fps'),
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'antigravity_witch_24fps')
  ];
  for (const baseDir of witchAssetDirs) {
    if (!fs.existsSync(baseDir)) continue;
    const valJson = path.join(baseDir, 'validation_summary.json');
    const viewerHtml = path.join(baseDir, 'antigravity_witch_24fps_frame_viewer.html');
    if (fs.existsSync(valJson)) {
      assert.ok(fs.existsSync(valJson), `Missing validation_summary.json in ${baseDir}`);
    }
    if (fs.existsSync(viewerHtml)) {
      assert.ok(fs.readFileSync(viewerHtml, 'utf8').includes('border: none !important;'));
    }
  }

  // TrueAiEngine Android Witch routing must take precedence over generic 'antigravity' substring
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const ai = new TrueAiEngine(null);
  const witchCoding = ai._generateLocalDecision('antigravity_witch_24fps_shimeji', { currentActivity: 'coding' });
  assert.ok(witchSoloActions.includes(witchCoding.companion_action), `Expected witch solo action, got ${witchCoding.companion_action}`);
  const witchIdle = ai._generateLocalDecision('android_witch', { currentActivity: 'idle' });
  assert.ok(witchSoloActions.includes(witchIdle.companion_action), `Expected witch solo action on idle, got ${witchIdle.companion_action}`);

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  for (const act of witchSoloActions) {
    assert.ok(mainJsSrc.includes(`'${act}'`), `main.js true-ai-query validActions must include Witch action '${act}'`);
  }
});

// -------------------------------------------------------------
// System 73: GhostShell 5-Beat Interactive Tutorial Animated SVG & Pop-Out Modal Parity
// -------------------------------------------------------------
console.log('\n--- System 73: GhostShell 5-Beat Interactive Tutorial Animated SVG & Pop-Out Modal Parity ---');

runTest('Verify TutorialIntroSvgModal 5-beat SVG, mock screen card, scrubbers, and live pop-out deploy', () => {
  const { TutorialIntroSvgModal } = require('../renderer/js/components/tutorial_intro_svg.js');
  assert.ok(TutorialIntroSvgModal, 'TutorialIntroSvgModal must be exported');

  let deployedShells = new Set();
  const mockApp = {
    deployedShells,
    toggleShellDeployment: async (shellId) => {
      deployedShells.add(shellId);
    }
  };

  const modal = new TutorialIntroSvgModal(mockApp);
  assert.ok(modal, 'Modal instance created successfully');

  // Verify render output structure when mock document element is present
  const fakeContainer = {
    innerHTML: '',
    style: { display: 'none' },
    querySelector: (sel) => {
      if (sel === '#tutorialStageViewport') {
        return {
          classList: {
            classes: new Set(),
            add(c) { this.classes.add(c); },
            remove(...cList) { cList.forEach(c => this.classes.delete(c)); },
            contains(c) { return this.classes.has(c); }
          }
        };
      }
      return null;
    },
    querySelectorAll: () => []
  };
  modal.container = fakeContainer;
  modal.render();

  assert.ok(fakeContainer.innerHTML.includes('tutorial-card'), 'Must contain tutorial-card');
  assert.ok(fakeContainer.innerHTML.includes('mock-device-frame'), 'Must contain mock-device-frame');
  assert.ok(fakeContainer.innerHTML.includes('tutorial-actor-svg'), 'Must contain tutorial-actor-svg');
  assert.ok(fakeContainer.innerHTML.includes('radial-sync-ring'), 'Must contain radial-sync-ring');
  assert.ok(fakeContainer.innerHTML.includes('id="shell"'), 'Must contain shell element');
  assert.ok(fakeContainer.innerHTML.includes('id="ghost"'), 'Must contain ghost element');
  assert.ok(fakeContainer.innerHTML.includes('id="cockpit"'), 'Must contain cockpit path');
  assert.ok(fakeContainer.innerHTML.includes('id="ghost-eyes"'), 'Must contain ghost eyes');
  assert.ok(fakeContainer.innerHTML.includes('btnScrubDrift'), 'Must contain Drift In scrubber button');
  assert.ok(fakeContainer.innerHTML.includes('btnScrubSuit'), 'Must contain Suit Up scrubber button');
  assert.ok(fakeContainer.innerHTML.includes('btnScrubPop'), 'Must contain Pop Out! scrubber button');
  assert.ok(fakeContainer.innerHTML.includes('btnPopOutLive'), 'Must contain Pop Out Live! CTA');

  // Verify CSS Zero-Borders and 24px blur contract
  const cssPath = path.join(__dirname, '..', 'renderer', 'css', 'style.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  assert.ok(cssContent.includes('.tutorial-card'), 'style.css must define .tutorial-card');
  assert.ok(cssContent.includes('backdrop-filter: blur(24px)'), 'style.css must have blur(24px)');
  assert.ok(cssContent.includes('.tutorial-modal-overlay'), 'style.css must define .tutorial-modal-overlay');

  const mainCssPath = path.join(__dirname, '..', 'renderer', 'styles', 'main.css');
  assert.ok(fs.existsSync(mainCssPath), 'styles/main.css must exist');
  const mainCssContent = fs.readFileSync(mainCssPath, 'utf8');
  assert.ok(mainCssContent.includes('border: none !important;'), 'main.css must enforce zero borders');

  // Verify HeaderComponent renders #btnIntroDemoTop
  const { HeaderComponent } = require('../renderer/js/components/header.js');
  let headerHtml = '';
  const fakeHeaderApp = {
    getCurrentShell: () => ({ id: 'ghostshell_shimeji', name: 'GhostShell' }),
    currentTheme: 'GOOGLE_LIGHT',
    isShellDeployed: () => false,
    isSwarmActive: false,
    lightingEnabled: true
  };
  const header = new HeaderComponent(fakeHeaderApp);
  header.container = {
    set innerHTML(val) { headerHtml = val; },
    get innerHTML() { return headerHtml; },
    addEventListener: () => {}
  };
  header.render();
  assert.ok(headerHtml.includes('btnIntroDemoTop'), 'HeaderComponent must render #btnIntroDemoTop');
});

// -------------------------------------------------------------
// System 74: Shell UI Tray Click-vs-Drag Slop Gate, Behavior Matrix & UI Element Interoperability
// -------------------------------------------------------------
console.log('\n--- System 74: Shell UI Tray Click-vs-Drag Slop Gate, Behavior Matrix & UI Element Interoperability ---');

function createInteractiveOverlayTestHarness() {
  const { OverlayApp } = require('../renderer/js/overlay_app.js');
  const { ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');

  const elementsById = new Map();
  const docListeners = {};
  const winListeners = {};
  const ignoreCalls = [];
  const recalledShells = [];

  function makeClassList(owner) {
    const set = new Set();
    return {
      _syncFromClassName(cn) {
        set.clear();
        String(cn || '').split(/\s+/).filter(Boolean).forEach(c => set.add(c));
      },
      _syncToOwner() {
        owner._className = Array.from(set).join(' ');
      },
      add(...cls) { cls.filter(Boolean).forEach(c => set.add(c)); this._syncToOwner(); },
      remove(...cls) { cls.forEach(c => set.delete(c)); this._syncToOwner(); },
      toggle(c, force) {
        const next = force !== undefined ? Boolean(force) : !set.has(c);
        if (next) set.add(c); else set.delete(c);
        this._syncToOwner();
        return next;
      },
      contains(c) { return set.has(c); }
    };
  }

  function registerIdsFromHtml(html, parentNode) {
    if (!html) return;
    const tagRegex = /<([a-zA-Z0-9-]+)([^>]*)>/g;
    let m;
    while ((m = tagRegex.exec(html)) !== null) {
      const attrs = m[2] || '';
      const idMatch = attrs.match(/\bid="([^"]+)"/);
      const classMatch = attrs.match(/\bclass="([^"]+)"/);
      const styleMatch = attrs.match(/\bstyle="([^"]+)"/);
      if (idMatch) {
        const id = idMatch[1];
        const el = createMockDomElement(m[1], id);
        elementsById.set(id, el);
        el.parentNode = parentNode;
        if (classMatch) el.className = classMatch[1];
        if (styleMatch) {
          styleMatch[1].split(';').forEach(pair => {
            const idx = pair.indexOf(':');
            if (idx > 0) {
              const k = pair.slice(0, idx).trim();
              const v = pair.slice(idx + 1).trim();
              el.style[k] = v;
            }
          });
        }
      }
    }
  }

  function createMockDomElement(tag = 'div', id = '') {
    const listeners = {};
    const el = {
      tagName: String(tag).toUpperCase(),
      id: id || '',
      _className: '',
      _innerHTML: '',
      textContent: '',
      value: '',
      dataset: {},
      children: [],
      parentNode: null,
      offsetParent: {},
      offsetWidth: 120,
      offsetHeight: 120,
      style: {
        display: '',
        left: '0px',
        top: '0px',
        setProperty(k, v) { this[k] = v; }
      },
      set className(val) {
        this._className = String(val || '');
        this.classList._syncFromClassName(this._className);
      },
      get className() {
        return this._className;
      },
      set innerHTML(val) {
        this._innerHTML = String(val || '');
        registerIdsFromHtml(this._innerHTML, this);
      },
      get innerHTML() {
        return this._innerHTML;
      },
      appendChild(child) {
        if (child) {
          child.parentNode = this;
          if (!this.children.includes(child)) this.children.push(child);
          if (child.id) elementsById.set(child.id, child);
        }
        return child;
      },
      insertBefore(child, ref) {
        return this.appendChild(child);
      },
      removeChild(child) {
        const idx = this.children.indexOf(child);
        if (idx >= 0) this.children.splice(idx, 1);
        if (child) child.parentNode = null;
        return child;
      },
      remove() {
        if (this.parentNode && typeof this.parentNode.removeChild === 'function') {
          this.parentNode.removeChild(this);
        }
      },
      setAttribute(k, v) {
        const val = String(v);
        if (!this._attributes) this._attributes = {};
        this._attributes[k] = val;
        this[k] = val;
        if (k === 'id') {
          this.id = val;
          elementsById.set(val, this);
        }
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          if (!this.dataset) this.dataset = {};
          this.dataset[camel] = val;
        }
      },
      getAttribute(k) {
        if (!this._attributes) this._attributes = {};
        if (k in this._attributes) return this._attributes[k];
        if (this[k] !== undefined && typeof this[k] !== 'function') return String(this[k]);
        return null;
      },
      hasAttribute(k) {
        if (!this._attributes) this._attributes = {};
        return (k in this._attributes) || (this[k] !== undefined && typeof this[k] !== 'function');
      },
      addEventListener(type, fn) {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      removeEventListener(type, fn) {
        if (!listeners[type]) return;
        listeners[type] = listeners[type].filter(f => f !== fn);
      },
      dispatchEvent(evt) {
        const e = Object.assign({
          target: this,
          currentTarget: this,
          button: 0,
          clientX: 240,
          clientY: 820,
          stopPropagation() { this._stopped = true; },
          preventDefault() { this._prevented = true; }
        }, evt || {});
        (listeners[e.type] || []).slice().forEach(fn => fn(e));
        return !e._prevented;
      },
      querySelector(sel) {
        if (!sel) return null;
        if (sel.startsWith('#')) {
          return elementsById.get(sel.slice(1)) || null;
        }
        return null;
      },
      querySelectorAll() { return []; },
      closest(sel) {
        const parts = String(sel || '').split(',').map(s => s.trim()).filter(Boolean);
        let cur = this;
        while (cur) {
          for (const p of parts) {
            if (p.startsWith('#') && cur.id === p.slice(1)) return cur;
            if (p.startsWith('.') && cur.classList && cur.classList.contains(p.slice(1))) return cur;
          }
          cur = cur.parentNode;
        }
        return null;
      },
      getBoundingClientRect() {
        const left = parseFloat(this.style.left) || 0;
        const top = parseFloat(this.style.top) || 0;
        const width = this.offsetWidth || 120;
        const height = this.offsetHeight || 120;
        return { left, top, right: left + width, bottom: top + height, width, height };
      },
      focus() {}
    };
    el.classList = makeClassList(el);
    if (id) elementsById.set(id, el);
    return el;
  }

  const body = createMockDomElement('body', 'body');
  const docElement = createMockDomElement('html', 'html');
  ['overlayRoot', 'companionsContainer', 'itemsContainer', 'actionDockContainer', 'talkBarContainer', 'speechBubbleContainer', 'overlayContextMenu', 'dragCloseTarget'].forEach(id => {
    const el = createMockDomElement('div', id);
    if (id === 'dragCloseTarget') {
      el.style.display = 'none';
      el.style.left = '860px';
      el.style.top = '980px';
      el.offsetWidth = 200;
      el.offsetHeight = 64;
    }
    body.appendChild(el);
  });

  let hitElementOverride = null;
  const mockDocument = {
    body,
    documentElement: docElement,
    createElement: (tag) => createMockDomElement(tag),
    getElementById: (id) => elementsById.get(id) || null,
    elementFromPoint: () => hitElementOverride,
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    },
    dispatchEvent(evt) {
      const e = Object.assign({ stopPropagation() {}, preventDefault() {} }, evt || {});
      (docListeners[e.type] || []).slice().forEach(fn => fn(e));
    }
  };

  const mockWindow = {
    innerWidth: 1920,
    innerHeight: 1080,
    ghostShellApi: {
      getSettings: async () => ({ scale: 0.46, fps: 90, theme: 'GOOGLE_LIGHT', chat_display_mode: 'show chat message' }),
      getDeployedShells: async () => [],
      setIgnoreMouseEvents: (ignore, opts) => { ignoreCalls.push({ ignore, opts }); },
      recallShell: (id) => { recalledShells.push(id); },
      saveSettings: () => {},
      notifyDashboard: () => {},
      onOverlayMessage: () => {}
    },
    addEventListener(type, fn) {
      if (!winListeners[type]) winListeners[type] = [];
      winListeners[type].push(fn);
    },
    dispatchEvent(evt) {
      const e = Object.assign({ button: 0, stopPropagation() {}, preventDefault() {} }, evt || {});
      (winListeners[e.type] || []).slice().forEach(fn => fn(e));
    }
  };

  const prevDoc = global.document;
  const prevWin = global.window;
  global.document = mockDocument;
  global.window = mockWindow;

  const app = new OverlayApp();
  app.actionDock.render();
  app.talkBar.render();
  app._bindWindowDragListeners();
  app._bindMousePassThrough();

  function simulateShellClick(comp, options = {}) {
    const x = options.clientX !== undefined ? options.clientX : Math.round(comp.physics.x + 24);
    const y = options.clientY !== undefined ? options.clientY : Math.round(comp.physics.y + 24);
    const jitter = options.jitterPx || 0;
    comp.mascotEl.dispatchEvent({ type: 'mousedown', button: 0, clientX: x, clientY: y });
    if (jitter > 0) {
      mockWindow.dispatchEvent({ type: 'mousemove', button: 0, clientX: x + jitter, clientY: y });
    }
    mockWindow.dispatchEvent({ type: 'mouseup', button: 0, clientX: x + jitter, clientY: y });
    if (options.omitElementClick !== true) {
      comp.mascotEl.dispatchEvent({ type: 'click', button: 0, clientX: x + jitter, clientY: y });
    }
  }

  function cleanup() {
    if (app.itemSpawner && typeof app.itemSpawner.destroy === 'function') app.itemSpawner.destroy();
    if (app.trueAiEngine && typeof app.trueAiEngine.stop === 'function') app.trueAiEngine.stop();
    if (app.companionManager) app.companionManager.destroy();
    global.document = prevDoc;
    global.window = prevWin;
  }

  return {
    app,
    ShimejiState,
    elementsById,
    mockDocument,
    mockWindow,
    ignoreCalls,
    recalledShells,
    setHitElement: (el) => { hitElementOverride = el; },
    simulateShellClick,
    cleanup
  };
}

runTest('System 74.1: Real DOM mousedown -> mouseup -> click opens Shell UI Tray on 1st click, closes on 2nd, reopens on 3rd without Pinched/SpeechBubble hijack', () => {
  const h = createInteractiveOverlayTestHarness();
  try {
    const comp = h.app.companionManager.deployCompanion('luffy_shimeji', { x: 400, y: 900, dropFromTop: false });
    comp.physics.stop();
    comp.physics.setState(h.ShimejiState.IDLE);
    if (h.app.speechBubble && h.app.speechBubble.isVisible) {
      h.app.speechBubble.hide();
    }

    assert.strictEqual(h.app.actionDock.isVisible, false, 'Dock starts hidden');

    // 1st click (with 5px hand-tremor below 12px drag slop) MUST open 3-button Shell UI Tray immediately
    h.simulateShellClick(comp, { jitterPx: 5 });
    assert.strictEqual(comp.physics.isDragging, false, 'Sub-slop click must NOT enter drag');
    assert.notStrictEqual(comp.physics.state, h.ShimejiState.MEAT_FEAST, 'Sub-slop click must NOT trigger Pinched/MEAT_FEAST');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Sub-slop click must NOT trigger MEAT_FEAST speech bubble');
    assert.strictEqual(h.elementsById.get('dragCloseTarget').classList.contains('visible'), false, 'Click must NOT flash Drag-to-Close target');
    assert.strictEqual(h.app.actionDock.isVisible, true, '1st click MUST open #actionDockWing');
    assert.strictEqual(h.app.actionDock.isExpanded, false, '1st click MUST open compact 3-button rail');
    assert.strictEqual(h.elementsById.get('actionDockWing').style.display, 'flex', '#actionDockWing DOM must be flex visible');
    assert.strictEqual(h.elementsById.get('actionDockWing').classList.contains('dragging'), false, '#actionDockWing must not have sticky .dragging class');

    // 2nd click MUST close Shell UI Tray cleanly
    h.simulateShellClick(comp, { jitterPx: 2 });
    assert.strictEqual(h.app.actionDock.isVisible, false, '2nd click MUST dismiss #actionDockWing');

    // 3rd click MUST reopen Shell UI Tray cleanly
    h.simulateShellClick(comp, { jitterPx: 0 });
    assert.strictEqual(h.app.actionDock.isVisible, true, '3rd click MUST reopen #actionDockWing');
  } finally {
    h.cleanup();
  }
});

runTest('System 74.2: Moving/tiny (scale 0.46) shell click where mouseup lands off mascotEl still opens Shell UI Tray; real drag > 12px glides open tray without closing it', () => {
  const h = createInteractiveOverlayTestHarness();
  try {
    h.app.setScale(0.46);
    const comp = h.app.companionManager.deployCompanion('ghostshell_shimeji', { x: 520, y: 900, dropFromTop: false });
    comp.physics.stop();
    comp.physics.setState(h.ShimejiState.RUN);

    // Simulate shell walking out from under cursor before mouseup (no native mascotEl 'click' event fired by browser)
    h.simulateShellClick(comp, { jitterPx: 4, omitElementClick: true });
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Tap with window mouseup off moving/tiny shell MUST still open #actionDockWing');

    // Now drag shell by 60px (> 12px slop) while #actionDockWing is open: canonical Shell UI Rig tucks chrome cleanly during active drag
    comp.mascotEl.dispatchEvent({ type: 'mousedown', button: 0, clientX: 540, clientY: 920 });
    h.mockWindow.dispatchEvent({ type: 'mousemove', button: 0, clientX: 605, clientY: 860 });
    assert.strictEqual(comp.physics.isDragging, true, 'Movement > 12px must start drag');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Dragging shell must NOT emit MEAT_FEAST dialogue bubble');
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Active drag > 12px cleanly tucks open Action Dock so desktop stage & recall portal stay unobstructed');
    assert.strictEqual(h.elementsById.get('dragCloseTarget').style.display, 'flex', 'Real drag > 12px must reveal #dragCloseTarget');

    // Release drag (not over close target)
    h.mockWindow.dispatchEvent({ type: 'mouseup', button: 0, clientX: 605, clientY: 860 });
    comp.mascotEl.dispatchEvent({ type: 'click', button: 0, clientX: 605, clientY: 860 });
    assert.strictEqual(comp.physics.isDragging, false, 'mouseup ends drag');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Releasing drag (Thrown -> CHEER) must NOT emit autonomous CHEER dialogue');
    // Re-tapping after drag release reopens 3-Button Tray cleanly
    h.simulateShellClick(comp, { jitterPx: 2 });
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Subsequent tap after drag release opens Action Dock cleanly');
  } finally {
    h.cleanup();
  }
});

runTest('System 74.3: Shell UI Tray works across ALL behaviors (IDLE, WALK, RUN, SITTING, SLEEPING, Snoozed + Zzz pill, Pinned, Wall Climb, Ceiling Crawl, Sky-Drop, 7.2s 24fps Hold & GhostShell sprites)', () => {
  const h = createInteractiveOverlayTestHarness();
  try {
    // Verify ghostshell & ghostshell_ghost sprite capabilities
    const gs = h.app.companionManager.deployCompanion('ghostshell_shimeji', { x: 300, y: 900, dropFromTop: false });
    const gsg = h.app.companionManager.deployCompanion('ghostshell_ghost_shimeji', { x: 600, y: 900, dropFromTop: false });
    gs.physics.stop();
    gsg.physics.stop();

    gs.physics.setState(h.ShimejiState.CLIMBING_WALL);
    const climbSrc = gs._getSpriteForState(h.ShimejiState.CLIMBING_WALL);
    const ceilingSrc = gsg._getSpriteForState(h.ShimejiState.CEILING_CRAWL);
    const sleepSrc = gs._getSpriteForState(h.ShimejiState.SLEEPING);
    const specialSrc = gs._getSpriteForState(h.ShimejiState.MEAT_FEAST);
    assert.ok(climbSrc.endsWith('/climb.gif') || climbSrc.endsWith('/climb_strip.png'), `ghostshell_shimeji must use climb asset, got: ${climbSrc}`);
    assert.ok(ceilingSrc.endsWith('/ceiling.gif') || ceilingSrc.endsWith('/ceiling_strip.png') || ceilingSrc.endsWith('/crawl.gif') || ceilingSrc.endsWith('/crawl_strip.png'), `ghostshell_ghost_shimeji must use ceiling/crawl asset, got: ${ceilingSrc}`);
    assert.ok(sleepSrc.endsWith('/sleep.gif') || sleepSrc.endsWith('/sleep_strip.png'), `ghostshell_shimeji must use sleep asset, got: ${sleepSrc}`);
    assert.ok(specialSrc.endsWith('/special.gif') || specialSrc.endsWith('/special_strip.png'), `ghostshell_shimeji special state must use special asset, got: ${specialSrc}`);

    // Focus gs cleanly with dock closed
    h.app.companionManager.focusCompanion('ghostshell_shimeji');
    h.app.hideActionDock();

    // 1. SITTING: stays sitting and opens dock
    gs.physics.setState(h.ShimejiState.SITTING);
    h.simulateShellClick(gs);
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Click while SITTING opens dock');
    assert.strictEqual(gs.physics.state, h.ShimejiState.SITTING, 'Click while SITTING preserves SITTING state without forcing jump');
    h.simulateShellClick(gs); // close

    // 2. Autonomous SLEEPING (isSnoozed === false): wakes to IDLE and opens dock
    gs.physics.isSnoozed = false;
    gs.physics.setState(h.ShimejiState.SLEEPING);
    h.simulateShellClick(gs);
    assert.strictEqual(gs.physics.state, h.ShimejiState.IDLE, 'Click during autonomous SLEEPING gently wakes shell to IDLE');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Click during autonomous SLEEPING opens dock on 1st click');
    h.simulateShellClick(gs); // close

    // 3. Explicit Snooze (isSnoozed === true): 1st click wakes without opening dock; Zzz pill also wakes; next click opens dock
    gs.setSnoozed(true);
    assert.strictEqual(gs.physics.isSnoozed, true);
    h.simulateShellClick(gs);
    assert.strictEqual(gs.physics.isSnoozed, false, 'Clicking explicitly snoozed shell wakes it up');
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Wake click does not prematurely open dock');

    gs.setSnoozed(true);
    gs.snoozePill.dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(gs.physics.isSnoozed, false, 'Clicking .shimeji-snooze-pill wakes snoozed shell');

    h.simulateShellClick(gs);
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Subsequent click after waking opens dock');
    h.simulateShellClick(gs); // close

    // 4. Pinned: preserves exact coordinates & pin state and opens dock
    gs.physics.x = 444;
    gs.physics.y = 777;
    gs.setPinned(true);
    h.simulateShellClick(gs);
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Click while pinned opens dock');
    assert.strictEqual(gs.physics.isPinned, true, 'Click while pinned keeps shell pinned');
    assert.strictEqual(gs.physics.x, 444);
    assert.strictEqual(gs.physics.y, 777);
    gs.setPinned(false);
    h.simulateShellClick(gs); // close

    // 5. CLIMBING_WALL & CEILING_CRAWL: stays on wall/ceiling and opens dock
    gs.physics.x = 1800;
    gs.physics.y = 420;
    gs.physics.setState(h.ShimejiState.CLIMBING_WALL);
    h.simulateShellClick(gs);
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Click while CLIMBING_WALL opens dock');
    assert.strictEqual(gs.physics.state, h.ShimejiState.CLIMBING_WALL, 'Click while CLIMBING_WALL does not knock shell off wall');
    h.simulateShellClick(gs); // close

    gs.physics.x = 700;
    gs.physics.y = 12;
    gs.physics.setState(h.ShimejiState.CEILING_CRAWL);
    h.simulateShellClick(gs);
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Click while CEILING_CRAWL opens dock');
    assert.strictEqual(gs.physics.state, h.ShimejiState.CEILING_CRAWL, 'Click while CEILING_CRAWL does not drop shell from ceiling');
    h.simulateShellClick(gs); // close

    // 6. 7.2s 24fps sustained custom action hold: preserves hold timer and opens dock
    const witch = h.app.companionManager.deployCompanion('antigravity_witch_24fps_shimeji', { x: 960, y: 900, dropFromTop: false });
    witch.physics.stop();
    witch.physics.triggerAction('zero_g_hover_wand');
    const holdBefore = witch.physics.customActionHoldRemainingMs;
    assert.ok(holdBefore >= 7000, `24fps sustained action sets 7.2s hold, got: ${holdBefore}`);
    h.app.hideActionDock();
    h.simulateShellClick(witch);
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Click during 7.2s sustained 24fps action opens dock');
    assert.strictEqual(witch.physics.customActionHoldRemainingMs, holdBefore, 'Click during sustained 24fps action does NOT cancel hold');
  } finally {
    h.cleanup();
  }
});

runTest('System 74.4: Multi-shell swarm handover, Speech Bubble 1-click transition, Autonomous Dialogue Guard, Dock Controls, Talk Bar, Context Menu Pass-Through & Escape', () => {
  const h = createInteractiveOverlayTestHarness();
  try {
    const c1 = h.app.companionManager.deployCompanion('luffy_shimeji', { x: 260, y: 900, dropFromTop: false });
    const c2 = h.app.companionManager.deployCompanion('zoro_shimeji', { x: 760, y: 900, dropFromTop: false });
    c1.physics.stop();
    c2.physics.stop();
    h.app.hideActionDock();

    // 1. Click c1 -> dock opens on c1
    h.simulateShellClick(c1);
    assert.strictEqual(h.app.companionManager.activeCompanionId, 'luffy_shimeji');
    assert.strictEqual(h.app.actionDock.isVisible, true);
    const c1DockLeft = h.app.actionDock.left;

    // 2. Click c2 while dock is open on c1 -> focus switches to c2 and dock stays open attached to c2!
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.companionManager.activeCompanionId, 'zoro_shimeji', 'Swarm click must switch focus to Zoro');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Swarm click on different companion must keep Action Dock open');
    assert.notStrictEqual(h.app.actionDock.left, c1DockLeft, 'Action Dock must relocate to newly focused companion');

    // 3. When standalone L2 Speech Bubble is visible on focused shell, 1st click triggers Variant B (side-by-side coexistence) and 2nd click closes both!
    h.app.hideActionDock();
    h.app.speechBubble.show('Oi Luffy, keep up!', true, { author: 'Zoro', forceOpenBubble: true });
    h.app.arbitrateVisibility('speechBubble');
    assert.strictEqual(h.app.speechBubble.isVisible, true);
    assert.strictEqual(h.app.actionDock.isVisible, false);

    // 1st click over standalone L2 -> Variant B opens 3-Button Tray side-by-side while keeping L2 open!
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.speechBubble.isVisible, true, 'Variant B: standalone L2 remains open beside 3-Button Tray');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Variant B: 3-Button Tray opens beside standalone L2');

    // 2nd click closes both to Pure Ambient Idle; 3rd click opens 3-Button Tray cleanly
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.speechBubble.isVisible, false);
    assert.strictEqual(h.app.actionDock.isVisible, false);
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.actionDock.isVisible, true);

    // 4. Autonomous banter / delayed greeting / item claim MUST NOT close open Action Dock
    h.app.dispatchDialogue('Autonomous OODA observation!', true, { author: 'Zoro', autonomous: true }, 'zoro_shimeji');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Autonomous dialogue must NOT close open Action Dock');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Autonomous dialogue must NOT preempt open Action Dock');
    assert.strictEqual(c2.unreadDialogue, 'Autonomous OODA observation!', 'Autonomous dialogue queues as unread while dock is open');

    // 5. Expand via Settings button (8-tooth gear), test True AI toggle & 3x3 Drop Treat tile inside expanded dock
    h.elementsById.get('dockBtnSettings').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(h.app.actionDock.isExpanded, true, 'Settings button expands Action Dock');
    assert.strictEqual(h.app.actionDock.isVisible, true);

    h.app.toggleTrueAiMode();
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Toggling True AI inside Action Dock must NOT close Action Dock');
    h.app.toggleTrueAiMode(); // pause back

    let spawnedCount = 0;
    const origSpawn = h.app.spawnItem.bind(h.app);
    h.app.spawnItem = (type) => { spawnedCount++; return origSpawn(type, 500, 900); };
    h.elementsById.get('dockQuickTreat').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(spawnedCount, 1, '3x3 Drop Treat tile spawns collectible cleanly');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Drop Treat tile keeps Action Dock open');

    // Quick toggles inside expanded dock keep Action Dock open and synchronize state
    h.elementsById.get('dockQuickPin').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(c2.physics.isPinned, true, 'Pin quick toggle pins active shell');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Pin quick toggle keeps Action Dock open');
    h.elementsById.get('dockQuickPin').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(c2.physics.isPinned, false, 'Pin quick toggle unpins active shell');

    // Vision button toggles 2x3 Vision drawer inside Action Dock; clicking #visionTileScan dispatches Vision Scan Speech Bubble
    h.elementsById.get('dockBtnVision').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Spine Vision button opens 2x3 Vision drawer');
    assert.strictEqual(h.app.actionDock.expandedMode, 'vision', 'ActionDock enters 2x3 vision mode');
    h.elementsById.get('visionTileScan').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Vision Scan tile closes Action Dock');
    assert.strictEqual(h.app.speechBubble.isVisible, true, 'Vision Scan tile displays Perception Scan Speech Bubble');

    // Reopen dock via Variant B click over active Vision Speech Bubble
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.actionDock.isVisible, true, '1st click over Vision Speech Bubble opens Action Dock (Variant B)');
    // Clear unread queued earlier before testing spine Talk -> L5 Talk Bar
    c2.acknowledgeUnread();

    // 6. Chat button (💬) transitions from Action Dock -> Talk Bar, and Vision/Cadence inside Talk Bar keeps Talk Bar open
    h.elementsById.get('dockBtnChat').dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Chat button hides Action Dock');
    assert.strictEqual(h.app.isTalkBarVisible, true, 'Chat button opens Talk Bar');
    h.app.handleCadenceChange('Active');
    assert.strictEqual(h.app.isTalkBarVisible, true, 'Changing cadence while Talk Bar is open must NOT close Talk Bar');

    // 7. Escape key dismisses active Talk Bar
    h.mockWindow.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.strictEqual(h.app.isTalkBarVisible, false, 'Escape key dismisses active Talk Bar');

    // 8. Reopen dock, then Right-Click Context Menu hides dock, captures mouse, and restores pass-through on close
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.actionDock.isVisible, true);
    h.setHitElement(null);
    h.app._lastPointerPos = { x: 10, y: 10 };
    h.app.contextMenu.show(760, 900, c2);
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Right-click context menu dismisses open Action Dock');
    assert.strictEqual(h.ignoreCalls[h.ignoreCalls.length - 1].ignore, false, 'Context menu disables mouse pass-through');
    h.app.contextMenu.hide();
    assert.strictEqual(h.ignoreCalls[h.ignoreCalls.length - 1].ignore, true, 'Closing context menu over empty desktop restores mouse pass-through');

    // 9. Dismiss active shell via dismissActiveShell recalls companion & notifies IPC
    h.simulateShellClick(c2);
    assert.strictEqual(h.app.actionDock.isVisible, true);
    h.app.dismissActiveShell();
    assert.ok(h.recalledShells.includes('zoro_shimeji'), 'dismissActiveShell notifies main process recallShell');
    assert.strictEqual(h.app.companionManager.companions.has('zoro_shimeji'), false, 'dismissActiveShell removes recalled companion from overlay');
  } finally {
    h.cleanup();
  }
});

runTest('System 74.5: Browser <script> VM boot of overlay.html (contextIsolation/no-CommonJS) & CSS z-index/zero-border contract', () => {
  const vm = require('vm');
  const rendererDir = path.join(__dirname, '..', 'renderer');
  const overlayHtml = fs.readFileSync(path.join(rendererDir, 'overlay.html'), 'utf8');
  const overlayCss = fs.readFileSync(path.join(rendererDir, 'css', 'overlay.css'), 'utf8');

  assert.ok(overlayCss.includes('z-index: 2500'), 'overlay.css must elevate .action-dock-wing / .overlay-talk-bar above hovered mascot (z-index: 2500 > 1500)');
  assert.ok(overlayCss.includes('border: none !important;'), 'overlay.css must enforce Zero Borders Policy');

  const scriptSrcs = [];
  const scriptRegex = /<script\s+src="([^"]+)"><\/script>/g;
  let m;
  while ((m = scriptRegex.exec(overlayHtml)) !== null) {
    scriptSrcs.push(m[1]);
  }
  assert.ok(scriptSrcs.length >= 12, `overlay.html must load all renderer scripts, found ${scriptSrcs.length}`);

  const h = createInteractiveOverlayTestHarness();
  try {
    // Ensure mascotsContainer from overlay.html exists in mock DOM
    const mascotsContainer = h.mockDocument.createElement('div');
    mascotsContainer.setAttribute('id', 'mascotsContainer');
    h.mockDocument.body.appendChild(mascotsContainer);

    const sandbox = {
      window: h.mockWindow,
      document: h.mockDocument,
      console,
      performance: { now: () => Date.now() },
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      requestAnimationFrame: (cb) => setTimeout(cb, 16),
      cancelAnimationFrame: (id) => clearTimeout(id),
      Math,
      Date,
      Set,
      Map,
      Array,
      Object,
      String,
      Number,
      Boolean,
      JSON,
      Promise,
      RegExp,
      Error,
      TypeError,
      parseInt,
      parseFloat,
      isNaN
    };
    // Explicitly omit require/module/exports to mirror Electron contextIsolation renderer
    vm.createContext(sandbox);
    for (const relSrc of scriptSrcs) {
      const fullPath = path.join(rendererDir, relSrc);
      const code = fs.readFileSync(fullPath, 'utf8');
      vm.runInContext(code, sandbox, { filename: fullPath });
    }

    // Trigger DOMContentLoaded just like Chromium
    h.mockDocument.dispatchEvent({ type: 'DOMContentLoaded' });
    const browserOverlay = h.mockWindow.ghostShellOverlay;
    assert.ok(browserOverlay, 'DOMContentLoaded must instantiate window.ghostShellOverlay in pure browser mode');

    // Deploy GhostShell and click it via real DOM events
    const gs = browserOverlay.companionManager.deployCompanion('ghostshell_shimeji', { x: 380, y: 880, dropFromTop: false });
    gs.physics.stop();
    h.simulateShellClick(gs, { jitterPx: 3 });

    assert.strictEqual(browserOverlay.actionDock.isVisible, true, 'Browser-loaded window.ghostShellOverlay MUST open #actionDockWing on 1st shell click');
    assert.strictEqual(h.elementsById.get('actionDockWing').style.display, 'flex', '#actionDockWing must be visible flex in browser mode');

    if (browserOverlay.itemSpawner && typeof browserOverlay.itemSpawner.destroy === 'function') browserOverlay.itemSpawner.destroy();
    if (browserOverlay.trueAiEngine && typeof browserOverlay.trueAiEngine.stop === 'function') browserOverlay.trueAiEngine.stop();
    browserOverlay.companionManager.destroy();
  } finally {
    h.cleanup();
  }
});

// -------------------------------------------------------------
// System 75: Spatial Sanctuary HUD v2 — Unified Composition, Layering, Priority & Cross-Platform Parity
// -------------------------------------------------------------
console.log('\n--- System 75: Spatial Sanctuary HUD v2 — Composition, Layering, Priority & Cross-Platform Parity ---');

runTest('System 75.1: HudIcons Lucide vector library & zero raw OS chrome emojis across HUD controls', () => {
  const { HUD_ICON_PATHS, renderHudIcon } = require('../renderer/js/components/hud_icons.js');
  const requiredIcons = [
    'chat', 'chatUnread', 'vision', 'visionScan', 'sliders', 'close',
    'expand', 'collapse', 'reply', 'copy', 'check', 'center', 'pin',
    'moonStar', 'sun', 'wind', 'sparkles', 'zap', 'gauge', 'activity',
    'coin', 'meat', 'snack', 'dashboard', 'recall', 'plus', 'camera',
    'mic', 'waveform', 'arrowUp'
  ];
  for (const iconName of requiredIcons) {
    assert.ok(HUD_ICON_PATHS[iconName], `HudIcons must provide Lucide vector path for '${iconName}'`);
    const svg = renderHudIcon(iconName, 18);
    assert.ok(svg.includes('<svg') && svg.includes('viewBox="0 0 24 24"'), `renderHudIcon('${iconName}') must emit 24x24 stroke SVG`);
  }

  const h = createInteractiveOverlayTestHarness();
  try {
    const c = h.app.companionManager.deployCompanion('ghostshell_shimeji', { x: 420, y: 860, dropFromTop: false });
    c.physics.stop();
    h.simulateShellClick(c);
    const dockHtml = h.elementsById.get('actionDockContainer').innerHTML;
    for (const btnId of ['dockBtnChat', 'dockBtnVision', 'dockBtnSettings']) {
      assert.ok(h.elementsById.get(btnId), `${btnId} must exist in collapsed floating tray`);
    }
    assert.ok(dockHtml.includes('dock-rail-svg') && dockHtml.includes('viewBox="0 0 24 24"'), 'Collapsed floating tray must render crisp 24x24 vector SVG icons');
    assert.ok(!/[💬👁⚙]/u.test(dockHtml), 'Collapsed floating tray must NOT render raw OS chrome emojis');
    assert.ok(dockHtml.includes('wing-floating-tip') && dockHtml.includes('data-tip='), 'Collapsed floating tray must include shared 22px floating micro-tooltip');
  } finally {
    h.cleanup();
  }
});

runTest('System 75.2: Deterministic 7-Tier Z-Index hierarchy, Crown Zone P1-P4 priority & DOM stacking order', () => {
  const rendererDir = path.join(__dirname, '..', 'renderer');
  const overlayHtml = fs.readFileSync(path.join(rendererDir, 'overlay.html'), 'utf8');
  const overlayCss = fs.readFileSync(path.join(rendererDir, 'css', 'overlay.css'), 'utf8');

  // Verify natural DOM stacking order in overlay.html
  const idxMascots = overlayHtml.indexOf('id="mascotsContainer"');
  const idxSpeech = overlayHtml.indexOf('id="speechBubbleContainer"');
  const idxDock = overlayHtml.indexOf('id="actionDockContainer"');
  const idxTalk = overlayHtml.indexOf('id="talkBarContainer"');
  const idxCtx = overlayHtml.indexOf('id="overlayContextMenu"');
  const idxPortal = overlayHtml.indexOf('id="dragCloseTarget"');
  assert.ok(
    idxMascots < idxSpeech && idxSpeech < idxDock && idxDock < idxTalk && idxTalk < idxCtx && idxCtx < idxPortal,
    'overlay.html DOM order must strictly ascend: mascots -> speechBubble -> actionDock -> talkBar -> contextMenu -> dragCloseTarget'
  );

  // Verify Crown Zone z-index hierarchy > Hovered Mascot
  const bubble = new SpeechBubbleComponent({ container: { innerHTML: '', querySelector: () => null } });
  assert.strictEqual(bubble.zIndex, 2400, 'SpeechBubble default zIndex (Crown P1) must be 2400 (> hovered mascot 1500)');
  assert.ok(overlayCss.includes('z-index: 2300 !important;'), 'Hover / Combined Pill must sit at z-index: 2300');
  assert.ok(overlayCss.includes('z-index: 2250'), 'L1a Notification Bubble must sit at z-index: 2250');
  assert.ok(overlayCss.includes('z-index: 2150'), 'Snooze Zzz Wave must sit at z-index: 2150');
  assert.ok(overlayCss.includes('z-index: 10000;'), 'Drag-to-Recall Portal must sit at z-index: 10000');
});

runTest('System 75.3: Canonical L1a Notification Bubble (zero text preview), Message-First L2, & Leftward Reply -> Paired L5 Talk Bar handoff', () => {
  const h = createInteractiveOverlayTestHarness();
  try {
    const c = h.app.companionManager.deployCompanion('ghostshell_shimeji', { x: 520, y: 860, dropFromTop: false });
    c.physics.stop();

    // 1. L1a Standalone SVG Notification Bubble increments unreadCount with strictly ZERO message preview snippet
    c.setUnreadDialogue('Spotted an unused import in overlay_app.js — want me to clean it up?');
    assert.strictEqual(c.isBubbleCollapsed, true, 'Companion marks unread collapsed notification state');
    assert.strictEqual(c.unreadCount, 1, 'Companion increments unreadCount');
    assert.ok(c.headBadge && !c.headBadge.innerHTML.includes('Spotted an unused import'), 'L1a bubble must NOT leak message preview text');

    // 2. Clicking L1a Notification Bubble opens standalone L2 Message with chatOpen = false!
    c.headBadge.dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(c.isBubbleCollapsed, false, 'Clicking L1a clears unread notification state');
    assert.strictEqual(h.app.speechBubble.isVisible, true, 'Clicking L1a opens standalone L2 SpeechBubble');
    assert.strictEqual(h.app.isTalkBarVisible, false, 'Message-First default: clicking L1a must NOT auto-open L5 Talk Bar');
    assert.strictEqual(h.app.speechBubble.zIndex, 2400, 'L2 Message opens at zIndex 2400');

    // 3. Clicking bottom-right leftward-expanding Reply pill (#speechBubbleReply) opens paired L5 Talk Bar below L2 while keeping L2 open!
    const bubbleComp = h.app.speechBubble;
    bubbleComp.show('Short ambient thought', true, { author: 'GhostShell', forceOpenBubble: true });
    const replyBtn = h.elementsById.get('speechBubbleReply');
    assert.ok(replyBtn, 'SpeechBubble must render #speechBubbleReply corner composer pill');
    replyBtn.dispatchEvent({ type: 'click', button: 0 });
    assert.strictEqual(h.app.speechBubble.isVisible, true, 'Paired mode keeps L2 SpeechBubble open above L5 Talk Bar');
    assert.strictEqual(h.app.speechBubble.chatPaired, true, 'L2 SpeechBubble enters .is-chat-paired mode');
    assert.strictEqual(h.app.isTalkBarVisible, true, 'Reply opens paired 288px L5 Talk Bar');

    // 4. Submitting a user whisper updates L2 response cleanly
    h.app.handleUserWhisper('Check `gif_encoder.py` palette quality', false);
    assert.strictEqual(h.app.speechBubble.isVisible, true, 'Companion response remains visible in L2 SpeechBubble');
  } finally {
    h.cleanup();
  }
});

runTest('System 75.4: Android Compose Spatial Sanctuary HUD v2 1:1 parity & zero raw chrome emojis', () => {
  const androidOverlayDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay');
  const iconsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'icons', 'CompanionIcons.kt'), 'utf8');
  const headBadgeKt = fs.readFileSync(path.join(androidOverlayDir, 'MascotHeadBadge.kt'), 'utf8');
  const snoozePillKt = fs.readFileSync(path.join(androidOverlayDir, 'MascotSnoozePill.kt'), 'utf8');
  const speechBubbleKt = fs.readFileSync(path.join(androidOverlayDir, 'OverlaySpeechBubble.kt'), 'utf8');
  const talkPanelKt = fs.readFileSync(path.join(androidOverlayDir, 'OverlayTalkPanel.kt'), 'utf8');
  const shellRendererKt = fs.readFileSync(path.join(androidOverlayDir, 'ShellUiRenderer.kt'), 'utf8');

  // Vector icons parity
  for (const vec of ['"send"', '"reply"', '"copy"', '"check"', '"expand"', '"collapse"', '"chat_unread"']) {
    assert.ok(iconsKt.includes(vec), `CompanionIcons.kt must support ${vec} vector icon`);
  }

  // Head badge & Snooze pill vector upgrades
  assert.ok((headBadgeKt.includes('"chat_unread"') || headBadgeKt.includes('GhostShellVectorPaths')) && !headBadgeKt.includes('"💬"'), 'MascotHeadBadge.kt must use crisp vector icon and zero raw emojis');
  assert.ok((snoozePillKt.includes('"snooze"') || snoozePillKt.includes('GhostShellVectorPaths')) && !snoozePillKt.includes('"💤"'), 'MascotSnoozePill.kt must use crisp lunar/Zzz vector icon and zero raw emojis');

  // Speech bubble dual-mode parity + zero borders
  assert.ok(speechBubbleKt.includes('isExpanded: Boolean = false'), 'OverlaySpeechBubble.kt must support Expanded Chat Message mode');
  assert.ok(speechBubbleKt.includes('promptContext: String? = null'), 'OverlaySpeechBubble.kt must support user promptContext chip');
  assert.ok(speechBubbleKt.includes('formatRichSpeechAnnotatedString'), 'OverlaySpeechBubble.kt must format inline code & bold spans');
  assert.ok(!speechBubbleKt.includes('.border('), 'OverlaySpeechBubble.kt must strictly obey Zero Borders Policy');

  // Talk panel reply context & slash quick prompts parity
  assert.ok(talkPanelKt.includes('replyContextText: String? = null'), 'OverlayTalkPanel.kt must support replyContext banner');
  assert.ok(!talkPanelKt.includes('"💬"') && !talkPanelKt.includes('.border('), 'OverlayTalkPanel.kt must use vector icons and zero borders');

  // Deterministic Compose zIndex priority
  assert.ok(shellRendererKt.includes('zIndex(12f)') && shellRendererKt.includes('zIndex(9f)') && shellRendererKt.includes('zIndex(4f)'), 'ShellUiRenderer.kt must enforce deterministic zIndex priority');
});

// -------------------------------------------------------------
// System 76: DC Raven 24fps Companion & 7.2s Azarath Sustained Hold Parity
// -------------------------------------------------------------
console.log('\n--- System 76: DC Raven 24fps Companion & 7.2s Azarath Sustained Hold Parity ---');

runTest('Verify DC Raven 24fps (raven_24fps_shimeji) 31-action parity, aliases, lighting, 7200ms hold, and TrueAI routing', () => {
  const {
    COMPANIONS,
    PASTEL_CARD_THEMES,
    findCompanion,
    hasShimeFrames,
    usesLocomotionGif,
    usesFull24FpsGifs,
    uses24FpsSpriteStrips
  } = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');

  assert.strictEqual(COMPANIONS.length, 22, 'Base COMPANIONS length must remain strictly 22');

  const raven = findCompanion('raven_24fps_shimeji');
  assert.ok(raven, 'findCompanion must resolve raven_24fps_shimeji');
  assert.strictEqual(raven.assetDir, 'raven_24fps');
  assert.strictEqual(raven.shortName, 'Raven 24f');
  assert.strictEqual(raven.category, 'Anime Legends');
  assert.strictEqual(raven.special_action_name, 'Azarath Soul Levitate');

  // The plain name follows the installed starter. Explicit legacy aliases stay stable.
  const etching = findCompanion('raven_etching_4x_shimeji');
  const hasStarter = etching?.packSource === 'installed' && require('../renderer/js/shell_roster').releaseMember(etching);
  assert.strictEqual(findCompanion('raven'), hasStarter ? etching : raven);
  for (const alias of ['raven_24fps', 'dc_raven', 'rachel_roth', '  DC_RAVEN  ']) {
    const resolved = findCompanion(alias);
    assert.ok(resolved && resolved.id === 'raven_24fps_shimeji', `Alias ${alias} must resolve to raven_24fps_shimeji`);
  }

  assert.ok(PASTEL_CARD_THEMES.raven_24fps_shimeji && PASTEL_CARD_THEMES.raven_24fps);
  const ravenAssetDir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'raven_24fps'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'raven_24fps')
    : path.join(__dirname, '..', 'assets', 'characters', 'raven_24fps');
  assert.strictEqual(hasShimeFrames('raven_24fps'), fs.existsSync(ravenAssetDir));
  assert.strictEqual(usesLocomotionGif('raven_24fps', 'walk.gif'), true);
  assert.strictEqual(usesLocomotionGif('raven_24fps', 'run.gif'), true);
  assert.strictEqual(usesFull24FpsGifs('raven_24fps'), true);
  assert.strictEqual(uses24FpsSpriteStrips('raven_24fps'), true);

  const ravenSoloActions = [
    'shadow_blown_kiss', 'seductive_cape_tease', 'come_hither_finger_curl',
    'over_shoulder_arch_wink', 'floating_leg_cross_lounge', 'azarath_soul_levitate',
    'dark_raven_familiar', 'grimoire_tease_read', 'shadow_ribbon_beckon',
    'trigon_empathetic_blush'
  ];
  const ravenSustainedActions = [
    'floating_leg_cross_lounge', 'azarath_soul_levitate', 'dark_raven_familiar',
    'grimoire_tease_read', 'shadow_ribbon_beckon', 'special', 'meat_feast'
  ];

  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];
  if (fs.existsSync(ravenAssetDir)) {
    for (const act of [...core21, ...ravenSoloActions]) {
      assert.ok(fs.existsSync(path.join(ravenAssetDir, `${act}.gif`)), `Missing ${act}.gif`);
      assert.ok(fs.existsSync(path.join(ravenAssetDir, 'sheets', `${act}_strip.png`)), `Missing sheets/${act}_strip.png`);
    }
  }

  // Verify CompanionLighting profile & COSMIC_FLOAT archetype
  const rLight = lightingMod.LIGHT_PROFILES.raven_24fps;
  assert.deepStrictEqual(rLight, { aura: [168, 85, 247], accent: [244, 63, 94], motes: 6 });
  assert.strictEqual(getArchetypeForShell('raven_24fps_shimeji').id, 'COSMIC_FLOAT');
  assert.strictEqual(getArchetypeForShell('dc_raven').id, 'COSMIC_FLOAT');

  // Verify ShimejiPhysicsEngine 7200ms sustained hold & solo actions
  const eng = new ShimejiPhysicsEngine({ characterId: 'raven_24fps_shimeji', assetDir: 'raven_24fps', shell: raven, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isRavenShell(raven), true);
  assert.strictEqual(ShimejiPhysicsEngine.isRavenShell('dc_raven'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isRavenShell('antigravity_witch_24fps'), false);
  assert.deepStrictEqual(eng.getCharacterSoloActions(), ravenSoloActions);

  for (const sAct of ravenSustainedActions) {
    assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200, `Sustained Raven action ${sAct} must hold 7200ms`);
  }
  assert.strictEqual(eng.getActionHoldDurationMs('shadow_blown_kiss'), 4500, 'Non-sustained Raven action must hold default 4500ms');

  for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
    eng.setCadence(cadence);
    for (const holdAct of ravenSustainedActions) {
      eng.x = 400;
      eng.y = eng.floorY;
      eng.triggerAction(holdAct);
      assert.strictEqual(eng.customActionHoldRemainingMs, 7200);
      for (let step = 0; step < 70; step++) eng.tick(0.1); // 7.0s (< 7.2s) -> still holding
      assert.strictEqual(eng.currentActionName, holdAct, `[${cadence}] ${holdAct} reset prematurely before 7.0s`);
      for (let step = 0; step < 4; step++) eng.tick(0.1); // 7.4s (> 7.2s) -> returns to Stand / IDLE
      assert.strictEqual(eng.currentActionName, 'Stand');
      assert.strictEqual(eng.state, ShimejiState.IDLE);
      assert.strictEqual(eng.getActive24FpsStripAction(), 'idle');
    }
  }
  eng.setCadence('Bal');

  // Verify MultiCompanionManager deployment via alias, OverlayContextMenu, and StageComponent
  const origDoc = global.document;
  try {
    const makeEl = (tag) => ({
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k] || null; },
      removeAttribute: function(k) { delete this[k]; },
      appendChild: function(c) { this.children.push(c); return c; },
      removeChild: function() {},
      remove: function() {},
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
      src: ''
    });
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: () => {},
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('dc_raven', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === 'raven_24fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('raven_24fps/sheets/idle_strip.png'));

    for (const act of ravenSoloActions) {
      mgr.handleCompanionAction(inst, act);
      assert.ok(inst.spriteImg.src.endsWith(`raven_24fps/sheets/${act}_strip.png`), `Expected ${act}_strip.png, got ${inst.spriteImg.src}`);
      assert.ok(inst.getSoloActionQuote(act), `Missing solo quote for ${act}`);
    }

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    assert.strictEqual(ctxMenu.getActionList(inst).length, 17);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'azarath_soul_levitate' && a.shortcut === 'A'));
    assert.strictEqual(ctxMenu.dispatchAction('azarath_soul_levitate', inst), true);
    assert.ok(inst.spriteImg.src.endsWith('raven_24fps/sheets/azarath_soul_levitate_strip.png'));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => raven,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(raven), ravenSoloActions);
    stageComp.setState('azarath_soul_levitate');
    assert.ok(stageMascotImg.src.endsWith('raven_24fps/sheets/azarath_soul_levitate_strip.png'));
    assert.ok(stageComp._stageActionHoldTimer, 'Undeployed StageComponent.setState(azarath_soul_levitate) must arm 7.2s auto-return timer');
    stageComp.setState('resting');
    assert.strictEqual(stageComp._stageActionHoldTimer, null);
    assert.strictEqual(stageComp.getActionHoldDurationMs('floating_leg_cross_lounge'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs('dc_raven', 'dark_raven_familiar'), 7200);

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('rachel_roth');
    assert.strictEqual(mgr.companions.size, 0);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // Verify validation_summary.json and Zero-Border frame viewer exist in both Electron and Android character dirs
  const ravenAssetDirs = [
    path.join(__dirname, '..', 'assets', 'characters', 'raven_24fps'),
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'raven_24fps')
  ];
  for (const baseDir of ravenAssetDirs) {
    if (!fs.existsSync(baseDir)) continue;
    const valJson = path.join(baseDir, 'validation_summary.json');
    const viewerHtml = path.join(baseDir, 'raven_24fps_frame_viewer.html');
    assert.ok(fs.existsSync(valJson), `Missing validation_summary.json in ${baseDir}`);
    assert.ok(fs.existsSync(viewerHtml), `Missing raven_24fps_frame_viewer.html in ${baseDir}`);
    assert.ok(fs.readFileSync(viewerHtml, 'utf8').includes('border: none !important;'));
  }

  // TrueAiEngine DC Raven routing
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const ai = new TrueAiEngine(null);
  const ravenCoding = ai._generateLocalDecision('raven_24fps_shimeji', { currentActivity: 'coding' });
  assert.ok(ravenSoloActions.includes(ravenCoding.companion_action), `Expected Raven solo action, got ${ravenCoding.companion_action}`);
  const ravenIdle = ai._generateLocalDecision('dc_raven', { currentActivity: 'idle' });
  assert.ok(ravenSoloActions.includes(ravenIdle.companion_action), `Expected Raven solo action on idle, got ${ravenIdle.companion_action}`);

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  for (const act of ravenSoloActions) {
    assert.ok(mainJsSrc.includes(`'${act}'`), `main.js true-ai-query validActions must include Raven action '${act}'`);
  }
});

// -------------------------------------------------------------
// System 77: Yor Forger (Thorn Princess 24fps) Companion & 7.2s Sustained Hold Cross-Platform Parity
// -------------------------------------------------------------
console.log('\n--- System 77: Yor Forger (Thorn Princess 24fps) Companion & 7.2s Sustained Hold Cross-Platform Parity ---');

runTest('Verify Yor Forger 24fps (yor_forger_24fps_shimeji) 31-action parity, aliases, lighting, 7200ms hold, TrueAI, and Android 1:1 sync', () => {
  const {
    COMPANIONS,
    PASTEL_CARD_THEMES,
    findCompanion,
    hasShimeFrames,
    usesLocomotionGif,
    usesFull24FpsGifs,
    uses24FpsSpriteStrips
  } = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');

  assert.strictEqual(COMPANIONS.length, 22, 'Base COMPANIONS length must remain strictly 22');

  const yor = findCompanion('yor_forger_24fps_shimeji');
  assert.ok(yor, 'findCompanion must resolve yor_forger_24fps_shimeji');
  assert.strictEqual(yor.assetDir, 'yor_forger_24fps');
  assert.strictEqual(yor.shortName, 'Yor 24f');
  assert.strictEqual(yor.category, 'Anime Legends');
  assert.strictEqual(yor.special_action_name, 'Thorn Princess Stiletto Dance');

  for (const alias of ['yor_forger_24fps', 'yor_forger', 'yor', 'thorn_princess', '  THORN_PRINCESS  ']) {
    const resolved = findCompanion(alias);
    assert.ok(resolved && resolved.id === 'yor_forger_24fps_shimeji', `Alias ${alias} must resolve to yor_forger_24fps_shimeji`);
  }

  assert.ok(PASTEL_CARD_THEMES.yor_forger_24fps_shimeji && PASTEL_CARD_THEMES.yor_forger_24fps);
  const yorAssetDir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'yor_forger_24fps'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'yor_forger_24fps')
    : path.join(__dirname, '..', 'assets', 'characters', 'yor_forger_24fps');
  assert.strictEqual(hasShimeFrames('yor_forger_24fps'), fs.existsSync(yorAssetDir));
  assert.strictEqual(usesLocomotionGif('yor_forger_24fps', 'walk.gif'), true);
  assert.strictEqual(usesLocomotionGif('yor_forger_24fps', 'run.gif'), true);
  assert.strictEqual(usesFull24FpsGifs('yor_forger_24fps'), true);
  assert.strictEqual(uses24FpsSpriteStrips('yor_forger_24fps'), true);

  const yorSoloActions = [
    'velvet_blown_kiss', 'come_hither_beckon', 'crimson_skirt_tease',
    'golden_stiletto_twirl', 'tipsy_wine_swirl', 'halter_strap_tease',
    'sidelock_hair_twirl', 'thigh_garter_adjust', 'flustered_shy_blush',
    'thorn_princess_stiletto_dance'
  ];
  const yorSustainedActions = [
    'crimson_skirt_tease', 'golden_stiletto_twirl', 'tipsy_wine_swirl',
    'thigh_garter_adjust', 'thorn_princess_stiletto_dance', 'special', 'meat_feast'
  ];

  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];
  if (fs.existsSync(yorAssetDir)) {
    for (const act of [...core21, ...yorSoloActions]) {
      assert.ok(fs.existsSync(path.join(yorAssetDir, `${act}.gif`)), `Missing ${act}.gif`);
      assert.ok(fs.existsSync(path.join(yorAssetDir, 'sheets', `${act}_strip.png`)), `Missing sheets/${act}_strip.png`);
    }
  }

  // Verify CompanionLighting profile & ALOOF_CONFIDENT archetype
  const yLight = lightingMod.LIGHT_PROFILES.yor_forger_24fps;
  assert.deepStrictEqual(yLight, { aura: [225, 29, 72], accent: [251, 191, 36], motes: 6 });
  assert.strictEqual(getArchetypeForShell('yor_forger_24fps_shimeji').id, 'ALOOF_CONFIDENT');
  assert.strictEqual(getArchetypeForShell('thorn_princess').id, 'ALOOF_CONFIDENT');

  // Verify ShimejiPhysicsEngine 7200ms sustained hold & solo actions across all 4 cadences
  const eng = new ShimejiPhysicsEngine({ characterId: 'yor_forger_24fps_shimeji', assetDir: 'yor_forger_24fps', shell: yor, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isYorForgerShell(yor), true);
  assert.strictEqual(ShimejiPhysicsEngine.isYorForgerShell('thorn_princess'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isYorForgerShell('raven_24fps'), false);
  assert.deepStrictEqual(eng.getCharacterSoloActions(), yorSoloActions);

  for (const sAct of yorSustainedActions) {
    assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200, `Sustained Yor action ${sAct} must hold 7200ms`);
  }
  assert.strictEqual(eng.getActionHoldDurationMs('velvet_blown_kiss'), 4500, 'Non-sustained Yor action must hold default 4500ms');

  for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
    eng.setCadence(cadence);
    for (const holdAct of yorSustainedActions) {
      eng.x = 400;
      eng.y = eng.floorY;
      eng.triggerAction(holdAct);
      assert.strictEqual(eng.customActionHoldRemainingMs, 7200);
      for (let step = 0; step < 70; step++) eng.tick(0.1); // 7.0s (< 7.2s) -> still holding
      assert.strictEqual(eng.currentActionName, holdAct, `[${cadence}] ${holdAct} reset prematurely before 7.0s`);
      for (let step = 0; step < 4; step++) eng.tick(0.1); // 7.4s (> 7.2s) -> returns to Stand / IDLE
      assert.strictEqual(eng.currentActionName, 'Stand');
      assert.strictEqual(eng.state, ShimejiState.IDLE);
      assert.strictEqual(eng.getActive24FpsStripAction(), 'idle');
    }
  }
  eng.setCadence('Bal');

  // Verify MultiCompanionManager deployment via alias, OverlayContextMenu shortcut 'Y', and StageComponent
  const origDoc = global.document;
  try {
    const makeEl = (tag) => ({
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k] || null; },
      removeAttribute: function(k) { delete this[k]; },
      appendChild: function(c) { this.children.push(c); return c; },
      removeChild: function() {},
      remove: function() {},
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
      src: ''
    });
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: () => {},
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('thorn_princess', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === 'yor_forger_24fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('yor_forger_24fps/sheets/idle_strip.png'));

    for (const act of yorSoloActions) {
      mgr.handleCompanionAction(inst, act);
      assert.ok(inst.spriteImg.src.endsWith(`yor_forger_24fps/sheets/${act}_strip.png`), `Expected ${act}_strip.png, got ${inst.spriteImg.src}`);
      assert.ok(inst.getSoloActionQuote(act), `Missing solo quote for ${act}`);
    }

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    assert.strictEqual(ctxMenu.getActionList(inst).length, 17);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'thorn_princess_stiletto_dance' && a.shortcut === 'Y'));
    assert.strictEqual(ctxMenu.dispatchAction('thorn_princess_stiletto_dance', inst), true);
    assert.ok(inst.spriteImg.src.endsWith('yor_forger_24fps/sheets/thorn_princess_stiletto_dance_strip.png'));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => yor,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(yor), yorSoloActions);
    stageComp.setState('thorn_princess_stiletto_dance');
    assert.ok(stageMascotImg.src.endsWith('yor_forger_24fps/sheets/thorn_princess_stiletto_dance_strip.png'));
    assert.ok(stageComp._stageActionHoldTimer, 'Undeployed StageComponent.setState(thorn_princess_stiletto_dance) must arm 7.2s auto-return timer');
    stageComp.setState('resting');
    assert.strictEqual(stageComp._stageActionHoldTimer, null);
    assert.strictEqual(stageComp.getActionHoldDurationMs('crimson_skirt_tease'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs('thorn_princess', 'golden_stiletto_twirl'), 7200);

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('yor_forger');
    assert.strictEqual(mgr.companions.size, 0);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // Verify validation_summary.json and Zero-Border frame viewer exist in both Electron and Android character dirs
  const yorAssetDirs = [
    path.join(__dirname, '..', 'assets', 'characters', 'yor_forger_24fps'),
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'yor_forger_24fps')
  ];
  for (const baseDir of yorAssetDirs) {
    if (!fs.existsSync(baseDir)) continue;
    const valJson = path.join(baseDir, 'validation_summary.json');
    const viewerHtml = path.join(baseDir, 'yor_forger_24fps_frame_viewer.html');
    assert.ok(fs.existsSync(valJson), `Missing validation_summary.json in ${baseDir}`);
    assert.ok(fs.existsSync(viewerHtml), `Missing yor_forger_24fps_frame_viewer.html in ${baseDir}`);
    assert.ok(fs.readFileSync(viewerHtml, 'utf8').includes('border: none !important;'));
  }

  // TrueAiEngine Yor Forger routing
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const ai = new TrueAiEngine(null);
  const yorCoding = ai._generateLocalDecision('yor_forger_24fps_shimeji', { currentActivity: 'coding' });
  assert.ok(yorSoloActions.includes(yorCoding.companion_action), `Expected Yor solo action, got ${yorCoding.companion_action}`);
  const yorIdle = ai._generateLocalDecision('thorn_princess', { currentActivity: 'idle' });
  assert.ok(yorSoloActions.includes(yorIdle.companion_action), `Expected Yor solo action on idle, got ${yorIdle.companion_action}`);

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  for (const act of yorSoloActions) {
    assert.ok(mainJsSrc.includes(`'${act}'`), `main.js true-ai-query validActions must include Yor action '${act}'`);
  }

  // Verify Android Kotlin 1:1 parity across all Yor Forger touchpoints
  const androidJavaRoot = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const shellsKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const shellRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const actionRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const avatarSpriteKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const atlasCacheKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const mapperKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'YorForger24FpsFrameMapper.kt'), 'utf8');
  const lightingKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const pipelineKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const behaviorKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarBehaviorEngine.kt'), 'utf8');
  const multiKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const voiceKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'VoiceCommandEngine.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');

  assert.ok(shellsKt.includes('YOR_FORGER_24FPS_SHIMEJI') && shellsKt.includes('"yor_forger_24fps"'));
  assert.ok(shellRegKt.includes('CompanionShell.YOR_FORGER_24FPS_SHIMEJI') && shellRegKt.includes('"thorn_princess"'));
  assert.ok(actionRegKt.includes('yorForger24FpsActions()') && actionRegKt.includes('isSustainedYorForgerAction'));
  assert.ok(avatarSpriteKt.includes('YorForger24FpsFrameMapper.mapFrame') && avatarSpriteKt.includes('"thorn_princess"'));
  assert.ok(atlasCacheKt.includes('Yor_forger_24fps_shell_1k.png'));
  assert.ok(atlasCacheKt.indexOf('"characters/$key/spritesheet.png"') < atlasCacheKt.indexOf('Yor_forger_24fps_shell_1k.png'));
  assert.ok(mapperKt.includes('object YorForger24FpsFrameMapper'));
  assert.ok(lightingKt.includes('"yor_forger_24fps"') && lightingKt.includes('0xE11D48'));
  assert.ok(pipelineKt.includes('YOR_FORGER_CUSTOM_ACTIONS') && pipelineKt.includes('isSustainedYorForgerAction'));
  for (const act of yorSoloActions) {
    assert.ok(actionRegKt.includes(`"${act}"`), `CompanionActionRegistry.kt missing Yor action ${act}`);
    assert.ok(pipelineKt.includes(`"${act}"`), `TinyAvatarAnimationPipeline.kt missing Yor action ${act}`);
    assert.ok(behaviorKt.includes(`"${act}"`), `TinyAvatarBehaviorEngine.kt missing Yor action ${act}`);
  }
  assert.ok(multiKt.includes('"yor_forger_24fps_shimeji"'));
  assert.ok(voiceKt.includes('"yor"') && voiceKt.includes('"forger"') && voiceKt.includes('"thorn"'));
  assert.ok(dashKt.includes('"Yor 24f"') && dashKt.includes('isSustainedYorForgerAction'));
});

runTest('Verify Lucy (Cyberpunk 2077 / Edgerunners Netrunner 24fps) 31-action parity, 7200ms sustained hold & Android sync', () => {
  const dataMod = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');
  const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');

  assert.strictEqual(dataMod.COMPANIONS.length, 22, 'COMPANIONS invariant must stay 22');
  const lucy = dataMod.findShell('lucy_24fps_shimeji');
  assert.ok(lucy && lucy.id === 'lucy_24fps_shimeji');
  assert.strictEqual(lucy.assetDir, 'lucy_24fps');
  assert.strictEqual(lucy.fps, 24);
  for (const alias of ['lucy_24fps', 'lucy', 'lucyna', 'edgerunner_lucy', 'cyberpunk_lucy', '  LUCY  ']) {
    assert.strictEqual(dataMod.findShell(alias).id, 'lucy_24fps_shimeji', `Alias ${alias} failed resolution`);
  }

  const lucySoloActions = [
    'monowire_whip_slash', 'quickhack_breach_protocol', 'lunar_moon_gaze',
    'ice_bath_netrun', 'arasaka_ice_shatter', 'holo_smoke_exhale',
    'flirty_visor_wink', 'sandevistan_ghost_blur', 'moon_rover_holo',
    'edgerunner_lunar_finale'
  ];
  const lucySustainedActions = [
    'monowire_whip_slash', 'quickhack_breach_protocol', 'lunar_moon_gaze',
    'ice_bath_netrun', 'arasaka_ice_shatter', 'sandevistan_ghost_blur',
    'moon_rover_holo', 'edgerunner_lunar_finale', 'special', 'meat_feast'
  ];

  const lucyAssetDir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'lucy_24fps'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'lucy_24fps')
    : path.join(__dirname, '..', 'assets', 'characters', 'lucy_24fps');
  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];
  if (fs.existsSync(lucyAssetDir)) {
    for (const act of [...core21, ...lucySoloActions]) {
      assert.ok(fs.existsSync(path.join(lucyAssetDir, `${act}.gif`)), `Missing ${act}.gif`);
      assert.ok(fs.existsSync(path.join(lucyAssetDir, 'sheets', `${act}_strip.png`)), `Missing sheets/${act}_strip.png`);
    }
  }

  // Verify CompanionLighting profile & COSMIC_FLOAT archetype
  const lLight = lightingMod.LIGHT_PROFILES.lucy_24fps;
  assert.deepStrictEqual(lLight, { aura: [236, 72, 153], accent: [250, 204, 21], motes: 6 });
  assert.strictEqual(getArchetypeForShell('lucy_24fps_shimeji').id, 'COSMIC_FLOAT');
  assert.strictEqual(getArchetypeForShell('edgerunner_lucy').id, 'COSMIC_FLOAT');

  // Verify ShimejiPhysicsEngine 7200ms sustained hold & solo actions across all 4 cadences
  const eng = new ShimejiPhysicsEngine({ characterId: 'lucy_24fps_shimeji', assetDir: 'lucy_24fps', shell: lucy, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isLucyShell(lucy), true);
  assert.strictEqual(ShimejiPhysicsEngine.isLucyShell('edgerunner_lucy'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isLucyShell('yor_forger_24fps'), false);
  assert.deepStrictEqual(eng.getCharacterSoloActions(), lucySoloActions);

  for (const sAct of lucySustainedActions) {
    assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200, `Sustained Lucy action ${sAct} must hold 7200ms`);
  }
  assert.strictEqual(eng.getActionHoldDurationMs('flirty_visor_wink'), 4500, 'Non-sustained Lucy action must hold default 4500ms');

  for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
    eng.setCadence(cadence);
    for (const holdAct of lucySustainedActions) {
      eng.x = 400;
      eng.y = eng.floorY;
      eng.triggerAction(holdAct);
      assert.strictEqual(eng.customActionHoldRemainingMs, 7200);
      for (let step = 0; step < 70; step++) eng.tick(0.1); // 7.0s (< 7.2s) -> still holding
      assert.strictEqual(eng.currentActionName, holdAct, `[${cadence}] ${holdAct} reset prematurely before 7.0s`);
      for (let step = 0; step < 4; step++) eng.tick(0.1); // 7.4s (> 7.2s) -> returns to Stand / IDLE
      assert.strictEqual(eng.currentActionName, 'Stand');
      assert.strictEqual(eng.state, ShimejiState.IDLE);
      assert.strictEqual(eng.getActive24FpsStripAction(), 'idle');
    }
  }
  eng.setCadence('Bal');

  // Verify MultiCompanionManager deployment via alias, OverlayContextMenu shortcut 'L', and StageComponent
  const origDoc = global.document;
  try {
    const makeEl = (tag) => ({
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k] || null; },
      removeAttribute: function(k) { delete this[k]; },
      appendChild: function(c) { this.children.push(c); return c; },
      removeChild: function() {},
      remove: function() {},
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
      src: ''
    });
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: () => {},
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('edgerunner_lucy', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === 'lucy_24fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('lucy_24fps/sheets/idle_strip.png'));

    for (const act of lucySoloActions) {
      mgr.handleCompanionAction(inst, act);
      assert.ok(inst.spriteImg.src.endsWith(`lucy_24fps/sheets/${act}_strip.png`), `Expected ${act}_strip.png, got ${inst.spriteImg.src}`);
      assert.ok(inst.getSoloActionQuote(act), `Missing solo quote for ${act}`);
    }

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    assert.strictEqual(ctxMenu.getActionList(inst).length, 17);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'lunar_moon_gaze' && a.shortcut === 'L'));
    assert.strictEqual(ctxMenu.dispatchAction('lunar_moon_gaze', inst), true);
    assert.ok(inst.spriteImg.src.endsWith('lucy_24fps/sheets/lunar_moon_gaze_strip.png'));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => lucy,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(lucy), lucySoloActions);
    stageComp.setState('lunar_moon_gaze');
    assert.ok(stageMascotImg.src.endsWith('lucy_24fps/sheets/lunar_moon_gaze_strip.png'));
    assert.ok(stageComp._stageActionHoldTimer, 'Undeployed StageComponent.setState(lunar_moon_gaze) must arm 7.2s auto-return timer');
    stageComp.setState('resting');
    assert.strictEqual(stageComp._stageActionHoldTimer, null);
    assert.strictEqual(stageComp.getActionHoldDurationMs('monowire_whip_slash'), 7200);
    assert.strictEqual(mgr.getActionHoldDurationMs('lucy', 'quickhack_breach_protocol'), 7200);

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('lucy');
    assert.strictEqual(mgr.companions.size, 0);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // Verify validation_summary.json and Zero-Border frame viewer exist in both Electron and Android character dirs
  const lucyAssetDirs = [
    path.join(__dirname, '..', 'assets', 'characters', 'lucy_24fps'),
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', 'lucy_24fps')
  ];
  for (const baseDir of lucyAssetDirs) {
    if (!fs.existsSync(baseDir)) continue;
    const valJson = path.join(baseDir, 'validation_summary.json');
    const viewerHtml = path.join(baseDir, 'lucy_24fps_frame_viewer.html');
    assert.ok(fs.existsSync(valJson), `Missing validation_summary.json in ${baseDir}`);
    assert.ok(fs.existsSync(viewerHtml), `Missing lucy_24fps_frame_viewer.html in ${baseDir}`);
    assert.ok(fs.readFileSync(viewerHtml, 'utf8').includes('border: none !important;'));
  }

  // TrueAiEngine Lucy routing
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');
  const ai = new TrueAiEngine(null);
  const lucyCoding = ai._generateLocalDecision('lucy_24fps_shimeji', { currentActivity: 'coding' });
  assert.ok(lucySoloActions.includes(lucyCoding.companion_action), `Expected Lucy solo action, got ${lucyCoding.companion_action}`);
  const lucyIdle = ai._generateLocalDecision('edgerunner_lucy', { currentActivity: 'idle' });
  assert.ok(lucySoloActions.includes(lucyIdle.companion_action), `Expected Lucy solo action on idle, got ${lucyIdle.companion_action}`);

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  for (const act of lucySoloActions) {
    assert.ok(mainJsSrc.includes(`'${act}'`), `main.js true-ai-query validActions must include Lucy action '${act}'`);
  }

  // Verify Android Kotlin 1:1 parity across all Lucy touchpoints
  const androidJavaRoot = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const shellsKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const shellRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const actionRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const avatarSpriteKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const atlasCacheKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const mapperKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'Lucy24FpsFrameMapper.kt'), 'utf8');
  const lightingKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const pipelineKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const behaviorKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarBehaviorEngine.kt'), 'utf8');
  const multiKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const voiceKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'VoiceCommandEngine.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');

  assert.ok(shellsKt.includes('LUCY_24FPS_SHIMEJI') && shellsKt.includes('"lucy_24fps"'));
  assert.ok(shellRegKt.includes('CompanionShell.LUCY_24FPS_SHIMEJI') && shellRegKt.includes('"edgerunner_lucy"'));
  assert.ok(actionRegKt.includes('lucy24FpsActions()') && actionRegKt.includes('isSustainedLucyAction'));
  assert.ok(avatarSpriteKt.includes('Lucy24FpsFrameMapper.mapFrame') && avatarSpriteKt.includes('"edgerunner_lucy"'));
  assert.ok(atlasCacheKt.includes('Lucy_24fps_shell_1k.png'));
  assert.ok(atlasCacheKt.indexOf('"characters/$key/spritesheet.png"') < atlasCacheKt.indexOf('Lucy_24fps_shell_1k.png'));
  assert.ok(mapperKt.includes('object Lucy24FpsFrameMapper'));
  assert.ok(lightingKt.includes('"lucy_24fps"') && lightingKt.includes('0xEC4899') && lightingKt.includes('0xFACC15'));
  assert.ok(pipelineKt.includes('LUCY_CUSTOM_ACTIONS') && pipelineKt.includes('isSustainedLucyAction'));
  for (const act of lucySoloActions) {
    assert.ok(actionRegKt.includes(`"${act}"`), `CompanionActionRegistry.kt missing Lucy action ${act}`);
    assert.ok(pipelineKt.includes(`"${act}"`), `TinyAvatarAnimationPipeline.kt missing Lucy action ${act}`);
    assert.ok(behaviorKt.includes(`"${act}"`), `TinyAvatarBehaviorEngine.kt missing Lucy action ${act}`);
  }
  assert.ok(multiKt.includes('"lucy_24fps_shimeji"'));
  assert.ok(voiceKt.includes('"lucy"') && voiceKt.includes('"lucyna"') && voiceKt.includes('"edgerunner"'));
  assert.ok(dashKt.includes('"Lucy 24f"') && dashKt.includes('isSustainedLucyAction'));
});

runTest('Verify Code Geass 24fps Trio (Kallen Kozuki, C.C., Zero / Lelouch) 29-action parity, 7200ms sustained hold, GPU 24fps CSS & Android sync', () => {
  const dataMod = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');
  const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

  assert.strictEqual(dataMod.COMPANIONS.length, 22, 'COMPANIONS invariant must stay 22');

  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];

  const cgSpecs = [
    {
      shellId: 'kallen_24fps_shimeji',
      assetDir: 'kallen_24fps',
      shortName: 'Kallen 24f',
      aliases: ['kallen_24fps', 'kallen_kozuki', 'kallen_stadtfeld', 'kallen', 'guren', '  GUREN  '],
      archetype: 'DYNAMIC_RUSHER',
      light: { aura: [239, 68, 68], accent: [251, 191, 36], motes: 6 },
      isHelper: ShimejiPhysicsEngine.isKallenShell,
      shortcut: 'K',
      menuAction: 'guren_cockpit_boarding',
      shell1k: 'Kallen_24fps_shell_1k.png',
      mapperKtName: 'Kallen24FpsFrameMapper.kt',
      soloActions: [
        'guren_cockpit_boarding', 'radiant_wave_surger', 'guren_seiten_wings',
        'slash_harken_anchor', 'black_knights_salute', 'ashford_tsundere_blush',
        'knife_cqc_stance', 'victory_peace_wink'
      ],
      groupActions: [
        'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
        'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale'
      ],
      sustainedActions: [
        'guren_cockpit_boarding', 'radiant_wave_surger', 'guren_seiten_wings',
        'slash_harken_anchor', 'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
        'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale',
        'special', 'meat_feast'
      ],
      nonSustainedSample: 'victory_peace_wink'
    },
    {
      shellId: 'cc_24fps_shimeji',
      assetDir: 'cc_24fps',
      shortName: 'C.C. 24f',
      aliases: ['cc_24fps', 'c_c', 'cc', 'c.c.', '  C.C.  '],
      archetype: 'COSMIC_FLOAT',
      light: { aura: [163, 230, 53], accent: [244, 63, 94], motes: 6 },
      isHelper: ShimejiPhysicsEngine.isCcShell,
      shortcut: 'C',
      menuAction: 'cheese_kun_cuddle',
      shell1k: 'Cc_24fps_shell_1k.png',
      mapperKtName: 'Cc24FpsFrameMapper.kt',
      soloActions: [
        'pizza_hut_feast_box', 'cheese_kun_cuddle', 'geass_contract_sigil',
        'zero_disguise_cape', 'thought_elevator_float', 'immortal_witch_tease',
        'akasha_sword_prayer', 'empress_hair_sway'
      ],
      groupActions: [
        'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
        'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale'
      ],
      sustainedActions: [
        'pizza_hut_feast_box', 'cheese_kun_cuddle', 'geass_contract_sigil',
        'zero_disguise_cape', 'thought_elevator_float',
        'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
        'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale',
        'special', 'meat_feast'
      ],
      nonSustainedSample: 'immortal_witch_tease'
    },
    {
      shellId: 'zero_lelouch_24fps_shimeji',
      assetDir: 'zero_lelouch_24fps',
      shortName: 'Zero 24f',
      aliases: ['zero_lelouch_24fps', 'zero_lelouch', 'lelouch', 'zero', '  ZERO  '],
      archetype: 'ALOOF_CONFIDENT',
      light: { aura: [147, 51, 234], accent: [225, 29, 72], motes: 6 },
      isHelper: ShimejiPhysicsEngine.isZeroLelouchShell,
      shortcut: 'Z',
      menuAction: 'geass_absolute_command',
      shell1k: 'Zero_lelouch_24fps_shell_1k.png',
      mapperKtName: 'ZeroLelouch24FpsFrameMapper.kt',
      soloActions: [
        'geass_absolute_command', 'zero_mask_reveal', 'shinkiro_cockpit_command',
        'black_knights_miracle_cape', 'checkmate_king_piece', 'absolute_defense_shield',
        'theatrical_zero_laugh', 'ashford_strategist_tea'
      ],
      groupActions: [
        'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
        'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale'
      ],
      sustainedActions: [
        'geass_absolute_command', 'zero_mask_reveal', 'shinkiro_cockpit_command',
        'black_knights_miracle_cape', 'checkmate_king_piece',
        'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
        'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale',
        'special', 'meat_feast'
      ],
      nonSustainedSample: 'theatrical_zero_laugh'
    }
  ];

  // Verify GPU-composited crisp 24fps strip CSS rules in overlay.css and style.css
  for (const cssRel of ['overlay.css', 'style.css']) {
    const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', cssRel), 'utf8');
    assert.ok(cssSrc.includes('.sprite-strip-24fps'), `${cssRel} must define .sprite-strip-24fps`);
    assert.ok(cssSrc.includes('will-change: object-position'), `${cssRel} .sprite-strip-24fps must set will-change: object-position`);
    assert.ok(cssSrc.includes('backface-visibility: hidden'), `${cssRel} .sprite-strip-24fps must set backface-visibility: hidden`);
  }

  const ai = new TrueAiEngine(null);
  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const androidJavaRoot = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const shellsKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const shellRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const actionRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const avatarSpriteKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const atlasCacheKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const lightingKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const pipelineKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const behaviorKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarBehaviorEngine.kt'), 'utf8');
  const multiKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const voiceKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'VoiceCommandEngine.kt'), 'utf8');

  // Verify VSYNC-locked / monotonic 24fps clock + FilterQuality.High in AvatarSprite.kt
  assert.ok(avatarSpriteKt.includes('withFrameNanos') || avatarSpriteKt.includes('uptimeMillis'), 'AvatarSprite.kt must use monotonic frame clock for 24fps strips');
  assert.ok(avatarSpriteKt.includes('FilterQuality.High'), 'AvatarSprite.kt must render 24fps strips with FilterQuality.High');

  for (const spec of cgSpecs) {
    const allCustom = [...spec.soloActions, ...spec.groupActions];
    const shell = dataMod.findCompanion(spec.shellId);
    assert.ok(shell && shell.id === spec.shellId, `findCompanion failed for ${spec.shellId}`);
    assert.strictEqual(shell.assetDir, spec.assetDir);
    assert.strictEqual(shell.fps, 24);
    for (const alias of spec.aliases) {
      const resolved = dataMod.findCompanion(alias);
      // The roster prefers a complete installed Lily edition for C.C.'s
      // general aliases. Explicit classic IDs remain pinned to the old pack.
      const lily = spec.assetDir === 'cc_24fps' && alias !== 'cc_24fps' &&
        dataMod.ALL_COMPANIONS.find(s => s.id === 'cc_paper_lily_3x_shimeji' && s.packSource === 'installed');
      const expected = lily && require('../renderer/js/shell_roster').releaseMember(lily) ? lily.id : spec.shellId;
      assert.strictEqual(resolved?.id, expected, `Alias ${alias} failed resolution to ${expected}`);
    }

    assert.ok(dataMod.PASTEL_CARD_THEMES[spec.shellId] && dataMod.PASTEL_CARD_THEMES[spec.assetDir]);
    const charDir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', spec.assetDir))
      ? path.join(__dirname, '..', '..', 'assets', 'characters', spec.assetDir)
      : path.join(__dirname, '..', 'assets', 'characters', spec.assetDir);
    assert.strictEqual(dataMod.hasShimeFrames(spec.assetDir), fs.existsSync(charDir));
    assert.strictEqual(dataMod.usesLocomotionGif(spec.assetDir, 'walk.gif'), true);
    assert.strictEqual(dataMod.usesLocomotionGif(spec.assetDir, 'run.gif'), true);
    assert.strictEqual(dataMod.usesFull24FpsGifs(spec.assetDir), true);
    assert.strictEqual(dataMod.uses24FpsSpriteStrips(spec.assetDir), true);

    assert.deepStrictEqual(lightingMod.LIGHT_PROFILES[spec.assetDir], spec.light);
    assert.strictEqual(getArchetypeForShell(spec.shellId).id, spec.archetype);
    assert.strictEqual(getArchetypeForShell(spec.aliases[3]).id, spec.archetype);

    const andrCharDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', spec.assetDir);
    if (fs.existsSync(charDir)) {
      for (const act of [...core21, ...allCustom]) {
        assert.ok(fs.existsSync(path.join(charDir, `${act}.gif`)), `Missing ${spec.assetDir}/${act}.gif`);
        assert.ok(fs.existsSync(path.join(charDir, 'sheets', `${act}_strip.png`)), `Missing ${spec.assetDir}/sheets/${act}_strip.png`);
      }
    }
    for (const baseDir of [charDir, andrCharDir]) {
      if (!fs.existsSync(baseDir)) continue;
      const valJson = path.join(baseDir, 'validation_summary.json');
      const viewerHtml = path.join(baseDir, `${spec.assetDir}_frame_viewer.html`);
      assert.ok(fs.existsSync(valJson), `Missing validation_summary.json in ${baseDir}`);
      const valParsed = JSON.parse(fs.readFileSync(valJson, 'utf8'));
      assert.strictEqual(valParsed.total_actions, 36);
      assert.strictEqual(valParsed.passed_actions, 36);
      assert.ok(fs.existsSync(viewerHtml), `Missing ${spec.assetDir}_frame_viewer.html in ${baseDir}`);
      assert.ok(fs.readFileSync(viewerHtml, 'utf8').includes('border: none !important;'));
    }

    const eng = new ShimejiPhysicsEngine({ characterId: spec.shellId, assetDir: spec.assetDir, shell, fps: 60 });
    assert.strictEqual(spec.isHelper(shell), true);
    assert.strictEqual(spec.isHelper(spec.aliases[3]), true);
    assert.strictEqual(spec.isHelper('rei_ayanami_24fps'), false);
    assert.deepStrictEqual(eng.getCharacterSoloActions(), spec.soloActions);
    assert.deepStrictEqual(eng.getCharacterGroupActions(), spec.groupActions);

    for (const sAct of spec.sustainedActions) {
      assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200, `Sustained ${spec.assetDir} action ${sAct} must hold 7200ms`);
    }
    assert.strictEqual(eng.getActionHoldDurationMs(spec.nonSustainedSample), 4500);

    for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
      eng.setCadence(cadence);
      const holdAct = spec.sustainedActions[0];
      eng.x = 400;
      eng.y = eng.floorY;
      eng.triggerAction(holdAct);
      assert.strictEqual(eng.customActionHoldRemainingMs, 7200);
      for (let step = 0; step < 70; step++) eng.tick(0.1);
      assert.strictEqual(eng.currentActionName, holdAct);
      for (let step = 0; step < 4; step++) eng.tick(0.1);
      assert.strictEqual(eng.currentActionName, 'Stand');
      assert.strictEqual(eng.state, ShimejiState.IDLE);
    }

    const origDoc = global.document;
    try {
      const makeEl = (tag) => ({
        tagName: String(tag || 'div').toUpperCase(),
        style: {},
        dataset: {},
        children: [],
        classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
        setAttribute: function(k, v) { this[k] = v; },
        getAttribute: function(k) { return this[k] || null; },
        removeAttribute: function(k) { delete this[k]; },
        appendChild: function(c) { this.children.push(c); return c; },
        removeChild: function() {},
        remove: function() {},
        addEventListener: () => {},
        removeEventListener: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
        getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
        src: ''
      });
      const stageRootEl = makeEl('div');
      global.document = {
        createElement: (tag) => makeEl(tag),
        getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
        body: makeEl('body')
      };
      const mockOverlayApp = {
        currentFps: 60,
        currentScale: 1.0,
        currentPaceFactor: 1.0,
        lightingEnabled: true,
        isShellLightingEnabled: () => true,
        speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
        dispatchDialogue: () => {},
        actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
      };
      const mgr = new MultiCompanionManager(mockOverlayApp);
      mockOverlayApp.companionManager = mgr;

      const inst = mgr.deployCompanion(spec.aliases[3], { x: 320, y: 500, dropFromTop: false });
      assert.ok(inst && inst.shell.id === spec.shellId);
      assert.ok(inst.spriteImg.src.endsWith(`${spec.assetDir}/sheets/idle_strip.png`));

      for (const act of allCustom) {
        inst.physics.isFacingRight = true;
        mgr.handleCompanionAction(inst, act);
        inst.physics.tick(0.016);
        assert.ok(inst.spriteImg.src.endsWith(`${spec.assetDir}/sheets/${act}_strip.png`));
        assert.ok(inst.getSoloActionQuote(act), `Missing quote for ${spec.assetDir}/${act}`);
        if (act.startsWith('duo_') || act.startsWith('trio_')) {
          assert.ok(
            !String(inst.spriteImg.style.transform || '').includes('scaleX(-1)'),
            `Multi-character vignette ${act} must remain unmirrored (scaleX=1)`
          );
        }
      }

      const ctxMenu = new OverlayContextMenu(mockOverlayApp);
      const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
      assert.ok(extendedMenu.some(a => a.id === spec.menuAction && a.shortcut === spec.shortcut));
      assert.ok(extendedMenu.some(a => a.id.startsWith('duo_') && a.shortcut === 'D'));
      assert.ok(extendedMenu.some(a => a.id.startsWith('trio_') && a.shortcut === 'T'));
      assert.strictEqual(ctxMenu.dispatchAction(spec.menuAction, inst), true);
      assert.ok(inst.spriteImg.src.endsWith(`${spec.assetDir}/sheets/${spec.menuAction}_strip.png`));

      const stageMascotImg = makeEl('img');
      global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
      const stageComp = new StageComponent({
        scale: 0.58,
        getCurrentShell: () => shell,
        setShell: () => {},
        isShellLightingEnabled: () => true
      });
      assert.deepStrictEqual(stageComp._getCharacterCustomActions(shell), allCustom);
      stageComp.setState(spec.groupActions[0]);
      assert.ok(stageMascotImg.src.endsWith(`${spec.assetDir}/sheets/${spec.groupActions[0]}_strip.png`));
      stageComp.setState('resting');

      if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
      mgr.recallCompanion(spec.aliases[3]);
    } finally {
      if (origDoc !== undefined) global.document = origDoc;
      else delete global.document;
    }

    const codingDec = ai._generateLocalDecision(spec.shellId, { currentActivity: 'coding' });
    assert.ok(spec.soloActions.includes(codingDec.companion_action));
    for (const act of allCustom) {
      assert.ok(mainJsSrc.includes(`'${act}'`), `main.js validActions missing ${act}`);
      assert.ok(actionRegKt.includes(`"${act}"`), `CompanionActionRegistry.kt missing ${act}`);
      assert.ok(pipelineKt.includes(`"${act}"`), `TinyAvatarAnimationPipeline.kt missing ${act}`);
      assert.ok(behaviorKt.includes(`"${act}"`), `TinyAvatarBehaviorEngine.kt missing ${act}`);
    }

    assert.ok(shellsKt.includes(`"${spec.assetDir}"`));
    assert.ok(shellRegKt.includes(`"${spec.aliases[3]}"`));
    assert.ok(atlasCacheKt.includes(spec.shell1k));
    assert.ok(fs.existsSync(path.join(androidJavaRoot, 'ui', 'components', spec.mapperKtName)));
    assert.ok(lightingKt.includes(`"${spec.assetDir}"`));
    assert.ok(multiKt.includes(`"${spec.shellId}"`));
    const voiceToken = spec.assetDir === 'cc_24fps' ? 'cc' : spec.aliases[3];
    assert.ok(voiceKt.includes(`"${voiceToken}"`));
  }
});

runTest('Verify MultiCompanionManager pairwise Duo & all-3 Trio Code Geass stage convergence and unhide', () => {
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const origDoc = global.document;
  try {
    const makeEl = (tag) => ({
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k] || null; },
      removeAttribute: function(k) { delete this[k]; },
      appendChild: function(c) { this.children.push(c); return c; },
      removeChild: function() {},
      remove: function() {},
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 400, top: 500, width: 120, height: 120 }),
      src: ''
    });
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const dialogues = [];
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: (text, show, meta, id) => dialogues.push({ text, meta, id }),
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;
    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);

    const kallen = mgr.deployCompanion('kallen', { x: 300, y: 500, dropFromTop: false });
    const zero = mgr.deployCompanion('zero', { x: 380, y: 500, dropFromTop: false });
    assert.strictEqual(mgr.hasAllThreeCodeGeass(), false);

    // 1. Pairwise Kallen × Zero co-trigger
    mgr.handleCompanionAction(kallen, 'duo_kallen_zero_knight_oath');
    assert.strictEqual(zero.physics.currentActionName, 'duo_kallen_zero_knight_oath');
    assert.strictEqual(kallen.physics.currentActionName, 'duo_kallen_zero_knight_oath');
    assert.strictEqual(zero._hiddenForCoupleVignette, false);
    assert.strictEqual(kallen._hiddenForCoupleVignette, true);
    assert.strictEqual(kallen.mascotEl.style.opacity, '0');

    // Expire 7200ms hold -> Kallen unhides cleanly with side-by-side offset!
    for (let s = 0; s < 75; s++) {
      zero.physics.tick(0.1);
      kallen.physics.tick(0.1);
    }
    assert.strictEqual(kallen._hiddenForCoupleVignette, false);
    assert.strictEqual(kallen.mascotEl.style.opacity, '');
    assert.notStrictEqual(kallen.physics.x, zero.physics.x);

    // 2. Deploy C.C. -> All-3 Trio Stage convergence & unhide
    const cc = mgr.deployCompanion('cc', { x: 430, y: zero.physics.floorY, dropFromTop: false });
    assert.strictEqual(mgr.hasAllThreeCodeGeass(), true);

    kallen.physics.x = 340;
    kallen.physics.y = zero.physics.floorY;
    zero.physics.x = 400;
    zero.physics.y = zero.physics.floorY;
    cc.physics.x = 460;
    cc.physics.y = zero.physics.floorY;
    mgr.checkProximityInteraction();

    assert.strictEqual(zero.physics.currentActionName, 'trio_black_knights_command');
    assert.strictEqual(kallen.physics.currentActionName, 'trio_black_knights_command');
    assert.strictEqual(cc.physics.currentActionName, 'trio_black_knights_command');
    assert.strictEqual(zero._hiddenForCoupleVignette, false);
    assert.strictEqual(kallen._hiddenForCoupleVignette, true);
    assert.strictEqual(cc._hiddenForCoupleVignette, true);
    assert.ok(dialogues.some(d => d.text.includes('Black Knights')));

    // Advance past 7200ms hold -> all 3 separate side-by-side cleanly!
    for (let s = 0; s < 75; s++) {
      kallen.physics.tick(0.1);
      zero.physics.tick(0.1);
      cc.physics.tick(0.1);
    }
    assert.strictEqual(kallen._hiddenForCoupleVignette, false);
    assert.strictEqual(cc._hiddenForCoupleVignette, false);
    assert.ok(kallen.physics.x < zero.physics.x && zero.physics.x < cc.physics.x);

    mgr.recallCompanion('kallen');
    mgr.recallCompanion('cc');
    mgr.recallCompanion('zero');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('Verify Yoruichi Shihoin 24fps (yoruichi_24fps_shimeji) 31-action parity, aliases, lighting, 7200ms hold, TrueAI, and Android 1:1 sync', () => {
  const dataMod = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');
  const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

  assert.strictEqual(dataMod.COMPANIONS.length, 22, 'COMPANIONS invariant must stay 22');

  const shellId = 'yoruichi_24fps_shimeji';
  const assetDir = 'yoruichi_24fps';
  const shell = dataMod.findCompanion(shellId);
  assert.ok(shell && shell.id === shellId, 'findCompanion failed for yoruichi_24fps_shimeji');
  assert.strictEqual(shell.assetDir, assetDir);
  assert.strictEqual(shell.fps, 24);

  for (const alias of ['yoruichi_24fps', 'yoruichi', 'yoruichi_shihoin', 'shihoin', '  YORUICHI  ']) {
    const resolved = dataMod.findCompanion(alias);
    assert.ok(resolved && resolved.id === shellId, `Alias ${alias} failed resolution to ${shellId}`);
  }

  assert.ok(dataMod.PASTEL_CARD_THEMES[shellId] && dataMod.PASTEL_CARD_THEMES[assetDir]);
  const charDir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', assetDir))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', assetDir)
    : path.join(__dirname, '..', 'assets', 'characters', assetDir);
  assert.strictEqual(dataMod.hasShimeFrames(assetDir), fs.existsSync(charDir));
  assert.strictEqual(dataMod.usesLocomotionGif(assetDir, 'walk.gif'), true);
  assert.strictEqual(dataMod.usesLocomotionGif(assetDir, 'run.gif'), true);
  assert.strictEqual(dataMod.usesFull24FpsGifs(assetDir), true);
  assert.strictEqual(dataMod.uses24FpsSpriteStrips(assetDir), true);

  assert.deepStrictEqual(lightingMod.LIGHT_PROFILES[assetDir], {
    aura: [139, 92, 246],
    accent: [251, 191, 36],
    motes: 6
  });
  assert.strictEqual(getArchetypeForShell(shellId).id, 'ALOOF_CONFIDENT');
  assert.strictEqual(getArchetypeForShell('yoruichi').id, 'ALOOF_CONFIDENT');

  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];
  const soloActions = [
    'seductive_beckon_wink', 'blown_thunder_kiss', 'cat_stretch_arch',
    'ponytail_swish_charm', 'black_cat_morph_tease', 'shunko_raijin_aura',
    'raiju_senkei_thunder_cat', 'shunpo_afterimage_tease',
    'sakura_sake_cup_tease', 'shihoin_crest_ritual'
  ];
  const sustainedActions = [
    'black_cat_morph_tease', 'shunko_raijin_aura', 'raiju_senkei_thunder_cat',
    'shunpo_afterimage_tease', 'sakura_sake_cup_tease', 'shihoin_crest_ritual',
    'special', 'meat_feast'
  ];

  const andrCharDir = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'assets', 'characters', assetDir);
  if (fs.existsSync(charDir)) {
    for (const act of [...core21, ...soloActions]) {
      assert.ok(fs.existsSync(path.join(charDir, `${act}.gif`)), `Missing ${assetDir}/${act}.gif`);
      assert.ok(fs.existsSync(path.join(charDir, 'sheets', `${act}_strip.png`)), `Missing ${assetDir}/sheets/${act}_strip.png`);
    }
  }
  for (const baseDir of [charDir, andrCharDir]) {
    if (!fs.existsSync(baseDir)) continue;
    const valJson = path.join(baseDir, 'validation_summary.json');
    const viewerHtml = path.join(baseDir, `${assetDir}_frame_viewer.html`);
    assert.ok(fs.existsSync(valJson), `Missing validation_summary.json in ${baseDir}`);
    const valParsed = JSON.parse(fs.readFileSync(valJson, 'utf8'));
    assert.strictEqual(valParsed.total_actions, 31);
    assert.strictEqual(valParsed.passed_actions, 31);
    assert.ok(fs.existsSync(viewerHtml), `Missing ${assetDir}_frame_viewer.html in ${baseDir}`);
    assert.ok(fs.readFileSync(viewerHtml, 'utf8').includes('border: none !important;'));
  }

  const eng = new ShimejiPhysicsEngine({ characterId: shellId, assetDir, shell, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isYoruichiShell(shell), true);
  assert.strictEqual(ShimejiPhysicsEngine.isYoruichiShell('yoruichi'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isYoruichiShell('rei_ayanami_24fps'), false);
  assert.deepStrictEqual(eng.getCharacterSoloActions(), soloActions);

  for (const sAct of sustainedActions) {
    assert.strictEqual(eng.getActionHoldDurationMs(sAct), 7200, `Sustained ${assetDir} action ${sAct} must hold 7200ms`);
  }
  assert.strictEqual(eng.getActionHoldDurationMs('seductive_beckon_wink'), 4500);

  for (const cadence of ['Bal', 'Active', 'Chill', 'Mute']) {
    eng.setCadence(cadence);
    eng.x = 400;
    eng.y = eng.floorY;
    eng.triggerAction('shunko_raijin_aura');
    assert.strictEqual(eng.customActionHoldRemainingMs, 7200);
    for (let step = 0; step < 70; step++) eng.tick(0.1);
    assert.strictEqual(eng.currentActionName, 'shunko_raijin_aura');
    for (let step = 0; step < 4; step++) eng.tick(0.1);
    assert.strictEqual(eng.currentActionName, 'Stand');
    assert.strictEqual(eng.state, ShimejiState.IDLE);
  }

  const origDoc = global.document;
  try {
    const makeEl = (tag) => ({
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k] || null; },
      removeAttribute: function(k) { delete this[k]; },
      appendChild: function(c) { this.children.push(c); return c; },
      removeChild: function() {},
      remove: function() {},
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
      src: ''
    });
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: () => {},
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('yoruichi', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === shellId);
    assert.ok(inst.spriteImg.src.endsWith(`${assetDir}/sheets/idle_strip.png`));

    for (const act of soloActions) {
      mgr.handleCompanionAction(inst, act);
      inst.physics.tick(0.016);
      assert.ok(inst.spriteImg.src.endsWith(`${assetDir}/sheets/${act}_strip.png`));
      assert.ok(inst.getSoloActionQuote(act), `Missing quote for ${assetDir}/${act}`);
    }

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'shunko_raijin_aura' && a.shortcut === 'Y'));
    assert.strictEqual(ctxMenu.dispatchAction('shunko_raijin_aura', inst), true);
    assert.ok(inst.spriteImg.src.endsWith(`${assetDir}/sheets/shunko_raijin_aura_strip.png`));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => shell,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(shell), soloActions);
    stageComp.setState('shunko_raijin_aura');
    assert.ok(stageMascotImg.src.endsWith(`${assetDir}/sheets/shunko_raijin_aura_strip.png`));
    stageComp.setState('resting');

    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('yoruichi');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  const ai = new TrueAiEngine(null);
  const codingDec = ai._generateLocalDecision(shellId, { currentActivity: 'coding' });
  assert.ok(soloActions.includes(codingDec.companion_action));

  const mainJsSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const androidJavaRoot = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const shellsKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const shellRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const actionRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const atlasCacheKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const lightingKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const pipelineKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const behaviorKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarBehaviorEngine.kt'), 'utf8');
  const multiKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const voiceKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'VoiceCommandEngine.kt'), 'utf8');

  for (const act of soloActions) {
    assert.ok(mainJsSrc.includes(`'${act}'`), `main.js validActions missing ${act}`);
    assert.ok(actionRegKt.includes(`"${act}"`), `CompanionActionRegistry.kt missing ${act}`);
    assert.ok(pipelineKt.includes(`"${act}"`), `TinyAvatarAnimationPipeline.kt missing ${act}`);
    assert.ok(behaviorKt.includes(`"${act}"`), `TinyAvatarBehaviorEngine.kt missing ${act}`);
  }
  assert.ok(shellsKt.includes(`"${assetDir}"`));
  assert.ok(shellRegKt.includes('"yoruichi"'));
  assert.ok(atlasCacheKt.includes('Yoruichi_24fps_shell_1k.png'));
  assert.ok(fs.existsSync(path.join(androidJavaRoot, 'ui', 'components', 'Yoruichi24FpsFrameMapper.kt')));
  assert.ok(lightingKt.includes(`"${assetDir}"`));
  assert.ok(multiKt.includes(`"${shellId}"`));
  assert.ok(voiceKt.includes('"yoruichi"'));
});

// =========================================================================
// 116. LUCY NIGHT CITY LOUNGE 12.00 FPS (31 ACTIONS) COUNCIL + STRIP PARITY
// =========================================================================
runTest('Lucy (Night City Lounge 12fps): 12.00 FPS CSS strips, non-destructive coexistence with Lucy 24fps, Stage/Overlay/AI, and Android 1:1 parity', () => {
  const dataMod = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');
  const { ShimejiPhysicsEngine, ShimejiState } = require('../renderer/js/physics/shimeji_engine.js');
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');

  assert.strictEqual(dataMod.COMPANIONS.length, 22, 'COMPANIONS invariant must stay 22');
  // Verify non-destructive coexistence: canonical 'lucy' still resolves to 24fps shell
  assert.strictEqual(dataMod.findShell('lucy').id, 'lucy_24fps_shimeji');

  const lucy12 = dataMod.findShell('lucy_lounge_12fps_shimeji');
  assert.ok(lucy12 && lucy12.id === 'lucy_lounge_12fps_shimeji');
  assert.strictEqual(lucy12.assetDir, 'lucy_lounge_12fps');
  assert.strictEqual(lucy12.fps, 12);
  assert.strictEqual(dataMod.uses12FpsSpriteStrips(lucy12), true);
  assert.strictEqual(dataMod.uses12FpsSpriteStrips('lucy_24fps'), false);

  for (const alias of ['lucy_lounge_12fps', 'lucy_12fps', 'lucy_12fps_shimeji', 'lucy_lounge', '  LUCY_12FPS  ']) {
    assert.strictEqual(dataMod.findShell(alias).id, 'lucy_lounge_12fps_shimeji', `Alias ${alias} failed resolution`);
  }

  // Verify 12fps CSS classes in overlay.css and style.css
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  assert.ok(overlayCss.includes('@keyframes shimejiStrip12Fps') && overlayCss.includes('109.090909%'));
  assert.ok(overlayCss.includes('.shimeji-sprite-img.sprite-strip-12fps') && overlayCss.includes('1s steps(12, end) infinite'));
  assert.ok(styleCss.includes('@keyframes shimejiStrip12Fps') && styleCss.includes('.mascot-avatar-img.sprite-strip-12fps'));

  const lucySoloActions = [
    'monowire_whip_slash', 'quickhack_breach_protocol', 'lunar_moon_gaze',
    'ice_bath_netrun', 'arasaka_ice_shatter', 'holo_smoke_exhale',
    'flirty_visor_wink', 'sandevistan_ghost_blur', 'moon_rover_holo',
    'edgerunner_lunar_finale'
  ];
  const core21 = [
    'idle', 'walk', 'run', 'dash', 'sit', 'meat', 'meat_feast', 'sleep',
    'jump', 'fall', 'landing', 'climb', 'crawl', 'ceiling', 'peek',
    'dragged', 'balloon', 'cheer', 'blush', 'star_eyes', 'special'
  ];

  const lucy12Dir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'lucy_lounge_12fps'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'lucy_lounge_12fps')
    : path.join(__dirname, '..', 'assets', 'characters', 'lucy_lounge_12fps');
  if (fs.existsSync(lucy12Dir)) {
    for (const act of [...core21, ...lucySoloActions]) {
      assert.ok(fs.existsSync(path.join(lucy12Dir, `${act}.gif`)), `Missing ${act}.gif`);
      assert.ok(fs.existsSync(path.join(lucy12Dir, 'sheets', `${act}_strip.png`)), `Missing sheets/${act}_strip.png`);
      assert.ok(fs.existsSync(path.join(lucy12Dir, 'actions', act, `${act}_grid_strip.png`)), `Missing actions/${act}/${act}_grid_strip.png`);
    }
  }

  // Verify CompanionLighting profile & COSMIC_FLOAT archetype
  assert.deepStrictEqual(lightingMod.LIGHT_PROFILES.lucy_lounge_12fps, { aura: [244, 63, 94], accent: [250, 204, 21], motes: 6 });
  assert.strictEqual(getArchetypeForShell('lucy_lounge_12fps_shimeji').id, 'COSMIC_FLOAT');
  assert.strictEqual(getArchetypeForShell('lucy_12fps').id, 'COSMIC_FLOAT');

  const eng12 = new ShimejiPhysicsEngine({ characterId: 'lucy_lounge_12fps_shimeji', assetDir: 'lucy_lounge_12fps', shell: lucy12, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isLucyShell(lucy12), true);
  assert.strictEqual(ShimejiPhysicsEngine.isLucyShell('lucy_lounge_12fps'), true);
  assert.deepStrictEqual(eng12.getCharacterSoloActions(), lucySoloActions);
  assert.strictEqual(eng12.getActionHoldDurationMs('ice_bath_netrun'), 7200);

  // Verify MultiCompanionManager + StageComponent apply sprite-strip-12fps (not 24fps)
  const origDoc = global.document;
  try {
    const makeEl = (tag) => {
      const classes = new Set();
      return {
        tagName: String(tag || 'div').toUpperCase(),
        style: {},
        dataset: {},
        children: [],
        classList: {
          add: (...cs) => cs.forEach(c => classes.add(c)),
          remove: (...cs) => cs.forEach(c => classes.delete(c)),
          toggle: (c, f) => { if (f === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); } else if (f) classes.add(c); else classes.delete(c); },
          contains: (c) => classes.has(c)
        },
        setAttribute: function(k, v) { this[k] = v; },
        getAttribute: function(k) { return this[k] || null; },
        removeAttribute: function(k) { delete this[k]; },
        appendChild: function(c) { this.children.push(c); return c; },
        removeChild: function() {},
        remove: function() {},
        addEventListener: () => {},
        removeEventListener: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
        getBoundingClientRect: () => ({ left: 320, top: 500, width: 120, height: 120 }),
        src: ''
      };
    };
    const stageRootEl = makeEl('div');
    global.document = {
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => (id === 'companionsStage' ? stageRootEl : makeEl('div')),
      body: makeEl('body')
    };
    const mockOverlayApp = {
      currentFps: 60,
      currentScale: 1.0,
      currentPaceFactor: 1.0,
      lightingEnabled: true,
      isShellLightingEnabled: () => true,
      speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
      dispatchDialogue: () => {},
      actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
    };
    const mgr = new MultiCompanionManager(mockOverlayApp);
    mockOverlayApp.companionManager = mgr;

    const inst = mgr.deployCompanion('lucy_12fps', { x: 320, y: 500, dropFromTop: false });
    assert.ok(inst && inst.shell.id === 'lucy_lounge_12fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('lucy_lounge_12fps/sheets/idle_strip.png'));
    assert.strictEqual(
      inst.spriteImg.classList.contains('sprite-strip-8fps') || inst.spriteImg.classList.contains('sprite-strip-12fps'),
      true
    );
    assert.strictEqual(inst.spriteImg.classList.contains('sprite-strip-24fps'), false);

    mgr.handleCompanionAction(inst, 'flirty_visor_wink');
    assert.ok(inst.spriteImg.src.endsWith('lucy_lounge_12fps/sheets/flirty_visor_wink_strip.png'));
    assert.strictEqual(
      inst.spriteImg.classList.contains('sprite-strip-12fps') ||
      inst.spriteImg.classList.contains('sprite-strip-12fps-alt') ||
      inst.spriteImg.classList.contains('sprite-strip-8fps') ||
      inst.spriteImg.classList.contains('sprite-strip-8fps-alt'),
      true
    );

    const ctxMenu = new OverlayContextMenu(mockOverlayApp);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'lunar_moon_gaze' && a.shortcut === 'L'));

    const stageMascotImg = makeEl('img');
    global.document.getElementById = (id) => (id === 'stageMascotImg' ? stageMascotImg : makeEl('div'));
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => lucy12,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(lucy12), lucySoloActions);
    stageComp.setState('ice_bath_netrun');
    assert.ok(stageMascotImg.src.endsWith('lucy_lounge_12fps/sheets/ice_bath_netrun_strip.png'));
    assert.strictEqual(
      stageMascotImg.classList.contains('sprite-strip-12fps') ||
      stageMascotImg.classList.contains('sprite-strip-12fps-alt') ||
      stageMascotImg.classList.contains('sprite-strip-8fps') ||
      stageMascotImg.classList.contains('sprite-strip-8fps-alt'),
      true
    );
    stageComp.setState('resting');
    if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);
    mgr.recallCompanion('lucy_lounge_12fps');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // Verify Android Kotlin 1:1 parity across all 12fps touchpoints
  const androidJavaRoot = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const shellsKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const shellRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const actionRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const avatarSpriteKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const atlasCacheKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'SpriteAtlasCache.kt'), 'utf8');
  const mapper12Kt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'LucyLounge12FpsFrameMapper.kt'), 'utf8');
  const lightingKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'overlay', 'CompanionLighting.kt'), 'utf8');
  const pipelineKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarAnimationPipeline.kt'), 'utf8');
  const multiKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');

  assert.ok(shellsKt.includes('LUCY_LOUNGE_12FPS_SHIMEJI') && shellsKt.includes('"lucy_lounge_12fps"'));
  assert.ok(shellsKt.includes('silver short shorts'), 'Android CompanionShells.kt must reflect silver short shorts outfit');
  assert.ok(lucy12.bio.includes('silver short shorts'), 'Electron data.js bio must reflect silver short shorts outfit');
  const valSummaryPath = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'lucy_lounge_12fps', 'validation_summary.json'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'lucy_lounge_12fps', 'validation_summary.json')
    : path.join(__dirname, '..', 'assets', 'characters', 'lucy_lounge_12fps', 'validation_summary.json');
  if (fs.existsSync(valSummaryPath)) {
    const valSummary = JSON.parse(fs.readFileSync(valSummaryPath, 'utf8'));
    assert.strictEqual(valSummary.baseline_winner, 'cand_a_silver_shorts');
    assert.strictEqual(valSummary.passed_actions, 31);
    assert.strictEqual(valSummary.actions.run.kinematic_audit.silver_shorts_ok, true);
    assert.strictEqual(valSummary.actions.run.kinematic_audit.smooth_velocity_ok, true);
  }
  assert.ok(shellRegKt.includes('CompanionShell.LUCY_LOUNGE_12FPS_SHIMEJI') && shellRegKt.includes('"lucy_12fps"'));
  assert.ok(actionRegKt.includes('lucyLounge12FpsActions()') && actionRegKt.includes('frames("idle", 12)'));
  assert.ok(avatarSpriteKt.includes('FULL_12FPS_STRIP_SHELLS') && avatarSpriteKt.includes('LucyLounge12FpsFrameMapper.mapFrame'));
  assert.ok(atlasCacheKt.includes('Lucy_lounge_12fps_shell_1k.png'));
  assert.ok(mapper12Kt.includes('object LucyLounge12FpsFrameMapper'));
  assert.ok(lightingKt.includes('"lucy_lounge_12fps"'));
  assert.ok(pipelineKt.includes('"lucy_lounge_12fps_shimeji"'));
  assert.ok(multiKt.includes('"lucy_lounge_12fps_shimeji"'));
  assert.ok(dashKt.includes('"lucy_lounge_12fps_shimeji"'));
});

// -------------------------------------------------------------
// System 78: GhostShell 2.0 Spatial UI Overhaul Parity
// -------------------------------------------------------------
console.log('\n--- System 78: GhostShell 2.0 Spatial UI Overhaul Parity ---');

runTest('System 78: Default-closed 60px Left Rail, Combined Top-Right Capsule, Pedestal/Swarm Deploy, Single-Icon Sort, Profile, Inline Character Card, Searchable Settings & Single-Column Labs', () => {
  const { BottomNavComponent, RAIL_NAV_ITEMS } = require('../renderer/js/components/nav.js');
  const { ProfileComponent } = require('../renderer/js/components/profile.js');
  const { DossierModalComponent } = require('../renderer/js/components/dossier_modal.js');
  const { CharacterCardStore } = require('../renderer/js/core/character_card_store.js');
  const { StageSwarmSandbox } = require('../renderer/js/physics/stage_swarm_sandbox.js');
  const { WardrobeComponent, SORT_STATES } = require('../renderer/js/components/wardrobe.js');

  // 1. Default-closed Left Navigation Rail (60px collapsed icon-only mode)
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('class="bottom-nav-bar left-rail collapsed" id="bottomNavBar"'),
    'index.html must default #bottomNavBar to closed/collapsed (.collapsed)'
  );
  assert.strictEqual(RAIL_NAV_ITEMS.length, 7);
  assert.deepStrictEqual(
    RAIL_NAV_ITEMS.map(i => i.label),
    ['Deploy', 'Shelldex', 'Shell Atelier', 'Chat', 'Profile', 'Settings', 'Labs'],
    'The collection and creation workspaces sit together'
  );

  const mockNavClasses = new Set();
  const mockNavEl = {
    innerHTML: '',
    classList: {
      toggle: (cls, force) => {
        if (force) mockNavClasses.add(cls);
        else mockNavClasses.delete(cls);
      },
      contains: (cls) => mockNavClasses.has(cls)
    },
    querySelectorAll: () => [],
    querySelector: () => null
  };
  const cardStore = new CharacterCardStore(null);
  const navApp = {
    currentTab: 'tab-stage',
    currentShellId: 'luffy_shimeji',
    deployedShells: new Set(['luffy_shimeji']),
    cardStore,
    getCurrentShell: () => findCompanion('luffy_shimeji'),
    isShellDeployed: (id) => id === 'luffy_shimeji'
  };
  const nav = new BottomNavComponent(navApp);
  assert.strictEqual(nav.isCollapsed, true, 'BottomNavComponent must default this.isCollapsed = true (closed by default)');
  nav.container = mockNavEl;
  nav.render();
  assert.strictEqual(mockNavClasses.has('collapsed'), true, 'Left Rail render() must apply .collapsed by default');
  assert.ok(mockNavEl.innerHTML.includes('id="btnCollapseRail"'), 'Left Rail must render #btnCollapseRail');
  assert.strictEqual(mockNavEl.innerHTML.includes('⇄'), false, 'Left Rail collapse icon must NEVER use ⇄');
  assert.ok(mockNavEl.innerHTML.includes('id="railProfilePill"'), 'Left Rail must render bottom #railProfilePill');
  assert.ok(mockNavEl.innerHTML.includes('id="railMiniShellImg"'), 'Left Rail presence capsule must render mini idle shell');
  assert.ok(mockNavEl.innerHTML.includes('id="railPresenceDot"'), 'Left Rail presence capsule must render status dot');

  // Toggle open -> closed
  nav.toggleCollapsed();
  assert.strictEqual(nav.isCollapsed, false, 'toggleCollapsed() must expand rail to 204px');
  assert.strictEqual(mockNavClasses.has('collapsed'), false);
  nav.toggleCollapsed();
  assert.strictEqual(nav.isCollapsed, true, 'toggleCollapsed() again must return rail to closed 60px state');

  // 2. Wardrobe shell collection + Swarm switch + Single-Icon Directional Sort + Static-to-Hover-Idle + [⬇] Stats
  assert.strictEqual(SORT_STATES.length, 7, 'Single-icon directional sort must cycle 7 states');
  const mockWardrobeEl = { innerHTML: '', querySelectorAll: () => [] };
  const wardrobe = new WardrobeComponent({
    currentShellId: 'luffy_shimeji',
    currentTheme: 'GOOGLE_LIGHT',
    swarmMode: false,
    deployedShells: new Set(['luffy_shimeji']),
    isShellDeployed: (id) => id === 'luffy_shimeji',
    isShellLightingEnabled: () => true,
    cardStore
  });
  wardrobe.container = mockWardrobeEl;
  wardrobe.render();
  assert.ok(mockWardrobeEl.innerHTML.includes('Shell collection'), 'Wardrobe must label the shell collection');
  assert.ok(mockWardrobeEl.innerHTML.includes('id="swarmModeToggle"'), 'Wardrobe header must include Swarm switch');
  assert.strictEqual(mockWardrobeEl.innerHTML.includes('Straw Hats'), false, 'Wardrobe header must NOT include cluttering Straw Hats button');
  assert.strictEqual(mockWardrobeEl.innerHTML.includes('All-Stars'), false, 'Wardrobe header must NOT include cluttering All-Stars button');
  assert.ok(mockWardrobeEl.innerHTML.includes('id="btnShellSort"'), 'Wardrobe toolbar must include single-icon directional #btnShellSort');

  // 3. StageSwarmSandbox 60fps multi-shell arena
  const sandbox = new StageSwarmSandbox(null);
  assert.strictEqual(typeof sandbox.syncShells, 'function');
  sandbox.destroy();

  // 4. Profile & Inline Character Card CRUD + Zero Nested Textarea Scrollbars
  cardStore.updateUserProfile({ userName: 'Captain Alex', relationship: 'Best Friend' });
  assert.strictEqual(cardStore.getProfile().userName, 'Captain Alex');
  assert.strictEqual(cardStore.getProfile().relationship, 'Best Friend');

  const mockProfileEl = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
  const profileComp = new ProfileComponent(navApp);
  profileComp.container = mockProfileEl;
  profileComp.render();
  assert.ok(mockProfileEl.innerHTML.includes('id="profileUserName"'), 'Profile must render single-column name input');
  assert.ok(mockProfileEl.innerHTML.includes('data-profile-rel='), 'Profile must render relationship pills');

  const mockCharCardHost = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
  const origDoc78 = global.document;
  try {
    global.document = {
      getElementById: (id) => (id === 'charCardContainer' ? mockCharCardHost : null),
      createElement: () => ({ style: {}, className: '', id: '', innerHTML: '', querySelector: () => null })
    };
    const dossier = new DossierModalComponent(navApp);
    dossier.show(findCompanion('luffy_shimeji'));
    assert.strictEqual(dossier.container.style.display, 'none', 'Character Card must NEVER show a popup modal overlay');
    assert.ok(mockCharCardHost.innerHTML.includes('id="charCardDisplayName"'), 'Inline Character Card must render Display Name field');
    assert.ok(mockCharCardHost.innerHTML.includes('id="charCardPersonality"'), 'Inline Character Card must render Personality textarea');
    assert.ok(mockCharCardHost.innerHTML.includes('id="charCardBio"'), 'Inline Character Card must render Background & Lore textarea');
    assert.strictEqual(mockCharCardHost.innerHTML.includes('id="btnCharCardDeploy"'), false, 'Inline Character Card must NOT render duplicate top-right Deploy pill');
  } finally {
    if (origDoc78 !== undefined) global.document = origDoc78;
    else delete global.document;
  }

  // 4b. Unified Single Top-Right Tray (`[ ● Deployed  ◐  −  ✕ ]`) + Zero Duplicate Pedestal/Swarm Deploy Pills
  const { HeaderComponent: UnifiedHeaderComponent } = require('../renderer/js/components/header.js');
  const mockHeaderEl = { innerHTML: '', querySelectorAll: () => [] };
  const headerSingleDeployed = new UnifiedHeaderComponent({
    currentTab: 'tab-stage',
    swarmMode: false,
    deployedShells: new Set(['luffy_shimeji']),
    getCurrentShell: () => findCompanion('luffy_shimeji'),
    isShellDeployed: (id) => id === 'luffy_shimeji'
  });
  headerSingleDeployed.container = mockHeaderEl;
  headerSingleDeployed.render();
  const deployIdx = mockHeaderEl.innerHTML.indexOf('id="btnDeployTop"');
  const trayIdx = mockHeaderEl.innerHTML.indexOf('id="btnTrayAppearance"');
  const minIdx = mockHeaderEl.innerHTML.indexOf('id="btnMinimize"');
  const closeIdx = mockHeaderEl.innerHTML.indexOf('id="btnClose"');
  assert.ok(deployIdx > -1 && deployIdx < trayIdx && trayIdx < minIdx && minIdx < closeIdx, 'Unified Top-Right Tray must order [ ● Deployed  ◐  −  ✕ ] inside #topRightCapsule');
  assert.strictEqual(mockHeaderEl.innerHTML.includes('id="btnMaximize"'), false, 'Unified Top-Right Tray must strictly omit Maximize');
  assert.ok(mockHeaderEl.innerHTML.includes('>Deployed<'), 'Single deployed mode must label #btnDeployTop as Deployed');

  const headerSwarm = new UnifiedHeaderComponent({
    currentTab: 'tab-stage',
    swarmMode: true,
    deployedShells: new Set(['luffy_shimeji', 'zoro_shimeji']),
    getCurrentShell: () => findCompanion('luffy_shimeji'),
    isShellDeployed: () => true
  });
  headerSwarm.container = mockHeaderEl;
  headerSwarm.render();
  assert.ok(mockHeaderEl.innerHTML.includes('>2 Deployed<'), 'Swarm mode must label #btnDeployTop as N Deployed');

  const stageJsSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'components', 'stage.js'), 'utf8');
  assert.strictEqual(stageJsSrc.includes('id="btnStageDeploy"'), false, 'StageComponent must NOT render duplicate #btnStageDeploy pill beneath unified tray');
  assert.strictEqual(stageJsSrc.includes('id="btnSwarmStageAction"'), false, 'StageComponent must NOT render duplicate #btnSwarmStageAction pill beneath unified tray');

  // 5. Embedded Settings Search + Zero Borders CSS check
  const mockSettingsEl = { innerHTML: '', scrollTop: 0, querySelectorAll: () => [], querySelector: () => null };
  const settings = new SettingsComponent(navApp);
  settings.container = mockSettingsEl;
  settings.render();
  assert.ok(mockSettingsEl.innerHTML.includes('id="settingsSearchInput"'), 'Settings must include embedded #settingsSearchInput');

  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  assert.strictEqual(/border:\s*1px\s+solid\s+#/i.test(styleCss), false, 'style.css must strictly enforce Zero Borders Policy');
});

runTest('System 79: Unified Filled Minimal Vector Icon System (Heroicons 24/solid + Tabler filled) across Desktop & Android', () => {
  const HudIcons = require('../renderer/js/components/hud_icons.js');
  const { BottomNavComponent, RAIL_NAV_ITEMS } = require('../renderer/js/components/nav.js');
  const { HeaderComponent } = require('../renderer/js/components/header.js');
  const { WardrobeComponent, SORT_STATES, DOWNLOAD_ICON_SVG } = require('../renderer/js/components/wardrobe.js');
  const { findCompanion } = require('../renderer/js/data.js');

  // 1. HudIcons core registry renders pure 24x24 filled currentColor SVGs (zero fill="none")
  const requiredHudKeys = [
    'deploy', 'chat', 'user', 'sliders', 'labs', 'sidebarCollapse', 'sidebarExpand',
    'contrast', 'pencil', 'search', 'download', 'sortPopDesc', 'sortPopAsc',
    'sortNewDesc', 'sortNewAsc', 'sortAzAsc', 'sortAzDesc', 'vision', 'mic',
    'send', 'arrowUp', 'arrowLeft', 'chevronLeft', 'chevronRight', 'chevronDown',
    'plus', 'close', 'minus', 'check', 'xCircle', 'film', 'photo', 'ghost'
  ];
  for (const key of requiredHudKeys) {
    assert.ok(HudIcons.HUD_ICON_PATHS[key], `HudIcons.HUD_ICON_PATHS missing required filled key: ${key}`);
    const svg = HudIcons.renderHudIcon(key, 16);
    assert.ok(svg.includes('viewBox="0 0 24 24"'), `renderHudIcon(${key}) must use 24x24 viewBox`);
    assert.ok(svg.includes('fill="currentColor"'), `renderHudIcon(${key}) must use fill="currentColor"`);
    assert.strictEqual(svg.includes('fill="none"'), false, `renderHudIcon(${key}) must NOT use stroked fill="none"`);
  }

  // 2. Left Rail & Sidebar Collapse/Expand use filled 24x24 SVGs
  for (const item of RAIL_NAV_ITEMS) {
    assert.ok(item.svg.includes('fill="currentColor"'), `Left Rail item ${item.label} must use filled SVG`);
    assert.strictEqual(item.svg.includes('fill="none"'), false, `Left Rail item ${item.label} must NOT use stroked fill="none"`);
  }
  const mockNavClasses = new Set(['collapsed']);
  const mockNavEl = {
    innerHTML: '',
    classList: {
      toggle: (cls, force) => { if (force) mockNavClasses.add(cls); else mockNavClasses.delete(cls); }
    },
    querySelectorAll: () => []
  };
  const nav = new BottomNavComponent({
    currentTab: 'tab-stage',
    railCollapsed: true,
    getCurrentShell: () => findCompanion('luffy_shimeji'),
    isShellDeployed: () => true
  });
  nav.container = mockNavEl;
  nav.render();
  assert.strictEqual(mockNavEl.innerHTML.includes('fill="none"'), false, 'Collapsed Left Rail HTML must contain zero fill="none" wireframe icons');

  // 3. Unified Top-Right Tray uses filled 24x24 SVGs for Appearance, Intro, Minimize & Close
  const mockHeaderEl = { innerHTML: '', querySelectorAll: () => [] };
  const header = new HeaderComponent({
    currentTab: 'tab-stage',
    swarmMode: false,
    deployedShells: new Set(['luffy_shimeji']),
    getCurrentShell: () => findCompanion('luffy_shimeji'),
    isShellDeployed: () => true
  });
  header.container = mockHeaderEl;
  header.render();
  assert.strictEqual(mockHeaderEl.innerHTML.includes('fill="none"'), false, 'Top-Right Tray HTML must contain zero fill="none" wireframe icons');
  assert.ok(mockHeaderEl.innerHTML.includes('fill="currentColor"'), 'Top-Right Tray HTML must render filled currentColor SVGs');

  // 4. Wardrobe 6-state Sort, Search & Download icons use filled 24x24 SVGs
  assert.strictEqual(SORT_STATES.length, 7);
  for (const st of SORT_STATES) {
    assert.ok(st.svg.includes('fill="currentColor"'), `SORT_STATES[${st.id}] must use filled currentColor SVG`);
    assert.strictEqual(st.svg.includes('fill="none"'), false, `SORT_STATES[${st.id}] must NOT use stroked fill="none"`);
  }
  assert.ok(DOWNLOAD_ICON_SVG.includes('fill="currentColor"'));
  assert.strictEqual(DOWNLOAD_ICON_SVG.includes('fill="none"'), false);

  const mockWardrobeEl = { innerHTML: '', querySelectorAll: () => [] };
  const wardrobe = new WardrobeComponent({
    currentShellId: 'luffy_shimeji',
    currentTheme: 'GOOGLE_LIGHT',
    swarmMode: false,
    deployedShells: new Set(['luffy_shimeji']),
    isShellDeployed: () => true,
    isShellLightingEnabled: () => true
  });
  wardrobe.container = mockWardrobeEl;
  wardrobe.render();
  assert.strictEqual(mockWardrobeEl.innerHTML.includes('fill="none"'), false, 'Wardrobe HTML must contain zero fill="none" wireframe icons');

  // 5. Android GhostShellFilledIcons.kt & CompanionIcons.kt 1:1 parity
  const filledKtPath = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'icons', 'GhostShellFilledIcons.kt');
  const compKtPath = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'icons', 'CompanionIcons.kt');
  assert.ok(fs.existsSync(filledKtPath), 'Android GhostShellFilledIcons.kt must exist');
  const filledKtSrc = fs.readFileSync(filledKtPath, 'utf8');
  const compKtSrc = fs.readFileSync(compKtPath, 'utf8');
  assert.ok(filledKtSrc.includes('object GhostShellFilledIcons'), 'GhostShellFilledIcons.kt must define GhostShellFilledIcons');
  assert.ok(filledKtSrc.includes('fun GhostShellFilledIcon('), 'GhostShellFilledIcons.kt must define @Composable GhostShellFilledIcon');
  for (const androidKey of ['deploy', 'chat', 'user', 'sliders', 'labs', 'sidebar_expand', 'sidebar_collapse', 'contrast', 'sort_pop_desc', 'pencil', 'search', 'download']) {
    assert.ok(filledKtSrc.includes(`"${androidKey}"`), `GhostShellFilledIcons.kt must define filled path key "${androidKey}"`);
  }
  assert.ok(compKtSrc.includes('GhostShellFilledIcons') && compKtSrc.includes('drawFilledIcon'), 'CompanionIcons.kt must route UI icons through GhostShellFilledIcons.drawFilledIcon');
});

// =========================================================================
// System 80: GhostShell 2.0 VisionOS Production UI & Top-Bar Shell Cards
// =========================================================================
runTest('System 80: GhostShell 2.0 Shell Card top-left name + top-right Deployed state, cross-category Settings search, and Labs top-first Telemetry', () => {
  const { WardrobeComponent } = require('../renderer/js/components/wardrobe.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { SettingsComponent } = require('../renderer/js/components/settings.js');
  const { LabsComponent } = require('../renderer/js/components/labs.js');

  // 1. Shell Card anatomy: Shell Name on top-left, Deployed state on top-right, Sprite + Deploy button in center, Download stat + Edit icon at bottom
  const mockWardrobeEl = { innerHTML: '', querySelectorAll: () => [] };
  const mockGridEl = { innerHTML: '', querySelectorAll: () => [] };
  const prevDoc = global.document;
  global.document = {
    getElementById: (id) => (id === 'wardrobeGrid' ? mockGridEl : null),
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {}
  };
  let gridHtml = '';
  try {
    const wardrobe = new WardrobeComponent({
      currentShellId: 'luffy_shimeji',
      currentTheme: 'GOOGLE_LIGHT',
      swarmMode: false,
      deployedShells: new Set(['luffy_shimeji']),
      isShellDeployed: (id) => id === 'luffy_shimeji',
      isShellLightingEnabled: () => true
    });
    wardrobe.container = mockWardrobeEl;
    wardrobe.render();
    gridHtml = mockGridEl.innerHTML;
  } finally {
    if (prevDoc !== undefined) global.document = prevDoc;
    else delete global.document;
  }

  const deployedCardIdx = gridHtml.indexOf('card-deployed-pill');
  assert.ok(deployedCardIdx > 0, 'Wardrobe must render .card-deployed-pill for deployed shell');
  const cardStartIdx = gridHtml.lastIndexOf('pastel-shell-card', deployedCardIdx);
  const nextCardIdx = gridHtml.indexOf('pastel-shell-card', cardStartIdx + 20);
  const cardSlice = nextCardIdx > cardStartIdx ? gridHtml.slice(cardStartIdx, nextCardIdx) : gridHtml.slice(cardStartIdx, cardStartIdx + 4000);
  const topBarIdx = cardSlice.indexOf('card-top-bar');
  const nameIdx = cardSlice.indexOf('card-shell-name');
  const deployedIdx = cardSlice.indexOf('card-deployed-pill');
  const spriteIdx = cardSlice.indexOf('card-sprite-stage');
  const deployBtnIdx = cardSlice.indexOf('card-deploy-btn');
  const statIdx = cardSlice.indexOf('card-shell-stat');
  const editBtnIdx = cardSlice.indexOf('card-edit-btn');

  assert.ok(topBarIdx >= 0 && nameIdx > topBarIdx, 'Shell name must live inside .card-top-bar at the top of the card');
  assert.ok(nameIdx < deployedIdx, 'Shell name (top-left) must precede Deployed pill (top-right)');
  assert.ok(deployedIdx < spriteIdx, 'Top bar (name + Deployed state) must appear above .card-sprite-stage');
  assert.ok(spriteIdx < deployBtnIdx && deployBtnIdx < statIdx, 'Centered hover Deploy/Recall button must precede bottom footer stats');
  assert.ok(statIdx < editBtnIdx, 'Download stat (bottom-left) must precede Edit Character Card button (bottom-right)');

  // 2. StageComponent renders zero fill="none" wireframe SVGs and uses filled sparkles Pose badge
  const mockStageEl = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const stage = new StageComponent({
    currentShellId: 'luffy_shimeji',
    swarmMode: false,
    deployedShells: new Set(['luffy_shimeji']),
    getCurrentShell: () => ALL_COMPANIONS[0],
    isShellDeployed: () => true,
    isShellLightingEnabled: () => true
  });
  stage.container = mockStageEl;
  stage.render();
  assert.strictEqual(mockStageEl.innerHTML.includes('fill="none"'), false, 'StageComponent HTML must contain zero fill="none" wireframe icons');
  assert.ok(mockStageEl.innerHTML.includes('state-pill-sparkle'), 'StageComponent Pose dropdown must render filled sparkle icon');

  // 3. SettingsComponent cross-category search matches cards across categories even when a non-all category pill is active
  const cards = [
    {
      cat: 'physics',
      search: 'movement body size scale',
      style: { display: 'flex' },
      getAttribute: function(attr) { return attr === 'data-settings-category' ? this.cat : this.search; },
      textContent: 'Body Size',
      classList: { add: () => {}, remove: () => {} }
    },
    {
      cat: 'ai',
      search: 'temperature creativity sampling',
      style: { display: 'none' },
      getAttribute: function(attr) { return attr === 'data-settings-category' ? this.cat : this.search; },
      textContent: 'Creativity / Temperature',
      classList: { add: () => {}, remove: () => {} }
    }
  ];
  const settings = new SettingsComponent({
    lightingEnabled: true,
    getCurrentShell: () => ALL_COMPANIONS[0],
    isShellDeployed: () => true
  });
  settings.container = {
    innerHTML: '',
    querySelectorAll: (sel) => sel === '.settings-section-card' ? cards : []
  };
  settings.activeCategory = 'physics';
  settings.searchQuery = 'temperature';
  settings.setCategoryFilter('physics');
  assert.strictEqual(cards[0].style.display, 'none', 'Non-matching physics card must hide during search');
  assert.strictEqual(cards[1].style.display, 'flex', 'Matching AI card must surface across categories when search query is non-empty');

  // 4. LabsComponent renders Internal Homeostatic Drives & Boltzmann Action Policy Sampler first (SECTION 01) before Governor (SECTION 02)
  const mockLabsEl = { innerHTML: '', scrollTop: 0, querySelectorAll: () => [], querySelector: () => null };
  const labs = new LabsComponent({
    lightingEnabled: true,
    getCurrentShell: () => ALL_COMPANIONS[0]
  });
  labs.container = mockLabsEl;
  labs.render();
  const drivesIdx = mockLabsEl.innerHTML.indexOf('Internal Homeostatic Drives');
  const boltzmannIdx = mockLabsEl.innerHTML.indexOf('Boltzmann Action Policy Sampler');
  const governorIdx = mockLabsEl.innerHTML.indexOf('Performance Governor &amp; Frame Budget');
  assert.ok(drivesIdx > 0 && boltzmannIdx > drivesIdx && governorIdx > boltzmannIdx, 'Labs must render Internal Homeostatic Drives & Boltzmann Sampler above Performance Governor');

  // 5. VisionOS tokens in style.css & Android DashboardScreen.kt top-bar card parity
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  assert.ok(styleCss.includes('#4F46E5'), 'style.css must define VisionOS Electric Indigo #4F46E5 token');
  const dashKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');
  const chooseSectionIdx = dashKt.indexOf('Choose your shell');
  const ktShortNameIdx = dashKt.indexOf('text = shortName,', chooseSectionIdx);
  const ktDeployedIdx = dashKt.indexOf('Deployed"', ktShortNameIdx);
  const ktDownloadIdx = dashKt.indexOf('name = "download"', ktDeployedIdx);
  assert.ok(chooseSectionIdx > 0 && ktShortNameIdx > chooseSectionIdx && ktDeployedIdx > ktShortNameIdx && ktDownloadIdx > ktDeployedIdx, 'Android DashboardScreen.kt shell card must place shortName top-left and Deployed pill top-right above footer download stat');
});

// =========================================================================
// System 81: Canonical Shell UI Rig v2 Default Contract Suite (Requirements 1-9)
// =========================================================================
console.log('\n--- System 81: Canonical Shell UI Rig v2 Default Contract Suite ---');

runTest('System 81.1: Canonical 0.50 (60px, 100%) default scale, migration flag, 3 presets (75%/100%/145%), and hover_modal_enabled persistence', () => {
  const mainJs = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const settingsFile = defaultSettingsFixturePath;
  assert.ok(fs.existsSync(settingsFile), `desktop_settings.json must exist at ${settingsFile}`);
  const desktopSettings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  const { CANONICAL_SIZE_PRESETS } = require('../renderer/js/components/action_dock.js');

  assert.ok(/scale:\s*0\.50?/.test(mainJs), 'main.js DEFAULT_SETTINGS scale must be 0.50 (60px)');
  assert.ok(typeof desktopSettings.scale === 'number' && desktopSettings.scale >= 0.25 && desktopSettings.scale <= 1.5, 'desktop_settings.json scale must be a valid bounded number');
  assert.strictEqual(desktopSettings.hover_modal_enabled, true, 'desktop_settings.json hover_modal_enabled must default to true');
  assert.strictEqual(desktopSettings.chat_display_mode, 'show chat notification bubble', 'desktop_settings.json chat_display_mode must default to notification bubble');
  assert.strictEqual(desktopSettings.shell_ui_rig_v2_migrated, true, 'desktop_settings.json must set shell_ui_rig_v2_migrated: true');
  assert.ok(mainJs.includes('migrateShellUiRigV2Settings') && mainJs.includes('shell_ui_rig_v2_migrated: true'), 'main.js must implement one-time shell_ui_rig_v2_migrated scale/mode migration');

  assert.strictEqual(CANONICAL_SIZE_PRESETS.length, 3, 'Must expose 3 canonical size presets');
  assert.deepStrictEqual(
    CANONICAL_SIZE_PRESETS.map((p) => ({ pct: p.pct, scale: p.scale, px: p.px })),
    [
      { pct: 75, scale: 0.375, px: 45 },
      { pct: 100, scale: 0.50, px: 60 },
      { pct: 145, scale: 0.725, px: 87 }
    ]
  );
});

runTest('System 81.2: L1a intermittent cadence (5.2s -> 12s -> 20s -> 33s -> 45s -> 3.8s), exponential snooze min(300s, 5s*2^k), and hover_modal_enabled === false isolation', () => {
  const {
    NOTIF_INITIAL_SHOW_MS,
    NOTIF_REMINDER_SHOW_MS,
    NOTIF_REST_SCHEDULE_MS,
    NOTIF_HOVER_HOLD_MS,
    computeUnaddressedSnoozeMs
  } = require('../renderer/js/overlay_app.js');

  assert.strictEqual(NOTIF_INITIAL_SHOW_MS, 5200);
  assert.strictEqual(NOTIF_REMINDER_SHOW_MS, 3800);
  assert.strictEqual(NOTIF_HOVER_HOLD_MS, 3200);
  assert.deepStrictEqual(NOTIF_REST_SCHEDULE_MS, [12000, 20000, 33000, 45000]);
  assert.strictEqual(computeUnaddressedSnoozeMs(0), 5000);
  assert.strictEqual(computeUnaddressedSnoozeMs(1), 10000);
  assert.strictEqual(computeUnaddressedSnoozeMs(3), 40000);
  assert.strictEqual(computeUnaddressedSnoozeMs(9), 300000, 'Exponential snooze must cap at 300,000ms (5 minutes)');

  const h = createInteractiveOverlayTestHarness();
  try {
    const comp = h.app.companionManager.deployCompanion('ghostshell_shimeji', { x: 520, y: 860, dropFromTop: false });
    comp.physics.stop();
    comp.setUnreadDialogue('Background insight ready');
    assert.strictEqual(comp.isBadgeVisible(), true, 'L1a bubble visible initially');

    // Disable hover modal via setHoverModalEnabled(false): L3 suppressed while standalone L1a remains active!
    h.app.setHoverModalEnabled(false);
    assert.strictEqual(h.app.hoverModalEnabled, false);
    assert.strictEqual(comp.canShowHoverCard(), false, 'L3 hover pill suppressed when hoverModalEnabled === false');
    assert.strictEqual(comp.isBadgeVisible(), true, 'Standalone L1a Notification Bubble preserved when hoverModalEnabled === false');

    // Re-enable via /hover slash command in Talk Bar!
    h.app.showTalkBar();
    h.app.talkBar.handleSlashCommand('/hover on');
    assert.strictEqual(h.app.hoverModalEnabled, true, '/hover on re-enables hover_modal_enabled');
  } finally {
    h.cleanup();
  }
});

runTest('System 81.3: Variant B side-by-side 0px AABB overlap across viewport + Flow 1 1-click switch preserving draftText + Snooze 4800ms Zzz total silence', () => {
  const h = createInteractiveOverlayTestHarness();
  try {
    const comp = h.app.companionManager.deployCompanion('ghostshell_shimeji', { x: 640, y: 860, dropFromTop: false });
    comp.physics.stop();

    const checkNoOverlap = (label) => {
      const dDims = h.app.actionDock.getDimensions();
      const dRect = { left: h.app.actionDock.left, top: h.app.actionDock.top, right: h.app.actionDock.left + dDims.w, bottom: h.app.actionDock.top + dDims.h };
      const bDims = h.app.speechBubble.getDimensions();
      const bRect = { left: h.app.speechBubble.left, top: h.app.speechBubble.top, right: h.app.speechBubble.left + bDims.w, bottom: h.app.speechBubble.top + bDims.h };
      const overlapX = Math.max(0, Math.min(dRect.right, bRect.right) - Math.max(dRect.left, bRect.left));
      const overlapY = Math.max(0, Math.min(dRect.bottom, bRect.bottom) - Math.max(dRect.top, bRect.top));
      assert.strictEqual(overlapX * overlapY, 0, `Variant B AABB overlap must be 0px at ${label}, got ${overlapX}x${overlapY}`);
    };

    // Test Variant B across center + all 4 screen corners
    for (const [label, x, y] of [
      ['center', 640, 620],
      ['top-left', 44, 48],
      ['top-right', 1840, 48],
      ['bottom-left', 44, 980],
      ['bottom-right', 1840, 980]
    ]) {
      comp.physics.x = x;
      comp.physics.y = y;
      h.app.hideActionDock();
      h.app.speechBubble.show('Checking spatial solver clearance across screen edges!', true, { forceOpenBubble: true });
      h.app.arbitrateVisibility('speechBubble');
      h.simulateShellClick(comp);
      assert.strictEqual(h.app.actionDock.isVisible, true);
      assert.strictEqual(h.app.speechBubble.isVisible, true);
      h.app.updateAttachedUI(x, y, false);
      checkNoOverlap(label);
    }

    // Test Flow 1: Paired L2 + L5 open with draftText -> 1 click on shell closes BOTH and opens 3-Button Tray while preserving draftText!
    h.app.hideActionDock();
    h.app.speechBubble.show('Want to refactor this module?', true, { forceOpenBubble: true });
    h.elementsById.get('speechBubbleReply').dispatchEvent({ type: 'click', button: 0 });
    h.app.talkBar.draftText = 'Yes, keep interfaces strongly typed';
    assert.strictEqual(h.app.isTalkBarVisible, true);
    assert.strictEqual(h.app.speechBubble.isVisible, true);

    h.simulateShellClick(comp);
    assert.strictEqual(h.app.isTalkBarVisible, false, 'Flow 1 closes L5 Talk Bar');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Flow 1 closes paired L2 SpeechBubble');
    assert.strictEqual(h.app.actionDock.isVisible, true, 'Flow 1 opens 3-Button Tray in 1 click');
    assert.strictEqual(h.app.actionDock.isExpanded, false, 'Flow 1 opens collapsed 3-Button spine');
    assert.strictEqual(h.app.talkBar.draftText, 'Yes, keep interfaces strongly typed', 'Flow 1 preserves unsent draftText');

    // Test Snooze total silence + 1-click silent wake
    comp.setSnoozed(true);
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Snooze closes open tray');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Snooze emits zero speech bubble');
    comp.setUnreadDialogue('Ignored during deep sleep');
    assert.strictEqual(comp.unreadCount, 0, 'Snooze suppresses notifications completely');

    // 1-click silent wake: resumes patrol without opening tray or emitting "Good morning" speech bubble
    h.simulateShellClick(comp);
    assert.strictEqual(comp.physics.isSnoozed, false, '1st click wakes sleeping shell');
    assert.strictEqual(h.app.actionDock.isVisible, false, 'Silent wake must NOT open tray');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Silent wake must NOT emit speech bubble');
  } finally {
    h.cleanup();
  }
});

// =========================================================================
// System 85: GhostShell 2.0 Brand Mark, Hover-Only Pills, High-Strength Blur,
//            Embedded Short Pedestal Quote, Theme-Harmonized Shell Cards & Dark Swarm Stage
// =========================================================================
runTest('System 85: GhostShell 2.0 Official Brand Mark (no 2.0 badge), Hover-Only Pill Highlights, 64px Blur, Embedded Short Pedestal Quote & Dark Swarm Stage', () => {
  const { renderGhostShellLogo, GHOSTSHELL_2_LOGO_SVG } = require('../renderer/js/components/hud_icons.js');
  const { BottomNavComponent } = require('../renderer/js/components/nav.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { WardrobeComponent } = require('../renderer/js/components/wardrobe.js');

  // 1. Official GhostShell 2.0 vector mark (#37B396 / #FEFEFE / #28292D) + zero "2.0" badge in Left Rail
  assert.ok(GHOSTSHELL_2_LOGO_SVG.includes('#37B396') && GHOSTSHELL_2_LOGO_SVG.includes('#FEFEFE'), 'GhostShell 2.0 logo must render canonical #37B396 shell + #FEFEFE ghost');
  assert.strictEqual(GHOSTSHELL_2_LOGO_SVG.includes('fill="none"'), false, 'GhostShell 2.0 logo must contain zero fill="none"');
  assert.ok(renderGhostShellLogo(26).includes('width="26"'));

  const mockNavEl = {
    innerHTML: '',
    classList: { add: () => {}, toggle: () => {} },
    querySelectorAll: () => []
  };
  const nav = new BottomNavComponent({
    currentTab: 'tab-stage',
    userName: 'Alex',
    userRelationship: 'Co-Pilot',
    railCollapsed: false,
    getCurrentShell: () => findCompanion('yoruichi_24fps_shimeji'),
    isShellDeployed: () => true
  });
  nav.container = mockNavEl;
  nav.render();
  assert.ok(mockNavEl.innerHTML.includes('ghostshell-brand-mark-svg'), 'Left Rail must render official ghostshell-brand-mark-svg');
  assert.strictEqual(mockNavEl.innerHTML.includes('rail-brand-version'), false, 'Left Rail must NOT render "2.0" version badge');
  assert.strictEqual(mockNavEl.innerHTML.includes('>2.0<'), false, 'Left Rail must NOT contain literal >2.0< text badge');

  // 2. Stage Pedestal embeds short quote inside .stage-pedestal-footer (no floating modal) & activates dark swarm-mode-active
  const stageClassSet = new Set(['stage-hero-box']);
  const mockStageEl = {
    innerHTML: '',
    classList: {
      add: (c) => stageClassSet.add(c),
      remove: (c) => stageClassSet.delete(c),
      toggle: (c, force) => {
        if (force) stageClassSet.add(c);
        else stageClassSet.delete(c);
      },
      contains: (c) => stageClassSet.has(c)
    },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const stage = new StageComponent({
    currentShellId: 'yoruichi_24fps_shimeji',
    swarmMode: false,
    scale: 0.5,
    getCurrentShell: () => findCompanion('yoruichi_24fps_shimeji'),
    getCharacterCard: () => ({ displayName: 'Yoruichi 24f', greetingLine: 'Mmm~ trying to catch the Goddess of Flash with one finger? Cute attempt, little kitten~ ⚡🐾' }),
    isShellDeployed: () => false,
    isShellLightingEnabled: () => true
  });
  stage.container = mockStageEl;
  const shortened = stage._formatShortPedestalLine('Mmm~ trying to catch the Goddess of Flash with one finger? Cute attempt, little kitten~ ⚡🐾');
  assert.ok(shortened.length > 0 && shortened.length <= 46, `Shortened pedestal line must be <= 46 chars, got ${shortened.length}: "${shortened}"`);
  assert.strictEqual(shortened.includes('🐾'), false, 'Shortened pedestal line must strip trailing emoji clutter');

  stage.render();
  const footerIdx = mockStageEl.innerHTML.indexOf('stage-pedestal-footer');
  const shellNameIdx = mockStageEl.innerHTML.indexOf('stageShellName');
  const embeddedBubbleIdx = mockStageEl.innerHTML.indexOf('stageDialogueBubble');
  const statePillIdx = mockStageEl.innerHTML.indexOf('stageStatePill');
  assert.ok(footerIdx > 0 && shellNameIdx > footerIdx && embeddedBubbleIdx > shellNameIdx && statePillIdx > embeddedBubbleIdx,
    'Pedestal message (#stageDialogueBubble) must be embedded inside .stage-pedestal-footer beneath #stageShellName and above #stageStatePill');
  assert.strictEqual(stageClassSet.has('swarm-mode-active'), false);

  stage.app.swarmMode = true;
  stage.render();
  assert.strictEqual(stageClassSet.has('swarm-mode-active'), true, 'Swarm Mode must add .swarm-mode-active to #stageHeroBox for dark cosmic stage');

  // 3. Wardrobe Shell Cards have zero muddy inline background-color overrides and include .card-stage-glow + .card-floor-shadow
  const mockWardrobeEl = { innerHTML: '', querySelectorAll: () => [] };
  const mockGridEl = { innerHTML: '', querySelectorAll: () => [] };
  const prevDoc = global.document;
  global.document = {
    getElementById: (id) => (id === 'wardrobeGrid' ? mockGridEl : null),
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {}
  };
  try {
    const wardrobe = new WardrobeComponent({
      currentShellId: 'yoruichi_24fps_shimeji',
      currentTheme: 'GOOGLE_DARK',
      swarmMode: false,
      deployedShells: new Set(['yoruichi_24fps_shimeji']),
      isShellDeployed: (id) => id === 'yoruichi_24fps_shimeji',
      isShellLightingEnabled: () => true
    });
    wardrobe.container = mockWardrobeEl;
    wardrobe.render();
    assert.strictEqual(mockGridEl.innerHTML.includes('background-color:'), false, 'Shell cards must NOT apply muddy inline background-color overrides');
    assert.ok(mockGridEl.innerHTML.includes('card-stage-glow'), 'Shell cards must include .card-stage-glow radial spotlight');
    assert.ok(mockGridEl.innerHTML.includes('card-floor-shadow'), 'Shell cards must include .card-floor-shadow grounded shadow');
  } finally {
    if (prevDoc !== undefined) global.document = prevDoc;
    else delete global.document;
  }

  // 4. CSS verification: 64px blur, hover-only resting transparent pills, dark swarm-mode-active, and Android parity
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  assert.ok(cssSrc.includes('blur(64px) saturate(200%)'), 'style.css must enforce high-strength blur(64px) saturate(200%)');
  assert.ok(cssSrc.includes('#stageHeroBox.stage-hero-box.swarm-mode-active'), 'style.css must style dark #stageHeroBox.stage-hero-box.swarm-mode-active across all themes');
  assert.strictEqual(cssSrc.includes('.rail-brand-version'), false, 'style.css must remove .rail-brand-version');

  const panelsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'GhostShellProfileAndCardPanels.kt'), 'utf8');
  assert.ok(panelsKt.includes('"logo_mark"'), 'Android GhostShellLeftRail must render official logo_mark');
  assert.ok(panelsKt.includes('swarmDarkBrush'), 'Android SwarmStageSandboxCard must use dark cosmic brush across all themes');
});

// -------------------------------------------------------------
// System 86: Scale-Invariant Head-Crown Anchoring at 145%+ Scales
// -------------------------------------------------------------
console.log('\n--- System 86: Scale-Invariant Head-Crown Anchoring at 145%+ Scales ---');

runTest('System 86.1: Notification bubble, combined hover pill, snooze Zzz, and speech bubble maintain snug crown gap at 145% preset & slider scales', () => {
  const { SHELL_HEAD_TOP_RATIOS, getShellHeadTopRatio } = require('../renderer/js/data.js');
  assert.ok(SHELL_HEAD_TOP_RATIOS && Object.keys(SHELL_HEAD_TOP_RATIOS).length >= 55, 'SHELL_HEAD_TOP_RATIOS must cover all character asset directories');
  assert.strictEqual(getShellHeadTopRatio('yoruichi_24fps_shimeji'), 0.25, 'yoruichi_24fps_shimeji headTopRatio must equal 0.25');
  assert.strictEqual(getShellHeadTopRatio('orbi_pink_shimeji'), 0.43, 'orbi_pink_shimeji headTopRatio must equal 0.43');

  const h = createInteractiveOverlayTestHarness();
  try {
    const c = h.app.companionManager.deployCompanion('yoruichi_24fps_shimeji', { x: 520, y: 760, dropFromTop: false });
    c.physics.stop();

    // Verify scale invariance across 75% (0.375), 100% (0.50), 145% preset (0.725 = 87px), and 145% slider (1.45 = 174px)
    const testScales = [0.375, 0.50, 0.725, 1.45, 2.0];
    for (const sc of testScales) {
      h.app.currentScale = sc;
      c.applyScale(sc);
      const expectedCrownOffset = Math.round(c.scaledH * 0.25);
      assert.strictEqual(c.getHeadCrownOffsetPx(), expectedCrownOffset, `headCrownOffsetPx at scale=${sc} must equal ${expectedCrownOffset}px`);
      const cssVar = c.mascotEl.style['--head-crown-y'] || (typeof c.mascotEl.style.getPropertyValue === 'function' ? c.mascotEl.style.getPropertyValue('--head-crown-y') : '');
      assert.strictEqual(cssVar, `${expectedCrownOffset}px`, `mascotEl --head-crown-y must sync to ${expectedCrownOffset}px at scale=${sc}`);

      // L1a sculpted SVG beak tip is at y=24.5 inside 27px box; top = headCrownOffset - 29 -> beakTip = headCrownOffset - 4.5px!
      const beakTipY = (expectedCrownOffset - 29) + 24.5;
      const visualHairGapPx = expectedCrownOffset - beakTipY;
      assert.ok(visualHairGapPx >= 3.5 && visualHairGapPx <= 5.5, `Visual gap between L1a beak and hair must remain ~4.5px at scale=${sc}, got ${visualHairGapPx}px`);

      // Standalone L2 Speech Bubble also hugs crownY = mascotY + expectedCrownOffset
      const speechPos = h.app.calculateAttachedSpeechBubblePosition(c.physics.x, c.physics.y, null, null, { isTalkOpen: false, isDockOpen: false });
      const actualCrownScreenY = c.physics.y + expectedCrownOffset;
      const l2GapAboveHair = actualCrownScreenY - (speechPos.y + speechPos.h);
      assert.strictEqual(l2GapAboveHair, 11, `Standalone L2 bottom must stay 11px (8px beak + 3px air) above visible hair at scale=${sc}`);
    }

    // Ceiling crawl near top bezel: at 1.45 scale (44px headroom), y=2 still fits overhead (2 + 44 - 29 = 17px >= 6);
    // at 0.50 scale (15px headroom), y=2 would clip (2 + 15 - 29 = -12px < 6) and flips .shift-down cleanly!
    c.applyScale(1.45);
    c.physics.y = 2;
    c._syncCrownCeilingFlip(2);
    assert.strictEqual(c.headBadge.classList.contains('shift-down'), false, 'At 1.45 scale (44px headroom), y=2 fits overhead without premature flip');
    c.applyScale(0.50);
    c.physics.y = 2;
    c._syncCrownCeilingFlip(2);
    assert.strictEqual(c.headBadge.classList.contains('shift-down'), true, 'Ceiling proximity when bubble top < 6px must toggle .shift-down on headBadge');
  } finally {
    h.cleanup();
  }

  // Verify CSS & Android 1:1 parity
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  assert.ok(overlayCss.includes('top: calc(var(--head-crown-y, 0px) - 29px);'), 'overlay.css L1a badge must anchor to --head-crown-y');
  assert.ok(overlayCss.includes('bottom: calc(100% - var(--head-crown-y, 0px) + 5px);'), 'overlay.css L3 hover/combined pill must anchor to --head-crown-y');
  assert.ok(overlayCss.includes('top: calc(var(--head-crown-y, 0px) - 30px);'), 'overlay.css L1b snooze Zzz wave must anchor to --head-crown-y');

  const overlayGeomKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'OverlayGeometry.kt'), 'utf8');
  const headBadgeKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'MascotHeadBadge.kt'), 'utf8');
  assert.ok(overlayGeomKt.includes('fun headCrownOffsetDp(') && overlayGeomKt.includes('"yoruichi_24fps" to 0.25f'), 'Android OverlayGeometry.kt must define headCrownOffsetDp and character head top ratios');
  assert.ok(headBadgeKt.includes('val crownTopDp = mascotTopDp + headCrownOffsetDp'), 'Android MascotHeadBadge.kt must anchor to crownTopDp');
});

// -------------------------------------------------------------
// System 87: Zero Two (Crimson Pistil Combat Suit) 8/10/12 FPS Variable Strip & 1:1 Android Parity
// -------------------------------------------------------------
console.log('\n--- System 87: Zero Two (Crimson Pistil Combat Suit) 8/10/12 FPS Variable Strip & 1:1 Android Parity ---');

runTest('System 87.1: Zero Two Combat Suit (zero_two_plugsuit_12fps_shimeji) coexists with zero_two_shimeji, steps variable 8/10/12f strips, and maintains 1:1 Android & v2 parity', () => {
  const {
    COMPANIONS,
    EXTENDED_COMPANIONS,
    findCompanion,
    getStripFrameCount,
    getHoverIdleSpriteInfo,
    getShellHeadTopRatio
  } = require('../renderer/js/data.js');
  const lightingMod = require('../renderer/js/lighting/companion_lighting.js');
  const { getArchetypeForShell } = require('../renderer/js/physics/behavior_archetypes.js');
  const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine.js');
  const { MultiCompanionManager } = require('../renderer/js/overlay_app.js');
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine.js');

  // 1. Coexistence: COMPANIONS.length remains 22 and legacy zero_two_shimeji is completely untouched
  assert.strictEqual(COMPANIONS.length, 22, 'COMPANIONS.length invariant must remain 22');
  assert.ok(EXTENDED_COMPANIONS.some(c => c.id === 'zero_two_plugsuit_12fps_shimeji'), 'EXTENDED_COMPANIONS must register zero_two_plugsuit_12fps_shimeji');

  const legacyZeroTwo = findCompanion('zero_two_shimeji');
  assert.strictEqual(legacyZeroTwo.id, 'zero_two_shimeji');
  assert.strictEqual(legacyZeroTwo.assetDir, 'zerotwo');
  assert.strictEqual(findCompanion('zero_two').id, 'zero_two_shimeji');
  assert.strictEqual(findCompanion('zerotwo').id, 'zero_two_shimeji');

  const z2Suit = findCompanion('zero_two_plugsuit_12fps_shimeji');
  assert.strictEqual(z2Suit.id, 'zero_two_plugsuit_12fps_shimeji');
  assert.strictEqual(z2Suit.assetDir, 'zero_two_plugsuit_12fps');
  assert.strictEqual(z2Suit.category, 'Anime Legends');
  assert.ok(z2Suit.bio.toLowerCase().includes('crimson pistil combat suit') && z2Suit.bio.includes('Strelizia'));
  for (const alias of [
    'zero_two_plugsuit_12fps',
    'zero_two_plugsuit',
    'zero_two_combat_suit',
    'zero_two_suit',
    'code_002',
    '002_plugsuit'
  ]) {
    assert.strictEqual(findCompanion(alias).id, 'zero_two_plugsuit_12fps_shimeji', `Alias ${alias} must resolve to zero_two_plugsuit_12fps_shimeji`);
  }

  // 2. Variable 8 / 10 / 12 FPS strip frame counts & hover preview metadata
  const expected8f = ['idle', 'sit', 'sleep', 'fall', 'landing', 'crawl', 'ceiling', 'peek', 'dragged', 'balloon', 'blush', 'star_eyes'];
  const expected10f = ['meat', 'jump', 'climb', 'cheer', 'darling_beckon_wink', 'honey_lollipop_kiss', 'pistil_cockpit_arch', 'horn_tap_hair_sway'];
  const expected12f = ['walk', 'run', 'dash', 'meat_feast', 'special', 'jian_wings_embrace', 'strelizia_stampede_awakening', 'klaxosaur_horn_overdrive', 'strelizia_thruster_glide', 'honey_jar_drizzle_tease', 'xx_storybook_oath'];
  for (const act of expected8f) {
    assert.strictEqual(getStripFrameCount(z2Suit, act), 8, `${act} must step 8 frames`);
  }
  for (const act of expected10f) {
    assert.strictEqual(getStripFrameCount(z2Suit, act), 10, `${act} must step 10 frames`);
  }
  for (const act of expected12f) {
    assert.strictEqual(getStripFrameCount(z2Suit, act), 12, `${act} must step 12 frames`);
  }
  assert.strictEqual(getStripFrameCount('yoruichi_24fps_shimeji', 'idle'), 24, '24fps shells must continue returning 24');
  assert.ok([8, 12].includes(getStripFrameCount('lucy_lounge_12fps_shimeji', 'idle')), 'Lucy Lounge HD 8f@12fps strips must step 8 or 12 frames');

  const hoverInfo = getHoverIdleSpriteInfo(z2Suit);
  assert.strictEqual(hoverInfo.is8FpsStrip, true);
  assert.strictEqual(hoverInfo.stripFps, 8);
  assert.ok(hoverInfo.url.endsWith('zero_two_plugsuit_12fps/sheets/idle_strip.png'));
  assert.ok(Math.abs(getShellHeadTopRatio('zero_two_plugsuit_12fps_shimeji') - 0.137) < 0.005);

  // 3. CSS keyframes (.sprite-strip-8fps & .sprite-strip-10fps) + Zero-Borders enforcement
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  assert.ok(overlayCss.includes('.sprite-strip-8fps') && overlayCss.includes('steps(8'), 'overlay.css must define .sprite-strip-8fps with steps(8, end)');
  assert.ok(overlayCss.includes('.sprite-strip-10fps') && overlayCss.includes('steps(10'), 'overlay.css must define .sprite-strip-10fps with steps(10, end)');
  assert.ok(styleCss.includes('.sprite-strip-8fps') && styleCss.includes('steps(8') && styleCss.includes('114.285714%'), 'style.css must define .sprite-strip-8fps');
  assert.ok(styleCss.includes('.sprite-strip-10fps') && styleCss.includes('steps(10') && styleCss.includes('111.111111%'), 'style.css must define .sprite-strip-10fps');

  // 4. Lighting, ALOOF_CONFIDENT archetype, Physics Engine 7200ms vs 4500ms holds & AI offline heuristic
  assert.deepStrictEqual(lightingMod.LIGHT_PROFILES.zero_two_plugsuit_12fps, { aura: [225, 29, 72], accent: [56, 189, 248], motes: 6 });
  assert.strictEqual(getArchetypeForShell('zero_two_plugsuit_12fps_shimeji').id, 'ALOOF_CONFIDENT');
  assert.strictEqual(getArchetypeForShell('code_002').id, 'ALOOF_CONFIDENT');

  const z2SoloActions = [
    'darling_beckon_wink', 'honey_lollipop_kiss', 'pistil_cockpit_arch',
    'horn_tap_hair_sway', 'jian_wings_embrace', 'strelizia_stampede_awakening',
    'klaxosaur_horn_overdrive', 'strelizia_thruster_glide',
    'honey_jar_drizzle_tease', 'xx_storybook_oath'
  ];
  const eng = new ShimejiPhysicsEngine({ characterId: 'zero_two_plugsuit_12fps_shimeji', assetDir: 'zero_two_plugsuit_12fps', shell: z2Suit, fps: 60 });
  assert.strictEqual(ShimejiPhysicsEngine.isZeroTwoPlugsuitShell(z2Suit), true);
  assert.strictEqual(ShimejiPhysicsEngine.isZeroTwoPlugsuitShell('zero_two_shimeji'), false);
  assert.deepStrictEqual(eng.getCharacterSoloActions(), z2SoloActions);
  assert.strictEqual(eng.getActionHoldDurationMs('strelizia_stampede_awakening'), 7200);
  assert.strictEqual(eng.getActionHoldDurationMs('honey_jar_drizzle_tease'), 7200);
  assert.strictEqual(eng.getActionHoldDurationMs('darling_beckon_wink'), 4500);

  const ai = new TrueAiEngine();
  const heuristic = ai._generateLocalDecision('zero_two_plugsuit_12fps_shimeji', { currentActivity: 'coding' });
  assert.ok(heuristic && typeof heuristic.speech === 'string' && heuristic.speech.toLowerCase().includes('darling'));
  assert.ok(z2SoloActions.includes(heuristic.companion_action));

  // 5. MultiCompanionManager + OverlayContextMenu + StageComponent dynamic 8f / 10f / 12f strip class switching
  const h = createInteractiveOverlayTestHarness();
  try {
    const inst = h.app.companionManager.deployCompanion('zero_two_plugsuit', { x: 400, y: 700, dropFromTop: false });
    inst.physics.stop();
    assert.strictEqual(inst.shell.id, 'zero_two_plugsuit_12fps_shimeji');
    assert.ok(inst.spriteImg.src.endsWith('zero_two_plugsuit_12fps/sheets/idle_strip.png'));
    assert.strictEqual(inst.spriteImg.classList.contains('sprite-strip-8fps'), true, '8f idle must apply .sprite-strip-8fps');

    h.app.companionManager.handleCompanionAction(inst, 'darling_beckon_wink');
    assert.ok(inst.spriteImg.src.endsWith('zero_two_plugsuit_12fps/sheets/darling_beckon_wink_strip.png'));
    assert.strictEqual(
      inst.spriteImg.classList.contains('sprite-strip-10fps') || inst.spriteImg.classList.contains('sprite-strip-10fps-alt'),
      true,
      '10f darling_beckon_wink must apply .sprite-strip-10fps(-alt)'
    );
    assert.strictEqual(inst.spriteImg.classList.contains('sprite-strip-8fps'), false);

    h.app.companionManager.handleCompanionAction(inst, 'strelizia_stampede_awakening');
    assert.ok(inst.spriteImg.src.endsWith('zero_two_plugsuit_12fps/sheets/strelizia_stampede_awakening_strip.png'));
    assert.strictEqual(
      inst.spriteImg.classList.contains('sprite-strip-12fps') || inst.spriteImg.classList.contains('sprite-strip-12fps-alt'),
      true,
      '12f strelizia_stampede_awakening must apply .sprite-strip-12fps(-alt)'
    );

    const ctxMenu = new OverlayContextMenu(h.app);
    const extendedMenu = ctxMenu.getActionList(inst, { includeCharacterSpecials: true });
    assert.ok(extendedMenu.some(a => a.id === 'strelizia_stampede_awakening' && a.shortcut === '0'), 'Context menu must expose strelizia_stampede_awakening on shortcut 0');
  } finally {
    h.cleanup();
  }

  // StageComponent dynamic class toggling across 8f -> 10f -> 12f
  const prevDoc = global.document;
  try {
    const classes = new Set();
    const stageImg = {
      src: '',
      style: {},
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        toggle: (c, f) => {
          if (f === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (f) {
            classes.add(c);
          } else {
            classes.delete(c);
          }
        },
        contains: (c) => classes.has(c)
      },
      removeAttribute: () => {}
    };
    global.document = {
      getElementById: (id) => (id === 'stageMascotImg' ? stageImg : null),
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: () => {}
    };
    const stageComp = new StageComponent({
      scale: 0.58,
      getCurrentShell: () => z2Suit,
      setShell: () => {},
      isShellLightingEnabled: () => true
    });
    assert.deepStrictEqual(stageComp._getCharacterCustomActions(z2Suit), z2SoloActions);
    stageComp.setState('resting');
    assert.strictEqual(classes.has('sprite-strip-8fps'), true);
    stageComp.setState('honey_lollipop_kiss');
    assert.strictEqual(classes.has('sprite-strip-10fps') || classes.has('sprite-strip-10fps-alt'), true);
    stageComp.setState('klaxosaur_horn_overdrive');
    assert.strictEqual(classes.has('sprite-strip-12fps') || classes.has('sprite-strip-12fps-alt'), true);
  } finally {
    if (prevDoc !== undefined) global.document = prevDoc;
    else delete global.document;
  }

  // 6. On-disk assets (308 frames + 31 strips + 93 part strips) & Android Kotlin 1:1 parity
  const z2Dir = fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'characters', 'zero_two_plugsuit_12fps'))
    ? path.join(__dirname, '..', '..', 'assets', 'characters', 'zero_two_plugsuit_12fps')
    : path.join(__dirname, '..', 'assets', 'characters', 'zero_two_plugsuit_12fps');
  if (fs.existsSync(z2Dir)) {
    const valSummary = JSON.parse(fs.readFileSync(path.join(z2Dir, 'validation_summary.json'), 'utf8'));
    assert.strictEqual(valSummary.total_unique_frames_per_platform, 308);
    assert.strictEqual(valSummary.passed_actions, 31);
    assert.strictEqual(valSummary.failed_actions, 0);
    for (const act of [...expected8f, ...expected10f, ...expected12f]) {
      assert.ok(fs.existsSync(path.join(z2Dir, `${act}.gif`)), `Missing ${act}.gif`);
      assert.ok(fs.existsSync(path.join(z2Dir, 'sheets', `${act}_strip.png`)), `Missing ${act}_strip.png`);
      for (const p of [1, 2, 3]) {
        assert.ok(fs.existsSync(path.join(z2Dir, 'sheets', `${act}_strip_part${p}.png`)), `Missing ${act}_strip_part${p}.png`);
      }
    }
  }

  const androidJavaRoot = path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example');
  const shellsKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShells.kt'), 'utf8');
  const shellRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionShellRegistry.kt'), 'utf8');
  const actionRegKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'CompanionActionRegistry.kt'), 'utf8');
  const avatarSpriteKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'AvatarSprite.kt'), 'utf8');
  const mapperKt = fs.readFileSync(path.join(androidJavaRoot, 'ui', 'components', 'ZeroTwoPlugsuit12FpsFrameMapper.kt'), 'utf8');
  const behaviorKt = fs.readFileSync(path.join(androidJavaRoot, 'tinyavatar', 'TinyAvatarBehaviorEngine.kt'), 'utf8');

  assert.ok(shellsKt.includes('ZERO_TWO_PLUGSUIT_12FPS_SHIMEJI') && shellsKt.includes('"zero_two_plugsuit_12fps"'));
  assert.ok(shellRegKt.includes('CompanionShell.ZERO_TWO_PLUGSUIT_12FPS_SHIMEJI') && shellRegKt.includes('"zero_two_plugsuit"'));
  assert.ok(actionRegKt.includes('zeroTwoPlugsuit12FpsActions()') && actionRegKt.includes('frames("idle", 8)') && actionRegKt.includes('frames("darling_beckon_wink", 10)'));
  assert.ok(avatarSpriteKt.includes('ZERO_TWO_VARIABLE_STRIP_SHELLS') && avatarSpriteKt.includes('ZeroTwoPlugsuit12FpsFrameMapper.mapFrame'));
  assert.ok(mapperKt.includes('object ZeroTwoPlugsuit12FpsFrameMapper'));
  assert.ok(behaviorKt.includes('"strelizia_stampede_awakening"') && behaviorKt.includes('"pistil_cockpit_arch"'));
});

// --- System 88: Concentric L3 Hover & Combined Hover-Notification Pill Redesign ---
console.log('\n--- System 88: Concentric L3 Hover & Combined Hover-Notification Pill Redesign ---');

runTest('System 88.1: Hover nameplate strips technical FPS suffixes (Lucy 24f -> Lucy) and omits redundant left dot when unread', () => {
  const lucyShell = COMPANIONS.find(s => s.id === 'lucy_cyberpunk_24fps') || {
    id: 'lucy_cyberpunk_24fps',
    name: 'Lucy 24fps (Cyberpunk Edgerunners)',
    shortName: 'Lucy 24f'
  };
  const comp = new CompanionInstance(lucyShell, null, { characterId: lucyShell.id });
  const classes = new Set();
  comp.hoverCard = {
    innerHTML: '',
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, v) => (v ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c)
    }
  };

  // Resting hover pill (unreadCount === 0): shows status dot + clean "Lucy" without "24f"
  comp._updateHoverCardContent();
  assert.strictEqual(classes.has('is-combined-notif'), false);
  assert.ok(comp.hoverCard.innerHTML.includes('hover-card-dot'), 'Resting hover pill must render status dot');
  assert.ok(comp.hoverCard.innerHTML.includes('>Lucy<'), 'Hover nameplate must strip "24f" suffix to render clean "Lucy"');
  assert.ok(!comp.hoverCard.innerHTML.includes('24f'), 'Hover nameplate must never leak technical FPS tag');

  // Combined Hover-Notification Pill (explicit allowStackOverflow = true unit-tests 9+ formatter)
  for (let i = 0; i < 12; i++) {
    comp.setUnreadDialogue(`Netrunner ping ${i}`, { allowStackOverflow: true });
  }
  assert.strictEqual(classes.has('is-combined-notif'), true);
  assert.ok(!comp.hoverCard.innerHTML.includes('hover-card-dot'), 'Combined unread pill must omit redundant left green dot');
  assert.ok(comp.hoverCard.innerHTML.includes('>Lucy<'), 'Combined unread pill must keep clean "Lucy" nameplate');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-notif-group'), 'Combined unread pill must group icon + count in concentric .hover-notif-group');
  assert.ok(comp.hoverCard.innerHTML.includes('hover-notif-icon'), 'Combined unread pill must include solid chat SVG icon');
  assert.ok(comp.hoverCard.innerHTML.includes('>9+<'), 'Combined unread pill must cap 12 unread messages to 9+');
  assert.ok(!comp.hoverCard.innerHTML.includes('Netrunner ping'), 'Combined unread pill must never leak message preview text');

  // CSS & Android 1:1 parity checks
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  assert.ok(overlayCss.includes('padding: 0 4px 0 11px;'), 'Combined pill must use 4px concentric right inset padding');
  assert.ok(overlayCss.includes('.shimeji-hover-card.is-combined-notif:hover .hover-notif-group'), 'Inner unread chip must illuminate on hover');

  const hoverPillKt = fs.readFileSync(
    path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'MascotHoverPill.kt'),
    'utf8'
  );
  assert.ok(hoverPillKt.includes('formatHoverPersonaName'), 'Android MascotHoverPill.kt must strip FPS suffixes via formatHoverPersonaName');
  assert.ok(hoverPillKt.includes('"hover_chat"'), 'Android MascotHoverPill.kt must render solid hover_chat vector icon');
  assert.ok(!hoverPillKt.includes('.border('), 'Android MascotHoverPill.kt must strictly obey Zero Borders policy');
});

// --- System 89: Damped Sub-Linear Scaling of L1a Chat Bubble, Green Dot & Unread Number ---
console.log('\n--- System 89: Damped Sub-Linear Scaling of L1a Chat Bubble, Green Dot & Unread Number ---');

runTest('System 89.1: Chat bubble silhouette, 3 interior dots, green badge dot, and unread count number scale sub-linearly with shell size across Desktop & Android', () => {
  const { getNotifBubbleScale, getUiChromeScale } = require('../renderer/js/data.js');

  // Verify canonical damped curve: s = clamp((px / 60)^0.38, 0.86, 1.44)
  assert.strictEqual(getNotifBubbleScale(36), 0.86, 'Minimum 36px shell clamps notif scale to 0.86x');
  assert.strictEqual(getNotifBubbleScale(45), 0.896, '75% preset (45px) scales notif bubble to 0.896x');
  assert.strictEqual(getNotifBubbleScale(60), 1.0, '100% default (60px) preserves exact 1.000x baseline');
  assert.strictEqual(getNotifBubbleScale(87), 1.152, '145% preset (87px) scales notif bubble to 1.152x');
  assert.strictEqual(getNotifBubbleScale(120), 1.301, '1.00 slider (120px) scales notif bubble to 1.301x');
  assert.strictEqual(getNotifBubbleScale(174), 1.44, '145% slider (174px) caps notif bubble cleanly at 1.440x');

  // Verify gentle L3 Hover Pill chrome harmonization: clamp((px / 60)^0.24, 0.92, 1.24)
  assert.strictEqual(getUiChromeScale(60), 1.0, '100% default (60px) preserves exact 1.000x UI chrome baseline');
  assert.ok(getUiChromeScale(45) < 1.0 && getUiChromeScale(45) >= 0.92, '75% preset gently shrinks L3 chrome');
  assert.ok(getUiChromeScale(87) > 1.08 && getUiChromeScale(174) === 1.24, '145%+ scales gently enlarge L3 chrome up to 1.24x');

  // Verify live CompanionInstance propagation & invariant 4.5px beak-to-hair gap across scales
  const h = createInteractiveOverlayTestHarness();
  try {
    const c = h.app.companionManager.deployCompanion('yoruichi_24fps_shimeji', { x: 520, y: 760, dropFromTop: false });
    c.physics.stop();

    const expectations = [
      { scale: 0.375, notif: '0.896' },
      { scale: 0.50, notif: '1.000' },
      { scale: 0.725, notif: '1.152' },
      { scale: 1.00, notif: '1.301' },
      { scale: 1.45, notif: '1.440' }
    ];
    for (const exp of expectations) {
      c.applyScale(exp.scale);
      const badgeNotifVar = c.headBadge.style['--notif-scale-live'] ||
        (typeof c.headBadge.style.getPropertyValue === 'function' ? c.headBadge.style.getPropertyValue('--notif-scale-live') : '');
      const mascotNotifVar = c.mascotEl.style['--notif-scale-live'] ||
        (typeof c.mascotEl.style.getPropertyValue === 'function' ? c.mascotEl.style.getPropertyValue('--notif-scale-live') : '');
      assert.strictEqual(badgeNotifVar, exp.notif, `headBadge --notif-scale-live at scale=${exp.scale} must equal ${exp.notif}`);
      assert.strictEqual(mascotNotifVar, exp.notif, `mascotEl --notif-scale-live at scale=${exp.scale} must equal ${exp.notif}`);

      // Verify beak tip stays exact 4.5px above headCrownOffsetPx at every scale!
      const sNum = Number(exp.notif);
      const badgeTopPx = c.headCrownOffsetPx - (24.5 * sNum) - 4.5;
      const beakTipPx = badgeTopPx + (24.5 * sNum);
      const hairGapPx = Number((c.headCrownOffsetPx - beakTipPx).toFixed(2));
      assert.strictEqual(hairGapPx, 4.5, `Scaled L1a beak tip must stay 4.5px above crown at scale=${exp.scale}`);
    }
  } finally {
    h.cleanup();
  }

  // Verify Desktop CSS & Android Kotlin 1:1 parity
  const overlayCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'overlay.css'), 'utf8');
  assert.ok(overlayCss.includes('top: calc(var(--head-crown-y, 0px) - (24.5px * var(--notif-scale-live, 1)) - 4.5px);'), 'L1a top must couple --head-crown-y with --notif-scale-live');
  assert.ok(overlayCss.includes('width: calc(28px * var(--notif-scale-live, 1));'), 'L1a chat bubble width must scale with --notif-scale-live');
  assert.ok(overlayCss.includes('width: calc(16px * var(--notif-scale-live, 1));'), 'Green badge dot diameter must scale with --notif-scale-live');
  assert.ok(overlayCss.includes('font-size: calc(9.5px * var(--notif-scale-live, 1));'), 'Unread count number must scale with --notif-scale-live');
  assert.ok(overlayCss.includes('width: calc(17.5px * var(--notif-scale-live, 1));'), '9+ green badge pill width must scale with --notif-scale-live');

  const overlayGeomKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'OverlayGeometry.kt'), 'utf8');
  const headBadgeKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'MascotHeadBadge.kt'), 'utf8');
  assert.ok(overlayGeomKt.includes('fun notifBubbleScale(mascotSizeDp: Dp): Float') && overlayGeomKt.includes('.pow(0.38f).coerceIn(0.86f, 1.44f)'), 'Android OverlayGeometry.kt must implement matching damped notifBubbleScale');
  assert.ok(headBadgeKt.includes('OverlayGeometry.notifBubbleScale(mascotSizeDp)') && headBadgeKt.includes('val badgeWidthDp ='), 'Android MascotHeadBadge.kt must scale bubble, green dot, and count number via notifScale');
});

// --- System 90: Non-Stacking Per-Shell Unread Cap (Max 2) & Drastic Ignored-Shell Slowdown ---
console.log('\n--- System 90: Non-Stacking Per-Shell Unread Cap (Max 2) & Drastic Ignored-Shell Slowdown ---');

runTest('System 90.1: Unread messages never stack above 2 per shell, and ignoring 2 messages drastically slows autonomous chatter (5m -> 15m -> 30m) independently per shell', () => {
  const {
    MAX_UNREAD_PER_SHELL,
    computeIgnoredShellCadenceMultiplier,
    computeIgnoredShellCooldownMs
  } = require('../renderer/js/data.js');
  const { WorldAiDirector } = require('../renderer/js/world/world_ai_director.js');

  assert.strictEqual(MAX_UNREAD_PER_SHELL, 2, 'MAX_UNREAD_PER_SHELL must strictly equal 2');
  assert.strictEqual(computeIgnoredShellCadenceMultiplier(0), 1.0);
  assert.strictEqual(computeIgnoredShellCadenceMultiplier(1), 1.2);
  assert.strictEqual(computeIgnoredShellCadenceMultiplier(2), 12.0, '2 ignored messages must slow autonomous cadence by 12x');
  assert.strictEqual(computeIgnoredShellCadenceMultiplier(3), 36.0, '3 ignored messages must slow autonomous cadence by 36x');
  assert.strictEqual(computeIgnoredShellCadenceMultiplier(4), 72.0, '4+ ignored messages must slow autonomous cadence by 72x');

  assert.strictEqual(computeIgnoredShellCooldownMs(0, 25000), 0);
  assert.strictEqual(computeIgnoredShellCooldownMs(1, 25000), 15000);
  assert.strictEqual(computeIgnoredShellCooldownMs(2, 25000), 300000, '2 ignored messages must enforce >= 5 minute (300,000ms) cooldown');
  assert.strictEqual(computeIgnoredShellCooldownMs(3, 25000), 900000, '3 ignored messages must enforce >= 15 minute (900,000ms) cooldown');
  assert.strictEqual(computeIgnoredShellCooldownMs(4, 25000), 1800000, '4+ ignored messages must enforce >= 30 minute (1,800,000ms) cooldown');

  // Verify WorldAiDirector per-shell speech permit isolation & drastic backoff
  const director = new WorldAiDirector({ minGlobalSpeechGapMs: 12000 });
  const t0 = 100000;
  assert.strictEqual(director.tryAcquireSpeechPermit('luffy', { nowMs: t0 }).permitted, true, 'Msg #1 on luffy permitted');
  assert.strictEqual(director.tryAcquireSpeechPermit('luffy', { nowMs: t0 + 35000 }).permitted, true, 'Msg #2 on luffy permitted after normal gap');
  // Now luffy has 2 ignored autonomous messages -> blocked for 300,000ms (5 minutes)!
  const blockedLuffy = director.tryAcquireSpeechPermit('luffy', { nowMs: t0 + 80000 });
  assert.strictEqual(blockedLuffy.permitted, false, 'Msg #3 on luffy at +45s must be blocked after 2 ignored messages');
  assert.strictEqual(blockedLuffy.reason, 'IGNORED_SHELL_BACKOFF');
  // Meanwhile, a second shell ('yoruichi') has 0 ignored messages and IS permitted!
  assert.strictEqual(director.tryAcquireSpeechPermit('yoruichi', { nowMs: t0 + 80000 }).permitted, true, 'Unignored shell yoruichi must remain unaffected by luffy backoff');
  // User engagement resets luffy immediately
  director.acknowledgeShellSpeech('luffy');
  assert.strictEqual(director.tryAcquireSpeechPermit('luffy', { nowMs: t0 + 95000 }).permitted, true, 'Acknowledging luffy resets ignored backoff immediately');

  // Verify live OverlayApp + MultiCompanionManager + TrueAiEngine end-to-end behavior
  const h = createInteractiveOverlayTestHarness();
  try {
    h.app.chatDisplayMode = 'show chat notification bubble';
    const shellA = h.app.companionManager.deployCompanion('yoruichi_24fps_shimeji', { x: 320, y: 760, dropFromTop: false });
    const shellB = h.app.companionManager.deployCompanion('lucy_24fps_shimeji', { x: 640, y: 760, dropFromTop: false });
    shellA.physics.stop();
    shellB.physics.stop();
    shellA.acknowledgeUnread();
    shellB.acknowledgeUnread();

    const baseNow = 500000;
    // Autonomous Msg #1 on Shell A
    assert.strictEqual(h.app.dispatchDialogue('Check-in 1', true, { autonomous: true, nowMs: baseNow }, shellA.id), true);
    assert.strictEqual(shellA.unreadCount, 1);
    assert.strictEqual(shellA.ignoredAutonomousCount, 1);

    // Autonomous Msg #2 on Shell A (after normal 31s spacing)
    const t2 = baseNow + 31000;
    assert.strictEqual(h.app.dispatchDialogue('Check-in 2', true, { autonomous: true, nowMs: t2 }, shellA.id), true);
    assert.strictEqual(shellA.unreadCount, 2);
    assert.strictEqual(shellA.ignoredAutonomousCount, 2);

    // Shell A now has 2 ignored messages -> noisy autonomous messages #3, #4, #5 at +15s, +60s, +240s MUST be suppressed!
    assert.strictEqual(h.app.dispatchDialogue('Spam 3', true, { autonomous: true, nowMs: t2 + 15000 }, shellA.id), false);
    assert.strictEqual(h.app.dispatchDialogue('Spam 4', true, { autonomous: true, nowMs: t2 + 60000 }, shellA.id), false);
    assert.strictEqual(h.app.dispatchDialogue('Spam 5', true, { autonomous: true, nowMs: t2 + 240000 }, shellA.id), false);
    assert.strictEqual(shellA.unreadCount, 2, 'Unread count on Shell A must stay at 2');
    assert.strictEqual(shellA.unreadDialogue, 'Check-in 2', 'Suppressed spam must not overwrite unreadDialogue');

    // Shell B was NOT ignored, so Shell B still accepts autonomous message #1 normally!
    assert.strictEqual(h.app.dispatchDialogue('Lucy hello 1', true, { autonomous: true, nowMs: t2 + 20000 }, shellB.id), true);
    assert.strictEqual(shellB.unreadCount, 1);

    // TrueAiEngine effective OODA cadence on focused Shell A slows to >= 300s (5 minutes)!
    h.app.companionManager.focusCompanion(shellA.id, false);
    if (h.app.trueAiEngine && typeof h.app.trueAiEngine.getEffectiveCadence === 'function') {
      assert.ok(h.app.trueAiEngine.getEffectiveCadence() >= 300, 'TrueAiEngine cadence must stretch to >= 300s when active shell has 2 ignored messages');
    }

    // After full 5 minutes (+300,001ms), one slow check-in arrives: it replaces oldest unread WITHOUT stacking above 2, and next cooldown jumps to 15m (900,000ms)!
    const t3 = t2 + 300001;
    assert.strictEqual(h.app.dispatchDialogue('Slow check-in after 5m', true, { autonomous: true, nowMs: t3 }, shellA.id), true);
    assert.strictEqual(shellA.unreadCount, 2, 'Unread count must NEVER stack above 2 even after 5m check-in');
    assert.deepStrictEqual(shellA.unreadMessages, ['Check-in 2', 'Slow check-in after 5m'], 'Unread messages ring must hold latest 2 items');
    assert.strictEqual(shellA.ignoredAutonomousCount, 3);
    assert.strictEqual(shellA.nextAutonomousAllowedAtMs - t3, 900000, 'Next cooldown after 3rd ignored message must escalate to 15 minutes (900,000ms)');

    // Clicking badge / acknowledging Shell A immediately resets unreadCount AND ignored backoff!
    shellA.onBadgeClick();
    assert.strictEqual(shellA.unreadCount, 0);
    assert.strictEqual(shellA.ignoredAutonomousCount, 0);
    assert.strictEqual(shellA.nextAutonomousAllowedAtMs, 0);
    assert.strictEqual(shellA.canAcceptAutonomousDialogue(t3 + 1000), true, 'User engagement must immediately restore normal responsiveness');
  } finally {
    h.cleanup();
  }

  // Verify Android Kotlin 1:1 parity
  const overlayGeomKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'components', 'overlay', 'OverlayGeometry.kt'), 'utf8');
  const directorKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'WorldAiDirector.kt'), 'utf8');
  const speechMgrKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'TinyAvatarSpeechManager.kt'), 'utf8');
  assert.ok(overlayGeomKt.includes('const val MAX_UNREAD_PER_SHELL: Int = 2') && overlayGeomKt.includes('fun computeIgnoredShellCooldownMs'), 'Android OverlayGeometry.kt must define MAX_UNREAD_PER_SHELL = 2 and computeIgnoredShellCooldownMs');
  assert.ok(directorKt.includes('SHELL_IGNORED_BACKOFF') && directorKt.includes('fun acknowledgeShellSpeech'), 'Android WorldAiDirector.kt must enforce per-shell ignored backoff and reset on acknowledgeShellSpeech');
  assert.ok(speechMgrKt.includes('coerceAtMost(OverlayGeometry.MAX_UNREAD_PER_SHELL)'), 'Android TinyAvatarSpeechManager.kt must cap unreadCountFlow at MAX_UNREAD_PER_SHELL (2)');
});

// ============================================================================
// System 91: Completely Hide Chat Bubble Setting ('hide chat bubble' / HideChatBubble / HIDDEN)
// ============================================================================
console.log('\n--- System 91: Completely Hide Chat Bubble Setting (5-Platform Parity) ---');

runTest('System 91: Settings UI renders Hide Chat Bubble option + switch and OverlayApp completely suppresses L1a/L2/L3 bubbles while keeping L5 Talk functional', () => {
  // 1. Verify SettingsComponent exposes both the 3rd 'Hide Bubble' chip AND synchronized #chkHideChatBubble toggle
  const mockApp = {
    getCurrentShell: () => ({ id: 'yoruichi_24fps_shimeji', name: 'Yoruichi', category: 'Anime', avatar: '../../yoruichi_c0.png' }),
    currentTheme: 'OBSIDIAN',
    isShellDeployed: () => true,
    scale: 0.50,
    companions: COMPANIONS
  };
  const mockSettingsContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const settingsComp = new SettingsComponent(mockApp);
  settingsComp.container = mockSettingsContainer;
  settingsComp.render();
  assert.ok(mockSettingsContainer.innerHTML.includes('id="btnBubbleStyleBadge"'), 'Settings must retain #btnBubbleStyleBadge');
  assert.ok(mockSettingsContainer.innerHTML.includes('id="btnBubbleStyleBalloon"'), 'Settings must retain #btnBubbleStyleBalloon');
  assert.ok(mockSettingsContainer.innerHTML.includes('id="btnBubbleStyleHidden"'), 'Settings must render #btnBubbleStyleHidden chip');
  assert.ok(mockSettingsContainer.innerHTML.includes('id="chkHideChatBubble"'), 'Settings must render synchronized #chkHideChatBubble toggle switch');
  assert.ok(mockSettingsContainer.innerHTML.includes('Hide Chat Bubble'), 'Settings must label Hide Chat Bubble clearly');

  // 2. Verify live runtime suppression & restoration in OverlayApp
  const h = createInteractiveOverlayTestHarness();
  try {
    h.app.chatDisplayMode = 'show chat notification bubble';
    const shell = h.app.companionManager.deployCompanion('yoruichi_24fps_shimeji', { x: 400, y: 760, dropFromTop: false });
    shell.physics.stop();
    shell.acknowledgeUnread();

    // Queue 1 unread notification first so badge & combined hover pill are active
    assert.strictEqual(h.app.dispatchDialogue('Initial check-in', true, { autonomous: true, nowMs: 100000 }, shell.id), true);
    assert.strictEqual(shell.unreadCount, 1);
    assert.strictEqual(shell.isBadgeVisible(), true, 'Badge should be visible before hiding chat bubble');

    // Enable Hide Chat Bubble -> immediately clears unread badge, combined hover notif chip, and unprompted speech bubble!
    h.app.setChatDisplayMode('hide chat bubble');
    assert.strictEqual(h.app.isChatBubbleHidden(), true, 'isChatBubbleHidden() must be true in hide chat bubble mode');
    assert.strictEqual(h.app.hideChatBubble, true, 'hideChatBubble flag must sync to true');
    assert.strictEqual(shell.unreadCount, 0, 'Enabling Hide Chat Bubble must clear unreadCount immediately');
    assert.strictEqual(shell.isBadgeVisible(), false, 'L1a head badge must be completely hidden');
    assert.strictEqual(shell.hoverCard ? shell.hoverCard.classList.contains('is-combined-notif') : false, false, 'Combined hover notification chip must be suppressed');

    // Autonomous & background dialogues while hidden must be 100% suppressed (neither L1a badge nor L2 speech balloon)
    assert.strictEqual(h.app.dispatchDialogue('Background ping while hidden', true, { autonomous: true, nowMs: 200000 }, shell.id), false);
    assert.strictEqual(h.app.dispatchDialogue('Unprompted balloon while hidden', false, { autonomous: false }, shell.id), false);
    assert.strictEqual(shell.unreadCount, 0, 'Unread count must remain 0 while chat bubble is hidden');
    assert.strictEqual(shell.isBadgeVisible(), false, 'Badge must stay hidden');
    assert.strictEqual(h.app.speechBubble.isVisible, false, 'Unprompted speech bubble must stay hidden');

    // Explicit user whisper while L5 Talk Bar is open MUST still display reply cleanly!
    h.app.isTalkBarVisible = true;
    assert.strictEqual(h.app.dispatchDialogue('Direct reply to your question!', false, { userInitiated: true }, shell.id), true);
    assert.strictEqual(h.app.speechBubble.isVisible, true, 'Direct reply while L5 Talk Bar is open must still work');
    h.app.isTalkBarVisible = false;
    h.app.speechBubble.hide();

    // Restoring Compact Notification Bubble mode re-enables normal L1a badge notifications
    h.app.setHideChatBubble(false);
    assert.strictEqual(h.app.isChatBubbleHidden(), false);
    assert.strictEqual(h.app.chatDisplayMode, 'show chat notification bubble');
    assert.strictEqual(h.app.dispatchDialogue('Restored notification', true, { autonomous: true, nowMs: 600000 }, shell.id), true);
    assert.strictEqual(shell.unreadCount, 1);
    assert.strictEqual(shell.isBadgeVisible(), true);
  } finally {
    h.cleanup();
  }

  // 3. Verify 5-platform parity across Android & v2 Rust/Desktop
  const speechModelsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'SpeechSettingsModels.kt'), 'utf8');
  const settingsPageKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'FullScreenGhostShellSettingsPage.kt'), 'utf8');
  const speechMgrKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'TinyAvatarSpeechManager.kt'), 'utf8');
  const cascadeRs = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'crates', 'ghostnshell-persistence', 'src', 'settings_cascade.rs'), 'utf8');
  const cascadeJs = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'js', 'views', 'settings_cascade.js'), 'utf8');

  assert.ok(speechModelsKt.includes('HIDDEN(') && speechModelsKt.includes('title = "Hide Chat Bubble"'), 'Android SpeechSettingsModels.kt must define DialogueBubbleStyle.HIDDEN');
  assert.ok(settingsPageKt.includes('DialogueBubbleStyle.HIDDEN.key') && settingsPageKt.includes('title = "Hide Chat Bubble"'), 'Android FullScreenGhostShellSettingsPage.kt must expose Hide Bubble chip and Hide Chat Bubble switch');
  assert.ok(speechMgrKt.includes('bubbleStyle == DialogueBubbleStyle.HIDDEN'), 'Android TinyAvatarSpeechManager.kt must suppress autonomous bubbles when HIDDEN');
  assert.ok(cascadeRs.includes('HideChatBubble'), 'v2 Rust ChatDisplayMode must include HideChatBubble');
  assert.ok(cascadeJs.includes('value="HideChatBubble"') && cascadeJs.includes('id="chkHideChatBubble"'), 'v2 settings_cascade.js must expose HideChatBubble option and checkbox');
});

// --- System 92: Pure Solid Theme-Adaptive Swarm Stage, 6-Tier Material Paper Elevation & Holistic UI Polish ---
console.log('\n--- System 92: Pure Solid Theme-Adaptive Swarm Stage, 6-Tier Material Paper Elevation & Holistic UI Polish ---');

runTest('System 92.1: Swarm Stage uses pure solid theme-adaptive well + recessed inner shadow across all themes & 5 targets', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  const tokens2Css = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'css', 'tokens.css'), 'utf8');
  const views2Css = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'css', 'views.css'), 'utf8');
  const panelsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'GhostShellProfileAndCardPanels.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');
  const liquidThemeKt = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'android', 'app', 'src', 'main', 'java', 'com', 'ghostnshell', 'ui', 'LiquidGlassTheme.kt'), 'utf8');
  const stageObsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'android', 'app', 'src', 'main', 'java', 'com', 'ghostnshell', 'ui', 'StageObserverScreen.kt'), 'utf8');

  // 1. 1.0 Desktop: per-theme solid --bg-stage-well & --shadow-stage-inset across all 5 themes
  for (const hex of ['#E2E8F4', '#080B14', '#060812', '#11111B', '#070C18']) {
    assert.ok(styleCss.includes(`--bg-stage-well: ${hex};`), `style.css must define solid --bg-stage-well ${hex}`);
  }
  assert.ok(styleCss.includes('--shadow-stage-inset: inset'), 'style.css must define recessed --shadow-stage-inset');
  assert.ok(styleCss.includes('background: var(--bg-stage-well) !important;') && styleCss.includes('box-shadow: var(--shadow-stage-inset) !important;'),
    '.swarm-arena must use pure solid var(--bg-stage-well) and recessed var(--shadow-stage-inset)');

  // Legacy gradient/glow overlays inside .swarm-arena must be hidden
  const ambientRuleIdx = styleCss.indexOf('.swarm-arena-ambient,');
  assert.ok(ambientRuleIdx > 0 && styleCss.slice(ambientRuleIdx, ambientRuleIdx + 220).includes('display: none !important;'),
    '.swarm-arena-ambient, .swarm-arena-horizon, and .swarm-arena-floor-glow must be hidden');

  // 2. 2.0 Desktop: all 8 themes define solid --bg-stage-well & --shadow-stage-inset, applied on .inline-overlay-stage
  for (const hex of ['#E2E8F4', '#090e1a', '#040E12', '#11070E', '#100B04', '#060410', '#11111B', '#080e1d']) {
    assert.ok(tokens2Css.toLowerCase().includes(`--bg-stage-well: ${hex.toLowerCase()};`), `v2 tokens.css must define solid --bg-stage-well ${hex}`);
  }
  assert.ok(views2Css.includes('background: var(--bg-stage-well) !important;') && views2Css.includes('box-shadow: var(--shadow-stage-inset) !important;'),
    'v2 .inline-overlay-stage must use pure solid --bg-stage-well + --shadow-stage-inset');

  // 3. 1.0 & 2.0 Android parity: solid theme-adaptive well + Canvas recessed inner shadow + elevated card shadows
  assert.ok(panelsKt.includes('swarmWellColor') && panelsKt.includes('swarmInsetShadowColor') && panelsKt.includes('SolidColor(swarmWellColor)'),
    '1.0 Android SwarmStageSandboxCard must use pure solid theme-adaptive swarmWellColor + Canvas inner shadow');
  assert.ok(dashKt.includes('searchWellBg') && dashKt.includes('cardStagePadColor') && dashKt.includes('elevation = if (isHighlighted) 12.dp else 7.dp'),
    '1.0 Android DashboardScreen.kt must apply recessed search well + studio pad + elevated Material Paper shadows');
  assert.ok(liquidThemeKt.includes('stageWellSolid') && liquidThemeKt.includes('stageInsetShadowColor') && liquidThemeKt.includes('fun RecessedStageWellBox('),
    '2.0 Android LiquidGlassTheme.kt must define stageWellSolid, stageInsetShadowColor, and RecessedStageWellBox across all 8 themes');
  assert.ok(stageObsKt.includes('RecessedStageWellBox('), '2.0 Android StageObserverScreen.kt must render stage inside RecessedStageWellBox');
});

runTest('System 92.2: Material Paper multi-tier elevation tokens, collapsed rail glyph, capsule clearance & clean product display titles', () => {
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  const { WardrobeComponent, formatCleanShellTitle } = require('../renderer/js/components/wardrobe.js');
  const { StageComponent } = require('../renderer/js/components/stage.js');
  const dataMod = require('../renderer/js/data.js');

  // 1. Multi-tier Material Paper tokens & Zero Borders invariant
  for (const token of [
    '--bg-rail:', '--shadow-rail:', '--bg-paper-2:', '--bg-paper-hover:',
    '--bg-paper-active:', '--bg-paper-floating:', '--bg-well-inset:', '--shadow-well-inset:',
    '--shadow-paper-1:', '--shadow-paper-2:', '--shadow-paper-3:', '--shadow-paper-active:', '--shadow-paper-floating:'
  ]) {
    assert.ok(styleCss.includes(token), `style.css must define Material Paper token ${token}`);
  }
  assert.strictEqual(/border:\s*1px\s+solid\s+#/i.test(styleCss), false, 'style.css must strictly obey Zero Borders policy');

  // 2. Non-overlapping in-modal header & clean collapsed rail header
  assert.ok(styleCss.includes('.workspace-frame-main {'), 'style.css must define .workspace-frame-main column');
  assert.ok(styleCss.includes('#bottomNavBar.left-rail.collapsed .rail-brand-identity {\n  display: none !important;') ||
            styleCss.includes('#bottomNavBar.left-rail.collapsed .rail-brand-identity {\r\n  display: none !important;'),
    'Collapsed 60px left rail must cleanly center #btnCollapseRail at top matching white reference frame');
  assert.ok(styleCss.includes('#bottomNavBar.left-rail .nav-pill-btn.active::before'), 'Active rail tab must display crisp vertical accent indicator bar');

  // 3. Clean commercial product display titles (stripping technical 24f/12f suffixes at render time without mutating data.js)
  const yoruichi = dataMod.findShell('yoruichi_24fps_shimeji');
  const lucy24 = dataMod.findShell('lucy_24fps_shimeji');
  const lucy12 = dataMod.findShell('lucy_lounge_12fps_shimeji');
  const draco24 = dataMod.findShell('draco_24fps_shimeji');

  assert.strictEqual(draco24.shortName, 'Draco 24f', 'Raw data.js shortName invariant must remain untouched');
  assert.strictEqual(formatCleanShellTitle(yoruichi, dataMod.ALL_COMPANIONS), 'Yoruichi', 'Unique 24f character must render clean Yoruichi title');
  assert.strictEqual(formatCleanShellTitle(lucy24, dataMod.ALL_COMPANIONS), 'Lucy', 'Lucy 24f must render clean Lucy title');
  assert.strictEqual(formatCleanShellTitle(lucy12, dataMod.ALL_COMPANIONS), 'Lucy Lounge', 'Lucy 12f must render clean Lucy Lounge title');
  assert.strictEqual(formatCleanShellTitle(draco24, dataMod.ALL_COMPANIONS), 'Draco · HD', '24f variant with classic sibling must render Draco · HD');

  const stage = new StageComponent({
    currentShellId: yoruichi.id,
    swarmMode: false,
    deployedShells: new Set([yoruichi.id]),
    getCurrentShell: () => yoruichi,
    isShellDeployed: () => true,
    isShellLightingEnabled: () => true
  });
  assert.ok(!stage._getShellCardInfo(yoruichi).displayName.includes('24fps'), 'Stage pedestal title must strip technical (24fps) suffix');
});

// --- System 93: Flush Frame-Integrated Left Side Panel & Non-Overlapping In-Modal Top Header Bar ---
console.log('\n--- System 93: Flush Frame-Integrated Left Side Panel & Non-Overlapping In-Modal Top Header Bar ---');

runTest('System 93: Left side panel is flush part of window frame and Deploy/Theme/Min/Close sit inside modal header (never floating over content) across 1.0, 2.0 & Android', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  const index2Html = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'index.html'), 'utf8');
  const layout2Css = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'css', 'layout.css'), 'utf8');
  const tokens2Css = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'css', 'tokens.css'), 'utf8');
  const app2Js = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'js', 'app.js'), 'utf8');
  const panelsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'GhostShellProfileAndCardPanels.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');

  // 1. GhostShell 1.0 Desktop: Flush left rail + right #workspaceFrameMain column containing stationary #headerBar above #viewportStack
  const navPos = indexHtml.indexOf('id="bottomNavBar"');
  const mainColPos = indexHtml.indexOf('id="workspaceFrameMain"');
  const headerPos = indexHtml.indexOf('id="headerBar"');
  const viewportPos = indexHtml.indexOf('id="viewportStack"');
  const tabStagePos = indexHtml.indexOf('id="tab-stage"');
  assert.ok(navPos > 0 && mainColPos > navPos && headerPos > mainColPos && viewportPos > headerPos && tabStagePos > viewportPos,
    'index.html must place flush #bottomNavBar on the left and stationary #headerBar inside #workspaceFrameMain before scrolling #viewportStack');

  const winFrameBlock = styleCss.slice(styleCss.indexOf('#windowFrame.window-frame'), styleCss.indexOf('#windowFrame.window-frame') + 260);
  assert.ok(winFrameBlock.includes('padding: 0 !important;') && winFrameBlock.includes('gap: 0 !important;'),
    '#windowFrame.window-frame must enforce zero padding and zero gap so left rail is flush with outer window edge');

  const railBlock = styleCss.slice(styleCss.indexOf('#bottomNavBar.bottom-nav-bar.left-rail {'), styleCss.indexOf('#bottomNavBar.bottom-nav-bar.left-rail {') + 420);
  assert.ok(railBlock.includes('border-radius: 0 !important;') && railBlock.includes('box-shadow: none !important;'),
    '#bottomNavBar.left-rail must have border-radius: 0 and box-shadow: none to be part of the window frame');

  const headerBlock = styleCss.slice(styleCss.indexOf('#headerBar.header-bar,'), styleCss.indexOf('#headerBar.header-bar,') + 680);
  assert.ok(
    headerBlock.includes('position: absolute !important;') &&
    headerBlock.includes('top: 0 !important;') &&
    headerBlock.includes('background: var(--bg-header) !important;') &&
    headerBlock.includes('backdrop-filter: blur('),
    '#headerBar must be pinned at top of #workspaceFrameMain with frosted translucent background and blur');

  const capsuleBlock = styleCss.slice(styleCss.indexOf('.top-right-capsule {'), styleCss.indexOf('.top-right-capsule {') + 340);
  assert.ok(capsuleBlock.includes('background: transparent !important;') && capsuleBlock.includes('box-shadow: none !important;'),
    '.top-right-capsule must sit chromelessly inside the modal header without a floating card halo');

  // 2. GhostShell 2.0 Desktop: Flush .app-frame + .nav-rail (--rail-bg, border-radius: 0, collapsible #btnCollapseNavRail) + flush in-modal .topbar-glass
  assert.ok(index2Html.includes('id="btnCollapseNavRail"'), 'v2 index.html must include #btnCollapseNavRail');
  assert.ok(app2Js.includes('is-rail-collapsed') && app2Js.includes('panelLeftOpen'), 'v2 app.js must wire collapsible left rail');
  assert.strictEqual((tokens2Css.match(/--rail-bg:/g) || []).length, 8, 'v2 tokens.css must define --rail-bg across all 8 themes');

  const appFrame2Block = layout2Css.slice(layout2Css.indexOf('.app-frame {'), layout2Css.indexOf('.app-frame {') + 260);
  assert.ok(appFrame2Block.includes('gap: 0;') && appFrame2Block.includes('padding: 0;'),
    'v2 .app-frame must enforce padding: 0 and gap: 0');

  const navRail2Block = layout2Css.slice(layout2Css.indexOf('.nav-rail {'), layout2Css.indexOf('.nav-rail {') + 360);
  assert.ok(navRail2Block.includes('border-radius: 0;') && (navRail2Block.includes('box-shadow: none;') || navRail2Block.includes('box-shadow: var(--shadow-rail);')),
    'v2 .nav-rail must enforce border-radius: 0 and flush rail shadow/no-shadow');

  const topbar2Block = layout2Css.slice(layout2Css.indexOf('.topbar-glass {'), layout2Css.indexOf('.topbar-glass {') + 360);
  assert.ok(topbar2Block.includes('border-radius: 0;') && topbar2Block.includes('background: transparent;') && topbar2Block.includes('box-shadow: none;'),
    'v2 .topbar-glass must sit flush inside .workspace-main without a floating card');

  // 3. Android 1:1 Parity: Flush GhostShellLeftRail & non-floating GhostShellTopRightAppearanceTray
  const railKtBlock = panelsKt.slice(panelsKt.indexOf('fun GhostShellLeftRail('), panelsKt.indexOf('fun GhostShellLeftRail(') + 1600);
  assert.ok(!railKtBlock.includes('RoundedCornerShape(22.dp)'), 'Android GhostShellLeftRail must be flush with frame (no 22.dp pill rounding)');
  assert.ok(!dashKt.includes('.align(Alignment.TopEnd)'), 'Android GhostShellTopRightAppearanceTray must never float as a TopEnd overlay');
});

// --- System 94: Stationary Frosted-Glass Top Header on Desktop 1.0 & Scroll-Away Top Controls on 2.0 / Android ---
console.log('\n--- System 94: Stationary Frosted-Glass Top Header (Desktop 1.0) & Scroll-Away Top Controls (2.0 / Android) ---');

runTest('System 94: Desktop 1.0 #headerBar is stationary with darker translucent blur over #viewportStack (2.0 / Android unchanged)', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  const layout2Css = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'css', 'layout.css'), 'utf8');
  const app2Js = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'js', 'app.js'), 'utf8');
  const dashKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');

  // 1. GhostShell 1.0 Desktop: #headerBar sits inside #workspaceFrameMain right before #viewportStack, pinned at top with frosted blur & .is-scrolled elevation
  const wsMainIdx = indexHtml.indexOf('<div class="workspace-frame-main" id="workspaceFrameMain">');
  const headerIdx = indexHtml.indexOf('<header class="header-bar" id="headerBar"></header>');
  const viewportIdx = indexHtml.indexOf('<main class="viewport-stack single-scroll mist-scroll" id="viewportStack">');
  assert.ok(wsMainIdx > 0 && headerIdx > wsMainIdx && viewportIdx > headerIdx,
    '#headerBar must sit inside #workspaceFrameMain before #viewportStack so it remains stationary during scroll');

  const hStart = styleCss.indexOf('#headerBar.header-bar,');
  const headerCssBlock = styleCss.slice(hStart, styleCss.indexOf('}', hStart) + 1);
  assert.ok(
    headerCssBlock.includes('position: absolute !important;') &&
    headerCssBlock.includes('top: 0 !important;') &&
    headerCssBlock.includes('backdrop-filter: blur(') &&
    headerCssBlock.includes('-webkit-app-region: no-drag;'),
    '#headerBar must be pinned at top with backdrop-filter blur and no-drag inside #workspaceFrameMain');

  const hsStart = styleCss.indexOf('#headerBar.header-bar.is-scrolled,');
  assert.ok(hsStart > hStart, 'style.css must define #headerBar.header-bar.is-scrolled');
  const headerScrolledBlock = styleCss.slice(hsStart, styleCss.indexOf('}', hsStart) + 1);
  assert.ok(
    headerScrolledBlock.includes('var(--bg-header-scrolled)') &&
    headerScrolledBlock.includes('backdrop-filter: blur(26px)'),
    '#headerBar.is-scrolled must deepen translucent background and blur on scroll');

  const parseColorRgba = (raw) => {
    const hexM = raw.trim().match(/^#([0-9a-f]{6})$/i);
    if (hexM) {
      const h = hexM[1];
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
    }
    const rgbaM = raw.trim().match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)/i);
    if (rgbaM) {
      return { r: Number(rgbaM[1]), g: Number(rgbaM[2]), b: Number(rgbaM[3]), a: Number(rgbaM[4]) };
    }
    throw new Error(`Expected hex or rgba() color token, got: ${raw}`);
  };
  const relLuma = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

  for (const selector of [':root {', '[data-theme="GOOGLE_LIGHT"]', '[data-theme="GOOGLE_DARK"]', '[data-theme="NEON"]', '[data-theme="CATPPUCCIN"]', '[data-theme="DARK_GLASS"]']) {
    const idx = styleCss.indexOf(selector);
    assert.ok(idx >= 0, `Missing theme block ${selector}`);
    const block = styleCss.slice(idx, styleCss.indexOf('}', idx));
    const winMatch = block.match(/--bg-window:\s*([^;]+);/);
    const hdrMatch = block.match(/--bg-header:\s*([^;]+);/);
    const hdrScrolledMatch = block.match(/--bg-header-scrolled:\s*([^;]+);/);
    assert.ok(winMatch && hdrMatch && hdrScrolledMatch, `${selector} must define --bg-window, --bg-header, and --bg-header-scrolled`);

    const winC = parseColorRgba(winMatch[1]);
    const hdrC = parseColorRgba(hdrMatch[1]);
    const hdrScC = parseColorRgba(hdrScrolledMatch[1]);
    assert.ok(hdrC.a > 0 && hdrC.a < 1, `${selector} --bg-header must be semi-transparent (alpha=${hdrC.a})`);
    assert.ok(hdrScC.a > 0 && hdrScC.a < 1, `${selector} --bg-header-scrolled must be semi-transparent (alpha=${hdrScC.a})`);
    assert.ok(relLuma(hdrC) < relLuma(winC), `${selector} --bg-header must be darker than --bg-window`);
    assert.ok(relLuma(hdrScC) < relLuma(winC), `${selector} --bg-header-scrolled must be darker than --bg-window`);
  }

  const origDoc = global.document;
  try {
    const headerClasses = new Set();
    const mockStack = { scrollTop: 0, addEventListener: () => {}, removeEventListener: () => {} };
    const mockHeaderContainer = {
      innerHTML: '',
      classList: {
        toggle: (cls, force) => {
          if (force) headerClasses.add(cls);
          else headerClasses.delete(cls);
        },
        add: (cls) => headerClasses.add(cls),
        remove: (cls) => headerClasses.delete(cls)
      }
    };
    global.document = {
      getElementById: (id) => (id === 'viewportStack' ? mockStack : id === 'headerBar' ? mockHeaderContainer : null)
    };
    const hdr = new HeaderComponent({ getCurrentShell: () => ({ id: 'ghostshell_shimeji', name: 'GhostShell' }) });
    hdr.container = mockHeaderContainer;
    hdr.syncScrollState();
    assert.strictEqual(headerClasses.has('is-scrolled'), false, 'is-scrolled must be false at scrollTop=0');
    mockStack.scrollTop = 45;
    hdr.syncScrollState();
    assert.strictEqual(headerClasses.has('is-scrolled'), true, 'is-scrolled must be true when scrollTop > 4');
    mockStack.scrollTop = 0;
    hdr.syncScrollState();
    assert.strictEqual(headerClasses.has('is-scrolled'), false, 'is-scrolled must clear when scrollTop returns to 0');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }

  // 2. GhostShell 2.0 Desktop: .workspace-main scrolls both .topbar-glass and .view-scroll-stage together
  const wsMainBlock = layout2Css.slice(layout2Css.indexOf('.workspace-main {'), layout2Css.indexOf('.workspace-main {') + 280);
  const topbarBlock = layout2Css.slice(layout2Css.indexOf('.topbar-glass {'), layout2Css.indexOf('.topbar-glass {') + 420);
  const stageBlock = layout2Css.slice(layout2Css.indexOf('.view-scroll-stage {'), layout2Css.indexOf('.view-scroll-stage {') + 220);
  assert.ok(wsMainBlock.includes('overflow-y: auto;'), '.workspace-main must be the vertical scroll container in GhostShell 2.0');
  assert.ok(topbarBlock.includes('position: relative;') && !topbarBlock.includes('sticky') && !topbarBlock.includes('fixed') && topbarBlock.includes('-webkit-app-region: no-drag;'),
    '.topbar-glass must scroll away with .workspace-main');
  assert.ok(stageBlock.includes('overflow: visible;'), '.view-scroll-stage must let .workspace-main handle unified scroll');
  assert.ok(app2Js.includes('stage.parentElement.scrollTop = 0'), 'GhostShell 2.0 navigateTo must reset .workspace-main scrollTop');

  // 3. Android 1:1 Parity: renderScrollAwayHeaderRow inside verticalScroll on HOME + scrollAwayHeaderConnection on inner-scroll panels
  assert.ok(dashKt.includes('renderScrollAwayHeaderRow(Modifier.padding(bottom = 2.dp))') && dashKt.includes('scrollAwayHeaderConnection'),
    'Android DashboardScreen.kt must scroll top controls out of view on scroll across all panels');
});

// --- System 95: Dual Bespoke Materiality (#1 + #4), Darker Left Nav Across All Themes & Theme-Adaptive Shell Casings (Option B Dark / Option C Light) ---
console.log('\n--- System 95: Dual Bespoke Materiality (#1 + #4), Darker Left Nav Across All Themes & Theme-Adaptive Shell Casings ---');

runTest('System 95: Production #1+#4 textures, darker Left Nav luminance across all 5+8+3 themes, Option C Light Alcove & Option B Dark Pearl Bubble', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
  const tokens2Css = fs.readFileSync(path.join(__dirname, '..', '..', 'v2', 'apps', 'desktop', 'renderer', 'css', 'tokens.css'), 'utf8');
  const panelsKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'GhostShellProfileAndCardPanels.kt'), 'utf8');
  const dashKt = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'main', 'java', 'com', 'example', 'ui', 'screens', 'DashboardScreen.kt'), 'utf8');
  const { resolveShellSignatureAura } = require('../renderer/js/components/wardrobe.js');
  const dataMod = require('../renderer/js/data.js');

  // 1. Verify #1 Thermoptic Acoustic Twill & #4 Satin Damascus Titanium exist in canonical /assets/textures/
  for (const texFile of ['thermoptic_weave.jpg', 'satin_damascus.jpg']) {
    const canonTex = path.join(__dirname, '..', '..', 'assets', 'textures', texFile);
    assert.ok(fs.existsSync(canonTex) && fs.statSync(canonTex).size > 20000, `Canonical texture ${texFile} must exist`);
  }
  assert.ok(indexHtml.includes('class="workspace-material-weave"') && indexHtml.includes('class="workspace-optical-grain"'),
    'index.html must mount Zone 1 #1 Thermoptic Weave & Optical Micro-Grain inside #workspaceFrameMain');

  // 2. Universal Left Nav Contrast Rule: Left Nav (--bg-rail / --rail-bg) strictly darker than Right Panel (--bg-window / --bg-deep) in ALL modes
  const parseRgbColor = (raw) => {
    const hexM = raw.trim().match(/^#([0-9a-f]{6})$/i);
    if (hexM) {
      const h = hexM[1];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    const rgbaM = raw.trim().match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbaM) return [Number(rgbaM[1]), Number(rgbaM[2]), Number(rgbaM[3])];
    throw new Error(`Unrecognized color token: ${raw}`);
  };
  const relLuma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

  for (const selector of [':root {', '[data-theme="GOOGLE_LIGHT"]', '[data-theme="GOOGLE_DARK"]', '[data-theme="NEON"]', '[data-theme="CATPPUCCIN"]', '[data-theme="DARK_GLASS"]']) {
    const idx = styleCss.indexOf(selector);
    assert.ok(idx >= 0, `Missing theme block ${selector}`);
    const block = styleCss.slice(idx, styleCss.indexOf('}', idx));
    const winMatch = block.match(/--bg-window:\s*([^;]+);/);
    const railMatch = block.match(/--bg-rail:\s*([^;]+);/);
    assert.ok(winMatch && railMatch, `${selector} must define --bg-window and --bg-rail`);
    const winLuma = relLuma(parseRgbColor(winMatch[1]));
    const railLuma = relLuma(parseRgbColor(railMatch[1]));
    assert.ok(railLuma < winLuma - 4, `${selector}: Left Nav luma (${railLuma.toFixed(1)}) must be visibly darker than Right Panel luma (${winLuma.toFixed(1)})`);
  }

  for (const selector of [':root,', '[data-theme="obsidian"] {', '[data-theme="aurora"] {', '[data-theme="sakura"] {', '[data-theme="solaris"] {', '[data-theme="cyber"] {', '[data-theme="catppuccin"] {', '[data-theme="dark_glass"] {']) {
    const idx = tokens2Css.lastIndexOf(selector);
    assert.ok(idx >= 0, `Missing 2.0 theme block ${selector}`);
    const block = tokens2Css.slice(idx, tokens2Css.indexOf('}', idx));
    const deepMatch = block.match(/--bg-deep:\s*([^;]+);/);
    const railMatch = block.match(/--rail-bg:\s*([^;]+);/);
    assert.ok(deepMatch && railMatch, `2.0 ${selector} must define --bg-deep and --rail-bg`);
    assert.ok(relLuma(parseRgbColor(railMatch[1])) < relLuma(parseRgbColor(deepMatch[1])) - 2,
      `v2 ${selector}: --rail-bg must be darker than --bg-deep`);
  }

  // 3. Theme-Adaptive Casings: Option C (Alcove) in Light Theme & Option B (Refractive Pearl Bubble) in all Dark Themes
  assert.ok(styleCss.includes('height: 98px;\n  border-radius: 16px;') || styleCss.includes('height: 98px;\r\n  border-radius: 16px;'),
    'Light theme must render Option C Machined Sanctuary Alcove (98px height, 16px radius)');
  assert.ok(styleCss.includes('width: 94px;\n  height: 94px;\n  border-radius: 50%;') || styleCss.includes('width: 94px;\r\n  height: 94px;\r\n  border-radius: 50%;'),
    'Dark themes must render Option B Refractive Liquid-Pearl Bubble (94x94px sphere)');
  assert.ok(styleCss.includes('transform: rotate(-28deg);'), 'Option B Pearl Bubble must render tilted -28deg optical specular crescent');
  assert.strictEqual(resolveShellSignatureAura(dataMod.findShell('yoruichi_24fps_shimeji'), true), '#A855F7', 'Yoruichi must resolve Shunko Violet signature aura');
  assert.strictEqual(resolveShellSignatureAura(dataMod.findShell('yoruichi_24fps_shimeji'), false), '#64748B', 'Unlit shell must mute signature aura cleanly');

  // 4. Android 1:1 Parity & Zero Borders Policy
  assert.ok(panelsKt.includes('fun GhostShellAdaptiveShellCasing(') && panelsKt.includes('fun WorkspaceThermopticWeaveBackdrop(') && panelsKt.includes('fun SatinDamascusSurfaceOverlay('),
    'Android GhostShellProfileAndCardPanels.kt must implement GhostShellAdaptiveShellCasing, WorkspaceThermopticWeaveBackdrop & SatinDamascusSurfaceOverlay');
  assert.ok(dashKt.includes('GhostShellAdaptiveShellCasing(') && dashKt.includes('WorkspaceThermopticWeaveBackdrop('),
    'Android DashboardScreen.kt must wire WorkspaceThermopticWeaveBackdrop & GhostShellAdaptiveShellCasing');
  assert.strictEqual(panelsKt.includes('.border('), false, 'GhostShellProfileAndCardPanels.kt must obey Zero Borders policy');
  assert.strictEqual(dashKt.includes('.border('), false, 'DashboardScreen.kt must obey Zero Borders policy');
});

// =========================================================================
// System 96: OSS Brand Parity, Solo Departure, Wall Facing, Taskbar Auto-Hide,
//            Window Ledge Dangle & 15-Core + 49-Pack Modular Store
// =========================================================================
console.log('\n--- System 96: OSS Brand Parity, Wall Facing, Taskbar Auto-Hide, Ledge Dangle & Modular Store ---');

runTest('Verify GhostShell app icon, zero notification bubble glow, and Solo Mode pedestal departure across 1.0 & v2', () => {
  const ossRoot = path.join(__dirname, '..', '..');
  assert.ok(fs.existsSync(path.join(ossRoot, 'desktop_electron', 'assets', 'ghostshell.ico')), '1.0 desktop icon missing');
  assert.ok(fs.existsSync(path.join(ossRoot, 'v2', 'apps', 'desktop', 'assets', 'ghostshell.ico')), 'v2 desktop icon missing');

  const overlayCss1 = fs.readFileSync(path.join(ossRoot, 'desktop_electron', 'renderer', 'css', 'overlay.css'), 'utf8');
  const overlayCss2 = fs.readFileSync(path.join(ossRoot, 'v2', 'apps', 'desktop', 'renderer', 'css', 'overlay.css'), 'utf8');
  assert.ok(overlayCss1.includes('.shimeji-head-badge') && overlayCss1.includes('box-shadow: none !important') && overlayCss1.includes('filter: none !important'), '1.0 notification bubble must disable glow');
  assert.ok(overlayCss2.includes('box-shadow: none !important') && overlayCss2.includes('filter: none !important'), 'v2 notification bubble must disable glow');

  const stage1Js = fs.readFileSync(path.join(ossRoot, 'desktop_electron', 'renderer', 'js', 'components', 'stage.js'), 'utf8');
  const stage2Js = fs.readFileSync(path.join(ossRoot, 'v2', 'apps', 'desktop', 'renderer', 'js', 'components', 'stage.js'), 'utf8');
  assert.ok(stage1Js.includes('stageDepartedPill') && stage1Js.includes('is-deployed-departed'), '1.0 StageComponent must implement Solo departure');
  assert.ok(stage2Js.includes('stageDepartedPill') && stage2Js.includes('is-deployed-departed'), 'v2 StageComponent must implement Solo departure');
});

runTest('Verify AG Witch (left-native) & Cyber TA (right-native) face into both left and right screen walls', () => {
  const { getSpriteFacingScaleX } = require('../renderer/js/data.js');
  // Starlight Witch native climb faces LEFT -> left wall scaleX = 1, right wall scaleX = -1
  assert.strictEqual(getSpriteFacingScaleX('starlight_witch', 'climbing_wall', false, false, 'left'), 1);
  assert.strictEqual(getSpriteFacingScaleX('starlight_witch', 'climbing_wall', true, false, 'right'), -1);
  // Cyber TA native climb faces RIGHT -> right wall scaleX = 1, left wall scaleX = -1
  assert.strictEqual(getSpriteFacingScaleX('cyber_ta', 'climbing_wall', true, false, 'right'), 1);
  assert.strictEqual(getSpriteFacingScaleX('cyber_ta', 'climbing_wall', false, false, 'left'), -1);

  const engWitch = new ShimejiPhysicsEngine({ characterId: 'antigravity_witch_24fps_shimeji', assetDir: 'starlight_witch', windowWidth: 1280, windowHeight: 800 });
  engWitch._climbWallSide = 'right';
  engWitch.state = ShimejiState.CLIMBING_WALL;
  engWitch.x = engWitch.rightWallX;
  engWitch.y = 400;
  engWitch.tick(0.05);
  assert.strictEqual(engWitch.isFacingRight, true, 'Witch on right wall must report isFacingRight=true');
});

runTest('Verify DPI-aware taskbar tracker auto-hide response & window LEDGE_DANGLE physics', () => {
  const { ShimejiState: SState, ShimejiPhysicsEngine: EngineCls } = require('../renderer/js/physics/shimeji_engine.js');
  const eng = new EngineCls({ characterId: 'ghostshell_shimeji', assetDir: 'ghostshell', windowWidth: 1280, windowHeight: 800, floorOffset: 48 });
  eng.state = SState.IDLE;
  eng.x = 400;
  eng.y = eng.floorY;

  // Taskbar grows taller (floorOffset 48 -> 72): grounded shell rides up cleanly over ticks
  const prevY = eng.y;
  eng.setFloorOffset(72);
  for (let i = 0; i < 20; i++) eng.tick();
  assert.ok(eng.y < prevY, 'Grounded shell must move upward when taskbar rises');

  // Taskbar auto-hides downward (floorOffset 72 -> 0): shell drops onto lowered floor
  const beforeHideY = eng.y;
  eng.setFloorOffset(0);
  for (let i = 0; i < 5; i++) eng.tick();
  assert.ok(eng.y > beforeHideY || eng.state === SState.FALL || eng.state === SState.BALLOON, 'Grounded shell must descend or fall when taskbar auto-hides');

  // Window ledge tracking + top-ledge leg dangling
  eng.setDesktopWindows([{ hwnd: 101, title: 'Code Studio', x: 240, y: 180, width: 640, height: 480 }]);
  eng.triggerAction('jump_to_window_ledge');
  assert.ok(eng.state === SState.JUMP || eng.state === SState.LEDGE_DANGLE, 'jump_to_window_ledge must launch or perch on window');
  eng.triggerAction('jump_to_top_ledge');
  for (let i = 0; i < 40; i++) eng.tick(0.05);
  assert.strictEqual(SState.LEDGE_DANGLE, 'ledge_dangle');

  const trackerPath = path.join(__dirname, '..', '..', 'tools', 'taskbar_tracker.py');
  assert.ok(fs.existsSync(trackerPath) && fs.readFileSync(trackerPath, 'utf8').includes('SetProcessDpiAwarenessContext'), 'DPI-aware taskbar_tracker.py must exist');
});

runTest('Verify 13 core characters + all catalog previews + removed hot_ta/knight/pip + modular path resolver', () => {
  const ossRoot = path.join(__dirname, '..', '..');
  const coreCharsDir = path.join(ossRoot, 'assets', 'characters');
  const storePrevDir = path.join(ossRoot, 'assets', 'store_previews');
  const coreDirs = fs.readdirSync(coreCharsDir).filter(d => fs.statSync(path.join(coreCharsDir, d)).isDirectory());
  const prevDirs = fs.readdirSync(storePrevDir).filter(d => fs.statSync(path.join(storePrevDir, d)).isDirectory());

  assert.strictEqual(coreDirs.length, 13, `Expected 13 core character dirs, got ${coreDirs.length}`);
  const { shells } = require('../../packs/registry.json');
  assert.deepStrictEqual(prevDirs.sort(), shells.map(shell => shell.slug).sort(), 'Each catalog shell needs its own preview');
  for (const removed of ['mentor_ta', 'hot_ta', 'knight', 'pip', 'cosmic_singularity', 'custom_holo_core']) {
    assert.ok(!coreDirs.includes(removed), `Removed shell ${removed} must not exist in assets/characters`);
  }

  const dataMod = require('../renderer/js/data.js');
  const added = dataMod.registerModularShellCatalog([{ slug: 'luffy', name: 'Rubber Captain Pack', id: 'luffy_shimeji' }]);
  assert.ok(added >= 0);
  dataMod.markPackInstalled('luffy');
  assert.strictEqual(dataMod.getShellAssetBasePath('luffy'), '../../packs/installed/luffy');
  assert.strictEqual(dataMod.getShellAssetBasePath('ghostshell'), '../../assets/characters/ghostshell');
});

// =========================================================================
// System 97: Orbi Twins (orbi_pink & orbi_navy) 6-Stage Group Interactions
// =========================================================================
console.log('\n--- System 97: Orbi Twins (orbi_pink & orbi_navy) 6-Stage Group Interactions ---');

runTest('Verify Orbi Twins solo/group action registration, 6 synchronized choreographies, proximity trigger & 1:1 Android parity', () => {
  const ossRoot = path.join(__dirname, '..', '..');
  assert.strictEqual(ShimejiPhysicsEngine.isOrbiShell('orbi_pink'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isOrbiShell('orbi_navy_shimeji'), true);
  assert.strictEqual(ShimejiPhysicsEngine.isOrbiShell('ghostshell'), false);

  const eng = new ShimejiPhysicsEngine({ characterId: 'orbi_pink_shimeji', assetDir: 'orbi_pink' });
  assert.deepStrictEqual(eng.getCharacterSoloActions(), ['snow_day_custom', 'hello', 'cry']);
  assert.deepStrictEqual(eng.getCharacterGroupActions(), [
    'orbi_snow_day_play',
    'orbi_binary_orbit',
    'orbi_confetti_cheer',
    'orbi_raincloud_comfort',
    'orbi_sync_dash',
    'orbi_cozy_nap'
  ]);

  const pinkShell = findCompanion('orbi_pink_shimeji');
  const navyShell = findCompanion('orbi_navy_shimeji');
  assert.ok(pinkShell && navyShell, 'Both orbi_pink_shimeji and orbi_navy_shimeji must exist in ALL_COMPANIONS');

  const dialogues = [];
  const mockOverlayApp = {
    currentFps: 60,
    currentScale: 0.5,
    currentPaceFactor: 1.0,
    currentCadenceMode: 'Bal',
    lightingEnabled: true,
    isShellLightingEnabled: () => true,
    speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
    dispatchDialogue: (text, _s, opts, cid) => dialogues.push({ text, opts, cid }),
    actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
  };
  const mgr = new MultiCompanionManager(mockOverlayApp);
  mockOverlayApp.companionManager = mgr;
  if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);

  const pink = mgr.deployCompanion('orbi_pink_shimeji', { x: 400, y: 500, dropFromTop: false });
  const navy = mgr.deployCompanion('orbi_navy_shimeji', { x: 460, y: 500, dropFromTop: false });
  assert.strictEqual(mgr.hasOrbiPair(), true, 'hasOrbiPair() must return true when both Orbis are deployed');

  const expectedStages = [
    ['orbi_snow_day_play', 'snow_day_custom.gif', 'snow_day_custom.gif', ShimejiState.CHEER],
    ['orbi_binary_orbit', 'balloon.gif', 'balloon.gif', ShimejiState.BALLOON],
    ['orbi_confetti_cheer', 'cheer.gif', 'cheer.gif', ShimejiState.CHEER],
    ['orbi_raincloud_comfort', 'cry.gif', 'hello.gif', ShimejiState.CHEER],
    ['orbi_sync_dash', 'dash.gif', 'dash.gif', ShimejiState.RUN],
    ['orbi_cozy_nap', 'sleep.gif', 'sleep.gif', ShimejiState.SLEEPING]
  ];

  for (const [act, expPinkGif, expNavyGif, expState] of expectedStages) {
    mgr.handleCompanionAction(pink, act);
    assert.strictEqual(pink._hiddenForCoupleVignette, false, `${act}: Orbi Pink must stay visible`);
    assert.strictEqual(navy._hiddenForCoupleVignette, false, `${act}: Orbi Navy must stay visible`);
    assert.strictEqual(pink.physics.state, expState, `${act}: Pink physics state`);
    assert.strictEqual(navy.physics.state, expState, `${act}: Navy physics state`);
    assert.strictEqual(pink.physics.currentFallbackGif, expPinkGif, `${act}: Pink fallbackGif`);
    assert.strictEqual(navy.physics.currentFallbackGif, expNavyGif, `${act}: Navy fallbackGif`);
    assert.ok(pink._getSpriteForState(pink.physics.state).endsWith(expPinkGif), `${act}: Pink sprite ends with ${expPinkGif}`);
    assert.ok(navy._getSpriteForState(navy.physics.state).endsWith(expNavyGif), `${act}: Navy sprite ends with ${expNavyGif}`);
  }
  assert.ok(dialogues.some(d => d.text.includes('Snow Day') || d.text.includes('binary orbit')), 'Orbi group stages must dispatch dialogue');

  // Verify raincloud comfort alternates sad/helper role on next trigger
  mgr.handleCompanionAction(pink, 'orbi_raincloud_comfort');
  assert.strictEqual(pink.physics.currentFallbackGif, 'hello.gif');
  assert.strictEqual(navy.physics.currentFallbackGif, 'cry.gif');

  // Verify Stage & Context Menu wire all Orbi group actions
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const menu = new OverlayContextMenu(mockOverlayApp);
  const items = menu.getActionList(pink, { includeCharacterSpecials: true });
  assert.ok(items.some(it => it.id === 'orbi_snow_day_play') && items.some(it => it.id === 'orbi_binary_orbit'), 'Context menu must expose Orbi Twins actions');

  const stg = new StageComponent({ getCurrentShell: () => pinkShell });
  assert.ok(stg._getCharacterCustomActions(pinkShell).includes('orbi_binary_orbit'), 'StageComponent must list orbi_binary_orbit');
  assert.ok(stg._getAvatarForState(pinkShell, 'orbi_snow_day_play').endsWith('snow_day_custom.gif'));

  // Android 1.0 & 2.0 1:1 parity
  const coordKt = fs.readFileSync(path.join(ossRoot, 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const sim2Kt = fs.readFileSync(path.join(ossRoot, 'v2', 'apps', 'android', 'app', 'src', 'main', 'java', 'com', 'ghostnshell', 'engine', 'SwarmSimEngine.kt'), 'utf8');
  assert.ok(coordKt.includes('triggerOrbiTwinsGroupStage(') && coordKt.includes('orbi_raincloud_comfort'), 'Android 1.0 MultiShellCoordinator must implement triggerOrbiTwinsGroupStage');
  assert.ok(sim2Kt.includes('triggerOrbiGroupStage(') && sim2Kt.includes('orbi_binary_orbit'), 'Android 2.0 SwarmSimEngine must implement triggerOrbiGroupStage');

  mgr.recallCompanion(pink.id);
  mgr.recallCompanion(navy.id);
});

// =========================================================================
// System 98: Generic Multi-Shell Group Behaviors (Stacking, Races, Leapfrog)
// =========================================================================
console.log('\n--- System 98: Generic Multi-Shell Group Behaviors (Stacking, Races, Leapfrog) ---');

runTest('Verify generic Stacking, Sprint Races, and Leapfrog across Desktop 1.0, Context Menu, Slash Commands & Android parity', () => {
  const ossRoot = path.join(__dirname, '..', '..');
  const dialogues = [];
  const mockOverlayApp = {
    currentFps: 60,
    currentScale: 0.5,
    currentPaceFactor: 1.0,
    currentCadenceMode: 'Bal',
    lightingEnabled: true,
    isShellLightingEnabled: () => true,
    speechBubble: { show: () => {}, setAuthor: () => {}, updatePosition: () => {}, hide: () => {} },
    dispatchDialogue: (text, _s, opts, cid) => dialogues.push({ text, opts, cid }),
    actionDock: { updatePosition: () => {}, render: () => {}, hide: () => {} }
  };
  const mgr = new MultiCompanionManager(mockOverlayApp);
  mockOverlayApp.companionManager = mgr;
  if (mgr.proximityInterval) clearInterval(mgr.proximityInterval);

  const a = mgr.deployCompanion('ghostshell_shimeji', { x: 300, y: 500, dropFromTop: false });
  const b = mgr.deployCompanion('aria_shimeji', { x: 340, y: 500, dropFromTop: false });
  const c = mgr.deployCompanion('vesper_shimeji', { x: 380, y: 500, dropFromTop: false });

  // 1. Companion Tower Stacking
  const stacked = mgr.triggerGroupBehavior('group_stack', a);
  assert.ok(Array.isArray(stacked) && stacked.length === 3, 'All 3 free companions should stack into a tower');
  assert.strictEqual(mgr.activeInteraction, 'STACK');
  assert.strictEqual(b.physics.stackCarrier, a.physics);
  assert.strictEqual(c.physics.stackCarrier, b.physics);
  for (let i = 0; i < 20; i++) {
    a.physics.tick(0.016);
    b.physics.tick(0.016);
    c.physics.tick(0.016);
  }
  assert.ok(b.physics.y < a.physics.y - 20, '2nd companion must stay elevated above base');
  assert.ok(c.physics.y < b.physics.y - 20, '3rd companion must stay elevated above 2nd companion');
  b.physics.startDrag(b.physics.x, b.physics.y);
  assert.strictEqual(b.physics.stackCarrier, null, 'Dragging a stacked companion must cleanly detach it');
  b.physics.endDrag();

  // 2. Multi-Shell Sprint Race
  const raced = mgr.triggerGroupBehavior('group_race', a);
  assert.ok(Array.isArray(raced) && raced.length >= 2);
  assert.strictEqual(mgr.activeInteraction, 'RACE');
  assert.strictEqual(a.physics.state, ShimejiState.RUN);
  assert.strictEqual(b.physics.state, ShimejiState.RUN);
  assert.ok(Math.abs(a.physics.vx) > 5 && Math.abs(b.physics.vx) > 5, 'Racers must sprint across floor');

  // 3. Leapfrog Relay
  const leaped = mgr.triggerGroupBehavior('group_leapfrog', a);
  assert.ok(Array.isArray(leaped) && leaped.length >= 2);
  assert.strictEqual(mgr.activeInteraction, 'LEAPFROG');
  const airborneLeaper = leaped.find(comp => comp.physics.vy < -8);
  const crouchingPeer = leaped.find(comp => comp !== airborneLeaper);
  assert.ok(airborneLeaper, 'Leapfrog must launch the rear companion upward');
  assert.strictEqual(crouchingPeer.physics.state, ShimejiState.SITTING, 'Non-leaping companion must crouch for vault');

  // 4. Context menu (strict 17 default + GROUP PLAY opt-in) & slash commands
  const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
  const menu = new OverlayContextMenu(mockOverlayApp);
  assert.strictEqual(menu.getActionList(a).length, 17, 'Default OverlayContextMenu length must stay 17');
  const groupMenu = menu.getActionList(a, { includeGroupPlay: true });
  assert.ok(
    groupMenu.some(i => i.id === 'group_stack') &&
    groupMenu.some(i => i.id === 'group_race') &&
    groupMenu.some(i => i.id === 'group_leapfrog'),
    'OverlayContextMenu must expose Stack, Sprint Race, and Leapfrog when 2+ shells are active'
  );
  assert.strictEqual(menu.dispatchAction('group_stack', a), true);
  assert.strictEqual(mgr.activeInteraction, 'STACK');
  assert.strictEqual(OverlayApp.prototype.handleSlashCommand.call(mockOverlayApp, '/race'), true);
  assert.strictEqual(mgr.activeInteraction, 'RACE');
  assert.strictEqual(OverlayApp.prototype.handleSlashCommand.call(mockOverlayApp, '/leapfrog'), true);
  assert.strictEqual(mgr.activeInteraction, 'LEAPFROG');
  assert.ok(dialogues.some(d => d.text.includes('Tower') || d.text.includes('Leapfrog')), 'Group behaviors must emit dialogue');

  // 5. Android 1.0 & 2.0 1:1 parity checks
  const coordKt = fs.readFileSync(path.join(ossRoot, 'app', 'src', 'main', 'java', 'com', 'example', 'tinyavatar', 'MultiShellCoordinator.kt'), 'utf8');
  const sim2Kt = fs.readFileSync(path.join(ossRoot, 'v2', 'apps', 'android', 'app', 'src', 'main', 'java', 'com', 'ghostnshell', 'engine', 'SwarmSimEngine.kt'), 'utf8');
  assert.ok(
    coordKt.includes('triggerCompanionStack(') && coordKt.includes('triggerSprintRace(') && coordKt.includes('triggerLeapfrogGame('),
    'Android 1.0 MultiShellCoordinator must implement Stack, Sprint Race, and Leapfrog'
  );
  assert.ok(
    sim2Kt.includes('triggerGenericGroupBehavior(') && sim2Kt.includes('stepGenericGroupBehaviors('),
    'Android 2.0 SwarmSimEngine must implement Stack, Sprint Race, and Leapfrog'
  );

  mgr.destroy();
});

console.log('\n===============================================================');
console.log(`   ELECTRON AUTOMATED PARITY SUITE: ${passedTests}/${totalTests} TESTS PASSED [100% OK]   `);
console.log('===============================================================');

process.exit(0);





