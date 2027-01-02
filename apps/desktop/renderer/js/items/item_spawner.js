/**
 * Desktop Item Spawner & Collectible Physics Engine
 * Canonical Shell UI Rig Edition: Bespoke Vector Collectibles (Meat, Coin, Cake)
 *
 * Spawns borderless vector-illustrated collectibles on the desktop overlay:
 * 1. Coins (Gold Coin / Berry / Galleon)
 * 2. Meat (Pirate Meat on the Bone)
 * 3. Cake / Food (Strawberry Shortcake Slice)
 *
 * Implements gravity, floor bounce physics with damping over 2-3 hops,
 * resting state on floor, manual spawn controls, and periodic autonomous drops.
 * Zero borders policy: strictly border: none !important; across all DOM elements.
 * Zero raw Unicode emojis anywhere across collectibles or DOM sparklets.
 */

const hudIconsModule = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require === 'function' ? (() => { try { return require('../components/hud_icons.js'); } catch (_) { return null; } })() : null);

const SPARKLE_STAR_SVG = '<svg class="item-sparkle-svg" width="8" height="8" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4L8 1Z"/></svg>';

const BESPOKE_COLLECTIBLE_SVGS = {
  coin: hudIconsModule && hudIconsModule.COLLECTIBLE_SVGS
    ? hudIconsModule.COLLECTIBLE_SVGS.coin
    : '<svg class="collectible-svg collectible-coin" width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="11.5" fill="#D97706"/><circle cx="16" cy="15.3" r="11" fill="#FBBF24"/><circle cx="16" cy="15.3" r="8.2" fill="#F59E0B"/><path d="M16 9.8L17.5 13.5L21.2 15L17.5 16.5L16 20.2L14.5 16.5L10.8 15L14.5 13.5L16 9.8Z" fill="#FEF3C7"/></svg>',
  meat: hudIconsModule && hudIconsModule.COLLECTIBLE_SVGS
    ? hudIconsModule.COLLECTIBLE_SVGS.meat
    : '<svg class="collectible-svg collectible-meat" width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true"><g><circle cx="5.2" cy="14.2" r="2.3" fill="#F8FAFC"/><circle cx="5.2" cy="18.8" r="2.3" fill="#E2E8F0"/><rect x="5" y="14.6" width="5" height="3.8" rx="1" fill="#F1F5F9"/><circle cx="26.8" cy="14.2" r="2.3" fill="#F8FAFC"/><circle cx="26.8" cy="18.8" r="2.3" fill="#E2E8F0"/><rect x="22" y="14.6" width="5" height="3.8" rx="1" fill="#F1F5F9"/><rect x="8.5" y="9.2" width="15" height="14.6" rx="6.6" fill="#B91C1C"/><rect x="8.5" y="9.2" width="15" height="12.8" rx="6.2" fill="#DC2626"/><path d="M12 12.4C14.4 11.3 17.6 11.3 20 12.4" stroke="#FCA5A5" stroke-width="1.8" stroke-linecap="round"/></g></svg>',
  cake: hudIconsModule && hudIconsModule.COLLECTIBLE_SVGS
    ? hudIconsModule.COLLECTIBLE_SVGS.cake
    : '<svg class="collectible-svg collectible-cake" width="29" height="29" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M7 14.5L16.5 8.5L25 14.5V23.2C25 24.2 24.2 25 23.2 25H8.8C7.8 25 7 24.2 7 23.2V14.5Z" fill="#FDE68A"/><rect x="7" y="18.2" width="18" height="2.4" fill="#F9A8D4"/><path d="M7 14.2C7 12.6 8.3 11.4 9.8 11.4H22.2C23.7 11.4 25 12.6 25 14.2C25 15.6 23.9 16.5 22.7 16.5C21.6 16.5 21 15.6 19.8 15.6C18.6 15.6 18 16.5 16 16.5C14 16.5 13.4 15.6 12.2 15.6C11 15.6 10.4 16.5 9.3 16.5C8.1 16.5 7 15.6 7 14.2Z" fill="#FFFBEB"/><circle cx="16" cy="8.8" r="2.8" fill="#F43F5E"/><path d="M16 5.2C16.8 5.2 17.6 5.8 17.8 6.4" stroke="#34D399" stroke-width="1.5" stroke-linecap="round"/></svg>'
};

const TREAT_CYCLE_ORDER = Object.freeze(['meat', 'coin', 'cake']);

