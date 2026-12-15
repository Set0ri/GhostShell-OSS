// @ts-check
/**
 * Overlay Speech Modal, Unread Wave Bubble, Snooze Zzz & Glanceable Hover Pill (`speech_and_badges.js`)
 *
 * Modular chrome builders and 60fps frame synchronizers for:
 * - L1a: Standalone Small Filled SVG Notification Bubble (`28x27px`, 3 wave-breathing dots)
 * - L1b: Minimal Transient Sleep `Zzz` Drift (`4.8s` countdown on snooze entry, 1-click wake)
 * - L2: Minimal Companion Chat Message Modal + Curved Tracking SVG Beak + Leftward `Reply...` Pill
 * - L3: Minimal Glanceable Hover Pill (`24px`) & Unified Combined Hover-Notification Pill (`26px`)
 */

import {
  filledIcon,
  icon,
  notifBubbleSvg,
  snoozeZzzSvg,
  speechBeakSvg,
} from '../icons.js';
import {
  callRpc,
  escapeHtml,
} from '../rpc_client.js';
import {
  classifySpeechBubbleTier,
  formatCompactBadgeCount,
} from '../shell_ui_wings.js';
import { sanitizeSpeechBubbleText } from './speech_sanitizer.js';

/**
 * Safely assigns a CSS custom property across both browser `CSSStyleDeclaration` and Node mock DOM elements.
 *
 * @param {any} el
 * @param {string} prop
 * @param {string} val
 */
export function setCssVar(el, prop, val) {
  if (!el || !el.style) return;
  if (el.style.getPropertyValue?.(prop) === val) return;
  if (typeof el.style.setProperty === 'function') {
    el.style.setProperty(prop, val);
  } else {
    el.style[prop] = val;
  }
}

/**
 * Safely removes an attribute across both browser `Element` and Node mock DOM elements.
 *
 * @param {any} el
 * @param {string} name
 */
export function removeAttr(el, name) {
  if (!el) return;
  if (typeof el.removeAttribute === 'function') {
    el.removeAttribute(name);
  } else if (el.attributes) {
    delete el.attributes[name];
  }
}

/**
 * L1a: Builds the standalone `28x27px` filled SVG notification bubble button.
 *
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {{
 *   onHoverChange: (hovered: boolean) => void,
 *   onClearDismissedSpeech: () => void,
 * }} handlers
 * @returns {{ bubble: any, bubbleDotEl: any, bubbleCountEl: any }}
 */
export function createNotificationBubbleDom(comp, handlers) {
  const bubble = document.createElement('button');
  bubble.type = 'button';
  bubble.className = 'companion-notif-bubble shell-notif-bubble';
  bubble.style.display = 'none';
  bubble.setAttribute('aria-label', 'Open unread chat message');
  bubble.title = 'Click to view unread message';
  const gradId = `notifBubbleFill_${comp.id}`;
  bubble.innerHTML = `
    <span class="notif-svg-stage" aria-hidden="true">
      ${notifBubbleSvg(gradId)}
      <span class="notif-green-dot">
        <span class="notif-count">1</span>
      </span>
    </span>
  `;
  const bubbleDotEl = bubble.querySelector('.notif-green-dot');
  const bubbleCountEl = bubble.querySelector('.notif-count');

  bubble.addEventListener('pointerenter', (/** @type {any} */ e) => {
    if (e?.pointerType === 'touch') return;
    handlers.onHoverChange(true);
    bubble.classList.add('is-hovered');
    callRpc('ui.companion_control', {
      companion_id: comp.id,
      command: 'hover_notif',
      hovered: true,
    }).catch(() => {});
  });
  bubble.addEventListener('pointerleave', () => {
    handlers.onHoverChange(false);
    bubble.classList.remove('is-hovered');
    callRpc('ui.companion_control', {
      companion_id: comp.id,
      command: 'hover_notif',
      hovered: false,
    }).catch(() => {});
  });
  bubble.addEventListener('pointerdown', (/** @type {any} */ e) => e.stopPropagation());
  bubble.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    handlers.onHoverChange(false);
    bubble.classList.remove('is-hovered', 'is-visible');
    bubble.style.display = 'none';
    handlers.onClearDismissedSpeech();
    const clickRes = await callRpc('ui.bubble_click', { companion_id: comp.id });
    comp.unread_count = 0;
    comp.message_modal_open = Boolean(clickRes?.message_modal_open ?? true);
    comp.chat_open = Boolean(clickRes?.chat_open ?? false);
  });

  return { bubble, bubbleDotEl, bubbleCountEl };
}

