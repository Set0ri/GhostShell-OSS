'use strict';

// Run with npm run test:workspace. Use the real renderers in a hidden, in-memory
// session. Only the native bridge is stubbed, so no shells or settings are saved.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const { checkIconMotion, checkIconEntrances, checkIconBehaviors, checkDockMotion, checkDockMotionStopped } = require('./icon_motion');
const desktop = path.resolve(__dirname, '..');
const assets = fs.readdirSync(path.join(desktop, '../../assets/characters'));
const imported = path.join(desktop, '../../packs/local_imported');
const packs = fs.existsSync(imported) ? fs.readdirSync(imported) : [];
const { readPackClips, readPackMotion, readPackManifest } = require('../pack_clips.js');
const installedRoot = path.join(desktop, '../../packs/installed');
const installed = fs.existsSync(installedRoot)
  ? fs.readdirSync(installedRoot).filter(slug => fs.existsSync(path.join(installedRoot, slug, 'idle.gif'))) : [];
const extra = installed.map(slug => {
  const dir = path.join(installedRoot, slug);
  const manifest = readPackManifest(dir);
  const clips = readPackClips(dir, manifest);
  return { slug, id: slug + '_shimeji', name: slug, shortName: slug, packSource: 'installed', installed: true,
    assetBasePath: '../../../packs/installed/' + slug, capabilities: { clips, motion: readPackMotion(dir, manifest, clips) } };
});
// Exercise real form selection when the optional Oden and Milk packs are present.
for (const slug of ['nightlight_pastoral_hd', 'milk_pastoral_hd']) {
  if (!packs.includes(slug)) continue;
  const dir = path.join(desktop, '../../packs/local_imported', slug);
  const manifest = readPackManifest(dir);
  const clips = readPackClips(dir, manifest);
  extra.push({ slug, id: slug + '_shimeji', name: manifest.name, shortName: manifest.name,
    packSource: 'local_imported', installed: true, assetBasePath: '../../../packs/local_imported/' + slug,
    catalogDownloads: slug === 'milk_pastoral_hd' ? 0 : 1234,
    capabilities: { clips, motion: readPackMotion(dir, manifest, clips) } });
}
const id = 'ghostshell_shimeji';
const replies = {
  'preview-shell-action': 'data:image/gif;base64,' + fs.readFileSync(path.join(desktop, '../../assets/characters/ghostshell/wave.gif')).toString('base64'),
  'install-shell-module': {success: true, ok: true, slug: 'automata_blade'},
  'browse-shelldex': {offline:true, packs:[
    {name:'Daybreak', slug:'automata_blade', installed:false, localPreview:true, author:'Local example', sizeBytes:1500000,
      status:'Approved', tags:['paper'], actions:['wave','walk','cheer'], downloads:4,
      rangeActions:['wave','walk'], generation:{image_model:'Example A'}},
    {name:'Nightfall', slug:'rubber_pirate', status:'Playback pending', localPreview:true, installed:true, sizeBytes:1200000},
    ...['navy','pink'].flatMap(color => {
      const slug = 'orbi_' + color;
      const name = color === 'navy' ? 'Orbi Navy' : 'Orbi Pink';
      const base = {slug, name, included:true, installed:true};
      const hd = {slug:slug + '_3x', name:name + (color === 'navy' ? ' · Blue Hour' : ' · Sugar Orbit'),
        installed:true, sizeBytes:53000000};
      return installed.includes(hd.slug) ? [base, hd] : [base];
    })
  ]},
  'get-available-characters': [...assets, ...packs, ...installed],
  'list-shell-modules': {
    availableDirs: [...assets, ...packs, ...installed], localImportedPackDirs: packs,
    installedPackDirs: [...packs, ...installed], strictInstalledPackDirs: installed,
    shells: [...require('../../../packs/registry.json').shells, ...extra]
  },
  'get-deployed-shells': [],
  'deploy-shell': { ok: true },
  'recall-shell': { ok: true },
  'get-settings': { tutorial_intro_seen: true, active_shell_id: id, auto_item_spawns_enabled: false },
  'physical-policy': require('../../../shared/behavior/policy.json'),
  'component-surfaces': null,
  'window-is-maximized': false,
  'window-get-bounds': { x: 0, y: 0, width: 1180, height: 780 },
  'get-display-topology': {},
  'sensory-get-permissions': { privacyShieldPaused: false },
  'save-settings': { ok: true }
};
if (process.argv.includes('--body-only')) {
  const { CompanionRuntime } = require('../companion_runtime.cjs');
  const runtime = new CompanionRuntime(process.env.GHOSTSHELL_TEST_HOST);
  ipcMain.handle('physical-plan', (_, input) => runtime.plan(input));
}
const swarmRequests = [];
const evolutionRequests = [];
ipcMain.on('shell-evolution', (_, request) => {
  if (request.action === 'start') evolutionRequests.push(request.id);
});
const appearanceWrites = [];
for (const channel of Object.keys(replies)) ipcMain.handle(channel, (_, arg) => {
  if (channel === 'install-shell-module' && (arg?.slug !== 'automata_blade' || arg.height !== 720)) {
    throw Error('The pack and its selected resolution must reach the installer');
  }
  if (channel === 'deploy-shell' || channel === 'recall-shell') swarmRequests.push([channel, arg]);
  if (channel === 'save-settings' && (arg?.theme || arg?.lighting_enabled !== undefined)) appearanceWrites.push(arg);
  return replies[channel];
});

const { checkDashboardChat, checkShellControls, checkComposer, checkVisionControls, checkContextActions, mockBridge } = require('./shell_controls');
const verifyBridge = mockBridge(ipcMain);
ipcMain.handle('sensory-set-privacy-shield', (_, { paused }) => ({ success: true, privacyShieldPaused: paused }));
const permissionRequests = [];
ipcMain.handle('sensory-set-permission', (_, request) => {
  permissionRequests.push(request.state);
  return request.state === 'DENIED' ? { success: true } : { success: false, error: 'Test declined' };
});
let dropRequests = 0;
ipcMain.on('broadcast-to-overlay', (_, request) => {
  if (request.type === 'spawn-item') dropRequests++;
});

async function checkCollectionSizes({ check, byId, checkWidth, checkStage }) {
  const hub = window.ghostShellApp;
  const original = hub.currentShellId;
  const group = byId('collectionPreviewSize');
  const small = group.querySelector('[data-size="compact"]');
  const large = group.querySelector('[data-size="large"]');
  const grid = byId('wardrobeGrid');
  const card = grid.querySelector('.pastel-shell-card');
  function checkCardLayout() {
    const offsets = new Set();
    for (const tile of grid.querySelectorAll('.pastel-shell-card')) {
      const bounds = tile.getBoundingClientRect();
      const info = tile.querySelector('.card-info-btn').getBoundingClientRect();
      offsets.add([bounds.right - info.right, bounds.bottom - info.bottom].map(px => px.toFixed(1)).join());
      const badge = tile.querySelector('.growth-badge');
      if (!badge) continue;
      const name = tile.querySelector('.card-top-bar .card-shell-name');
      const title = name.getBoundingClientRect();
      const meter = badge.getBoundingClientRect();
      check(name.nextElementSibling === badge && meter.left >= title.right && meter.top < title.bottom &&
        meter.bottom > title.top && meter.right <= bounds.right && badge.querySelector('.growth-track').offsetWidth,
        'the level and XP bar sit beside the shell name');
      const stat = tile.querySelector('.card-footer-meta .card-shell-stat');
      const shell = hub.companions.find(s => s.id === tile.dataset.shellId);
      check(stat.offsetWidth && stat.scrollWidth <= stat.clientWidth, 'evolving cards keep downloads in the footer');
      if (shell.catalogDownloads != null) {
        check(stat.textContent.trim() === getShellFeedMeta(shell).downloadsCompact, 'evolving cards show published downloads');
      }
    }
    check(offsets.size === 1, 'About must have one bottom-right position per grid size, got ' + [...offsets].join(' / '));
  }
  const columns = () => getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const size = el => parseFloat(getComputedStyle(el).width);
  const sprite = card.querySelector('.card-static-img');
  const compact = size(sprite), count = columns();
  check(small.getAttribute('aria-pressed') === 'true' && compact === (innerHeight <= 640 ? 72 : 84), 'compact previews use the available tile height');
  checkCardLayout();
  large.click();
  checkCardLayout();
  check(large.getAttribute('aria-pressed') === 'true' && small.getAttribute('aria-pressed') === 'false',
    'large preview button shows selection');
  check(columns() < count && size(sprite) >= 152 && size(sprite) <= 216, 'large previews fit the grid and reduce columns');
  check(size(card.querySelector('.card-hover-idle-img')) === size(sprite), 'hover and rest previews match');
  const canvas = grid.querySelector('.card-static-canvas');
  if (canvas) check(size(canvas) === size(sprite), 'frozen GIFs enlarge with the rest of the collection');
  check(grid.querySelector('.pastel-shell-card') === card && hub.currentShellId === original, 'resize in place');
  checkWidth('wardrobeGrid', 'large collection');
  // Both selection and recall can still be greeting the user. Measure the
  // resting position after the finite gestures, leaving the sprite strip live.
  const gestures = byId('stageMascotImg').parentElement.getAnimations({ subtree: true })
    .filter(a => Number.isFinite(a.effect.getComputedTiming().endTime));
  await Promise.allSettled(gestures.map(a => a.finished));
  checkStage();
  small.click();
  check(columns() === count && size(sprite) === compact, 'compact previews restored');
}

async function checkHub({ check, byId, settle, checkStage }) {
  const hub = window.ghostShellApp;
  await settle(() => byId('stageIsland') && byId('workspaceShell')?.textContent);
  await byId('stageIsland').decode();
  checkStage();
  const pinned = ShellRoster.featuredIds.filter(id => hub.companions.some(s => s.id === id && window.isCompanionAssetAvailable(s)));
  const number = id => '#' + String(pinned.indexOf(id) + 1).padStart(3, '0');
  check(byId('stageDexNumber').textContent === number('ghostshell_shimeji'), 'initial catalog number');
  check(byId('stageShellName').textContent === 'GhostShell', 'pedestal omits the technical subtitle');
  byId('stageShellName').click();
  await settle(() => document.querySelector('.dex-local-card[open]'));
  check(document.querySelector('.dex-local-card').dataset.side === '0', 'pedestal name opens the front');
  document.querySelector('.dex-local-card').close();
  await settle(() => !document.querySelector('.dex-local-card'));
  check(byId('stageMascot').dataset.casing === 'adaptive', 'initial casing');
  for (const casing of ['alcove', 'adaptive']) {
    hub.stage.setCasing(casing);
    const mascot = byId('stageMascot');
    check(mascot.dataset.casing === casing && !mascot.querySelector('.pedestal-disc')?.getClientRects().length,
      casing + ' hero leaves the island surface clear');
    check(mascot.querySelector('.ground-shadow')?.offsetWidth > 0, casing + ' hero retains its contact shadow');
  }
  check(document.querySelectorAll('.nav-pill-btn[aria-current=page]').length === 1, 'current page');
  for (const id of ['settingsContainer', 'labsContainer', 'shelldexContainer']) {
    check(!byId(id).firstElementChild, id + ' waits for first use');
  }

  check(hub.wardrobe.activeCategory === 'Starters', 'the starter roster opens by default on a fresh profile');
  const starterCards = [...document.querySelectorAll('#wardrobeGrid [data-shell-id]')];
  const starters = starterCards.map(el => el.dataset.shellId);
  check(starters.slice(0, pinned.length).join() === pinned.join(), 'installed featured shells lead Starters');
  function checkDownloads(tiles) {
    for (const tile of tiles) {
      const shell = hub.companions.find(s => s.id === tile.dataset.shellId);
      const stat = tile.querySelector('.card-shell-stat');
      const expected = shell.catalogDownloads == null ? '0' : getShellFeedMeta(shell).downloadsCompact;
      check(stat.offsetWidth && stat.scrollWidth <= stat.clientWidth &&
        stat.querySelector('[data-shell-icon="download"]') && stat.textContent.trim() === expected,
        shell.id + ' keeps its download count visible alongside any edition controls');
    }
  }
  checkDownloads(starterCards);
  document.querySelector('#categoryChips [data-cat=All]').click();
  const card = document.querySelector('[data-shell-id="ghostshell_ghost_shimeji"] .card-shell-name');
  const gallery = Array.from(document.querySelectorAll('#wardrobeGrid [data-shell-id]'));
  checkDownloads(gallery);
  for (const tile of gallery) {
    const stage = tile.querySelector('.card-avatar-circle');
    check(!stage.querySelector('.card-landscape') && getComputedStyle(stage).backgroundImage.includes('linear-gradient') &&
      getComputedStyle(stage, '::before').backgroundImage.includes('thermoptic_weave.jpg'),
      tile.dataset.shellId + ' keeps its tinted woven backdrop without an island');
  }
  for (const slug of ['nightlight_pastoral_hd', 'milk_pastoral_hd']) {
    const tile = gallery.find(el => el.dataset.shellId === slug + '_shimeji');
    if (!tile || window.isCompanionAssetAvailable(tile.dataset.shellId)) continue;
    tile.querySelector('.card-shell-name').click();
    const loop = () => document.querySelector('.dex-local-card .pack-face .is-playing .dex-actor img');
    await settle(loop);
    check(loop().src.endsWith('/portraits/' + slug + '.gif'), 'an uninstalled evolving shell previews its first Idle');
    loop().closest('dialog').close();
    await settle(() => !document.querySelector('.dex-local-card'));
  }
  const orbis = gallery.filter(tile => tile.dataset.shellId.startsWith('orbi_'));
  check(orbis.length === 2 && orbis.map(tile => tile.querySelector('.card-shell-name').textContent.trim())
    .sort().join() === 'Orbi Navy,Orbi Pink', 'Navy and Pink each get their own named card');
  for (const tile of orbis) {
    const picker = tile.querySelector('.card-top-bar .portrait-picker');
    if (!picker) continue; // The higher-resolution pack is optional.
    const stat = tile.querySelector('.card-footer-meta .card-shell-stat');
    check(picker.querySelectorAll('canvas').length === 2 && !picker.textContent.trim() &&
      stat.getBoundingClientRect().left < picker.getBoundingClientRect().left,
      'the portrait pill has no subtitle and downloads sit at bottom left');
    const stage = tile.querySelector('.card-sprite-stage');
    const sheet = getComputedStyle(stage, '::before');
    const face = tile.querySelector('.card-avatar-circle');
    check(sheet.content !== 'none' && parseFloat(sheet.width) < face.offsetWidth &&
      parseFloat(sheet.height) < face.offsetHeight && getComputedStyle(face).backgroundImage.includes('linear-gradient'),
      'a narrower sheet peeks out above the solid preview without showing through it');
    const choices = [...picker.querySelectorAll('.portrait-choice')];
    check(choices.every(button => button.offsetWidth && button.offsetHeight) &&
      picker.scrollWidth <= picker.clientWidth && !picker.querySelector('[aria-expanded]') &&
      choices.map(button => button.title).join() ===
        (tile.dataset.shellId.includes('navy') ? 'Blue Hour,Classic' : 'Sugar Orbit,Classic'),
      'both portraits are directly available in the top tray');
    choices.find(button => button.getAttribute('aria-pressed') === 'true').click();
    check(tile.isConnected && !tile.querySelector('.portrait-comparison'), 'current portrait keeps the preview visible');
    const selection = hub.currentShellId;
    const family = ShellVariants.key(tile.dataset.shellId);
    const sibling = [...byId('wardrobeGrid').children].find(el =>
      el.dataset.shellId.startsWith('orbi_') && el !== tile);
    const findTile = () => [...byId('wardrobeGrid').children].find(el => ShellVariants.key(el.dataset.shellId) === family);
    picker.querySelector('[aria-pressed=false]').click();
    const next = findTile();
    check(next.dataset.shellId !== tile.dataset.shellId && sibling.isConnected && hub.currentShellId === selection &&
      next.querySelector('.card-deploy-btn').dataset.actionShellId === next.dataset.shellId,
      'switching one character updates its actions without selecting or replacing the other');
    next.querySelector('.portrait-choice[aria-pressed=true]').dispatchEvent(
      new KeyboardEvent('keydown', {key:'ArrowLeft', bubbles:true}));
    check(findTile().dataset.shellId === tile.dataset.shellId && document.activeElement ===
      findTile().querySelector('.portrait-choice[aria-pressed=true]'), 'arrows wrap and focus follows the portrait');
  }
  const stacked = document.querySelector('#wardrobeGrid [data-shell-id]:has(.portrait-picker)');
  if (stacked) {
    const before = hub.currentShellId;
    stacked.querySelector('.card-shell-name').click();
    const local = () => document.querySelector('.dex-local-card[open]');
    await settle(local);
    const idle = () => local().querySelector('.pack-face .is-playing .dex-actor img');
    await settle(idle);
    const source = idle().src;
    const tray = local().querySelector('.dex-zoom > .portrait-picker');
    const serial = local().querySelector('.dex-card-num').getBoundingClientRect();
    const box = tray.getBoundingClientRect();
    check(getComputedStyle(tray).flexDirection === 'column' && box.top > serial.bottom &&
      Math.abs(box.right - serial.right) < 2, 'vertical tray sits below the serial');
    tray.querySelector('[aria-pressed=true]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowDown', bubbles:true}));
    await settle(() => idle() && idle().src !== source);
    check(/^#\d+$/.test(local().querySelector('.dex-card-num').textContent) &&
      local().dataset.side === '0' && hub.currentShellId === before &&
      document.activeElement.matches('.portrait-choice[aria-pressed=true]'), 'changing edition updates Idle and keeps focus');
    local().querySelector('button[data-side="2"]').click();
    check(!local().querySelector('.portrait-picker').offsetWidth && !local().querySelector('.dex-actor'),
      'the engraved back hides the tray and releases the actor');
    local().close();
    await settle(() => !document.querySelector('.dex-local-card'));
  }
  const files = gallery.map(el => hub.companions.find(c => c.id === el.dataset.shellId));
  const featured = ShellRoster.featuredIds.filter(id => files.some(s => s.id === id));
  check(files.slice(0, featured.length).map(s => s.id).join() === featured.join(), 'featured shells lead All');
  // A family's active style can have a lower review rank than its first edition.
  const editions = hub.wardrobe.getFilteredCompanions();
  const familyOrder = [...new Set(editions.map(s => ShellVariants.key(s.id)))];
  check(editions.every((s, i) => !i || (ShellRoster.featuredFirst(editions[i - 1], s) ||
    ShellLibrary.compare(editions[i - 1], s)) <= 0), 'editions in featured then review order');
  check(files.map(s => ShellVariants.key(s.id)).join() === familyOrder.join(),
    'gallery follows the first ranked edition in every family');
  files.sort(ShellLibrary.compare);
  check(files[0].id === (files.some(f => f.id === 'crimson_ace_shimeji') ? 'crimson_ace_shimeji' : 'antigravity_witch_24fps_shimeji'), 'the first available shell matches the quality ranking');
  check(!files.some(shell => ShellRoster.isArchived(shell.id)), 'archived editions stay out of the wardrobe');
  if (['yor_plugsuit_hd', 'yor_thorn_dress_hd', 'lucy_netrunner_hd'].every(id => files.some(s => s.id === id + '_shimeji'))) {
    check(files[7].id === 'yor_plugsuit_hd_shimeji' && files[10].id === 'lucy_netrunner_hd_shimeji',
      'the HD Plugsuit and Lucy keep their relative review order');
    check(findCompanion('Yor')?.id === 'yor_thorn_dress_hd_shimeji' &&
      findCompanion('Yor Plugsuit')?.id === 'yor_plugsuit_hd_shimeji', 'Yor searches identify both HD outfits');
  }
  const info = card.closest('.pastel-shell-card').querySelector('.card-info-btn');
  if (matchMedia('(hover: hover)').matches && !info.closest('.pastel-shell-card').matches(':hover')) {
    check(getComputedStyle(info).opacity === '0' && getComputedStyle(info).pointerEvents === 'none',
      'About stays hidden until the card is hovered or focused');
  }
  const original = hub.currentShellId;
  info.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  check(byId('shellCredits')?.matches(':popover-open'), 'hover reveals shell credits');
  check(byId('shellCredits').textContent.includes('Frame model'), 'frame model is listed');
  info.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  await settle(() => !byId('shellCredits'));
  info.focus({ preventScroll: true });
  // Chromium updates activeElement in hidden windows without sending a native focus event.
  if (!document.hasFocus()) info.dispatchEvent(new FocusEvent('focus'));
  check(info.getAttribute('aria-expanded') === 'true' && getComputedStyle(info).pointerEvents === 'auto',
    'keyboard reveals About and opens shell credits');
  info.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check(!byId('shellCredits') && document.activeElement === info, 'escape dismisses without losing focus');
  info.click();
  const viewer = () => document.querySelector('.dex-local-card[open]');
  await settle(viewer);
  check(!byId('shellCredits') && viewer().dataset.side === '1' && viewer().querySelector('.pack-more') &&
    hub.currentShellId === original, 'information opens Panorama without selecting a shell');
  viewer().close();
  await settle(() => !document.querySelector('.dex-local-card'));
  card.focus();
  card.click();
  await settle(viewer);
  check(viewer().dataset.side === '0' && hub.currentShellId === original, 'Deploy opens the print without selecting');
  viewer().querySelector('.pack-face').click();
  viewer().querySelector('.pack-identity').click();
  check(viewer().dataset.side === '2' && viewer().querySelector('.pack-back').dataset.plate, 'Deploy turns through Panorama to foil');
  check(!viewer().querySelector('[data-select]') && viewer().querySelector('[data-use]') &&
    viewer().querySelector('[data-edit]'), 'local viewer only offers deployment and editing alongside the views');
  viewer().close();
  await settle(() => !document.querySelector('.dex-local-card'));
  check(document.activeElement === card && hub.currentShellId === original, 'closing returns focus without selecting');
  card.dispatchEvent(new MouseEvent('contextmenu', { bubbles:true, cancelable:true }));
  byId('dashboardContextMenu').querySelector('[data-action="stage"]').click();
  check(card === document.activeElement && card.getAttribute('aria-pressed') === 'true', 'selection keeps focus');
  check(byId('stageDexNumber').textContent === number('ghostshell_ghost_shimeji'), 'selection updates habitat');
  check(byId('stageMascotImg').src.endsWith('/ghostshell_ghost/wave.gif'), 'selection uses the native wave');
  check(byId('workspaceShell').textContent === hub.getCurrentShell().shortName, 'title follows selection');
  const search = byId('wardrobeSearch');
  // With only one matching pack the two C.C. outfits must still be selectable.
  if (hub.companions.some(s => s.assetDir === 'cc_paper_lily_3x' && s.packSource === 'installed')) {
    const active = hub.currentShellId;
    search.value = 'cc Lily gown';
    search.dispatchEvent(new Event('input'));
    const tile = () => byId('wardrobeGrid').querySelector('[data-shell-id="cc_paper_lily_3x_shimeji"]');
    await settle(tile);
    const options = () => [...tile().querySelectorAll('.card-top-bar .portrait-choice')];
    check(options().map(b => b.title).join() === 'Lily gown,White pilot suit' &&
      !tile().querySelector('.card-form-toggle'), 'one header tray for both C.C. outfits');
    options()[0].click();
    options()[1].click();
    check(tile().querySelector('.card-hover-idle-img').src.endsWith('/legendary--idle.webp') &&
      options()[1] === document.activeElement && hub.currentShellId === active,
      'the suit updates the same card without selecting a new companion');
    tile().querySelector('.card-shell-name').focus();
    tile().querySelector('.card-shell-name').click();
    await settle(viewer);
    const current = () => viewer().querySelector('.dex-zoom > .portrait-picker [aria-pressed=true]');
    check(current().title === 'White pilot suit', 'the local card opens with the collection outfit');
    current().dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowUp', bubbles:true}));
    await settle(() => viewer().querySelector('.pack-face .is-playing .dex-actor img')?.src.endsWith('/idle.webp'));
    check(current().title === 'Lily gown' && options()[0].getAttribute('aria-pressed') === 'true' &&
      hub.currentShellId === active, 'switching back updates the collection and card front together');
    viewer().close();
    await settle(() => !document.querySelector('.dex-local-card'));
    check(document.activeElement === tile().querySelector('.card-shell-name'), 'focus returns to the refreshed tile');
  }
  search.value = 'no-match-000000';
  search.dispatchEvent(new Event('input'));
  document.querySelector('.collection-empty button').click();
  check(search === document.activeElement && !search.value && byId('shellTotalBadge').textContent !== '0', 'clear filters');
  hub.nav.toggleCollapsed(false);
}

