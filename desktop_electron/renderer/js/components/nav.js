/**
 * GhostShell 2.0 — Full-Height Collapsible Left Navigation Rail (`BottomNavComponent`)
 *
 * Architecture:
 *  - Expanded (`204px`) ↔ Collapsed (`60px`), keyboard shortcut `Ctrl+B`.
 *  - Crisp Lucide `panel-left-close` / `panel-left-open` vector SVG icon (`#btnCollapseRail`) — never `⇄`.
 *  - Primary navigation includes the creation canvas:
 *      1. `Deploy`   (`tab-stage`)
 *      2. `Shelldex` (`tab-shelldex`)
 *      3. Shell Atelier (`tab-studio`)
 *      4. Chat, Profile, Settings and Labs
 *  - Minimal Presence Capsule (`#railProfilePill`) at bottom:
 *      - Left side (`#railProfileInfo` → opens `Profile`): `Your Name` + live micro-context subtitle, strictly ZERO user icon.
 *      - Right side (`#railPresenceShellBtn` → opens active shell's inline `Character Card`):
 *        floating miniature `idle`-animated shell sprite + glowing emerald (deployed) or slate (standby) status dot.
 */

const RailIcons = typeof window !== 'undefined' && window.HudIcons
  ? window.HudIcons : require('./hud_icons.js');

const RAIL_NAV_ITEMS = Object.freeze([
  ['tab-stage', 'Deploy', 'shells'],
  ['tab-shelldex', 'Shelldex', 'shelldex'],
  ['tab-studio', 'Shell Atelier', 'sparkles'],
  ['tab-chat', 'Chat', 'chat'],
  ['tab-profile', 'Profile', 'user'],
  ['tab-settings', 'Settings', 'settings'],
  ['tab-labs', 'Labs', 'labs']
].map(([id, label, icon]) => ({
  id, label, svg: RailIcons.renderHudIcon(icon, icon === 'shells' ? 21 : 18, 'nav-item-svg')
})));

const ICON_PANEL_LEFT_CLOSE = `<svg class="hud-svg-icon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sidebarCollapse"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 3a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h12zm0 2h-9v14h9a1 1 0 0 0 .993 -.883l.007 -.117v-12a1 1 0 0 0 -.883 -.993l-.117 -.007zm-2.293 4.293a1 1 0 0 1 .083 1.32l-.083 .094l-1.292 1.293l1.292 1.293a1 1 0 0 1 .083 1.32l-.083 .094a1 1 0 0 1 -1.32 .083l-.094 -.083l-2 -2a1 1 0 0 1 -.083 -1.32l.083 -.094l2 -2a1 1 0 0 1 1.414 0z"/></svg>`;
const ICON_PANEL_LEFT_OPEN = `<svg class="hud-svg-icon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sidebarExpand"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 3a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h12zm0 2h-9v14h9a1 1 0 0 0 .993 -.883l.007 -.117v-12a1 1 0 0 0 -.883 -.993l-.117 -.007zm-4.387 4.21l.094 .083l2 2a1 1 0 0 1 .083 1.32l-.083 .094l-2 2a1 1 0 0 1 -1.497 -1.32l.083 -.094l1.292 -1.293l-1.292 -1.293a1 1 0 0 1 -.083 -1.32l.083 -.094a1 1 0 0 1 1.32 -.083z"/></svg>`;

class BottomNavComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('bottomNavBar')
      : null;
    this.isCollapsed = true;
  }

  _getPresenceData() {
    const shell = (this.app && typeof this.app.getCurrentShell === 'function')
      ? this.app.getCurrentShell()
      : { id: 'ghostshell_shimeji', name: 'GhostShell', shortName: 'GhostShell', assetDir: 'ghostshell', avatar: 'idle.gif' };

    let userName = 'Captain';
    let bond = 'Co-Pilot';
    if (this.app && this.app.cardStore) {
      const profile = this.app.cardStore.getProfile();
      const card = this.app.cardStore.getCard(shell);
      userName = profile.userName || 'Captain';
      bond = card.effectiveRelationship || profile.relationship || 'Co-Pilot';
    } else if (this.app && this.app.settings && this.app.settings.settings) {
      userName = this.app.settings.settings.user_name || 'Captain';
      bond = this.app.settings.settings.user_relationship || 'Co-Pilot';
    }

    const deployedCount = (this.app && this.app.deployedShells instanceof Set)
      ? this.app.deployedShells.size
      : (this.app && this.app.isDeployed ? 1 : 0);
    const isAnyDeployed = deployedCount > 0;
    const isCurrentDeployed = this.app && typeof this.app.isShellDeployed === 'function'
      ? this.app.isShellDeployed(shell.id)
      : isAnyDeployed;

    let subtitle = `${bond} · Standby`;
    if (this.app && this.app.swarmMode && deployedCount > 1) {
      subtitle = `${deployedCount} Active · Swarm`;
    } else if (isCurrentDeployed) {
      subtitle = `${bond} · ${shell.shortName || shell.name}`;
    } else if (isAnyDeployed) {
      subtitle = `${deployedCount} Active · Desktop`;
    }

    const idleSprite = (typeof window !== 'undefined' && typeof window.getHoverIdleSpriteInfo === 'function')
      ? window.getHoverIdleSpriteInfo(shell)
      : {
          url: (typeof window !== 'undefined' && typeof window.getShellAssetBasePath === 'function')
            ? `${window.getShellAssetBasePath(shell)}/idle.gif`
            : `../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`,
          is24FpsStrip: false,
          is12FpsStrip: false
        };

    return {
      shell,
      userName,
      subtitle,
      isDeployed: isAnyDeployed,
      idleSprite
    };
  }

  render() {
    if (!this.container) return;

    const currentTab = (this.app && this.app.currentTab) || 'tab-stage';
    const effectiveNavTab = currentTab === 'tab-charcard'
      ? ((this.app && this.app.charCardReturnTab) || 'tab-stage')
      : currentTab;
    const presence = this._getPresenceData();

    const stripClass = presence.idleSprite.is24FpsStrip
      ? 'sprite-strip-24fps'
      : (presence.idleSprite.is12FpsStrip
          ? 'sprite-strip-12fps'
          : (presence.idleSprite.is10FpsStrip
              ? 'sprite-strip-10fps'
              : (presence.idleSprite.is8FpsStrip ? 'sprite-strip-8fps' : '')));

    if (this.container.classList) {
      this.container.classList.toggle('collapsed', this.isCollapsed);
    }

    const navHtml = RAIL_NAV_ITEMS.map(t => {
      const isActive = effectiveNavTab === t.id;
      return `
        <button class="nav-pill-btn ${isActive ? 'active' : ''}" data-tab="${t.id}" type="button" title="${t.label}" aria-label="${t.label}" aria-current="${isActive ? 'page' : 'false'}">
          <span class="nav-icon-wrap">${t.svg}</span>
          <span class="nav-label">${t.label}</span>
          <span class="nav-active-dot"></span>
        </button>
      `;
    }).join('');

    const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent || '');
    const toggleShortcutLabel = isMac ? '⌘B' : 'Ctrl+B';

    this.container.innerHTML = `
      <div class="rail-brand-header">
        <div class="rail-brand-identity" id="railBrandIdentity" data-shell-control>
          <span class="rail-brand-glyph" aria-hidden="true">
            ${RailIcons.renderGhostShellLogo(26)}
          </span>
          <span class="rail-brand-text">GhostShell</span>
        </div>
        <button
          class="rail-collapse-btn"
          id="btnCollapseRail"
          aria-expanded="${!this.isCollapsed}"
          type="button"
          aria-label="${this.isCollapsed ? `Expand sidebar (${toggleShortcutLabel})` : `Collapse sidebar (${toggleShortcutLabel})`}"
          title="${this.isCollapsed ? `Expand sidebar (${toggleShortcutLabel})` : `Collapse sidebar (${toggleShortcutLabel})`}"
        >
          ${this.isCollapsed ? ICON_PANEL_LEFT_OPEN : ICON_PANEL_LEFT_CLOSE}
        </button>
      </div>

      <div class="rail-nav-stack">
        ${navHtml}
      </div>

      <div class="rail-presence-capsule" id="railProfilePill">
        <button class="rail-presence-user" id="railProfileInfo" type="button" title="Edit Profile">
          <span class="rail-presence-name" id="railUserName">${this._escape(presence.userName)}</span>
          <span class="rail-presence-sub" id="railUserSub">${this._escape(presence.subtitle)}</span>
        </button>
        <button
          class="rail-presence-shell"
          id="railPresenceShellBtn"
          type="button"
          title="${this._escape(presence.shell.name)} · Edit Character Card"
        >
          <img
            src="${presence.idleSprite.url}"
            alt="${this._escape(presence.shell.shortName || presence.shell.name)}"
            class="rail-mini-shell-img ${stripClass}"
            id="railMiniShellImg"
          />
          <span class="rail-presence-dot ${presence.isDeployed ? 'deployed' : 'standby'}" id="railPresenceDot"></span>
        </button>
      </div>
    `;

    this._bindEvents();
  }

  _escape(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  _bindEvents() {
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;

    this.container.querySelectorAll('.nav-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tabId = btn.getAttribute('data-tab');
        if (this.app && typeof this.app.switchTab === 'function') {
          this.app.switchTab(tabId);
        }
      });
    });

    const collapseBtn = this.container.querySelector ? this.container.querySelector('#btnCollapseRail') : null;
    if (collapseBtn) {
      collapseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleCollapsed();
      });
    }

    const profileBtn = this.container.querySelector ? this.container.querySelector('#railProfileInfo') : null;
    if (profileBtn) {
      profileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.app && typeof this.app.switchTab === 'function') {
          this.app.switchTab('tab-profile');
        }
      });
    }

    const miniShellBtn = this.container.querySelector ? this.container.querySelector('#railPresenceShellBtn') : null;
    if (miniShellBtn) {
      miniShellBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(this.app.currentShellId);
        } else if (this.app && this.app.dossierModal) {
          this.app.dossierModal.show(this.app.getCurrentShell());
        }
      });
    }

    const miniImg = this.container.querySelector ? this.container.querySelector('#railMiniShellImg') : null;
    if (miniImg) {
      const ticker = (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function')
        ? window.getSharedSpriteStripTicker()
        : null;
      if (ticker && miniImg.classList && (
        miniImg.classList.contains('sprite-strip-24fps') ||
        miniImg.classList.contains('sprite-strip-12fps') ||
        miniImg.classList.contains('sprite-strip-10fps') ||
        miniImg.classList.contains('sprite-strip-8fps')
      )) {
        ticker.registerElement(miniImg);
      }
      miniImg.onerror = () => {
        const shell = (this.app && typeof this.app.getCurrentShell === 'function') ? this.app.getCurrentShell() : null;
        const dir = (shell && shell.assetDir) || 'ghostshell';
        miniImg.classList.remove('sprite-strip-24fps', 'sprite-strip-12fps', 'sprite-strip-10fps', 'sprite-strip-8fps');
        if (ticker) ticker.releaseElement(miniImg);
        miniImg.src = (typeof window !== 'undefined' && typeof window.getShellAssetBasePath === 'function')
          ? `${window.getShellAssetBasePath(shell || dir)}/idle.gif`
          : `../../assets/characters/${dir}/idle.gif`;
      };
    }
  }

  toggleCollapsed(forceState) {
    this.isCollapsed = typeof forceState === 'boolean' ? forceState : !this.isCollapsed;
    if (this.container && this.container.classList) {
      this.container.classList.toggle('collapsed', this.isCollapsed);
    }
    const collapseBtn = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('btnCollapseRail')
      : null;
    if (collapseBtn) {
      collapseBtn.innerHTML = this.isCollapsed ? ICON_PANEL_LEFT_OPEN : ICON_PANEL_LEFT_CLOSE;
      const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent || '');
      const shortcutLabel = isMac ? '⌘B' : 'Ctrl+B';
      const tip = this.isCollapsed ? `Expand sidebar (${shortcutLabel})` : `Collapse sidebar (${shortcutLabel})`;
      collapseBtn.setAttribute('title', tip);
      collapseBtn.setAttribute('aria-expanded', String(!this.isCollapsed));
      collapseBtn.setAttribute('aria-label', tip);
    }
    if (this.app && this.app.settings && typeof this.app.settings.saveSetting === 'function') {
      this.app.settings.saveSetting('rail_collapsed', this.isCollapsed);
    }
  }

  updateActiveTab(_tabId) {
    this.update();
  }

  updatePresence() {
    this.update();
  }

  update() {
    if (!this.container || typeof this.container.querySelectorAll !== 'function') return;
    const currentTab = (this.app && this.app.currentTab) || 'tab-stage';
    const effectiveNavTab = currentTab === 'tab-charcard'
      ? ((this.app && this.app.charCardReturnTab) || 'tab-stage')
      : currentTab;

    this.container.querySelectorAll('.nav-pill-btn').forEach(btn => {
      const isMatch = btn.getAttribute('data-tab') === effectiveNavTab;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-current', isMatch ? 'page' : 'false');
    });

    const presence = this._getPresenceData();
    if (typeof document !== 'undefined' && document.getElementById) {
      const nameEl = document.getElementById('railUserName');
      const subEl = document.getElementById('railUserSub');
      const dotEl = document.getElementById('railPresenceDot');
      const imgEl = document.getElementById('railMiniShellImg');
      const shellBtn = document.getElementById('railPresenceShellBtn');

      if (nameEl) nameEl.textContent = presence.userName;
      if (subEl) subEl.textContent = presence.subtitle;
      if (dotEl) {
        dotEl.classList.toggle('deployed', presence.isDeployed);
        dotEl.classList.toggle('standby', !presence.isDeployed);
      }
      if (shellBtn) {
        shellBtn.setAttribute('title', `${presence.shell.name} · Edit Character Card`);
      }
      if (imgEl) {
        imgEl.classList.remove('sprite-strip-24fps', 'sprite-strip-12fps', 'sprite-strip-10fps', 'sprite-strip-8fps');
        if (presence.idleSprite.is24FpsStrip) imgEl.classList.add('sprite-strip-24fps');
        else if (presence.idleSprite.is12FpsStrip) imgEl.classList.add('sprite-strip-12fps');
        else if (presence.idleSprite.is10FpsStrip) imgEl.classList.add('sprite-strip-10fps');
        else if (presence.idleSprite.is8FpsStrip) imgEl.classList.add('sprite-strip-8fps');
        if (imgEl.getAttribute('src') !== presence.idleSprite.url) {
          imgEl.src = presence.idleSprite.url;
        }
      }
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { BottomNavComponent, RAIL_NAV_ITEMS };
}
window.BottomNavComponent = BottomNavComponent;
