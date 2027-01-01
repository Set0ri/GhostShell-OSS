'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {EventEmitter} = require('node:events');
const {PassThrough} = require('node:stream');
const {Encounters} = require('../renderer/js/encounters');
const {ShellTyping} = require('../renderer/js/typing');
const {ShellStories} = require('../renderer/js/relationships');
const {ShellSizes} = require('../renderer/js/shell_sizes');
const {ShimejiPhysicsEngine} = require('../renderer/js/physics/shimeji_engine');
const {typingActivity} = require('../typing_activity');
const clips = require('./fixtures/story_clips');

// The public build has no encounter art. Validate the fixture route in both
// builds, and every actual file whenever the local encounter pack is present.
function assertStoryAsset(url, id) {
  const route = url.split('?')[0];
  assert.equal(route, 'assets/encounters/' + id + (clips[id].format==='webp' ? '.webp' : '.gif'));
  const base = path.join(__dirname, '../renderer');
  if (fs.existsSync(path.join(base, 'assets/encounters'))) assert(fs.existsSync(path.join(base,route)));
}

function actor(assetDir, x, width = 80) {
  const id = assetDir + '_shimeji';
  const shell = {id,assetDir,shortName:assetDir};
  const physics = new ShimejiPhysicsEngine({shell, width, height:width, initialState:'idle', useExternalHeartbeat:true});
  Object.assign(physics, {x, y:physics.floorY, walkSpeed:2, isFacingRight:true, isDeploymentDrop:false,
    customActionHoldRemainingMs:0, behaviorCountdown:99999, isExternallyDriven:true});
  const mascotEl = {style:{opacity:''}, appendChild(child){ this.last=child; }};
  return {id, shell, physics, mascotEl};
}
function group(...members) {
  const messages=[];
  const m = {companions:new Map(members.map(c=>[c.id,c])),proximityInteractionsEnabled:true,
    overlayApp:{dispatchDialogue(text){messages.push(text);}}, messages};
  m.encounters=new Encounters(m,()=>0);
  m.typing=new ShellTyping(m);
  m.stories=new ShellStories(m, clips);
  return m;
}

const prefs=new ShellSizes(.5,{a:.72});
prefs.merge({b:.4}); prefs.merge({a:null, bad:'0.95'});
assert.deepEqual([prefs.get('a'),prefs.get('b'),prefs.get('bad')],[.5,.4,.5]);
assert.equal(new ShellSizes(.5,JSON.parse(JSON.stringify(prefs.overrides))).get('b'),.4);

for (const [slug, expected] of Object.entries({
  ghostshell: 45, orbi_pink: 45, orbi_navy: 45, orbi_pink_3x: 30, orbi_navy_3x: 30,
  nightlight_pastoral_hd: 30, milk_pastoral_hd: 87,
  chopper: 39, chopper_lit_hd_v2: 39, candy_reindeer: 39, kaori_pastoral_3x: 60
})) {
  const id = slug + '_shimeji';
  const sizes = new ShellSizes();
  assert.equal(Math.round(sizes.get(id) * 120), expected, id);
  assert.equal(sizes.get(slug), sizes.get(id));
  assert.deepEqual(sizes.overrides, {});
  sizes.merge({ [id]: .5 });
  sizes.defaultScale = 1;
  assert.equal(sizes.get(id), .5, 'explicit 100% is absolute');
  sizes.merge({ [id]: null });
  assert.equal(Math.round(sizes.get(id) * 120), 2 * expected, 'reset follows profile');
}