async function checkStageStyles({ check, byId, settle, fits, checkStage }) {
  const hub = window.ghostShellApp;
  const original = hub.currentShellId;
  const slot = byId('stageVariants');
  const sprite = byId('stageMascotImg');
  const items = getAvailableCompanions(hub.companions);
  for (const shell of items) {
    const name = hub.stage._getShellCardInfo(shell).displayName;
    check(name && !/[()[\]]/.test(name) && name.split(/\s+/).length <= 2, 'short pedestal title for ' + shell.id);
  }
  const groups = ShellVariants.group(items);
  const family = groups.find(g => ShellVariants.key(g.current.id) === 'Orbi Navy' && g.members.length > 1)
    || groups.find(g => g.members.length > 1);
  const name = ShellVariants.key(family.current.id);
  hub.selectShell(family.members[0].id);
  const style = byId('stageChooseVariant');
  const tray = style.closest('.stage-tray');
  check(fits(tray) && tray.contains(style), 'variations are in the stage tray');
  check(byId('stageShellName').textContent === name && byId('workspaceShell').textContent === name,
    'the pedestal and header use the family name');
  style.click();
  const buttons = [...slot.querySelectorAll('button')];
  check(fits(slot) && buttons.length === family.members.length, 'all installed styles on pedestal');
  buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  check(document.activeElement === buttons.at(-1), 'keyboard reaches the last variation');
  buttons.at(-1).click();
  check(hub.currentShellId === family.members.at(-1).id && !slot.matches(':popover-open') &&
    document.activeElement === style, 'style choice applies and returns focus to the tray');
  check(!sprite.parentElement.querySelector('.shell-gift, .shell-pose') &&
    !sprite.parentElement.getAnimations({ subtree: true }).some(a => Number.isFinite(a.effect.getComputedTiming().endTime)),
    'no additional transform or gesture over a selection');
  await sprite.decode();
  checkStage();
  hub.selectShell(original);
  const idle = new URL(hub.stage._getAvatarForState(hub.getCurrentShell(), 'resting'), document.baseURI);
  await settle(() => byId('stageStateLabel').textContent === 'Resting');
  check(sprite.src === idle.href, 'rapid changes restore only the new shell ' + sprite.src);
  style.click();
  check(slot.querySelectorAll('button').length === 2, 'the pilot and the unbound ghost share the tray');
  slot.hidePopover();
}

async function checkStageIslands({ check, byId, settle, fits, checkStage }) {
  const hub = window.ghostShellApp;
  const image = byId('stageIsland');
  const canvas = byId('stageIslandEffects');
  const trigger = byId('stageChooseIsland');
  const menu = byId('stageIslands');
  const original = image.src;
  const placements = JSON.stringify(hub.shelldex.state.occupants);
  const live = () => canvas.closest('.stage-diorama').classList.contains('is-live');
  const sample = document.createElement('canvas');
  sample.width = 160;
  sample.height = 90;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  const blank = sample.toDataURL();
  const snapshot = () => {
    ctx.clearRect(0, 0, 160, 90);
    ctx.drawImage(canvas, 0, 0, 160, 90);
    return sample.toDataURL();
  };
  trigger.click();
  await settle(() => menu.open && fits(menu));
  const choices = menu.querySelectorAll('.stage-island-grid button');
  const ids = new Set([...SHELLDEX_ISLANDS.map(i => i.id), ...[...SHELLDEX_PRINTS.values()].map(p => p.art)]);
  check(choices.length === ids.size, 'one choice per painting');
  const auto = menu.querySelector('button[data-island=""]');
  const search = menu.querySelector('input');
  const preview = menu.querySelector('.island-preview-art');
  await settle(() => preview.classList.contains('is-live'));
  check(preview.querySelector('.mascot-avatar-img').src === byId('stageMascotImg').src,
    'preview uses the current shell');
  choices[0].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  check(menu.querySelector('.island-preview strong').textContent === choices[0].textContent &&
    image.src === original, 'hover previews without changing the stage');
  search.value = 'waterfalls';
  search.dispatchEvent(new Event('input'));
  const results = [...choices].filter(b => !b.hidden);
  check(results.some(b => b.dataset.island === 'sakura_falls') &&
    results.every(b => b.getAttribute('aria-label').toLowerCase().includes(search.value)), 'search includes effects');
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  check(document.activeElement === results[0], 'keyboard navigation skips filtered islands');
  menu.querySelector('.island-close').click();
  await settle(() => !preview.classList.contains('is-live') && document.activeElement === trigger);
  check(image.src === original, 'dismiss preserves the original scene');
  trigger.click();
  check(!search.value && !menu.querySelector('button[hidden]'), 'reopening restores the full gallery');
  auto.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  check(document.activeElement === choices[choices.length - 1], 'keyboard reaches the last island');
  for (const button of choices) {
    if (!menu.open) trigger.click();
    button.click();
    const id = button.dataset.island;
    await image.decode();
    check(ids.delete(id) && image.parentElement.dataset.island === id, 'selected island ' + id);
    await settle(() => live() && snapshot() !== blank);
    checkStage();
    const first = snapshot();
    await settle(() => snapshot() !== first);
  }
  check(JSON.stringify(hub.shelldex.state.occupants) === placements, 'preview preserves Shelldex homes');
  check(getComputedStyle(canvas).pointerEvents === 'none', 'effects pass through shell gestures');
  const chosen = image.src;
  const other = 'ghostshell_shimeji';
  hub.stage.islands.sync(other, hub.shelldex.getHabitat(other).island, hub.shelldex.state);
  check(image.src !== chosen, 'other shells keep their own islands');
  hub.stage.update();
  check(image.src === chosen, 'returning to a shell restores its island choice');
  trigger.click();
  auto.click();
  await image.decode();
  check(image.src === original && !menu.open, 'automatic restores the shell painting');
  const viewport = byId('viewportStack');
  viewport.scrollTop = viewport.scrollHeight;
  await settle(() => !live() && snapshot() === blank);
  viewport.scrollTop = 0;
  await settle(() => live() && snapshot() !== blank);
}

async function checkThemePicker({ check, byId, settle, fits }) {
  const hub = window.ghostShellApp;
  const anchor = byId('themePicker');
  const cycle = byId('btnTrayAppearance');
  const toggle = byId('btnThemeMenu');
  const menu = byId('themePopover');
  const options = [...menu.querySelectorAll('[data-theme-option]')];
  const selected = () => menu.querySelector('[aria-pressed=true]');
  const pointer = type => (type === 'pointerenter' ? cycle : anchor)
    .dispatchEvent(new PointerEvent(type, { pointerType: 'mouse' }));
  const key = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const start = hub.currentTheme;
  const focus = document.activeElement;
  pointer('pointerenter');
  await settle(() => fits(menu));
  check(hub.currentTheme === start && document.activeElement === focus, 'Hover opens without changing theme or focus');
  check(menu.scrollHeight <= menu.clientHeight && options.length === 7 && options.every(fits),
    'All theme controls fit at minimum window size');
  for (const next of ['GOOGLE_DARK', 'NEON', 'CATPPUCCIN', 'DARK_GLASS', 'PORCELAIN', 'CATPPUCCIN_DUSK', 'GOOGLE_LIGHT']) {
    cycle.click();
    if (next === 'PORCELAIN' || next === 'CATPPUCCIN_DUSK') {
      const style = getComputedStyle(document.documentElement);
      check(style.getPropertyValue('--accent').trim().toLowerCase() === THEMES[next].accent.toLowerCase(),
        next + ' loads its palette in the renderer');
    }
    check(hub.currentTheme === next && document.documentElement.dataset.theme === next &&
      selected().dataset.themeOption === next && fits(menu), 'Click cycles once and keeps the picker synchronized');
  }
  pointer('pointerleave');
  pointer('pointerenter');
  byId('btnCycleTheme').click();
  check(hub.currentTheme === 'GOOGLE_DARK', 'Cycle hint also advances the theme');
  options[3].click();
  check(hub.currentTheme === 'CATPPUCCIN' && !fits(menu) && document.activeElement === cycle,
    'Direct selection closes and returns focus');
  key(cycle, 'ArrowDown');
  check(document.activeElement === selected(), 'Down opens at the active theme');
  key(document.activeElement, 'End');
  key(document.activeElement, 'ArrowDown');
  check(document.activeElement === options[0] && hub.currentTheme === 'CATPPUCCIN', 'Browse without committing');
  key(document.activeElement, 'Escape');
  check(!fits(menu) && document.activeElement === cycle, 'Escape restores the cycle control');
  cycle.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  check(fits(menu) && hub.currentTheme === 'CATPPUCCIN', 'Right-click opens independently of cycling');
  const light = byId('lightingToggleBtn');
  const before = hub.lightingEnabled;
  const overrides = hub.shellLightingOverrides;
  hub.shellLightingOverrides = { [hub.currentShellId]: before };
  light.click();
  check(light.checked !== before && hub.lightingEnabled === light.checked &&
    hub.isShellLightingEnabled(hub.currentShellId) === before && fits(menu), 'Ambient light respects individual settings');
  hub.shellLightingOverrides = overrides;
  light.click();
  check(hub.lightingEnabled === before, 'Restore lighting');
  byId('btnMinimize').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  check(!fits(menu), 'Another header control dismisses the picker');
  pointer('pointerenter');
  await settle(() => fits(menu));
  pointer('pointerleave');
  await settle(() => !fits(menu));
  toggle.click();
  options[0].click();
  check(hub.currentTheme === start && toggle.getAttribute('aria-expanded') === 'false', 'Return to original theme');
}

