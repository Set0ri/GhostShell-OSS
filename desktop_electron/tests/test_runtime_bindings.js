'use strict';

// Exercise both shipped bindings without starting Electron or contacting a provider.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { CompanionRuntime } = require('../companion_runtime.cjs');
const motion = require('../target/kinematics.js');

const host = new CompanionRuntime();
assert.equal(host.call('runtime.info').runtime, 'rust');
assert.throws(() => host.call('runtime.plan', { clips: ['🐚'.repeat(17000)] }), /Oversized/);
const offline = params => host.call('runtime.provider.offline', params);
const scene = { kind: 'vision', shellId: 'draco_24fps', zen: true, title: 'Editor' };
assert.equal(offline(scene).decision.companion_action, 'spellbook_study');
assert.equal(offline(scene).decision.target_window, undefined);
const visit = offline({ ...scene, userInitiated: true, ledgeDraw: 0.5 });
assert.equal(visit.decision.target_window, 'Editor');
assert.equal(visit.decision.companion_action, 'climb_window_left');
const chat = offline({ kind: 'chat', shellId: 'draco', text: 'Hello', draw: 0, paired: true });
assert.match(chat.text, /Hello.*Potter/);

// Exercise identical inputs through Node-API and the sandboxed module.
function group(kind, params) {
  const input = {kind, ...params};
  const value = motion.group(input);
  assert.deepEqual(value, host.call('runtime.group', input), kind);
  return value;
}
const members = [100,112,90,110,120,130].map(x => ({name:'actor'+x, x, width:80, right:400,
  roles:['wave','sit','walk','jump','cheer']}));
members[1].busy = true;
assert.deepEqual(group('partners',{actors:members}),[2,3,4,5]);
assert.equal(group('greet',{actors:members}).index,2);
assert.equal(group('greet',{actors:members,off:true}),null);
assert.equal(group('greet',{actors:members,remaining:.1}),null);
assert.equal(group('greet',{actors:[members[0],{x:10}]}),null);
assert.equal(group('social',{actors:members,major:true,draws:[1,0,0,1,0,0]}).mode,'leapfrog');
const stack = group('stack',{actors:members});
assert.deepEqual(stack.cues.map(c=>c.index),[0,2,3,4]);
assert.equal(stack.cues.at(-1).top,true);
assert.equal(stack.cues[1].ms,5200);
assert.deepEqual(group('leapfrog',{actors:members}).timers,[1050,2100,3150]);
const hop=group('hop',{actors:[members[0], {...members[2],x:395}],dir:1});
assert.equal(hop.dir,-1);
assert.equal(hop.cues[0].index,1);
assert.equal(hop.cues[0].action,'jump');
assert.equal(group('finish',{actors:members,dir:-1}).winner,2);
assert.equal(group('race',{actors:members.slice(0,2)}),null);
const pairActors=[members[0],members[2]];
assert.ok(group('pair',{actors:pairActors,id:'duo_pizza'}));
assert.equal(group('pair',{actors:pairActors,id:'not_installed'}),null);
assert.equal(group('stage',{actors:pairActors,scene:'couple',index:7}).next,0);
assert.equal(group('sync',{id:'expelliarmus'}).duel.action,'serpensortia');
assert.deepEqual(group('cast',{requested:'zl',auto:true,actors:[
  {origin:true,role:'z'}, {role:'l',unavailable:true}, {role:'l'}]}),[0,2]);
const story = group('story',{complete:'glances'});
assert.equal(story.next,'hands');
assert.equal(group('story',{pair:story.pair,complete:'glances'}).pair,1);
assert.equal(group('story',{pair:3,complete:'embrace'}).next,'invitation');
assert.equal(group('proximity',{now:12000,last:10,actors:pairActors.concat(members[3])}),false);
assert.equal(group('proximity',{now:13000,last:10,actors:pairActors.concat(members[3])}),true);
assert.equal(motion.group({kind:'greet',actors:Array(129).fill({})}),null);
assert.equal(motion.group({kind:'greet',junk:'🫧'.repeat(40000)}),null);
motion.group({kind:'options',actors:pairActors,junk:'a'.repeat(110000)});
assert.equal(motion.neighbor(55,90,-90,160,.50),3);
assert.equal(motion.neighbor(45,90,-90,160,.50),2);
assert.equal(motion.pass_jump(100,350,80,80,1,90,0,150,80,80,0,400,0,350),1);
const [end,lift,,,seconds]=motion.frame;
motion.pass_frame(100,end,350,lift,seconds/2,seconds);
assert.equal(motion.frame[1],350-lift);
motion.pass_frame(100,end,350,lift,seconds,seconds);
assert.deepEqual(Array.from(motion.frame).slice(0,2),[end,350]);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostshell-runtime-'));
try {
  const file = path.join(dir, 'profile.json');
  const open = () => host.call('runtime.profile.open', { path: file, defaults: { name: 'Default' } });
  const save = patch => host.call('runtime.profile.patch', patch);
  assert.equal(open().name, 'Default');
  const saved = { name: 'Saved', extension: { custom: true, notes: 'a'.repeat(70000) } };
  save(saved);
  host.close();
  assert.deepEqual(open(), saved);
  fs.writeFileSync(file, 'interrupted');
  assert.throws(() => save({ name: 'Stale' }));
  host.close();
  assert.throws(open);
  assert.equal(fs.readFileSync(file, 'utf8'), 'interrupted');
} finally {
  host.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

assert.equal(motion.step_scale(1/24, true), 2.5);
assert.equal(motion.step_scale(0, false), 1);
motion.air(100, 40, 2, -1, 2, 1, 2, 0, 0, 0);
assert.deepEqual(Array.from(motion.frame).slice(0, 4), [102, 42, 2, 1]);
assert.equal(motion.intercept(90, 42, 1, 64, 0, 400, 0, 100, 40, false), 1);
assert.deepEqual(Array.from(motion.frame).slice(0, 4), [100, 40, 0, 0]);
motion.impact(405, 610, 6, 8, 0, 400, 600, 0.5, false, false);
assert.deepEqual(Array.from(motion.frame), [400, 600, -3, -4, 1, 1]);
motion.impact(405, 610, 6, 8, 0, 400, 600, 0.5, false, true);
assert.deepEqual(Array.from(motion.frame), [400, 600, 0, 0, 1, 1]);
console.log('Native session, local decisions, profile recovery and Rust motion passed.');
