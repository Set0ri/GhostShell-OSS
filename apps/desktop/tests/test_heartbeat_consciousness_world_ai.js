/**
 * Comprehensive Unit & Integration Test Suite for GhostShell 1.0:
 *  - HeartbeatClock (4-Strata Fixed-Timestep Accumulator, Clean 24 FPS, Dormancy, Error Isolation)
 *  - ConsciousnessStream & WorldBlackboard (Drives, Affect, RingBuffer, Boltzmann Utility Sampling)
 *  - ResourcePriorityGovernor (Clean/Eco/Balanced/Turbo/Ultra, Channel CRUD, Hysteresis Shedding)
 *  - PermissionGate & SensoryModalityRegistry (Attachment, Screenshot, Dual-Mode 4s Video RAM Clip, LiveShare, Custom SDK)
 *  - WorldAiDirector & Overlay/Labs/Chat Integration (WorldPhase, Safe Spawns, Swarm Roles, Speech Mutex)
 */

const assert = require('assert');

const { HeartbeatClock, HeartbeatStratum, HeartbeatClockError } = require('../renderer/js/core/heartbeat_clock.js');
const {
  CircularRingBuffer,
  WorldBlackboard,
  ShellConsciousness,
  ConsciousnessError
} = require('../renderer/js/core/consciousness_stream.js');
const {
  QualityLevel,
  GOVERNOR_PROFILES,
  ResourcePriorityGovernor,
  ResourceGovernorError
} = require('../renderer/js/core/resource_governor.js');
const {
  PermissionState,
  PermissionDenialCode,
  PermissionGate
} = require('../renderer/js/sensory/permission_gate.js');
const {
  SensoryModalityRegistry,
  SensoryModalityError
} = require('../renderer/js/sensory/sensory_modality_registry.js');
const {
  WorldPhase,
  SwarmRole,
  WorldAiDirector
} = require('../renderer/js/world/world_ai_director.js');
const { OverlayApp } = require('../renderer/js/overlay_app.js');
const { LabsComponent } = require('../renderer/js/components/labs.js');
const { ChatComponent } = require('../renderer/js/components/chat.js');
const { SettingsComponent } = require('../renderer/js/components/settings.js');
const { ActionDockWingComponent } = require('../renderer/js/components/action_dock.js');
const { OverlayContextMenu } = require('../renderer/js/components/overlay_context_menu.js');
const { COMPANIONS } = require('../renderer/js/data.js');

let passed = 0;
let total = 0;