const ITEM_DEFINITIONS = {
  coin: {
    type: 'coin',
    name: 'Gold Coin',
    subName: 'Berry / Galleon',
    icon: BESPOKE_COLLECTIBLE_SVGS.coin,
    svg: BESPOKE_COLLECTIBLE_SVGS.coin,
    trayIcon: 'trayCoin',
    label: 'Gold Coin',
    color: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    points: 10,
    quote: 'A gleaming Gold Coin dropped onto the stage!'
  },
  meat: {
    type: 'meat',
    name: 'Pirate Meat',
    subName: 'Meat on the Bone',
    icon: BESPOKE_COLLECTIBLE_SVGS.meat,
    svg: BESPOKE_COLLECTIBLE_SVGS.meat,
    trayIcon: 'trayMeat',
    label: 'Pirate Meat',
    color: '#EF4444',
    glowColor: 'rgba(239, 68, 68, 0.45)',
    points: 25,
    quote: 'Juicy Pirate Meat on the bone! A feast fit for a captain!'
  },
  food: {
    type: 'food',
    name: 'Sweet Cake',
    subName: 'Strawberry Shortcake',
    icon: BESPOKE_COLLECTIBLE_SVGS.cake,
    svg: BESPOKE_COLLECTIBLE_SVGS.cake,
    trayIcon: 'trayCake',
    label: 'Sweet Cake',
    color: '#EC4899',
    glowColor: 'rgba(236, 72, 153, 0.45)',
    points: 15,
    quote: 'A sweet Strawberry Shortcake slice appeared!'
  },
  cake: {
    type: 'food',
    name: 'Sweet Cake',
    subName: 'Strawberry Shortcake',
    icon: BESPOKE_COLLECTIBLE_SVGS.cake,
    svg: BESPOKE_COLLECTIBLE_SVGS.cake,
    trayIcon: 'trayCake',
    label: 'Sweet Cake',
    color: '#EC4899',
    glowColor: 'rgba(236, 72, 153, 0.45)',
    points: 15,
    quote: 'A sweet Strawberry Shortcake slice appeared!'
  }
};

class ItemSpawner {
  constructor(overlayApp = null, options = {}) {
    this.overlayApp = overlayApp;
    this.container = options.container || (typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? (document.getElementById('itemsContainer') || document.getElementById('overlayRoot') || (document.body || null))
      : null);

    this.items = new Map(); // id -> itemObject
    this.nextId = 1;

    // Kinematic Physics Parameters
    this.gravity = options.gravity !== undefined ? options.gravity : 0.65;
    this.terminalVelocity = options.terminalVelocity !== undefined ? options.terminalVelocity : 12;
    this.bounceFactor = options.bounceFactor !== undefined ? options.bounceFactor : 0.45;
    this.friction = options.friction !== undefined ? options.friction : 0.96;
    this.floorOffset = options.floorOffset !== undefined ? options.floorOffset : 24;
    this.defaultLifespanMs = options.defaultLifespanMs !== undefined ? options.defaultLifespanMs : 25000;

    // Autonomous periodic item drop settings
    this.isAutoSpawnEnabled = options.isAutoSpawnEnabled !== undefined ? Boolean(options.isAutoSpawnEnabled) : true;
    this.spawnIntervalSec = options.spawnIntervalSec || 15;
    this.spawnerMode = options.spawnerMode || 'FIXED_INTERVAL'; // 'WORLD_AI' | 'FIXED_INTERVAL' | 'MANUAL'
    this.useExternalHeartbeat = Boolean(options.useExternalHeartbeat);
    this.autoSpawnTimer = null;

    // Unified Living Light & Item Sparkle / Glow toggle
    this.lightingEnabled = options.lightingEnabled !== undefined ? Boolean(options.lightingEnabled) : true;
    if (this.container && this.container.classList && typeof this.container.classList.toggle === 'function') {
      this.container.classList.toggle('lighting-disabled', !this.lightingEnabled);
    }

    // Animation & Physics Loop
    this.isSimulating = false;
    this._rafId = null;
    this._lastTickTime = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();

    // Callbacks
    this.onItemLanded = options.onItemLanded || (() => {});
    this.onItemClaimed = options.onItemClaimed || (() => {});
    this.onItemDespawn = options.onItemDespawn || (() => {});

    if (this.isAutoSpawnEnabled && this.spawnerMode === 'FIXED_INTERVAL') {
      this.startAutoSpawns(this.spawnIntervalSec);
    }
  }

