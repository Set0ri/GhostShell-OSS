/**
 * GhostShell OSS — Shelldex Component
 *
 * Dual-view specimen registry & slim floating-island onboarding slice:
 *  1. Minimal Pokédex View (`dex`): numbered specimens (#001..), hover-reveal metadata,
 *     category filters, search, and borderless liquid-glass Specimen Inspector.
 *  2. Floating Island View (`island`):
 *     - Single Island diorama with cursor-anchored mouse-wheel zoom (0.45x–2.40x),
 *       drag-pan, ambient fireflies canvas, island rotation, `+ New Egg` onboarding creator,
 *       and luminous zero-shake egg hatch celebration into real GhostShell companions.
 *     - Zero-text Gallery Grid (`gallery`) showcasing all 6 feathered floating islands
 *       with their inhabiting companions or incubating eggs.
 *
 * Strictly enforces GhostShell zero-border liquid-glass styling and raw base animations.
 */

const SHELLDEX_STORAGE_KEY = 'ghostshell_shelldex_v1';
const SHELLDEX_DEFAULT_ZOOM = 0.86;
const SHELLDEX_MIN_ZOOM = 0.45;
const SHELLDEX_MAX_ZOOM = 2.40;

const SHELLDEX_ISLANDS = Object.freeze([
  {
    id: 'yggdrasil_nocturne',
    name: 'Yggdrasil Nocturne',
    scapeUrl: 'assets/shelldex/scapes/yggdrasil_clearing_pixel.webp',
    anchor: { x: 50, y: 69 },
    accent: '#2DD4BF',
    fireflyColor: '#86efac',
    defaultShellId: 'ghostshell_shimeji',
    starterEggId: 'jade_kintsugi',
  },
  {
    id: 'spirit_lagoon',
    name: 'Spirit Lagoon',
    scapeUrl: 'assets/shelldex/scapes/spirit_lagoon_pixel.webp',
    anchor: { x: 50, y: 66 },
    accent: '#38BDF8',
    fireflyColor: '#7dd3fc',
    defaultShellId: 'orbi_pink_shimeji',
  },
  {
    id: 'sakura_falls',
    name: 'Sakura Falls',
    scapeUrl: 'assets/shelldex/scapes/sakura_waterfall_shrine_pixel.webp',
    anchor: { x: 50, y: 68 },
    accent: '#F472B6',
    fireflyColor: '#fbcfe8',
    defaultShellId: 'starlight_witch_shimeji',
  },
  {
    id: 'aurora_citadel',
    name: 'Aurora Citadel',
    scapeUrl: 'assets/shelldex/scapes/aurora_glacier_citadel_pixel.webp',
    anchor: { x: 50, y: 67 },
    accent: '#60A5FA',
    fireflyColor: '#bae6fd',
    defaultShellId: 'orbi_navy_shimeji',
  },
  {
    id: 'astral_library',
    name: 'Astral Library',
    scapeUrl: 'assets/shelldex/scapes/celestial_library_courtyard_pixel.webp',
    anchor: { x: 50, y: 68 },
    accent: '#A855F7',
    fireflyColor: '#ddd6fe',
    defaultShellId: 'antigravity_shimeji',
  },
  {
    id: 'kintsugi_forge',
    name: 'Kintsugi Forge',
    scapeUrl: 'assets/shelldex/scapes/volcanic_kintsugi_forge_pixel.webp',
    anchor: { x: 50, y: 69 },
    accent: '#F59E0B',
    fireflyColor: '#fde68a',
    defaultShellId: 'cyra_shimeji',
  },
]);

const SHELLDEX_STARTER_EGGS = Object.freeze([
  {
    id: 'jade_kintsugi',
    name: 'Luminous Jade Egg',
    subtitle: 'Quiet Sanctuary Spirit',
    gifUrl: '../assets/shelldex/eggs/jade_kintsugi/gifs/idle_breathe_256.gif',
    hatchGifUrl: '../assets/shelldex/eggs/jade_kintsugi/gifs/hatching_white_glow_256.gif',
    hatchShellId: 'ghostshell_shimeji',
    accent: '#2DD4BF',
  },
  {
    id: 'obsidian_rune',
    name: 'Obsidian Gold Egg',
    subtitle: 'Bold Horizon Voyager',
    gifUrl: '../assets/shelldex/eggs/obsidian_rune/gifs/idle_breathe_256.gif',
    hatchGifUrl: '../assets/shelldex/eggs/obsidian_rune/gifs/hatching_white_glow_256.gif',
    hatchShellId: 'orbi_pink_shimeji',
    accent: '#F59E0B',
  },
  {
    id: 'starlight_prism',
    name: 'Starlight Prism Egg',
    subtitle: 'Astral Companion Spark',
    gifUrl: '../assets/shelldex/eggs/starlight_prism/gifs/idle_breathe_256.gif',
    hatchGifUrl: '../assets/shelldex/eggs/starlight_prism/gifs/hatching_white_glow_256.gif',
    hatchShellId: 'antigravity_shimeji',
    accent: '#A855F7',
  },
]);

const SHELLDEX_CATEGORIES = Object.freeze([
  { id: 'All', label: 'All' },
  { id: 'GhostShell Core', label: 'Core' },
  { id: 'Anime Legends', label: 'Anime' },
  { id: 'Mascots & Cyber', label: 'Cyber' },
  { id: 'Chibi & Idol', label: 'Chibi' },
  { id: 'Procedural Vector', label: 'Vector' },
]);

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getShellListFromRuntime(app) {
  const fromApp = app && Array.isArray(app.companions) && app.companions.length ? app.companions : null;
  const fromWin = (typeof window !== 'undefined' && Array.isArray(window.ALL_COMPANIONS) && window.ALL_COMPANIONS.length)
    ? window.ALL_COMPANIONS
    : null;
  let fromData = null;
  if (!fromApp && !fromWin && typeof require !== 'undefined') {
    try {
      const mod = require('../data.js');
      fromData = mod.ALL_COMPANIONS || mod.COMPANIONS || [];
    } catch (_) {}
  }
  const rawList = (fromApp || fromWin || fromData || []);
  const isAvail = (typeof window !== 'undefined' && typeof window.isCompanionAssetAvailable === 'function')
    ? window.isCompanionAssetAvailable
    : ((typeof require !== 'undefined')
        ? (() => { try { return require('../data.js').isCompanionAssetAvailable; } catch (_) { return null; } })()
        : null);
  const filteredRaw = isAvail ? rawList.filter((s) => s && isAvail(s)) : rawList;
  const list = (filteredRaw.length ? filteredRaw : rawList).slice();
  const pinnedOrder = ['ghostshell_shimeji', 'ghostshell_ghost_shimeji'];
  list.sort((a, b) => {
    const ai = pinnedOrder.indexOf(a.id);
    const bi = pinnedOrder.indexOf(b.id);
    if (ai !== -1 || bi !== -1) {
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    }
    return 0;
  });
  return list;
}

