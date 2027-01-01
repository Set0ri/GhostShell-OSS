'use strict';

const assert = require('node:assert/strict');

// Native boundaries only. These handlers must never access the actual screen,
// microphone, settings, or chat provider.
function mockBridge(ipcMain) {
  const chats = [];
  const actions = [];
  ipcMain.handle('trigger-action', (_, { action }) => { actions.push(action); });
  const pending = new Map();
  const windows = [{ hwnd: 12, x: 120, y: 220, width: 500, height: 250, isForeground: true, zIndex: 0 }];
  let dictation = 0, cancelled = 0, settings = 0, frame = 0, queries = 0;
  ipcMain.handle('perception-session', (event,{start}) => start ? event.sender.executeJavaScript('window.confirm()') : true);
  ipcMain.handle('start-dictation', () => { dictation++; return true; });
  ipcMain.handle('get-desktop-windows', () => ({ windows }));
  ipcMain.handle('capture-screen-thumbnail', (_, opts) => opts.surfaceScan
    ? { success: true, windows, panelWindowId: 12, panels: [{ x: 90, y: 138, width: 300, height: 90 }] }
    : { success: true, data: 'data:image/jpeg;base64,' + Buffer.from('frame ' + ++frame).toString('base64') });
  ipcMain.handle('true-ai-query', (_, payload) => {
    if (payload.screenshotBase64) queries++;
    return { success: true, decision: { action: 'idle' } };
  });
  ipcMain.handle('send-chat-message', (_, payload) => {
    chats.push(payload);
    if (payload.text === 'wait') return new Promise(resolve => pending.set(payload.requestId, resolve));
    return { success: true, text: 'Reply ' + payload.text };
  });
  ipcMain.handle('cancel-chat-message', (_, id) => {
    if (pending.has(id)) {
      cancelled++;
      pending.get(id)({ text: 'Late reply' });
      pending.delete(id);
    }
  });
  ipcMain.on('broadcast-to-dashboard', (_, msg) => {
    if (msg.type === 'open-tab' && msg.tab === 'tab-settings') settings++;
  });
  return () => {
    const chat = text => chats.find(c => c.text === text);
    if (process.platform === 'darwin') assert.equal(dictation, 3);
    assert.equal(cancelled, 2);
    assert.ok(actions.includes('cheer') && actions.includes('sleep'));
    assert.equal(chat('dashboard').model, 'local-companion');
    assert.ok(!chat('dashboard').screenshotBase64);
    assert.equal(chat('dashboard clip').videoClipFrames.length, 4);
    assert.equal(settings, 1);
    assert.equal(queries, 1);
    assert.equal(chat('follow-up').replyTo, 'A'.repeat(96));
    assert.equal(chat('file').fileText, 'fixture');
    assert.equal(chat('file').model, 'Gemini 2.5 Flash');
    assert.match(chat('image').screenshotBase64, /^data:image\/png;base64,/);
    assert.match(chat('pdf').screenshotBase64, /^data:application\/pdf;base64,/);
    for (const text of ['removed', 'plain']) {
      assert.equal(chat(text).screenshotBase64, null);
      assert.equal(chat(text).fileText, null);
      assert.equal(chat(text).videoClipFrames, null);
    }
    assert.match(chat('screen').screenshotBase64, /^data:image\/jpeg;base64,/);
    assert.equal(new Set(chat('review clip').videoClipFrames).size, 4);
    assert.equal(chats.filter(c => c.videoClipFrames).length, 2);
    console.log('PASS Shell IPC payloads, cancellation and capture isolation');
  };
}

