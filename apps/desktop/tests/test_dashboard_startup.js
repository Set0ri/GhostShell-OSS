'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

test('the dashboard shows navigation before cards and respects the saved theme', async t => {
  global.window = {};
  t.after(() => { delete global.window; });
  const { GhostShellApp } = require('../renderer/js/app');

  for (const [settings, expected] of [
    [{}, 'CATPPUCCIN_DUSK'],
    [{ theme: 'GOOGLE_LIGHT', rail_collapsed: false }, 'GOOGLE_LIGHT']
  ]) {
    window.ghostShellApi = { getSettings: async () => settings };
    const app = new GhostShellApp();
    const order = [];
    app.nav = { render: () => order.push('navigation') };
    app.wardrobe = { render: () => order.push('collection') };
    for (const part of ['header', 'stage', 'chat', 'profile', 'dossierModal', 'resizer', 'tutorialModal']) {
      app[part] = null;
    }
    await app.init();
    assert.equal(app.currentTheme, expected);
    assert.equal(app.nav.isCollapsed, settings.rail_collapsed ?? true);
    assert.deepEqual(order, ['navigation', 'collection']);
  }
});
