// Dashboard header shared by the solo and swarm workspaces.
const HeaderThemes = typeof ThemePicker !== 'undefined' ? ThemePicker : require('./theme_picker.js');
const THEME_MODES = HeaderThemes.themes;

class HeaderComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('headerBar')
      : null;
    this.isMaximized = false;
    this.themePicker = null;
    this._scrollTarget = null;
    this._scrollHandler = null;
  }

  _getTargetShell() {
    if (
      this.app &&
      this.app.currentTab === 'tab-charcard' &&
      this.app.dossierModal &&
      this.app.dossierModal.activeShell
    ) {
      return this.app.dossierModal.activeShell;
    }
    return (this.app && typeof this.app.getCurrentShell === 'function')
      ? this.app.getCurrentShell()
      : null;
  }

  _getDeployState() {
    const isSwarm = Boolean(this.app && this.app.swarmMode && (!this.app || this.app.currentTab !== 'tab-charcard'));
    if (isSwarm) {
      const count = (this.app && this.app.deployedShells instanceof Set) ? this.app.deployedShells.size : 0;
      const isDeployed = count > 0;
      return {
        isSwarm: true,
        isDeployed,
        label: isDeployed ? `${count} Deployed` : 'Deploy Crew',
        title: isDeployed ? 'Click to Recall All Shells' : 'Deploy Crew onto Desktop'
      };
    }

    const curShell = this._getTargetShell();
    const isDeployed = Boolean(
      curShell && this.app && (
        (typeof this.app.isShellDeployed === 'function' && this.app.isShellDeployed(curShell.id)) ||
        (this.app.deployedShells instanceof Set && this.app.deployedShells.has(curShell.id)) ||
        this.app.isDeployed
      )
    );
    const curId = (curShell && curShell.id) || (this.app && this.app.currentShellId);
    const availFn = (typeof window !== 'undefined' && typeof window.isCompanionAssetAvailable === 'function')
      ? window.isCompanionAssetAvailable
      : (typeof require !== 'undefined' ? require('../data.js').isCompanionAssetAvailable : null);
    const isInstalled = !curShell || typeof availFn !== 'function' ? true : Boolean(availFn(curShell));
    const isDownloading = Boolean(this.app && this.app.installingShells && this.app.installingShells.has(curId));
    if (!isDeployed && !isInstalled) {
      return {
        isSwarm: false,
        isDeployed: false,
        needsDownload: true,
        isDownloading,
        label: isDownloading ? 'Downloading...' : 'Download',
        title: 'Download modular companion pack'
      };
    }
    return {
      isSwarm: false,
      isDeployed,
      needsDownload: false,
      isDownloading: false,
      label: isDeployed ? 'Deployed' : 'Deploy',
      title: isDeployed ? 'Click to Recall from Desktop' : 'Deploy onto Desktop'
    };
  }

  render() {
    if (!this.container) return;

    this.themePicker?.destroy();
    const deployState = this._getDeployState();

    this.container.innerHTML = `
      <div class="header-drag-spacer">
        <span id="workspaceName"></span>
        <span id="workspaceShell"></span>
      </div>
      <div class="top-right-capsule" id="topRightCapsule">
        <button
          class="tray-deploy-pill ${deployState.isDeployed ? 'deployed' : ''}"
          id="btnDeployTop"
          type="button"
          title="${deployState.title}"
          aria-label="${deployState.label}"
        >
          <svg class="hud-svg-icon tray-deploy-rocket" id="deployTopRocket" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="rocket"><path fill-rule="evenodd" d="M9.315 7.584C12.195 3.883 16.695 1.5 21.75 1.5a.75.75 0 0 1 .75.75c0 5.056-2.383 9.555-6.084 12.436A6.75 6.75 0 0 1 9.75 22.5a.75.75 0 0 1-.75-.75v-4.131A15.838 15.838 0 0 1 6.382 15H2.25a.75.75 0 0 1-.75-.75 6.75 6.75 0 0 1 7.815-6.666ZM15 6.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z" clip-rule="evenodd"/><path d="M5.26 17.242a.75.75 0 1 0-.897-1.203 5.243 5.243 0 0 0-2.05 5.022.75.75 0 0 0 .625.627 5.243 5.243 0 0 0 5.022-2.051.75.75 0 1 0-1.202-.897 3.744 3.744 0 0 1-3.008 1.51c0-1.23.592-2.323 1.51-3.008Z"/></svg>
          <span class="tray-deploy-dot" id="deployTopDot"></span>
          <span class="tray-deploy-label" id="deployTopBtnText">${deployState.label}</span>
        </button>

        ${HeaderThemes.markup()}

        <button class="tray-capsule-btn win-ctrl-btn" id="btnMinimize" type="button" title="Minimize" aria-label="Minimize">
          <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="minus">
            <path fill-rule="evenodd" d="M4.25 12a.75.75 0 0 1 .75-.75h14a.75.75 0 0 1 0 1.5H5a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/>
          </svg>
        </button>

        <button class="tray-capsule-btn win-ctrl-btn close-btn" id="btnClose" type="button" title="Close" aria-label="Close">
          <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="close">
            <path fill-rule="evenodd" d="M5.47 5.47a.75.75 0 0 1 1.06 0L12 10.94l5.47-5.47a.75.75 0 1 1 1.06 1.06L13.06 12l5.47 5.47a.75.75 0 1 1-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 0 1-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd"/>
          </svg>
        </button>
      </div>
    `;

    this._bindEvents();
    this._syncWorkspace(deployState);
  }

  _syncWorkspace(deployState) {
    if (typeof document === 'undefined') return;
    const page = document.getElementById('workspaceName');
    const target = document.getElementById('workspaceShell');
    if (!page || !target) return;
    const tab = this.app?.currentTab || 'tab-stage';
    const item = typeof RAIL_NAV_ITEMS === 'undefined' ? null : RAIL_NAV_ITEMS.find(item => item.id === tab);
    page.textContent = tab === 'tab-charcard' ? 'Character card' : item?.label || 'Deploy';
    const shell = this._getTargetShell();
    const card = shell && this.app?.cardStore?.getCard?.(shell);
    const name = card?.isCustomized ? card.displayName : shell?.shortName || shell?.name;
    target.textContent = deployState.isSwarm ? 'Swarm' : name || '';
  }

  _bindEvents() {
    if (typeof document === 'undefined' || !document.getElementById) return;

    const btnDeployTop = document.getElementById('btnDeployTop');
    const picker = document.getElementById('themePicker');
    const btnMinimize = document.getElementById('btnMinimize');
    const btnClose = document.getElementById('btnClose');

    if (btnDeployTop && typeof btnDeployTop.addEventListener === 'function') {
      btnDeployTop.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (!this.app) return;
        if (this.app.swarmMode && this.app.currentTab !== 'tab-charcard') {
          const count = (this.app.deployedShells instanceof Set) ? this.app.deployedShells.size : 0;
          if (count > 0 && typeof this.app.recallSwarm === 'function') {
            this.app.recallSwarm();
          } else if (typeof this.app.deployTopSwarm === 'function') {
            this.app.deployTopSwarm();
          }
          return;
        }
        const targetShell = this._getTargetShell();
        if (
          targetShell &&
          this.app.currentTab === 'tab-charcard' &&
          typeof this.app.toggleShellDeployment === 'function'
        ) {
          this.app.toggleShellDeployment(targetShell.id);
        } else if (typeof this.app.toggleCurrentDeployment === 'function') {
          this.app.toggleCurrentDeployment();
        } else if (typeof this.app.toggleDeploy === 'function') {
          this.app.toggleDeploy();
        } else if (targetShell && typeof this.app.toggleShellDeployment === 'function') {
          this.app.toggleShellDeployment(targetShell.id);
        }
      });
    }

    if (picker?.querySelector?.('#btnTrayAppearance')) {
      this.themePicker = HeaderThemes.bind(this.app, picker);
    }

    if (btnMinimize) {
      btnMinimize.addEventListener('click', () => {
        if (typeof window !== 'undefined' && window.ghostShellApi) {
          window.ghostShellApi.minimizeWindow();
        }
      });
    }

    if (btnClose) {
      btnClose.addEventListener('click', () => {
        if (typeof window !== 'undefined' && window.ghostShellApi) {
          window.ghostShellApi.closeWindow();
        }
      });
    }

    const viewportStack = document.getElementById('viewportStack');
    if (this._scrollTarget && this._scrollHandler && typeof this._scrollTarget.removeEventListener === 'function') {
      this._scrollTarget.removeEventListener('scroll', this._scrollHandler);
    }
    this._scrollTarget = viewportStack || null;
    this._scrollHandler = () => {
      this.syncScrollState();
    };
    if (viewportStack && typeof viewportStack.addEventListener === 'function') {
      viewportStack.addEventListener('scroll', this._scrollHandler, { passive: true });
    }
    this.syncScrollState();
  }

  static nextTheme(id) {
    return HeaderThemes.nextTheme(id).id;
  }

  syncScrollState() {
    if (!this.container || !this.container.classList) return;
    const stack = (typeof document !== 'undefined' && typeof document.getElementById === 'function')
      ? document.getElementById('viewportStack')
      : this._scrollTarget;
    const isScrolled = Boolean(stack && Number(stack.scrollTop) > 4);
    if (typeof this.container.classList.toggle === 'function') {
      this.container.classList.toggle('is-scrolled', isScrolled);
    } else if (isScrolled) {
      if (typeof this.container.classList.add === 'function') this.container.classList.add('is-scrolled');
    } else if (typeof this.container.classList.remove === 'function') {
      this.container.classList.remove('is-scrolled');
    }
  }

  _getThemeButtonLabel(themeId) {
    const t = themeId || (this.app && this.app.currentTheme) || 'GOOGLE_LIGHT';
    if (t === 'GOOGLE_LIGHT') return '● Dark';
    if (t === 'GOOGLE_DARK') return '✨ Neon';
    if (t === 'NEON') return '☕ Catppuccin';
    if (t === 'CATPPUCCIN') return '💎 Glass';
    if (t === 'DARK_GLASS' || t === 'PORCELAIN') return HeaderThemes.nextTheme(t).label;
    return '☼ Light';
  }

  setMaximized(isMaximized) {
    this.isMaximized = Boolean(isMaximized);
    if (typeof document !== 'undefined') {
      if (document.body && document.body.classList) {
        document.body.classList.toggle('maximized', this.isMaximized);
        document.body.classList.toggle('window-maximized', this.isMaximized);
      }
      if (typeof document.getElementById === 'function') {
        const legacyMaxBtn = document.getElementById('btnMaximize');
        if (legacyMaxBtn) {
          legacyMaxBtn.textContent = this.isMaximized ? '❐' : '□';
          legacyMaxBtn.title = this.isMaximized ? 'Restore' : 'Maximize';
        }
      }
    }
  }

  update() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const deployState = this._getDeployState();
    this._syncWorkspace(deployState);

    const btnDeployTop = document.getElementById('btnDeployTop');
    const deployTopText = document.getElementById('deployTopBtnText');
    const deployTopRocket = document.getElementById('deployTopRocket');
    if (btnDeployTop) {
      if (btnDeployTop.classList && typeof btnDeployTop.classList.toggle === 'function') {
        btnDeployTop.classList.toggle('deployed', Boolean(deployState.isDeployed));
        btnDeployTop.classList.toggle('needs-download', Boolean(deployState.needsDownload));
        btnDeployTop.classList.toggle('downloading', Boolean(deployState.isDownloading));
      }
      if (typeof btnDeployTop.setAttribute === 'function') {
        btnDeployTop.setAttribute('title', deployState.title);
        btnDeployTop.setAttribute('aria-label', deployState.label);
      } else {
        btnDeployTop.title = deployState.title;
      }
    }
    if (deployTopRocket) {
      deployTopRocket.style.display = deployState.needsDownload ? 'none' : '';
    }
    if (deployTopText) {
      deployTopText.textContent = deployState.label;
    }

    this.themePicker?.update();
    this.syncScrollState();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { HeaderComponent, THEME_MODES };
}
window.HeaderComponent = HeaderComponent;
