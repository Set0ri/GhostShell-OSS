'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {panelBounds, nativeMenu} = require('../host/tray_panel');
const {TrayCrew} = require('../host/tray_crew');
const {DisplayPanels} = require('../host/display_panels');

test('panel fits Mac, Windows taskbar edges, overflow, negative origins and small displays', () => {
  const area = {x:-1710,y:39,width:1710,height:1000};
  const at = (x,y) => panelBounds({x,y,width:22,height:22},area,425);
  assert.equal(at(-320,6).y,45);
  assert.equal(at(-460,1052).y,608);
  assert.equal(at(-1734,825).x,-1704);
  assert.equal(at(3,613).x,-350);
  assert.equal(at(-175,920).y,489);
  assert.equal(at(-12,180).x,-350);
  assert.deepEqual(panelBounds({x:0,y:0,width:0,height:0},
    {x:0,y:0,width:360,height:320},420), {x:6,y:6,width:344,height:308});
});

function fixture() {
  const calls = [];
  const displays = new DisplayPanels(null,true);
  const live = new Set();
  const win = id => ({
    hide:()=>calls.push(['hide',id]), showInactive:()=>calls.push(['show',id]),
    isDestroyed:()=>false, webContents:{send:(_,event)=>calls.push([id,event])}
  });
  const a = displays.add(11,win(11)), b = displays.add(22,win(22));
  a.ready = b.ready = true;
  const add = (panel, id) => { displays.assign(panel,id); live.add(id); };
  const items = ['sky','tea','moss','fern'].map(id=>({id,name:id}));
  const menu = new TrayCrew({
    displays, live, library:()=>({items,top:['sky','tea','moss']}),
    refresh(){}, close(){}, deploy:ids=>calls.push(['deploy',ids]),
    recall:id=>calls.push(['recall',id]), recallAll:()=>calls.push(['all'])
  });
  menu.open();
  return {menu,calls,displays,add,a,b};
}

test('deploy only missing starters and guard stale bulk actions', () => {
  const {menu,add,a,b,calls} = fixture();
  assert.equal(menu.snapshot().crew.length,0);
  add(a,'sky');
  assert.deepEqual(menu.snapshot().starters,['tea','moss']);
  const actions = nativeMenu(menu.snapshot(), menu.run.bind(menu));
  add(b,'tea');
  actions.find(i=>i.label==='Deploy starter crew').click();
  actions.find(i=>i.label==='Recall all companions').click();
  menu.run('deploy',['unknown']);
  menu.run('recall','moss');
  assert.deepEqual(calls,[]);
  menu.run('deploy',['moss']);
  menu.run('recall','sky');
  menu.run('recall-all',['sky','tea']);
  assert.deepEqual(calls,[['deploy',['moss']],['recall','sky'],['all']]);
});

test('hide preserves owners, controls restore everyone and target only the named owner', () => {
  const {menu,displays,add,a,b,calls} = fixture();
  add(a,'sky');
  add(b,'tea');
  menu.run('visibility',true);
  assert.equal(menu.snapshot().hidden,true);
  assert.equal(displays.owner('sky'),a);
  menu.run('controls','tea');
  assert.deepEqual(calls,[['hide',11],['hide',22],['show',11],['show',22],[22,{type:'show-dock',shellId:'tea'}]]);
});

test('edition names remain distinct through roster shuffles',()=>{
  const stage=require('../renderer/js/components/swarm_stage');
  const all=require('../renderer/js/data').ALL_COMPANIONS.filter(c=>c.id.startsWith('orbi_'));
  const forward=stage.distinctNames(all);
  const reverse=stage.distinctNames([...all].reverse());
  assert.equal(new Set(forward.values()).size,all.length);
  assert.deepEqual(reverse,forward);
  for (const c of all.filter(c=>c.name.includes(' · '))) assert.equal(forward.get(c.id),c.name);
});
