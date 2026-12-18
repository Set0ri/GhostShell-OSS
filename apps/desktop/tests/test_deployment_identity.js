'use strict';

const assert = require('node:assert/strict');
const { OverlayApp } = require('../renderer/js/overlay_app');

function testDeploymentPulse() {
  global.window = {};
  const { WardrobeComponent } = require('../renderer/js/components/wardrobe');
  const grid = Object.create(WardrobeComponent.prototype);
  const deployed = new Set(['restored']);
  grid.app = {deployedShells: deployed};
  const pulses = [];
  const arc = {animate() { const animation = {}; pulses.push(animation); return animation; }};
  const card = {querySelectorAll: () => [arc, arc]};
  const timeline = {currentTime: 1000};
  const previous = {document: global.document, matchMedia: global.matchMedia};
  try {
    global.document = {timeline};
    global.matchMedia = () => ({matches: false});
    grid._syncDeploymentTimes();
    grid._pulseDeployment(card, 'restored');
    assert.equal(pulses.length, 0);
    deployed.add('new');
    grid._syncDeploymentTimes();
    grid._pulseDeployment(card, 'new');
    timeline.currentTime += 200;
    grid._syncDeploymentTimes();
    grid._pulseDeployment(card, 'new');
    assert.deepEqual(pulses.map(p => p.startTime), [1000, 1000, 1000, 1000],
      'XP updates retain the original deployment time for both arcs');
    timeline.currentTime += 2000;
    grid._pulseDeployment(card, 'new');
    global.matchMedia = () => ({matches: true});
    deployed.add('quiet');
    grid._syncDeploymentTimes();
    grid._pulseDeployment(card, 'quiet');
    assert.equal(pulses.length, 4, 'Expired and reduced-motion signals stay still');
  } finally {
    Object.assign(global, previous);
    delete global.window;
  }
}

async function testDeploymentIdentity() {
  const app = new OverlayApp();
  const manager = app.companionManager;
  app.speechBubble = null;

  // Model a dashboard that has seen new packs since the overlay started.
  const slugs = ['late_first', 'late_second', 'late_recalled', 'late_removed'];
  const shells = slugs.map(slug => ({
    slug, id: slug + '_shimeji', installed: true, packSource: 'installed'
  }));
  const [first, second, recalled, removed] = shells;
  let reads = 0;
  const cleared = [];
  global.window = {
    innerWidth: 1440, innerHeight: 900,
    ghostShellApi: {
      async listShellModules() {
        reads++;
        return { shells, installedPackDirs: slugs, strictInstalledPackDirs: slugs };
      },
      async recallShell(id) { cleared.push(id); }
    }
  };
  const deploy = shellId => app.handleDashboardMessage({ type: 'deploy-shell', shellId });
  const sync = deployedShells => app.handleDashboardMessage({ type: 'sync-deployed-shells', deployedShells });
  try {
    deploy(first.id);
    assert.equal(manager.companions.size, 0, 'never show a substitute while loading');
    sync([first.id, second.id, removed.id]);
    sync([first.id, second.id]);
    deploy(recalled.id);
    app.handleDashboardMessage({ type: 'recall-shell', shellId: recalled.id });
    await manager.catalogRefresh;

    assert.equal(reads, 1, 'only one catalog read for concurrent requests');
    assert.deepEqual([...manager.companions.keys()], [first.id, second.id]);
    for (const { id, slug } of [first, second]) {
      const actor = manager.companions.get(id);
      assert.equal(actor.id, id);
      assert.equal(actor.shell.id, id);
      assert.equal(actor.shell.assetDir, slug);
      assert.ok(actor._baseAssetDir().endsWith('/packs/installed/' + slug));
    }
    assert.deepEqual(cleared, []);

    sync([]);
    deploy('unknown_pack_shimeji');
    await manager.catalogRefresh;
    assert.equal(reads, 2, 'an unknown ID should only retry once');
    assert.deepEqual(cleared, ['unknown_pack_shimeji']);
    assert.equal(manager.companions.size, 0);

    deploy('toko_shimeji');
    assert.equal(manager.getActiveCompanion().shell.id, 'toko_shimeji');
    deploy('aria_shimeji');
    assert.deepEqual([...manager.companions.keys()], ['toko_shimeji'], 'legacy Aria ID reuses Toko Classic');
    assert.equal(reads, 2, 'known shells deploy synchronously');
  } finally {
    manager.destroy();
    delete global.window;
  }
}

testDeploymentPulse();
testDeploymentIdentity().then(() => console.log('Deployment identity passed')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