async function runAsyncTest(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`  [OK] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

(async () => {
  console.log('=======================================================================');
  console.log('   GhostShell 1.0 — Heartbeat, Consciousness, Sensory & World AI Suite ');
  console.log('=======================================================================\n');

  // -------------------------------------------------------------------------
  // 1. HeartbeatClock Tests
  // -------------------------------------------------------------------------
  console.log('--- 1. Multi-Strata HeartbeatClock (Clean 24 FPS & Error Isolation) ---');

  await runAsyncTest('Clean default is 24 Hz KINEMATICS with 4 deterministic strata and dormancy downshift to 12 Hz', () => {
    const clock = new HeartbeatClock({ nowFn: () => 1000 });
    assert.strictEqual(clock.getEffectiveHz(HeartbeatStratum.KINEMATICS), 24);
    assert.strictEqual(clock.getEffectiveHz(HeartbeatStratum.SENSORY_SPATIAL), 4);
    assert.strictEqual(clock.getEffectiveHz(HeartbeatStratum.CONSCIOUSNESS), 1);
    assert.strictEqual(clock.getEffectiveHz(HeartbeatStratum.WORLD_DIRECTOR), 0.2);

    const order = [];
    let kinCount = 0;
    let sensCount = 0;
    let consCount = 0;
    let worldCount = 0;

    clock.subscribe(HeartbeatStratum.KINEMATICS, 'low_prio', () => { order.push('low'); kinCount++; }, { priority: 10 });
    clock.subscribe(HeartbeatStratum.KINEMATICS, 'high_prio', () => { order.push('high'); }, { priority: 95 });
    clock.subscribe(HeartbeatStratum.SENSORY_SPATIAL, 'sens', () => { sensCount++; });
    clock.subscribe(HeartbeatStratum.CONSCIOUSNESS, 'cons', () => { consCount++; });
    clock.subscribe(HeartbeatStratum.WORLD_DIRECTOR, 'world', () => { worldCount++; });

    // Initialize anchor timestamp at t=1000ms
    clock.step(1000);
    // Advance 50ms -> 1 kinematics tick (41.67ms period), high_prio runs before low_prio
    clock.step(1050);
    assert.strictEqual(kinCount, 1);
    assert.deepStrictEqual(order.slice(0, 2), ['high', 'low']);

    // Advance 5 seconds in 50ms increments (100 steps = 5000ms total)
    let t = 1050;
    for (let i = 0; i < 100; i++) {
      t += 50;
      clock.step(t);
    }

    assert.ok(kinCount >= 115 && kinCount <= 125, `Expected ~120 kinematics ticks over 5s @ 24Hz, got ${kinCount}`);
    assert.strictEqual(sensCount, 20, 'SENSORY_SPATIAL (4Hz) should fire 20 times in 5s');
    assert.strictEqual(consCount, 5, 'CONSCIOUSNESS (1Hz) should fire 5 times in 5s');
    assert.strictEqual(worldCount, 1, 'WORLD_DIRECTOR (0.2Hz) should fire 1 time in 5s');

    // Dormancy downshifts KINEMATICS to 12 Hz
    clock.setDormant(true);
    assert.strictEqual(clock.getEffectiveHz(HeartbeatStratum.KINEMATICS), 12);
    clock.destroy();
  });

  await runAsyncTest('Spiral-of-death delta clamp (100ms) and subscriber error isolation', () => {
    const clock = new HeartbeatClock({ nowFn: () => 0 });
    let healthyRuns = 0;

    clock.subscribe(HeartbeatStratum.KINEMATICS, 'faulty_sub', () => {
      throw new Error('Simulated subscriber failure');
    }, { priority: 90 });
    clock.subscribe(HeartbeatStratum.KINEMATICS, 'healthy_sub', () => {
      healthyRuns++;
    }, { priority: 50 });

    clock.step(0);
    // Simulate a 10-second OS sleep spike -> clamped to 100ms (max 2 catchup steps @ 24Hz)
    clock.step(10000);
    assert.ok(healthyRuns >= 1 && healthyRuns <= 2, `Clamped spike should run at most 2 steps, got ${healthyRuns}`);

    const telem = clock.getTelemetry();
    assert.ok(telem.strata.KINEMATICS.lastError.includes('Simulated subscriber failure'));

    assert.throws(() => clock.subscribe('NON_EXISTENT', 'x', () => {}), (err) => err instanceof HeartbeatClockError);
    clock.destroy();
  });

  // -------------------------------------------------------------------------
  // 2. ConsciousnessStream & WorldBlackboard Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 2. ConsciousnessStream, RingBuffer & Boltzmann Utility Sampler ---');

  await runAsyncTest('CircularRingBuffer zero-GC wraparound and WorldBlackboard event bus', () => {
    const ring = new CircularRingBuffer(4);
    for (let i = 1; i <= 6; i++) {
      ring.push({ seq: i, salience: i * 0.1 });
    }
    assert.strictEqual(ring.size, 4);
    const recent = ring.toArray();
    assert.deepStrictEqual(recent.map(r => r.seq), [3, 4, 5, 6]);

    const bb = new WorldBlackboard({ eventCapacity: 8 });
    let capturedEvt = null;
    bb.onEvent('test_listener', (evt) => { capturedEvt = evt; });
    bb.emitEvent('ITEM_CLAIMED', { winnerId: 'luffy_24fps_shimeji', itemType: 'meat' });
    assert.ok(capturedEvt && capturedEvt.type === 'ITEM_CLAIMED');
  });

  await runAsyncTest('ShellConsciousness feed(), homeostasis, prompt sampling & Boltzmann sampleBehavior()', () => {
    const bb = new WorldBlackboard();
    const stream = new ShellConsciousness('luffy_24fps_shimeji', {
      archetypeId: 'HYPERACTIVE',
      worldBlackboard: bb
    });

    assert.throws(() => stream.feed(null), (err) => err instanceof ConsciousnessError && err.code === 'INVALID_PACKET');

    // Feed high-salience external event boosting playfulness & arousal
    stream.feed({
      type: 'USER_WHISPER',
      origin: 'EXTERNAL',
      modality: 'chat',
      summary: 'Let us celebrate!',
      salience: 0.92,
      valenceDelta: 0.35,
      arousalDelta: 0.30,
      drivesDelta: { playfulness: 0.35, energy: 0.2 }
    });

    const ctx = stream.samplePromptContext({ maxEvents: 4 });
    assert.strictEqual(ctx.shellId, 'luffy_24fps_shimeji');
    assert.ok(ctx.recentConsciousness.length >= 1);
    assert.strictEqual(ctx.recentConsciousness[0].type, 'USER_WHISPER');

    // During CALM_FOCUS world phase, restful behaviors receive higher utility than noisy jumps
    bb.updateWorld({ phase: WorldPhase.CALM_FOCUS, flowStateScore: 0.88 });
    stream.drives.focusRespect = 0.9;
    const sampledFocus = stream.sampleBehavior({
      candidates: [
        { action: 'sit', weight: 1.0 },
        { action: 'jump', weight: 1.0 }
      ],
      rng: () => 0.25
    });
    assert.ok(
      sampledFocus.probabilities.sit > sampledFocus.probabilities.jump,
      `Expected sit probability (${sampledFocus.probabilities.sit}) > jump (${sampledFocus.probabilities.jump}) during CALM_FOCUS`
    );

    stream.integrateHomeostasis(1.0, { isDormant: false });
    assert.ok(stream.drives.appetite >= 0 && stream.drives.appetite <= 1);
  });

  // -------------------------------------------------------------------------
  // 3. ResourcePriorityGovernor Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 3. ResourcePriorityGovernor (Profiles, CRUD & Hysteresis Shedding) ---');

  await runAsyncTest('Governor defaults to CLEAN (24 FPS), protects kinematics, and sheds/recovers by priority', () => {
    const gov = new ResourcePriorityGovernor();
    assert.strictEqual(gov.activeProfileId, 'CLEAN');
    assert.strictEqual(gov.targetFps, 24);
    assert.ok(GOVERNOR_PROFILES.CLEAN && GOVERNOR_PROFILES.ECO && GOVERNOR_PROFILES.BALANCED && GOVERNOR_PROFILES.TURBO && GOVERNOR_PROFILES.ULTRA);

    // Core kinematics cannot be disabled
    assert.throws(
      () => gov.setChannelEnabled('kinematics', false),
      (err) => err instanceof ResourceGovernorError && err.code === 'PROTECTED_CHANNEL'
    );

    // Enable video (P38) and liveshare (P25)
    gov.setChannelEnabled('video', true);
    gov.setChannelEnabled('liveshare', true);
    assert.strictEqual(gov.getChannel('liveshare').qualityLevel, QualityLevel.FULL);

    // Simulate 3 consecutive high-pressure ticks (>85% frame budget) -> lowest priority ('liveshare', P25) degrades first!
    gov.evaluatePressure({ frameOverheadMs: 39.0 });
    gov.evaluatePressure({ frameOverheadMs: 39.0 });
    const degradeRes = gov.evaluatePressure({ frameOverheadMs: 39.0 });
    assert.ok(degradeRes.actionTaken && degradeRes.actionTaken.channelId === 'liveshare');
    assert.strictEqual(gov.getChannel('liveshare').qualityLevel, QualityLevel.REDUCED);
    assert.strictEqual(gov.getChannel('video').qualityLevel, QualityLevel.FULL, 'Higher-priority video remains FULL first');

    // Simulate 5 consecutive low-pressure ticks (<65% budget) -> liveshare recovers back to FULL!
    for (let i = 0; i < 5; i++) {
      gov.evaluatePressure({ frameOverheadMs: 4.0 });
    }
    assert.strictEqual(gov.getChannel('liveshare').qualityLevel, QualityLevel.FULL);
  });

  // -------------------------------------------------------------------------
  // 4. PermissionGate & Extensible SensoryModalityRegistry Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 4. SensoryModalityRegistry, Permissions, Privacy Shutter & 4s Video Clip ---');

  await runAsyncTest('Enforces PermissionGate, sensitive window blocklist, Privacy Shutter purge, dual-mode video clip & custom modality SDK', async () => {
    const bb = new WorldBlackboard();
    const gov = new ResourcePriorityGovernor({ profileId: 'CLEAN' });
    const gate = new PermissionGate();
    let frameCounter = 0;

    const registry = new SensoryModalityRegistry({
      permissionGate: gate,
      governor: gov,
      worldBlackboard: bb,
      captureScreenFn: async () => {
        frameCounter++;
        return `data:image/png;base64,FRAME_PAYLOAD_${frameCounter}_${'A'.repeat(64)}`;
      }
    });

    // 1. Unprompted screenshot without permission fails with PERMISSION_REQUIRED, but userInitiated succeeds via IMPLICIT_USER_INTENT!
    await assert.rejects(
      () => registry.capture('screenshot', { userInitiated: false }),
      (err) => err instanceof SensoryModalityError && err.code === PermissionDenialCode.PERMISSION_REQUIRED
    );
    const explicitShot = await registry.capture('screenshot', { userInitiated: true });
    assert.strictEqual(explicitShot.modalityId, 'screenshot');
    assert.ok(explicitShot.dataUrl.includes('FRAME_PAYLOAD_1'));

    // 2. Sensitive window title redaction blocks capture even when GRANTED
    gate.setPermission('screenshot', PermissionState.GRANTED);
    await assert.rejects(
      () => registry.capture('screenshot', { activeWindowTitle: '1Password — Master Vault' }),
      (err) => err instanceof SensoryModalityError && err.code === PermissionDenialCode.SENSITIVE_WINDOW_BLOCKED
    );

    // 3. Dual-mode Video Clip: enable + grant session permission, buffer keyframes in RAM, export clip for Chat
    gov.setChannelEnabled('video', true);
    gate.setPermission('video', PermissionState.SESSION_ONLY);
    await registry.capture('video');
    await registry.capture('video');
    await registry.capture('video');

    const exportedClip = registry.exportVideoClipForChat();
    assert.strictEqual(exportedClip.kind, 'video_clip_attachment');
    assert.strictEqual(exportedClip.frameCount, 3);
    assert.ok(exportedClip.frames.length === 3);

    // 4. LiveShare delta-gate skips duplicate static frames
    const staticRegistry = new SensoryModalityRegistry({
      permissionGate: gate,
      governor: gov,
      captureScreenFn: async () => 'data:image/png;base64,STATIC_IDENTICAL_FRAME'
    });
    gov.setChannelEnabled('liveshare', true);
    gate.setPermission('liveshare', PermissionState.SESSION_ONLY);
    const lsFirst = await staticRegistry.capture('liveshare');
    assert.strictEqual(lsFirst.skippedStatic, false);
    const lsSecond = await staticRegistry.capture('liveshare');
    assert.strictEqual(lsSecond.skippedStatic, true, 'Identical consecutive frame must be delta-skipped');

    // 5. Global Privacy Shutter immediately blocks capture AND purges video RAM buffer
    gate.setPrivacyShield(true);
    await assert.rejects(
      () => registry.capture('screenshot', { userInitiated: true }),
      (err) => err.code === PermissionDenialCode.PRIVACY_SHIELD_PAUSED
    );
    assert.throws(
      () => registry.exportVideoClipForChat(),
      (err) => err.code === 'EMPTY_VIDEO_BUFFER'
    );
    gate.setPrivacyShield(false);

    // 6. Extensibility SDK: Register custom third-party modality ('ide_context')
    registry.registerModality({
      id: 'ide_context',
      displayName: 'IDE Active File Sensor',
      icon: 'cpu',
      defaultPriority: 64,
      defaultEnabled: true,
      defaultPermission: PermissionState.GRANTED,
      costProfile: { estFrameMs: 0.2, estCpuPct: 0.1 },
      capture: async () => ({
        modalityId: 'ide_context',
        kind: 'ide_sensor',
        salience: 0.7,
        summary: 'Editing overlay_app.js'
      })
    });
    const idePercept = await registry.capture('ide_context');
    assert.strictEqual(idePercept.summary, 'Editing overlay_app.js');

    registry.destroy();
    staticRegistry.destroy();
  });

  // -------------------------------------------------------------------------
  // 5. WorldAiDirector & Full UI/Overlay Integration Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 5. WorldAiDirector, Swarm Role Arbitration, Labs & Chat Clip Export ---');

  await runAsyncTest('WorldAiDirector governs WorldPhase, clutter cap, foraging roles, anti-crowding slots & speech mutex', () => {
    const bb = new WorldBlackboard();
    const gov = new ResourcePriorityGovernor({ profileId: 'CLEAN' });
    const clock = new HeartbeatClock({ nowFn: () => 10000 });
    const director = new WorldAiDirector({
      worldBlackboard: bb,
      governor: gov,
      heartbeatClock: clock,
      maxConcurrentItems: 3,
      minGlobalSpeechGapMs: 12000
    });

    // 1. Clutter cap prevents spawning when 3 items already exist
    const fullSpawnCheck = director.evaluateResourceSpawn({
      nowMs: 50000,
      activeItems: [{ id: '1' }, { id: '2' }, { id: '3' }],
      companions: [{ id: 'luffy_24fps_shimeji', shell: { id: 'luffy_24fps_shimeji' } }]
    });
    assert.strictEqual(fullSpawnCheck.shouldSpawn, false);
    assert.strictEqual(fullSpawnCheck.reason, 'CLUTTER_CAP_REACHED');

    // 2. Clean spawn succeeds in safe corridor away from cursor when activeItems < 3
    bb.updateSpatial({ cursorX: 960, cursorY: 540, screenWidth: 1920, screenHeight: 1080 });
    const cleanSpawn = director.evaluateResourceSpawn({
      nowMs: 60000,
      activeItems: [],
      companions: [{ id: 'luffy_24fps_shimeji', shell: { id: 'luffy_24fps_shimeji' } }],
      rng: () => 0.2
    });
    assert.strictEqual(cleanSpawn.shouldSpawn, true);
    assert.ok(['coin', 'meat', 'food'].includes(cleanSpawn.itemType));
    assert.ok(Math.abs(cleanSpawn.x - 960) >= 140, 'Spawn X must respect cursor safe margin');

    // 3. Swarm foraging role arbitration assigns CHASER, CONTESTANT, and SPECTATOR across 3+ companions
    const item = { id: 'item_1', x: 500, y: 800, type: 'meat' };
    const comps = [
      { id: 'c1', physics: { x: 480, y: 800 } },
      { id: 'c2', physics: { x: 540, y: 800 } },
      { id: 'c3', physics: { x: 1100, y: 800 } }
    ];
    const roles = director.arbitrateItemForaging(item, comps);
    assert.strictEqual(roles.get('c1'), SwarmRole.CHASER);
    assert.strictEqual(roles.get('c2'), SwarmRole.CONTESTANT);
    assert.strictEqual(roles.get('c3'), SwarmRole.SPECTATOR);

    // 4. Anti-crowding horizontal slots distribute companions cleanly across screen width
    const slots = director.computeAntiCrowdingSlots(comps, 1920);
    assert.ok(slots.c1 < slots.c2 && slots.c2 < slots.c3);

    // 5. Global speech mutex enforces cooldown for autonomous chatter while allowing user-initiated replies
    const p1 = director.tryAcquireSpeechPermit('c1', { nowMs: 70000 });
    assert.strictEqual(p1.permitted, true);
    const p2 = director.tryAcquireSpeechPermit('c2', { nowMs: 73000 });
    assert.strictEqual(p2.permitted, false);
    assert.strictEqual(p2.reason, 'GLOBAL_SPEECH_COOLDOWN');
    const pUser = director.tryAcquireSpeechPermit('c2', { nowMs: 73500, userInitiated: true });
    assert.strictEqual(pUser.permitted, true);

    clock.destroy();
  });

  await runAsyncTest('OverlayApp Clean 24 FPS wiring, LabsComponent modality cards, and ChatComponent 4s video clip export', async () => {
    const app = new OverlayApp();
    assert.strictEqual(app.currentFps, 24, 'OverlayApp must default to Clean 24 FPS');
    assert.ok(app.heartbeatClock && app.worldBlackboard && app.resourceGovernor && app.permissionGate && app.sensoryRegistry && app.worldAiDirector);

    const telem = app.getEngineTelemetry();
    assert.strictEqual(telem.fps, 24);
    assert.strictEqual(telem.governor.profileId, 'CLEAN');
    assert.strictEqual(telem.modalities.length, 4);
    app.companionManager.destroy();
    if (app.sensoryRegistry) app.sensoryRegistry.destroy();
    if (app.itemSpawner && typeof app.itemSpawner.stopAutoSpawn === 'function') app.itemSpawner.stopAutoSpawn();

    // LabsComponent Clean mode + modality governor controls
    const labs = new LabsComponent({ getCurrentShell: () => COMPANIONS[0] });
    assert.strictEqual(labs.activeMode, 'Clean');
    assert.strictEqual(labs.modes.Clean.targetFps, 24);
    const previousWindow = global.window;
    try {
      global.window = { ghostShellApi: { setModalityPermission: async () => ({ success: false }) } };
      await labs.setModalityEnabled('video', true);
      assert.strictEqual(labs.resourceGovernor.getChannel('video').enabled, false);
      assert.strictEqual(labs.permissionGate.getPermission('video'), PermissionState.UNASKED);
    } finally {
      global.window = previousWindow;
    }
    await labs.setModalityEnabled('video', true);
    assert.strictEqual(labs.resourceGovernor.getChannel('video').enabled, true);
    assert.strictEqual(labs.permissionGate.getPermission('video'), PermissionState.SESSION_ONLY);

    // ChatComponent 4s video clip attachment
    const chat = new ChatComponent({
      getCurrentShell: () => COMPANIONS[0],
      labs
    });
    labs.sensoryRegistry.getModality('video')._captureFn = async () => 'data:image/jpeg;base64,bW9jaw==';
    const attachedClip = await chat.attachVideoClip();
    assert.ok(attachedClip && attachedClip.kind === 'video_clip_attachment');
    assert.strictEqual(chat.visionAttached, true);
    assert.ok(chat.attachedClip !== null);

    labs.sensoryRegistry.destroy();
  });

  // -------------------------------------------------------------------------
  // 6. Full 3-Realm Ecosystem Live Wiring (Shell UI ↔ Engine/IPC ↔ App UI)
  // -------------------------------------------------------------------------
  console.log('\n--- 6. Full 3-Realm Ecosystem Live Wiring (Shell UI ↔ Engine/IPC ↔ App UI) ---');

  await runAsyncTest('Shell UI elements (ActionDock 24 Clean & Habitat, ContextMenu, CompanionInstance tap/wake/pin & TalkBar Privacy Gate) feed Consciousness & WorldBlackboard', async () => {
    const app = new OverlayApp();
    const comp = app.companionManager.deployCompanion('luffy_24fps_shimeji', { skipAutoFocus: false });
    assert.ok(comp && comp.consciousness, 'Deployed CompanionInstance must own a ShellConsciousness stream');

    // SHELL_DEPLOYED event recorded on WorldBlackboard
    const deployEvts = app.worldBlackboard.globalEvents.toArray().filter((e) => e.type === 'SHELL_DEPLOYED');
    assert.ok(deployEvts.length >= 1, 'WorldBlackboard must record SHELL_DEPLOYED');

    // Pin/unpin, tap & wake feed ShellConsciousness
    const beforeSize = comp.consciousness.stream.size;
    comp.setPinned(true);
    assert.ok(comp.consciousness.stream.size > beforeSize, 'Pinning shell must feed SHELL_PINNED into consciousness');
    comp.handleShellClick();
    assert.ok(comp.consciousness.stream.toArray().some((e) => e.type === 'USER_TAP'), 'Clicking shell must feed USER_TAP');
    comp.setSnoozed(true);
    comp.wakeFromSnooze();
    const entries = comp.consciousness.stream.toArray();
    assert.ok(entries.some((e) => e.type === 'USER_WAKE'), 'Waking snoozing shell must feed USER_WAKE');

    // OverlayContextMenu dispatchAction feeds WorldBlackboard + ShellConsciousness
    const ctxMenu = new OverlayContextMenu(app);
    ctxMenu.currentCompanion = comp;
    ctxMenu.dispatchAction('cheer', comp);
    assert.ok(
      app.worldBlackboard.globalEvents.toArray().some((e) => e.type === 'CONTEXT_MENU_ACTION'),
      'Context menu action must emit CONTEXT_MENU_ACTION on WorldBlackboard'
    );
    assert.ok(
      comp.consciousness.stream.toArray().some((e) => e.type === 'CONTEXT_MENU_ACTION'),
      'Context menu action must feed companion consciousness'
    );

    // ActionDockWingComponent supports 24 Clean pill while keeping fpsList = [30, 60, 90, 120] & Habitat telemetry
    const dockContainer = {
      innerHTML: '',
      querySelector: () => null,
      querySelectorAll: () => []
    };
    const dock = new ActionDockWingComponent({
      container: dockContainer,
      isVisible: true,
      isExpanded: true,
      expandedMode: 'controls',
      showAdvanced: true,
      consciousnessMood: 'Spirited',
      worldPhase: 'AMBIENT WANDER'
    });
    assert.deepStrictEqual(dock.fpsList, [30, 60, 90, 120]);
    dock.setFps(24);
    assert.strictEqual(dock.isClean24Fps, true);
    assert.strictEqual(dock.worldPhase, 'AMBIENT WANDER');
    assert.strictEqual(dock.consciousnessMood, 'Spirited');
    const dockHtml = dockContainer.innerHTML;
    assert.ok(dockHtml.includes('id="dockBtnSettings"') && dockHtml.includes('id="dockQuickSize"'), 'ActionDock must render canonical two-tone 3-button spine + 3x3 Settings drawer');
    assert.ok(dockHtml.includes('data-expanded-mode="controls"'), 'ActionDock must surface canonical controls drawer mode');

    // Privacy Shutter gates TalkBar vision toggle
    app.permissionGate.setPrivacyShield(true);
    app.talkBar.visionAttached = true;
    if (typeof app.talkBar.onVisionToggle === 'function') {
      app.talkBar.onVisionToggle(true);
    }
    assert.strictEqual(app.talkBar.visionAttached, false, 'Privacy Shutter must veto TalkBar vision toggle');
    app.permissionGate.setPrivacyShield(false);

    app.companionManager.recallCompanion('luffy_24fps_shimeji');
    assert.ok(
      app.worldBlackboard.globalEvents.toArray().some((e) => e.type === 'SHELL_RECALLED'),
      'Recalling shell must emit SHELL_RECALLED on WorldBlackboard'
    );

    app.companionManager.destroy();
    if (app.sensoryRegistry) app.sensoryRegistry.destroy();
    if (app.itemSpawner && typeof app.itemSpawner.stopAutoSpawn === 'function') app.itemSpawner.stopAutoSpawn();
  });

  await runAsyncTest('App UI surfaces (Settings 24 Clean -> Governor sync, CharacterCardStore persona, Chat multimodal send & OverlayApp IPC handlers) wire end-to-end', async () => {
    const savedSettings = {};
    const overlayNotifications = [];
    let multimodalPayloadReceived = null;

    const prevGhostAPI = global.window ? global.window.ghostAPI : undefined;
    if (global.window) {
      global.window.ghostAPI = Object.assign({}, prevGhostAPI || {}, {
        saveSetting: async (k, v) => { savedSettings[k] = v; },
        notifyOverlay: (msg) => { overlayNotifications.push(msg); },
        sendMultimodalChatMessage: async (payload) => {
          multimodalPayloadReceived = payload;
          return { text: 'Shishishi! Multimodal reply locked in!' };
        },
        sendChatMessage: async (shellId, text, model) => ({ text: `Fallback: ${text}` })
      });
    }

    try {
      const labs = new LabsComponent({ getCurrentShell: () => COMPANIONS[0] });
      const mockApp = {
        currentFps: 60,
        labs,
        getCurrentShell: () => COMPANIONS[0],
        cardStore: {
          buildPromptPersonaBlock: (shell) => `PersonaBlock(${shell && shell.id ? shell.id : shell})`
        },
        setFps: (fps) => { mockApp.currentFps = fps; }
      };

      // 1. SettingsComponent renders 24 Clean chip alongside [30, 60, 90, 120] and syncs CLEAN governor profile
      const settings = new SettingsComponent(mockApp);
      settings.container = {
        innerHTML: '',
        querySelector: () => null,
        querySelectorAll: () => []
      };
      settings.render();
      const settingsHtml = settings.container.innerHTML;
      assert.ok(settingsHtml.includes('data-fps-chip="24"'), 'Settings must include data-fps-chip="24" (24 Clean)');
      assert.ok(settingsHtml.includes('data-fps-chip="30"') && settingsHtml.includes('data-fps-chip="120"'));

      // 2. OverlayApp handles user-chat-event & sensory-permissions-updated IPC messages
      const overlay = new OverlayApp();
      const c = overlay.companionManager.deployCompanion('luffy_24fps_shimeji');
      overlay.handleDashboardMessage({
        type: 'sensory-permissions-updated',
        config: { privacyShieldPaused: true, grants: { video: PermissionState.SESSION_ONLY } }
      });
      assert.strictEqual(overlay.permissionGate.privacyShieldPaused, true);
      assert.strictEqual(overlay.permissionGate.getPermission('video'), PermissionState.SESSION_ONLY);
      overlay.handleDashboardMessage({
        type: 'sensory-permissions-updated',
        config: { privacyShieldPaused: false }
      });
      overlay.handleDashboardMessage({
        type: 'user-chat-event',
        shellId: 'luffy_24fps_shimeji',
        text: 'Ready for the grand voyage!'
      });
      assert.ok(
        c.consciousness.stream.toArray().some((e) => e.type === 'USER_CHAT'),
        'user-chat-event IPC must feed active companion ShellConsciousness'
      );

      // 3. ChatComponent multimodal payload packages consciousnessContext + personaBlock + 4s videoClipFrames
      labs.permissionGate.setPermission('video', PermissionState.SESSION_ONLY);
      labs.sensoryRegistry.setEnabled('video', true);
      const chat = new ChatComponent(mockApp);
      labs.sensoryRegistry.getModality('video')._captureFn = async () => 'data:image/jpeg;base64,bW9jaw==';
      await chat.attachVideoClip();
      assert.ok(chat.attachedClip && Array.isArray(chat.attachedClip.frames) && chat.attachedClip.frames.length >= 1);

      if (global.window && global.document) {
        const host = global.document.createElement('div');
        host.innerHTML = chat.render();
        global.document.body.appendChild(host);
        chat.bindEvents();
        const input = host.querySelector('#chatInput');
        if (input) {
          input.value = 'Check out this 4s clip!';
          const sendBtn = host.querySelector('#btnSendChat');
          if (sendBtn) {
            sendBtn.click();
            await new Promise((r) => setTimeout(r, 25));
            assert.ok(multimodalPayloadReceived !== null, 'ChatComponent must invoke sendMultimodalChatMessage');
            assert.ok(String(multimodalPayloadReceived.personaBlock || '').includes('PersonaBlock'));
            assert.ok(Array.isArray(multimodalPayloadReceived.videoClipFrames));
          }
        }
        host.remove();
      }

      overlay.companionManager.destroy();
      if (overlay.sensoryRegistry) overlay.sensoryRegistry.destroy();
      if (overlay.itemSpawner && typeof overlay.itemSpawner.stopAutoSpawn === 'function') overlay.itemSpawner.stopAutoSpawn();
      labs.sensoryRegistry.destroy();
    } finally {
      if (global.window) {
        global.window.ghostAPI = prevGhostAPI;
      }
    }
  });

  // -------------------------------------------------------------------------
  // 7. Regression Suite: Heartbeat Sky-Drop Touchdown & Liquid-Glass Swarm Stage
  // -------------------------------------------------------------------------
  console.log('\n--- 7. Regression: Deployed Shell Heartbeat Sky-Drop & 24fps Swarm Stage ---');

  await runAsyncTest('Deployed shells driven by 24 Hz HeartbeatClock complete sky-drop from y=-80 to floorY without sticking in FALL/BALLOON', () => {
    const app = new OverlayApp();
    try {
      // Deploy C.C. 24f at top of screen (y = -80) driven purely by HeartbeatClock
      const cc = app.companionManager.deployCompanion('cc_24fps_shimeji', { x: 420, isDeploymentDrop: true });
      assert.strictEqual(cc.physics.isRunning, true, 'ShimejiPhysicsEngine.isRunning must be true after start()');
      assert.strictEqual(cc.physics.isExternallyDriven, true, 'Overlay companions must use external HeartbeatClock');
      assert.strictEqual(cc.physics.y, -80);
      assert.strictEqual(cc.physics.state, 'balloon', 'C.C. 24f begins sky-drop in balloon state');

      let simNow = performance.now();
      clearInterval(app.heartbeatClock._timerId);
      app.heartbeatClock._timerId = null;
      app.heartbeatClock._lastTickAtMs = simNow;
      let sawDeflateFall = false;
      let sawLanding = false;
      for (let frame = 0; frame < 220; frame++) {
        simNow += 1000 / 24;
        app.heartbeatClock.step(simNow);
        if (cc.physics.state === 'fall') sawDeflateFall = true;
        if (cc.physics.state === 'land') sawLanding = true;
        if (cc.physics.y >= cc.physics.floorY && cc.physics.state === 'idle') break;
      }

      assert.strictEqual(cc.physics.y, cc.physics.floorY, 'Shell must descend all the way to floorY under 24 Hz HeartbeatClock');
      assert.ok(sawDeflateFall, 'Balloon drop must deflate to FALL ~140px above floorY');
      assert.ok(sawLanding, 'Shell must hit LAND state upon touching floorY');
      assert.notStrictEqual(cc.physics.state, 'fall', 'Shell must NOT remain stuck in fall state');
      assert.notStrictEqual(cc.physics.state, 'balloon', 'Shell must NOT remain stuck in balloon state');

      // Also verify docked mode does not freeze airborne sky-drops at y=-80
      app.companionManager.recallCompanion('cc_24fps_shimeji');
      app.isDocked = true;
      const zero = app.companionManager.deployCompanion('zero_lelouch_24fps_shimeji', { x: 680, isDeploymentDrop: true });
      clearInterval(app.heartbeatClock._timerId);
      app.heartbeatClock._timerId = null;
      assert.strictEqual(zero.physics.isPinned, false, 'Airborne deployment drop must not pin at y=-80 before touchdown');
      for (let frame = 0; frame < 220; frame++) {
        simNow += 1000 / 24;
        app.heartbeatClock.step(simNow);
        if (zero.physics.y >= zero.physics.floorY && zero.physics.isPinned) break;
      }
      assert.strictEqual(zero.physics.y, zero.physics.floorY, 'Docked shell must still fall to floorY before docking');
      assert.strictEqual(zero.physics.isPinned, true, 'Docked shell pins cleanly after reaching floorY');
    } finally {
      app.companionManager.destroy();
      if (app.heartbeatClock) app.heartbeatClock.destroy();
      if (app.sensoryRegistry) app.sensoryRegistry.destroy();
      if (app.itemSpawner && typeof app.itemSpawner.stopAutoSpawn === 'function') app.itemSpawner.stopAutoSpawn();
    }
  });

  await runAsyncTest('StageSwarmSandbox & StageComponent clip 24fps strips to single frame, orient native-left sprites, and map sit/fall cleanly', () => {
    const fs = require('fs');
    const path = require('path');
    const { StageSwarmSandbox } = require('../renderer/js/physics/stage_swarm_sandbox.js');
    const { StageComponent } = require('../renderer/js/components/stage.js');

    const { ALL_COMPANIONS, findCompanion } = require('../renderer/js/data.js');
    const mockStageHost = { innerHTML: '', classList: { toggle() {} }, querySelector: () => null };
    const stageComp = new StageComponent(mockStageHost, {
      companions: ALL_COMPANIONS,
      swarmMode: true,
      deployedShells: new Set(['cc_24fps_shimeji', 'zero_lelouch_24fps_shimeji', 'kallen_24fps_shimeji']),
      getCurrentShell: () => findCompanion('cc_24fps_shimeji') || COMPANIONS[0]
    });
    const sandbox = stageComp._ensureSwarmSandbox();

    // Verify clean state-to-strip resolution (no sleep for sit, no balloon parachute for fall!)
    const ccShell = findCompanion('cc_24fps_shimeji');
    assert.ok(sandbox.getSpriteForState(ccShell, 'walk').url.endsWith('/cc_24fps/sheets/walk_strip.png'));
    assert.strictEqual(sandbox.getSpriteForState(ccShell, 'walk').is24FpsStrip, true);
    assert.ok(sandbox.getSpriteForState(ccShell, 'sit').url.endsWith('/cc_24fps/sheets/sit_strip.png'));
    assert.ok(sandbox.getSpriteForState(ccShell, 'fall').url.endsWith('/cc_24fps/sheets/fall_strip.png'));
    assert.ok(sandbox.getSpriteForState(ccShell, 'ceiling').url.endsWith('/cc_24fps/sheets/ceiling_strip.png'));

    // Mount DOM container and verify actor clipping classes, shadows & native-left facing flips
    const makeEl = (tag) => {
      const classes = new Set();
      return {
        tagName: String(tag).toUpperCase(),
        className: '',
        style: {},
        attrs: {},
        children: [],
        parentNode: null,
        classList: {
          add: (...c) => c.forEach(x => classes.add(x)),
          remove: (...c) => c.forEach(x => classes.delete(x)),
          contains: (x) => classes.has(x),
          toggle: (x, force) => {
            const on = force !== undefined ? Boolean(force) : !classes.has(x);
            if (on) classes.add(x); else classes.delete(x);
            return on;
          }
        },
        setAttribute(k, v) { this.attrs[k] = v; },
        addEventListener() {},
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
        removeChild(child) {
          const i = this.children.indexOf(child);
          if (i >= 0) this.children.splice(i, 1);
          child.parentNode = null;
        },
        getBoundingClientRect: () => ({ width: 720, height: 224 })
      };
    };
    const prevDoc = global.document;
    global.document = Object.assign({}, prevDoc || {}, { createElement: makeEl });
    try {
      const arena = makeEl('div');
      sandbox.attach(arena);
      sandbox.syncShells(['cc_24fps_shimeji', 'zero_lelouch_24fps_shimeji', 'kallen_24fps_shimeji']);
      assert.strictEqual(sandbox.actors.size, 3);

      const ccActor = sandbox.actors.get('cc_24fps_shimeji');
      assert.ok(ccActor.imgEl.className.includes('swarm-actor-sprite'), 'Actor img must carry .swarm-actor-sprite for 76x76 strip clipping');
      assert.strictEqual(ccActor.imgEl.classList.contains('sprite-strip-24fps'), true);
      assert.ok(ccActor.shadowEl, 'Each actor must project an elliptical floor shadow');
      assert.ok(ccActor.flipEl, 'Each actor must wrap img inside a dedicated .swarm-actor-flip container');

      // Moving right (facing > 0) flips native-left sprite via scaleX(-1); moving left stays scaleX(1)
      ccActor.facing = 1;
      sandbox._renderActorDom(ccActor);
      assert.strictEqual(ccActor.flipEl.style.transform, 'scaleX(-1)');
      ccActor.facing = -1;
      sandbox._renderActorDom(ccActor);
      assert.strictEqual(ccActor.flipEl.style.transform, 'scaleX(1)');

      // CSS Zero-Borders + Hover-on-Appear Tag check
      const css = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'css', 'style.css'), 'utf8');
      assert.ok(css.includes('.swarm-stage-actor-img.sprite-strip-24fps'), 'style.css must clip both .swarm-actor-sprite and .swarm-stage-actor-img');
      assert.ok(css.includes('.swarm-stage-actor:hover .swarm-stage-actor-tag'), 'Actor tag must be hover-on-appear');
    } finally {
      if (prevDoc !== undefined) global.document = prevDoc;
      else delete global.document;
      sandbox.destroy();
    }
  });

  await runAsyncTest('OverlayApp WorldAiDirector defaults to ~1 random item per hour without immediate startup drop and syncs interval settings', () => {
    const overlay = new OverlayApp();
    try {
      const director = overlay.worldAiDirector;
      assert.strictEqual(director.baseSpawnIntervalMs, 3600000);
      assert.strictEqual(director.maxConcurrentItems, 1);
      assert.strictEqual(director.deferInitialSpawn, true);
      assert.strictEqual(director.spawnJitterRatio, 0.25);

      let spawnCount = 0;
      const comps = [{ id: 'ghostshell_shimeji', shell: { id: 'ghostshell_shimeji' } }];

      // Initial startup tick defers instead of spawning immediately at t=0
      const initTick = director.tick({
        nowMs: 5000,
        companions: comps,
        activeItems: [],
        autoSpawnEnabled: true,
        onSpawnItem: () => { spawnCount++; },
        rng: () => 0.5
      });
      assert.strictEqual(initTick.spawnedDecision.shouldSpawn, false);
      assert.strictEqual(initTick.spawnedDecision.reason, 'INTERVAL_COOLDOWN');
      assert.strictEqual(director.nextItemSpawnAtMs, 5000 + 3600000);
      assert.strictEqual(spawnCount, 0);

      // Jitter range check: rng=0 -> 45m (2700000ms), rng=1 -> 75m (4500000ms)
      assert.strictEqual(director._sampleNextSpawnDelayMs(() => 0), 2700000);
      assert.strictEqual(director._sampleNextSpawnDelayMs(() => 1), 4500000);

      // Still before target time -> no spawn
      const earlyTick = director.tick({
        nowMs: 5000 + 3599000,
        companions: comps,
        activeItems: [],
        autoSpawnEnabled: true,
        onSpawnItem: () => { spawnCount++; },
        rng: () => 0.5
      });
      assert.strictEqual(earlyTick.spawnedDecision.shouldSpawn, false);
      assert.strictEqual(spawnCount, 0);

      // At target time -> spawns 1 random item and schedules next drop in [45m, 75m]
      const dueNow = 5000 + 3600000;
      const dueTick = director.tick({
        nowMs: dueNow,
        companions: comps,
        activeItems: [],
        autoSpawnEnabled: true,
        onSpawnItem: () => { spawnCount++; },
        rng: () => 0.25
      });
      assert.strictEqual(dueTick.spawnedDecision.shouldSpawn, true);
      assert.ok(['coin', 'meat', 'food'].includes(dueTick.spawnedDecision.itemType));
      assert.strictEqual(spawnCount, 1);
      assert.ok(director.nextItemSpawnAtMs >= dueNow + 2700000 && director.nextItemSpawnAtMs <= dueNow + 4500000);

      // Live dashboard settings update updates director cadence & resets schedule cleanly
      overlay.handleDashboardMessage({
        type: 'settings-updated',
        settings: { item_spawn_interval_sec: 1800 }
      });
      assert.strictEqual(director.baseSpawnIntervalMs, 1800000);
      assert.strictEqual(director.nextItemSpawnAtMs, 0);
    } finally {
      overlay.companionManager.destroy();
      if (overlay.heartbeatClock) overlay.heartbeatClock.destroy();
      if (overlay.sensoryRegistry) overlay.sensoryRegistry.destroy();
    }
  });

  await runAsyncTest('First-deploy intro opens speech bubble for first shell only and cleans up timers on destroy', async () => {
    const app = new OverlayApp();
    app.chatDisplayMode = 'show chat notification bubble';
    const dispatches = [];
    const origDispatch = app.dispatchDialogue.bind(app);
    app.dispatchDialogue = (text, stream, options, shellId) => {
      dispatches.push({ text, options, shellId });
      return origDispatch(text, stream, options, shellId);
    };

    try {
      const c1 = app.companionManager.deployCompanion('shadow_mystic_shimeji', { x: 300, y: 700, dropFromTop: false });
      assert.ok(c1);
      assert.strictEqual(app.companionManager._hasDeliveredFirstDeployIntro, true);
      assert.ok(app.companionManager._greetingTimers.size >= 1, 'First-deploy greeting timer must be tracked');

      // Wait for non-drop greeting timer (500ms)
      await new Promise((r) => setTimeout(r, 560));
      assert.strictEqual(dispatches.length, 1);
      assert.strictEqual(dispatches[0].options.forceOpenBubble, true, 'First-deploy intro must force-open speech bubble');
      assert.strictEqual(dispatches[0].options.isFirstDeployIntro, true);
      assert.ok(dispatches[0].text.includes('Shadow Mystic'), `Intro should introduce shell name, got: ${dispatches[0].text}`);
      assert.strictEqual(app.speechBubble.isVisible, true, 'Speech bubble must visibly open for first-deploy intro');

      // Close bubble and deploy a second shell in the swarm -> uses normal notification bubble (no forceOpenBubble)
      app.speechBubble.isVisible = false;
      const c2 = app.companionManager.deployCompanion('luffy_shimeji', { x: 500, y: 700, dropFromTop: false });
      assert.ok(c2);
      await new Promise((r) => setTimeout(r, 560));
      assert.strictEqual(dispatches.length, 2);
      assert.strictEqual(dispatches[1].options.forceOpenBubble, false, 'Subsequent swarm deploy must not force-open bubble');
      assert.strictEqual(dispatches[1].options.isFirstDeployIntro, false);
      assert.strictEqual(app.speechBubble.isVisible, false, 'Second deploy respects notification-bubble mode');

      app.companionManager.destroy();
      assert.strictEqual(app.companionManager._greetingTimers.size, 0, 'destroy() must clear all pending greeting timers');
    } finally {
      app.companionManager.destroy();
      if (app.heartbeatClock) app.heartbeatClock.destroy();
      if (app.sensoryRegistry) app.sensoryRegistry.destroy();
    }
  });

  await runAsyncTest('SensoryModalityRegistry unwraps IPC image objects and OverlayApp.handleUserWhisper attaches captured screenshotBase64', async () => {
    const reg = new SensoryModalityRegistry({
      captureScreenFn: async () => ({
        success: true,
        data: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=='
      })
    });
    const percept = await reg.capture('screenshot', { userInitiated: true });
    assert.strictEqual(typeof percept.dataUrl, 'string');
    assert.ok(percept.dataUrl.startsWith('data:image/jpeg;base64,'), 'Must unwrap captureScreenThumbnail { success, data } into percept.dataUrl');

    const blockedReg = new SensoryModalityRegistry({
      captureScreenFn: async () => ({
        success: false,
        errorCode: 'MACOS_SCREEN_PERMISSION_REQUIRED',
        error: 'Screen Recording permission required'
      })
    });
    await assert.rejects(
      () => blockedReg.capture('screenshot', { userInitiated: true }),
      (err) => err instanceof SensoryModalityError && err.code === 'MACOS_SCREEN_PERMISSION_REQUIRED'
    );
    reg.destroy();
    blockedReg.destroy();

    const hadWindow = Object.prototype.hasOwnProperty.call(global, 'window');
    const prevWin = global.window;
    let capturedMultimodalPayload = null;
    global.window = Object.assign({}, prevWin || {}, {
      innerWidth: 1920,
      innerHeight: 1080,
      ghostShellApi: Object.assign({}, (prevWin && prevWin.ghostShellApi) || {}, {
        captureScreenThumbnail: async () => ({
          success: true,
          data: 'data:image/jpeg;base64,OVERLAY_VISION_FRAME_OK',
          windows: [{ title: 'Antigravity', isForeground: true }],
          activeWindow: { title: 'Antigravity', isForeground: true }
        }),
        sendMultimodalChatMessage: async (payload) => {
          capturedMultimodalPayload = payload;
          return { success: true, text: 'I can see Antigravity open on your screen.' };
        }
      })
    });

    const overlay = new OverlayApp();
    try {
      overlay.companionManager.deployCompanion('ghostshell_shimeji', { x: 400, y: 700, dropFromTop: false, skipGreeting: true });
      await overlay.handleUserWhisper('What is on my screen?', true);
      assert.ok(capturedMultimodalPayload !== null, 'handleUserWhisper must invoke sendMultimodalChatMessage');
      assert.strictEqual(
        capturedMultimodalPayload.screenshotBase64,
        'data:image/jpeg;base64,OVERLAY_VISION_FRAME_OK',
        'handleUserWhisper must pass unwrapped screenshotBase64 string to sendMultimodalChatMessage'
      );
      assert.ok(overlay.speechBubble.isVisible, 'Whisper response must appear in speech bubble');
      assert.ok(overlay.speechBubble.text.includes('Antigravity'));
    } finally {
      overlay.companionManager.destroy();
      if (overlay.heartbeatClock) overlay.heartbeatClock.destroy();
      if (overlay.sensoryRegistry) overlay.sensoryRegistry.destroy();
      if (hadWindow) {
        global.window = prevWin;
      } else {
        delete global.window;
      }
    }
  });

  console.log('\n=======================================================================');
  console.log(`   GHOSTSHELL 1.0 ENGINE SUITE: ${passed}/${total} TESTS PASSED [100% OK]`);
  console.log('=======================================================================\n');
  process.exit(0);
})();