async function checkShellControls({ check, byId, settle, fits }) {
  const app = window.ghostShellOverlay;
  const manager = app.companionManager;
  await settle(() => app.talkBar && app.actionDock);
  window.shellErrors = [];
  window.addEventListener('error', e => window.shellErrors.push(e.message));
  window.addEventListener('unhandledrejection', e => window.shellErrors.push(String(e.reason)));
  const c = manager.deployCompanion('ghostshell_shimeji', { x: 370, y: 405, dropFromTop: false, skipGreeting: true });
  app.heartbeatClock.stop();
  const p = c.physics;
  p.stop();
  p.isDeploymentDrop = false;
  p.triggerAction('Stand');
  p.y = p.floorY;
  p.tick();
  // Hit-test the rendered control. A programmatic click alone would miss an
  // invisible overlay, a clipped button, or a pointer-events rule.
  const click = window.clickShellControl = target => {
    const el = typeof target === 'string' ? byId(target) : target;
    const name = el?.id || el?.className || target;
    check(el && fits(el), name + ' must fit');
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    check(el.contains(hit), name + ' blocked by ' + (hit?.id || hit?.className));
    el.click();
  };
  window.openShellRail = () => {
    app.closeAllChromeToIdle();
    c.mascotEl.click();
    check(app.actionDock.isVisible, 'companion opens rail');
  };
  c.showHoverCard();
  click(c.hoverCard);
  check(app.actionDock.isVisible, 'hover pill opens rail');
  const hover = id => byId(id).dispatchEvent(new MouseEvent('mouseenter'));
  hover('dockBtnSettings');
  await settle(() => app.actionDock.expandedMode === 'controls');
  hover('dockBtnVision');
  await settle(() => app.actionDock.expandedMode === 'vision');
  check(!app.isLiveShareActive && !app.trueAiEngine.isRunning, 'hover only reveals Vision controls');
  const press = target => target.dispatchEvent(new MouseEvent('mousedown', {
    bubbles: true, clientX: 2, clientY: 2, button: 0
  }));
  press(byId('dockBtnVision'));
  check(app.actionDock.expandedMode === 'vision', 'press inside the drawer stays open');
  hover('dockBtnSettings');
  press(document.body);
  check(!app.actionDock.isVisible && !app.actionDock.isExpanded, 'desktop press dismisses the expanded tray');
  await new Promise(resolve => setTimeout(resolve, 160));
  check(!app.actionDock.isExpanded, 'pending hover cannot reopen a dismissed drawer');
  window.openShellRail();
  window.dispatchEvent(new Event('blur'));
  check(!app.actionDock.isVisible, 'a desktop click passed through the window closes the rail');
  window.openShellRail();
  click('dockBtnSettings');
  check(document.querySelectorAll('[data-ctrl-act]').length === 9, 'nine controls');
  for (const scale of [0.5, 0.725, 0.375, 0.5]) {
    click('dockQuickSize');
    check(app.currentScale === scale && byId('dockQuickSize').dataset.tip.endsWith(scale * 200 + '%'), 'size ' + scale);
  }
  app.actionDock.setPosition(12, 55);
  byId('dockQuickTreat').dispatchEvent(new MouseEvent('mouseenter'));
  check(fits(byId('wingFloatingTip')), 'long tooltip clears the left display edge');
  byId('dockQuickTreat').dispatchEvent(new MouseEvent('mouseleave'));
  const theme = app.currentTheme;
  const visited = new Set();
  for (let i = 0; i < 7; i++) {
    visited.add(app.currentTheme);
    click('dockQuickTheme');
  }
  check(visited.size === 7 && app.currentTheme === theme, 'cycle all seven themes');
  const light = c.lightingEnabled;
  click('dockQuickLighting');
  check(c.lightingEnabled !== light, 'toggle lights');
  click('dockQuickLighting');
  click('dockQuickPin');
  check(p.isPinned && byId('dockQuickPin').getAttribute('aria-pressed') === 'true', 'pin');
  click('dockBtnRide');
  check(!p.airRide && byId('dockBtnRide').dataset.tip === 'Unpin to ride', 'pinned ride hint');
  click('dockQuickPin');
  check(!p.isPinned, 'unpin');
  byId('dockQuickTreat').dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }));
  for (const type of ['coin', 'food', 'meat']) {
    click('dockQuickTreat');
    check(Array.from(app.itemSpawner.items.values()).at(-1)?.type === type, 'drop ' + type);
  }
  check(!byId('dockQuickCenter') && byId('dockBtnRide').querySelector('[data-shell-icon="trayCarpet"]'), 'ghost ride tile');
  click('dockBtnRide');
  check(p.airRide && !app.actionDock.isVisible, 'board from settings');
  for (let i = 0; i < 120; i++) p.tick(1 / 60);
  window.openShellRail();
  click('dockBtnSettings');
  check(byId('dockBtnRide').dataset.tip === 'Land', 'ride tile becomes Land');
  click('dockBtnRide');
  check(p.airRide.phase === 'descend', 'land starts descent');
  for (let i = 0; i < 240 && p.airRide; i++) p.tick(1 / 60);
  check(!p.airRide && p.y === p.floorY, 'land from settings');
  window.openShellRail();
  click('dockBtnSettings');
  click('dockQuickSignature');
  check(p.currentActionName === 'special' || p.state === 'meat_feast', 'signature reaches physics ' + p.state);
  click('dockQuickSnooze');
  check(p.isSnoozed && !app.actionDock.isVisible, 'snooze closes dock');
  click(c.snoozePill);
  check(!p.isSnoozed, 'wake');
  c.setUnreadDialogue('Read me');
  click(c.headBadge);
  check(!c.unreadCount && app.speechBubble.text === 'Read me', 'read notification');
  click('speechBubbleReply');
  check(document.activeElement === byId('talkInput') && app.talkBar.replyContext.text === 'Read me', 'reply and focus');
  check(getComputedStyle(byId('talkInput')).outlineStyle === 'none', 'focused talk input has no outline');
  byId('speechBubbleClose').focus();  // The close affordance appears on hover or keyboard focus.
  byId('speechBubbleClose').click();
  check(!app.speechBubble.isVisible && app.talkBar.isVisible, 'close bubble independently');
}

