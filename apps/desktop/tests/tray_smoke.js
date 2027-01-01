'use strict';

// Exercise the actual Tray click handler, sandboxed preload, desktop windows,
// individual controls and native secondary menu in a disposable profile.
const {app, Tray, BrowserWindow, nativeTheme} = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ghost-tray-'));
app.setPath('userData',temp);
process.env.GHOSTSHELL_SETTINGS_PATH = path.join(temp,'test.json');
const out = process.env.GHOSTSHELL_TRAY_CAPTURES;
let tray;
const original = Tray.prototype.setImage;
Tray.prototype.setImage = function (...args) {
  tray = this;
  return original.apply(this,args);
};
app.on('web-contents-created', (_e, wc) => wc.on('console-message', e => {
  if (e.level >= 2 && wc.getURL().endsWith('/tray.html')) console.log('[tray]',e.message);
}));
require('../main');

const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const windowFor = file => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/'+file+'.html'));
const wait = async (test,label) => {
  for (let i=0; i<235; i++) {
    if (await test()) return;
    await sleep(label === 'visible menu' ? 10 : 80);
  }
  if (popup()) console.log('Menu at timeout',popup().isFocused(),await js('[document.hasFocus(),document.body.innerText]'));
  throw Error('Timed out waiting for '+label);
};
const popup = () => {const w = windowFor('tray'); return w?.isVisible() ? w : null;};
const js = code => popup().webContents.executeJavaScript(code);
const click = selector => js('document.querySelector('+JSON.stringify(selector)+').click()');
const capture = async name => {
  await js(`Promise.all([...document.images].filter(img=>img.getBoundingClientRect().top<innerHeight && img.offsetWidth).map(img=>img.decode().catch(()=>{})))`);
  await sleep(160);
  const info = await js(`[document.body.innerText.slice(0,210),innerHeight,document.body.scrollHeight,
    [...document.images].filter(img=>img.offsetWidth && img.getBoundingClientRect().top<innerHeight && !img.naturalWidth).length,document.body.scrollWidth,innerWidth]`);
  console.log(name, JSON.stringify(info));
  if (out) fs.writeFileSync(path.join(out,'tray-'+name+'.png'),(await popup().webContents.capturePage()).toPNG());
  assert.equal(info[3],0);
  assert.equal(info[4],info[5]);
  assert.equal(info[1],info[2]);
};
const open = async () => {
  await sleep(250);
  const start = Date.now();
  tray.emit('click',{},tray.getBounds());
  const host = Date.now() - start;
  await wait(() => popup()?.isVisible() && js("!!document.getElementById('status').textContent"),'visible menu');
  console.log('open ms (host, total)',host,Date.now()-start);
};
async function deploy(name) {
  if (await js("document.querySelector('#picker').hidden")) await click('[data-action=picker]');
  await js(`document.querySelector('input').value=${JSON.stringify(name)}; document.querySelector('input').oninput()`);
  await click('#choices .primary');
  await wait(() => !popup(), 'deploy dismissal');
}
async function run() {
  // Loading can finish before the dashboard's first show takes focus.
  await wait(() => tray && windowFor('index')?.isVisible() && !windowFor('index').webContents.isLoading(), 'visible dashboard');
  await wait(() => windowFor('tray') && !windowFor('tray').webContents.isLoading(),'tray ready');
  // A synthetic Tray event does not activate the app like a native click.
  // Let the first dashboard key-window transition finish before opening the panel.
  const dashboard = windowFor('index');
  if (process.platform === 'darwin') app.focus({steal: true});
  dashboard.focus();
  dashboard.webContents.focus();
  await wait(() => dashboard.isFocused(), 'dashboard focus');
  nativeTheme.themeSource = 'dark';
  await open();
  await capture('empty');
  const top = await js(`Array.from(document.querySelectorAll('#home header button'),
    b => [b.dataset.action, b.offsetTop])`);
  assert.deepEqual(top.map(([action]) => action), ['dashboard', 'picker']);
  assert.equal(top[0][1], top[1][1]);
  assert.equal(await js("document.querySelectorAll('footer [data-action=dashboard]').length"), 0);
  await click('#home header [data-action=dashboard]');
  await wait(() => !popup() && dashboard.isFocused(), 'header opens the dashboard');
  await open();
  await deploy('GhostShell');
  await wait(() => windowFor('overlay') && !windowFor('overlay').webContents.isLoading(), 'overlay');
  await open();
  await capture('solo');
  await click('[data-action=picker]');
  await capture('deploy');
  assert.ok(await js("document.querySelector('#picker header [data-action=dashboard]').offsetWidth"));
  await js("document.querySelector('input').value='no-match-xyz';document.querySelector('input').oninput()");
  assert.equal(await js("document.querySelectorAll('#choices .primary').length"), 0);
  await js("document.querySelector('input').value=''; document.querySelector('input').oninput()");
  const milk = await js("document.querySelector('#choices').innerText.includes('Milk')");
  await deploy(milk ? 'Milk' : 'Cyra');
  await open();
  await wait(() => js("document.querySelectorAll('#crew .primary:enabled').length===2"), 'duo');
  await capture('dark');
  assert.ok(await js("document.querySelectorAll('#crew .recall').length===2"));
  assert.ok(await js("document.querySelectorAll('#bulk button:not([hidden])').length===2"));
  const tabs = await windowFor('index').webContents.executeJavaScript("Array.from(window.ghostShellApp.deployedShells)");
  assert.equal(tabs.length,2);
  const liveHeader = () => windowFor('index').webContents.executeJavaScript(
    "[document.getElementById('liveCrewCount').textContent, document.getElementById('btnDeployTop').textContent.trim()]");
  assert.deepEqual(await liveHeader(), ['2 Deployed', 'Recall all']);
  assert.equal(await windowFor('overlay').webContents.executeJavaScript(
    "document.querySelectorAll('.wing-spine-col .wing-rail-btn').length"), 3);
  nativeTheme.themeSource = 'light';
  await capture('light');
  await click('#visibility');
  await wait(() => !windowFor('overlay').isVisible(),'hidden crew');
  await capture('hidden');
  assert.ok(await js("document.getElementById('status').textContent==='2 hidden'"));
  await click('#visibility');
  await wait(() => windowFor('overlay').isVisible(),'restored crew');
  await click('#crew .row:first-child .primary');
  await wait(() => !popup() && windowFor('overlay').webContents.executeJavaScript(
    "window.ghostShellOverlay.actionDock.isVisible && window.ghostShellOverlay.companionManager.activeCompanionId === 'ghostshell_shimeji'"), 'named controls');
  await open();
  await click('#crew .recall');
  await wait(() => js("document.querySelectorAll('#crew .recall').length===1"),'single recall');
  await wait(async () => (await liveHeader())[0] === '1 Deployed', 'single companion count');
  let menu;
  tray.popUpContextMenu = m => { menu=m; };
  tray.emit('right-click');
  assert.ok(!popup());
  const companion = menu.items.find(i => i.label === (milk ? 'Milk' : 'Cyra'));
  assert.deepEqual(companion.submenu.items.map(i => i.label), ['Open controls','Recall ' + companion.label]);
  menu.items.find(i => i.label === 'Recall all companions').click();
  await open();
  assert.ok(await js("document.querySelector('#bulk').hidden && !document.querySelector('#starters').hidden"));
  await wait(async () => (await liveHeader())[0] === '', 'empty crew count');
  await wait(() => popup()?.isFocused() && js('document.hasFocus()'), 'keyboard focus');
  // Wait for the reused panel's first painted frame before injecting a native key.
  await js('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
  const keys = popup().webContents;
  keys.sendInputEvent({type:'keyDown', keyCode:'Escape'});
  keys.sendInputEvent({type:'keyUp', keyCode:'Escape'});
  await wait(() => !popup(),'Escape');
  await open();
  await click('[data-action=settings]');
  await wait(() => windowFor('index').webContents.executeJavaScript("window.ghostShellApp.currentTab === 'tab-settings'"), 'settings');
  console.log('PASS tray');
}
app.whenReady().then(run).then(()=>app.quit()).catch(err => {
  console.error(err);
  app.exit(1);
});
