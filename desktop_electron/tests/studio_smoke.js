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
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(cb){
  for(let i=0;i<90;i++){if(await cb())return;await wait(90);}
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
  await main("document.querySelector('[data-tab=tab-studio]').click()");
  await until(()=>wc.mainFrame.frames.some(f=>f.url.endsWith('studio.html')));
  const frame=wc.mainFrame.frames.find(f=>f.url.endsWith('studio.html'));
  const studio=js=>frame.executeJavaScript(js);
  await until(()=>studio("document.querySelectorAll('#cards article').length===6"));
  await wait(450);
  const size=await studio('[innerWidth,innerHeight]');
  assert(size[0]>750&&size[1]>480,String(size));
  if(process.env.STUDIO_SCREEN)fs.writeFileSync(process.env.STUDIO_SCREEN,(await win.capturePage()).toPNG());
  await studio("document.querySelector('.topActions [data-do=book]').click()");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Look Book');
  await studio("document.querySelector('[data-do=close]').click();document.querySelector('#loom .handle').click();document.querySelector('[data-do=factor][data-id=\"4\"]').click()");
  assert(await studio("document.querySelector('.note').innerText.includes('96 drawings')"));
  await main("window.ghostShellApp.switchTab('tab-shelldex');window.ghostShellApp.switchTab('tab-studio')");
  assert(await studio("document.querySelector('.note').innerText.includes('96 drawings')"));
  await studio("document.querySelector('#review .handle').click()");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Shell Review');
  await studio("document.querySelector('#binder .handle').click()");
  assert(await studio("document.querySelector('#title').textContent==='Shell Binder' && document.querySelector('[data-do=zip]').disabled"));
  console.log('PASS sidebar, lazy Shell Atelier, Look Book, 4× plan, tab return and approval gate',size);
  win.destroy();
}
app.whenReady().then(run).then(()=>app.exit(0)).catch(err=>{console.error(err);app.exit(1);});
