/** Desktop companion actions, shared shortcuts and in-place detail views. */
const _MenuIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);
const _MenuLabels = typeof desktopActionLabels !== 'undefined' ? desktopActionLabels : require('../data.js').desktopActionLabels;
const _MenuForms = typeof namedPackForm === 'function' ? { namedPackForm, packForm, packArtwork }
  : (typeof require !== 'undefined' ? require('../data.js') : null);

function _menuTrayIcon(name, size = 14) {
  if (_MenuIcons && typeof _MenuIcons.renderFilledTrayIcon === 'function') {
    return _MenuIcons.renderFilledTrayIcon(name, size, 'ctx-svg-icon');
  }
  if (_MenuIcons && typeof _MenuIcons.renderHudIcon === 'function') {
    return _MenuIcons.renderHudIcon(name, size, 'ctx-svg-icon', 2.0);
  }
  return `<svg class="ctx-svg-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="7"/></svg>`;
}

const _menuGlyphs = {
  walk: '<circle cx="14" cy="4" r="1.7" fill="currentColor"/><path d="m5 13 2-4 5-2 3 5 4 1m-7-6-2 7 5 3 1 5m-6-8-2 5-4 2"/>',
  jump: '<path d="M3 19C4 2 16 1 20 15m-6-2 6 3 1-7M2 21h4m11 0h5"/>',
  descend: '<path d="M12 3v13m-5-5 5 5 5-5M4 20h16"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3m4 4 3 3-3 3m-4 4-3 3-3-3m-4-4-3-3 3-3"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M9 15h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 5 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 6.5M18 15q4 1 4 5"/>',
  heart: '<path d="M12 20 4 12C-2 6 6 0 12 6 18 0 26 6 20 12Z"/>'
};

function _menuStrokeIcon(name, size = 14) {
  if (Object.hasOwn(_menuGlyphs, name)) {
    return `<svg class="ctx-svg-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${_menuGlyphs[name]}</svg>`;
  }
  if (_MenuIcons && typeof _MenuIcons.renderHudIcon === 'function') {
    return _MenuIcons.renderHudIcon(name, size, 'ctx-svg-icon', 2.0);
  }
  return _menuTrayIcon(name, size);
}

function _menuCollectibleIcon(type, size = 15) {
  if (_MenuIcons && typeof _MenuIcons.renderCollectibleSvg === 'function') {
    return _MenuIcons.renderCollectibleSvg(type, size);
  }
  return _menuTrayIcon('treat', size);
}

// Keep pack-specific bindings separate from standard shortcuts. A collision adds Shift.
const _menuSpecials = new Map([
  ['luffy_gear5_24fps', [['gear_5_transform', 'Revert to Straw Hat Luffy', 'G']]],
  ['luffy_24fps', [['gear_5_transform', 'Awaken Sun God Gear 5', 'G']]],
  ['rei_ayanami_24fps', [['eva_entry_plug_boarding', 'Board Evangelion Unit-00', 'E']]],
  ['antigravity_witch_24fps', [['zero_g_hover_wand', 'Cast Zero-G Hover Wand', 'W']]],
  ['yor_forger_24fps', [['thorn_princess_stiletto_dance', 'Thorn Princess Stiletto Dance', 'Y']]],
  ['lucy_24fps', [['lunar_moon_gaze', 'Take Me to the Moon', 'L', 'moonStar']]],
  ['lucy_lounge_12fps', [['lunar_moon_gaze', 'Take Me to the Moon', 'L', 'moonStar']]],
  ['raven_24fps', [['azarath_soul_levitate', 'Azarath Soul Levitate', 'A']]],
  ['yoruichi_24fps', [['shunko_raijin_aura', 'Shunko Raijin Thunder Aura', 'Y', 'zap']]],
  ['zero_two_plugsuit_12fps', [['strelizia_stampede_awakening', 'Strelizia Magma Awakening', '0']]],
  ['kallen_24fps', [
    ['guren_cockpit_boarding', 'Board Guren SEITEN Cockpit', 'K'],
    ['duo_kallen_zero_knight_oath', 'Knight Oath with Zero', 'D'],
    ['trio_black_knights_command', 'Black Knights Command', 'T']
  ]],
  ['cc_24fps', [
    ['cheese_kun_cuddle', 'Cheese-kun Cuddle & Pizza', 'C'],
    ['duo_cc_zero_geass_contract', 'Geass Pact with Zero', 'D'],
    ['trio_ashford_pizza_party', 'Ashford Pizza Hangout', 'T']
  ]],
  ['zero_lelouch_24fps', [
    ['geass_absolute_command', 'Geass Absolute Command', 'Z', 'visionScan'],
    ['duo_cc_zero_geass_contract', 'Geass Pact with C.C.', 'D'],
    ['trio_geass_miracle_finale', 'Geass Miracle Finale', 'T']
  ]]
]);
const _menuOrbiMoves = [
  ['orbi_snow_day_play', 'Snow Day Flurry', 'S'],
  ['orbi_binary_orbit', 'Binary Orbit Dance', 'O', 'wind'],
  ['orbi_confetti_cheer', 'Confetti Cheer', 'C'],
  ['orbi_raincloud_comfort', 'Raincloud Comfort', 'R', 'chat']
];
_menuSpecials.set('orbi_pink', _menuOrbiMoves);
_menuSpecials.set('orbi_navy', _menuOrbiMoves);

const _menuPageTitles = {
  movement: 'Movement', ride: 'Air ride', together: 'Together', display: 'Display',
  forms: 'Change form', animations: 'More animations'
};

