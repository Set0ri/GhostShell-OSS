'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const dir=path.resolve(__dirname,'shots');
fs.mkdirSync(dir,{recursive:true});
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.disableHardwareAcceleration();
require('./main.js');
app.whenReady().then(async()=>{
  await sleep(3300);
  const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('index.html'));
  win.setSize(1170,795);
  const wc=win.webContents;
  const js=s=>wc.executeJavaScript(s);
  const click=s=>js('document.querySelector('+JSON.stringify(s)+').click()');
  const shot=async(name,area)=>{
    const image=await wc.capturePage(area);
    if(image.isEmpty())throw Error('empty frame');
    fs.writeFileSync(path.join(dir,name+'.png'),image.toPNG());
  };
  await sleep(1150);
  await js("document.querySelector('#tutorialBtnClose')?.click()");
  await sleep(1300);
  await shot('light');
  await js("window.ghostShellApp.applyTheme('CATPPUCCIN_DUSK')");
  await sleep(800);
  await shot('dusk');
  const region=sel=>js("(()=>{const b=document.querySelector('"+sel+"').getBoundingClientRect();return {x:Math.floor(b.x),y:Math.floor(b.y),width:Math.round(b.width),height:Math.round(b.height)}})()");
  async function film(label, selector, events){
    const area=await region(selector);
    const times=[];
    const start=Date.now();
    for(let i=0;i<57;i++){
      const t=Date.now();
      if(events[i])await events[i]();
      times.push(Date.now()-start);
      const image=await wc.capturePage(area);
      fs.writeFileSync(path.join(dir,label+i+'.jpg'),image.toJPEG(95));
      await sleep(Math.max(1,85-(Date.now()-t)));
    }
    fs.writeFileSync(path.join(dir,label+'.json'),JSON.stringify(times));
  }
  await js("window.ghostShellApp.setSwarmMode(true)");
  await sleep(1500);
  await shot('swarm');
  await click('#btnSwarmScene');
  await sleep(900);
  await shot('night');
  await film('crew','#swarmStageView',{
    4:()=>click('#btnSwarmGather'),
    17:()=>click('#btnSwarmDrop'),
    33:()=>click('#btnSwarmCheer'),
    46:()=>click('#btnSwarmGather')
  });
  await click('#btnSwarmEdit');
  await sleep(710);
  await shot('crew-picker');
  await js("document.querySelector('#swarmPicker footer button').click();window.ghostShellApp.setSwarmMode(false)");
  await sleep(1200);
  await film('hero','#stageHeroBox',{
    7:()=>click('#btnStageNext'), 19:()=>click('#btnStageNext'), 31:()=>click('#btnStageNext'),
    42:()=>js("window.ghostShellApp.stage.setState('cheer')")
  });
  await shot('collection');
  await click('#stageChooseIsland');
  await sleep(650);
  await shot('picker');
  await click('[data-island="sakura_falls"]');
  await sleep(1100);
  await shot('falls');
  await click('#stageShellName');
  await sleep(700);
  await shot('card');
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
