/**
 * GhostShell 2.0 — Unified Single Top-Right Tray (`[ ● Deployed  ◐  −  ✕ ]`)
 *
 * Combines the Deploy / Deployed CTA and the Appearance + Window controls into
 * one cohesive floating Liquid-Glass capsule (strictly zero top bar, strictly
 * NO Maximize button):
 *  - `#btnDeployTop`: Primary Deploy / `● Deployed` (or Swarm `● N Deployed` / `Deploy Crew`) pill.
 *  - `#btnTrayAppearance`: Crisp contrast/appearance icon (`◐`) opening the
 *    unified zero-scroll `#themePopover` (Ambient Light switch + 5 Theme pills + Intro).
 *  - `#btnMinimize`: Window minimize icon (`−`).
 *  - `#btnClose`: Window close icon (`✕`).
 */

const THEME_MODES = [
  { id: 'GOOGLE_LIGHT', label: 'Frost Light', swatch: '#5B6CFF' },
  { id: 'GOOGLE_DARK', label: 'Midnight Dark', swatch: '#60A5FA' },
  { id: 'CATPPUCCIN', label: 'Catppuccin', swatch: '#CBA6F7' },
  { id: 'NEON', label: 'Cyber Neon', swatch: '#00F0FF' },
  { id: 'DARK_GLASS', label: 'Dark Glass', swatch: '#38BDF8' }
];

class HeaderComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('headerBar')
      : null;
    this.isMaximized = false;
    this.isThemePopoverOpen = false;
    this._outsideClickHandler = null;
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

    const currentThemeId = (this.app && this.app.currentTheme) || 'GOOGLE_LIGHT';
    const lightingEnabled = !this.app || this.app.lightingEnabled !== false;
    const deployState = this._getDeployState();

    const checkSvg = `<svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M19.916 4.626a.75.75 0 0 1 .208 1.04l-9 13.5a.75.75 0 0 1-1.154.114l-6-6a.75.75 0 0 1 1.06-1.06l5.353 5.353 8.493-12.74a.75.75 0 0 1 1.04-.207Z" clip-rule="evenodd"/></svg>`;
    const themeItemsHtml = THEME_MODES.map(t => {
      const isSelected = t.id === currentThemeId;
      return `
        <button class="theme-popover-item ${isSelected ? 'active' : ''}" data-theme-option="${t.id}" type="button">
          <span class="theme-swatch-dot" style="background-color: ${t.swatch};"></span>
          <span class="theme-popover-label">${t.label}</span>
          <span class="theme-popover-check">${isSelected ? checkSvg : ''}</span>
        </button>
      `;
    }).join('');

    this.container.innerHTML = `
      <div class="header-drag-spacer" aria-hidden="true"></div>
      <div class="top-right-capsule" id="topRightCapsule">
        <button
          class="tray-deploy-pill ${deployState.isDeployed ? 'deployed' : ''}"
          id="btnDeployTop"
          type="button"
          title="${deployState.title}"
          aria-label="${deployState.label}"
        >
          <svg class="hud-svg-icon tray-deploy-rocket" id="deployTopRocket" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M9.315 7.584C12.195 3.883 16.695 1.5 21.75 1.5a.75.75 0 0 1 .75.75c0 5.056-2.383 9.555-6.084 12.436A6.75 6.75 0 0 1 9.75 22.5a.75.75 0 0 1-.75-.75v-4.131A15.838 15.838 0 0 1 6.382 15H2.25a.75.75 0 0 1-.75-.75 6.75 6.75 0 0 1 7.815-6.666ZM15 6.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z" clip-rule="evenodd"/><path d="M5.26 17.242a.75.75 0 1 0-.897-1.203 5.243 5.243 0 0 0-2.05 5.022.75.75 0 0 0 .625.627 5.243 5.243 0 0 0 5.022-2.051.75.75 0 1 0-1.202-.897 3.744 3.744 0 0 1-3.008 1.51c0-1.23.592-2.323 1.51-3.008Z"/></svg>
          <span class="tray-deploy-dot" id="deployTopDot"></span>
          <span class="tray-deploy-label" id="deployTopBtnText">${deployState.label}</span>
        </button>

        <div class="theme-dropdown-anchor">
          <button
            class="tray-capsule-btn appearance-btn ${lightingEnabled ? 'lighting-active' : 'lighting-muted'}"
            id="btnTrayAppearance"
            type="button"
            aria-label="Appearance & Ambient Light"
            title="Appearance & Ambient Light"
          >
            <svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M17 3.34a10 10 0 1 1 -15 8.66l.005 -.324a10 10 0 0 1 14.995 -8.336m-9 1.732a8 8 0 0 0 4.001 14.928l-.001 -16a8 8 0 0 0 -4 1.072"/>
            </svg>
          </button>

          <div class="theme-popover hidden" id="themePopover" role="dialog" aria-label="Appearance">
            <div class="appearance-popover-row">
              <div class="appearance-popover-info">
                <span class="appearance-popover-title">Ambient Light</span>
                <span class="appearance-popover-sub" id="appearanceLightStatus">${lightingEnabled ? 'Soft aura & shadow on' : 'Flat minimal mode'}</span>
              </div>
              <input
                type="checkbox"
                class="styled-checkbox"
                id="lightingToggleBtn"
                ${lightingEnabled ? 'checked' : ''}
                aria-label="Toggle Ambient Light"
              />
            </div>

            <div class="appearance-popover-section-label">Theme</div>
            <div class="appearance-theme-list">
              ${themeItemsHtml}
            </div>

            <button class="appearance-intro-link" id="btnIntroDemoTop" type="button" title="Replay GhostShell Breakout Intro">
              <svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path fill-rule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clip-rule="evenodd"/>
              </svg>
              <span>GhostShell Intro</span>
            </button>
          </div>
        </div>

        <button class="tray-capsule-btn win-ctrl-btn" id="btnMinimize" type="button" title="Minimize" aria-label="Minimize">
          <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M4.25 12a.75.75 0 0 1 .75-.75h14a.75.75 0 0 1 0 1.5H5a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/>
          </svg>
        </button>

        <button class="tray-capsule-btn win-ctrl-btn close-btn" id="btnClose" type="button" title="Close" aria-label="Close">
          <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M5.47 5.47a.75.75 0 0 1 1.06 0L12 10.94l5.47-5.47a.75.75 0 1 1 1.06 1.06L13.06 12l5.47 5.47a.75.75 0 1 1-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 0 1-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd"/>
          </svg>
        </button>
      </div>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    if (typeof document === 'undefined' || !document.getElementById) return;

    const btnDeployTop = document.getElementById('btnDeployTop');
    const btnAppearance = document.getElementById('btnTrayAppearance');
    const themePopover = document.getElementById('themePopover');
    const lightingSwitch = document.getElementById('lightingToggleBtn');
    const btnIntroDemo = document.getElementById('btnIntroDemoTop');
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

    if (btnAppearance && themePopover) {
      btnAppearance.addEventListener('click', (e) => {
        e.stopPropagation();
        this.isThemePopoverOpen = !this.isThemePopoverOpen;
        themePopover.classList.toggle('hidden', !this.isThemePopoverOpen);
        btnAppearance.classList.toggle('popover-open', this.isThemePopoverOpen);
      });
    }

    if (lightingSwitch) {
      lightingSwitch.addEventListener('change', (e) => {
        e.stopPropagation();
        if (this.app && typeof this.app.toggleGlobalLighting === 'function') {
          this.app.toggleGlobalLighting();
        }
      });
    }

    if (this.container && typeof this.container.querySelectorAll === 'function') {
      this.container.querySelectorAll('[data-theme-option]').forEach(optBtn => {
        optBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const chosen = optBtn.getAttribute('data-theme-option');
          if (chosen && this.app && typeof this.app.setTheme === 'function') {
            this.app.setTheme(chosen);
          }
          this.update();
        });
      });
    }

    if (btnIntroDemo) {
      btnIntroDemo.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeThemePopover();
        if (this.app && this.app.tutorialModal) {
          this.app.tutorialModal.show();
        }
      });
    }

    if (this._outsideClickHandler && typeof document.removeEventListener === 'function') {
      document.removeEventListener('click', this._outsideClickHandler);
    }
    this._outsideClickHandler = (ev) => {
      if (!this.isThemePopoverOpen) return;
      if (this.container && typeof this.container.contains === 'function' && this.container.contains(ev.target)) {
        return;
      }
      this.closeThemePopover();
    };
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('click', this._outsideClickHandler);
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
  }

  closeThemePopover() {
    this.isThemePopoverOpen = false;
    if (typeof document === 'undefined' || !document.getElementById) return;
    const themePopover = document.getElementById('themePopover');
    const btnAppearance = document.getElementById('btnTrayAppearance');
    if (themePopover) themePopover.classList.add('hidden');
    if (btnAppearance) btnAppearance.classList.remove('popover-open');
  }

  _getThemeButtonLabel(themeId) {
    const t = themeId || (this.app && this.app.currentTheme) || 'GOOGLE_LIGHT';
    if (t === 'GOOGLE_LIGHT') return '● Dark';
    if (t === 'GOOGLE_DARK') return '✨ Neon';
    if (t === 'NEON') return '☕ Catppuccin';
    if (t === 'CATPPUCCIN') return '💎 Glass';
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
    const currentThemeId = (this.app && this.app.currentTheme) || 'GOOGLE_LIGHT';
    const lightingEnabled = !this.app || this.app.lightingEnabled !== false;
    const deployState = this._getDeployState();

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

    const btnAppearance = document.getElementById('btnTrayAppearance');
    if (btnAppearance) {
      btnAppearance.classList.toggle('lighting-active', lightingEnabled);
      btnAppearance.classList.toggle('lighting-muted', !lightingEnabled);
    }

    const lightingSwitch = document.getElementById('lightingToggleBtn');
    if (lightingSwitch) {
      lightingSwitch.checked = lightingEnabled;
    }

    const lightStatus = document.getElementById('appearanceLightStatus');
    if (lightStatus) {
      lightStatus.textContent = lightingEnabled ? 'Soft aura & shadow on' : 'Flat minimal mode';
    }

    if (this.container && typeof this.container.querySelectorAll === 'function') {
      const checkSvg = `<svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M19.916 4.626a.75.75 0 0 1 .208 1.04l-9 13.5a.75.75 0 0 1-1.154.114l-6-6a.75.75 0 0 1 1.06-1.06l5.353 5.353 8.493-12.74a.75.75 0 0 1 1.04-.207Z" clip-rule="evenodd"/></svg>`;
      this.container.querySelectorAll('[data-theme-option]').forEach(optBtn => {
        const optId = optBtn.getAttribute('data-theme-option');
        const active = optId === currentThemeId;
        optBtn.classList.toggle('active', active);
        const checkEl = optBtn.querySelector('.theme-popover-check');
        if (checkEl) checkEl.innerHTML = active ? checkSvg : '';
      });
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { HeaderComponent, THEME_MODES };
}
window.HeaderComponent = HeaderComponent;
