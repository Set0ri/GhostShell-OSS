'use strict';
const assert = require('node:assert/strict');
const { ShimejiPhysicsEngine: Engine } = require('../renderer/js/physics/shimeji_engine');
const { Director, repertoire } = require('../renderer/js/physics/physical_behavior');
const { packForm, resolvePackClip } = require('../renderer/js/data');
const { TrueAiEngine } = require('../renderer/js/ai/true_ai_engine');
const { WindowPlay } = require('../window_play');
const policy = require('../../../shared/behavior/policy.json');
const fixtures = require('../../../shared/behavior/fixtures.json');
const catalog = require('../renderer/js/shell_inventory');
const clipMap = (names) => Object.fromEntries(names.map((n) => [n, n + '.gif']));
const shellFor = (names) => ({ id: 'fixture', assetDir: 'fixture', capabilities: { clips: clipMap(names) } });
const testShell = shellFor([
  'idle',
  'walk',
  'run',
  'sit',
  'jump',
  'climb',
  'cheer',
  'wave',
  'fall',
  'peek',
  'push_window'
]);
const { CompanionRuntime } = require('../companion_runtime.cjs');
const runtime = new CompanionRuntime(process.env.GHOSTSHELL_TEST_HOST);
const planner = params => runtime.plan(params);

async function simulation() {
  const info = await runtime.info();
  assert.equal(info.runtime, 'rust');
  assert.equal(info.protocol, 1);
  assert.deepEqual(info.families, policy.families);
  for (const row of fixtures) {
    const choice = await planner({
      version: 1, profile: row.profile, now: 0, clips: row.clips,
      memory: { ready: row.cooldown ? { [row.cooldown]: 1 } : {} },
      surfaces: !!row.surfaces, peers: !!row.peers, draws: [row.draw, 0, 0, 0], trace: true
    });
    assert.equal(choice.family, row.expect);
    assert.ok(choice.sequence.every(role => row.clips.includes(role)));
    assert.equal(choice.trace.length, policy.families.length);
  }
  for (const shell of Object.keys(catalog.shells)) {
    const rep = repertoire(shell);
    const choice = await planner({ version: 1, profile: 'balanced', now: 0,
      clips: [...rep.roles.keys()], draws: [.55, .4, .1, .95] });
    assert.ok(choice?.sequence.length && choice.sequence.every(rep.has), shell);
  }

  // A stale native decision cannot override manual control, even on the same form.
  {
    const { body, c, p } = setup(1, () => 0.9);
    body.decide(c);
    const actor = body.actors.get(c);
    const pending = actor.pending;
    assert.ok(pending);
    p.triggerAction('clip_wave');
    await pending;
    assert.equal(p.currentActionName, 'wave');
    assert.deepEqual(actor.recent, []);
  }
  await assert.rejects(planner({ version: 2 }), /Invalid runtime.plan/);
  runtime.close();
  assert.equal((await runtime.info()).runtime, 'rust');
}
const aliased = shellFor(['idle', 'walk', 'dragged', 'peek', 'sit']);
Object.assign(aliased.capabilities.clips, { jump: 'walk.gif', stroll: 'walk.gif', sleep: 'sit.gif' });
const simple = repertoire(aliased);
assert.deepEqual([...simple.roles.keys()], ['idle', 'walk', 'sit']);
assert.deepEqual(simple.roles.get('walk'), ['walk']);
aliased.capabilities.motion = { forms: { baby: { 'idle.gif': 'baby/idle.gif' } } };
packForm(aliased, 'baby');
assert.deepEqual([...repertoire(aliased).roles.keys()], ['idle']);
packForm(aliased, 'adolescent');

function setup(count = 1, rng = () => 0.5, shell = testShell) {
  const companions = new Map();
  for (let i = 1; i <= count; i++) {
    const physics = new Engine({
      shell,
      windowWidth: 1700,
      windowHeight: 950,
      x: 420 + i * 100,
      paceFactor: 1
    });
    physics.behaviorCountdown = 60000;
    companions.set(i, { id: i, physics, shell });
  }
  const manager = {
    companions,
    proximityInteractionsEnabled: true,
    getActiveCompanion: () => companions.get(1)
  };
  const app = {
    companionManager: manager,
    autoWindowVisits: true,
    windowSensingEnabled: true,
    _followWindow() {}
  };
  const body = (app.physicalDirector = new Director(app, policy, rng, planner));
  body.configure({ physical_behavior: 'balanced' });
  const advance = (seconds) => {
    for (let i = 0; i < Math.ceil(24 * seconds); i++) {
      body.tick(1 / 24);
      for (const c of companions.values()) c.physics.tick(1 / 24);
    }
  };
  return { body, app, companions, advance, c: companions.get(1), p: companions.get(1).physics };
}

