/**
 * Elevated Liquid-Paper Main Dashboard Context Menu Component
 * Spawns on right-click on Wardrobe companion cards or Stage Pedestal mascot.
 * Shares the theme picker’s elevated paper surface and workspace icons.
 */

const DashboardIcons = typeof HudIcons !== 'undefined' ? HudIcons : require('./hud_icons.js');

class DashboardContextMenu {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined') ? document.getElementById('dashboardContextMenu') : null;
    this.currentShell = null;
    this.isOpen = false;

    if (typeof document !== 'undefined') {
      this._ensureContainer();
      this._bindGlobalEvents();
    }
  }

  _ensureContainer() {
    if (!this.container && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      this.container = document.getElementById('dashboardContextMenu');
      if (!this.container && typeof document.createElement === 'function') {
        this.container = document.createElement('div');
        this.container.id = 'dashboardContextMenu';
        this.container.className = 'dashboard-context-menu';
        this.container.style.display = 'none';
        if (document.body && typeof document.body.appendChild === 'function') {
          document.body.appendChild(this.container);
        }
      }
    }
  }

  _bindGlobalEvents() {
    if (typeof document === 'undefined') return;

    // Prevent default context menu on the context menu itself
    if (this.container) {
      this.container.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    }

    // Dismiss on click outside
    document.addEventListener('click', (e) => {
      if (this.isOpen && this.container && !this.container.contains(e.target)) {
        this.hide();
      }
    });

    // Dismiss on right-click outside cards or stage mascot
    document.addEventListener('contextmenu', (e) => {
      if (
        this.isOpen &&
        !e.target.closest('.pastel-shell-card') &&
        !e.target.closest('[data-select-shell]') &&
        !e.target.closest('[data-select-fleet-shell]') &&
        !e.target.closest('#stageMascot') &&
        !this.container.contains(e.target)
      ) {
        e.preventDefault();
        this.hide();
      }
    });

    // Dismiss on Escape or Shortcut Key Dispatch
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (!this.isOpen) return;
        if (e.key === 'Escape') {
          this.hide();
          return;
        }
        if (e.key && e.key.toUpperCase() === 'L' && this.currentShell) {
          e.preventDefault();
          this.dispatchAction('toggle_shell_lighting', this.currentShell);
          this.hide();
        }
      });

      // Dismiss on wheel outside menu
      window.addEventListener('wheel', (e) => {
        if (this.isOpen && this.container && !this.container.contains(e.target)) {
          this.hide();
        }
      }, { passive: true, capture: true });

      // Dismiss on scroll outside menu
      window.addEventListener('scroll', (e) => {
        if (this.isOpen && this.container && !this.container.contains(e.target)) {
          this.hide();
        }
      }, true);
    }
  }

  /**
   * Pure clamping function for main dashboard context menu
   */
  static clampPosition(x, y, menuWidth = 230, menuHeight = 240, screenWidth = 1140, screenHeight = 748, padding = 12) {
    const maxX = Math.max(padding, screenWidth - menuWidth - padding);
    const maxY = Math.max(padding, screenHeight - menuHeight - padding);
    const clampedX = Math.max(padding, Math.min(x, maxX));
    const clampedY = Math.max(padding, Math.min(y, maxY));
    return { x: clampedX, y: clampedY };
  }

  /**
   * Generates dynamic action list based on shell deployment status
   */
  getActionList(shell, isDeployed = false, options = {}) {
    const actions = [
      {
        id: 'toggle_deploy',
        label: isDeployed ? 'Recall from Desktop' : 'Deploy to Desktop',
        icon: isDeployed ? 'recall' : 'deploy',
        danger: isDeployed,
        sub: isDeployed ? 'Bring this shell back' : 'Let this shell roam'
      },
      {
        id: 'dossier',
        label: 'View Character Dossier',
        icon: 'user',
        sub: 'Lore, quotes & special actions'
      },
      {
        id: 'stage',
        label: 'Set as Active Stage Mascot',
        icon: 'sparkles',
        sub: 'Show this shell on stage'
      },
      {
        id: 'chat',
        label: 'Open Conversational Terminal',
        icon: 'chat',
        sub: 'Chat with this shell'
      }
    ];

    if (options && options.includeLighting) {
      const shellId = shell ? shell.id : null;
      const isShellLit = (this.app && typeof this.app.isShellLightingEnabled === 'function')
        ? this.app.isShellLightingEnabled(shellId)
        : (!this.app || this.app.lightingEnabled !== false);
      actions.splice(1, 0, {
        id: 'toggle_shell_lighting',
        label: isShellLit ? 'Turn Off Shell Lighting' : 'Turn On Shell Lighting',
        icon: isShellLit ? 'moon' : 'sun',
        sub: isShellLit ? 'Hide glow and shadow' : 'Show glow and shadow',
        shortcut: 'L'
      });
    }

    return actions;
  }

  /**
   * Dispatches dashboard context action
   */
  dispatchAction(actionId, shell) {
    if (!shell || !this.app) return false;

    switch (actionId) {
      case 'toggle_deploy':
        this.app.toggleShellDeployment(shell.id);
        return true;

      case 'toggle_shell_lighting':
      case 'shell_lighting':
        if (typeof this.app.toggleShellLighting === 'function') {
          this.app.toggleShellLighting(shell.id);
        } else if (typeof this.app.toggleLighting === 'function') {
          this.app.toggleLighting();
        }
        return true;

      case 'dossier':
        this.app.selectShell(shell.id);
        if (this.app.wardrobe && this.app.wardrobe.dossierModal) {
          this.app.wardrobe.dossierModal.show(shell);
        }
        return true;

      case 'stage':
        this.app.selectShell(shell.id);
        this.app.switchTab('tab-stage');
        return true;

      case 'chat':
        this.app.selectShell(shell.id);
        this.app.switchTab('tab-chat');
        return true;

      default:
        return false;
    }
  }

  show(clientX, clientY, shell) {
    this._ensureContainer();
    if (!this.container || !shell) return;

    this.currentShell = shell;
    const isDeployed = this.app ? this.app.isShellDeployed(shell.id) : false;
    const actions = this.getActionList(shell, isDeployed, { includeLighting: true });

    const avatarSrc = shell.avatar || (shell.assetDir
      ? `../../assets/characters/${shell.assetDir}/idle.gif`
      : '../../assets/characters/ghostshell/preview.png');

    const size = this.app?.shellSizes?.get(shell.id) ?? 0.5;
    const controls = this.app?.setShellScale ? `
      <div class="card-shell-sizes" role="group" aria-label="Size for this shell only">
        <span>Size</span>
        ${[75, 100, 145].map(percent =>
          `<button type="button" data-size="${percent}" aria-pressed="${Math.abs(size - percent/200) < .001}">${percent}%</button>`
        ).join('')}
      </div>` : '';
    this.container.innerHTML = `
      <div class="dashboard-context-header">
        <div class="dashboard-context-avatar-circle">
          <img src="${avatarSrc}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${shell.name || 'Companion'}" class="dashboard-context-avatar" />
        </div>
        <div class="dashboard-context-titles">
          <div class="dashboard-context-name">${shell.name || 'Companion'}</div>
          <div class="dashboard-context-sub">${shell.category || 'Embodied AI'}</div>
        </div>
      </div>
      ${controls}
      <div class="dashboard-context-items">
        ${actions.map(act => `
          <button type="button" class="dashboard-context-item ${act.danger ? 'danger-item' : ''}" data-action="${act.id}">
            <span class="dashboard-item-icon">${DashboardIcons.renderHudIcon(act.icon, 17)}</span>
            <span class="dashboard-item-text">
              <span class="dashboard-item-label">${act.label}</span>
              <span class="dashboard-item-sub">${act.sub}</span>
            </span>
          </button>
        `).join('')}
      </div>
    `;

    this.container.style.display = 'flex';
    this.isOpen = true;

    const winW = (typeof window !== 'undefined') ? window.innerWidth : 1180;
    const winH = (typeof window !== 'undefined') ? window.innerHeight : 780;
    const menuW = this.container.offsetWidth || 230;
    const menuH = this.container.offsetHeight || 295;

    const clamped = DashboardContextMenu.clampPosition(clientX, clientY, menuW, menuH, winW, winH, 12);
    this.container.style.left = `${clamped.x}px`;
    this.container.style.top = `${clamped.y}px`;

    if (controls) this.container.querySelectorAll('.card-shell-sizes button').forEach(button => {
      button.addEventListener('click', e => {
        e.stopPropagation();
        this.app.setShellScale(shell.id, Number(button.dataset.size) / 200);
        this.hide();
      });
    });
    const items = this.container.querySelectorAll('.dashboard-context-item');
    items.forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const actId = item.getAttribute('data-action');
        this.dispatchAction(actId, this.currentShell);
        this.hide();
      });
    });
  }

  hide() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.container) {
      this.container.style.display = 'none';
    }
    this.currentShell = null;
  }
}

if (typeof module !== 'undefined') {
  module.exports = { DashboardContextMenu };
}
