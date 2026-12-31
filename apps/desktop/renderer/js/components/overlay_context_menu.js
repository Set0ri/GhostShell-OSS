/**
 * Elevated Matte-Velvet Liquid-Glass Floating Shimeji Context Menu
 * Canonical Shell UI Rig port (1:1 parity with GhostNShell 2.0 context_menu.js & Android Mascot Quick Action Drawer).
 *
 * Strictly enforces:
 *  - Zero Borders Policy (border: none !important)
 *  - ~80% Matte-Velvet Liquid Glass (blur(48px) saturate(128%))
 *  - Zero Raw Unicode Emojis (100% bespoke filled/stroke vector icons via hud_icons.js)
 *  - 3 Canonical Shell Size Presets: 75% (0.375 / 45px), 100% (0.50 / 60px default), 145% (0.725 / 87px)
 *  - Persisted On-Hover Shell Modal toggle (M)
 *  - Silent Snooze / Wake delegation (Z) — zero "Snooze mode active..." speech bubble!
 *  - Safe Delete-only dismiss shortcut (Del triggers ONLY on Delete key, never Backspace).
 */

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

function _menuStrokeIcon(name, size = 14) {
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
        if (e.key === 'Escape') {
          this.hide();
          return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.target?.matches?.('input, textarea, select')) return;
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          const rows = Array.from(this.container.querySelectorAll('.shimeji-context-item'));
          if (!rows.length) return;
          e.preventDefault();
          const i = rows.indexOf(document.activeElement);
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1
            : e.key === 'ArrowDown' ? (i + 1) % rows.length : (i <= 0 ? rows.length : i) - 1;
          rows[next].focus();
          return;
        }
        if (['Enter', ' '].includes(e.key) && e.target?.matches?.('.shimeji-context-item')) {
          e.preventDefault();
          e.target.click();
          return;
        }
        const pressed = String(e.key || '').toUpperCase();
        const actions = this.getActionList(this.currentCompanion, {
          includeLighting: true,
          includeItemDrops: true,
          includeCharacterSpecials: true
        });
        // Safe Delete-only match: NEVER trigger Del on Backspace!
        const match = actions.find((a) => a.shortcut && Boolean(a.shiftKey) === Boolean(e.shiftKey) && (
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
  _rideKey(companion, setting) {
    return 'ghostshell.ride' + setting + '.' + (companion.shell.assetDir || companion.id);
  }

  saveRideScale(companion) {
    try {
      globalThis.window?.localStorage?.setItem(this._rideKey(companion, 'Scale'), String(companion.physics.rideScale));
    } catch { /* Keep the current size in memory if persistence is unavailable. */ }
  }

  _loadRideSettings(companion) {
    const p = companion.physics;
    if (p.airRide) return;
    try {
      const scale = Number(globalThis.window?.localStorage?.getItem(this._rideKey(companion, 'Scale')));
      if (scale >= .5 && scale <= 1.5) p.setRideScale(scale);
      const design = globalThis.window?.localStorage?.getItem(this._rideKey(companion, 'Design'));
      if (design && Object.hasOwn(p.rideProfile?.designs || {}, design)) companion.rideDesign = design;
    } catch { /* Storage can be unavailable in a temporary session. */ }
  }

  /**
   * Returns canonical Shell UI Rig action list with 100% vector SVG icons (zero raw Unicode emojis).
   */
  getActionList(companion, options = {}) {
    const shell = (companion && companion.shell) ? companion.shell : { name: 'Companion', shortName: 'Companion' };
    const specialName = shell.special_action_name || (shell.assetDir === 'luffy' ? 'Signature Reaction' : 'Signature Power');
    const isSnoozed = companion && companion.physics ? Boolean(companion.physics.isSnoozed) : false;
    const isPinned = companion && companion.physics ? Boolean(companion.physics.isPinned) : false;
    const hoverModalOn = (this.overlayApp && this.overlayApp.hoverModalEnabled !== undefined)
      ? Boolean(this.overlayApp.hoverModalEnabled)
      : true;
    const dndOn = Boolean(this.overlayApp && this.overlayApp.doNotDisturb);
    const currentScale = companion?.scale ?? this.overlayApp?.currentScale ?? 0.50;

    const baseActions = [
      {
        id: 'meat_feast',
        label: `${specialName}`,
        icon: _menuTrayIcon('signature', 14),
        sub: 'Trigger signature move',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'F'
      },
      {
        id: 'cheer',
        label: 'Cheer & High Energy',
        icon: _menuStrokeIcon('zap', 14),
        sub: 'Boost workspace morale',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'C'
      },
      {
        id: 'talk',
        label: 'Whisper / Talk',
        icon: _menuTrayIcon('trayTalk', 14),
        sub: 'Open floating talk composer',
        category: 'INTELLIGENCE & TOOLS',
        shortcut: 'T'
      },
      {
        id: 'vision',
        label: _MenuLabels.vision,
        icon: _menuTrayIcon('trayVision', 14),
        sub: 'Find a window or panel edge to sit on',
        category: 'INTELLIGENCE & TOOLS',
        shortcut: 'V'
      },
      {
        id: 'dnd',
        label: `Do Not Disturb: ${dndOn ? 'ON' : 'OFF'}`,
        icon: _menuStrokeIcon(dndOn ? 'bellOff' : 'bell', 14),
        sub: dndOn ? 'Notification bubble & messages muted' : 'Turn off notification bubble & messages',
        category: 'SHELL DISPLAY & SIZE',
        shortcut: 'D',
        active: dndOn
      },
      {
        id: 'hover_modal',
        label: `On-Hover Shell Modal: ${hoverModalOn ? 'ON' : 'OFF'}`,
        icon: _menuStrokeIcon(hoverModalOn ? 'check' : 'eye', 14),
        sub: hoverModalOn ? 'Show minimal name pill on dwell' : 'Hover pill suppressed (L1a active)',
        category: 'SHELL DISPLAY & SIZE',
        shortcut: 'M',
        active: hoverModalOn
      },
      {
        id: 'size_75',
        label: 'Shell Size · 75% (45px)',
        icon: _menuTrayIcon('size', 14),
        sub: 'Compact desktop footprint',
        category: 'SHELL DISPLAY & SIZE',
        active: Math.abs(currentScale - 0.375) < 0.03
      },
      {
        id: 'size_100',
        label: 'Shell Size · 100% (60px)',
        icon: _menuTrayIcon('size', 14),
        sub: 'Canonical default sprite size',
        category: 'SHELL DISPLAY & SIZE',
        active: Math.abs(currentScale - 0.50) <= 0.03
      },
      {
        id: 'size_145',
        label: 'Shell Size · 145% (87px)',
        icon: _menuTrayIcon('size', 14),
        sub: 'Large showcase presence',
        category: 'SHELL DISPLAY & SIZE',
        active: Math.abs(currentScale - 0.725) < 0.04
      },
      {
        id: 'walk',
        label: 'Patrol Floor',
        icon: _menuStrokeIcon('activity', 14),
        sub: 'Roam desktop bottom taskbar',
        category: 'MOTION & KINEMATICS',
        shortcut: 'W'
      },
      {
        id: 'climb',
        label: 'Climb Nearest Wall',
        icon: _menuStrokeIcon('arrowUp', 14),
        sub: 'Scale vertical screen edge',
        category: 'MOTION & KINEMATICS',
        shortcut: 'K'
      },
      {
        id: 'jump',
        label: 'Kinematic Leap',
        icon: _menuStrokeIcon('wind', 14),
        sub: 'Arcing parabolic hop',
        category: 'MOTION & KINEMATICS',
        shortcut: 'J'
      },
      {
        id: 'center',
        label: 'Recenter on Screen',
        icon: _menuTrayIcon('center', 14),
        sub: 'Snap to viewport center',
        category: 'MOTION & KINEMATICS',
        shortcut: 'R'
      },
      {
        id: 'sleep',
        label: isSnoozed ? 'Wake Companion' : 'Snooze / Deep Sleep',
        icon: _menuTrayIcon('snooze', 14),
        sub: isSnoozed ? 'Resume silent patrol' : 'Quiet rest with Zzz wave',
        category: 'STATE & REST',
        shortcut: 'Z',
        active: isSnoozed
      },
      {
        id: 'pin',
        label: isPinned ? 'Unpin Spot' : 'Pin Spot',
        icon: _menuTrayIcon('pin', 14),
        sub: isPinned ? 'Resume physics roaming' : 'Anchor coordinates in place',
        category: 'STATE & REST',
        shortcut: 'P',
        active: isPinned
      },
      {
        id: 'settings',
        label: 'Open Dashboard / Settings',
        icon: _menuTrayIcon('trayControls', 14),
        sub: 'Configure GhostShell studio',
        category: 'SYSTEM',
        shortcut: 'S'
      },
      {
        id: 'dismiss',
        label: 'Dismiss / Recall Companion',
        icon: _menuTrayIcon('recall', 14),
        danger: true,
        sub: 'Recall shell from desktop',
        category: 'SYSTEM',
        shortcut: 'Del'
      }
    ];

    if (options?.includeWindowActions && this.overlayApp?.windowSensingEnabled !== false) {
      const category = 'MOTION & KINEMATICS';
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
      actions.push({ id: 'window_perch', label: _MenuLabels.window_perch, icon: _menuStrokeIcon('wind', 14),
        sub: 'Land on an edge or hang from a high one', category });
      if (companion?.physics?.surfaceRoute) {
        actions.push({ id: 'window_release', label: _MenuLabels.window_release, icon: _menuStrokeIcon('chevronDown', 14),
          sub: 'Return to the desktop floor', category });
      }
      baseActions.splice(baseActions.findIndex(a => a.id === 'climb') + 1, 0, ...actions);
    }

    if (options && options.includeLighting) {
      const shellId = companion ? (companion.id || (companion.shell && companion.shell.id)) : null;
      const shellLightingOn = (companion && companion.lightingEnabled !== undefined)
        ? Boolean(companion.lightingEnabled)
        : ((this.overlayApp && typeof this.overlayApp.isShellLightingEnabled === 'function')
          ? this.overlayApp.isShellLightingEnabled(shellId)
          : ((this.overlayApp && this.overlayApp.lightingEnabled !== undefined) ? Boolean(this.overlayApp.lightingEnabled) : true));
      const shellLightAction = {
        id: 'shell_lighting',
        label: shellLightingOn ? 'Living Light: ON' : 'Living Light: OFF',
        icon: _menuTrayIcon('light', 14),
        sub: shellLightingOn ? 'Disable aura, motes & floor pool' : 'Enable aura, motes & floor pool',
        category: 'STATE & REST',
        shortcut: 'L',
        active: shellLightingOn
      };
      const pinIdx = baseActions.findIndex((a) => a.id === 'pin');
      if (pinIdx !== -1) {
        baseActions.splice(pinIdx + 1, 0, shellLightAction);
      } else {
        baseActions.push(shellLightAction);
      }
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
    } else if (options && options.includeCharacterSpecials && (shell.assetDir === 'luffy_gear5_24fps' || shell.assetDir === 'luffy_24fps')) {
      const isGear5Form = shell.assetDir === 'luffy_gear5_24fps';
      baseActions.splice(1, 0, {
        id: 'gear_5_transform',
        label: isGear5Form ? 'Revert to Straw Hat Luffy' : 'Awaken Sun God Gear 5',
        icon: _menuTrayIcon('signature', 14),
        sub: isGear5Form ? '24fps Nika to Base Straw Hat form' : '24fps Drums of Liberation metamorphosis',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'G'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'rei_ayanami_24fps') {
      baseActions.splice(1, 0, {
        id: 'eva_entry_plug_boarding',
        label: 'Board Evangelion Unit-00',
        icon: _menuTrayIcon('signature', 14),
        sub: '24fps NERV Entry Plug & LCL synchro launch',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'E'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'antigravity_witch_24fps') {
      baseActions.splice(1, 0, {
        id: 'zero_g_hover_wand',
        label: 'Cast Zero-G Hover Wand',
        icon: _menuTrayIcon('signature', 14),
        sub: '24fps Android Witch levitating hex-wand flight',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'W'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'yor_forger_24fps') {
      baseActions.splice(1, 0, {
        id: 'thorn_princess_stiletto_dance',
        label: 'Thorn Princess Stiletto Dance',
        icon: _menuTrayIcon('signature', 14),
        sub: '24fps twin golden stilettos & crimson rose storm',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'Y'
      });
    } else if (options && options.includeCharacterSpecials && (shell.assetDir === 'lucy_24fps' || shell.assetDir === 'lucy_lounge_12fps')) {
      baseActions.splice(1, 0, {
        id: 'lunar_moon_gaze',
        label: shell.assetDir === 'lucy_lounge_12fps' ? 'Take Me to the Moon (12fps Lounge)' : 'Take Me to the Moon (24fps)',
        icon: _menuTrayIcon('snooze', 14),
        sub: shell.assetDir === 'lucy_lounge_12fps' ? '12fps Night City Lounge Full Moon showcase' : '24fps Edgerunner Full Moon showcase',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'L'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'raven_24fps') {
      baseActions.splice(1, 0, {
        id: 'azarath_soul_levitate',
        label: 'Azarath Soul Levitate',
        icon: _menuTrayIcon('signature', 14),
        sub: '24fps dark soul-self levitation',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'A'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'yoruichi_24fps') {
      baseActions.splice(1, 0, {
        id: 'shunko_raijin_aura',
        label: 'Shunko Raijin Thunder Aura',
        icon: _menuStrokeIcon('zap', 14),
        sub: '24fps Goddess of Flash golden-violet lightning',
        category: 'SIGNATURE & EMOTES',
        shortcut: 'Y'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'zero_two_plugsuit_12fps') {
      baseActions.splice(1, 0, {
        id: 'strelizia_stampede_awakening',
        label: 'Strelizia Magma Awakening',
        icon: _menuTrayIcon('signature', 14),
        sub: '12fps Crimson Pistil Franxx magma aura',
        category: 'SIGNATURE & EMOTES',
        shortcut: '0'
      });
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'kallen_24fps') {
      baseActions.splice(1, 0,
        {
          id: 'guren_cockpit_boarding',
          label: 'Board Guren SEITEN Cockpit',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps Black Knights Ace cockpit & Energy Wings',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'K'
        },
        {
          id: 'duo_kallen_zero_knight_oath',
          label: 'Duo: Kallen x Zero Knight Oath',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps pairwise Black Knights loyalty oath',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'D'
        },
        {
          id: 'trio_black_knights_command',
          label: 'Trio: Black Knights Command',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps Kallen, Zero & C.C. 3-hero formation',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'T'
        }
      );
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'cc_24fps') {
      baseActions.splice(1, 0,
        {
          id: 'cheese_kun_cuddle',
          label: 'Cheese-kun Cuddle & Pizza',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps Immortal Witch Cheese-kun plushie & Geass contract',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'C'
        },
        {
          id: 'duo_cc_zero_geass_contract',
          label: 'Duo: C.C. x Zero Geass Pact',
          icon: _menuTrayIcon('trayVision', 14),
          sub: '24fps pairwise crimson-gold Geass contract sigil',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'D'
        },
        {
          id: 'trio_ashford_pizza_party',
          label: 'Trio: Ashford Pizza Hangout',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps C.C., Lelouch & Kallen pizza hangout',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'T'
        }
      );
    } else if (options && options.includeCharacterSpecials && shell.assetDir === 'zero_lelouch_24fps') {
      baseActions.splice(1, 0,
        {
          id: 'geass_absolute_command',
          label: 'Geass: Absolute Command',
          icon: _menuTrayIcon('trayVision', 14),
          sub: '24fps Lelouch vi Britannia crimson Geass decree',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'Z'
        },
        {
          id: 'duo_cc_zero_geass_contract',
          label: 'Duo: Zero x C.C. Geass Pact',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps pairwise accomplice contract & Geass sigil',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'D'
        },
        {
          id: 'trio_geass_miracle_finale',
          label: 'Trio: Geass Miracle Finale',
          icon: _menuTrayIcon('signature', 14),
          sub: '24fps Zero, Kallen & C.C. airborne 3-hero spectacle',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'T'
        }
      );
    } else if (options && options.includeCharacterSpecials && (shell.assetDir === 'orbi_pink' || shell.assetDir === 'orbi_navy')) {
      baseActions.splice(1, 0,
        {
          id: 'orbi_snow_day_play',
          label: 'Orbi Twins: Snow Day Flurry',
          icon: _menuTrayIcon('signature', 14),
          sub: 'Synchronized twin snowfall emote',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'S'
        },
        {
          id: 'orbi_binary_orbit',
          label: 'Orbi Twins: Binary Orbit Dance',
          icon: _menuTrayIcon('trayMotion', 14),
          sub: 'Twin opposing zero-G orbital bounce',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'O'
        },
        {
          id: 'orbi_confetti_cheer',
          label: 'Orbi Twins: Confetti Cheer',
          icon: _menuTrayIcon('signature', 14),
          sub: 'Synchronized confetti victory cheer',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'C'
        },
        {
          id: 'orbi_raincloud_comfort',
          label: 'Orbi Twins: Raincloud Comfort',
          icon: _menuTrayIcon('trayChat', 14),
          sub: 'Wave and cheer up the raincloud twin',
          category: 'SIGNATURE & EMOTES',
          shortcut: 'R'
        }
      );
    }

    if (options && options.includeItemDrops) {
      baseActions.push(...this.getItemDropActions());
    }

    const deployedCount = (this.overlayApp && this.overlayApp.companionManager && this.overlayApp.companionManager.companions)
      ? this.overlayApp.companionManager.companions.size
      : 0;
    if (options && options.includeGroupPlay && (options.forceGroupPlay || deployedCount >= 2)) {
      baseActions.push(
        {
          id: 'group_stack',
          label: 'Stack Tower',
          icon: _menuTrayIcon('users', 14),
          sub: 'Climb onto each other shoulders',
          category: 'GROUP PLAY (SWARM)'
        },
        {
          id: 'group_race',
          label: 'Run Sprint Race',
          icon: _menuStrokeIcon('zap', 14),
          sub: 'Dash across the taskbar to win',
          category: 'GROUP PLAY (SWARM)'
        },
        {
          id: 'group_leapfrog',
          label: 'Play Leapfrog',
          icon: _menuStrokeIcon('wind', 14),
          sub: 'Take turns vaulting over each other',
          category: 'GROUP PLAY (SWARM)'
        }
      );
    }

    if (options?.includeGroupPlay) {
      const manager = this.overlayApp?.companionManager;
      const peers = manager?.pairPartners?.(companion) || [];
      const peer = peers.includes(this.pairPartner) ? this.pairPartner : peers[0];
      for (const item of manager?.pairOptions?.(companion, peer) || []) {
        baseActions.push({
          id: item.id, label: item.label, icon: _menuTrayIcon('users', 14),
          sub: item.joint ? 'Shared animation' : 'Synchronized poses',
          category: item.id.startsWith('couple_') ? 'COUPLE' : 'DUO'
        });
      }
    }
    // Specials are inserted before the standard actions. Do not shadow the
    // advertised shortcuts for Walk, Settings, Sleep, Living Light, etc.
    for (const action of baseActions) {
      const standard = standardShortcuts.get(action.shortcut);
      if (standard && standard !== action) action.shiftKey = true;
    }
    if (options.includeCharacterSpecials) {
      const performance = typeof packPerformance === 'function' && packPerformance(shell);
      for (const key of performance?.featured || []) {
        if (!shell.capabilities?.clips?.[key] || key === performance.signature || key.startsWith('typing')) continue;
        baseActions.push({ id: key, category: 'SIGNATURE & EMOTES', icon: _menuTrayIcon('signature', 14),
          label: packActionLabel(key, shell), sub: 'Play animation' });
      }
      if (companion?.shell?.capabilities?.clips?.descend) {
        baseActions.push({ id: 'descend', category: 'ACTIVITIES', icon: _menuStrokeIcon('wind', 14),
          label: companion.shell.assetDir === 'ruby_pastoral_hd' ? 'Poppy glide' : 'Descend',
          sub: 'Glide gently to the floor' });
      }
      baseActions.push({ id: 'typing', category: 'ACTIVITIES', icon: _menuStrokeIcon('keyboard', 14), sub: 'Click again to stop',
        label: companion?._typing ? 'Stop typing' : (companion?.shell?.capabilities?.clips?.typing_3 ? 'Giant keys' : 'Typing on keyboard'), active: !!companion?._typing });
      const scenes = this.overlayApp?.companionManager?.stories?.menu(companion) || [];
      for (const entry of scenes) baseActions.push({ category:'TOGETHER', icon:_menuStrokeIcon('heart',14), sub:'Shared scene', ...entry });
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
      {
        id: 'drop_meat',
        label: 'Drop Meat',
        icon: _menuCollectibleIcon('meat', 15),
        sub: 'Tempt companions with pirate meat',
        category: 'ITEMS & FORAGING',
        itemType: 'meat'
      },
      {
        id: 'drop_coin',
        label: 'Drop Gold Coin',
        icon: _menuCollectibleIcon('coin', 15),
        sub: 'Spawn gleaming gold coin on floor',
        category: 'ITEMS & FORAGING',
        itemType: 'coin'
      },
      {
        id: 'drop_food',
        label: 'Drop Shortcake',
        icon: _menuCollectibleIcon('cake', 15),
        sub: 'Spawn layered strawberry shortcake',
        category: 'ITEMS & FORAGING',
        itemType: 'food'
      }
    ];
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
        this._loadRideSettings(comp);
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
        const spawnX = (comp && comp.physics) ? comp.physics.x : null;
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

    this.currentCompanion = companion;
    const peers = this.overlayApp?.companionManager?.pairPartners?.(companion) || [];
    if (!peers.includes(this.pairPartner)) this.pairPartner = peers[0] || null;
    const shell = companion.shell || {};
    const actions = this.getActionList(companion, {
      includeLighting: true,
      includeWindowActions: true,
      includeItemDrops: true,
      includeCharacterSpecials: true,
      includeGroupPlay: true
    });

    const getBaseFn = (typeof getShellAssetBasePath === 'function')
      ? getShellAssetBasePath
      : ((typeof require !== 'undefined') ? (() => { try { return require('../data.js').getShellAssetBasePath; } catch (_) { return null; } })() : null);
    const form = _MenuForms?.namedPackForm(shell);
    const avatarSrc = form && getBaseFn ? getBaseFn(shell) + '/' + _MenuForms.packArtwork(shell, 'idle.gif') : shell.avatar || (shell.assetDir
      ? `${getBaseFn ? getBaseFn(shell) : `../../../assets/characters/${shell.assetDir}`}/idle.gif`
      : '../../../assets/characters/ghostshell/preview.png');

    const subtitle = (shell.name && shell.name.includes('Luffy'))
      ? 'Monkey D. Luffy · Captain'
      : `${shell.shortName || shell.name || 'Companion'} · ${shell.category || 'Embodied AI'}`;

    const story = act => act.id.startsWith('story_');
    const hasScenes = actions.some(story);
    const ending = actions.find(act => act.id === 'story_stop');
    if (ending) page = 'together';
    const onScenes = hasScenes && page === 'together';
    const shown = actions.filter(act => story(act) === onScenes);
    const tabs = hasScenes && !ending ? `
      <div class="context-pages" role="group" aria-label="Companion menu">
        <button type="button" data-page="actions" aria-pressed="${!onScenes}">Actions</button>
        <button type="button" data-page="together" aria-pressed="${onScenes}">Together</button>
      </div>` : '';
    let lastCategory = '';
    const itemsHtml = shown.map((act) => {
      const shortcut = act.shiftKey ? 'Shift+' + act.shortcut : act.shortcut;
      let catHeader = '';
      if (act.category && act.category !== lastCategory) {
        lastCategory = act.category;
        catHeader = `<div class="shimeji-context-category-header">${act.category}</div>`;
        if (act.rideControl) {
          this._loadRideSettings(companion);
          const pct = Math.round(companion.physics.rideScale * 100);
          const {designs, art, sizeLabel} = companion.physics.rideProfile;
          if (designs) {
            const selected = companion.rideDesign || art;
            const choices = Object.entries(designs).map(([key, name]) =>
              `<button type="button" data-design="${key}" aria-pressed="${selected === key}">${name}</button>`);
            catHeader += `<div class="ride-designs" role="group" aria-label="Ride design">${choices.join('')}</div>`;
          }
          const label = sizeLabel || 'Ride size';
          catHeader += `<label class="context-scale ride-scale">
            <span>${label}</span><output>${pct}%</output>
            <input aria-label="${label}" type="range" min="50" max="150" step="5"
                   value="${pct}" aria-valuetext="${pct}%">
          </label>`;
        }
        if (act.category === 'SHELL DISPLAY & SIZE') {
          const pct = Math.round((companion.scale ?? this.overlayApp?.currentScale ?? 0.5) * 200);
          catHeader += `<label class="context-scale">
            <span>Custom size</span><output>${pct}%</output>
            <input aria-label="Custom shell size" type="range" min="2" max="500" step="1"
                   value="${pct}" aria-valuetext="${pct}%">
          </label>`;
        }
        if (act.category === 'DUO') {
          catHeader += '<label class="duo-partner">Play with <select aria-label="Play with"></select></label>';
        }
      }
      return `
        ${catHeader}
        <div role="button" tabindex="0" class="shimeji-context-item ${act.danger ? 'danger-item' : ''} ${act.active ? 'is-active' : ''}" data-action="${act.id}" title="${act.label}${shortcut ? ` (${shortcut})` : ''}">
          <span class="context-item-icon">${act.icon}</span>
          <div class="context-item-text">
            <span class="context-item-label">${act.label}</span>
            <span class="context-item-sub">${act.sub || ''}</span>
          </div>
          ${shortcut ? `<span class="context-item-shortcut">${shortcut}</span>` : (act.active ? `<span class="context-item-shortcut is-check">${_menuStrokeIcon('check', 10)}</span>` : '')}
        </div>
      `;
    }).join('');

    this.container.innerHTML = `
      <div class="shimeji-context-header">
        <div class="shimeji-context-avatar-circle">
          <img src="${avatarSrc}" data-fallback-src="../../../assets/characters/ghostshell/preview.png" alt="${shell.name || 'Mascot'}" class="shimeji-context-avatar" />
        </div>
        <div class="shimeji-context-titles">
          <div class="shimeji-context-name">${form?.title || shell.name || 'Companion'}</div>
          <div class="shimeji-context-sub">${subtitle}</div>
        </div>
      </div>
      <div class="shimeji-context-divider"></div>
      ${tabs}
      <div class="shimeji-context-items">
        ${itemsHtml}
      </div>
    `;

    this.container.style.display = 'flex';
    if (this.container.classList) this.container.classList.add('visible');
    this.isOpen = true;
    // Hand keyboard input to the menu immediately, even when a composer was
    // hidden in the same event and still owns focus until the next layout.
    this.container.tabIndex = -1;
    this.container.focus?.({ preventScroll: true });
    companion.syncAttentiveHold?.();

    const viewport = this.overlayApp?.getMonitorViewportBounds?.(clientX, clientY, 1, 1);
    const winW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
    const winH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;

    const { minX = 0, minY = 0, width = winW, height = winH } = viewport || {};
    this.container.style.maxHeight = Math.max(0, height - 24) + 'px';
    this.container.style.maxWidth = Math.max(0, width - 24) + 'px';
    const itemsEl = this.container.querySelector ? this.container.querySelector('.shimeji-context-items') : null;
    if (itemsEl && itemsEl.style) {
      const maxAllowed = Math.max(64, height - (tabs ? 152 : 112));
      itemsEl.style.maxHeight = `${Math.min(540, maxAllowed)}px`;
    }

    const applyClamp = () => {
      if (!this.container || !this.isOpen) return;
      const menuW = this.container.offsetWidth || 256;
      const menuH = this.container.offsetHeight || 440;
      const clamped = OverlayContextMenu.clampPosition(clientX - minX, clientY - minY, menuW, menuH, width, height, 12);
      this.container.style.left = `${minX + clamped.x}px`;
      this.container.style.top = `${minY + clamped.y}px`;
    };

    applyClamp();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => applyClamp());
    }

    if (tabs) this.container.querySelectorAll?.('.context-pages button')?.forEach(button => {
      button.addEventListener('click', event => {
        event.stopPropagation();
        this.show(clientX, clientY, companion, button.dataset.page);
        this.container.querySelector?.('.context-pages [aria-pressed="true"]')?.focus?.();
      });
    });
    const designs = this.container.querySelectorAll?.('.ride-designs button');
    designs?.forEach(button => {
      button.addEventListener('click', event => {
        event.stopPropagation();
        const key = button.dataset.design;
        if (!Object.hasOwn(companion.physics.rideProfile?.designs || {}, key)) return;
        companion.rideDesign = key;
        companion.physics._emitTick();
        designs.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
        try {
          globalThis.window?.localStorage?.setItem(this._rideKey(companion, 'Design'), key);
        } catch { /* The current selection can still be used for this session. */ }
      });
    });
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
    const slider = this.container.querySelector?.('.context-scale:not(.ride-scale) input');
    if (slider?.addEventListener) {
      // Preview against the clicked actor. Only persist a committed value.
      slider.addEventListener('input', () => {
        const pct = Number(slider.value);
        slider.setAttribute('aria-valuetext', pct + '%');
        slider.closest('label').querySelector('output').textContent = pct + '%';
        this.overlayApp.applyShellSizes({ [companion.id]: pct / 200 });
        for (const preset of this.container.querySelectorAll('[data-action^="size_"]')) {
          const selected = preset.dataset.action === 'size_' + pct;
          preset.classList.toggle('is-active', selected);
          const check = preset.querySelector('.is-check');
          if (check) check.hidden = !selected;
        }
      });
      slider.addEventListener('change', () => {
        this.overlayApp.applyScalePreset(Number(slider.value) / 200, companion);
      });
    }
    const select = this.container.querySelector?.('.duo-partner select');
    if (select && peers.length && typeof document !== 'undefined') {
      peers.forEach((c, i) => {
        const option = document.createElement('option');
        option.value = String(i);
        option.textContent = c.shell.shortName || c.shell.name || c.id;
        option.selected = c === this.pairPartner;
        select.appendChild(option);
      });
      select.addEventListener('change', () => {
        this.pairPartner = peers[Number(select.value)];
        const scrollTop = itemsEl?.scrollTop || 0;
        this.show(clientX, clientY, companion);
        const next = this.container.querySelector('.shimeji-context-items');
        if (next) next.scrollTop = scrollTop;
        this.container.querySelector('.duo-partner select')?.focus({ preventScroll: true });
      });
    }
    const items = this.container.querySelectorAll ? this.container.querySelectorAll('.shimeji-context-item') : [];
    if (items && items.forEach) {
      items.forEach((item) => {
        item.addEventListener('click', (e) => {
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          const actId = item.getAttribute('data-action');
          this._activate(actId);
        });
      });
    }
  }

  _activate(id) {
    const companion = this.currentCompanion;
    if (id.startsWith('story_') && !this.dispatchAction(id, companion)) {
      const status = this.container?.querySelector?.('.shimeji-context-sub');
      if (status) {
        status.setAttribute('role','status');
        status.textContent = this.overlayApp?.companionManager?.stories?.reason || 'Wait for free, unpinned partners';
      }
      return;
    }
    this.hide();
    if (!id.startsWith('story_')) this.dispatchAction(id, companion);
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