/**
 * L1b: Builds the transient floating sleep `Zzz` wake pill (`4.8s` countdown on snooze entry).
 *
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {() => Promise<void>} onWake
 * @returns {any}
 */
export function createSnoozeZzzPillDom(comp, onWake) {
  const snoozePill = document.createElement('button');
  snoozePill.type = 'button';
  snoozePill.className = 'companion-snooze-pill shell-snooze-pill';
  snoozePill.style.display = 'none';
  snoozePill.setAttribute('aria-label', `Wake sleeping ${comp.shell_id || 'companion'}`);
  snoozePill.innerHTML = snoozeZzzSvg();
  snoozePill.addEventListener('pointerdown', (/** @type {any} */ e) => e.stopPropagation());
  snoozePill.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    await onWake();
  });
  return snoozePill;
}

/**
 * L2: Builds the minimal companion speech modal with inside hover close (`x`),
 * 3-dot thinking wave, leftward-expanding `Reply...` corner pill, and curved tracking SVG beak.
 *
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {{
 *   onHoverPauseChange: (paused: boolean) => void,
 *   onOpenReply: () => Promise<void>,
 *   onDismissMessage: (ev: any, currentText: string) => Promise<void>,
 * }} handlers
 * @returns {{ speech: any, speechTextSpan: any, speechBeakEl: any }}
 */
export function createSpeechModalDom(comp, handlers) {
  const speech = document.createElement('div');
  speech.className = 'companion-speech-cloud shell-speech-cloud size-normal';
  speech.style.display = 'none';
  speech.innerHTML = `
    <span class="speech-hover-actions">
      <button type="button" class="speech-close-btn speech-bubble-close" title="Dismiss message" aria-label="Dismiss chat message">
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
    ${speechBeakSvg()}
  `;
  const speechTextSpan = speech.querySelector('.speech-cloud-text');
  const speechCloseBtn = speech.querySelector('.speech-close-btn');
  const speechCornerBtn = speech.querySelector('.speech-corner-composer');
  const speechBeakEl = speech.querySelector('.speech-beak');
  if (speechBeakEl) {
    speechBeakEl.classList.add('speech-bubble-tail');
  }

  speech.addEventListener('pointerdown', (/** @type {any} */ e) => e.stopPropagation());
  speech.addEventListener('click', (/** @type {any} */ e) => e.stopPropagation());
  speech.addEventListener('pointerenter', () => {
    handlers.onHoverPauseChange(true);
    speech.classList.add('is-hovered');
  });
  speech.addEventListener('pointerleave', () => {
    handlers.onHoverPauseChange(false);
    speech.classList.remove('is-hovered', 'is-corner-hovered');
    speechCornerBtn?.classList.remove('is-hovered');
  });

  speechCornerBtn?.addEventListener('pointerenter', () => {
    speechCornerBtn.classList.add('is-hovered');
    speech.classList.add('is-corner-hovered');
  });
  speechCornerBtn?.addEventListener('pointerleave', () => {
    speechCornerBtn.classList.remove('is-hovered');
    speech.classList.remove('is-corner-hovered');
  });
  speechCornerBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    speechCornerBtn.classList.remove('is-hovered');
    speech.classList.remove('is-corner-hovered');
    await handlers.onOpenReply();
  });

  speechCloseBtn?.addEventListener('pointerdown', (/** @type {any} */ e) => e.stopPropagation());
  speechCloseBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    await handlers.onDismissMessage(e, speechTextSpan?.textContent || '');
  });

  return { speech, speechTextSpan, speechBeakEl };
}

/**
 * Renders the 3-dot wave thinking state into `node.speech`, suppressing output when snoozed.
 *
 * @param {any} node
 * @param {boolean} isSnoozed
 */
export function paintThinkingBubbleDom(node, isSnoozed) {
  if (isSnoozed) {
    node.speech.classList.remove('is-visible', 'is-thinking');
    node.speech.style.display = 'none';
    return;
  }
  node.speech.classList.remove('size-normal', 'size-wide', 'size-extended');
  node.speech.classList.add('size-compact', 'is-thinking', 'is-visible');
  node.speech.style.display = 'flex';
  node.speechTextSpan.textContent = '';
}

