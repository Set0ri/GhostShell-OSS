/**
 * GhostShell 2.0 — Full-Height Collapsible Left Navigation Rail (`BottomNavComponent`)
 *
 * Architecture:
 *  - Expanded (`204px`) ↔ Collapsed (`60px`), keyboard shortcut `Ctrl+B`.
 *  - Crisp Lucide `panel-left-close` / `panel-left-open` vector SVG icon (`#btnCollapseRail`) — never `⇄`.
 *  - 6 1-word primary navigation items:
 *      1. `Deploy`   (`tab-stage`)
 *      2. `Shelldex` (`tab-shelldex`)
 *      3. `Chat`     (`tab-chat`)
 *      4. `Profile`  (`tab-profile`)
 *      5. `Settings` (`tab-settings`)
 *      6. `Labs`     (`tab-labs`)
 *  - Minimal Presence Capsule (`#railProfilePill`) at bottom:
 *      - Left side (`#railProfileInfo` → opens `Profile`): `Your Name` + live micro-context subtitle, strictly ZERO user icon.
 *      - Right side (`#railPresenceShellBtn` → opens active shell's inline `Character Card`):
 *        floating miniature `idle`-animated shell sprite + glowing emerald (deployed) or slate (standby) status dot.
 */

const RAIL_NAV_ITEMS = Object.freeze([
  {
    id: 'tab-stage',
    label: 'Deploy',
    svg: `<svg class="nav-item-svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="deploy"><path d="M11.644 1.59a.75.75 0 0 1 .712 0l9.75 5.25a.75.75 0 0 1 0 1.32l-9.75 5.25a.75.75 0 0 1-.712 0l-9.75-5.25a.75.75 0 0 1 0-1.32l9.75-5.25Z"/><path d="m3.265 10.602 7.668 4.129a2.25 2.25 0 0 0 2.134 0l7.668-4.13 1.37.739a.75.75 0 0 1 0 1.32l-9.75 5.25a.75.75 0 0 1-.71 0l-9.75-5.25a.75.75 0 0 1 0-1.32l1.37-.738Z"/><path d="m10.933 19.231-7.668-4.13-1.37.739a.75.75 0 0 0 0 1.32l9.75 5.25c.221.12.489.12.71 0l9.75-5.25a.75.75 0 0 0 0-1.32l-1.37-.738-7.668 4.13a2.25 2.25 0 0 1-2.134-.001Z"/></svg>`
  },
  {
    id: 'tab-shelldex',
    label: 'Shelldex',
    svg: `<svg class="nav-item-svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="shelldex"><path d="M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z"/></svg>`
  },
  {
    id: 'tab-chat',
    label: 'Chat',
    svg: `<svg class="nav-item-svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="chat"><path fill-rule="evenodd" d="M4.804 21.644A6.707 6.707 0 0 0 6 21.75a6.721 6.721 0 0 0 3.583-1.029c.774.182 1.584.279 2.417.279 5.322 0 9.75-3.97 9.75-9 0-5.03-4.428-9-9.75-9s-9.75 3.97-9.75 9c0 2.409 1.025 4.587 2.674 6.192.232.226.277.428.254.543a3.73 3.73 0 0 1-.814 1.686.75.75 0 0 0 .44 1.223ZM8.25 10.875a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25ZM10.875 12a1.125 1.125 0 1 1 2.25 0 1.125 1.125 0 0 1-2.25 0Zm4.875-1.125a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'tab-profile',
    label: 'Profile',
    svg: `<svg class="nav-item-svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="user"><path fill-rule="evenodd" d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'tab-settings',
    label: 'Settings',
    svg: `<svg class="nav-item-svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sliders"><path d="M17 15c1.306 0 2.418 .835 2.83 2h.17a1 1 0 0 1 0 2h-.171a3.001 3.001 0 0 1 -5.658 0h-10.171a1 1 0 0 1 0 -2h10.173c.41 -1.165 1.52 -2 2.827 -2m-9 -6c1.306 0 2.418 .835 2.83 2h9.17a1 1 0 0 1 0 2h-9.171a3.001 3.001 0 0 1 -5.658 0h-1.171a1 1 0 0 1 0 -2h1.173c.41 -1.165 1.52 -2 2.827 -2m6 -6c1.306 0 2.418 .835 2.83 2h3.17a1 1 0 0 1 0 2h-3.171a3.001 3.001 0 0 1 -5.658 0h-7.171a1 1 0 1 1 0 -2h7.173c.41 -1.165 1.52 -2 2.827 -2"/></svg>`
  },
  {
    id: 'tab-labs',
    label: 'Labs',
    svg: `<svg class="nav-item-svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="labs"><path fill-rule="evenodd" d="M10.5 3.798v5.02a3 3 0 0 1-.879 2.121l-2.377 2.377a9.845 9.845 0 0 1 5.091 1.013 8.315 8.315 0 0 0 5.713.636l.285-.071-3.954-3.955a3 3 0 0 1-.879-2.121v-5.02a23.614 23.614 0 0 0-3 0Zm4.5.138a.75.75 0 0 0 .093-1.495A24.837 24.837 0 0 0 12 2.25a25.048 25.048 0 0 0-3.093.191A.75.75 0 0 0 9 3.936v4.882a1.5 1.5 0 0 1-.44 1.06l-6.293 6.294c-1.62 1.621-.903 4.475 1.471 4.88 2.686.46 5.447.698 8.262.698 2.816 0 5.576-.239 8.262-.697 2.373-.406 3.092-3.26 1.47-4.881L15.44 9.879A1.5 1.5 0 0 1 15 8.818V3.936Z" clip-rule="evenodd"/></svg>`
  }
]);

