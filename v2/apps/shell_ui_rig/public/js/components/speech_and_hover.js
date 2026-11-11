/**
 * GhostNShell 2.0 — L2 Minimal Companion Chat Modal & L3 Glanceable Hover Pill (`speech_and_hover.js`)
 *
 * Ultra-minimal, translucent matte-velvet Companion Chat Modal:
 * - Message-first presentation: never forces the full Reply Input Bar (`L5`) open by default
 * - Embedded bottom-right expandable reply pill (`.speech-corner-composer`):
 *   compact `23x23px` icon at rest -> expands leftward on hover into miniature `"Reply... ↩"` bar ->
 *   clicks open the full Antigravity Reply Input Bar (`L5`) underneath
 * - Hover-on-appear top-right `Close` circle (`×`) for zero permanent header clutter
 * - Built-in 3-dot Thinking Wave (`showThinking()`) that morphs seamlessly into streamed replies
 * - Organic curved SVG speech tail tracking `tailOffsetPx` + ceiling `.flipped-below` top-tail flip
 * - Matches exact `1:1` width of the Antigravity Input Box (`L5`) whenever expanded
 */

import { icon, filledIcon } from '../icons.js';
import { computeSpeechReadingTtlMs, formatCompactBadgeCount } from '../types.js';

export class SpeechAndHoverView {
  /**
   * @param {HTMLElement} overlayLayer
   * @param {Object} handlers
   * @param {() => void} [handlers.onReplyExpandClick]
   * @param {() => void} [handlers.onSpeechBodyClick]
   * @param {() => void} [handlers.onNotifPillClick]
   * @param {() => void} handlers.onSpeechDismiss
   */
  constructor(overlayLayer, handlers) {
    this.overlayLayer = overlayLayer;
    this.handlers = handlers;

    this.activeSpeechText = '';
    this.isThinking = false;
    this.speechRemainingMs = 0;
    this.speechTotalMs = 6000;
    this.isSpeechHovered = false;
    this.isCornerHovered = false;
    this.isStreamingSpeech = false;
    this.wasChatOpen = false;

    this.isActorHovered = false;
    this.isHoverPillHovered = false;
    this.hoverEnteredAtMs = 0;

    // L2: Minimal Companion Chat Modal with Embedded Bottom-Right Leftward-Expanding Reply Pill
    this.speechEl = document.createElement('div');
    this.speechEl.className = 'shell-speech-cloud size-normal';
    this.speechEl.innerHTML = `
      <span class="speech-hover-actions">
        <button type="button" class="speech-close-btn" title="Dismiss message" aria-label="Dismiss chat message">
          ${icon('close', 11)}
        </button>
      </span>
      <div class="speech-body-wrap">
        <div class="speech-thinking-dots" aria-label="Thinking">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
        </div>
        <span class="speech-cloud-text"></span>
      </div>
      <button
        type="button"
        class="speech-corner-composer"
        title="Reply to message"
        aria-label="Expand reply input bar"
      >
        <span class="scc-placeholder">Reply...</span>
        <span class="scc-icon-cap"><span class="scc-icon-disc">${icon('reply', 12)}</span></span>
      </button>
      <svg class="speech-beak" width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
        <path d="M2 0 Q9 8 16 0 Z" fill="currentColor" />
      </svg>
    `;

    this.thinkingEl = this.speechEl.querySelector('.speech-thinking-dots');
    this.speechTextEl = this.speechEl.querySelector('.speech-cloud-text');
    this.speechCornerBtn = this.speechEl.querySelector('.speech-corner-composer');
    this.speechCloseBtn = this.speechEl.querySelector('.speech-close-btn');
    this.speechBeakEl = this.speechEl.querySelector('.speech-beak');

    this.speechEl.addEventListener('pointerenter', () => {
      this.isSpeechHovered = true;
      this.speechEl.classList.add('is-hovered');
    });
    this.speechEl.addEventListener('pointerleave', () => {
      this.isSpeechHovered = false;
      this.isCornerHovered = false;
      this.speechEl.classList.remove('is-hovered', 'is-corner-hovered');
      this.speechCornerBtn.classList.remove('is-hovered');
    });
    this.speechEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.speechEl.addEventListener('click', (e) => e.stopPropagation());

    this.speechCornerBtn.addEventListener('pointerenter', () => {
      this.isCornerHovered = true;
      this.speechCornerBtn.classList.add('is-hovered');
      this.speechEl.classList.add('is-corner-hovered');
    });
    this.speechCornerBtn.addEventListener('pointerleave', () => {
      this.isCornerHovered = false;
      this.speechCornerBtn.classList.remove('is-hovered');
      this.speechEl.classList.remove('is-corner-hovered');
    });
    this.speechCornerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.isCornerHovered = false;
      this.speechCornerBtn.classList.remove('is-hovered');
      this.speechEl.classList.remove('is-corner-hovered');
      const expandFn = this.handlers.onReplyExpandClick || this.handlers.onSpeechBodyClick;
      expandFn?.();
    });

    this.speechCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clearSpeech();
      this.handlers.onSpeechDismiss();
    });

    // L3: Minimal, Meaningful Glanceable Hover Pill — seamlessly combines with L1a Notification Bubble on hover!
    this.hoverEl = document.createElement('div');
    this.hoverEl.className = 'shell-hover-pill';
    this.hoverEl.dataset.state = 'ready';
    this.hoverEl.innerHTML = `
      <span class="hover-status-dot" aria-hidden="true"></span>
      <span class="hover-name"></span>
      <span class="hover-meta" hidden>
        <span class="hover-sep" aria-hidden="true"></span>
        <span class="hover-state-text"></span>
      </span>
      <span class="hover-notif-group" hidden>
        <span class="hover-notif-icon-wrap" aria-hidden="true">
          ${filledIcon('trayTalk', 14)}
          <span class="hover-notif-badge">
            <span class="hover-notif-count"></span>
          </span>
        </span>
      </span>
    `;
    this.hoverNameEl = this.hoverEl.querySelector('.hover-name');
    this.hoverMetaEl = this.hoverEl.querySelector('.hover-meta');
    this.hoverStateTextEl = this.hoverEl.querySelector('.hover-state-text');
    this.hoverNotifGroupEl = this.hoverEl.querySelector('.hover-notif-group');
    this.hoverNotifBadgeEl = this.hoverEl.querySelector('.hover-notif-badge');
    this.hoverNotifCountEl = this.hoverEl.querySelector('.hover-notif-count');

    this.hoverEl.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      this.isHoverPillHovered = true;
    });
    this.hoverEl.addEventListener('pointerleave', () => {
      this.isHoverPillHovered = false;
    });
    this.hoverEl.addEventListener('pointerdown', (e) => {
      if (this.hoverEl.classList.contains('is-combined-notif')) {
        e.stopPropagation();
      }
    });
    this.hoverEl.addEventListener('click', (e) => {
      if (!this.hoverEl.classList.contains('is-combined-notif')) return;
      e.stopPropagation();
      this.isHoverPillHovered = false;
      this.handlers.onNotifPillClick?.();
    });
    this.hoverEl.addEventListener('keydown', (e) => {
      if (!this.hoverEl.classList.contains('is-combined-notif')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        this.isHoverPillHovered = false;
        this.handlers.onNotifPillClick?.();
      }
    });

    this.overlayLayer.append(this.speechEl, this.hoverEl);
  }

  /**
   * Synchronizes the minimal hover pill DOM (including Combined Hover + Notification mode)
   * before layout measurement so centering is exact on Frame 1.
   * @param {Object} params
   * @param {any} params.actor
   * @param {any} [params.fsm]
   * @param {boolean} [params.foragingActive=false]
   * @param {boolean} [params.combineWithNotif=false]
   */
  syncHoverContent({ actor, fsm = null, foragingActive = false, combineWithNotif = false }) {
    if (!actor) return;
    const cleanActorName = String(actor.name || 'Shell')
      .replace(/\s*\(.*?\)\s*/g, ' ')
      .replace(/\b\d+f(?:ps)?\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || String(actor.name || 'Shell');
    if (this.hoverNameEl.textContent !== cleanActorName) {
      this.hoverNameEl.textContent = cleanActorName;
    }

    const unreadCount = fsm?.unreadCount || 0;
    const isCombined = Boolean(combineWithNotif && unreadCount > 0);

    let stateKey = 'ready';
    let stateLabel = '';
    if (fsm?.micActive) {
      stateKey = 'listening';
      stateLabel = 'Listening';
    } else if (fsm?.screenShareActive) {
      stateKey = 'sharing';
      stateLabel = 'Sharing';
    } else if (actor.isSnoozed) {
      stateKey = 'snoozed';
      stateLabel = 'Resting';
    } else if (!isCombined && unreadCount > 0) {
      stateKey = 'unread';
      stateLabel = `${formatCompactBadgeCount(unreadCount)} unread`;
    } else if (actor.isPinned) {
      stateKey = 'pinned';
      stateLabel = 'Pinned';
    } else if (foragingActive) {
      stateKey = 'foraging';
      stateLabel = 'Foraging';
    }

    if (this.hoverEl.dataset.state !== stateKey) {
      this.hoverEl.dataset.state = stateKey;
    }

    this.hoverEl.classList.toggle('is-combined-notif', isCombined);
    const hasMeta = Boolean(stateLabel);
    if (this.hoverMetaEl.hidden === hasMeta) {
      this.hoverMetaEl.hidden = !hasMeta;
    }
    if (hasMeta && this.hoverStateTextEl.textContent !== stateLabel) {
      this.hoverStateTextEl.textContent = stateLabel;
    }

    if (isCombined) {
      const badgeLabel = formatCompactBadgeCount(unreadCount);
      if (this.hoverNotifCountEl.textContent !== badgeLabel) {
        this.hoverNotifCountEl.textContent = badgeLabel;
      }
      this.hoverNotifBadgeEl.classList.toggle('is-nine-plus', badgeLabel === '9+');
      if (this.hoverNotifGroupEl.hidden) this.hoverNotifGroupEl.hidden = false;
      this.hoverEl.setAttribute('role', 'button');
      this.hoverEl.setAttribute('aria-label', `Open ${unreadCount} unread message${unreadCount === 1 ? '' : 's'} from ${actor.name}`);
      this.hoverEl.tabIndex = 0;
    } else {
      if (!this.hoverNotifGroupEl.hidden) this.hoverNotifGroupEl.hidden = true;
      this.hoverEl.removeAttribute('role');
      this.hoverEl.removeAttribute('aria-label');
      this.hoverEl.tabIndex = -1;
    }
  }

  showThinking() {
    this.isThinking = true;
    this.isStreamingSpeech = true;
    this.activeSpeechText = '';
    this.speechTotalMs = 8000;
    this.speechRemainingMs = 8000;
    this.speechEl.classList.remove('size-normal', 'size-wide');
    this.speechEl.classList.add('size-compact', 'is-thinking');
    this.speechTextEl.textContent = '';
  }

  /**
   * @param {string} text
   * @param {boolean} [streaming=false]
   * @param {boolean} [pinnedByChat=false]
   */
  showSpeech(text, streaming = false, pinnedByChat = false) {
    const clean = String(text || '').trim();
    if (!clean) {
      this.clearSpeech();
      return;
    }
    this.isThinking = false;
    this.activeSpeechText = clean;
    this.isStreamingSpeech = streaming;
    const baseTtl = computeSpeechReadingTtlMs(clean);
    this.speechTotalMs = pinnedByChat ? Math.max(baseTtl, 14000) : baseTtl;
    if (!streaming) {
      this.speechRemainingMs = this.speechTotalMs;
    } else {
      this.speechRemainingMs = Math.max(this.speechRemainingMs, 6500);
    }

    const len = clean.length;
    this.speechEl.classList.remove('size-compact', 'size-normal', 'size-wide', 'is-thinking');
    this.speechEl.classList.add(len <= 38 ? 'size-compact' : len <= 105 ? 'size-normal' : 'size-wide');
    this.speechTextEl.textContent = clean;
  }

  hasActiveBubble() {
    return Boolean(this.isThinking || this.activeSpeechText);
  }

  /**
   * Ensures an already-visible standalone message keeps a comfortable reading grace window
   * when the 3-Button Tray opens alongside it in Variant B.
   * @param {number} [minMs=6500]
   */
  extendReadingGrace(minMs = 6500) {
    if (this.hasActiveBubble()) {
      this.speechRemainingMs = Math.max(this.speechRemainingMs, minMs);
    }
  }

  clearSpeech() {
    this.isThinking = false;
    this.activeSpeechText = '';
    this.speechRemainingMs = 0;
    this.isStreamingSpeech = false;
    this.isCornerHovered = false;
    this.speechCornerBtn.classList.remove('is-hovered');
    this.speechEl.classList.remove(
      'is-visible',
      'is-thinking',
      'is-corner-hovered',
      'is-wing-coexisting'
    );
  }

  onActorPointerEnter(nowMs, pointerType) {
    if (pointerType === 'touch') return;
    this.isActorHovered = true;
    this.hoverEnteredAtMs = nowMs;
  }

  onActorPointerLeave() {
    this.isActorHovered = false;
  }

  getMeasuredSizes(canShowSpeech, canShowHover, matchedWidthPx = null) {
    if (canShowSpeech) {
      if (matchedWidthPx && matchedWidthPx > 0) {
        this.speechEl.classList.add('is-chat-paired');
        this.speechEl.style.width = `${Math.round(matchedWidthPx)}px`;
      } else {
        this.speechEl.classList.remove('is-chat-paired');
        this.speechEl.style.width = '';
      }
    }
    const speechSize = canShowSpeech
      ? {
          width: matchedWidthPx && matchedWidthPx > 0
            ? Math.round(matchedWidthPx)
            : Math.max(116, this.speechEl.offsetWidth || 224),
          height: Math.max(36, this.speechEl.offsetHeight || 46),
        }
      : null;
    const hoverSize = canShowHover
      ? {
          width: Math.max(64, this.hoverEl.offsetWidth || 92),
          height: Math.max(22, this.hoverEl.offsetHeight || 24),
        }
      : null;
    return { speechSize, hoverSize };
  }

  update({
    dtMs,
    nowMs,
    hoverDwellMs,
    actor,
    fsm = null,
    foragingActive = false,
    combineWithNotif = false,
    combinedHoverActive = false,
    chatOpen,
    wingOpen = false,
    suppressHover,
    suppressSpeech,
    instantHideHover = false,
    layout,
  }) {
    if (this.wasChatOpen && !chatOpen && !this.isStreamingSpeech && !this.isThinking) {
      this.speechRemainingMs = Math.max(this.speechRemainingMs, 6500);
    }
    this.wasChatOpen = Boolean(chatOpen);

    const hasBubble = this.hasActiveBubble();
    if (hasBubble && !suppressSpeech) {
      const pauseDrain =
        this.isSpeechHovered ||
        this.isStreamingSpeech ||
        this.isThinking ||
        Boolean(chatOpen) ||
        Boolean(wingOpen);
      if (!pauseDrain) {
        this.speechRemainingMs -= dtMs;
      }
      if (this.speechRemainingMs <= 0 && !pauseDrain) {
        this.clearSpeech();
      }
    }

    const showSpeechNow = Boolean(this.hasActiveBubble() && !suppressSpeech);
    this.speechEl.classList.toggle('is-visible', showSpeechNow);
    this.speechEl.classList.toggle('is-chat-paired', Boolean(chatOpen));
    this.speechEl.classList.toggle('is-wing-coexisting', Boolean(showSpeechNow && wingOpen && !chatOpen));

    if (showSpeechNow && layout?.speech) {
      if (chatOpen) {
        this.speechEl.style.width = `${layout.speech.width}px`;
      } else {
        this.speechEl.style.width = '';
      }
      this.speechEl.style.left = `${layout.speech.left}px`;
      this.speechEl.style.top = `${layout.speech.top}px`;
      this.speechEl.classList.toggle('flipped-below', Boolean(layout.speech.flippedBelow));
      this.speechBeakEl.style.left = `${layout.speech.tailOffsetPx}px`;
    }

    const dwellMet = this.isActorHovered && nowMs - this.hoverEnteredAtMs >= hoverDwellMs;
    const showHoverNow = combineWithNotif
      ? Boolean(combinedHoverActive && !suppressHover && !showSpeechNow)
      : Boolean(dwellMet && !suppressHover && !showSpeechNow);

    if (!suppressHover && (this.isActorHovered || combinedHoverActive)) {
      this.syncHoverContent({ actor, fsm, foragingActive, combineWithNotif });
    } else if (suppressHover && this.hoverEl.classList.contains('is-combined-notif')) {
      this.hoverEl.classList.remove('is-combined-notif');
      this.hoverNotifGroupEl.hidden = true;
      this.hoverEl.removeAttribute('role');
      this.hoverEl.removeAttribute('aria-label');
      this.hoverEl.tabIndex = -1;
    }

    this.hoverEl.classList.toggle('is-instant-hide', Boolean(instantHideHover && !showHoverNow));
    this.hoverEl.classList.toggle('is-visible', showHoverNow);
    if (showHoverNow && layout?.hover) {
      this.hoverEl.style.left = `${layout.hover.left}px`;
      this.hoverEl.style.top = `${layout.hover.top}px`;
      this.hoverEl.classList.toggle('flipped-below', Boolean(layout.hover.flippedBelow));
    }
  }

  destroy() {
    this.speechEl.remove();
    this.hoverEl.remove();
  }
}