async function checkSeat(shell, form) {
  // The first perch sequence jumps straight to the seat, even on a climbable window.
  const draws = [.99, .5, .9, 0];
  const { body, c, p, advance } = setup(1, () => draws.shift() ?? .99, shell);
  p.setDesktopWindows([
    { hwnd: 1, x: 20, y: 10, width: 480, height: 450, isForeground: true },
    { hwnd: 2, x: 700, y: 340, width: 670, height: 450 }
  ]);
  body.now = 20;
  body.decide(c);
  await body.actors.get(c).pending;
  assert.equal(body.snapshot(c).intent, 'perch', form);
  assert.equal(p.surfaceRoute.id, 2);
  assert.ok(p.surfaceRoute.automatic && p.surfaceRoute.goal.climb);
  const phases = new Set();
  for (let i = 0; i < 360 && p.surfaceRoute?.phase !== 'perch'; i++) {
    phases.add(p.surfaceRoute?.phase);
    advance(1 / 24);
  }
  assert.ok(phases.has('leap') && !phases.has('climb'));
  assert.equal(p.surfaceRoute?.phase, 'perch');
  const seat = resolvePackClip(shell, p.state, p);
  const prefix = form && form !== 'adolescent' ? form + '--' : '';
  assert.equal(seat, form ? prefix + 'ledge_sit.webp' : 'ledge_sit.gif');
}

