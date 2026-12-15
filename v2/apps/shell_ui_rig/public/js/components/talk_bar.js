/**
 * GhostNShell 2.0 — L5 Pure Antigravity-Style Composer Input Box (`talk_bar.js`)
 *
 * Fully functional production-feel prompt composer:
 * - Zero outer modal window chrome, zero title bar, zero borders (`border: none !important;`)
 * - Seamless auto-growing `<textarea>` (`1`–`4` rows, `Enter` to send / run `/command`, `Shift+Enter` newline, `Esc` dismiss)
 * - Functional Bottom Inline Toolbar (`.ag-composer-footer`):
 *   • `Minimize` (`chevronDown`): cleanly tucks/closes the Reply Input Bar
 *   • `Attach File` (`+` / `paperclip`): real `<input type="file">` + paste/drop support with removable attachment chip
 *   • `Slash Commands` (`/`): toggles interactive `/commands` palette with 1-click & 1-Enter instant execution
 *   • `Mention` (`@`): opens companion mention & roster switcher
 *   • `Voice Mic` (`mic`): live speech-to-text & voice command recognition (Web Speech API + smart fallback)
 *   • `Send / Stop` (`arrowUp` / `stop`): submits text + attachments or aborts active stream
 */

import { icon } from '../icons.js';
import { syncMediaIcon } from '../media_icon.js';
import { SLASH_COMMANDS } from '../types.js';

export class TalkBarView {
  /**
   * @param {HTMLElement} overlayLayer
   * @param {Object} handlers
   * @param {(text: string, attachment?: { name: string, sizeLabel: string, type: string } | null) => void} handlers.onSubmitMessage
   * @param {() => void} handlers.onAbortStream
   * @param {(draft: string) => void} handlers.onDraftChange
   * @param {(compact: boolean) => void} handlers.onToggleCompact
   * @param {() => void} handlers.onClose
   * @param {() => void} handlers.onToggleMic
   * @param {(focused: boolean) => void} [handlers.onInputFocusChange]
   * @param {() => Array<{ id: string, name: string, onStage?: boolean }>} handlers.getKnownCompanions
   */
  constructor(overlayLayer, handlers) {
    this.overlayLayer = overlayLayer;
    this.handlers = handlers;

    this.isBusyStreaming = false;
    this.acItems = [];
    this.acActiveIdx = 0;
    this.wasOpenLastFrame = false;
    /** @type {{ name: string, sizeLabel: string, type: string } | null} */
    this.attachedFile = null;

    this.el = document.createElement('div');
    this.el.className = 'shell-talk-bar';
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.el.innerHTML = `
      <!-- Floating @mention / /command popover above input box -->
      <div class="talk-autocomplete-menu" style="display:none;"></div>

      <!-- Hidden real file input for + Attach button -->
      <input
        type="file"
        class="ag-hidden-file-input"
        accept="image/*,.pdf,.txt,.md,.json,.js,.ts,.py"
        style="display:none;"
      />

      <!-- Removable Attachment Chip Row (only visible when a file/image is attached) -->
      <div class="ag-attachment-row" style="display:none;">
        <span class="ag-attachment-chip">
          ${icon('fileText', 12)}
          <span class="ag-att-name"></span>
          <button type="button" class="ag-att-remove" title="Remove attachment" aria-label="Remove attachment">
            ${icon('close', 10)}
          </button>
        </span>
      </div>

      <!-- Pure Antigravity Seamless Prompt Textarea -->
      <div class="ag-composer-body">
        <textarea
          rows="1"
          class="chat-talk-input"
          placeholder="Ask GhostShell anything or type /..."
          autocomplete="off"
          spellcheck="false"
        ></textarea>
        <button type="button" class="talk-expand-pill-btn" data-talk-cmd="expand" title="Expand composer">
          ${icon('chevronUp', 14)}
        </button>
      </div>

      <!-- Functional Bottom Inline Toolbar -->
      <div class="ag-composer-footer">
        <div class="ag-footer-left">
          <button type="button" class="ag-tool-btn" data-talk-cmd="collapse" title="Minimize reply bar" aria-label="Minimize reply bar">
            ${icon('chevronDown', 15)}
          </button>
          <button type="button" class="ag-tool-btn" data-talk-cmd="attach" title="Attach file or image (+)" aria-label="Attach file">
            ${icon('plus', 15)}
          </button>
          <button type="button" class="ag-tool-btn" data-talk-cmd="slash" title="Slash commands (/)" aria-label="Slash commands">
            ${icon('slash', 14)}
          </button>
          <button type="button" class="ag-tool-btn" data-talk-cmd="mention" title="Mention companion (@)" aria-label="Mention companion">
            ${icon('atSign', 14)}
          </button>
          <span class="talk-protected-badge" style="display:none;">Voice live</span>
        </div>

        <div class="ag-footer-right">
          <button type="button" class="talk-mic-btn" data-talk-cmd="mic" title="Voice dictation & commands" aria-label="Toggle Voice Mic">
            ${icon('mic', 14)}
          </button>
          <button type="button" class="talk-send-btn" data-talk-cmd="send" title="Send (Enter)" aria-label="Send message">
            ${icon('arrowUp', 15)}
          </button>
        </div>
      </div>
    `;

    this.protectedBadgeEl = this.el.querySelector('.talk-protected-badge');
    this.acMenuEl = this.el.querySelector('.talk-autocomplete-menu');
    this.fileInputEl = /** @type {HTMLInputElement} */ (this.el.querySelector('.ag-hidden-file-input'));
    this.attRowEl = /** @type {HTMLElement} */ (this.el.querySelector('.ag-attachment-row'));
    this.attNameEl = /** @type {HTMLElement} */ (this.el.querySelector('.ag-att-name'));
    this.attRemoveBtn = /** @type {HTMLElement} */ (this.el.querySelector('.ag-att-remove'));
    this.inputEl = /** @type {HTMLTextAreaElement} */ (this.el.querySelector('.chat-talk-input'));
    this.micBtn = this.el.querySelector('[data-talk-cmd="mic"]');
    this.sendBtn = this.el.querySelector('[data-talk-cmd="send"]');

    this.el.querySelector('[data-talk-cmd="expand"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onToggleCompact(false);
      this.focusInputSoon();
    });