async function checkCompact({ check, byId, fits, settle, checkStage }) {
  const hub = window.ghostShellApp;
  await settle(() => innerWidth === 800 && byId('bottomNavBar').offsetWidth === 204);
  // A greeting rotates the parent after selection, temporarily widening the
  // sprite's bounding box. Measure its resting scale without pausing the strip.
  const greetings = byId('stageMascotImg').parentElement.getAnimations()
    .filter(a => Number.isFinite(a.effect.getComputedTiming().endTime));
  await Promise.allSettled(greetings.map(a => a.finished));
  checkStage();
  const chips = [...document.querySelectorAll('#categoryChips button')];
  const categories = hub.wardrobe.categories;
  check(chips.length === categories.length && chips.every((el, i) => el.dataset.cat === categories[i] && fits(el)),
    'all available collection filters fit with the expanded rail');
  check(fits(document.querySelector('#wardrobeGrid .card-avatar-circle')), 'first shell visible');
  const pill = byId('stageStatePill');
  pill.click();
  const actions = byId('stageCustomDropdown');
  const filter = actions.querySelector('[role=combobox]');
  const option = actions.querySelector('[role=option]:nth-child(4)');
  check(filter === document.activeElement && actions.offsetWidth <= 198, 'hero opens the compact action search');
  check(actions.querySelector('[aria-selected=true]')?.dataset.action === hub.stage.currentState,
    'hero marks the playing action');
  const box = option.getBoundingClientRect();
  check(option.contains(document.elementFromPoint(box.x + 12, box.y + 10)), 'action picker extends beyond the stage');
  check(actions.getBoundingClientRect().left > byId('stageMascotImg').getBoundingClientRect().right,
    'action picker leaves the shell visible');
  document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check(pill === document.activeElement && pill.getAttribute('aria-expanded') === 'false', 'picker restores focus');
  const before = hub.stage.currentState;
  const press = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  press('ArrowDown');
  const empty = actions.querySelector('[role=status]');
  filter.value = 'no such action';
  filter.dispatchEvent(new Event('input'));
  check(!empty.hidden && !filter.hasAttribute('aria-activedescendant'), 'empty search has no active action');
  filter.value = 'sitandlook';
  filter.dispatchEvent(new Event('input'));
  press('ArrowDown');
  check(empty.hidden && hub.stage.currentState === before && actions.querySelectorAll('[role=option]:not([hidden])').length === 2,
    'search and keyboard navigation leave playback alone');
  press('Enter');
  check(hub.stage.currentState === 'SitAndLookAtMouse' && actions.hidden && document.activeElement === pill,
    'the selected XML action plays and restores focus to the hero');
  pill.click();
  check(!filter.value && actions.querySelector('[aria-selected=true]').dataset.action === 'SitAndLookAtMouse',
    'reopening clears the query and follows the new selection');
  actions.querySelector('[data-collapse-action]').click();
  hub.stage.setState(before);
  let lightSurface;
  for (const theme of ['GOOGLE_LIGHT', 'GOOGLE_DARK', 'NEON', 'DARK_GLASS', 'CATPPUCCIN', 'PORCELAIN', 'CATPPUCCIN_DUSK']) {
    hub.applyTheme(theme);
    check(fits(pill) && fits(byId('btnStageNext')), theme + ' stage controls');
    const surface = getComputedStyle(byId('stageHeroBox')).backgroundImage;
    if (theme === 'GOOGLE_LIGHT') lightSurface = surface;
    else check(surface !== lightSurface, theme + ' has a distinct stage surface');
    check(getComputedStyle(byId('stageShellName')).color === getComputedStyle(byId('workspaceName')).color,
      theme + ' stage title follows the workspace text color');
  }
  hub.switchTab('tab-chat');
  check([...byId('chatPromptChipsRow').children].every(fits), 'all starter prompts visible');
  hub.switchTab('tab-shelldex');
  const grid = byId('shelldexDexGrid');
  check(!byId('dexDetails').open && grid.clientWidth >= byId('shelldexContainer').clientWidth - 48,
    'collection spans the compact workspace until a shell is opened');
  check(hub.shelldex.selectedShellId === hub.currentShellId, 'collection follows selection');
  hub.switchTab('tab-stage');
  hub.handleOverlayMessage({ type: 'shell-deployed', shellId: hub.currentShellId });
  check(!byId('stageDepartedPill') && fits(byId('btnDeployTop')) &&
    byId('btnDeployTop').querySelector('[data-shell-icon="recall"]'), 'recall is available once in the hero header');
  hub.handleOverlayMessage({ type: 'shell-recalled', shellId: hub.currentShellId });
  hub.setSwarmMode(true);
  check(fits(byId('btnSwarmCheer')), 'swarm controls');
  hub.setSwarmMode(false);
}

async function checkSwarmStage({ check, byId, input, fits, checkWidth, settle }) {
  const hub = window.ghostShellApp;
  hub.setSwarmMode(true);
  const box = hub.stage.swarmSandbox;
  const first = [...box.actors.values()][0];
  const original = hub.currentShellId;
  const click = id => byId(id).click();
  checkWidth('swarmStageView', 'Swarm');
  check(box.isRunning && box.actors.size === 3 && fits(first.el), 'Starter preview fits the compact stage');
  click('btnSwarmScene');
  check(byId('swarmStageView').dataset.scene === 'night', 'Cycle the landscape');
  click('btnSwarmPause');
  check(!box.isRunning, 'Pause stage movement');
  const pointer = (type, x, y) => first.el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, pointerId: 1, clientX: x, clientY: y, button: 0
  }));
  pointer('pointerdown', 400, 200);
  pointer('pointermove', -200, 180);
  pointer('pointerup', -200, 180);
  first.el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  check(first.state === 'climb' && first.wallSide === 'left' && hub.currentShellId === original,
    'Dragging to a wall starts a climb without selecting');
  click('btnSwarmGather');
  check(box.isRunning && first.targetX != null, 'Gather resumes stage movement');
  click('btnSwarmDrop');
  check(first.state === 'fall' && first.targetX == null, 'Sky drop interrupts gathering');
  for (let i = 0; i < 50; i++) box.step(20);
  click('btnSwarmCheer');
  check(first.state === 'cheer', 'Cheer after landing');
  document.querySelector('.swarm-lineup button').click();
  check(hub.currentShellId === first.id && first.el.classList.contains('is-focused'), 'Lineup focuses an actor');
  hub.selectShell(original, false);

  click('btnSwarmEdit');
  check(!box.isRunning && byId('swarmPicker').open && fits(byId('swarmApply')), 'Picker fits and suspends motion');
  click('swarmClear');
  check(byId('swarmApply').disabled, 'Prevent empty crews');
  input(byId('swarmSearch'), 'invalid crew query');
  check(fits(document.querySelector('.swarm-pick-empty')), 'Explain empty searches');
  click('swarmUseStarters');
  check(byId('swarmSearch').value === '' && !byId('swarmApply').disabled, 'Restore the starter set');
  byId('swarmPicker').querySelector('footer button').click();
  await settle(() => box.isRunning);
  check(box.actors.size === 3 && !hub.deployedShells.size, 'Cancel preserves preview');
  click('btnSwarmEdit');
  const picker = document.querySelector('.swarm-pick-grid');
  const id = picker.firstChild.dataset.crewId;
  const second = picker.children[1].dataset.crewId;
  click('swarmClear');
  input(byId('swarmSearch'), picker.firstChild.title);
  check(!picker.firstChild.hidden && [...picker.children].some(b => b.hidden), 'Filter by display name');
  picker.firstChild.click();
  click('swarmApply');
  await settle(() => box.actors.size === 1 && box.isRunning);
  check(hub.getSwarmPreview().join() === id && !hub.deployedShells.size, 'Only preview the edited crew');
  click('btnDeployTop');
  await settle(() => byId('swarmStageCountBadge').classList.contains('is-live'));
  check([...hub.deployedShells].join() === id, 'Deploy exactly the preview');
  click('btnSwarmEdit');
  check(byId('swarmApply').textContent === 'Update desktop', 'Label live edits explicitly');
  [...picker.children].find(b => b.dataset.crewId === second).click();
  click('swarmApply');
  await settle(() => box.actors.size === 2 && hub.deployedShells.size === 2);
  click('btnDeployTop');
  await settle(() => !byId('swarmStageCountBadge').classList.contains('is-live'));
  check(hub.getSwarmPreview().join() === [id, second].join(), 'Recall retains the latest lineup');
  click('btnSwarmPause');
  check(!box.isRunning, 'Pause before resize');
}

async function checkSwarmResize({ check, byId, settle }) {
  const hub = window.ghostShellApp;
  const box = hub.stage.swarmSandbox;
  const arena = byId('swarmArena');
  await settle(() => box.bounds.width === arena.clientWidth && box.bounds.width > 800);
  check(!box.isRunning && box.size === Math.min(128, Math.floor(arena.clientHeight * .4)), 'Reflow actors even while paused');
  for (const actor of box.actors.values()) {
    const rect = actor.el.getBoundingClientRect();
    const bounds = arena.getBoundingClientRect();
    check(rect.left >= bounds.left && rect.right <= bounds.right && rect.bottom <= bounds.bottom,
      'Resized actor stays inside arena');
  }
  byId('btnSwarmPause').click();
  hub.switchTab('tab-settings');
  check(!box.isRunning, 'Stop movement off stage');
  hub.switchTab('tab-stage');
  check(box.isRunning, 'Resume on return');
  hub.setSwarmMode(false);
  check(!box.isRunning, 'Stop movement in solo mode');
}

async function checkHeroEditor({ check, byId, input, settle, fits }) {
  await settle(() => byId('stageShellName')?.textContent);
  const hub = window.ghostShellApp;
  const original = hub.currentShellId;
  const tray = document.querySelector('.stage-tray');
  const controls = ['stageStatePill', 'btnStageCharCard', 'stageChooseIsland', 'stageChooseVariant'].map(byId);
  const box = el => el.getBoundingClientRect();
  const hero = box(byId('stageHeroBox'));
  const middle = hero.left + hero.width / 2;
  check(controls.every((el, i) => tray.contains(el) && fits(el) && (!i || box(controls[i - 1]).right <= box(el).left))
    && box(tray).left >= middle && box(tray).top < hero.top + hero.height / 3, 'ordered top-right shell controls');
  check(controls[2].querySelector('[data-shell-icon="island"]'), 'custom island glyph');
  check(controls[3].querySelector('[data-shell-icon="shelldex"]'), 'stacked cards switch variations');
  const target = byId('stageMascot').querySelector('.stage-interact');
  const sprite = box(byId('stageMascotImg'));
  const hit = document.elementFromPoint(sprite.left + sprite.width / 2, sprite.top + sprite.height / 2);
  check(hit === target && target.getAttribute('aria-haspopup') === 'dialog', 'hero character is a card button');
  target.focus({ preventScroll: true });
  hit.click();
  const card = () => document.querySelector('.dex-local-card[open], #dexDetails[open]');
  await settle(card);
  const viewer = card();
  const appearance = button => {
    const css = getComputedStyle(button);
    return [button.querySelector('svg')?.dataset.shellIcon, css.backgroundColor, css.color, css.fontWeight, css.borderRadius].join('|');
  };
  const deploy = viewer.querySelector('[data-use], #btnDexDeployShell');
  const header = byId('btnDeployTop');
  // A quick switch through the themes can leave the header mid-transition.
  await settle(() => appearance(deploy) === appearance(header));
  check(deploy.textContent.trim() === 'Deploy' && deploy.querySelector('[data-shell-icon="deploy"]') &&
    fits(deploy), 'hero card uses the same Deploy pill as the header');
  const portrait = hub.shelldex._resolveRestSprite(hub.getCurrentShell()).url;
  check(viewer.querySelector('.dex-rest-img').src === new URL(portrait, document.baseURI).href &&
    !viewer.classList.contains('is-flipped') && Number(viewer.dataset.side || 0) === 0 &&
    hub.currentShellId === original && hub.currentTab === 'tab-stage',
    'hero opens the card front without changing selection or leaving Deploy');
  viewer.close();
  await settle(() => !document.querySelector('.dex-local-card'));
  check(document.activeElement === target, 'closing the card returns focus to the hero character');
  const island = byId('stageIsland');
  for (const id of ['ghostshell', 'tide']) {
    controls[2].click();
    byId('stageIslands').querySelector('button[data-island="' + id + '"]').click();
    await island.decode();
    const scene = island.parentElement;
    await Promise.allSettled(scene.getAnimations().map(a => a.finished));
    const top = layer => {
      const style = getComputedStyle(scene, layer);
      return box(scene).top + parseFloat(style.top) + parseFloat(style.translate.split(' ')[1]);
    };
    if (id === 'ghostshell') check(box(island).top >= hero.top, 'full tree canopy fits');
    else {
      const whale = getComputedStyle(scene, '::after');
      check(whale.backgroundImage.includes('tide-whale.webp') && top('::after') >= hero.top &&
        top('::after') + parseFloat(whale.height) * .4 < box(island).top + box(island).height * .53,
        'the whale fits above the island');
    }
  }
  const labels = ['stageShellName', 'stageDexNumber', 'stageIslandName'].map(byId);
  check(labels.every(el => fits(el) && box(el).right < middle) && labels[2].textContent === 'Whale Crossing',
    'shell, catalog number and chosen island stay together at the left');
  controls[2].click();
  byId('stageIslands').querySelector('button[data-island=""]').click();

  controls[1].click();
  await settle(() => fits(byId('btnCharCardSwitch')));
  const list = byId('charCardChoices');
  const banner = document.querySelector('.charcard-hero-banner');
  check(!list.children.length && fits(banner) && fits(byId('btnCharCardSave')), 'editor opens without a roster wall');
  const y = box(banner).top;
  byId('btnCharCardSwitch').click();
  await settle(() => list.children.length && fits(list));
  const search = byId('charCardPicker').querySelector('input');
  check(document.activeElement === search && Math.abs(box(banner).top - y) < 1, 'search opens without shifting the card');
  check(list.querySelectorAll('[aria-selected=true]').length === 1, 'one selected entry');
  input(search, 'missing-shell-000');
  check(!search.hasAttribute('aria-activedescendant') && fits(byId('charCardPicker').querySelector('p')), 'empty search');
  input(search, 'Antigravity');
  const results = [...list.querySelectorAll('[role=option]:not([hidden])')];
  check(results.some(el => el.innerText.includes('Classic')), 'search includes variation names');
  if (results.length > 1) {
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    check(search.getAttribute('aria-activedescendant') === results[1].id, 'keyboard moves through matches');
  }
  input(search, 'Antigravity Classic');
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  await settle(() => hub.currentShellId === 'antigravity_shimeji');
  check(document.activeElement === byId('btnCharCardSwitch'), 'switch returns focus to the new card');
  byId('btnCharCardBack').click();
  await settle(() => fits(byId('stageShellName')));
  const filter = byId('wardrobeSearch');
  const previousFilter = filter.value;
  input(filter, 'missing-shell-000');
  byId('stageShellName').click();
  await settle(card);
  const variant = hub.shelldex._resolveRestSprite(hub.getCurrentShell()).url;
  check(card().querySelector('.dex-rest-img').src === new URL(variant, document.baseURI).href &&
    hub.currentShellId === 'antigravity_shimeji' && filter.value === 'missing-shell-000',
    'hero still opens the active variation when filtered out of the collection');
  card().close();
  await settle(() => !document.querySelector('.dex-local-card'));
  input(filter, previousFilter);
  hub.selectShell(original);
}

