/**
 * Main Application Orchestrator for GhostShell 2.0 Electron Desktop
 * Coordinates:
 *  - Horizontal Frameless Spatial Layout (Collapsible Left Rail + Combined Top-Right Capsule + Single-Scroll Viewport)
 *  - Single Pedestal & 60fps Live Swarm Stage (`setSwarmMode`)
 *  - Global User `Profile` (`#tab-profile`) & Inline Full-Page `Character Card` (`#tab-charcard`)
 *  - Searchable Plain-English Single-Column `Settings` & Single-Column `Labs`
 */

const HeaderComponentClass = (typeof HeaderComponent !== 'undefined')
  ? HeaderComponent
  : (typeof require !== 'undefined' ? require('./components/header.js').HeaderComponent : null);

const StageComponentClass = (typeof StageComponent !== 'undefined')
  ? StageComponent
  : (typeof require !== 'undefined' ? require('./components/stage.js').StageComponent : null);

const WardrobeComponentClass = (typeof WardrobeComponent !== 'undefined')
  ? WardrobeComponent
  : (typeof require !== 'undefined' ? require('./components/wardrobe.js').WardrobeComponent : null);

const ChatComponentClass = (typeof ChatComponent !== 'undefined')
  ? ChatComponent
  : (typeof require !== 'undefined' ? require('./components/chat.js').ChatComponent : null);

const ProfileComponentClass = (typeof ProfileComponent !== 'undefined')
  ? ProfileComponent
  : (typeof require !== 'undefined' ? require('./components/profile.js').ProfileComponent : null);

const DossierModalComponentClass = (typeof DossierModalComponent !== 'undefined')
  ? DossierModalComponent
  : (typeof require !== 'undefined' ? require('./components/dossier_modal.js').DossierModalComponent : null);

const CharacterCardStoreClass = (typeof CharacterCardStore !== 'undefined')
  ? CharacterCardStore
  : (typeof require !== 'undefined' ? require('./core/character_card_store.js').CharacterCardStore : null);

const LabsComponentClass = (typeof LabsComponent !== 'undefined')
  ? LabsComponent
  : (typeof require !== 'undefined' ? require('./components/labs.js').LabsComponent : null);

const SettingsComponentClass = (typeof SettingsComponent !== 'undefined')
  ? SettingsComponent
  : (typeof require !== 'undefined' ? require('./components/settings.js').SettingsComponent : null);

const BottomNavComponentClass = (typeof BottomNavComponent !== 'undefined')
  ? BottomNavComponent
  : (typeof require !== 'undefined' ? require('./components/nav.js').BottomNavComponent : null);

const DashboardContextMenuClass = (typeof DashboardContextMenu !== 'undefined')
  ? DashboardContextMenu
  : (typeof require !== 'undefined' ? require('./components/dashboard_context_menu.js').DashboardContextMenu : null);

const WindowResizerClass = (typeof WindowResizer !== 'undefined')
  ? WindowResizer
  : (typeof require !== 'undefined' ? require('./components/window_resizer.js').WindowResizer : null);

const TutorialIntroSvgModalClass = (typeof TutorialIntroSvgModal !== 'undefined')
  ? TutorialIntroSvgModal
  : (typeof require !== 'undefined' ? require('./components/tutorial_intro_svg.js').TutorialIntroSvgModal : null);

const BuildStudioComponentClass = (typeof BuildStudioModalComponent !== 'undefined')
  ? BuildStudioModalComponent
  : (typeof BuildStudioComponent !== 'undefined'
      ? BuildStudioComponent
      : (typeof require !== 'undefined'
          ? (require('./components/build_studio.js').BuildStudioModalComponent || require('./components/build_studio.js').BuildStudioComponent)
          : null));

const ShelldexComponentClass = (typeof ShelldexComponent !== 'undefined')
  ? ShelldexComponent
  : (typeof require !== 'undefined' ? require('./components/shelldex.js').ShelldexComponent : null);

const AppDataModule = (typeof ALL_COMPANIONS !== 'undefined' || typeof COMPANIONS !== 'undefined')
  ? {
      ALL_COMPANIONS: typeof ALL_COMPANIONS !== 'undefined' ? ALL_COMPANIONS : [],
      COMPANIONS: typeof COMPANIONS !== 'undefined' ? COMPANIONS : [],
      findCompanion: typeof findCompanion === 'function' ? findCompanion : null,
      isCompanionAssetAvailable: typeof isCompanionAssetAvailable === 'function' ? isCompanionAssetAvailable : null,
      getAvailableCompanions: typeof getAvailableCompanions === 'function' ? getAvailableCompanions : null,
      getShellAssetBasePath: typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : null,
      setAvailableAssetDirs: typeof setAvailableAssetDirs === 'function' ? setAvailableAssetDirs : null,
      setInstalledPackDirs: typeof setInstalledPackDirs === 'function' ? setInstalledPackDirs : null,
      setStrictInstalledPackDirs: typeof setStrictInstalledPackDirs === 'function' ? setStrictInstalledPackDirs : null,
      setLocalImportedPackDirs: typeof setLocalImportedPackDirs === 'function' ? setLocalImportedPackDirs : null,
      markPackInstalled: typeof markPackInstalled === 'function' ? markPackInstalled : null,
      registerModularShellCatalog: typeof registerModularShellCatalog === 'function' ? registerModularShellCatalog : null
    }
  : (typeof require !== 'undefined' ? require('./data.js') : { ALL_COMPANIONS: [], COMPANIONS: [], findCompanion: null });

const DashboardSizes = typeof ShellSizes !== 'undefined' ? ShellSizes : require('./shell_sizes.js').ShellSizes;