for (const dir of [-1,1]) {
  const a=actor('runner',400), b=actor('peer',400+dir*60);
  const m=group(a,b), p=a.physics;
  p.state='walk'; p.isFacingRight=dir===1;
  m.encounters.tick(.08);
  assert(p.neighborArc,'start jump '+dir);
  assert.equal(m.messages.length,1);
  for(let t=0;t<35;t++) {
    p.tick(1/24);
    if(p.x===400 || (p.x-400)*dir<0) assert.fail('wrong direction');
    if(Math.abs(p.x-b.physics.x)<7) assert(p.y+p.height<b.physics.y,'clear head');
    if (!p.neighborArc) break;
  }
  assert.equal(p.neighborArc,null);
  assert.equal(p.y,p.floorY);
  assert((p.x-b.physics.x)*dir>0);
  assert(m.encounters.cooling(a));
  assert(m.encounters.cooling(b));
}
{
  const a=actor('left',200), b=actor('right',270), m=group(a,b);
  const p=a.physics,q=b.physics;
  p.state=q.state='walk';q.isFacingRight=false;
  p.rightWallX=271;
  assert.equal(m.encounters.jump(a,b),false,'wall');
  p.rightWallX=900;
  const roll=[.55,.99];
  m.encounters.random=()=>roll.shift()??.99;
  m.encounters.tick(.08);
  q.x=251;
  m.encounters.tick(.08);
  assert(!p.isFacingRight && q.isFacingRight,'bounce on contact without rerolling');
  assert(!m.messages.length);
}
{
  const a=actor('fast',200), b=actor('slow',249), m=group(a,b);
  a.physics.state='run'; b.physics.state='walk';
  m.encounters.random=()=>.99;
  b.physics.y-=150;
  m.encounters.tick(.1);
  assert(!m.encounters.cooling(a),'ignore different floors');
  b.physics.y+=150;
  m.encounters.tick(.1);
  assert(m.encounters.cooling(a) && a.physics.isFacingRight && !a.physics.neighborArc,'pass');
}
const root={clientWidth:1000,clientHeight:900,appendChild(el){this.last=el;}};
global.document={getElementById(){return root;},createElement(){return {style:{},setAttribute(){},remove(){this.removed=true;}};}};
function arrive(s) {
  if (s.session.approachTime) s.tick(s.session.approachTime+.001);
  assert.equal(s.session.art,root.last);
  return root.last;
}
const saves=[];
global.window={innerHeight:800,innerWidth:1100,ghostShellApi:{saveSettings:x=>saves.push(x)}};
{
  const a=actor('standard',150), b=actor('native',300), c=actor('busy',500), m=group(a,b,c);
  b.shell.capabilities={clips:{typing:'typing.gif'}};
  c.physics.isDragging=true;
  const t=m.typing;
  t.activity({active:true}); t.tick();
  assert(!a._typing,'privacy default');
  t.configure(true); t.activity({active:true}); t.tick();
  assert(a._typing && b._typing && !c._typing);
  assert.equal(b.physics.currentFallbackGif,'typing.gif');
  assert.equal(a.mascotEl.last.className,'ghost-keyboard');
  t.configure(false);
  assert(!a._typing && !b._typing && a.mascotEl.last.removed);
  assert(t.start(a));
  t.tick();
  assert(a._typing,'manual independent of automatic setting');
  t.start(a); assert(!a._typing);
}
{
  const z=actor('zero_two_mesh_hd_v2',205), l=actor('lucy_netrunner_hd',244), y=actor('yor_thorn_dress_hd',280);
  const m=group(z,l);
  const s=m.stories;
  assert(!s.menu(z).some(row=>row.id==='story_moon'));
  assert(!s.play(z,'not_an_action'));
  assert(s.check());
  root.last.onload(); s.tick(.2); l.physics.isDragging=true; s.tick(.03);
  assert(!s.session && !saves.length && z.mascotEl.style.opacity==='');
  l.physics.isDragging=false;
  assert(s.play(z,'hands')); root.last.onerror();
  assert(!s.session && s.progress.pair===0);
  for(const key of ['glances','hands','kiss','embrace','invitation','together']) {
    s.nextAt=0;
    if (key==='invitation') {
      assert(!s.check(),'needs Yor');
      m.companions.set(y.id,y);
    }
    assert(s.check(),key);
    assert.equal(s.session.id,key);
    arrive(s).onload(); s.tick(12);
    assert(!s.session && !z._scene && !l._scene && !y._scene);
    assert(!s.check(),'no rapid repeat');
  }
  assert.deepEqual(saves.at(-1),{shell_story:{pair:4,trio:2}});
  s.nextAt=0;assert(!s.check(),'extra scenes are manual');
  for (const {id} of s.menu(z)) {
    assert(s.play(z,id.slice(6)),id);
    const img = arrive(s);
    assertStoryAsset(img.src, Object.keys(clips).find(k => clips[k] === s.session.clip));
    img.onload();s.tick(12);
  }
  assert.equal(saves.length,6);
  // A duet can play without the third performer. Never start private scenes automatically.
  const roles={z,l,y};
  assert(s.play(y,'moon')); s.finish(false);
  y.physics.state='climb';
  assert(!s.play(y,'moon'), 'wait for a climbing partner');
  y.physics.state='idle';
  for (const [id, {roles:cast}] of s.duets) {
    const [a,b]=Array.from(cast,k=>roles[k]);
    const direct=group(a,b).stories;
    assert(direct.menu(a).some(row=>row.id==='story_'+id),id);
    assert(direct.menu(b).some(row=>row.id==='story_'+id),id);
    assert(!direct.play(b,id,true));
    assert(direct.play(b,id),id);
    assert.deepEqual(direct.session.actors,[a,b]);
    arrive(direct);
    assertStoryAsset(root.last.src, id);
    root.last.onload();
    const ms=clips[id].ms;
    direct.tick((ms-1)/1000);
    assert(a._scene && b._scene,id+' ended before its last exposure');
    direct.tick(.002);
    assert(!a._scene && !b._scene);
    assert(!group(b).stories.play(b,id));
  }
  assert(s.play(z,'invitation'));
  assert.equal(arrive(s).src.split('?')[0],'assets/encounters/invitation_dress.gif');
  s.finish(false);
}
{
  // All files must be reachable from a menu. Verify each possible initiator,
  // both costume routes and all releases, including a nonparticipating shell.
  const reached=new Set();
  let count=0;
  for (const skin of ['yor_plugsuit','yor_thorn_dress_hd']) {
    const z=actor('zero_two_mesh_hd_v2',140),l=actor('lucy_netrunner_hd',380,105),y=actor(skin,655,65);
    const cast=[z,l,y], m=group(...cast), s=m.stories;
    for (const origin of cast) {
      for (const row of s.menu(origin)) {
        const name=row.id.slice(6);
        const isTrio=['invitation','together','moon','dawn','trio_nap'].includes(name);
        assert(s.play(origin,name),row.id);
        const active=s.session.actors;
        assert(active.includes(origin));
        assert.equal(active.length,isTrio?3:2);
        const outsider=cast.find(c=>!active.includes(c));
        if(outsider) assert(!outsider._scene && !s.play(outsider,'stop'));
        const scene=arrive(s);
        const key=path.parse(scene.src.split('?')[0]).name;
        reached.add(key);
        assert.equal(key,skin==='yor_thorn_dress_hd' && clips[name+'_dress'] ? name+'_dress':name);
        scene.onload();
        assert(active.every(c=>c.mascotEl.style.opacity==='0' && c._scene));
        if (outsider) assert.equal(outsider.mascotEl.style.opacity,'');
        const start=active.map(c=>c.physics.x);
        s.tick(clips[key].ms/1000+.001);
        assert(!s.session && cast.every(c=>!c._scene && c.mascotEl.style.opacity===''));
        if(name.startsWith('promenade_')) assert(active.every((c,i)=>c.physics.x<start[i]));
        if(name.startsWith('spa_')) {
          assert(active.every(c=>c.physics.state==='sit'));
          const baseline=active.reduce((n,c)=>n+c.physics.height,0)/active.length;
          assert.equal(parseFloat(scene.style.height), Math.round(baseline),'onsen must use ordinary shell scale');
          assert.equal(clips[key].transitionDrawings,32);
          assert.equal(clips[key].transitionFrames,192);
        }
        if(isTrio) assert(z.physics.x<y.physics.x && y.physics.x<l.physics.x);
        count++;
      }
    }
  }
  assert.deepEqual([...reached].sort(),Object.keys(clips).sort());
  console.log(reached.size+' shared clips reached across '+count+' menu starts.');
}
{
  const z=actor('zero_two_mesh_hd_v2',30),l=actor('lucy_netrunner_hd',810);
  const far=actor('yor_plugsuit_hd',720), near=actor('yor_thorn_dress_hd',145);
  const m=group(z,l,far,near),s=m.stories;
  assert(s.play(z,'moon'));
  assert(s.session.actors.includes(near) && !far._scene);
  s.tick(.1);
  assert(z.physics.x>30 && l.physics.x<810,'walk toward the meeting point');
  assert(z.physics.isFacingRight && !l.physics.isFacingRight);
  assert(!s.session.ready && s.session.elapsed===0);
  assert(s.play(z,'stop'));
  assert(!l._scene && !near._scene && !z._scene);
  near.physics.isPinned=true;
  assert(s.play(z,'moon'));
  assert(s.session.actors.includes(far) && !near._scene);
  s.finish(false);
  l.physics.activeMonitorId=2; z.physics.activeMonitorId=1;
  assert(!s.play(z,'spa_zl'));
  l.physics.activeMonitorId=1;
  l.physics.y-=200;assert(!s.play(z,'spa_zl'));
  l.physics.y=l.physics.floorY;assert(s.play(l,'spa_zl'));
  arrive(s).onload();
  z.physics.width++;
  s.tick(.041);
  assert(!l._scene && !z._scene && !s.session,'resize must cancel');

}
{
  const z=actor('zero_two_mesh_hd_v2',100),l=actor('lucy_netrunner_hd',175),m=group(z,l);
  z.physics.state=l.physics.state='walk';
  z.physics.isFacingRight=true;l.physics.isFacingRight=false;
  m.encounters.tick(.1);
  assert.equal(m.stories.session.id,'glances','a meeting can start the next story before a bump');
  m.stories.configure({shared_story_enabled:false});
  assert(!m.stories.session && !m.stories.check() && !m.stories.progress.pair);
  assert(m.stories.play(z,'spa_zl'),'manual scenes stay independent');
  assert(!m.stories.play(z,'stop',true));
  assert(m.stories.play(l,'stop'));
  z.physics.activeMonitorId=0;l.physics.activeMonitorId=1;
  assert(!m.stories.play(z,'spa_zl'));
}
{
  const z=actor('zero_two_mesh_hd_v2',100),l=actor('lucy_netrunner_hd',500),y=actor('yor_plugsuit_hd',300);
  const s=group(z,l,y).stories;
  const shadow={style:{visibility:'visible'}};
  z.lightRig={shadowEl:shadow};
  assert(s.play(z,'promenade_zl'));
  const art=arrive(s);
  const x=parseFloat(art.style.left),width=parseFloat(art.style.width);
  assert(x+width<=y.physics.x+16 || x>=y.physics.x+64, 'clear the bystander');
  art.onload();
  assert.equal(shadow.style.visibility,'hidden');
  art.onclick();
  assert.equal(shadow.style.visibility,'visible');
  assert.equal(y.physics.x,300);
}
{
  const bits=[], proc=new EventEmitter();
  proc.stdout=new PassThrough();proc.kill=()=>{proc.stopped=true;};
  let launches=0;
  const service=typingActivity(bit=>bits.push(bit),()=>{launches++;return proc;},'darwin');
  service.update(false);assert.equal(launches,0);
  service.update(true);service.update(true);
  proc.stdout.write('1\nother\n'); service.update(false);
  proc.stdout.end('1\n');
  assert.deepEqual(bits,[true,false]);
  assert(proc.stopped && launches===1);
}
console.log('Per-shell sizes, keyboard activity, encounter physics and shared stories passed.');

