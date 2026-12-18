const DexLibrary = typeof ShellLibrary !== 'undefined' ? ShellLibrary
  : (typeof require === 'function' ? require('../shell_library.js') : null);

/**
 * GhostShell OSS — Shelldex Component
 *
 *  1. Collection (`dex`): filter the full catalog, then open a shell to
 *     explore its habitat or step through just the matching results.
 *  2. Floating Island View (`island`):
 *     - Single Island diorama with cursor-anchored mouse-wheel zoom (0.45x–2.40x),
 *       drag-pan, ambient fireflies canvas, island rotation, `+ New Egg` onboarding creator,
 *       and five replayable hatch scenes for the starter companions.
 *     - Zero-text Gallery Grid (`gallery`) showcasing all 6 feathered floating islands
 *       with their inhabiting companions or incubating eggs.
 *
 * Strictly enforces GhostShell zero-border liquid-glass styling and raw base animations.
 */

const dexIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

const dexHatch = typeof SHELLDEX_HATCH !== 'undefined' ? SHELLDEX_HATCH : require('./shelldex_hatch.js');
const dexEggs = typeof EggArt !== 'undefined' ? EggArt : require('./egg_art.js');

const SHELLDEX_STORAGE_KEY = 'ghostshell_shelldex_v1';
const SHELLDEX_BACKS = ['Eclipse', 'Riemann', 'Pearl'];
const SHELLDEX_DEFAULT_ZOOM = 0.86;
const SHELLDEX_MIN_ZOOM = 0.45;
const SHELLDEX_MAX_ZOOM = 2.40;

// The Deploy preview aligns sprite feet to stageFloor (% of the full artwork).
// The Shelldex camera and egg markers keep their own anchor.
const SHELLDEX_ISLANDS = Object.freeze([
  {
    id: 'yggdrasil_nocturne',
    name: 'Yggdrasil Nocturne',
    scapeUrl: 'assets/shelldex/scapes/yggdrasil_clearing_pixel.webp',
    anchor: { x: 50, y: 69 },
    stageFloor: 73,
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
    stageFloor: 73,
    accent: '#38BDF8',
    fireflyColor: '#7dd3fc',
    defaultShellId: 'orbi_pink_shimeji',
  },
  {
    id: 'sakura_falls',
    name: 'Sakura Falls',
    scapeUrl: 'assets/shelldex/scapes/sakura_waterfall_shrine_pixel.webp',
    anchor: { x: 50, y: 68 },
    stageFloor: 76,
    accent: '#F472B6',
    fireflyColor: '#fbcfe8',
    defaultShellId: 'starlight_witch_shimeji',
  },
  {
    id: 'aurora_citadel',
    name: 'Aurora Citadel',
    scapeUrl: 'assets/shelldex/scapes/aurora_glacier_citadel_pixel.webp',
    anchor: { x: 50, y: 67 },
    stageFloor: 65,
    accent: '#60A5FA',
    fireflyColor: '#bae6fd',
    defaultShellId: 'orbi_navy_shimeji',
  },
  {
    id: 'astral_library',
    name: 'Astral Library',
    scapeUrl: 'assets/shelldex/scapes/celestial_library_courtyard_pixel.webp',
    anchor: { x: 50, y: 68 },
    stageFloor: 68,
    accent: '#A855F7',
    fireflyColor: '#ddd6fe',
    defaultShellId: 'antigravity_shimeji',
  },
  {
    id: 'kintsugi_forge',
    name: 'Kintsugi Forge',
    scapeUrl: 'assets/shelldex/scapes/volcanic_kintsugi_forge_pixel.webp',
    anchor: { x: 50, y: 69 },
    stageFloor: 63,
    accent: '#F59E0B',
    fireflyColor: '#fde68a',
    defaultShellId: 'cyra_shimeji',
  },
]);

const dexForms = typeof namedPackForm === 'function'
  ? { namedPackForm, packForm } : require('../data.js');
const dexStyles = globalThis.ShellVariants || require('../../../../shared/desktop/shell_variants.js');
const dexRoster = typeof ShellRoster !== 'undefined' ? ShellRoster : require('../shell_roster.js');
// These local eggs have their own reveal cels and keep stable save IDs.
const pastoralEggs = [
  { id: 'nightbud', name: 'Nightbud', art: 'nightbud', scene: 'grove', accent: '#92D7F4',
    hatchShellId: 'nightlight_pastoral_hd_shimeji', greeting: 'I heard you through the shell.' },
  { id: 'snowdrop', name: 'Snowdrop', art: 'snowdrop', scene: 'blossom', accent: '#FFCE89',
    hatchShellId: 'milk_pastoral_hd_shimeji', greeting: 'Did I sleep through breakfast?' },
];
// Dedicated save IDs keep the original eggs hatchable even after a pack changes.
const hdEggs = [
  { id:'lunar_signal', name:'Lucy', art:'moonwell', scene:'stars', accent:'#ADA4FF',
    hatchShellId:dexRoster.starters.lucy, greeting:'I know a quiet spot where we can see the moon.' },
  { id:'thorn_princess', name:'Yor', art:'north-star', scene:'rose', accent:'#2DD4BF',
    hatchShellId:dexRoster.starters.yor, greeting:'Oh! I picked this rose for you.' },
  { id:'darling', name:'Zero Two', art:'aurora-fold', scene:'blossom', accent:'#FFAAC6',
    hatchShellId:dexRoster.starters.zero, greeting:'There you are, darling.' },
];
const snowBlossom = {
  id: 'snow_blossom', name: 'Nezuko', art: 'snowdrop', scene: 'blossom', accent: '#ff949b',
  hatchShellId: 'nezuko_snow_blossom_3x_shimeji', greeting: 'Mm-hmm!',
  islandArt: 'candy_reindeer', sceneName: 'Snow Blossoms',
};
const SHELLDEX_STARTER_EGGS = Object.freeze([
  {
    id: 'jade_kintsugi',
    name: 'Jade', art: 'north-star',
    scene: 'grove',
    greeting: 'I could hear you from inside.',
    hatchShellId: 'ghostshell_shimeji',
    accent: '#2DD4BF',
  },
  {
    id: 'midnight_rose',
    name: 'Iolite', art: 'moonwell',
    scene: 'rose',
    greeting: 'Oh! I picked this one for you.',
    hatchShellId: 'yor_plugsuit_hd_shimeji',
    accent: '#ADA4FF',
  },
  {
    id: 'obsidian_rune',
    name: 'Rose Opal', art: 'aurora-fold',
    scene: 'blossom',
    greeting: 'I saved my very first snowflake for you.',
    hatchShellId: 'orbi_pink_shimeji',
    accent: '#FFAAC6',
  },
  {
    id: 'starlight_prism',
    name: 'Onyx', art: 'tidal-gold', scene: 'tide',
    greeting: 'You caught me! I’m still figuring out gravity.',
    hatchShellId: 'antigravity_shimeji',
    accent: '#B0C9DF',
  },
  {
    id: 'first_light', name: 'Cinnabar', art: 'first-light', scene: 'sun',
    greeting: 'I saved the first ray of sun for you.',
    hatchShellId: 'ghostshell_shimeji', accent: '#FFB870',
  },
  // The built-in Iolite egg has a distinct save id. Removing an installed
  // pack must never turn an existing Iolite egg into another shell.
  {
    id: 'moonwell', name: 'Iolite', art: 'moonwell', scene: 'stars',
    greeting: 'I followed the stars all the way here.',
    hatchShellId: 'orbi_pink_shimeji', accent: '#ADA4FF',
  },
  ...hdEggs,
  ...pastoralEggs,
  snowBlossom,
]);

const dexPrints = typeof SHELLDEX_PRINTS !== 'undefined'
  ? SHELLDEX_PRINTS
  : require('./shelldex_prints.js');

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

