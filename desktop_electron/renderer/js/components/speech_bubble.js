/**
 * L2 Minimal Companion Chat Message Modal (SpeechBubbleComponent)
 * Canonical Shell UI Rig port (1:1 parity with GhostNShell 2.0 speech_and_hover.js & Android OverlaySpeechBubble.kt).
 *
 * Design & Interaction Contracts:
 *  - Message-First Surface: Pure message body + organic quadratic 18x8 SVG beak tracking shell X (--tail-offset),
 *    flipping cleanly to top (.flipped-below) near screen ceiling, hidden when paired with L5 Talk Bar (.is-chat-paired).
 *  - Zero Header / Zero Progress Bar / Zero Quick-Reply Clutter / Zero Raw Emojis / Zero Borders (border: none !important).
 *  - Inside Concentric Top-Right 18x18 Close Button (#speechBubbleClose, padding: 0, hover-on-appear).
 *  - Bottom-Right Leftward-Expanding Reply Pill (#speechBubbleReply, 23x23px -> 122px "Reply..." + SVG arrow on hover)
 *    that opens L5 Talk Bar 7px below L2 while keeping L2 open in .is-chat-paired 1:1 width mode.
 *  - Word-Count Reading TTL: clamp(3.5 + 0.38 * words, 4.5, 12.0)s, paused on hover, streaming, thinking,
 *    chatOpen (.is-chat-paired), or wingOpen (Variant B side-by-side coexistence).
 */

