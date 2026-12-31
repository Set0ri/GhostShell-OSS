'use strict';

const assert = require('node:assert/strict');
const {ShimejiPhysicsEngine: Engine} = require('../renderer/js/physics/shimeji_engine');
const Ride = require('../renderer/js/physics/air_ride');
const {resolvePackClip} = require('../renderer/js/data');
const {OverlayContextMenu: Menu} = require('../renderer/js/components/overlay_context_menu');

function actor(assetDir = 'ino_apricot_silk', size = 120, windowWidth = 920) {
  const keys = ['idle', 'ledge_sit', 'kneel', 'jump_front', 'landing_front', 'walk'];
  const clips = Object.fromEntries(keys.map(key => [key, key + '.gif']));
  const motion = {poses:{}, cuts:{}, bridges:{},
    alternates: Object.fromEntries(keys.map(key => [clips[key], key + '.webp'])),
    durations: {'jump_front.gif':417, 'landing_front.gif':417, 'kneel.gif':1500}
  };
  const shell = {assetDir, id: assetDir + '_shimeji', name:'Ino · Apricot Silk', capabilities:{clips, motion}};
  const p = new Engine({shell, width:size, height:size, windowWidth, windowHeight:660,
    x:80, initialCountdown:60000});
  p.y = p.floorY;
  p.isExternallyDriven = true;
  p.isDeploymentDrop = false;
  return p;
}
const elapse = (p, sec, hz = 60) => {
  for (let i = 0; i < Math.round(sec * hz); i++) p.tick(1 / hz);
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
const clip = p => resolvePackClip(p.shell, p.state, p);
const menu = Object.assign(Object.create(Menu.prototype), {overlayApp:{}});
const items = p => menu.getActionList({physics:p, shell:p.shell})
  .filter(a => a.id.startsWith('ride_')).map(a => a.label);
const dispatch = (p, action) => menu.dispatchAction(action, {physics:p, shell:p.shell});

for (const slug of ['ino_apricot_silk', 'ino_yamanaka', 'ino_apricot_bloom']) {
  const p = actor(slug);
  assert.equal(p.rideProfile.art, 'flower-scroll');
  assert.equal(p.rideProfile.designs, undefined);
  assert.match(menu.getActionList({physics:p, shell:p.shell}).find(a => a.id === 'ride_stand').icon,
    /data-shell-icon="trayCarpet"/);
  assert.deepEqual(items(p), ['Ride Iris carpet', 'Ride seated']);
  assert.equal(dispatch(p, 'ride_stand'), true);
  assert.equal(clip(p), 'jump_front.webp');
  elapse(p, .5);
  assert.equal(clip(p), 'landing_front.webp');
  elapse(p, 1.4);
  assert.equal(clip(p), 'idle.webp');
  assert.deepEqual(items(p), ['Sit and dangle', 'Hover here', 'Land']);
  const flight = p.airRide;
  for (let i = 0; i < 480; i++) {
    p.tick(1/60);
    assert.ok(p.x >= p.leftWallX + .16*p.width - .001 && p.x <= p.rightWallX - .16*p.width + .001);
    near(p.y + p.height * flight.skin.standing, flight.deck);
  }
  assert.equal(flight.direction, -1);
  assert.ok(p.y < p.floorY - p.height);
  assert.equal(dispatch(p, 'ride_sit'), true);
  if (slug === 'ino_apricot_silk') assert.equal(clip(p), 'kneel.webp');
  elapse(p, .9);
  assert.equal(clip(p), 'ledge_sit.webp');
  near(p.y + p.height * flight.skin.seated, flight.deck);
  assert.ok(dispatch(p, 'ride_pause'));
  assert.deepEqual(items(p), ['Stand up', 'Resume flight', 'Land']);
  const x = p.x, y = p.y;
  elapse(p, 1);
  near(x, p.x);
  assert.ok(Math.abs(y-p.y) > 1 && Math.abs(y-p.y) < 5);
  p.startDrag(x + 46, p.y + 38);
  p.dragTo(246, 138);
  p.endDrag(246, 138);
  near(p.x, 200);
  near(p.y, 100);
  assert.equal(flight.hold, true);
  assert.equal(clip(p), 'ledge_sit.webp');
  const deck = flight.deck;
  assert.ok(dispatch(p, 'ride_stand'));
  near(flight.deck, deck);
  assert.equal(clip(p), 'idle.webp');
  assert.ok(dispatch(p, 'ride_pause'));
  elapse(p, 1);
  assert.ok(Math.abs(p.x - 200) > 10);
  assert.equal(p.triggerAction('walk', {autonomous:true}), false);
  assert.equal(p.airRide, flight);
  assert.ok(dispatch(p, 'ride_land'));
  assert.equal(dispatch(p, 'ride_land'), false);
  elapse(p, 2.8);
  near(p.y, p.floorY);
  assert.equal(p.airRide, null);
  assert.equal(p.state, 'idle');
  assert.equal(clip(p), 'idle.webp');
}

const one = actor(), two = actor('ino_yamanaka', 80);
assert.ok(dispatch(one, 'ride_sit'));
assert.ok(dispatch(two, 'ride_stand'));
elapse(one, 3, 24);
elapse(two, 3, 12);
assert.equal(clip(one), 'ledge_sit.webp');
assert.equal(clip(two), 'idle.webp');
one.triggerAction('walk');
assert.equal(one.airRide, null);
assert.ok(two.airRide);
two.isPinned = true;
two.tick(.02);
assert.equal(two.airRide, null);
assert.deepEqual(items(two), []);

const noSeat = actor();
delete noSeat.shell.capabilities.clips.ledge_sit;
assert.deepEqual(items(noSeat), ['Ride Iris carpet']);
assert.equal(dispatch(noSeat, 'ride_sit'), false);
assert.ok(dispatch(noSeat, 'ride_stand'));
assert.ok(dispatch(noSeat, 'ride_land'));
elapse(noSeat, 1.3);
assert.equal(noSeat.airRide, null);
noSeat.isSnoozed = true;
assert.equal(dispatch(noSeat, 'ride_stand'), false);

const unlisted = actor('another_shell');
assert.deepEqual(items(unlisted), []);
assert.equal(dispatch(unlisted, 'ride_stand'), false);
// The motion module also works with a different vehicle, size and clip set.
const board = {...one.rideProfile, width:.9, art:'board', clips:{stand:'idle'}};
assert.ok(Ride.command(unlisted, 'ride_stand', board));
elapse(unlisted, 3);
assert.equal(clip(unlisted), 'idle.webp');
assert.equal(unlisted.airRide.skin.art, 'board');

const small = actor('ino_apricot_silk', 160, 195);
assert.ok(dispatch(small, 'ride_sit'));
elapse(small, 3);
small.startDrag(small.x + 10, small.y + 20);
small.endDrag(-250, -500);
assert.ok(small.y >= small.ceilingY && small.x >= small.leftWallX);
assert.ok(dispatch(small, 'ride_stand'));
assert.ok(small.y >= small.ceilingY);
small.startDrag(small.x + 10, small.y + 20);
small.endDrag(1000, 1000);
assert.ok(small.x <= small.rightWallX && small.airRide.deck + small.height * small.rideProfile.depth <= small.floorY + small.height + .001);
console.log('Air ride menu, boarding, flight, posture, drag, hover, landing and opt-in profiles passed.');

const {ActionDockWingComponent: Dock} = require('../renderer/js/components/action_dock');
const {OverlayApp} = require('../renderer/js/overlay_app');
const pilot = actor();
const active = {id:pilot.shell.id, physics:pilot, shell:pilot.shell};
let closed = 0;
const app = {
  companionManager:{getActiveCompanion:()=>active},
  contextMenu:menu, hideActionDock(){ closed++; }
};
const container = {innerHTML:'',querySelector(){return null;}};
const dock = new Dock({container, isVisible:true, getRideButton:()=>menu.getRideButton(active)});
dock.render();
assert.equal(container.innerHTML.match(/data-rail-act=/g).length,3);
assert.doesNotMatch(container.innerHTML,/dockBtnRide/);
dock.setExpandedMode('vision');
assert.doesNotMatch(container.innerHTML,/dockBtnRide/);
dock.setExpandedMode('controls');
assert.equal(container.innerHTML.match(/data-rail-act=/g).length,3);
const controls = () => [...container.innerHTML.matchAll(/data-ctrl-act="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(controls(), ['signature','pin','snooze','size','light','theme','treat','ride','dismiss']);
assert.doesNotMatch(container.innerHTML,/dockQuickCenter/);
assert.ok(items(pilot).includes('Ride Iris carpet'));
assert.ok(menu.getActionList(active).some(a => a.id === 'center'));
assert.match(container.innerHTML,/id="wingControlsMatrix"[\s\S]*id="dockBtnRide"[\s\S]*data-ctrl-act="ride"/);
assert.match(container.innerHTML,/aria-label="Ride Iris carpet"/);
assert.match(container.innerHTML,/data-shell-icon="trayCarpet"/);
assert.equal(menu.getRideButton({physics:unlisted}), null);
assert.equal(menu.getRideButton({...active,_scene:{}}), null);
assert.equal(menu.getRideButton({physics:two}), null);
// The per-edition size survives the removal of the old design picker.
const savedWindow = global.window;
try {
  const preferences = new Map([
    ['ghostshell.rideScale.ino_apricot_silk', '1.2'],
    ['ghostshell.rideDesign.ino_apricot_silk', 'iris-carpet']
  ]);
  global.window = {localStorage: {
    getItem:key => preferences.get(key), setItem:(key, value) => preferences.set(key, value)
  }};
  const saved = actor();
  const companion = {physics:saved, shell:saved.shell};
  menu._loadRideScale(companion);
  near(saved.rideScale, 1.2);
  assert.equal(companion.rideDesign, undefined);
  saved.setRideScale(.95);
  menu.saveRideScale(companion);
  assert.equal(preferences.get('ghostshell.rideScale.ino_apricot_silk'), '0.95');
} finally {
  if (savedWindow === undefined) delete global.window;
  else global.window = savedWindow;
}
const quickRide = () => OverlayApp.prototype.handleQuickAction.call(app,'ride');
quickRide();
elapse(pilot,3);
assert.equal(closed,1);
assert.equal(pilot.airRide.phase,'fly');
dock.render();
assert.match(container.innerHTML,/aria-label="Land"/);
assert.equal(controls()[7],'ride');
const originalX = pilot.x, originalY = pilot.y;
pilot.setRideScale(2);
near(pilot.rideScale,1.5);
near(pilot.x,originalX);
near(pilot.y,originalY);
near(pilot.width,120);
near(pilot.height,120);
pilot.tick(1/60);
assert.ok(pilot.x >= originalX && pilot.x-originalX <= 3);
assert.ok(dispatch(pilot,'ride_pause'));
assert.ok(dispatch(pilot,'ride_sit'));
elapse(pilot,1);
const parked = pilot.x;
pilot.setRideScale(.1);
near(pilot.rideScale,.5);
pilot.setRideScale(NaN);
near(pilot.rideScale,.5);
elapse(pilot,.8);
near(pilot.x,parked);
near(pilot.airRide.deck,pilot.y+pilot.height*pilot.rideProfile.seated);
assert.equal(clip(pilot),'ledge_sit.webp');
pilot.startDrag(pilot.x+60,pilot.y+60);
pilot.endDrag(0,999);
pilot.setRideScale(1.5);
near(pilot.x,pilot.leftWallX+pilot.width*(1.5*pilot.rideProfile.width-1)/2);
near(one.rideScale,1);
quickRide();
elapse(pilot,2);
assert.equal(closed,2);
assert.equal(pilot.airRide,null);
for (const [state, hint] of [['isPinned', 'Unpin to ride'], ['isSnoozed', 'Wake to ride']]) {
  pilot[state] = dock[state] = true;
  dock.render();
  assert.equal(controls()[7], 'ride');
  assert.doesNotMatch(container.innerHTML, /dockQuickCenter/);
  assert.ok(container.innerHTML.includes('aria-label="' + hint + '"'));
  assert.match(container.innerHTML, /id="dockBtnRide"[^>]*aria-disabled="true"/);
  quickRide();
  assert.equal(pilot.airRide, null);
  pilot[state] = dock[state] = false;
  dock.render();
  assert.match(container.innerHTML, /id="dockBtnRide"[^>]*aria-disabled="false"/);
}
console.log('Nested ride control and independent ride scaling passed.');

const {CompanionInstance} = require('../renderer/js/overlay_app');
const {CompanionLightRig} = require('../renderer/js/lighting/companion_lighting');
for (const assetDir of ['ino_apricot_silk','ino_apricot_bloom','ino_yamanaka']) {
  const rig = new CompanionLightRig({assetDir});
  assert.ok(rig.profile?.motes > 0);
  rig.setEnabled(false);
  assert.equal(rig.enabled,false);
  rig.setEnabled(true);
  assert.equal(rig.enabled,true);
}

// An end drag resizes in screen coordinates even when the sprite is displayed at half scale.
const rider = actor();
const actorView = Object.assign(Object.create(CompanionInstance.prototype), {
  physics:rider, mascotEl:{getBoundingClientRect:()=>({width:60})},
  _clearHoverTimers(){}, hideHoverCard(){},
});
assert.ok(rider.rideCommand('ride_stand'));
elapse(rider,4);
const priorDocument = global.document;
try {
  global.document = {createElement:()=>({
    classList:{add(){},remove(){}}, setAttribute(){}, setPointerCapture(){},
    addEventListener(type,callback){ this[type]=callback; }
  })};
  const grip = actorView._createRideHandle(1);
  const e = {button:0, isPrimary:true, pointerId:1, clientX:250, preventDefault(){},stopPropagation(){}};
  const start = rider.x;
  grip.pointerdown(e);
  grip.pointermove({...e,clientX:260});
  elapse(rider,.5);
  near(rider.rideScale,1.25);
  near(rider.x,start);
  grip.pointercancel({...e,type:'pointercancel'});
  near(rider.rideScale,1);
  const left = actorView._createRideHandle(-1);
  left.pointerdown(e);
  left.pointermove({...e,clientX:230});
  left.pointerup({...e,type:'pointerup'});
  near(rider.rideScale,1.5);
  assert.equal(rider.airRide.resizing,false);
  assert.equal(rider.isDragging,false);
  left.keydown({...e,key:'ArrowLeft'});
  near(rider.rideScale,1.45);
} finally {
  if (priorDocument === undefined) delete global.document;
  else global.document = priorDocument;
}
console.log('Ino lighting, resize grips, keyboard and cancelled drags passed.');