function renderEggArt(egg, className, label = '') {
  return dexEggs.render(egg.art, className, escapeHtml(label));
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
  const rawList = (fromApp || fromWin || fromData || []).filter(s => s && !dexRoster.isArchived(s.id));
  const isAvail = (typeof window !== 'undefined' && typeof window.isCompanionAssetAvailable === 'function')
    ? window.isCompanionAssetAvailable
    : ((typeof require !== 'undefined')
        ? (() => { try { return require('../data.js').isCompanionAssetAvailable; } catch (_) { return null; } })()
        : null);
  const filteredRaw = isAvail ? rawList.filter((s) => s && isAvail(s)) : rawList;
  const list = (filteredRaw.length ? filteredRaw : rawList).slice();
  list.sort(dexRoster.featuredFirst);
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
    'Anime Legends': ['Anime Legends', 'Straw Hat Pirates', 'Adventures', 'Magic & Academy', 'Legends & Knights', 'Cosmic & Mythic', 'Fantasy'],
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
    this.selectedShellId = dexRoster.resolve(app?.currentShellId) || 'ghostshell_shimeji';
    this.activeIslandId = SHELLDEX_ISLANDS[0].id;
    this.eggPickerOpen = false;
    this.showAllEggs = false;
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
    this.motionPreference = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.motionPreference?.addEventListener?.('change', () => {
      const dialog = this.container?.querySelector?.('#dexDetails[open]');
      if (dialog) {
        if (this.motionPreference.matches) {
          this._stopGreeting?.();
          dialog.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
        }
        const shell = this._getShellById(this.selectedShellId);
        this._setPrintMotion(dialog.querySelector('.dex-print'), shell);
        if (globalThis.Growth?.get(shell)) this._growthPortrait(dialog, shell, this._edition(shell));
      }
      this._stopRafLoop();
      if (this.viewMode === 'island' && this.islandSubMode === 'single') this._ensureRafLoop();
    });
  }

  _defaultState() {
    const occupants = {};
    for (const isl of SHELLDEX_ISLANDS) {
      if (isl.starterEggId) {
        occupants[isl.id] = {
          kind: 'egg',
          eggId: isl.starterEggId,
          choicePending: true,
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
      cardBack: SHELLDEX_BACKS[0],
      firstEggHatched: false,
      nextHatch: 0,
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
        const saved = mergedOccupants[isl.id];
        if (saved?.kind === 'shell') {
          const shellId = dexRoster.resolve(saved.shellId);
          mergedOccupants[isl.id] = shellId ? { ...saved, shellId } : fallback.occupants[isl.id];
        }
        if (!mergedOccupants[isl.id]) {
          mergedOccupants[isl.id] = fallback.occupants[isl.id];
        }
      }
      return {
        cardBack: SHELLDEX_BACKS.includes(parsed.cardBack) ? parsed.cardBack : fallback.cardBack,
        firstEggHatched: Boolean(parsed.firstEggHatched),
        nextHatch: Number.isInteger(parsed.nextHatch) && dexHatch.scenes[parsed.nextHatch] ? parsed.nextHatch : 0,
        hatchedShellIds: Array.isArray(parsed.hatchedShellIds) ? dexRoster.activeIds(parsed.hatchedShellIds) : [],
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
    shellId = dexRoster.resolve(shellId);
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

  // Use the unfiltered catalog so search and sorting never renumber a shell.
  getHabitat(shellId, catalog = this._getAllShells()) {
    const index = catalog.findIndex(shell => shell.id === shellId);
    return {
      number: index < 0 ? null : String(index + 1).padStart(3, '0'),
      island: this._findHomeIslandForShell(shellId, Math.max(0, index), catalog)
    };
  }

  _findHomeIslandForShell(shellId, indexInDex, catalog) {
    for (const isl of SHELLDEX_ISLANDS) {
      const occ = this.state.occupants[isl.id];
      if (occ && occ.kind === 'shell' && occ.shellId === shellId) {
        return isl;
      }
    }
    // A placed shell keeps its chosen home. Otherwise share Chopper's island
    // even when the two editions are far apart in the underlying catalog.
    if (shellId === snowBlossom.hatchShellId) {
      const shells = catalog || this._getAllShells();
      for (const id of ['chopper_lit_hd_v2_shimeji', 'chopper_shimeji', 'candy_reindeer_shimeji']) {
        const index = shells.findIndex(shell => shell.id === id);
        if (index >= 0) return this._findHomeIslandForShell(id, index);
      }
    }
    return SHELLDEX_ISLANDS[indexInDex % SHELLDEX_ISLANDS.length];
  }

  _resolveRestSprite(shell) {
    if (shell?.id === 'yor_plugsuit_hd_shimeji') {
      return { url: getShellAssetBasePath(shell) + '/preview.png', needsCanvasFreeze: false };
    }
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
    this.eggPickerOpen = false;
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

  placeNewEgg(eggId, islandId = this.activeIslandId, source = null) {
    const egg = this._getStarterEggById(eggId);
    if (!this._getAllShells().some(shell => shell.id === egg.hatchShellId)) return null;
    const isl = this._getIslandById(islandId);
    // If the first choice was made on another island, retire its placeholder.
    for (const other of SHELLDEX_ISLANDS) {
      if (other.id !== isl.id && this.state.occupants[other.id]?.choicePending) {
        this.state.occupants[other.id] = { kind: 'shell', shellId: other.defaultShellId, eggId: null };
      }
    }
    this.state.occupants[isl.id] = {
      kind: 'egg',
      eggId: egg.id,
      shellId: null,
    };
    this._saveState();
    if (source && this.viewMode === 'dex') {
      // Launch directly from the chosen card. Keep the collection behind
      // the dialog and leave the separate island camera alone.
      this.activeIslandId = isl.id;
      this.eggPickerOpen = false;
      this.hatchActiveIslandEgg(source);
    } else this.selectIsland(isl.id);
    return { islandId: isl.id, eggId: egg.id };
  }

  hatchActiveIslandEgg(source = null) {
    const isl = this._getIslandById(this.activeIslandId);
    const occ = this.state.occupants[isl.id];
    if (this.revealState || !occ || occ.kind !== 'egg') return null;

    const egg = this._getStarterEggById(occ.eggId);
    // A saved local pack egg must never hatch the catalog's fallback shell.
    const targetShell = this._getAllShells().find(shell => shell.id === egg.hatchShellId);
    if (!targetShell) return null;

    this.state.occupants[isl.id] = {
      kind: 'shell',
      eggId: null,
      shellId: targetShell.id,
    };
    this.state.firstEggHatched = true;
    if (!this.state.hatchedShellIds.includes(targetShell.id)) {
      this.state.hatchedShellIds.push(targetShell.id);
    }
    dexStyles.remember(targetShell.id);
    this.selectedShellId = targetShell.id;
    // Commit once. The presentation can be replayed or skipped independently.
    const scene = egg.scene || dexHatch.scenes[this.state.nextHatch].id;
    this.state.nextHatch = (this.state.nextHatch + 1) % dexHatch.scenes.length;
    this.revealState = { island: isl, egg, shell: targetShell, scene };
    this._saveState();
    this._stopRafLoop();
    this.app?.selectShell?.(targetShell.id);
    if (this.container) this._showHatchReveal(source);
    return this.revealState;
  }

  _closeHatch() {
    this.stopHatch?.();
    this.stopHatch = null;
    this.revealState = null;
  }

  dismissReveal() {
    this._closeHatch();
    this.render();
    const focus = this.viewMode === 'dex' ? '[data-dex-shell].is-selected:not([hidden])' : '#shelldexActiveVessel';
    const target = this.container?.querySelector(focus) || this.container?.querySelector('#btnShelldexNewEgg');
    target?.focus({ preventScroll: this.viewMode === 'island' });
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

    if (opts.instant || this.motionPreference?.matches) {
      this._snapCamera();
    }
    return this.getCameraState();
  }

  _snapCamera() {
    this.cam.zoom = this.cam.targetZoom;
    this.cam.panX = this.cam.targetPanX;
    this.cam.panY = this.cam.targetPanY;
    this._applyStageTransform(0);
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
    if (this.app?.currentShellId && this.lastActiveShell !== this.app.currentShellId) {
      this.lastActiveShell = this.app.currentShellId;
      this.selectedShellId = this.lastActiveShell;
      this.searchQuery = '';
      this.activeCategory = 'All';
    }
    this.render();
    if (this.viewMode === 'island' && this.islandSubMode === 'single') {
      this._ensureRafLoop();
    }
  }

  update() {
    if (!this.container) return;
    if (this.app && this.app.currentTab === 'tab-shelldex') {
      const restoreSelection = this.container.querySelector?.('[data-dex-shell]:focus');
      this.render();
      if (restoreSelection) this.container.querySelector('[data-dex-shell].is-selected')?.focus();
    }
  }

  render() {
    // selectShell and deployment notifications refresh the whole view. Preserve
    // the source egg and the running modal until the user leaves the reveal.
    if (!this.container || this.revealState) return;
    const allShells = this._getAllShells();
    const pendingEggs = this._getPendingEggEntries();

    this.container.innerHTML = `
      <div class="shelldex-shell-root">
        ${this._renderTopBar(allShells, pendingEggs)}
        ${this.eggPickerOpen ? this._renderEggCreatorPopover() : `
          <div class="shelldex-body">
            ${this.viewMode === 'dex'
              ? this._renderDexView(allShells, pendingEggs)
              : this._renderIslandView(allShells)}
          </div>`}
      </div>
    `;

    this._openPrint = null;
    this._bindEvents(allShells);
    if (this.eggPickerOpen) return this._stopRafLoop();
    if (this.viewMode === 'dex') this._filterDex();
    this._freezeGifCanvas(this.container);
    this._registerStripSprites(this.container);

    if (this.viewMode === 'island' && this.islandSubMode === 'single') {
      this._applyStageTransform(0);
      this._ensureRafLoop();
    } else {
      this._stopRafLoop();
    }
  }

  _renderTopBar(allShells, pendingEggs) {
    const eggBadge = pendingEggs.length > 0
      ? `<button type="button" class="shelldex-egg-pill" data-action="jump-first-egg" title="Open egg">${pendingEggs.length} ${pendingEggs.length === 1 ? 'egg' : 'eggs'}</button>`
      : '';

    return `
      <header class="shelldex-header">
        <div class="shelldex-title-cluster">
          <h1 class="shelldex-title">Shelldex</h1>
          <span class="shelldex-count-pill" id="shelldexTotalBadge" aria-live="polite">${dexStyles.group(allShells).length}</span>
          ${typeof window !== 'undefined' && window.ghostShellApi?.browseShellDex
            ? `<button type="button" class="hud-pill-button" id="browseShellDex">${dexIcons.renderHudIcon('download', 15)} Browse community shells</button>` : ''}
          ${eggBadge}
        </div>

        <div class="shelldex-header-controls">
          <div class="shelldex-mode-switch" role="group" aria-label="Shelldex view">
            <button
              type="button"
              class="shelldex-mode-btn ${this.viewMode === 'dex' ? 'is-active' : ''}"
              data-shelldex-mode="dex"
              aria-pressed="${this.viewMode === 'dex' ? 'true' : 'false'}"
            >
              <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="dashboard">
                <path fill-rule="evenodd" d="M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z" clip-rule="evenodd"/>
              </svg>
              <span>Collection</span>
            </button>
            <button
              type="button"
              class="shelldex-mode-btn ${this.viewMode === 'island' ? 'is-active' : ''}"
              data-shelldex-mode="island"
              aria-pressed="${this.viewMode === 'island' ? 'true' : 'false'}"
            >
              <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="globe">
                <path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm0 8.625a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Z" clip-rule="evenodd"/>
              </svg>
              <span>Islands</span>
            </button>
          </div>

          <button
            type="button"
            class="shelldex-new-egg-btn ${this.eggPickerOpen ? 'is-active' : ''}"
            id="btnShelldexNewEgg" aria-expanded="${this.eggPickerOpen}"
            title="Place a new onboarding egg on an island or forge a custom shell"
          >
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="egg">
              <path d="M12 2.5c-4.2 0-7.5 5.4-7.5 11.2 0 4.3 3.2 7.8 7.5 7.8s7.5-3.5 7.5-7.8C19.5 7.9 16.2 2.5 12 2.5Z"/>
            </svg>
            <span>New egg</span>
          </button>
        </div>
      </header>
    `;
  }

  _needsFirstChoice(islandId) {
    return !this.state.firstEggHatched && this.state.occupants[islandId]?.choicePending;
  }

  _openEggPicker(islandId = this.activeIslandId) {
    this.activeIslandId = islandId;
    this.showAllEggs = this.state.firstEggHatched && !this._getAllShells().some(s =>
      [...hdEggs, ...pastoralEggs].some(egg => egg.hatchShellId === s.id));
    this.eggPickerOpen = true;
    this.render();
    const center = this.container.querySelector('[data-place-egg="thorn_princess"], [data-place-egg="jade_kintsugi"]');
    (center || this.container.querySelector('[data-place-egg]'))?.focus();
  }

  _renderEggCreatorPopover() {
    const activeIsl = this._getIslandById(this.activeIslandId);
    const available = new Set(this._getAllShells().map(shell => shell.id));
    const moon = available.has('yor_plugsuit_hd_shimeji') ? 'midnight_rose' : 'moonwell';
    const choices = ['first_light', moon, 'jade_kintsugi', 'obsidian_rune', 'starlight_prism']
      .map(id => this._getStarterEggById(id)).filter(egg => available.has(egg.hatchShellId));
    const installed = hdEggs.filter(egg => available.has(egg.hatchShellId));
    const starters = installed.length ? hdEggs.map((egg,i) =>
      available.has(egg.hatchShellId) ? egg : choices.find(e => e.art === egg.art)
    ).filter(Boolean) : choices.slice(1, 4);
    const grove = pastoralEggs.filter(egg => available.has(egg.hatchShellId));
    const expanded = this.showAllEggs || (!installed.length && !grove.length && choices.length <= 3);
    if (available.has(snowBlossom.hatchShellId)) choices.push(snowBlossom);
    const visible = expanded ? choices : starters.concat(grove);
    const more = installed.length || grove.length ? 'Other eggs' : choices.length === 5 ? 'Show all five' : 'Show all eggs';
    return `
      <div class="shelldex-egg-popover" id="shelldexEggPopover" role="dialog" aria-label="Create New Egg">
        <div class="shelldex-egg-popover-head">
          <div class="shelldex-egg-popover-titles">
            <span class="shelldex-popover-title">${this.state.firstEggHatched ? 'Choose an egg' : 'Choose your first egg'}</span>
            <span class="shelldex-popover-sub">Your egg will appear on ${escapeHtml(activeIsl.name)}.</span>
          </div>
          <button type="button" class="shelldex-popover-close" data-action="close-egg-popover" aria-label="Close">${dexIcons.renderHudIcon('close', 16)}</button>
        </div>

        <div class="shelldex-starter-egg-row" id="starterEggs">
          ${visible.map((egg, slot) => `
            <button type="button" class="shelldex-starter-egg-card" data-place-egg="${egg.id}"
              data-stone="${egg.art}" style="--egg-color:${egg.accent};--slot:${slot}">
              <svg class="egg-sky" viewBox="-100 -120 200 300" aria-hidden="true">${dexEggs.pool}</svg>
              ${renderEggArt(egg, 'shelldex-starter-egg-img')}
              <span class="shelldex-starter-egg-name">${escapeHtml(egg.name)}</span>
            </button>
          `).join('')}
        </div>
        <div class="shelldex-egg-popover-footer">
          ${(installed.length || grove.length ? choices.length > 0 : choices.length > 3) ? `<button type="button" class="shelldex-forge-btn" data-action="more-eggs"
            aria-controls="starterEggs" aria-expanded="${expanded}">${expanded ? (grove.length ? 'Show starters' : 'Show starter trio') : more}</button>` : ''}
          <button type="button" class="shelldex-forge-btn" id="btnShelldexOpenBuildStudio">
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sparkles">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
            </svg>
            <span>Build a custom shell</span>
          </button>
        </div>
      </div>
    `;
  }

  openLineage(shellId) {
    this.lastActiveShell = this.app.currentShellId;
    this.viewMode = 'dex';
    this.activeCategory = 'Evolving';
    this.searchQuery = '';
    this.selectedShellId = shellId;
    this.app.switchTab('tab-shelldex');
    const card = this.container.querySelector('[data-dex-shell].is-selected');
    if (card) this._openPrint(card, null, true);
  }

  _edition(shell) {
    const base = dexPrints.get(shell.id);
    const growth = globalThis.Growth?.get(shell);
    return growth ? { ...base, rarity: growth.rarity, growth } : base;
  }

  // Replace only the art on evolution. Preserve the filter, focus, tilt and
  // which side of an open card the player is reading.
  refreshGrowth(shell) {
    const grid = this.container?.querySelector('#shelldexDexGrid');
    const card = grid?.querySelector('[data-dex-shell="' + shell.id + '"]');
    if (!card?.dataset.rarity) return;
    const edition = this._edition(shell);
    const { number, island } = this.getHabitat(shell.id);
    card.innerHTML = this._renderPrint(shell, number, island, edition) +
      (this.app?.isShellDeployed?.(shell.id) ? '<span class="dex-live-dot" title="Deployed"></span>' : '');
    this._freezeGifCanvas(card);
    const previous = card.dataset.rarity;
    card.dataset.rarity = edition.rarity;
    card.dataset.search = card.dataset.search.replace(previous.toLowerCase(), edition.rarity.toLowerCase());
    card.setAttribute('aria-label', card.getAttribute('aria-label').replace(previous, edition.rarity));
    const dialog = this.container.querySelector('#dexDetails[open]');
    if (!dialog || shell.id !== this.selectedShellId) return;
    const print = card.querySelector('.dex-print').cloneNode(true);
    dialog.querySelector('#dexDetailHabitat').replaceChildren(print);
    this._growthPortrait(dialog, shell, edition);
    this._freezeGifCanvas(print);
    this._setPrintMotion(print, shell);
  }

  _renderPrint(shell, number, island, edition) {
    const form = dexForms.namedPackForm(shell);
    const editionName = shell.id === 'yor_plugsuit_hd_shimeji' || shell.id === dexRoster.starters.yor
      ? shell.shortName : edition?.name;
    const name = escapeHtml(form ? form.labels[form.selected] : editionName || shell.shortName || shell.name);
    const rest = this._resolveRestSprite(shell);
    const scene = edition ? `assets/shelldex/still-worlds/${edition.art}.webp` : island.scapeUrl;
    // URLs in these custom properties resolve from css/shelldex.css.
    const layer = edition ? `--isle: url('../assets/shelldex/still-worlds/islands/${edition.art}.webp'); --light: ${edition.glow};` : '';
    const finish = edition && edition.slot == null ? edition.rarity : '';
    const icon = edition?.icon ? dexIcons.renderHudIcon(edition.icon, 13) : '';
    const showRank = edition?.growth || edition?.icon || (finish && !['Mythic', 'Masterpiece'].includes(finish));
    return `
      <span class="dex-print"${edition?.growth ? ' data-growth="' + edition.growth.index + '"' : ''} data-art="${edition?.art || 'classic'}"
            ${edition ? `data-motion="${edition.motion}"` : ''} ${finish ? `data-finish="${finish}"` : ''}
            style="--scene: url('../${scene}'); ${layer} --tint: ${island.accent}; --floor: ${edition?.floor || island.stageFloor}%">
        <span class="dex-sky"></span>
        <span class="dex-space" aria-hidden="true">
          <span class="dex-float">
            <span class="dex-land"></span>
            <span class="dex-card-sprite-box">
              ${rest.needsCanvasFreeze ? '<canvas class="dex-rest-canvas"></canvas>' : ''}
              <img class="dex-rest-img" src="${escapeHtml(rest.url)}" alt="" draggable="false" loading="lazy"
                   data-needs-freeze="${Boolean(rest.needsCanvasFreeze)}"
                   data-fallback-src="${escapeHtml(getHoverIdleFallbackUrl(shell))}" />
            </span>
          </span>
        </span>
        <span class="dex-card-num">#${number}</span>
        <span class="dex-card-foot">
          ${showRank ? `<span class="dex-rank">${icon}${edition.rarity}</span>` : ''}
          <span class="dex-card-name">${name}</span>
          ${edition?.art === 'ink' ? '<span class="dex-seal" lang="ja">神話</span>' : ''}
          ${edition?.growth ? globalThis.Growth.face(shell) : !edition || ['Rare', 'Epic'].includes(edition.rarity)
            ? `<span class="dex-caption">${edition?.title || island.name}</span>` : ''}
        </span>
        ${edition?.art === 'tide' ? '<span class="dex-series">SW · 01</span>' : ''}
      </span>`;
  }

  _renderDexView(allShells, pendingEggs) {
    const selected = allShells.find(shell => shell.id === this.selectedShellId) || this._getShellById(this.selectedShellId);
    this.selectedShellId = selected.id;
    const pending = pendingEggs[0];
    const choosing = pending && this._needsFirstChoice(pending.island.id);
    const eggCard = pending ? `
      <button type="button" class="dex-specimen-card is-egg-entry" data-dex-egg-island="${pending.island.id}">
        <span class="dex-print" data-art="egg" data-stone="${pending.egg.art}" style="--egg-color:${pending.egg.accent}">
          <svg class="egg-sky" viewBox="-100 -120 200 300" aria-hidden="true">${dexEggs.pool}</svg>
          ${renderEggArt(pending.egg, 'dex-egg-art')}
          <span class="dex-card-num">#000</span>
          <span class="dex-card-foot">
            <span class="dex-card-name">Mystery Egg</span>
            <span class="dex-caption">${choosing ? 'Choose your first egg' : pending.island.name}</span>
          </span>
        </span>
      </button>` : '';

    // Card order changes with reviews. Catalog numbers and island addresses stay stable.
    const cards = allShells.map((shell, idx) => {
      const number = String(idx + 1).padStart(3, '0');
      const island = this._findHomeIslandForShell(shell.id, idx);
      const edition = this._edition(shell);
      const isSelected = shell.id === selected.id;
      const deployed = this.app?.isShellDeployed?.(shell.id);
      const keywords = [`#${number}`, shell.name, shell.shortName, shell.category, island.name, dexStyles.keywords(shell.id),
        dexForms.namedPackForm(shell)?.keywords, edition?.growth && 'Evolving', edition && 'Still Worlds', edition?.rarity, edition?.title];
      const label = [`#${number}`, shell.name, dexStyles.lookup(shell.id)?.style, edition?.rarity, edition?.title, deployed && 'deployed'].filter(Boolean);
      const card = `
        <button type="button" class="dex-specimen-card${isSelected ? ' is-selected' : ''}${deployed ? ' is-deployed' : ''}"
          data-dex-shell="${escapeHtml(shell.id)}" ${edition?.growth ? 'data-rarity="' + edition.rarity + '"' : ''} data-category="${escapeHtml(shell.category)}"
          data-search="${escapeHtml(keywords.join(' ').toLowerCase())}"
          aria-label="${escapeHtml(label.join(', '))}" aria-haspopup="dialog" aria-current="${isSelected}">
          ${this._renderPrint(shell, number, island, edition)}
          ${deployed ? '<span class="dex-live-dot" title="Deployed"></span>' : ''}
        </button>`;
      return { id:shell.id, shell, card, search:keywords.join(' ').toLowerCase(), evolving:!!edition?.growth };
    });
    if (DexLibrary) cards.sort((a, b) =>
      dexRoster.featuredFirst(a.shell, b.shell) || DexLibrary.compare(a.shell, b.shell));

    this._styleGroups = dexStyles.group(cards, selected.id, item => this.app?.isShellDeployed?.(item.id));
    const slots = this._styleGroups.map((group, i) => group.members.length === 1 ? group.current.card :
      `<div class="style-stack" data-style-slot="${i}">${group.current.card}${dexStyles.controls(group)}</div>`);

    return `
      <div class="shelldex-dex-main">
        <div class="shelldex-dex-toolbar">
          <div data-shell-control class="shelldex-search-wrap">
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="search">
              <path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5ZM2.25 10.5a8.25 8.25 0 1 1 14.59 5.28l4.69 4.69a.75.75 0 1 1-1.06 1.06l-4.69-4.69A8.25 8.25 0 0 1 2.25 10.5Z" clip-rule="evenodd"/>
            </svg>
            <input
              type="search"
              class="shelldex-search-input"
              id="shelldexSearchInput"
              placeholder="Search name, rarity or number" aria-label="Search shells by name, rarity, category, island or number"
              value="${escapeHtml(this.searchQuery)}"
            />
          </div>

          <div class="shelldex-cat-pills">
            ${(allShells.some(s => globalThis.Growth?.get(s))
              ? [SHELLDEX_CATEGORIES[0], { id: 'Evolving', label: 'Evolving' }, ...SHELLDEX_CATEGORIES.slice(1)]
              : SHELLDEX_CATEGORIES).map((cat) => `
              <button
                type="button"
                class="shelldex-cat-pill ${cat.id === this.activeCategory ? 'is-active' : ''}"
                data-dex-cat="${escapeHtml(cat.id)}"
              >${escapeHtml(cat.label)}</button>
            `).join('')}
          </div>
        </div>

        <div class="shelldex-dex-grid" id="shelldexDexGrid">
          ${eggCard}
          ${slots.join('')}
          <div class="panel-empty" role="status" id="dexEmpty" hidden>
            No shells found. <button type="button" id="resetDexFilters">Clear filters</button>
          </div>
        </div>
      </div>

      <dialog id="dexDetails" aria-labelledby="dexDetailName" closedby="any">
        <div class="dex-style-picker" hidden></div>
        <div class="dex-detail-stage">
          <button type="button" class="dex-round" id="btnDexClose" title="Close (Esc)" aria-label="Close shell details" autofocus>
            ${dexIcons.renderHudIcon('close', 18)}
          </button>
          <button type="button" class="dex-round" id="btnDexPrevious" title="Previous (←)" aria-label="Previous shell" aria-keyshortcuts="ArrowLeft">
            ${dexIcons.renderHudIcon('chevronLeft', 18)}
          </button>
          <div class="dex-zoom">
            <div class="dex-tilt">
              <div class="dex-turn">
                <button type="button" id="dexDetailHabitat" aria-label="Flip to shell details"></button>
                <article id="dexReverse" inert>
                  <header class="dex-detail-header">
                    <span id="dexDetailCategory"></span>
                    <span id="dexDetailNumber"></span>
                  </header>
                  <button type="button" class="dex-medallion" id="btnDexReplay" aria-label="Replay reveal" title="Replay reveal">${dexIcons.renderHudIcon('play', 14)}</button>
                  <h2 id="dexDetailName" aria-live="polite"></h2>
                  <span id="dexDetailTitle"></span>
                  <p id="dexDetailQuote"></p>
                  <div id="dexLineage"></div>
                  <div id="dexTraits"></div>
                  <footer class="dex-detail-footer">
                    <button type="button" id="btnDexViewIsland">
                      ${dexIcons.renderHudIcon('globe', 15)} <span></span> ${dexIcons.renderHudIcon('chevronRight', 13)}
                    </button>
                    <button type="button" id="btnDexAbout" aria-label="About" aria-controls="dexDetailBio" aria-expanded="false">
                      <svg class="dex-info-icon" width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7" fill="transparent"/>
                        <path d="M12 11.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        <circle cx="12" cy="7.6" r="1.25" fill="currentColor"/>
                      </svg>
                      About ${dexIcons.renderHudIcon('chevronDown', 14)}
                    </button>
                  </footer>
                  <p id="dexDetailBio" hidden></p>
                </article>
              </div>
            </div>
          </div>
          <button type="button" id="btnDexBackStyle" hidden popovertarget="dexBackMenu" aria-label="Choose card back" title="Choose card back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="12" height="17" rx="2.5"/><path d="M6 6 3.9 6.5a2 2 0 0 0-1.5 2.4l2.4 10.4a2 2 0 0 0 2.4 1.5"/>
              <path d="m15 8.5 2.3 3-2.3 3-2.3-3z" fill="currentColor" stroke="none"/>
            </svg>
          </button>
          <div id="dexBackMenu" popover="auto" role="group" aria-label="Card back">
            ${SHELLDEX_BACKS.map(name => `<button type="button" data-back="${name}" aria-pressed="false">
              <span aria-hidden="true"></span>${name}${dexIcons.renderHudIcon('check',16)}
            </button>`).join('')}
          </div>
          <button type="button" id="btnDexFlip" title="Flip card" aria-label="Flip card" aria-controls="dexReverse" aria-pressed="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 2v20M8 5H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h3M16 5h1m3 1v1m0 4v2m0 4v1m-3 1h-1"/>
            </svg>
          </button>
          <button type="button" class="dex-round" id="btnDexNext" title="Next (→)" aria-label="Next shell" aria-keyshortcuts="ArrowRight">
            ${dexIcons.renderHudIcon('chevronRight', 18)}
          </button>
        </div>
        <div class="dex-detail-actions" role="group" aria-label="Card actions">
          <button type="button" id="btnDexForm" hidden></button>
          <button type="button" id="btnDexDeployShell"></button>
          <button type="button" id="btnDexOpenCard" title="Edit card" aria-label="Edit card">
            ${dexIcons.renderHudIcon('pencil', 15)} Edit
          </button>
        </div>
      </dialog>
    `;
  }

  _showStyle(slot, group, next, keyboard, direction) {
    const old = slot.querySelector('[data-dex-shell]');
    const selected = old.classList.contains('is-selected');
    group.current = next;
    const fresh = slot.cloneNode(false);
    fresh.innerHTML = next.card + dexStyles.controls(group);
    const card = fresh.firstElementChild;
    const { number, island } = this.getHabitat(next.id);
    card.querySelector('.dex-print').outerHTML = this._renderPrint(next.shell, number, island, this._edition(next.shell));
    card.classList.toggle('is-selected', selected);
    card.setAttribute('aria-current', String(selected));
    if (selected) this.selectedShellId = next.id;
    slot.replaceWith(fresh);
    this._bindStyleSlot(fresh, group);
    this._freezeGifCanvas(fresh);
    this._registerStripSprites(fresh);
    if (direction) dexStyles.reveal(fresh, keyboard, direction);
    return card;
  }

  _bindStyleSlot(slot, group) {
    dexStyles.bind(slot, group, (next, keyboard, direction) => {
      this._showStyle(slot, group, next, keyboard, direction);
    });
  }

  // Keep the grid, caret and already decoded sprite frames in place during search.
  _filterDex() {
    const grid = this.container.querySelector?.('#shelldexDexGrid');
    if (!grid) return;
    const q = this.searchQuery.trim().toLowerCase();
    const terms = q.split(/[\s·]+/).filter(Boolean);
    grid.querySelectorAll('[data-style-slot]').forEach(slot => {
      const group = this._styleGroups[Number(slot.dataset.styleSlot)];
      const matches = group.members.filter(item =>
        (this.activeCategory === 'Evolving' ? item.evolving : matchesShelldexCategory(item.shell.category, this.activeCategory)) &&
        terms.every(term => item.search.includes(term)));
      if (matches.length && !matches.includes(group.current)) {
        this._showStyle(slot, group, matches[0]);
      }
    });
    const cards = grid.querySelectorAll('[data-dex-shell]');
    let count = 0;
    let first = null;
    let selected = null;
    for (const card of cards) {
      const inCategory = this.activeCategory === 'Evolving' ? Boolean(card.dataset.rarity)
        : matchesShelldexCategory(card.dataset.category, this.activeCategory);
      const visible = inCategory && terms.every(term => card.dataset.search.includes(term));
      card.hidden = !visible;
      if (!visible) continue;
      count++;
      if (!first || (q === 'yor' && card.dataset.dexShell === dexRoster.starters.yor)) first = card;
      if (card.dataset.dexShell === this.selectedShellId) selected = card;
    }
    const egg = grid.querySelector('[data-dex-egg-island]');
    if (egg) egg.hidden = this.activeCategory !== 'All' || Boolean(q && !'mystery egg #000'.includes(q));
    this.container.querySelectorAll('[data-dex-cat]').forEach(button => {
      const active = button.dataset.dexCat === this.activeCategory;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    this.container.querySelector('#shelldexTotalBadge').textContent = String(count);
    this.container.querySelector('#dexEmpty').hidden = Boolean(count || (egg && !egg.hidden));
    if (!selected && first) this._selectSpecimen(first);
  }

  _selectSpecimen(card) {
    if (this.selectedShellId === card.dataset.dexShell) return;
    const previous = this.container.querySelector('[data-dex-shell].is-selected');
    previous?.classList.remove('is-selected');
    previous?.setAttribute('aria-current', 'false');
    card.classList.add('is-selected');
    card.setAttribute('aria-current', 'true');
    this.selectedShellId = card.dataset.dexShell;
  }

  // Measure from untransformed frames so the artwork grows out of its actual slot.
  _zoomPrint(target, slot, stage, returning = false) {
    if (this.motionPreference?.matches || !slot.width || !stage.width ||
        slot.bottom <= 0 || slot.top >= window.innerHeight) return;
    target.getAnimations().forEach(animation => animation.cancel());
    const from = returning ? stage : slot;
    const to = returning ? slot : stage;
    const dx = from.left + from.width / 2 - to.left - to.width / 2;
    const dy = from.top + from.height / 2 - to.top - to.height / 2;
    target.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})`, zIndex: 2 },
      { transform: 'none', zIndex: 2 },
    ], {
      duration: returning ? 275 : 425,
      easing: 'cubic-bezier(.2,.8,.22,1)',
    });
  }

  // Keep the painted print visible while the optional cutouts decode. Commit
  // a whole scene at once, and only if it still belongs to the active card.
  async _mountDiorama(print, planes) {
    const space = print.querySelector('.dex-space');
    const island = space.querySelector('.dex-float');
    const art = print.dataset.art;
    const images = new Map();
    // Don't retire the original painting until the island itself is ready.
    const textures = planes.includes('plinth') ? planes : ['island', ...planes];
    try {
      await Promise.all(textures.map(name => {
        if (name === 'sun' || name === 'ring') return;
        const image = new Image();
        const file = name === 'island' ? `islands/${art}` : `depth/${art}-${name}`;
        image.src = `assets/shelldex/still-worlds/${file}.webp`;
        images.set(name, image);
        return image.decode();
      }));
    } catch (error) {
      console.warn('Using the original Shelldex print for', art, error);
      return;
    }
    if (!print.isConnected || this.motionPreference?.matches || print.classList.contains('has-depth')) return;

    for (const name of planes) {
      const image = images.get(name);
      const texture = image ? `url("${image.src}")` : 'var(--scene)';
      if (name === 'plinth') {
        island.style.setProperty('--isle', texture);
        continue;
      }
      const layer = document.createElement('span');
      layer.className = 'dex-plane';
      layer.dataset.plane = name;
      layer.style.setProperty('--texture', texture);
      if (name === 'colonnade' || name === 'wisteria') island.append(layer);
      else space.append(layer);
    }
    print.classList.add('has-depth');
  }

  _setPrintMotion(print, shell) {
    const box = print.querySelector('.dex-card-sprite-box');
    if (this.motionPreference?.matches) {
      print.classList.remove('has-depth');
      print.querySelectorAll('.dex-dust, .dex-plane').forEach(node => node.remove());
      print.querySelector('.dex-float').style.removeProperty('--isle');
      box.querySelector('.dex-actor')?.remove();
      box.classList.remove('is-playing');
      return;
    }
    const idle = this._resolveIdleSprite(shell);
    const image = new Image();
    image.className = `dex-idle ${this._stripClassForInfo(idle)}`;
    image.alt = '';
    image.draggable = false;
    image.dataset.fallbackSrc = getHoverIdleFallbackUrl(shell);
    image.addEventListener('load', () => image.closest('.dex-card-sprite-box')?.classList.add('is-playing'), { once: true });
    // Keep the contact shadow and the parallax transform on the ground.
    const actor = document.createElement('span');
    actor.className = 'dex-actor';
    actor.append(image);
    box.append(actor);
    image.src = idle.url;
    this._registerStripSprites(print);
    this._dressPrint(print);
    const planes = dexPrints.get(shell.id)?.planes;
    if (planes) this._mountDiorama(print, planes);
  }

  // Only the enlarged card gets moving foreground particles. The phase offsets
  // are deterministic so revisiting a scene never produces a flash of new lights.
  _dressPrint(print) {
    const { art, motion } = print.dataset;
    if (!motion) return;
    const dust = document.createElement('span');
    dust.className = 'dex-dust';
    dust.setAttribute('aria-hidden', 'true');
    const count = art === 'void' || art === 'ink' ? 5 : (motion === 'ember' ? 19 : 13);
    for (let i = 0; i < count; i++) {
      const mote = document.createElement('i');
      const phase = i * 17 + art.length;
      const x = ((i * 23 + art.length) % 36) + (i % 2 ? 61 : 3);
      const y = motion === 'ember' ? 34 + phase % 42 : 12 + (phase * 7) % 57;
      mote.style.cssText = `left: ${x}%; top: ${y}%; --size: ${1 + i % 4 * .48}px;
        --phase: -${phase * 127}ms; --drift: ${3.4 + i % 5 * .87}s`;
      dust.append(mote);
    }
    print.querySelector('.dex-space').append(dust);
  }

  _revealPrint(print, shell, opening = false, collecting = false) {
    this._stopGreeting?.();
    if (this.motionPreference?.matches) return;
    const sprite = print.querySelector('.dex-card-sprite-box');
    const delay = collecting ? dexHatch.collectDuration : opening ? 260 : 80;
    this._stopGreeting = ShellGreeting.play(
      sprite.querySelector('.dex-actor'), sprite.querySelector('.dex-idle'), shell, delay, collecting
    );
    if (!opening) return;
    if (!collecting) sprite.animate({ opacity: [0, 1] }, { duration: 220, delay: 215, fill: 'backwards' });
    print.querySelector('.dex-card-foot').animate([
      { opacity: 0, translate: '0 6px' },
      { opacity: 1, translate: '0 0' },
    ], { duration: 360, delay: collecting ? 480 : 255, easing: 'ease-out', fill: 'backwards' });
  }

  // Read the fixed stage, not the animated hit target. Use the most recent
  // sample once per frame and let the last few pixels outside the card ease
  // back to neutral, so a moving edge can't toggle its own hover state.
  _bindPrintTilt(dialog, stage, surface) {
    let x = 0, y = 0, targetX = 0, targetY = 0;
    let frame = 0, last = 0;
    const center = () => {
      dialog.classList.remove('is-inspecting');
      cancelAnimationFrame(frame);
      frame = last = 0;
      x = targetX = 0;
      y = targetY = 0;
      surface.style.removeProperty('--dx');
      surface.style.removeProperty('--dy');
    };
    const step = now => {
      if (!dialog.open || !dialog.isConnected || this.motionPreference?.matches) return center();
      const dt = last ? Math.min(now - last, 34) : 16;
      const gain = 1 - Math.exp(-dt / 78);
      x += (targetX - x) * gain;
      y += (targetY - y) * gain;
      const settled = Math.max(Math.abs(targetX - x), Math.abs(targetY - y)) < .001;
      if (settled) {
        x = targetX;
        y = targetY;
      }
      surface.style.setProperty('--dx', x.toFixed(4));
      surface.style.setProperty('--dy', y.toFixed(4));
      last = settled ? 0 : now;
      frame = settled ? 0 : requestAnimationFrame(step);
    };
    const aim = (nextX, nextY) => {
      if (targetX === nextX && targetY === nextY) return;
      targetX = nextX;
      targetY = nextY;
      if (!frame) frame = requestAnimationFrame(step);
    };
    dialog.addEventListener('pointermove', event => {
      if (dialog.classList.contains('is-collecting')) return;
      if (event.pointerType === 'touch' || this.motionPreference?.matches) {
        return center();
      }
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const { clientX, clientY } = event;
      const exploring = clientX > r.left + 32 && clientX < r.right - 32 &&
        clientY > r.top + 24 && clientY < r.bottom - 50;
      dialog.classList.toggle('is-inspecting', exploring && !dialog.classList.contains('is-flipped'));
      const outside = Math.max(0, r.left - clientX, clientX - r.right, r.top - clientY, clientY - r.bottom);
      const weight = Math.max(0, 1 - outside / 56);
      const axis = n => weight * Math.max(-1, Math.min(1, 2 * n - 1));
      aim(axis((clientX - r.left) / r.width), axis((clientY - r.top) / r.height));
    });
    const leave = () => {
      dialog.classList.remove('is-inspecting');
      aim(0, 0);
    };
    dialog.addEventListener('pointerleave', leave);
    dialog.addEventListener('pointercancel', leave);
    dialog.addEventListener('close', center);
    return center;
  }

  _growthPortrait(dialog, shell, edition) {
    const replay = dialog.querySelector('#btnDexReplay');
    replay.querySelector('.growth-portrait')?.remove();
    const p = edition?.growth;
    const label = p?.index ? 'Replay evolution' : 'Replay reveal';
    replay.title = label;
    replay.setAttribute('aria-label', label);
    if (!p) return;
    const picture = this.motionPreference?.matches ? document.createElement('canvas') : new Image();
    picture.className = 'growth-portrait';
    picture.setAttribute('aria-hidden', 'true');
    replay.prepend(picture);
    if (this.motionPreference?.matches) {
      picture.width = picture.height = 140;
      picture.dataset.age = p.form;
      globalThis.Growth.paintLineage(replay, shell);
    } else {
      picture.src = this._resolveIdleSprite(shell).url;
    }
  }

  _showPrintInfo(dialog, shell, number, island, edition) {
    const find = id => dialog.querySelector('#' + id);
    const reverse = find('dexReverse');
    const part = edition?.slot;
    find('dexDetailNumber').textContent = '#' + number;
    const lineage = find('dexLineage');
    lineage.innerHTML = globalThis.Growth?.lineage(shell) || '';
    this._growthPortrait(dialog, shell, edition);
    if (edition?.growth) globalThis.Growth.paintLineage(lineage, shell);
    find('dexDetailCategory').textContent = edition?.growth ? 'Evolving' : part != null
      ? `Still Worlds · 0${part + 1}` : shell.category || 'Companion';
    const rank = edition?.rarity || 'Classic';
    // Keep the interactive family tree for evolving shells.
    if (lineage.querySelector('.growth-lineage')) delete reverse.dataset.plate;
    else reverse.dataset.plate = rank;
    const form = dexForms.namedPackForm(shell);
    const switcher = find('btnDexForm');
    switcher.hidden = !form;
    if (form) {
      switcher.textContent = '⇄ ' + form.labels[form.next];
      switcher.setAttribute('aria-label', 'Switch to ' + form.labels[form.next]);
    }
    find('dexDetailName').textContent = form ? form.title : part != null ? shell.shortName || shell.name : shell.name;
    const subtitle = edition?.title || shell.special_action_name || '';
    const displayName = find('dexDetailName').textContent;
    find('dexDetailTitle').textContent = displayName.toLowerCase().endsWith(subtitle.toLowerCase()) ? '' : subtitle;
    find('dexDetailQuote').textContent = edition?.story || shell.quote || '';
    find('dexTraits').innerHTML = edition?.affinity ? [
      ['Affinity', edition.affinity, 'globe'],
      ['Nature', edition.nature, 'sparkles'],
      ['Peak hour', edition.peak, 'moonStar'],
    ].map(([label, value, icon]) =>
      `<span>${dexIcons.renderHudIcon(icon, 16)}<strong>${value}</strong>${label}</span>`
    ).join('') : '';
    const islandLink = find('btnDexViewIsland');
    islandLink.dataset.jumpIsland = island.id;
    islandLink.querySelector('span').textContent = island.name;
    const deployed = this.app?.isShellDeployed?.(shell.id);
    find('btnDexDeployShell').innerHTML = deployed
      ? `${dexIcons.renderHudIcon('recall', 15)} Recall`
      : `${dexIcons.renderHudIcon('deploy', 15)} Deploy`;
    const bio = find('dexDetailBio');
    const traits = edition?.growth && edition.affinity
      ? [edition.affinity, edition.nature, edition.peak].join(' · ') + '.'
      : '';
    const story = edition?.growth && [edition.title, edition.story].filter(Boolean).join('. ');
    bio.textContent = [story, traits, edition?.story && shell.quote, shell.bio].filter(Boolean).join(' ');
    bio.hidden = true;
    const about = find('btnDexAbout');
    about.hidden = !reverse.dataset.plate && !bio.textContent && !edition?.affinity;
    about.title = reverse.dataset.plate ? 'Shell details' : 'About';
    about.setAttribute('aria-expanded', 'false');
    reverse.scrollTop = 0;
  }

  // Keep the grid, filter and dialog controls mounted while browsing.
  _bindDexDetails(grid, catalog) {
    const dialog = this.container.querySelector('#dexDetails');
    const find = id => dialog.querySelector('#' + id);
    const previous = find('btnDexPrevious');
    const next = find('btnDexNext');
    const deploy = find('btnDexDeployShell');
    const islandLink = find('btnDexViewIsland');
    const about = find('btnDexAbout');
    const bio = find('dexDetailBio');
    const habitat = find('dexDetailHabitat');
    const flip = find('btnDexFlip');
    const reverse = find('dexReverse');
    const backStyle = find('btnDexBackStyle');
    const backMenu = find('dexBackMenu');
    const syncBack = () => {
      reverse.dataset.back = this.state.cardBack;
      for (const button of backMenu.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.dataset.back === this.state.cardBack));
        button.dataset.plate = reverse.dataset.plate || 'Classic';
      }
    };
    backMenu.addEventListener('keydown', event => event.stopPropagation());
    backMenu.addEventListener('click', event => {
      const choice = event.target.closest('button')?.dataset.back;
      if (!SHELLDEX_BACKS.includes(choice)) return;
      this.state.cardBack = choice;
      this._saveState();
      syncBack();
      backMenu.hidePopover();
      backStyle.focus({ preventScroll: true });
    });
    const stage = dialog.querySelector('.dex-detail-stage');
    const zoom = dialog.querySelector('.dex-zoom');
    const center = this._bindPrintTilt(dialog, stage, zoom);
    let cards = [];
    let index = 0;
    let lastRect;
    let originCard;
    let transferFlight;
    const stopTransfer = () => {
      transferFlight?.cancel();
      transferFlight = null;
    };

    const turn = back => {
      stopTransfer();
      center();
      dialog.classList.toggle('is-flipped', back);
      if (backMenu.matches(':popover-open')) backMenu.hidePopover();
      backStyle.hidden = !back || !reverse.dataset.plate;
      flip.setAttribute('aria-pressed', String(back));
      flip.title = back ? 'Show front' : 'Flip card';
      flip.setAttribute('aria-label', flip.title);
      habitat.inert = back;
      reverse.inert = !back;
    };
    const show = (position, direction = 0, transfer, back = false) => {
      index = (position + cards.length) % cards.length;
      const card = cards[index];
      const shell = catalog.find(item => item.id === card.dataset.dexShell);
      if (!shell) return;
      this._selectSpecimen(card);
      const { number, island } = this.getHabitat(shell.id, catalog);
      const edition = this._edition(shell);
      this._showPrintInfo(dialog, shell, number, island, edition);
      syncBack();
      previous.hidden = next.hidden = cards.length < 2;
      const picker = dialog.querySelector('.dex-style-picker');
      const slot = card.closest('[data-style-slot]');
      picker.hidden = !slot;
      if (slot) {
        const group = this._styleGroups[Number(slot.dataset.styleSlot)];
        const label = document.createElement('strong');
        label.textContent = dexStyles.lookup(group.current.id).name;
        const holder = document.createElement('div');
        holder.innerHTML = dexStyles.controls(group);
        picker.replaceChildren(label, holder);
        dexStyles.bind(holder, group, (item, keyboard, delta) => {
          cards[index] = this._showStyle(slot, group, item);
          show(index, delta, null, dialog.classList.contains('is-flipped'));
          if (keyboard) picker.querySelector('.style-cycle')?.focus({preventScroll:true});
        });
      }

      // Clone the same art layers, swapping in a live sprite only for the open card.
      const print = card.querySelector('.dex-print').cloneNode(true);
      dialog.dataset.art = print.dataset.art;
      dialog.style.setProperty('--scene', print.style.getPropertyValue('--scene'));
      dialog.style.setProperty('--light', edition?.glow || island.accent);
      dialog.toggleAttribute('data-finish', print.hasAttribute('data-finish'));
      habitat.replaceChildren(print);
      const rest = print.querySelector('.dex-rest-img');
      rest.loading = 'eager';
      rest.classList.remove('frozen-hidden');
      print.querySelector('canvas')?.classList.remove('ready');
      this._freezeGifCanvas(print);
      this._setPrintMotion(print, shell);
      turn(back);
      zoom.getAnimations().forEach(animation => animation.cancel());
      this._revealPrint(print, shell, !dialog.open, !!transfer);
      if (!dialog.open) {
        const origin = card.getBoundingClientRect();
        dialog.showModal();
        lastRect = stage.getBoundingClientRect();
        if (transfer) {
          const arrival = print.querySelector('.dex-card-sprite-box');
          transferFlight = dexHatch.collect(transfer.dialog, transfer.from, arrival, dialog, lastRect);
          transferFlight?.addEventListener('finish', () => { transferFlight = null; }, { once: true });
        } else this._zoomPrint(zoom, origin, lastRect);
      } else if (!this.motionPreference?.matches) {
        zoom.animate([
          { opacity: .35, translate: `${direction * 32}px 0`, scale: .97 },
          { opacity: 1, translate: '0 0', scale: 1 },
        ], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    };

    // The visible face can change between pointer down and up. Listen on
    // their shared stage, leaving the controls on the reverse independent.
    zoom.addEventListener('click', event => {
      const control = event.target.closest('button, a');
      if (control && control !== habitat) return;
      turn(!habitat.inert);
      flip.focus({ preventScroll: true });
    });
    flip.addEventListener('click', () => turn(!habitat.inert));
    find('btnDexForm').addEventListener('click', () => {
      const shell = this._getShellById(this.selectedShellId);
      const form = dexForms.namedPackForm(shell);
      if (!form) return;
      dexForms.packForm(shell, form.next);
      this.app.wardrobe?.updateGrid();
      if (this.app.currentShellId === shell.id) {
        this.app.stage?.update();
        this.app.header?.update();
      }
      const { number, island } = this.getHabitat(shell.id, catalog);
      cards[index].querySelector('.dex-print').outerHTML = this._renderPrint(shell, number, island, this._edition(shell));
      this._freezeGifCanvas(cards[index]);
      show(index);
    });
    find('btnDexReplay').addEventListener('click', () => {
      const shell = this._getShellById(this.selectedShellId);
      const p = globalThis.Growth?.get(shell);
      if (p?.index && GrowthEffects.reveal(shell, p, this.app)) return;
      turn(false);
      flip.focus({ preventScroll: true });
      this._revealPrint(habitat.firstElementChild, this._getShellById(this.selectedShellId));
    });
    const open = (card, transfer, back) => {
      cards = Array.from(grid.querySelectorAll('[data-dex-shell]:not([hidden])'));
      const position = cards.indexOf(card);
      if (position < 0) return;
      originCard = card;
      show(position, 0, transfer, back);
    };
    const step = delta => {
      if (cards.length > 1) show(index + delta, delta);
    };
    grid.addEventListener('click', event => {
      const card = event.target.closest('[data-dex-shell]');
      if (card) open(card);
    });
    this.container.querySelector('#shelldexSearchInput').addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) open(grid.querySelector('[data-dex-shell].is-selected'));
    });
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    dialog.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    });
    find('btnDexClose').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      if (dialog.open || !dialog.isConnected) return;
      stopTransfer();
      this._stopGreeting?.();
      this._stopGreeting = null;
      habitat.replaceChildren();
      const card = cards[index];
      if (card) {
        card.focus({ preventScroll: true });
        if (card !== originCard) card.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        this._zoomPrint(card, card.getBoundingClientRect(), lastRect, true);
      }
      cards = [];
    });
    about.addEventListener('click', () => {
      bio.hidden = !bio.hidden;
      about.setAttribute('aria-expanded', String(!bio.hidden));
      if (reverse.dataset.plate) reverse.scrollTop = 0;
      else if (!bio.hidden) bio.scrollIntoView({ block: 'nearest' });
    });
    islandLink.addEventListener('click', () => {
      dialog.close();
      this.selectIsland(islandLink.dataset.jumpIsland);
    });
    deploy.addEventListener('click', () => {
      const shellId = this.selectedShellId;
      dialog.close();
      this.app?.selectShell?.(shellId);
      this.app?.toggleShellDeployment?.(shellId);
    });
    find('btnDexOpenCard').addEventListener('click', () => {
      dialog.close();
      this.app?.openCharacterCard?.(this.selectedShellId, 'tab-shelldex');
    });
    return open;
  }

  _inspectIslandShell(shellId, transfer) {
    dexStyles.remember(shellId);
    this.searchQuery = '';
    this.activeCategory = 'All';
    this.selectedShellId = shellId;
    this.setViewMode('dex');
    const card = this.container.querySelector('[data-dex-shell].is-selected');
    // An island can open an offscreen print. Give it a visible home for
    // the return flight before the modal freezes scrolling.
    if (!card) return;
    card.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    this._openPrint(card, transfer);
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
    const eggAction = this._needsFirstChoice(isl.id) ? 'Choose an egg' : 'Hatch Egg';
    const missingPack = egg && !this._getAllShells().some(candidate => candidate.id === egg.hatchShellId);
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
          ${missingPack ? 'disabled' : ''}
          title="${missingPack ? 'Reinstall this shell pack to hatch' : eggAction}"
        >
          <span class="shelldex-vessel-aura" style="background: radial-gradient(circle, ${egg.accent}88 0%, transparent 72%);"></span>
          <span class="shelldex-vessel-shadow"></span>
          ${renderEggArt(egg, 'shelldex-vessel-img', egg.name)}
          <span class="shelldex-vessel-hover-tip">${missingPack ? 'Reinstall the shell pack' : eggAction}</span>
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

          <div class="island-camera" role="group" aria-label="Island zoom">
            <button type="button" data-zoom="out" aria-label="Zoom out">${dexIcons.renderHudIcon('minus', 16)}</button>
            <button type="button" data-zoom="reset" title="Reset the view">Reset</button>
            <button type="button" data-zoom="in" aria-label="Zoom in">${dexIcons.renderHudIcon('plus', 16)}</button>
          </div>
          <div class="shelldex-island-dock">
            <button type="button" class="shelldex-dock-icon-btn" data-action="prev-island" aria-label="Previous Island" title="Previous Island ([)">${dexIcons.renderHudIcon('chevronLeft', 16)}</button>
            <span class="shelldex-dock-island-name" id="shelldexIslandTitle">${escapeHtml(isl.name)}</span>
            <button type="button" class="shelldex-dock-icon-btn" data-action="next-island" aria-label="Next Island" title="Next Island (])">${dexIcons.renderHudIcon('chevronRight', 16)}</button>

            <span class="shelldex-dock-sep" aria-hidden="true"></span>

            <button type="button" class="shelldex-dock-pill-btn" data-action="open-gallery" title="Open All Islands Gallery Grid">
              <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="dashboard">
                <path fill-rule="evenodd" d="M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z" clip-rule="evenodd"/>
              </svg>
              <span>Gallery</span>
            </button>

            ${isEgg
              ? `<button type="button" class="shelldex-dock-accent-btn" id="btnDockHatchEgg" ${missingPack ? 'disabled' : ''}>${missingPack ? 'Pack missing' : eggAction}</button>`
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
      const anchor = `left: ${isl.anchor.x}%; top: ${isl.anchor.y}%;`;

      return `
        <button
          type="button"
          class="shelldex-gallery-tile ${isActive ? 'is-active' : ''}"
          data-gallery-island="${isl.id}"
          aria-label="${escapeHtml(isl.name)}"
        >
          <img class="shelldex-gallery-scape" src="${isl.scapeUrl}" alt="" draggable="false" />
          ${isEgg
            ? `<span class="shelldex-gallery-vessel is-egg" style="${anchor}">${renderEggArt(egg, 'gallery-egg')}</span>`
            : `<img class="shelldex-gallery-vessel is-shell ${stripClass}" src="${idleInfo.url}" style="${anchor}" alt="" draggable="false" />`}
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

  _showHatchReveal(source) {
    const { island, egg, shell, scene } = this.revealState;
    const edition = this._edition(shell);
    const name = escapeHtml(edition?.name || shell.shortName || shell.name);
    const { number } = this.getHabitat(shell.id);
    source ??= this.container.querySelector('#shelldexActiveVessel .shelldex-vessel-img');
    const rest = this._resolveRestSprite(shell);
    const folder = getShellAssetBasePath(shell);
    const idleUrl = edition?.growth ? this._resolveIdleSprite(shell).url : folder + '/idle.gif';
    const deployed = this.app?.isShellDeployed?.(shell.id);
    this.container.insertAdjacentHTML('beforeend', `
      <dialog id="shelldexRevealOverlay" class="hatch-scene" data-egg="${egg.id}" aria-label="Hatching ${escapeHtml(egg.name)}">
        <div class="hatch-night" aria-hidden="true"></div>
        <div class="hatch-sky" aria-hidden="true"></div>
        <div class="hatch-horizon" aria-hidden="true"></div>
        <div class="hatch-island" aria-hidden="true"></div>
        <div class="hatch-shadow" aria-hidden="true"></div>
        <canvas aria-hidden="true"></canvas>
        <span class="hatch-friend" aria-hidden="true">
          <img class="hatch-idle" src="${idleUrl}" data-fallback-src="${rest.url}" alt="">
          <img class="hatch-rest" src="${rest.url}" alt="">
        </span>
        <audio preload="none"></audio>
        ${dexHatch.soundButton}
        <button type="button" id="btnRevealSkip" autofocus>Skip ${dexIcons.renderHudIcon('chevronRight', 15)}</button>
        <div class="hatch-result" inert>
          <button type="button" class="hatch-flip" aria-label="Flip ${name} card" aria-pressed="false">
            <span class="hatch-print" data-shell="${escapeHtml(shell.id)}">
              <span class="hatch-turn">
                ${this._renderPrint(shell, number, island, edition)}
                <span class="hatch-back" id="hatchBack" data-back="${this.state.cardBack}" data-plate="${escapeHtml(edition?.rarity || 'Classic')}">
                  <span class="hatch-number">#${number}</span>
                </span>
              </span>
            </span>
          </button>
          <div class="hatch-caption">
            <div class="hatch-place">Companion unlocked</div>
            <h2 class="shelldex-reveal-title" id="hatchName">${name}</h2>
            <button type="button" id="btnHatchGreet" disabled title="Greet ${name} again">
              “${escapeHtml(egg.greeting)}” ${dexIcons.renderHudIcon('refresh', 13)}
            </button>
            <div class="hatch-actions">
              <button type="button" id="btnRevealInspect">${dexIcons.renderHudIcon('photo', 17)} Card details</button>
              <button type="button" id="btnRevealDeploy" ${deployed ? 'hidden' : ''}>
                ${dexIcons.renderHudIcon('monitor', 17)} Deploy to desktop
              </button>
            </div>
          </div>
          <button type="button" id="btnRevealContinue">Continue ${dexIcons.renderHudIcon('arrowRight', 16)}</button>
          <div class="hatch-replays" role="group" aria-label="Replay the hatch"></div>
        </div>
      </dialog>
    `);
    const dialog = this.container.querySelector('#shelldexRevealOverlay');
    const dismiss = () => this.dismissReveal();
    dialog.querySelector('#btnRevealContinue').addEventListener('click', () => {
      if (this.viewMode !== 'island' || dialog.classList.contains('is-instant') || this.motionPreference?.matches) return dismiss();
      const from = dialog.querySelector('.hatch-friend').getBoundingClientRect();
      dismiss();
      const arrival = this.container.querySelector('#shelldexActiveVessel img');
      if (arrival) dexHatch.returnToIsland(dialog, from, arrival);
    });
    dialog.querySelector('#btnRevealInspect').addEventListener('click', () => {
      const transfer = !this.motionPreference?.matches && !dialog.classList.contains('is-instant')
        ? { dialog, from: dialog.querySelector('.hatch-friend').getBoundingClientRect() } : null;
      this._closeHatch();
      this._inspectIslandShell(shell.id, transfer);
    });
    dialog.querySelector('#btnRevealDeploy').addEventListener('click', () => {
      dismiss();
      if (!this.app?.isShellDeployed?.(shell.id)) this.app?.toggleShellDeployment?.(shell.id);
    });
    const quiet = () => {
      const settings = this.app?.settings?.settings;
      return this.app?.doNotDisturb || settings?.do_not_disturb || settings?.zen_sanctuary_mode ||
        /^(MUTE|MUTE_ALL)$|SILENT/i.test(settings?.mute_level);
    };
    this.stopHatch = dexHatch.open(dialog, source, shell, scene, this.motionPreference, dismiss, quiet, egg);
  }

  _browsePacks() {
    return openPackCollection(this.app);
  }

  _bindEvents(catalog) {
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;

    this.container.querySelectorAll('[data-shelldex-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setViewMode(btn.getAttribute('data-shelldex-mode'));
      });
    });

    this.container.querySelector('#browseShellDex')?.addEventListener('click', () => this._browsePacks());
    const newEggBtn = this.container.querySelector('#btnShelldexNewEgg');
    if (newEggBtn) {
      newEggBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.eggPickerOpen) return this._openEggPicker();
        this.container.querySelector('[data-action="close-egg-popover"]').click();
      });
    }

    this.container.querySelector('[data-action="more-eggs"]')?.addEventListener('click', () => {
      this.showAllEggs = !this.showAllEggs;
      this.render();
      this.container.querySelector('[data-action="more-eggs"]')?.focus({ preventScroll: true });
    });

    const closeEggBtn = this.container.querySelector('[data-action="close-egg-popover"]');
    if (closeEggBtn) {
      closeEggBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.eggPickerOpen = false;
        this.render();
        this.container.querySelector('#btnShelldexNewEgg')?.focus();
      });
    }

    this.container.querySelectorAll('[data-place-egg]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const from = btn.querySelector('.egg-stone')?.getBoundingClientRect();
        const placed = this.placeNewEgg(btn.getAttribute('data-place-egg'), this.activeIslandId, btn.querySelector('img'));
        if (!placed || this.revealState) return;
        this.container.querySelector('#shelldexActiveVessel')?.focus({ preventScroll: true });
        if (from && !this.motionPreference?.matches) dexEggs.land(this.container, from);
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
        const targetId = btn.getAttribute('data-dex-egg-island') || this._getPendingEggEntries()[0]?.island.id;
        if (this._needsFirstChoice(targetId)) return this._openEggPicker(targetId);
        if (this.viewMode === 'dex') {
          this.activeIslandId = targetId;
          const image = this.container.querySelector('[data-dex-egg-island] img');
          return this.hatchActiveIslandEgg(image);
        }
        const from = btn.querySelector('.egg-stone')?.getBoundingClientRect();
        this.selectIsland(targetId);
        if (from && !this.motionPreference?.matches) dexEggs.land(this.container, from);
      });
    });

    const searchInput = this.container.querySelector('#shelldexSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        this.searchQuery = searchInput.value;
        this._filterDex();
      });
      this.container.querySelector('#resetDexFilters').addEventListener('click', () => {
        this.searchQuery = searchInput.value = '';
        this.activeCategory = 'All';
        this._filterDex();
        searchInput.focus();
      });
      this.container.querySelectorAll('[data-dex-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeCategory = btn.dataset.dexCat;
          this._filterDex();
        });
      });
      const grid = this.container.querySelector('#shelldexDexGrid');
      grid.querySelectorAll('[data-style-slot]').forEach(slot =>
        this._bindStyleSlot(slot, this._styleGroups[Number(slot.dataset.styleSlot)]));
      this._openPrint = this._bindDexDetails(grid, catalog);
      grid.addEventListener('keydown', event => {
        const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
        if (!(event.key in offsets)) return;
        const cards = Array.from(grid.querySelectorAll('.dex-specimen-card:not([hidden])'));
        const index = cards.indexOf(event.target);
        if (index < 0) return;
        event.preventDefault();
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
        const next = cards[index + offsets[event.key] * (vertical ? columns : 1)];
        if (next) {
          next.focus();
          if (next.dataset.dexShell) this._selectSpecimen(next);
        }
      });
    }

    this.container.querySelectorAll('[data-zoom]').forEach(button => {
      button.addEventListener('click', () => {
        const mode = button.dataset.zoom;
        const zoom = mode === 'reset' ? SHELLDEX_DEFAULT_ZOOM : this.cam.targetZoom * (mode === 'in' ? 1.2 : 1 / 1.2);
        this.setZoom(zoom);
      });
    });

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

    const chooseOrHatch = () => this._needsFirstChoice(this.activeIslandId)
      ? this._openEggPicker() : this.hatchActiveIslandEgg();
    const activeVesselBtn = this.container.querySelector('#shelldexActiveVessel');
    const dockHatchBtn = this.container.querySelector('#btnDockHatchEgg');
    if (activeVesselBtn) {
      activeVesselBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const occ = this.state.occupants[this.activeIslandId];
        if (occ && occ.kind === 'egg') {
          chooseOrHatch();
        } else if (occ && occ.shellId) {
          this._inspectIslandShell(occ.shellId);
        }
      });
    }
    if (dockHatchBtn) {
      dockHatchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        chooseOrHatch();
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
        if (ev.target && ev.target.closest('.shelldex-island-dock, .shelldex-island-vessel, .island-camera')) return;
        this.setZoom(SHELLDEX_DEFAULT_ZOOM, { resetPan: true });
      });

      viewport.addEventListener('pointerdown', (ev) => {
        if (ev.target && ev.target.closest('.shelldex-island-dock, .shelldex-island-vessel, .island-camera')) return;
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
            if (this.motionPreference?.matches) this._snapCamera();
            return;
          }
        }
        if (this.motionPreference?.matches) return;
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
        if (this.revealState || !this.app || this.app.currentTab !== 'tab-shelldex') return;
        if (e.key === 'Escape' && this.eggPickerOpen) {
          this.container.querySelector('[data-action="close-egg-popover"]')?.click();
          return;
        }
        if (this.eggPickerOpen) return;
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
    if (this.motionPreference?.matches) {
      frameEl.style.transform = `translate(${this.cam.panX}px, ${this.cam.panY}px) scale(${this.cam.zoom})`;
      return;
    }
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
    if (this.revealState || this.eggPickerOpen) return;
    if (this.motionPreference?.matches) {
      this._snapCamera();
      return;
    }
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
