/**
 * L5 Borderless Antigravity-Style Talk Composer (OverlayTalkBarComponent)
 * Canonical Shell UI Rig port (1:1 parity with GhostNShell 2.0 talk_bar.js & Android OverlayTalkPanel.kt).
 *
 * Canonical Geometry & Design Contracts:
 *  - Locked 288px width (border-radius: 20px), strictly zero borders (border: none !important).
 *  - Zero top header bar! Clean minimal composer surface:
 *      - Optional removable file/vision attachment chip (.ag-attachment-row)
 *      - @mention & /command autocomplete popup (.talk-autocomplete-menu)
 *      - Auto-grow <textarea id="talkInput"> (Enter sends, Shift+Enter newline, Escape closes)
 *      - Bottom toolbar: [+ (#talkPlusBtn)] [Model v (#talkModelPill)] ... [Mic (#talkMicBtn)] [Send/Stop (#talkSendBtn)]
 *  - Preserves unsent draftText across close/reopen (Scenario 2 — Flow 1).
 */

const _TalkIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _talkIcon(name, size = 15, extraClass = '', strokeWidth = 2.0) {
  if (_TalkIcons && typeof _TalkIcons.renderHudIcon === 'function') {
    return _TalkIcons.renderHudIcon(name, size, extraClass, strokeWidth);
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

function _escapeAttr(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SLASH_COMMANDS = [
  { token: '/meat', hint: 'Drop pirate meat' },
  { token: '/coin', hint: 'Drop gold coin' },
  { token: '/cake', hint: 'Drop shortcake' },
  { token: '/size', hint: '75 | 100 | 145' },
  { token: '/dnd', hint: 'Toggle Do Not Disturb' },
  { token: '/hover', hint: 'Toggle on-hover shell pill' },
  { token: '/snooze', hint: 'Enter deep sleep' },
  { token: '/wake', hint: 'Wake sleeping shell' },
  { token: '/pin', hint: 'Pin / unpin shell spot' },
  { token: '/theme', hint: 'Switch glass theme' },
  { token: '/light', hint: 'Toggle living light' },
  { token: '/signature', hint: 'Play signature reaction' },
  { token: '/center', hint: 'Recenter shell on screen' },
  { token: '/stack', hint: 'Stack companions' },
  { token: '/race', hint: 'Race companions' },
  { token: '/leapfrog', hint: 'Play leapfrog' },
  { token: '/clear', hint: 'Dismiss message modal' }
];

class OverlayTalkBarComponent {
  constructor(options = {}) {
    this.container = options.container || (typeof document !== 'undefined' ? document.getElementById('talkBarContainer') : null);
    this.characterName = options.characterName || 'Luffy';
    this.visionAttached = Boolean(options.visionAttached);
    this.attachedFileName = options.attachedFileName || '';
    this.attachment = { screenshotBase64: options.attachedImageDataUrl || null };
    this.status = '';
    this.recognition = null;
    this.SpeechRecognition = options.SpeechRecognition || globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    this.draftText = options.draftText || '';
    this.isListening = false;
    this.voiceStarted = false;
    this.isBusy = false;
    this.replyContext = options.replyContext || null;
    this.isExpanded = true;
    this.isVisible = options.isVisible !== undefined ? Boolean(options.isVisible) : false;

    this.cadenceList = options.cadenceList || ['Active', 'Bal', 'Chill', 'Mute'];
    this.cadence = options.cadence || 'Bal';
    this.models = ['Gemini 2.5 Pro', 'Gemini 2.5 Flash', 'Claude Sonnet 4.6'];
    this.modelIdx = 0;

    this.autocompleteItems = [];
    this.autocompleteIdx = 0;

    this.onCadenceChange = options.onCadenceChange || (() => {});
    this.onSendMessage = options.onSendMessage || (() => {});
    this.onSlashCommand = options.onSlashCommand || null;
    this.onStopGeneration = options.onStopGeneration || null;
    this.onVisionToggle = options.onVisionToggle || (() => {});
    this.onExpandChange = options.onExpandChange || (() => {});
    this.onVisibilityChange = options.onVisibilityChange || (() => {});
    this.onDismiss = options.onDismiss || null;
    this.onRender = options.onRender || (() => {});
    this.onHeightChange = options.onHeightChange || null;

    this.left = options.left !== undefined ? options.left : null;
    this.top = options.top !== undefined ? options.top : null;
    this.isDragging = false;
  }

  getDimensions() {
    const el = this._getBarEl();
    if (el && el.offsetWidth > 0 && el.offsetHeight > 0) {
      return { w: 288, h: el.offsetHeight };
    }
    return { w: 288, h: (this.attachedFileName || this.visionAttached) ? 104 : 78 };
  }

  _getBarEl() {
    return (this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#overlayTalkBar')
      : null) || (typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('overlayTalkBar')
      : null);
  }

  setBusy(isBusy) {
    const next = Boolean(isBusy);
    if (this.isBusy === next) return;
    this.isBusy = next;
    if (this.isVisible) this.render();
  }

  setReplyContext(ctx) {
    this.replyContext = ctx && ctx.text ? {
      author: ctx.author || this.characterName,
      text: String(ctx.text).slice(0, 96),
      prefill: ctx.prefill || ''
    } : null;
    if (this.replyContext && this.replyContext.prefill) {
      this.draftText = this.replyContext.prefill;
    }
    if (this.isVisible) {
      this.render();
    }
  }

  clearAttachment() {
    this.attachment = {};
    this.attachedFileName = '';
    this.visionAttached = false;
    this.status = '';
  }

  attachFile(fileName, asVision = false, data = {}) {
    this.clearAttachment();
    this.attachedFileName = String(fileName || '').trim();
    this.visionAttached = asVision;
    this.attachment = data;
    if (this.isVisible) {
      this.render();
      this.focusInput();
    }
  }

  readFile(file) {
    const image = file.type.startsWith('image/');
    const pdf = /\.pdf$/i.test(file.name);
    if (!image && !pdf && !/\.(txt|md|json|js|py|kt)$/i.test(file.name)) {
      return this.showStatus('Choose an image, PDF, or text file.');
    }
    const pending = { loading: true };
    this.attachFile(file.name, image, pending);
    const reader = new FileReader();
    reader.onload = () => {
      // A removed or replaced file must never reappear after the async read.
      if (this.attachment !== pending) return;
      const data = image || pdf
        ? { screenshotBase64: pdf ? reader.result.replace(/^data:[^;]*;/, 'data:application/pdf;') : reader.result }
        : { fileText: reader.result };
      this.attachFile(file.name, image, data);
    };
    reader.onerror = () => {
      if (this.attachment !== pending) return;
      this.clearAttachment();
      this.showStatus('Could not read the selected file. Try again.');
    };
    if (image || pdf) reader.readAsDataURL(file);
    else reader.readAsText(file);
  }

  showStatus(message) {
    this.status = message;
    if (this.isVisible) {
      this.render();
      this.focusInput();
    }
  }

  openFilePicker() {
    const fileInput = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkFileInput')
      : null;
    if (fileInput && typeof fileInput.click === 'function') {
      fileInput.click();
    }
  }

  focusInput() {
    const input = (this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkInput')
      : null) || (typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('talkInput')
      : null);
    if (input && typeof input.focus === 'function') {
      input.focus();
      if (typeof input.setSelectionRange === 'function') {
        const len = (input.value || '').length;
        try { input.setSelectionRange(len, len); } catch (_) {}
      }
    }
  }

  setPosition(left, top, isDragging = false) {
    this.left = left;
    this.top = top;
    this.isDragging = Boolean(isDragging);
    const el = this._getBarEl();
    if (el) {
      if (el.classList) {
        el.classList.toggle('dragging', this.isDragging);
        if (this.isDragging && el.dataset) el.dataset.entering = 'false';
      }
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
      if (this.autocompleteItems.length) this._positionAutocomplete(el.querySelector('#talkAutocompleteMenu'));
    }
  }

  render() {
    if (!this.container) return;

    const prevEl = this._getBarEl();
    const previousInput = prevEl?.querySelector?.('#talkInput');
    const restoreFocus = previousInput && typeof document !== 'undefined' && document.activeElement === previousInput;
    this.autocompleteItems = [];
    const entering = this.isVisible && !prevEl?.classList?.contains?.('visible');
    const prevLeft = this.left !== null ? `${Math.round(this.left)}px` : (prevEl ? prevEl.style.left : '');
    const prevTop = this.top !== null ? `${Math.round(this.top)}px` : (prevEl ? prevEl.style.top : '');
    const displayStyle = this.isVisible ? 'flex' : 'none';
    const isDragging = prevEl && prevEl.classList ? prevEl.classList.contains('dragging') : Boolean(this.isDragging);

    const styleParts = [`width: 288px;`, `display: ${displayStyle};`];
    if (prevLeft) styleParts.unshift(`left: ${prevLeft};`);
    if (prevTop) styleParts.splice(1, 0, `top: ${prevTop};`);
    const styleAttr = `style="${styleParts.join(' ')}"`;

    const activeModel = this.models[this.modelIdx] || 'Gemini 2.5 Pro';
    const hasAttachment = Boolean(this.attachedFileName || this.visionAttached);
    const attachmentLabel = this.attachedFileName || (this.visionAttached ? 'Screen Snap.png' : '');
    const isSendReady = Boolean(this.draftText.trim().length > 0 || hasAttachment || this.isBusy);

    const placeholderText = this.voiceStarted
      ? 'Listening... speak naturally'
      : this.isListening ? 'Starting voice input…'
      : `Message ${_escapeAttr(this.characterName)}... (@ /)`;

    this.container.innerHTML = `
      <div class="overlay-talk-bar shell-talk-bar expanded ${isDragging ? 'dragging' : ''} ${this.isVisible ? 'visible' : 'hidden'}" id="overlayTalkBar" data-entering="${entering}" ${styleAttr} data-companion-name="${_escapeAttr(this.characterName)}">
        <div class="talk-autocomplete-menu" id="talkAutocompleteMenu" role="listbox"></div>

        <div class="ag-attachment-row ${hasAttachment ? 'is-visible' : ''}" id="talkAttachmentRow">
          <div class="ag-attachment-chip" id="talkVisionChip">
            ${_talkIcon('fileText', 12, '', 2.0)}
            <span class="ag-attachment-name" id="talkAttachmentName">${_escapeAttr(attachmentLabel)}</span>
            <button class="ag-attachment-remove" id="talkAttachmentRemove" type="button" title="Remove attachment" aria-label="Remove attachment">
              ${_talkIcon('close', 10, '', 2.3)}
            </button>
          </div>
        </div>

        <input type="file" id="talkFileInput" style="display: none;" accept="image/*,.txt,.md,.pdf,.json,.js,.py,.kt" />

        ${this.status ? `<div class="talk-status" role="status">${_escapeAttr(this.status)}</div>` : ''}
        <div class="talk-input-body">
          <textarea class="talk-text-input chat-talk-input" id="talkInput" rows="1" placeholder="${placeholderText}" autocomplete="off">${_escapeAttr(this.draftText)}</textarea>
        </div>

        <div class="talk-input-row ag-composer-toolbar">
          <div class="toolbar-left-group ag-toolbar-left">
            <button class="btn-action-plus ag-tool-icon-btn" id="talkPlusBtn" type="button" title="Attach file or image" aria-label="Attach file or image">
              ${_talkIcon('plus', 15, '', 2.1)}
            </button>

            <button class="talk-model-pill ag-model-selector" id="talkModelPill" type="button" title="Switch model (${_escapeAttr(activeModel)})">
              <span class="ag-chevron">${_talkIcon('chevronDown', 11, '', 2.2)}</span>
              <span class="model-name" id="talkModelLabel">${_escapeAttr(activeModel)}</span>
            </button>
          </div>

          <div class="toolbar-right-group ag-toolbar-right">
            <button class="talk-mic-btn ag-tool-icon-btn ${this.voiceStarted ? 'is-recording listening' : ''}" id="talkMicBtn"${this.voiceStarted ? ' data-shell-live="listening"' : ''} aria-pressed="${this.voiceStarted}" type="button" title="Voice input" aria-label="Voice input">
              ${_talkIcon('mic', 14, '', 2.0)}
            </button>

            <button class="talk-send-btn ag-send-circle-btn ${isSendReady ? 'is-ready active' : ''} ${this.isBusy ? 'is-busy' : ''}" id="talkSendBtn" ${this.attachment.loading && !this.isBusy ? 'disabled' : ''} type="button" title="${this.isBusy ? 'Stop response' : 'Send message (Enter)'}" aria-label="${this.isBusy ? 'Stop response' : 'Send message'}">
              ${this.isBusy ? _talkIcon('stopSquare', 12, '', 2.0) : _talkIcon('arrowUp', 14, '', 2.4)}
            </button>
          </div>
        </div>
      </div>
    `;

    this._renderedDraftText = String(this.draftText || '');
    const renderedInput = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkInput')
      : null;
    if (renderedInput && typeof this.draftText === 'string') {
      renderedInput.value = this.draftText;
    }
    this._bindEvents();
    this._syncTextareaHeight();
    if (restoreFocus && this.isVisible) {
      renderedInput.focus();
      if (previousInput.value === renderedInput.value) {
        renderedInput.setSelectionRange(previousInput.selectionStart, previousInput.selectionEnd);
      }
    }
    if (this.onRender) this.onRender();
  }

  _syncTextareaHeight() {
    const input = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkInput')
      : null;
    if (!input || !input.style) return;
    input.style.height = 'auto';
    const scrollH = Number(input.scrollHeight) || 22;
    const clamped = Math.max(22, Math.min(86, scrollH));
    input.style.height = `${clamped}px`;
    if (this.onHeightChange) this.onHeightChange();
  }

  _updateAutocomplete(val) {
    const menuEl = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkAutocompleteMenu')
      : null;
    if (!menuEl) return;

    const text = String(val || '');
    const trimmed = text.trimStart();
    let matches = [];

    if (trimmed.startsWith('/') && !trimmed.includes(' ')) {
      const q = trimmed.toLowerCase();
      matches = SLASH_COMMANDS.filter((c) => c.token.startsWith(q));
    } else {
      const atMatch = text.match(/(?:^|\s)@([a-zA-Z0-9_-]*)$/);
      if (atMatch) {
        const q = (atMatch[1] || '').toLowerCase();
        const mentionToken = `@${String(this.characterName || 'shell').toLowerCase().replace(/\s+/g, '_')}`;
        const candidates = [
          { token: mentionToken, hint: `Mention ${this.characterName}` },
          { token: '@screen', hint: 'Attach live desktop context' }
        ];
        matches = candidates.filter((c) => c.token.slice(1).startsWith(q));
      }
    }

    this.autocompleteItems = matches;
    if (matches.length === 0) {
      if (menuEl.classList) menuEl.classList.remove('is-open');
      menuEl.innerHTML = '';
      return;
    }

    this.autocompleteIdx = Math.min(this.autocompleteIdx, matches.length - 1);
    menuEl.innerHTML = matches.map((item, idx) => `
      <button class="talk-ac-item ${idx === this.autocompleteIdx ? 'is-selected' : ''}" type="button" data-ac-token="${_escapeAttr(item.token)}">
        <span class="ac-token">${_escapeAttr(item.token)}</span>
        <span class="ac-hint">${_escapeAttr(item.hint)}</span>
      </button>
    `).join('');
    if (menuEl.classList) menuEl.classList.add('is-open');
    this._positionAutocomplete(menuEl);
    menuEl.querySelector?.('.is-selected')?.scrollIntoView?.({ block: 'nearest' });

    const btns = menuEl.querySelectorAll ? menuEl.querySelectorAll('[data-ac-token]') : [];
    if (btns && btns.forEach) {
      btns.forEach((btn) => {
        btn.addEventListener('mousedown', (e) => {
          if (e && typeof e.preventDefault === 'function') e.preventDefault();
        });
        btn.addEventListener('click', () => {
          const tok = btn.getAttribute('data-ac-token') || '';
          this._applyAutocompleteToken(tok);
        });
      });
    }
  }

  _positionAutocomplete(menu) {
    const bar = this._getBarEl();
    if (!bar?.getBoundingClientRect || !menu?.style) return;
    const rect = bar.getBoundingClientRect();
    const viewport = window.ghostShellOverlay?.getMonitorViewportBounds?.(rect.x, rect.y, rect.width, rect.height);
    const above = rect.top - (viewport?.minY ?? 0) - 12;
    const below = (viewport?.maxY ?? window.innerHeight) - rect.bottom - 12;
    const flip = above < 184 && below > above;
    menu.style.top = flip ? 'calc(100% + 6px)' : 'auto';
    menu.style.bottom = flip ? 'auto' : 'calc(100% + 6px)';
    menu.style.maxHeight = Math.max(36, Math.min(184, flip ? below : above)) + 'px';
  }

  _applyAutocompleteToken(token) {
    if (!token) return;
    const input = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkInput')
      : null;
    if (!input) return;

    if (token.startsWith('/')) {
      input.value = `${token} `;
    } else if (token.startsWith('@')) {
      input.value = String(input.value || '').replace(/(?:^|\s)@[a-zA-Z0-9_-]*$/, (m) => (m.startsWith(' ') ? ` ${token} ` : `${token} `));
      if (token === '@screen') {
        this.draftText = input.value;
        this.attachFile('', true, { screen: true });
        this.onVisionToggle(true);
        return;
      }
    }
    this.draftText = input.value;
    this._updateAutocomplete('');
    this._syncSendButtonState();
    this.focusInput();
  }

  _syncSendButtonState() {
    const sendBtn = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkSendBtn')
      : null;
    if (!sendBtn || !sendBtn.classList) return;
    const hasAttachment = Boolean(this.attachedFileName || this.visionAttached);
    const isReady = Boolean(this.draftText.trim().length > 0 || hasAttachment || this.isBusy);
    sendBtn.classList.toggle('is-ready', isReady);
    sendBtn.classList.toggle('active', isReady);
  }

  _bindEvents() {
    if (!this.container || typeof this.container.querySelector !== 'function') return;

    const plusBtn = this.container.querySelector('#talkPlusBtn');
    const fileInput = this.container.querySelector('#talkFileInput');
    if (plusBtn) {
      plusBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (fileInput && typeof fileInput.click === 'function') {
          fileInput.click();
        }
      });
    }

    if (fileInput) {
      fileInput.addEventListener('change', () => {
        const f = fileInput.files && fileInput.files[0];
        if (f?.name) this.readFile(f);
      });
    }

    const removeAttachBtn = this.container.querySelector('#talkAttachmentRemove');
    if (removeAttachBtn) {
      removeAttachBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (this.attachment.screen) this.draftText = this.draftText.replace(/@screen\b/g, '').trimEnd();
        this.clearAttachment();
        this.onVisionToggle(false);
        this.render();
        this.focusInput();
      });
    }

    const modelPill = this.container.querySelector('#talkModelPill');
    if (modelPill) {
      modelPill.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.modelIdx = (this.modelIdx + 1) % this.models.length;
        this.render();
        this.focusInput();
      });
    }

    const micBtn = this.container.querySelector('#talkMicBtn');
    if (micBtn) {
      micBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.toggleVoiceListening();
      });
    }

    const input = this.container.querySelector('#talkInput');
    const sendBtn = this.container.querySelector('#talkSendBtn');

    const doSend = () => {
      if (this.isBusy) {
        if (this.onStopGeneration) this.onStopGeneration();
        this.setBusy(false);
        return;
      }
      const rawVal = input ? input.value : this.draftText;
      const text = String(rawVal || '').trim();
      const hasAttachment = Boolean(this.attachedFileName || this.visionAttached);
      if (!text && !hasAttachment) return;

      // Slash command dispatch
      if (text.startsWith('/') && this.handleSlashCommand(text)) {
        return;
      }

      if (this.attachment.loading) return;
      const finalPrompt = text || (this.attachedFileName ? `[Attached: ${this.attachedFileName}]` : 'Inspect my current screen.');
      const attachment = { ...this.attachment, replyTo: this.replyContext?.text };
      const sendWithVision = Boolean(this.visionAttached);
      this.stopListening();
      this.draftText = '';
      this.clearAttachment();
      this.replyContext = null;
      this.render();
      this.onSendMessage(finalPrompt, sendWithVision, attachment);
      this.focusInput();
    };

    if (sendBtn) {
      sendBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        doSend();
      });
    }

    if (input) {
      input.addEventListener('input', () => {
        this.draftText = input.value || '';
        this.autocompleteIdx = 0;
        this._syncTextareaHeight();
        this._syncSendButtonState();
        this._updateAutocomplete(this.draftText);
      });

      input.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (this.autocompleteItems && this.autocompleteItems.length > 0) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this._updateAutocomplete('');
            return;
          }
          if (e.key === 'Tab') {
            e.preventDefault();
            const chosen = this.autocompleteItems[this.autocompleteIdx] || this.autocompleteItems[0];
            if (chosen) this._applyAutocompleteToken(chosen.token);
            return;
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            this.autocompleteIdx = (this.autocompleteIdx + 1) % this.autocompleteItems.length;
            this._updateAutocomplete(this.draftText);
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            this.autocompleteIdx = (this.autocompleteIdx - 1 + this.autocompleteItems.length) % this.autocompleteItems.length;
            this._updateAutocomplete(this.draftText);
            return;
          }
        }

        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (!this.isBusy) doSend();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          if (this.onDismiss) {
            this.onDismiss();
          } else if (typeof window !== 'undefined' && window.ghostShellOverlay && typeof window.ghostShellOverlay.closeAllChromeToIdle === 'function') {
            window.ghostShellOverlay.closeAllChromeToIdle();
          } else if (typeof window !== 'undefined' && window.ghostShellOverlay) {
            window.ghostShellOverlay.toggleTalkBar();
          } else {
            this.hide();
          }
        }
      });
    }
  }

  show() {
    this.isVisible = true;
    this.isExpanded = true;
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
    this.render();
    const el = this._getBarEl();
    if (el) {
      el.style.display = 'flex';
      if (el.classList) {
        el.classList.remove('hidden');
        el.classList.add('visible');
      }
    }
    this.focusInput();
    if (this.onVisibilityChange) this.onVisibilityChange(true);
  }

  handleSlashCommand(rawCmd) {
    const text = String(rawCmd || '').trim();
    if (!text.startsWith('/') || !this.onSlashCommand) return false;
    const handled = Boolean(this.onSlashCommand(text));
    if (handled) {
      this.draftText = '';
      this._renderedDraftText = '';
      const input = this.container && typeof this.container.querySelector === 'function'
        ? this.container.querySelector('#talkInput')
        : null;
      if (input) input.value = '';
      this._updateAutocomplete('');
      this._syncTextareaHeight();
      this._syncSendButtonState();
    }
    return handled;
  }

  hide() {
    // Capture current unsent draftText before hiding so Scenario 2 Flow 1 preserves user input!
    const input = this.container && typeof this.container.querySelector === 'function'
      ? this.container.querySelector('#talkInput')
      : null;
    if (input && typeof input.value === 'string' && input.value !== (this._renderedDraftText || '')) {
      this.draftText = input.value;
    }

    const wasVisible = this.isVisible;
    this.isVisible = false;
    this.autocompleteItems = [];
    this.stopListening();
    this.status = '';
    const el = this._getBarEl();
    if (el) {
      el.style.display = 'none';
      if (el.classList) {
        el.classList.add('hidden');
        el.classList.remove('visible');
      }
    } else {
      this.render();
    }
    if (wasVisible && this.onVisibilityChange) {
      this.onVisibilityChange(false);
    }
  }

  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
    return this.isVisible;
  }

  expand() {
    if (!this.isVisible || !this.isExpanded) this.show();
    if (this.onExpandChange) this.onExpandChange(true);
  }

  collapse() {
    this.isExpanded = false;
    this.hide();
    if (this.onExpandChange) this.onExpandChange(false);
  }

  stopListening() {
    const recognition = this.recognition;
    this.recognition = null;
    this.isListening = false;
    this.voiceStarted = false;
    this.container?.querySelector?.('#talkMicBtn')?.removeAttribute?.('data-shell-live');
    recognition?.abort();
  }

  async toggleVoiceListening() {
    if (this.isListening) {
      this.stopListening();
      this.render();
      this.focusInput();
      return;
    }
    this.focusInput();
    const nativeDictation = globalThis.window?.ghostShellApi?.startDictation;
    if (nativeDictation) {
      // macOS owns the listening indicator and inserts text into the focused field.
      try {
        if (await nativeDictation()) return;
      } catch (_) {}
      this.showStatus(window.ghostShellApi.platform === 'win32'
        ? 'No dictation added. Check microphone access or use Windows + H.'
        : 'Enable Dictation in System Settings → Keyboard, then try again.');
      return;
    }
    if (!this.SpeechRecognition) {
      this.showStatus('Voice input is unavailable here. Use your keyboard’s dictation shortcut.');
      return;
    }
    try {
      const recognition = new this.SpeechRecognition();
      this.recognition = recognition;
      this.isListening = true;
      this.showStatus('');
      recognition.onstart = () => {
        if (this.recognition !== recognition) return;
        this.voiceStarted = true;
        if (this.isVisible) this.render();
      };
      recognition.onresult = event => {
        if (this.recognition !== recognition) return;
        const transcript = event.results[event.resultIndex][0].transcript;
        this.draftText = [this.draftText, transcript].filter(Boolean).join(' ');
        this.showStatus('');
      };
      recognition.onend = recognition.onerror = event => {
        if (this.recognition !== recognition) return;
        this.recognition = null;
        this.voiceStarted = false;
        this.isListening = false;
        this.showStatus(event?.error ? 'Voice input failed. Check microphone access or use system dictation.' : '');
      };
      recognition.start();
    } catch (_) {
      this.recognition = null;
      this.voiceStarted = false;
      this.isListening = false;
      this.showStatus('Voice input could not start. Use system dictation.');
    }
  }

  setCharacterName(name) {
    this.characterName = name || 'Companion';
    if (this.isVisible) this.render();
  }

  setCadence(cadence) {
    this.cadence = cadence === 'Balanced' ? 'Bal' : cadence;
  }
}

if (typeof window !== 'undefined') {
  window.OverlayTalkBarComponent = OverlayTalkBarComponent;
}

if (typeof module !== 'undefined') {
  module.exports = { OverlayTalkBarComponent, SLASH_COMMANDS };
}
