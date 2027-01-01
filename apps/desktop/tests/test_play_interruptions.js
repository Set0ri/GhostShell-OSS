'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const Play = require('../renderer/js/companion_play');
const {MultiCompanionManager,CompanionInstance,OverlayContextMenu} = require('../renderer/js/overlay_app');
const {ShimejiPhysicsEngine} = require('../renderer/js/physics/shimeji_engine');
const {Director} = require('../renderer/js/physics/physical_behavior');
const {TrueAiEngine} = require('../renderer/js/ai/true_ai_engine');
const policy = require('../../../shared/behavior/policy.json');

function scene(peer='cyra') {
  const app = {};
  const m = app.companionManager = new MultiCompanionManager(app);
  m._trackGroupTimer = () => 1;
  const [a,b] = ['ghostshell',peer].map((id,i)=>{
    const shell={id,assetDir:id,name:id};
    const physics=new ShimejiPhysicsEngine({shell,x:440+60*i,windowWidth:1500,windowHeight:950});
    physics.y=physics.floorY;
    const c={shell,physics,id,mascotEl:{style:{}}};
    m.companions.set(id,c);
    return c;
  });
  const director=app.physicalDirector=new Director(app,policy,()=>.18);
  director.configure({physical_behavior:'balanced',social_encounters:'natural'});
  director.now=100;
  return {a,b,m,app,director};
}

test('typing from Actions interrupts a race and survives late cleanup',()=>{
  const {a,b,m,app}=scene();
  assert.ok(m.triggerGroupBehavior('group_race',a));
  const turn=a.physics.groupPlay;
  const menu=new OverlayContextMenu(app);
  menu.currentCompanion=a;
  menu._activate('typing');
  assert.ok(a._typing);
  assert.ok(!b.physics.groupPlay && !a.physics.groupPlay);
  turn.cancel('finished');
  assert.ok(a._typing && m.typing.work.get(a).manual);
  m.typing.stop(a);
});

test('interruptions spend the admission cooldown but never teach a game or partner',()=>{
  for(const finish of [false,true]){
    const {a,b,director}=scene('orbi_pink');
    assert.ok(director.invite(a,[b]));
    const actor=director.actors.get(a);
    const party=actor.party;
    assert.ok(party.session);
    assert.ok(actor.ready.social>director.now);
    assert.deepEqual(actor.recent,[]);
    if(finish)director.release(party,'finished');
    else a.physics.triggerAction('Stand');
    assert.equal(actor.lastMajor,finish ? party.mode : undefined);
    assert.equal(actor.lastPartner,finish ? b.id : undefined);
    assert.deepEqual(actor.recent,finish ? [party.mode] : []);
  }
});

test('a delayed reply checks both owners, even if a pin is released before it fires',t=>{
  let later;
  t.mock.method(global,'setTimeout',fn=>{later=fn;return 1;});
  for(const change of ['none','pin','pin-unpin','replace actor body','replace partner edition','snooze']){
    const {a,b,app,director}=scene();
    director.configure({physical_engine:false});
    const ai=new TrueAiEngine(app);
    ai.swarmCoordinationEnabled=true;
    later=null;
    ai._distributeSwarmActions(a,{swarm_reactions:['Sit']});
    assert.ok(later);
    if(change.startsWith('pin')) CompanionInstance.prototype.setPinned.call(a,true);
    if(change==='pin-unpin') CompanionInstance.prototype.setPinned.call(a,false);
    if(change==='replace actor body') a.physics={...a.physics};
    if(change==='replace partner edition') b.shell={...b.shell};
    if(change==='snooze') a.physics.isSnoozed=true;
    later();
    assert.equal(b.physics.state,change==='none'?'sit':'idle',change);
  }
});

test('quiet settings block automatic play and release an existing automatic reservation', () => {
  for (const quiet of ['off', 'still', 'typing', 'focused', 'zen', 'doNotDisturb', 'proximity']) {
    const {m:manager, a, b} = scene();
    const director = manager.overlayApp.physicalDirector;
    assert.ok(Play.automaticAllowed(manager));
    Play.reserve(manager, 'race', [a, b], true);
    if (quiet === 'off') director.settings.social_encounters = 'off';
    else if (quiet === 'still') director.settings.physical_behavior = 'still';
    else if (quiet === 'zen') manager.isZenMode = true;
    else if (quiet === 'doNotDisturb') manager.overlayApp.doNotDisturb = true;
    else if (quiet === 'proximity') manager.proximityInteractionsEnabled = false;
    else if (quiet === 'typing') director.keyActive = true;
    else if (quiet === 'focused') manager.overlayApp.isTalkBarVisible = true;
    assert.equal(Play.automaticAllowed(manager), false, quiet);
    Play.tick(manager);
    assert.equal(manager.playSessions.size, 0, quiet);
    assert.ok([a, b].every(c => !c.physics.behaviorReserved), quiet);
  }
});