class GhostShellApp {
  constructor() {
    this.currentShellId = 'ghostshell_shimeji';
    this.activeCasingId = 'adaptive';
    this.currentTheme = 'GOOGLE_LIGHT';
    this.shellSizes = new DashboardSizes();
    this.scale = this.shellSizes.defaultScale;
    this.hoverModalEnabled = true;
    this.doNotDisturb = false;
    this.lightingEnabled = true;
    this.shellLightingOverrides = {};
    this.deployedShells = new Set();
    this.installingShells = new Set();
    this.isSwarmActive = false;
    this.swarmMode = false;
    this.currentTab = 'tab-stage';
    this.charCardReturnTab = 'tab-stage';
    this.companions = (AppDataModule.ALL_COMPANIONS && AppDataModule.ALL_COMPANIONS.length)
      ? AppDataModule.ALL_COMPANIONS
      : AppDataModule.COMPANIONS;

    this.cardStore = CharacterCardStoreClass ? new CharacterCardStoreClass(this) : null;
    this.header = HeaderComponentClass ? new HeaderComponentClass(this) : null;
    this.stage = StageComponentClass ? new StageComponentClass(this) : null;
    this.wardrobe = WardrobeComponentClass ? new WardrobeComponentClass(this) : null;
    this.chat = ChatComponentClass ? new ChatComponentClass(this) : null;
    this.profile = ProfileComponentClass ? new ProfileComponentClass(this) : null;
    this.dossierModal = DossierModalComponentClass ? new DossierModalComponentClass(this) : null;
    this.labs = LabsComponentClass ? new LabsComponentClass(this) : null;
    this.settings = SettingsComponentClass ? new SettingsComponentClass(this) : null;
    this.nav = BottomNavComponentClass ? new BottomNavComponentClass(this) : null;
    this.contextMenu = DashboardContextMenuClass ? new DashboardContextMenuClass(this) : null;
    this.resizer = WindowResizerClass ? new WindowResizerClass(this) : null;
    this.tutorialModal = TutorialIntroSvgModalClass ? new TutorialIntroSvgModalClass(this) : null;
    this.tutorialIntroSeen = false;
    this.buildStudio = BuildStudioComponentClass ? new BuildStudioComponentClass(this) : null;
    this.shelldex = ShelldexComponentClass ? new ShelldexComponentClass(this) : null;

    this._applyPlatformBodyClass();
  }

  _applyPlatformBodyClass() {
    if (typeof document !== 'undefined' && document.body && document.body.classList && typeof document.body.classList.add === 'function' && typeof navigator !== 'undefined') {
      const platformHint = `${navigator.platform || ''} ${navigator.userAgent || ''}`;
      if (/mac/i.test(platformHint)) {
        document.body.classList.add('platform-mac');
      }
    }
  }

  setCasing(casingId) {
    const valid = ['alcove', 'bubble', 'monolith', 'holo', 'crystal', 'adaptive'];
    this.activeCasingId = valid.includes(casingId) ? casingId : 'adaptive';

    if (this.wardrobe && typeof this.wardrobe.setCasing === 'function') {
      this.wardrobe.setCasing(this.activeCasingId);
    }
    if (this.stage && typeof this.stage.setCasing === 'function') {
      this.stage.setCasing(this.activeCasingId);
    }
    this.saveSetting('active_casing_id', this.activeCasingId);
  }

  setActiveCasing(casingId) {
    this.setCasing(casingId);
  }

