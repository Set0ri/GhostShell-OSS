'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');

const page = path.join(__dirname, '../renderer/tray.html');

// Electron supplies the screen, work area and tray rectangle in DIP. The
// Windows overflow flyout can sit inside the work area, away from its edge.
function panelBounds(anchor, area, requestedHeight) {
  const gap = 6;
  const width = Math.min(344, area.width - gap * 2);
  const height = Math.min(620, Math.ceil(requestedHeight), area.height - gap * 2);
  const clamp = (n, lo, hi) => Math.round(Math.max(lo, Math.min(n, hi)));
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const midX = anchor.x + anchor.width / 2;
  const midY = anchor.y + anchor.height / 2;
  let x = midX - width / 2;
  let y = midY > area.y + area.height / 2 ? anchor.y - height - gap : anchor.y + anchor.height + gap;
  if (midX < area.x || midX > right) {
    x = midX < area.x ? area.x + gap : right - width - gap;
    y = midY - height / 2;
  }
  return {
    width, height, x: clamp(x, area.x + gap, right - gap - width),
    y: clamp(y, area.y + gap, bottom - gap - height)
  };
}

function nativeMenu(state, run) {
  const action = (label, name, args, enabled = true) =>
    ({ label, enabled, click: () => run(name, args) });
  const sep = {type:'separator'};
  const {crew, starters, hidden} = state;
  const label = id => crew.find(c => c.id === id)?.name.replaceAll('&', '&&') || '';
  const members = crew.map(c => ({
    label: label(c.id),
    submenu: [
      action('Open controls', 'controls', c.id, c.ready),
      action('Recall ' + label(c.id), 'recall', c.id)
    ]
  }));
  return [
    action('Show Dashboard', 'dashboard'),
    action('Browse Shelldex', 'shelldex'), sep,
    ...(members.length <= 4 ? members : [{
      label: crew.length + (hidden ? ' hidden' : ' on desktop'), submenu: members
    }]),
    ...(starters.length ? [action(starters.length === 1
      ? 'Deploy ' + state.available.find(c => c.id === starters[0]).name.replaceAll('&', '&&')
      : 'Deploy starter crew', 'deploy', starters)] : []),
    ...(crew.length ? [
      action(hidden ? 'Show companions' : 'Hide companions', 'visibility', !hidden),
      action('Recall all companions', 'recall-all', crew.map(c => c.id))
    ] : []),
    sep, action('Settings…', 'settings'), action('Quit GhostShell', 'quit')
  ];
}

class TrayPanel {
  constructor({BrowserWindow, screen, ipcMain}, snapshot, action, fallback) {
    Object.assign(this, { BrowserWindow, screen, snapshot, action, fallback });
    ipcMain.on('tray-command', (event, name, value) => {
      const wc = this.win?.webContents;
      if (!this.active || !wc || event.sender !== wc || event.senderFrame !== wc.mainFrame ||
          event.senderFrame.url !== pathToFileURL(page).href) return;
      if (name === 'size') {
        if (!Number.isFinite(value) || value < 100) return;
        const bounds = panelBounds(this.anchor, this.area, value);
        this.win.setBounds(bounds);
        if (!this.win.isVisible()) {
          this.win.show();
          this.win.focus();
          this.win.webContents.focus();
        }
      } else if (name === 'close') this.close();
      else if (this.win.isVisible()) this.action(name, value);
    });
  }

  refresh(reset = false) {
    if (this.active && this.loaded) this.win.webContents.send('tray-state', this.snapshot(), reset);
  }

  close() {
    this.active = false;
    if (this.win && !this.win.isDestroyed()) this.win.hide();
  }

  destroy() {
    this.active = false;
    const win = this.win;
    this.win = null;
    this.loaded = false;
    if (win && !win.isDestroyed()) win.destroy();
  }

  toggle(bounds) {
    if (this.active) return this.close();
    // On Windows a click on the icon can blur the panel before the click
    // event reaches Tray. Treat the two events as a single dismissal.
    if (Date.now() - this.lastBlur < 160) return;
    this.anchor = bounds?.width && bounds?.height ? bounds :
      {...this.screen.getCursorScreenPoint(), width:0, height:0};
    const point = {x: Math.round(this.anchor.x + this.anchor.width / 2),
      y: Math.round(this.anchor.y + this.anchor.height / 2)};
    this.area = this.screen.getDisplayNearestPoint(point).workArea;
    this.active = true;
    if (this.win) this.refresh(true);
    else this.prepare();
  }

  // Build the sandbox once. Reusing it avoids a Chromium process launch and
  // a flash of the previous layout on every menu click.
  prepare() {
    if (this.win) return;
    const mac = process.platform === 'darwin';
    const win = this.win = new this.BrowserWindow({
      width:344, height:300,
      frame:false, transparent:true, show:false, resizable:false, movable:false,
      minimizable:false, maximizable:false, fullscreenable:false, skipTaskbar:true,
      alwaysOnTop:true, hasShadow:true, backgroundColor:'#00000000',
      ...(mac && {type:'panel', acceptFirstMouse:true, hiddenInMissionControl:true}),
      webPreferences: {preload:path.join(__dirname,'tray_preload.js'),
        sandbox:true, contextIsolation:true, nodeIntegration:false}
    });
    if (mac) {
      win.setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:true});
      win.setAlwaysOnTop(true, 'screen-saver', 1);
    }
    win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.on('blur', () => {
      if (!this.active || win !== this.win) return;
      this.lastBlur = Date.now();
      this.close();
    });
    win.on('closed', () => {
      if (this.win === win) this.destroy();
    });
    const fail = () => {
      if (this.win !== win) return;
      const active = this.active;
      this.destroy();
      if (active) this.fallback();
    };
    win.webContents.on('render-process-gone', fail);
    win.loadFile(page).then(() => {
      if (this.win !== win) return;
      this.loaded = true;
      this.refresh(true);
    }).catch(fail);
  }
}

module.exports = { panelBounds, nativeMenu, TrayPanel };
