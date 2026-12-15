/**
 * GhostShell 2.0 — Clean Conversational Chat Workspace (`#tab-chat`)
 * Elevated Liquid-Glass Cards with Strictly Zero Borders (`border: none !important;`)
 *
 * Features:
 *  - Minimal header with active shell sprite, display name, bond pill, Character Card shortcut, and New Thread action
 *  - Auto-vanishing starter chips once conversation starts
 *  - Hover-on-appear message actions (Copy, Speak, Dismiss)
 *  - Zero-scrollbar auto-expanding textarea, @mentions, /commands, Vision & 4s Clip attachments, and model selector
 */

const _ChatHudIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _chatIcon(name, size = 15, extraClass = '') {
  if (_ChatHudIcons && typeof _ChatHudIcons.renderHudIcon === 'function') {
    return _ChatHudIcons.renderHudIcon(name, size, extraClass);
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

const CHAT_PENCIL_SVG = `<svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="pencil"><path d="M12.085 6.5l5.415 5.415l-8.793 8.792a1 1 0 0 1 -.707 .293h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 .293 -.707zm5.406 -2.698a3.828 3.828 0 0 1 1.716 6.405l-.292 .293l-5.415 -5.415l.293 -.292a3.83 3.83 0 0 1 3.698 -.991"/></svg>`;
const CHAT_COPY_SVG = `<svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="copy"><path d="M20.926 7.074a3.67 3.67 0 0 1 1.074 2.593v8.666a3.667 3.667 0 0 1 -3.667 3.667h-8.666a3.667 3.667 0 0 1 -3.667 -3.667v-8.666q 0 -.053 .005 -.102a3.66 3.66 0 0 1 3.662 -3.565h8.666c.973 0 1.905 .386 2.593 1.074"/><path d="M17.374 3.514a1 1 0 1 1 -1.748 .972c-.221 -.398 -.342 -.486 -.626 -.486h-10c-.548 0 -1 .452 -1 1v9.998c0 .36 .194 .692 .507 .87a1 1 0 1 1 -.99 1.738a3 3 0 0 1 -1.517 -2.606v-10c0 -1.652 1.348 -3 3 -3h10c1.094 0 1.828 .533 2.374 1.514"/></svg>`;

class ChatComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined') ? document.getElementById('chatContainer') : null;
    this.messages = [];
    this.visionAttached = false;
    this.isGenerating = false;
    this.streamTimer = null;
    this.attachedThumbnail = null;
    this.attachedClip = null;
    this.models = [
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
      { id: 'Claude Sonnet 4.6', name: 'Claude Sonnet 4.6', tier: 'OpenRouter' },
      { id: 'local-companion', name: 'Local Heuristic', tier: 'On-Device' }
    ];
    this.activeModel = this.models[0].id;
    this.activeModelName = this.models[0].name;
    this.activeModelTier = '';
    this.pendingRequest = null;
    this.attachmentVersion = 0;
    this.modelMenuOpen = false;
    this.plusMenuOpen = false;
  }

  _getCardAndProfile(curShell) {
    const store = this.app && this.app.cardStore ? this.app.cardStore : null;
    const card = store && typeof store.getCharacterCard === 'function'
      ? store.getCharacterCard(curShell)
      : null;
    const profile = store && typeof store.getUserProfile === 'function'
      ? store.getUserProfile()
      : null;
    return {
      displayName: (card && card.displayName) || curShell.shortName || curShell.name,
      relationship: (card && card.relationship && card.relationship !== 'default')
        ? card.relationship
        : ((profile && profile.defaultRelationship) || 'co-pilot'),
      greeting: (card && card.greeting) || `Ahoy! I am ${curShell.name}. Ready to assist you on your desktop!`,
      userName: (profile && profile.userName) || 'Master'
    };
  }

  _formatRelLabel(relId) {
    const map = {
      'co-pilot': 'Co-Pilot',
      'best-friend': 'Best Friend',
      'crewmate': 'Crewmate',
      'mentor': 'Mentor / TA',
      'mentor / ta': 'Mentor / TA',
      'rival': 'Playful Rival',
      'playful rival': 'Playful Rival'
    };
    const key = String(relId || '').trim().toLowerCase();
    return map[key] || (relId && String(relId).trim()) || 'Co-Pilot';
  }

  render() {
    if (!this.container) return;
    const curShell = this.app ? this.app.getCurrentShell() : { id: 'luffy_shimeji', name: 'Luffy', quote: 'Ready!' };
    this.shellId = curShell.id;
    const meta = this._getCardAndProfile(curShell);
    const basePath = (typeof getShellAssetBasePath === 'function' && curShell && curShell.assetDir)
      ? getShellAssetBasePath(curShell)
      : `../../assets/characters/${curShell.assetDir || 'ghostshell'}`;
    const spriteSrc = curShell.avatar || `${basePath}/idle.gif`;

    if (this.messages.length === 0) {
      this.messages.push({
        sender: meta.displayName,
        text: meta.greeting,
        greeting: true,
        isUser: false,
        avatar: spriteSrc,
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      });
    }

    this.modelMenuOpen = this.plusMenuOpen = false;
    this.container.innerHTML = `
      <div class="chat-header-row" id="chatHeaderRow">
        <div class="chat-persona-pill">
          <img class="chat-header-sprite" id="chatHeaderSprite" src="${spriteSrc}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${this._escapeHtml(meta.displayName)}" />
          <div class="chat-title-group">
            <div class="chat-title-line">
              <span class="chat-title" id="chatTitleMain">${this._escapeHtml(meta.displayName)}</span>
              <span class="chat-bond-pill" id="chatBondPill">${this._escapeHtml(this._formatRelLabel(meta.relationship))}</span>
            </div>
            <span class="chat-persona-quote" id="chatBioQuote">"${this._escapeHtml(curShell.quote || 'Ready for action.')}"</span>
          </div>
        </div>
        <div class="chat-header-actions">
          <button type="button" class="ghost-pill-btn" id="btnChatEditCard" title="Edit Character Card">
            ${CHAT_PENCIL_SVG}
            <span>Character Card</span>
          </button>
          <button type="button" class="ghost-pill-btn" id="btnChatNewThread" title="New conversation" aria-label="New conversation">
            ${_chatIcon("plus", 16)} <span>New chat</span>
          </button>
        </div>
      </div>

      <div class="chat-conversation">
        <div class="chat-messages-log" role="log" aria-label="Conversation" id="chatMessagesLog"></div>
        <button type="button" id="chatJumpLatest" hidden>${_chatIcon('chevronDown', 15)} Latest</button>
      </div>
      <div class="chat-request-state" id="chatRequestState" role="status" hidden>${_chatIcon('waveform', 16)} <span></span></div>

      <div class="chat-prompt-chips" id="chatPromptChipsRow">
        <button type="button" class="prompt-chip accent" id="btnVisionScan">
          ${_chatIcon('visionScan', 19)} <span>Scan workspace</span>
        </button>
        <button type="button" class="prompt-chip" data-prompt="What are we tackling first today?">
          ${_chatIcon('dashboard', 19)} <span>Plan my day</span>
        </button>
        <button type="button" class="prompt-chip" data-prompt="What special moves can you do?">
          ${_chatIcon('sparkles', 19)} <span>Special moves</span>
        </button>
        <button type="button" class="prompt-chip" data-prompt="Keep me focused for the next 25 minutes.">
          ${_chatIcon('zap', 19)} <span>Focus for 25 min</span>
        </button>
      </div>

      <div class="chat-dock-bar">
        <div class="talk-vision-chip ${this.visionAttached ? 'attached' : ''}" id="chatVisionChip" style="display: none;">
          <span class="vision-chip-text">${this.visionAttached ? 'Vision Attached' : 'Screen Perception'}</span>
        </div>

        <div class="shell-chat-input-card" id="shellChatInputCard">
          <div class="input-card-attachments" id="inputCardAttachments" style="${(this.visionAttached || this.attachedThumbnail || this.attachedClip) ? 'display: flex;' : 'display: none;'}">
            <div class="input-card-thumbnail" id="chatAttachmentThumb" title="Attached context">
              ${this.attachedClip
                ? `<span class="thumbnail-clip-badge">${_chatIcon('film', 14)} <span>${this.attachedClip.frameCount || 4}f Clip</span></span>`
                : (this.attachedThumbnail ? `<img src="${this.attachedThumbnail}" class="thumbnail-img" alt="attachment"/>` : `<span class="thumbnail-icon">${_chatIcon('vision', 14)}</span>`)}
              <button type="button" class="thumbnail-remove" id="btnRemoveAttachment" title="Remove attachment" aria-label="Remove attachment">${_chatIcon('close', 11)}</button>
            </div>
          </div>

          <div class="input-card-body">
            <textarea
              class="input-card-textarea auto-grow-textarea"
              id="chatInput"
              aria-label="Message" aria-controls="chatAutocompletePopup" aria-autocomplete="list"
              placeholder="Ask anything, @ to mention, / for actions"
              rows="1"
            ></textarea>
          </div>

          <div class="input-card-toolbar">
            <div class="toolbar-left-group">
              <button type="button" class="btn-action-plus" id="btnChatPlus" aria-expanded="false" aria-controls="plusActionsMenu" title="Add attachment or command">
                <svg class="hud-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" data-shell-icon="plus">
                  <path fill-rule="evenodd" d="M12 3.75a.75.75 0 0 1 .75.75v6.75h6.75a.75.75 0 0 1 0 1.5h-6.75v6.75a.75.75 0 0 1-1.5 0v-6.75H4.5a.75.75 0 0 1 0-1.5h6.75V4.5a.75.75 0 0 1 .75-.75Z" clip-rule="evenodd"/>
                </svg>
              </button>

              <div class="plus-actions-menu" id="plusActionsMenu" style="display: none;">
                <button type="button" class="action-menu-item" data-action="vision">
                  <span class="menu-item-icon">${_chatIcon('vision', 15)}</span>
                  <span class="menu-item-label">Screen Snapshot</span>
                </button>
                <button type="button" class="action-menu-item" data-action="video_clip">
                  <span class="menu-item-icon">${_chatIcon('film', 15)}</span>
                  <span class="menu-item-label">Record Screen Clip (4s)</span>
                </button>
                <button type="button" class="action-menu-item" data-action="file">
                  <span class="menu-item-icon">${_chatIcon('photo', 15)}</span>
                  <span class="menu-item-label">Attach Image</span>
                </button>
                <button type="button" class="action-menu-item" data-action="mention">
                  <span class="menu-item-icon">${_chatIcon('atSymbol', 15)}</span>
                  <span class="menu-item-label">Mention Shell</span>
                </button>
                <button type="button" class="action-menu-item" data-action="actions">
                  <span class="menu-item-icon">${_chatIcon('commandLine', 15)}</span>
                  <span class="menu-item-label">Quick Actions</span>
                </button>
              </div>

              <div class="model-selector-container" id="modelSelectorContainer">
                <button type="button" class="btn-model-selector" id="btnModelSelector" aria-expanded="false" aria-controls="modelDropdownMenu" title="Select AI Model">
                  <span class="model-name" id="currentModelName">${this.activeModelName}</span>
                  <span class="model-tier" id="currentModelTier">${this.activeModelTier}</span>
                  <svg class="model-chevron hud-svg-icon" id="modelChevron" viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true" data-shell-icon="chevronDown">
                    <path fill-rule="evenodd" d="M12.53 16.28a.75.75 0 0 1-1.06 0l-7.5-7.5a.75.75 0 0 1 1.06-1.06L12 14.69l6.97-6.97a.75.75 0 1 1 1.06 1.06l-7.5 7.5Z" clip-rule="evenodd"/>
                  </svg>
                </button>

                <div class="model-dropdown-menu" id="modelDropdownMenu" style="display: none;">
                  ${this.models.map(({ id, name, tier = '' }) => `
                    <button type="button" aria-pressed="${this.activeModel === id}" class="model-dropdown-item ${this.activeModel === id ? 'active' : ''}" data-model="${id}" data-name="${name}" data-tier="${tier}">
                      <div class="model-item-info">
                        <span class="model-item-title">${name}</span>
                        ${tier ? `<span class="model-item-badge">${tier}</span>` : ''}
                      </div>
                      <span class="model-item-check">${this.activeModel === id ? _chatIcon('check', 12) : ''}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="toolbar-right-group">
              <button type="button" class="btn-voice-mic" id="chatMicBtn" title="Voice Dictation">
                <svg class="hud-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" data-shell-icon="mic">
                  <path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z"/><path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z"/>
                </svg>
              </button>

              <button type="button" class="btn-chat-action ${this.isGenerating ? 'state-stop' : 'state-send'}" id="btnChatAction" title="${this.isGenerating ? 'Stop generating' : 'Send message'}">
                <svg class="action-icon-send hud-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" data-shell-icon="arrowUp">
                  <path fill-rule="evenodd" d="M11.47 2.47a.75.75 0 0 1 1.06 0l7.5 7.5a.75.75 0 1 1-1.06 1.06l-6.22-6.22V21a.75.75 0 0 1-1.5 0V4.81l-6.22 6.22a.75.75 0 1 1-1.06-1.06l7.5-7.5Z" clip-rule="evenodd"/>
                </svg>
                <svg class="action-icon-stop hud-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" data-shell-icon="stop">
                  <rect x="6" y="6" width="12" height="12" rx="3" fill="#EA4335" />
                </svg>
              </button>
              <button type="button" id="btnChatSend" style="display: none;"></button>
            </div>
          </div>

          <div class="chat-autocomplete-popup" id="chatAutocompletePopup" role="listbox" aria-label="Suggestions" style="display: none;"></div>
        </div>
      </div>
    `;

    this._bindEvents();
    this.renderMessages();
    this._updateActionButtonState();
  }

  _bindEvents() {
    if (typeof document === 'undefined') return;

    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('btnChatSend');
    const actionBtn = document.getElementById('btnChatAction');
    const visionChip = document.getElementById('chatVisionChip');
    const micBtn = document.getElementById('chatMicBtn');
    const plusBtn = document.getElementById('btnChatPlus');
    const plusMenu = document.getElementById('plusActionsMenu');
    const modelBtn = document.getElementById('btnModelSelector');
    const modelMenu = document.getElementById('modelDropdownMenu');
    const attachmentBox = document.getElementById('inputCardAttachments');
    const removeAttachBtn = document.getElementById('btnRemoveAttachment');
    const btnEditCard = document.getElementById('btnChatEditCard');
    const btnNewThread = document.getElementById('btnChatNewThread');

    const log = document.getElementById('chatMessagesLog');
    const latest = document.getElementById('chatJumpLatest');
    const syncLatest = () => {
      if (latest && log.clientHeight) latest.hidden = this._nearLatest(log);
    };
    log?.addEventListener?.('scroll', syncLatest, { passive: true });
    this.logResizeObserver?.disconnect();
    if (log && latest && typeof ResizeObserver !== 'undefined') {
      // Wrapping text, growing drafts and toggling the rail all change the viewport.
      this.logResizeObserver = new ResizeObserver(() => {
        if (!log.clientHeight || this.container.classList.contains('chat-welcome')) return;
        if (latest.hidden) log.scrollTop = log.scrollHeight;
        syncLatest();
      });
      this.logResizeObserver.observe(log);
    }
    latest?.addEventListener?.('click', () => {
      log.scrollTop = log.scrollHeight;
      latest.hidden = true;
      input.focus();
    });

    if (btnEditCard) {
      btnEditCard.addEventListener('click', () => {
        const curShell = this.app ? this.app.getCurrentShell() : null;
        if (curShell && this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(curShell.id, 'tab-chat');
        }
      });
    }

    if (btnNewThread) {
      btnNewThread.addEventListener('click', () => {
        this.stopGeneration();
        this._clearAttachment();
        this.messages = [];
        this.render();
        document.getElementById('chatInput')?.focus();
      });
    }

    if (input) {
      input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 148) + 'px';
        this._handleAutocomplete(input.value);
        this._updateActionButtonState();
      });
    }

    // Keep keyboard focus in the open menu. The textarea keeps focus
    // when choosing a slash command or a mention.
    for (const [trigger, menu] of [[plusBtn, plusMenu], [modelBtn, modelMenu]]) {
      if (!trigger || !menu) continue;
      trigger.addEventListener('keydown', e => {
        if (e.key === 'Escape') this._outsideClickHandler?.();
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        if (menu.style.display === 'none') trigger.click();
        const buttons = menu.querySelectorAll('button');
        buttons[e.key === 'ArrowUp' ? buttons.length - 1 : 0]?.focus();
      });
      menu.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          this._outsideClickHandler?.();
          trigger.focus();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const items = [...menu.querySelectorAll('button')];
          const offset = e.key === 'ArrowDown' ? 1 : -1;
          items[(items.indexOf(document.activeElement) + offset + items.length) % items.length]?.focus();
        }
      });
      trigger.addEventListener('focusout', e => {
        if (e.relatedTarget && !menu.contains(e.relatedTarget)) this._outsideClickHandler?.();
      });
      menu.addEventListener('focusout', e => {
        if (e.relatedTarget && !menu.contains(e.relatedTarget) && e.relatedTarget !== trigger) this._outsideClickHandler?.();
      });
    }
    if (plusBtn && plusMenu) {
      plusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !this.plusMenuOpen;
        this._outsideClickHandler();
        this.plusMenuOpen = open;
        plusBtn.setAttribute('aria-expanded', String(open));
        plusMenu.style.display = this.plusMenuOpen ? 'flex' : 'none';
      });

      plusMenu.querySelectorAll('.action-menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const action = item.getAttribute('data-action');
          this._outsideClickHandler();
          input?.focus();

          if (action === 'vision') {
            this._runCommand('/vision');
          } else if (action === 'video_clip') {
            this.attachVideoClip();
          } else if (action === 'file') {
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'image/*';
            fileInput.onchange = (ev) => {
              const file = ev.target.files && ev.target.files[0];
              if (file) {
                this._clearAttachment();
                const version = this.attachmentVersion;
                this._showAttachmentProgress('Reading…');
                const reader = new FileReader();
                reader.onload = (re) => {
                  if (version !== this.attachmentVersion) return;
                  this.attachmentLoading = false;
                  this.attachedThumbnail = re.target.result;
                  this.visionAttached = true;
                  this._updateActionButtonState();
                  if (attachmentBox) {
                    attachmentBox.style.display = 'flex';
                    const img = document.createElement('img');
                    img.className = 'thumbnail-img';
                    img.alt = file.name;
                    img.src = this.attachedThumbnail;
                    attachmentBox.querySelector('.thumbnail-clip-badge')?.replaceWith(img);
                  }
                };
                reader.onerror = () => {
                  if (version !== this.attachmentVersion) return;
                  this._clearAttachment();
                  this.addMessage('System', 'Unable to open this image.', false);
                };
                reader.readAsDataURL(file);
              }
            };
            fileInput.click();
          } else if (input && (action === 'mention' || action === 'actions')) {
            input.value += (input.value && !input.value.endsWith(' ') ? ' ' : '') + (action === 'mention' ? '@' : '/');
            input.dispatchEvent(new Event('input'));
          }
        });
      });
    }

    if (modelBtn && modelMenu) {
      modelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !this.modelMenuOpen;
        this._outsideClickHandler();
        this.modelMenuOpen = open;
        modelBtn.setAttribute('aria-expanded', String(open));
        modelMenu.style.display = this.modelMenuOpen ? 'flex' : 'none';
        modelBtn.classList.toggle('open', this.modelMenuOpen);
      });

      modelMenu.querySelectorAll('.model-dropdown-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const modelId = item.getAttribute('data-model');
          const modelName = item.getAttribute('data-name');
          const modelTier = item.getAttribute('data-tier') || '';

          this.activeModel = modelId;
          this.activeModelName = modelName;
          this.activeModelTier = modelTier;

          const nameEl = document.getElementById('currentModelName');
          const tierEl = document.getElementById('currentModelTier');
          if (nameEl) nameEl.textContent = modelName;
          if (tierEl) tierEl.textContent = modelTier;

          modelMenu.querySelectorAll('.model-dropdown-item').forEach(i => {
            i.classList.remove('active');
            i.setAttribute('aria-pressed', String(i === item));
            const check = i.querySelector('.model-item-check');
            if (check) check.innerHTML = '';
          });
          item.classList.add('active');
          const check = item.querySelector('.model-item-check');
          if (check) check.innerHTML = _chatIcon('check', 12);

          this._outsideClickHandler();
          input?.focus();
        });
      });
    }

    if (!this._outsideClickHandler && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._outsideClickHandler = () => {
        const pm = document.getElementById('plusActionsMenu');
        const mm = document.getElementById('modelDropdownMenu');
        const ap = document.getElementById('chatAutocompletePopup');
        const mb = document.getElementById('btnModelSelector');
        if (pm) pm.style.display = 'none';
        if (mm) mm.style.display = 'none';
        if (ap) ap.style.display = 'none';
        if (mb) mb.classList.remove('open');
        document.getElementById('btnChatPlus')?.setAttribute?.('aria-expanded', 'false');
        mb?.setAttribute?.('aria-expanded', 'false');
        document.getElementById('chatInput')?.removeAttribute?.('aria-activedescendant');
        this.plusMenuOpen = false;
        this.modelMenuOpen = false;
      };
      document.addEventListener('click', this._outsideClickHandler);
    }

    if (removeAttachBtn) {
      removeAttachBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._clearAttachment();
      });
    }

    if (visionChip) {
      visionChip.addEventListener('click', () => {
        if (this.visionAttached) this._clearAttachment();
        else this._runCommand('/vision');
      });
    }

    if (micBtn) {
      micBtn.addEventListener('click', async () => {
        input?.focus();
        try {
          if (await globalThis.window?.ghostShellApi?.startDictation?.()) return;
        } catch (_) {}
        const tip = globalThis.window?.ghostShellApi?.platform === 'win32'
          ? 'No dictation added. Check microphone access or use Windows + H.'
          : 'Use your keyboard’s dictation shortcut to enter a message.';
        this.addMessage('System', tip, false);
      });
    }

    const doSend = async (event, scan = false) => {
      if (this.isGenerating) {
        if (event?.currentTarget === actionBtn) this.stopGeneration();
        return;
      }

      if (this.attachmentLoading) return;
      const text = scan ? 'Observe my current desktop screen and share one concise in-character comment on what you see.'
        : input?.value.trim() || '';
      if (!scan && this._runCommand(text)) {
        input.value = '';
        input.dispatchEvent(new Event('input'));
        this._outsideClickHandler?.();
        return;
      }
      if (!text && !this.visionAttached && !this.attachedThumbnail && !this.attachedClip) return;
      if ((scan || this.visionAttached) && this.activeModel === 'local-companion') {
        this.addMessage('System', 'Local chat supports text only. Choose a vision model to analyze attachments.', false);
        return;
      }
      const request = this.pendingRequest = { id: crypto.randomUUID(), model: this.activeModel };
      this.isGenerating = true;
      this._updateActionButtonState();
      const version = this.attachmentVersion;
      const hadClip = !scan && Boolean(this.attachedClip);
      const hadVision = scan || Boolean(this.visionAttached);
      const videoClipFrames = hadClip ? this.attachedClip.frames.map(f => f.dataUrl || f) : null;
      let screenshotBase64 = !scan && !hadClip ? this.attachedThumbnail : null;
      request.modality = hadClip ? 'video' : hadVision && !screenshotBase64 ? 'screenshot' : null;
      if (!hadClip && hadVision && !screenshotBase64) {
        try {
          screenshotBase64 = await this._captureVisionScreenshot();
          if (this.pendingRequest !== request) return;
          if (!scan && version !== this.attachmentVersion) return this.stopGeneration();
          if (!screenshotBase64) throw new Error('No screen image was captured. Check screen recording access.');
        } catch (capErr) {
          if (this.pendingRequest !== request) return;
          this.stopGeneration();
          this.addMessage('Privacy Gate', capErr.message || 'Screen capture blocked.', false);
          return;
        }
      }
      if (!scan && input && input.value.trim() === text) {
        input.value = '';
        input.style.height = 'auto';
        this._outsideClickHandler?.();
      }
      let contextPrefix = '';
      if (hadClip) contextPrefix = '[Screen clip attached]\n';
      else if (hadVision) contextPrefix = '[Image attached]\n';
      if (!scan) this._clearAttachment();

      const curShell = this.app ? this.app.getCurrentShell() : { id: 'luffy_shimeji', name: 'Luffy' };
      const meta = this._getCardAndProfile(curShell);
      const userMessage = `${contextPrefix}${text}`.trim();
      this.addMessage(meta.userName, userMessage, true);
      if (text.trim()) globalThis.Growth?.earn(curShell, 'chat');

      if (this.app && this.app.labs && this.app.labs.worldBlackboard) {
        const wb = this.app.labs.worldBlackboard;
        if (typeof wb.recordUserActivity === 'function') wb.recordUserActivity('chat');
        if (typeof wb.emitEvent === 'function') {
          wb.emitEvent('USER_CHAT', { shellId: curShell.id, hasVision: hadVision, hasVideoClip: hadClip });
        }
      }
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({
          type: 'user-chat-event',
          shellId: curShell.id,
          text,
          hasVision: hadVision,
          hasVideoClip: hadClip
        });
      }

      let replyText = 'Chat is unavailable.';
      if (typeof window !== 'undefined' && window.ghostShellApi && (typeof window.ghostShellApi.sendMultimodalChatMessage === 'function' || typeof window.ghostShellApi.sendChatMessage === 'function')) {
        try {
          const personaContext = (this.app && this.app.cardStore && typeof this.app.cardStore.buildPromptPersonaBlock === 'function')
            ? this.app.cardStore.buildPromptPersonaBlock(curShell)
            : '';
          const telemConsciousness = (this.app && this.app.labs && this.app.labs.engineTelemetry && this.app.labs.engineTelemetry.consciousness)
            ? this.app.labs.engineTelemetry.consciousness
            : null;
          const consciousnessContext = telemConsciousness
            ? `Mood=${telemConsciousness.mood || 'Calm'}, Phase=${(this.app.labs.engineTelemetry.worldAi && this.app.labs.engineTelemetry.worldAi.phase) || 'ACTIVE_COMPANION'}`
            : '';
          request.sent = true;
          this._updateActionButtonState();
          const res = (typeof window.ghostShellApi.sendMultimodalChatMessage === 'function')
            ? await window.ghostShellApi.sendMultimodalChatMessage({
              shellId: curShell.id,
              text,
              requestId: request.id,
              model: request.model,
              consciousnessContext,
              personaBlock: personaContext,
              screenshotBase64,
              videoClipFrames
            })
            : await window.ghostShellApi.sendChatMessage(curShell.id, text, request.model);
          replyText = res?.text || res?.error || 'The model returned no reply.';
        } catch (err) {
          replyText = 'Could not send your message. Please try again.';
        }
      }

      if (this.pendingRequest !== request) return;
      this.pendingRequest = null;
      this.streamCompanionReply(meta.displayName, replyText);
    };

    if (actionBtn) actionBtn.addEventListener('click', doSend);
    if (sendBtn) sendBtn.addEventListener('click', doSend);
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key === 'Escape') this._outsideClickHandler?.();
        const popup = document.getElementById('chatAutocompletePopup');
        if (popup && popup.style.display === 'flex' && !e.shiftKey) {
          const options = [...popup.querySelectorAll('.autocomplete-item')];
          const selected = options.findIndex(item => item.classList.contains('selected'));
          if (options.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            const index = e.key === 'ArrowDown' ? selected + 1 : selected < 0 ? options.length - 1 : selected - 1;
            const current = options[(index + options.length) % options.length];
            for (const item of options) {
              item.classList.toggle('selected', item === current);
              item.setAttribute('aria-selected', String(item === current));
            }
            input.setAttribute('aria-activedescendant', current.id);
            current.scrollIntoView({ block: 'nearest' });
            return;
          }
          if (options.length && (e.key === 'Tab' || (selected >= 0 && e.key === 'Enter'))) {
            e.preventDefault();
            options[Math.max(0, selected)].click();
            return;
          }
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          doSend();
        }
      });
    }

    document.querySelectorAll('.prompt-chip[data-prompt]').forEach(chip => {
      chip.addEventListener('click', () => {
        if (this.isGenerating) return;
        const promptText = chip.getAttribute('data-prompt');
        if (input?.value.trim()) {
          const { value, selectionStart, selectionEnd } = input;
          const before = /\S$/.test(value.slice(0, selectionStart)) ? ' ' : '';
          const after = /^\S/.test(value.slice(selectionEnd)) ? ' ' : '';
          input.setRangeText(before + promptText + after, selectionStart, selectionEnd, 'end');
          input.dispatchEvent(new Event('input'));
          input.focus();
          return;
        }
        if (input) input.value = promptText;
        doSend();
      });
    });

    const btnVision = document.getElementById('btnVisionScan');
    if (btnVision) btnVision.addEventListener('click', event => doSend(event, true));
  }

  _runCommand(text) {
    switch (text.toLowerCase()) {
      case '/cheer':
      case '/snooze':
        this.app.stage.setState(text.toLowerCase() === '/cheer' ? 'cheer' : 'sleep');
        return true;
      case '/zen': {
        const settings = this.app.settings;
        const enabled = !settings.settings.zen_sanctuary_mode;
        settings.saveSetting('zen_sanctuary_mode', enabled);
        const checkbox = document.getElementById('chkZenSanctuaryMode');
        if (checkbox) checkbox.checked = enabled;
        this.addMessage('System', enabled ? 'Zen mode on.' : 'Zen mode off.', false);
        return true;
      }
      case '/vision':
        this._clearAttachment();
        this.visionAttached = true;
        this._updateActionButtonState();
        document.getElementById('inputCardAttachments').style.display = 'flex';
        document.getElementById('chatVisionChip')?.classList.add('attached');
        return true;
      case '/clear':
        document.getElementById('btnChatNewThread').click();
        return true;
      default:
        return false;
    }
  }

  syncCapturePermissions(gate) {
    const blocked = id => !gate.evaluateAccess(id, { userInitiated: true }).allowed;
    if (this.pendingRequest?.modality && blocked(this.pendingRequest.modality)) this.stopGeneration();
    // Keep explicitly selected local images independent from screen permission.
    if (this.recording || this.attachedClip) {
      if (blocked('video')) this._clearAttachment();
    } else if (this.visionAttached && !this.attachedThumbnail && blocked('screenshot')) {
      this._clearAttachment();
    }
  }

  _showAttachmentProgress(message) {
    this.attachmentLoading = true;
    this._updateActionButtonState();
    if (typeof document === 'undefined') return;
    const box = document.getElementById('inputCardAttachments');
    if (!box) return;
    box.style.display = 'flex';
    const label = box.querySelector('.thumbnail-icon');
    if (label) {
      label.className = 'thumbnail-clip-badge';
      label.textContent = message;
    }
  }

  _clearAttachment() {
    this.attachmentVersion++;
    this.attachmentLoading = false;
    this.recording?.abort();
    this.recording = null;
    this.visionAttached = false;
    this.attachedThumbnail = null;
    this.attachedClip = null;
    this._updateActionButtonState();
    if (typeof document === 'undefined') return;
    const box = document.getElementById('inputCardAttachments');
    if (box) {
      box.style.display = 'none';
      const preview = box.querySelector('.thumbnail-img, .thumbnail-clip-badge');
      if (preview) preview.outerHTML = `<span class="thumbnail-icon">${_chatIcon('vision', 14)}</span>`;
    }
    document.getElementById('chatVisionChip')?.classList.remove('attached');
  }

  async _captureVisionScreenshot() {
    const registry = (this.app && this.app.labs && this.app.labs.sensoryRegistry)
      ? this.app.labs.sensoryRegistry
      : (this.app && this.app.sensoryRegistry ? this.app.sensoryRegistry : null);
    if (registry && typeof registry.capture === 'function') {
      const percept = await registry.capture('screenshot', { userInitiated: true });
      const dataUrl = (percept && (percept.dataUrl || percept.previewDataUrl || (percept.payload && percept.payload.dataUrl))) || null;
      return dataUrl;
    }
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.captureScreenThumbnail === 'function') {
      const cap = await window.ghostShellApi.captureScreenThumbnail({
        maxWidth: 1024,
        maxHeight: 576,
        quality: 72,
        userInitiated: true
      });
      if (cap && cap.success === false && cap.errorCode) {
        const err = new Error(cap.error || `Screen capture blocked (${cap.errorCode}).`);
        err.code = cap.errorCode;
        throw err;
      }
      if (cap && cap.success && typeof cap.data === 'string') {
        return cap.data;
      }
      if (typeof cap === 'string') return cap;
    }
    return null;
  }

  _updateActionButtonState() {
    const actionBtn = (typeof document !== 'undefined') ? document.getElementById('btnChatAction') : null;
    if (!actionBtn) return;

    const input = document.getElementById('chatInput');
    const waiting = document.getElementById('chatRequestState');
    if (waiting) {
      waiting.hidden = !this.pendingRequest;
      if (!waiting.hidden) waiting.querySelector('span').textContent = this.pendingRequest.sent ? 'Thinking…' : 'Preparing message…';
    }
    const ready = Boolean(input?.value?.trim() || this.visionAttached || this.attachedThumbnail || this.attachedClip);
    actionBtn.disabled = !this.isGenerating && (Boolean(this.attachmentLoading) || !ready);
    actionBtn.setAttribute('aria-label', this.isGenerating ? 'Stop generating' : 'Send message');
    if (this.isGenerating) {
      actionBtn.classList.remove('state-send');
      actionBtn.classList.add('state-stop');
      actionBtn.setAttribute('title', 'Stop generating');
    } else {
      actionBtn.classList.remove('state-stop');
      actionBtn.classList.add('state-send');
      actionBtn.setAttribute('title', 'Send message');
    }
  }

  stopGeneration() {
    const request = this.pendingRequest;
    this.pendingRequest = null;
    if (request?.sent) globalThis.window?.ghostShellApi?.cancelChatMessage?.(request.id)?.catch?.(console.warn);
    if (this.streamTimer) {
      clearInterval(this.streamTimer);
      this.streamTimer = null;
    }
    this.isGenerating = false;
    this._updateActionButtonState();
  }

  async attachVideoClip() {
    const registry = this.app?.labs?.sensoryRegistry || this.app?.sensoryRegistry;
    this._clearAttachment();
    const controller = this.recording = new AbortController();
    this._showAttachmentProgress('4s…');
    try {
      const clip = await registry.recordChatClip(4000, controller.signal, () => {
        if (controller.signal.aborted) return;
        const badge = this.container?.querySelector?.('.thumbnail-clip-badge');
        if (badge) {
          badge.dataset.shellLive = 'recording';
          badge.innerHTML = `${_chatIcon('film', 14)} Recording 4s`;
        }
      });
      if (controller.signal.aborted) return null;
      this.attachedClip = clip;
      this.visionAttached = true;
      this.attachmentLoading = false;
      this.recording = null;
      this._updateActionButtonState();
      const badge = this.container?.querySelector?.('.thumbnail-clip-badge');
      if (badge) {
        delete badge.dataset.shellLive;
        badge.innerHTML = `${_chatIcon('film', 14)} 4s clip`;
      }
      return clip;
    } catch (err) {
      if (controller.signal.aborted) return null;
      this._clearAttachment();
      this.addMessage('System', err.message || 'Unable to record a clip.', false);
      return null;
    }
  }

  _handleAutocomplete(text) {
    const popup = (typeof document !== 'undefined') ? document.getElementById('chatAutocompletePopup') : null;
    const input = (typeof document !== 'undefined') ? document.getElementById('chatInput') : null;
    if (!popup || !input) return;

    input?.removeAttribute?.('aria-activedescendant');
    const trimmed = text || '';
    const atMatch = trimmed.match(/@(\w*)$/);
    const slashMatch = trimmed.match(/\/(\w*)$/);

    if (atMatch) {
      const q = atMatch[1].toLowerCase();
      const isLiveBrowserWindow = Boolean(
        typeof window !== 'undefined' &&
        window.location &&
        (window.location.protocol === 'file:' || window.location.protocol === 'http:') &&
        !window.__TEST_MODE__
      );
      const getAvailFn = (isLiveBrowserWindow && typeof getAvailableCompanions === 'function')
        ? getAvailableCompanions
        : ((isLiveBrowserWindow && typeof require !== 'undefined') ? (require('../data.js').getAvailableCompanions || null) : null);
      const dataCompanions = getAvailFn
        ? getAvailFn()
        : ((typeof ALL_COMPANIONS !== 'undefined')
          ? ALL_COMPANIONS
          : ((typeof COMPANIONS !== 'undefined')
            ? COMPANIONS
            : ((typeof require !== 'undefined') ? (require('../data.js').ALL_COMPANIONS || []) : [])));
      const companions = dataCompanions.length > 0 ? dataCompanions : [
        { id: 'luffy_shimeji', name: 'Monkey D. Luffy', shortName: 'Luffy', avatar: '../../assets/characters/luffy/idle.png' },
        { id: 'zoro_shimeji', name: 'Roronoa Zoro', shortName: 'Zoro', avatar: '../../assets/characters/zoro/idle.png' },
        { id: 'nami_shimeji', name: 'Nami', shortName: 'Nami', avatar: '../../assets/characters/nami/idle.png' },
        { id: 'robin_shimeji', name: 'Nico Robin', shortName: 'Robin', avatar: '../../assets/characters/robin/idle.png' },
        { id: 'chopper_shimeji', name: 'Tony Tony Chopper', shortName: 'Chopper', avatar: '../../assets/characters/chopper/idle.png' },
        { id: 'gojo_shimeji', name: 'Satoru Gojo', shortName: 'Gojo', avatar: '../../assets/characters/gojo/idle.png' }
      ];

      const filtered = companions.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.shortName && c.shortName.toLowerCase().includes(q)) ||
        (c.id && c.id.toLowerCase().includes(q))
      );
      if (filtered.length === 0) {
        popup.style.display = 'none';
        return;
      }

      popup.innerHTML = filtered.slice(0, 5).map((c, i) => `
        <div class="autocomplete-item" role="option" id="chatOption${i}" data-mention="${this._escapeHtml(c.shortName)}">
          <img src="${c.avatar || '../../assets/characters/ghostshell/preview.png'}" class="item-avatar" alt="${c.shortName}" />
          <span>@${this._escapeHtml(c.name)}</span>
          <span class="item-badge">${this._escapeHtml(c.shortName)}</span>
        </div>
      `).join('');

      popup.style.display = 'flex';
      popup.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const mention = item.getAttribute('data-mention');
          input.value = input.value.replace(/@\w*$/, `@${mention} `);
          popup.style.display = 'none';
          input.dispatchEvent(new Event('input'));
          input.focus();
        });
      });
    } else if (slashMatch) {
      const q = slashMatch[1].toLowerCase();
      const actions = [
        { cmd: '/vision', desc: 'Scan active screen workspace', icon: 'visionScan' },
        { cmd: '/cheer', desc: 'Cheer and celebrate milestone', icon: 'sparkles' },
        { cmd: '/snooze', desc: 'Put companion into snooze rest', icon: 'moon' },
        { cmd: '/zen', desc: 'Toggle quiet Zen mode', icon: 'wind' },
        { cmd: '/clear', desc: 'Clear chat conversation log', icon: 'refresh' }
      ];

      const filtered = actions.filter(a => a.cmd.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q));
      if (filtered.length === 0) {
        popup.style.display = 'none';
        return;
      }

      popup.innerHTML = filtered.map((a, i) => `
        <div class="autocomplete-item" role="option" id="chatOption${i}" data-cmd="${a.cmd}">
          ${_chatIcon(a.icon, 16)}
          <span><strong>${a.cmd}</strong> — ${a.desc}</span>
        </div>
      `).join('');

      popup.style.display = 'flex';
      popup.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const cmd = item.getAttribute('data-cmd');
          popup.style.display = 'none';
          if (this._runCommand(cmd)) input.value = input.value.replace(/\/\w*$/, '');
          input.dispatchEvent(new Event('input'));
          document.getElementById('chatInput')?.focus();
        });
      });
    } else {
      popup.style.display = 'none';
    }
  }

  streamCompanionReply(sender, fullText) {
    const curShell = this.app ? this.app.getCurrentShell() : { name: 'Luffy', avatar: '../../assets/characters/ghostshell/preview.png' };
    const timeStr = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const basePath = (typeof getShellAssetBasePath === 'function' && curShell && curShell.assetDir)
      ? getShellAssetBasePath(curShell)
      : `../../assets/characters/${curShell.assetDir || 'ghostshell'}`;
    const msgObj = {
      sender: sender || curShell.name,
      text: '',
      isUser: false,
      avatar: curShell.avatar || `${basePath}/idle.gif`,
      time: timeStr
    };
    this.messages.push(msgObj);
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      msgObj.text = fullText;
      this.isGenerating = false;
      this._updateActionButtonState();
      this.renderMessages({ appended: true });
      return;
    }
    this.renderMessages({ appended: true });

    this.isGenerating = true;
    this._updateActionButtonState();

    const log = (typeof document !== 'undefined') ? document.getElementById('chatMessagesLog') : null;

    const words = String(fullText || '').split(' ');
    let wordIdx = 0;

    if (this.streamTimer) {
      clearInterval(this.streamTimer);
    }

    this.streamTimer = setInterval(() => {
      if (wordIdx < words.length) {
        msgObj.text += (wordIdx > 0 ? ' ' : '') + words[wordIdx];
        const follow = this._nearLatest(log);
        const bubble = log?.querySelector('[data-msg-idx="' + this.messages.indexOf(msgObj) + '"] .bubble-text-content');
        if (bubble) bubble.textContent = msgObj.text;
        wordIdx++;
        if (log && follow) log.scrollTop = log.scrollHeight;
      } else {
        clearInterval(this.streamTimer);
        this.streamTimer = null;
        this.isGenerating = false;
        this._updateActionButtonState();
      }
    }, 32);
  }

  addMessage(sender, text, isUser) {
    const curShell = this.app ? this.app.getCurrentShell() : { name: 'Luffy', avatar: '../../assets/characters/ghostshell/preview.png' };
    const timeStr = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const resolvedUserSender = sender ? sender : 'Master';
    const basePath = (typeof getShellAssetBasePath === 'function' && curShell && curShell.assetDir)
      ? getShellAssetBasePath(curShell)
      : `../../assets/characters/${curShell.assetDir || 'ghostshell'}`;
    this.messages.push({
      sender: isUser ? resolvedUserSender : (sender || curShell.name),
      text,
      isUser,
      avatar: isUser ? null : (curShell.avatar || `${basePath}/idle.gif`),
      time: timeStr
    });
    this.renderMessages({ appended: true, follow: isUser });
  }

  _escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  _nearLatest(log) {
    return !log || this.container?.classList?.contains?.('chat-welcome') ||
      log.scrollHeight - log.scrollTop - log.clientHeight < 42;
  }

  renderMessages({ appended = false, follow = false } = {}) {
    const log = (typeof document !== 'undefined') ? document.getElementById('chatMessagesLog') : null;
    if (!log) return;

    const top = log.scrollTop;
    const atEnd = follow || this._nearLatest(log);
    const welcome = this.messages.length === 1 && this.messages[0].greeting;
    this.container?.classList?.toggle('chat-welcome', Boolean(welcome));
    const starters = document.getElementById('chatPromptChipsRow');
    if (starters) starters.style.display = welcome ? 'flex' : 'none';
    log.innerHTML = this.messages.map((msg, index) => {
      const safeText = this._escapeHtml(msg.text);
      const safeSender = this._escapeHtml(msg.sender);
      if (welcome) {
        return `<div class="chat-intro">
          <div class="chat-portrait">
            ${_chatIcon('sparkles', 21)}
            <img src="${this._escapeHtml(msg.avatar)}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="" />
          </div>
          <h2>${safeText}</h2>
        </div>`;
      }
      if (msg.isUser) {
        return `
          <div class="chat-message-row user" data-msg-idx="${index}">
            <div class="chat-bubble-container user">
              <div class="bubble-header-row user">
                <div class="chat-msg-hover-actions">
                  <button type="button" class="chat-msg-copy" data-copy-idx="${index}" title="Copy message">${CHAT_COPY_SVG}</button>
                  <button type="button" class="chat-msg-dismiss" data-idx="${index}" title="Dismiss message" aria-label="Dismiss ✕">${_chatIcon('close', 12)}</button>
                </div>
                <div class="bubble-sender-label user">${safeSender}</div>
              </div>
              <div class="chat-bubble user">
                <div class="bubble-text-content">${safeText}</div>
              </div>
              <div class="bubble-timestamp user">${msg.time}</div>
            </div>
          </div>
        `;
      } else {
        return `
          <div class="chat-message-row companion" data-msg-idx="${index}">
            <img class="companion-chat-avatar" src="${msg.avatar || '../../assets/characters/ghostshell/preview.png'}" data-fallback-src="../../assets/characters/ghostshell/preview.png" alt="${safeSender}" />
            <div class="chat-bubble-container companion">
              <div class="bubble-header-row companion">
                <div class="bubble-sender-label companion">${safeSender}</div>
                <div class="chat-msg-hover-actions">
                  <button type="button" class="chat-msg-copy" data-copy-idx="${index}" title="Copy message">${CHAT_COPY_SVG}</button>
                  <button type="button" class="chat-msg-dismiss" data-idx="${index}" title="Dismiss message" aria-label="Dismiss ✕">${_chatIcon('close', 12)}</button>
                </div>
              </div>
              <div class="chat-bubble companion">
                <div class="bubble-text-content">${safeText}</div>
              </div>
              <div class="bubble-timestamp companion">${msg.time}</div>
            </div>
          </div>
        `;
      }
    }).join('');

    if (appended) log.lastElementChild?.classList.add('chat-new-message');
    log.querySelectorAll('.chat-msg-copy').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-copy-idx'), 10);
        const targetMsg = this.messages[idx];
        if (targetMsg && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(targetMsg.text || '').then(() => {
            btn.innerHTML = _chatIcon('check', 14);
            btn.title = 'Copied';
            setTimeout(() => {
              btn.innerHTML = CHAT_COPY_SVG;
              btn.title = 'Copy message';
            }, 1400);
          }).catch(() => { btn.title = 'Could not copy'; });
        }
      });
    });

    log.querySelectorAll('.chat-msg-dismiss').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        if (!isNaN(idx) && idx >= 0 && idx < this.messages.length) {
          if (this.streamTimer && idx === this.messages.length - 1) this.stopGeneration();
          this.messages.splice(idx, 1);
          this.renderMessages();
        }
      });
    });

    log.scrollTop = atEnd ? log.scrollHeight : top;
    const latest = document.getElementById('chatJumpLatest');
    if (latest && (follow || log.clientHeight)) latest.hidden = welcome || this._nearLatest(log);
  }

  update() {
    const curShell = this.app ? this.app.getCurrentShell() : null;
    if (!curShell) return;
    if (this.shellId !== curShell.id) {
      this.stopGeneration();
      this._clearAttachment();
      this.shellId = curShell.id;
    }
    const meta = this._getCardAndProfile(curShell);
    const basePath = (typeof getShellAssetBasePath === 'function' && curShell.assetDir)
      ? getShellAssetBasePath(curShell)
      : `../../assets/characters/${curShell.assetDir || 'ghostshell'}`;
    const spriteSrc = curShell.avatar || `${basePath}/idle.gif`;

    const quote = (typeof document !== 'undefined') ? document.getElementById('chatBioQuote') : null;
    if (quote) quote.textContent = `"${curShell.quote || 'Ready for action.'}"`;

    const headerSprite = (typeof document !== 'undefined') ? document.getElementById('chatHeaderSprite') : null;
    if (headerSprite) {
      headerSprite.src = spriteSrc;
      headerSprite.alt = meta.displayName;
    }
    if (this.messages.length === 1 && this.messages[0].greeting) {
      Object.assign(this.messages[0], { sender: meta.displayName, text: meta.greeting, avatar: spriteSrc });
      this.renderMessages();
    }

    const titleEl = (typeof document !== 'undefined') ? document.getElementById('chatTitleMain') : null;
    if (titleEl) titleEl.textContent = meta.displayName;

    const bondEl = (typeof document !== 'undefined') ? document.getElementById('chatBondPill') : null;
    if (bondEl) bondEl.textContent = this._formatRelLabel(meta.relationship);

    const input = (typeof document !== 'undefined') ? document.getElementById('chatInput') : null;
    if (input) input.placeholder = 'Ask anything, @ to mention, / for actions';
  }
}

if (typeof module !== 'undefined') {
  module.exports = { ChatComponent };
}
