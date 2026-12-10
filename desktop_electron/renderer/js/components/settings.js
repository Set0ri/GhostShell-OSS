/**
 * GhostShell 2.0 — Searchable Plain-English Single-Column Settings (`#tab-settings`)
 */
/* Zero Borders Policy: border: none !important; */
/*
 * Pure Single-Column Embodied Ghost-in-a-Shell Taxonomy:
 *  - Embedded Settings Search (`#settingsSearchInput`) + 6 Plain-English Category Pills
 *  - Movement & Body (`physics`): Body Size, Roaming vs Pinned, Wall Climb, Ceiling Hang, FPS, Gravity & Bounce
 *  - Behavior & Swarm (`swarm`): Activity Level, Unprompted Chatter, Compact Notification Bubble (Yes/No), Auto-Quiet While Typing, Swarm Squads & Roster
 *  - Permissions & Privacy (`system`): Screen Snapshot/Stream Permission, Overlay Always-On-Top, Diagnostics HUD, Ambient Light & Theme
 *  - AI, Sampling & Limits (`ai`): Creativity / Temperature, Bubble Reply Length, Episodic Memory Depth, Background Loop & API Budget Guardrails, Gemini API Key, Profile & Quick Dispatch
 *  - Foraging & Records (`items`): Manual Drops, Auto-Drop Interval, Foraging & Scuffle Leaderboard
 */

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
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>`;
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
    badge: 'Vesper & Ignis',
    icon: '',
    hudIcon: 'sun',
    desc: 'Celestial twilight sorcery meets blazing solar flare spirit',
    shells: ['vesper_shimeji', 'ignis_shimeji']
  }
];

const SETTINGS_SEARCH_SVG = `<svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5ZM2.25 10.5a8.25 8.25 0 1 1 14.59 5.28l4.69 4.69a.75.75 0 1 1-1.06 1.06l-4.69-4.69A8.25 8.25 0 0 1 2.25 10.5Z" clip-rule="evenodd"/></svg>`;

class SettingsComponent {
  constructor(app) {
    this.app = app;
    this.container = typeof document !== 'undefined' ? document.getElementById('settingsContainer') : null;
    this.activeCategory = 'all';
    this.searchQuery = '';
    this.fleetExpanded = false;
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
      ai_temperature: 0.75,
      bubble_reply_length: 'SHORT',
      episodic_memory_depth: 'RECENT_20',
      heartbeat_cooldown_sec: 45,
      hourly_api_cap: 30,
      pace_factor: 1.0,
      scale: 0.50,
      fps: 90,
      rail_collapsed: true,
      is_docked: false,
      chill_auto_mode: false,
      zen_sanctuary_mode: false,
      duo_mode_enabled: false,
      secondary_shell_id: 'antigravity_shimeji',
      secondary_scale: 0.8,
      vision_mode: 'ONESHOT',
      vision_hz: 1,
      use_local_capture: false,
      gemini_api_key: '',
      stay_on_top: true,
      diagnostics_hud_enabled: false,
      wall_climb_enabled: true,
      ceiling_walk_enabled: true,
      lighting_enabled: true,
      shell_lighting_overrides: {},
      gravity: 1.5,
      bounce_factor: 0.5,
      friction: 0.92,
      proximity_interactions_enabled: true,
      draco_harry_sync_enabled: true,
      wall_jump_acrobatics_enabled: true,
      auto_item_spawns_enabled: true,
      item_spawn_interval_sec: 15,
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
    if (!shell) return '../../assets/characters/ghostshell/preview.png';
    const isLiveWindow = typeof window !== 'undefined' && window.location &&
      (window.location.protocol === 'file:' || window.location.protocol === 'http:') &&
      !window.__TEST_MODE__;
    if (isLiveWindow && typeof window.isCompanionAssetAvailable === 'function' && !window.isCompanionAssetAvailable(shell)) {
      return '../../assets/characters/ghostshell/preview.png';
    }
    return shell.avatar || `../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`;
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

    container.querySelectorAll('.settings-category-pill').forEach(pill => {
      const pillCat = pill.getAttribute('data-settings-category-pill');
      if (pillCat === this.activeCategory) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });

    const q = (this.searchQuery || '').trim().toLowerCase();

    container.querySelectorAll('.settings-section-card').forEach(card => {
      const cardCat = card.getAttribute('data-settings-category') || 'all';
      const cats = cardCat.split(' ');
      const matchesCat = q ? true : (this.activeCategory === 'all' || cats.includes(this.activeCategory) || cats.includes('all'));
      let matchesQuery = true;
      if (q) {
        const hay = ((card.getAttribute('data-search-text') || '') + ' ' + (card.textContent || '')).toLowerCase();
        matchesQuery = hay.includes(q);
      }
      if (matchesCat && matchesQuery) {
        card.style.display = 'flex';
        card.classList.remove('settings-card-hidden');
      } else {
        card.style.display = 'none';
        card.classList.add('settings-card-hidden');
      }
    });
  }

