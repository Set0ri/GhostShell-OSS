'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MultiCompanionManager } = require('../renderer/js/overlay_app');
const { ShimejiPhysicsEngine } = require('../renderer/js/physics/shimeji_engine');
const { Director, repertoire } = require('../renderer/js/physics/physical_behavior');
const { shells } = require('../renderer/js/shell_inventory');
const { group } = require('../target/kinematics');
const policy = require('../../../shared/behavior/policy.json');

function setup(t, count = 2) {
  t.mock.method(Math, 'random', () => 0.25);
  const timers = [], lines = [];
  const app = { dispatchDialogue: line => lines.push(line) };
  const manager = app.companionManager = new MultiCompanionManager(app);
  manager._trackGroupTimer = callback => timers.push(callback);
  const members = ['masked_tactician', 'ghostshell', 'emerald_empress'].slice(0, count).map((id, i) => {
    const shell = { id, name: id, assetDir: id, capabilities: { clips: shells[id].files } };
    const physics = new ShimejiPhysicsEngine({ shell, windowWidth: 1700, windowHeight: 950, x: 500 + i * 45 });
    physics.y = physics.floorY;
    const c = { id, shell, physics, mascotEl: { style: { zIndex: String(10 + i) } } };
    manager.companions.set(id, c);
    return c;
  });
  const director = app.physicalDirector = new Director(app, policy, () => 0.1);
  director.configure({ physical_behavior: 'balanced' });
  director.now = 30;
  const race = () => manager.triggerGroupBehavior('group_race', members[0]);
  return { members, manager, director, race, timers, lines };
}

for (const busy of ['perched', 'typing', 'pinned']) {
  test('a manual race leaves a ' + busy + ' peer alone', t => {
    const { members: [anchor, peer], manager, race } = setup(t);
    const p = peer.physics;
    if (busy === 'perched') {
      p.surfaceRoute = { phase: 'perch', id: 4, goal: { hang: false } };
      p.y = p.floorY - 200;
      p.setState('ledge_dangle');
    } else if (busy === 'typing') assert.ok(manager.typing.start(peer));
    else p.isPinned = true;
    const before = [p.state, p.y, p.surfaceRoute, peer._typing];
    assert.ok(!race());
    assert.equal(anchor.physics.state, 'idle');
    assert.deepEqual([p.state, p.y, p.surfaceRoute, peer._typing], before);
  });
}

test('boarding an air ride releases the race and protects the rider from late cues', t => {
  const {members: [lead, rider], timers, race} = setup(t);
  assert.equal(race()?.length, 2);
  const p = rider.physics;
  const generation = p.actionGeneration;
  assert.ok(p.rideCommand('ride_stand'));
  const ride = p.airRide;
  assert.ok(ride && p.actionGeneration > generation);
  assert.ok(!lead.physics.behaviorReserved && !p.behaviorReserved);
  assert.ok(!race());
  timers.forEach(fn => fn());
  assert.equal(p.airRide, ride);
  assert.equal(ride.phase, 'board');
  assert.ok(!p.groupPlay && !lead.physics.groupPlay);
});

test('two free peers cannot replace a pinned race anchor', t => {
  const { members, race } = setup(t, 3);
  members[0].physics.isPinned = true;
  assert.ok(!race());
  assert.ok(members.every(c => c.physics.state === 'idle'));
});

test('with social encounters off a manual race can start once the second shell is free', t => {
  const { members, director, race } = setup(t);
  director.configure({ social_encounters: 'off' });
  members[1].physics.isPinned = true;
  assert.ok(!race());
  members[1].physics.isPinned = false;
  assert.equal(race()?.length, 2);
  assert.ok(members.every(c => c.physics.state === 'run' && c.physics._raceSpeedOverride > 0));
});

for (const kind of ['race', 'stack']) {
  test('dragging one shell releases the whole ' + kind, t => {
    const { members, manager } = setup(t);
    const layers = () => members.map(c => c.mascotEl.style.zIndex);
    const original = layers();
    const p = members[0].physics;
    assert.equal(manager.triggerGroupBehavior('group_' + kind, members[0])?.length, 2);
    if (kind === 'stack') assert.notDeepEqual(layers(), original);
    p.startDrag(p.x, p.y);
    assert.ok(p.isDragging);
    assert.deepEqual(layers(), original);
    for (const { physics } of members) {
      assert.ok(!physics.groupPlay && !physics.behaviorReserved && !physics.stackCarrier);
      assert.equal(physics._raceSpeedOverride, 0);
    }
  });
}

test('a stale race finish cannot celebrate with the two remaining runners', t => {
  const { members, race, timers, lines } = setup(t, 3);
  assert.equal(race()?.length, 3);
  assert.ok(timers.length);
  const p = members[1].physics;
  p.startDrag(p.x, p.y);
  const snapshot = () => [lines.length, ...members.map(c => [c.physics.state, c.physics.currentActionName])];
  const before = snapshot();
  timers.forEach(finish => finish());
  assert.deepEqual(snapshot(), before);
});

test('an automatic duet can select the second closest peer with matching artwork', t => {
  const { members: [anchor, nearer, partner], director } = setup(t, 3);
  const peers = director.peers(anchor);
  assert.deepEqual(peers.map(c => c.id), [nearer.id, partner.id]);
  director.invite(anchor, peers);
  assert.ok(anchor._pairSession?.automatic);
  assert.equal(anchor._pairSession, partner._pairSession);
  assert.ok(anchor._pairSession.joint);
  assert.ok(!nearer._pairSession && !nearer.physics.behaviorReserved);
});

test('a declined social invitation consumes neither memory nor a plan', t => {
  const { members: [anchor], director } = setup(t);
  const actor = director.actors.get(anchor);
  const invite = t.mock.method(director, 'invite', () => false);
  director.commit(anchor, actor, repertoire(anchor.shell), {
    family: 'social', duration: 4, sequence: ['cheer'],
    memory: { ready: { social: 85 }, recent: ['social'] }
  }, false);
  assert.equal(invite.mock.callCount(), 1);
  assert.deepEqual(actor.ready, {});
  assert.deepEqual(actor.recent, []);
  assert.ok(!actor.plan);
});

test('two capable neighbors can draw more than one major encounter', t => {
  const { members, director } = setup(t);
  const actors = members.map(c => director.groupActor(c));
  const modes = new Set();
  for (let i = 0; i < 20; i++) {
    const plan = group({ kind: 'social', major: true, actors, tolerance: 8,
      draws: [0.9, 0, 0.1, i / 20, 0.8, 0.5] });
    if (plan?.major) modes.add(plan.mode);
  }
  assert.ok(modes.size >= 2, 'Major encounters drawn: ' + [...modes].join(', '));
});
