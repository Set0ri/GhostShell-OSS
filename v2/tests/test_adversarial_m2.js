'use strict';

/**
 * Empirical Adversarial Stress Test Suite for Milestone M2
 * 1. Desktop Scaling Stress Test (0.1 to 5.0, negative, zero, NaN, division-by-zero, scale compounding)
 * 2. 24fps Strip Animation Stress Test (rapid action switching, frame 0 keyframe alternation, steady-state stability)
 * 3. 404 Fallback SVG Avatar Slicing Stress Test (error listener stripping classes and subsequent tick behavior)
 */

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

class MockCanvasContext2D {
  constructor() {
    this.ops = 0;
    this.fillStyle = '';
    this.strokeStyle = '';
    this.lineWidth = 1;
    this.globalAlpha = 1;
  }
  clearRect() { this.ops += 1; }
  save() { this.ops += 1; }
  restore() { this.ops += 1; }
  translate() { this.ops += 1; }
  rotate() { this.ops += 1; }
  scale() { this.ops += 1; }
  beginPath() { this.ops += 1; }
  closePath() { this.ops += 1; }
  moveTo() { this.ops += 1; }
  lineTo() { this.ops += 1; }
  arc() { this.ops += 1; }
  ellipse() { this.ops += 1; }
  quadraticCurveTo() { this.ops += 1; }
  bezierCurveTo() { this.ops += 1; }
  rect() { this.ops += 1; }
  roundRect() { this.ops += 1; }
  fill() { this.ops += 1; }
  stroke() { this.ops += 1; }
  fillRect() { this.ops += 1; }
  drawImage() { this.ops += 1; }
  getImageData(_x, _y, w, h) {
    const data = new Uint8ClampedArray(Math.max(1, w * h * 4));
    return { data };
  }
  createRadialGradient() {
    return { addColorStop() {} };
  }
  createLinearGradient() {
    return { addColorStop() {} };
  }
}