async function checkComposer({ check, byId, input, settle, fits }) {
  const app = window.ghostShellOverlay;
  const bar = app.talkBar;
  const click = window.clickShellControl;
  const key = window.composerKey = (key, opts) =>
    byId('talkInput').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...opts }));
  const type = value => input(byId('talkInput'), value);
  const send = window.sendShellMessage = async value => {
    type(value);
    click('talkSendBtn');
    await settle(() => !bar.isBusy);
    check(app.speechBubble.text === 'Reply ' + value, 'respond to ' + value + ' got ' + app.speechBubble.text);
  };
  type('draft');
  key('Enter', { shiftKey: true });
  key('Escape');
  window.openShellRail();
  click('dockBtnChat');
  check(byId('talkInput').value === 'draft', 'keep draft across close');
  window.dispatchEvent(new Event('blur'));
  check(!bar.isVisible && !app.speechBubble.isVisible, 'clicking away closes Talk and its bubble');
  window.openShellRail();
  click('dockBtnChat');
  check(byId('talkInput').value === 'draft', 'desktop dismissal keeps the draft');
  click('talkModelPill');
  click('talkMicBtn');
  await settle(() => !bar.isListening);
  check(byId('talkInput').value === 'draft', 'dictation preserves draft');
  type('/');
  key('ArrowUp');
  check(fits(document.querySelector('.talk-ac-item.is-selected')), 'keyboard scrolls command list');
  key('Escape');
  check(bar.isVisible && !bar.autocompleteItems.length, 'Escape dismisses suggestions first');
  type('/si');
  key('Tab');
  check(byId('talkInput').value === '/size ', 'autocomplete command');
  for (const [command, ok] of [
    ['/size 145', () => app.currentScale === .725],
    ['/size 100', () => app.currentScale === .5],
    ['/hover off', () => !app.hoverModalEnabled],
    ['/hover off', () => !app.hoverModalEnabled],
    ['/hover on', () => app.hoverModalEnabled],
    ['/dnd on', () => app.doNotDisturb],
    ['/dnd off', () => !app.doNotDisturb]
  ]) {
    type(command);
    key('Enter');
    check(ok() && !byId('talkInput').value, command);
  }
  const c = app.companionManager.getActiveCompanion();
  const command = text => {
    type(text);
    key('Enter');
    check(!bar.draftText, 'clear command ' + text);
  };
  for (const [token, type] of [['meat', 'meat'], ['coin', 'coin'], ['cake', 'food']]) {
    command('/' + token);
    check(Array.from(app.itemSpawner.items.values()).at(-1).type === type, 'command ' + token);
  }
  const theme = app.currentTheme;
  command('/theme');
  check(app.currentTheme !== theme, 'theme command');
  command('/pin');
  check(c.physics.isPinned, 'pin command');
  command('/pin');
  command('/light');
  check(!c.lightingEnabled, 'light command');
  command('/light');
  command('/signature');
  check(c.physics.currentActionName === 'special' || c.physics.state === 'meat_feast', 'signature command');
  command('/center');
  check(c.physics.y === c.physics.floorY, 'center command');
  command('/snooze');
  check(c.physics.isSnoozed && !bar.isVisible, 'snooze command');
  app.openTalkComposer();
  command('/wake');
  check(!c.physics.isSnoozed, 'wake command');
  app.speechBubble.show('dismiss', false, { chatPaired: true });
  command('/clear');
  check(!app.speechBubble.isVisible, 'clear command');
  type('@scr');
  click(document.querySelector('[data-ac-token="@screen"]'));
  click('talkAttachmentRemove');
  check(!bar.visionAttached && !bar.draftText, 'remove screen mention');
  type('wait');
  key('Enter');
  await settle(() => bar.isBusy);
  type('next');
  key('Enter');
  check(bar.isBusy && byId('talkInput').value === 'next', 'busy Enter does not cancel');
  click('talkSendBtn');
  await settle(() => !bar.isBusy);
  check(!app.speechBubble.isVisible && byId('talkInput').value === 'next', 'stop ignores late reply');
  document.addEventListener('click', event => {
    if (event.target.id === 'talkFileInput') {
      event.preventDefault();
      window.shellFileOpens = (window.shellFileOpens || 0) + 1;
    }
  }, true);
  for (const [name, mime, text] of [
    ['notes.md', 'text/markdown', 'file'], ['foo.png', 'image/png', 'image'], ['doc.pdf', 'application/pdf', 'pdf']
  ]) {
    click('talkPlusBtn');
    const data = new DataTransfer();
    data.items.add(new File(['fixture'], name, { type: mime }));
    const file = byId('talkFileInput');
    file.files = data.files;
    file.dispatchEvent(new Event('change'));
    check(byId('talkSendBtn').disabled, 'wait for file read before sending');
    await settle(() => !bar.attachment.loading);
    check(byId('talkAttachmentName').textContent === name, 'correct file chip');
    await send(text);
  }
  await send('plain');
  app.closeAllChromeToIdle();
  app.speechBubble.show('A'.repeat(1500), false);
  await settle(() => fits(byId('shimejiSpeechBubble')));
  const body = byId('speechBubbleText');
  check(body.scrollHeight > body.clientHeight, 'long messages scroll without clipping controls');
  click('speechBubbleReply');
  check(fits(byId('shimejiSpeechBubble')) && fits(byId('overlayTalkBar')), 'long reply and composer fit');
  await send('follow-up');
}