async function interactions() {
  await checkSeat(shellFor(['idle', 'walk', 'jump', 'climb', 'ceiling', 'ledge_sit']));
  {
    const { body, c, p, advance } = setup(1, () => 0.25);
    const plan = (body.actors.get(c).plan = { id: 'explore', duration: 6, queue: ['walk', 'sit'] });
    body.play(c, plan);
    const x = p.x;
    advance(5);
    assert.equal(p.state, 'walk');
    assert.notEqual(x, p.x);
    advance(1.2);
    assert.equal(p.currentActionName, 'sit');
    assert.equal(body.snapshot(c).interrupted, undefined);
    p.triggerAction('clip_wave');
    assert.equal(body.snapshot(c).interrupted, 'manual action');
    assert.equal(p.currentActionName, 'wave');
    body.configure({ physical_behavior: 'still' });
    assert.equal(p.currentActionName, 'wave');
    advance(20);
    assert.equal(p.state, 'idle');
    body.configure({ physical_engine: false });
    assert.equal(p.physicalDecision, null);
  }

  {
    const { body, c, p, advance } = setup(1, () => 0.99);
    p.setDesktopWindows([{ hwnd: 72, x: 320, y: 245, width: 670, height: 450, isForeground: true }]);
    body.now = 20;
    body.decide(c);
    await body.actors.get(c).pending;
    assert.equal(body.snapshot(c).intent, 'perch');
    body.actors.get(c).plan.gesture = 'peek';
    for (let i = 0; i < 240 && !p.surfaceRoute?.gesture; i++) advance(1 / 24);
    assert.equal(p.surfaceRoute?.gesture, 'peek');
    assert.equal(resolvePackClip(c.shell, p.state, p), 'peek.gif');
    p.setDesktopWindows([]);
    advance(0.2);
    assert.equal(p.surfaceRoute, null);
    assert.equal(body.snapshot(c).intent, 'idle');
  }

  {
    const { body, c, p, app } = setup();
    body.now = 30;
    p.setDesktopWindows([{ hwnd: 1, x: 40, y: 100, width: 1200, height: 750, isForeground: true }]);
    body.panels = {
      id: 1,
      until: 31,
      items: [{ x: 230, y: 315, width: 520, height: 200, left: true, right: true }]
    };
    const available = () => body.routes(p, repertoire(c.shell)).some((r) => r.panel);
    assert.ok(available());
    body.keyActive = true;
    assert.ok(!available());
    body.keyActive = false;
    app.permissionGate = { privacyShieldPaused: true };
    assert.deepEqual(body.routes(p, repertoire(c.shell)), []);
    app.permissionGate.privacyShieldPaused = false;
    body.configure({ window_exploration: 'edges' });
    assert.ok(!available());
  }

  {
    const { body, c, companions } = setup(3);
    body.now = 25;
    const peers = body.peers(c);
    assert.equal(peers.length, 2);
    body.invite(c, peers);
    assert.ok([...companions.values()].every((x) => x.physics.behaviorReserved));
    peers[0].physics.triggerAction('clip_sit');
    assert.ok([...companions.values()].every((x) => !x.physics.behaviorReserved));
    assert.equal(body.parties.size, 0);
    body.configure({ social_encounters: 'off' });
    assert.equal(body.peers(c).length, 0);
  }

  {
    const { projectPage } = require('../component_surfaces');
    const front = { hwnd: 18, x: 100, y: 80, width: 900, height: 620, isForeground: true };
    const page = {
      frame: { ...front },
      zoom: 1.5,
      dx: 0,
      dy: 70,
      items: [
        { x: 30, y: 40, width: 250, height: 220, text: 'private' },
        { x: 860, y: 12, width: 120, height: 60 }
      ]
    };
    assert.deepEqual(projectPage(front, page), {
      id: 18,
      items: [{ x: 45, y: 130, width: 375, height: 330, left: true, right: true }]
    });
    assert.equal(projectPage({ ...front, isForeground: false }, page), null);
    assert.equal(projectPage({ ...front, width: 860 }, page), null);
  }

  {
    // The final perch variant includes a climb, so a window nudge has a grip point.
    const climber = shellFor([...Object.keys(testShell.capabilities.clips), 'pull_up', 'ledge_sit']);
    const { body, c, p, advance } = setup(1, () => 0.99, climber);
    const nudges = [];
    global.window = { ghostShellApi: { windowPlay: async (request) => nudges.push(request) } };
    p.setDesktopWindows([{ hwnd: 83, x: 320, y: 245, width: 670, height: 450, isForeground: false }]);
    body.configure({ allow_window_nudges: true });
    body.now = 20;
    body.decide(c);
    await body.actors.get(c).pending;
    body.actors.get(c).plan.gesture = 'push_window';
    for (let i = 0; i < 240 && !p.surfaceRoute?.gesture; i++) advance(1 / 24);
    assert.equal(p.surfaceRoute?.phase, 'climb');
    assert.equal(resolvePackClip(c.shell, p.state, p), 'push_window.gif');
    const { x, y } = p;
    advance(0.9);
    assert.deepEqual([p.x, p.y], [x, y]);
    assert.equal(nudges.length, 1);
    assert.equal(nudges[0].id, 83);
    advance(3);
    assert.equal(nudges.length, 1);
    delete global.window;
  }

  {
    // Simulate each bundled shell and every optional form present in this checkout.
    const fs = require('node:fs');
    const path = require('node:path');
    const packs = require('../pack_clips');
    let seed = 72313;
    function random() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    let tested = 0;
    for (const scope of ['assets/characters', 'packs/local_imported', 'packs/installed']) {
      const bundled = scope === 'assets/characters';
      const root = path.join(__dirname, '../../..', scope);
      if (!fs.existsSync(root)) continue;
      for (const assetDir of fs.readdirSync(root)) {
        const dir = path.join(root, assetDir);
        if (!fs.statSync(dir).isDirectory()) continue;
        const manifest = packs.readPackManifest(dir);
        // Offline editions with HD upgrades keep their actions in the pack manifest.
        const clips = bundled && catalog.shells[assetDir]
          ? catalog.shells[assetDir].files
          : packs.readPackClips(dir, manifest);
        if (bundled) assert.ok(clips?.idle, 'Missing bundled idle for ' + assetDir);
        if (!clips) continue;
        const motion = bundled ? null : packs.readPackMotion(dir, manifest, clips);
        const shell = { id: assetDir + '_shimeji', assetDir, capabilities: { clips, motion } };
        for (const form of new Set(['adolescent', ...Object.keys(motion?.forms || {})])) {
          packForm(shell, form);
          if (assetDir === 'nightlight_pastoral_hd' && motion?.forms) await checkSeat(shell, form);
          const physics = new Engine({ shell, assetDir, paceFactor: 1, characterId: shell.id });
          const actor = { id: shell.id, shell, physics };
          const director = new Director(
            {
              companionManager: { companions: new Map([[actor.id, actor]]) },
              autoWindowVisits: true,
              windowSensingEnabled: true,
              _followWindow() {}
            },
            policy,
            random, planner
          );
          director.configure({ physical_behavior: 'active' });
          physics.setDesktopWindows([
            { hwnd: 45, x: 200, y: 120, width: 830, height: 600, isForeground: false }
          ]);
          physics.behaviorCountdown = 0;
          for (let tick = 0; tick < 24 * 180; tick++) {
            director.tick(1 / 24);
            physics.tick(1 / 24);
            if (director.actors.get(actor)?.pending) await director.actors.get(actor).pending;
            assert.ok(Number.isFinite(physics.x + physics.y));
            if (tick % 12 === 0) {
              const file = resolvePackClip(shell, physics.state, physics);
              assert.ok(file && fs.existsSync(path.join(dir, file)), [assetDir, form, file].join(' '));
            }
          }
          if (bundled) assert.ok(director.actors.get(actor).recent.length, 'No Rust decision for ' + assetDir);
          tested++;
        }
        packForm(shell, 'adolescent');
      }
    }
    assert.ok(tested >= 13);
    console.log('Simulated ' + tested + ' available forms');
  }
}

