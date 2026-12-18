// Run with electron tests/studio_smoke.js. The session and app settings are isolated.
'use strict';
const {app,BrowserWindow,ipcMain}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const renderer=path.resolve(__dirname,'../renderer');
const available=fs.readdirSync(path.join(renderer,'../../assets/characters'));
const replies={
  'get-available-characters':available,
  'list-shell-modules':{availableDirs:available,localImportedPackDirs:[],installedPackDirs:[],shells:[]},
  'get-deployed-shells':[],
  'get-settings':{tutorial_intro_seen:true,active_shell_id:'ghostshell_shimeji',auto_item_spawns_enabled:false},
  'window-is-maximized':false,'window-get-bounds':{x:0,y:0,width:1180,height:780},
  'get-display-topology':{},'sensory-get-permissions':{privacyShieldPaused:false},'save-settings':{ok:true}
};
for(const [key,val] of Object.entries(replies))ipcMain.handle(key,()=>val);
const assertJob=({stage,refs})=>{
  assert(['wardrobe','structure'].includes(stage));
  assert(refs.length===0||refs.length===2);
  assert(refs.every(r=>r.role==='style'&&r.data instanceof Uint8Array&&r.data.length>0));
};
const hd=process.env.ATELIER_HD_TEST==='1';
const jobs=hd?require('../atelier_jobs').makeJobs({
  root:fs.mkdtempSync(path.join(require('node:os').tmpdir(),'atelier-hd-job-')),
  env:require('../atelier_jobs').toolEnvironment(app.getPath('userData'))
}):null;
ipcMain.handle('atelier',async (evt,request)=>{
  assert.equal(evt.senderFrame,evt.sender.mainFrame);
  assert(evt.senderFrame.url.endsWith('index.html'));
  if(request.op==='capabilities')return {harness:true,build:hd};
  if(request.op==='render')return jobs.handle(request);
  if(request.stage==='motion' && hd){
    assert.match(request.prompt,/24 of 24/);
    return {image:fs.readFileSync(path.resolve(renderer,'../../output/HD24/brio/HD/Sources/walk-01.png'))};
  }
  assert.equal(request.op,'generate');
  assertJob(request);
  const png=require('electron').nativeImage.createFromBitmap(Buffer.from([60,180,0,255]),{width:1,height:1});
  return {image:png.toPNG()};
});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(cb,limit=90){
  for(let i=0;i<limit;i++){if(await cb())return;await wait(90);}
  throw Error('Timeout waiting for '+String(cb));
}
async function run(){
  const win=new BrowserWindow({show:false,frame:false,width:1180,height:780,
    webPreferences:{partition:'shell-studio-smoke',backgroundThrottling:false,sandbox:true,preload:path.join(renderer,'../preload.js')}});
  const wc=win.webContents;
  wc.session.webRequest.onBeforeRequest({urls:['https://*/*','http://*/*']},(details,next)=>next({cancel:true}));
  const main=js=>wc.executeJavaScript(js);
  wc.on('console-message',evt=>{if(evt.level==='error')console.warn(evt.message.slice(0,150));});
  await win.loadFile(path.join(renderer,'index.html'));
  await until(()=>main("!!document.querySelector('[data-tab=tab-studio]')"));
  assert(await main("!document.querySelector('#studioFrame').hasAttribute('src')"));
  assert.deepEqual(await main("Array.from(document.querySelectorAll('.rail-nav-stack .nav-label'), n=>n.textContent)"),
    ['Deploy','Shelldex','Chat','Labs','Atelier','Settings']);
  assert(await main("!!document.querySelector('[data-tab=tab-studio] [data-shell-icon=atelier]')"));
  for (const toggle of [false,true]) {
    if(toggle)await main("document.querySelector('#btnCollapseRail').click()");
    assert(await main("document.querySelector('.rail-avatar').offsetWidth>0"));
    await main("document.querySelector('#railProfileInfo').click()");
    assert.equal(await main('window.ghostShellApp.currentTab'),'tab-profile');
    await main("document.querySelector('#railPresenceShellBtn').click()");
    assert.equal(await main('window.ghostShellApp.currentTab'),'tab-stage');
  }
  await main("window.ghostShellApp.applyTheme('CATPPUCCIN_DUSK');document.querySelector('[data-tab=tab-studio]').click()");
  await until(()=>wc.mainFrame.frames.some(f=>f.url.endsWith('studio.html')));
  const frame=wc.mainFrame.frames.find(f=>f.url.endsWith('studio.html'));
  const studio=js=>frame.executeJavaScript(js);
  await until(()=>studio("document.querySelectorAll('#cards article').length===6"));
  await until(()=>studio("document.documentElement.dataset.theme==='CATPPUCCIN_DUSK'"));
  const palette = () => studio(`['#stage','.brand','.solid'].map(s=>getComputedStyle(document.querySelector(s)).backgroundColor)`);
  const dusk = await palette();
  assert.equal(await studio("getComputedStyle(document.body).colorScheme"),'dark');
  await wait(450);
  const size=await studio('[innerWidth,innerHeight]');
  assert(size[0]>750&&size[1]>480,String(size));
  if(process.env.STUDIO_SCREEN)fs.writeFileSync(process.env.STUDIO_SCREEN,(await win.capturePage()).toPNG());
  await studio("document.querySelector('.topActions [data-do=book]').click()");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Look Book');
  assert.equal(await studio("getComputedStyle(document.querySelector('.lb-art img')).mixBlendMode"),'normal');
  const book = () => studio("getComputedStyle(document.querySelector('.lb')).backgroundColor");
  assert.equal(await book(), dusk[1]);
  await main("window.ghostShellApp.applyTheme('GOOGLE_LIGHT')");
  const light = await palette();
  assert(light.every((color,index)=>color!==dusk[index]),'Canvas, toolbar and accent follow live theme changes');
  assert.equal(await book(), light[1]);
  assert.equal(await studio("getComputedStyle(document.body).colorScheme"),'light');
  await studio("document.querySelector('[data-do=close]').click();document.querySelector('#loom .handle').click();document.querySelector('[data-do=factor][data-id=\"4\"]').click()");
  assert(await studio("document.querySelector('.note').innerText.includes('96 drawings')"));
  await main("window.ghostShellApp.switchTab('tab-shelldex');window.ghostShellApp.switchTab('tab-studio')");
  assert(await studio("document.querySelector('.note').innerText.includes('96 drawings')"));
  await studio("document.querySelector('#review .handle').click()");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Shell Review');
  await studio("document.querySelector('#binder .handle').click()");
  assert(await studio("document.querySelector('#title').textContent==='Shell Binder' && document.querySelector('[data-do=zip]').disabled"));
  await studio("document.querySelector('[data-do=new]').click(); document.querySelector('#create input').value='Local study';document.querySelector('#create').requestSubmit()");
  await studio("document.querySelector('[data-do=generate]').click()");
  await until(()=>studio("document.querySelector('#generator').open&&!document.querySelector('#runJob').disabled"));
  assert.equal(await studio("document.querySelector('#provider').value"),'harness');
  await wait(300);
  if(process.env.STUDIO_SCREEN)fs.writeFileSync(process.env.STUDIO_SCREEN+'.job.png',(await win.capturePage()).toPNG());
  await studio("document.querySelector('#runJob').click()");
  await until(()=>studio("!document.querySelector('#generator').open||!!document.querySelector('#jobMessage').textContent"));
  assert.equal(await studio("document.querySelector('#jobMessage').textContent"),'');
  assert(await studio("document.querySelector('#contents [data-do=version]')!==null"));
  if(hd){
    await studio("location.search='?shell=R22'").catch(()=>{});
    await until(()=>studio("document.querySelectorAll('#cards article').length===6 && document.querySelector('#project').textContent.includes('Brio')").catch(()=>false));
    await studio("document.querySelector('#review .handle').click()");
    await until(()=>studio("document.querySelector('#contents .full img')?.naturalWidth>0"));
    await studio("document.querySelector('[data-do=approve]').click();document.querySelector('#loom .handle').click()");
    await studio("document.querySelector('#action').value='walk';document.querySelector('#action').dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('[data-id=motion][data-do=generate]').click()");
    await until(()=>studio("document.querySelector('#generator').open&&!document.querySelector('#runJob').disabled"));
    await studio("document.querySelector('#runJob').click()");
    await until(()=>studio("!document.querySelector('#generator').open||!!document.querySelector('#jobMessage').textContent"),1300);
    assert.equal(await studio("document.querySelector('#jobMessage').textContent"),'');
    await until(()=>studio("document.querySelector('.compare img')?.naturalWidth===512"));
    assert(await studio("!!document.querySelector('[data-do=sign]')"));
    console.log('PASS original Brio sheet, desktop ShellLoom job, checks and playback awaiting human approval');
  }
  console.log('PASS desktop bridge and draft generation');
  console.log('PASS sidebar, lazy Shell Atelier, Look Book, 4× plan, tab return and approval gate',size);
  win.destroy();
}
app.whenReady().then(run).then(()=>app.exit(0)).catch(err=>{console.error(err);app.exit(1);});
