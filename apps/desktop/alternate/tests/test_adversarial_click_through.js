'use strict';

/**
 * Empirical Adversarial Test Suite for Desktop Overlay Click-Through Safety & HAL (`test_adversarial_click_through.js`)
 *
 * Stresses:
 * 1. `platform_hal.js`: `applyOverlayClickThrough` platform options ({ forward: true } on win32/darwin),
 *    destroyed/null window guard resilience.
 * 2. `overlay_runtime.js`:
 *    - Rapid mouseenter / mouseleave event thrashing on companion actors (200 rapid cycles, zero timer leaks).
 *    - Active pointer drag session hold (click-through is NOT restored prematurely during dragging outside actor).
 *    - Context menu open hold (click-through is NOT restored prematurely while browsing context menus outside actor).
 *    - Window blur recovery (hover, active drag, and open context menu cleanly restored on blur).
 *    - Stationary-cursor panel collapse recovery (closing talk composer restores click-through immediately).
 */

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const { applyOverlayClickThrough } = require('../platform_hal.js');

const INTERACTIVE_SELECTOR =
  '.companion-actor, .shell-floating-tray, .shell-chat-dialog, .companion-notif-bubble, .companion-speech-cloud, .companion-snooze-pill, .companion-dossier-hover-card.is-combined-notif, .overlay-context-menu';

