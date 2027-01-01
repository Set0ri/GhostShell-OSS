'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {ShimejiPhysicsEngine: Body} = require('../renderer/js/physics/shimeji_engine');
const Pair = require('../renderer/js/pair_play');

function scene(...names) {
  const manager = {companions:new Map(), overlayApp: {physicalDirector:{settings:{social_encounters:'off'}}}};
  const actors = names.map((id,i)=>{
    const shell = {id, assetDir:id};
    const physics = new Body({shell, x:180+i*120});
    physics.y = physics.floorY;
    const c = {shell,id,physics};
    manager.companions.set(id,c);
    return c;
  });
  return {manager,actors};
}

test('manual replay of a paired pose survives the previous session', () => {
  const {manager,actors:[a,b]} = scene('orbi_navy','orbi_pink');
  assert.ok(Pair.start(manager,a,b,'duo_pizza'));
  const key=a.physics.currentActionName;
  a.physics.triggerAction('clip_'+key);
  const hold=a.physics.customActionHoldRemainingMs;
  Pair.tick(manager,1);
  assert.ok(!a._pairSession && !b._pairSession);
  assert.equal(a.physics.currentActionName,key);
  assert.equal(a.physics.customActionHoldRemainingMs,hold);
});

test('manual games can switch in mid-vault without a late landing or timer', () => {
  const {MultiCompanionManager} = require('../renderer/js/overlay_app');
  const {manager,actors:[a,b]} = scene('ghostshell','cyra');
  const m = new MultiCompanionManager(manager.overlayApp);
  m.companions = manager.companions;
  const timers = [];
  m._trackGroupTimer = callback => { timers.push(callback); };
  assert.equal(m.triggerGroupBehavior('leapfrog', a)?.length,2);
  const previous = timers.slice();
  for (const c of [a,b]) c.physics.tick(1/24);
  assert.equal(m.triggerGroupBehavior('stack', a)?.length,2);
  const stack = a.physics.groupPlay;
  assert.equal(stack.kind,'stack');
  previous.forEach(fn => fn());
  assert.equal(b.physics.groupPlay,stack);
  stack.cancel();
  assert.equal(m.playSessions.size,0);
});

test('Social Off covers collision and delayed swarm reactions with the director disabled', t => {
  const {Encounters} = require('../renderer/js/encounters');
  const {TrueAiEngine} = require('../renderer/js/ai/true_ai_engine');
  const {manager,actors:[a,b]} = scene('ghostshell','cyra');
  const app = manager.overlayApp;
  app.companionManager = manager;
  app.physicalDirector.enabled = false;
  const settings = app.physicalDirector.settings;
  const encounters = new Encounters(manager);
  encounters.tick(.1);
  assert.equal(encounters.nextScan,0);
  settings.social_encounters='natural';
  encounters.tick(.1);
  assert.ok(encounters.nextScan > 0);
  const ai = new TrueAiEngine(app);
  ai.swarmCoordinationEnabled = true;
  let pending;
  t.mock.method(global,'setTimeout', fn => { pending=fn; });
  const action = {swarm_reactions:['Sit']};
  ai._distributeSwarmActions(a,action);
  assert.ok(pending);
  settings.social_encounters='off';
  pending();
  assert.equal(b.physics.state,'idle');
  settings.social_encounters='natural';
  ai._distributeSwarmActions(a,action);
  b.physics.triggerAction('Stand');
  pending();
  assert.equal(b.physics.state,'idle');
  ai._distributeSwarmActions(a,action);
  pending();
  assert.equal(b.physics.state,'sit');
});

test('the desktop mix varies games without increasing major encounters', () => {
  const {group} = require('../target/kinematics');
  const actors = [120,185].map(x=>({x,width:60,y:660,left:0,right:1320,
    roles:['walk','run','jump','wave','sit','cheer']}));
  const counts = {stack:0,leapfrog:0,race:0};
  for (let i=0; i<1000; ++i) {
    const draws = [.1,.2,(i%10)/10,.5,(Math.floor(i/10)%10)/10,Math.floor(i/100)/10];
    const input = {kind:'social',major:true,races:true,actors,draws};
    const plan = group(input);
    if (!plan.major) continue;
    counts[plan.mode]++;
    assert.notEqual(group({...input,lastMajor:plan.mode}).mode,plan.mode);
  }
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),400);
  assert.ok(Object.values(counts).every(n=>n>0));
});