  /**
   * Renders canonical bespoke collectible SVG (`meat` | `coin` | `cake`/`food`)
   */
  static renderCollectibleIcon(type, size = 28) {
    const norm = ItemSpawner.normalizeItemType(type);
    const svgKey = norm === 'meat' ? 'meat' : (norm === 'food' ? 'cake' : 'coin');
    if (hudIconsModule && typeof hudIconsModule.renderCollectibleSvg === 'function') {
      return hudIconsModule.renderCollectibleSvg(svgKey, size);
    }
    return BESPOKE_COLLECTIBLE_SVGS[svgKey] || BESPOKE_COLLECTIBLE_SVGS.coin;
  }

  /**
   * Normalize item type string (`coin` | `meat` | `food` where `cake` maps to `food` for unified item stats)
   */
  static normalizeItemType(type) {
    if (!type) return 'coin';
    const norm = String(type).toLowerCase().trim();
    if (norm.includes('meat') || norm.includes('bone') || norm.includes('drumstick')) return 'meat';
    if (norm.includes('food') || norm.includes('sweet') || norm.includes('tart') || norm.includes('cake') || norm.includes('treat') || norm.includes('shortcake') || norm.includes('apple') || norm.includes('candy') || norm.includes('toast')) return 'food';
    return 'coin';
  }