/**
 * Sanitizes and renders companion dialogue into `node.speech` with responsive width tier classes.
 * Returns the cleaned string (or `''` if suppressed/empty).
 *
 * @param {any} node
 * @param {unknown} text
 * @param {boolean} isSnoozed
 * @returns {string}
 */
export function paintSpeechBubbleDom(node, text, isSnoozed) {
  if (isSnoozed) {
    node.speech.classList.remove('is-visible', 'is-thinking');
    node.speech.style.display = 'none';
    return '';
  }
  const clean = sanitizeSpeechBubbleText(text);
  if (!clean) {
    node.speech.classList.remove('is-visible', 'is-thinking');
    node.speech.style.display = 'none';
    return '';
  }
  if (node.speechTextSpan.textContent === clean && node.speech.style.display === 'flex'
    && !node.speech.classList.contains('is-thinking') && node.speech.classList.contains('is-visible')) return clean;
  const tier = classifySpeechBubbleTier(clean);
  node.speech.classList.remove('size-compact', 'size-normal', 'size-wide', 'size-extended', 'is-thinking');
  node.speech.classList.add(tier, 'is-visible');
  if (tier === 'size-extended') {
    node.speech.classList.add('size-wide');
  }
  node.speech.style.display = 'flex';
  node.speechTextSpan.textContent = clean;
  return clean;
}

/**
 * L3: Builds the minimal glanceable `24px` hover pill and `26px` combined hover-notification pill.
 *
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {string} displayName
 * @param {{
 *   onPillHoverChange: (hovered: boolean) => void,
 *   onClearDismissedSpeech: () => void,
 * }} handlers
 * @returns {any}
 */
export function createHoverGlancePillDom(comp, displayName, handlers) {
  const dossierHover = document.createElement('div');
  dossierHover.className = 'companion-dossier-hover-card shell-hover-pill';
  dossierHover.dataset.state = 'ready';
  dossierHover.innerHTML = `
    <div class="hover-card-pill">
      <span class="hover-status-dot hover-card-dot" aria-hidden="true"></span>
      <span class="hover-name hover-card-name">${escapeHtml(displayName)}</span>
      <span class="hover-meta" hidden>
        <span class="hover-sep hover-card-sep" aria-hidden="true"></span>
        <span class="hover-state-text hover-card-status"></span>
      </span>
      <span class="hover-notif-group" hidden>
        <span class="hover-notif-icon-wrap" aria-hidden="true">
          ${filledIcon('hoverChatBubble', 12)}
          <span class="hover-notif-badge">
            <span class="hover-notif-count"></span>
          </span>
        </span>
      </span>
    </div>
  `;

  dossierHover.addEventListener('pointerenter', (/** @type {any} */ e) => {
    if (e?.pointerType === 'touch') return;
    handlers.onPillHoverChange(true);
  });
  dossierHover.addEventListener('pointerleave', () => {
    handlers.onPillHoverChange(false);
  });
  dossierHover.addEventListener('pointerdown', (/** @type {any} */ e) => {
    if (dossierHover.classList.contains('is-combined-notif')) {
      e.stopPropagation();
    }
  });
  dossierHover.addEventListener('click', async (/** @type {any} */ e) => {
    if (!dossierHover.classList.contains('is-combined-notif')) return;
    e.stopPropagation();
    handlers.onPillHoverChange(false);
    handlers.onClearDismissedSpeech();
    const clickRes = await callRpc('ui.bubble_click', { companion_id: comp.id });
    comp.unread_count = 0;
    comp.message_modal_open = Boolean(clickRes?.message_modal_open ?? true);
    comp.chat_open = Boolean(clickRes?.chat_open ?? false);
  });

  return dossierHover;
}

