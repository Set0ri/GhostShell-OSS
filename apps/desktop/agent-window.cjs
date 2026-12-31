'use strict';
const {app,BrowserWindow,screen} = require('electron');
const path = require('node:path');
if (!process.send) throw Error('Start this window through the GhostShell MCP server.');
let win, idleTimer, state, idleURL;
process.on('disconnect',()=>app.quit());
app.on('window-all-closed',()=>app.quit());
app.setName('GhostShell Agent');
const ready=app.whenReady().then(async()=>{
  app.dock?.hide();
  win=new BrowserWindow({width:286,height:244,transparent:true,show:false,
    frame:false,alwaysOnTop:true,skipTaskbar:true,hasShadow:false,resizable:false,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,partition:'ghostshell-agent'}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_wc,_request,reply)=>reply(false));
  await win.loadFile(path.join(__dirname,'renderer/agent.html'));
});
function move(corner) {
  const box=screen.getPrimaryDisplay().workArea;
  const [w,h]=win.getSize();
  win.setPosition(box.x+Math.max(0,corner.endsWith('right')?box.width-w-12:12),
    box.y+Math.max(0,corner.startsWith('top')?12:box.height-h-12));
}
// Only structured values cross this boundary. The page has no Node bridge.
const display=data=>win.webContents.executeJavaScript('window.renderShell('+JSON.stringify(data)+')');
process.on('message',async command=>{
  try {
    await ready;
    if (command.name==='shell_move') move(command.corner);
    if (command.name==='shell_say') await display({text:command.text});
    if (command.url) {
      clearTimeout(idleTimer);
      await display({url:command.url,reset:command.name==='shell_deploy'});
      state={id:command.id,action:command.action,...(command.form ? {form:command.form} : {})};
      idleURL=command.idleURL;
      if (command.name==='shell_deploy') {
        move(command.corner || 'bottom-right');
        win.showInactive();
      } else if (command.action!=='idle') {
        idleTimer=setTimeout(async()=>{
          if (!win.isDestroyed()) {
            state.action='idle';
            await display({url:idleURL});
          }
        },command.seconds ? command.seconds*1000 : command.durationMs || 3000);
      }
    }
    if (process.connected) process.send({...state,deployed:win.isVisible(),bounds:win.getBounds()});
  } catch { if(process.connected) process.send({error:'Could not render this companion. Check its GIF and the desktop session.'}); }
});