function _menuText(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// Pack metadata and partner names can contain punctuation or markup.
function _menuButton(action, style = '', label = action.label) {
  const key = action.shiftKey ? 'Shift+' + action.shortcut : action.shortcut;
  const hint = key ? `<span aria-hidden="true" class="context-item-shortcut">${_menuText(key)}</span>` : '';
  const tooltip = (action.sub || label) + (key ? ` (${key})` : '');
  const toggle = style === 'context-switch';
  const state = toggle ? `role="switch" aria-checked="${!!action.active}"`
    : action.active !== undefined ? `aria-pressed="${!!action.active}"` : '';
  const checked = action.active && !style ? _menuStrokeIcon('check', 15) : '';
  const icon = style === 'context-preset' ? '' : action.icon;
  const text = style === 'context-icon' ? '' : `<span class="context-item-label">${_menuText(label)}</span>`;
  return `<button type="button" class="shimeji-context-item ${style}${action.danger ? ' danger-item' : ''}"
    data-action="${_menuText(action.id)}" ${state} aria-label="${_menuText(label)}" title="${_menuText(tooltip)}">
    ${icon}${text}${style === 'context-icon' ? '' : hint}${checked}
  </button>`;
}

function _menuLink(page, icon, value = '') {
  return `<button type="button" class="shimeji-context-item context-link" data-page="${page}">
    ${page === 'ride' ? _menuTrayIcon(icon, 16) : _menuStrokeIcon(icon, 16)}<span class="context-item-label">${_menuText(_menuPageTitles[page])}</span>
    ${value ? `<span class="context-value">${_menuText(value)}</span>` : ''}
    ${_menuStrokeIcon('chevronRight', 12)}
  </button>`;
}

function _menuGroup(label, actions) {
  if (!actions.length) return '';
  return `<section aria-label="${_menuText(label)}"><div class="shimeji-context-category-header">${_menuText(label)}</div>
    ${actions.map(action => _menuButton(action)).join('')}</section>`;
}

class OverlayContextMenu {
  constructor(overlayApp) {
    this.overlayApp = overlayApp;
    this.container = (typeof document !== 'undefined' && typeof document.getElementById === 'function')
      ? document.getElementById('overlayContextMenu')
      : null;
    this.currentCompanion = null;
    this.isOpen = false;

    if (typeof document !== 'undefined') {
      this._ensureContainer();
      this._bindGlobalEvents();
    }
  }

  _ensureContainer() {
    if (!this.container && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      this.container = document.getElementById('overlayContextMenu');
      if (!this.container && typeof document.createElement === 'function') {
        this.container = document.createElement('div');
        this.container.id = 'overlayContextMenu';
        this.container.className = 'shimeji-context-menu shell-context-menu';
        this.container.style.display = 'none';
        const root = document.getElementById('overlayRoot') || (document.body || null);
        if (root && typeof root.appendChild === 'function') root.appendChild(this.container);
      }
    }
  }

  _bindGlobalEvents() {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;

    if (this.container) {
      this.container.addEventListener('click', event => {
        const button = event.target.closest?.('button');
        if (!button || !this.isOpen) return;
        event.stopPropagation();
        if (button.dataset.page) this._navigate(button.dataset.page);
        else if (button.dataset.action) this._activate(button.dataset.action);
      });
      this.container.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    }

    document.addEventListener('click', (e) => {
      if (this.isOpen && this.container && !this.container.contains(e.target)) {
        this.hide();
      }
    });

    document.addEventListener('contextmenu', (e) => {
      if (this.isOpen && (!e.target || !e.target.closest || !e.target.closest('.shimeji-mascot-container')) && this.container && !this.container.contains(e.target)) {
        e.preventDefault();
        this.hide();
      }
    });

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', (e) => {
        if (!this.isOpen) return;
        if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
        const input = e.target?.matches?.('input, textarea, select');
        if (e.key === 'Escape' || (!input && e.key === 'ArrowLeft' && this.page !== 'actions')) {
          e.preventDefault();
          if (this.page === 'actions') this.hide();
          else this._navigate('actions');
          return;
        }
        if (input) return;
        if (e.key === 'ArrowRight' && e.target?.dataset?.page && this.page === 'actions') {
          e.preventDefault();
          this._navigate(e.target.dataset.page);
          return;
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          const rows = Array.from(this.container.querySelectorAll('button, input, select'));
          if (!rows.length) return;
          e.preventDefault();
          const i = rows.indexOf(document.activeElement);
          if (i < 0 && e.key === 'ArrowDown') {
            this.container.querySelector('.shimeji-context-items :is(button, input, select)')?.focus();
            return;
          }
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1
            : e.key === 'ArrowDown' ? (i + 1) % rows.length : (i <= 0 ? rows.length : i) - 1;
          rows[next].focus();
          return;
        }
        const pressed = String(e.key || '').toUpperCase();
        const match = this.actions.find((a) => a.shortcut && Boolean(a.shiftKey) === Boolean(e.shiftKey) && (
          a.shortcut.toUpperCase() === pressed ||
          (a.shortcut === 'Del' && e.key === 'Delete')
        ));
        if (match) {
          e.preventDefault();
          this._activate(match.id);
        }
      });

      window.addEventListener('wheel', (e) => {
        if (this.isOpen && this.container && !this.container.contains(e.target)) {
          this.hide();
        }
      }, { passive: true, capture: true });

      window.addEventListener('scroll', (e) => {
        if (this.isOpen && this.container && !this.container.contains(e.target)) {
          this.hide();
        }
      }, true);
    }
  }

  /**
   * Pure clamping function to prevent context menu from overflowing off-screen
   */
  static clampPosition(x, y, menuWidth = 240, menuHeight = 460, screenWidth = 1920, screenHeight = 1080, padding = 12) {
    const maxX = Math.max(padding, screenWidth - menuWidth - padding);
    const maxY = Math.max(padding, screenHeight - menuHeight - padding);
    const clampedX = Math.max(padding, Math.min(x, maxX));
    const clampedY = Math.max(padding, Math.min(y, maxY));
    return { x: clampedX, y: clampedY };
  }

  getRideButton(companion) {
    const p = companion?.physics;
    const vehicle = p?.rideProfile;
    if (!vehicle || p.isPinned || p.isSnoozed || companion.evolution || companion._scene || companion._pairSession) return null;
    const active = !!p.airRide;
    const label = active ? 'Land' : 'Ride ' + vehicle.label;
    return {id: active ? 'ride_land' : 'ride_stand', active, label, icon: vehicle.icon || 'wind'};
  }

  // Store the artwork size separately from the character's profile scale.
  _rideScaleKey(companion) {
    return 'ghostshell.rideScale.' + (companion.shell.assetDir || companion.id);
  }

  saveRideScale(companion) {
    try {
      globalThis.window?.localStorage?.setItem(this._rideScaleKey(companion), String(companion.physics.rideScale));
    } catch { /* Keep the current size in memory if persistence is unavailable. */ }
  }

  _loadRideScale(companion) {
    const p = companion.physics;
    if (p.airRide) return;
    try {
      const scale = Number(globalThis.window?.localStorage?.getItem(this._rideScaleKey(companion)));
      if (scale >= .5 && scale <= 1.5) p.setRideScale(scale);
    } catch { /* Storage can be unavailable in a temporary session. */ }
  }

  // Keep shortcuts and action IDs independent of the page displaying them.
  getActionList(companion, options = {}) {
    const shell = companion?.shell || {};
    const special = shell.special_action_name;
    const specialName = special && !/^special$/i.test(special) ? special : 'Signature move';
    const isSnoozed = !!companion?.physics?.isSnoozed;
    const isPinned = !!companion?.physics?.isPinned;
    const hoverModalOn = this.overlayApp?.hoverModalEnabled ?? true;
    const dndOn = !!this.overlayApp?.doNotDisturb;
    const percent = this._percent(companion);
    const emotes = 'SIGNATURE & EMOTES';
    const display = 'SHELL DISPLAY & SIZE';
    const movement = 'MOTION & KINEMATICS';
    const action = (id, label, icon, category, shortcut, active) =>
      ({ id, label, icon: _menuStrokeIcon(icon, 16), category, shortcut, active });
    const baseActions = [
      action('meat_feast', specialName, 'sparkles', emotes, 'F'),
      action('cheer', 'Cheer', 'zap', emotes, 'C'),
      action('talk', 'Talk', 'chat', 'INTELLIGENCE & TOOLS', 'T'),
      action('vision', _MenuLabels.vision, 'visionScan', 'INTELLIGENCE & TOOLS', 'V'),
      action('dnd', 'Do not disturb', dndOn ? 'bellOff' : 'bell', display, 'D', dndOn),
      action('hover_modal', 'Show card on hover', 'eye', display, 'M', hoverModalOn),
      ...[75, 100, 145].map(size => action('size_' + size, size + '%', 'scale', display, null, percent === size)),
      action('walk', 'Walk', 'walk', movement, 'W'),
      action('climb', 'Climb a wall', 'arrowUp', movement, 'K'),
      action('jump', 'Jump', 'jump', movement, 'J'),
      action('center', 'Move to center', 'center', movement, 'R'),
      action('sleep', isSnoozed ? 'Wake Companion' : 'Snooze', isSnoozed ? 'sun' : 'moonStar', 'STATE & REST', 'Z', isSnoozed),
      action('pin', isPinned ? 'Unpin Spot' : 'Pin here', 'pin', 'STATE & REST', 'P', isPinned),
      action('settings', 'Settings', 'settings', 'SYSTEM', 'S'),
      { ...action('dismiss', 'Recall', 'recall', 'SYSTEM', 'Del'), danger: true }
    ];

    const canVisit = !isSnoozed && !isPinned && !this.overlayApp?.permissionGate?.privacyShieldPaused
      && this.overlayApp?.windowSensingEnabled !== false;
    if (options.includeWindowActions && canVisit) {
      const category = movement;
      const actions = [
        { id: 'window_sit', label: _MenuLabels.window_sit, icon: _menuStrokeIcon('edgeSit', 14),
          sub: 'Sit on the top edge with feet dangling', category }
      ];
      if (companion?.physics?.ceilingWalkEnabled !== false) {
        const route = companion?.physics?.surfaceRoute;
        if (route?.goal?.hang) {
          for (const [id, icon, direction] of [['ledge_left', 'arrowLeft', -1], ['ledge_hold', 'pause', 0], ['ledge_right', 'arrowRight', 1]]) {
            actions.push({ id, label: _MenuLabels[id], icon: _menuStrokeIcon(icon, 14), category,
              active: route.direction === direction, sub: direction ? 'Move along this edge' : 'Stay in place on this edge' });
          }
        } else {
          actions.push({ id: 'window_hang', label: _MenuLabels.window_hang, icon: _menuStrokeIcon('edgeHang', 14),
            sub: 'Hang below the edge and move along it', category });
        }
      }
      if (companion?.physics?.wallClimbEnabled !== false) {
        actions.push({ id: 'window_climb', label: _MenuLabels.window_climb, icon: _menuStrokeIcon('monitor', 14),
          sub: 'Find an exposed side and climb to the top', category });
      }
      actions.push({ id: 'window_perch', label: _MenuLabels.window_perch, icon: _menuStrokeIcon('jump', 16),
        sub: 'Land on an edge or hang from a high one', category });
      if (companion?.physics?.surfaceRoute) {
        actions.push({ id: 'window_release', label: _MenuLabels.window_release, icon: _menuStrokeIcon('chevronDown', 14),
          sub: 'Return to the desktop floor', category });
      }
      baseActions.splice(baseActions.findIndex(a => a.id === 'climb') + 1, 0, ...actions);
    }

    if (options.includeLighting) {
      const shellId = companion?.id || shell.id;
      const lit = companion?.lightingEnabled ?? this.overlayApp?.isShellLightingEnabled?.(shellId)
        ?? this.overlayApp?.lightingEnabled ?? true;
      const light = action('shell_lighting', lit ? 'Living Light: ON' : 'Living Light: OFF', 'sun', display, 'L', lit);
      light.sub = 'Light, particles and floor glow';
      baseActions.splice(baseActions.findIndex(a => a.id === 'pin') + 1, 0, light);
    }

    const standardShortcuts = new Map(baseActions.filter(a => a.shortcut).map(a => [a.shortcut, a]));
    const form = options?.includeCharacterSpecials && _MenuForms?.namedPackForm(shell);
    if (form) {
      baseActions.splice(1, 0, {
        id: 'pack_form_' + form.next,
        label: 'Switch to ' + form.labels[form.next],
        icon: _menuTrayIcon('signature', 14),
        sub: 'Current form · ' + form.labels[form.selected],
        category: 'SIGNATURE & EMOTES',
        shortcut: 'G'
      });
    } else if (options.includeCharacterSpecials) {
      const extras = _menuSpecials.get(shell.assetDir) || [];
      baseActions.splice(1, 0, ...extras.map(([id, label, key, icon = 'sparkles']) =>
        action(id, label, icon, emotes, key)));
    }

    if (options.includeItemDrops) baseActions.push(...this.getItemDropActions());

    if (options.includeGroupPlay) {
      const manager = this.overlayApp?.companionManager;
      if (options.forceGroupPlay || manager?.companions?.size >= 2) {
        const group = 'GROUP PLAY (SWARM)';
        baseActions.push(
          action('group_stack', 'Stack tower', 'users', group),
          action('group_race', 'Sprint race', 'zap', group),
          action('group_leapfrog', 'Leapfrog', 'jump', group)
        );
      }
      const peers = options.peers ?? manager?.pairPartners?.(companion) ?? [];
      const peer = peers.includes(this.pairPartner) ? this.pairPartner : peers[0];
      for (const item of manager?.pairOptions?.(companion, peer) || []) {
        const couple = item.id.startsWith('couple_');
        baseActions.push(action(item.id, item.label, couple ? 'heart' : 'users', couple ? 'COUPLE' : 'DUO'));
      }
    }

    for (const action of baseActions) {
      const standard = standardShortcuts.get(action.shortcut);
      if (standard && standard !== action) action.shiftKey = true;
    }
    if (options.includeCharacterSpecials) {
      const performance = typeof packPerformance === 'function' && packPerformance(shell);
      for (const key of performance?.featured || []) {
        if (!shell.capabilities?.clips?.[key] || key === performance.signature || key === 'descend' || key.startsWith('typing')) continue;
        if (!baseActions.some(a => a.id === key)) baseActions.push(action(key, packActionLabel(key, shell), 'sparkles', emotes));
      }
      if (shell.capabilities?.clips?.descend) {
        const label = shell.assetDir === 'ruby_pastoral_hd' ? 'Poppy glide' : 'Descend';
        baseActions.push(action('descend', label, 'descend', 'ACTIVITIES'));
      }
      const typeLabel = shell.capabilities?.clips?.typing_3 ? 'Type on giant keys' : 'Type on keyboard';
      baseActions.push(action('typing', companion?._typing ? 'Stop typing' : typeLabel, 'keyboard', 'ACTIVITIES', null, !!companion?._typing));
      const scenes = this.overlayApp?.companionManager?.stories?.menu(companion) || [];
      for (const entry of scenes) baseActions.push({ category: 'TOGETHER', icon: _menuStrokeIcon('heart', 16), ...entry });
    }
    const toggle = this.getRideButton(companion);
    if (toggle) {
      const {airRide: ride, rideProfile: vehicle, canRideSeated} = companion.physics;
      const moves = [];
      const add = (id, label, icon, sub) => moves.push({id, label, icon: _menuTrayIcon(icon, 14),
        sub, category: vehicle.label.toUpperCase(), rideControl: true});
      if (!ride) {
        add(toggle.id, toggle.label, toggle.icon, 'Fly across the screen');
        if (canRideSeated) add('ride_sit', 'Ride seated', 'edgeSit', 'Dangle feet from the edge');
      } else if (ride.phase !== 'descend' && ride.phase !== 'land') {
        if (ride.phase === 'fly') {
          if (canRideSeated) add(ride.sit ? 'ride_stand' : 'ride_sit',
            ride.sit ? 'Stand up' : 'Sit and dangle', 'edgeSit', vehicle.label);
          add('ride_pause', ride.hold ? 'Resume flight' : 'Hover here', 'wind', 'Drag to hover anywhere');
        }
        add(toggle.id, toggle.label, 'chevronDown', 'Return to the desktop floor');
      }
      baseActions.unshift(...moves);
    }
    return baseActions;
  }

  getItemDropActions() {
    return [
      ['meat', 'Drop meat', 'meat'],
      ['coin', 'Drop a gold coin', 'coin'],
      ['food', 'Drop shortcake', 'cake']
    ].map(([itemType, label, icon]) => ({
      id: 'drop_' + itemType, label, itemType, category: 'ITEMS & FORAGING', icon: _menuCollectibleIcon(icon, 22)
    }));
  }

  /**
   * Dispatches the specified action immediately and returns execution status.
   */
  dispatchAction(actionId, companion = null) {
    const comp = companion || this.currentCompanion || (this.overlayApp && this.overlayApp.companionManager ? this.overlayApp.companionManager.getActiveCompanion() : null);
    if (!comp) return false;
    const shell = comp.shell || {};
    const physics = comp.physics;

    if (this.overlayApp && this.overlayApp.worldBlackboard && typeof this.overlayApp.worldBlackboard.recordUserActivity === 'function') {
      this.overlayApp.worldBlackboard.recordUserActivity('context_menu');
      if (typeof this.overlayApp.worldBlackboard.emitEvent === 'function') {
        this.overlayApp.worldBlackboard.emitEvent('CONTEXT_MENU_ACTION', { shellId: comp.id, actionId });
      }
    }
    if (comp.consciousness && typeof comp.consciousness.feed === 'function') {
      comp.consciousness.feed({
        type: 'CONTEXT_MENU_ACTION',
        origin: 'EXTERNAL',
        modality: 'ui',
        summary: `User triggered context action: ${actionId}`,
        metadata: { actionId },
        salience: 0.72,
        valenceDelta: 0.14,
        arousalDelta: 0.1,
        drivesDelta: { socialDrive: -0.15, playfulness: 0.12 }
      });
    }

    if (actionId.startsWith('story_')) return this.overlayApp.companionManager.handleCompanionAction(comp, actionId);
    if (actionId.startsWith('pack_form_')) {
      const form = _MenuForms?.namedPackForm(shell);
      const target = actionId.slice('pack_form_'.length);
      if (!form || !Object.hasOwn(form.labels, target)) return false;
      _MenuForms.packForm(shell, target);
      if (shell.capabilities?.motion?.transformations) {
        const action = target === 'adolescent' ? 'resting' : 'theme_transform';
        this.overlayApp.companionManager.handleCompanionAction(comp, action, { soloOnly: true });
      }
      physics?._emitTick?.();
      return true;
    }
    switch (actionId) {
      case 'ride_stand':
      case 'ride_sit':
      case 'ride_pause':
      case 'ride_land':
        if (!this.getRideButton(comp)) return false;
        if (comp._typing) this.overlayApp.companionManager.typing.stop(comp);
        this._loadRideScale(comp);
        return physics?.rideCommand?.(actionId) || false;
      case 'descend':
        this.overlayApp.companionManager.handleCompanionAction(comp, 'descend', {soloOnly:true});
        return true;
      case 'typing':
        return this.overlayApp.companionManager.handleCompanionAction(comp, 'typing');
      case 'ledge_left':
      case 'ledge_hold':
      case 'ledge_right':
        if (this.overlayApp.permissionGate?.privacyShieldPaused || !this.overlayApp.windowSensingEnabled) return false;
        return physics?.moveAlongEdge(actionId === 'ledge_left' ? -1 : actionId === 'ledge_right' ? 1 : 0);
      case 'window_hang':
      case 'window_sit':
      case 'window_climb':
      case 'window_perch':
        this.overlayApp.visitWindow(comp, actionId);
        return true;
      case 'window_release':
        physics?.stopSurfaceVisit();
        return true;
      case 'dnd':
      case 'do_not_disturb':
        if (this.overlayApp && typeof this.overlayApp.setDoNotDisturb === 'function') {
          this.overlayApp.setDoNotDisturb(!this.overlayApp.doNotDisturb);
        }
        return true;

      case 'hover_modal':
        if (this.overlayApp && typeof this.overlayApp.setHoverModalEnabled === 'function') {
          this.overlayApp.setHoverModalEnabled(!this.overlayApp.hoverModalEnabled);
        }
        return true;

      case 'size_75':
      case 'size_100':
      case 'size_145': {
        const targetScale = actionId === 'size_75' ? 0.375 : (actionId === 'size_145' ? 0.725 : 0.50);
        if (this.overlayApp && typeof this.overlayApp.applyScalePreset === 'function') {
          this.overlayApp.applyScalePreset(targetScale, comp);
        } else if (this.overlayApp && typeof this.overlayApp.setScale === 'function') {
          this.overlayApp.setScale(targetScale);
        }
        return true;
      }

      case 'theme':
        if (this.overlayApp && typeof this.overlayApp.cycleOverlayTheme === 'function') {
          this.overlayApp.cycleOverlayTheme();
        }
        return true;

      case 'duo_pizza':
      case 'duo_knight_oath':
      case 'duo_sortie':
      case 'couple_bump':
      case 'couple_flirt':
      case 'couple_scarf':
      case 'couple_ask_ball':
      case 'couple_dance':
      case 'couple_sit_together':
      case 'couple_cuddle':
      case 'couple_kiss': {
        const manager = this.overlayApp?.companionManager;
        const partner = this.pairPartner || manager?.pairPartners?.(comp)?.[0];
        return Boolean(partner && manager.playPair(comp, partner, actionId));
      }
      case 'group_stack':
      case 'group_race':
      case 'group_leapfrog':
        if (this.overlayApp && this.overlayApp.companionManager && typeof this.overlayApp.companionManager.triggerGroupBehavior === 'function') {
          this.overlayApp.companionManager.triggerGroupBehavior(actionId, comp);
        }
        return true;

      case 'gear_5_transform':
      case 'eva_entry_plug_boarding':
      case 'zero_g_hover_wand':
      case 'thorn_princess_stiletto_dance':
      case 'azarath_soul_levitate':
      case 'shunko_raijin_aura':
      case 'strelizia_stampede_awakening':
      case 'lunar_moon_gaze':
      case 'guren_cockpit_boarding':
      case 'cheese_kun_cuddle':
      case 'geass_absolute_command':
      case 'duo_kallen_zero_knight_oath':
      case 'duo_kallen_zero_tactical_sortie':
      case 'duo_cc_zero_geass_contract':
      case 'duo_cc_zero_pizza_banter':
      case 'duo_kallen_cc_pizza_tussle':
      case 'duo_kallen_cc_crimson_witch_sortie':
      case 'trio_black_knights_command':
      case 'trio_ashford_pizza_party':
      case 'trio_geass_miracle_finale':
      case 'orbi_snow_day_play':
      case 'orbi_binary_orbit':
      case 'orbi_confetti_cheer':
      case 'orbi_raincloud_comfort':
      case 'orbi_sync_dash':
      case 'orbi_cozy_nap':
      case 'snow_day_custom':
      case 'hello':
      case 'cry':
        if (this.overlayApp && this.overlayApp.companionManager && typeof this.overlayApp.companionManager.handleCompanionAction === 'function') {
          this.overlayApp.companionManager.handleCompanionAction(comp, actionId);
        } else if (physics) {
          physics.triggerAction(actionId);
        }
        return true;

      case 'meat_feast':
      case 'special':
      case 'signature':
        if (this.overlayApp && typeof this.overlayApp.triggerSignatureReaction === 'function') {
          this.overlayApp.triggerSignatureReaction(comp);
        } else if (shell.assetDir === 'luffy_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'gear_5_transform');
        } else if (shell.assetDir === 'luffy_gear5_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'bajrang_dawn_punch');
        } else if (shell.assetDir === 'rei_ayanami_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'eva_entry_plug_boarding');
        } else if (shell.assetDir === 'antigravity_witch_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'zero_g_hover_wand');
        } else if (shell.assetDir === 'yor_forger_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'thorn_princess_stiletto_dance');
        } else if (shell.assetDir === 'raven_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'azarath_soul_levitate');
        } else if (shell.assetDir === 'yoruichi_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'shunko_raijin_aura');
        } else if (shell.assetDir === 'zero_two_plugsuit_12fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'strelizia_stampede_awakening');
        } else if ((shell.assetDir === 'lucy_24fps' || shell.assetDir === 'lucy_lounge_12fps') && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'lunar_moon_gaze');
        } else if (shell.assetDir === 'kallen_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'guren_cockpit_boarding');
        } else if (shell.assetDir === 'cc_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'cheese_kun_cuddle');
        } else if (shell.assetDir === 'zero_lelouch_24fps' && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.handleCompanionAction(comp, 'geass_absolute_command');
        } else if (physics) {
          physics.triggerAction('meat_feast');
        }
        return true;

      case 'cheer':
        if (physics) physics.triggerAction('cheer');
        return true;

      case 'walk':
      case 'climb':
      case 'jump':
        if (this.overlayApp && typeof this.overlayApp.wakeCompanionSilently === 'function' && physics && physics.isSnoozed) {
          this.overlayApp.wakeCompanionSilently(comp);
        }
        if (physics) {
          physics.isPinned = false;
          physics.isSnoozed = false;
          physics.triggerAction(actionId);
        }
        if (this.overlayApp && this.overlayApp.actionDock && physics) {
          this.overlayApp.actionDock.isPinned = false;
          this.overlayApp.actionDock.isSnoozed = false;
          if (this.overlayApp.actionDock.isVisible) this.overlayApp.actionDock.render();
        }
        return true;

      case 'sleep':
      case 'snooze':
        if (comp._gear5TransformTimer) {
          clearTimeout(comp._gear5TransformTimer);
          comp._gear5TransformTimer = null;
        }
        if (this.overlayApp && typeof this.overlayApp.toggleCompanionSnooze === 'function') {
          this.overlayApp.toggleCompanionSnooze(comp);
        } else {
          if (physics) physics.triggerAction('sleep');
          if (this.overlayApp && this.overlayApp.actionDock && physics) {
            this.overlayApp.actionDock.isSnoozed = Boolean(physics.isSnoozed);
            if (this.overlayApp.actionDock.isVisible) this.overlayApp.actionDock.render();
          }
        }
        return true;

      case 'pin':
        if (this.overlayApp && typeof this.overlayApp.toggleCompanionPin === 'function') {
          this.overlayApp.toggleCompanionPin(comp);
        } else {
          if (physics) physics.triggerAction('pin');
          if (this.overlayApp && this.overlayApp.actionDock && physics) {
            this.overlayApp.actionDock.isPinned = Boolean(physics.isPinned);
            if (this.overlayApp.actionDock.isVisible) this.overlayApp.actionDock.render();
          }
        }
        return true;

      case 'center':
        if (physics) physics.triggerAction('center');
        return true;

      case 'talk':
        if (this.overlayApp) {
          if (typeof this.overlayApp.openTalkComposer === 'function') {
            this.overlayApp.openTalkComposer();
          } else {
            if (!this.overlayApp.isTalkBarVisible) {
              this.overlayApp.toggleTalkBar();
            }
            if (this.overlayApp.talkBar && typeof this.overlayApp.talkBar.expand === 'function') {
              this.overlayApp.talkBar.expand();
            }
            if (this.overlayApp.talkBar && typeof this.overlayApp.talkBar.focusInput === 'function') {
              this.overlayApp.talkBar.focusInput();
            } else if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
              const inp = document.getElementById('talkInput');
              if (inp && typeof inp.focus === 'function') inp.focus();
            }
          }
        }
        return true;

      case 'vision':
        if (this.overlayApp && typeof this.overlayApp.triggerVisionScan === 'function') {
          this.overlayApp.triggerVisionScan();
        }
        return true;

      case 'dismiss':
      case 'recall': {
        const recallId = comp.id || (comp.shell && comp.shell.id);
        if (recallId && this.overlayApp && this.overlayApp.companionManager) {
          this.overlayApp.companionManager.recallCompanion(recallId);
        }
        if (recallId && typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.recallShell === 'function') {
          window.ghostShellApi.recallShell(recallId);
        }
        return true;
      }

      case 'settings':
        if (this.overlayApp) {
          this.overlayApp.notifyDashboard({ type: 'open-tab', tab: 'tab-settings' });
        }
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.focusDashboard === 'function') {
          window.ghostShellApi.focusDashboard();
        }
        return true;

      case 'shell_lighting':
      case 'toggle_shell_lighting': {
        const targetId = comp.id || (shell && shell.id);
        if (this.overlayApp && typeof this.overlayApp.toggleShellLighting === 'function') {
          this.overlayApp.toggleShellLighting(targetId);
        } else if (typeof comp.setLightingEnabled === 'function') {
          comp.setLightingEnabled(!comp.lightingEnabled);
        }
        return true;
      }

      case 'lighting':
        if (this.overlayApp && typeof this.overlayApp.toggleLighting === 'function') {
          this.overlayApp.toggleLighting();
        }
        return true;

      case 'drop_coin':
      case 'drop_meat':
      case 'drop_food':
      case 'drop_cake': {
        const itemType = (actionId === 'drop_meat') ? 'meat' : ((actionId === 'drop_food' || actionId === 'drop_cake') ? 'cake' : 'coin');
        const spawnX = physics ? physics.x + (physics.width || 0) / 2 : null;
        if (this.overlayApp && typeof this.overlayApp.spawnItem === 'function') {
          this.overlayApp.spawnItem(itemType, spawnX);
        } else if (this.overlayApp && this.overlayApp.itemSpawner && typeof this.overlayApp.itemSpawner.spawnItem === 'function') {
          this.overlayApp.itemSpawner.spawnItem(itemType, spawnX);
        }
        return true;
      }

      default:
        if (physics) physics.triggerAction(actionId);
        return true;
    }
  }

  show(clientX, clientY, companion, page = 'actions') {
    this._ensureContainer();
    if (!this.container || !companion) return;

    if (this.overlayApp && this.overlayApp.companionManager && typeof this.overlayApp.companionManager.hideAllHoverCards === 'function') {
      this.overlayApp.companionManager.hideAllHoverCards();
    }
    if (companion && typeof companion.hideHoverCard === 'function') {
      companion.hideHoverCard();
    }
    if (this.overlayApp) {
      if (typeof this.overlayApp.closeAllChromeToIdle === 'function') {
        this.overlayApp.closeAllChromeToIdle({ preserveContextMenu: true });
      } else if (typeof this.overlayApp.hideActionDock === 'function') {
        this.overlayApp.hideActionDock();
      }
      if (typeof this.overlayApp.setPassThrough === 'function') {
        this.overlayApp.setPassThrough(false, true);
      } else if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.setIgnoreMouseEvents === 'function') {
        window.ghostShellApi.setIgnoreMouseEvents(false);
      }
    } else if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.setIgnoreMouseEvents === 'function') {
      window.ghostShellApi.setIgnoreMouseEvents(false);
    }

    const previous = this.currentCompanion;
    this.currentCompanion = companion;
    if (previous && previous !== companion) previous.syncAttentiveHold?.();
    this.isOpen = true;
    this.page = null;
    this.origin = { x: clientX, y: clientY };
    this.homeTop = null;
    this.homeScroll = 0;
    this.container.tabIndex = -1;
    this.container.style.display = 'flex';
    this.container.classList?.add('visible');
    companion.syncAttentiveHold?.();
    this._navigate(page);
  }

  _percent(companion) {
    return Math.round((companion?.scale ?? this.overlayApp?.currentScale ?? 0.5) * 200);
  }

  _readActions() {
    const companion = this.currentCompanion;
    this.peers = this.overlayApp?.companionManager?.pairPartners?.(companion) || [];
    if (!this.peers.includes(this.pairPartner)) this.pairPartner = this.peers[0] || null;
    this.actions = this.getActionList(companion, {
      includeLighting: true, includeWindowActions: true, includeItemDrops: true,
      includeCharacterSpecials: true, includeGroupPlay: true, peers: this.peers
    });
    this.form = _MenuForms?.namedPackForm(companion.shell);
    this.byId = new Map(this.actions.map(action => [action.id, action]));
    this.quickMove = this.byId.get('window_release') || this.byId.get('window_sit') || this.byId.get('walk');
    this.specials = this.actions.filter(a => a.category === 'SIGNATURE & EMOTES'
      && !['meat_feast', 'cheer'].includes(a.id) && !a.id.startsWith('pack_form_'));
    this.scenes = this.actions.filter(a => a.id.startsWith('story_'));
    this.pairs = this.actions.filter(a => ['DUO', 'COUPLE'].includes(a.category));
    this.group = this.actions.filter(a => a.id.startsWith('group_'));
    this.hasPartners = !!(this.group.length || this.pairs.length || this.scenes.length);
  }

  _identity() {
    const companion = this.currentCompanion;
    const shell = companion.shell || {};
    const base = typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : _MenuForms?.getShellAssetBasePath;
    const form = this.form;
    const fallback = '../../../assets/characters/ghostshell/preview.png';
    const avatar = form && base ? base(shell) + '/' + _MenuForms.packArtwork(shell, 'idle.gif')
      : shell.avatar || (shell.assetDir ? (base?.(shell) || '../../../assets/characters/' + shell.assetDir) + '/idle.gif' : fallback);
    const name = form ? form.title.split(' · ')[0] : shell.name || shell.shortName || 'Companion';
    const { isPinned, isSnoozed, surfaceRoute } = companion.physics || {};
    const status = isSnoozed ? 'Snoozing' : isPinned ? 'Pinned' : companion._typing ? 'Typing'
      : surfaceRoute?.goal?.hang ? 'Hanging' : surfaceRoute ? 'On a ledge' : 'On desktop';
    const detail = form
      ? `<button type="button" data-page="forms" aria-label="Change form, ${_menuText(form.labels[form.selected])}"
          title="Change form · Next form (G)"><span>${_menuText(form.labels[form.selected])}</span>${_menuStrokeIcon('chevronRight', 10)}</button>`
      : `<span class="context-status">${status}</span>`;
    return `<div class="shimeji-context-header">
      <img src="${_menuText(avatar)}" data-fallback-src="${fallback}" alt="" class="shimeji-context-avatar">
      <div class="shimeji-context-titles">
        <div class="shimeji-context-name" title="${_menuText(name)}">${_menuText(name)}</div>${detail}
      </div>
      ${_menuButton(this.byId.get('pin'), 'context-icon')}
      ${_menuButton(this.byId.get('sleep'), 'context-icon')}
    </div>`;
  }

  _home() {
    const typing = this.byId.get('typing');
    const treats = this.actions.filter(a => a.itemType).map(a => _menuButton(a, 'context-icon')).join('');
    return `${_menuButton(this.byId.get('talk'))}
      ${_menuButton(this.quickMove)}
      ${_menuButton(this.byId.get('meat_feast'))}
      ${_menuButton(this.byId.get('cheer'))}
      ${!this.specials.length || typing.active ? _menuButton(typing) : ''}
      ${this.specials.length ? _menuLink('animations', 'film') : ''}
      ${_menuButton(this.byId.get('vision'))}
      <div class="shimeji-context-divider"></div>
      ${_menuLink('movement', 'move')}
      ${this.actions.some(a => a.rideControl) ? _menuLink('ride', 'trayCarpet', this.currentCompanion.physics.rideProfile.label) : ''}
      ${this.hasPartners ? _menuLink('together', 'users') : ''}
      ${_menuLink('display', 'sun')}
      <div class="context-drops" role="group" aria-label="Drop an item">Drop an item ${treats}</div>`;
  }

  _ride() {
    const companion = this.currentCompanion;
    const actions = this.actions.filter(a => a.rideControl);
    if (!actions.length) return '';
    this._loadRideScale(companion);
    const pct = Math.round(companion.physics.rideScale * 100);
    const label = _menuText(companion.physics.rideProfile.sizeLabel);
    return `<label class="context-scale ride-scale">
      <span>${label}</span><output>${pct}%</output>
      <input aria-label="${label}" type="range" min="50" max="150" step="5"
             value="${pct}" aria-valuetext="${pct}%">
    </label>` + _menuGroup(companion.physics.rideProfile.label, actions);
  }

  _movement() {
    const moves = this.actions.filter(a => a !== this.quickMove &&
      (a.category === 'MOTION & KINEMATICS' || a.id === 'descend'));
    const onWindow = a => /^(window|ledge)_/.test(a.id);
    return _menuGroup('Desktop', moves.filter(a => !onWindow(a))) +
      _menuGroup('Window edges', moves.filter(onWindow));
  }

  _sizeControls() {
    const pct = this._percent(this.currentCompanion);
    const presets = this.actions.filter(a => a.id.startsWith('size_'));
    return `<div class="context-shell-size">
      <label class="context-scale">
        <span>Size</span>
        <input aria-label="Custom shell size" type="range" min="2" max="500" step="1"
          value="${pct}" aria-valuetext="${pct}%">
        <output>${pct}%</output>
      </label>
      <div class="context-presets">${presets.map(a => _menuButton(a, 'context-preset')).join('')}</div>
    </div>`;
  }

  _display() {
    return `${_menuButton(this.byId.get('shell_lighting'), 'context-switch', 'Living Light')}
      <div class="shimeji-context-category-header">All companions</div>
      ${_menuButton(this.byId.get('hover_modal'), 'context-switch')}
      ${_menuButton(this.byId.get('dnd'), 'context-switch')}`;
  }

  _together() {
    const options = this.peers.map((peer, i) =>
      `<option value="${i}" ${peer === this.pairPartner ? 'selected' : ''}>${_menuText(peer.shell.shortName || peer.shell.name || peer.id)}</option>`);
    const partner = this.pairs.length && options.length
      ? `<label class="duo-partner">Play with <select aria-label="Play with">${options.join('')}</select></label>` : '';
    const scenes = new Map();
    for (const scene of this.scenes) {
      const title = scene.category === 'TOGETHER' ? 'Scenes' : scene.category === 'ALL THREE' ? 'All three'
        : scene.category.replace(/^WITH /, 'With ');
      if (!scenes.has(title)) scenes.set(title, []);
      scenes.get(title).push(scene);
    }
    return [...scenes].map(([title, actions]) => _menuGroup(title, actions)).join('') +
      partner + this.pairs.map(a => _menuButton(a)).join('') + _menuGroup('Group play', this.group);
  }

  _forms() {
    const form = this.form;
    return Object.entries(form.labels).map(([id, label]) => _menuButton({
      id: 'pack_form_' + id, label, active: form.selected === id,
      icon: _menuStrokeIcon('sparkles', 16), shortcut: form.next === id ? 'G' : null
    })).join('');
  }

  _body(page) {
    switch (page) {
      case 'ride': return this._ride();
      case 'movement': return this._movement();
      case 'display': return this._display();
      case 'together': return this._together();
      case 'forms': return this._forms();
      case 'animations': return [...this.specials, this.byId.get('typing')].map(a => _menuButton(a)).join('');
      default: return this._home();
    }
  }


  _navigate(page, restore) {
    const { container, currentCompanion: companion } = this;
    const previous = this.page;
    const oldScroll = container.querySelector?.('.shimeji-context-items')?.scrollTop || 0;
    if (previous === 'actions') this.homeScroll = oldScroll;
    this._readActions();
    if (this.byId.has('story_stop') && !previous) page = 'together';
    if ((page === 'together' && !this.hasPartners) || (page === 'forms' && !this.form)) {
      page = 'actions';
    }
    const home = page === 'actions';
    this.page = page;
    container.innerHTML = `
      ${home ? this._identity() : `<button type="button" class="context-back" data-page="actions"
        aria-label="Back to actions" title="Back (Esc)">${_menuStrokeIcon('chevronLeft', 14)}
        <strong>${_menuText(_menuPageTitles[page])}</strong>
        <span>${_menuText(companion.shell?.shortName || companion.shell?.name || '')}</span></button>`}
      ${home ? this._sizeControls() : ''}
      <div class="shimeji-context-items">${this._body(page)}</div>
      <div class="context-feedback" role="status"></div>
      <div class="context-footer">
        ${_menuButton(this.byId.get('settings'))}
        ${_menuButton(this.byId.get('dismiss'))}
      </div>`;
    this._position();
    const items = container.querySelector?.('.shimeji-context-items');
    if (items) items.scrollTop = restore ? oldScroll : home ? this.homeScroll : 0;
    const target = restore || (home && previous ? `[data-page="${previous}"]` : null);
    const focus = target ? container.querySelector?.(target) : null;
    if (focus?.focus) focus.focus({ preventScroll: !!restore });
    else container.focus?.({ preventScroll: true });
    if (page === 'forms') {
      items?.querySelector?.('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    }

    if (home) this._bindScale(companion);
    if (page === 'ride') this._bindRideScale(companion);
    const select = container.querySelector?.('.duo-partner select');
    select?.addEventListener?.('change', () => {
      this.pairPartner = this.peers[Number(select.value)];
      this._navigate('together', '.duo-partner select');
    });
  }

  _position() {
    const { x, y } = this.origin;
    const viewport = this.overlayApp?.getMonitorViewportBounds?.(x, y, 1, 1);
    const { minX = 0, minY = 0, width = globalThis.innerWidth || 1920, height = globalThis.innerHeight || 1080 } = viewport || {};
    const el = this.container;
    el.classList?.toggle?.('compact-menu', height < 600);
    el.style.maxHeight = Math.max(0, height - 24) + 'px';
    el.style.maxWidth = Math.max(0, width - 24) + 'px';
    // Anchor shorter panels to the top of the menu on the originating display.
    const clamped = OverlayContextMenu.clampPosition(x - minX, (this.homeTop ?? y) - minY,
      el.offsetWidth || 256, el.offsetHeight || 440, width, height);
    el.style.left = `${minX + clamped.x}px`;
    el.style.top = `${minY + clamped.y}px`;
    if (this.page === 'actions') this.homeTop = minY + clamped.y;
  }

  _bindRideScale(companion) {
    const rideSlider = this.container.querySelector?.('.ride-scale input');
    if (rideSlider?.addEventListener) {
      rideSlider.addEventListener('input', () => {
        const pct = Number(rideSlider.value);
        rideSlider.setAttribute('aria-valuetext', pct + '%');
        rideSlider.closest('label').querySelector('output').textContent = pct + '%';
        companion.physics.setRideScale(pct / 100);
      });
      rideSlider.addEventListener('change', () => this.saveRideScale(companion));
    }
  }

  _bindScale(companion) {
    const slider = this.container.querySelector?.('.context-scale input');
    slider?.addEventListener?.('input', () => {
      const pct = Number(slider.value);
      slider.setAttribute('aria-valuetext', pct + '%');
      slider.closest('label').querySelector('output').textContent = pct + '%';
      this.overlayApp.applyShellSizes({ [companion.id]: pct / 200 });
      for (const preset of this.container.querySelectorAll('[data-action^="size_"]')) {
        preset.setAttribute('aria-pressed', String(preset.dataset.action === 'size_' + pct));
      }
    });
    slider?.addEventListener?.('change', () => {
      this.overlayApp.applyScalePreset(Number(slider.value) / 200, companion);
    });
  }

  _activate(id) {
    const companion = this.currentCompanion;
    if (id.startsWith('size_') || (this.page === 'display' && ['shell_lighting', 'hover_modal', 'dnd'].includes(id))) {
      this.dispatchAction(id, companion);
      if (this.isOpen) this._navigate(this.page, `[data-action="${id}"]`);
      return;
    }
    const checked = id.startsWith('story_') || id === 'typing';
    if (checked && !this.dispatchAction(id, companion)) {
      const status = this.container?.querySelector?.('.context-feedback');
      if (status) {
        status.textContent = id === 'typing' ? 'Wait until this companion is free to type.'
          : this.overlayApp?.companionManager?.stories?.reason || 'Wait for free, unpinned partners';
        this._position();
      }
      return;
    }
    this.hide();
    if (!checked) this.dispatchAction(id, companion);
  }


  hide() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.container) {
      this.container.style.display = 'none';
      if (this.container.classList) this.container.classList.remove('visible');
    }
    this.currentCompanion?.syncAttentiveHold?.();
    this.currentCompanion = null;
    this.peers = [];
    if (this.overlayApp && typeof this.overlayApp.restorePassThroughAfterMenuClose === 'function') {
      this.overlayApp.restorePassThroughAfterMenuClose();
    } else if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.setIgnoreMouseEvents === 'function') {
      window.ghostShellApi.setIgnoreMouseEvents(true, { forward: true });
    }
  }
}

if (typeof window !== 'undefined') {
  window.OverlayContextMenu = OverlayContextMenu;
}

if (typeof module !== 'undefined') {
  module.exports = { OverlayContextMenu };
}