async function checkVisionControls({ check, byId, settle }) {
  const confirm = window.confirm;
  window.confirm = () => true;
  const app = window.ghostShellOverlay;
  const c = app.companionManager.getActiveCompanion();
  const bar = app.talkBar;
  const click = window.clickShellControl;
  const tile = name => {
    window.openShellRail();
    click('dockBtnVision');
    click('visionTile' + name);
  };
  const shutter = paused => app.handleDashboardMessage({
    type: 'sensory-permissions-updated', config: { privacyShieldPaused: paused }
  });
  tile('Voice');
  check(document.activeElement === byId('talkInput'), 'voice focuses composer');
  tile('Attach');
  check(window.shellFileOpens === 4, 'both file pickers open');
  tile('Snap');
  await settle(() => bar.attachment.screenshotBase64);
  click('talkAttachmentRemove');
  await window.sendShellMessage('removed');
  tile('Snap');
  await settle(() => bar.attachment.screenshotBase64);
  await window.sendShellMessage('screen');
  check(!bar.visionAttached, 'capture is one-shot');
  tile('Clip');
  check(byId('visionTileClip').ariaPressed === 'true', 'clip requested');
  check(!byId('visionTileClip').dataset.shellLive, 'clip waits for the first frame');
  await settle(() => byId('visionTileClip').dataset.shellLive === 'recording');
  click('visionTileClip');
  check(!app.isClipRecording && !bar.visionAttached && !byId('visionTileClip').dataset.shellLive, 'cancel clip');
  click('visionTileClip');
  click('dockBtnSettings');
  check(!app.isClipRecording, 'leaving the recording controls cancels capture');
  tile('Snap');
  shutter(true);
  await settle(() => !app._visionRequest);
  check(!bar.isVisible && !bar.visionAttached, 'shutter cancels a pending snap');
  for (const name of ['Snap', 'Clip', 'Scan', 'Live']) {
    tile(name);
    await settle(() => app.speechBubble.isVisible && /privacy/i.test(app.speechBubble.text));
    check(!app.isClipRecording && !app.isLiveShareActive && !bar.visionAttached, 'shutter blocks ' + name);
  }
  shutter(false);
  window.confirm = () => false;
  tile('Live');
  await settle(()=>!app._startingShare);
  check(!app.isLiveShareActive && !app.trueAiEngine.isRunning, 'decline live share');
  window.confirm = () => true;
  tile('Live');
  check(!byId('visionTileLive').dataset.shellLive, 'share waits for the first frame');
  await settle(() => app.isLiveShareActive && !app.trueAiEngine.isCycleBusy);
  check(byId('visionTileLive').dataset.shellLive === 'sharing', 'share capture active');
  check(app.trueAiEngine.isRunning && byId('visionTileLive').ariaPressed === 'true', 'live share active');
  shutter(true);
  check(!app.isLiveShareActive && !app.trueAiEngine.isRunning, 'shutter ends live share');
  shutter(false);
  tile('Live');
  click('visionTileLive');
  await settle(() => !app.trueAiEngine.isCycleBusy);
  check(!app.isLiveShareActive && !app.trueAiEngine.isRunning, 'stop live sharing mid-capture');
  tile('Scan');
  await settle(() => c.physics.surfaceRoute || !app.speechBubble.text.includes('Looking'));
  check(c.physics.surfaceRoute?.seatOnly, 'scan starts a seated visit ' + app.speechBubble.text);
  c.physics.stopSurfaceVisit();

  const start = performance.now();
  tile('Clip');
  await new Promise(resolve => setTimeout(resolve, 8050));
  await settle(() => !app.isClipRecording);
  check(performance.now() - start >= 8000 && bar.isVisible && bar.attachment.videoClipFrames?.length === 4,
    '8s clip is available for review ' + [app.speechBubble.text,bar.isVisible,app.isClipRecording,bar.attachment.videoClipFrames?.length]);
  await window.sendShellMessage('review clip');
  window.confirm = confirm;
  app.closeAllChromeToIdle();
}

