'use strict';

const { computeVirtualDesktopTopology } = require('../../../desktop_electron/renderer/js/physics/display_topology');

// With separate Spaces, macOS clips a spanning panel to one screen. A panel
// owns only its local actors. The dashboard still sees the complete crew.
class DisplayPanels {
  constructor(screen, separate = process.platform === 'darwin') {
    this.screen = screen;
    this.separate = separate;
    this.panels = new Map();
  }

  target(dashboard, atCursor = false) {
    if (!this.separate) return 'desktop';
    if (!atCursor && dashboard && !dashboard.isDestroyed() && dashboard.isVisible() && !dashboard.isMinimized()) {
      const bounds = dashboard.getBounds();
      const point = this.screen.getCursorScreenPoint();
      if (point.x < bounds.x || point.x >= bounds.x + bounds.width ||
          point.y < bounds.y || point.y >= bounds.y + bounds.height) {
        return this.screen.getDisplayMatching(bounds).id;
      }
    }
    return this.screen.getDisplayNearestPoint(this.screen.getCursorScreenPoint()).id;
  }

  topology(id) {
    const all = this.screen.getAllDisplays();
    const display = this.separate && all.find(d => d.id === id);
    if (display) return computeVirtualDesktopTopology([display], display.id);
    const primary = this.screen.getPrimaryDisplay();
    return computeVirtualDesktopTopology(all, primary?.id);
  }

  add(id, win) {
    const panel = { id, win, shells: new Set(), drops: new Map(), ready: false };
    this.panels.set(id, panel);
    return panel;
  }

  forSender(sender) {
    for (const panel of this.panels.values()) {
      if (!panel.win.isDestroyed() && panel.win.webContents === sender) return panel;
    }
  }

  owner(shellId) {
    for (const panel of this.panels.values()) {
      if (panel.shells.has(shellId)) return panel;
    }
  }

  broadcast(message, except) {
    for (const {win} of this.panels.values()) {
      if (!win.isDestroyed() && win.webContents !== except) win.webContents.send('overlay-message', message);
    }
  }

  sync(panel) {
    const {win, shells, drops} = panel;
    if (win.isDestroyed()) return;
    if (panel.ready) {
      win.webContents.send('overlay-message', {
        type: 'sync-deployed-shells', deployedShells: [...shells], drops: Object.fromEntries(drops)
      });
      drops.clear();
    }
    if (!shells.size) win.hide();
  }

  assign(panel, shellId, drop) {
    const old = this.owner(shellId);
    if (old && old !== panel) this.remove(old, shellId);
    panel.shells.add(shellId);
    if (drop) panel.drops.set(shellId, drop);
  }

  remove(panel, shellId) {
    panel.shells.delete(shellId);
    panel.drops.delete(shellId);
    this.sync(panel);
  }

  // Only the system cursor identifies the destination. A renderer cannot
  // supply a global coordinate, another panel's shell or a destination ID.
  destination(sender, shellId) {
    const source = this.forSender(sender);
    if (!this.separate || !source?.shells.has(shellId)) return null;
    const point = this.screen.getCursorScreenPoint();
    const display = this.screen.getDisplayNearestPoint(point);
    if (display.id === source.id) return null;
    return { id: display.id, x: point.x - display.bounds.x, y: point.y - display.bounds.y };
  }
}

module.exports = { DisplayPanels };