    this.el.querySelector('[data-talk-cmd="collapse"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeAutocomplete();
      this.handlers.onClose();
    });

    this.el.querySelector('[data-talk-cmd="attach"]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.fileInputEl.click();
    });

    this.fileInputEl.addEventListener('change', () => {
      const f = this.fileInputEl.files?.[0];
      if (f) {
        this.setAttachmentFromFile(f);
      }
      this.fileInputEl.value = '';
    });

    this.attRemoveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clearAttachment();
    });

    this.el.querySelector('[data-talk-cmd="slash"]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.acItems.length > 0 && this.acItems[0]?.kind === 'slash') {
        this.closeAutocomplete();
        if (this.inputEl.value.trim() === '/') {
          this.inputEl.value = '';
          this.handlers.onDraftChange('');
          this.syncSendButtonState();
        }
        return;
      }
      this.insertTriggerToken('/');
    });

    this.el.querySelector('[data-talk-cmd="mention"]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.acItems.length > 0 && this.acItems[0]?.kind === 'mention') {
        this.closeAutocomplete();
        if (this.inputEl.value.trim() === '@') {
          this.inputEl.value = '';
          this.handlers.onDraftChange('');
          this.syncSendButtonState();
        }
        return;
      }
      this.insertTriggerToken('@');
    });

    this.micBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onToggleMic();
    });

    this.sendBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.isBusyStreaming) {
        this.handlers.onAbortStream();
      } else {
        this.submitCurrentInput();
      }
    });

    // Support pasting images/files directly into the composer
    this.inputEl.addEventListener('paste', (e) => {
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        this.setAttachmentFromFile(files[0]);
      }
    });

    this.inputEl.addEventListener('focus', () => {
      this.el.classList.add('is-focused');
      this.handlers.onToggleCompact(false);
      this.handlers.onInputFocusChange?.(true);
    });

    this.inputEl.addEventListener('blur', () => {
      this.el.classList.remove('is-focused');
      this.handlers.onInputFocusChange?.(false);
    });

    this.inputEl.addEventListener('input', () => {
      this.autoSizeTextarea();
      this.syncSendButtonState();
      this.handlers.onDraftChange(this.inputEl.value);
      this.refreshAutocomplete();
    });

    this.inputEl.addEventListener('keydown', (e) => {
      if (this.acItems.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.acActiveIdx = (this.acActiveIdx + 1) % this.acItems.length;
          this.renderAutocomplete();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.acActiveIdx = (this.acActiveIdx - 1 + this.acItems.length) % this.acItems.length;
          this.renderAutocomplete();
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          const chosen = this.acItems[this.acActiveIdx];
          if (chosen) this.applyAutocompleteChoice(chosen, false);
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          const chosen = this.acItems[this.acActiveIdx];
          if (chosen) {
            // Slash commands execute immediately on Enter; @mentions insert into prompt so you can write your message!
            this.applyAutocompleteChoice(chosen, chosen.kind === 'slash');
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.closeAutocomplete();
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!this.isBusyStreaming) {
          this.submitCurrentInput();
        }
      }
    });

    this.overlayLayer.appendChild(this.el);
  }

  /**
   * Programmatically sets composer text (used by live Voice Dictation & Attachment triggers).
   * @param {string} nextText
   * @param {boolean} [submitImmediately=false]
   */
  setDictatedText(nextText, submitImmediately = false) {
    this.inputEl.value = String(nextText || '');
    this.autoSizeTextarea();
    this.syncSendButtonState();
    this.handlers.onDraftChange(this.inputEl.value);
    this.refreshAutocomplete();
    if (submitImmediately && this.inputEl.value.trim()) {
      this.submitCurrentInput();
    }
  }

  /**
   * Attaches a selected or pasted File (or programmatic mock attachment) to the composer.
   * @param {{ name: string, size?: number, type?: string }} fileObj
   */
  setAttachmentFromFile(fileObj) {
    const kb = Math.max(1, Math.round((Number(fileObj.size) || 24_000) / 1024));
    this.attachedFile = {
      name: String(fileObj.name || 'attachment.png'),
      sizeLabel: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      type: String(fileObj.type || 'application/octet-stream'),
    };
    this.attNameEl.textContent = `${this.attachedFile.name} · ${this.attachedFile.sizeLabel}`;
    this.attRowEl.style.display = 'flex';
    this.syncSendButtonState();
    this.focusInputSoon();
  }

  clearAttachment() {
    this.attachedFile = null;
    this.attNameEl.textContent = '';
    this.attRowEl.style.display = 'none';
    this.syncSendButtonState();
  }

  insertTriggerToken(char) {
    const cur = this.inputEl.value;
    if (char === '/' && cur.trim().length === 0) {
      this.inputEl.value = '/';
    } else {
      const prefix = cur.length > 0 && !cur.endsWith(' ') ? `${cur} ` : cur;
      this.inputEl.value = `${prefix}${char}`;
    }
    this.autoSizeTextarea();
    this.syncSendButtonState();
    this.handlers.onDraftChange(this.inputEl.value);
    this.refreshAutocomplete();
    this.inputEl.focus({ preventScroll: true });
  }

  autoSizeTextarea() {
    this.inputEl.style.height = 'auto';
    const nextH = Math.min(88, Math.max(24, this.inputEl.scrollHeight || 24));
    this.inputEl.style.height = `${nextH}px`;
  }

  syncSendButtonState() {
    const hasContent = this.inputEl.value.trim().length > 0 || Boolean(this.attachedFile);
    this.sendBtn.classList.toggle('is-ready', hasContent || this.isBusyStreaming);
  }

  focusInputSoon() {
    requestAnimationFrame(() => {
      try {
        this.inputEl.focus({ preventScroll: true });
      } catch (_) {}
    });
  }

  refreshAutocomplete() {
    const val = this.inputEl.value;
    const m = val.match(/(?:^|\s)([@/][a-zA-Z0-9_-]*)$/);
    if (!m) {
      this.closeAutocomplete();
      return;
    }
    const token = m[1];
    if (token.startsWith('@')) {
      const q = token.slice(1).toLowerCase();
      const companions = this.handlers.getKnownCompanions();
      this.acItems = companions
        .filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
        .slice(0, 6)
        .map((c) => ({
          kind: 'mention',
          shellId: c.id,
          token: `@${c.name.replace(/\s+/g, '')}`,
          label: `@${c.name}`,
          sublabel: c.onStage ? 'Active on stage' : 'Switch & ask',
        }));
    } else {
      const q = token.toLowerCase();
      this.acItems = SLASH_COMMANDS
        .filter((s) => s.cmd.startsWith(q))
        .slice(0, 14)
        .map((s) => ({
          kind: 'slash',
          token: s.cmd,
          label: s.label,
          sublabel: s.sublabel,
        }));
    }
    this.acActiveIdx = 0;
    if (this.acItems.length === 0) {
      this.closeAutocomplete();
    } else {
      this.renderAutocomplete();
    }
  }

  renderAutocomplete() {
    if (this.acItems.length === 0) {
      this.acMenuEl.style.display = 'none';
      return;
    }
    this.acMenuEl.style.display = 'flex';
    this.acMenuEl.innerHTML = this.acItems
      .map(
        (it, idx) => `
          <button type="button" class="ac-row-btn ${idx === this.acActiveIdx ? 'is-active' : ''}" data-ac-idx="${idx}">
            <span class="ac-label">${it.label}</span>
            <span class="ac-sub">${it.sublabel}</span>
          </button>
        `
      )
      .join('');

    this.acMenuEl.querySelectorAll('[data-ac-idx]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-ac-idx')) || 0;
        const chosen = this.acItems[idx];
        if (chosen) {
          this.applyAutocompleteChoice(chosen, chosen.kind === 'slash');
        }
      });
    });
    if (this.acActiveIdx === 0) {
      this.acMenuEl.scrollTop = 0;
    } else {
      const activeBtn = /** @type {HTMLElement | null} */ (this.acMenuEl.querySelector('.ac-row-btn.is-active'));
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  applyAutocompleteChoice(chosen, executeIfSlash = false) {
    if (executeIfSlash && chosen.kind === 'slash') {
      const replaced = this.inputEl.value.replace(/([/][a-zA-Z0-9_-]*)$/, chosen.token).trim();
      this.inputEl.value = replaced || chosen.token;
      this.closeAutocomplete();
      this.submitCurrentInput();
      return;
    }
    this.inputEl.value = this.inputEl.value.replace(/([@/][a-zA-Z0-9_-]*)$/, `${chosen.token} `);
    this.autoSizeTextarea();
    this.syncSendButtonState();
    this.handlers.onDraftChange(this.inputEl.value);
    this.closeAutocomplete();
    this.inputEl.focus({ preventScroll: true });
  }

  closeAutocomplete() {
    this.acItems = [];
    this.acActiveIdx = 0;
    this.acMenuEl.style.display = 'none';
  }

  submitCurrentInput() {
    const text = this.inputEl.value.trim();
    const attachment = this.attachedFile;
    if (!text && !attachment) return;
    this.inputEl.value = '';
    this.clearAttachment();
    this.autoSizeTextarea();
    this.syncSendButtonState();
    this.handlers.onDraftChange('');
    this.closeAutocomplete();
    this.handlers.onSubmitMessage(text || `[Attached ${attachment.name}]`, attachment);
  }

  setBusyStreaming(busy) {
    this.isBusyStreaming = Boolean(busy);
    this.sendBtn.classList.toggle('is-stop', this.isBusyStreaming);
    this.sendBtn.innerHTML = this.isBusyStreaming ? icon('stop', 12) : icon('arrowUp', 15);
    this.sendBtn.title = this.isBusyStreaming ? 'Stop streaming' : 'Send (Enter)';
    this.syncSendButtonState();
  }

  getMeasuredSize(fsm, viewportMode, uiScale = 1) {
    if (!fsm.chatOpen) return null;
    this.el.classList.toggle('is-compact', Boolean(fsm.talkCompact));
    const s = Math.max(0.7, Math.min(1.5, Number(uiScale) || 1));
    const baseW = viewportMode === 'mobile_portrait' ? 288 : 308;
    const targetW = Math.round(baseW * s);
    const defaultH = Math.round((fsm.talkCompact ? 40 : 72) * s);
    return {
      width: targetW,
      height: this.el.offsetHeight > 24 ? this.el.offsetHeight : defaultH,
    };
  }

  update({ fsm, actor, talkLayout }) {
    const isOpen = Boolean(fsm.chatOpen);
    this.el.classList.toggle('is-visible', isOpen);
    this.el.classList.toggle('is-compact', Boolean(fsm.talkCompact));

    if (isOpen && !this.wasOpenLastFrame && !fsm.talkCompact) {
      if (this.inputEl.value !== fsm.draftText) {
        this.inputEl.value = fsm.draftText || '';
        this.autoSizeTextarea();
        this.syncSendButtonState();
      }
      this.focusInputSoon();
    }
    this.wasOpenLastFrame = isOpen;

    if (!isOpen) {
      this.closeAutocomplete();
      return;
    }

    const targetPlaceholder = fsm.micPending ? "Starting voice input…" : fsm.micActive
      ? `Listening for voice command...`
      : `Ask ${actor.name} or type / for commands...`;
    if (this.inputEl.placeholder !== targetPlaceholder) {
      this.inputEl.placeholder = targetPlaceholder;
    }

    this.micBtn.classList.toggle('is-active', Boolean(fsm.micActive));
    syncMediaIcon(this.micBtn, 'listening', fsm.micActive);
    const protectedActive = fsm.micActive || fsm.screenShareActive;
    this.protectedBadgeEl.style.display = protectedActive ? 'inline-flex' : 'none';
    if (protectedActive) {
      this.protectedBadgeEl.textContent = fsm.micActive ? 'Listening...' : 'Screen live';
    }

    if (talkLayout) {
      this.el.style.width = `${talkLayout.width}px`;
      this.el.style.left = `${talkLayout.left}px`;
      this.el.style.top = `${talkLayout.top}px`;
      this.el.dataset.placement = talkLayout.placement || 'above';
      this.acMenuEl.classList.toggle('flip-below', talkLayout.top < 190);
    }
  }

  destroy() {
    this.el.remove();
  }
}