async function checkHeroQuote({ check, byId, settle }) {
  const hub = window.ghostShellApp;
  const original = hub.currentShellId;
  const bubble = byId('stageDialogueBubble');
  const view = byId('stageSingleView');
  const mascot = byId('stageMascot');
  const sprite = byId('stageMascotImg');
  const arrival = () => mascot.getAnimations().find(a => a.id === 'stageArrival');
  const other = original === 'ghostshell_shimeji' ? 'antigravity_shimeji' : 'ghostshell_shimeji';
  hub.selectShell(other);
  const previous = bubble.firstChild;
  hub.selectShell(original);
  const shell = hub.getCurrentShell();
  const quote = hub.stage._formatShortPedestalLine(hub.stage._getShellCardInfo(shell).quote || shell.quote);
  check(!previous.isConnected && bubble.textContent === quote, 'selection replaces the previous quote');
  const animations = () => bubble.getAnimations({ subtree: true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    check(!arrival() && !view.dataset.arrival && !view.querySelector('.stage-departure'), 'reduced motion skips the entire entrance');
    return check(!animations().length && !bubble.childElementCount, 'reduced motion shows the full quote immediately');
  }
  check(view.querySelectorAll('.stage-departure').length === 1 &&
    !view.querySelector('.stage-departure [id]'), 'rapid changes keep one inert outgoing scene without duplicate IDs');
  const first = bubble.firstElementChild;
  const last = bubble.lastElementChild;
  check(first && animations().length, 'a new shell types its quote');
  await settle(arrival);
  const greeting = sprite.src;
  const cue = arrival().effect.getTiming().delay;
  check(cue > 0 && first.getAnimations()[0].effect.getTiming().delay > cue,
    'the stage settles before the shell appears and its line follows');
  hub.stage.update();
  check(sprite.src === greeting && first.isConnected, 'refresh keeps the native greeting and the original timeline');
  await settle(() => getComputedStyle(first).opacity === '1' && getComputedStyle(last).opacity === '0');
  check(getComputedStyle(mascot).opacity === '1', 'the speaker is visible before the first letter');
  const height = bubble.offsetHeight;
  hub.stage.update();
  check(first.isConnected, 'refreshing the same shell does not restart typing');
  await Promise.all(animations().map(a => a.finished));
  check(bubble.textContent === quote && getComputedStyle(last).opacity === '1' && bubble.offsetHeight === height,
    'the whole quote appears without shifting the line breaks');
  check(!arrival() && !view.querySelector('.stage-departure'), 'the outgoing scene is released after the entrance');

  // A second companion on this exact painting should only exchange actors.
  const key = 'ghostshell.deploy.island.' + other;
  const saved = localStorage.getItem(key);
  localStorage.setItem(key, byId('stageIsland').parentElement.dataset.island);
  try {
    hub.selectShell(other);
    await settle(arrival);
    check(!view.querySelector('.stage-departure .stage-scenery') &&
      !view.getAnimations({ subtree: true }).some(a => a.id === 'stageLandscape'),
      'shared islands keep their scenery in place');
  } finally {
    if (saved === null) localStorage.removeItem(key);
    else localStorage.setItem(key, saved);
    hub.selectShell(original);
  }
}

async function checkSettings({ check, byId, input, checkWidth }) {
  const hub = window.ghostShellApp;
  hub.switchTab('tab-settings');
  const slider = byId('scaleSlider');
  check([...document.querySelectorAll('.panel-disclosure summary')].every(summary =>
    summary.querySelector('[data-shell-icon="chevronRight"]')), 'settings disclosures use animated chevrons');
  check(slider.offsetWidth && !byId('temperatureSlider').offsetWidth, 'starts on General');
  const preview = byId('settingsScalePreviewStage');
  const sprite = byId('settingsScalePreviewImg');
  const initialScene = preview.dataset.scene;
  check(['coast','roofs'].includes(initialScene), 'size preview starts with scenery');
  for (const scene of ['grid', 'coast', 'roofs', initialScene]) {
    const button = preview.querySelector('[data-size-scene="' + scene + '"]');
    button.click();
    check(preview.dataset.scene === scene && button.getAttribute('aria-pressed') === 'true' &&
      hub.settings.settings.size_preview_scene === scene, 'stage background selection follows the preview');
    const bg = getComputedStyle(preview).backgroundImage;
    check(bg.includes(scene === 'grid' ? 'radial-gradient' : scene + '.webp'), 'preview paints ' + scene);
    check(byId('settingsScalePreviewImg') === sprite, 'changing scenery keeps the shell animation running');
  }
  const sensing = byId('chkWindowSensing');
  const automatic = byId('chkAutoWindowVisits');
  check(sensing.checked && automatic.checked, 'spatial motion defaults are on');
  automatic.click();
  sensing.click();
  check(automatic.disabled && !hub.settings.settings.window_sensing_enabled, 'sensing opt-out disables automation');
  sensing.click();
  check(!automatic.disabled && !automatic.checked, 'sensing keeps the separate idle preference');
  automatic.click();
  input(slider, '125');
  check(slider.getAttribute('aria-valuetext') === '250%' && byId('settingsScaleDimensionBadge').textContent === '150px × 150px · Scaled to fit',
    'dragging the size slider reports desktop dimensions when the preview is capped');
  const fill = slider.style.getPropertyValue('--range-fill');
  byId('btnScalePreset75').click();
  check(fill !== slider.style.getPropertyValue('--range-fill') && byId('settingsScaleDimensionBadge').textContent === '45px × 45px',
    'presets also move the fill and remove the fit notice');
  check(slider.value === '37.5' && byId('btnScalePreset75').getAttribute('aria-pressed') === 'true',
    'size presets keep exact half steps and update in place');
  const search = byId('settingsSearchInput');
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', metaKey: true }));
  check(document.activeElement === search, 'find shortcut selects settings search');
  input(search, 'crawling ceiling');
  check(!byId('settingsResultCount').hidden && byId('chkCeilingCrawl').offsetWidth, 'terms can be reordered');
  check(!byId('chkWallClimb').offsetWidth, 'a switch match excludes its sibling');
  input(search, 'gravity');
  check(byId('physicsDetails').open && byId('gravitySlider').offsetWidth && !byId('settingsFps60').offsetWidth,
    'search opens only the matching advanced controls');
  input(search, 'temperature');
  check(byId('temperatureSlider').offsetWidth && !slider.offsetWidth, 'search crosses categories');
  input(search, 'missing-setting-999');
  check(!byId('settingsNoResults').hidden, 'empty settings search');
  byId('settingsResetSearch').click();
  check(document.activeElement === search && !byId('physicsDetails').open && slider.offsetWidth,
    'clear restores focus, General and closed details');
  const motion = document.querySelector('[data-settings-category-pill="physics"]');
  motion.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  check(document.activeElement.dataset.settingsCategoryPill === 'swarm' &&
    document.activeElement.getAttribute('aria-pressed') === 'true', 'section keys move selection and focus');
  motion.click();
  const lit = id => byId(id).getAttribute('aria-pressed') === 'true';
  const originalLight = lit('btnSettingsQuickLighting');
  byId('btnPreviewLightingToggle').click();
  check(lit('btnSettingsQuickLighting') === originalLight && lit('btnPreviewLightingToggle') !== originalLight,
    'preview lighting changes only the selected companion');
  byId('btnSettingsQuickLighting').click();
  byId('btnSettingsQuickLighting').click();
  check(lit('btnPreviewLightingToggle') === originalLight, 'global lighting resets individual overrides');
  byId('settingsFps60').click();
  byId('btnSpatialPinned').click();
  const stack = byId('viewportStack');
  document.querySelector('[data-settings-category-pill="all"]').click();
  stack.scrollTop = 375;
  const bar = document.querySelector('.settings-category-filter-bar').getBoundingClientRect();
  check(bar.top >= 54 && bar.top < 80, 'section bar follows the title bar on scroll');
  for (const tab of document.querySelectorAll('[data-settings-category-pill]')) {
    tab.click();
    checkWidth('settingsContainer', tab.textContent);
    if (tab.dataset.settingsCategoryPill === 'system') {
      check(document.querySelector('[data-theme-val]').offsetWidth && !slider.offsetWidth, 'System shows themes');
    }
  }
  document.querySelector('[data-settings-category-pill="system"]').click();
  for (const theme of ['PORCELAIN', 'CATPPUCCIN_DUSK', 'GOOGLE_DARK']) {
    const swatch = document.querySelector('[data-theme-val="' + theme + '"]');
    check(swatch.scrollWidth <= swatch.clientWidth, theme + ' label fits the swatch');
    swatch.focus();
    swatch.click();
    check(hub.currentTheme === theme && document.activeElement.dataset.themeVal === hub.currentTheme &&
      document.activeElement.getAttribute('aria-pressed') === 'true', theme + ' selection keeps keyboard focus');
  }
}

async function checkCollections({ check, byId, input, settle }) {
  const settings = window.ghostShellApp.settings;
  const tab = id => document.querySelector('[data-settings-category-pill="' + id + '"]').click();
  tab('companions');
  const roster = byId('fullFleetRosterGrid');
  const group = roster.closest('[data-strip]');
  const toggle = group.querySelector('.panel-strip-toggle');
  const search = byId('fleetSearch');
  check(roster.scrollWidth > roster.clientWidth && roster.scrollHeight === roster.clientHeight,
    'large collections scroll horizontally on one line');
  const [prev, next] = group.querySelectorAll('.strip-step');
  await settle(() => !prev.hidden);
  prev.disabled ? next.click() : prev.click();
  await settle(() => !next.disabled && !prev.disabled);
  toggle.click();
  check(!roster.offsetWidth && toggle.getAttribute('aria-expanded') === 'false', 'collection collapses');
  input(search, 'no-match-999');
  check(group.querySelector('.strip-empty').offsetWidth && !next.offsetWidth, 'local empty result');
  input(search, 'ghostshell');
  check(roster.offsetWidth && [...roster.children].every(card =>
    card.hidden || /ghostshell/i.test(card.dataset.keywords)), 'name and series search opens matching collection');
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  check(!roster.offsetWidth && !search.value, 'clear restores collapsed collection');
  byId('chkDuoMode').click();
  const partners = byId('setting-partner-grid');
  check(partners.childElementCount === roster.childElementCount - 1 &&
    partners.childElementCount > 12, 'partner picker includes all other companions');
  const last = partners.lastElementChild;
  input(byId('partnerSearch'), last.querySelector('span').textContent);
  check(last.offsetWidth && !roster.offsetWidth, 'partner search is independent of the collection');
  byId('chkDuoMode').click();
  settings.render();
  check(!byId('fullFleetRosterGrid').offsetWidth, 'disclosure choice survives a settings update');
  tab('items');
  input(byId('intervalSearch'), '15m');
  check(document.querySelector('[data-interval-preset="900"]').offsetWidth &&
    !document.querySelector('[data-interval-preset="60"]').offsetWidth, 'interval presets can be searched');
  tab('system');
  const samples = [...document.querySelectorAll('[data-theme-val]')];
  check(samples.length === 7 && samples.every((button, i) =>
    button.offsetTop === samples[i < 4 ? 0 : 4].offsetTop && button.offsetHeight > 60) &&
    samples[4].offsetTop > samples[0].offsetTop, 'seven themes fit the compact four-column layout');
  byId('chkLocalSandbox').click();
  await settle(() => byId('btnTriggerVisionScan').disabled);
  check(byId('chkLocalSandbox').checked && window.ghostShellApp.labs.permissionGate.privacyShieldPaused, 'privacy pause blocks the snapshot test');
  byId('chkLocalSandbox').click();
  await settle(() => !byId('btnTriggerVisionScan').disabled);
  byId('btnTriggerVisionScan').click();
  await settle(() => byId('captureTestStatus').textContent.includes('succeeded'));
  byId('btnVisionVideo').click();
  check(document.activeElement === byId('labsPermission-video'), 'screen privacy opens the requested channel');
  window.ghostShellApp.switchTab('tab-settings');
}

async function checkLabs({ check, byId, input, checkWidth, settle }) {
  const hub = window.ghostShellApp;
  hub.switchTab('tab-labs');
  const labs = hub.labs;
  const category = id => document.querySelector('[data-labs-category-pill="' + id + '"]').click();
  category('spatial');
  check(byId('labsFps60').getAttribute('aria-pressed') === 'true' &&
    byId('btnDockedPlace').getAttribute('aria-pressed') === 'true', 'saved movement and frequency reach Labs');
  byId('btnLabsSpawnCoin').click();
  byId('btnAutoPhysics').click();
  category('governor');
  byId('labsModeEco').click();
  hub.switchTab('tab-settings');
  document.querySelector('[data-settings-category-pill="physics"]').click();
  check(byId('settingsFps30').getAttribute('aria-pressed') === 'true' &&
    byId('btnSpatialRoaming').getAttribute('aria-pressed') === 'true', 'Labs changes reach Settings');
  hub.switchTab('tab-labs');
  category('preview');
  const arena = byId('labsQaArena');
  check(byId('btnLabsQaShellPrev').querySelector('[data-shell-icon="arrowLeft"]') &&
    byId('btnLabsQaShellNext').querySelector('[data-shell-icon="arrowRight"]'), 'lab arrows use Shell icons');
  check(labs._qaRafId !== null && arena.offsetWidth, 'preview starts on entry');
  const stage = byId('labsQaStage');
  const actor = byId('labsQaActor');
  const original = byId('labsQaBaseSpriteImg');
  const simulation = labs.qaEngine;
  const idle = document.querySelector('[data-qa-behavior-id="Stand"]');
  check(idle.offsetWidth && idle.getAttribute('aria-pressed') === 'true' &&
    simulation.state === 'idle' && byId('labsQaSelectedLabel').textContent === 'Idle', 'Labs opens on Idle');
  const view = name => document.querySelector('[data-qa-view="' + name + '"]').click();
  const scene = name => document.querySelector('[data-qa-scene="' + name + '"]').click();
  check(!original.offsetWidth && arena.clientWidth === stage.clientWidth, 'Live uses the entire stage');
  view('source');
  check(!arena.offsetWidth && original.offsetWidth && byId('labsQaBaseViewport').clientWidth === stage.clientWidth,
    'Source uses the entire stage');
  view('compare');
  check(Math.abs(arena.clientWidth * 2 - stage.clientWidth) <= 1 && actor.offsetWidth === original.offsetWidth,
    'Compare uses the same scale on both sides');
  for (const name of ['coast', 'roofs', 'grid']) {
    scene(name);
    const button = document.querySelector('[data-qa-scene="' + name + '"]');
    check(button.getAttribute('aria-pressed') === 'true' && byId('labsQaBenchCard').dataset.scene === name,
      'Scene selection follows the background');
    if (name !== 'grid') {
      const img = new Image();
      img.src = '../../../shared/scenes/labs/' + name + '.webp';
      await img.decode();
      check(img.naturalWidth >= stage.clientWidth, 'Local panorama covers the stage');
    }
  }
  check(byId('labsQaActor') === actor && byId('labsQaBaseSpriteImg') === original && simulation === labs.qaEngine,
    'Changing scene or view preserves both animations');
  checkWidth('labsQaBenchCard', 'Combined preview');
  check(!byId('labsQaAssetFile').offsetWidth, 'developer details start hidden');
  byId('toggleDevHud').click();
  check(byId('labsQaAssetFile').offsetWidth && byId('labsQaGuideFloor').offsetWidth, 'developer details appear on demand');
  byId('toggleDevHud').click();
  byId('btnLabsQaSyncOverlay').click();
  document.querySelector('[data-qa-group-id="walls"]').click();
  const climb = document.querySelector('[data-qa-behavior-id="climb_left_wall"]');
  check(climb.offsetWidth && byId('labsQaArena') === arena, 'action group preserves the simulation');
  climb.click();
  check(climb.getAttribute('aria-pressed') === 'true', 'action selected');
  check(Math.abs(actor.getBoundingClientRect().left - arena.getBoundingClientRect().left) < 1,
    'Climbing follows the comparison pane wall');
  await Promise.all([byId('labsQaActorImg').decode(), original.decode()]);
  view('live');
  check(labs.activeQaBehavior === 'climb_left_wall' && arena.clientWidth === stage.clientWidth,
    'Return to full width without changing the selected action');
  const visible = () => [...document.querySelectorAll('[data-qa-behavior-id]')].filter(btn => btn.offsetWidth);
  const walls = visible();
  const row = climb.closest('[data-strip]');
  const toggle = row.querySelector('.panel-strip-toggle');
  toggle.click();
  check(!climb.offsetWidth, 'preview row collapses');
  input(byId('labsQaSearch'), 'walls climb');
  check(climb.offsetWidth && row.querySelector('.panel-strip-count').textContent == visible().length,
    'preview search restores matching row with filtered count');
  input(byId('labsQaSearch'), '');
  check(!climb.offsetWidth, 'clearing preview search restores disclosure');
  toggle.click();
  const list = row.querySelector('.panel-strip-list');
  climb.focus();
  climb.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  check(document.activeElement === walls.at(-1) && list.scrollLeft > 0 && climb.getAttribute('aria-pressed') === 'true',
    'End reveals the last action without playing it');
  walls.at(-1).click();
  byId('btnLabsQaNext').click();
  check(walls[0].getAttribute('aria-pressed') === 'true', 'step wraps within the chosen group');
  byId('btnLabsQaPrev').click();
  check(walls.at(-1).getAttribute('aria-pressed') === 'true', 'previous stays in group');
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true }));
  const search = byId('labsQaSearch');
  check(document.activeElement === search, 'find shortcut selects action search');
  input(search, 'walk left');
  check(visible().length && visible().every(btn => /walk/i.test(btn.textContent)), 'action search spans groups');
  byId('btnLabsQaNext').click();
  check(visible()[0].classList.contains('active'), 'step follows the filtered list');
  byId('btnLabsQaAutoRun').click();
  input(search, 'no-such-action');
  check(!byId('labsQaEmpty').hidden && byId('btnLabsQaAutoRun').disabled && labs._qaAutoTimer === null,
    'zero matches stops playback and disables controls');
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  check(visible()[0] === walls[0] && arena === byId('labsQaArena'), 'escape restores group and preserves the live arena');
  byId('btnLabsQaReset').click();
  const center = el => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
  check(Math.abs(center(arena) - center(byId('labsQaActor'))) < 1 && labs.activeQaBehavior === 'Stand',
    'reset centers the actor in the resized arena');
  byId('btnLabsQaAutoRun').click();
  check(labs._qaAutoTimer !== null, 'cycle starts');
  document.querySelector('[data-labs-category-pill="telemetry"]').click();
  check(labs._qaRafId === null && labs._qaAutoTimer === null, 'hidden preview stops both loops');
  const bar = byId('boltzmannBarsStack').firstElementChild;
  input(byId('labsBoltzmannTauSlider'), '80');
  check(byId('labsTauVal').textContent === '0.80' && bar === byId('boltzmannBarsStack').firstElementChild,
    'telemetry updates existing bars');
  for (const tab of document.querySelectorAll('[data-labs-category-pill]')) {
    tab.click();
    checkWidth('labsContainer', tab.textContent);
  }
  category('simulators');
  byId('btnSimulateStream').click();
  await settle(() => !labs.isStreaming);
  check(byId('simStreamText').offsetWidth && byId('simStreamText').textContent === labs.streamOutput,
    'speech simulator displays the finished reply');
  byId('btnSimulateTool').click();
  check(byId('simToolText').offsetWidth && byId('simToolText').textContent === 'change_pose · Jump',
    'tool simulator names the action it requested');
  category('bench');
  check(byId('labsLiveEventLog').querySelector('.labs-log-row'), 'preview actions appear in the log');
  byId('btnClearLabsLog').click();
  check(byId('labsLiveEventLog').querySelector('.labs-log-empty') && arena.isConnected, 'clear only refreshes the log');
  const rest = document.querySelector('[data-behavior-group^="Rest"]');
  const restToggle = rest.querySelector('.panel-strip-toggle');
  check(!rest.querySelector('.panel-strip-list').offsetWidth, 'secondary actions initially collapsed');
  input(byId('labsBehaviorSearchInput'), 'sit rest');
  const sit = rest.querySelector('[data-action="Sit"]');
  check(sit.offsetWidth && restToggle.getAttribute('aria-expanded') === 'true', 'search combines group and action names');
  sit.click();
  check(sit.getAttribute('aria-pressed') === 'true', 'triggered action gives feedback');
  byId('labsBehaviorSearchInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  check(!sit.offsetWidth && byId('labsBehaviorSearchInput').value === '', 'Esc restores the original groups');
  input(byId('labsBehaviorSearchInput'), 'missing-action-999');
  check(!byId('labsNoActions').hidden, 'empty action search');
  input(byId('labsBehaviorSearchInput'), 'walk');
  check(byId('labsNoActions').hidden && document.querySelector('.behavior-action-chip:not([hidden])').offsetWidth,
    'filtered actions');
  document.querySelector('[data-labs-category-pill="preview"]').click();
  check(labs._qaRafId !== null, 'preview resumes');
  const previousShell = hub.currentShellId;
  hub.selectShell('ghostshell_shimeji', false);
  const ghostSize = byId('labsQaStage').clientHeight * 0.61 * 0.4;
  for (const mode of ['live', 'source', 'compare']) {
    view(mode);
    if (mode !== 'source') check(Math.abs(byId('labsQaActor').offsetWidth - ghostSize) < 1, 'GhostShell live size in ' + mode);
    if (mode !== 'live') check(Math.abs(byId('labsQaBaseSpriteImg').offsetHeight - ghostSize) < 1, 'GhostShell source size in ' + mode);
  }
  view('live');
  hub.selectShell(previousShell, false);
  hub.switchTab('tab-stage');
  check(labs._qaRafId === null, 'preview stops when leaving Labs');
}

async function checkLabAccess({ check, byId, settle }) {
  const hub = window.ghostShellApp;
  hub.switchTab('tab-labs');
  const originalAccess = hub.labs.permissionGate.getSnapshot();
  byId('labsPowerTier').click();
  check(hub.labs.activeCategory === 'governor', 'frame rate shortcut opens Performance');
  const choose = state => {
    const select = byId('labsPermission-video');
    select.value = state;
    select.dispatchEvent(new Event('change'));
  };
  choose('DENIED');
  await settle(() => byId('labsChannel-video').disabled);
  choose('SESSION_ONLY');
  await settle(() => !byId('labsPermissionStatus').hidden);
  check(byId('labsPermission-video').value === 'DENIED' && byId('labsChannel-video').disabled &&
    byId('labsPermissionStatus').textContent === 'Test declined', 'access denial restores previous controls and explains why');
  hub.handleOverlayMessage({ type: 'sensory-permissions-updated', config: originalAccess });
  check(byId('labsPermission-video').value === originalAccess.permissions.video, 'external changes refresh Labs access');
  hub.switchTab('tab-stage');
}