/**
 * Synchronizes L3 Glanceable/Combined Hover Pill, L1a Standalone Notification Bubble,
 * and L1b Transient Snooze `Zzz` Pill for the current frame.
 *
 * @param {any} node
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {{
 *   displayName: string,
 *   effectiveSnoozed: boolean,
 *   doNotDisturb: boolean,
 *   hideChatBubble: boolean,
 *   hoverModalEnabled: boolean,
 *   showSpeechModal: boolean,
 *   hasPointerSession: boolean,
 *   contextMenuOpen: boolean,
 *   isHoveredReady: boolean,
 *   micListening: boolean,
 *   liveSharing: boolean,
 *   isPinnedNow: boolean,
 *   prevUnreadCount: number,
 *   snoozeZzzUntilMs: number,
 * }} ctx
 * @returns {{
 *   unreadCount: number,
 *   canShowHoverPill: boolean,
 *   isCombinedNotif: boolean,
 *   showStandaloneNotif: boolean,
 *   showSnoozeZzz: boolean,
 * }}
 */
export function syncHoverAndBadgeState(node, comp, ctx) {
  const unreadCount =
    ctx.effectiveSnoozed || ctx.doNotDisturb || ctx.hideChatBubble
      ? 0
      : Math.max(0, Number(comp.unread_count) || 0);

  const canShowHoverPill = Boolean(
    ctx.hoverModalEnabled &&
      !ctx.effectiveSnoozed &&
      !comp.chat_open &&
      !comp.button_tray_open &&
      !ctx.showSpeechModal &&
      !ctx.hasPointerSession &&
      !ctx.contextMenuOpen &&
      ctx.isHoveredReady
  );
  const isCombinedNotif = Boolean(canShowHoverPill && unreadCount > 0);

  const hoverNameEl = node.dossierHover.querySelector('.hover-name');
  const hoverMetaEl = node.dossierHover.querySelector('.hover-meta');
  const hoverStateEl = node.dossierHover.querySelector('.hover-state-text');
  const hoverNotifGroupEl = node.dossierHover.querySelector('.hover-notif-group');
  const hoverNotifBadgeEl = node.dossierHover.querySelector('.hover-notif-badge');
  const hoverNotifCountEl = node.dossierHover.querySelector('.hover-notif-count');

  if (hoverNameEl && hoverNameEl.textContent !== ctx.displayName) {
    hoverNameEl.textContent = ctx.displayName;
  }

  let stateKey = 'ready';
  let stateLabel = '';
  if (ctx.micListening) {
    stateKey = 'listening';
    stateLabel = 'listening';
  } else if (ctx.liveSharing) {
    stateKey = 'sharing';
    stateLabel = 'sharing';
  } else if (ctx.isPinnedNow) {
    stateKey = 'pinned';
    stateLabel = 'pinned';
  }
  if (node.dossierHover.dataset.state !== stateKey) node.dossierHover.dataset.state = stateKey;

  if (hoverMetaEl) {
    if (stateLabel) {
      removeAttr(hoverMetaEl, 'hidden');
      hoverMetaEl.style.display = 'inline-flex';
      if (hoverStateEl && hoverStateEl.textContent !== stateLabel) hoverStateEl.textContent = stateLabel;
    } else {
      if (!hoverMetaEl.hasAttribute?.('hidden')) hoverMetaEl.setAttribute('hidden', '');
      hoverMetaEl.style.display = 'none';
    }
  }

  node.dossierHover.classList.toggle('is-combined-notif', isCombinedNotif);
  if (hoverNotifGroupEl) {
    if (isCombinedNotif) {
      const badgeLabel = formatCompactBadgeCount(unreadCount);
      if (hoverNotifCountEl && hoverNotifCountEl.textContent !== badgeLabel) hoverNotifCountEl.textContent = badgeLabel;
      hoverNotifBadgeEl?.classList.toggle('is-nine-plus', badgeLabel === '9+');
      removeAttr(hoverNotifGroupEl, 'hidden');
      hoverNotifGroupEl.style.display = 'inline-flex';
      node.dossierHover.setAttribute('role', 'button');
      node.dossierHover.setAttribute(
        'aria-label',
        `Open ${unreadCount} unread message${unreadCount === 1 ? '' : 's'} from ${ctx.displayName}`
      );
    } else {
      if (!hoverNotifGroupEl.hasAttribute?.('hidden')) hoverNotifGroupEl.setAttribute('hidden', '');
      hoverNotifGroupEl.style.display = 'none';
      removeAttr(node.dossierHover, 'role');
      removeAttr(node.dossierHover, 'aria-label');
    }
  }

  node.dossierHover.classList.toggle('is-visible', canShowHoverPill);
  node.dossierHover.style.display = canShowHoverPill ? 'inline-flex' : 'none';

  // L1a Standalone Small Filled SVG Notification Bubble
  const showStandaloneNotif = Boolean(
    !ctx.effectiveSnoozed &&
      !ctx.doNotDisturb &&
      !ctx.hideChatBubble &&
      !comp.chat_open &&
      !ctx.showSpeechModal &&
      !comp.button_tray_open &&
      !isCombinedNotif &&
      Boolean(comp.bubble_visible) &&
      unreadCount > 0
  );

  if (unreadCount > 0) {
    const compactCount = formatCompactBadgeCount(unreadCount);
    if (node.bubbleCountEl && node.bubbleCountEl.textContent !== compactCount) {
      node.bubbleCountEl.textContent = compactCount;
    }
    node.bubbleDotEl?.classList.toggle('is-nine-plus', compactCount === '9+');
    if (showStandaloneNotif && unreadCount > ctx.prevUnreadCount) {
      node.bubble.classList.remove('is-bumping');
      node.bubble.classList.add('is-bumping');
    }
  }
  node.bubble.classList.toggle('is-visible', showStandaloneNotif);
  node.bubble.style.display = showStandaloneNotif ? 'inline-flex' : 'none';

  // L1b Transient `Zzz` Drift (`4.8s` countdown on snooze entry -> fades to silent rest)
  const zzzVisibleFromSnap =
    typeof comp.snooze_zzz_visible === 'boolean'
      ? comp.snooze_zzz_visible
      : Boolean(ctx.effectiveSnoozed && Date.now() < ctx.snoozeZzzUntilMs);
  const showSnoozeZzz = Boolean(ctx.effectiveSnoozed && zzzVisibleFromSnap);
  node.snoozePill.classList.toggle('is-visible', showSnoozeZzz);
  node.snoozePill.style.display = showSnoozeZzz ? 'inline-flex' : 'none';

  return {
    unreadCount,
    canShowHoverPill,
    isCombinedNotif,
    showStandaloneNotif,
    showSnoozeZzz,
  };
}