async function checkContextActions({ check, byId, settle, fits }) {
  const app = window.ghostShellOverlay;
  const manager = app.companionManager;
  const c = manager.getActiveCompanion();
  const p = c.physics;
  const menu = app.contextMenu;
  const open = (x = 794, y = 510) => {
    c.mascotEl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: x, clientY: y }));
    check(menu.isOpen && fits(menu.container), 'context menu fits at edge');
  };
  const key = (name, options) => document.activeElement.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...options }));
  const choose = action => {
    open();
    const display = /^(dnd|hover_modal|shell_lighting)/.test(action);
    const selector = '[data-action="' + action + '"]';
    if (!menu.container.querySelector(selector)) {
      const page = display ? 'display' : action.startsWith('group_') ? 'together' : 'movement';
      window.clickShellControl(menu.container.querySelector('[data-page="' + page + '"]'));
      check(menu.isOpen && fits(menu.container), page + ' stays on screen');
    }
    const item = menu.container.querySelector(selector);
    check(item, 'menu has ' + action);
    item.scrollIntoView({ block: 'center' });
    window.clickShellControl(item);
    if (display || action.startsWith('size_')) {
      check(menu.isOpen && menu.page === (display ? 'display' : 'actions'), 'keep adjusting ' + action);
      if (action.startsWith('size_')) {
        check(menu.container.querySelector(selector).getAttribute('aria-pressed') === 'true', 'selected size ' + action);
      }
      menu.hide();
    } else check(!menu.isOpen, 'close after ' + action);
  };
  app.setDisplayTopology(window.DisplayTopology.computeVirtualDesktopTopology([
    { id: 1, bounds: { x: 0, y: 0, width: 400, height: 520 } },
    { id: 2, bounds: { x: 400, y: 0, width: 400, height: 520 } }
  ]));
  open(397, 20);
  check(menu.container.getBoundingClientRect().right < 400, 'menu stays on originating display');
  key('Backspace');
  key('Delete', { metaKey: true });
  check(menu.isOpen && manager.getActiveCompanion() === c, 'protect against accidental recall');
  key('ArrowDown');
  check(document.activeElement.dataset.action === 'talk', 'arrow focus');
  const movement = () => menu.container.querySelector('[data-page="movement"]');
  movement().focus();
  key('ArrowRight');
  check(menu.page === 'movement' && p.isAttentiveHold, 'navigate without releasing companion');
  key('Escape');
  check(menu.isOpen && document.activeElement === movement(), 'restore focus on Back');
  if (p.rideProfile) {
    menu.container.querySelector('[data-page="ride"]').click();
    check(menu.container.querySelector('[data-action="ride_stand"]') && menu.container.querySelector('.ride-scale input'),
      'Air ride panel includes flight and size controls');
    key('Escape');
  }
  const body = menu.container.querySelector('.shimeji-context-items');
  check(body.scrollHeight === body.clientHeight, 'all quick actions visible without scrolling');
  const row = id => menu.container.querySelector('[data-action="' + id + '"]').getBoundingClientRect();
  for (const [first, second] of [['talk', 'window_sit'], ['settings', 'dismiss']]) {
    const a = row(first), b = row(second);
    check(a.left === b.left && a.width === b.width && a.bottom <= b.top, first + ' and ' + second + ' stack vertically');
  }
  const scale = menu.container.querySelector('input[type="range"]');
  scale.value = '137';
  scale.dispatchEvent(new Event('input'));
  scale.dispatchEvent(new Event('change'));
  check(menu.container.querySelector('output').textContent === '137%', 'live size value');
  check(menu.page === 'actions' && c.scale === .685, 'adjust size directly on the main menu');
  key('Escape');
  check(!p.isAttentiveHold && !menu.isOpen, 'release hold after Escape');
  open();
  document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 2, clientY: 2 }));
  check(!p.isAttentiveHold && !menu.isOpen, 'desktop press closes the menu and releases the shell');
  app.setDisplayTopology(null);
  for (const [action, test] of [
    ['meat_feast', () => p.currentActionName === 'special' || p.state === 'meat_feast'],
    ['cheer', () => p.currentActionName === 'cheer' || p.state === 'cheer'],
    ['talk', () => app.talkBar.isVisible],
    ['dnd', () => app.doNotDisturb],
    ['dnd', () => !app.doNotDisturb],
    ['hover_modal', () => !app.hoverModalEnabled],
    ['hover_modal', () => app.hoverModalEnabled],
    ['size_75', () => app.currentScale === .375],
    ['size_145', () => app.currentScale === .725],
    ['size_100', () => app.currentScale === .5],
    ['pin', () => p.isPinned],
    ['walk', () => !p.isPinned && !p.isAttentiveHold && p.state === 'walk'],
    ['climb', () => !p.isAttentiveHold && /climb|walk/.test(p.state)],
    ['jump', () => !p.isAttentiveHold && p.vy < 0],
    ['center', () => p.y === p.floorY],
    ['sleep', () => p.isSnoozed],
    ['sleep', () => !p.isSnoozed],
    ['shell_lighting', () => !c.lightingEnabled],
    ['settings', () => !menu.isOpen]
  ]) {
    choose(action);
    check(test(), action + ' state ' + p.state + '/' + p.currentActionName);
  }
  for (const name of ['meat', 'coin', 'food']) {
    choose('drop_' + name);
    check(Array.from(app.itemSpawner.items.values()).at(-1).type === name, 'context treat ' + name);
  }
  p.x = 90;
  p.y = p.floorY;
  choose('window_climb');
  await settle(function climbing() { return p.surfaceRoute; });
  check(p.surfaceRoute.useEdge, 'window climb catches a visible side');
  choose('window_release');
  check(!p.surfaceRoute, 'hop down interrupts the visit');
  choose('window_sit');
  await settle(function sitting() { return p.surfaceRoute; });
  check(p.surfaceRoute.seatOnly && !p.surfaceRoute.goal.hang && !p.surfaceRoute.useEdge, 'sit targets the top of a window');
  choose('window_release');
  choose('window_hang');
  await settle(function hanging() { return p.surfaceRoute?.goal.hang; });
  for (let i = 0; i < 1200 && p.surfaceRoute?.phase !== 'perch'; i++) p.tick(1 / 60);
  check(p.surfaceRoute?.phase === 'perch', 'hang reaches the window edge');
  for (const [action, direction] of [['ledge_left', -1], ['ledge_hold', 0], ['ledge_right', 1]]) {
    choose(action);
    const x = p.x, y = p.y;
    for (let i = 0; i < 24; i++) p.tick(1 / 24);
    check(Math.sign(p.x - x) === direction && p.y === y, action + ' stays on the ledge');
  }
  choose('window_release');
  check(!p.surfaceRoute, 'release a manual hang');
  choose('window_perch');
  await settle(function perching() { return p.surfaceRoute; });
  check(!p.surfaceRoute.useEdge, 'jump goes directly to the ledge');
  p.startDrag(330, 220);
  p.dragTo(330, 220);
  const guide = document.querySelector('.window-perch-guide');
  check(guide?.offsetWidth && getComputedStyle(guide).pointerEvents === 'none', 'gentle drop shows a nonblocking ledge guide');
  p.endDrag();
  p.tick(1 / 24);
  check(guide.hidden && p.surfaceRoute?.phase === 'perch', 'drop replaces the guide with a perch');
  const seat = p.x;
  manager.setDesktopWindows([{ hwnd: 12, x: 140, y: 220, width: 500, height: 250, isForeground: true, zIndex: 0 }]);
  p.tick(1 / 24);
  check(Math.abs(p.x - seat - 20) < 1 && parseFloat(c.mascotEl.style.rotate) < 0, 'perch moves with the frame and leans against motion');
  app.handleOverlayMessage({ type: 'privacy-shield-updated', paused: true });
  check(!p.surfaceRoute && !p.desktopWindows.length, 'shutter releases the ledge and clears geometry');
  app.handleOverlayMessage({ type: 'privacy-shield-updated', paused: false });
  choose('vision');
  await settle(function scanning() { return p.surfaceRoute; });
  check(p.surfaceRoute.seatOnly && !p.surfaceRoute.useEdge, 'Visual Scan jumps directly to a seat');
  const pointer = (el, type, x, y) => el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
  pointer(c.mascotEl, 'mousedown', p.x + 30, p.y + 30);
  pointer(window, 'mousemove', 285, 358);
  check(!guide.hidden && guide.offsetTop === 356, 'guide marks the scanned panel');
  pointer(window, 'mouseup', 285, 358);
  p.tick(1 / 24);
  check(guide.hidden && p.surfaceRoute?.placed && p.surfaceRoute.panel && p.surfaceRoute.seatOnly,
    'manual placement keeps the selected panel');
  check(c.spriteImg.src.endsWith('/sit_and_dangle_legs_strip.png'), 'play the seated strip');
  choose('window_release');
  check(!p.surfaceRoute, 'Hop down releases a placed shell');
  const peer = manager.deployCompanion('lucy_24fps_shimeji', {x: 520, y: 200, dropFromTop: false, skipGreeting: true});
  peer.physics.stop();
  // The heartbeat is stopped in this fixture. Finish the hop off the window
  // and the new companion's landing before asking for a ground game.
  for (const actor of [c, peer]) {
    const body = actor.physics;
    for (let i = 0; i < 240 && (Math.abs(body.y - body.floorY) > 3 || ['jump','fall','balloon'].includes(body.state)); ++i) {
      body.tick(1/60);
    }
    check(!CompanionPlay.blocked(actor,c), actor.id + ' after landing · ' + CompanionPlay.blocked(actor,c));
  }
  manager.focusCompanion(c.id);
  for (const name of ['stack', 'race', 'leapfrog']) {
    choose('group_' + name);
    check(manager.activeInteraction?.toLowerCase().includes(name), 'group ' + name + ' ' + manager.activeInteraction);
  }
  for (const name of ['stack', 'race', 'leapfrog']) {
    manager.focusCompanion(c.id);
    app.openTalkComposer();
    byId('talkInput').value = '/' + name;
    byId('talkInput').dispatchEvent(new Event('input', { bubbles: true }));
    window.composerKey('Enter');
    check(manager.activeInteraction?.toLowerCase().includes(name), 'command ' + name);
  }
  window.openShellRail();
  window.clickShellControl('dockBtnSettings');
  window.clickShellControl('dockBtnDismiss');
  check(!manager.companions.has(c.id) && manager.getActiveCompanion() === peer, 'dock recall focuses remaining companion');
  menu.show(225, 130, peer);
  menu.container.querySelector('[data-page="animations"]').click();
  const shortcuts = [...menu.container.querySelectorAll('.context-item-shortcut:not(.is-check)')].map(el => el.textContent);
  check(new Set(shortcuts).size === shortcuts.length && shortcuts.includes('Shift+L'), 'specials have unique shortcuts');
  key('l', { shiftKey: true });
  check(!menu.isOpen && peer.physics.currentActionName === 'lunar_moon_gaze', 'character action ' + [menu.isOpen, peer.physics.currentActionName, peer.physics.state, document.activeElement?.id, peer.physics.isSnoozed, peer.physics.isDragging, peer.physics.isAttentiveHold]);
  menu.show(225, 130, peer);
  key('Delete');
  check(!manager.companions.size, 'menu recall');

  const drag = manager.deployCompanion('ghostshell_shimeji', { x: 140, y: 160, dropFromTop: false, skipGreeting: true });
  drag.physics.stop();
  const mouse = (el, type, x, y) => el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
  mouse(drag.mascotEl, 'mousedown', 155, 170);
  mouse(window, 'mousemove', 215, 250);
  const target = byId('dragCloseTarget');
  await settle(() => drag.physics.isDragging && target.classList.contains('visible'));
  check(fits(target), 'drag target fits');
  const rect = target.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  mouse(window, 'mousemove', x, y);
  check(target.classList.contains('drag-over'), 'drag target highlights');
  mouse(window, 'mouseup', x, y);
  check(!manager.companions.size && !target.classList.contains('visible'), 'drop to recall');
  check(!window.shellErrors.length, window.shellErrors.join(', '));
}