  saveSetting(key, value) {
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.saveSettings === 'function') {
      window.ghostShellApi.saveSettings({ [key]: value });
    }
  }

  showTutorialIntro(options = {}) {
    if (this.tutorialModal && typeof this.tutorialModal.show === 'function') {
      this.tutorialModal.show(options);
    }
  }

  markTutorialIntroSeen() {
    this.tutorialIntroSeen = true;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('tutorial_intro_seen', 'true');
      }
    } catch (_) {}
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.saveSettings === 'function') {
      window.ghostShellApi.saveSettings({ tutorial_intro_seen: true });
    }
  }

  _checkFirstLaunchIntro(cfg) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__TEST_MODE__ || window.__SUPPRESS_INTRO__ || (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test')) {
      return;
    }
    let seen = false;
    try {
      if (typeof localStorage !== 'undefined') {
        seen = localStorage.getItem('tutorial_intro_seen') === 'true';
      }
    } catch (_) {}
    if (!seen && cfg && cfg.tutorial_intro_seen) {
      seen = true;
    }
    this.tutorialIntroSeen = seen;
    if (!seen) {
      this.showTutorialIntro({ isFirstLaunch: true });
      this.markTutorialIntroSeen();
    }
  }

  async init() {
    this._applyPlatformBodyClass();
    let cfg = null;
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      try {
        cfg = await window.ghostShellApi.getSettings();
        if (cfg) {
          globalThis.Growth?.configure(cfg);
          if (cfg.active_shell_id) this.currentShellId = cfg.active_shell_id;
          if (cfg.active_casing_id) {
            this.activeCasingId = cfg.active_casing_id;
            if (this.wardrobe) this.wardrobe.activeCasingId = cfg.active_casing_id;
            if (this.stage) this.stage.activeCasingId = cfg.active_casing_id;
          }
          if (cfg.theme) this.currentTheme = cfg.theme;
          this.shellSizes = new DashboardSizes(cfg.scale, cfg.shell_scale_overrides);
          this.scale = this.shellSizes.get(this.currentShellId);
          if (cfg.hover_modal_enabled !== undefined) this.hoverModalEnabled = cfg.hover_modal_enabled !== false;
          if (cfg.do_not_disturb !== undefined) this.doNotDisturb = Boolean(cfg.do_not_disturb);
          this.hideChatBubble = Boolean(cfg.hide_chat_bubble || cfg.chat_display_mode === 'hide chat bubble' || cfg.bubble_style === 'HIDDEN');
          if (cfg.lighting_enabled !== undefined) this.lightingEnabled = Boolean(cfg.lighting_enabled);
          if (Array.isArray(cfg.swarm_preview_ids)) this.swarmPreviewIds = cfg.swarm_preview_ids;
          this.swarmScene = cfg.swarm_scene;
          if (cfg.swarm_mode_enabled !== undefined) this.swarmMode = Boolean(cfg.swarm_mode_enabled);
          if (this.nav) {
            this.nav.isCollapsed = (cfg.rail_collapsed !== undefined) ? Boolean(cfg.rail_collapsed) : true;
          }
          if (cfg.shell_lighting_overrides && typeof cfg.shell_lighting_overrides === 'object') {
            this.shellLightingOverrides = { ...cfg.shell_lighting_overrides };
          }
          if (cfg.tutorial_intro_seen !== undefined) {
            this.tutorialIntroSeen = Boolean(cfg.tutorial_intro_seen);
          }
          if (this.cardStore && typeof this.cardStore.hydrateFromSettings === 'function') {
            this.cardStore.hydrateFromSettings(cfg);
          }
        }

        // A re-opened window can have session permissions that differ from disk.
        const access = await Promise.resolve(window.ghostShellApi.getSensoryPermissions?.()).catch(() => null);
        this.labs?.permissionGate?.hydrate?.(access || cfg?.sensory_permissions_config);

        if (typeof window.ghostShellApi.getDeployedShells === 'function') {
          const deployedList = await window.ghostShellApi.getDeployedShells();
          if (Array.isArray(deployedList)) {
            this.deployedShells = new Set(deployedList);
            this.isSwarmActive = this.deployedShells.size >= 2;
            if (this.deployedShells.size >= 2) this.swarmMode = true;
          }
        }

        if (typeof window.ghostShellApi.getAvailableCharacters === 'function') {
          try {
            const avail = await window.ghostShellApi.getAvailableCharacters();
            const availDirs = Array.isArray(avail) ? avail : (avail && Array.isArray(avail.available) ? avail.available : null);
            if (availDirs && typeof AppDataModule.setAvailableAssetDirs === 'function') {
              AppDataModule.setAvailableAssetDirs(availDirs);
            }
          } catch (_) {}
        }
        if (typeof window.ghostShellApi.listShellModules === 'function') {
          try {
            const modRes = await window.ghostShellApi.listShellModules();
            if (modRes) {
              if (Array.isArray(modRes.availableDirs) && typeof AppDataModule.setAvailableAssetDirs === 'function') {
                AppDataModule.setAvailableAssetDirs(modRes.availableDirs);
              }
              if (Array.isArray(modRes.localImportedPackDirs) && typeof AppDataModule.setLocalImportedPackDirs === 'function') {
                AppDataModule.setLocalImportedPackDirs(modRes.localImportedPackDirs);
              }
              if (Array.isArray(modRes.strictInstalledPackDirs) && typeof AppDataModule.setStrictInstalledPackDirs === 'function') {
                AppDataModule.setStrictInstalledPackDirs(modRes.strictInstalledPackDirs);
              }
              const instDirs = modRes.installedPackDirs || modRes.installedDirs;
              if (Array.isArray(instDirs) && typeof AppDataModule.setInstalledPackDirs === 'function') {
                AppDataModule.setInstalledPackDirs(instDirs);
              }
              const modsList = modRes.shells || modRes.modules;
              if (Array.isArray(modsList) && typeof AppDataModule.registerModularShellCatalog === 'function') {
                AppDataModule.registerModularShellCatalog(modsList);
              }
              if (AppDataModule.ALL_COMPANIONS && AppDataModule.ALL_COMPANIONS.length) {
                this.companions = AppDataModule.ALL_COMPANIONS;
              }
            }
          } catch (_) {}
        }
        if (typeof window.ghostShellApi.onDashboardMessage === 'function') {
          window.ghostShellApi.onDashboardMessage((msg) => {
            this.handleOverlayMessage(msg);
          });
        }
      } catch (err) {
        console.warn('Error retrieving settings/deployed shells:', err);
      }
    }

    this.applyTheme(this.currentTheme);

    if (this.header) this.header.render();
    if (this.stage) this.stage.render();
    if (this.wardrobe) this.wardrobe.render();
    if (this.chat) this.chat.render();
    if (this.profile) this.profile.render();
    if (this.dossierModal && typeof this.dossierModal.renderInline === 'function') {
      this.dossierModal.renderInline(this.getCurrentShell());
    }
    if (this.nav) this.nav.render();

    if (this.resizer && typeof this.resizer.init === 'function') {
      this.resizer.init();
    }

    this._bindGlobalShortcuts();
    this._checkFirstLaunchIntro(cfg);

    console.log('[GhostShell 2.0 Electron] Initialized cleanly with shell:', this.currentShellId);
  }

  _bindGlobalShortcuts() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    if (this._shortcutsBound) return;
    this._shortcutsBound = true;
    // data.js invalidates the cached form before this window redraws the selection.
    window.addEventListener('storage', e => {
      if (!e.key?.startsWith('ghostshell.form.')) return;
      if (e.key === 'ghostshell.form.' + this.getCurrentShell()?.assetDir) this.stage?.update();
      this.wardrobe?.updateGrid();
    });
    let lastTypingMessage = -Infinity;
    window.addEventListener('input', e => {
      if (!e.isTrusted || !e.inputType || e.target?.type === 'password') return;
      if (e.inputType === 'insertText') globalThis.Growth?.earn(this.getCurrentShell(), 'typing');
      if (!this.settings?.settings?.type_along) return;
      const now = performance.now();
      if (now - lastTypingMessage < 300) return;
      lastTypingMessage = now;
      window.ghostShellApi?.notifyOverlay?.({type:'typing-activity',local:true});
    });
    window.addEventListener('error', (e) => {
      const target = e && e.target;
      if (target && target.tagName === 'IMG' && typeof target.getAttribute === 'function') {
        const fallback = target.getAttribute('data-fallback-src');
        if (fallback) {
          target.removeAttribute('data-fallback-src');
          target.src = fallback;
          if (target.classList) {
            target.classList.remove('sprite-strip-4', 'sprite-strip-3');
          }
        }
      }
    }, true);
    window.addEventListener('keydown', (e) => {
      if (!e.defaultPrevented && (e.ctrlKey || e.metaKey) && !e.altKey && e.key?.toLowerCase() === 'f') {
        const search = Array.from(document.querySelectorAll('.tab-pane.active :is(#settingsSearchInput, #labsQaSearch, #labsBehaviorSearchInput)'))
          .find(input => input.getClientRects().length);
        const modalOpen = Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]'))
          .some(modal => modal.checkVisibility({ visibilityProperty: true }));
        if (search && !modalOpen) {
          e.preventDefault();
          search.focus();
          search.select();
          search.scrollIntoView({ block: 'nearest' });
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (this.nav && typeof this.nav.toggleCollapsed === 'function') {
          this.nav.toggleCollapsed();
        }
      }
    });
  }

  getCurrentShell() {
    const finder = (typeof findCompanion === 'function') ? findCompanion : AppDataModule.findCompanion;
    if (typeof finder === 'function') {
      const found = finder(this.currentShellId);
      if (found) return found;
    }
    const all = (typeof ALL_COMPANIONS !== 'undefined' && ALL_COMPANIONS.length)
      ? ALL_COMPANIONS
      : ((AppDataModule.ALL_COMPANIONS && AppDataModule.ALL_COMPANIONS.length) ? AppDataModule.ALL_COMPANIONS : AppDataModule.COMPANIONS);
    return all.find(s => s.id === this.currentShellId) || all[0];
  }

  findShellById(shellOrId) {
    if (!shellOrId) return this.getCurrentShell();
    if (typeof shellOrId === 'object' && shellOrId.id) return shellOrId;
    const finder = (typeof findCompanion === 'function') ? findCompanion : AppDataModule.findCompanion;
    if (typeof finder === 'function') {
      const found = finder(shellOrId);
      if (found) return found;
    }
    const all = (typeof ALL_COMPANIONS !== 'undefined' && ALL_COMPANIONS.length)
      ? ALL_COMPANIONS
      : ((AppDataModule.ALL_COMPANIONS && AppDataModule.ALL_COMPANIONS.length) ? AppDataModule.ALL_COMPANIONS : AppDataModule.COMPANIONS);
    return all.find(s => s.id === shellOrId) || this.getCurrentShell();
  }

  isShellDeployed(shellId) {
    return this.deployedShells.has(shellId);
  }

  get isDeployed() {
    return this.deployedShells.has(this.currentShellId);
  }

  setSwarmMode(enabled) {
    this.swarmMode = Boolean(enabled);
    this.isSwarmActive = this.swarmMode || this.deployedShells.size >= 2;
    this.saveSetting('swarm_mode_enabled', this.swarmMode);

    if (this.header && typeof this.header.update === 'function') {
      this.header.update();
    }
    if (this.stage && typeof this.stage._syncSwarmStage === 'function') {
      this.stage._syncSwarmStage();
    } else if (this.stage && typeof this.stage.update === 'function') {
      this.stage.update();
    }
    if (this.wardrobe && typeof this.wardrobe.updateGrid === 'function') {
      this.wardrobe.updateGrid();
    }
    if (this.nav && typeof this.nav.updatePresence === 'function') {
      this.nav.updatePresence();
    }
    return this.swarmMode;
  }

  openCharacterCard(shellOrId, returnTab) {
    const targetShell = this.findShellById(shellOrId || this.currentShellId);
    if (returnTab) {
      this.charCardReturnTab = returnTab;
    } else if (this.currentTab && this.currentTab !== 'tab-charcard') {
      this.charCardReturnTab = this.currentTab;
    }
    if (this.dossierModal && typeof this.dossierModal.show === 'function') {
      this.dossierModal.show(targetShell, { returnTab: this.charCardReturnTab });
    }
    this.switchTab('tab-charcard');
  }

  selectShell(shellId, notifyOverlay = true) {
    this.currentShellId = shellId;
    this.scale = this.shellSizes?.get(shellId) ?? this.scale;

    if (this.stage && typeof this.stage.update === 'function') this.stage.update();
    if (this.wardrobe?.updateSelection) this.wardrobe.updateSelection();
    else this.wardrobe?.updateGrid?.();
    if (this.shelldex && typeof this.shelldex.update === 'function') this.shelldex.update();
    if (this.header && typeof this.header.update === 'function') this.header.update();
    if (this.chat && typeof this.chat.update === 'function') this.chat.update();
    if (this.settings && typeof this.settings.update === 'function') this.settings.update();
    if (this.labs && typeof this.labs.render === 'function') this.labs.render();
    if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
    if (this.profile && typeof this.profile.update === 'function') this.profile.update();

    if (this.stage && (this.swarmMode || !this.isShellDeployed(shellId)) && typeof this.stage.triggerJump === 'function') {
      this.stage.triggerJump();
    }

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ active_shell_id: shellId });
      }
      if (notifyOverlay && typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'switch-shell', shellId });
      }
    }
  }

  cycleShell(direction) {
    const isLive = typeof window !== 'undefined' && !window.__TEST_MODE__;
    const rawList = (typeof ALL_COMPANIONS !== 'undefined' && ALL_COMPANIONS.length)
      ? ALL_COMPANIONS
      : ((AppDataModule.ALL_COMPANIONS && AppDataModule.ALL_COMPANIONS.length) ? AppDataModule.ALL_COMPANIONS : AppDataModule.COMPANIONS);
    const availList = (isLive && typeof AppDataModule.getAvailableCompanions === 'function')
      ? AppDataModule.getAvailableCompanions(rawList)
      : rawList;
    const list = (availList && availList.length) ? availList : rawList;
    const idx = list.findIndex(s => s.id === this.currentShellId);
    if (idx === -1) {
      this.selectShell(list[0].id);
      return;
    }
    const nextIdx = (idx + direction + list.length) % list.length;
    this.selectShell(list[nextIdx].id);
  }

  async toggleDeploy() {
    await this.toggleShellDeployment(this.currentShellId);
  }

  async toggleCurrentDeployment() {
    await this.toggleShellDeployment(this.currentShellId);
  }

  async downloadAndInstallShell(shellOrId) {
    const shell = (shellOrId && typeof shellOrId === 'object')
      ? shellOrId
      : (this.companions.find((c) => c.id === shellOrId || c.assetDir === shellOrId) || null);
    const slug = (shell && (shell.assetDir || shell.id)) || (typeof shellOrId === 'string' ? shellOrId : '');
    const shellId = (shell && shell.id) || slug;
    if (!slug || this.installingShells.has(shellId)) return { ok: false, busy: true };

    this.installingShells.add(shellId);
    if (this.header) this.header.update();
    if (this.stage) this.stage.update();
    if (this.wardrobe) this.wardrobe.updateGrid();

    try {
      if (!window.ghostShellApi || typeof window.ghostShellApi.installShellModule !== 'function') {
        return { ok: false, error: 'Module installer IPC unavailable' };
      }
      const res = await window.ghostShellApi.installShellModule(slug);
      if (res && (res.ok || res.success)) {
        if (typeof AppDataModule.markPackInstalled === 'function') {
          AppDataModule.markPackInstalled(slug);
        }
        if (Array.isArray(res.availableDirs) && typeof AppDataModule.setAvailableAssetDirs === 'function') {
          AppDataModule.setAvailableAssetDirs(res.availableDirs);
        }
        if (Array.isArray(res.localImportedPackDirs) && typeof AppDataModule.setLocalImportedPackDirs === 'function') {
          AppDataModule.setLocalImportedPackDirs(res.localImportedPackDirs);
        }
        if (Array.isArray(res.strictInstalledPackDirs) && typeof AppDataModule.setStrictInstalledPackDirs === 'function') {
          AppDataModule.setStrictInstalledPackDirs(res.strictInstalledPackDirs);
        }
        const instDirs = res.installedPackDirs || res.installedDirs;
        if (Array.isArray(instDirs) && typeof AppDataModule.setInstalledPackDirs === 'function') {
          AppDataModule.setInstalledPackDirs(instDirs);
        }
      }
      return res || { ok: false };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    } finally {
      this.installingShells.delete(shellId);
      if (this.header) this.header.update();
      if (this.stage) this.stage.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.shelldex && typeof this.shelldex.update === 'function') this.shelldex.update();
    }
  }

  async toggleShellDeployment(shellId) {
    const isCurrentlyDeployed = this.deployedShells.has(shellId);
    if (!isCurrentlyDeployed) {
      const targetShell = this.companions.find((c) => c.id === shellId || c.assetDir === shellId) || null;
      const availableFn = AppDataModule && AppDataModule.isCompanionAssetAvailable;
      if (targetShell && typeof availableFn === 'function' && !availableFn(targetShell)) {
        const res = await this.downloadAndInstallShell(targetShell);
        if (!res || !(res.ok || res.success)) return;
      }
    }
    if (isCurrentlyDeployed) {
      this.deployedShells.delete(shellId);
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.recallShell === 'function') {
        await window.ghostShellApi.recallShell(shellId);
      }
    } else {
      if (!this.swarmMode && this.deployedShells.size > 0) {
        const previousIds = Array.from(this.deployedShells);
        for (const prevId of previousIds) {
          this.deployedShells.delete(prevId);
          if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.recallShell === 'function') {
            await window.ghostShellApi.recallShell(prevId);
          }
        }
      }
      this.deployedShells.add(shellId);
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.deployShell === 'function') {
        await window.ghostShellApi.deployShell(shellId);
      }
    }

    this.isSwarmActive = this.swarmMode || this.deployedShells.size >= 2;
    if (this.header && typeof this.header.update === 'function') this.header.update();
    if (this.stage && typeof this.stage.update === 'function') this.stage.update();
    if (this.wardrobe && typeof this.wardrobe.updateGrid === 'function') this.wardrobe.updateGrid();
    if (this.shelldex && typeof this.shelldex.update === 'function') this.shelldex.update();
    if (this.settings && typeof this.settings.update === 'function') this.settings.update();
    if (this.labs && typeof this.labs.render === 'function') this.labs.render();
    if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
    if (this.profile && typeof this.profile.update === 'function') this.profile.update();
    if (this.dossierModal && this.currentTab === 'tab-charcard' && typeof this.dossierModal.renderInline === 'function') {
      this.dossierModal.renderInline(this.dossierModal.currentShell || this.getCurrentShell());
    }
    if (this.stage && typeof this.stage.update === 'function') this.stage.update();
    if (this.stage && (this.swarmMode || !this.isShellDeployed(shellId)) && typeof this.stage.triggerJump === 'function') {
      this.stage.triggerJump();
    }
  }

  availableSwarmShells() {
    const library = typeof ShellLibrary !== 'undefined' ? ShellLibrary : require('./shell_library.js');
    return this.companions.filter(c => !AppDataModule.isCompanionAssetAvailable ||
      AppDataModule.isCompanionAssetAvailable(c)).sort(library.compare);
  }

  getStarterSwarm() {
    const roster = typeof ShellRoster !== 'undefined' ? ShellRoster : require('./shell_roster.js');
    const ranked = this.availableSwarmShells()
      .filter(c => !roster.releaseIds.includes(c.id) || roster.releaseMember(c))
      .map(c => c.id);
    return roster.starterSwarm(new Set(ranked), ranked);
  }

  getSwarmPreview() {
    if (this.swarmPreviewIds?.length) {
      const available = new Set(this.availableSwarmShells().map(c => c.id));
      const ids = [...new Set(this.swarmPreviewIds)].filter(id => available.has(id));
      if (ids.length) return ids;
    }
    return this.getStarterSwarm();
  }

  async applySwarmCrew(ids) {
    if (!ids.length || !this.swarmMode) return;
    const previous = [...this.deployedShells];
    this.swarmPreviewIds = ids;
    this.saveSetting('swarm_preview_ids', ids);
    if (previous.length) {
      // Only reconcile edits to a live crew. A preview never deploys a shell.
      const changes = [...ids.filter(id => !previous.includes(id)), ...previous.filter(id => !ids.includes(id))];
      for (const id of changes) {
        if (!this.swarmMode) break;
        if (this.deployedShells.has(id) !== ids.includes(id)) await this.toggleShellDeployment(id);
      }
    }
    this.stage?._syncSwarmStage();
  }

  async deployTopSwarm() {
    const crew = this.getSwarmPreview();
    crew.forEach(id => this.deployedShells.add(id));
    this.swarmMode = true;
    this.isSwarmActive = true;

    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.deployShell === 'function') {
      for (const id of crew) {
        await window.ghostShellApi.deployShell(id);
      }
    }

    if (this.header) this.header.update();
    if (this.stage) this.stage.update();
    if (this.wardrobe) this.wardrobe.updateGrid();
    if (this.settings) this.settings.update();
    if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
    if (this.stage) this.stage.triggerJump();
  }

  async recallSwarm() {
    const ids = Array.from(this.deployedShells);
    this.deployedShells.clear();
    this.isSwarmActive = false;

    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.recallShell === 'function') {
      for (const id of ids) {
        await window.ghostShellApi.recallShell(id);
      }
    }

    if (this.header) this.header.update();
    if (this.stage) this.stage.update();
    if (this.wardrobe) this.wardrobe.updateGrid();
    if (this.settings) this.settings.update();
    if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
  }

  cycleTheme() {
    this.setTheme(HeaderComponentClass.nextTheme(this.currentTheme));
  }

  setTheme(themeName) {
    this.currentTheme = themeName;
    this.applyTheme(themeName);

    if (this.header) this.header.update();
    if (this.stage && typeof this.stage.update === 'function') this.stage.update();
    if (this.wardrobe) this.wardrobe.updateGrid();
    if (this.settings) this.settings.update();

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ theme: themeName });
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'theme-changed', theme: themeName });
      }
    }
  }

  applyTheme(themeName) {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', themeName);
      if (document.body && typeof document.body.setAttribute === 'function') {
        document.body.setAttribute('data-theme', themeName);
      }
      if (typeof document.getElementById === 'function' && typeof requestAnimationFrame === 'function') {
        const winFrame = document.getElementById('windowFrame');
        const stageBox = document.getElementById('stageHeroBox');
        if (winFrame && winFrame.style) winFrame.style.transform = 'translateZ(0)';
        if (stageBox && stageBox.style) stageBox.style.transform = 'translateZ(0)';
        requestAnimationFrame(() => {
          if (winFrame && winFrame.style) winFrame.style.transform = '';
          if (stageBox && stageBox.style) stageBox.style.transform = '';
        });
      }
    }
  }

  isShellLightingEnabled(shellId) {
    const id = shellId || this.currentShellId;
    if (id && this.shellLightingOverrides && typeof this.shellLightingOverrides[id] === 'boolean') {
      return this.shellLightingOverrides[id];
    }
    return this.lightingEnabled !== false;
  }

  setShellLightingEnabled(shellId, enabled, options = {}) {
    if (!shellId) return this.lightingEnabled;
    const isLit = Boolean(enabled);
    if (!this.shellLightingOverrides || typeof this.shellLightingOverrides !== 'object') {
      this.shellLightingOverrides = {};
    }
    this.shellLightingOverrides[shellId] = isLit;

    if (this.settings && this.settings.settings) {
      this.settings.settings.shell_lighting_overrides = { ...this.shellLightingOverrides };
      if (shellId === this.currentShellId && typeof this.settings.updatePreviewLighting === 'function') {
        this.settings.updatePreviewLighting(isLit, { shellOnly: true });
      }
      if (typeof this.settings.render === 'function' && this.currentTab === 'tab-settings') {
        this.settings.render();
      }
    }
    if (this.wardrobe && typeof this.wardrobe.updateGrid === 'function') {
      this.wardrobe.updateGrid();
    }
    if (this.stage && typeof this.stage.update === 'function') {
      this.stage.update();
    }
    if (options.persist !== false && typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({
          shell_lighting_overrides: { ...this.shellLightingOverrides }
        });
      }
      if (options.notifyOverlay !== false && typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({
          type: 'shell-lighting-updated',
          shellId,
          enabled: isLit,
          shell_lighting_overrides: { ...this.shellLightingOverrides }
        });
      }
    }
    return isLit;
  }

  toggleShellLighting(shellId) {
    const targetId = shellId || this.currentShellId;
    const next = !this.isShellLightingEnabled(targetId);
    return this.setShellLightingEnabled(targetId, next);
  }

  toggleLighting() {
    return this.setLightingEnabled(!this.lightingEnabled);
  }

  setLightingEnabled(enabled, options = {}) {
    this.lightingEnabled = Boolean(enabled);
    const resetOverrides = options.resetOverrides !== false;
    if (resetOverrides) {
      this.shellLightingOverrides = {};
    }
    if (this.settings && this.settings.settings) {
      this.settings.settings.lighting_enabled = this.lightingEnabled;
      if (resetOverrides) {
        this.settings.settings.shell_lighting_overrides = {};
      }
      if (typeof this.settings.updatePreviewLighting === 'function') {
        this.settings.updatePreviewLighting(this.isShellLightingEnabled(this.currentShellId));
      }
      if (typeof this.settings.render === 'function' && this.currentTab === 'tab-settings') {
        this.settings.render();
      }
    }
    if (this.labs && typeof this.labs.setLightingEnabled === 'function') {
      this.labs.setLightingEnabled(this.lightingEnabled, false);
    }
    if (this.header && typeof this.header.update === 'function') {
      this.header.update();
    }
    if (this.wardrobe && typeof this.wardrobe.updateGrid === 'function') {
      this.wardrobe.updateGrid();
    }
    if (this.stage && typeof this.stage.update === 'function') {
      this.stage.update();
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        // The overlay treats a global light change without an override map as a reset.
        window.ghostShellApi.saveSettings({
          lighting_enabled: this.lightingEnabled,
          shell_lighting_overrides: { ...this.shellLightingOverrides }
        });
      }
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({
          type: 'lighting-updated',
          lighting_enabled: this.lightingEnabled,
          reset_overrides: resetOverrides
        });
      }
    }
    return this.lightingEnabled;
  }

  setShellScale(id, scale, { preview = false, remote = false } = {}) {
    if (!id || (scale !== null && !Number.isFinite(scale))) return;
    const patch = { [id]: scale };
    this.shellSizes.merge(patch);
    this.stage?.swarmSandbox?.refreshSizes();
    const ratio = this.shellSizes.get(id);
    if (id === this.currentShellId) {
      this.scale = ratio;
      this.stage?.applyScale?.(ratio);
    }
    if (id === (this.settings?.sizeTarget || this.currentShellId)) {
      this.settings?.updatePreviewScale?.(ratio);
    }
    const api = globalThis.window?.ghostShellApi;
    if (remote || !api) return;
    if (preview) api.notifyOverlay?.({ type: 'shell-sizes', patch });
    else api.saveSettings?.({ shell_scale_overrides: patch });
  }

  setScale(scale) {
    this.shellSizes.defaultScale = DashboardSizes.clamp(scale);
    this.stage?.swarmSandbox?.refreshSizes();
    this.scale = this.shellSizes.get(this.currentShellId);

    if (this.stage && typeof this.stage.applyScale === 'function') {
      this.stage.applyScale(this.scale);
    }
    if (this.settings && typeof this.settings.updatePreviewScale === 'function') {
      this.settings.updatePreviewScale(this.scale);
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'scale-updated', scale: this.shellSizes.defaultScale });
      }
      if (this._saveScaleTimeout) clearTimeout(this._saveScaleTimeout);
      this._saveScaleTimeout = setTimeout(() => {
        if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.saveSettings === 'function') {
          window.ghostShellApi.saveSettings({ scale: this.shellSizes.defaultScale });
        }
      }, 200);
    }
  }

  switchTab(tabId) {
    this.currentTab = tabId;

    if (typeof document !== 'undefined') {
      const panes = document.querySelectorAll('.tab-pane');
      panes.forEach(p => p.classList.remove('active'));

      const target = document.getElementById(tabId);
      if (target) target.classList.add('active');

      const stack = document.getElementById('viewportStack');
      if (stack) stack.scrollTop = 0;
    }

    if (this.nav && typeof this.nav.updateActiveTab === 'function') {
      this.nav.updateActiveTab(tabId);
    }
    if (this.header && typeof this.header.update === 'function') {
      this.header.update();
    }
    if (tabId === 'tab-profile' && this.profile && typeof this.profile.render === 'function') {
      this.profile.render();
    }
    if (tabId === 'tab-charcard' && this.dossierModal && typeof this.dossierModal.refreshTextareaHeights === 'function') {
      this.dossierModal.refreshTextareaHeights();
    }
    if (tabId === 'tab-stage' && this.stage && typeof this.stage._syncSwarmStage === 'function') {
      this.stage._syncSwarmStage();
    } else {
      this.stage?.swarmSandbox?.stop();
    }
    if (tabId === 'tab-shelldex' && this.shelldex && typeof this.shelldex.onTabActivated === 'function') {
      this.shelldex.onTabActivated();
    }
    // Mount the heavier workspaces only on demand and coalesce updates while hidden.
    if (tabId === 'tab-settings') this.settings?.onTabActivated?.();
    if (tabId === 'tab-labs') this.labs?.onTabActivated?.();
    else this.labs?.syncPreviewVisibility?.();
    if (tabId === 'tab-labs' && typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
      window.ghostShellApi.notifyOverlay({ type: 'request-engine-telemetry' });
    }
  }

  handleOverlayMessage(msg) {
    if (!msg) return;
    if (msg.type === 'shell-growth') {
      globalThis.Growth?.dashboard(this, msg);
      return;
    }
    if (msg.type === 'shell-deployed') {
      if (msg.localPack) {
        AppDataModule.registerModularShellCatalog([msg.localPack]);
        this.companions = AppDataModule.ALL_COMPANIONS;
        this.shelldex?.update?.();
      }
      this.deployedShells.add(msg.shellId);
      if (this.deployedShells.size >= 2) this.swarmMode = true;
      if (this.header) this.header.update();
      if (this.stage) this.stage.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.settings) this.settings.update();
      if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
    } else if (msg.type === 'shell-recalled') {
      this.deployedShells.delete(msg.shellId);
      if (this.header) this.header.update();
      if (this.stage) this.stage.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.settings) this.settings.update();
      if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
    } else if (msg.type === 'overlay-closed') {
      this.deployedShells.clear();
      this.isSwarmActive = false;
      if (this.header) this.header.update();
      if (this.stage) this.stage.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.settings) this.settings.update();
      if (this.nav && typeof this.nav.updatePresence === 'function') this.nav.updatePresence();
    } else if (msg.type === 'telemetry') {
      if (this.labs && typeof this.labs.updateTelemetry === 'function') {
        this.labs.updateTelemetry(msg);
      }
    } else if (msg.type === 'engine-telemetry' && msg.telemetry) {
      if (this.labs && typeof this.labs.updateEngineTelemetry === 'function') {
        this.labs.updateEngineTelemetry(msg.telemetry);
      }
    } else if (msg.type === 'sensory-permissions-updated' && msg.config) {
      if (this.labs && this.labs.permissionGate && typeof this.labs.permissionGate.hydrate === 'function') {
        this.labs.permissionGate.hydrate(msg.config);
        this.settings?.syncCaptureControls?.();
        this.chat?.syncCapturePermissions?.(this.labs.permissionGate);
        this.labs.render?.();
      }
    } else if (msg.type === 'shell-module-installed') {
      if (msg.slug && typeof AppDataModule.markPackInstalled === 'function') {
        AppDataModule.markPackInstalled(msg.slug);
      }
      if (Array.isArray(msg.availableDirs) && typeof AppDataModule.setAvailableAssetDirs === 'function') {
        AppDataModule.setAvailableAssetDirs(msg.availableDirs);
      }
      if (Array.isArray(msg.localImportedPackDirs) && typeof AppDataModule.setLocalImportedPackDirs === 'function') {
        AppDataModule.setLocalImportedPackDirs(msg.localImportedPackDirs);
      }
      if (Array.isArray(msg.strictInstalledPackDirs) && typeof AppDataModule.setStrictInstalledPackDirs === 'function') {
        AppDataModule.setStrictInstalledPackDirs(msg.strictInstalledPackDirs);
      }
      const instDirs = msg.installedPackDirs || msg.installedDirs;
      if (Array.isArray(instDirs) && typeof AppDataModule.setInstalledPackDirs === 'function') {
        AppDataModule.setInstalledPackDirs(instDirs);
      }
      if (msg.slug) {
        const affected = this.companions.find((c) => c.assetDir === msg.slug || c.id === msg.slug);
        if (affected) this.installingShells.delete(affected.id);
      }
      if (this.header) this.header.update();
      if (this.stage) this.stage.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.shelldex && typeof this.shelldex.update === 'function') this.shelldex.update();
    } else if (msg.type === 'shell-transformed' && msg.fromShellId && msg.toShellId) {
      if (this.deployedShells.has(msg.fromShellId)) {
        this.deployedShells.delete(msg.fromShellId);
        this.deployedShells.add(msg.toShellId);
      }
      this.isSwarmActive = this.swarmMode || this.deployedShells.size >= 2;
      if (msg.wasActive || this.currentShellId === msg.fromShellId) {
        this.selectShell(msg.toShellId, false);
      } else {
        if (this.header) this.header.update();
        if (this.stage) this.stage.update();
        if (this.wardrobe) this.wardrobe.updateGrid();
        if (this.settings) this.settings.update();
      }
    } else if (msg.type === 'switch-shell') {
      if (msg.shellId && msg.shellId !== this.currentShellId) {
        this.selectShell(msg.shellId, false);
      }
    } else if (msg.type === 'open-tab') {
      this.switchTab(msg.tab);
    } else if (msg.type === 'cadence-updated' || msg.type === 'cadence-changed') {
      if (this.settings && this.settings.settings) {
        if (msg.mute_level) this.settings.settings.mute_level = msg.mute_level;
        this.settings.render();
      }
    } else if (msg.type === 'theme-changed') {
      this.currentTheme = msg.theme;
      this.applyTheme(msg.theme);
      if (this.header) this.header.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.settings) this.settings.update();
    } else if (msg.type === 'lighting-updated' && msg.lighting_enabled !== undefined) {
      this.lightingEnabled = Boolean(msg.lighting_enabled);
      if (msg.reset_overrides !== false) {
        this.shellLightingOverrides = {};
      }
      if (this.settings && this.settings.settings) {
        this.settings.settings.lighting_enabled = this.lightingEnabled;
        if (msg.reset_overrides !== false) {
          this.settings.settings.shell_lighting_overrides = {};
        }
        this.settings.render();
      }
      if (this.labs && typeof this.labs.setLightingEnabled === 'function') {
        this.labs.setLightingEnabled(this.lightingEnabled, false);
      }
      if (this.header) this.header.update();
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.stage) this.stage.update();
    } else if (msg.type === 'shell-lighting-updated' && msg.shellId) {
      if (msg.shell_lighting_overrides && typeof msg.shell_lighting_overrides === 'object') {
        this.shellLightingOverrides = { ...msg.shell_lighting_overrides };
      } else if (msg.enabled !== undefined) {
        this.shellLightingOverrides[msg.shellId] = Boolean(msg.enabled);
      }
      if (this.settings && this.settings.settings) {
        this.settings.settings.shell_lighting_overrides = { ...this.shellLightingOverrides };
        if (msg.shellId === this.currentShellId && typeof this.settings.updatePreviewLighting === 'function') {
          this.settings.updatePreviewLighting(this.isShellLightingEnabled(this.currentShellId), { shellOnly: true });
        }
        if (typeof this.settings.render === 'function' && this.currentTab === 'tab-settings') {
          this.settings.render();
        }
      }
      if (this.wardrobe) this.wardrobe.updateGrid();
      if (this.stage) this.stage.update();
    } else if (msg.type === 'shell-sizes') {
      for (const [id, scale] of Object.entries(msg.patch || {})) this.setShellScale(id, scale, { remote: true });
    } else if (msg.type === 'scale-updated' && msg.scale !== undefined) {
      this.shellSizes.defaultScale = DashboardSizes.clamp(msg.scale);
      this.stage?.swarmSandbox?.refreshSizes();
      this.scale = this.shellSizes.get(this.currentShellId);
      if (this.stage && typeof this.stage.applyScale === 'function') {
        this.stage.applyScale(this.scale);
      }
      if (this.settings && this.settings.settings) {
        this.settings.settings.scale = this.scale;
        if (typeof this.settings.updatePreviewScale === 'function') {
          this.settings.updatePreviewScale(this.scale);
        }
        if (this.currentTab === 'tab-settings' && typeof this.settings.render === 'function') {
          this.settings.render();
        }
      }
    } else if (msg.type === 'hover-modal-updated' && msg.enabled !== undefined) {
      this.hoverModalEnabled = Boolean(msg.enabled);
      if (this.settings && this.settings.settings) {
        this.settings.settings.hover_modal_enabled = this.hoverModalEnabled;
        if (this.currentTab === 'tab-settings' && typeof this.settings.render === 'function') {
          this.settings.render();
        }
      }
    } else if (msg.type === 'dnd-updated' && msg.enabled !== undefined) {
      this.doNotDisturb = Boolean(msg.enabled);
      if (this.settings && this.settings.settings) {
        this.settings.settings.do_not_disturb = this.doNotDisturb;
        if (this.currentTab === 'tab-settings' && typeof this.settings.render === 'function') {
          this.settings.render();
        }
      }
    } else if (msg.type === 'hide-chat-bubble-updated' && msg.enabled !== undefined) {
      this.hideChatBubble = Boolean(msg.enabled);
      if (this.settings && this.settings.settings) {
        this.settings.settings.hide_chat_bubble = this.hideChatBubble;
        this.settings.settings.chat_display_mode = this.hideChatBubble ? 'hide chat bubble' : 'show chat notification bubble';
        this.settings.settings.bubble_style = this.hideChatBubble ? 'HIDDEN' : 'COMPACT_BADGE';
        if (this.currentTab === 'tab-settings' && typeof this.settings.render === 'function') {
          this.settings.render();
        }
      }
    } else if (msg.type === 'window-maximized') {
      if (this.header && typeof this.header.setMaximized === 'function') {
        this.header.setMaximized(msg.isMaximized);
      }
      if (this.resizer && typeof this.resizer.setMaximized === 'function') {
        this.resizer.setMaximized(msg.isMaximized);
      }
    }
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    window.ghostShellApp = new GhostShellApp();
    window.ghostShellApp.init();
  });
}

if (typeof module !== 'undefined') {
  module.exports = { GhostShellApp, DashboardContextMenu: DashboardContextMenuClass, WindowResizer: WindowResizerClass };
}