// Include optional editions even if the corresponding pack isn't installed.
async function checkStillWorlds({ check }) {
  const scenes = new Set();
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  for (const [id, { art, motion, floor, planes }] of SHELLDEX_PRINTS) {
    check(!scenes.has(art) && motion, id + ' needs a distinct scene and motion');
    scenes.add(art);
    const image = new Image();
    image.src = `../../../shared/scenes/still-worlds/islands/${art}.webp`;
    await image.decode();
    check(image.width * 3 === image.height * 2, `${art} must fill a 2:3 card`);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const alpha = (x, y) => ctx.getImageData(x, y, 1, 1).data[3];
    check(alpha(32, Math.round(floor * .96)) > 200 && alpha(32, 94) < 10,
      `${art} needs a solid landing and transparent space below the island`);
    image.src = `../../../shared/scenes/still-worlds/${art}.webp`;
    await image.decode();
    check(image.width * 3 === image.height * 2, `${art} background must match its island`);
    for (const name of planes || []) {
      if (name === 'sun' || name === 'ring') continue;
      image.src = `../../../shared/scenes/still-worlds/depth/${art}-${name}.webp`;
      await image.decode();
      check(image.width * 3 === image.height * 2, `${art} ${name} must align with the card`);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const solid = rgba.filter((v, i) => i % 4 === 3 && v > 128).length;
      const area = canvas.width * canvas.height;
      check(name === 'sky' ? solid === area : solid > 5 && solid < area / 2,
        `${art} ${name} needs an opaque sky or an isolated cutout`);
    }
  }

}

