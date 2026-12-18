/**
 * GhostNShell 2.0 — L1a Standalone Small Filled SVG Notification Bubble & L1b Transient Sleep `Zzz` (`notification_bubble.js`)
 *
 * Pure standalone filled SVG chat notification bubble asset (zero outer pill/wrapper bubble):
 * - Sculpted small (`28x27px` viewBox, `~23x22.5px` filled silhouette) speech-bubble SVG asset above head crown
 * - Bespoke SVG animations: gentle idle weightless float, 3 sequential wave-breathing SVG conversation dots,
 *   elastic bottom-beak squish-pop on new unread count, and expanding SVG arrival pulse ring
 * - Compact emerald-green unread count dot overlapping the top-right curve of the filled SVG bubble
 * - On hover (over companion or bubble), cleanly yields to the unified Combined Hover + Notification Pill (`L3`)
 * - Seamless transfer onto the 3-Button Tray Talk icon when the tray opens
 * - L1b Transient Floating `Zzz`: minimal borderless 3-glyph `z · z · Z` SVG drift visible briefly upon entering
 *   Snooze (`4.8s`), then fading away completely into silent, undisturbed sleep until clicked to wake
 */

import { formatCompactBadgeCount } from '../types.js';

let notifSvgInstanceCounter = 0;