const ICON_PANEL_LEFT_CLOSE = `<svg class="hud-svg-icon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sidebarCollapse"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 3a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h12zm0 2h-9v14h9a1 1 0 0 0 .993 -.883l.007 -.117v-12a1 1 0 0 0 -.883 -.993l-.117 -.007zm-2.293 4.293a1 1 0 0 1 .083 1.32l-.083 .094l-1.292 1.293l1.292 1.293a1 1 0 0 1 .083 1.32l-.083 .094a1 1 0 0 1 -1.32 .083l-.094 -.083l-2 -2a1 1 0 0 1 -.083 -1.32l.083 -.094l2 -2a1 1 0 0 1 1.414 0z"/></svg>`;
const ICON_PANEL_LEFT_OPEN = `<svg class="hud-svg-icon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sidebarExpand"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 3a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h12zm0 2h-9v14h9a1 1 0 0 0 .993 -.883l.007 -.117v-12a1 1 0 0 0 -.883 -.993l-.117 -.007zm-4.387 4.21l.094 .083l2 2a1 1 0 0 1 .083 1.32l-.083 .094l-2 2a1 1 0 0 1 -1.497 -1.32l.083 -.094l1.292 -1.293l-1.292 -1.293a1 1 0 0 1 -.083 -1.32l.083 -.094a1 1 0 0 1 1.32 -.083z"/></svg>`;

