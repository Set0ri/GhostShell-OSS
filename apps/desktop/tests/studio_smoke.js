// Run with electron tests/studio_smoke.js. The session and app settings are isolated.
'use strict';
const {app,BrowserWindow,ipcMain}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'atelier-smoke-'));
// Read the same tool paths as the desktop host, but isolate all writes.
const desktopProfile=path.join(app.getPath('appData'),'GhostShell-OSS');
app.setPath('userData',temp);
const renderer=path.resolve(__dirname,'../renderer');
const available=fs.readdirSync(path.join(renderer,'../../../assets/characters'));
const replies={
  'get-available-characters':available,
  'list-shell-modules':{availableDirs:available,localImportedPackDirs:[],installedPackDirs:[],shells:[]},
  'get-deployed-shells':[],
  'get-settings':{tutorial_intro_seen:true,active_shell_id:'ghostshell_shimeji',auto_item_spawns_enabled:false},
  'window-is-maximized':false,'window-get-bounds':{x:0,y:0,width:1180,height:780},
  'get-display-topology':{},'sensory-get-permissions':{privacyShieldPaused:false},'save-settings':{ok:true}
};
for(const [key,val] of Object.entries(replies))ipcMain.handle(key,()=>val);
const drawings=[];
let releaseDrawing;
const assertJob=({stage,refs,prompt})=>{
  assert(['wardrobe','structure','style'].includes(stage));
  assert(refs.every(r=>r.data instanceof Uint8Array&&r.data.length>0));
  if(drawings.length>1&&stage!=='structure')assert.deepEqual(refs[0].data,drawings.at(-1),'Refine the actual previous drawing');
  assert.deepEqual(refs.map(r=>r.role),[...(drawings.length?['subject']:[]),'style',...(stage==='style'?[]:['style'])]);
  if(stage==='structure'){
    assert.match(prompt,/Use only Design 03, the single selected figure/);
    const chosen=require('electron').nativeImage.createFromBuffer(Buffer.from(refs[0].data));
    assert.equal(chosen.getSize().width,1);
    assert.equal(chosen.toBitmap()[0],60);
  }
  if(drawings.length===1){
    assert.equal(stage,'wardrobe');
    assert.match(prompt,/Draw exactly 5 new variations.*Use only Design 02.*Blue trim/s);
    const chosen=require('electron').nativeImage.createFromBuffer(Buffer.from(refs[0].data));
    assert.equal(chosen.getSize().width,1);
    assert.equal(chosen.toBitmap()[0],40);
  }
  if(drawings.length===4)assert.match(prompt,/original character’s identity/);
};
const hd=process.env.ATELIER_HD_TEST==='1';
const jobs=hd?require('../atelier_jobs').makeJobs({
  root:path.join(temp,'jobs'),
  env:require('../atelier_jobs').toolEnvironment(desktopProfile)
}):null;
ipcMain.handle('atelier',async (evt,request)=>{
  assert.equal(evt.senderFrame,evt.sender.mainFrame);
  assert(evt.senderFrame.url.endsWith('index.html'));
  if(request.op==='capabilities')return {harness:true,build:hd};
  if(request.op==='render')return jobs.handle(request);
  if(request.stage==='motion' && hd){
    assert.match(request.prompt,/24 of 24/);
    return {image:fs.readFileSync(path.resolve(renderer,'../../../output/HD24/brio/HD/Sources/walk-01.png'))};
  }
  assert.equal(request.op,'generate');
  assertJob(request);
  if(!drawings.length)await new Promise(resolve=>{releaseDrawing=resolve;});
  const png=require('electron').nativeImage.createFromBitmap(Buffer.from([20,40,60,80,100].flatMap(b=>[b,180,50*drawings.length,255])),{width:5,height:1});
  drawings.push(new Uint8Array(png.toPNG()));
  return {image:drawings.at(-1)};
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
  require('../host/content_security').installContentSecurity(wc.session.webRequest);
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
  const studio=js=>wc.mainFrame.frames.find(f=>f.url.includes('studio.html')).executeJavaScript(js);
  // Keep the drawing harness usable on a fresh clone without private style sheets.
  const mockStyles=()=>studio(`(()=>{
    const read=window.fetch.bind(window);
    window.fetch=(url,options)=>typeof url==='string' && url.startsWith('studio/media/')
      ? read('../../../assets/characters/ghostshell/idle.png',options) : read(url,options);
  })()`);
  await mockStyles();
  const reload=async(search='')=>{
    await main(`new Promise(resolve=>{
      const frame=document.querySelector('#studioFrame');
      frame.addEventListener('load',()=>resolve(true),{once:true});
      frame.src=frame.src.split('?')[0]+${JSON.stringify(search)};
    })`);
    await mockStyles();
  };
  const click=selector=>studio(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const edit=(selector,value,event='input')=>studio(`(()=>{
    const field=document.querySelector(${JSON.stringify(selector)});
    field.value=${JSON.stringify(value)};
    field.dispatchEvent(new Event('${event}',{bubbles:true}));
  })()`);
  const ready=selector=>until(()=>studio(`!!document.querySelector(${JSON.stringify(selector)})`));
  const pageShot=async name=>{
    assert(await studio("document.querySelector('#panel').offsetWidth===innerWidth && document.querySelector('#stage').inert"));
    const overflow=await studio(`(()=>{
      const contents=document.querySelector('#contents');
      if(contents.scrollWidth<=contents.clientWidth+1)return '';
      return [contents.clientWidth,contents.scrollWidth,...Array.from(contents.querySelectorAll('*'))
        .filter(el=>el.getBoundingClientRect().right>innerWidth+1).slice(0,3).map(el=>el.outerHTML.slice(0,75))].join(' ');
    })()`);
    assert.equal(overflow,'',name+' overflow '+overflow);
    if(!process.env.STUDIO_SCREEN)return;
    await wait(300);
    fs.writeFileSync(process.env.STUDIO_SCREEN+'.'+name+'.png',(await win.capturePage()).resize({width:1180}).toPNG());
  };
  const history=async()=>{
    await click(await studio("document.querySelector('#panel').classList.contains('is-page')")?'#panel>header [data-do=history]':'.brand [data-do=history]');
    await ready('#restoreVersion');
    assert(await studio("document.querySelector('#checkpoint button').scrollWidth<=document.querySelector('#checkpoint button').clientWidth"));
  };
  const finished=async(limit)=>{
    await until(()=>studio("!document.querySelector('#taskList [data-state=running],#taskList [data-state=queued]')"),limit);
    assert.equal(await studio("document.querySelector('#taskSummary').dataset.state"),'done',await studio("document.querySelector('#taskList').textContent"));
  };
  const generate=async(inGraph=false)=>{
    await click(inGraph?'#branchGenerate':'#contents [data-do=generate]');
    await until(()=>studio("document.querySelector('#generator').open&&!document.querySelector('#runJob').disabled"));
    await click('#runJob');
    await finished();
    assert.equal(await studio("document.querySelector('#jobMessage').textContent"),'');
    await until(()=>studio("document.querySelector('#contents .full img')?.naturalWidth>0"));
  };
  await until(()=>studio("document.querySelectorAll('#cards article').length===6"));
  assert.equal(await studio("document.querySelector('#project span').textContent"),'Brio');
  await until(()=>studio("document.querySelector('#sheet .hero img')?.naturalWidth>0 && document.querySelector('#sprites img')?.naturalWidth>0"));
  await click('#player');
  await until(()=>studio("document.querySelector('#movie')?.naturalWidth>0"));
  await click('#player');
  await click('#sheet .handle');
  assert.equal(await studio("document.querySelectorAll('#creationSteps .stepNode').length"),6);
  await click('#creationSteps [data-do=close]');
  await studio("window.confirm=()=>false");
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
  assert.equal(await studio("document.querySelector('#contents .note b').textContent"),'Idle · 96 base exposures');
  await main("window.ghostShellApp.switchTab('tab-shelldex');window.ghostShellApp.switchTab('tab-studio')");
  assert.equal(await studio("document.querySelector('#contents .note b').textContent"),'Idle · 96 base exposures');
  await studio("document.querySelector('#review .handle').click()");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Shell Review');
  await studio("document.querySelector('#binder .handle').click()");
  assert(await studio("document.querySelector('#title').textContent==='Shell Binder' && document.querySelector('[data-do=zip]').disabled"));
  await studio("document.querySelector('[data-do=new]').click(); document.querySelector('#create input').value='Local study';document.querySelector('#create').requestSubmit()");
  const step=()=>studio("document.querySelector('.flowNode[data-state=current]').id");
  assert.equal(await step(),'wardrobe');
  assert.equal(await studio("document.querySelectorAll('#edges g').length"),7);
  await edit('#notes','Amber coat');
  await click('#panel [data-do=layout]');
  await pageShot('new');
  assert.equal(await studio("document.querySelector('#notes').value"),'Amber coat');
  await click('#panel [data-do=layout]');
  assert(await studio("!document.querySelector('#stage').inert&&document.querySelector('#panel').offsetWidth===382"));
  assert.equal(await studio("document.querySelector('#notes').value"),'Amber coat');
  await studio("document.querySelector('[data-do=generate]').click()");
  await until(()=>studio("document.querySelector('#generator').open&&!document.querySelector('#runJob').disabled"));
  assert.equal(await studio("document.querySelector('#provider').value"),'harness');
  await wait(300);
  if(process.env.STUDIO_SCREEN)fs.writeFileSync(process.env.STUDIO_SCREEN+'.job.png',(await win.capturePage()).toPNG());
  await studio("document.querySelector('#runJob').click()");
  await until(()=>!!releaseDrawing);
  assert(await studio("!document.querySelector('#generator').open&&document.querySelector('#taskSummary progress').offsetWidth>0"));
  await wait(200);
  if(process.env.STUDIO_SCREEN)fs.writeFileSync(process.env.STUDIO_SCREEN+'.active.png',(await win.capturePage()).toPNG());
  await click('#contents [data-do=generate]');
  await until(()=>studio("document.querySelector('#generator').open&&!document.querySelector('#runJob').disabled"));
  await click('#runJob');
  await click('#taskSummary');
  assert(await studio("document.querySelector('#taskHistory').open&&!!document.querySelector('#taskList [data-state=running] button')"));
  assert.match(await studio("document.querySelector('#taskSummary').textContent"),/1 queued/);
  await click('#taskList [data-state=queued] button');
  await ready('#taskList [data-state=cancelled]');
  await click('#closeTasks');
  await click('#project');
  await click('#results [data-id=R22]');
  await click('#binder .handle');
  await main("window.ghostShellApp.switchTab('tab-shelldex')");
  releaseDrawing();
  await finished();
  await main("window.ghostShellApp.switchTab('tab-studio')");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Shell Binder');
  assert.match(await studio("document.querySelector('#project').textContent"),/Brio/);
  assert.equal(drawings.length,1);
  await click('#taskSummary');
  await click('#taskList [data-state=done] button');
  console.log('PASS generation continues across tabs and opens the saved result on request');
  assert.equal(await studio("document.querySelector('#jobMessage').textContent"),'');
  assert(await studio("document.querySelector('#contents [data-do=version]')!==null"));
  const original=await studio("document.querySelector('#contents .full img').dataset.art");
  await until(()=>studio("document.querySelector('#wardrobe .nodeBody img')?.naturalWidth===5"));
  await history();
  await edit('#checkpoint input','Warm palette');
  await click('#checkpoint button');
  await ready('#timeline button[data-id="3"]');
  console.log('PASS named version saved alongside automatic checkpoints');
  await click('#wardrobe .handle');
  await click('#contents [data-do=branches]');
  await until(()=>studio("document.querySelectorAll('#branches .branchVariants img').length===5 && [...document.querySelectorAll('#branches .branchVariants img')].every(img=>img.naturalWidth===5)"));
  await click('.branchSheet[data-number="1"] [data-design="2"]');
  await edit('#branchFeedback','Blue trim');
  await generate(true);
  assert.equal(await studio("document.querySelector('#contents .full img').dataset.art"),original);
  assert(await studio("document.querySelector('[data-do=concept]').disabled"));
  await ready('#branches[open] .branchSheet[data-number="2"]');
  assert.equal(await studio("document.querySelectorAll('#branches .branchVariants button').length"),10);
  await click('.branchSheet[data-number="1"] [data-design="5"]');
  assert.equal(await studio("document.querySelector('#branchFeedback').value"),'');
  assert.notEqual(await studio("document.querySelectorAll('.branchSheet')[1].querySelector('img').dataset.art"),original);
  await click('.branchSheet[data-number="2"] [data-design="3"]');
  await click('#branchCommit');
  await until(()=>studio("document.querySelector('#contents .full img')?.naturalWidth>0"));
  await click('[data-do=concept]');
  assert.equal(await step(),'structure');
  await generate();
  console.log('PASS refinement and concept selection');
  await click('[data-do=advance]');
  assert.equal(await step(),'book');
  await click('.lb-choose');
  await click('.lb-primary[data-do=sheet]');
  assert.equal(await step(),'sheet');
  await generate();
  assert.equal(drawings.length,4);
  await ready('[data-do=approve]');
  assert.equal(await studio("document.querySelector('#title').textContent"),'Shell Review');
  const turnaround=await studio("document.querySelector('#contents .full img').dataset.art");
  await click('#creationSteps [data-id=wardrobe]');
  assert.equal(await studio("document.querySelector('#stageSelect').value"),'wardrobe');
  assert.equal(await studio("document.querySelector('[data-do=favorite][aria-pressed=true]').dataset.id"),'3');
  assert.equal(await step(),'sheet');
  await click('#creationSteps [data-id=sheet]');
  assert.equal(await studio("document.querySelector('#contents .full img').dataset.art"),turnaround);
  console.log('PASS structure through styled turnaround');
  await reload();
  assert.equal(await studio("document.querySelector('#sheet .hero img')?.dataset.art"),turnaround);
  assert.equal(await step(),'sheet');
  console.log('PASS reloaded local draft');
  await history();
  await click('#timeline button[data-id="3"]');
  await ready('#comparison[data-version="3"] #restoreVersion');
  assert.deepEqual(await studio("Array.from(document.querySelectorAll('.versionPair img'),el=>el.dataset.art)"),[original,turnaround]);
  await click('#restoreVersion');
  await ready('#notes');
  assert.equal(await studio("document.querySelector('.originalDirection').value"),'Amber coat');
  assert.equal(await studio("document.querySelector('#notes').value"),'','Restored sheet predates the feedback');
  assert.equal(await step(),'wardrobe');
  assert.equal(await studio("document.querySelector('#contents .full img').dataset.art"),original);
  await history();
  assert.match(await studio("document.querySelector('#timeline button').textContent"),/Before restoring v3/);
  await click('#branchVersion');
  await edit('#branch input','Autumn');
  await click('#branch button');
  await ready('#notes');
  assert.equal(await studio("document.querySelector('#project').textContent"),'Autumn');
  assert.equal(await studio("document.querySelector('#contents .full img').dataset.art"),turnaround);
  await click('#binder .handle');
  assert.equal(await studio("document.querySelector('[data-meta=slug]').value"),'autumn');
  assert(await studio("document.querySelector('[data-do=zip]').disabled"));
  await click('#outfits .handle');
  await edit('#outfit input','Winter');
  await click('#outfit button');
  assert.equal(await studio("document.querySelector('#contents .full img').dataset.art"),turnaround);
  await click('#review .handle');
  assert(await studio("!document.querySelector('[data-do=approve]')"),'Parent artwork cannot approve a new outfit');
  await click('#wardrobe .handle');
  await generate();
  assert.equal(drawings.length,5);
  console.log('PASS outfit uses the original sheet as a visual reference');
  await click('#project');
  assert.match(await studio("document.querySelector('#results').textContent"),/From Local study · v/);
  await studio("Array.from(document.querySelectorAll('#results .row')).find(row=>row.querySelector('b').textContent==='Local study').click()");
  assert.equal(await studio("document.querySelector('#wardrobe .nodeBody img').dataset.art"),original);
  console.log('PASS wardrobe, refinement, picks, structure, Look Book, turnaround, reload, comparison, restore and independent branch');
  await click('#tools [data-do=layout]');
  await reload('?shell=R22');
  await click('#sheet .handle');
  if(hd || fs.existsSync(path.join(renderer,'studio/media/R22.webp'))) {
    await until(()=>studio("document.querySelector('#contents .full img')?.naturalWidth>0"));
  } else {
    await until(()=>studio("document.querySelector('#contents .full .missing')?.textContent.includes('R22') || document.querySelector('#contents .full img')?.naturalWidth>0"));
  }
  await pageShot('turnaround');
  await click('#contents [data-do=review]');
  await pageShot('review');
  await click('#contents [data-do=binder]');
  await pageShot('binder');
  await click('#returnPage');
  assert.equal(await studio("document.querySelector('#title').textContent"),'Shell Review');
  await studio("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  assert.equal(await studio("document.querySelector('#title').textContent"),'Turnaround');
  await click('#returnPage');
  assert(await studio("document.querySelector('#panel').hidden&&!document.querySelector('#stage').inert"));
  for(const [key,selector] of Object.entries({loom:'#loom .handle',projects:'#project',sprites:'#sprites',outfits:'#outfits .handle',export:'.topActions [data-do=export]',help:'#tools [data-do=help]'})){
    await click(selector);
    await pageShot(key);
    await click('#returnPage');
  }
  console.log('PASS full-page editors, layout persistence, back stack, Escape and in-place layout switching');
  if(hd){
    await reload('?shell=R22');
    await until(()=>studio("document.querySelectorAll('#cards article').length===6 && document.querySelector('#project').textContent.includes('Brio')").catch(()=>false));
    await studio("document.querySelector('#review .handle').click()");
    await until(()=>studio("document.querySelector('#contents .full img')?.naturalWidth>0"));
    await click('[data-do=approve]');
    await click('#contents [data-do=loom]');
    await edit('#action','walk','change');
    // Brio's historical walk uses a single full-drawing sheet.
    await edit('#finish','original','change');
    await click('[data-id=motion][data-do=generate]');
    await until(()=>studio("document.querySelector('#generator').open&&!document.querySelector('#runJob').disabled"));
    await studio("document.querySelector('#runJob').click()");
    await until(()=>studio("document.querySelector('#taskSummary progress').value===2||document.querySelector('#taskSummary').dataset.state==='failed'"));
    assert.equal(await studio("document.querySelector('#taskSummary progress').max"),4);
    if(process.env.STUDIO_SCREEN){
      await wait(250);
      fs.writeFileSync(process.env.STUDIO_SCREEN+'.render.png',(await win.capturePage()).resize({width:1180}).toPNG());
    }
    await finished(1300);
    assert.equal(await studio("document.querySelector('#jobMessage').textContent"),'');
    await until(()=>studio("document.querySelector('.compare img')?.naturalWidth===1440"));
    assert(await studio("!!document.querySelector('[data-do=sign]')"));
    await pageShot('playback');
    await edit('#contacts','L1 R13');
    await click('#panel [data-do=layout]');
    assert.equal(await studio("document.querySelector('#contacts').value"),'L1 R13');
    await edit('#revision','Keep the contacts even.');
    await click('[data-do=iterate]');
    await ready('#finish');
    assert.equal(await studio("document.querySelector('#revision').value"),'Keep the contacts even.');
    await history();
    await until(()=>studio("document.querySelector('.versionPair img')?.naturalWidth===1440"));
    await until(()=>studio("document.querySelector('.versionPair section:last-child img')?.naturalWidth>0"));
    assert.match(await studio("document.querySelector('.versionPair').textContent"),/Checked.*walk-01.png.*Source drawings/s);
    if(process.env.STUDIO_SCREEN){
      await until(()=>studio("document.querySelector('#toast').hidden"));
      fs.writeFileSync(process.env.STUDIO_SCREEN+'.versions.png',(await win.capturePage()).toPNG());
      await main("window.ghostShellApp.applyTheme('CATPPUCCIN_DUSK')");
      await wait(400);
      fs.writeFileSync(process.env.STUDIO_SCREEN+'.dark.png',(await win.capturePage()).toPNG());
    }
    await click('#panel [data-do=layout]');
    await pageShot('history');
    await click('#restoreVersion');
    await until(()=>studio("document.querySelector('.compare img')?.naturalWidth===1440"));
    assert.equal(await studio("document.querySelector('#loom .visual img').dataset.art"),await studio("document.querySelector('.compare img').dataset.art"));
    assert(await studio("!!document.querySelector('[data-do=sign]')"));
    console.log('PASS checked walk restored after revision, without approving playback');
    await history();
    await click('#timeline button[data-id="4"]');
    await ready('#comparison[data-version="4"] #branchVersion');
    await click('#branchVersion');
    await click('#branch button');
    await click('#review .handle');
    await ready('[data-do=approve]');
    assert(await studio("!document.querySelector('.compare')"));
    console.log('PASS branching from a checked walk starts a new design review');
    console.log('PASS original Brio sheet, desktop ShellLoom job, checks and playback awaiting human approval');
  }
  console.log('PASS desktop bridge and draft generation');
  console.log('PASS sidebar, lazy Shell Atelier, Look Book, 4× plan, tab return and approval gate',size);
  win.destroy();
}
app.whenReady().then(run).then(()=>app.exit(0)).catch(err=>{console.error(err);app.exit(1);});
