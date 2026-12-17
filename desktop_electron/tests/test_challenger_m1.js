/**
 * Empirical Challenger Verification Harness for Milestone 1 (R1)
 * Adversarially tests SettingsComponent and Swarm Fleet implementation:
 * 1. Category Filter Pills switching & legacy DOM element queryability
 * 2. Swarm Squad Presets (valid IDs, deploy logic, idempotency, recall)
 * 3. Live Deployed Badges & Quick Action Event Handlers (Focus, Action, Recall)
 * 4. Swarm Behavior Toggles persistence
 * 5. Zero-Border Enforcement across CSS and inline HTML
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Load Data & SettingsComponent
const { ALL_COMPANIONS, findCompanion } = require('../renderer/js/data.js');
const { SettingsComponent } = require('../renderer/js/components/settings.js');

let totalChecks = 0;
let passedChecks = 0;

async function check(name, fn) {
  totalChecks++;
  try {
    await fn();
    passedChecks++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

// Lightweight, instantaneous mock element & document
class FastMockElement {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.attributes = Object.assign({}, attrs);
    this.id = attrs.id || '';
    this.className = attrs.class || '';
    this.style = {};
    this.eventListeners = {};
    this.checked = false;
    this.value = '';
  }

  getAttribute(name) {
    return this.attributes[name] !== undefined ? this.attributes[name] : null;
  }

  setAttribute(name, val) {
    this.attributes[name] = String(val);
    if (name === 'id') this.id = String(val);
    if (name === 'class') this.className = String(val);
  }

  get classList() {
    const self = this;
    return {
      contains: (cls) => (self.className || '').split(/\s+/).includes(cls),
      add: (cls) => {
        const set = new Set((self.className || '').split(/\s+/).filter(Boolean));
        set.add(cls);
        self.className = Array.from(set).join(' ');
      },
      remove: (cls) => {
        const set = new Set((self.className || '').split(/\s+/).filter(Boolean));
        set.delete(cls);
        self.className = Array.from(set).join(' ');
      },
      toggle: (cls, force) => {
        if (force === undefined) {
          if (self.classList.contains(cls)) self.classList.remove(cls);
          else self.classList.add(cls);
        } else if (force) {
          self.classList.add(cls);
        } else {
          self.classList.remove(cls);
        }
      }
    };
  }

  addEventListener(event, handler) {
    if (!this.eventListeners[event]) this.eventListeners[event] = [];
    this.eventListeners[event].push(handler);
  }

  dispatchEvent(event) {
    const type = event.type || event;
    const handlers = this.eventListeners[type] || [];
    for (const h of handlers) {
      h(event);
    }
  }
}

class FastMockContainer extends FastMockElement {
  constructor() {
    super('div', { id: 'settingsContainer' });
    this._rawHtml = '';
    this._cachedCards = [];
    this._cachedPills = [];
  }

  set innerHTML(html) {
    this._rawHtml = html;
    this._extractCardsAndPills();
  }

  get innerHTML() {
    return this._rawHtml;
  }

  _extractCardsAndPills() {
    this._cachedCards = [];
    this._cachedPills = [];

    // Extract .settings-section-card
    const cardRegex = /<div class="settings-section-card"[^>]*data-settings-category="([^"]*)"/g;
    let cm;
    while ((cm = cardRegex.exec(this._rawHtml)) !== null) {
      const card = new FastMockElement('div', {
        class: 'settings-section-card',
        'data-settings-category': cm[1]
      });
      this._cachedCards.push(card);
    }

    // Extract .settings-category-pill
    const pillRegex = /<button class="settings-category-pill([^"]*)"[^>]*data-settings-category-pill="([^"]*)"/g;
    let pm;
    while ((pm = pillRegex.exec(this._rawHtml)) !== null) {
      const pill = new FastMockElement('button', {
        class: `settings-category-pill${pm[1]}`,
        'data-settings-category-pill': pm[2]
      });
      this._cachedPills.push(pill);
    }
  }

  querySelectorAll(sel) {
    if (sel === '.settings-category-pill' || sel === '[data-settings-category-pill]') {
      return this._cachedPills;
    }
    if (sel === '.settings-section-card') {
      return this._cachedCards;
    }
    return global.document.querySelectorAll(sel);
  }
}

const container = new FastMockContainer();
const elementRegistry = new Map();

function getOrCreateElement(id, tag = 'div', attrs = {}) {
  if (elementRegistry.has(id)) return elementRegistry.get(id);
  const el = new FastMockElement(tag, Object.assign({ id }, attrs));
  elementRegistry.set(id, el);
  return el;
}

global.document = {
  getElementById: (id) => {
    if (id === 'settingsContainer') return container;
    if (container.innerHTML.includes(`id="${id}"`)) {
      return getOrCreateElement(id);
    }
    return null;
  },
  querySelector: (sel) => {
    const list = global.document.querySelectorAll(sel);
    return list[0] || null;
  },
  querySelectorAll: (sel) => {
    if (sel === '[data-settings-category-pill]' || sel === '.settings-category-pill') {
      return container._cachedPills;
    }
    if (sel === '.settings-section-card') {
      return container._cachedCards;
    }

    const results = [];
    const html = container.innerHTML;

    // Handle attribute selector e.g. [data-squad-preset], [data-squad-preset="arcane"]
    const attrMatch = sel.match(/^\[([a-zA-Z0-9\-]+)(?:="([^"]*)")?\]$/);
    if (attrMatch) {
      const attr = attrMatch[1];
      const val = attrMatch[2];
      const regex = new RegExp(`(<[a-zA-Z0-9\\-]+[^>]*\\b${attr}(?:="([^"]*)")?[^>]*>)`, 'g');
      let m;
      while ((m = regex.exec(html)) !== null) {
        const fullTag = m[1];
        const attrVal = m[2] !== undefined ? m[2] : '';
        if (val === undefined || attrVal === val) {
          const key = `${attr}=${attrVal}`;
          let el = elementRegistry.get(key);
          if (!el) {
            el = new FastMockElement('button', { [attr]: attrVal });
            elementRegistry.set(key, el);
          }
          results.push(el);
        }
      }
      return results;
    }

    // Handle class selector e.g. .palette-pill
    if (sel.startsWith('.')) {
      const cls = sel.slice(1);
      const regex = new RegExp(`(<[a-zA-Z0-9\\-]+[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>)`, 'g');
      let m;
      let idx = 0;
      while ((m = regex.exec(html)) !== null) {
        const key = `class-${cls}-${idx++}`;
        let el = elementRegistry.get(key);
        if (!el) {
          el = new FastMockElement('div', { class: cls });
          elementRegistry.set(key, el);
        }
        results.push(el);
      }
      return results;
    }

    return results;
  }
};

global.window = {
  document: global.document,
  ghostShellApi: {
    notifications: [],
    actions: [],
    saved: [],
    deployed: [],
    recalled: [],
    notifyOverlay(payload) { this.notifications.push(payload); },
    triggerAction(shellId, act) { this.actions.push({ shellId, act }); },
    saveSettings(update) { this.saved.push(update); },
    deployShell(shellId) { this.deployed.push(shellId); return Promise.resolve(); },
    recallShell(shellId) { this.recalled.push(shellId); return Promise.resolve(); },
    getDeployedShells() { return Promise.resolve(this.deployed); },
    focusDashboard() { this.dashboardFocused = true; }
  }
};

async function runAllEmpiricalChecks() {
  console.log('=== STARTING EMPIRICAL CHALLENGER VERIFICATION FOR MILESTONE 1 (R1) ===\n');

  // --------------------------------------------------------------------------
  // TEST SECTION 1: Swarm Squad Presets Integrity & ALL_COMPANIONS References
  // --------------------------------------------------------------------------
  console.log('--- 1. Swarm Squad Presets & ALL_COMPANIONS Validation ---');

  await check('Verify ALL_COMPANIONS is loaded and contains at least 30 registered shells', () => {
    assert.ok(Array.isArray(ALL_COMPANIONS), 'ALL_COMPANIONS must be an array');
    assert.ok(ALL_COMPANIONS.length >= 30, `Expected >= 30 companions, got ${ALL_COMPANIONS.length}`);
  });

  const EXPECTED_PRESETS = [
    { id: 'hogwarts', shells: ['harry_shimeji', 'draco_shimeji'] },
    { id: 'strawhat', shells: ['luffy_shimeji', 'zoro_shimeji', 'sanji_shimeji', 'nami_shimeji'] },
    { id: 'arcane', shells: ['jinx_shimeji', 'vi_shimeji', 'caitlyn_shimeji', 'ekko_shimeji'] },
    { id: 'starlight_flame', shells: ['antigravity_witch_24fps_shimeji', 'ignis_shimeji'] }
  ];

  await check('Verify every shell in all presets exists in ALL_COMPANIONS with name and special_action_name', () => {
    for (const preset of EXPECTED_PRESETS) {
      for (const shellId of preset.shells) {
        const companion = ALL_COMPANIONS.find(c => c.id === shellId);
        assert.ok(companion, `Shell ID ${shellId} from preset ${preset.id} must exist in ALL_COMPANIONS`);
        assert.ok(companion.name, `Companion ${shellId} must have a name`);
        assert.ok(companion.special_action_name, `Companion ${shellId} must have a special_action_name`);
      }
    }
  });

  // --------------------------------------------------------------------------
  // TEST SECTION 2: Category Filter Pills & Legacy DOM Selector Queryability
  // --------------------------------------------------------------------------
  console.log('\n--- 2. Category Filter Pills & Legacy DOM Element Preservation ---');

  const mockApp = {
    currentShellId: 'luffy_shimeji',
    currentTheme: 'GOOGLE_LIGHT',
    scale: 0.58,
    deployedShells: new Set(['luffy_shimeji']),
    getCurrentShell: () => ({ id: 'luffy_shimeji', name: 'Straw Hat Luffy', category: 'Pirate' }),
    isShellDeployed: (id) => mockApp.deployedShells.has(id),
    selectShell: (id) => { mockApp.currentShellId = id; },
    toggleShellDeployment: async (id) => {
      if (mockApp.deployedShells.has(id)) mockApp.deployedShells.delete(id);
      else mockApp.deployedShells.add(id);
    },
    header: { update: () => {} },
    wardrobe: { updateGrid: () => {} },
    stage: { currentState: 'idle', update: () => {}, triggerJump: () => {} },
    companions: ALL_COMPANIONS
  };

  const settings = new SettingsComponent(mockApp);
  settings.container = container;
  settings.render();

  await check('Verify SettingsComponent renders the seven category filters', () => {
    const categories = ['all', 'swarm', 'ai', 'physics', 'items', 'system', 'companions'];
    for (const cat of categories) {
      assert.ok(
        container.innerHTML.includes(`data-settings-category-pill="${cat}"`),
        `Category pill for '${cat}' must be present in innerHTML`
      );
    }
    assert.strictEqual(container._cachedPills.length, categories.length, 'One control per category');
  });

  await check('Open on General and reveal all sections when All is selected', () => {
    assert.strictEqual(settings.activeCategory, 'physics');
    assert.strictEqual(container._cachedCards.find(card => card.getAttribute('data-settings-category') === 'ai').style.display, 'none');
    settings.setCategoryFilter('all');
    assert.strictEqual(settings.activeCategory, 'all');
    assert.ok(container._cachedCards.length >= 6, `Expected >= 6 cards, found ${container._cachedCards.length}`);
    for (const card of container._cachedCards) {
      assert.notStrictEqual(card.style.display, 'none');
      assert.strictEqual(card.classList.contains('settings-card-hidden'), false);
    }
  });

  await check('Verify switching to "swarm" category filters cards correctly', () => {
    settings.setCategoryFilter('swarm');
    assert.strictEqual(settings.activeCategory, 'swarm');

    for (const card of container._cachedCards) {
      const cardCat = card.getAttribute('data-settings-category') || '';
      const cats = cardCat.split(' ');
      if (cats.includes('swarm') || cats.includes('all')) {
        assert.strictEqual(card.style.display, 'flex');
        assert.strictEqual(card.classList.contains('settings-card-hidden'), false);
      } else {
        assert.strictEqual(card.style.display, 'none');
        assert.strictEqual(card.classList.contains('settings-card-hidden'), true);
      }
    }
  });

  await check('Verify switching to "physics" category filters correctly', () => {
    settings.setCategoryFilter('physics');
    assert.strictEqual(settings.activeCategory, 'physics');

    const physicsCard = container._cachedCards.find(c =>
      (c.getAttribute('data-settings-category') || '').includes('physics')
    );
    assert.ok(physicsCard, 'Physics card must exist');
    assert.strictEqual(physicsCard.style.display, 'flex');
  });

  await check('Verify switching to "items" category filters correctly', () => {
    settings.setCategoryFilter('items');
    assert.strictEqual(settings.activeCategory, 'items');

    const itemsCard = container._cachedCards.find(c =>
      (c.getAttribute('data-settings-category') || '').includes('items')
    );
    assert.ok(itemsCard, 'Items card must exist');
    assert.strictEqual(itemsCard.style.display, 'flex');
  });

  await check('Verify legacy DOM elements remain queryable and retain IDs in innerHTML regardless of filter', () => {
    settings.setCategoryFilter('system');

    const requiredIds = [
      'btnSettingsRecall',
      'inputCompanionName',
      'inputUserName',
      'inputUserPriorities',
      'btnBubbleStyleBalloon',
      'btnBubbleStyleBadge',
      'scaleSlider',
      'chkLightingEnabled',
      'chkHoverModalEnabled',
      'chkZenSanctuaryMode',
      'fpsSelect',
      'btnRecallAllSwarm',
      'chkProximityInteractions',
      'chkDracoHarrySync',
      'chkWallJumpAcrobatics',
      'btnSpawnCoin',
      'btnSpawnMeat',
      'btnSpawnFood',
      'chkAutoItemSpawns',
      'itemSpawnIntervalSlider',
      'settingsLeaderboardContainer'
    ];

    for (const id of requiredIds) {
      assert.ok(container.innerHTML.includes(`id="${id}"`), `Legacy/Required ID #${id} must exist in innerHTML`);
      const el = global.document.getElementById(id);
      assert.ok(el, `Element #${id} must be queryable via getElementById`);
    }

    const requiredAttrs = [
      'data-cadence-chip="ACTIVE"',
      'data-cadence-chip="BALANCED"',
      'data-cadence-chip="RELAXED"',
      'data-cadence-chip="MUTE"',
      'data-scale-preset="37.5"',
      'data-scale-preset="50"',
      'data-scale-preset="72.5"',
      'data-fps-chip="90"',
      'data-theme-val="GOOGLE_LIGHT"',
      'data-theme-val="GOOGLE_DARK"',
      'data-theme-val="NEON"',
      'data-theme-val="CATPPUCCIN"',
      'data-theme-val="DARK_GLASS"',
      'data-select-shell="luffy_shimeji"',
      'data-select-shell="antigravity_shimeji"'
    ];

    for (const attr of requiredAttrs) {
      assert.ok(container.innerHTML.includes(attr), `Legacy attribute ${attr} must exist in innerHTML`);
    }
  });

  // Reset to all
  settings.setCategoryFilter('all');

  // --------------------------------------------------------------------------
  // TEST SECTION 3: Swarm Squad Presets Deploy Logic & Idempotency
  // --------------------------------------------------------------------------
  console.log('\n--- 3. Swarm Squad Presets Deployment & Idempotency ---');

  await check('Verify deployPreset("hogwarts") deploys Harry and Draco', async () => {
    mockApp.deployedShells.clear();
    await settings.deployPreset('hogwarts');
    assert.ok(mockApp.deployedShells.has('harry_shimeji'), 'harry_shimeji must be deployed');
    assert.ok(mockApp.deployedShells.has('draco_shimeji'), 'draco_shimeji must be deployed');
    assert.strictEqual(mockApp.deployedShells.size, 2);
  });

  await check('Verify deployPreset is idempotent (calling twice does not undeploy or duplicate)', async () => {
    await settings.deployPreset('hogwarts');
    assert.ok(mockApp.deployedShells.has('harry_shimeji'));
    assert.ok(mockApp.deployedShells.has('draco_shimeji'));
    assert.strictEqual(mockApp.deployedShells.size, 2);
  });

  await check('Verify deployPreset("strawhat") deploys all 4 Straw Hats', async () => {
    await settings.deployPreset('strawhat');
    assert.ok(mockApp.deployedShells.has('luffy_shimeji'));
    assert.ok(mockApp.deployedShells.has('zoro_shimeji'));
    assert.ok(mockApp.deployedShells.has('sanji_shimeji'));
    assert.ok(mockApp.deployedShells.has('nami_shimeji'));
    assert.strictEqual(mockApp.deployedShells.size, 6); // 2 hogwarts + 4 strawhat
  });

  await check('Verify recallAllSwarm recalls all active shells', async () => {
    mockApp.recallSwarm = async () => {
      mockApp.deployedShells.clear();
    };
    await settings.recallAllSwarm();
    assert.strictEqual(mockApp.deployedShells.size, 0, 'All shells must be recalled');
  });

  // --------------------------------------------------------------------------
  // TEST SECTION 4: Live Deployed Swarm Badges & Quick Action Event Handlers
  // --------------------------------------------------------------------------
  console.log('\n--- 4. Live Deployed Badges & Quick Action Handlers ---');

  await check('Verify Live Deployed Badges render accurate actions for Harry and Draco', () => {
    mockApp.deployedShells = new Set(['harry_shimeji', 'draco_shimeji']);
    settings.render();

    assert.ok(container.innerHTML.includes('data-swarm-focus="harry_shimeji"'));
    assert.ok(container.innerHTML.includes('data-swarm-action="harry_shimeji"'));
    assert.ok(container.innerHTML.includes('data-swarm-recall="harry_shimeji"'));

    assert.ok(container.innerHTML.includes('data-swarm-focus="draco_shimeji"'));
    assert.ok(container.innerHTML.includes('data-swarm-action="draco_shimeji"'));
    assert.ok(container.innerHTML.includes('data-swarm-recall="draco_shimeji"'));
  });

  await check('Verify clicking Swarm Focus dispatches focus and switches shell', () => {
    global.window.ghostShellApi.notifications = [];
    settings.focusCompanion('draco_shimeji');
    assert.strictEqual(mockApp.currentShellId, 'draco_shimeji');
    const focusMsg = global.window.ghostShellApi.notifications.find(n => n.type === 'focus-companion');
    const switchMsg = global.window.ghostShellApi.notifications.find(n => n.type === 'switch-shell');
    assert.ok(focusMsg, 'Should send focus-companion notification');
    assert.strictEqual(focusMsg.shellId, 'draco_shimeji');
    assert.ok(switchMsg, 'Should send switch-shell notification');
  });

  await check('Verify clicking Swarm Action triggers signature move', () => {
    global.window.ghostShellApi.actions = [];
    settings.triggerCompanionAction('harry_shimeji');
    assert.strictEqual(global.window.ghostShellApi.actions.length, 1);
    assert.strictEqual(global.window.ghostShellApi.actions[0].shellId, 'harry_shimeji');
    assert.strictEqual(global.window.ghostShellApi.actions[0].act, 'expelliarmus');
  });

  await check('Verify clicking Swarm Recall toggles and removes shell from active swarm', async () => {
    assert.ok(mockApp.deployedShells.has('draco_shimeji'));
    await settings.toggleFleetCompanion('draco_shimeji');
    assert.ok(!mockApp.deployedShells.has('draco_shimeji'), 'Draco must be recalled');
  });

  await check('Verify all 12 preset characters trigger their exact signature moves via triggerCompanionAction', () => {
    const expectedActions = {
      harry_shimeji: 'expelliarmus',
      draco_shimeji: 'serpensortia',
      luffy_shimeji: 'meat feast',
      zoro_shimeji: 'santoryu slash',
      sanji_shimeji: 'diable jambe',
      nami_shimeji: 'clima-tact tempo',
      jinx_shimeji: 'super mega death rocket!',
      vi_shimeji: 'atlas shockwave',
      caitlyn_shimeji: 'hextech snipe',
      ekko_shimeji: 'chronobreak strike',
      antigravity_witch_24fps_shimeji: 'zero-g hover wand',
      ignis_shimeji: 'solar flare'
    };

    for (const [shellId, expectedAct] of Object.entries(expectedActions)) {
      global.window.ghostShellApi.actions = [];
      settings.triggerCompanionAction(shellId);
      assert.strictEqual(global.window.ghostShellApi.actions.length, 1, `Must dispatch action for ${shellId}`);
      assert.strictEqual(global.window.ghostShellApi.actions[0].shellId, shellId);
      assert.strictEqual(global.window.ghostShellApi.actions[0].act, expectedAct);
    }
  });

  await check('Verify Arcane and Starlight presets deploy expected companion sets', async () => {
    mockApp.deployedShells.clear();
    await settings.deployPreset('arcane');
    assert.ok(mockApp.deployedShells.has('jinx_shimeji'));
    assert.ok(mockApp.deployedShells.has('vi_shimeji'));
    assert.ok(mockApp.deployedShells.has('caitlyn_shimeji'));
    assert.ok(mockApp.deployedShells.has('ekko_shimeji'));

    await settings.deployPreset('starlight_flame');
    assert.ok(mockApp.deployedShells.has('antigravity_witch_24fps_shimeji'));
    assert.ok(mockApp.deployedShells.has('ignis_shimeji'));
    assert.strictEqual(mockApp.deployedShells.size, 6);
  });

  // --------------------------------------------------------------------------
  // TEST SECTION 5: Swarm Behavior Toggles Persistence
  // --------------------------------------------------------------------------
  console.log('\n--- 5. Swarm Behavior Toggles Persistence ---');

  await check('Verify toggling proximity interactions updates settings and sends update', () => {
    global.window.ghostShellApi.saved = [];
    global.window.ghostShellApi.notifications = [];

    const chkProximity = global.document.getElementById('chkProximityInteractions');
    assert.ok(chkProximity, '#chkProximityInteractions must exist');

    chkProximity.checked = false;
    chkProximity.dispatchEvent({ type: 'change', target: { checked: false } });

    assert.strictEqual(settings.settings.proximity_interactions_enabled, false);
    const saveEntry = global.window.ghostShellApi.saved.find(s => s.proximity_interactions_enabled !== undefined);
    assert.ok(saveEntry, 'Should persist proximity_interactions_enabled');
    assert.strictEqual(saveEntry.proximity_interactions_enabled, false);
  });

  await check('Verify toggling Draco & Harry sync updates settings and sends update', () => {
    const chkSync = global.document.getElementById('chkDracoHarrySync');
    assert.ok(chkSync, '#chkDracoHarrySync must exist');

    chkSync.checked = false;
    chkSync.dispatchEvent({ type: 'change', target: { checked: false } });

    assert.strictEqual(settings.settings.draco_harry_sync_enabled, false);
    const saveEntry = global.window.ghostShellApi.saved.find(s => s.draco_harry_sync_enabled !== undefined);
    assert.ok(saveEntry, 'Should persist draco_harry_sync_enabled');
    assert.strictEqual(saveEntry.draco_harry_sync_enabled, false);
  });

  await check('Verify toggling Wall Jump Acrobatics updates settings and sends update', () => {
    const chkWall = global.document.getElementById('chkWallJumpAcrobatics');
    assert.ok(chkWall, '#chkWallJumpAcrobatics must exist');

    chkWall.checked = false;
    chkWall.dispatchEvent({ type: 'change', target: { checked: false } });

    assert.strictEqual(settings.settings.wall_jump_acrobatics_enabled, false);
    const saveEntry = global.window.ghostShellApi.saved.find(s => s.wall_jump_acrobatics_enabled !== undefined);
    assert.ok(saveEntry, 'Should persist wall_jump_acrobatics_enabled');
    assert.strictEqual(saveEntry.wall_jump_acrobatics_enabled, false);
  });

  // --------------------------------------------------------------------------
  // TEST SECTION 6: Zero Borders Policy Compliance & Liquid-Glass Aesthetics
  // --------------------------------------------------------------------------
  console.log('\n--- 6. Zero Borders Policy & Liquid-Glass Compliance ---');

  const styleCssPath = path.join(__dirname, '..', 'renderer', 'css', 'style.css');
  const styleCss = fs.readFileSync(styleCssPath, 'utf8');

  const SYSTEM_60_CLASSES = [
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

  await check('Verify all System 60 CSS classes enforce border: none !important', () => {
    for (const cls of SYSTEM_60_CLASSES) {
      const classIdx = styleCss.indexOf(cls);
      assert.ok(classIdx !== -1, `Class ${cls} must be defined in style.css`);
      const ruleBlock = styleCss.slice(classIdx, styleCss.indexOf('}', classIdx));
      assert.ok(
        ruleBlock.includes('border: none !important;'),
        `Class ${cls} must contain 'border: none !important;'`
      );
    }
  });

  await check('Verify System 60 container cards use liquid-glass blur (--glass-blur)', () => {
    const glassClasses = [
      '.settings-category-filter-bar',
      '.swarm-preset-card',
      '.deployed-swarm-item'
    ];
    for (const cls of glassClasses) {
      const classIdx = styleCss.indexOf(cls);
      const ruleBlock = styleCss.slice(classIdx, styleCss.indexOf('}', classIdx));
      assert.ok(
        ruleBlock.includes('backdrop-filter: var(--glass-blur);'),
        `Class ${cls} must specify backdrop-filter: var(--glass-blur);`
      );
    }
  });

  const settingsJsPath = path.join(__dirname, '..', 'renderer', 'js', 'components', 'settings.js');
  const settingsJs = fs.readFileSync(settingsJsPath, 'utf8');

  await check('Verify settings.js has zero inline border-top styles', () => {
    assert.strictEqual(settingsJs.includes('border-top:'), false, 'settings.js must not contain any inline border-top');
  });

  await check('Verify settings.js has zero non-none inline border declarations', () => {
    const lines = settingsJs.split('\n');
    const violations = [];
    lines.forEach((line, lineNo) => {
      if (line.includes('style=')) {
        const match = line.match(/style=["'][^"']*?(?<!border-radius)\bborder:\s*([^;"]+)/i);
        if (match && !match[1].trim().startsWith('none')) {
          violations.push({ lineNo: lineNo + 1, content: line.trim() });
        }
      }
    });
    assert.strictEqual(violations.length, 0, `Found inline border violations in settings.js: ${JSON.stringify(violations)}`);
  });

  console.log(`\n===============================================================`);
  console.log(`   CHALLENGER M1 VERIFICATION: ${passedChecks}/${totalChecks} CHECKS PASSED [100% OK]   `);
  console.log(`===============================================================`);
}

runAllEmpiricalChecks().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
