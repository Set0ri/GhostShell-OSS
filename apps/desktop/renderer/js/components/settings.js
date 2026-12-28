/**
 * Settings opens on General. Search covers all categories and temporarily
 * expands matching groups while preserving the user's disclosure choices.
 */
/* Zero Borders Policy: border: none !important; */

const SettingsThemes = typeof ThemePicker !== 'undefined' ? ThemePicker : require('./theme_picker.js');
const SettingsScenes = typeof PreviewScenes !== 'undefined' ? PreviewScenes : require('./panel_controls.js').PreviewScenes;

let dataModule = null;
if (typeof ALL_COMPANIONS !== 'undefined') {
  dataModule = { ALL_COMPANIONS, findCompanion: (typeof findCompanion !== 'undefined' ? findCompanion : null) };
} else if (typeof require !== 'undefined') {
  try {
    dataModule = require('../data.js');
  } catch (e) {
    try {
      dataModule = require('./data.js');
    } catch (e2) {}
  }
}
const ALL_SHELLS = (dataModule && dataModule.ALL_COMPANIONS && dataModule.ALL_COMPANIONS.length)
  ? dataModule.ALL_COMPANIONS
  : ((typeof window !== 'undefined' && window.ALL_COMPANIONS) || []);

const _SettingsHudIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _settingsIcon(name, size = 14, extraClass = '') {
  if (_SettingsHudIcons && typeof _SettingsHudIcons.renderHudIcon === 'function') {
    return _SettingsHudIcons.renderHudIcon(name, size, extraClass);
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

function _formatItemSpawnInterval(sec) {
  const n = Math.max(5, Math.round(Number(sec) || 3600));
  if (n < 60) return `${n}s`;
  if (n < 3600) {
    const mins = Math.floor(n / 60);
    const remSec = n % 60;
    return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  }
  const hrs = Math.floor(n / 3600);
  const remMins = Math.round((n % 3600) / 60);
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

const SWARM_PRESETS = [
  {
    id: 'hogwarts',
    name: 'Hogwarts Duo',
    badge: 'Harry & Draco',
    icon: '',
    hudIcon: 'sparkles',
    desc: 'Spellcraft duels, partner banter & 8-stage duo synchronicity',
    shells: ['harry_shimeji', 'draco_shimeji']
  },
  {
    id: 'strawhat',
    name: 'Straw Hat Crew',
    badge: 'Luffy, Zoro, Sanji, Nami',
    icon: '',
    hudIcon: 'trophy',
    desc: 'Chaotic pirate foraging, meat feasts & high-seas adventure',
    shells: ['luffy_shimeji', 'zoro_shimeji', 'sanji_shimeji', 'nami_shimeji']
  },
  {
    id: 'arcane',
    name: 'Arcane Squad',
    badge: 'Jinx, Vi, Caitlyn, Ekko',
    icon: '',
    hudIcon: 'zap',
    desc: 'Piltover & Zaun kinetic crew and wall-jump parkour acrobatics',
    shells: ['jinx_shimeji', 'vi_shimeji', 'caitlyn_shimeji', 'ekko_shimeji']
  },
  {
    id: 'starlight_flame',
    name: 'Starlight & Flame',
    badge: 'Starlight Witch & Ignis',
    icon: '',
    hudIcon: 'sun',
    desc: 'Celestial twilight sorcery meets blazing solar flare spirit',
    shells: ['antigravity_witch_24fps_shimeji', 'ignis_shimeji']
  }
];

const SETTINGS_SEARCH_SVG = `<svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="search"><path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5ZM2.25 10.5a8.25 8.25 0 1 1 14.59 5.28l4.69 4.69a.75.75 0 1 1-1.06 1.06l-4.69-4.69A8.25 8.25 0 0 1 2.25 10.5Z" clip-rule="evenodd"/></svg>`;

class SettingsComponent {
  constructor(app) {
    this.app = app;
    this.container = typeof document !== 'undefined' ? document.getElementById('settingsContainer') : null;
    this.activeCategory = 'physics';
    this.searchQuery = '';
    this.settings = {
      companion_name: '',
      user_name: '',
      user_priorities: 'Master coding & AI architectures',
      mute_level: 'BALANCED',
      bubble_style: 'COMPACT_BADGE',
      chat_display_mode: 'show chat notification bubble',
      hide_chat_bubble: false,
      hover_modal_enabled: true,
      do_not_disturb: false,
      auto_quiet_typing: true,
      evolution_enabled: true,
      type_along: false,
      shared_story_enabled: true,
      ai_temperature: 0.75,
      bubble_reply_length: 'SHORT',
      episodic_memory_depth: 'RECENT_20',
      heartbeat_cooldown_sec: 45,
      hourly_api_cap: 30,
      pace_factor: 1.0,
      scale: 0.50,
      fps: 24,
      rail_collapsed: true,
      is_docked: false,
      chill_auto_mode: false,
      zen_sanctuary_mode: false,
      duo_mode_enabled: false,
      secondary_shell_id: 'antigravity_shimeji',
      secondary_scale: 0.8,
      vision_hz: 1,
      gemini_api_key: '',
      stay_on_top: true,
      diagnostics_hud_enabled: false,
      wall_climb_enabled: true,
      window_sensing_enabled: true,
      auto_window_visits: true,
      ceiling_walk_enabled: true,
      lighting_enabled: true,
      shell_lighting_overrides: {},
      yor_walk_steps: 6,
      yor_run_steps: 6,
      window_perch_seconds: 12,
      gravity: 1.5,
      bounce_factor: 0.5,
      friction: 0.92,
      proximity_interactions_enabled: true,
      draco_harry_sync_enabled: true,
      wall_jump_acrobatics_enabled: true,
      auto_item_spawns_enabled: true,
      item_spawn_interval_sec: 3600,
      item_stats: {
        global: {
          coinsCollected: 0,
          meatCollected: 0,
          foodCollected: 0,
          totalItems: 0,
          totalFights: 0
        },
        by_shell: {},
        coinsCollected: 0,
        meatCollected: 0,
        foodCollected: 0,
        totalItems: 0,
        fightsWon: 0,
        fightsLost: 0,
        winRate: 0
      }
    };
    this.isApiKeyVisible = false;
    this._loadSettings();
  }

  async _loadSettings() {
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.getSettings === 'function') {
      try {
        const loaded = await window.ghostShellApi.getSettings();
        if (loaded) {
          this.settings = Object.assign({}, this.settings, loaded);
          this.app?.labs?.syncMotionPreferences?.(this.settings);
          if (this.app && loaded.lighting_enabled !== undefined) {
            this.app.lightingEnabled = Boolean(loaded.lighting_enabled);
          }
          if (this.app && loaded.shell_lighting_overrides && typeof loaded.shell_lighting_overrides === 'object') {
            this.app.shellLightingOverrides = { ...loaded.shell_lighting_overrides };
          }
          if (this.container && this.container.innerHTML) {
            this.render();
          }
        }
      } catch (e) {
        console.warn('Error loading settings in SettingsComponent:', e);
      }
    }
  }

  saveSetting(key, value) {
    this.settings[key] = value;
    if (this.app && typeof this.app.saveSetting === 'function') {
      this.app.saveSetting(key, value);
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      const update = { [key]: value };
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings(update);
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'settings-updated', settings: update });
      }
    }
  }

  isShellLightingEnabled(shellId) {
    if (this.app && typeof this.app.isShellLightingEnabled === 'function') {
      return this.app.isShellLightingEnabled(shellId);
    }
    const overrides = this.settings.shell_lighting_overrides || {};
    if (shellId && typeof overrides[shellId] === 'boolean') {
      return overrides[shellId];
    }
    return this.settings.lighting_enabled !== false;
  }

  setDocked(pinned) {
    // The overlay applies is_docked directly. An additional pin action would invert it.
    this.saveSetting('is_docked', pinned);
    this.app?.labs?.syncMotionPreferences?.({ is_docked: pinned });
    this.render();
  }

  setLightingState(enabled) {
    const isLit = Boolean(enabled);
    this.settings.lighting_enabled = isLit;
    this.settings.shell_lighting_overrides = {};
    if (this.app && typeof this.app.saveSetting === 'function') {
      this.app.saveSetting('lighting_enabled', isLit);
      this.app.saveSetting('shell_lighting_overrides', {});
    }
    if (this.app) {
      this.app.lightingEnabled = isLit;
      this.app.shellLightingOverrides = {};
      if (this.app.header && typeof this.app.header.update === 'function') {
        this.app.header.update();
      }
      if (this.app.wardrobe && typeof this.app.wardrobe.updateGrid === 'function') {
        this.app.wardrobe.updateGrid();
      }
      if (this.app.stage && typeof this.app.stage.update === 'function') {
        this.app.stage.update();
      }
      if (this.app.labs && typeof this.app.labs.setLightingEnabled === 'function') {
        this.app.labs.setLightingEnabled(isLit, false);
      }
    }
    this.updatePreviewLighting(isLit);
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      const update = { lighting_enabled: isLit, shell_lighting_overrides: {} };
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings(update);
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'settings-updated', settings: update });
        window.ghostShellApi.notifyOverlay({ type: 'lighting-updated', lighting_enabled: isLit, reset_overrides: true });
      }
    }
  }

  getAllCompanions() {
    if (ALL_SHELLS && ALL_SHELLS.length > 0) {
      return ALL_SHELLS;
    }
    if (this.app && this.app.companions && this.app.companions.length > 0) {
      return this.app.companions;
    }
    return [];
  }

  getCompanion(shellId) {
    if (dataModule && typeof dataModule.findCompanion === 'function') {
      const found = dataModule.findCompanion(shellId);
      if (found) return found;
    }
    const all = this.getAllCompanions();
    return all.find(s =>
      s.id === shellId ||
      s.id === `${shellId}_shimeji` ||
      (s.shortName && s.shortName.toLowerCase() === String(shellId).toLowerCase())
    ) || null;
  }

  getGlobalItemStats() {
    const raw = this.settings.item_stats || {};
    const g = raw.global || {};
    return {
      coinsCollected: g.coinsCollected !== undefined ? g.coinsCollected : (raw.coinsCollected || 0),
      meatCollected: g.meatCollected !== undefined ? g.meatCollected : (raw.meatCollected || 0),
      foodCollected: g.foodCollected !== undefined ? g.foodCollected : (raw.foodCollected || 0),
      totalItems: g.totalItems !== undefined ? g.totalItems : (raw.totalItems || 0),
      totalFights: g.totalFights !== undefined ? g.totalFights : ((raw.fightsWon || 0) + (raw.fightsLost || 0))
    };
  }

  _resolveSafeAvatarUrl(shell) {
    if (!shell) return '../../../assets/characters/ghostshell/preview.png';
    const isLiveWindow = typeof window !== 'undefined' && window.location &&
      (window.location.protocol === 'file:' || window.location.protocol === 'http:') &&
      !window.__TEST_MODE__;
    if (isLiveWindow && typeof window.isCompanionAssetAvailable === 'function' && !window.isCompanionAssetAvailable(shell)) {
      return '../../../assets/characters/ghostshell/preview.png';
    }
    return shell.avatar || `../../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`;
  }

  getLeaderboardData() {
    const raw = this.settings.item_stats || {};
    const byShell = raw.by_shell || {};
    const all = this.getAllCompanions();
    const list = all.map(shell => {
      const s = byShell[shell.id] || {
        coinsCollected: 0,
        meatCollected: 0,
        foodCollected: 0,
        totalItems: 0,
        fightsWon: 0,
        fightsLost: 0,
        winRate: 0.0
      };
      return {
        shell,
        id: shell.id,
        name: shell.shortName || shell.name,
        category: shell.category || 'Embodied AI',
        avatar: this._resolveSafeAvatarUrl(shell),
        coinsCollected: s.coinsCollected || 0,
        meatCollected: s.meatCollected || 0,
        foodCollected: s.foodCollected || 0,
        totalItems: s.totalItems || 0,
        fightsWon: s.fightsWon || 0,
        fightsLost: s.fightsLost || 0,
        winRate: s.winRate || 0.0
      };
    });
    list.sort((a, b) => {
      if (b.totalItems !== a.totalItems) return b.totalItems - a.totalItems;
      if (b.fightsWon !== a.fightsWon) return b.fightsWon - a.fightsWon;
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  spawnDesktopItem(itemType) {
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.spawnItem === 'function') {
        window.ghostShellApi.spawnItem(itemType);
      } else if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'spawn-item', itemType });
      }
    }
    if (this.app && this.app.overlayApp && typeof this.app.overlayApp.spawnItem === 'function') {
      this.app.overlayApp.spawnItem(itemType);
    }
  }

  isShellDeployed(shellId) {
    if (this.app && typeof this.app.isShellDeployed === 'function') {
      return this.app.isShellDeployed(shellId);
    }
    if (this.app && this.app.deployedShells) {
      return this.app.deployedShells.has(shellId);
    }
    return false;
  }

  getDeployedShellIds() {
    if (this.app && this.app.deployedShells) {
      return Array.from(this.app.deployedShells);
    }
    const curShell = this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null;
    if (curShell && this.isShellDeployed(curShell.id)) {
      return [curShell.id];
    }
    return [];
  }

  setCategoryFilter(category) {
    this.activeCategory = category || 'all';
    const container = this.container || (typeof document !== 'undefined' ? document.getElementById('settingsContainer') : null);
    if (!container || typeof container.querySelectorAll !== 'function') return;

    const q = this.searchQuery.trim().toLowerCase();
    const words = q.split(/\s+/);
    const matchesQuery = text => {
      const lower = text.toLowerCase();
      return words.every(word => lower.includes(word));
    };
    container.querySelectorAll('.settings-category-pill').forEach(pill => {
      const selected = !q && pill.getAttribute('data-settings-category-pill') === this.activeCategory;
      if (selected) pill.classList.add('active');
      else pill.classList.remove('active');
      pill.setAttribute?.('aria-pressed', String(selected));
    });

    // Narrow the live controls in place. Local collection searches own the
    // character names, so a name in the roster never matches a preference.
    let count = 0;
    const groupText = el => {
      const terms = el.dataset.terms || '';
      return el.matches('[data-strip="fleet"], :has(#duoModeOptions)') ? terms : terms + ' ' + el.textContent;
    };
    const filterChildren = (children, searching) => {
      const hits = searching ? children.filter(el => matchesQuery(groupText(el))) : [];
      for (const el of children) el.hidden = hits.length > 0 && !hits.includes(el);
    };
    container.querySelectorAll('.settings-section-card').forEach(card => {
      const cats = (card.getAttribute('data-settings-category') || 'all').split(' ');
      const groups = Array.from(card.children || []).filter(el => !el.matches('.section-head-row, .section-step-badge'));
      const visible = q
        ? matchesQuery([card.getAttribute('data-search-text'), card.querySelector?.('.section-head-title')?.textContent,
            ...groups.map(groupText)].join(' '))
        : this.activeCategory === 'all' || cats.includes(this.activeCategory) || cats.includes('all');
      card.style.display = visible ? 'flex' : 'none';
      if (visible) {
        count++;
        card.classList.remove('settings-card-hidden');
      } else card.classList.add('settings-card-hidden');
      filterChildren(groups, q && visible);
      for (const group of groups) {
        const searching = visible && q && !group.hidden;
        if (group.matches('.settings-subcard')) {
          filterChildren([...group.querySelectorAll(':scope > .settings-switch-row')], searching);
        }
        if (group.tagName !== 'DETAILS') continue;
        const fields = group.querySelectorAll(':scope > .disclosure-body > :is(.slider-group, .settings-input-group)');
        filterChildren([...fields], searching);
        if (searching) {
          if (!group.hasAttribute('data-was-open')) group.dataset.wasOpen = String(group.open);
          group.open = true;
        } else if (group.hasAttribute('data-was-open')) {
          group.open = group.dataset.wasOpen === 'true';
          delete group.dataset.wasOpen;
        }
      }
    });
    const empty = container.querySelector?.('#settingsNoResults');
    if (empty) empty.hidden = count > 0 || !q;
    const results = container.querySelector?.('#settingsResultCount');
    if (results) {
      results.hidden = !count || !q;
      results.textContent = count + (count === 1 ? ' section' : ' sections');
    }
  }

  setSearchQuery(query) {
    this.searchQuery = String(query || '');
    const clearBtn = (typeof document !== 'undefined') ? document.getElementById('btnClearSettingsSearch') : null;
    if (clearBtn) {
      clearBtn.style.display = this.searchQuery.trim() ? 'inline-flex' : 'none';
    }
    this.setCategoryFilter(this.activeCategory);
    this._autoGrowTextareas();
  }

  async deployPreset(presetId) {
    const preset = SWARM_PRESETS.find(p => p.id === presetId);
    if (!preset) return;

    for (const shellId of preset.shells) {
      if (this.app && typeof this.app.toggleShellDeployment === 'function') {
        if (!this.app.isShellDeployed(shellId)) {
          if (this.app.swarmMode !== undefined && preset.shells.length > 1) {
            this.app.swarmMode = true;
          }
          await this.app.toggleShellDeployment(shellId);
        }
      } else if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.deployShell === 'function') {
        await window.ghostShellApi.deployShell(shellId);
        if (this.app && this.app.deployedShells) {
          this.app.deployedShells.add(shellId);
        }
      }
    }

    if (this.app) {
      if (this.app.header && typeof this.app.header.update === 'function') this.app.header.update();
      if (this.app.wardrobe && typeof this.app.wardrobe.updateGrid === 'function') this.app.wardrobe.updateGrid();
      if (this.app.stage && typeof this.app.stage.triggerJump === 'function') this.app.stage.triggerJump();
    }
    this.render();
  }

  async recallAllSwarm() {
    if (this.app && typeof this.app.recallSwarm === 'function') {
      await this.app.recallSwarm();
    } else if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.getDeployedShells === 'function' && typeof window.ghostShellApi.recallShell === 'function') {
        const deployed = await window.ghostShellApi.getDeployedShells();
        for (const id of deployed) {
          await window.ghostShellApi.recallShell(id);
        }
      }
      if (this.app && this.app.deployedShells) {
        this.app.deployedShells.clear();
      }
    }

    if (this.app) {
      if (this.app.header && typeof this.app.header.update === 'function') this.app.header.update();
      if (this.app.wardrobe && typeof this.app.wardrobe.updateGrid === 'function') this.app.wardrobe.updateGrid();
    }
    this.render();
  }

  focusCompanion(shellId) {
    if (this.app && typeof this.app.selectShell === 'function') {
      this.app.selectShell(shellId);
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.focusDashboard === 'function') {
        window.ghostShellApi.focusDashboard();
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'focus-companion', shellId });
        window.ghostShellApi.notifyOverlay({ type: 'switch-shell', shellId });
      }
    }
    this.render();
  }

  triggerCompanionAction(shellId) {
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function') {
      const comp = this.getCompanion(shellId);
      const actionName = (comp && comp.special_action_name) ? comp.special_action_name.toLowerCase() : 'special';
      window.ghostShellApi.triggerAction(shellId, actionName);
    }
    if (this.app && this.app.stage && this.app.currentShellId === shellId) {
      this.app.stage.currentState = 'special';
      this.app.stage.update();
      this.app.stage.triggerJump();
    }
  }

  async toggleFleetCompanion(shellId) {
    if (this.app && typeof this.app.toggleShellDeployment === 'function') {
      await this.app.toggleShellDeployment(shellId);
    } else if (typeof window !== 'undefined' && window.ghostShellApi) {
      const isDeployed = this.isShellDeployed(shellId);
      if (isDeployed && typeof window.ghostShellApi.recallShell === 'function') {
        await window.ghostShellApi.recallShell(shellId);
        if (this.app && this.app.deployedShells) this.app.deployedShells.delete(shellId);
      } else if (!isDeployed && typeof window.ghostShellApi.deployShell === 'function') {
        await window.ghostShellApi.deployShell(shellId);
        if (this.app && this.app.deployedShells) this.app.deployedShells.add(shellId);
      }
    }
    if (this.app) {
      if (this.app.header && typeof this.app.header.update === 'function') this.app.header.update();
      if (this.app.wardrobe && typeof this.app.wardrobe.updateGrid === 'function') this.app.wardrobe.updateGrid();
    }
    this.render();
  }

  _escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     PURE SINGLE-COLUMN GHOSTSHELL 2.0 SETTINGS BUILDERS
     ======================================================================== */

  _renderPageHeaderAndSearchToolbar(isLightingOn) {
    const categories = [
      { id: 'physics', icon: 'sliders', label: 'General' },
      { id: 'swarm', icon: 'chat', label: 'Behavior' },
      { id: 'system', icon: 'theme', label: 'Appearance' },
      { id: 'companions', icon: 'ghost', label: 'Companions' },
      { id: 'ai', icon: 'sparkles', label: 'AI &amp; memory' },
      { id: 'items', icon: 'backpack', label: 'Items' },
      { id: 'all', icon: 'dashboard', label: 'All' }
    ];

    return `
      <div class="settings-page-header">
        <h1 class="settings-title">Settings</h1>
        <span id="settingsResultCount" role="status" hidden></span>
        <button type="button" class="settings-quick-lighting-pill" id="btnSettingsQuickLighting" aria-pressed="${isLightingOn}" title="Change lighting for all companions and clear individual overrides">
          ${_settingsIcon(isLightingOn ? 'sparkles' : 'moonStar', 14)} Lighting
        </button>
        <div data-shell-control class="settings-embedded-search-wrap">
          <span class="settings-search-icon">${SETTINGS_SEARCH_SVG}</span>
          <input
            type="text"
            class="settings-embedded-search-input"
            id="settingsSearchInput"
            value="${this._escapeHtml(this.searchQuery)}"
            placeholder="Search all settings"
            aria-label="Search settings" aria-keyshortcuts="Control+f Meta+f"
          />
          <button
            type="button"
            class="settings-search-clear-btn"
            id="btnClearSettingsSearch"
            style="display: ${this.searchQuery.trim() ? 'inline-flex' : 'none'};"
            title="Clear search"
            aria-label="Clear search"
          ><svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="xCircle"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z" clip-rule="evenodd"/></svg></button>
        </div>
      </div>
      <div class="settings-category-filter-bar" role="group" aria-label="Settings sections">
        <div class="settings-category-pills-row">
          ${categories.map(cat => `<button class="settings-category-pill ${this.activeCategory === cat.id ? 'active' : ''}" type="button" data-settings-category-pill="${cat.id}">${_settingsIcon(cat.icon, 15)} <span>${cat.label}</span></button>`).join('')}
        </div>
      </div>
      <div id="settingsNoResults" class="panel-empty" role="status" hidden>
        No matching settings. <button type="button" id="settingsResetSearch">Clear search</button>
      </div>
    `;
  }

  _renderMovementAndBodySection(curShell, isLightingOn, isDeployed) {
    const sizes = this.app?.shellSizes;
    const scene = SettingsScenes.resolve(this.settings.size_preview_scene, this.app?.currentTheme);
    this.sizeTarget = curShell.id || this.app?.currentShellId;
    const scaleRatio = sizes?.get(this.sizeTarget) ?? this.app?.scale ?? this.settings.scale ?? 0.5;
    const targets = [...(this.app?.companions || [])].sort((a,b) =>
      Number(!!this.app.isShellDeployed?.(b.id)) - Number(!!this.app.isShellDeployed?.(a.id))
        || a.name.localeCompare(b.name));
    const picker = sizes && targets.length ? `
      <div class="shell-size-target">
        <select id="shellSizeTarget" aria-label="Shell to resize">${targets.map(s =>
          `<option value="${this._escapeHtml(s.id)}" ${this.sizeTarget === s.id ? 'selected' : ''}>${this.app.isShellDeployed?.(s.id) ? '● ' : ''}${this._escapeHtml(s.name)}</option>`
        ).join('')}</select>
        <button type="button" id="resetShellSize" title="Use the default size for this shell">Reset</button>
      </div>` : '';
    const scaleVal = scaleRatio * 100;
    const canonicalRelPct = Math.round((scaleRatio / 0.50) * 100);
    const spriteSrc = this._sizeSprite(curShell);

    return `<div class="settings-section-card" data-settings-category="physics" data-search-text="general active shell deploy recall character card profile desktop size movement scale dimensions pinned roaming visibility always top hover stage background scene preview">
        <div class="settings-shell-card" data-terms="active shell character card profile">
          <span class="section-step-badge">SECTION 01 · ACTIVE SHELL</span>
          <div class="settings-shell-avatar-box">
            <img src="${spriteSrc}" data-fallback-src="../../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(curShell.name)}" />
          </div>
          <div class="settings-shell-info">
            <div class="settings-shell-title-row">
              <span class="settings-shell-name">${this._escapeHtml(this.settings.companion_name || curShell.name)}</span>
              <span class="status-pill" title="${isDeployed ? 'ACTIVE' : 'RESTING'}" style="${isDeployed ? 'background-color: rgba(16, 185, 129, 0.16); color: #10B981;' : ''}">
                ${isDeployed ? 'Deployed' : 'Resting'}
              </span>
            </div>
            <div class="settings-shell-sub">Desktop companion</div>
          </div>
          <div class="settings-hero-cta-group">
            <button type="button" class="ghost-pill-btn" id="btnSettingsOpenShelldex">${_settingsIcon('backpack', 14)} Shelldex</button>
            <button type="button" class="ghost-pill-btn" id="btnSettingsEditCard">${_settingsIcon('pencil', 14)} Edit card</button>
            <button type="button" class="shell-deploy settings-recall-btn ${isDeployed ? 'deployed' : ''}" id="btnSettingsRecall">
              ${_SettingsHudIcons.renderDeployLabel(isDeployed)}
            </button>
          </div>
        </div>
        <span class="section-step-badge">SECTION 02 · MOVEMENT &amp; BODY</span>
        <div class="motion-layout" data-terms="resize scale dimensions movement pin roam stage background scene preview">
          <div class="slider-group">
            <div class="slider-labels">
              <span class="settings-input-label">Desktop size · this shell only</span>
              <span id="scaleValLabel" class="settings-slider-val">${canonicalRelPct}% (${Math.round(scaleRatio * 120)}px)</span>
            </div>
            ${picker}
            <input type="range" class="styled-range" aria-label="Desktop size" title="${this._sizeDefaultLabel()}" id="scaleSlider" min="1" max="250" step="0.5" value="${scaleVal}" />
            <div class="settings-preset-pills-row">
              <button class="voice-pill ${Math.abs(scaleRatio - 0.375) < 0.025 ? 'active' : ''}" id="btnScalePreset75" type="button" data-scale-ratio="0.375" data-scale-preset="37.5">75% (45px)</button>
              <button class="voice-pill ${Math.abs(scaleRatio - 0.50) < 0.025 ? 'active' : ''}" id="btnScalePreset100" type="button" data-scale-ratio="0.50" data-scale-preset="50">100% (60px)</button>
              <button class="voice-pill ${Math.abs(scaleRatio - 0.725) < 0.025 ? 'active' : ''}" id="btnScalePreset145" type="button" data-scale-ratio="0.725" data-scale-preset="72.5">145% (87px)</button>
            </div>
          </div>

          <div class="settings-scale-preview-stage ${!isLightingOn ? 'lighting-disabled' : ''}" id="settingsScalePreviewStage" data-scene="${scene}">
            <div class="size-preview-scenes" role="group" aria-label="Stage background">
              ${SettingsScenes.choices.map(([id, label]) => `
                <button type="button" data-size-scene="${id}" aria-pressed="${scene === id}"
                  aria-label="${label}" title="${label}"><span aria-hidden="true"></span></button>
              `).join('')}
            </div>
            <button type="button" class="settings-preview-lighting-chip" id="btnPreviewLightingToggle" aria-label="Lighting for this companion" title="Change lighting for this companion only">
              ${_settingsIcon(isLightingOn ? 'sparkles' : 'moonStar', 12)} <span>${isLightingOn ? 'Light on' : 'Light off'}</span>
            </button>
            <div class="settings-scale-shadow" id="settingsScaleShadow"></div>
            <div class="settings-scale-pedestal" id="settingsScalePedestal"></div>
            <img class="settings-scale-preview-img" id="settingsScalePreviewImg" src="${spriteSrc}" data-fallback-src="../../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(curShell.name)}" />
            <div class="settings-scale-dimension-badge" id="settingsScaleDimensionBadge"></div>
          </div>

          <div class="settings-input-group">
            <span class="settings-input-label">Movement</span>
            <div class="settings-segmented-row">
              <button type="button" class="settings-chip-btn ${!this.settings.is_docked ? 'selected' : ''}" id="btnSpatialRoaming">
                Free roaming
              </button>
              <button type="button" class="settings-chip-btn ${this.settings.is_docked ? 'selected' : ''}" id="btnSpatialPinned">
                Pinned
              </button>
            </div>
          </div>

        </div>
        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Always on top</span>
              <span class="settings-switch-sub">Keep companions above other windows.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkStayOnTop" ${this.settings.stay_on_top !== false ? 'checked' : ''} />
          </label>
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Controls on hover</span>
              <span class="settings-switch-sub">Hover over a companion to see shortcuts.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkHoverModalEnabled" ${this.settings.hover_modal_enabled !== false ? 'checked' : ''} />
          </label>
        </div>
      </div>
      <div class="settings-section-card" data-settings-category="physics" data-search-text="wall climb ceiling hang crawl window perch ledge sit dangle paws feet drag visual scan idle jump glide parachute">
        <div class="section-head-row"><h2 class="section-head-title">Exploration</h2></div>
        <div class="settings-subcard">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Wall climbing</span>
              <span class="settings-switch-sub">Climb screen and window edges.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkWallClimb" ${this.settings.wall_climb_enabled !== false ? 'checked' : ''} />
          </label>

          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Ceiling crawling</span>
              <span class="settings-switch-sub">Travel across the top of the screen.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkCeilingCrawl" ${this.settings.ceiling_walk_enabled !== false ? 'checked' : ''} />
          </label>
        </div>

        <div class="settings-subcard window-sensing-controls">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">${_settingsIcon('monitor', 15)} Window sensing</span>
              <span class="settings-switch-sub">Drag a shell to a window edge to sit. Uses window positions only.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkWindowSensing" ${this.settings.window_sensing_enabled !== false ? 'checked' : ''} />
          </label>
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">${_settingsIcon('wind', 15)} Explore when idle</span>
              <span class="settings-switch-sub">Jump or climb onto ledges to sit and dangle feet or paws.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkAutoWindowVisits" ${this.settings.auto_window_visits !== false ? 'checked' : ''} ${this.settings.window_sensing_enabled === false ? 'disabled' : ''} />
          </label>
        </div>

        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Wall jumps</span>
              <span class="settings-switch-sub">Leap from walls and glide back down.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkWallJumpAcrobatics" ${this.settings.wall_jump_acrobatics_enabled !== false ? 'checked' : ''} />
          </label>
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Rest when idle</span>
              <span class="settings-switch-sub">Sit or lie down more often between moves.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkChillAutoMode" ${this.settings.chill_auto_mode ? 'checked' : ''} />
          </label>
        </div>
        <details class="panel-disclosure" id="physicsDetails" data-terms="physics fps frame rate kinematics">
          <summary>Frame rate and advanced physics ${_settingsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          <div class="disclosure-body">
            <div class="settings-input-group">
              <div class="settings-label-split">
                <span class="settings-input-label">Frame rate</span>
                <span class="settings-label-accent">${this.settings.fps || 24} FPS</span>
              </div>
              <div class="settings-segmented-row">
                ${[24, 30, 60, 90, 120].map(f => `
                  <button type="button" class="settings-chip-btn ${(this.settings.fps || 24) === f ? 'selected' : ''}" id="settingsFps${f}" data-fps-chip="${f}">
                    ${f === 24 ? '24 FPS' : `${f} FPS`}
                  </button>
                `).join('')}
              </div>
              <select id="fpsSelect" class="settings-select" style="display: none;">
                <option value="24" ${(this.settings.fps || 24) === 24 ? 'selected' : ''}>24 FPS</option>
                <option value="30" ${(this.settings.fps || 24) === 30 ? 'selected' : ''}>30 FPS</option>
                <option value="60" ${(this.settings.fps || 24) === 60 ? 'selected' : ''}>60 FPS</option>
                <option value="90" ${(this.settings.fps || 24) === 90 ? 'selected' : ''}>90 FPS</option>
                <option value="120" ${(this.settings.fps || 24) === 120 ? 'selected' : ''}>120 FPS</option>
              </select>
            </div>
            ${[
              ['yor_walk_steps', 'Yor · Walking distance', 2, 16, 6, 'steps'],
              ['yor_run_steps', 'Yor · Running distance', 2, 16, 6, 'steps'],
              ['window_perch_seconds', 'Window perch time', 4, 40, 12, 's']
            ].map(([key, text, min, max, fallback, unit]) => `
              <div class="slider-group">
                <div class="slider-labels">
                  <label for="${key}">${text}</label>
                  <span class="settings-slider-val" id="${key}Value">${Number(this.settings[key]) || fallback} ${unit}</span>
                </div>
                <input type="range" class="styled-range" id="${key}" min="${min}" max="${max}" step="2" value="${Number(this.settings[key]) || fallback}" />
              </div>
            `).join('')}
            <div class="slider-group">
              <div class="slider-labels">
                <span>Gravity</span>
                <span id="gravityValLabel" class="settings-slider-val">${(this.settings.gravity || 1.50).toFixed(2)} G</span>
              </div>
              <input type="range" class="styled-range" id="gravitySlider" min="50" max="300" value="${Math.round((this.settings.gravity || 1.50) * 100)}" />
            </div>

            <div class="slider-group">
              <div class="slider-labels">
                <span>Bounce Elasticity</span>
                <span id="bounceValLabel" class="settings-slider-val">${(this.settings.bounce_factor || 0.50).toFixed(2)}</span>
              </div>
              <input type="range" class="styled-range" id="bounceSlider" min="10" max="95" value="${Math.round((this.settings.bounce_factor || 0.50) * 100)}" />
            </div>

            <div class="slider-group">
              <div class="slider-labels">
                <span>Surface Friction</span>
                <span id="frictionValLabel" class="settings-slider-val">${(this.settings.friction || 0.92).toFixed(2)}</span>
              </div>
              <input type="range" class="styled-range" id="frictionSlider" min="70" max="99" value="${Math.round((this.settings.friction || 0.92) * 100)}" />
            </div>
          </div>
        </details>
      </div>`;
  }

  _renderBehaviorSection(pace) {
    const isBubbleHidden = Boolean(
      this.settings.hide_chat_bubble ||
      this.settings.chat_display_mode === 'hide chat bubble' ||
      this.settings.bubble_style === 'HIDDEN'
    );
    const isBubbleBadge = !isBubbleHidden && (
      this.settings.chat_display_mode === 'show chat notification bubble' ||
      this.settings.bubble_style === 'COMPACT_BADGE'
    );
    const isBubbleBalloon = !isBubbleHidden && !isBubbleBadge;

    return `<div class="settings-section-card" data-settings-category="swarm" data-search-text="behavior unprompted chatter notification bubble hide chat bubble completely hide quiet badge full message typing silent evolution evolving growth oden milk xp levels">
        <span class="section-step-badge">SECTION 03 · BEHAVIOR, NOTIFICATIONS &amp; SWARM</span>
        <div class="section-head-row"><h2 class="section-head-title">Companion actions</h2></div>
        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Shell evolution</span>
              <span class="settings-switch-sub">Oden and Milk earn XP as you type, chat and play. Turn this off to pause growth and hide levels. Progress stays saved.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkEvolution" ${this.settings.evolution_enabled !== false ? 'checked' : ''} />
          </label>
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Let relationships develop</span>
              <span class="settings-switch-sub">When Zero Two and Lucy meet, they grow closer. Yor can join later. Bedtime scenes are always manual.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkSharedStory" ${this.settings.shared_story_enabled !== false ? 'checked' : ''} />
          </label>
        </div>
        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Type along with me</span>
              <span class="settings-switch-sub">Available shells type while you type, then pause with you. On macOS this uses keypress timing only. Elsewhere it follows typing in GhostShell.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkTypeAlong" ${this.settings.type_along ? 'checked' : ''} />
          </label>
        </div>
        <div class="section-head-row"><h2 class="section-head-title">Notifications</h2></div>
        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Do not disturb</span>
              <span class="settings-switch-sub">Pause alerts and messages while companions stay active.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkDoNotDisturb" ${this.settings.do_not_disturb ? 'checked' : ''} />
          </label>
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Quiet while typing</span>
              <span class="settings-switch-sub">Pause chatter while you type.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkAutoQuietTyping" ${this.settings.auto_quiet_typing !== false ? 'checked' : ''} />
          </label>
        </div>
        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">Unprompted chatter</span>
          </div>
          <div class="settings-segmented-row">
            <button type="button" class="settings-chip-btn ${this.settings.mute_level === 'ACTIVE' || this.settings.mute_level === 'TALK_OFTEN' ? 'selected' : ''}" data-cadence-chip="ACTIVE">
              Chatty
            </button>
            <button type="button" class="settings-chip-btn ${this.settings.mute_level === 'BALANCED' || this.settings.mute_level === 'TALK_MODERATE' ? 'selected' : ''}" data-cadence-chip="BALANCED">
              Balanced
            </button>
            <button type="button" class="settings-chip-btn ${this.settings.mute_level === 'RELAXED' || this.settings.mute_level === 'TALK_RARE' ? 'selected' : ''}" data-cadence-chip="RELAXED">
              Occasional
            </button>
            <button type="button" class="settings-chip-btn ${this.settings.mute_level === 'MUTE' || this.settings.mute_level === 'MUTE_ALL' ? 'selected' : ''}" data-cadence-chip="MUTE">
              Silent
            </button>
          </div>
        </div>

        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">Chat bubbles</span>
          </div>
          <div class="settings-segmented-row">
            <button type="button" class="settings-chip-btn ${isBubbleBadge ? 'selected' : ''}" id="btnBubbleStyleBadge" title="Show Chat Notification Bubble">
              Quiet Badge
            </button>
            <button type="button" class="settings-chip-btn ${isBubbleBalloon ? 'selected' : ''}" id="btnBubbleStyleBalloon" title="Show Chat Message">
              Full Message
            </button>
            <button type="button" class="settings-chip-btn ${isBubbleHidden ? 'selected' : ''}" id="btnBubbleStyleHidden" title="Hide Chat Bubble">
              Hide Chat Bubble
            </button>
          </div>
          <div style="display: none;">
            <input type="checkbox" id="chkHideChatBubble" ${isBubbleHidden ? 'checked' : ''} />
            <button type="button" id="btnChatModeDirect"></button>
            <button type="button" id="btnChatModeBubble"></button>
            <button type="button" id="btnChatModeHidden"></button>
          </div>
        </div>

      </div>
      <div class="settings-section-card" data-settings-category="swarm" data-search-text="behavior speed pace movement frequency zen slow window exploration sit ledge panel component">
        <div class="section-head-row"><h2 class="section-head-title">Activity</h2></div>
        ${[
          ['physical_behavior','Movement','Character follows each shell’s personality. Still leaves manual actions available.',['character','still','chill','balanced','active']],
          ['window_exploration','Window exploration','Choose Edges for windows only. Balanced and Adventurous also include visible cards and dialogs.',['balanced','edges','adventurous']],
          ['social_encounters','Encounters','Let nearby companions greet each other and play together.',['natural','off','frequent']],
          ['visual_comments','Visual comments','During approved Live Share, allow an occasional observation when you’re free.',['passive','proactive']]
        ].map(([key,label,hint,choices])=>`
          <div class="slider-group">
            <span class="settings-input-label">${label}</span><span class="settings-inline-hint">${hint}</span>
            <div class="settings-preset-pills-row">${choices.map(v=>`
              <button type="button" class="voice-pill ${(this.settings[key]||choices[0])===v?'active':''}"
                data-body="${key}" value="${v}" aria-pressed="${(this.settings[key]||choices[0])===v}">${v==='edges'?'Edges only':v[0].toUpperCase()+v.slice(1)}</button>`).join('')}
            </div>
          </div>`).join('')}
        <div class="slider-group">
          <label class="settings-input-label"><input class="styled-checkbox" type="checkbox" id="chkWindowPlay" ${this.settings.allow_window_nudges?'checked':''}> Allow small background window movements</label>
          <span class="settings-inline-hint">Visual play works with this off. Approve individual apps each session. Active windows stay put.</span>
          <div class="settings-preset-pills-row">
            <button type="button" class="voice-pill" id="playApps">Choose apps</button>
            <button type="button" class="voice-pill" id="playUndo">Undo last</button>
            <button type="button" class="voice-pill" id="playRestore">Restore all</button>
          </div>
          <div id="playStatus" role="status" class="settings-inline-hint"></div>
          <div id="playList" class="settings-preset-pills-row"></div>
        </div>
        <div class="slider-group">
          <div class="slider-labels">
            <div>
              <span class="settings-input-label">Movement speed</span>
              <span class="settings-inline-hint">How quickly your shell moves on its own</span>
            </div>
            <span id="paceValLabel" class="settings-slider-val">${pace.toFixed(2)}x</span>
          </div>
          <input type="range" class="styled-range" id="paceSlider" min="25" max="200" step="5" value="${Math.round(pace * 100)}" />
          <div class="settings-preset-pills-row">
            <button class="voice-pill ${Math.abs(pace - 0.25) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="0.25">Zen 0.25x</button>
            <button class="voice-pill ${Math.abs(pace - 0.50) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="0.50">Calm 0.50x</button>
            <button class="voice-pill ${Math.abs(pace - 1.00) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="1.00">Normal 1.00x</button>
            <button class="voice-pill ${Math.abs(pace - 1.50) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="1.50">Lively 1.50x</button>
            <button class="voice-pill ${Math.abs(pace - 2.00) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="2.00">Turbo 2.00x</button>
          </div>
        </div>

        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Zen mode</span>
              <span class="settings-switch-sub">Slow movement to 0.2× for a quieter desktop.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkZenSanctuaryMode" ${this.settings.zen_sanctuary_mode ? 'checked' : ''} />
          </label>
        </div>
      </div>`;
  }

  _renderPermissionsAndPrivacySection(curTheme, isLightingOn) {
    return `<div class="settings-section-card" data-settings-category="system" data-search-text="system theme colors ${SettingsThemes.themes.map(t => t.label).join(' ')} overlay diagnostics hud ambient light">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 05 · PERMISSIONS, PRIVACY &amp; APPEARANCE</span>
            <span class="section-head-title">Appearance</span>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label"><span class="section-step-badge" style="margin-right:6px;">SECTION 06</span>Theme</span>
          <div class="theme-palette-row">
            ${SettingsThemes.themes.map(theme => `
              <button type="button" class="palette-pill ${curTheme === theme.id ? 'selected' : ''}"
                data-theme-val="${theme.id}">${theme.label}${_settingsIcon('check', 14, 'palette-check')}</button>`).join('')}
          </div>
        </div>

        <div class="back-prefs" id="settingsCardBacks" data-terms="shelldex card backs foil"></div>

        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title" title="Living Light & Contact Shadows">Lighting and shadows</span>
              <span class="settings-switch-sub">Add a soft shadow and a glow along the edges.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkLightingEnabled" ${isLightingOn ? 'checked' : ''} />
          </label>
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Show diagnostics</span>
              <span class="settings-switch-sub">Display frame rate and position next to companions.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkDiagnosticsHud" ${this.settings.diagnostics_hud_enabled ? 'checked' : ''} />
          </label>
        </div>
      </div>
      <div class="settings-section-card" data-settings-category="system" data-search-text="system permissions screen vision snapshot stream sandbox capture screenshot privacy">
        <div class="section-head-row">
          <h2 class="section-head-title">Screen privacy</h2>
          <button type="button" class="voice-pill" id="btnTriggerVisionScan" aria-describedby="captureTestInfo">
            ${_settingsIcon('monitor', 14)} Test snapshot
          </button>
        </div>
        <div class="settings-subcard switch-pairs">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Pause screen capture</span>
              <span class="settings-switch-sub">Pause screenshots, clips, live sharing and window sensing together.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkLocalSandbox" />
          </label>
        </div>
        <div class="settings-input-group">
          <span class="settings-input-label">Manage access in Labs</span>
          <div class="access-links">
            ${[['screenshot', 'Screenshots', 'btnVisionSnapshot'], ['video', 'Video clips', 'btnVisionVideo'],
              ['liveshare', 'Live sharing', 'btnVisionStream']].map(([channel, label, id]) => `
              <button type="button" class="ghost-pill-btn" data-access-channel="${channel}" id="${id}">
                ${label} <span class="access-state"></span> ${_settingsIcon('chevronRight', 14)}
              </button>`).join('')}
          </div>
          <span id="captureTestInfo" class="settings-inline-hint">Test snapshot checks screen access locally and discards the image.</span>
          <span id="captureTestStatus" role="status" hidden></span>
        </div>
      </div>`;
  }

  syncCaptureControls(message = '') {
    const labs = this.app?.labs;
    const gate = labs?.permissionGate;
    if (!gate || !this.container?.querySelector) return;
    const shutter = this.container.querySelector('#chkLocalSandbox');
    if (!shutter) return;
    shutter.checked = !!gate.privacyShieldPaused;
    shutter.disabled = false;
    this.container.querySelectorAll('[data-access-channel]').forEach(button => {
      const permission = gate.getPermission(button.dataset.accessChannel);
      button.querySelector('.access-state').textContent = labs.permissionLabels[permission];
    });
    this.container.querySelector('#btnTriggerVisionScan').disabled =
      shutter.checked || gate.getPermission('screenshot') === 'DENIED';
    const status = this.container.querySelector('#captureTestStatus');
    status.hidden = !message;
    status.textContent = message;
  }

  _renderCompanionStrip(shells, currentId, partner = false) {
    const key = partner ? 'partner' : 'fleet';
    const label = partner ? 'Choose a partner' : 'Your collection';
    return `<div class="settings-collection" data-terms="switch character shell fleet collection deploy recall companions" data-strip="${key}" data-label="${label}">
      <div class="settings-label-split">
        <button type="button" class="panel-strip-toggle">
          ${_settingsIcon('chevronRight', 14, 'strip-chevron')}
          ${label} <span class="panel-strip-count" aria-live="polite">${shells.length}</span>
        </button>
        <label class="strip-search">
          ${_settingsIcon('search', 14)}
          <input type="search" id="${key}Search" placeholder="Name or series" aria-label="${partner ? 'Search partners' : 'Search companions'}" />
        </label>
      </div>
      <div class="panel-strip-list" id="${partner ? 'setting-partner-grid' : 'fullFleetRosterGrid'}">
        ${shells.map(sh => {
          const id = this._escapeHtml(sh.id);
          const name = this._escapeHtml(sh.name);
          const shortName = this._escapeHtml(sh.shortName || sh.name);
          const category = this._escapeHtml(sh.category || '');
          const deployed = this.isShellDeployed(sh.id);
          const selected = currentId === sh.id;
          const verb = deployed ? 'Recall' : 'Deploy';
          const attrs = partner ? `data-select-partner="${id}"` : `data-select-shell="${id}" data-select-fleet-shell="${id}"`;
          return `<div class="companion-option" data-keywords="${name} ${shortName} ${category}">
            <button type="button" id="${key}-option-${id}" class="companion-choice ${selected ? 'active' : ''}" ${attrs}
              title="${name} · ${category}" aria-label="Select ${name}" aria-pressed="${selected}">
              <img loading="lazy" src="${this._resolveSafeAvatarUrl(sh)}" data-fallback-src="../../../assets/characters/ghostshell/preview.png" alt="" />
              <span>${shortName}</span>
            </button>
            ${partner ? '' : `<button type="button" class="shell-deploy option-deploy ${deployed ? 'deployed' : ''}"
              id="deploy-option-${id}" data-fleet-toggle="${id}" aria-label="${verb} ${name}">${_SettingsHudIcons.renderDeployLabel(deployed)}</button>`}
          </div>`;
        }).join('')}
      </div>
      <div role="status" class="strip-empty" hidden>No matching companions.</div>
    </div>`;
  }

  _renderCompanionsSection(curShell, allCompanions, deployedShellsList) {
    return `<div class="settings-section-card" data-settings-category="companions" data-search-text="switch active character roster fleet collection deploy recall manage swarm">
        <span class="section-step-badge">SECTION 04</span>
        ${this._renderCompanionStrip(allCompanions, curShell.id)}
        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">On your desktop · ${deployedShellsList.length}</span>
            <button type="button" class="voice-pill settings-danger-pill" id="btnRecallAllSwarm" ${deployedShellsList.length ? '' : 'hidden'}>${_settingsIcon('recall')} Recall all</button>
          </div>
          <div class="deployed-swarm-list" id="deployedSwarmRoster">
            ${deployedShellsList.length === 0 ? `
              <div class="settings-empty-banner">
                Choose Deploy under a companion to bring it to your desktop.
              </div>
            ` : deployedShellsList.map(sh => `
              <div class="deployed-swarm-item">
                <div class="deployed-swarm-left">
                  <div class="deployed-swarm-avatar-box">
                    <img loading="lazy" src="${this._resolveSafeAvatarUrl(sh)}" data-fallback-src="../../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(sh.name)}" />
                  </div>
                  <div class="deployed-swarm-info">
                    <span class="deployed-swarm-name">${this._escapeHtml(sh.shortName || sh.name)}</span>
                    <span class="deployed-swarm-category">${this._escapeHtml(sh.category || 'Shell')} · Deployed</span>
                  </div>
                </div>
                <div class="deployed-swarm-actions">
                  <button type="button" class="swarm-action-btn accent" data-swarm-focus="${sh.id}" title="Focus shell">
                    Focus
                  </button>
                  <button type="button" class="swarm-action-btn" data-swarm-action="${sh.id}" title="Trigger signature move">
                    ${this._escapeHtml(sh.special_action_name ? sh.special_action_name : 'Action')}
                  </button>
                  <button type="button" class="swarm-action-btn danger" data-swarm-recall="${sh.id}" title="Recall shell">
                    ${_settingsIcon('recall', 12)} Recall
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

      </div>
      <div class="settings-section-card" data-settings-category="companions" data-search-text="swarm banter duo mode partner group presets">
        <div class="section-head-row"><h2 class="section-head-title">Partners and squads</h2></div>
        <div class="settings-subcard" data-terms="duo mode partner auto pair partner size secondary companion">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Duo mode</span>
              <span class="settings-switch-sub">Bring a partner along when you deploy your companion.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkDuoMode" ${this.settings.duo_mode_enabled ? 'checked' : ''} />
          </label>
          <div id="duoModeOptions" class="settings-duo-expand" style="display: ${this.settings.duo_mode_enabled ? 'flex' : 'none'};">
            ${this._renderCompanionStrip(allCompanions.filter(sh => sh.id !== curShell.id), this.settings.secondary_shell_id, true)}
            <div class="slider-group">
              <div class="slider-labels">
                <span class="settings-input-label">Partner size</span>
                <span id="partnerScaleValLabel" class="settings-slider-val">${Math.round((this.settings.secondary_scale || 0.8) * 100)}%</span>
              </div>
              <input type="range" class="styled-range" id="partnerScaleSlider" min="1" max="250" value="${Math.round((this.settings.secondary_scale || 0.8) * 100)}" />
              <div class="settings-preset-pills-row">
                <button class="voice-pill" type="button" data-partner-scale-preset="25">25%</button>
                <button class="voice-pill" type="button" data-partner-scale-preset="50">50%</button>
                <button class="voice-pill" type="button" data-partner-scale-preset="80">80%</button>
                <button class="voice-pill" type="button" data-partner-scale-preset="100">100%</button>
              </div>
            </div>
          </div>
        </div>

        <details class="panel-disclosure" id="swarmDetails">
          <summary>Deploy a squad ${_settingsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          <div class="disclosure-body">
            <div class="swarm-presets-grid">
              ${SWARM_PRESETS.map(preset => `
                <div class="swarm-preset-card">
                  <div class="swarm-preset-head">
                    <span class="swarm-preset-title">${_settingsIcon(preset.hudIcon || 'sparkles', 14)} ${preset.name}</span>
                    <span class="swarm-preset-badge">${preset.badge}</span>
                  </div>
                  <div class="swarm-preset-desc">${preset.desc}</div>
                  <button type="button" class="shell-deploy swarm-preset-btn" data-squad-preset="${preset.id}">
                    ${_SettingsHudIcons.renderDeployLabel(false, { label: 'Deploy Squad' })}
                  </button>
                </div>
              `).join('')}
            </div>
          </div>
        </details>
        <details class="panel-disclosure" id="encounterDetails">
          <summary>When companions meet ${_settingsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          <div class="disclosure-body">
            <div class="settings-subcard switch-pairs">
              <label class="settings-switch-row">
                <span class="settings-switch-info">
                  <span class="settings-switch-title">Greetings</span>
                  <span class="settings-switch-sub">Let companions greet each other as they pass.</span>
                </span>
                <input type="checkbox" class="styled-checkbox" id="chkProximityInteractions" ${this.settings.proximity_interactions_enabled !== false ? 'checked' : ''} />
              </label>
              <label class="settings-switch-row">
                <span class="settings-switch-info">
                  <span class="settings-switch-title">Harry and Draco</span>
                  <span class="settings-switch-sub">Coordinate their banter and spells when both are active.</span>
                </span>
                <input type="checkbox" class="styled-checkbox" id="chkDracoHarrySync" ${this.settings.draco_harry_sync_enabled !== false ? 'checked' : ''} />
              </label>
            </div>
          </div>
        </details>
      </div>`;
  }

  _renderAiSamplingAndLimitsSection(curShell) {
    const temp = Number(this.settings.ai_temperature !== undefined ? this.settings.ai_temperature : 0.75);
    const replyLen = this.settings.bubble_reply_length || 'SHORT';
    const memDepth = this.settings.episodic_memory_depth || 'RECENT_20';
    const cooldownSec = Number(this.settings.heartbeat_cooldown_sec || 45);
    const apiCap = Number(this.settings.hourly_api_cap || 30);

    return `<div class="settings-section-card" data-settings-category="ai" data-search-text="ai intelligence creativity temperature sampling reply length memory depth background loop cooldown api budget key profile name priorities voice command">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 07 · AI, SAMPLING &amp; LIMITS</span>
            <span class="section-head-title">Replies and memory</span>
          </div>
          <button type="button" class="ghost-pill-btn" id="btnOpenProfileFromSettings">Open Profile ${_settingsIcon('arrowRight', 14)}</button>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Gemini API key</span>
          <div class="settings-inline-input-row">
            <input
              type="${this.isApiKeyVisible ? 'text' : 'password'}"
              class="settings-text-input"
              id="inputApiKey"
              value="${this._escapeHtml(this.settings.gemini_api_key || '')}"
              placeholder="Paste Gemini API key (AIza...)"
              style="flex: 1;"
            />
            <button type="button" class="ghost-pill-btn" id="btnToggleApiKey">${this.isApiKeyVisible ? 'Hide' : 'Show'}</button>
            <button type="button" class="ghost-pill-btn" id="btnClearApiKey">Clear</button>
          </div>
        </div>

        <div class="slider-group">
          <div class="slider-labels">
            <div>
              <span class="settings-input-label">Creativity (temperature)</span>
              <span class="settings-inline-hint">Higher values make replies more varied</span>
            </div>
            <span id="temperatureValLabel" class="settings-slider-val">${temp.toFixed(2)}</span>
          </div>
          <input type="range" class="styled-range" id="temperatureSlider" min="10" max="140" step="5" value="${Math.round(temp * 100)}" />
          <div class="settings-preset-pills-row">
            <button class="voice-pill ${Math.abs(temp - 0.30) < 0.06 ? 'active' : ''}" type="button" data-temp-preset="0.30">Focused 0.30</button>
            <button class="voice-pill ${Math.abs(temp - 0.75) < 0.06 ? 'active' : ''}" type="button" data-temp-preset="0.75">Balanced 0.75</button>
            <button class="voice-pill ${Math.abs(temp - 1.10) < 0.06 ? 'active' : ''}" type="button" data-temp-preset="1.10">Playful 1.10</button>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Reply length</span>
          <div class="settings-segmented-row" id="replyLengthPills">
            <button type="button" class="settings-chip-btn ${replyLen === 'SHORT' ? 'selected' : ''}" data-reply-length="SHORT">Short (1–2 lines)</button>
            <button type="button" class="settings-chip-btn ${replyLen === 'MEDIUM' ? 'selected' : ''}" data-reply-length="MEDIUM">Medium</button>
            <button type="button" class="settings-chip-btn ${replyLen === 'DETAILED' ? 'selected' : ''}" data-reply-length="DETAILED">Detailed</button>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Conversation memory</span>
          <div class="settings-segmented-row" id="memoryDepthPills">
            <button type="button" class="settings-chip-btn ${memDepth === 'SESSION' ? 'selected' : ''}" data-memory-depth="SESSION">Session Only</button>
            <button type="button" class="settings-chip-btn ${memDepth === 'RECENT_20' ? 'selected' : ''}" data-memory-depth="RECENT_20">Recent 20 Turns</button>
            <button type="button" class="settings-chip-btn ${memDepth === 'DEEP' ? 'selected' : ''}" data-memory-depth="DEEP">Deep Long-Term</button>
          </div>
        </div>

        <details class="panel-disclosure" id="budgetDetails" data-terms="API budget limits cooldown">
          <summary>Background activity and API limits ${_settingsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          <div class="disclosure-body">
            <div class="slider-group">
              <div class="slider-labels">
                <span>Time between unprompted thoughts</span>
                <span id="heartbeatCooldownValLabel" class="settings-slider-val">${cooldownSec}s</span>
              </div>
              <input type="range" class="styled-range" id="heartbeatCooldownSlider" min="15" max="300" step="15" value="${cooldownSec}" />
            </div>

            <div class="slider-group">
              <div class="slider-labels">
                <span>Background API calls per hour</span>
                <span id="hourlyApiCapValLabel" class="settings-slider-val">${apiCap} / hr</span>
              </div>
              <input type="range" class="styled-range" id="hourlyApiCapSlider" min="5" max="120" step="5" value="${apiCap}" />
            </div>
          </div>
        </details>
        <details class="panel-disclosure" id="identityDetails" data-terms="profile name nickname focus priorities">
          <summary>Personal details ${_settingsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          <div class="disclosure-body">
            <div class="settings-input-group">
              <span class="settings-input-label">Companion nickname</span>
              <input type="text" class="settings-text-input" id="inputCompanionName" value="${this._escapeHtml(this.settings.companion_name || curShell.name)}" placeholder="Shell nickname..." />
            </div>
            <div class="settings-input-group">
              <span class="settings-input-label">Your name</span>
              <input type="text" class="settings-text-input" id="inputUserName" value="${this._escapeHtml(this.settings.user_name || '')}" placeholder="Your name..." />
            </div>
            <div class="settings-input-group">
              <span class="settings-input-label">Current priorities</span>
              <textarea class="settings-textarea-input auto-grow-textarea" id="inputUserPriorities" rows="2" placeholder="Your current goals and focus areas...">${this._escapeHtml(this.settings.user_priorities || 'Master coding & AI architectures')}</textarea>
            </div>
          </div>
        </details>
        <details class="panel-disclosure" id="commandDetails">
          <summary>Try a command ${_settingsIcon('chevronRight', 16, 'disclosure-icon')}</summary>
          <div class="disclosure-body">
            <div class="settings-inline-input-row">
              <input type="text" class="settings-text-input" id="voiceCommandInput" placeholder="Type an action (e.g. 'Jump', 'Climb', 'Sleep')..." style="flex: 1;" />
              <button type="button" class="chat-send-btn" id="btnDispatchVoice">Run</button>
            </div>
            <div class="voice-quick-pills">
              <button type="button" class="voice-pill" data-voice="jump">Jump</button>
              <button type="button" class="voice-pill" data-voice="climb">Climb Wall</button>
              <button type="button" class="voice-pill" data-voice="sleep">Rest</button>
              <button type="button" class="voice-pill" data-voice="meat">Signature Move</button>
              <button type="button" class="voice-pill" data-voice="cheer">Cheer</button>
              <button type="button" class="voice-pill" id="btnResetFloor">Reset to Floor</button>
            </div>
          </div>
        </details>
      </div>`;
  }

  _renderForagingAndRecordsSection(globalStats, leaderboard) {
    return `<div class="settings-section-card" data-settings-category="items" data-search-text="foraging records items drop coins meat treats leaderboard clashes won auto spawn">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 08 · FORAGING &amp; RECORDS</span>
            <span class="section-head-title">Drops and collections</span>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Drop an item on your desktop</span>
          <div class="settings-segmented-row">
            <button type="button" class="settings-item-drop-btn" id="btnSpawnCoin" data-spawn-item="coin">
              ${_settingsIcon('coin', 14)} <span>Drop Gold Coin</span>
            </button>
            <button type="button" class="settings-item-drop-btn" id="btnSpawnMeat" data-spawn-item="meat">
              ${_settingsIcon('meat', 14)} <span>Drop Meat</span>
            </button>
            <button type="button" class="settings-item-drop-btn" id="btnSpawnFood" data-spawn-item="food">
              ${_settingsIcon('snack', 14)} <span>Drop Treat</span>
            </button>
          </div>
        </div>

        <div class="settings-subcard item-schedule">
          <label class="settings-switch-row">
            <span class="settings-switch-info">
              <span class="settings-switch-title">Automatic drops</span>
              <span class="settings-switch-sub">Drop one collectible at a time, with up to 25% variation in timing.</span>
            </span>
            <input type="checkbox" class="styled-checkbox" id="chkAutoItemSpawns" ${this.settings.auto_item_spawns_enabled !== false ? 'checked' : ''} />
          </label>

          <div class="slider-group">
            <div class="slider-labels">
              <span class="settings-input-label">Time between drops</span>
              <span id="itemSpawnIntervalValLabel" class="settings-slider-val">${_formatItemSpawnInterval(this.settings.item_spawn_interval_sec || 3600)}</span>
            </div>
            <input type="range" class="styled-range" id="itemSpawnIntervalSlider" min="5" max="7200" step="5" value="${this.settings.item_spawn_interval_sec || 3600}" />
            <div class="settings-collection" data-strip="intervals" data-label="Drop intervals">
              <div class="settings-label-split">
                <button type="button" class="panel-strip-toggle">
                  ${_settingsIcon('chevronRight', 14, 'strip-chevron')} Presets <span class="panel-strip-count"></span>
                </button>
                <label class="strip-search">${_settingsIcon('search', 14)}
                  <input type="search" id="intervalSearch" placeholder="Find an interval" aria-label="Find an interval" />
                </label>
              </div>
              <div class="settings-preset-pills-row panel-strip-list">
              ${[5, 10, 15, 30, 60, 900, 1800, 3600, 7200].map(sec => `
                <button class="voice-pill ${(this.settings.item_spawn_interval_sec || 3600) === sec ? 'active' : ''}" type="button" id="interval-${sec}" data-interval-preset="${sec}"
                    data-keywords="${_formatItemSpawnInterval(sec)} ${sec} seconds ${sec >= 60 ? sec / 60 + ' minutes' : ''} ${sec >= 3600 ? sec / 3600 + ' hours' : ''}">
                  ${_formatItemSpawnInterval(sec)}
                </button>
              `).join('')}
              </div>
              <div class="strip-empty" role="status" hidden>No matching intervals.</div>
            </div>
          </div>
        </div>

        <div class="settings-input-group" id="settingsLeaderboardContainer">
          <div class="settings-label-split">
            <span class="settings-input-label">Collection totals</span>
            <span class="settings-label-meta">All Shells</span>
          </div>
          <div class="settings-stats-4col">
            <div class="settings-stat-tile">
              <span class="stat-tile-icon">${_settingsIcon('coin', 16)}</span>
              <span class="stat-tile-num">${globalStats.coinsCollected}</span>
              <span class="stat-tile-lbl">Coins</span>
            </div>
            <div class="settings-stat-tile">
              <span class="stat-tile-icon">${_settingsIcon('meat', 16)}</span>
              <span class="stat-tile-num">${globalStats.meatCollected}</span>
              <span class="stat-tile-lbl">Meat</span>
            </div>
            <div class="settings-stat-tile">
              <span class="stat-tile-icon">${_settingsIcon('snack', 16)}</span>
              <span class="stat-tile-num">${globalStats.foodCollected}</span>
              <span class="stat-tile-lbl">Treats</span>
            </div>
            <div class="settings-stat-tile">
              <span class="stat-tile-icon">${_settingsIcon('trophy', 16)}</span>
              <span class="stat-tile-num">${(this.settings.item_stats && this.settings.item_stats.fightsWon !== undefined && this.settings.item_stats.fightsWon > 0) ? this.settings.item_stats.fightsWon : globalStats.totalFights}</span>
              <span class="stat-tile-lbl">Clashes Won</span>
            </div>
          </div>

          <div class="swarm-leaderboard-card" id="swarmLeaderboardCard">
            <div class="settings-label-split">
              <span class="leaderboard-head-title">Leaderboard</span>
              <span class="settings-label-meta">${leaderboard.length} Shells</span>
            </div>
            <div class="leaderboard-list">
              ${leaderboard.slice(0, 8).map((item, idx) => `
                <div class="leaderboard-row" data-shell-id="${item.id}">
                  <div class="leaderboard-row-left">
                    <span class="leaderboard-rank rank-${idx + 1}">#${idx + 1}</span>
                    <img src="${item.avatar}" class="leaderboard-avatar" data-fallback-src="../../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(item.name)}" />
                    <div>
                      <div class="leaderboard-name">${this._escapeHtml(item.name)}</div>
                      <div class="leaderboard-cat">${this._escapeHtml(item.category)}</div>
                    </div>
                  </div>
                  <div class="leaderboard-row-metrics">
                    <span class="leaderboard-total" title="Total items claimed">${_settingsIcon('backpack', 12)} ${item.totalItems}</span>
                    <span class="leaderboard-breakdown" title="Coins / Meat / Treats">${item.coinsCollected}C · ${item.meatCollected}M · ${item.foodCollected}T</span>
                    <span class="leaderboard-fights" title="Clash record">${_settingsIcon('trophy', 12)} ${item.fightsWon}W / ${item.fightsLost}L (${Math.round((item.winRate || 0) * 100)}%)</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>`;
  }

  _autoGrowTextareas() {
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;
    this.container.querySelectorAll('textarea.auto-grow-textarea').forEach(ta => {
      if (!ta || !ta.style) return;
      ta.style.height = 'auto';
      if (ta.scrollHeight) {
        ta.style.height = Math.max(56, ta.scrollHeight) + 'px';
      }
    });
  }

  onTabActivated() {
    if (this._needsRender || !this.container?.firstElementChild) this.render();
    else this._syncBackSettings?.();
  }

  render() {
    if (this.container?.closest?.('.tab-pane:not(.active)')) {
      this._needsRender = true;
      return;
    }
    this._needsRender = false;
    const curShell = (this.app && typeof this.app.getCurrentShell === 'function')
      ? this.app.getCurrentShell()
      : { id: 'luffy_shimeji', name: 'Luffy' };
    const curTheme = (this.app && this.app.currentTheme) || 'CATPPUCCIN_DUSK';
    const isDeployed = this.isShellDeployed(curShell.id);
    const pace = this.settings.pace_factor !== undefined ? this.settings.pace_factor : 1.0;
    const isLightingOn = this.settings.lighting_enabled !== false;
    const isPreviewShellLit = this.isShellLightingEnabled(curShell.id);

    const allCompanions = this.getAllCompanions();
    const deployedIds = this.getDeployedShellIds();
    const deployedShellsList = deployedIds.map(id => this.getCompanion(id)).filter(Boolean);
    if (isDeployed && !deployedShellsList.some(s => s.id === curShell.id)) {
      deployedShellsList.unshift(curShell);
    }

    const globalStats = this.getGlobalItemStats();
    const leaderboard = this.getLeaderboardData();

    if (!this.container) return;

    const prevScrollTop = this.container.scrollTop || 0;
    const focused = typeof document !== 'undefined' && document.activeElement;
    const focusId = focused && this.container.contains?.(focused) ? focused.id : '';
    const expanded = Array.from(this.container.querySelectorAll?.('details[open]') || [])
      .filter(el => el.dataset.wasOpen !== 'false').map(el => el.id);

    this.container.innerHTML = `
      <div class="settings-scroll-stack">
        ${this._renderPageHeaderAndSearchToolbar(isLightingOn)}
        ${this._renderMovementAndBodySection(curShell, isPreviewShellLit, isDeployed)}
        ${this._renderBehaviorSection(pace)}
        ${this._renderPermissionsAndPrivacySection(curTheme, isLightingOn)}
        ${this._renderCompanionsSection(curShell, allCompanions, deployedShellsList)}
        ${this._renderAiSamplingAndLimitsSection(curShell)}
        ${this._renderForagingAndRecordsSection(globalStats, leaderboard)}
      </div>
    `;

    globalThis.bindPanelControls?.(this.container);
    this._bindEvents();
    this.updatePreviewScale(this.app ? this.app.scale : 0.50);
    this.updatePreviewLighting(isPreviewShellLit, { shellOnly: true });
    for (const id of expanded) {
      const details = this.container.querySelector('#' + id);
      if (details) details.open = true;
    }
    this.setCategoryFilter(this.activeCategory);
    this._autoGrowTextareas();
    if (focusId) {
      const control = document.getElementById(focusId);
      control?.focus?.({ preventScroll: true });
      globalThis.revealStripItem?.(control);
    }
    if (prevScrollTop > 0) {
      this.container.scrollTop = prevScrollTop;
    }
  }

  _bindEvents() {
    const root = (this.container && typeof this.container.querySelectorAll === 'function')
      ? this.container
      : (typeof document !== 'undefined' && document && typeof document.querySelectorAll === 'function' ? document : null);
    if (!root) return;

    const byId = (id) => {
      if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
        const docEl = document.getElementById(id);
        if (docEl) return docEl;
      }
      if (this.container && typeof this.container.querySelector === 'function') {
        return this.container.querySelector(`#${id}`);
      }
      return null;
    };

    // Associate the visible names with switches, sliders and text fields.
    root.querySelectorAll('.settings-switch-row, .slider-group, .settings-input-group').forEach(row => {
      const input = row.querySelector('input, textarea, select');
      const label = row.querySelector('.settings-switch-title, .settings-input-label, .slider-labels > span');
      if (input && label && !input.hasAttribute('aria-label')) input.setAttribute('aria-label', label.textContent.trim());
    });

    root.querySelectorAll('details').forEach(detail => {
      detail.addEventListener('toggle', () => {
        if (detail.open) this._autoGrowTextareas();
      });
    });
    root.querySelectorAll('.settings-chip-btn, .palette-pill').forEach(button => {
      if (button.dataset?.themeVal) button.id = 'theme-' + button.dataset.themeVal;
      button.setAttribute('aria-pressed', String(button.classList.contains('selected')));
    });

    // Embedded Settings Search
    const searchInput = byId('settingsSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.setSearchQuery(e.target.value);
      });
    }
    const clearSearchBtn = byId('btnClearSettingsSearch');
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        this.setSearchQuery('');
      });
    }

    byId('settingsResetSearch')?.addEventListener('click', () => clearSearchBtn.click());
    searchInput?.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.searchQuery) clearSearchBtn.click();
    });

    // Category Filter Pills
    root.querySelectorAll('[data-settings-category-pill]').forEach(pill => {
      pill.addEventListener('click', () => {
        const cat = pill.getAttribute('data-settings-category-pill');
        if (searchInput && this.searchQuery) {
          searchInput.value = '';
          this.setSearchQuery('');
        }
        this.setCategoryFilter(cat);
        this.container?.closest?.('#viewportStack')?.scrollTo({ top: 0 });
        this._autoGrowTextareas();
      });
    });

    // Character Card & Profile navigation shortcuts
    const btnEditCard = byId('btnSettingsEditCard');
    if (btnEditCard) {
      btnEditCard.addEventListener('click', () => {
        if (this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(this.app.currentShellId, 'tab-settings');
        }
      });
    }
    const btnOpenProfile = byId('btnOpenProfileFromSettings');
    if (btnOpenProfile) {
      btnOpenProfile.addEventListener('click', () => {
        if (this.app && typeof this.app.switchTab === 'function') {
          this.app.switchTab('tab-profile');
        }
      });
    }

    const sceneButtons = root.querySelectorAll('[data-size-scene]');
    sceneButtons.forEach(button => button.addEventListener('click', () => {
      const scene = button.dataset.sizeScene;
      byId('settingsScalePreviewStage').dataset.scene = scene;
      sceneButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      this.settings.size_preview_scene = scene;
      this.app.saveSetting('size_preview_scene', scene);
    }));

    // Quick Lighting Header Button & Preview Stage Lighting Button
    const btnQuickLight = byId('btnSettingsQuickLighting');
    if (btnQuickLight) {
      btnQuickLight.addEventListener('click', () => {
        const next = !(this.settings.lighting_enabled !== false);
        this.setLightingState(next);
        this.render();
      });
    }

    const btnPreviewLight = byId('btnPreviewLightingToggle');
    if (btnPreviewLight) {
      btnPreviewLight.addEventListener('click', () => {
        const id = this.sizeTarget || this.app.currentShellId;
        this.app.toggleShellLighting(id);
        this.updatePreviewLighting(this.app.isShellLightingEnabled(id), { shellOnly: true });
      });
    }

    this._syncBackSettings = this.app?.shelldex?.bindBackSettings?.(byId('settingsCardBacks'));
    const chkLightingEnabled = byId('chkLightingEnabled');
    if (chkLightingEnabled) {
      chkLightingEnabled.addEventListener('change', (e) => {
        this.setLightingState(Boolean(e.target.checked));
        this.render();
      });
    }

    root.querySelectorAll('[data-squad-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const presetId = btn.getAttribute('data-squad-preset');
        this.deployPreset(presetId);
      });
    });

    const btnRecallAll = byId('btnRecallAllSwarm');
    if (btnRecallAll) {
      btnRecallAll.addEventListener('click', () => {
        this.recallAllSwarm();
      });
    }

    root.querySelectorAll('[data-swarm-focus]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shellId = btn.getAttribute('data-swarm-focus');
        this.focusCompanion(shellId);
      });
    });

    root.querySelectorAll('[data-swarm-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shellId = btn.getAttribute('data-swarm-action');
        this.triggerCompanionAction(shellId);
      });
    });

    root.querySelectorAll('[data-swarm-recall]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shellId = btn.getAttribute('data-swarm-recall');
        this.toggleFleetCompanion(shellId);
      });
    });

    const chkProximity = byId('chkProximityInteractions');
    if (chkProximity) {
      chkProximity.addEventListener('change', (e) => {
        this.saveSetting('proximity_interactions_enabled', e.target.checked);
      });
    }

    const chkDracoHarrySync = byId('chkDracoHarrySync');
    if (chkDracoHarrySync) {
      chkDracoHarrySync.addEventListener('change', (e) => {
        this.saveSetting('draco_harry_sync_enabled', e.target.checked);
      });
    }

    const chkWallJump = byId('chkWallJumpAcrobatics');
    if (chkWallJump) {
      chkWallJump.addEventListener('change', (e) => {
        this.saveSetting('wall_jump_acrobatics_enabled', e.target.checked);
      });
    }

    const chkDoNotDisturb = byId('chkDoNotDisturb');
    const chkHideChatBubble = byId('chkHideChatBubble');
    if (chkHideChatBubble) {
      chkHideChatBubble.addEventListener('change', (e) => {
        const hidden = Boolean(e.target.checked);
        if (this.app) {
          this.app.hideChatBubble = hidden;
        }
        this.saveSetting('hide_chat_bubble', hidden);
        this.saveSetting('bubble_style', hidden ? 'HIDDEN' : 'COMPACT_BADGE');
        this.saveSetting('chat_display_mode', hidden ? 'hide chat bubble' : 'show chat notification bubble');
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'hide-chat-bubble-updated', enabled: hidden });
        }
        this.render();
      });
    }

    if (chkDoNotDisturb) {
      chkDoNotDisturb.addEventListener('change', (e) => {
        const enabled = Boolean(e.target.checked);
        if (this.app) {
          this.app.doNotDisturb = enabled;
        }
        this.saveSetting('do_not_disturb', enabled);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'dnd-updated', enabled });
        }
      });
    }

    const chkHoverModal = byId('chkHoverModalEnabled');
    if (chkHoverModal) {
      chkHoverModal.addEventListener('change', (e) => {
        const enabled = Boolean(e.target.checked);
        if (this.app) {
          this.app.hoverModalEnabled = enabled;
        }
        this.saveSetting('hover_modal_enabled', enabled);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'hover-modal-updated', enabled });
        }
      });
    }

    byId('chkSharedStory')?.addEventListener('change', e => this.saveSetting('shared_story_enabled', e.target.checked));
    byId('chkEvolution')?.addEventListener('change', e => {
      globalThis.Growth?.toggle(this.app, e.target.checked);
      this.saveSetting('evolution_enabled', e.target.checked);
    });
    root.querySelectorAll('[data-body]').forEach(button=>button.addEventListener('click',()=>{
      this.saveSetting(button.dataset.body,button.value);
      for(const peer of button.parentElement.children){
        peer.classList.toggle('active',peer===button);
        peer.setAttribute('aria-pressed',String(peer===button));
      }
    }));
    byId('chkWindowPlay')?.addEventListener('change', e=>{
      this.saveSetting('allow_window_nudges',e.target.checked);
      byId('playList').replaceChildren();
      byId('playStatus').textContent=e.target.checked?'Choose apps to approve for this session.':'Visual play only.';
    });
    const playRequest=async (action,extra={})=>{
      const result=await window.ghostShellApi?.windowPlay?.({action,...extra}).catch(()=>null);
      byId('playStatus').textContent=result?.message || (result?.ok?'':'Window controls unavailable.');
      if(!result?.apps)return;
      const list=byId('playList');
      list.replaceChildren();
      const seen=new Set();
      for(const item of result.apps){
        if(seen.has(item.app))continue;
        seen.add(item.app);
        const button=document.createElement('button');
        button.type='button';
        button.className='voice-pill'+(item.allowed?' active':'');
        button.textContent=(item.allowed?'Revoke ':'Allow ')+item.name;
        button.addEventListener('click',async ()=>{
          await playRequest('approve',{id:item.id,approve:!item.allowed});
          await playRequest('apps');
        });
        list.appendChild(button);
      }
      if(!seen.size)byId('playStatus').textContent='No eligible windows found.';
    };
    for(const action of ['Apps','Undo','Restore'])byId('play'+action)?.addEventListener('click',()=>playRequest(action.toLowerCase()));
    byId('chkTypeAlong')?.addEventListener('change', e => this.saveSetting('type_along', e.target.checked));
    const chkAutoQuiet = byId('chkAutoQuietTyping');
    if (chkAutoQuiet) {
      chkAutoQuiet.addEventListener('change', (e) => {
        this.saveSetting('auto_quiet_typing', e.target.checked);
      });
    }

    // AI Sampling & Guardrails
    const tempSlider = byId('temperatureSlider');
    const tempLabel = byId('temperatureValLabel');
    if (tempSlider) {
      tempSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10) / 100;
        if (tempLabel) tempLabel.textContent = val.toFixed(2);
        this.saveSetting('ai_temperature', val);
      });
    }
    root.querySelectorAll('[data-temp-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseFloat(btn.getAttribute('data-temp-preset'));
        this.saveSetting('ai_temperature', val);
        this.render();
      });
    });

    root.querySelectorAll('[data-reply-length]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.saveSetting('bubble_reply_length', btn.getAttribute('data-reply-length'));
        this.render();
      });
    });

    root.querySelectorAll('[data-memory-depth]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.saveSetting('episodic_memory_depth', btn.getAttribute('data-memory-depth'));
        this.render();
      });
    });

    const cooldownSlider = byId('heartbeatCooldownSlider');
    const cooldownLabel = byId('heartbeatCooldownValLabel');
    if (cooldownSlider) {
      cooldownSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (cooldownLabel) cooldownLabel.textContent = `${val}s`;
        this.saveSetting('heartbeat_cooldown_sec', val);
      });
    }

    const apiCapSlider = byId('hourlyApiCapSlider');
    const apiCapLabel = byId('hourlyApiCapValLabel');
    if (apiCapSlider) {
      apiCapSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (apiCapLabel) apiCapLabel.textContent = `${val} / hr`;
        this.saveSetting('hourly_api_cap', val);
      });
    }

    // Full Fleet Roster Actions
    root.querySelectorAll('[data-fleet-toggle]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shellId = btn.getAttribute('data-fleet-toggle');
        this.toggleFleetCompanion(shellId);
      });
    });

    root.querySelectorAll('[data-spawn-item]').forEach(btn => {
      btn.addEventListener('click', () => {
        const itemType = btn.getAttribute('data-spawn-item');
        this.spawnDesktopItem(itemType);
      });
    });

    const chkAutoItem = byId('chkAutoItemSpawns');
    if (chkAutoItem) {
      chkAutoItem.addEventListener('change', (e) => {
        this.saveSetting('auto_item_spawns_enabled', e.target.checked);
      });
    }

    const itemSpawnSlider = byId('itemSpawnIntervalSlider');
    const itemSpawnLabel = byId('itemSpawnIntervalValLabel');
    if (itemSpawnSlider) {
      itemSpawnSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (itemSpawnLabel) itemSpawnLabel.textContent = _formatItemSpawnInterval(val);
        this.saveSetting('item_spawn_interval_sec', val);
      });
    }

    root.querySelectorAll('[data-interval-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-interval-preset'), 10);
        if (itemSpawnSlider) {
          itemSpawnSlider.value = val;
          globalThis.paintPanelRange?.(itemSpawnSlider);
        }
        if (itemSpawnLabel) itemSpawnLabel.textContent = _formatItemSpawnInterval(val);
        this.saveSetting('item_spawn_interval_sec', val);
        this.render();
      });
    });

    const recallBtn = byId('btnSettingsRecall');
    if (recallBtn) {
      recallBtn.addEventListener('click', () => {
        if (this.app && typeof this.app.toggleDeploy === 'function') {
          this.app.toggleDeploy();
        }
        this.render();
      });
    }

    const openShelldexBtn = byId('btnSettingsOpenShelldex');
    if (openShelldexBtn) {
      openShelldexBtn.addEventListener('click', () => {
        if (this.app && typeof this.app.switchTab === 'function') {
          this.app.switchTab('tab-shelldex');
        }
      });
    }

    const inputCompanionName = byId('inputCompanionName');
    if (inputCompanionName) {
      inputCompanionName.addEventListener('change', (e) => {
        this.saveSetting('companion_name', e.target.value.trim());
      });
    }

    const inputUserName = byId('inputUserName');
    if (inputUserName) {
      inputUserName.addEventListener('change', (e) => {
        const val = e.target.value.trim();
        this.saveSetting('user_name', val);
        if (this.app && this.app.cardStore && typeof this.app.cardStore.updateUserProfile === 'function') {
          this.app.cardStore.updateUserProfile({ userName: val });
        }
        if (this.app && this.app.nav && typeof this.app.nav.updatePresence === 'function') {
          this.app.nav.updatePresence();
        }
      });
    }

    const inputUserPriorities = byId('inputUserPriorities');
    if (inputUserPriorities) {
      inputUserPriorities.addEventListener('input', () => {
        inputUserPriorities.style.height = 'auto';
        inputUserPriorities.style.height = Math.max(56, inputUserPriorities.scrollHeight) + 'px';
      });
      inputUserPriorities.addEventListener('change', (e) => {
        const val = e.target.value.trim();
        this.saveSetting('user_priorities', val);
        if (this.app && this.app.cardStore && typeof this.app.cardStore.updateUserProfile === 'function') {
          this.app.cardStore.updateUserProfile({ userPriorities: val });
        }
      });
    }

    root.querySelectorAll('[data-cadence-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-cadence-chip');
        this.saveSetting('mute_level', val);
        this.render();
      });
    });

    const applyBubbleMode = (mode, style, hidden) => {
      if (this.app) {
        this.app.hideChatBubble = hidden;
      }
      this.saveSetting('hide_chat_bubble', hidden);
      this.saveSetting('bubble_style', style);
      this.saveSetting('chat_display_mode', mode);
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'chat-display-mode-updated', mode });
        window.ghostShellApi.notifyOverlay({ type: 'hide-chat-bubble-updated', enabled: hidden });
      }
      this.render();
    };

    const btnBubbleBalloon = byId('btnBubbleStyleBalloon');
    if (btnBubbleBalloon) {
      btnBubbleBalloon.addEventListener('click', () => {
        applyBubbleMode('show chat message', 'FLOATING_BALLOON', false);
      });
    }
    const btnBubbleBadge = byId('btnBubbleStyleBadge');
    if (btnBubbleBadge) {
      btnBubbleBadge.addEventListener('click', () => {
        applyBubbleMode('show chat notification bubble', 'COMPACT_BADGE', false);
      });
    }
    const btnBubbleHidden = byId('btnBubbleStyleHidden');
    if (btnBubbleHidden) {
      btnBubbleHidden.addEventListener('click', () => {
        applyBubbleMode('hide chat bubble', 'HIDDEN', true);
      });
    }
    const btnChatDirect = byId('btnChatModeDirect');
    if (btnChatDirect) {
      btnChatDirect.addEventListener('click', () => {
        applyBubbleMode('show chat message', 'FLOATING_BALLOON', false);
      });
    }
    const btnChatBubble = byId('btnChatModeBubble');
    if (btnChatBubble) {
      btnChatBubble.addEventListener('click', () => {
        applyBubbleMode('show chat notification bubble', 'COMPACT_BADGE', false);
      });
    }
    const btnChatHidden = byId('btnChatModeHidden');
    if (btnChatHidden) {
      btnChatHidden.addEventListener('click', () => {
        applyBubbleMode('hide chat bubble', 'HIDDEN', true);
      });
    }

    const chooseFps = fps => {
      if (this.app?.labs?.setPhysicsFps) this.app.labs.setPhysicsFps(fps);
      else {
        this.saveSetting('fps', fps);
        this.render();
      }
    };
    root.querySelectorAll('[data-fps-chip]').forEach(btn => {
      btn.addEventListener('click', () => chooseFps(Number(btn.getAttribute('data-fps-chip'))));
    });
    byId('fpsSelect')?.addEventListener('change', e => chooseFps(Number(e.target.value)));

    const scaleSlider = byId('scaleSlider');
    byId('shellSizeTarget')?.addEventListener('change', e => {
      const shell = this.app.companions.find(s => s.id === e.target.value);
      if (!shell) return;
      this.sizeTarget = shell.id;
      const img = byId('settingsScalePreviewImg');
      img.src = this._sizeSprite(shell);
      img.alt = shell.name;
      this.updatePreviewScale(this.app.shellSizes.get(shell.id));
      this.updatePreviewLighting(this.app.isShellLightingEnabled(shell.id), { shellOnly: true });
    });
    byId('resetShellSize')?.addEventListener('click', () => this.app.setShellScale(this.sizeTarget, null));
    const chooseScale = (ratio, preview = false) => {
      if (!Number.isFinite(ratio) || ratio <= 0) return;
      if (this.app?.setShellScale) {
        this.app.setShellScale(this.sizeTarget || this.app.currentShellId, ratio, { preview });
      } else {
        this.settings.scale = ratio;
        if (this.app?.setScale) this.app.setScale(ratio);
        else this.saveSetting('scale', ratio);
        this.updatePreviewScale(ratio);
      }
    };
    scaleSlider?.addEventListener('input', e => chooseScale(Number(e.target.value) / 100, true));
    scaleSlider?.addEventListener('change', e => chooseScale(Number(e.target.value) / 100));
    root.querySelectorAll('[data-scale-preset]').forEach(btn => {
      btn.addEventListener('click', () => chooseScale(Number(btn.getAttribute('data-scale-preset')) / 100));
    });

    const paceSlider = byId('paceSlider');
    const paceLabel = byId('paceValLabel');
    if (paceSlider) {
      paceSlider.addEventListener('input', (e) => {
        const paceVal = parseInt(e.target.value, 10) / 100;
        if (paceLabel) paceLabel.textContent = `${paceVal.toFixed(2)}x`;
        this.saveSetting('pace_factor', paceVal);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'pace-updated', pace: paceVal });
        }
      });
    }

    root.querySelectorAll('[data-pace-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const paceVal = parseFloat(btn.getAttribute('data-pace-preset'));
        if (paceSlider) {
          paceSlider.value = Math.round(paceVal * 100);
          globalThis.paintPanelRange?.(paceSlider);
        }
        if (paceLabel) paceLabel.textContent = `${paceVal.toFixed(2)}x`;
        this.saveSetting('pace_factor', paceVal);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'pace-updated', pace: paceVal });
        }
        this.render();
      });
    });

    byId('btnSpatialRoaming')?.addEventListener('click', () => this.setDocked(false));
    byId('btnSpatialPinned')?.addEventListener('click', () => this.setDocked(true));

    const chkChillAutoMode = byId('chkChillAutoMode');
    if (chkChillAutoMode) {
      chkChillAutoMode.addEventListener('change', (e) => {
        this.saveSetting('chill_auto_mode', e.target.checked);
      });
    }

    const chkZenSanctuaryMode = byId('chkZenSanctuaryMode');
    if (chkZenSanctuaryMode) {
      chkZenSanctuaryMode.addEventListener('change', (e) => {
        const enabled = e.target.checked;
        this.saveSetting('zen_sanctuary_mode', enabled);
        if (enabled) {
          this.saveSetting('pace_factor', 0.20);
        }
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'zen-mode-updated', zenMode: enabled });
          if (enabled) {
            window.ghostShellApi.notifyOverlay({ type: 'pace-updated', pace: 0.20 });
          }
        }
        this.render();
      });
    }

    for (const key of ['yor_walk_steps', 'yor_run_steps', 'window_perch_seconds']) {
      const slider = byId(key);
      if (!slider) continue;
      slider.addEventListener('input', () => {
        const label = byId(key + 'Value');
        if (label) label.textContent = slider.value + (key === 'window_perch_seconds' ? ' s' : ' steps');
        this.saveSetting(key, Number(slider.value));
      });
    }
    const gravitySlider = byId('gravitySlider');
    const gravityLabel = byId('gravityValLabel');
    if (gravitySlider) {
      gravitySlider.addEventListener('input', (e) => {
        const g = e.target.value / 100;
        if (gravityLabel) gravityLabel.textContent = `${g.toFixed(2)} G`;
        this.saveSetting('gravity', g);
      });
    }

    const bounceSlider = byId('bounceSlider');
    const bounceLabel = byId('bounceValLabel');
    if (bounceSlider) {
      bounceSlider.addEventListener('input', (e) => {
        const b = e.target.value / 100;
        if (bounceLabel) bounceLabel.textContent = b.toFixed(2);
        this.saveSetting('bounce_factor', b);
      });
    }

    const frictionSlider = byId('frictionSlider');
    const frictionLabel = byId('frictionValLabel');
    if (frictionSlider) {
      frictionSlider.addEventListener('input', (e) => {
        const f = e.target.value / 100;
        if (frictionLabel) frictionLabel.textContent = f.toFixed(2);
        this.saveSetting('friction', f);
      });
    }

    root.querySelectorAll('.palette-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const themeVal = pill.getAttribute('data-theme-val');
        if (this.app && typeof this.app.setTheme === 'function') {
          this.app.setTheme(themeVal);
        }
      });
    });

    root.querySelectorAll('[data-select-shell]').forEach(card => {
      card.addEventListener('click', () => {
        const shellId = card.getAttribute('data-select-shell');
        if (this.app && typeof this.app.selectShell === 'function') {
          this.app.selectShell(shellId);
        }
      });
      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const shellId = card.getAttribute('data-select-shell');
        const shell = this.getCompanion(shellId);
        if (shell && this.app && this.app.contextMenu) {
          this.app.contextMenu.show(e.clientX, e.clientY, shell);
        }
      });
    });

    const chkDuoMode = byId('chkDuoMode');
    if (chkDuoMode) {
      chkDuoMode.addEventListener('change', (e) => {
        this.saveSetting('duo_mode_enabled', e.target.checked);
        const optionsEl = byId('duoModeOptions');
        if (optionsEl) optionsEl.style.display = e.target.checked ? 'flex' : 'none';
        if (e.target.checked && this.settings.secondary_shell_id) {
          if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.deployShell === 'function') {
            window.ghostShellApi.deployShell(this.settings.secondary_shell_id);
          }
        }
      });
    }

    root.querySelectorAll('[data-select-partner]').forEach(card => {
      card.addEventListener('click', () => {
        const partnerId = card.getAttribute('data-select-partner');
        this.saveSetting('secondary_shell_id', partnerId);
        if (this.settings.duo_mode_enabled && typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.deployShell === 'function') {
          window.ghostShellApi.deployShell(partnerId);
        }
        this.render();
      });
    });

    const partnerScaleSlider = byId('partnerScaleSlider');
    const partnerScaleLabel = byId('partnerScaleValLabel');
    if (partnerScaleSlider) {
      partnerScaleSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (partnerScaleLabel) partnerScaleLabel.textContent = `${val}%`;
        this.saveSetting('secondary_scale', val / 100);
      });
    }

    root.querySelectorAll('[data-partner-scale-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-partner-scale-preset'), 10);
        if (partnerScaleSlider) {
          partnerScaleSlider.value = val;
          globalThis.paintPanelRange?.(partnerScaleSlider);
        }
        if (partnerScaleLabel) partnerScaleLabel.textContent = `${val}%`;
        this.saveSetting('secondary_scale', val / 100);
      });
    });

    const inputApiKey = byId('inputApiKey');
    if (inputApiKey) {
      inputApiKey.addEventListener('change', (e) => {
        this.saveSetting('gemini_api_key', e.target.value.trim());
      });
    }
    const btnToggleApiKey = byId('btnToggleApiKey');
    if (btnToggleApiKey) {
      btnToggleApiKey.addEventListener('click', () => {
        this.isApiKeyVisible = !this.isApiKeyVisible;
        this.render();
      });
    }
    const btnClearApiKey = byId('btnClearApiKey');
    if (btnClearApiKey) {
      btnClearApiKey.addEventListener('click', () => {
        this.saveSetting('gemini_api_key', '');
        this.render();
      });
    }

    this.syncCaptureControls();
    root.querySelectorAll('[data-access-channel]').forEach(button => {
      button.addEventListener('click', () => {
        this.app.labs.setCategoryFilter('governor');
        this.app.switchTab('tab-labs');
        const select = byId('labsPermission-' + button.dataset.accessChannel);
        select?.focus({ preventScroll: true });
        select?.scrollIntoView({ block: 'center' });
      });
    });

    byId('chkLocalSandbox')?.addEventListener('change', event => {
      event.target.disabled = true;
      this.app.labs.setPrivacyShield(event.target.checked);
    });

    byId('btnTriggerVisionScan')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      this.syncCaptureControls('Checking screen access…');
      button.disabled = true;
      try {
        const result = await window.ghostShellApi.captureScreenThumbnail({
          modalityId: 'screenshot', userInitiated: true, maxWidth: 64, maxHeight: 36
        });
        this.syncCaptureControls(result?.success
          ? 'Snapshot succeeded. The test image was discarded.'
          : result?.error || 'Screen access unavailable.');
      } catch {
        this.syncCaptureControls('Screen access unavailable.');
      }
    });

    const chkStayOnTop = byId('chkStayOnTop');
    if (chkStayOnTop) {
      chkStayOnTop.addEventListener('change', (e) => {
        this.saveSetting('stay_on_top', e.target.checked);
      });
    }

    const chkDiagnosticsHud = byId('chkDiagnosticsHud');
    if (chkDiagnosticsHud) {
      chkDiagnosticsHud.addEventListener('change', (e) => {
        this.saveSetting('diagnostics_hud_enabled', e.target.checked);
      });
    }

    const explore = byId('chkAutoWindowVisits');
    byId('chkWindowSensing')?.addEventListener('change', event => {
      const enabled = event.target.checked;
      if (explore) explore.disabled = !enabled;
      this.saveSetting('window_sensing_enabled', enabled);
    });
    explore?.addEventListener('change', event => this.saveSetting('auto_window_visits', event.target.checked));

    const chkWallClimb = byId('chkWallClimb');
    if (chkWallClimb) {
      chkWallClimb.addEventListener('change', (e) => {
        this.saveSetting('wall_climb_enabled', e.target.checked);
      });
    }

    const chkCeilingCrawl = byId('chkCeilingCrawl');
    if (chkCeilingCrawl) {
      chkCeilingCrawl.addEventListener('change', (e) => {
        this.saveSetting('ceiling_walk_enabled', e.target.checked);
      });
    }

    const dispatchBtn = byId('btnDispatchVoice');
    const voiceInput = byId('voiceCommandInput');
    const executeVoice = (cmd) => {
      const currentShell = (this.app && typeof this.app.getCurrentShell === 'function')
        ? this.app.getCurrentShell()
        : { id: 'luffy_shimeji' };
      if (this.app && this.app.stage) {
        if (cmd.includes('jump')) this.app.stage.currentState = 'jump';
        else if (cmd.includes('climb')) this.app.stage.currentState = 'walk';
        else if (cmd.includes('sleep')) this.app.stage.currentState = 'resting';
        else if (cmd.includes('meat')) this.app.stage.currentState = 'special';
        else this.app.stage.currentState = 'cheer';
        this.app.stage.update();
        this.app.stage.triggerJump();
      }
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function') {
        window.ghostShellApi.triggerAction(currentShell.id, cmd);
      }
    };

    if (dispatchBtn) {
      dispatchBtn.addEventListener('click', () => {
        const cmd = voiceInput ? voiceInput.value.toLowerCase().trim() : '';
        if (cmd) {
          executeVoice(cmd);
          if (voiceInput) voiceInput.value = '';
        }
      });
    }

    root.querySelectorAll('.voice-pill[data-voice]').forEach(pill => {
      pill.addEventListener('click', () => {
        const cmd = pill.getAttribute('data-voice');
        executeVoice(cmd);
      });
    });

    const resetFloor = byId('btnResetFloor');
    if (resetFloor) {
      resetFloor.addEventListener('click', () => {
        if (this.app && this.app.stage) {
          this.app.stage.currentState = 'resting';
          this.app.stage.update();
          this.app.stage.triggerJump();
        }
        if (typeof window !== 'undefined' && window.ghostShellApi && this.app && typeof window.ghostShellApi.triggerAction === 'function') {
          window.ghostShellApi.triggerAction(this.app.currentShellId, 'center');
        }
      });
    }
  }

  _sizeSprite(shell) {
    const getBase = typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : dataModule?.getShellAssetBasePath;
    return shell.avatar || (getBase && shell.assetDir ? getBase(shell) + '/idle.gif' :
      `../../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`);
  }

  _sizeDefaultLabel() {
    const scale = this.app?.shellSizes?.defaultFor?.(this.sizeTarget) ?? .5;
    return `Default ${Math.round(scale * 200)}% · ${Math.max(8, Math.round(scale * 120))}px`;
  }

  updatePreviewScale(scaleRatio) {
    if (typeof document === 'undefined') return;
    const ratio = Math.max(0.01, Math.min(2.5, scaleRatio !== undefined ? scaleRatio : 0.50));
    const scaleVal = ratio * 100;
    const canonicalRelPct = Math.round((ratio / 0.50) * 100);

    const scaleSlider = document.getElementById('scaleSlider');
    const scaleLabel = document.getElementById('scaleValLabel');
    const previewImg = document.getElementById('settingsScalePreviewImg');
    const badge = document.getElementById('settingsScaleDimensionBadge');
    const pedestal = document.getElementById('settingsScalePedestal');
    const shadow = document.getElementById('settingsScaleShadow');
    const shellAvatarImg = typeof document.querySelector === 'function' ? document.querySelector('.settings-shell-avatar-box img') : null;

    const curSliderNum = parseFloat(scaleSlider && scaleSlider.value);
    if (scaleSlider && (!Number.isFinite(curSliderNum) || Math.abs(curSliderNum - (ratio * 100)) > 0.25)) {
      scaleSlider.value = scaleVal;
    }
    if (scaleSlider) {
      scaleSlider.title = this._sizeDefaultLabel();
      scaleSlider.setAttribute?.('aria-valuetext', canonicalRelPct + '%');
      globalThis.paintPanelRange?.(scaleSlider);
    }
    if (scaleLabel) {
      scaleLabel.textContent = `${canonicalRelPct}% (${Math.max(8, Math.round(ratio * 120))}px)`;
    }

    this.container?.querySelectorAll?.('[data-scale-ratio]').forEach(button => {
      const selected = Math.abs(Number(button.getAttribute('data-scale-ratio')) - ratio) < 0.001;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });

    const basePreviewPx = 60;
    const previewPx = Math.max(8, Math.min(96, Math.round(basePreviewPx * (ratio / 0.50))));
    if (previewImg) {
      previewImg.style.width = `${previewPx}px`;
      previewImg.style.height = `${previewPx}px`;
    }

    if (badge) {
      const desktopPx = Math.max(8, Math.round(120 * ratio));
      badge.textContent = `${desktopPx}px × ${desktopPx}px${desktopPx > previewPx ? ' · Scaled to fit' : ''}`;
    }

    if (pedestal && shadow) {
      const pScale = Math.max(0.25, Math.min(1.3, 0.4 + 0.6 * (ratio / 0.50)));
      pedestal.style.transform = `scale(${pScale})`;
      shadow.style.transform = `scale(${pScale})`;
    }

    if (shellAvatarImg && (!this.sizeTarget || this.sizeTarget === this.app?.currentShellId)) {
      const avatarScale = Math.max(0.65, Math.min(1.25, 0.75 + 0.25 * (ratio / 0.50)));
      shellAvatarImg.style.transform = `scale(${avatarScale})`;
    }
  }

  updatePreviewLighting(enabled, options = {}) {
    if (typeof document === 'undefined') return;
    const isLit = enabled !== false;
    const previewStage = document.getElementById('settingsScalePreviewStage');
    if (previewStage && previewStage.classList) {
      previewStage.classList.toggle('lighting-disabled', !isLit);
    }
    if (!options || !options.shellOnly) {
      const quick = document.getElementById('btnSettingsQuickLighting');
      if (quick) {
        quick.setAttribute('aria-pressed', String(isLit));
        quick.innerHTML = _settingsIcon(isLit ? 'sparkles' : 'moonStar', 14) + ' Lighting';
      }
      const chkLightingEnabled = document.getElementById('chkLightingEnabled');
      if (chkLightingEnabled && chkLightingEnabled.checked !== isLit) {
        chkLightingEnabled.checked = isLit;
      }
    }
    const previewBtn = document.getElementById('btnPreviewLightingToggle');
    if (previewBtn) {
      previewBtn.setAttribute?.('aria-pressed', String(isLit));
      previewBtn.innerHTML = `${_settingsIcon(isLit ? 'sparkles' : 'moonStar', 12)} <span>${isLit ? 'Light on' : 'Light off'}</span>`;
    }
  }

  update() {
    this.render();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { SettingsComponent, SWARM_PRESETS };
}
