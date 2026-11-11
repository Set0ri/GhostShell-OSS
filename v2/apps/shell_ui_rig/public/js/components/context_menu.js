/**
 * GhostNShell 2.0 — L7 Right-Click / Long-Press Context Menu (`context_menu.js`)
 *
 * Fixes both context-menu hazards identified in the Shell UI audit:
 * 1. Measures real `offsetWidth` & `offsetHeight` post-mount before clamping inside `SafeViewport`
 *    so the menu never overflows the bottom or right monitor edge.
 * 2. Scopes single-key shortcuts strictly to when the menu is open (or an explicit companion's
 *    rail is open with zero focused inputs) and NEVER binds `Backspace -> dismiss`.
 * 3. Includes `Dismiss All Companions` whenever 2+ companions are active on stage.
 */

import { filledIcon, icon } from '../icons.js';

export const SCOPED_SHORTCUT_MAP = Object.freeze({
  t: 'open_talk',
  v: 'open_vision',
  s: 'open_controls',
  d: 'toggle_dnd',
  m: 'toggle_hover_modal',
  w: 'walk',
  k: 'climb',
  j: 'jump',
  z: 'snooze',
  p: 'pin',
  c: 'center',
  l: 'lighting',
});

export class ContextMenuView {
  /**
   * @param {HTMLElement} mountLayer
   * @param {(companionId: number, cmd: string) => void} onCommand
   */
  constructor(mountLayer, onCommand) {
    this.mountLayer = mountLayer;
    this.onCommand = onCommand;
    this.menuEl = null;
    this.targetCompanionId = null;

    this._onWindowPointerDown = (e) => {
      if (this.menuEl && (!e.target?.closest || !e.target.closest('.shell-context-menu'))) {
        this.close();
      }
    };

    window.addEventListener('pointerdown', this._onWindowPointerDown);
  }

  isOpen() {
    return Boolean(this.menuEl);
  }

  /**
   * Opens context menu at `(stageX, stageY)` inside `safeViewport` using real post-mount size.
   * @param {Object} params
   * @param {number} params.companionId
   * @param {string} params.name
   * @param {number} params.totalCompanions
   * @param {number} params.stageX
   * @param {number} params.stageY
   * @param {import('../types.js').SafeViewport} params.safeViewport
   * @param {boolean} [params.hoverModalEnabled=true]
   * @param {boolean} [params.doNotDisturb=false]
   * @param {boolean} [params.isSnoozed=false]
   */
  open({
    companionId,
    name,
    totalCompanions,
    stageX,
    stageY,
    safeViewport,
    hoverModalEnabled = true,
    doNotDisturb = false,
    isSnoozed = false,
  }) {
    this.close();
    this.targetCompanionId = companionId;

    const hoverOn = hoverModalEnabled !== false;
    const dndOn = Boolean(doNotDisturb);
    const sleeping = Boolean(isSnoozed);
    const menu = document.createElement('div');
    menu.className = 'shell-context-menu';
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());

    menu.innerHTML = `
      <div class="ctx-head">
        <span class="ctx-title">${this.escapeHtml(name)}</span>
        <span class="ctx-tag">#${companionId}</span>
      </div>
      <div class="ctx-group-label">Interact</div>
      <button type="button" class="ctx-item-btn" data-ctx="open_talk">
        <span>${icon('messageCircle', 14)} Open Talk Bar</span>
        <kbd>T</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="open_controls">
        <span>${icon('sliders', 14)} Open Button Tray</span>
        <kbd>S</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="toggle_dnd">
        <span>${icon(dndOn ? 'bellOff' : 'bell', 14)} Do Not Disturb: ${dndOn ? 'ON' : 'OFF'}</span>
        <kbd>D</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="toggle_hover_modal">
        <span>${icon(hoverOn ? 'eye' : 'eyeOff', 14)} On-Hover Modal: ${hoverOn ? 'ON' : 'OFF'}</span>
        <kbd>M</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="drop_treat">
        <span>${filledIcon('trayMeat', 14)} Drop Treat (Meat / Coin / Cake)</span>
      </button>

      <div class="ctx-group-label">Movement</div>
      <button type="button" class="ctx-item-btn" data-ctx="walk">
        <span>${icon('play', 14)} Stroll Floor</span>
        <kbd>W</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="climb">
        <span>${icon('arrowUp', 14)} Climb Wall</span>
        <kbd>K</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="jump">
        <span>${icon('zap', 14)} Spring Jump</span>
        <kbd>J</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="pin">
        <span>${icon('pin', 14)} Pin / Unpin Spot</span>
        <kbd>P</kbd>
      </button>
      <button type="button" class="ctx-item-btn" data-ctx="snooze">
        <span>${icon(sleeping ? 'sun' : 'moon', 14)} ${sleeping ? 'Wake Companion' : 'Snooze (Sleep)'}</span>
        <kbd>Z</kbd>
      </button>

      <div class="ctx-group-label">Dismiss</div>
      <button type="button" class="ctx-item-btn is-danger" data-ctx="dismiss">
        <span>${icon('trash', 14)} Dismiss Companion</span>
        <kbd>Del</kbd>
      </button>
      ${
        totalCompanions > 1
          ? `<button type="button" class="ctx-item-btn is-danger" data-ctx="dismiss_all">
              <span>${icon('users', 14)} Dismiss All (${totalCompanions})</span>
            </button>`
          : ''
      }
    `;

    menu.style.visibility = 'hidden';
    this.mountLayer.appendChild(menu);
    this.menuEl = menu;

    // Post-mount exact DOM measurement clamping inside SafeViewport
    const menuW = Math.max(210, menu.offsetWidth || 236);
    const menuH = Math.max(180, menu.offsetHeight || 360);
    const clampedLeft = Math.max(
      safeViewport.safeLeft,
      Math.min(safeViewport.safeRight - menuW, Math.round(stageX))
    );
    const clampedTop = Math.max(
      safeViewport.safeTop,
      Math.min(safeViewport.safeBottom - menuH, Math.round(stageY))
    );
    menu.style.left = `${clampedLeft}px`;
    menu.style.top = `${clampedTop}px`;
    menu.style.visibility = 'visible';

    menu.querySelectorAll('[data-ctx]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cmd = btn.getAttribute('data-ctx') || '';
        const targetId = this.targetCompanionId;
        this.close();
        if (targetId != null) {
          this.onCommand(targetId, cmd);
        }
      });
    });
  }

  handleScopedKeyDown(e) {
    if (!this.isOpen() || this.targetCompanionId == null) return false;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return true;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      const id = this.targetCompanionId;
      this.close();
      this.onCommand(id, 'dismiss');
      return true;
    }
    const mapped = SCOPED_SHORTCUT_MAP[String(e.key || '').toLowerCase()];
    if (mapped) {
      e.preventDefault();
      const id = this.targetCompanionId;
      this.close();
      this.onCommand(id, mapped);
      return true;
    }
    return false;
  }

  close() {
    if (this.menuEl) {
      this.menuEl.remove();
      this.menuEl = null;
    }
    this.targetCompanionId = null;
  }

  escapeHtml(raw) {
    return String(raw || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  destroy() {
    this.close();
    window.removeEventListener('pointerdown', this._onWindowPointerDown);
  }
}