/**
 * Applies 2D solver coordinates onto L1a/L1b crown badges, L3 hover pill, and L2 speech cloud + beak.
 *
 * @param {any} node
 * @param {any} chromeLayout
 * @param {{
 *   px: number,
 *   py: number,
 *   canShowHoverPill: boolean,
 *   showSpeechModal: boolean,
 *   chatOpenNow: boolean,
 * }} ctx
 */
export function applyBadgesSpeechHoverLayout(node, chromeLayout, ctx) {
  if (chromeLayout.badge) {
    setCssVar(node.bubble, '--head-crown-y', `${chromeLayout.badge.headCrownOffsetPx}px`);
    setCssVar(node.snoozePill, '--head-crown-y', `${chromeLayout.badge.headCrownOffsetPx}px`);
    node.bubble.classList.toggle('shift-down', Boolean(chromeLayout.badge.shiftDown));
    node.snoozePill.classList.toggle('shift-down', Boolean(chromeLayout.badge.shiftDown));
  }

  if (ctx.canShowHoverPill && chromeLayout.hover) {
    node.dossierHover.classList.add('is-positioned');
    node.dossierHover.style.left = `${Math.round(chromeLayout.hover.left - ctx.px)}px`;
    node.dossierHover.style.top = `${Math.round(chromeLayout.hover.top - ctx.py)}px`;
    node.dossierHover.style.bottom = 'auto';
  }

  if (ctx.showSpeechModal && chromeLayout.speech) {
    node.speech.classList.add('is-positioned');
    node.speech.classList.toggle('flipped-below', Boolean(chromeLayout.speech.flippedBelow));
    node.speech.style.left = `${Math.round(chromeLayout.speech.left - ctx.px)}px`;
    node.speech.style.top = `${Math.round(chromeLayout.speech.top - ctx.py)}px`;
    node.speech.style.bottom = 'auto';
    if (ctx.chatOpenNow) {
      node.speech.style.width = `${chromeLayout.speech.width}px`;
    } else {
      node.speech.style.width = '';
    }
    const relTail = Math.round(chromeLayout.speech.tailOffsetPx - chromeLayout.speech.width * 0.5);
    setCssVar(node.speech, '--tail-offset', `${relTail}px`);
  }
}
