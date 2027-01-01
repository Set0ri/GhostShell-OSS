'use strict';

const {distinctNames} = require('../renderer/js/components/swarm_stage');

class TrayCrew {
  constructor(services) {
    Object.assign(this, services);
    this.hidden = false;
  }

  open() {
    this.notice = '';
    this.catalog = this.library();
  }

  membershipChanged() {
    if (!this.live.size) this.hidden = false;
    this.notice = '';
    this.refresh();
  }

  snapshot() {
    const {items, top} = this.catalog;
    const rows = new Map(items.map(c => [c.id,c]));
    for (const id of this.live) if (!rows.has(id)) rows.set(id, this.describe(id));
    const names = distinctNames([...rows.values()]);
    const row = id => ({id, name:names.get(id), image:rows.get(id).image});
    const crew = [...this.live].map(id => {
      const panel = this.displays.owner(id);
      return {...row(id), display:panel?.id, ready:!!panel?.ready};
    });
    return {
      crew, notice:this.notice, hidden:this.hidden,
      starters:top.filter(id => !this.live.has(id)),
      available:items.filter(c => !this.live.has(c.id)).map(c => row(c.id))
    };
  }

  visibility(hidden) {
    if (this.hidden === hidden || !this.live.size) return;
    this.hidden = hidden;
    for (const {win, shells} of this.displays.panels.values()) {
      if (win.isDestroyed() || !shells.size) continue;
      if (hidden) win.hide();
      else win.showInactive();
    }
    this.refresh();
  }

  run(command, value) {
    const stale = () => {
      this.open();
      this.notice = 'The crew changed. Choose again.';
      this.refresh();
    };
    this.notice = '';
    switch (command) {
      case 'settings':
      case 'dashboard':
      case 'shelldex':
        this.close();
        this.dashboard(command === 'dashboard' ? null : 'tab-' + command);
        break;
      case 'visibility':
        if (typeof value === 'boolean') this.visibility(value);
        break;
      case 'controls': {
        const panel = this.displays.owner(value);
        if (!panel?.ready || panel.win.isDestroyed()) return stale();
        this.visibility(false);
        this.close();
        panel.win.webContents.send('overlay-message', {type:'show-dock', shellId:value});
        break;
      }
      case 'deploy': {
        if (!Array.isArray(value) || !value.length || value.length > 3 ||
            new Set(value).size !== value.length) return;
        const {items} = this.library();
        if (value.some(id => this.live.has(id) || !items.some(c => c.id === id))) return stale();
        this.visibility(false);
        this.close();
        this.deploy(value);
        break;
      }
      case 'recall':
        if (!this.live.has(value)) return stale();
        this.recall(value);
        break;
      case 'recall-all':
        if (!Array.isArray(value) || value.length !== this.live.size ||
            new Set(value).size !== value.length || value.some(id => !this.live.has(id))) return stale();
        this.recallAll();
        break;
      case 'quit':
        this.close();
        this.quit();
        break;
    }
  }
}

module.exports = { TrayCrew };
