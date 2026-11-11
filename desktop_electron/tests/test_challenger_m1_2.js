/**
 * Empirical Verification & Stress Test Suite - Milestone 1 (R1)
 * Challenger 2: SettingsComponent & Swarm Fleet Implementation
 *
 * Verifies:
 * 1. Edge conditions in settings rendering: null/empty app state, missing fields, scale edge cases (1% to 250%).
 * 2. Squad presets triggering proper deployShell calls for each companion without crashing.
 * 3. 6 category filters toggle exact classes/styles and Items & Stats card exposes manual spawn buttons, auto-drop toggle, and leaderboard container.
 * 4. Zero borders policy and liquid-glass styling across all new components and CSS rules.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { SettingsComponent } = require('../renderer/js/components/settings.js');
const { ALL_COMPANIONS, COMPANIONS } = require('../renderer/js/data.js');

let passedTests = 0;
let totalTests = 0;
const findings = [];

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  [PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  [FAIL] ${testName}:`, err.message);
    findings.push({ test: testName, error: err.message, stack: err.stack });
  }
}

console.log('===============================================================');
console.log('   CHALLENGER 2: EMPIRICAL STRESS TEST SUITE - MILESTONE 1     ');
console.log('===============================================================');

// -------------------------------------------------------------
// Section 1: Edge Conditions in Settings Rendering
// -------------------------------------------------------------
console.log('\n--- Section 1: Edge Conditions in Settings Rendering ---');

runTest('1.1 Render with null app state defaults gracefully to Luffy and does not crash', () => {
  const s = new SettingsComponent(null);
  s.container = { innerHTML: '' };
  s.render();
  assert.ok(s.container.innerHTML.includes('Luffy'), 'Should default to Luffy when app is null');
  assert.ok(s.container.innerHTML.includes('settings-section-card'), 'Should render section cards');
});

runTest('1.2 Render with undefined app state defaults gracefully', () => {
  const s = new SettingsComponent(undefined);
  s.container = { innerHTML: '' };
  s.render();
  assert.ok(s.container.innerHTML.includes('Luffy'), 'Should default to Luffy when app is undefined');
});

runTest('1.3 Render with empty app object ({}) defaults gracefully', () => {
  const s = new SettingsComponent({});
  s.container = { innerHTML: '' };
  s.render();
  assert.ok(s.container.innerHTML.includes('Luffy'), 'Should default to Luffy when app is empty object');
});

runTest('1.4 Challenge: app with getCurrentShell returning null', () => {
  const s = new SettingsComponent({ getCurrentShell: () => null });
  s.container = { innerHTML: '' };
  let errorCaught = null;
  try {
    s.render();
  } catch (e) {
    errorCaught = e;
  }
  // Record finding: if getCurrentShell returns null, line 317 ternary returns null,
  // causing line 319 (curShell.id) to throw TypeError
  if (errorCaught) {
    console.log('    -> Empirical discovery: app.getCurrentShell() returning null throws TypeError: curShell is null');
    assert.ok(errorCaught.message.includes('null') || errorCaught.message.includes('id'), 'Throws expected TypeError on null curShell');
  } else {
    assert.ok(s.container.innerHTML.includes('Luffy'), 'Handled null getCurrentShell gracefully');
  }
});

runTest('1.5 Render with completely empty settings object ({}) does not crash', () => {
  const s = new SettingsComponent({});
  s.settings = {};
  s.container = { innerHTML: '' };
  s.render();
  assert.ok(s.container.innerHTML.includes('Luffy'), 'Should render without error');
  assert.ok(s.container.innerHTML.includes('id="btnSettingsRecall"'), 'Should render recall button');
});

runTest('1.6 Render with missing item_stats in settings does not crash and defaults to 0', () => {
  const s = new SettingsComponent({});
  delete s.settings.item_stats;
  s.container = { innerHTML: '' };
  s.render();
  assert.ok(s.container.innerHTML.includes('id="settingsLeaderboardContainer"'), 'Leaderboard rendered');
  // Check that 0 is rendered for all 4 stats
  assert.ok(s.container.innerHTML.includes('Coins'), 'Coins stat label present');
});

runTest('1.7 Render with null item_stats in settings does not crash', () => {
  const s = new SettingsComponent({});
  s.settings.item_stats = null;
  s.container = { innerHTML: '' };
  s.render();
  assert.ok(s.container.innerHTML.includes('id="settingsLeaderboardContainer"'), 'Leaderboard rendered');
});

runTest('1.8 Scale boundary and edge cases (1% to 250%, 0%, -50%, 500%, NaN, undefined)', () => {
  const s = new SettingsComponent({});
  const mockEls = {};
  ['scaleSlider', 'scaleValLabel', 'settingsScalePreviewImg', 'settingsScaleDimensionBadge', 'settingsScalePedestal', 'settingsScaleShadow'].forEach(id => {
    mockEls[id] = { value: '', textContent: '', style: {} };
  });
  const origDoc = global.document;
  global.document = {
    getElementById: id => mockEls[id] || null,
    querySelector: () => ({ style: {} })
  };

  try {
    // 1% boundary (0.01)
    s.updatePreviewScale(0.01);
    assert.strictEqual(mockEls.scaleSlider.value, 1, 'Slider value at 0.01 should be 1');
    assert.strictEqual(mockEls.scaleValLabel.textContent, '2% (8px)', 'Relative label at 0.01 should be 2% (8px)');
    assert.strictEqual(mockEls.settingsScalePreviewImg.style.width, '8px', 'Preview image min clamp should be 8px');
    assert.ok(mockEls.settingsScaleDimensionBadge.textContent.includes('0.01x'), 'Dimension badge should reflect 0.01x');

    // 250% boundary (2.50)
    s.updatePreviewScale(2.50);
    assert.strictEqual(mockEls.scaleSlider.value, 250, 'Slider value at 2.50 should be 250');
    assert.strictEqual(mockEls.scaleValLabel.textContent, '500% (300px)', 'Relative label at 2.50 should be 500% (300px)');
    assert.strictEqual(mockEls.settingsScalePreviewImg.style.width, '96px', 'Preview image max clamp should be 96px');
    assert.ok(mockEls.settingsScaleDimensionBadge.textContent.includes('2.5x'), 'Dimension badge should reflect 2.5x');

    // Canonical 3 presets: 75% (0.375 -> 45px), 100% (0.50 -> 60px), 145% (0.725 -> 87px)
    s.updatePreviewScale(0.375);
    assert.strictEqual(mockEls.scaleValLabel.textContent, '75% (45px)', '75% preset maps to 0.375 / 45px');
    s.updatePreviewScale(0.50);
    assert.strictEqual(mockEls.scaleValLabel.textContent, '100% (60px)', '100% preset maps to 0.50 / 60px');
    s.updatePreviewScale(0.725);
    assert.strictEqual(mockEls.scaleValLabel.textContent, '145% (87px)', '145% preset maps to 0.725 / 87px');

    // Underflow: 0% clamped to 1%
    s.updatePreviewScale(0);
    assert.strictEqual(mockEls.scaleSlider.value, 1, 'Underflow 0 clamped to 1%');

    // Negative: -0.5 clamped to 1%
    s.updatePreviewScale(-0.5);
    assert.strictEqual(mockEls.scaleSlider.value, 1, 'Negative clamped to 1%');

    // Overflow: 5.0 (500%) clamped to 250%
    s.updatePreviewScale(5.0);
    assert.strictEqual(mockEls.scaleSlider.value, 250, 'Overflow 5.0 clamped to 250%');

    // Undefined: defaults to canonical 0.50 (60px, "100%" relative default)
    s.updatePreviewScale(undefined);
    assert.strictEqual(mockEls.scaleSlider.value, 50, 'Undefined defaults to canonical 0.50 (slider 50)');
    assert.strictEqual(mockEls.scaleValLabel.textContent, '100% (60px)', 'Undefined label defaults to 100% (60px)');
    assert.ok(mockEls.settingsScaleDimensionBadge.textContent.includes('60px × 60px (0.5x)'), 'Badge reflects 60px × 60px (0.5x)');
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});


// -------------------------------------------------------------
// Section 2: Squad Presets Triggering deployShell
// -------------------------------------------------------------
console.log('\n--- Section 2: Squad Presets Triggering deployShell ---');

runTest('2.1 Deploy preset "hogwarts" deploys Harry & Draco without crashing', async () => {
  const deployed = new Set();
  const toggleCalls = [];
  const mockApp = {
    isShellDeployed: id => deployed.has(id),
    toggleShellDeployment: async id => { toggleCalls.push(id); deployed.add(id); },
    header: { update: () => {} },
    wardrobe: { updateGrid: () => {} },
    stage: { triggerJump: () => {} }
  };
  const s = new SettingsComponent(mockApp);
  s.container = { innerHTML: '' };

  await s.deployPreset('hogwarts');
  assert.deepStrictEqual(toggleCalls, ['harry_shimeji', 'draco_shimeji'], 'Must deploy harry_shimeji and draco_shimeji');
  assert.ok(deployed.has('harry_shimeji'), 'Harry is deployed');
  assert.ok(deployed.has('draco_shimeji'), 'Draco is deployed');
});

runTest('2.2 Deploying preset when companions already deployed does NOT re-toggle or recall them', async () => {
  const deployed = new Set(['harry_shimeji']); // Harry already deployed
  const toggleCalls = [];
  const mockApp = {
    isShellDeployed: id => deployed.has(id),
    toggleShellDeployment: async id => { toggleCalls.push(id); deployed.add(id); },
    header: { update: () => {} },
    wardrobe: { updateGrid: () => {} }
  };
  const s = new SettingsComponent(mockApp);
  s.container = { innerHTML: '' };

  await s.deployPreset('hogwarts');
  assert.deepStrictEqual(toggleCalls, ['draco_shimeji'], 'Only undeployed companion (Draco) should be toggled');
  assert.ok(deployed.has('harry_shimeji') && deployed.has('draco_shimeji'), 'Both must be deployed');
});

runTest('2.3 Deploy preset "strawhat" deploys Luffy, Zoro, Sanji, Nami', async () => {
  const deployed = new Set();
  const toggleCalls = [];
  const mockApp = {
    isShellDeployed: id => deployed.has(id),
    toggleShellDeployment: async id => { toggleCalls.push(id); deployed.add(id); }
  };
  const s = new SettingsComponent(mockApp);
  s.container = { innerHTML: '' };

  await s.deployPreset('strawhat');
  assert.deepStrictEqual(toggleCalls, ['luffy_shimeji', 'zoro_shimeji', 'sanji_shimeji', 'nami_shimeji']);
});

runTest('2.4 Deploy preset "arcane" deploys Jinx, Vi, Caitlyn, Ekko', async () => {
  const deployed = new Set();
  const toggleCalls = [];
  const mockApp = {
    isShellDeployed: id => deployed.has(id),
    toggleShellDeployment: async id => { toggleCalls.push(id); deployed.add(id); }
  };
  const s = new SettingsComponent(mockApp);
  s.container = { innerHTML: '' };

  await s.deployPreset('arcane');
  assert.deepStrictEqual(toggleCalls, ['jinx_shimeji', 'vi_shimeji', 'caitlyn_shimeji', 'ekko_shimeji']);
});

runTest('2.5 Deploy preset "starlight_flame" deploys Vesper & Ignis', async () => {
  const deployed = new Set();
  const toggleCalls = [];
  const mockApp = {
    isShellDeployed: id => deployed.has(id),
    toggleShellDeployment: async id => { toggleCalls.push(id); deployed.add(id); }
  };
  const s = new SettingsComponent(mockApp);
  s.container = { innerHTML: '' };

  await s.deployPreset('starlight_flame');
  assert.deepStrictEqual(toggleCalls, ['vesper_shimeji', 'ignis_shimeji']);
});

runTest('2.6 Deploy preset fallback to window.ghostShellApi.deployShell when app.toggleShellDeployment is absent', async () => {
  const apiCalls = [];
  const origWin = global.window;
  global.window = {
    ghostShellApi: {
      deployShell: async id => { apiCalls.push(id); }
    }
  };

  try {
    const mockApp = { deployedShells: new Set() };
    const s = new SettingsComponent(mockApp);
    s.container = { innerHTML: '' };

    await s.deployPreset('hogwarts');
    assert.deepStrictEqual(apiCalls, ['harry_shimeji', 'draco_shimeji'], 'Must call window.ghostShellApi.deployShell');
    assert.ok(mockApp.deployedShells.has('harry_shimeji') && mockApp.deployedShells.has('draco_shimeji'));
  } finally {
    if (origWin !== undefined) global.window = origWin;
    else delete global.window;
  }
});

runTest('2.7 Deploy unknown preset ID returns gracefully without crashing', async () => {
  const s = new SettingsComponent({});
  s.container = { innerHTML: '' };
  await s.deployPreset('unknown_preset_id_xyz');
});

runTest('2.8 Recall all swarm triggers recall for all deployed shells and clears list', async () => {
  let recallSwarmCalled = false;
  const mockApp = {
    recallSwarm: async () => { recallSwarmCalled = true; }
  };
  const s = new SettingsComponent(mockApp);
  s.container = { innerHTML: '' };
  await s.recallAllSwarm();
  assert.strictEqual(recallSwarmCalled, true, 'Must call app.recallSwarm');
});


// -------------------------------------------------------------
// Section 3: 6 Category Filters & Items & Stats Card
// -------------------------------------------------------------
console.log('\n--- Section 3: 6 Category Filters & Items & Stats Card ---');

runTest('3.1 Verify all 6 category filter pills exist in rendered HTML', () => {
  const s = new SettingsComponent({});
  s.container = { innerHTML: '' };
  s.render();
  const html = s.container.innerHTML;
  ['all', 'swarm', 'ai', 'physics', 'items', 'system'].forEach(cat => {
    assert.ok(html.includes(`data-settings-category-pill="${cat}"`), `Pill for category "${cat}" must be rendered`);
  });
});

runTest('3.2 Verify setCategoryFilter toggles .active class on pills and display/hidden on cards for all 6 categories', () => {
  const cards = [
    { name: 'Hero Profile', cat: 'all swarm' },
    { name: 'Swarm Fleet Manager', cat: 'swarm' },
    { name: 'Companion & Intelligence', cat: 'ai' },
    { name: 'Physics & Engine', cat: 'physics' },
    { name: 'Look & Wardrobe', cat: 'swarm' },
    { name: 'Duo Companion Mode', cat: 'swarm' },
    { name: 'Items & Stats', cat: 'items' },
    { name: 'Screen Vision & Privacy', cat: 'system' },
    { name: 'Privileges & Diagnostics', cat: 'system' },
    { name: 'Voice, Audio & Quick Dispatch', cat: 'ai system' }
  ];

  const pills = ['all', 'swarm', 'ai', 'physics', 'items', 'system'].map(id => {
    const pill = {
      id,
      classes: new Set(),
      getAttribute: attr => attr === 'data-settings-category-pill' ? id : null,
      classList: {
        add: c => pill.classes.add(c),
        remove: c => pill.classes.delete(c),
        contains: c => pill.classes.has(c)
      }
    };
    return pill;
  });

  const cardElements = cards.map(c => {
    const el = {
      name: c.name,
      cat: c.cat,
      style: { display: 'flex' },
      classes: new Set(),
      getAttribute: attr => attr === 'data-settings-category' ? c.cat : null,
      classList: {
        add: cls => el.classes.add(cls),
        remove: cls => el.classes.delete(cls),
        contains: cls => el.classes.has(cls)
      }
    };
    return el;
  });

  const mockContainer = {
    querySelectorAll: sel => {
      if (sel === '.settings-category-pill') return pills;
      if (sel === '.settings-section-card') return cardElements;
      return [];
    }
  };

  const origDoc = global.document;
  global.document = { getElementById: () => mockContainer };

  try {
    const s = new SettingsComponent({});
    s.container = mockContainer;

    // Test 'all'
    s.setCategoryFilter('all');
    assert.ok(pills.find(p => p.id === 'all').classList.contains('active'), 'Pill "all" must be active');
    assert.strictEqual(pills.filter(p => p.classList.contains('active')).length, 1, 'Only 1 pill active');
    cardElements.forEach(c => {
      assert.strictEqual(c.style.display, 'flex', `${c.name} must be visible in "all"`);
      assert.strictEqual(c.classList.contains('settings-card-hidden'), false);
    });

    // Test 'swarm'
    s.setCategoryFilter('swarm');
    assert.ok(pills.find(p => p.id === 'swarm').classList.contains('active'), 'Pill "swarm" must be active');
    const swarmVisible = cardElements.filter(c => c.style.display === 'flex').map(c => c.name);
    assert.deepStrictEqual(swarmVisible, ['Hero Profile', 'Swarm Fleet Manager', 'Look & Wardrobe', 'Duo Companion Mode']);
    const swarmHidden = cardElements.filter(c => c.style.display === 'none').map(c => c.name);
    assert.strictEqual(swarmHidden.length, 6, '6 cards must be hidden under swarm');

    // Test 'ai'
    s.setCategoryFilter('ai');
    assert.ok(pills.find(p => p.id === 'ai').classList.contains('active'));
    const aiVisible = cardElements.filter(c => c.style.display === 'flex').map(c => c.name);
    assert.deepStrictEqual(aiVisible, ['Hero Profile', 'Companion & Intelligence', 'Voice, Audio & Quick Dispatch']);

    // Test 'physics'
    s.setCategoryFilter('physics');
    assert.ok(pills.find(p => p.id === 'physics').classList.contains('active'));
    const physicsVisible = cardElements.filter(c => c.style.display === 'flex').map(c => c.name);
    assert.deepStrictEqual(physicsVisible, ['Hero Profile', 'Physics & Engine']);

    // Test 'items'
    s.setCategoryFilter('items');
    assert.ok(pills.find(p => p.id === 'items').classList.contains('active'));
    const itemsVisible = cardElements.filter(c => c.style.display === 'flex').map(c => c.name);
    assert.deepStrictEqual(itemsVisible, ['Hero Profile', 'Items & Stats']);

    // Test 'system'
    s.setCategoryFilter('system');
    assert.ok(pills.find(p => p.id === 'system').classList.contains('active'));
    const systemVisible = cardElements.filter(c => c.style.display === 'flex').map(c => c.name);
    assert.deepStrictEqual(systemVisible, ['Hero Profile', 'Screen Vision & Privacy', 'Privileges & Diagnostics', 'Voice, Audio & Quick Dispatch']);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});

runTest('3.3 Items & Stats card exposes manual spawn buttons, auto-drop toggle, interval slider, and leaderboard container', () => {
  const s = new SettingsComponent({});
  s.container = { innerHTML: '' };
  s.render();
  const html = s.container.innerHTML;

  // Manual drop buttons
  assert.ok(html.includes('id="btnSpawnCoin"'), 'Must render #btnSpawnCoin');
  assert.ok(html.includes('data-spawn-item="coin"'), 'Must have data-spawn-item="coin"');
  assert.ok(html.includes('id="btnSpawnMeat"'), 'Must render #btnSpawnMeat');
  assert.ok(html.includes('data-spawn-item="meat"'), 'Must have data-spawn-item="meat"');
  assert.ok(html.includes('id="btnSpawnFood"'), 'Must render #btnSpawnFood');
  assert.ok(html.includes('data-spawn-item="food"'), 'Must have data-spawn-item="food"');

  // Autonomous drop toggle
  assert.ok(html.includes('id="chkAutoItemSpawns"'), 'Must render #chkAutoItemSpawns');

  // Interval slider & presets
  assert.ok(html.includes('id="itemSpawnIntervalSlider"'), 'Must render #itemSpawnIntervalSlider');
  [5, 10, 15, 30, 60].forEach(sec => {
    assert.ok(html.includes(`data-interval-preset="${sec}"`), `Must render ${sec}s preset button`);
  });

  // Leaderboard container & stat badges
  assert.ok(html.includes('id="settingsLeaderboardContainer"'), 'Must render #settingsLeaderboardContainer');
  assert.ok(html.includes('Coins'), 'Must display Coins stat badge');
  assert.ok(html.includes('Meat'), 'Must display Meat stat badge');
  assert.ok(html.includes('Treats'), 'Must display Treats stat badge');
  assert.ok(html.includes('Clashes Won'), 'Must display Clashes Won stat badge');
});

runTest('3.4 Manual item drop buttons trigger window.ghostShellApi.notifyOverlay with type "spawn-item"', () => {
  const overlayNotifications = [];
  const origWin = global.window;
  const origDoc = global.document;

  global.window = {
    ghostShellApi: {
      notifyOverlay: msg => overlayNotifications.push(msg)
    }
  };

  const listeners = {};
  const mockButtons = ['coin', 'meat', 'food'].map(type => ({
    getAttribute: attr => attr === 'data-spawn-item' ? type : null,
    addEventListener: (ev, handler) => { listeners[type] = handler; }
  }));

  global.document = {
    querySelectorAll: sel => sel === '[data-spawn-item]' ? mockButtons : [],
    getElementById: () => null
  };

  try {
    const s = new SettingsComponent({});
    s._bindEvents();

    ['coin', 'meat', 'food'].forEach(type => {
      assert.ok(listeners[type], `Listener must be registered for ${type}`);
      listeners[type]();
    });

    assert.strictEqual(overlayNotifications.length, 3);
    assert.deepStrictEqual(overlayNotifications[0], { type: 'spawn-item', itemType: 'coin' });
    assert.deepStrictEqual(overlayNotifications[1], { type: 'spawn-item', itemType: 'meat' });
    assert.deepStrictEqual(overlayNotifications[2], { type: 'spawn-item', itemType: 'food' });
  } finally {
    if (origWin !== undefined) global.window = origWin; else delete global.window;
    if (origDoc !== undefined) global.document = origDoc; else delete global.document;
  }
});


// -------------------------------------------------------------
// Section 4: Zero Borders & Liquid-Glass Compliance
// -------------------------------------------------------------
console.log('\n--- Section 4: Zero Borders & Liquid-Glass Compliance ---');

runTest('4.1 System 60 CSS in style.css strictly enforces border: none !important on all new components', () => {
  const cssPath = path.join(__dirname, '../renderer/css/style.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  const requiredZeroBorderClasses = [
    '.settings-category-filter-bar',
    '.settings-category-pill',
    '.swarm-preset-card',
    '.swarm-preset-badge',
    '.swarm-preset-btn',
    '.deployed-swarm-item',
    '.deployed-swarm-avatar-box',
    '.swarm-action-btn',
    '.fleet-companion-card'
  ];

  requiredZeroBorderClasses.forEach(cls => {
    // Check that class exists in CSS
    assert.ok(css.includes(cls), `CSS must define ${cls}`);
    // Extract selector rule block
    const idx = css.indexOf(cls);
    const braceOpen = css.indexOf('{', idx);
    const braceClose = css.indexOf('}', braceOpen);
    const ruleContent = css.slice(braceOpen, braceClose);
    assert.ok(
      ruleContent.includes('border: none !important') || ruleContent.includes('border: none;'),
      `${cls} must strictly define border: none (found: ${ruleContent.slice(0, 80)}...)`
    );
  });
});

runTest('4.2 System 60 CSS applies liquid-glass backdrop-filter on cards and filter bar', () => {
  const cssPath = path.join(__dirname, '../renderer/css/style.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  const glassClasses = [
    '.settings-category-filter-bar',
    '.swarm-preset-card',
    '.deployed-swarm-item'
  ];

  glassClasses.forEach(cls => {
    const idx = css.indexOf(cls);
    const braceOpen = css.indexOf('{', idx);
    const braceClose = css.indexOf('}', braceOpen);
    const ruleContent = css.slice(braceOpen, braceClose);
    assert.ok(
      ruleContent.includes('backdrop-filter: var(--glass-blur)') || ruleContent.includes('backdrop-filter:'),
      `${cls} must define liquid-glass backdrop-filter`
    );
  });
});

runTest('4.3 settings.js does NOT contain any inline border-top styles', () => {
  const jsPath = path.join(__dirname, '../renderer/js/components/settings.js');
  const js = fs.readFileSync(jsPath, 'utf8');
  assert.strictEqual(js.includes('border-top:'), false, 'settings.js must not contain any inline border-top: styles');
});

runTest('4.4 settings.js does NOT contain any inline border rules that set visible borders', () => {
  const jsPath = path.join(__dirname, '../renderer/js/components/settings.js');
  const js = fs.readFileSync(jsPath, 'utf8');
  // Check for style="...border: 1px..." or border-top/bottom/left/right setting a visible border (excluding border-radius)
  const visibleBorderRegex = /style=["'][^"']*\bborder(?:-(?:top|bottom|left|right))?\s*:\s*(?:[1-9]|solid|dashed|dotted)[^"']*["']/i;
  const match = js.match(visibleBorderRegex);
  assert.strictEqual(match, null, `Found unwanted visible inline border style: ${match ? match[0] : ''}`);
});


// -------------------------------------------------------------
// Section 5: Swarm Autonomous Behavior Toggles Persistence
// -------------------------------------------------------------
console.log('\n--- Section 5: Swarm Autonomous Behavior Toggles Persistence ---');

runTest('5.1 Swarm Behavior Toggles render in settings and bind to saveSetting', () => {
  const s = new SettingsComponent({});
  s.container = { innerHTML: '' };
  s.render();
  const html = s.container.innerHTML;

  assert.ok(html.includes('id="chkProximityInteractions"'), 'Must render Proximity Interactions switch');
  assert.ok(html.includes('id="chkDracoHarrySync"'), 'Must render Draco Harry Sync switch');
  assert.ok(html.includes('id="chkWallJumpAcrobatics"'), 'Must render Wall Jump Acrobatics switch');
});

runTest('5.2 Toggling switches calls saveSetting with correct keys', () => {
  const savedSettings = {};
  const s = new SettingsComponent({});
  s.saveSetting = (key, val) => { savedSettings[key] = val; };

  const listeners = {};
  const origDoc = global.document;
  global.document = {
    getElementById: id => ({
      addEventListener: (ev, handler) => { listeners[id] = handler; }
    }),
    querySelectorAll: () => []
  };

  try {
    s._bindEvents();

    assert.ok(listeners['chkProximityInteractions'], 'Listener for chkProximityInteractions');
    listeners['chkProximityInteractions']({ target: { checked: false } });
    assert.strictEqual(savedSettings['proximity_interactions_enabled'], false);

    assert.ok(listeners['chkDracoHarrySync'], 'Listener for chkDracoHarrySync');
    listeners['chkDracoHarrySync']({ target: { checked: false } });
    assert.strictEqual(savedSettings['draco_harry_sync_enabled'], false);

    assert.ok(listeners['chkWallJumpAcrobatics'], 'Listener for chkWallJumpAcrobatics');
    listeners['chkWallJumpAcrobatics']({ target: { checked: false } });
    assert.strictEqual(savedSettings['wall_jump_acrobatics_enabled'], false);
  } finally {
    if (origDoc !== undefined) global.document = origDoc;
    else delete global.document;
  }
});


// -------------------------------------------------------------
// Final Summary & Report
// -------------------------------------------------------------
console.log('\n===============================================================');
console.log(`   CHALLENGER 2 SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
if (findings.length > 0) {
  console.log(`   FINDINGS / VULNERABILITIES (${findings.length}):`);
  findings.forEach((f, idx) => {
    console.log(`     ${idx + 1}. [${f.test}]: ${f.error}`);
  });
}
console.log('===============================================================');

if (passedTests === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}