class MiniElement {
  constructor(tagName = 'div') {
    this.tagName = String(tagName).toUpperCase();
    this._innerHTML = '';
    this.textContent = '';
    this.value = '';
    this.checked = false;
    this.className = '';
    this.id = '';
    this.src = '';
    this.alt = '';
    this.title = '';
    this.width = 112;
    this.height = 112;
    this.videoWidth = 640;
    this.videoHeight = 360;
    this.isConnected = true;
    this.files = [];
    this.parentNode = null;
    this.dataset = {};
    this.attributes = {};
    this.style = {};
    this.children = [];
    this.listeners = new Map();
    this._queryIndex = new Map();
    this._ctx2d = null;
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
        const shouldAdd = force !== undefined ? Boolean(force) : !set.has(c);
        if (shouldAdd) set.add(c); else set.delete(c);
        this.className = Array.from(set).join(' ');
        return shouldAdd;
      },
      contains: (c) => this.className.split(/\s+/).includes(c),
    };
  }

  getContext(kind) {
    if (kind === '2d') {
      if (!this._ctx2d) this._ctx2d = new MockCanvasContext2D();
      return this._ctx2d;
    }
    return null;
  }

  toDataURL() {
    return 'data:image/jpeg;base64,ZmFrZQ==';
  }

  async play() {}

  get innerHTML() {
    return this._innerHTML;
  }

  set innerHTML(html) {
    this._innerHTML = String(html || '');
    this._parseTags(this._innerHTML);
  }

  _parseTags(html) {
    this.children = [];
    this._queryIndex.clear();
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
        if (k === 'checked') el.checked = true;
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          el.dataset[camel] = v;
        }
      }
      this.children.push(el);
      if (el.id) {
        this._queryIndex.set(`#${el.id}`, el);
      }
    }
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }

  setAttribute(name, val) {
    this.attributes[name] = String(val);
    if (name === 'id') this.id = String(val);
    if (name === 'class') this.className = String(val);
  }

  appendChild(child) {
    if (child && typeof child === 'object') {
      child.parentNode = this;
      this.children.push(child);
    }
    return child;
  }

  append(...nodes) {
    nodes.forEach((n) => this.appendChild(n));
  }

  remove() {
    this.isConnected = false;
    if (this.parentNode && Array.isArray(this.parentNode.children)) {
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    }
  }

  focus() {}
  setSelectionRange() {}

  matchesSimpleSelector(sel) {
    const trimmed = sel.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('#')) return this.id === trimmed.slice(1);
    if (trimmed.startsWith('[')) {
      const exactMatch = /^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/.exec(trimmed);
      if (exactMatch) {
        const attrKey = exactMatch[1];
        const expected = exactMatch[2];
        const actual = this.getAttribute(attrKey) ?? (attrKey.startsWith('data-')
          ? this.dataset[attrKey.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())]
          : null);
        return String(actual ?? '') === expected;
      }
      const presenceMatch = /^\[([a-zA-Z0-9_-]+)\]$/.exec(trimmed);
      if (presenceMatch) {
        const attrKey = presenceMatch[1];
        return this.getAttribute(attrKey) !== null || (attrKey.startsWith('data-')
          && this.dataset[attrKey.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] !== undefined);
      }
      return false;
    }
    if (trimmed.startsWith('.')) {
      const cls = trimmed.slice(1).split('[')[0];
      const attrMatch = /\[([a-zA-Z0-9_-]+)="([^"]*)"\]/.exec(trimmed);
      if (!this.classList.contains(cls)) return false;
      if (attrMatch) {
        const attrKey = attrMatch[1];
        const expected = attrMatch[2];
        const actual = this.getAttribute(attrKey) ?? (attrKey.startsWith('data-')
          ? this.dataset[attrKey.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())]
          : null);
        return String(actual ?? '') === expected;
      }
      return true;
    }
    return this.tagName.toLowerCase() === trimmed.toLowerCase();
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type).push(listener);
  }

  removeEventListener(type, listener) {
    if (!this.listeners.has(type)) return;
    const filtered = this.listeners.get(type).filter((fn) => fn !== listener);
    this.listeners.set(type, filtered);
  }

  async dispatchAsync(type, eventInit = {}) {
    const list = this.listeners.get(type) || [];
    for (const fn of list) {
      await fn({
        type,
        target: eventInit.target || this,
        currentTarget: this,
        preventDefault() {},
        stopPropagation() {},
        ...eventInit,
      });
    }
  }

  querySelector(selector) {
    if (this._queryIndex.has(selector)) return this._queryIndex.get(selector);
    const all = this.querySelectorAll(selector);
    return all[0] || null;
  }

  querySelectorAll(selector) {
    const out = [];
    const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
    const visit = (nodes) => {
      for (const el of nodes) {
        if (parts.some((sel) => el.matchesSimpleSelector && el.matchesSimpleSelector(sel))) {
          out.push(el);
        }
        if (el.children && el.children.length > 0) visit(el.children);
      }
    };
    visit(this.children);
    return out;
  }
}

global.window = {
  ghostHost: {
    callHostRpc: async () => ({}),
    setOverlayClickThrough: () => {},
  },
  addEventListener: () => {},
  removeEventListener: () => {},
};
global.document = {
  createElement: (tag) => new MiniElement(tag),
  documentElement: new MiniElement('html'),
  body: new MiniElement('body'),
  getElementById: () => null,
  elementFromPoint: () => null,
};