async function windows() {
  let now = 0,
    allowed = true,
    unchanged = true,
    moves = 0,
    notices = 0;
  const win = { hwnd: 8, isForeground: false };
  const host = new WindowPlay(
    async (action, rec) => {
      if (action === 'list') return [{ id: 8, app: 'editor', name: 'Editor' }];
      if (action === 'move') {
        moves++;
        assert.equal(rec.dx, 12);
        return { ...rec, ok: true };
      }
      return { ok: unchanged };
    },
    () => now
  );
  const ctx = {
    allowed: () => allowed,
    windows: () => [win],
    sensitive: () => false,
    confirm: async () => true,
    notify: () => notices++
  };
  const run = async (action) => (await host.run(action, { id: 8, sign: 1, approve: true }, ctx)).ok;
  assert.ok(!(await run('nudge')));
  assert.ok(await run('approve'));
  win.isForeground = true;
  host.observe([win]);
  assert.ok(!(await run('nudge')));
  win.isForeground = false;
  assert.ok(!(await run('nudge')));
  now += 91000;
  host.observe([win]);
  assert.ok(await run('nudge'));
  assert.ok(!(await run('nudge')));
  assert.equal(moves, 1);
  assert.equal(notices, 1);
  unchanged = false;
  assert.ok(!(await run('undo')));
  allowed = false;
  host.reset();
  unchanged = true;
  assert.ok(await run('restore'));
  allowed = true;
  now += 610000;
  assert.ok(!(await run('nudge')));
}

async function vision() {
  const { app, body, c } = setup();
  let captures = 0,
    speech = 0;
  const decision = {
    intent: 'quiet',
    confidence: 0.92,
    activity_class: 'reading',
    speech: 'A useful hint',
    companion_action: 'jump'
  };
  const queryTrueAi = async () => ({ success: true, decision });
  global.window = { ghostShellApi: { perceptionSession() {}, queryTrueAi } };
  app.sensoryRegistry = {
    capture: async () => {
      captures++;
      return { dataUrl: 'data:image/jpeg;base64,Zm9v' };
    }
  };
  app.dispatchDialogue = () => speech++;
  const engine = new TrueAiEngine(app, { isAdaptiveCadence: false });
  engine.isRunning = true;
  engine._isFrameStatic = () => false;
  engine._distributeSwarmActions = () => assert.fail('untrusted action reached the executor');
  await engine.executeOodaCycle();
  assert.equal(captures, 0);
  app._liveSession = {};
  await engine.executeOodaCycle();
  assert.equal(body.actors.get(c).hint.id, 'rest');
  assert.equal(speech, 0);
  body.configure({ visual_comments: 'proactive' });
  app._liveSession.nextFrame = 0;
  await engine.executeOodaCycle();
  assert.equal(speech, 1);
  await engine.executeOodaCycle();
  assert.equal(captures, 2);
  app._liveSession = {};
  window.ghostShellApi.queryTrueAi = async () => {
    app._liveSession = null;
    return queryTrueAi();
  };
  await engine.executeOodaCycle();
  assert.equal(speech, 1);
  delete global.window;
}
simulation()
  .then(interactions)
  .then(windows)
  .then(vision)
  .then(() => console.log('Body policy, movement, consent and undo passed'))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => runtime.close());