class MiniElement {
  constructor(tagName = 'div') {
    this.tagName = String(tagName).toUpperCase();
    this.className = '';
    this.id = '';
    this.value = '';
    this.textContent = '';
    this._innerHTML = '';
    this.parentNode = null;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.style = {
      setProperty(k, v) { this[k] = v; },
    };
    this.listeners = new Map();
    this.classList = {
      add: (...cls) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        cls.forEach((c) => set.add(c));
        this.className = Array.from(set).join(' ');
      },
      remove: (...cls) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        cls.forEach((c) => set.delete(c));
        this.className = Array.from(set).join(' ');
      },
      toggle: (c, force) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        const next = force !== undefined ? Boolean(force) : !set.has(c);
        if (next) set.add(c);
        else set.delete(c);
        this.className = Array.from(set).join(' ');
      },
      contains: (c) => this.className.split(/\s+/).includes(c),
    };
  }

  get innerHTML() {
    return this._innerHTML;
  }

  set innerHTML(html) {
    this._innerHTML = String(html || '');
    this._parseTags(this._innerHTML);
  }

  _parseTags(html) {
    this.children = [];
    const tagRe = /<([a-zA-Z0-9-]+)([^>]*)>/g;
    let match;
    while ((match = tagRe.exec(html)) !== null) {
      const tag = match[1];
      if (tag.startsWith('/')) continue;
      const attrStr = match[2] || '';
      const el = new MiniElement(tag);
      el.parentNode = this;
      const attrRe = /([a-zA-Z0-9_:-]+)(?:="([^"]*)")?/g;
      let am;
      while ((am = attrRe.exec(attrStr)) !== null) {
        const k = am[1];
        const v = am[2] !== undefined ? am[2] : '';
        el.attributes[k] = v;
        if (k === 'id') el.id = v;
        if (k === 'class') el.className = v;
        if (k === 'value') el.value = v;
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          el.dataset[camel] = v;
        }
      }
      this.children.push(el);
    }
  }

  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; }
  removeAttribute(k) { delete this.attributes[k]; }

  appendChild(child) {
    if (!child) return child;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  remove() {
    if (this.parentNode) {
      this.parentNode.removeChild(this);
    }
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  removeEventListener(type, fn) {
    if (!this.listeners.has(type)) return;
    this.listeners.set(type, this.listeners.get(type).filter((f) => f !== fn));
  }

  async dispatchAsync(type, init = {}) {
    const event = {
      type,
      target: this,
      currentTarget: this,
      clientX: init.clientX ?? 0,
      clientY: init.clientY ?? 0,
      pointerId: init.pointerId ?? 1,
      pointerType: init.pointerType ?? 'mouse',
      button: init.button ?? 0,
      preventDefault: () => {},
      stopPropagation: () => {},
      ...init,
    };
    const fns = this.listeners.get(type) || [];
    for (const fn of fns) {
      await fn(event);
    }
  }

  matchesSelector(selector) {
    if (!selector) return false;
    const parts = selector.split('.').filter(Boolean);
    if (selector.startsWith('.')) {
      const classes = (this.className || '').split(/\s+/).filter(Boolean);
      return parts.every((p) => classes.includes(p));
    }
    if (selector.startsWith('#')) {
      return this.id === selector.slice(1);
    }
    if (selector.startsWith('[') && selector.endsWith(']')) {
      const attrExpr = selector.slice(1, -1);
      const [k, v] = attrExpr.split('=');
      const cleanVal = v ? v.replace(/^["']|["']$/g, '') : null;
      if (cleanVal !== null) {
        return this.attributes[k] === cleanVal || this.dataset[k.replace(/^data-/, '')] === cleanVal;
      }
      return Boolean(this.attributes[k] || this.dataset[k.replace(/^data-/, '')]);
    }
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  closest(selector) {
    const parts = selector.split(',').map((s) => s.trim());
    let cur = this;
    while (cur) {
      for (const p of parts) {
        if (cur.matchesSelector(p)) return cur;
      }
      cur = cur.parentNode;
    }
    return null;
  }

  querySelector(selector) {
    const queue = [...this.children];
    while (queue.length > 0) {
      const node = queue.shift();
      if (node.matchesSelector(selector)) return node;
      queue.push(...node.children);
    }
    return null;
  }

  querySelectorAll(selector) {
    const matches = [];
    const queue = [...this.children];
    while (queue.length > 0) {
      const node = queue.shift();
      if (node.matchesSelector(selector)) matches.push(node);
      queue.push(...node.children);
    }
    return matches;
  }

  getBoundingClientRect() {
    return { x: 0, y: 0, width: 1920, height: 1080, top: 0, left: 0, bottom: 1080, right: 1920 };
  }

  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture() { return false; }
}

async function runAdversarialClickThroughSuite() {
  console.log('[ADVERSARIAL] Starting Desktop Click-Through Safety & HAL Test Suite...');

  // =========================================================================
  // 1. HAL Layer: applyOverlayClickThrough
  // =========================================================================
  {
    console.log('[ADVERSARIAL] Testing platform_hal applyOverlayClickThrough...');

    // Mock BrowserWindow
    class MockBrowserWindow {
      constructor() {
        this.destroyed = false;
        this.ignoreCalls = [];
      }
      isDestroyed() { return this.destroyed; }
      setIgnoreMouseEvents(ignore, opts) {
        this.ignoreCalls.push({ ignore: Boolean(ignore), opts });
      }
    }

    // win32 forward: true
    const winWin = new MockBrowserWindow();
    const r1 = applyOverlayClickThrough(winWin, true, 'win32');
    assert.strictEqual(r1, true);
    assert.deepStrictEqual(winWin.ignoreCalls[0], { ignore: true, opts: { forward: true } });

    // darwin forward: true
    const macWin = new MockBrowserWindow();
    const r2 = applyOverlayClickThrough(macWin, true, 'darwin');
    assert.strictEqual(r2, true);
    assert.deepStrictEqual(macWin.ignoreCalls[0], { ignore: true, opts: { forward: true } });

    // linux without forward
    const linuxWin = new MockBrowserWindow();
    const r3 = applyOverlayClickThrough(linuxWin, true, 'linux');
    assert.strictEqual(r3, true);
    assert.deepStrictEqual(linuxWin.ignoreCalls[0], { ignore: true, opts: undefined });

    // restore click-through to false
    applyOverlayClickThrough(winWin, false, 'win32');
    assert.deepStrictEqual(winWin.ignoreCalls[1], { ignore: false, opts: undefined });

    // Destroyed window guard
    winWin.destroyed = true;
    const rDestroyed = applyOverlayClickThrough(winWin, true, 'win32');
    assert.strictEqual(rDestroyed, false);

    // Null window guard
    const rNull = applyOverlayClickThrough(null, true, 'win32');
    assert.strictEqual(rNull, false);

    console.log('[ADVERSARIAL] HAL layer applyOverlayClickThrough passed all 6 matrix cases.');
  }

  // =========================================================================
  // 2. OverlayStageController Click-Through State Machine
  // =========================================================================
  {
    console.log('[ADVERSARIAL] Initializing OverlayStageController harness...');

    const windowListeners = new Map();
    const clickThroughLog = [];
    let interactiveHitElement = null;

    global.window = {
      innerWidth: 1920,
      innerHeight: 1080,
      addEventListener: (type, fn) => {
        if (!windowListeners.has(type)) windowListeners.set(type, []);
        windowListeners.get(type).push(fn);
      },
      removeEventListener: (type, fn) => {
        if (!windowListeners.has(type)) return;
        windowListeners.set(type, windowListeners.get(type).filter((f) => f !== fn));
      },
      dispatchWindowEvent: async (type, init = {}) => {
        const fns = windowListeners.get(type) || [];
        for (const fn of fns) {
          await fn({ type, ...init });
        }
      },
      ghostHost: {
        rpc: async () => ({}),
        setOverlayClickThrough: (flag) => {
          clickThroughLog.push(Boolean(flag));
        },
      },
      localStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
    };

    global.document = {
      createElement: (tag) => new MiniElement(tag),
      documentElement: new MiniElement('html'),
      elementFromPoint: () => interactiveHitElement,
    };

    const stageEl = new MiniElement('div');
    stageEl.id = 'stage';

    const runtimePath = path.resolve(__dirname, '..', 'renderer', 'js', 'overlay_runtime.js');
    const { OverlayStageController } = await import(pathToFileURL(runtimePath).href);

    const controller = new OverlayStageController(stageEl, { isDesktopOverlayWindow: true });
    // The asynchronous stage loop also needs the fixture, or an empty snapshot
    // races renderFrame and removes both actors before the first pointer event.
    const mockWorldState = {
      companions: [
        { id: 1, shell_id: 'cyber_ta', x: 200, y: 300, is_pinned: false },
        { id: 2, shell_id: 'aria', x: 600, y: 300, is_pinned: false },
      ],
    };

    window.ghostHost.rpc = async method => ['engine.tick', 'engine.get_snapshots'].includes(method) ? mockWorldState : {};
    await controller.start();
    await controller.renderFrame(mockWorldState);
    const actor1 = controller.actorNodes.get(1);
    const actor2 = controller.actorNodes.get(2);
    assert(actor1 && actor2, 'Both actors must be mounted in stage');

    // -----------------------------------------------------------------------
    // Stress Test A: Rapid mouseenter / mouseleave event thrashing
    // -----------------------------------------------------------------------
    console.log('[ADVERSARIAL] Stress Test A: 200-cycle rapid mouseenter/mouseleave thrash...');
    clickThroughLog.length = 0;

    for (let i = 0; i < 200; i++) {
      const targetActor = i % 2 === 0 ? actor1 : actor2;
      interactiveHitElement = targetActor.root;

      // Pointer enter
      await targetActor.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 300 });
      assert.strictEqual(
        clickThroughLog[clickThroughLog.length - 1],
        false,
        `Thrash cycle ${i}: pointerenter must disable click-through (overlay interactive)`
      );

      // Pointer leave immediately
      interactiveHitElement = null; // Cursor leaves to outside
      await targetActor.root.dispatchAsync('pointerleave', { clientX: 50, clientY: 50 });
      assert.strictEqual(
        clickThroughLog[clickThroughLog.length - 1],
        true,
        `Thrash cycle ${i}: pointerleave must restore click-through (overlay pass-through)`
      );
    }

    // Verify after 200 rapid cycles: zero timer leaks, zero stuck hover states
    assert.strictEqual(controller.hoverDwellTimers.size, 0, 'Zero dwell timer leaks permitted after thrashing');
    assert.strictEqual(controller.hoveredActors.size, 0, 'Zero stuck hovered actors permitted after thrashing');
    console.log('[ADVERSARIAL] Stress Test A passed: 200 rapid cycles with 0 timer leaks and 0 stuck states.');

    // -----------------------------------------------------------------------
    // Stress Test B: Active pointer drag session hold
    // -----------------------------------------------------------------------
    console.log('[ADVERSARIAL] Stress Test B: Active pointer drag session hold...');
    clickThroughLog.length = 0;

    // 1. Pointerdown on actor 1
    interactiveHitElement = actor1.root;
    await actor1.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 300 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false);

    await actor1.root.dispatchAsync('pointerdown', { clientX: 200, clientY: 300, pointerId: 10 });
    assert(controller.pointerSession != null, 'pointerSession must be active on pointerdown');

    // 2. Drag pointer by >= 5.0px (confirmed drag)
    await actor1.root.dispatchAsync('pointermove', { clientX: 220, clientY: 320, pointerId: 10 });
    assert.strictEqual(controller.pointerSession.dragConfirmed, true, 'Drag must be confirmed after >= 5px move');

    // 3. Move pointer FAR outside actor into non-interactive background
    interactiveHitElement = null; // Background
    await actor1.root.dispatchAsync('pointermove', { clientX: 950, clientY: 700, pointerId: 10 });

    // 4. Repeatedly trigger restoreClickThroughIfOutside while drag is active
    for (let k = 0; k < 10; k++) {
      controller.restoreClickThroughIfOutside(950, 700);
      assert.strictEqual(
        clickThroughLog[clickThroughLog.length - 1],
        false,
        `Step ${k}: Active drag session MUST NOT restore click-through while dragging outside actor`
      );
    }

    // 5. Release drag via pointerup outside actor -> MUST restore click-through
    await actor1.root.dispatchAsync('pointerup', { clientX: 950, clientY: 700, pointerId: 10 });
    assert.strictEqual(controller.pointerSession, null, 'pointerSession must be null after pointerup');
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'pointerup outside actor MUST restore click-through to true'
    );

    // 6. Test pointercancel during active drag session
    interactiveHitElement = actor2.root;
    await actor2.root.dispatchAsync('pointerenter', { clientX: 600, clientY: 300 });
    await actor2.root.dispatchAsync('pointerdown', { clientX: 600, clientY: 300, pointerId: 11 });
    await actor2.root.dispatchAsync('pointermove', { clientX: 620, clientY: 320, pointerId: 11 });
    interactiveHitElement = null;
    controller.restoreClickThroughIfOutside(800, 800);
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false, 'Drag session holds click-through false');

    await actor2.root.dispatchAsync('pointercancel', { clientX: 800, clientY: 800, pointerId: 11 });
    assert.strictEqual(controller.pointerSession, null, 'pointerSession must be null after pointercancel');
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'pointercancel outside actor MUST restore click-through to true'
    );

    console.log('[ADVERSARIAL] Stress Test B passed: Drag sessions hold interactive state; up/cancel restores cleanly.');

    // -----------------------------------------------------------------------
    // Stress Test C: Context menu open hold
    // -----------------------------------------------------------------------
    console.log('[ADVERSARIAL] Stress Test C: Context menu open hold...');
    clickThroughLog.length = 0;

    // Right-click actor 1
    interactiveHitElement = actor1.root;
    await actor1.root.dispatchAsync('contextmenu', { clientX: 200, clientY: 300 });
    assert.strictEqual(controller.contextMenu.isOpen(), true, 'Context menu must be open');
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false, 'Context menu open must keep click-through false');

    // Move cursor outside actor and outside context menu
    interactiveHitElement = null;
    for (let k = 0; k < 5; k++) {
      controller.restoreClickThroughIfOutside(50, 50);
      assert.strictEqual(
        clickThroughLog[clickThroughLog.length - 1],
        false,
        `Step ${k}: Open context menu MUST prevent premature click-through restoration`
      );
    }

    // Close context menu -> restore click-through
    controller.contextMenu.close();
    assert.strictEqual(controller.contextMenu.isOpen(), false, 'Context menu must now be closed');
    controller.restoreClickThroughIfOutside(50, 50);
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'Closing context menu outside interactive DOM MUST restore click-through to true'
    );

    console.log('[ADVERSARIAL] Stress Test C passed: Context menu hold prevents premature click-through restoration.');

    // -----------------------------------------------------------------------
    // Stress Test D: Window blur recovery (hover, drag, and context menu)
    // -----------------------------------------------------------------------
    console.log('[ADVERSARIAL] Stress Test D: Window blur recovery across all interactive states...');

    // Scenario D1: Hovering + Alt-Tab (blur)
    interactiveHitElement = actor1.root;
    await actor1.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 300 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false);
    interactiveHitElement = null; // Focus switched to external app
    await global.window.dispatchWindowEvent('blur');
    assert.strictEqual(controller.hoveredActors.size, 0, 'Blur MUST clear all hovered actors');
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'Window blur while hovering MUST restore click-through to true'
    );

    // Scenario D2: Mid-drag + Alt-Tab (blur)
    interactiveHitElement = actor1.root;
    await actor1.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 300 });
    await actor1.root.dispatchAsync('pointerdown', { clientX: 200, clientY: 300, pointerId: 12 });
    assert(controller.pointerSession != null);
    interactiveHitElement = null;
    await global.window.dispatchWindowEvent('blur');
    assert.strictEqual(controller.pointerSession, null, 'Blur MUST cancel active pointerSession');
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'Window blur mid-drag MUST restore click-through to true'
    );

    // Scenario D3: Context menu open + Alt-Tab (blur)
    interactiveHitElement = actor1.root;
    await actor1.root.dispatchAsync('contextmenu', { clientX: 200, clientY: 300 });
    assert.strictEqual(controller.contextMenu.isOpen(), true);
    interactiveHitElement = null;
    await global.window.dispatchWindowEvent('blur');
    assert.strictEqual(controller.contextMenu.isOpen(), false, 'Blur MUST close open context menu');
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'Window blur with open context menu MUST restore click-through to true'
    );

    console.log('[ADVERSARIAL] Stress Test D passed: Window blur safely recovers all interaction states.');

    // -----------------------------------------------------------------------
    // Stress Test E: Stationary-cursor panel collapse recovery
    // -----------------------------------------------------------------------
    console.log('[ADVERSARIAL] Stress Test E: Stationary-cursor panel collapse recovery...');
    clickThroughLog.length = 0;

    // Simulate opening L5 talk composer
    controller.userReplyCompanions.add(1);
    await controller.renderFrame(mockWorldState);

    // Cursor moves over chat close button inside chat dialog
    const closeBtn = actor1.chatDialog.querySelector('.chat-close-btn');
    assert(closeBtn, 'Chat close button must exist in DOM');

    interactiveHitElement = closeBtn;
    await actor1.root.dispatchAsync('pointerenter', { clientX: 200, clientY: 200 });
    assert.strictEqual(clickThroughLog[clickThroughLog.length - 1], false, 'Hovering chat keeps click-through false');

    // Click close button -> chat closes!
    // The panel vanishes from under the stationary cursor
    interactiveHitElement = null; // No interactive DOM remains under cursor (200, 200)
    await closeBtn.dispatchAsync('click', { clientX: 200, clientY: 200 });

    // Verify click-through is restored immediately
    assert.strictEqual(
      clickThroughLog[clickThroughLog.length - 1],
      true,
      'Closing talk composer under stationary cursor MUST restore setOverlayClickThrough(true)'
    );

    console.log('[ADVERSARIAL] Stress Test E passed: Stationary-cursor panel collapse restores click-through.');
    controller.stop();
  }

  console.log('=================================================================');
  console.log('[PASS] ADVERSARIAL CLICK-THROUGH SAFETY & HAL: 100% VERIFIED');
  console.log('=================================================================');
}

runAdversarialClickThroughSuite().catch((err) => {
  console.error('[FAIL] Adversarial click-through suite failed:', err);
  process.exit(1);
});