const RAIL_BRAND_LOGO_SVG = [
  '<svg class="ghostshell-brand-mark-svg" width="26" height="26" viewBox="0 0 1000 1000" aria-hidden="true" data-shell-icon="logo">',
  '<rect x="0" y="0" width="1000" height="1000" rx="210" fill="#222631"/>',
  '<g transform="translate(116 125) scale(0.75)">',
  '<path fill="#28292D" d="M764.68 293.69C764.68 337.97 710.37 376.35 631.03 395.24L631.03 428.69C631.03 490.38 581.03 540.38 519.34 540.38C457.66 540.38 407.66 490.38 407.66 428.69L407.66 395.24C328.31 376.35 274.01 337.97 274.01 293.69C274.01 262.69 300.64 234.58 343.84 214.02L343.84 219.75C387.62 198.49 450.05 185.2 519.34 185.2C588.64 185.2 651.07 198.49 694.85 219.75L694.85 214.02C738.05 234.58 764.68 262.69 764.68 293.69Z"/>',
  '<path fill="#338F78" d="M837.72 591.03C847.48 699.67 791.76 805.11 691.82 864.46C586.72 926.87 451.97 926.87 346.87 864.46C246.93 805.11 191.21 699.67 200.97 591.03C214.49 742.86 351.87 862.17 519.34 862.17C686.82 862.17 824.2 742.86 837.72 591.03Z"/>',
  '<path fill="#37B396" d="M792.44 290.3L835.68 574.19C836.69 580.83 837.45 587.46 837.97 594.08C826.05 747.37 687.95 868.31 519.34 868.31C350.74 868.31 212.63 747.37 200.71 594.08C201.23 587.46 202 580.83 203.01 574.19L246.25 290.3C252.59 248.62 289.33 212.08 343.84 187.05L343.84 219.75C303.94 239.13 279.53 265.12 279.53 293.69C279.53 333.9 327.87 368.99 399.68 387.73L399.68 388.15C400.54 388.15 401.38 388.23 402.2 388.38Q402.98 388.58 403.76 388.78C409.23 390.51 413.18 395.61 413.18 401.65L413.18 428.69C413.18 487.33 460.71 534.86 519.34 534.86C577.98 534.86 625.51 487.33 625.51 428.69L625.51 401.65C625.51 395.61 629.46 390.51 634.92 388.78Q635.71 388.58 636.49 388.38C637.31 388.23 638.15 388.15 639.01 388.15L639.01 387.73C710.82 368.99 759.16 333.9 759.16 293.69C759.16 265.12 734.75 239.13 694.85 219.75L694.85 187.05C749.36 212.08 786.09 248.62 792.44 290.3Z"/>',
  '<path fill="#37B396" d="M206.23 360.12C163.61 353.63 123.8 382.92 117.31 425.53C110.82 468.15 140.11 507.96 182.73 514.45ZM832.46 360.12C875.07 353.63 914.88 382.92 921.38 425.53C927.87 468.15 898.58 507.96 855.96 514.45Z"/>',
  '<path fill="#37B396" d="M179.95 541.96L140.08 674.27C134.25 673.41 128.15 673.67 122.07 675.22C97.51 681.47 82.67 706.45 88.93 731.01L96.98 762.63C97.98 766.57 99.47 770.26 101.36 773.65C96.34 796.7 75.82 813.97 51.26 813.97C22.95 813.97 0 791.01 0 762.7C0 760.4 0.15 758.13 0.45 755.9C11.89 659.79 46.98 568.16 102.39 489.15C118.26 517.26 146.62 537.38 179.95 541.96ZM112.71 724.95C109.81 713.53 116.71 701.91 128.13 699C139.55 696.09 151.17 703 154.08 714.42L162.13 746.03C165.04 757.46 158.14 769.07 146.71 771.98C135.29 774.89 123.67 767.99 120.77 756.57ZM858.74 541.96L898.61 674.27C904.44 673.41 910.54 673.67 916.62 675.22C941.18 681.47 956.02 706.45 949.76 731.01L941.71 762.63C940.71 766.57 939.22 770.26 937.33 773.65C942.35 796.7 962.87 813.97 987.42 813.97C1015.74 813.97 1038.69 791.01 1038.69 762.7C1038.69 760.4 1038.54 758.13 1038.24 755.9C1026.8 659.79 991.71 568.16 936.3 489.15C920.43 517.26 892.06 537.38 858.74 541.96ZM925.97 724.95C928.88 713.53 921.98 701.91 910.56 699C899.14 696.09 887.52 703 884.61 714.42L876.56 746.03C873.65 757.46 880.55 769.07 891.97 771.98C903.4 774.89 915.01 767.99 917.92 756.57Z"/>',
  '<path fill="#37B396" d="M286.77 855.55C300.7 867.26 315.76 878.01 331.88 887.65C360.93 905.02 392.07 917.98 424.23 926.51L424.23 927.83L411.08 966.13C403.98 986.78 384.34 1000.47 362.51 999.99C340.68 999.5 321.67 984.95 315.5 964L286.77 866.47L286.77 855.55ZM751.92 855.55C737.99 867.26 722.93 878.01 706.81 887.65C677.76 905.02 646.62 917.98 614.46 926.51L614.46 927.83L627.61 966.13C634.71 986.78 654.35 1000.47 676.18 999.99C698.01 999.5 717.02 984.95 723.19 964L751.92 866.47L751.92 855.55Z"/>',
  '<path fill="#FEFEFE" d="M371.46 147.89C371.46 66.21 437.67 0 519.34 0C601.02 0 667.23 66.21 667.23 147.89L667.23 322.78C667.23 337.69 656.52 349.78 643.3 349.78C615.07 349.78 615.07 312.96 586.85 312.96C553.09 312.96 553.09 374.32 519.34 374.32C485.59 374.32 485.59 312.96 451.84 312.96C423.62 312.96 423.62 349.78 395.39 349.78C382.17 349.78 371.46 337.69 371.46 322.78Z"/>',
  '<path fill="#28292D" d="M444.11 134.7C444.11 122.83 453.73 113.22 465.59 113.22C477.45 113.22 487.07 122.83 487.07 134.7L487.07 163.78C487.07 175.64 477.45 185.26 465.59 185.26C453.73 185.26 444.11 175.64 444.11 163.78ZM551.62 134.7C551.62 122.83 561.24 113.22 573.1 113.22C584.96 113.22 594.58 122.83 594.58 134.7L594.58 163.78C594.58 175.64 584.96 185.26 573.1 185.26C561.24 185.26 551.62 175.64 551.62 163.78Z"/>',
  '</g>',
  '</svg>'
].join('');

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
            ${(typeof window !== 'undefined' && window.HudIcons && typeof window.HudIcons.renderGhostShellLogo === 'function') ? window.HudIcons.renderGhostShellLogo(26) : RAIL_BRAND_LOGO_SVG}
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