{
  const z=actor('zero_two_mesh_hd_v2',210),l=actor('lucy_netrunner_hd',245);
  const y=actor('yor_thorn_dress_hd',285),other=actor('yor_plugsuit_hd',295);
  const m=group(z,l,y,other), s=m.stories;
  for (const name of ['lap_yl','spa_ly']) {
    const urls=new Set();
    for(let i=0;i<3;i++) {
      assert(s.play(l,name));
      const img=arrive(s);
      urls.add(img.src);
      assert.equal(img.src.split('?')[0],'assets/encounters/'+name+(name==='spa_ly'?'.webp':'.gif'));
      img.onload();
      s.tick((clips[name].ms-1)/1000);
      assert(s.session && s.session.ready);
      s.tick(.01);
      assert(!s.session && !l._scene && !y._scene && !other._scene);
    }
    assert.equal(urls.size,3,'each one-shot playback has an independent timeline');
  }
  s.progress={pair:4,trio:0};
  s.nextAt=0;
  y.physics.customActionHoldRemainingMs=9000;
  assert(s.check() && other._scene && !y._scene,'choose an available duplicate for automatic stories');
  m.overlayApp.isTalkBarVisible=true;
  s.tick(.04);
  assert(!s.session && !other._scene && s.progress.trio===0,'conversation interrupts an automatic scene');
}
