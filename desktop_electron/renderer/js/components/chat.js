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
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>`;
}

const CHAT_PENCIL_SVG = `<svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.085 6.5l5.415 5.415l-8.793 8.792a1 1 0 0 1 -.707 .293h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 .293 -.707zm5.406 -2.698a3.828 3.828 0 0 1 1.716 6.405l-.292 .293l-5.415 -5.415l.293 -.292a3.83 3.83 0 0 1 3.698 -.991"/></svg>`;
const CHAT_REFRESH_SVG = `<svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4.755 10.059a7.5 7.5 0 0 1 12.548-3.364l1.903 1.903h-3.183a.75.75 0 1 0 0 1.5h4.992a.75.75 0 0 0 .75-.75V4.356a.75.75 0 0 0-1.5 0v3.18l-1.9-1.9A9 9 0 0 0 3.306 9.67a.75.75 0 1 0 1.45.388Zm15.408 3.352a.75.75 0 0 0-.919.53 7.5 7.5 0 0 1-12.548 3.364l-1.902-1.903h3.183a.75.75 0 0 0 0-1.5H2.984a.75.75 0 0 0-.75.75v4.992a.75.75 0 0 0 1.5 0v-3.18l1.9 1.9a9 9 0 0 0 15.059-4.035.75.75 0 0 0-.53-.918Z" clip-rule="evenodd"/></svg>`;
const CHAT_COPY_SVG = `<svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.926 7.074a3.67 3.67 0 0 1 1.074 2.593v8.666a3.667 3.667 0 0 1 -3.667 3.667h-8.666a3.667 3.667 0 0 1 -3.667 -3.667v-8.666q 0 -.053 .005 -.102a3.66 3.66 0 0 1 3.662 -3.565h8.666c.973 0 1.905 .386 2.593 1.074"/><path d="M17.374 3.514a1 1 0 1 1 -1.748 .972c-.221 -.398 -.342 -.486 -.626 -.486h-10c-.548 0 -1 .452 -1 1v9.998c0 .36 .194 .692 .507 .87a1 1 0 1 1 -.99 1.738a3 3 0 0 1 -1.517 -2.606v-10c0 -1.652 1.348 -3 3 -3h10c1.094 0 1.828 .533 2.374 1.514"/></svg>`;

class ChatComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined') ? document.getElementById('chatContainer') : null;
    this.messages = [];
    this.visionAttached = false;
    this.isListening = false;
    this.isGenerating = false;
    this.streamTimer = null;
    this.attachedThumbnail = null;
    this.attachedClip = null;
    this.activeModel = 'gemini-3.8-flash-high';
    this.activeModelName = 'Gemini 3.8 Flash';
    this.activeModelTier = 'High';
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
    const meta = this._getCardAndProfile(curShell);
    const basePath = (typeof getShellAssetBasePath === 'function' && curShell && curShell.assetDir)
      ? getShellAssetBasePath(curShell)
      : `../../assets/characters/${curShell.assetDir || 'ghostshell'}`;
    const spriteSrc = curShell.avatar || `${basePath}/idle.gif`;

    if (this.messages.length === 0) {
      this.messages.push({
        sender: meta.displayName,
        text: meta.greeting,
        isUser: false,
        avatar: spriteSrc,
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      });
    }

    const hasUserTurns = this.messages.some(m => m.isUser);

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
          <button type="button" class="ghost-pill-btn icon-only" id="btnChatNewThread" title="Reset conversation">
            ${CHAT_REFRESH_SVG}
          </button>
        </div>
      </div>

      <div class="chat-messages-log" id="chatMessagesLog"></div>

      <div class="chat-prompt-chips" id="chatPromptChipsRow" style="${hasUserTurns ? 'display: none;' : 'display: flex;'}">
        <button type="button" class="prompt-chip accent" id="btnVisionScan">
          <span>Scan workspace</span>
        </button>
        <button type="button" class="prompt-chip" data-prompt="What are we tackling first today?">
          What are we tackling first?
        </button>
        <button type="button" class="prompt-chip" data-prompt="What special moves can you do?">
          Special moves
        </button>
        <button type="button" class="prompt-chip" data-prompt="Keep me focused for the next 25 minutes.">
          25m focus sprint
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
              placeholder="Ask anything, @ to mention, / for actions"
              rows="1"
            ></textarea>
          </div>

          <div class="input-card-toolbar">
            <div class="toolbar-left-group">
              <button type="button" class="btn-action-plus" id="btnChatPlus" title="Add attachment or command">
                <svg class="hud-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                  <path fill-rule="evenodd" d="M12 3.75a.75.75 0 0 1 .75.75v6.75h6.75a.75.75 0 0 1 0 1.5h-6.75v6.75a.75.75 0 0 1-1.5 0v-6.75H4.5a.75.75 0 0 1 0-1.5h6.75V4.5a.75.75 0 0 1 .75-.75Z" clip-rule="evenodd"/>
                </svg>
              </button>

              <div class="plus-actions-menu" id="plusActionsMenu" style="display: none;">
                <div class="action-menu-item" data-action="vision">
                  <span class="menu-item-icon">${_chatIcon('vision', 15)}</span>
                  <span class="menu-item-label">Screen Snapshot</span>
                </div>
                <div class="action-menu-item" data-action="video_clip">
                  <span class="menu-item-icon">${_chatIcon('film', 15)}</span>
                  <span class="menu-item-label">Attach Recent Video Clip (4s)</span>
                </div>
                <div class="action-menu-item" data-action="file">
                  <span class="menu-item-icon">${_chatIcon('photo', 15)}</span>
                  <span class="menu-item-label">Attach Image</span>
                </div>
                <div class="action-menu-item" data-action="mention">
                  <span class="menu-item-icon">${_chatIcon('atSymbol', 15)}</span>
                  <span class="menu-item-label">Mention Shell</span>
                </div>
                <div class="action-menu-item" data-action="actions">
                  <span class="menu-item-icon">${_chatIcon('commandLine', 15)}</span>
                  <span class="menu-item-label">Quick Actions</span>
                </div>
              </div>

              <div class="model-selector-container" id="modelSelectorContainer">
                <button type="button" class="btn-model-selector" id="btnModelSelector" title="Select AI Model">
                  <span class="model-name" id="currentModelName">${this.activeModelName}</span>
                  ${this.activeModelTier ? `<span class="model-tier" id="currentModelTier">${this.activeModelTier}</span>` : ''}
                  <svg class="model-chevron hud-svg-icon" id="modelChevron" viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true">
                    <path fill-rule="evenodd" d="M12.53 16.28a.75.75 0 0 1-1.06 0l-7.5-7.5a.75.75 0 0 1 1.06-1.06L12 14.69l6.97-6.97a.75.75 0 1 1 1.06 1.06l-7.5 7.5Z" clip-rule="evenodd"/>
                  </svg>
                </button>

                <div class="model-dropdown-menu" id="modelDropdownMenu" style="display: none;">
                  <div class="model-dropdown-item ${this.activeModel === 'gemini-3.8-flash-high' ? 'active' : ''}" data-model="gemini-3.8-flash-high" data-name="Gemini 3.8 Flash" data-tier="High">
                    <div class="model-item-info">
                      <span class="model-item-title">Gemini 3.8 Flash</span>
                      <span class="model-item-badge">High</span>
                    </div>
                    <span class="model-item-check">${this.activeModel === 'gemini-3.8-flash-high' ? _chatIcon('check', 12) : ''}</span>
                  </div>
                  <div class="model-dropdown-item ${this.activeModel === 'gemini-3.8-flash' ? 'active' : ''}" data-model="gemini-3.8-flash" data-name="Gemini 3.8 Flash" data-tier="">
                    <div class="model-item-info">
                      <span class="model-item-title">Gemini 3.8 Flash</span>
                    </div>
                    <span class="model-item-check">${this.activeModel === 'gemini-3.8-flash' ? _chatIcon('check', 12) : ''}</span>
                  </div>
                  <div class="model-dropdown-item ${this.activeModel === 'gemini-3.8-pro-high' ? 'active' : ''}" data-model="gemini-3.8-pro-high" data-name="Gemini 3.8 Pro" data-tier="High">
                    <div class="model-item-info">
                      <span class="model-item-title">Gemini 3.8 Pro</span>
                      <span class="model-item-badge">High</span>
                    </div>
                    <span class="model-item-check">${this.activeModel === 'gemini-3.8-pro-high' ? _chatIcon('check', 12) : ''}</span>
                  </div>
                  <div class="model-dropdown-item ${this.activeModel === 'gemini-1.5-flash' ? 'active' : ''}" data-model="gemini-1.5-flash" data-name="Gemini 1.5 Flash" data-tier="Standard">
                    <div class="model-item-info">
                      <span class="model-item-title">Gemini 1.5 Flash</span>
                      <span class="model-item-badge">Standard</span>
                    </div>
                    <span class="model-item-check">${this.activeModel === 'gemini-1.5-flash' ? _chatIcon('check', 12) : ''}</span>
                  </div>
                  <div class="model-dropdown-item ${this.activeModel === 'local-companion' ? 'active' : ''}" data-model="local-companion" data-name="Local Heuristic" data-tier="On-Device">
                    <div class="model-item-info">
                      <span class="model-item-title">Local Heuristic</span>
                      <span class="model-item-badge">On-Device</span>
                    </div>
                    <span class="model-item-check">${this.activeModel === 'local-companion' ? _chatIcon('check', 12) : ''}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="toolbar-right-group">
              <button type="button" class="btn-voice-mic ${this.isListening ? 'listening' : ''}" id="chatMicBtn" title="Voice Dictation">
                <svg class="hud-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z"/><path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z"/>
                </svg>
              </button>

              <button type="button" class="btn-chat-action ${this.isGenerating ? 'state-stop' : 'state-send'}" id="btnChatAction" title="${this.isGenerating ? 'Stop generating' : 'Send message'}">
                <svg class="action-icon-send hud-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path fill-rule="evenodd" d="M11.47 2.47a.75.75 0 0 1 1.06 0l7.5 7.5a.75.75 0 1 1-1.06 1.06l-6.22-6.22V21a.75.75 0 0 1-1.5 0V4.81l-6.22 6.22a.75.75 0 1 1-1.06-1.06l7.5-7.5Z" clip-rule="evenodd"/>
                </svg>
                <svg class="action-icon-stop hud-svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="6" width="12" height="12" rx="3" fill="#EA4335" />
                </svg>
              </button>
              <button type="button" id="btnChatSend" style="display: none;"></button>
            </div>
          </div>

          <div class="chat-autocomplete-popup" id="chatAutocompletePopup" style="display: none;"></div>
        </div>
      </div>
    `;

    this._bindEvents();
    this.renderMessages();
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
        this.messages = [];
        this.render();
      });
    }

    if (input) {
      input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 148) + 'px';
        this._handleAutocomplete(input.value);
      });
    }

    if (plusBtn && plusMenu) {
      plusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.plusMenuOpen = !this.plusMenuOpen;
        plusMenu.style.display = this.plusMenuOpen ? 'flex' : 'none';
        if (modelMenu) modelMenu.style.display = 'none';
        this.modelMenuOpen = false;
        if (modelBtn) modelBtn.classList.remove('open');
      });

      plusMenu.querySelectorAll('.action-menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const action = item.getAttribute('data-action');
          plusMenu.style.display = 'none';
          this.plusMenuOpen = false;

          if (action === 'vision') {
            this.visionAttached = true;
            this.attachedThumbnail = null;
            this.attachedClip = null;
            if (attachmentBox) attachmentBox.style.display = 'flex';
            if (visionChip) visionChip.classList.add('attached');
          } else if (action === 'video_clip') {
            this.attachVideoClip();
          } else if (action === 'file') {
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'image/*';
            fileInput.onchange = (ev) => {
              const file = ev.target.files && ev.target.files[0];
              if (file) {
                const reader = new FileReader();
                reader.onload = (re) => {
                  this.attachedThumbnail = re.target.result;
                  this.visionAttached = true;
                  if (attachmentBox) {
                    attachmentBox.style.display = 'flex';
                    const thumbImg = attachmentBox.querySelector('.thumbnail-img');
                    if (thumbImg) thumbImg.src = this.attachedThumbnail;
                  }
                };
                reader.readAsDataURL(file);
              }
            };
            fileInput.click();
          } else if (action === 'mention') {
            if (input) {
              input.value += (input.value && !input.value.endsWith(' ') ? ' ' : '') + '@';
              input.focus();
              this._handleAutocomplete(input.value);
            }
          } else if (action === 'actions') {
            if (input) {
              input.value += (input.value && !input.value.endsWith(' ') ? ' ' : '') + '/';
              input.focus();
              this._handleAutocomplete(input.value);
            }
          }
        });
      });
    }

    if (modelBtn && modelMenu) {
      modelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.modelMenuOpen = !this.modelMenuOpen;
        modelMenu.style.display = this.modelMenuOpen ? 'flex' : 'none';
        modelBtn.classList.toggle('open', this.modelMenuOpen);
        if (plusMenu) plusMenu.style.display = 'none';
        this.plusMenuOpen = false;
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
            const check = i.querySelector('.model-item-check');
            if (check) check.innerHTML = '';
          });
          item.classList.add('active');
          const check = item.querySelector('.model-item-check');
          if (check) check.innerHTML = _chatIcon('check', 12);

          modelMenu.style.display = 'none';
          this.modelMenuOpen = false;
          if (modelBtn) modelBtn.classList.remove('open');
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
        this.plusMenuOpen = false;
        this.modelMenuOpen = false;
      };
      document.addEventListener('click', this._outsideClickHandler);
    }

    if (removeAttachBtn) {
      removeAttachBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.visionAttached = false;
        this.attachedThumbnail = null;
        this.attachedClip = null;
        if (attachmentBox) attachmentBox.style.display = 'none';
        if (visionChip) visionChip.classList.remove('attached');
      });
    }

    if (visionChip) {
      visionChip.addEventListener('click', () => {
        this.visionAttached = !this.visionAttached;
        visionChip.classList.toggle('attached', this.visionAttached);
        if (attachmentBox) attachmentBox.style.display = this.visionAttached ? 'flex' : 'none';
      });
    }

    if (micBtn) {
      micBtn.addEventListener('click', () => {
        this.isListening = !this.isListening;
        micBtn.classList.toggle('listening', this.isListening);
        if (this.isListening) {
          if (input) input.placeholder = 'Listening... Speak now';
          setTimeout(() => {
            if (this.isListening) {
              this.isListening = false;
              micBtn.classList.remove('listening');
              if (input) {
                input.value = "Hey! Let's conquer whatever task we have today!";
                input.placeholder = 'Ask anything, @ to mention, / for actions';
              }
            }
          }, 2200);
        } else if (input) {
          input.placeholder = 'Ask anything, @ to mention, / for actions';
        }
      });
    }

    const doSend = async () => {
      if (this.isGenerating) {
        this.stopGeneration();
        return;
      }

      const text = input ? input.value.trim() : '';
      if (!text && !this.visionAttached && !this.attachedThumbnail && !this.attachedClip) return;
      if (input) {
        input.value = '';
        input.style.height = 'auto';
      }

      let contextPrefix = '';
      const hadClip = Boolean(this.attachedClip);
      const hadVision = Boolean(this.visionAttached);
      const videoClipFrames = (this.attachedClip && Array.isArray(this.attachedClip.frames))
        ? this.attachedClip.frames.map(f => (typeof f === 'string' ? f : (f && f.dataUrl ? f.dataUrl : null))).filter(Boolean)
        : (this.attachedClip && this.attachedClip.previewDataUrl ? [this.attachedClip.previewDataUrl] : null);
      const screenshotBase64 = (!hadClip && this.attachedThumbnail) ? this.attachedThumbnail : null;

      if (this.attachedClip) {
        contextPrefix = `[🎬 4s Screen Clip attached (${this.attachedClip.frameCount || 4} frames, motion ${Math.round((this.attachedClip.motionIntensity || 0.25) * 100)}%)]\n`;
        this.attachedClip = null;
        this.visionAttached = false;
        if (attachmentBox) attachmentBox.style.display = 'none';
      } else if (this.visionAttached) {
        contextPrefix = `[📷 Screen Perception attached]\n`;
      }

      const curShell = this.app ? this.app.getCurrentShell() : { id: 'luffy_shimeji', name: 'Luffy' };
      const meta = this._getCardAndProfile(curShell);
      const userMessage = `${contextPrefix}${text}`.trim();
      this.addMessage(meta.userName, userMessage, true);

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

      const starters = document.getElementById('chatPromptChipsRow');
      if (starters) starters.style.display = 'none';

      this.isGenerating = true;
      this._updateActionButtonState();

      let replyText = `${meta.displayName}: Got it, ${meta.userName === 'Master' ? 'friend' : meta.userName}! "${text}"`;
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
          const payloadText = personaContext ? `${personaContext}\n\nUser: ${text}` : text;
          const res = (typeof window.ghostShellApi.sendMultimodalChatMessage === 'function')
            ? await window.ghostShellApi.sendMultimodalChatMessage({
              shellId: curShell.id,
              text: payloadText,
              model: this.activeModel,
              consciousnessContext,
              personaBlock: personaContext,
              screenshotBase64,
              videoClipFrames
            })
            : await window.ghostShellApi.sendChatMessage(curShell.id, payloadText, this.activeModel);
          if (res && res.text) replyText = res.text;
        } catch (err) {
          console.warn('Chat send error:', err);
        }
      }

      this.streamCompanionReply(meta.displayName, replyText);
    };

    if (actionBtn) actionBtn.addEventListener('click', doSend);
    if (sendBtn) sendBtn.addEventListener('click', doSend);
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          doSend();
        }
      });
    }

    document.querySelectorAll('.prompt-chip[data-prompt]').forEach(chip => {
      chip.addEventListener('click', () => {
        const promptText = chip.getAttribute('data-prompt');
        if (input) input.value = promptText;
        doSend();
      });
    });

    const btnVision = document.getElementById('btnVisionScan');
    if (btnVision) {
      btnVision.addEventListener('click', async () => {
        const curShell = this.app ? this.app.getCurrentShell() : { name: 'Luffy' };
        const meta = this._getCardAndProfile(curShell);
        const gate = (this.app && this.app.labs && this.app.labs.permissionGate) ? this.app.labs.permissionGate : null;
        if (gate && gate.privacyShieldPaused) {
          this.addMessage('Privacy Gate', 'Privacy Shutter is active — screen perception paused. 🛡️', false);
          return;
        }
        const registry = (this.app && this.app.labs && this.app.labs.sensoryRegistry) ? this.app.labs.sensoryRegistry : null;
        if (registry && typeof registry.capture === 'function') {
          try {
            const percept = await registry.capture('screenshot', { userInitiated: true });
            if (percept && percept.payload && percept.payload.dataUrl) {
              this.attachedThumbnail = percept.payload.dataUrl;
              this.visionAttached = true;
            }
          } catch (err) {
            if (err && (err.code === 'PRIVACY_SHIELD_PAUSED' || err.code === 'PERMISSION_DENIED')) {
              this.addMessage('Privacy Gate', err.message || 'Screen perception blocked by permission settings. 🛡️', false);
              return;
            }
          }
        }
        this.addMessage('System', 'Vision snapshot captured active workspace. Analyzing context...', false);
        setTimeout(() => {
          this.streamCompanionReply(meta.displayName, `I can see your GhostShell 2.0 workspace cleanly — everything looks crisp and focused!`);
        }, 500);
      });
    }
  }

  _updateActionButtonState() {
    const actionBtn = (typeof document !== 'undefined') ? document.getElementById('btnChatAction') : null;
    if (!actionBtn) return;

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
    if (this.streamTimer) {
      clearInterval(this.streamTimer);
      this.streamTimer = null;
    }
    this.isGenerating = false;
    this._updateActionButtonState();
  }

  async attachVideoClip() {
    let clip = null;
    const registry = (this.app && this.app.labs && this.app.labs.sensoryRegistry)
      ? this.app.labs.sensoryRegistry
      : (this.app && this.app.sensoryRegistry ? this.app.sensoryRegistry : null);

    if (registry && typeof registry.exportVideoClipForChat === 'function') {
      try {
        clip = registry.exportVideoClipForChat();
      } catch (err) {
        if (err && err.code === 'EMPTY_VIDEO_BUFFER' && typeof registry.capture === 'function') {
          try {
            await registry.capture('video', {
              userInitiated: true,
              mockFrameDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
            });
            clip = registry.exportVideoClipForChat();
          } catch (_) {
            clip = null;
          }
        }
      }
    }

    if (!clip) {
      let thumb = null;
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.captureScreenThumbnail === 'function') {
        try {
          thumb = await window.ghostShellApi.captureScreenThumbnail({ modalityId: 'video', maxEdge: 512, userInitiated: true });
        } catch (_) {}
      }
      clip = {
        modalityId: 'attachment',
        sourceModality: 'video',
        kind: 'video_clip_attachment',
        clipId: `clip_${Date.now()}`,
        fileName: 'screen_clip_4s.clip',
        frameCount: 12,
        durationMs: 4000,
        motionIntensity: 0.28,
        previewDataUrl: thumb || null,
        capturedAtMs: Date.now()
      };
    }

    this.attachedClip = clip;
    this.attachedThumbnail = clip.previewDataUrl || null;
    this.visionAttached = true;

    if (this.container && this.container.innerHTML) {
      this.render();
    }
    return clip;
  }

  _handleAutocomplete(text) {
    const popup = (typeof document !== 'undefined') ? document.getElementById('chatAutocompletePopup') : null;
    const input = (typeof document !== 'undefined') ? document.getElementById('chatInput') : null;
    if (!popup || !input) return;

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

      popup.innerHTML = filtered.slice(0, 5).map(c => `
        <div class="autocomplete-item" data-mention="${c.shortName}">
          <img src="${c.avatar || '../../assets/characters/ghostshell/preview.png'}" class="item-avatar" alt="${c.shortName}" />
          <span>@${c.name}</span>
          <span class="item-badge">${c.shortName}</span>
        </div>
      `).join('');

      popup.style.display = 'flex';
      popup.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const mention = item.getAttribute('data-mention');
          input.value = input.value.replace(/@\w*$/, `@${mention} `);
          popup.style.display = 'none';
          input.focus();
        });
      });
    } else if (slashMatch) {
      const q = slashMatch[1].toLowerCase();
      const actions = [
        { cmd: '/vision', desc: 'Scan active screen workspace', icon: '👁️' },
        { cmd: '/cheer', desc: 'Cheer and celebrate milestone', icon: '🎉' },
        { cmd: '/snooze', desc: 'Put companion into snooze rest', icon: '💤' },
        { cmd: '/zen', desc: 'Toggle quiet Zen mode', icon: '🍃' },
        { cmd: '/clear', desc: 'Clear chat conversation log', icon: '🧹' }
      ];

      const filtered = actions.filter(a => a.cmd.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q));
      if (filtered.length === 0) {
        popup.style.display = 'none';
        return;
      }

      popup.innerHTML = filtered.map(a => `
        <div class="autocomplete-item" data-cmd="${a.cmd}">
          <span style="font-size: 14px;">${a.icon}</span>
          <span><strong>${a.cmd}</strong> — ${a.desc}</span>
        </div>
      `).join('');

      popup.style.display = 'flex';
      popup.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const cmd = item.getAttribute('data-cmd');
          popup.style.display = 'none';
          if (cmd === '/clear') {
            this.messages = [];
            this.renderMessages();
            input.value = '';
          } else if (cmd === '/vision') {
            this.visionAttached = true;
            const attachBox = document.getElementById('inputCardAttachments');
            if (attachBox) attachBox.style.display = 'flex';
            input.value = input.value.replace(/\/\w*$/, '');
          } else {
            input.value = cmd + ' ';
          }
          input.focus();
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
    this.renderMessages();

    this.isGenerating = true;
    this._updateActionButtonState();

    const log = (typeof document !== 'undefined') ? document.getElementById('chatMessagesLog') : null;
    const lastBubble = log ? log.lastElementChild : null;
    const contentDiv = lastBubble ? lastBubble.querySelector('.bubble-text-content') : null;

    const words = String(fullText || '').split(' ');
    let wordIdx = 0;

    if (this.streamTimer) {
      clearInterval(this.streamTimer);
    }

    this.streamTimer = setInterval(() => {
      if (wordIdx < words.length) {
        msgObj.text += (wordIdx > 0 ? ' ' : '') + words[wordIdx];
        if (contentDiv) contentDiv.textContent = msgObj.text;
        wordIdx++;
        if (log) log.scrollTop = log.scrollHeight;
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
    this.renderMessages();
  }

  _escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  renderMessages() {
    const log = (typeof document !== 'undefined') ? document.getElementById('chatMessagesLog') : null;
    if (!log) return;

    log.innerHTML = this.messages.map((msg, index) => {
      const safeText = this._escapeHtml(msg.text);
      const safeSender = this._escapeHtml(msg.sender);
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

    log.querySelectorAll('.chat-msg-copy').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-copy-idx'), 10);
        const targetMsg = this.messages[idx];
        if (targetMsg && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(targetMsg.text || '').catch(() => {});
        }
      });
    });

    log.querySelectorAll('.chat-msg-dismiss').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        if (!isNaN(idx) && idx >= 0 && idx < this.messages.length) {
          this.messages.splice(idx, 1);
          this.renderMessages();
        }
      });
    });

    log.scrollTop = log.scrollHeight;
  }

  update() {
    const curShell = this.app ? this.app.getCurrentShell() : null;
    if (!curShell) return;
    const meta = this._getCardAndProfile(curShell);
    const basePath = (typeof getShellAssetBasePath === 'function' && curShell.assetDir)
      ? getShellAssetBasePath(curShell)
      : `../../assets/characters/${curShell.assetDir || 'ghostshell'}`;
    const spriteSrc = curShell.avatar || `${basePath}/idle.gif`;

    const quote = (typeof document !== 'undefined') ? document.getElementById('chatBioQuote') : null;
    if (quote) quote.textContent = `"${curShell.quote || 'Ready for action.'}"`;

    const headerSprite = (typeof document !== 'undefined') ? document.getElementById('chatHeaderSprite') : null;
    if (headerSprite) headerSprite.src = spriteSrc;

    const titleEl = (typeof document !== 'undefined') ? document.getElementById('chatTitleMain') : null;
    if (titleEl) titleEl.textContent = meta.displayName;

    const bondEl = (typeof document !== 'undefined') ? document.getElementById('chatBondPill') : null;
    if (bondEl) bondEl.textContent = this._formatRelLabel(meta.relationship);

    const input = (typeof document !== 'undefined') ? document.getElementById('chatInput') : null;
    if (input) input.placeholder = `Message ${meta.displayName}... (@ to mention, / for commands)`;
  }
}

if (typeof module !== 'undefined') {
  module.exports = { ChatComponent };
}