async function runAdversarialM2Suite() {
  console.log('=== Starting Adversarial M2 Empirical Stress Suite ===');

  const {
    computeCompanionPixelSize,
    clampSizeScale,
    BASE_COMPANION_PX,
  } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'apps', 'desktop', 'alternate', 'renderer', 'js', 'shell_ui_wings.js')).href);

  const {
    resolveCompanionSpriteFrame,
    getShellFallbackSvgDataUri,
  } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'apps', 'desktop', 'alternate', 'renderer', 'js', 'rpc_client.js')).href);

  const {
    OverlayStageController,
  } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'apps', 'desktop', 'alternate', 'renderer', 'js', 'overlay_runtime.js')).href);

  const stage = new MiniElement('div');
  const controller = new OverlayStageController(stage, { isDesktopOverlayWindow: true });

  // --------------------------------------------------------------------------
  // TEST 1: Desktop Scaling Stress Test
  // --------------------------------------------------------------------------
  console.log('\n[Test 1] Desktop Scaling Stress Test');
  const scaleTestValues = [
    0.1, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 5.0,
    0.0, -0.5, -1.0, -5.0,
    0.00001, 0.0005, 0.001, 0.002,
    NaN, Infinity, -Infinity, undefined, null
  ];

  for (const s of scaleTestValues) {
    const compInit = {
      id: `scale_test_${String(s)}`,
      shell_id: 'luffy_24fps',
      x: 400,
      y: 800,
    };
    const actorNode = controller.createActorNode(compInit);

    // Simulate Rust engine snapshot with spring impulse * size_scale
    const effectiveS = (typeof s === 'number' && Number.isFinite(s) && s > 0) ? s : 1.0;
    const comp = {
      id: compInit.id,
      shell_id: 'luffy_24fps',
      x: 400,
      y: 800,
      size_scale: s,
      scale_x: 1.0 * effectiveS, // Spring impulse = 1.0 * size_scale
      scale_y: 1.0 * effectiveS,
      facing_left: false,
      active_action: 'idle',
      locomotion_state: 0,
      is_dragging: false,
    };

    assert.doesNotThrow(() => {
      controller.updateActorNode(actorNode, comp, 1.0, 1.0, 0.0);
    }, `updateActorNode threw an exception on scale value ${s}`);

    const rootWidth = parseFloat(actorNode.root.style.width);
    const rootHeight = parseFloat(actorNode.root.style.height);
    assert(Number.isFinite(rootWidth) && rootWidth > 0, `root.width must be finite and > 0, got ${rootWidth} for scale ${s}`);
    assert(Number.isFinite(rootHeight) && rootHeight > 0, `root.height must be finite and > 0, got ${rootHeight} for scale ${s}`);

    const transformStr = actorNode.sprite.style.transform || '';
    const match = /scale\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(transformStr);
    assert(match, `sprite transform must match scale(sx, sy), got: ${transformStr}`);
    const sx = parseFloat(match[1]);
    const sy = parseFloat(match[2]);
    assert(Number.isFinite(sx) && !isNaN(sx), `sx must be finite, got ${sx} for scale ${s}`);
    assert(Number.isFinite(sy) && !isNaN(sy), `sy must be finite, got ${sy} for scale ${s}`);
  }

  // Linear O(size_scale) vs Quadratic O(size_scale^2) Scaling Compounding Verification
  console.log('-> Verifying Visual Scale Linearity: O(size_scale) vs O((size_scale)^2)...');
  const baseCompInit = {
    id: 'base_comp',
    shell_id: 'luffy_24fps',
    x: 400,
    y: 800,
  };
  const baseActorNode = controller.createActorNode(baseCompInit);
  const baseComp = {
    ...baseCompInit,
    size_scale: 1.0,
    scale_x: 1.0, // impulse 1.0 * size_scale 1.0
    scale_y: 1.0,
    facing_left: true,
    active_action: 'idle',
    locomotion_state: 0,
  };
  controller.updateActorNode(baseActorNode, baseComp, 1.0, 1.0, 0.0);
  const baseVisualSize = parseFloat(baseActorNode.root.style.width) * Math.abs(parseFloat(/scale\(([^,]+)/.exec(baseActorNode.sprite.style.transform)[1]));
  assert.strictEqual(baseVisualSize, 120.0, 'Base visual size at scale 1.0 must be exactly 120px');

  for (const testScale of [0.5, 0.8, 1.0, 1.5, 2.0, 2.5]) {
    const testCompInit = {
      id: `test_comp_${testScale}`,
      shell_id: 'luffy_24fps',
      x: 400,
      y: 800,
    };
    const testNode = controller.createActorNode(testCompInit);
    const testComp = {
      ...testCompInit,
      size_scale: testScale,
      scale_x: 1.0 * testScale, // impulse 1.0 * size_scale
      scale_y: 1.0 * testScale,
      facing_left: true,
      active_action: 'idle',
      locomotion_state: 0,
    };
    controller.updateActorNode(testNode, testComp, 1.0, 1.0, 0.0);
    const testSx = Math.abs(parseFloat(/scale\(([^,]+)/.exec(testNode.sprite.style.transform)[1]));
    const testVisualSize = parseFloat(testNode.root.style.width) * testSx;
    const observedRatio = testVisualSize / baseVisualSize;
    const expectedLinearRatio = testScale;
    const forbiddenQuadraticRatio = testScale * testScale;

    console.log(`   Scale ${testScale.toFixed(2)}x: root=${testNode.root.style.width}, sx=${testSx.toFixed(3)} -> Visual=${testVisualSize.toFixed(1)}px (Ratio: ${observedRatio.toFixed(3)}x, Linear: ${expectedLinearRatio.toFixed(3)}x, Quadratic: ${forbiddenQuadraticRatio.toFixed(3)}x)`);

    assert(
      Math.abs(observedRatio - expectedLinearRatio) <= 0.02,
      `Visual size must be O(size_scale). Observed ratio: ${observedRatio}, Expected linear: ${expectedLinearRatio}`
    );
    if (testScale !== 1.0) {
      assert(
        Math.abs(observedRatio - forbiddenQuadraticRatio) > 0.1,
        `Visual size was QUADRATIC O((size_scale)^2)! Observed ratio: ${observedRatio}, Forbidden quadratic: ${forbiddenQuadraticRatio}`
      );
    }
  }
  console.log('-> Scaling Stress Test PASSED: Strictly O(size_scale), zero compounding, no division-by-zero crashes.');

  // --------------------------------------------------------------------------
  // TEST 2: 24fps Strip Animation & Keyframe Alternation Stress Test
  // --------------------------------------------------------------------------
  console.log('\n[Test 2] 24fps Strip Animation & Keyframe Alternation Stress Test');
  const { registerResolvedShellBundle } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'apps', 'desktop', 'alternate', 'renderer', 'js', 'rpc_client.js')).href);

  registerResolvedShellBundle('draco_24fps', {
    shell_id: 'draco_24fps',
    is_24fps_strip_shell: true,
    strip_sheets: {
      idle: '../../../../assets/characters/draco_24fps/sheets/idle_strip.png',
      walk: '../../../../assets/characters/draco_24fps/sheets/walk_strip.png',
      run: '../../../../assets/characters/draco_24fps/sheets/run_strip.png',
      dash: '../../../../assets/characters/draco_24fps/sheets/dash_strip.png',
    },
  });

  const animCompInit = {
    id: 'anim_comp_1',
    shell_id: 'draco_24fps',
    x: 500,
    y: 800,
  };
  const animNode = controller.createActorNode(animCompInit);
  const animComp = {
    ...animCompInit,
    size_scale: 1.0,
    scale_x: 1.0,
    scale_y: 1.0,
    facing_left: false,
    active_action: 'idle',
    locomotion_state: 0,
  };

  // Step 1: initial idle
  controller.updateActorNode(animNode, animComp, 1.0, 1.0, 0.0);
  assert(animNode.sprite.classList.contains('sprite-strip-24fps'), 'Initial 24fps strip must have sprite-strip-24fps');
  assert(!animNode.sprite.classList.contains('sprite-strip-24fps-alt'), 'Initial 24fps strip must NOT have sprite-strip-24fps-alt');
  const initialSrc = animNode.sprite.src;
  console.log(`   Initial action=idle -> src=${initialSrc}, alt=${animNode.sprite.classList.contains('sprite-strip-24fps-alt')}`);

  // Rapid switching sequence with distinct strip sheets: idle -> walk -> run -> idle -> dash -> run -> idle
  const actions = ['walk', 'run', 'idle', 'dash', 'run', 'idle'];
  let lastAlt = false;

  for (let i = 0; i < actions.length; i++) {
    const act = actions[i];
    animComp.active_action = act;
    animComp.locomotion_state = act === 'walk' || act === 'run' || act === 'dash' ? 1 : 0;
    controller.updateActorNode(animNode, animComp, 1.0, 1.0, i * 0.2);

    const isAlt = animNode.sprite.classList.contains('sprite-strip-24fps-alt');
    console.log(`   Step ${i + 1}: action=${act} -> src=${animNode.sprite.src}, alt=${isAlt}`);

    assert(animNode.sprite.classList.contains('sprite-strip-24fps'), `Must retain sprite-strip-24fps on action ${act}`);
    assert.strictEqual(
      isAlt,
      !lastAlt,
      `Keyframe alternation must toggle sprite-strip-24fps-alt on strip transition to reset frame 0! Expected ${!lastAlt}, got ${isAlt}`
    );
    lastAlt = isAlt;
  }

  // Steady state test: 10 consecutive ticks on same action (e.g. walk) must NOT toggle alt every tick
  console.log('-> Testing steady-state ticks on same action (must not stutter/freeze)...');
  const currentAlt = animNode.sprite.classList.contains('sprite-strip-24fps-alt');
  for (let tick = 0; tick < 10; tick++) {
    controller.updateActorNode(animNode, animComp, 1.0, 1.0, 1.5 + tick * 0.016);
    assert.strictEqual(
      animNode.sprite.classList.contains('sprite-strip-24fps-alt'),
      currentAlt,
      `Steady-state tick ${tick} must NOT toggle sprite-strip-24fps-alt (would reset animation every frame!)`
    );
  }
  console.log('-> 24fps Strip Animation Test PASSED: Clean keyframe alternation on action transitions, rock-solid steady-state.');

  // --------------------------------------------------------------------------
  // TEST 3: 404 Fallback SVG Avatar Slicing Stress Test
  // --------------------------------------------------------------------------
  console.log('\n[Test 3] 404 Fallback SVG Avatar Slicing Stress Test');
  const fallbackActorNode = controller.createActorNode({
    id: 'err_comp_1',
    shell_id: 'draco_24fps',
    x: 600,
    y: 800,
  });

  const errComp = {
    id: 'err_comp_1',
    shell_id: 'draco_24fps',
    x: 600,
    y: 800,
    size_scale: 1.0,
    scale_x: 1.0,
    scale_y: 1.0,
    facing_left: false,
    active_action: 'idle',
    locomotion_state: 0,
  };

  // Render first tick: loads strip
  controller.updateActorNode(fallbackActorNode, errComp, 1.0, 1.0, 0.0);
  assert(fallbackActorNode.sprite.classList.contains('sprite-strip-24fps'), 'Before error: must have sprite-strip-24fps');
  const failedUrl = fallbackActorNode.sprite.src;
  console.log(`   Initial render loaded url: ${failedUrl}`);

  // Trigger 404 error event
  console.log('   Simulating asset 404 error event...');
  await fallbackActorNode.sprite.dispatchAsync('error');

  const fbSvgUri = getShellFallbackSvgDataUri('draco_24fps');
  assert.strictEqual(fallbackActorNode.sprite.src, fbSvgUri, 'Error listener must set sprite.src to fallback SVG data URI');
  console.log(`   After error listener: sprite.src is fallback SVG (${fallbackActorNode.sprite.src.slice(0, 40)}...)`);
  console.log(`   After error listener: classList contains sprite-strip-24fps? ${fallbackActorNode.sprite.classList.contains('sprite-strip-24fps')}`);
  assert(!fallbackActorNode.sprite.classList.contains('sprite-strip-24fps'), 'Error listener must strip sprite-strip-24fps');
  assert(!fallbackActorNode.sprite.classList.contains('sprite-strip-24fps-alt'), 'Error listener must strip sprite-strip-24fps-alt');
  assert(!fallbackActorNode.sprite.classList.contains('strip-24fps'), 'Error listener must strip strip-24fps');

  // NOW: The adversarial check — NEXT TICK OF THE RUNTIME LOOP
  console.log('-> Executing NEXT TICK of updateActorNode while displaying fallback SVG...');
  controller.updateActorNode(fallbackActorNode, errComp, 1.0, 1.0, 0.016);

  console.log(`   Next tick: sprite.src=${fallbackActorNode.sprite.src.slice(0, 40)}...`);
  console.log(`   Next tick: sprite-strip-24fps present? ${fallbackActorNode.sprite.classList.contains('sprite-strip-24fps')}`);
  console.log(`   Next tick: sprite-strip-24fps-alt present? ${fallbackActorNode.sprite.classList.contains('sprite-strip-24fps-alt')}`);

  // VERIFICATION: Does the fallback SVG have sprite-strip-24fps applied on the next tick?
  const hasStripClassOnFallback = fallbackActorNode.sprite.classList.contains('sprite-strip-24fps') ||
                                  fallbackActorNode.sprite.classList.contains('strip-24fps');

  if (hasStripClassOnFallback) {
    console.error('[FAIL] BUG DETECTED: Fallback SVG has sprite-strip-24fps re-added on subsequent tick! It will be sliced into 24 pieces by CSS object-fit: cover and steps(24)!');
  } else {
    console.log('[PASS]: Fallback SVG does NOT have sprite-strip-24fps re-added on subsequent tick.');
  }

  assert(
    !hasStripClassOnFallback,
    'VULNERABILITY: Fallback SVG avatar has 24fps strip class re-added on tick after 404! Sliced into 24 pieces.'
  );

  console.log('\n=== ALL ADVERSARIAL STRESS TESTS COMPLETED ===');
}

runAdversarialM2Suite().then(() => {
  console.log('SUCCESS: All M2 empirical challenge tests passed!');
  process.exit(0);
}).catch((err) => {
  console.error('\nFAILURE IN ADVERSARIAL M2 SUITE:');
  console.error(err.stack || err.message);
  process.exit(1);
});