export class NotificationBubbleView {
  /**
   * @param {Object} handlers
   * @param {() => void} handlers.onBubbleClick
   * @param {() => void} handlers.onWakeClick
   * @param {(hovered: boolean, ev?: PointerEvent) => void} [handlers.onHoverChange]
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.lastCount = 0;
    this.isHovered = false;

    const gradId = `notifBubbleFillGrad_${++notifSvgInstanceCounter}`;

    // L1a: Standalone Small Filled SVG Chat Notification Bubble (no outer container pill)
    this.el = document.createElement('button');
    this.el.type = 'button';
    this.el.className = 'shell-notif-bubble';
    this.el.setAttribute('aria-label', 'Open unread chat message');
    this.el.innerHTML = `
      <span class="notif-svg-stage" aria-hidden="true">
        <svg class="notif-bubble-svg" width="28" height="27" viewBox="0 0 28 27" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${gradId}" x1="14" y1="2" x2="14" y2="24.5" gradientUnits="userSpaceOnUse">
              <stop class="notif-stop-top" offset="0%" stop-color="var(--notif-fill-top, #24304c)" style="stop-color: var(--notif-fill-top, #24304c)" />
              <stop class="notif-stop-bot" offset="100%" stop-color="var(--notif-fill-bot, #151e32)" style="stop-color: var(--notif-fill-bot, #151e32)" />
            </linearGradient>
          </defs>
          <ellipse class="notif-svg-pulse-ring" cx="14" cy="11.4" rx="11.2" ry="9.2" />
          <g class="notif-svg-glyph">
            <path
              class="notif-svg-shape"
              fill="url(#${gradId})"
              d="M 14 2 C 20.8 2 25.5 5.8 25.5 11.2 C 25.5 15.8 21.6 19.5 16.4 20.2 L 14.6 24.1 C 14.35 24.65 13.65 24.65 13.4 24.1 L 11.6 20.2 C 6.4 19.5 2.5 15.8 2.5 11.2 C 2.5 5.8 7.2 2 14 2 Z"
            />
            <circle class="notif-svg-dot dot-1" cx="9.2" cy="11.3" r="1.58" fill="var(--notif-dot-ink, #0f172a)" />
            <circle class="notif-svg-dot dot-2" cx="14.0" cy="11.3" r="1.58" fill="var(--notif-dot-ink, #0f172a)" />
            <circle class="notif-svg-dot dot-3" cx="18.8" cy="11.3" r="1.58" fill="var(--notif-dot-ink, #0f172a)" />
          </g>
        </svg>
        <span class="notif-green-dot">
          <span class="notif-count">1</span>
        </span>
      </span>
    `;
    this.dotEl = this.el.querySelector('.notif-green-dot');
    this.countEl = this.el.querySelector('.notif-count');

    this.el.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      this.isHovered = true;
      this.el.classList.add('is-hovered');
      this.handlers.onHoverChange?.(true, e);
    });
    this.el.addEventListener('pointerleave', (e) => {
      this.isHovered = false;
      this.el.classList.remove('is-hovered');
      this.handlers.onHoverChange?.(false, e);
    });
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.isHovered = false;
      this.el.classList.remove('is-hovered');
      this.handlers.onBubbleClick();
    });

    // L1b: Minimal Borderless Floating Sleep `Zzz` (visible briefly on entering snooze, then fades away)
    this.snoozeEl = document.createElement('button');
    this.snoozeEl.type = 'button';
    this.snoozeEl.className = 'shell-snooze-pill';
    this.snoozeEl.setAttribute('aria-label', 'Wake sleeping companion');
    this.snoozeEl.innerHTML = `
      <svg class="snooze-zzz-svg" width="34" height="30" viewBox="0 0 34 30" fill="none" aria-hidden="true">
        <path class="zzz-glyph zzz-1" d="M 4.5 21.2 H 9.8 L 4.5 26.5 H 10.0" />
        <path class="zzz-glyph zzz-2" d="M 12.2 13.0 H 19.0 L 12.2 20.0 H 19.3" />
        <path class="zzz-glyph zzz-3" d="M 21.0 3.6 H 29.8 L 21.0 12.6 H 30.2" />
      </svg>
    `;
    this.snoozeEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.snoozeEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onWakeClick();
    });
  }

  /**
   * Updates above-head L1a & L1b visibility, head-crown offset, tray transfer, and hover preview tooltip.
   * @param {Object} state
   * @param {boolean} state.visible
   * @param {number} state.unreadCount
   * @param {string} state.latestPreview
   * @param {{ side?: string, edgeAlign?: 'center' | 'left' | 'right', shiftDown?: boolean, headCrownOffsetPx?: number }} state.badgeLayout
   * @param {boolean} [state.transferredToTray]
   * @param {'right-wing' | 'left-wing'} [state.transferSide]
   * @param {boolean} state.snoozePillVisible
   */
  update(state) {
    const {
      visible,
      unreadCount,
      latestPreview,
      badgeLayout,
      transferredToTray = false,
      transferSide = 'right-wing',
      snoozePillVisible,
    } = state;

    const headCrownPx = Math.round(Number(badgeLayout?.headCrownOffsetPx) || 0);
    this.el.style.setProperty('--head-crown-y', `${headCrownPx}px`);
    this.snoozeEl.style.setProperty('--head-crown-y', `${headCrownPx}px`);

    if (!visible) {
      this.isHovered = false;
      this.el.classList.remove('is-hovered');
    }

    this.el.classList.toggle('is-visible', Boolean(visible));
    this.el.classList.toggle('align-left', badgeLayout?.edgeAlign === 'left');
    this.el.classList.toggle('align-right', badgeLayout?.edgeAlign === 'right');
    this.el.classList.toggle('shift-down', Boolean(badgeLayout?.shiftDown));
    this.el.classList.toggle(
      'is-transferred-right',
      Boolean(!visible && transferredToTray && transferSide !== 'left-wing')
    );
    this.el.classList.toggle(
      'is-transferred-left',
      Boolean(!visible && transferredToTray && transferSide === 'left-wing')
    );

    if (unreadCount > 0) {
      const displayCount = formatCompactBadgeCount(unreadCount);
      if (this.countEl.textContent !== displayCount) {
        this.countEl.textContent = displayCount;
      }
      this.dotEl?.classList.toggle('is-nine-plus', displayCount === '9+');
      if (visible && unreadCount > this.lastCount) {
        this.el.classList.remove('is-bumping');
        void this.el.offsetWidth;
        this.el.classList.add('is-bumping');
      }
    }
    this.lastCount = unreadCount > 0 ? unreadCount : 0;

    this.snoozeEl.classList.toggle('shift-down', Boolean(badgeLayout?.shiftDown));
    this.snoozeEl.classList.toggle('is-visible', Boolean(snoozePillVisible));
  }
}