async function checkDashboardChat({ check, byId, input, settle, fits }) {
  const hub = window.ghostShellApp;
  hub.switchTab('tab-chat');
  const chat = hub.chat;
  const click = id => byId(id).click();
  const choose = (id, selector) => {
    click(id);
    const item = document.querySelector(selector);
    const r = item.getBoundingClientRect();
    check(fits(item) && item.contains(document.elementFromPoint(r.x + 15, r.y + r.height / 2)), selector + ' reachable');
    item.click();
  };
  const type = value => input(byId('chatInput'), value);
  const submit = value => { type(value); click('btnChatAction'); };
  const key = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const composer = () => byId('chatInput');
  check(byId('btnChatAction').disabled && document.querySelector('.chat-intro'), 'new conversation has starters and empty send is disabled');
  type('draft');
  const prompt = document.querySelector('#chatPromptChipsRow [data-prompt]');
  prompt.click();
  check(composer().value === 'draft ' + prompt.dataset.prompt && !chat.isGenerating, 'starters preserve an existing draft');
  key(byId('btnModelSelector'), 'ArrowDown');
  check(byId('modelDropdownMenu').contains(document.activeElement), 'keyboard opens model menu');
  key(document.activeElement, 'Escape');
  check(byId('btnModelSelector') === document.activeElement && !chat.modelMenuOpen, 'escape restores model selector focus');
  type('/chee');
  key(composer(), 'ArrowDown');
  check(byId(composer().getAttribute('aria-activedescendant'))?.dataset.cmd === '/cheer', 'autocomplete highlights the matching command');
  key(composer(), 'Enter');
  check(!composer().value && byId('btnChatAction').disabled, 'keyboard command clears the composer without sending');
  type('draft');
  click('chatMicBtn');
  check(byId('chatInput') === document.activeElement && byId('chatInput').value === 'draft', 'dashboard dictation target');
  choose('btnChatPlus', '[data-action="mention"]');
  check(document.querySelector('#chatAutocompletePopup [data-mention]'), 'mention menu');
  type('');
  choose('btnChatPlus', '#plusActionsMenu [data-action="actions"]');
  document.querySelector('#chatAutocompletePopup [data-cmd="/cheer"]').click();
  check(hub.stage.currentState === 'cheer', 'cheer command');
  submit('/snooze');
  check(hub.stage.currentState === 'sleep', 'sleep command');
  const zen = Boolean(hub.settings.settings.zen_sanctuary_mode);
  submit('/zen');
  check(zen !== hub.settings.settings.zen_sanctuary_mode, 'zen command');
  submit('/zen');
  submit('/clear');
  check(chat.messages.length === 1 && !chat.isGenerating, 'reset thread');
  choose('btnChatPlus', '#plusActionsMenu [data-action="vision"]');
  click('btnRemoveAttachment');
  choose('btnModelSelector', '[data-model="local-companion"]');
  submit('dashboard');
  await settle(() => !chat.isGenerating);
  check(chat.messages.at(-1).text === 'Reply dashboard', 'dashboard reply');
  document.querySelector('.chat-message-row:last-child .chat-msg-dismiss').click();
  check(chat.messages.length === 2, 'dismiss a message');
  click('btnChatNewThread');
  choose('btnModelSelector', '[data-model="gemini-2.5-pro"]');
  click('btnVisionScan');
  await settle(() => !chat.isGenerating);
  check(!chat.attachedThumbnail && !chat.visionAttached, 'scan does not queue a second snapshot');
  submit('wait');
  await settle(() => chat.isGenerating);
  click('btnChatAction');
  await settle(() => !chat.isGenerating);
  check(!chat.messages.some(m => m.text === 'Late reply'), 'dashboard stop');
  const confirm = window.confirm;
  window.confirm = () => true;
  type('review first');
  choose('btnChatPlus', '#plusActionsMenu [data-action="video_clip"]');
  check(chat.attachmentLoading, 'dashboard recording indicator');
  await settle(() => byId('chatAttachmentThumb').querySelector('[data-shell-live="recording"] svg'));
  click('btnRemoveAttachment');
  check(!chat.attachmentLoading && !chat.visionAttached, 'cancel dashboard recording');
  choose('btnChatPlus', '#plusActionsMenu [data-action="video_clip"]');
  const shutter = paused => hub.handleOverlayMessage({
    type: 'sensory-permissions-updated', config: { privacyShieldPaused: paused }
  });
  shutter(true);
  check(!chat.recording && !chat.attachmentLoading, 'shutter cancels dashboard clip');
  shutter(false);
  choose('btnChatPlus', '#plusActionsMenu [data-action="video_clip"]');
  await new Promise(resolve => setTimeout(resolve, 4050));
  await settle(() => !chat.attachmentLoading);
  check(byId('chatInput').value === 'review first' && chat.attachedClip?.frameCount === 4, 'clip preserves draft');
  window.confirm = confirm;
  submit('dashboard clip');
  await settle(() => !chat.isGenerating);
  check(!chat.attachedClip && !chat.visionAttached, 'clip cleared after send');
  const log = byId('chatMessagesLog');
  chat.addMessage('Companion', 'Long response. '.repeat(160), false);
  log.scrollTop = 0;
  chat.addMessage('Companion', 'Another reply', false);
  check(log.scrollTop === 0 && fits(byId('chatJumpLatest')), 'receiving a reply leaves history in place');
  click('chatJumpLatest');
  check(chat._nearLatest(log) && byId('chatJumpLatest').hidden && document.activeElement === composer(),
    'Latest returns to the end and focuses the composer');
}

module.exports = { checkDashboardChat, mockBridge, checkShellControls, checkComposer, checkVisionControls, checkContextActions };