  /**
   * Spawns an interactive vector collectible item on desktop overlay
   */
  spawnItem(rawType = 'coin', spawnX = null, spawnY = null, options = {}) {
    const type = ItemSpawner.normalizeItemType(rawType);
    const def = ITEM_DEFINITIONS[type] || ITEM_DEFINITIONS.coin;
    const id = `spawned_item_${Date.now()}_${this.nextId++}`;

    const screenW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
    const screenH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;

    let x = spawnX;
    if (x === null || x === undefined || isNaN(x)) {
      const minX = 80;
      const maxX = Math.max(minX + 100, screenW - 120);
      x = Math.floor(minX + Math.random() * (maxX - minX));
    } else {
      x = Math.max(20, Math.min(screenW - 60, Number(x)));
    }

    let y = spawnY;
    if (y === null || y === undefined || isNaN(y)) {
      y = -40;
    }

    const item = {
      id,
      type,
      name: def.name,
      subName: def.subName,
      icon: def.svg,
      svg: def.svg,
      color: def.color,
      points: def.points,
      x: Number(x),
      y: Number(y),
      vx: options.vx !== undefined ? Number(options.vx) : (Math.random() - 0.5) * 2.2,
      vy: options.vy !== undefined ? Number(options.vy) : (Math.random() * 1.5 + 0.5),
      bounces: 0,
      state: 'falling',
      spawnTime: Date.now(),
      lifespanMs: options.lifespanMs || this.defaultLifespanMs,
      element: null,
      despawnTimer: null,
      claimedBy: null
    };

    if (this.container && typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const el = document.createElement('div');
      el.id = id;
      el.className = `spawned-item item-type-${type} state-falling${this.lightingEnabled ? '' : ' lighting-disabled'}`;
      if (el.classList && typeof el.classList.toggle === 'function') {
        el.classList.add('spawned-item', `item-type-${type}`, 'state-falling');
        el.classList.toggle('lighting-disabled', !this.lightingEnabled);
      }
      el.setAttribute('data-item-id', id);
      el.setAttribute('data-item-type', type);
      el.title = def.name;
      el.style.left = `${Math.round(item.x)}px`;
      el.style.top = `${Math.round(item.y)}px`;

      el.innerHTML = `
        <div class="item-visual-wrap">
          <span class="item-sparkle item-sparkle-tl">${SPARKLE_STAR_SVG}</span>
          <span class="item-icon">${def.svg}</span>
          <span class="item-sparkle item-sparkle-tr">${SPARKLE_STAR_SVG}</span>
          <span class="item-sparkle item-sparkle-bl">${SPARKLE_STAR_SVG}</span>
        </div>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this._handleItemClick(item);
      });

      this.container.appendChild(el);
      item.element = el;
    }

    item.despawnTimer = setTimeout(() => {
      if (item.state !== 'claimed') {
        this.despawnItem(item.id);
      }
    }, item.lifespanMs);

    this.items.set(id, item);

    if (!this.isSimulating) {
      this.startSimulation();
    }

    return item;
  }

  setLightingEnabled(enabled) {
    this.lightingEnabled = Boolean(enabled);
    if (this.container && this.container.classList && typeof this.container.classList.toggle === 'function') {
      this.container.classList.toggle('lighting-disabled', !this.lightingEnabled);
    }
    this.items.forEach((item) => {
      if (item && item.element) {
        if (item.element.classList && typeof item.element.classList.toggle === 'function') {
          item.element.classList.toggle('lighting-disabled', !this.lightingEnabled);
        }
        const cls = String(item.element.className || '');
        if (!this.lightingEnabled && !cls.includes('lighting-disabled')) {
          item.element.className = `${cls} lighting-disabled`.trim();
        } else if (this.lightingEnabled && cls.includes('lighting-disabled')) {
          item.element.className = cls.replace(/\blighting-disabled\b/g, '').replace(/\s+/g, ' ').trim();
        }
      }
    });
    return this.lightingEnabled;
  }

  _handleItemClick(item) {
    if (!item || item.state === 'claimed' || item.state === 'expired') return;
    if (item.state === 'ground') {
      item.vy = -5.0;
      item.state = 'falling';
      item.bounces = 0;
      if (item.element) {
        item.element.classList.remove('state-ground');
        item.element.classList.add('state-falling');
      }
    }
  }

  startSimulation() {
    this.isSimulating = true;
    this._lastTickTime = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
    if (this.useExternalHeartbeat) {
      return;
    }

    const loop = () => {
      if (!this.isSimulating) return;
      this.tick();
      if (typeof requestAnimationFrame !== 'undefined') {
        this._rafId = requestAnimationFrame(loop);
      }
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      this._rafId = requestAnimationFrame(loop);
    }
  }

  setSpawnerMode(mode) {
    const valid = ['WORLD_AI', 'FIXED_INTERVAL', 'MANUAL'];
    this.spawnerMode = valid.includes(mode) ? mode : 'FIXED_INTERVAL';
    if (this.spawnerMode !== 'FIXED_INTERVAL') {
      this.stopAutoSpawns();
    } else if (this.isAutoSpawnEnabled) {
      this.startAutoSpawns(this.spawnIntervalSec);
    }
    return this.spawnerMode;
  }

  stopSimulation() {
    this.isSimulating = false;
    if (this._rafId && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  tick() {
    const screenW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
    const screenH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;

    let floorY = screenH - 80 - this.floorOffset;
    if (this.overlayApp && this.overlayApp.companionManager) {
      const active = this.overlayApp.companionManager.getActiveCompanion();
      if (Number.isFinite(active?.physics?.floorY)) {
        // floorY is the top of a grounded shell. All sizes share the same foot line.
        const { floorY: shellTop, height } = active.physics;
        floorY = shellTop + (height ? height - 40 : 30);
      }
    }
    if (floorY > screenH - 40) floorY = screenH - 40;
    if (floorY < 200) floorY = screenH - 100;

    let hasFallingItems = false;

    for (const [, item] of this.items.entries()) {
      if (item.state === 'claimed' || item.state === 'expired') continue;

      if (item.state === 'falling') {
        hasFallingItems = true;

        item.vy += this.gravity;
        if (item.vy > this.terminalVelocity) {
          item.vy = this.terminalVelocity;
        }

        item.y += item.vy;
        item.x += item.vx;
        item.vx *= this.friction;

        if (item.x < 16) {
          item.x = 16;
          item.vx = -item.vx * 0.7;
        } else if (item.x > screenW - 60) {
          item.x = screenW - 60;
          item.vx = -item.vx * 0.7;
        }

        if (item.y >= floorY) {
          item.y = floorY;
          item.bounces = (item.bounces || 0) + 1;

          if (Math.abs(item.vy) > 1.4 && item.bounces < 3) {
            item.vy = -item.vy * this.bounceFactor;
            if (item.element) {
              item.element.classList.add('item-bounce');
              setTimeout(() => {
                if (item.element) item.element.classList.remove('item-bounce');
              }, 200);
            }
          } else {
            item.vy = 0;
            item.vx = 0;
            item.state = 'ground';
            if (item.element) {
              item.element.classList.remove('state-falling');
              item.element.classList.add('state-ground');
            }
            if (typeof this.onItemLanded === 'function') {
              this.onItemLanded(item);
            }
          }
        }
      }

      if (item.element) {
        item.element.style.left = `${Math.round(item.x)}px`;
        item.element.style.top = `${Math.round(item.y)}px`;
      }
    }

    return hasFallingItems;
  }

  claimItem(itemId, claimantShellId = null) {
    const item = this.items.get(itemId);
    if (!item || item.state === 'claimed') return null;

    item.state = 'claimed';
    item.claimedBy = claimantShellId;

    if (item.despawnTimer) {
      clearTimeout(item.despawnTimer);
      item.despawnTimer = null;
    }

    if (item.element) {
      item.element.classList.remove('state-falling', 'state-ground');
      item.element.classList.add('state-claimed');
      setTimeout(() => {
        if (item.element && item.element.parentNode) {
          item.element.parentNode.removeChild(item.element);
        }
      }, 400);
    }

    this.items.delete(itemId);

    if (typeof this.onItemClaimed === 'function') {
      this.onItemClaimed(item, claimantShellId);
    }

    return item;
  }

  despawnItem(itemId) {
    const item = this.items.get(itemId);
    if (!item) return;

    item.state = 'expired';
    if (item.despawnTimer) {
      clearTimeout(item.despawnTimer);
      item.despawnTimer = null;
    }

    if (item.element) {
      item.element.classList.add('state-expired');
      setTimeout(() => {
        if (item.element && item.element.parentNode) {
          item.element.parentNode.removeChild(item.element);
        }
      }, 500);
    }

    this.items.delete(itemId);

    if (typeof this.onItemDespawn === 'function') {
      this.onItemDespawn(item);
    }
  }

  startAutoSpawns(intervalSec = 15) {
    this.stopAutoSpawns();
    this.isAutoSpawnEnabled = true;
    this.spawnIntervalSec = Math.max(5, Math.min(180, Number(intervalSec) || 15));

    this.autoSpawnTimer = setInterval(() => {
      if (!this.isAutoSpawnEnabled) return;

      if (this.overlayApp && this.overlayApp.companionManager) {
        const companions = this.overlayApp.companionManager.getAllCompanions();
        if (!companions || companions.length === 0) return;

        const hasAwake = companions.some(c => c.physics && !c.physics.isSnoozed && c.physics.state !== 'sleep');
        if (!hasAwake) return;
      }

      if (this.getActiveItems().length >= 6) return;

      const types = ['coin', 'meat', 'food'];
      const chosen = types[Math.floor(Math.random() * types.length)];
      this.spawnItem(chosen);
    }, this.spawnIntervalSec * 1000);
  }

  stopAutoSpawns() {
    if (this.autoSpawnTimer) {
      clearInterval(this.autoSpawnTimer);
      this.autoSpawnTimer = null;
    }
  }

  setAutoSpawnEnabled(enabled) {
    this.isAutoSpawnEnabled = Boolean(enabled);
    if (this.isAutoSpawnEnabled && this.spawnerMode === 'FIXED_INTERVAL') {
      this.startAutoSpawns(this.spawnIntervalSec);
    } else {
      this.stopAutoSpawns();
    }
  }

  setSpawnInterval(intervalSec) {
    this.spawnIntervalSec = Math.max(5, Math.min(180, Number(intervalSec) || 15));
    if (this.isAutoSpawnEnabled && this.spawnerMode === 'FIXED_INTERVAL') {
      this.startAutoSpawns(this.spawnIntervalSec);
    }
  }

  getActiveItems() {
    const list = [];
    for (const item of this.items.values()) {
      if (item.state === 'falling' || item.state === 'ground') {
        list.push(item);
      }
    }
    return list;
  }

  getFloorItems() {
    const list = [];
    for (const item of this.items.values()) {
      if (item.state === 'ground') {
        list.push(item);
      }
    }
    return list;
  }

  clearAllItems() {
    for (const item of Array.from(this.items.values())) {
      if (item.despawnTimer) clearTimeout(item.despawnTimer);
      if (item.element && item.element.parentNode) {
        item.element.parentNode.removeChild(item.element);
      }
    }
    this.items.clear();
  }

  destroy() {
    this.stopAutoSpawns();
    this.stopSimulation();
    this.clearAllItems();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { ItemSpawner, ITEM_DEFINITIONS, TREAT_CYCLE_ORDER, BESPOKE_COLLECTIBLE_SVGS };
}
if (typeof window !== 'undefined') {
  window.ItemSpawner = ItemSpawner;
  window.ITEM_DEFINITIONS = ITEM_DEFINITIONS;
  window.TREAT_CYCLE_ORDER = TREAT_CYCLE_ORDER;
}