async function checkCommunityPacks({ check, byId, input, settle }) {
  await settle(() => window.ghostShellApp?.shelldex);
  const hub = window.ghostShellApp;
  const original = hub.currentShellId;
  hub.switchTab('tab-studio');
  const atelier = () => byId('studioFrame').contentDocument?.getElementById('browseCommunity');
  await settle(() => atelier() && !atelier().hidden);
  check(atelier().textContent.trim() === 'Browse community shells', 'Atelier offers the community catalog');
  const more = atelier().ownerDocument.getElementById('moreActions');
  const trigger = more?.offsetWidth ? more : atelier();
  if (trigger === more) more.click();
  check(atelier().offsetWidth > 0, 'community command is visible before opening');
  atelier().click();
  const browser = document.querySelector('.dex-packs');
  const cards = () => browser.querySelectorAll('#packGrid .pastel-shell-card');
  await settle(() => cards().length === 4 && !browser.querySelector('[data-refresh]').disabled);
  for (const tile of cards()) {
    const stage = tile.querySelector('.card-avatar-circle');
    check(!stage.querySelector('.card-landscape') && getComputedStyle(stage, '::before').backgroundImage.includes('thermoptic_weave.jpg'),
      'Browse uses the woven collection backdrop without an island');
  }
  const orbis = [...cards()].filter(tile => tile.dataset.shellId.startsWith('orbi_'));
  check(orbis.length === 2, 'community downloads group Navy and Pink independently');
  for (const tile of orbis) {
    const picker = tile.querySelector('.portrait-picker');
    if (!picker) continue;
    const choices = picker.querySelectorAll('.portrait-choice');
    check(choices.length === 2 && !tile.querySelector('.card-shell-name small'), 'only the chosen character’s editions appear');
    const old = tile.dataset.shellId;
    picker.querySelector('[aria-pressed=false]').click();
    check(!tile.isConnected && !document.querySelector('.dex-pack-detail[open]') &&
      [...cards()].some(c => c.dataset.shellId !== old && ShellVariants.key(c.dataset.shellId) === ShellVariants.key(old)),
      'the community tray previews an edition without opening or installing it');
  }
  const multi = [...cards()].find(tile => tile.querySelector('.portrait-picker'));
  if (multi) {
    multi.querySelector('.card-info-btn').click();
    const viewer = document.querySelector('.dex-pack-detail[open]');
    const tray = viewer.querySelector('.dex-zoom > .portrait-picker');
    check(tray && getComputedStyle(tray).flexDirection === 'column' &&
      tray.getBoundingClientRect().top > viewer.querySelector('.dex-card-num').getBoundingClientRect().bottom &&
      !viewer.querySelector('select[data-variation]'), 'community details place the portrait tray below the serial');
    const other = tray.querySelector('[aria-pressed=false]');
    other.click();
    check(document.activeElement.title === other.title && document.activeElement.matches('.portrait-choice[aria-pressed=true]') &&
      hub.currentShellId === original, 'the detail tray keeps focus and leaves the active shell alone');
    viewer.close();
    await settle(() => !viewer.querySelector('.dex-print'));
  }
  const installed = browser.querySelector('[data-shell-id="rubber_pirate_shimeji"]');
  check(browser.open && browser.textContent.includes('saved catalog') &&
    installed.querySelector('.card-deployed-pill') && !installed.querySelector('[data-install]'),
    'saved catalog protects installed editions');
  installed.querySelector('.card-info-btn').click();
  const detail = document.querySelector('.dex-pack-detail');
  const header = detail.querySelector('.pack-index');
  check(header.children.length === 2 && header.querySelector('#packName + .pack-number'),
    'pending playback leaves only the name and number in the header');
  check(detail.querySelector('[aria-label="Pack"] [aria-label="Review"]').textContent.includes('Playback pending'),
    'pending playback remains visible in the Pack facts');
  detail.close();
  await settle(() => !detail.querySelector('.dex-print'));
  const size = byId('wardrobeUnifiedSheet').dataset.previewSize;
  const target = size === 'large' ? 'compact' : 'large';
  browser.querySelector('[data-size="' + target + '"]').click();
  check(byId('packSheet').dataset.previewSize === target &&
    byId('wardrobeUnifiedSheet').dataset.previewSize === size, 'resizing packs preserves Deploy settings');
  browser.querySelector('[data-filter=Available]').click();
  check(cards().length === 1 && cards()[0].querySelector('[data-install]'), 'available filter keeps installable cards');
  browser.querySelector('[data-filter=All]').click();
  input(browser.querySelector('input'), 'example');
  check(cards().length === 1 && cards()[0].textContent.includes('1.5 MB'),
    'community search finds the creator and shows the download size');
  cards()[0].querySelector('.card-info-btn').click();
  check(detail.open && detail.textContent.includes('Local example'), 'card shows pack credits before installation');
  const view = selector => detail.querySelector(selector);
  const frontIdle = () => view('.pack-face .is-playing .dex-actor img')?.src.endsWith('/idle.gif');
  await settle(frontIdle);
  check(detail.dataset.side === '0' && view('.pack-meta').inert && !view('.pack-stage .dex-actor') &&
    !view('.portrait-picker'), 'a single edition opens directly on Idle without a tray');
  const sides = [...detail.querySelectorAll('button[data-side]')];
  check(sides.length === 3 && sides.every(b => b.querySelector('svg') && b.ariaLabel && !b.textContent.trim()),
    'all three card views have accessible icon controls');
  check(!view('[data-preview], input[type=range], input[type=search]') &&
    getComputedStyle(view('.pack-actions')).visibility === 'hidden', 'artwork and details never have a player or timeline');
  view('.pack-face').click();
  check(detail.dataset.side === '1' && !view('.pack-meta').inert && view('.pack-index').children.length === 2 &&
    !view('.pack-more').open, 'Panorama opens with the summary collapsed and no approval badge');
  const playingIdle = () => view('.pack-stage .is-playing .dex-actor img')?.src.endsWith('/idle.gif');
  await settle(playingIdle);
  check(!view('.pack-face .dex-actor'), 'only the visible face plays');
  const panorama = view('.pack-meta');
  // Measure the tray in the card plane, after the perspective turn finishes.
  await Promise.all(panorama.getAnimations().map(animation => animation.finished));
  const summary = view('.pack-more summary');
  const title = view('#packName');
  const name = title.getBoundingClientRect();
  const number = view('.pack-number').getBoundingClientRect();
  const face = panorama.getBoundingClientRect();
  check(title.textContent === 'Daybreak' && name.width && name.left > face.left && name.left < face.left + face.width * .1 &&
    name.right < number.left && Math.abs(name.top + name.height / 2 - number.top - number.height / 2) < 1,
    'the name sits in the top left, aligned with the number');
  check(view('[data-choose-action]').offsetWidth && !view('[data-next-action],[data-prev-action]'),
    'details keep a single action picker');
  check(number.right > face.right - face.width * .1 && number.bottom < face.top + face.height * .1,
    'the number stays in the top right corner');
  check(summary.textContent.includes('Actions') && !summary.textContent.includes('Rarity') &&
    summary.querySelector('[data-stat=motion] svg path') && getComputedStyle(summary.querySelector('small')).visibility === 'hidden' &&
    summary.firstElementChild.dataset.stat === 'receive' &&
    summary.querySelector('[data-stat=receive] b').textContent === '4' && !summary.textContent.includes('MB') &&
    !summary.querySelector('[title]') && summary.querySelector('small').getBoundingClientRect().bottom < summary.getBoundingClientRect().top,
    'Downloads leads the tray and labels float above the values');
  const scene = view('.pack-stage');
  await settle(() => scene.querySelector('.pack-weather.is-live'));
  const weather = scene.querySelector('.pack-weather canvas');
  const firstFrame = weather.toDataURL();
  await settle(() => weather.toDataURL() !== firstFrame);
  check(getComputedStyle(weather).pointerEvents === 'none' && detail.querySelectorAll('.pack-weather').length === 1,
    'the card has one moving weather layer behind the controls');
  check(scene.offsetWidth === panorama.clientWidth && scene.offsetHeight > panorama.clientHeight * .65,
    'Panorama gives the artwork the full width and most of the card');
  view('.pack-more summary').click();
  const tabs = [...detail.querySelectorAll('.pack-pages button')];
  const expandedName = title.getBoundingClientRect();
  check(expandedName.left === name.left && expandedName.top === name.top, 'expanding the tray keeps the name in place');
  const model = view('.pack-facts [aria-label^="Image model"]');
  check(view('.pack-more').open && model.textContent.includes('Example A') && model.querySelector('svg') &&
    view('.pack-facts').textContent.includes('Local example') && !view('.pack-identity').textContent.includes('Local example') &&
    !view('.pack-facts').textContent.includes('Not recorded'), 'the model and creator appear in Credits, away from the title');
  check(tabs.length === 3 && tabs.every(tab => tab.ariaLabel && tab.querySelector('svg')) &&
    tabs.filter(tab => tab.innerText.trim()).length === 1, 'only the active section has a visible label');
  panorama.focus();
  check(getComputedStyle(panorama).outlineStyle === 'none' && getComputedStyle(panorama, '::after').boxShadow === 'none',
    'keyboard focus does not outline the entire painting');
  model.click();
  check(!view('.pack-facts :is(button,a,[role="button"]),.pack-value') &&
    view('.pack-more').open && !model.closest('.pack-facts').hidden && detail.dataset.side === '1' &&
    getComputedStyle(model.lastElementChild).userSelect === 'text', 'fields stay readable and selectable directly in the tray');
  tabs[0].dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true, cancelable:true}));
  check(view('.pack-facts:not([hidden])').ariaLabel === 'Pack' && document.activeElement === tabs[1],
    'arrow keys switch sections within the icon tray');
  check(view('.pack-facts:not([hidden])').textContent.includes('1.5 MB'), 'ZIP size remains visible under Pack');
  check(view('.pack-facts:not([hidden]) [aria-label="Review"]').textContent.includes('Approved'),
    'the review status is available under Pack');
  check(!/\b(activities|activity|actions?|downloads?|clips?)\b/i.test(view('.pack-facts:not([hidden])').textContent),
    'Pack does not repeat the tray counts');
  view('.pack-pages button:last-child').click();
  check(view('.pack-facts:not([hidden])').textContent.includes('Paper'), 'edition page retains tags');
  check(scene.offsetHeight > panorama.clientHeight / 2 && panorama.scrollHeight <= panorama.clientHeight + 1 &&
    panorama.scrollWidth <= panorama.clientWidth + 1, 'expanded facts preserve most of the art and fit on the card');
  check(scene.contains(weather), 'opening the credits keeps the same weather canvas');
  sides[2].click();
  check(!weather.isConnected && !weather.parentElement.classList.contains('is-live'), 'the reverse stops card effects');
  sides[1].click();
  check(!view('.pack-more').open && scene.offsetHeight > panorama.clientHeight * .65,
    'turning back restores Panorama');
  view('.pack-more summary').click();
  check(view('.pack-facts:not([hidden])').ariaLabel === 'Edition', 'reopening facts keeps the selected tab');
  view('.pack-more summary').click();
  view('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
  await settle(() => view('.pack-stage .is-playing'));
  view('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
  await settle(() => view('.pack-stage .is-playing'));
  check(view('.pack-action-name').textContent === 'Walk' && detail.dataset.side === '1',
    'choosing a clip leaves the player and metadata on the same face');
  view('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
  await settle(playingIdle);
  check(view('.pack-action-name').textContent === 'Idle', 'keyboard navigation wraps to animated Idle');
  const choose = view('[data-choose-action]');
  choose.click();
  const query = view('.pack-action-menu input');
  const press = key => query.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles:true, cancelable:true}));
  check(choose.ariaExpanded === 'true' && document.activeElement === query, 'action menu opens on the filter');
  query.value = 'walk';
  query.dispatchEvent(new Event('input'));
  check(view('[role=option]:not([hidden])')?.textContent === 'Walk', 'search narrows the actions');
  press('Enter');
  await settle(() => view('.pack-stage .is-playing'));
  check(view('.pack-action-name').textContent === 'Walk' && document.activeElement === choose, 'Enter plays the choice and returns focus');
  choose.click();
  press('Escape');
  check(detail.open && choose.ariaExpanded === 'false' && detail.dataset.side === '1', 'Escape closes only the action menu');
  view('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
  await settle(playingIdle);

  view('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
  view('#packName').click();
  check(detail.dataset.side === '2' && !view('.pack-back').inert && view('.pack-back').dataset.plate &&
    !view('.dex-actor'), 'the engraved back stops playback');
  view('.pack-back').click();
  check(detail.dataset.side === '0' && !view('.pack-face').inert && hub.currentShellId === original,
    'rapid turns return to the print without deploying');
  sides[1].click();
  view('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
  await settle(() => view('.pack-stage .is-playing'));
  sides[0].click();
  await settle(frontIdle);
  check(!view('.pack-stage .dex-actor') && view('.pack-meta').inert, 'returning to the print replaces the chosen action with Idle');
  const install = detail.querySelector('[data-install]');
  check(install.textContent.trim() === 'Install shell', 'installation has an explicit action');
  const resolution = detail.querySelector('[data-resolution]');
  check(resolution?.value === '1440', 'default pack size is 1440p');
  resolution.value = '720';
  resolution.dispatchEvent(new Event('change', {bubbles:true}));
  install.click();
  await settle(() => browser.querySelector('[role=status]').textContent.includes('Daybreak is ready · 720p GIF + WebP'));
  check(!detail.open && !cards()[0].querySelector('[data-install]') &&
    hub.currentShellId === original && hub.currentTab === 'tab-studio', 'installation preserves Atelier and active shell');
  browser.close();
  await settle(() => !browser.isConnected);
  check(trigger.offsetWidth > 0 && trigger.ownerDocument.activeElement === trigger, 'closing restores the visible Atelier trigger');
  hub.switchTab('tab-shelldex');
  for (const [id, label] of [['browseShellDex', 'Browse community shells'], ['btnShelldexNewEgg', 'New egg']]) {
    const button = byId(id);
    check(button.innerText.trim() === label && button.querySelector('span')?.offsetWidth > 0,
      `Shelldex shows “${label}” next to its icon without hovering`);
  }
}

async function checkShelldex({ check, byId, input, checkWidth, fits, settle }) {
  const hub = window.ghostShellApp;
  hub.switchTab('tab-shelldex');
  const dex = hub.shelldex;
  const grid = byId('shelldexDexGrid');
  const search = byId('shelldexSearchInput');
  const dialog = byId('dexDetails');
  const prints = [...grid.querySelectorAll('[data-dex-shell]')];
  const orbis = prints.filter(card => card.dataset.dexShell.startsWith('orbi_'));
  check(orbis.length === 2, 'the Dex keeps both Orbi characters visible');
  for (const card of orbis) {
    const picker = card.closest('.style-stack')?.querySelector('.portrait-picker');
    if (!picker) continue;
    check(picker.querySelectorAll('canvas').length === 2, 'both editions have a portrait in the Dex');
  }
  for (const tray of grid.querySelectorAll('.style-stack > .portrait-picker')) {
    const serial = tray.parentElement.querySelector('.dex-card-num').getBoundingClientRect();
    const box = tray.getBoundingClientRect();
    check(getComputedStyle(tray).flexDirection === 'column' && box.top > serial.bottom &&
      Math.abs(box.right - serial.right) < 2 && tray.scrollWidth <= tray.clientWidth,
      'the gallery tray follows the right edge of the serial');
  }
  const [first, second] = prints;
  const pinned = ShellRoster.featuredIds.filter(id => prints.some(card => card.dataset.dexShell === id));
  check(prints.slice(0, pinned.length).map(card => card.dataset.dexShell).join() === pinned.join(),
    'the featured shells lead the Dex');
  const ranked = prints.filter(card => !pinned.includes(card.dataset.dexShell));
  const quality = hub.companions.filter(shell => !ShellRoster.isArchived(shell.id) &&
    window.isCompanionAssetAvailable(shell) && !pinned.includes(shell.id)).sort(ShellLibrary.compare);
  const families = [...new Set(quality.map(shell => ShellVariants.key(shell.id)))];
  check(families.length >= 2 && families.slice(0, 2).every((key, i) =>
    ShellVariants.key(ranked[i].dataset.dexShell) === key),
    'the two highest rated families follow the featured shells');
  const evolving = prints.filter(card => card.querySelector('.growth-front'));
  if (evolving.length) {
    document.querySelector('[data-dex-cat=Evolving]').click();
    check(prints.every(card => !card.hidden === evolving.includes(card)), 'only Evolving shells appear');
    evolving[0].click();
    await settle(() => byId('dexDetailHabitat').querySelector('.is-playing .dex-idle')?.src.includes('/baby--idle.'));
    dialog.querySelector('button[data-side="1"]').click();
    const details = dialog.querySelector('.pack-meta');
    const lineage = () => details.querySelector('.growth-lineage');
    const activeClip = () => details.querySelector('.dex-actor img')?.src.split('/').pop();
    await settle(() => lineage() && activeClip()?.startsWith('baby--'));
    check(lineage().querySelectorAll('canvas').length === 5 &&
      lineage().querySelectorAll('[data-age-state="future"]').length === 4 &&
      lineage().querySelector('.growth-next')?.textContent === 'Lv 4', 'Details opens on the current age and its lineage');
    check(details.querySelector('[data-stat="layers"]').textContent.includes('5'), 'Details includes the five forms');
    await Promise.all(details.getAnimations().map(animation => animation.finished));
    const stops = [...lineage().querySelectorAll('ol > li')];
    check(stops.length === 6 && stops[0].querySelector('img[alt=Egg]') && !stops[0].querySelector('button') &&
      stops[1].querySelector('[data-age="baby"]') && stops[1].querySelector('[data-replay-age="0"]'),
      'the static egg precedes the first replayable form');
    await stops[0].querySelector('img[alt=Egg]').decode();
    const [egg, baby, next] = stops.map(el => el.getBoundingClientRect());
    check(egg.right < baby.left && baby.right < next.left &&
      Math.abs(egg.top + egg.height / 2 - baby.top - baby.height / 2) < 2, 'egg and portraits share a row');
    const [level, xp, track] = [...lineage().querySelector('.growth-amount').children].map(el => el.getBoundingClientRect());
    const cardName = details.querySelector('.pack-index h2');
    const meterTitle = () => lineage().querySelector('.growth-card-title')?.textContent;
    check(!cardName.getClientRects().length && details.querySelector('.pack-number').getClientRects().length &&
      meterTitle() === cardName.textContent + ' Lvl 1' && details.querySelector('.pack-actions').getBoundingClientRect().bottom < level.top,
      'evolution details pairs the name and level below the action picker and keeps the number in the corner');
    check(level.right < xp.left && level.bottom <= track.top + 1 && xp.bottom <= track.top + 1 &&
      Math.abs(level.left - track.left) < 2 && Math.abs(xp.right - track.right) < 2,
      'level and XP sit above opposite ends of the same bar');
    details.querySelector('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
    await settle(() => activeClip()?.startsWith('baby--') && !activeClip().includes('idle'));
    const action = details.querySelector('.pack-action-name').textContent;
    const summary = details.querySelector('summary');
    summary.click();
    check(!lineage().querySelector('ol').getClientRects().length && details.querySelector('.pack-pages').offsetWidth &&
      cardName.getClientRects().length, 'expanded metadata replaces the lineage and restores the name in the header');
    const editionFacts = details.querySelector('.pack-facts:not([hidden])');
    check(editionFacts.querySelector('[aria-label="Story"]') && editionFacts.querySelector('[aria-label="Nature"]'),
      'an evolving shell opens on its own story and traits');
    summary.click();
    check(lineage().querySelector('ol').getClientRects().length && dialog.dataset.side === '1',
      'closing metadata restores the same evolution view');
    dialog.querySelector('button[data-side="2"]').click();
    byId('btnDexAbout').click();
    check(byId('dexLineage').querySelectorAll('canvas').length === 5 &&
      byId('dexLineage').querySelector('.growth-next')?.textContent === 'Lv 4', 'new shells show the five ages and next evolution');
    const locked = () => [...byId('dexLineage').querySelectorAll('[data-age-state="future"] canvas')];
    check(locked().length === 4 && locked().every(el => getComputedStyle(el).filter.includes('blur')),
      'future forms are obscured');
    const id = evolving[0].dataset.dexShell;
    hub.handleOverlayMessage({ type: 'shell-growth', feedback: true,
      grant: { id, entry: { xp: 44, form: 'baby' }, gain: 5, levelUp: true, ready: true } });
    const accept = byId('dexLineage').querySelector('[data-evolve]');
    dialog.querySelector('button[data-side="1"]').click();
    const evolve = lineage().querySelector('[data-evolve]');
    await Promise.all(details.getAnimations().map(animation => animation.finished));
    const trackReady = lineage().querySelector('.growth-track.is-ready').getBoundingClientRect();
    const glow = evolve.getBoundingClientRect();
    check(meterTitle() === cardName.textContent + ' Lvl 4' && trackReady.width > 0 &&
      lineage().querySelector('.growth-card-title').getBoundingClientRect().right < trackReady.left,
      'the full meter keeps the name before the level and leaves room for the track');
    check(evolve.getAttribute('aria-label') === 'Evolve ' + ShellGrowth.names.get(id) && evolve.querySelector('img.evolution-emblem') &&
      !lineage().textContent.match(/ready|evolve/i) && glow.height >= 40 && glow.bottom < summary.getBoundingClientRect().top,
      'only the accessible evolution icon is visible on the full meter');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mark = evolve.querySelector('.evolution-emblem');
    await mark.decode();
    check(mark.currentSrc.endsWith('/icons/adolescent.svg' + (reduced ? '#still' : '')) &&
      mark.naturalWidth === 64 &&
      getComputedStyle(lineage().querySelector('.growth-track i'), '::before').animationName ===
        (reduced ? 'none' : 'evolution-sweep'), 'the sprout loads and the meter respects reduced motion');
    check(Math.abs(trackReady.right - glow.left) < 6 &&
      Math.abs(trackReady.top + trackReady.height / 2 - (glow.top + glow.height / 2)) < 2,
      'the meter leads directly into the evolution icon');
    details.querySelector('[data-choose-action]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', bubbles:true}));
    check(accept?.dataset.evolve === id && locked().length === 4 && !document.querySelector('.growth-reveal'),
      'reaching a milestone waits for the player');
    evolve.click();
    hub.handleOverlayMessage({ type: 'shell-growth', feedback: true,
      grant: { id, entry: { xp: 44, form: 'adolescent' }, gain: 0, evolved: true, token: 1 } });
    const reveal = document.querySelector('dialog.growth-reveal[open]');
    check(reveal?.querySelector('canvas') && reveal.querySelector('#btnHatchSound') &&
      reveal.querySelector('.growth-result .evolution-emblem')?.src === mark.src &&
      reveal.querySelector('.growth-charge').textContent.includes('Level 4'), 'evolution uses the hatch scene');
    reveal.querySelector('.growth-skip').click();
    check(!reveal.isConnected && !details.inert && !byId('dexDetailHabitat').querySelector('.growth-front') &&
      locked().length === 3 && byId('dexLineage').querySelector('.growth-next')?.textContent === 'Lv 9',
      'skipping preserves the open card and reveals exactly one new form');
    await settle(() => activeClip() && !activeClip().includes('baby--'));
    check(details.querySelector('.pack-action-name').textContent === action &&
      lineage().dataset.rarity === 'Rare' && meterTitle() === cardName.textContent + ' Lvl 4' && !lineage().textContent.includes('Adolescent') &&
      lineage().querySelectorAll('[data-age-state="future"]').length === 3,
      'a live evolution advances the visible form, rarity and lineage without changing actions');
    const snapshot = () => JSON.stringify([hub.shelldex.state, Growth.get(hub.companions.find(s => s.id === id))]);
    const beforeReplay = snapshot();
    check(!lineage().querySelector('[data-age-state="future"] button'), 'future forms cannot replay');
    lineage().querySelector('button[data-replay-age="1"]').click();
    const repeat = document.querySelector('dialog.growth-reveal[open]');
    check(repeat?.querySelector('.growth-result .evolution-emblem')?.src === mark.src &&
      repeat.querySelector('.growth-charge').textContent.includes('Level 4'), 'unlocked portrait replays its evolution');
    repeat.querySelector('.growth-skip').click();
    lineage().querySelector('[data-replay-age="0"]').click();
    const hatch = document.querySelector('#shelldexRevealOverlay[open]');
    check(hatch?.querySelector('.hatch-idle').src.includes('baby--') &&
      hatch.querySelector('.hatch-place .evolution-emblem')?.src.endsWith('/icons/baby.svg'), 'the first form replays the hatch');
    hatch.querySelector('#btnRevealSkip').click();
    hatch.querySelector('#btnRevealContinue').click();
    check(!hatch.isConnected && dialog.dataset.side === '1' && snapshot() === beforeReplay,
      'replay leaves XP, form, island and the open details view intact');
    byId('btnDexClose').click();
    await settle(() => !byId('dexDetailHabitat').childElementCount);
    document.querySelector('[data-dex-cat=All]').click();
  }
  checkWidth('shelldexContainer', 'Dex');
  for (const card of grid.querySelectorAll('[data-dex-shell]')) {
    const edition = SHELLDEX_PRINTS.get(card.dataset.dexShell);
    const print = card.querySelector('.dex-print');
    if (edition) {
      check(print.dataset.art === edition.art && print.dataset.motion === edition.motion,
        card.dataset.dexShell + ' must show its own scene and motion');
    } else {
      check(print.dataset.art === 'classic', 'new packs fall back to their home island');
    }
  }
  input(search, 'Masterpiece');
  // The local HD pack can place another Masterpiece ahead of GhostShell.
  const rose = grid.querySelector('[data-dex-shell="yor_plugsuit_hd_shimeji"]');
  if (rose) check(!rose.hidden && rose.querySelector('[data-art="midnight_rose"]'), 'HD rose edition is searchable');
  const ghost = grid.querySelector('[data-dex-shell="ghostshell_ghost_shimeji"]:not([hidden])');
  ghost.click();
  const zoom = dialog.querySelector('.dex-zoom');
  const habitat = byId('dexDetailHabitat');
  const land = habitat.querySelector('.dex-land');
  check(dialog.open && dialog.dataset.art === 'void' && zoom.getAnimations().length &&
    getComputedStyle(land).backgroundImage.includes('islands/void.webp') &&
    habitat.querySelector('.dex-dust i') && habitat.querySelector('.dex-idle'),
    'rarity search and single click animate the illustrated card with its transparent island');
  await settle(() => land.querySelector('.pack-weather.is-live'));
  const weather = land.querySelector('.pack-weather');
  check(weather.dataset.painting === 'void' && weather.dataset.weather === 'gilt',
    'the gilded light follows the printed island');
  const bounds = dialog.querySelector('.dex-detail-stage').getBoundingClientRect();
  const point = (x, y) => zoom.dispatchEvent(new PointerEvent('pointermove', {
    clientX: bounds.left + x * bounds.width, clientY: bounds.top + y * bounds.height,
    bubbles: true, pointerType: 'mouse'
  }));
  const tilt = () => parseFloat(zoom.style.getPropertyValue('--dx')) || 0;
  point(.64, .5);
  check(dialog.classList.contains('is-inspecting'), 'the controls recede over the painting');
  point(1, .5);
  check(!dialog.classList.contains('is-inspecting') && !tilt(), 'the controls return at a stable edge');
  await settle(() => tilt() > 0);
  check(tilt() < .9, 'coalesced pointer events ease into the tilt');
  await settle(() => tilt() > .92);
  point(1.01, .5);
  await new Promise(requestAnimationFrame);
  check(tilt() > .85, 'crossing the edge by a few pixels does not snap the card flat');
  point(1.5, .5);
  await settle(() => tilt() === 0);
  habitat.click();
  await settle(() => dialog.querySelector('.pack-more'));
  check(dialog.dataset.side === '1' && habitat.inert && byId('dexReverse').inert, 'ShellDex opens Panorama before the back');
  check(!habitat.querySelector('.dex-actor') && dialog.querySelector('.pack-stage .pack-weather') === weather,
    'Panorama releases the front actor and reuses the weather layer');
  dialog.querySelector('.pack-more summary').click();
  check(dialog.querySelector('.pack-pages').children.length === 3, 'ShellDex shares all metadata tabs');
  dialog.querySelector('.pack-identity').click();
  check(!byId('dexReverse').inert && habitat.inert && !zoom.style.getPropertyValue('--dx'),
    'turning the card recenters it and enables only the reverse');
  byId('btnDexReplay').click();
  check(byId('dexReverse').inert && !habitat.inert, 'replay restores the animated front');
  byId('btnDexClose').click();
  await settle(() => document.activeElement === ghost && !habitat.childElementCount);
  check(!weather.isConnected && !weather.classList.contains('is-live'), 'closing releases the animated painting');
  check(search.value === 'Masterpiece', 'closing unloads the layers and preserves the filter');
  input(search, '#003');
  check(byId('shelldexTotalBadge').textContent === '1' && !dialog.open &&
    grid.querySelector('[data-dex-shell]:not([hidden])').dataset.dexShell === dex.selectedShellId,
    'catalog number picks the matching shell');
  search.focus();
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  check(dialog.matches(':modal') && byId('dexDetailNumber').textContent === '#003' &&
    byId('btnDexNext').hidden && byId('btnDexPrevious').hidden, 'Enter opens the single result without arrows');
  check(fits(byId('btnDexDeployShell')) && fits(byId('btnDexOpenCard')) && fits(byId('btnDexClose')),
    'compact modal keeps actions and close visible');
  byId('btnDexClose').click();
  await settle(() => document.activeElement === grid.querySelector('[data-dex-shell]:not([hidden])'));
  check(search.value === '#003', 'details keep the search');
  input(search, 'missing-shell-999');
  check(!byId('dexEmpty').hidden && !dialog.open, 'empty collection search');
  byId('resetDexFilters').click();
  check(document.activeElement === search && first.isConnected, 'clear keeps the grid and returns focus');
  first.focus();
  first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  check(document.activeElement === second && second.dataset.dexShell === dex.selectedShellId, 'keyboard selection');
  // Prefer the most layered painting available in the current collection.
  const ordered = Array.from(grid.querySelectorAll('[data-dex-shell]'));
  check(!ordered.some(card => ShellRoster.isArchived(card.dataset.dexShell)), 'archived editions stay out of the collection');
  const artOf = card => card.querySelector('.dex-print')?.dataset.art;
  const lunar = ordered.some(card => artOf(card) === 'lunar');
  const whale = !lunar && ordered.some(card => artOf(card) === 'tide');
  const target = ordered.findIndex(card => lunar ? artOf(card) === 'lunar' : whale ? artOf(card) === 'tide'
    : SHELLDEX_PRINTS.get(card.dataset.dexShell)?.planes?.includes('vista'));
  check(target >= 0, 'a layered scene is available');
  ordered[(target + ordered.length - 2) % ordered.length].click();
  byId('btnDexNext').click();
  byId('btnDexNext').click();
  await settle(() => habitat.querySelector(lunar ? '[data-plane="wisteria"]' : whale ? '[data-plane="mist"]' : '[data-plane="vista"]'));
  // Check the projected motion itself. The background recedes to the left,
  // while the foreground follows the pointer without changing paint order.
  point(.86, .5);
  await settle(() => tilt() > .6);
  const shift = selector => new DOMMatrix(getComputedStyle(habitat.querySelector(selector)).transform).m41;
  const positions = (lunar ? ['[data-plane="sky"]', '[data-plane="moon"]', '.dex-land', '[data-plane="colonnade"]',
    '.dex-card-sprite-box', '[data-plane="wisteria"]'] :
    whale ? ['[data-plane="sky"]', '[data-plane="whale"]', '.dex-land', '.dex-card-sprite-box', '[data-plane="mist"]'] :
    ['[data-plane="sky"]', '[data-plane="vista"]', '.dex-land', '.dex-card-sprite-box']).map(shift);
  check(positions[1] < 0 && positions[2] > 0 &&
    positions.every((value, i) => !i || value > positions[i - 1]) &&
    getComputedStyle(habitat.querySelector('.dex-land')).backgroundImage.includes(lunar ? 'lunar-plinth.webp' : 'islands/' + artOf(ordered[target]) + '.webp') &&
    !habitat.querySelector(lunar ? '[data-plane="whale"]' : '[data-plane="wisteria"]'), 'parallax levels preserve order without stale artwork');
  check(getComputedStyle(habitat.querySelector('.dex-sky')).display === 'none',
    'diorama removes the duplicate painting');
  byId('btnDexClose').click();
  await settle(() => !habitat.childElementCount);
  input(search, 'Orbi');
  const results = grid.querySelectorAll('[data-dex-shell]:not([hidden])');
  check(results.length === 2 && results[0].querySelector('.dex-card-name').textContent !==
    results[1].querySelector('.dex-card-name').textContent, 'Orbi search returns two independently named characters');
  results[0].click();
  check(dialog.open && !byId('btnDexNext').hidden, 'multiple results enable navigation');
  if (results[0].closest('.style-stack')) {
    const current = dex.selectedShellId;
    dialog.querySelector('.portrait-choice[aria-pressed=false]').click();
    await settle(() => habitat.querySelector('.is-playing .dex-idle'));
    check(dex.selectedShellId !== current && ShellVariants.key(dex.selectedShellId) === ShellVariants.key(current) &&
      !habitat.querySelector('.shell-pose') && dialog.dataset.side === '0', 'Dex switches edition within the character on Idle');
    dialog.querySelector('.portrait-choice[aria-pressed=false]').click();
  }
  byId('btnDexAbout').click();
  check(!byId('dexDetailBio').hidden && byId('dexDetailBio').textContent, 'show biography');
  byId('btnDexPrevious').click();
  check(dex.selectedShellId === results[results.length - 1].dataset.dexShell && byId('dexDetailBio').hidden,
    'previous wraps within filtered results and resets the biography');
  dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  check(dex.selectedShellId === results[0].dataset.dexShell, 'arrow keys wrap inside the dialog');
  await settle(() => habitat.querySelector('.is-playing .dex-idle'));
  check(!habitat.querySelector('.shell-pose, .shell-gift') && dialog.querySelectorAll('.dex-actor').length === 1,
    'paging starts only the new front idle');
  byId('btnDexNext').click();
  byId('btnDexClose').click();
  await settle(() => document.activeElement === results[1]);
  check(first.isConnected && search.value === 'Orbi', 'return to the last viewed shell without rebuilding the shelf');
  input(search, '');
  byId('btnShelldexNewEgg').click();
  check(byId('shelldexEggPopover'), 'egg picker opens');
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  check(document.activeElement === byId('btnShelldexNewEgg') && !dex.eggPickerOpen, 'picker returns focus');
  document.querySelectorAll('[data-dex-shell]')[2].click();
  const island = byId('btnDexViewIsland').dataset.jumpIsland;
  check(byId('dexDetails').open && island, 'opening an entry resolves its habitat');
  byId('btnDexViewIsland').click();
  check(!document.querySelector(':modal') && dex.viewMode === 'island' && dex.activeIslandId === island,
    'habitat link exits the dialog and opens the correct island');
  checkWidth('shelldexContainer', 'Island');
  const islandZoom = dex.cam.targetZoom;
  document.querySelector('[data-zoom="in"]').click();
  check(dex.cam.targetZoom > islandZoom, 'zoom in');
  document.querySelector('[data-zoom="reset"]').click();
  check(dex.cam.targetZoom === islandZoom, 'reset zoom');
  dex.setViewMode('dex');
  const shell = document.querySelector('[data-dex-shell]');
  shell.focus();
  shell.click();
  byId('btnDexDeployShell').click();
  await settle(() => document.querySelector('[data-dex-shell].is-deployed'));
  check(hub.currentShellId === shell.dataset.dexShell && !byId('dexDetails').open, 'deploy from shell details');
  document.querySelector('[data-dex-shell].is-deployed').click();
  check(byId('btnDexDeployShell').textContent.trim() === 'Recall', 'deployed shell offers recall');
  byId('btnDexDeployShell').click();
  await settle(() => !document.querySelector('[data-dex-shell].is-deployed'));
  document.querySelector('[data-dex-shell]').click();
  byId('btnDexOpenCard').click();
  check(hub.currentTab === 'tab-charcard' && !document.querySelector(':modal'), 'edit exits shell details');
  hub.switchTab('tab-stage');
}

async function checkQuickTour({ check, byId, fits, settle }) {
  const hub = window.ghostShellApp;
  const tour = hub.tutorialModal;
  const original = hub.currentShellId;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const calls = [];
  // Count explicit requests without deploying onto the test runner's desktop.
  tour.app = {
    currentShellId: 'ghostshell_shimeji', deployedShells: new Set(), companions: hub.companions,
    toggleShellDeployment: async id => { calls.push(id); },
  };
  try {
    byId('btnTrayAppearance').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    check(fits(byId('btnIntroDemoTop')), 'Quick tour is reachable in the theme picker');
    byId('btnIntroDemoTop').click();
    const dialog = byId('tutorialIntroModalOverlay');
    check(dialog.matches(':modal') && fits(byId('tourNext')), 'tour opens over the current view');
    const steps = [...dialog.querySelectorAll('.tutorial-scrubber-pill')];
    const current = () => steps.findIndex(b => b.getAttribute('aria-current') === 'step');
    check(steps.length === 5 && current() === 0, 'tour begins with shell selection');
    if (reduced) {
      for (const step of steps) {
        step.click();
        check(!dialog.getAnimations({ subtree: true }).length && byId('btnScrubLoop').hidden,
          'reduced motion uses static instructions');
        check(fits(byId('tutorialActorRoot')) || fits(dialog.querySelector('.tour-egg')), 'poster shows the action');
      }
    } else {
      byId('btnScrubLoop').click();
      check(tour.tracks.every(a => a.playState === 'paused'), 'pause stops every track');
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      check(current() === 1 && tour.tracks.every(a => a.playState === 'paused'), 'arrow navigation keeps the pause');
      // Compare the shared artwork on either side of every automatic cut.
      // Seek while paused so this works independently of the display refresh rate.
      const joins = [
        ['.tour-left', '.tour-right', '.tour-egg-print', '.tour-egg'],
        ['#mockDeviceFrame', '.tour-plinth', '#tutorialActorRoot'],
        ['#tutorialActorRoot'],
        ['#tutorialActorRoot'],
      ];
      const bounds = selector => {
        const element = dialog.querySelector(selector);
        const { x, y, width, height } = element.getBoundingClientRect();
        check(width > 0 && height > 0 && +getComputedStyle(element).opacity > .99, selector + ' visible at join');
        return [x, y, width, height];
      };
      tour.go(0);
      for (const [i, selectors] of joins.entries()) {
        for (const a of tour.tracks) a.currentTime = a.effect.getTiming().duration - .01;
        const outgoing = selectors.flatMap(bounds);
        tour.go(i + 1, true);
        for (const a of tour.tracks) a.currentTime = 0;
        const incoming = selectors.flatMap(bounds);
        check(incoming.every((v, j) => Math.abs(v - outgoing[j]) < .5), 'continuous tour join ' + (i + 1));
      }
      steps[1].click();
      byId('btnScrubLoop').click();
      const finishStep = () => steps[current()].firstElementChild.getAnimations()[0].finish();
      finishStep();
      await settle(() => current() === 2);
      steps.at(-1).click();
      finishStep();
      await settle(() => byId('btnScrubLoop').title === 'Replay tour');
      byId('btnScrubLoop').click();
      check(current() === 0, 'replay starts at the beginning');
      steps.at(-1).click();
    }
    check(!calls.length && fits(byId('btnPopOutLive')), 'previews cannot deploy a shell');
    const deploy = byId('btnPopOutLive');
    deploy.click();
    deploy.click();
    await settle(() => !dialog.open);
    check(calls.join() === 'ghostshell_shimeji' && !tour.tracks.length, 'one deployment and no surviving tracks');
    check(document.activeElement === byId('btnTrayAppearance'), 'tour restores focus to the appearance menu');
    if (hub.currentTab === 'tab-stage') {
      // The tour can open during a greeting. Closing it must leave the
      // original selection visible, with its idle frame restored.
      const sprite = byId('stageMascotImg');
      const active = sprite.parentElement.getAnimations().filter(a => Number.isFinite(a.effect.getComputedTiming().endTime));
      await Promise.allSettled(active.map(a => a.finished));
      await settle(() => !sprite.classList.contains('is-performing'));
      check(hub.currentShellId === original && fits(sprite), 'closing the tour preserves the stage companion');
    }
    tour.app.deployedShells.add('orbi_pink_shimeji');
    tour.show();
    byId('btnScrubHome').click();
    byId('btnPopOutLive').click();
    check(!dialog.open && calls.length === 1, 'replaying the tour preserves an existing deployment');
  } finally {
    tour.hide();
    tour.app = hub;
  }
}

// Page through the same Details dialog, including editions without an installed pack.
function checkDetailIslands({ check }) {
  const app = window.ghostShellApp;
  const dialog = document.createElement('dialog');
  dialog.className = 'dex-pack-detail';
  document.body.append(dialog);
  const portrait = app.shelldex._resolveRestSprite(app.getCurrentShell()).url;
  const viewer = createPackCard({ app, dialog, shellId: pack => pack.id,
    action: () => '', localArt: () => null, portraitSource: () => portrait });
  const cards = Array.from(SHELLDEX_PRINTS, ([id, { art }]) => ({ id, name: art, art }));
  for (const { id, name } of SHELLDEX_ISLANDS) cards.push({ id: 'classic_' + id, name });
  try {
    viewer.open(cards[0], cards, cards, 1);
    for (const [index, { id, art }] of cards.entries()) {
      if (index) dialog.querySelector('[data-next]').click();
      const stage = dialog.querySelector('.pack-stage');
      const background = getComputedStyle(stage).backgroundImage;
      if (art) {
        check(background.includes('/islands/' + art + '.webp') && background.includes('/still-worlds/' + art + '.webp'),
          id + ' needs its own island and sky in Details');
      } else {
        const { island } = app.shelldex.getHabitat(id, cards);
        check(background.includes(island.scapeUrl) && !background.includes('/islands/'),
          id + ' needs its classic landscape without the previous island');
      }
      const credits = dialog.querySelector('.pack-more');
      credits.open = true;
      check(getComputedStyle(stage).backgroundImage === background, id + ' lost its island with credits open');
      credits.open = false;
    }
  } finally {
    dialog.close();
    dialog.remove();
  }
}

async function checkReducedMotion({ check, byId, settle }) {
  const hub = window.ghostShellApp;
  // A static card needs the same painted landing as the animated front.
  for (const slug of ['ghostshell_ghost', 'nightlight_pastoral_hd', 'milk_pastoral_hd',
    'ino_apricot_silk', 'ino_apricot_bloom']) {
    const shell = hub.companions.find(item => item.id === slug + '_shimeji');
    if (!shell) continue;
    await openLocalCard(hub, shell);
    const card = document.querySelector('.dex-local-card[open]');
    const width = card.querySelector('.dex-zoom').clientWidth;
    const front = card.querySelector('.pack-face .dex-card-sprite-box');
    const island = '/islands/' + card.dataset.art + '.webp';
    check(Math.abs(front.offsetWidth - width * .30) <= 1, slug + ' keeps the smaller default size');
    if (slug.startsWith('ino_apricot_')) {
      const land = getComputedStyle(card.querySelector('.pack-face .dex-land'));
      check(land.display !== 'none' && land.backgroundImage.includes(island), slug + ' has a static island');
    }
    card.querySelector('button[data-side="1"]').click();
    const stage = card.querySelector('.pack-stage');
    check(Math.abs(stage.querySelector('.dex-card-sprite-box').offsetWidth - width * .34) <= 1,
      slug + ' fits the Details stage');
    check(getComputedStyle(stage).backgroundImage.includes(island), slug + ' keeps its island in Details');
    card.close();
    await settle(() => !card.isConnected);
  }
  await hub.openShellCard(hub.getCurrentShell());
  const local = document.querySelector('.dex-local-card[open]');
  await settle(() => local.querySelector('.pack-face .dex-rest-img')?.naturalWidth);
  check(!local.querySelector('.dex-actor'), 'reduced motion keeps the local print still');
  local.close();
  await settle(() => !local.isConnected);
  hub.stage.triggerJump();
  check(!byId('stageMascotImg').getAnimations().some(a => a.id === 'stageFeedback'), 'reduced motion skips hop');
  hub.switchTab('tab-shelldex');
  document.querySelector('[data-dex-shell]').click();
  const dialog = byId('dexDetails');
  check(dialog.open && !dialog.getAnimations({ subtree: true }).length &&
    !dialog.querySelector('.dex-plane, .dex-dust, .dex-idle'), 'reduced motion skips zoom, particles, floating and idle playback');
  dialog.querySelector('button[data-side="1"]').click();
  await settle(() => dialog.querySelector('.pack-stage .dex-rest-img')?.naturalWidth);
  check(!dialog.querySelector('.pack-stage .dex-actor'), 'Panorama respects reduced motion on Idle');
  check(!dialog.querySelector('.pack-weather.is-live'), 'reduced motion leaves the island painting still');
  byId('btnDexClose').click();
  hub.shelldex.setViewMode('island');
  hub.shelldex.setZoom(1.4);
  check(hub.shelldex.cam.zoom === 1.4 && hub.shelldex._rafId === null, 'direct zoom without ambient loop');
}

async function checkEvolutionOverlay({ check, settle }) {
  const app = window.ghostShellOverlay;
  await settle(() => app.companionManager.companions.size);
  const actor = [...app.companionManager.companions.values()][0];
  const id = actor.id;
  const p = actor.physics;
  app.closeAllChromeToIdle();
  actor.acknowledgeUnread();
  actor.hideHoverCard();
  p.x = 220;
  p.y = p.floorY;
  p.setState('idle');
  app.handleDashboardMessage({ type:'shell-growth', grant:{ id, entry:{ xp:15, form:'baby' }, gain:3 } });
  actor.showHoverCard();
  const meter = actor.hoverCard.querySelector('.growth-amount');
  check(meter?.textContent.includes('7 / 14 XP') && meter.querySelector('.growth-track').offsetWidth === meter.offsetWidth,
    'hover progress fits both the level and XP count over its track');
  actor.hideHoverCard();
  const grant = { id, entry: { xp: 44, form: 'baby' }, gain: 5, levelUp: true, ready: true };
  app.handleDashboardMessage({type:'shell-growth', grant});
  const button = () => actor.hoverCard.querySelector('.growth-evolve');
  const clickable = () => {
    const rect = button().getBoundingClientRect();
    return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('.growth-evolve');
  };
  await settle(() => clickable() === button());
  check(!actor.isHoverCardVisible(), 'the evolution button is clickable without opening the hover pill');
  actor.showHoverCard();
  await settle(() => button().querySelector('.growth-track').offsetWidth > 0);
  check(button().querySelector('i').style.width === '100%', 'a ready meter stays full');
  button().click();
  const start = [p.x, p.y, p.state];
  app.handleDashboardMessage({type:'shell-growth', grant:{id, token:9, evolved:true, entry:{xp:44,form:'adolescent'}}});
  check(!p.isRunning && actor.mascotEl.inert, 'only the evolving shell pauses');
  app.handleDashboardMessage({type:'shell-evolution-ended',id,token:8});
  check(!p.isRunning, 'a stale dismissal cannot end a different reveal');
  app.handleDashboardMessage({type:'shell-evolution-ended',id,token:9});
  check(p.isRunning && !actor.mascotEl.inert && !button() && start.join() === [p.x,p.y,p.state].join(),
    'same actor, coordinates and action return with no evolution button');
}

// Native mouse motion drives :hover and verifies the actual resize hit areas.
async function checkRideHover(wc) {
  const targets = await wc.executeJavaScript(`(async () => {
    const overlay = window.ghostShellOverlay;
    const rider = overlay.companionManager.getActiveCompanion();
    const p = rider.physics;
    overlay.heartbeatClock.stop();
    p.stop();
    p.x = innerWidth / 2;
    p.y = p.floorY;
    if (!p.rideCommand('ride_stand')) throw new Error('Cannot board for hover check');
    for (let i = 0; i < 240; i++) p.tick(1 / 60);
    await rider.rideEl.querySelector('img').decode();
    return ['.ride-handle.left', '.ride-deck', '.ride-handle.right'].map(selector => {
      const { x, y, width, height } = rider.rideEl.querySelector(selector).getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    });
  })()`);
  for (const [i, expected] of ['left', '', 'right'].entries()) {
    await wc.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', ...targets[i] });
    const visible = await wc.executeJavaScript(`[...document.querySelectorAll('.ride-handle')]
      .filter(el => getComputedStyle(el, '::before').opacity === '1')
      .map(el => el.classList.contains('left') ? 'left' : 'right').join(',')`);
    if (visible !== expected) throw new Error('Ride handles at ' + (expected || 'center') + ': ' + visible);
  }
  await wc.executeJavaScript('window.ghostShellOverlay.companionManager.getActiveCompanion().physics.cancelRide()');
  console.log('PASS checkRideHover');
}

async function checkOverlay({ check, byId, settle }) {
  const overlay = window.ghostShellOverlay;
  await settle(() => overlay.companionManager.getActiveCompanion());
  const dock = overlay.actionDock;
  overlay.showActionDock(false);
  check(byId('actionDockWing').dataset.reveal === 'dock', 'reveal rail on entry');
  for (const right of [false, true]) {
    dock.setExpandedMode('controls');
    dock.setPosition(110, 110, false, right);
    const wing = byId('actionDockWing');
    check(wing.dataset.reveal === 'drawer', 'expand drawer only');
    const rail = byId('dockPrimaryBar');
    check(right ? rail.offsetLeft === 0 : rail.offsetLeft > 0, 'rail stays next to shell');
    byId('dockQuickPin').focus();
    dock.setUnreadCount(right ? 2 : 3);
    check(document.activeElement === byId('dockQuickPin'), 'dock focus after refresh');
    check(byId('actionDockWing').dataset.reveal === 'none', 'skip re-entry on refresh');
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    check(!dock.isExpanded && document.activeElement === byId('dockBtnSettings'), 'Escape returns to rail');
  }
}

async function checkPairMenu({ check, settle }) {
  const overlay = window.ghostShellOverlay;
  await settle(() => overlay.companionManager.getActiveCompanion());
  const manager = overlay.companionManager;
  const prior = manager.getActiveCompanion();
  const menu = overlay.contextMenu;
  const actor = (id, x) => {
    const c = manager.deployCompanion(id + '_shimeji', {x, y: 200, dropFromTop: false});
    c.physics.isDeploymentDrop = false;
    c.physics.triggerAction('Stand');
    return c;
  };
  const ace = actor('crimson_ace', 160);
  const zero = actor('masked_tactician', 240);
  const green = actor('emerald_empress', 480);
  const play = (a,b,action) => {
    menu.show(120,120,a);
    menu.container.querySelector('[data-page="together"]').click();
    const select = menu.container.querySelector('.duo-partner select');
    check(select && select.options.length >= (action === 'duo_knight_oath' ? 2 : 1), 'explicit partner picker ' + JSON.stringify(
      [...manager.companions.values()].map(c => [c.id, c.shell.assetDir, c.physics.state, manager.pairPartners(c).length])));
    const ix = manager.pairPartners(a).indexOf(b);
    check(ix >= 0, 'desired partner is available');
    select.value = String(ix);
    select.dispatchEvent(new Event('change'));
    check(!menu.container.querySelector('[data-action="couple_kiss"]'), 'no romantic menu for this duo');
    menu.container.querySelector('[data-action="' + action + '"]').click();
    check(a._pairSession && a._pairSession === b._pairSession, 'both chosen partners started');
  };
  play(ace, zero, 'duo_knight_oath');
  await settle(() => ace.spriteImg.src.includes('duo_kallen_zero_knight_oath') && ace.spriteImg.naturalWidth);
  check(zero.mascotEl.style.opacity === '0', 'single shared drawing');
  manager.recallCompanion(ace.id);
  check(!zero._pairSession && zero.mascotEl.style.opacity !== '0', 'recall restores partner');
  play(green, zero, 'duo_pizza');
  await settle(() => [green, zero].some(c => c.spriteImg.src.includes('duo_cc_zero_pizza_banter') && c.spriteImg.naturalWidth));
  manager.recallCompanion(green.id);
  const guest = actor('plugsuit_pilot_zero', 480);
  play(guest, zero, 'duo_pizza');
  check(document.querySelector('.pair-prop svg') && !guest._pairSession.joint, 'different pairs use their own poses and a shared slice');
  manager.recallCompanion(guest.id);
  check(!document.querySelector('.pair-prop'), 'shared props clear on recall');
  manager.recallCompanion(zero.id);
  const mage = actor('scarlet_duelist', 255);
  const peer = actor('serpent_heiress', 311);
  menu.pairPartner = peer;
  menu.show(120, 120, mage);
  menu.container.querySelector('[data-page="together"]').click();
  menu.container.querySelector('[data-action="couple_dance"]').click();
  await settle(() => mage.spriteImg.src.includes('couple_dance') && mage.spriteImg.naturalWidth);
  check(peer.mascotEl.style.opacity === '0', 'couple animation has only one visible sprite');
  manager.recallCompanion(mage.id);
  manager.recallCompanion(peer.id);
  for (const id of ['cosmic_singularity', 'custom_holo_core', 'key_wanderer',
    'live_skater', 'portrait_skater', 'spotlight_dancer']) {
    check(!findCompanion(id), 'archived shell absent from overlay ' + id);
  }
  check(findCompanion('carmine_sweetheart').id === 'horned_darling_shimeji', 'old save resolves to merged shell');
  manager.focusCompanion(prior.id);
}

async function checkReply({ check, byId }) {
  const overlay = window.ghostShellOverlay;
  overlay.actionDock.setExpandedMode('vision');
  check(getComputedStyle(byId('visionTileVoice')).animationName === 'none', 'no stagger');
  overlay.actionDock.hide();
  overlay.speechBubble.show('Ready to help', true);
  check(byId('speechBubbleText').textContent === 'Ready to help', 'whole message appears immediately');
  overlay.showTalkBar(true, { keepSpeechBubble: true });
  check(byId('overlayTalkBar').offsetWidth === 288 && overlay.speechBubble.isVisible, 'paired composer');
}

async function checkOverlayScale({ check, byId, settle, fits }) {
  const overlay = window.ghostShellOverlay;
  const companion = overlay.companionManager.getActiveCompanion();
  const p = companion.physics;
  overlay.heartbeatClock.stop();
  p.stop();
  p.isPinned = true;
  p.isFacingRight = false;
  p.tick();
  // A narrow, off-center silhouette with known padding, independent of installed packs.
  const frame = document.createElement('canvas');
  frame.width = frame.height = 256;
  frame.getContext('2d').fillRect(64, 32, 96, 192);
  companion.morphToShell({ ...companion.shell, assetDir: '', avatar: frame.toDataURL() }, { preserveState: true });
  await settle(() => companion.spriteBounds?.left === 0.25 && companion.spriteBounds?.bottom === 0.875);
  const rect = id => byId(id).getBoundingClientRect();
  const near = (actual, expected, label) =>
    check(Math.abs(actual - expected) <= 1, label + ' expected ' + expected + ', got ' + actual);
  p.x = 290;
  p.y = p.floorY;
  for (const mode of [null, 'vision', 'controls']) {
    overlay.actionDock.setExpandedMode(mode);
    for (const scale of [0.01, 0.5, 0.725, 2.5, 0.375]) {
      overlay.handleDashboardMessage({ type: 'scale-updated', scale });
      const box = companion.mascotEl.getBoundingClientRect();
      const wing = rect('actionDockWing');
      near(box.bottom, innerHeight, 'scale keeps feet on the floor without a physics tick');
      near(box.x + box.width / 4 - wing.right, 10, 'gap from visible left edge');
      near(wing.bottom, Math.min(innerHeight - 12, box.y + box.height * 0.875), 'dock baseline');
    }
  }
  p.x = 10;
  overlay.setScale(2.5);
  near(rect('actionDockWing').left - (p.x + p.width * 0.625), 10, 'left wall flips the expanded drawer');
  p.isFacingRight = true;
  p.tick();
  near(rect('actionDockWing').left - (p.x + p.width * 0.75), 10, 'mirrored padding follows facing direction');
  p.isFacingRight = false;
  p.tick();
  p.x = p.rightWallX;
  overlay.setScale(0.01);
  overlay.setScale(2.5);
  near(companion.mascotEl.getBoundingClientRect().right, innerWidth - 10, 'right wall stays attached');
  overlay.actionDock.hide();
  p.x = 280;
  overlay.speechBubble.show('This reply wraps to a second line to exercise the combined height of both controls.');
  overlay.showTalkBar(true, { keepSpeechBubble: true });
  await settle(() => !byId('overlayTalkBar').getAnimations().length);
  for (const scale of [0.5, 2.5, 0.725]) {
    overlay.setScale(scale);
    const bar = rect('overlayTalkBar');
    const bubble = rect('shimejiSpeechBubble');
    near(bar.x + bar.width / 2, p.x + p.width * 0.4375, 'composer tracks visible center');
    near(p.y + p.height / 8 - bar.bottom, 7, 'composer clears crown');
    near(bar.top - bubble.bottom, 7, 'paired reply stays above composer');
  }
  p.y = 5;
  overlay.setScale(0.5);
  near(rect('shimejiSpeechBubble').top, p.y + p.height * 0.875 + 7, 'pair flips below visible feet');
  p.y = 110;
  overlay.setScale(2.5);
  check(rect('overlayTalkBar').right < p.x + p.width / 4 && fits(byId('shimejiSpeechBubble')),
    'pair moves beside a tall companion on a short display');
  overlay.closeAllChromeToIdle();
  p.x = 10;
  p.y = 10;
  overlay.setScale(0.01);
  await settle(() => companion.canShowHoverCard());
  companion.showHoverCard();
  await settle(() => !companion.hoverCard.getAnimations().length);
  check(fits(companion.hoverCard) && companion.hoverCard.getBoundingClientRect().top > p.y + p.height,
    'hover card stays on screen at the top left');
  overlay.showActionDock(false);
  p.x = 380;
  p.y = 480;
  overlay.setDisplayTopology(window.DisplayTopology.computeVirtualDesktopTopology([
    { id: 1, bounds: { x: 0, y: 0, width: 400, height: 520 } },
    { id: 2, bounds: { x: 400, y: 0, width: 400, height: 520 } }
  ]));
  overlay.setScale(2.5);
  check(p.activeMonitorId === 1 && rect('actionDockWing').right < 400,
    'growing near a display seam keeps both the shell and dock on the original monitor');
  overlay.setDisplayTopology(null);
  overlay.setScale(0.5);
}

async function checkFrameViewerMotion({ check, byId, settle }) {
  const play = byId('playBtn');
  const icon = el => el.querySelector('svg[data-shell-icon]');
  check(icon(byId('prevBtn')).dataset.shellIcon === 'chevronLeft' &&
    icon(byId('nextBtn')).dataset.shellIcon === 'chevronRight', 'frame navigation uses Shell icons');
  check(icon(play).dataset.shellIcon === 'pause', 'viewer starts in playback mode');
  play.click();
  check(icon(play).dataset.shellIcon === 'play', 'pausing swaps the playback glyph');
  await settle(() => icon(play).getAnimations({ subtree: true }).length > 0);
  play.click();
  check(icon(play).dataset.shellIcon === 'pause', 'play resumes');
}

async function main() {
  const win = new BrowserWindow({
    show: false, frame: false, width: 1180, height: 780,
    webPreferences: {
      partition: 'workspace-smoke', backgroundThrottling: false, sandbox: true,
      preload: path.join(desktop, 'preload.js')
    }
  });
  const wc = win.webContents;
  if (process.argv.includes('--cards-only')) wc.on('console-message', event => {
    if (event.level === 'error' || event.level === 3) console.error(event.message, event.lineNumber);
  });
  const load = file => win.loadFile(path.join(desktop, 'renderer', file));
  wc.debugger.attach();
  const motion = value => wc.debugger.sendCommand('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value }]
  });
  const run = async fn => {
    await wc.executeJavaScript(`(${fn})({
      check(ok, message) { if (!ok) throw new Error(message); },
      byId: id => document.getElementById(id),
      input(control, value) {
        control.value = value;
        control.dispatchEvent(new Event('input', { bubbles: true }));
      },
      checkWidth(id, name) {
        const el = document.getElementById(id);
        if (!el.clientWidth || el.scrollWidth > el.clientWidth + 1) throw new Error(name.trim() + ' must fit the compact workspace');
      },
      checkStage() {
        const rect = id => document.getElementById(id).getBoundingClientRect();
        const center = id => rect(id).left + rect(id).width / 2;
        for (const id of ['stageIsland', 'stageMascotImg']) {
          if (Math.abs(center(id) - center('stageHeroBox')) > 1) throw new Error(id + ' must be centered on the stage');
        }
        const sprite = document.getElementById('stageMascotImg');
        if (Math.abs(rect('stageMascotImg').width - sprite.offsetWidth) > 1) {
          throw new Error('Unexpected hero preview scale ' + rect('stageMascotImg').width + ' / ' + sprite.offsetWidth);
        }
        const hero = rect('stageHeroBox'), shell = rect('stageMascotImg');
        // The larger preview grows from the painted ground, independent of the sky crop.
        const stage = document.getElementById('stageHeroBox');
        const style = getComputedStyle(stage);
        const layout = parseFloat(style.getPropertyValue('--stage-layout-size'));
        const horizon = document.getElementById('stageIsland').closest('.stage-scenery.is-print') ? .47 : .49;
        const ground = hero.top + hero.height * horizon + .33 * Math.min(layout, hero.height * .81 * .42);
        if (!Number.isFinite(ground) || Math.abs(shell.bottom - ground) > 4 || shell.top < hero.top) {
          throw new Error('Hero preview must stay on the original ground line and fit above it');
        }
        const caption = document.querySelector('.stage-caption').getBoundingClientRect();
        const message = document.querySelector('.stage-message').getBoundingClientRect();
        const prev = rect('btnStagePrev');
        if (caption.right > shell.left || caption.bottom > prev.top || message.top < prev.bottom ||
            message.right > shell.left || message.bottom > hero.bottom) throw new Error('Caption needs its own space');
        if (rect('stageStatePill').left < shell.right || rect('stageChooseIsland').bottom > prev.top) {
          throw new Error('Stage tray needs its own space at the top right');
        }
      },
      fits(el) {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth &&
          r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(el).visibility !== 'hidden';
      },
      async settle(ready) {
        // Keep the same two-second budget on high-refresh displays.
        const deadline = performance.now() + 2000;
        while (performance.now() < deadline) {
          await new Promise(requestAnimationFrame);
          if (ready()) return;
        }
        throw new Error('Timed out waiting for ' + ready);
      }
    })`);
    console.log('PASS', fn.name);
  };

  if (process.argv.includes('--controls-only')) {
    // Match the full suite's viewport for the mock window and ledge targets.
    win.setContentSize(800, 520);
    await load('overlay.html');
    await motion('reduce');
    await run(checkShellControls);
    await run(checkComposer);
    await run(checkVisionControls);
    return run(checkContextActions);
  }
  await load('index.html');
  await motion('no-preference');
  if (process.argv.includes('--hero-only')) {
    await run(checkHeroEditor);
    await run(checkHeroQuote);
    win.setContentSize(800, 520);
    await motion('reduce');
    await run(checkHeroEditor);
    return run(checkHeroQuote);
  }
  if (process.argv.includes('--packs-only')) return run(checkCommunityPacks);
  if (process.argv.includes('--cards-only')) {
    await run(checkHub);
    await run(checkCommunityPacks);
    await run(checkShelldex);
    await motion('reduce');
    await run(checkDetailIslands);
    return run(checkReducedMotion);
  }
  if(process.argv.includes('--body-only')){
    await run(async function movementSettings({check,settle}){
      await settle(()=>window.ghostShellApp?.settings);
      const hub=window.ghostShellApp;
      hub.switchTab('tab-settings');
      await settle(()=>document.querySelector('[data-body]'));
      for(const [key,val] of [['physical_behavior','active'],['social_encounters','off'],
          ['window_exploration','edges'],['visual_comments','proactive']]){
        const control=document.querySelector('[data-body="'+key+'"][value="'+val+'"]');
        control.click();
        check(control.getAttribute('aria-pressed')==='true' && hub.settings.settings[key]===val,key);
      }
      check(!document.getElementById('chkWindowPlay').checked,'Window movement must start disabled');
    });
    await load('overlay.html');
    await run(async function bodyHeartbeat({check,settle}){
      await settle(()=>window.ghostShellOverlay?.physicalDirector && window.ghostShellOverlay?.actionDock);
      const overlay=window.ghostShellOverlay;
      const body=overlay.physicalDirector;
      const actor=overlay.companionManager.deployCompanion('ghostshell_shimeji',
        {x:370,y:405,dropFromTop:false,skipGreeting:true});
      const p=actor.physics;
      overlay.heartbeatClock.stop();
      p.stop(); p.isDeploymentDrop=false;p.triggerAction('Stand');p.y=p.floorY;
      check(typeof p.physicalDecision==='function','deployed shell has planner');
      overlay.applyPhysicsSettings({physical_behavior:'active'});
      overlay.handleCadenceChange('Mute');
      check(p.cadenceMode!=='Mute','speech and movement are independent');
      body.rng=()=>.99;
      body.now=30;
      overlay.companionManager.setDesktopWindows([{hwnd:71,x:100,y:220,width:750,height:420,isForeground:true}]);
      p.behaviorCountdown=0;
      const phases=new Set();
      for(let tick=0;tick<360;tick++){
        body.tick(1/24);p.tick(1/24);
        const pending = body.actors.get(actor)?.pending;
        if (pending) await pending;
        phases.add(p.surfaceRoute?.phase);
      }
      check(phases.has('perch'),'window visit '+JSON.stringify(body.snapshot(actor)));
      overlay.applyPhysicsSettings({physical_behavior:'still'});
      check(!p.surfaceRoute,'still stops automatic route');
    });
    return;
  }
  await run(checkIconMotion);
  await run(checkIconEntrances);
  await run(checkIconBehaviors);
  await run(checkHub);
  await run(checkCollectionSizes);
  await run(checkStageStyles);
  await run(checkStageIslands);
  await motion('reduce');
  await run(async function checkIslandStill({ check, byId, settle }) {
    const stage = byId('stageIslandEffects').closest('.stage-diorama');
    await settle(() => !stage.classList.contains('is-live'));
    check(!stage.getAnimations().length, 'reduced motion stops island drift');
  });
  await motion('no-preference');
  win.setContentSize(800, 520);
  appearanceWrites.length = 0;
  await run(checkThemePicker);
  const themes = appearanceWrites.filter(w => w.theme).map(w => w.theme);
  if (themes.join() !== 'GOOGLE_DARK,NEON,CATPPUCCIN,DARK_GLASS,PORCELAIN,CATPPUCCIN_DUSK,GOOGLE_LIGHT,GOOGLE_DARK,CATPPUCCIN,GOOGLE_LIGHT') {
    throw new Error('Unexpected theme writes ' + themes.join());
  }
  const lights = appearanceWrites.filter(w => w.lighting_enabled !== undefined);
  if (lights.length !== 2 || Object.keys(lights[0].shell_lighting_overrides).length !== 1) {
    throw new Error('Lighting switch did not preserve per-shell overrides');
  }
  await run(checkQuickTour);
  await run(checkCompact);
  await run(checkHeroEditor);
  await run(checkHeroQuote);
  await run(checkCollectionSizes);
  swarmRequests.length = 0;
  await run(checkSwarmStage);
  const [first, second, recallFirst, recallSecond] = swarmRequests;
  if (swarmRequests.length !== 4 || first[0] !== 'deploy-shell' || second[0] !== 'deploy-shell' ||
      recallFirst[0] !== 'recall-shell' || recallSecond[0] !== 'recall-shell' ||
      first[1] !== recallFirst[1] || second[1] !== recallSecond[1]) throw new Error('Unexpected crew requests');
  win.setContentSize(1180, 780);
  await run(checkSwarmResize);
  win.setContentSize(800, 520);
  await run(checkSettings);
  await run(checkCollections);
  await run(checkLabs);
  // Use the actual renderer catalog so installed overrides and bundled packs
  // resolve against the same folders the user sees.
  const previewFiles = await wc.executeJavaScript(`(() => {
    const hub = window.ghostShellApp;
    return hub.availableSwarmShells().flatMap(shell =>
      hub.labs._getAllQaBehaviorDefs(shell).map(action =>
        hub.labs._resolveQaBaseSprite(shell, action, null)));
  })()`);
  for (const src of new Set(previewFiles)) {
    if (!fs.existsSync(path.resolve(desktop, 'renderer', src))) throw new Error('Missing Labs source ' + src);
  }
  console.log('PASS', previewFiles.length, 'Labs source selections');
  await run(checkLabAccess);
  if (permissionRequests.join() !== 'DENIED,SESSION_ONLY') throw new Error('Unexpected permission requests');
  if (dropRequests !== 1) throw new Error('Each click should drop exactly one item');
  await run(checkStillWorlds);
  await run(checkCommunityPacks);
  await run(checkShelldex);
  const evolvingShell = extra.find(s => s.slug === 'milk_pastoral_hd' || s.slug === 'nightlight_pastoral_hd');
  if (evolvingShell && evolutionRequests.length !== 1) throw Error('Lineage did not request one evolution');
  await motion('reduce');
  await run(checkDetailIslands);
  await run(checkReducedMotion);
  await run(checkQuickTour);
  await run(checkIconMotion);
  await run(checkIconEntrances);
  await run(checkDashboardChat);
  if (evolvingShell) {
    replies['get-deployed-shells'] = [evolvingShell.id];
    await load('overlay.html');
    await motion('no-preference');
    await run(checkEvolutionOverlay);
    if (evolutionRequests.length !== 2 || evolutionRequests[1] !== evolvingShell.id) throw Error('Wrong overlay evolution');
  }
  replies['get-deployed-shells'] = [id];
  await load('overlay.html');
  await motion('no-preference');
  await run(checkOverlay);
  await run(checkDockMotion);
  await motion('reduce');
  await run(checkDockMotionStopped);
  await checkRideHover(wc);
  await motion('no-preference');
  await run(checkOverlayScale);
  await motion('reduce');
  await run(checkReply);
  await load('overlay.html');
  const pairPacks = ['crimson_ace', 'masked_tactician', 'emerald_empress', 'plugsuit_pilot_zero',
    'scarlet_duelist', 'serpent_heiress'];
  const missing = pairPacks.filter(slug => !packs.includes(slug) && !installed.includes(slug));
  if (missing.length) console.log('SKIP checkPairMenu - optional packs missing:', missing.join(', '));
  else await run(checkPairMenu);
  replies['get-deployed-shells'] = [];
  await load('overlay.html');
  await run(checkShellControls);
  await run(checkComposer);
  await run(checkVisionControls);
  await run(checkContextActions);
  verifyBridge();
  await load('frame_viewer.html');
  await motion('no-preference');
  await run(checkFrameViewerMotion);
}

app.whenReady().then(main).then(() => app.exit(0)).catch(error => {
  console.error(error);
  app.exit(1);
});