  setSearchQuery(query) {
    this.searchQuery = String(query || '');
    const clearBtn = (typeof document !== 'undefined') ? document.getElementById('btnClearSettingsSearch') : null;
    if (clearBtn) {
      clearBtn.style.display = this.searchQuery.trim() ? 'inline-flex' : 'none';
    }
    this.setCategoryFilter(this.activeCategory);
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

  _renderPageHeaderAndSearchToolbar(deployedCount, isLightingOn) {
    const categories = [
      { id: 'all', label: 'All' },
      { id: 'physics', label: 'Movement & Body' },
      { id: 'swarm', label: 'Behavior & Swarm' },
      { id: 'system', label: 'Permissions & Privacy' },
      { id: 'ai', label: 'AI, Sampling & Limits' },
      { id: 'items', label: 'Foraging & Records' }
    ];

    return `
      <div class="settings-page-header">
        <div class="settings-page-title-block">
          <span class="settings-title">Settings</span>
          <span class="settings-sub-caption">Configure your shell's body, behavior, notifications, permissions, and intelligence.</span>
        </div>
        <div class="settings-page-header-actions">
          <button type="button" class="settings-quick-lighting-pill ${isLightingOn ? 'active' : 'off'}" id="btnSettingsQuickLighting" title="Toggle Ambient Light &amp; Shadows">
            <span>${isLightingOn ? 'Ambient Light: On' : 'Ambient Light: Off'}</span>
          </button>
          <span class="settings-header-badge">${deployedCount} Deployed</span>
        </div>
      </div>

      <div class="settings-category-filter-bar" role="tablist" aria-label="Settings Sections">
        <div class="settings-embedded-search-wrap">
          <span class="settings-search-icon">${SETTINGS_SEARCH_SVG}</span>
          <input
            type="text"
            class="settings-embedded-search-input"
            id="settingsSearchInput"
            value="${this._escapeHtml(this.searchQuery)}"
            placeholder="Search settings (e.g. size, bubble, temperature, climb, api)..."
            aria-label="Search settings"
          />
          <button
            type="button"
            class="settings-search-clear-btn"
            id="btnClearSettingsSearch"
            style="display: ${this.searchQuery.trim() ? 'inline-flex' : 'none'};"
            title="Clear search"
            aria-label="Clear search"
          ><svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z" clip-rule="evenodd"/></svg></button>
        </div>
        <div class="settings-category-pills-row">
          ${categories.map(cat => `<button class="settings-category-pill ${this.activeCategory === cat.id ? 'active' : ''}" type="button" data-settings-category-pill="${cat.id}"><span>${cat.label}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  _renderHeroProfileSection(curShell, isDeployed) {
    const spriteSrc = curShell.avatar || `../../assets/characters/${curShell.assetDir || 'ghostshell'}/idle.gif`;
    return `<div class="settings-section-card" data-settings-category="all swarm" data-search-text="active shell deploy recall character card profile ${this._escapeHtml(curShell.name)}">
        <div class="section-head-row" style="margin-bottom: 2px;">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 01 · ACTIVE SHELL</span>
          </div>
        </div>
        <div class="settings-shell-card">
          <div class="settings-shell-avatar-box">
            <img src="${spriteSrc}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(curShell.name)}" />
          </div>
          <div class="settings-shell-info">
            <div class="settings-shell-title-row">
              <span class="settings-shell-name">${this._escapeHtml(this.settings.companion_name || curShell.name)}</span>
              <span class="status-pill" title="${isDeployed ? 'ACTIVE' : 'RESTING'}" style="${isDeployed ? 'background-color: rgba(16, 185, 129, 0.16); color: #10B981;' : ''}">
                ${isDeployed ? 'Deployed' : 'Resting'}
              </span>
            </div>
            <div class="settings-shell-sub">${this._escapeHtml(curShell.category || 'Embodied Shell')} · Edit persona in Character Card</div>
          </div>
          <div class="settings-hero-cta-group">
            <button type="button" class="ghost-pill-btn" id="btnSettingsOpenShelldex">Shelldex</button>
            <button type="button" class="ghost-pill-btn" id="btnSettingsEditCard">Character Card</button>
            <button type="button" class="settings-recall-btn ${isDeployed ? 'deployed' : ''}" id="btnSettingsRecall">
              ${isDeployed ? 'Recall' : 'Deploy'}
            </button>
          </div>
        </div>
      </div>`;
  }

  _renderMovementAndBodySection(curShell, isLightingOn) {
    const scaleRatio = ((this.app && this.app.scale) || this.settings.scale || 0.50);
    const scaleVal = Math.round(scaleRatio * 100);
    const canonicalRelPct = Math.round((scaleRatio / 0.50) * 100);
    const spriteSrc = curShell.avatar || `../../assets/characters/${curShell.assetDir || 'ghostshell'}/idle.gif`;

    return `<div class="settings-section-card" data-settings-category="physics" data-search-text="movement body size scale dimensions 75% 100% 145% wall climb ceiling hang crawl fps frame rate gravity bounce friction pinned roaming kinematics">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 02 · MOVEMENT &amp; BODY</span>
            <span class="section-head-title">Body Size, Surface Climbing &amp; Physics</span>
          </div>
        </div>

        <div class="slider-group">
          <div class="slider-labels">
            <span class="settings-input-label">Body Size on Screen (Default 100% · 60px)</span>
            <span id="scaleValLabel" class="settings-slider-val">${canonicalRelPct}% (${Math.round(scaleRatio * 120)}px)</span>
          </div>
          <input type="range" class="styled-range" id="scaleSlider" min="1" max="250" step="0.5" value="${scaleVal}" />
          <div class="settings-preset-pills-row">
            <button class="voice-pill ${Math.abs(scaleRatio - 0.375) < 0.025 ? 'active' : ''}" id="btnScalePreset75" type="button" data-scale-ratio="0.375" data-scale-preset="37.5">75% (45px)</button>
            <button class="voice-pill ${Math.abs(scaleRatio - 0.50) < 0.025 ? 'active' : ''}" id="btnScalePreset100" type="button" data-scale-ratio="0.50" data-scale-preset="50">100% (60px)</button>
            <button class="voice-pill ${Math.abs(scaleRatio - 0.725) < 0.025 ? 'active' : ''}" id="btnScalePreset145" type="button" data-scale-ratio="0.725" data-scale-preset="72.5">145% (87px)</button>
          </div>
        </div>

        <div class="settings-scale-preview-stage ${!isLightingOn ? 'lighting-disabled' : ''}" id="settingsScalePreviewStage">
          <button type="button" class="settings-preview-lighting-chip" id="btnPreviewLightingToggle" title="Toggle Ambient Light &amp; Shadows">
            ${_settingsIcon(isLightingOn ? 'sparkles' : 'moonStar', 12)} <span>${isLightingOn ? 'Light: ON' : 'Light: OFF'}</span>
          </button>
          <div class="settings-scale-shadow" id="settingsScaleShadow"></div>
          <div class="settings-scale-pedestal" id="settingsScalePedestal"></div>
          <img class="settings-scale-preview-img" id="settingsScalePreviewImg" src="${spriteSrc}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(curShell.name)}" />
          <div class="settings-scale-dimension-badge" id="settingsScaleDimensionBadge">
            ${Math.round(scaleRatio * 120)}px × ${Math.round(scaleRatio * 120)}px (${scaleRatio.toFixed(2)}x)
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Desktop Movement Mode</span>
          <div class="settings-segmented-row">
            <button type="button" class="settings-chip-btn ${!this.settings.is_docked ? 'selected' : ''}" id="btnSpatialRoaming">
              Free Roaming
            </button>
            <button type="button" class="settings-chip-btn ${this.settings.is_docked ? 'selected' : ''}" id="btnSpatialPinned">
              Pinned in Place
            </button>
          </div>
        </div>

        <div class="settings-subcard">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Wall Climbing</span>
              <span class="settings-switch-sub">Allow shells to climb the left and right edges of your screen</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkWallClimb" ${this.settings.wall_climb_enabled !== false ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Ceiling Hanging &amp; Crawling</span>
              <span class="settings-switch-sub">Allow shells to traverse the top screen edge and drop gently</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkCeilingCrawl" ${this.settings.ceiling_walk_enabled !== false ? 'checked' : ''} />
          </div>
        </div>

        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">Animation &amp; Physics Smoothness</span>
            <span class="settings-label-accent">${(this.settings.fps || 24) === 24 ? '24 FPS Clean' : `${this.settings.fps || 90} FPS`}</span>
          </div>
          <div class="settings-segmented-row">
            ${[24, 30, 60, 90, 120].map(f => `
              <button type="button" class="settings-chip-btn ${(this.settings.fps || 90) === f ? 'selected' : ''}" data-fps-chip="${f}">
                ${f === 24 ? '24 Clean' : `${f} FPS`}
              </button>
            `).join('')}
          </div>
          <select id="fpsSelect" class="settings-select" style="display: none;">
            <option value="24" ${(this.settings.fps || 90) === 24 ? 'selected' : ''}>24 FPS Clean</option>
            <option value="30" ${(this.settings.fps || 90) === 30 ? 'selected' : ''}>30 FPS</option>
            <option value="60" ${(this.settings.fps || 90) === 60 ? 'selected' : ''}>60 FPS</option>
            <option value="90" ${(this.settings.fps || 90) === 90 ? 'selected' : ''}>90 FPS</option>
            <option value="120" ${(this.settings.fps || 90) === 120 ? 'selected' : ''}>120 FPS</option>
          </select>
        </div>

        <div class="settings-subcard">
          <span class="settings-input-label">Gravity, Bounce &amp; Surface Friction</span>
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
      </div>`;
  }

  _renderBehaviorAndSwarmSection(curShell, allCompanions, deployedShellsList, pace) {
    const partnerPool = allCompanions.filter(s => s.id !== curShell.id).slice(0, 12);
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
    const bubbleModeAccent = isBubbleHidden
      ? 'HIDDEN — NO CHAT BUBBLE'
      : (isBubbleBadge ? 'YES — QUIET BADGE' : 'NO — FULL MESSAGE');

    return `<div class="settings-section-card" data-settings-category="swarm" data-search-text="behavior swarm activity level unprompted chatter notification bubble hide chat bubble completely hide hover modal pill quiet badge full message typing zen squad presets duo partner">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 03 · BEHAVIOR, NOTIFICATIONS &amp; SWARM</span>
            <span class="section-head-title">Activity Level, Unprompted Chatter &amp; Swarm Control</span>
          </div>
          <button type="button" class="voice-pill settings-danger-pill" id="btnRecallAllSwarm">
            Recall All
          </button>
        </div>

        <div class="slider-group">
          <div class="slider-labels">
            <div>
              <span class="settings-input-label">Activity Level</span>
              <span class="settings-inline-hint">How energetic vs. relaxed your shell moves on its own</span>
            </div>
            <span id="paceValLabel" class="settings-slider-val">${pace.toFixed(2)}x</span>
          </div>
          <input type="range" class="styled-range" id="paceSlider" min="25" max="200" step="5" value="${Math.round(pace * 100)}" />
          <div class="settings-preset-pills-row">
            <button class="voice-pill ${Math.abs(pace - 0.25) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="0.25">Zen 0.25x</button>
            <button class="voice-pill ${Math.abs(pace - 0.50) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="0.50">Calm 0.50x</button>
            <button class="voice-pill ${Math.abs(pace - 1.00) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="1.00">Norm 1.00x</button>
            <button class="voice-pill ${Math.abs(pace - 1.50) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="1.50">Lively 1.50x</button>
            <button class="voice-pill ${Math.abs(pace - 2.00) < 0.05 ? 'active' : ''}" type="button" data-pace-preset="2.00">Turbo 2.00x</button>
          </div>
        </div>

        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">Unprompted Chatter</span>
            <span class="settings-label-accent">${this.settings.mute_level || 'BALANCED'}</span>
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
            <span class="settings-input-label">Chat Bubble Display</span>
            <span class="settings-label-accent">${bubbleModeAccent}</span>
          </div>
          <div class="settings-segmented-row">
            <button type="button" class="settings-chip-btn ${isBubbleBadge ? 'selected' : ''}" id="btnBubbleStyleBadge" title="Show Chat Notification Bubble">
              Quiet Badge
            </button>
            <button type="button" class="settings-chip-btn ${isBubbleBalloon ? 'selected' : ''}" id="btnBubbleStyleBalloon" title="Show Chat Message">
              Full Message
            </button>
            <button type="button" class="settings-chip-btn ${isBubbleHidden ? 'selected' : ''}" id="btnBubbleStyleHidden" title="Hide Chat Bubble">
              Hide Bubble
            </button>
          </div>
          <div style="display: none;">
            <button type="button" id="btnChatModeDirect"></button>
            <button type="button" id="btnChatModeBubble"></button>
            <button type="button" id="btnChatModeHidden"></button>
          </div>
        </div>

        <div class="settings-subcard">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Hide Chat Bubble</span>
              <span class="settings-switch-sub">Completely hide the overhead chat notification bubble and unprompted speech bubbles</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkHideChatBubble" ${isBubbleHidden ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Do Not Disturb</span>
              <span class="settings-switch-sub">Turn off notification bubble and companion messages while keeping shell active</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkDoNotDisturb" ${this.settings.do_not_disturb ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">On-Hover Shell Modal</span>
              <span class="settings-switch-sub">Show minimal 24px shell pill (and unified unread pill) on pointer dwell</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkHoverModalEnabled" ${this.settings.hover_modal_enabled !== false ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Auto-Quiet While Typing</span>
              <span class="settings-switch-sub">Pause unprompted speech bubbles while you are actively typing or coding</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkAutoQuietTyping" ${this.settings.auto_quiet_typing !== false ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Cozy Idle Rest</span>
              <span class="settings-switch-sub">Settle into sitting and lounging poses more often when idle</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkChillAutoMode" ${this.settings.chill_auto_mode ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Zen Quiet Mode</span>
              <span class="settings-switch-sub">Slow movement to 0.20x and keep your workspace ultra-serene</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkZenSanctuaryMode" ${this.settings.zen_sanctuary_mode ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Swarm Proximity Banter</span>
              <span class="settings-switch-sub">Shells greet, react, and playfully bounce when passing each other</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkProximityInteractions" ${this.settings.proximity_interactions_enabled !== false ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Harry &amp; Draco Duo Synchronicity</span>
              <span class="settings-switch-sub">Coordinated spellcraft banter and duo animations when both are deployed</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkDracoHarrySync" ${this.settings.draco_harry_sync_enabled !== false ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Wall-Jump &amp; Parachute Acrobatics</span>
              <span class="settings-switch-sub">Allow inward leaps from walls into parachute/balloon glides</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkWallJumpAcrobatics" ${this.settings.wall_jump_acrobatics_enabled !== false ? 'checked' : ''} />
          </div>
        </div>

        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">Currently Deployed Shells</span>
            <span class="settings-label-accent">${deployedShellsList.length} Active</span>
          </div>
          <div class="deployed-swarm-list" id="deployedSwarmRoster">
            ${deployedShellsList.length === 0 ? `
              <div class="settings-empty-banner">
                No shells currently deployed on desktop. Deploy from the Deploy tab or pick a squad below.
              </div>
            ` : deployedShellsList.map(sh => `
              <div class="deployed-swarm-item">
                <div class="deployed-swarm-left">
                  <div class="deployed-swarm-avatar-box">
                    <img src="${this._resolveSafeAvatarUrl(sh)}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(sh.name)}" />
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
                    Recall
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Quick Swarm Squad Presets</span>
          <div class="swarm-presets-grid">
            ${SWARM_PRESETS.map(preset => `
              <div class="swarm-preset-card">
                <div class="swarm-preset-head">
                  <span class="swarm-preset-title">${_settingsIcon(preset.hudIcon || 'sparkles', 14)} ${preset.name}</span>
                  <span class="swarm-preset-badge">${preset.badge}</span>
                </div>
                <div class="swarm-preset-desc">${preset.desc}</div>
                <button type="button" class="swarm-preset-btn" data-squad-preset="${preset.id}">
                  Deploy Squad
                </button>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="settings-subcard">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Auto-Pair Secondary Shell (Duo Mode)</span>
              <span class="settings-switch-sub">Automatically deploy a companion partner alongside your primary shell</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkDuoMode" ${this.settings.duo_mode_enabled ? 'checked' : ''} />
          </div>

          <div id="duoModeOptions" class="settings-duo-expand" style="display: ${this.settings.duo_mode_enabled ? 'flex' : 'none'};">
            <div class="settings-input-group">
              <span class="settings-input-label">Partner Shell</span>
              <div class="settings-partner-grid" id="setting-partner-grid">
                ${partnerPool.map(sh => `
                  <div class="settings-wardrobe-card ${this.settings.secondary_shell_id === sh.id ? 'active' : ''}" data-select-partner="${sh.id}">
                    <div class="settings-wardrobe-avatar-box">
                      <img src="${this._resolveSafeAvatarUrl(sh)}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(sh.name)}" />
                    </div>
                    <div class="settings-wardrobe-name">${this._escapeHtml(sh.shortName || sh.name)}</div>
                    <span class="settings-wardrobe-badge ${this.settings.secondary_shell_id === sh.id ? 'active' : ''}">
                      ${this.settings.secondary_shell_id === sh.id ? 'PARTNER' : 'SELECT'}
                    </span>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="slider-group">
              <div class="slider-labels">
                <span class="settings-input-label">Partner Size</span>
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

        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label"><span class="section-step-badge" style="margin-right:6px;">SECTION 04</span>All Available Shells (${allCompanions.length})</span>
            <button type="button" class="voice-pill" id="btnToggleFullFleetExpand">
              ${this.fleetExpanded ? 'Show Fewer ▲' : 'Show All ▼'}
            </button>
          </div>
          <div class="full-fleet-grid ${this.fleetExpanded ? 'expanded' : 'compact'}" id="fullFleetRosterGrid">
            ${allCompanions.map(sh => {
              const isDep = this.isShellDeployed(sh.id);
              const isCurrent = curShell.id === sh.id;
              return `
                <div class="fleet-companion-card ${isCurrent ? 'active' : ''}" data-select-fleet-shell="${sh.id}">
                  <div class="settings-wardrobe-avatar-box">
                    <img src="${this._resolveSafeAvatarUrl(sh)}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(sh.name)}" />
                  </div>
                  <div class="fleet-companion-name">${this._escapeHtml(sh.shortName || sh.name)}</div>
                  <div class="fleet-companion-cat">${this._escapeHtml(sh.category || 'Shell')}</div>
                  <button type="button" class="card-deploy-btn ${isDep ? 'deployed' : ''}" data-fleet-toggle="${sh.id}" title="${isDep ? 'RECALL' : 'DEPLOY'}">
                    ${isDep ? 'Recall' : 'Deploy'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>`;
  }

  _renderPermissionsAndPrivacySection(curShell, curTheme, displayShells, isLightingOn) {
    return `<div class="settings-section-card" data-settings-category="system" data-search-text="permissions privacy screen vision snapshot stream sandbox stay on top overlay diagnostics hud theme ambient light">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 05 · PERMISSIONS, PRIVACY &amp; APPEARANCE</span>
            <span class="section-head-title">Input Permissions, Window Behavior &amp; Appearance</span>
          </div>
        </div>

        <div class="settings-input-group">
          <div class="settings-label-split">
            <span class="settings-input-label">Screen Vision Permission</span>
            <button type="button" class="voice-pill" id="btnTriggerVisionScan">Capture Test Snapshot</button>
          </div>
          <div class="settings-segmented-row">
            <button type="button" class="settings-chip-btn ${this.settings.vision_mode !== 'STREAM' ? 'selected' : ''}" id="btnVisionSnapshot">
              On-Demand Snapshot Only
            </button>
            <button type="button" class="settings-chip-btn ${this.settings.vision_mode === 'STREAM' ? 'selected' : ''}" id="btnVisionStream">
              Continuous Context Stream
            </button>
          </div>
        </div>

        <div class="settings-subcard">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Local-Only Capture Sandbox</span>
              <span class="settings-switch-sub">Keep screen frames strictly in ephemeral local memory unless explicitly attached</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkLocalSandbox" ${this.settings.use_local_capture ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Keep Shells Above Windows</span>
              <span class="settings-switch-sub">Allow deployed shells to float above your active desktop windows</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkStayOnTop" ${this.settings.stay_on_top !== false ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">In-Shell Diagnostics Overlay</span>
              <span class="settings-switch-sub">Show live FPS and coordinate readout beside deployed shells</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkDiagnosticsHud" ${this.settings.diagnostics_hud_enabled ? 'checked' : ''} />
          </div>

          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title" title="Living Light & Contact Shadows">Ambient Light &amp; Contact Shadows</span>
              <span class="settings-switch-sub">Soft floor shadows and subtle rim glow (also available in the top-right ◐ menu)</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkLightingEnabled" ${isLightingOn ? 'checked' : ''} />
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label"><span class="section-step-badge" style="margin-right:6px;">SECTION 06</span>Theme Palette</span>
          <div class="theme-palette-row">
            <button type="button" class="palette-pill ${curTheme === 'GOOGLE_LIGHT' ? 'selected' : ''}" data-theme-val="GOOGLE_LIGHT">Frost Light</button>
            <button type="button" class="palette-pill ${curTheme === 'GOOGLE_DARK' ? 'selected' : ''}" data-theme-val="GOOGLE_DARK">Midnight Dark</button>
            <button type="button" class="palette-pill ${curTheme === 'CATPPUCCIN' ? 'selected' : ''}" data-theme-val="CATPPUCCIN">Catppuccin</button>
            <button type="button" class="palette-pill ${curTheme === 'NEON' ? 'selected' : ''}" data-theme-val="NEON">Cyber Neon</button>
            <button type="button" class="palette-pill ${curTheme === 'DARK_GLASS' ? 'selected' : ''}" data-theme-val="DARK_GLASS">Dark Glass</button>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Quick Primary Shell Switcher</span>
          <div class="settings-wardrobe-grid-6" id="setting-wardrobe-grid">
            ${displayShells.map(sh => `
              <div class="settings-wardrobe-card ${curShell.id === sh.id ? 'active' : ''}" data-select-shell="${sh.id}">
                <div class="settings-wardrobe-avatar-box">
                  <img src="${this._resolveSafeAvatarUrl(sh)}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(sh.name)}" />
                </div>
                <div class="settings-wardrobe-name">${this._escapeHtml(sh.shortName || sh.name)}</div>
                <span class="settings-wardrobe-badge ${curShell.id === sh.id ? 'active' : ''}">
                  ${curShell.id === sh.id ? 'ACTIVE' : 'SELECT'}
                </span>
              </div>
            `).join('')}
          </div>
        </div>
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
            <span class="section-head-title">Sampling, Memory Depth &amp; Background Guardrails</span>
          </div>
          <button type="button" class="ghost-pill-btn" id="btnOpenProfileFromSettings">Open Profile →</button>
        </div>

        <div class="slider-group">
          <div class="slider-labels">
            <div>
              <span class="settings-input-label">Creativity / Temperature</span>
              <span class="settings-inline-hint">Lower is grounded &amp; factual; higher is more playful &amp; expressive</span>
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
          <span class="settings-input-label">Speech Bubble Reply Length</span>
          <div class="settings-segmented-row" id="replyLengthPills">
            <button type="button" class="settings-chip-btn ${replyLen === 'SHORT' ? 'selected' : ''}" data-reply-length="SHORT">Short (1–2 lines)</button>
            <button type="button" class="settings-chip-btn ${replyLen === 'MEDIUM' ? 'selected' : ''}" data-reply-length="MEDIUM">Medium</button>
            <button type="button" class="settings-chip-btn ${replyLen === 'DETAILED' ? 'selected' : ''}" data-reply-length="DETAILED">Detailed</button>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Episodic Memory Depth</span>
          <div class="settings-segmented-row" id="memoryDepthPills">
            <button type="button" class="settings-chip-btn ${memDepth === 'SESSION' ? 'selected' : ''}" data-memory-depth="SESSION">Session Only</button>
            <button type="button" class="settings-chip-btn ${memDepth === 'RECENT_20' ? 'selected' : ''}" data-memory-depth="RECENT_20">Recent 20 Turns</button>
            <button type="button" class="settings-chip-btn ${memDepth === 'DEEP' ? 'selected' : ''}" data-memory-depth="DEEP">Deep Long-Term</button>
          </div>
        </div>

        <div class="settings-subcard">
          <span class="settings-input-label">Background Loop &amp; API Budget Guardrails</span>
          <div class="slider-group">
            <div class="slider-labels">
              <span>Minimum Cooldown Between Unprompted Thoughts</span>
              <span id="heartbeatCooldownValLabel" class="settings-slider-val">${cooldownSec}s</span>
            </div>
            <input type="range" class="styled-range" id="heartbeatCooldownSlider" min="15" max="300" step="15" value="${cooldownSec}" />
          </div>

          <div class="slider-group">
            <div class="slider-labels">
              <span>Hourly Background API Call Cap</span>
              <span id="hourlyApiCapValLabel" class="settings-slider-val">${apiCap} / hr</span>
            </div>
            <input type="range" class="styled-range" id="hourlyApiCapSlider" min="5" max="120" step="5" value="${apiCap}" />
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Gemini API Key</span>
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

        <div class="settings-subcard">
          <span class="settings-input-label">Quick Identity Sync (Full Editor in Profile)</span>
          <div class="settings-input-group">
            <span class="settings-input-label">Active Shell Nickname</span>
            <input type="text" class="settings-text-input" id="inputCompanionName" value="${this._escapeHtml(this.settings.companion_name || curShell.name)}" placeholder="Shell nickname..." />
          </div>
          <div class="settings-input-group">
            <span class="settings-input-label">Your Name</span>
            <input type="text" class="settings-text-input" id="inputUserName" value="${this._escapeHtml(this.settings.user_name || '')}" placeholder="Your name..." />
          </div>
          <div class="settings-input-group">
            <span class="settings-input-label">Current Focus &amp; Priorities</span>
            <textarea class="settings-textarea-input auto-grow-textarea" id="inputUserPriorities" rows="2" placeholder="Your current goals and focus areas...">${this._escapeHtml(this.settings.user_priorities || 'Master coding & AI architectures')}</textarea>
          </div>
        </div>

        <div class="settings-subcard">
          <span class="settings-input-label">Quick Action Command Dispatch</span>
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
      </div>`;
  }

  _renderForagingAndRecordsSection(globalStats, leaderboard) {
    return `<div class="settings-section-card" data-settings-category="items" data-search-text="foraging records items drop coins meat treats leaderboard clashes won auto spawn">
        <div class="section-head-row">
          <div class="section-head-titles">
            <span class="section-step-badge">SECTION 08 · FORAGING &amp; RECORDS</span>
            <span class="section-head-title">Desktop Item Drops &amp; Swarm Foraging Records</span>
          </div>
        </div>

        <div class="settings-input-group">
          <span class="settings-input-label">Drop an Item on Desktop</span>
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

        <div class="settings-subcard">
          <div class="settings-switch-row">
            <div class="settings-switch-info">
              <span class="settings-switch-title">Automatic Item Drops</span>
              <span class="settings-switch-sub">Periodically drop collectibles for deployed shells to chase</span>
            </div>
            <input type="checkbox" class="styled-checkbox" id="chkAutoItemSpawns" ${this.settings.auto_item_spawns_enabled !== false ? 'checked' : ''} />
          </div>

          <div class="slider-group">
            <div class="slider-labels">
              <span class="settings-input-label">Auto-Drop Interval</span>
              <span id="itemSpawnIntervalValLabel" class="settings-slider-val">${this.settings.item_spawn_interval_sec || 15}s</span>
            </div>
            <input type="range" class="styled-range" id="itemSpawnIntervalSlider" min="5" max="60" step="5" value="${this.settings.item_spawn_interval_sec || 15}" />
            <div class="settings-preset-pills-row">
              ${[5, 10, 15, 30, 60].map(sec => `
                <button class="voice-pill ${(this.settings.item_spawn_interval_sec || 15) === sec ? 'active' : ''}" type="button" data-interval-preset="${sec}">
                  ${sec}s
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="settings-input-group" id="settingsLeaderboardContainer">
          <div class="settings-label-split">
            <span class="settings-input-label">Cumulative Foraging Totals</span>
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
              <span class="leaderboard-head-title">Foraging Leaderboard</span>
              <span class="settings-label-meta">${leaderboard.length} Shells</span>
            </div>
            <div class="leaderboard-list">
              ${leaderboard.slice(0, 8).map((item, idx) => `
                <div class="leaderboard-row" data-shell-id="${item.id}">
                  <div class="leaderboard-row-left">
                    <span class="leaderboard-rank rank-${idx + 1}">#${idx + 1}</span>
                    <img src="${item.avatar}" class="leaderboard-avatar" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(item.name)}" />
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

  render() {
    const curShell = (this.app && typeof this.app.getCurrentShell === 'function')
      ? this.app.getCurrentShell()
      : { id: 'luffy_shimeji', name: 'Luffy' };
    const curTheme = (this.app && this.app.currentTheme) || 'GOOGLE_LIGHT';
    const isDeployed = this.isShellDeployed(curShell.id);
    const pace = this.settings.pace_factor !== undefined ? this.settings.pace_factor : 1.0;
    const isLightingOn = this.settings.lighting_enabled !== false;
    const isPreviewShellLit = this.isShellLightingEnabled(curShell.id);

    const allShells = (this.app && this.app.companions) || [];
    const primary6Shells = allShells.filter(s =>
      ['luffy_shimeji', 'chopper_shimeji', 'zoro_shimeji', 'nami_shimeji', 'sanji_shimeji', 'antigravity_shimeji'].includes(s.id)
    );
    const displayShells = primary6Shells.length === 6 ? primary6Shells : allShells.slice(0, 6);

    const allCompanions = this.getAllCompanions().length > 0
      ? this.getAllCompanions()
      : (allShells.length > 0 ? allShells : displayShells);
    const deployedIds = this.getDeployedShellIds();
    const deployedShellsList = deployedIds.map(id => this.getCompanion(id)).filter(Boolean);
    if (isDeployed && !deployedShellsList.some(s => s.id === curShell.id)) {
      deployedShellsList.unshift(curShell);
    }

    const globalStats = this.getGlobalItemStats();
    const leaderboard = this.getLeaderboardData();

    if (!this.container) return;

    const prevScrollTop = this.container.scrollTop || 0;

    this.container.innerHTML = `
      <div class="settings-scroll-stack">
        ${this._renderPageHeaderAndSearchToolbar(deployedShellsList.length, isLightingOn)}
        ${this._renderHeroProfileSection(curShell, isDeployed)}
        ${this._renderMovementAndBodySection(curShell, isPreviewShellLit)}
        ${this._renderBehaviorAndSwarmSection(curShell, allCompanions, deployedShellsList, pace)}
        ${this._renderPermissionsAndPrivacySection(curShell, curTheme, displayShells, isLightingOn)}
        ${this._renderAiSamplingAndLimitsSection(curShell)}
        ${this._renderForagingAndRecordsSection(globalStats, leaderboard)}
      </div>
    `;

    this._bindEvents();
    this._autoGrowTextareas();
    this.updatePreviewScale(this.app ? this.app.scale : 0.50);
    this.updatePreviewLighting(isPreviewShellLit, { shellOnly: true });
    if (this.activeCategory !== 'all' || (this.searchQuery && this.searchQuery.trim())) {
      this.setCategoryFilter(this.activeCategory);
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

    // Category Filter Pills
    root.querySelectorAll('[data-settings-category-pill]').forEach(pill => {
      pill.addEventListener('click', () => {
        const cat = pill.getAttribute('data-settings-category-pill');
        this.setCategoryFilter(cat);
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
        const next = !(this.settings.lighting_enabled !== false);
        this.setLightingState(next);
        this.render();
      });
    }

    const chkLightingEnabled = byId('chkLightingEnabled');
    if (chkLightingEnabled) {
      chkLightingEnabled.addEventListener('change', (e) => {
        this.setLightingState(Boolean(e.target.checked));
        this.render();
      });
    }

    const btnFleetExpand = byId('btnToggleFullFleetExpand');
    if (btnFleetExpand) {
      btnFleetExpand.addEventListener('click', () => {
        this.fleetExpanded = !this.fleetExpanded;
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

    root.querySelectorAll('[data-select-fleet-shell]').forEach(card => {
      card.addEventListener('click', () => {
        const shellId = card.getAttribute('data-select-fleet-shell');
        if (this.app && typeof this.app.selectShell === 'function') {
          this.app.selectShell(shellId);
          this.render();
        }
      });
      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const shellId = card.getAttribute('data-select-fleet-shell');
        const shell = this.getCompanion(shellId);
        if (shell && this.app && this.app.contextMenu) {
          this.app.contextMenu.show(e.clientX, e.clientY, shell);
        }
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
        if (itemSpawnLabel) itemSpawnLabel.textContent = `${val}s`;
        this.saveSetting('item_spawn_interval_sec', val);
      });
    }

    root.querySelectorAll('[data-interval-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-interval-preset'), 10);
        if (itemSpawnSlider) itemSpawnSlider.value = val;
        if (itemSpawnLabel) itemSpawnLabel.textContent = `${val}s`;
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

    const syncGovernorProfileForFps = (fpsVal) => {
      const profileMap = { 24: 'CLEAN', 30: 'ECO', 60: 'BALANCED', 90: 'TURBO', 120: 'ULTRA' };
      const profileId = profileMap[fpsVal] || 'CLEAN';
      this.saveSetting('governor_profile', profileId);
      if (this.app && this.app.labs && typeof this.app.labs.setPerformanceMode === 'function') {
        const modeLabelMap = { 24: 'Clean', 30: 'Eco', 60: 'Balanced', 90: 'Turbo', 120: 'Ultra' };
        if (modeLabelMap[fpsVal]) {
          this.app.labs.activeMode = modeLabelMap[fpsVal];
          this.app.labs.physicsFps = fpsVal;
          if (this.app.labs.resourceGovernor && typeof this.app.labs.resourceGovernor.applyProfile === 'function') {
            this.app.labs.resourceGovernor.applyProfile(profileId);
          }
        }
      }
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'governor-profile-updated', profileId });
      }
    };

    root.querySelectorAll('[data-fps-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-fps-chip'), 10);
        this.saveSetting('fps', val);
        syncGovernorProfileForFps(val);
        const fpsSelect = byId('fpsSelect');
        if (fpsSelect) fpsSelect.value = val;
        this.render();
      });
    });

    const fpsSelect = byId('fpsSelect');
    if (fpsSelect) {
      fpsSelect.addEventListener('change', (e) => {
        const fps = parseInt(e.target.value, 10);
        this.saveSetting('fps', fps);
        syncGovernorProfileForFps(fps);
      });
    }

    const scaleSlider = byId('scaleSlider');
    const scaleLabel = byId('scaleValLabel');
    if (scaleSlider) {
      scaleSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        const scaleRatio = val / 100;
        if (scaleLabel) {
          scaleLabel.textContent = `${Math.round((scaleRatio / 0.50) * 100)}% (${Math.round(scaleRatio * 120)}px)`;
        }
        this.settings.scale = scaleRatio;
        if (this.app && typeof this.app.setScale === 'function') {
          this.app.setScale(scaleRatio);
        }
        this.updatePreviewScale(scaleRatio);
      });
    }

    root.querySelectorAll('[data-scale-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ratioAttr = btn.getAttribute('data-scale-ratio');
        const presetAttr = btn.getAttribute('data-scale-preset');
        const scaleRatio = ratioAttr ? parseFloat(ratioAttr) : (parseFloat(presetAttr) / 100);
        if (!Number.isFinite(scaleRatio) || scaleRatio <= 0) return;
        this.settings.scale = scaleRatio;
        if (scaleSlider) scaleSlider.value = scaleRatio * 100;
        if (scaleLabel) {
          scaleLabel.textContent = `${Math.round((scaleRatio / 0.50) * 100)}% (${Math.round(scaleRatio * 120)}px)`;
        }
        if (this.app && typeof this.app.setScale === 'function') {
          this.app.setScale(scaleRatio);
        } else {
          this.saveSetting('scale', scaleRatio);
        }
        this.updatePreviewScale(scaleRatio);
        this.render();
      });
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
        if (paceSlider) paceSlider.value = Math.round(paceVal * 100);
        if (paceLabel) paceLabel.textContent = `${paceVal.toFixed(2)}x`;
        this.saveSetting('pace_factor', paceVal);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'pace-updated', pace: paceVal });
        }
        this.render();
      });
    });

    const btnSpatialRoaming = byId('btnSpatialRoaming');
    if (btnSpatialRoaming) {
      btnSpatialRoaming.addEventListener('click', () => {
        this.saveSetting('is_docked', false);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function' && this.app) {
          window.ghostShellApi.triggerAction(this.app.currentShellId, 'pin');
        }
        this.render();
      });
    }
    const btnSpatialPinned = byId('btnSpatialPinned');
    if (btnSpatialPinned) {
      btnSpatialPinned.addEventListener('click', () => {
        this.saveSetting('is_docked', true);
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function' && this.app) {
          window.ghostShellApi.triggerAction(this.app.currentShellId, 'pin');
        }
        this.render();
      });
    }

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
        this.render();
      });
    });

    root.querySelectorAll('[data-select-shell]').forEach(card => {
      card.addEventListener('click', () => {
        const shellId = card.getAttribute('data-select-shell');
        if (this.app && typeof this.app.selectShell === 'function') {
          this.app.selectShell(shellId);
        }
        this.render();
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
        if (partnerScaleSlider) partnerScaleSlider.value = val;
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

    const btnVisionSnapshot = byId('btnVisionSnapshot');
    if (btnVisionSnapshot) {
      btnVisionSnapshot.addEventListener('click', () => {
        this.saveSetting('vision_mode', 'ONESHOT');
        this.render();
      });
    }
    const btnVisionStream = byId('btnVisionStream');
    if (btnVisionStream) {
      btnVisionStream.addEventListener('click', () => {
        this.saveSetting('vision_mode', 'STREAM');
        this.render();
      });
    }

    const btnTriggerVisionScan = byId('btnTriggerVisionScan');
    if (btnTriggerVisionScan) {
      btnTriggerVisionScan.addEventListener('click', () => {
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
          window.ghostShellApi.notifyOverlay({ type: 'vision-scan' });
        }
      });
    }

    const chkLocalSandbox = byId('chkLocalSandbox');
    if (chkLocalSandbox) {
      chkLocalSandbox.addEventListener('change', (e) => {
        this.saveSetting('use_local_capture', e.target.checked);
      });
    }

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

  updatePreviewScale(scaleRatio) {
    if (typeof document === 'undefined') return;
    const ratio = Math.max(0.01, Math.min(2.5, scaleRatio !== undefined ? scaleRatio : 0.50));
    const scaleVal = Math.round(ratio * 100);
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
    if (scaleLabel) {
      scaleLabel.textContent = `${canonicalRelPct}% (${Math.max(8, Math.round(ratio * 120))}px)`;
    }

    const basePreviewPx = 60;
    const previewPx = Math.max(8, Math.min(96, Math.round(basePreviewPx * (ratio / 0.50))));
    if (previewImg) {
      previewImg.style.width = `${previewPx}px`;
      previewImg.style.height = `${previewPx}px`;
    }

    if (badge) {
      const desktopPx = Math.max(8, Math.round(120 * ratio));
      badge.textContent = `${desktopPx}px × ${desktopPx}px (${ratio.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}x)`;
    }

    if (pedestal && shadow) {
      const pScale = Math.max(0.25, Math.min(1.3, 0.4 + 0.6 * (ratio / 0.50)));
      pedestal.style.transform = `scale(${pScale})`;
      shadow.style.transform = `scale(${pScale})`;
    }

    if (shellAvatarImg) {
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
      const chkLightingEnabled = document.getElementById('chkLightingEnabled');
      if (chkLightingEnabled && chkLightingEnabled.checked !== isLit) {
        chkLightingEnabled.checked = isLit;
      }
    }
    const previewBtn = document.getElementById('btnPreviewLightingToggle');
    if (previewBtn) {
      previewBtn.innerHTML = `${_settingsIcon(isLit ? 'sparkles' : 'moonStar', 12)} <span>${isLit ? 'Light: ON' : 'Light: OFF'}</span>`;
    }
  }

  update() {
    this.render();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { SettingsComponent, SWARM_PRESETS };
}