function getHoverIdleFallbackUrl(shell) {
  const getBaseFn = (typeof window !== 'undefined' && typeof window.getShellAssetBasePath === 'function')
    ? window.getShellAssetBasePath
    : ((typeof require !== 'undefined') ? (() => { try { return require('../data.js').getShellAssetBasePath; } catch (_) { return null; } })() : null);
  const isAvailFn = (typeof window !== 'undefined' && typeof window.isCompanionAssetAvailable === 'function')
    ? window.isCompanionAssetAvailable
    : ((typeof require !== 'undefined') ? (() => { try { return require('../data.js').isCompanionAssetAvailable; } catch (_) { return null; } })() : null);
  if (shell && getBaseFn && (!isAvailFn || isAvailFn(shell))) {
    return `${getBaseFn(shell)}/idle.gif`;
  }
  const dir = (shell && shell.assetDir) || 'ghostshell';
  return shell && shell.isModularPack
    ? `../../assets/store_previews/${shell.storeSlug || dir}/idle.gif`
    : `../../assets/characters/${dir}/idle.gif`;
}

function matchesShelldexCategory(shellCategory, filterCategory) {
  if (filterCategory === 'All') return true;
  const cat = String(shellCategory || '').trim();
  if (cat === filterCategory) return true;
  const aliases = {
    'GhostShell Core': ['GhostShell Core'],
    'Anime Legends': ['Anime Legends', 'Straw Hat Pirates', 'Adventures', 'Magic & Academy', 'Legends & Knights', 'Cosmic & Mythic'],
    'Mascots & Cyber': ['Mascots & Cyber', 'Tech & City', 'Cyber & SciFi', 'Mecha & Pilots', 'Tech & Brawlers', 'Tech & Tactical', 'Arcane & Piltover', 'Arcane'],
    'Chibi & Idol': ['Chibi & Idol', 'Chibi & Mascots'],
    'Procedural Vector': ['Procedural Vector'],
  };
  return Array.isArray(aliases[filterCategory]) && aliases[filterCategory].includes(cat);
}

class ShelldexComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('shelldexContainer')
      : null;

    this.viewMode = 'dex'; // 'dex' | 'island'
    this.islandSubMode = 'single'; // 'single' | 'gallery'
    this.searchQuery = '';
    this.activeCategory = 'All';
    this.selectedShellId = (app && app.currentShellId) || 'ghostshell_shimeji';
    this.activeIslandId = SHELLDEX_ISLANDS[0].id;
    this.eggPickerOpen = false;
    this.hatchingInProgress = false;
    this.revealState = null;

    this.state = this._loadState();

    // Camera state for interactive 2.5D island diorama
    this.cam = {
      zoom: SHELLDEX_DEFAULT_ZOOM,
      targetZoom: SHELLDEX_DEFAULT_ZOOM,
      panX: 0,
      panY: 0,
      targetPanX: 0,
      targetPanY: 0,
      tiltX: 6.5,
      tiltY: 0,
      targetTiltX: 6.5,
      targetTiltY: 0,
    };

    this._dragPan = null;
    this._rafId = null;
    this._lastTs = 0;
    this._particles = this._createParticles();
    this._boundGlobalEvents = false;
  }

  _defaultState() {
    const occupants = {};
    for (const isl of SHELLDEX_ISLANDS) {
      if (isl.starterEggId) {
        occupants[isl.id] = {
          kind: 'egg',
          eggId: isl.starterEggId,
          shellId: null,
        };
      } else {
        occupants[isl.id] = {
          kind: 'shell',
          eggId: null,
          shellId: isl.defaultShellId,
        };
      }
    }
    return {
      firstEggHatched: false,
      hatchedShellIds: [],
      occupants,
    };
  }

  _loadState() {
    const fallback = this._defaultState();
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(SHELLDEX_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      const mergedOccupants = { ...fallback.occupants, ...(parsed.occupants || {}) };
      for (const isl of SHELLDEX_ISLANDS) {
        if (!mergedOccupants[isl.id]) {
          mergedOccupants[isl.id] = fallback.occupants[isl.id];
        }
      }
      return {
        firstEggHatched: Boolean(parsed.firstEggHatched),
        hatchedShellIds: Array.isArray(parsed.hatchedShellIds) ? parsed.hatchedShellIds : [],
        occupants: mergedOccupants,
      };
    } catch (_) {
      return fallback;
    }
  }

  _saveState() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SHELLDEX_STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch (_) {}
  }

  _createParticles() {
    const out = [];
    for (let i = 0; i < 22; i++) {
      out.push({
        x: (i * 0.173) % 1,
        y: 0.14 + ((i * 0.291) % 0.68),
        phase: i * 0.85,
        speed: 0.45 + (i % 5) * 0.12,
        size: 1.5 + (i % 3) * 0.9,
      });
    }
    return out;
  }

  _getAllShells() {
    return getShellListFromRuntime(this.app);
  }

  _getShellById(shellId) {
    const list = this._getAllShells();
    return list.find((s) => s.id === shellId) || list[0] || {
      id: 'ghostshell_shimeji',
      name: 'GhostShell Companion',
      shortName: 'GhostShell',
      category: 'Mascots & Cyber',
      assetDir: 'ghostshell',
      special_action_name: 'Levitate',
      quote: 'Always on standby beside your cursor.',
      bio: 'Minimal embodied companion shell.',
    };
  }

  _getIslandById(islandId) {
    return SHELLDEX_ISLANDS.find((i) => i.id === islandId) || SHELLDEX_ISLANDS[0];
  }

  _getStarterEggById(eggId) {
    return SHELLDEX_STARTER_EGGS.find((e) => e.id === eggId) || SHELLDEX_STARTER_EGGS[0];
  }

  _findHomeIslandForShell(shellId, indexInDex) {
    for (const isl of SHELLDEX_ISLANDS) {
      const occ = this.state.occupants[isl.id];
      if (occ && occ.kind === 'shell' && occ.shellId === shellId) {
        return isl;
      }
    }
    return SHELLDEX_ISLANDS[indexInDex % SHELLDEX_ISLANDS.length];
  }

  _resolveRestSprite(shell) {
    if (typeof window !== 'undefined' && typeof window.getStaticRestSpriteInfo === 'function') {
      return window.getStaticRestSpriteInfo(shell);
    }
    if (typeof require !== 'undefined') {
      try {
        const mod = require('../data.js');
        if (typeof mod.getStaticRestSpriteInfo === 'function') {
          return mod.getStaticRestSpriteInfo(shell);
        }
      } catch (_) {}
    }
    const dir = (shell && shell.assetDir) || 'ghostshell';
    return { url: `../../assets/characters/${dir}/idle.gif`, needsCanvasFreeze: true };
  }

  _resolveIdleSprite(shell) {
    if (typeof window !== 'undefined' && typeof window.getHoverIdleSpriteInfo === 'function') {
      return window.getHoverIdleSpriteInfo(shell);
    }
    if (typeof require !== 'undefined') {
      try {
        const mod = require('../data.js');
        if (typeof mod.getHoverIdleSpriteInfo === 'function') {
          return mod.getHoverIdleSpriteInfo(shell);
        }
      } catch (_) {}
    }
    const dir = (shell && shell.assetDir) || 'ghostshell';
    return {
      url: `../../assets/characters/${dir}/idle.gif`,
      stripFps: 0,
      is24FpsStrip: false,
      is12FpsStrip: false,
      is10FpsStrip: false,
      is8FpsStrip: false,
    };
  }

  _stripClassForInfo(info) {
    if (!info) return '';
    if (info.is24FpsStrip) return 'sprite-strip-24fps';
    if (info.is12FpsStrip) return 'sprite-strip-12fps';
    if (info.is10FpsStrip) return 'sprite-strip-10fps';
    if (info.is8FpsStrip) return 'sprite-strip-8fps';
    return '';
  }

  _registerStripSprites(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    const ticker = (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function')
      ? window.getSharedSpriteStripTicker()
      : null;
    if (!ticker) return;
    rootEl.querySelectorAll('img.sprite-strip-24fps, img.sprite-strip-12fps, img.sprite-strip-10fps, img.sprite-strip-8fps').forEach((img) => {
      ticker.registerElement(img);
    });
  }

  _freezeGifCanvas(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function' || typeof document === 'undefined') return;
    rootEl.querySelectorAll('img.dex-rest-img[data-needs-freeze="true"]').forEach((img) => {
      const freezeOnce = () => {
        try {
          if (!img.naturalWidth || !img.naturalHeight) return;
          const canvas = img.parentElement ? img.parentElement.querySelector('canvas.dex-rest-canvas') : null;
          if (!canvas || typeof canvas.getContext !== 'function') return;
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          canvas.classList.add('ready');
          img.classList.add('frozen-hidden');
        } catch (_) {}
      };
      if (img.complete && img.naturalWidth > 0) freezeOnce();
      else img.addEventListener('load', freezeOnce, { once: true });
    });
  }

  _getPendingEggEntries() {
    const entries = [];
    for (const isl of SHELLDEX_ISLANDS) {
      const occ = this.state.occupants[isl.id];
      if (occ && occ.kind === 'egg') {
        const egg = this._getStarterEggById(occ.eggId);
        entries.push({ island: isl, egg });
      }
    }
    return entries;
  }

  setViewMode(mode) {
    this.viewMode = mode === 'island' ? 'island' : 'dex';
    this.eggPickerOpen = false;
    this.render();
    if (this.viewMode === 'island') {
      this._ensureRafLoop();
    } else {
      this._stopRafLoop();
    }
    return this.viewMode;
  }

  setIslandSubMode(subMode) {
    this.islandSubMode = subMode === 'gallery' ? 'gallery' : 'single';
    this.eggPickerOpen = false;
    this.render();
    if (this.viewMode === 'island' && this.islandSubMode === 'single') {
      this._ensureRafLoop();
    } else {
      this._stopRafLoop();
    }
    return this.islandSubMode;
  }

  selectIsland(islandId, switchToSingle = true) {
    const isl = this._getIslandById(islandId);
    this.activeIslandId = isl.id;
    this.cam.targetZoom = SHELLDEX_DEFAULT_ZOOM;
    this.cam.zoom = SHELLDEX_DEFAULT_ZOOM;
    this.cam.panX = 0;
    this.cam.panY = 0;
    this.cam.targetPanX = 0;
    this.cam.targetPanY = 0;
    if (switchToSingle) {
      this.viewMode = 'island';
      this.islandSubMode = 'single';
    }
    this.render();
    if (this.viewMode === 'island' && this.islandSubMode === 'single') {
      this._ensureRafLoop();
    }
  }

  cycleIsland(delta = 1) {
    const idx = SHELLDEX_ISLANDS.findIndex((i) => i.id === this.activeIslandId);
    const nextIdx = (Math.max(0, idx) + delta + SHELLDEX_ISLANDS.length) % SHELLDEX_ISLANDS.length;
    this.selectIsland(SHELLDEX_ISLANDS[nextIdx].id, true);
  }

  placeNewEgg(eggId, islandId = this.activeIslandId) {
    const egg = this._getStarterEggById(eggId);
    const isl = this._getIslandById(islandId);
    this.state.occupants[isl.id] = {
      kind: 'egg',
      eggId: egg.id,
      shellId: null,
    };
    this._saveState();
    this.eggPickerOpen = false;
    this.viewMode = 'island';
    this.islandSubMode = 'single';
    this.activeIslandId = isl.id;
    this.render();
    this._ensureRafLoop();
    return { islandId: isl.id, eggId: egg.id };
  }

  hatchActiveIslandEgg() {
    const isl = this._getIslandById(this.activeIslandId);
    const occ = this.state.occupants[isl.id];
    if (!occ || occ.kind !== 'egg') return null;

    const egg = this._getStarterEggById(occ.eggId);
    const targetShell = this._getShellById(egg.hatchShellId);

    this.state.occupants[isl.id] = {
      kind: 'shell',
      eggId: null,
      shellId: targetShell.id,
    };
    this.state.firstEggHatched = true;
    if (!this.state.hatchedShellIds.includes(targetShell.id)) {
      this.state.hatchedShellIds.push(targetShell.id);
    }
    this.selectedShellId = targetShell.id;
    this._saveState();

    if (this.app && typeof this.app.selectShell === 'function') {
      this.app.selectShell(targetShell.id);
    }

    this.hatchingInProgress = true;
    this.revealState = {
      island: isl,
      egg,
      shell: targetShell,
    };
    this.render();
    return this.revealState;
  }

  dismissReveal() {
    this.hatchingInProgress = false;
    this.revealState = null;
    this.render();
    if (this.viewMode === 'island' && this.islandSubMode === 'single') {
      this._ensureRafLoop();
    }
  }

  setZoom(nextZoom, opts = {}) {
    const clamped = Math.max(SHELLDEX_MIN_ZOOM, Math.min(SHELLDEX_MAX_ZOOM, Number(nextZoom) || SHELLDEX_DEFAULT_ZOOM));
    const prevTarget = this.cam.targetZoom || SHELLDEX_DEFAULT_ZOOM;
    this.cam.targetZoom = clamped;

    if (typeof opts.anchorX === 'number' && typeof opts.anchorY === 'number' && !opts.resetPan) {
      const stageEl = this.container && this.container.querySelector ? this.container.querySelector('.shelldex-stage-viewport') : null;
      const rect = stageEl ? stageEl.getBoundingClientRect() : { left: 0, top: 0, width: 960, height: 520 };
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = opts.anchorX - cx;
      const dy = opts.anchorY - cy;
      const localX = (dx - this.cam.targetPanX) / prevTarget;
      const localY = (dy - this.cam.targetPanY) / prevTarget;
      this.cam.targetPanX = dx - localX * clamped;
      this.cam.targetPanY = dy - localY * clamped;
      this._clampPan(clamped);
    } else {
      this.cam.targetPanX = 0;
      this.cam.targetPanY = 0;
    }

    if (opts.instant) {
      this.cam.zoom = this.cam.targetZoom;
      this.cam.panX = this.cam.targetPanX;
      this.cam.panY = this.cam.targetPanY;
      this._applyStageTransform(0);
    }
    return this.getCameraState();
  }

  _clampPan(zoomVal) {
    const excess = Math.max(0, zoomVal - SHELLDEX_DEFAULT_ZOOM);
    const maxPanX = excess * 320;
    const maxPanY = excess * 200;
    this.cam.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, this.cam.targetPanX));
    this.cam.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, this.cam.targetPanY));
  }

  getCameraState() {
    return {
      zoom: Number(this.cam.zoom.toFixed(4)),
      targetZoom: Number(this.cam.targetZoom.toFixed(4)),
      minZoom: SHELLDEX_MIN_ZOOM,
      maxZoom: SHELLDEX_MAX_ZOOM,
      defaultZoom: SHELLDEX_DEFAULT_ZOOM,
      panX: Number(this.cam.panX.toFixed(2)),
      panY: Number(this.cam.panY.toFixed(2)),
    };
  }

  getState() {
    return {
      viewMode: this.viewMode,
      islandSubMode: this.islandSubMode,
      selectedShellId: this.selectedShellId,
      activeIslandId: this.activeIslandId,
      firstEggHatched: this.state.firstEggHatched,
      pendingEggCount: this._getPendingEggEntries().length,
      hatchedShellIds: this.state.hatchedShellIds.slice(),
      occupants: { ...this.state.occupants },
      revealActive: Boolean(this.revealState),
      eggPickerOpen: this.eggPickerOpen,
      camera: this.getCameraState(),
    };
  }

  onTabActivated() {
    this.render();
    if (this.viewMode === 'island' && this.islandSubMode === 'single') {
      this._ensureRafLoop();
    }
  }

  update() {
    if (!this.container) return;
    if (this.app && this.app.currentTab === 'tab-shelldex') {
      this.render();
    }
  }

  render() {
    if (!this.container) return;
    const allShells = this._getAllShells();
    const pendingEggs = this._getPendingEggEntries();

    this.container.innerHTML = `
      <div class="shelldex-shell-root">
        ${this._renderTopBar(allShells, pendingEggs)}
        ${this.eggPickerOpen ? this._renderEggCreatorPopover() : ''}
        <div class="shelldex-body">
          ${this.viewMode === 'dex'
            ? this._renderDexView(allShells, pendingEggs)
            : this._renderIslandView(allShells)}
        </div>
        ${this.revealState ? this._renderHatchRevealOverlay() : ''}
      </div>
    `;

    this._bindEvents();
    this._freezeGifCanvas(this.container);
    this._registerStripSprites(this.container);

    if (this.viewMode === 'island' && this.islandSubMode === 'single' && !this.revealState) {
      this._applyStageTransform(0);
      this._ensureRafLoop();
    } else {
      this._stopRafLoop();
    }
  }

  _renderTopBar(allShells, pendingEggs) {
    const eggBadge = pendingEggs.length > 0
      ? `<span class="shelldex-egg-pill" data-action="jump-first-egg" title="View incubating egg on Floating Island">${pendingEggs.length} Egg</span>`
      : '';

    return `
      <header class="shelldex-header">
        <div class="shelldex-title-cluster">
          <h2 class="shelldex-title">Shelldex</h2>
          <span class="shelldex-count-pill" id="shelldexTotalBadge">${allShells.length}</span>
          ${eggBadge}
        </div>

        <div class="shelldex-header-controls">
          <div class="shelldex-mode-switch" role="tablist" aria-label="Shelldex View Mode">
            <button
              type="button"
              class="shelldex-mode-btn ${this.viewMode === 'dex' ? 'is-active' : ''}"
              data-shelldex-mode="dex"
              aria-selected="${this.viewMode === 'dex' ? 'true' : 'false'}"
            >
              <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path fill-rule="evenodd" d="M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z" clip-rule="evenodd"/>
              </svg>
              <span>Dex</span>
            </button>
            <button
              type="button"
              class="shelldex-mode-btn ${this.viewMode === 'island' ? 'is-active' : ''}"
              data-shelldex-mode="island"
              aria-selected="${this.viewMode === 'island' ? 'true' : 'false'}"
            >
              <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm0 8.625a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Z" clip-rule="evenodd"/>
              </svg>
              <span>Islands</span>
            </button>
          </div>

          <button
            type="button"
            class="shelldex-new-egg-btn ${this.eggPickerOpen ? 'is-active' : ''}"
            id="btnShelldexNewEgg"
            title="Place a new onboarding egg on an island or forge a custom shell"
          >
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2.5c-4.2 0-7.5 5.4-7.5 11.2 0 4.3 3.2 7.8 7.5 7.8s7.5-3.5 7.5-7.8C19.5 7.9 16.2 2.5 12 2.5Z"/>
            </svg>
            <span>+ New Egg</span>
          </button>
        </div>
      </header>
    `;
  }

  _renderEggCreatorPopover() {
    const activeIsl = this._getIslandById(this.activeIslandId);
    return `
      <div class="shelldex-egg-popover" id="shelldexEggPopover" role="dialog" aria-label="Create New Egg">
        <div class="shelldex-egg-popover-head">
          <div class="shelldex-egg-popover-titles">
            <span class="shelldex-popover-title">Nurture a New Egg</span>
            <span class="shelldex-popover-sub">Placed on ${escapeHtml(activeIsl.name)} · Click to hatch into a GhostShell</span>
          </div>
          <button type="button" class="shelldex-popover-close" data-action="close-egg-popover" aria-label="Close">✕</button>
        </div>

        <div class="shelldex-starter-egg-row">
          ${SHELLDEX_STARTER_EGGS.map((egg) => {
            const shell = this._getShellById(egg.hatchShellId);
            return `
              <button type="button" class="shelldex-starter-egg-card" data-place-egg="${egg.id}">
                <span class="shelldex-starter-egg-glow" style="background: radial-gradient(circle, ${egg.accent}44 0%, transparent 72%);"></span>
                <img class="shelldex-starter-egg-img" src="${egg.gifUrl}" alt="${escapeHtml(egg.name)}" />
                <span class="shelldex-starter-egg-name">${escapeHtml(egg.name)}</span>
                <span class="shelldex-starter-egg-hint">${escapeHtml(shell.shortName || shell.name)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="shelldex-egg-popover-footer">
          <button type="button" class="shelldex-forge-btn" id="btnShelldexOpenBuildStudio">
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
            </svg>
            <span>Forge Custom Shell in Build Studio</span>
          </button>
        </div>
      </div>
    `;
  }

  _renderDexView(allShells, pendingEggs) {
    const q = this.searchQuery.trim().toLowerCase();
    const filtered = allShells.filter((shell) => {
      const catOk = matchesShelldexCategory(shell.category, this.activeCategory);
      const qOk = !q ||
        (shell.name || '').toLowerCase().includes(q) ||
        (shell.shortName || '').toLowerCase().includes(q) ||
        (shell.category || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    const selected = this._getShellById(this.selectedShellId);
    const selectedIdx = Math.max(0, allShells.findIndex((s) => s.id === selected.id));
    const selectedDexNo = String(selectedIdx + 1).padStart(3, '0');
    const selectedIdle = this._resolveIdleSprite(selected);
    const selectedStripClass = this._stripClassForInfo(selectedIdle);
    const isSelectedDeployed = this.app && typeof this.app.isShellDeployed === 'function'
      ? this.app.isShellDeployed(selected.id)
      : false;
    const homeIsland = this._findHomeIslandForShell(selected.id, selectedIdx);
    const homeOcc = this.state.occupants[homeIsland.id];

    const eggBannerCard = pendingEggs.length > 0 && !q && this.activeCategory === 'All'
      ? pendingEggs.slice(0, 1).map(({ island, egg }) => `
          <button type="button" class="dex-specimen-card is-egg-entry" data-dex-egg-island="${island.id}">
            <span class="dex-card-num">#000</span>
            <div class="dex-card-sprite-box">
              <img class="dex-hover-img" src="${egg.gifUrl}" alt="${escapeHtml(egg.name)}" />
            </div>
            <div class="dex-card-foot">
              <span class="dex-card-name">Mystery Egg</span>
              <span class="dex-card-hover-meta">Hatch on ${escapeHtml(island.name)}</span>
            </div>
          </button>
        `).join('')
      : '';

    const cardsHtml = filtered.map((shell) => {
      const idx = allShells.findIndex((s) => s.id === shell.id);
      const dexNum = String(idx + 1).padStart(3, '0');
      const rest = this._resolveRestSprite(shell);
      const idle = this._resolveIdleSprite(shell);
      const fallbackUrl = getHoverIdleFallbackUrl(shell);
      const stripClass = this._stripClassForInfo(idle);
      const isSelected = shell.id === selected.id;
      const isDeployed = this.app && typeof this.app.isShellDeployed === 'function'
        ? this.app.isShellDeployed(shell.id)
        : false;
      return `
        <div
          class="dex-specimen-card ${isSelected ? 'is-selected' : ''} ${isDeployed ? 'is-deployed' : ''}"
          data-dex-shell="${escapeHtml(shell.id)}"
          role="button"
          tabindex="0"
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          <span class="dex-card-num">#${dexNum}</span>
          ${isDeployed ? '<span class="dex-live-dot" title="Deployed"></span>' : ''}
          <div class="dex-card-sprite-box">
            <canvas class="dex-rest-canvas" aria-hidden="true"></canvas>
            <img
              class="dex-rest-img"
              src="${rest.url}"
              data-fallback-src="${escapeHtml(fallbackUrl)}"
              data-needs-freeze="${rest.needsCanvasFreeze ? 'true' : 'false'}"
              alt="${escapeHtml(shell.shortName || shell.name)}"
              loading="lazy"
            />
            <img
              class="dex-hover-img ${stripClass}"
              src="${idle.url}"
              data-fallback-src="${escapeHtml(fallbackUrl)}"
              alt="${escapeHtml(shell.shortName || shell.name)} idle"
              loading="lazy"
            />
          </div>
          <div class="dex-card-foot">
            <span class="dex-card-name">${escapeHtml(shell.shortName || shell.name)}</span>
            <span class="dex-card-hover-meta">${escapeHtml(shell.category || 'Shell')}</span>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="shelldex-dex-layout">
        <div class="shelldex-dex-main">
          <div class="shelldex-dex-toolbar">
            <div class="shelldex-search-wrap">
              <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5ZM2.25 10.5a8.25 8.25 0 1 1 14.59 5.28l4.69 4.69a.75.75 0 1 1-1.06 1.06l-4.69-4.69A8.25 8.25 0 0 1 2.25 10.5Z" clip-rule="evenodd"/>
              </svg>
              <input
                type="text"
                class="shelldex-search-input"
                id="shelldexSearchInput"
                placeholder="Search specimens..."
                value="${escapeHtml(this.searchQuery)}"
              />
            </div>

            <div class="shelldex-cat-pills">
              ${SHELLDEX_CATEGORIES.map((cat) => `
                <button
                  type="button"
                  class="shelldex-cat-pill ${cat.id === this.activeCategory ? 'is-active' : ''}"
                  data-dex-cat="${escapeHtml(cat.id)}"
                >${escapeHtml(cat.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="shelldex-dex-grid" id="shelldexDexGrid">
            ${eggBannerCard}
            ${cardsHtml || '<div class="shelldex-empty-note">No matching GhostShell specimens.</div>'}
          </div>
        </div>

        <aside class="shelldex-inspector" id="shelldexInspector" aria-label="Specimen Inspector">
          <div class="shelldex-inspector-stage">
            <span class="shelldex-inspector-aura" style="background: radial-gradient(circle, ${homeIsland.accent}44 0%, transparent 72%);"></span>
            <img
              class="shelldex-inspector-sprite ${selectedStripClass}"
              src="${selectedIdle.url}"
              data-fallback-src="${escapeHtml(getHoverIdleFallbackUrl(selected))}"
              alt="${escapeHtml(selected.name)}"
            />
          </div>

          <div class="shelldex-inspector-meta">
            <div class="shelldex-inspector-id-row">
              <span class="shelldex-inspector-num">#${selectedDexNo}</span>
              <span class="shelldex-inspector-cat">${escapeHtml(selected.category || 'Companion')}</span>
            </div>
            <h3 class="shelldex-inspector-name">${escapeHtml(selected.name)}</h3>
            <p class="shelldex-inspector-quote">"${escapeHtml(selected.quote || 'Ready for deployment.')}"</p>
            <p class="shelldex-inspector-bio">${escapeHtml(selected.bio || '')}</p>
          </div>

          <button
            type="button"
            class="shelldex-inspector-island-link"
            data-jump-island="${homeIsland.id}"
            title="Inspect on ${escapeHtml(homeIsland.name)}"
          >
            <img class="shelldex-island-mini-thumb" src="${homeIsland.scapeUrl}" alt="${escapeHtml(homeIsland.name)}" />
            <div class="shelldex-island-mini-copy">
              <span class="shelldex-island-mini-label">Habitat Island</span>
              <span class="shelldex-island-mini-name">${escapeHtml(homeIsland.name)} ${homeOcc && homeOcc.kind === 'egg' ? '· Egg Ready' : ''}</span>
            </div>
            <span class="shelldex-island-mini-arrow">→</span>
          </button>

          <div class="shelldex-inspector-actions">
            <button type="button" class="shelldex-primary-btn ${isSelectedDeployed ? 'is-deployed' : ''}" id="btnDexDeployShell">
              ${isSelectedDeployed ? 'Recall Shell' : 'Deploy Shell'}
            </button>
            <button type="button" class="shelldex-secondary-btn" id="btnDexViewIsland" data-jump-island="${homeIsland.id}">
              Island View
            </button>
            <button type="button" class="shelldex-secondary-btn" id="btnDexOpenCard">
              Card
            </button>
          </div>
        </aside>
      </div>
    `;
  }

  _renderIslandView() {
    if (this.islandSubMode === 'gallery') {
      return this._renderIslandGalleryGrid();
    }
    return this._renderSingleIslandStage();
  }

  _renderSingleIslandStage() {
    const isl = this._getIslandById(this.activeIslandId);
    const occ = this.state.occupants[isl.id] || { kind: 'shell', shellId: isl.defaultShellId };
    const isEgg = occ.kind === 'egg';
    const egg = isEgg ? this._getStarterEggById(occ.eggId) : null;
    const shell = !isEgg ? this._getShellById(occ.shellId || isl.defaultShellId) : null;
    const idleInfo = shell ? this._resolveIdleSprite(shell) : null;
    const stripClass = this._stripClassForInfo(idleInfo);
    const isDeployed = shell && this.app && typeof this.app.isShellDeployed === 'function'
      ? this.app.isShellDeployed(shell.id)
      : false;

    const vesselMarkup = isEgg
      ? `
        <button
          type="button"
          class="shelldex-island-vessel is-egg"
          id="shelldexActiveVessel"
          style="left: ${isl.anchor.x}%; top: ${isl.anchor.y}%;"
          title="${escapeHtml(egg.name)} — Click to Hatch"
        >
          <span class="shelldex-vessel-aura" style="background: radial-gradient(circle, ${egg.accent}88 0%, transparent 72%);"></span>
          <span class="shelldex-vessel-shadow"></span>
          <img class="shelldex-vessel-img" src="${egg.gifUrl}" alt="${escapeHtml(egg.name)}" draggable="false" />
          <span class="shelldex-vessel-hover-tip">Click to Hatch ${escapeHtml(egg.name)}</span>
        </button>
      `
      : `
        <button
          type="button"
          class="shelldex-island-vessel is-shell"
          id="shelldexActiveVessel"
          style="left: ${isl.anchor.x}%; top: ${isl.anchor.y}%;"
          title="${escapeHtml(shell.name)} — Click to Inspect"
        >
          <span class="shelldex-vessel-aura" style="background: radial-gradient(circle, ${isl.accent}66 0%, transparent 72%);"></span>
          <span class="shelldex-vessel-shadow"></span>
          <img class="shelldex-vessel-img ${stripClass}" src="${idleInfo.url}" alt="${escapeHtml(shell.name)}" draggable="false" />
          <span class="shelldex-vessel-hover-tip">${escapeHtml(shell.shortName || shell.name)}</span>
        </button>
      `;

    return `
      <div class="shelldex-island-stage-wrap">
        <div class="shelldex-stage-viewport" id="shelldexStageViewport">
          <div class="shelldex-stage-frame" id="shelldexStageFrame">
            <div class="shelldex-stage-parallax" id="shelldexStageParallax">
              <img class="shelldex-stage-scape" src="${isl.scapeUrl}" alt="${escapeHtml(isl.name)}" draggable="false" />
              <canvas class="shelldex-firefly-canvas" id="shelldexFireflyCanvas"></canvas>
              <div class="shelldex-vessel-layer">
                ${vesselMarkup}
              </div>
            </div>
          </div>

          <div class="shelldex-island-dock">
            <button type="button" class="shelldex-dock-icon-btn" data-action="prev-island" aria-label="Previous Island" title="Previous Island ([)">‹</button>
            <span class="shelldex-dock-island-name" id="shelldexIslandTitle">${escapeHtml(isl.name)}</span>
            <button type="button" class="shelldex-dock-icon-btn" data-action="next-island" aria-label="Next Island" title="Next Island (])">›</button>

            <span class="shelldex-dock-sep" aria-hidden="true"></span>

            <button type="button" class="shelldex-dock-pill-btn" data-action="open-gallery" title="Open All Islands Gallery Grid">
              <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path fill-rule="evenodd" d="M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z" clip-rule="evenodd"/>
              </svg>
              <span>Gallery</span>
            </button>

            ${isEgg
              ? `<button type="button" class="shelldex-dock-accent-btn" id="btnDockHatchEgg">Hatch Egg</button>`
              : `<button type="button" class="shelldex-dock-pill-btn ${isDeployed ? 'is-deployed' : ''}" id="btnDockDeployShell">${isDeployed ? 'Recall' : 'Deploy'}</button>`
            }
          </div>
        </div>
      </div>
    `;
  }

  _renderIslandGalleryGrid() {
    // Strictly zero text on gallery tiles — just feathered floating islands + eggs/shells
    const tilesHtml = SHELLDEX_ISLANDS.map((isl) => {
      const occ = this.state.occupants[isl.id] || { kind: 'shell', shellId: isl.defaultShellId };
      const isEgg = occ.kind === 'egg';
      const egg = isEgg ? this._getStarterEggById(occ.eggId) : null;
      const shell = !isEgg ? this._getShellById(occ.shellId || isl.defaultShellId) : null;
      const idleInfo = shell ? this._resolveIdleSprite(shell) : null;
      const stripClass = this._stripClassForInfo(idleInfo);
      const isActive = isl.id === this.activeIslandId;

      return `
        <button
          type="button"
          class="shelldex-gallery-tile ${isActive ? 'is-active' : ''}"
          data-gallery-island="${isl.id}"
          aria-label="${escapeHtml(isl.name)}"
        >
          <img class="shelldex-gallery-scape" src="${isl.scapeUrl}" alt="" draggable="false" />
          <img
            class="shelldex-gallery-vessel ${isEgg ? 'is-egg' : 'is-shell'} ${stripClass}"
            src="${isEgg ? egg.gifUrl : idleInfo.url}"
            style="left: ${isl.anchor.x}%; top: ${isl.anchor.y}%;"
            alt=""
            draggable="false"
          />
        </button>
      `;
    }).join('');

    return `
      <div class="shelldex-gallery-wrap">
        <div class="shelldex-gallery-grid" id="shelldexGalleryGrid">
          ${tilesHtml}
        </div>
        <div class="shelldex-gallery-bar">
          <button type="button" class="shelldex-dock-pill-btn" data-action="close-gallery">Single Island</button>
        </div>
      </div>
    `;
  }

  _renderHatchRevealOverlay() {
    const { island, egg, shell } = this.revealState;
    const idleInfo = this._resolveIdleSprite(shell);
    const stripClass = this._stripClassForInfo(idleInfo);

    return `
      <div class="shelldex-reveal-overlay" id="shelldexRevealOverlay" role="dialog" aria-label="Shell Hatched">
        <div class="shelldex-reveal-bloom" style="background: radial-gradient(circle, rgba(255,255,255,0.28) 0%, ${egg.accent}66 34%, transparent 72%);"></div>
        <div class="shelldex-reveal-content">
          <div class="shelldex-reveal-sprite-stage">
            <img class="shelldex-reveal-sprite ${stripClass}" src="${idleInfo.url}" alt="${escapeHtml(shell.name)}" />
          </div>
          <span class="shelldex-reveal-eyebrow">${escapeHtml(island.name)} · Awakened</span>
          <h3 class="shelldex-reveal-title">${escapeHtml(shell.name)}</h3>
          <p class="shelldex-reveal-sub">${escapeHtml(shell.quote || 'Joined your GhostShell Shelldex.')}</p>
          <div class="shelldex-reveal-actions">
            <button type="button" class="shelldex-primary-btn" id="btnRevealDeploy">Deploy to Desktop</button>
            <button type="button" class="shelldex-secondary-btn" id="btnRevealInspect">Inspect in Dex</button>
            <button type="button" class="shelldex-secondary-btn" id="btnRevealContinue">Continue</button>
          </div>
        </div>
      </div>
    `;
  }

  _bindEvents() {
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;

    this.container.querySelectorAll('[data-shelldex-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setViewMode(btn.getAttribute('data-shelldex-mode'));
      });
    });

    const newEggBtn = this.container.querySelector('#btnShelldexNewEgg');
    if (newEggBtn) {
      newEggBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.eggPickerOpen = !this.eggPickerOpen;
        this.render();
      });
    }

    const closeEggBtn = this.container.querySelector('[data-action="close-egg-popover"]');
    if (closeEggBtn) {
      closeEggBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.eggPickerOpen = false;
        this.render();
      });
    }

    this.container.querySelectorAll('[data-place-egg]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.placeNewEgg(btn.getAttribute('data-place-egg'), this.activeIslandId);
      });
    });

    const openBuildBtn = this.container.querySelector('#btnShelldexOpenBuildStudio');
    if (openBuildBtn) {
      openBuildBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.eggPickerOpen = false;
        this.render();
        if (this.app && this.app.buildStudio) {
          if (typeof this.app.buildStudio.show === 'function') this.app.buildStudio.show();
          else if (typeof this.app.buildStudio.open === 'function') this.app.buildStudio.open();
        }
      });
    }

    this.container.querySelectorAll('[data-action="jump-first-egg"], [data-dex-egg-island]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = btn.getAttribute('data-dex-egg-island');
        if (targetId) {
          this.selectIsland(targetId, true);
        } else {
          const pending = this._getPendingEggEntries();
          this.selectIsland(pending.length ? pending[0].island.id : SHELLDEX_ISLANDS[0].id, true);
        }
      });
    });

    const searchInput = this.container.querySelector('#shelldexSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value || '';
        const caret = e.target.selectionStart || this.searchQuery.length;
        this.render();
        const fresh = this.container.querySelector('#shelldexSearchInput');
        if (fresh) {
          fresh.focus();
          try { fresh.setSelectionRange(caret, caret); } catch (_) {}
        }
      });
    }

    this.container.querySelectorAll('[data-dex-cat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.activeCategory = btn.getAttribute('data-dex-cat') || 'All';
        this.render();
      });
    });

    this.container.querySelectorAll('[data-dex-shell]').forEach((card) => {
      const activate = () => {
        this.selectedShellId = card.getAttribute('data-dex-shell');
        this.render();
      };
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        activate();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    this.container.querySelectorAll('[data-jump-island]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectIsland(btn.getAttribute('data-jump-island'), true);
      });
    });

    const deployDexBtn = this.container.querySelector('#btnDexDeployShell');
    if (deployDexBtn) {
      deployDexBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.app && typeof this.app.selectShell === 'function') {
          this.app.selectShell(this.selectedShellId);
        }
        if (this.app && typeof this.app.toggleShellDeployment === 'function') {
          this.app.toggleShellDeployment(this.selectedShellId);
        }
      });
    }

    const openCardBtn = this.container.querySelector('#btnDexOpenCard');
    if (openCardBtn) {
      openCardBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(this.selectedShellId, 'tab-shelldex');
        }
      });
    }

    const prevIslBtn = this.container.querySelector('[data-action="prev-island"]');
    if (prevIslBtn) {
      prevIslBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cycleIsland(-1);
      });
    }
    const nextIslBtn = this.container.querySelector('[data-action="next-island"]');
    if (nextIslBtn) {
      nextIslBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cycleIsland(1);
      });
    }
    const openGalBtn = this.container.querySelector('[data-action="open-gallery"]');
    if (openGalBtn) {
      openGalBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setIslandSubMode('gallery');
      });
    }
    const closeGalBtn = this.container.querySelector('[data-action="close-gallery"]');
    if (closeGalBtn) {
      closeGalBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setIslandSubMode('single');
      });
    }

    this.container.querySelectorAll('[data-gallery-island]').forEach((tile) => {
      tile.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectIsland(tile.getAttribute('data-gallery-island'), true);
      });
    });

    const activeVesselBtn = this.container.querySelector('#shelldexActiveVessel');
    const dockHatchBtn = this.container.querySelector('#btnDockHatchEgg');
    if (activeVesselBtn) {
      activeVesselBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const occ = this.state.occupants[this.activeIslandId];
        if (occ && occ.kind === 'egg') {
          this.hatchActiveIslandEgg();
        } else if (occ && occ.shellId) {
          this.selectedShellId = occ.shellId;
          this.setViewMode('dex');
        }
      });
    }
    if (dockHatchBtn) {
      dockHatchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hatchActiveIslandEgg();
      });
    }

    const dockDeployBtn = this.container.querySelector('#btnDockDeployShell');
    if (dockDeployBtn) {
      dockDeployBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const occ = this.state.occupants[this.activeIslandId];
        const sid = (occ && occ.shellId) || this.selectedShellId;
        if (this.app && typeof this.app.selectShell === 'function') this.app.selectShell(sid);
        if (this.app && typeof this.app.toggleShellDeployment === 'function') this.app.toggleShellDeployment(sid);
      });
    }

    const revDeployBtn = this.container.querySelector('#btnRevealDeploy');
    if (revDeployBtn && this.revealState) {
      revDeployBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sid = this.revealState.shell.id;
        this.dismissReveal();
        if (this.app && typeof this.app.selectShell === 'function') this.app.selectShell(sid);
        if (this.app && typeof this.app.toggleShellDeployment === 'function') {
          await this.app.toggleShellDeployment(sid);
        }
      });
    }
    const revInspectBtn = this.container.querySelector('#btnRevealInspect');
    if (revInspectBtn && this.revealState) {
      revInspectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedShellId = this.revealState.shell.id;
        this.revealState = null;
        this.hatchingInProgress = false;
        this.setViewMode('dex');
      });
    }
    const revContinueBtn = this.container.querySelector('#btnRevealContinue');
    if (revContinueBtn) {
      revContinueBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dismissReveal();
      });
    }

    const viewport = this.container.querySelector('#shelldexStageViewport');
    if (viewport) {
      viewport.addEventListener('wheel', (ev) => {
        if (this.viewMode !== 'island' || this.islandSubMode !== 'single' || this.revealState) return;
        ev.preventDefault();
        const normDelta = ev.deltaMode === 1 ? ev.deltaY * 32 : (ev.deltaMode === 2 ? ev.deltaY * 400 : ev.deltaY);
        const factor = Math.exp(-normDelta * 0.00165);
        this.setZoom(this.cam.targetZoom * factor, { anchorX: ev.clientX, anchorY: ev.clientY });
      }, { passive: false });

      viewport.addEventListener('dblclick', (ev) => {
        if (ev.target && ev.target.closest('.shelldex-island-dock, .shelldex-island-vessel')) return;
        this.setZoom(SHELLDEX_DEFAULT_ZOOM, { resetPan: true });
      });

      viewport.addEventListener('pointerdown', (ev) => {
        if (ev.target && ev.target.closest('.shelldex-island-dock, .shelldex-island-vessel')) return;
        this._dragPan = {
          startX: ev.clientX,
          startY: ev.clientY,
          basePanX: this.cam.targetPanX,
          basePanY: this.cam.targetPanY,
          moved: false,
        };
      });

      viewport.addEventListener('pointermove', (ev) => {
        if (this._dragPan) {
          const dx = ev.clientX - this._dragPan.startX;
          const dy = ev.clientY - this._dragPan.startY;
          if (!this._dragPan.moved && Math.hypot(dx, dy) > 4) {
            this._dragPan.moved = true;
            viewport.classList.add('is-panning');
          }
          if (this._dragPan.moved) {
            this.cam.targetPanX = this._dragPan.basePanX + dx;
            this.cam.targetPanY = this._dragPan.basePanY + dy;
            this._clampPan(this.cam.targetZoom);
            return;
          }
        }
        const rect = viewport.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = Math.max(-0.5, Math.min(0.5, (ev.clientX - rect.left) / rect.width - 0.5));
        const ny = Math.max(-0.5, Math.min(0.5, (ev.clientY - rect.top) / rect.height - 0.5));
        this.cam.targetTiltY = nx * 8.5;
        this.cam.targetTiltX = 6.5 - ny * 5.2;
      });

      viewport.addEventListener('pointerleave', () => {
        this.cam.targetTiltY = 0;
        this.cam.targetTiltX = 6.5;
      });
    }

    if (!this._boundGlobalEvents && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._boundGlobalEvents = true;
      const stopPan = () => {
        this._dragPan = null;
        const vp = this.container && this.container.querySelector ? this.container.querySelector('#shelldexStageViewport') : null;
        if (vp) vp.classList.remove('is-panning');
      };
      window.addEventListener('pointerup', stopPan);
      window.addEventListener('pointercancel', stopPan);
      window.addEventListener('keydown', (e) => {
        if (!this.app || this.app.currentTab !== 'tab-shelldex') return;
        if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (this.viewMode === 'island' && this.islandSubMode === 'single') {
          if (e.key === '[') this.cycleIsland(-1);
          else if (e.key === ']') this.cycleIsland(1);
        }
      });
    }
  }

  _applyStageTransform(elapsedSec) {
    const frameEl = this.container && this.container.querySelector ? this.container.querySelector('#shelldexStageFrame') : null;
    if (!frameEl) return;
    const floatY = Math.sin(elapsedSec * 0.85) * 4.2;
    frameEl.style.transform = `perspective(1200px) translate3d(${this.cam.panX.toFixed(2)}px, ${(this.cam.panY + floatY).toFixed(2)}px, 0) rotateX(${this.cam.tiltX.toFixed(2)}deg) rotateY(${this.cam.tiltY.toFixed(2)}deg) scale(${this.cam.zoom.toFixed(4)})`;
  }

  _drawFireflies(elapsedSec) {
    const canvas = this.container && this.container.querySelector ? this.container.querySelector('#shelldexFireflyCanvas') : null;
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 640));
    const h = Math.max(135, Math.round(rect.height || 360));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const isl = this._getIslandById(this.activeIslandId);
    const col = isl.fireflyColor || '#86efac';
    for (const p of this._particles) {
      const px = ((p.x + Math.sin(elapsedSec * p.speed + p.phase) * 0.03) * w);
      const py = ((p.y + Math.cos(elapsedSec * p.speed * 0.8 + p.phase) * 0.04) * h);
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedSec * 2.1 + p.phase));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  stepFrame(dt = 0.016) {
    if (this.viewMode !== 'island' || this.islandSubMode !== 'single') return;
    const safeDt = Math.min(0.08, Math.max(0.001, Number(dt) || 0.016));
    const damp = Math.min(1, safeDt * 7.5);
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * damp;
    this.cam.panX += (this.cam.targetPanX - this.cam.panX) * damp;
    this.cam.panY += (this.cam.targetPanY - this.cam.panY) * damp;
    this.cam.tiltX += (this.cam.targetTiltX - this.cam.tiltX) * Math.min(1, safeDt * 5.5);
    this.cam.tiltY += (this.cam.targetTiltY - this.cam.tiltY) * Math.min(1, safeDt * 5.5);
    this._lastTs += safeDt;
    this._applyStageTransform(this._lastTs);
    this._drawFireflies(this._lastTs);
  }

  _ensureRafLoop() {
    if (this._rafId !== null || typeof requestAnimationFrame !== 'function') return;
    let prev = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now) => {
      if (this.viewMode !== 'island' || this.islandSubMode !== 'single' || (this.app && this.app.currentTab && this.app.currentTab !== 'tab-shelldex')) {
        this._rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) * 0.001));
      prev = now;
      this.stepFrame(dt);
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _stopRafLoop() {
    if (this._rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
    }
    this._rafId = null;
  }
}

if (typeof module !== 'undefined') {
  module.exports = {
    ShelldexComponent,
    SHELLDEX_ISLANDS,
    SHELLDEX_STARTER_EGGS,
    SHELLDEX_DEFAULT_ZOOM,
    SHELLDEX_MIN_ZOOM,
    SHELLDEX_MAX_ZOOM,
  };
}
if (typeof window !== 'undefined') {
  window.ShelldexComponent = ShelldexComponent;
}