const _BubbleIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _bubbleIcon(name, size = 12, extraClass = '', strokeWidth = 2.1) {
  if (_BubbleIcons && typeof _BubbleIcons.renderHudIcon === 'function') {
    return _BubbleIcons.renderHudIcon(name, size, extraClass, strokeWidth);
  }
  if (name === 'reply') {
    return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" data-shell-icon="reply"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`;
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" data-shell-icon="close"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
}

function escapeBubbleText(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRichBubbleText(str) {
  const escaped = escapeBubbleText(str);
  if (!escaped) return '';
  return escaped
    .replace(/`([^`]+)`/g, '<code class="speech-inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="speech-inline-strong">$1</strong>')
    .replace(/\n/g, '<br/>');
}

/**
 * Canonical word-count reading TTL: clamp(3.5 + 0.38 * words, 4.5, 12.0)s in milliseconds.
 */
function computeSpeechReadingTtlMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const secs = Math.max(4.5, Math.min(12.0, 3.5 + 0.38 * words));
  return Math.round(secs * 1000);
}

class SpeechBubbleComponent {
  constructor(options = {}) {
    this.container = options.container || (typeof document !== 'undefined' ? document.getElementById('speechBubbleContainer') : null);
    this.text = options.text || '';
    this.autoDismissMs = options.autoDismissMs || 6000;
    this.onDismiss = options.onDismiss || null;
    this.onShow = options.onShow || null;
    this.onReply = options.onReply || null;
    this.onQuickReply = options.onQuickReply || null;
    this.onExpandChange = options.onExpandChange || null;
    this.onLayoutRequest = options.onLayoutRequest || null;

    this.dismissTimer = null;
    this.streamInterval = null;
    this.fadeTimer = null;

    this.isVisible = false;
    this.isExpanded = false;
    this.isThinking = false;
    this.isStreaming = false;
    this.isHovered = false;
    this.isChatOpen = false;
    this.isWingOpen = false;
    this.isVariantB = false;
    this.flippedBelow = false;
    this.tailOffset = 124;

    this.lastX = options.x !== undefined ? options.x : null;
    this.lastY = options.y !== undefined ? options.y : null;
    this.solvedLeft = null;
    this.solvedTop = null;
    this.solvedWidth = null;
    this.isDragging = false;

    this.remainingDismissMs = 0;
    this.totalDismissMs = 6000;
    this.dismissStartTime = 0;
    this.zIndex = options.zIndex || 2400;
    this.author = '';
  }

  _now() {
    return (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
  }

  _shouldHoldTtl() {
    return Boolean(
      this.isHovered ||
      this.isStreaming ||
      this.isThinking ||
      this.isChatOpen ||
      this.isWingOpen
    );
  }

  showThinking(options = {}) {
    if (this.fadeTimer) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.streamInterval) {
      clearInterval(this.streamInterval);
      this.streamInterval = null;
    }
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }

    this.text = '';
    this.isVisible = true;
    this.isThinking = true;
    this.isStreaming = false;
    this.zIndex = options.zIndex || this.zIndex || 2400;
    this.author = options.author || this.author || 'Companion';

    this._dismissAllHoverCards();
    this._dismissAllSnoozePills();
    this._renderBubbleDom(false, options);
    if (this.onLayoutRequest) this.onLayoutRequest();
  }

  show(text, stream = false, options = {}) {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    if (this.fadeTimer) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.streamInterval) {
      clearInterval(this.streamInterval);
      this.streamInterval = null;
    }

    this.text = String(text || '');
    this.isVisible = true;
    this.isThinking = Boolean(options.thinking);
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.isStreaming = Boolean(stream && !reduced && this.text.length > 0);
    this.zIndex = options.zIndex || 2400;
    this.author = options.author || '';
    this.isExpanded = false;

    if (options.chatPaired !== undefined) {
      this.isChatOpen = Boolean(options.chatPaired);
    }
    if (options.wingOpen !== undefined) {
      this.isWingOpen = Boolean(options.wingOpen);
    }

    if (this.onShow) this.onShow(this.text);

    this._dismissAllHoverCards();
    this._dismissAllSnoozePills();

    const dynamicMs = (options.autoDismissMs !== undefined && Number(options.autoDismissMs) > 0)
      ? Number(options.autoDismissMs)
      : computeSpeechReadingTtlMs(this.text);

    this.totalDismissMs = dynamicMs;
    this.remainingDismissMs = dynamicMs;
    this._lastOptions = options;

    this._renderBubbleDom(this.isStreaming, options);

    if (this.isStreaming) {
      this._streamText(this.text);
    }

    this._syncDismissTimer();
    if (this.onLayoutRequest) this.onLayoutRequest();
  }

  extendReadingGrace(minRemainingMs = 6500) {
    if (!this.isVisible) return;
    const target = Math.max(this.remainingDismissMs || 0, Number(minRemainingMs) || 6500);
    this.remainingDismissMs = target;
    this.totalDismissMs = Math.max(this.totalDismissMs || 0, target);
    if (!this._shouldHoldTtl()) {
      this._startDismissTimer(this.remainingDismissMs);
    }
  }

  get chatPaired() {
    return this.isChatOpen;
  }

  get left() {
    return this.solvedLeft !== null ? this.solvedLeft : (this.lastX || 0);
  }

  get top() {
    return this.solvedTop !== null ? this.solvedTop : (this.lastY || 0);
  }

  setChatPaired(isPaired) {
    const next = Boolean(isPaired);
    if (this.isChatOpen === next) return;
    this.isChatOpen = next;
    const el = this._getBubbleEl();
    if (el && el.classList) {
      el.classList.toggle('is-chat-paired', next);
    }
    this._syncDismissTimer();
  }

  setWingOpen(isOpen) {
    const next = Boolean(isOpen);
    if (this.isWingOpen === next) return;
    this.isWingOpen = next;
    const el = this._getBubbleEl();
    if (el && el.classList) {
      el.classList.toggle('is-wing-coexisting', next);
    }
    this._syncDismissTimer();
  }

  _getBubbleEl() {
    return (this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#shimejiSpeechBubble')
      : null) || (typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('shimejiSpeechBubble')
      : null);
  }

  getDimensions() {
    const el = this._getBubbleEl();
    if (el && el.offsetWidth > 0 && el.offsetHeight > 0) {
      return {
        w: el.offsetWidth,
        h: el.offsetHeight
      };
    }
    const estW = this.isChatOpen ? 288 : Math.max(156, Math.min(268, 92 + this.text.length * 4.2));
    const lines = Math.max(1, Math.ceil(Math.max(1, this.text.length) / 34));
    const estH = Math.max(46, 24 + lines * 20);
    return { w: Math.round(estW), h: Math.round(estH) };
  }

  _renderBubbleDom(stream = false, options = {}) {
    if (!this.container) return;

    const widthPx = this.isChatOpen ? 288 : (this.solvedWidth || null);
    const leftPx = this.solvedLeft !== null
      ? this.solvedLeft
      : (this.lastX !== null ? Math.round(this.lastX - ((widthPx || 220) * 0.5)) : null);
    const topPx = this.solvedTop !== null
      ? this.solvedTop
      : (this.lastY !== null ? Math.max(12, Math.round(this.lastY - 72)) : null);

    const styleParts = [];
    if (leftPx !== null) styleParts.push(`left: ${Math.round(leftPx)}px;`);
    if (topPx !== null) styleParts.push(`top: ${Math.round(topPx)}px;`);
    if (widthPx) styleParts.push(`width: ${Math.round(widthPx)}px; max-width: ${Math.round(widthPx)}px;`);
    if (this.zIndex) styleParts.push(`z-index: ${this.zIndex};`);
    styleParts.push(`--tail-offset: ${Math.round(this.tailOffset)}px;`);
    const posStyle = styleParts.length > 0 ? `style="${styleParts.join(' ')}"` : '';

    const entering = !this._getBubbleEl()?.classList?.contains?.('visible');
    const renderedText = stream ? '' : formatRichBubbleText(this.text);
    const classes = [
      'shimeji-speech-bubble',
      'shell-speech-cloud',
      'visible',
      entering ? 'entering' : '',
      this.isDragging ? 'dragging' : '',
      this.isThinking ? 'is-thinking' : '',
      this.isChatOpen ? 'is-chat-paired' : '',
      this.isWingOpen ? 'is-wing-coexisting' : '',
      this.isVariantB ? 'is-variant-b' : '',
      this.flippedBelow ? 'flipped-below' : '',
      this._shouldHoldTtl() ? 'paused' : ''
    ].filter(Boolean).join(' ');

    this.container.innerHTML = `
      <div class="${classes}" id="shimejiSpeechBubble" role="status" aria-live="polite" ${posStyle} data-char-count="${this.text.length}">
        <button class="speech-bubble-close speech-close-btn" id="speechBubbleClose" type="button" title="Close message" aria-label="Close message">
          ${_bubbleIcon('close', 10, '', 2.4)}
        </button>
        <div class="speech-body-wrap">
          <div class="speech-thinking-dots" id="speechThinkingDots" aria-hidden="true">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
          </div>
          <div class="speech-bubble-text speech-cloud-text" id="speechBubbleText">${renderedText}</div>
        </div>
        <button class="speech-corner-composer" id="speechBubbleReply" type="button" title="Reply to message" aria-label="Reply to message">
          <span class="speech-composer-prompt">Reply...</span>
          <span class="speech-composer-icon" aria-hidden="true">
            ${_bubbleIcon('reply', 12, '', 2.15)}
          </span>
        </button>
        <svg class="speech-beak" id="speechBubbleBeak" width="18" height="8" viewBox="0 0 18 8" aria-hidden="true" style="left: ${Math.round(this.tailOffset)}px;">
          <path d="M2 0 Q9 8 16 0 Z" fill="currentColor" />
        </svg>
      </div>
    `;

    this._bindBubbleEvents();
  }

  toggleExpanded() {
    return false;
  }

  _bindBubbleEvents() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;

    const bubbleEl = this.container.querySelector('#shimejiSpeechBubble');
    if (bubbleEl && typeof bubbleEl.addEventListener === 'function') {
      bubbleEl.addEventListener('mouseenter', () => {
        this.pauseDismiss();
        this._dismissAllHoverCards();
        this._dismissAllSnoozePills();
      });
      bubbleEl.addEventListener('mousemove', () => {
        this._dismissAllHoverCards();
        this._dismissAllSnoozePills();
      });
      bubbleEl.addEventListener('mouseleave', () => {
        this.resumeDismiss();
      });
    }

    const closeBtn = this.container.querySelector('#speechBubbleClose');
    if (closeBtn && typeof closeBtn.addEventListener === 'function') {
      closeBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.hide();
      });
    }

    const replyBtn = this.container.querySelector('#speechBubbleReply');
    if (replyBtn && typeof replyBtn.addEventListener === 'function') {
      replyBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        const contextPayload = { author: this.author || 'Companion', text: this.text };
        if (this.onReply) {
          this.onReply(contextPayload);
        }
      });
    }
  }

  _dismissAllHoverCards() {
    if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
      const cards = document.querySelectorAll('.shimeji-hover-card.visible');
      if (cards && cards.length) {
        for (let i = 0; i < cards.length; i++) {
          if (cards[i].classList && typeof cards[i].classList.remove === 'function') {
            cards[i].classList.remove('visible');
          }
        }
      }
    }
  }

  _dismissAllSnoozePills() {
    if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
      const pills = document.querySelectorAll('.shimeji-snooze-pill');
      if (pills && pills.length) {
        for (let i = 0; i < pills.length; i++) {
          if (pills[i].classList && typeof pills[i].classList.remove === 'function') {
            pills[i].classList.remove('visible');
          }
          if (pills[i].style) {
            pills[i].style.display = 'none';
          }
        }
      }
    }
  }

  _streamText(fullText) {
    const textEl = this.container ? this.container.querySelector('#speechBubbleText') : null;
    if (!textEl) {
      this.isStreaming = false;
      this._syncDismissTimer();
      return;
    }

    if (this.streamInterval) clearInterval(this.streamInterval);

    const words = String(fullText || '').split(' ');
    let currentIdx = 0;
    textEl.textContent = '';

    this.streamInterval = setInterval(() => {
      if (currentIdx < words.length) {
        textEl.textContent += (currentIdx > 0 ? ' ' : '') + words[currentIdx];
        currentIdx++;
        if (this.onLayoutRequest) this.onLayoutRequest();
      } else {
        clearInterval(this.streamInterval);
        this.streamInterval = null;
        this.isStreaming = false;
        if (typeof textEl.innerHTML === 'string') {
          textEl.innerHTML = formatRichBubbleText(fullText);
        }
        this._syncDismissTimer();
        if (this.onLayoutRequest) this.onLayoutRequest();
      }
    }, 34);
    if (this.streamInterval && typeof this.streamInterval.unref === 'function') {
      this.streamInterval.unref();
    }
  }

  _startDismissTimer(durationMs) {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    if (!this.isVisible || this._shouldHoldTtl()) return;
    if (durationMs > 0) {
      this.dismissStartTime = this._now();
      this.remainingDismissMs = durationMs;
      this.dismissTimer = setTimeout(() => {
        this.dismissTimer = null;
        if (this._shouldHoldTtl()) return;
        this.hide();
      }, durationMs);
      if (this.dismissTimer && typeof this.dismissTimer.unref === 'function') {
        this.dismissTimer.unref();
      }
    }
  }

  _pauseTimerInternal() {
    if (this.dismissTimer) {
      const elapsed = Math.max(0, this._now() - this.dismissStartTime);
      this.remainingDismissMs = Math.max(1500, (this.remainingDismissMs || this.totalDismissMs) - elapsed);
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    const el = this._getBubbleEl();
    if (el && el.classList && typeof el.classList.add === 'function') {
      el.classList.add('paused');
    }
  }

  _syncDismissTimer() {
    if (!this.isVisible) return;
    if (this._shouldHoldTtl()) {
      this._pauseTimerInternal();
    } else {
      const el = this._getBubbleEl();
      if (el && el.classList && typeof el.classList.remove === 'function') {
        el.classList.remove('paused');
      }
      if (!this.dismissTimer && this.remainingDismissMs > 0) {
        this._startDismissTimer(this.remainingDismissMs);
      }
    }
  }

  pauseDismiss() {
    if (!this.isHovered) {
      this.isHovered = true;
      this._syncDismissTimer();
    }
  }

  resumeDismiss() {
    if (this.isHovered) {
      this.isHovered = false;
      this._syncDismissTimer();
    }
  }

  hide() {
    const wasVisible = this.isVisible;
    const dismissedText = this.text;
    this.isVisible = false;
    this.isHovered = false;
    this.isExpanded = false;
    this.isThinking = false;
    this.isStreaming = false;
    this.isVariantB = false;
    this.solvedLeft = null;
    this.solvedTop = null;
    this.solvedWidth = null;

    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    if (this.streamInterval) {
      clearInterval(this.streamInterval);
      this.streamInterval = null;
    }
    if (this.fadeTimer) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }

    if (wasVisible && this.onDismiss) {
      this.onDismiss(dismissedText);
    }

    const el = this._getBubbleEl();
    if (el) {
      if (el.classList) {
        el.classList.remove('visible');
        el.classList.add('fading');
      }
      this.fadeTimer = setTimeout(() => {
        if (!this.isVisible && this.container) {
          this.container.innerHTML = '';
        }
        this.fadeTimer = null;
      }, 170);
      if (this.fadeTimer && typeof this.fadeTimer.unref === 'function') {
        this.fadeTimer.unref();
      }
    } else if (this.container) {
      this.container.innerHTML = '';
    }
  }

  setZIndex(z) {
    this.zIndex = z;
    const bubbleEl = this._getBubbleEl();
    if (bubbleEl && bubbleEl.style) {
      bubbleEl.style.zIndex = z;
    }
  }

  /**
   * Applies exact top-left solved geometry from the 2D Spatial Solver (including Variant B & Paired Chat).
   */
  applySpatialLayout(solve, isDragging = false) {
    if (!solve) return;
    this.isDragging = Boolean(isDragging);
    this.solvedLeft = Math.round(solve.x);
    this.solvedTop = Math.round(solve.y);
    this.solvedWidth = solve.w ? Math.round(solve.w) : null;
    this.flippedBelow = Boolean(solve.flippedBelow);
    this.isVariantB = Boolean(solve.isVariantB);
    if (solve.tailOffset !== undefined) {
      this.tailOffset = Math.round(solve.tailOffset);
    }
    if (solve.isChatPaired !== undefined) {
      this.setChatPaired(Boolean(solve.isChatPaired));
    }

    const bubbleEl = this._getBubbleEl();
    if (!bubbleEl) return;

    if (bubbleEl.classList) {
      bubbleEl.classList.toggle('dragging', this.isDragging);
      if (this.isDragging) bubbleEl.classList.remove?.('entering');
      bubbleEl.classList.toggle('flipped-below', this.flippedBelow);
      bubbleEl.classList.toggle('is-variant-b', this.isVariantB);
      bubbleEl.classList.toggle('is-chat-paired', this.isChatOpen);
      bubbleEl.classList.toggle('is-wing-coexisting', this.isWingOpen);
    }
    bubbleEl.style.left = `${this.solvedLeft}px`;
    bubbleEl.style.top = `${this.solvedTop}px`;
    if (this.isChatOpen && solve.w) {
      bubbleEl.style.width = `${Math.round(solve.w)}px`;
      bubbleEl.style.maxWidth = `${Math.round(solve.w)}px`;
    } else {
      bubbleEl.style.width = '';
      bubbleEl.style.maxWidth = '';
    }
    if (bubbleEl.style && typeof bubbleEl.style.setProperty === 'function') {
      bubbleEl.style.setProperty('--tail-offset', `${this.tailOffset}px`);
    } else if (bubbleEl.style) {
      bubbleEl.style['--tail-offset'] = `${this.tailOffset}px`;
    }

    const beakEl = bubbleEl.querySelector ? bubbleEl.querySelector('.speech-beak') : null;
    if (beakEl && beakEl.style) {
      beakEl.style.left = `${this.tailOffset}px`;
    }
  }

  /**
   * Standard anchor update around companion crown (headX, headY).
   * Positions L2 15px above crown (or flips below crown near ceiling) and points quadratic SVG beak at headX.
   */
  updatePosition(headX, headY, isDragging = false, options = {}) {
    this.lastX = headX;
    this.lastY = headY;
    this.isDragging = Boolean(isDragging);

    const bubbleEl = this._getBubbleEl();
    if (!bubbleEl) return;

    const winW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
    const winH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;
    const margin = 12;
    const dims = this.getDimensions();
    const w = this.isChatOpen ? 288 : dims.w;
    const h = dims.h;

    const offsetX = options.offsetX || 0;
    const offsetY = options.offsetY || 0;
    const anchorX = headX + offsetX;
    const crownY = headY + offsetY;

    let left = Math.round(anchorX - w * 0.5);
    left = Math.max(margin, Math.min(winW - w - margin, left));

    let top = Math.round(crownY - h - 15);
    let flipped = false;
    if (top < margin) {
      const belowY = Math.round((options.shellBottomY !== undefined ? options.shellBottomY : crownY + 60) + 12);
      if (belowY + h <= winH - margin) {
        top = belowY;
        flipped = true;
      } else {
        top = margin;
      }
    }

    const tailX = Math.max(18, Math.min(w - 18, Math.round(headX - left)));
    this.tailOffset = tailX;
    this.flippedBelow = flipped;

    if (bubbleEl.classList) {
      bubbleEl.classList.toggle('dragging', this.isDragging);
      if (this.isDragging) bubbleEl.classList.remove?.('entering');
      bubbleEl.classList.toggle('flipped-below', flipped);
    }
    bubbleEl.style.left = `${left}px`;
    bubbleEl.style.top = `${top}px`;
    if (bubbleEl.style && typeof bubbleEl.style.setProperty === 'function') {
      bubbleEl.style.setProperty('--tail-offset', `${tailX}px`);
    } else if (bubbleEl.style) {
      bubbleEl.style['--tail-offset'] = `${tailX}px`;
    }

    const beakEl = bubbleEl.querySelector ? bubbleEl.querySelector('.speech-beak') : null;
    if (beakEl && beakEl.style) {
      beakEl.style.left = `${tailX}px`;
    }

    if (options.zIndex !== undefined) {
      this.zIndex = options.zIndex;
      bubbleEl.style.zIndex = options.zIndex;
    }
  }
}

if (typeof window !== 'undefined') {
  window.SpeechBubbleComponent = SpeechBubbleComponent;
  window.computeSpeechReadingTtlMs = computeSpeechReadingTtlMs;
}

if (typeof module !== 'undefined') {
  module.exports = {
    SpeechBubbleComponent,
    escapeBubbleText,
    formatRichBubbleText,
    computeSpeechReadingTtlMs
  };
}
