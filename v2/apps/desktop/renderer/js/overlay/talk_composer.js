// @ts-check
/**
 * L5 Decoupled `308px` Antigravity-Style Minimal Talk Composer (`talk_composer.js`)
 *
 * Modular DOM builder, `@`/`/` autocomplete popup controller, file-attachment chip strip,
 * slash-command router, and 60fps spatial synchronizer for companion whisper chat.
 */

import { icon } from '../icons.js';
import {
  callRpc,
  escapeHtml,
  showToast,
} from '../rpc_client.js';
import { getCharacterSignatureAction } from '../shimeji_catalog.js';
import {
  applyAutocompleteToken,
  filterAutocompleteSuggestions,
} from '../shell_ui_wings.js';

/**
 * Renders internal transcript history into the screen-reader log buffer.
 *
 * @param {any} box
 * @param {Array<{ role: string, text: string }>} transcript
 */
export function renderTranscriptLog(box, transcript) {
  if (!box) return;
  if (!transcript || transcript.length === 0) {
    box.innerHTML = '<div class="talk-empty">Conversation cleared.</div>';
    return;
  }
  box.innerHTML = transcript
    .map((m) => {
      const who = m.role === 'you' ? 'from-you' : m.role === 'system' ? 'from-system' : 'from-them';
      return `<div class="talk-msg ${who}">${escapeHtml(m.text)}</div>`;
    })
    .join('');
  box.scrollTop = box.scrollHeight;
}

/**
 * Builds the L5 `308px` whisper talk composer DOM and wires attachments, autocomplete, voice mic, and chat dispatch.
 *
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {string} displayName
 * @param {{
 *   getPendingAttachments: () => string[],
 *   setPendingAttachments: (list: string[]) => void,
 *   isBusyOrStreaming: () => boolean,
 *   isStreaming: () => boolean,
 *   stopStream: () => void,
 *   persistDraftDebounced: (text: string) => void,
 *   clearCompactMode: () => void,
 *   onCollapseClose: (ev: any, draftText: string) => Promise<void>,
 *   setModelOverride: (modelId: string) => void,
 *   getModelOverride: () => string | undefined,
 *   getShellCatalogList: () => any[],
 *   clearDismissedSpeech: () => void,
 *   getChatLog: () => Array<{ role: string, text: string }>,
 *   setChatLog: (log: Array<{ role: string, text: string }>) => void,
 *   sensory: any,
 *   onPaintSpeechAndMaybeStream: (replyText: string, markUserReply: boolean) => void,
 *   onBeginThinking: () => void,
 *   onEndThinking: () => void,
 *   onPaintSingleWordReply: (replyText: string) => void,
 *   onContextCommand: (cmd: string) => Promise<void>,
 *   onSetSnooze: (sleeping: boolean) => Promise<void>,
 *   onToggleHoverModal: () => Promise<boolean>,
 *   onToggleDnd: () => Promise<boolean>,
 *   onCycleScale: () => Promise<any>,
 *   onDropForageItem: (itemType: string) => Promise<void>,
 * }} callbacks
 * @returns {any}
 */
export function buildTalkComposerDom(comp, displayName, callbacks) {
  const dialog = document.createElement('div');
  dialog.className = 'shell-chat-dialog overlay-talk-bar shell-talk-bar';
  dialog.style.display = 'none';
  dialog.addEventListener('pointerdown', (/** @type {any} */ e) => e.stopPropagation());

  dialog.innerHTML = `
    <div class="chat-transcript-box sr-only" aria-live="polite"></div>
    <div class="talk-autocomplete-menu talk-autocomplete" style="display:none;"></div>

    <input
      type="file"
      class="ag-hidden-file-input"
      accept="image/*,.pdf,.txt,.md,.json,.js,.ts,.py"
      style="display:none;"
    />

    <div class="ag-attachment-row talk-attach-strip" style="display:none;"></div>

    <div class="ag-composer-body">
      <textarea
        rows="1"
        class="chat-talk-input"
        placeholder="Ask ${escapeHtml(displayName)} anything or type /..."
        autocomplete="off"
        spellcheck="false"
      ></textarea>
      <button type="button" class="talk-expand-pill-btn talk-expand-toggle" data-talk-cmd="expand" title="Expand composer">
        ${icon('chevronUp', 14)}
      </button>
    </div>

    <div class="ag-composer-footer">
      <div class="ag-footer-left">
        <button type="button" class="ag-tool-btn chat-close-btn" data-talk-cmd="collapse" title="Minimize reply bar" aria-label="Minimize reply bar">
          ${icon('chevronDown', 15)}
        </button>
        <button type="button" class="ag-tool-btn talk-plus-btn" data-talk-cmd="attach" title="Attach file or image (+)" aria-label="Attach file">
          ${icon('plus', 15)}
        </button>
        <button type="button" class="ag-tool-btn" data-talk-cmd="slash" title="Slash commands (/)" aria-label="Slash commands">
          ${icon('slash', 14)}
        </button>
        <button type="button" class="ag-tool-btn" data-talk-cmd="mention" title="Mention companion (@)" aria-label="Mention companion">
          ${icon('atSign', 14)}
        </button>
        <select class="talk-model-select" title="Model">
          <option value="Default">Auto</option>
          <option value="Generative">Gemma</option>
          <option value="gemini-2.5-flash">Flash</option>
          <option value="claude-sonnet">Sonnet</option>
          <option value="Antigravity">Agent</option>
        </select>
        <span class="talk-protected-badge" style="display:none;">Voice live</span>
      </div>

      <div class="ag-footer-right">
        <button type="button" class="talk-mic-btn" data-talk-cmd="mic" title="Voice dictation &amp; commands" aria-label="Toggle Voice Mic">
          ${icon('mic', 14)}
        </button>
        <button type="button" class="talk-send-btn chat-send-btn" data-talk-cmd="send" title="Send (Enter)" aria-label="Send message">
          ${icon('arrowUp', 15)}
        </button>
      </div>
    </div>
  `;

  const inp = /** @type {any} */ (dialog.querySelector('.chat-talk-input'));
  const acPopup = /** @type {any} */ (dialog.querySelector('.talk-autocomplete'));
  const attachStrip = /** @type {any} */ (dialog.querySelector('.talk-attach-strip'));
  const fileInputEl = /** @type {any} */ (dialog.querySelector('.ag-hidden-file-input'));
  const micBtn = /** @type {any} */ (dialog.querySelector('.talk-mic-btn'));
  const sendBtn = /** @type {any} */ (dialog.querySelector('.chat-send-btn'));
  const expandBtn = /** @type {any} */ (dialog.querySelector('[data-talk-cmd="expand"]'));
  const collapseBtn = /** @type {any} */ (dialog.querySelector('.chat-close-btn'));
  const plusBtn = /** @type {any} */ (dialog.querySelector('.talk-plus-btn'));
  const slashBtn = /** @type {any} */ (dialog.querySelector('[data-talk-cmd="slash"]'));
  const mentionBtn = /** @type {any} */ (dialog.querySelector('[data-talk-cmd="mention"]'));

  const syncSendState = () => {
    const list = callbacks.getPendingAttachments();
    const hasContent = Boolean((inp.value || '').trim().length > 0 || list.length > 0);
    sendBtn.classList.toggle('is-ready', hasContent || callbacks.isBusyOrStreaming());
  };

  const autoSizeInput = () => {
    if (!inp?.style) return;
    inp.style.height = 'auto';
    const nextH = Math.min(88, Math.max(22, Number(inp.scrollHeight) || 22));
    inp.style.height = `${nextH}px`;
  };

  const renderAttachChips = () => {
    const list = callbacks.getPendingAttachments();
    attachStrip.style.display = list.length > 0 ? 'flex' : 'none';
    attachStrip.innerHTML = list
      .map(
        (name, i) => `
        <span class="ag-attachment-chip attachment-chip">
          ${icon('fileText', 12)}
          <span class="ag-att-name">${escapeHtml(name)}</span>
          <button type="button" class="ag-att-remove" data-rm-att="${i}" title="Remove attachment" aria-label="Remove attachment">
            ${icon('close', 10)}
          </button>
        </span>
      `
      )
      .join('');
    attachStrip.querySelectorAll('[data-rm-att]').forEach((/** @type {any} */ b) => {
      b.addEventListener('click', (/** @type {any} */ ev) => {
        ev.stopPropagation();
        const cur = callbacks.getPendingAttachments();
        cur.splice(Number(b.getAttribute('data-rm-att')), 1);
        callbacks.setPendingAttachments(cur);
        renderAttachChips();
        syncSendState();
      });
    });
    syncSendState();
  };

  expandBtn?.addEventListener('click', (/** @type {any} */ e) => {
    e.stopPropagation();
    callbacks.clearCompactMode();
    dialog.classList.remove('compact-mode', 'is-compact');
    inp?.focus?.();
  });

  collapseBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    acPopup.style.display = 'none';
    acPopup.classList.remove('is-visible');
    comp.chat_open = false;
    dialog.classList.remove('is-visible');
    dialog.style.display = 'none';
    await callbacks.onCollapseClose(e, String(inp.value || ''));
  });

  plusBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    if (fileInputEl && typeof fileInputEl.click === 'function' && typeof window !== 'undefined' && window.FileReader) {
      fileInputEl.click();
      return;
    }
    await callbacks.sensory.openFileAttachmentPicker(comp.id);
    const list = callbacks.getPendingAttachments();
    list.push('File Attached');
    callbacks.setPendingAttachments(list);
    renderAttachChips();
  });

  fileInputEl?.addEventListener('change', async () => {
    const f = fileInputEl.files?.[0];
    if (f) {
      const list = callbacks.getPendingAttachments();
      list.push(String(f.name || 'attachment'));
      callbacks.setPendingAttachments(list);
      renderAttachChips();
      try {
        await callbacks.sensory.attachFilePayload({
          name: f.name || 'attachment',
          mimeType: f.type || 'application/octet-stream',
          sizeBytes: Number(f.size) || 1024,
          dataUrl: '',
        });
      } catch (_) {}
    }
    fileInputEl.value = '';
  });

  dialog.querySelector('.talk-model-select')?.addEventListener('change', (/** @type {any} */ e) => {
    callbacks.setModelOverride(e.target.value);
  });

  micBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    await callbacks.sensory.toggleSpeechRecognition(comp.id);
    const listening = Boolean(callbacks.sensory.micListening);
    micBtn.classList.toggle('is-listening', listening);
    const badge = /** @type {any} */ (dialog.querySelector('.talk-protected-badge'));
    if (badge) badge.style.display = listening ? 'inline-flex' : 'none';
  });

  const updateAutocomplete = () => {
    const shells = callbacks.getShellCatalogList();
    const { items } = filterAutocompleteSuggestions(inp.value, shells);
    if (items.length === 0) {
      acPopup.style.display = 'none';
      acPopup.classList.remove('is-visible');
      return;
    }
    acPopup.style.display = 'flex';
    acPopup.classList.add('is-visible');
    acPopup.innerHTML = items
      .map(
        (it, idx) => `
        <button type="button" class="talk-ac-item autocomplete-item ${idx === 0 ? 'is-active' : ''}" data-ac-token="${escapeHtml(it.token)}" data-ac-kind="${escapeHtml(it.kind || '')}">
          <span class="talk-ac-label">${escapeHtml(it.label)}</span>
          <span class="talk-ac-sub">${escapeHtml(it.sublabel)}</span>
        </button>
      `
      )
      .join('');
    acPopup.querySelectorAll('[data-ac-token]').forEach((/** @type {any} */ btn) => {
      btn.addEventListener('click', (/** @type {any} */ ev) => {
        ev.stopPropagation();
        const tok = btn.getAttribute('data-ac-token');
        const kind = btn.getAttribute('data-ac-kind');
        inp.value = kind === 'slash' ? tok : applyAutocompleteToken(inp.value, tok);
        acPopup.style.display = 'none';
        acPopup.classList.remove('is-visible');
        callbacks.persistDraftDebounced(inp.value);
        syncSendState();
        if (kind === 'slash') {
          sendChat();
        } else {
          inp?.focus?.();
        }
      });
    });
  };

  const insertTrigger = (/** @type {string} */ ch) => {
    const cur = inp.value || '';
    inp.value =
      ch === '/' && cur.trim().length === 0
        ? '/'
        : `${cur.length > 0 && !cur.endsWith(' ') ? `${cur} ` : cur}${ch}`;
    autoSizeInput();
    syncSendState();
    callbacks.persistDraftDebounced(inp.value);
    updateAutocomplete();
    inp?.focus?.();
  };

  slashBtn?.addEventListener('click', (/** @type {any} */ e) => {
    e.stopPropagation();
    insertTrigger('/');
  });
  mentionBtn?.addEventListener('click', (/** @type {any} */ e) => {
    e.stopPropagation();
    insertTrigger('@');
  });

  inp.addEventListener('focus', () => {
    dialog.classList.add('is-focused');
    callbacks.clearCompactMode();
    dialog.classList.remove('compact-mode', 'is-compact');
  });
  inp.addEventListener('blur', () => {
    dialog.classList.remove('is-focused');
  });
  inp.addEventListener('input', () => {
    autoSizeInput();
    syncSendState();
    callbacks.persistDraftDebounced(inp.value);
    updateAutocomplete();
  });

  const sendChat = async () => {
    if (callbacks.isStreaming()) {
      callbacks.stopStream();
      showToast('Stopped active speech stream');
      return;
    }
    const text = (inp.value || '').trim();
    const attList = callbacks.getPendingAttachments();
    if (!text && attList.length === 0) return;
    inp.value = '';
    comp.draft_text = '';
    autoSizeInput();
    acPopup.style.display = 'none';
    acPopup.classList.remove('is-visible');
    callRpc('ui.companion_control', {
      companion_id: comp.id,
      command: 'set_draft',
      text: '',
    }).catch(() => {});

    callbacks.clearDismissedSpeech();

    const cmdLower = text.toLowerCase();
    if (cmdLower === '/clear') {
      callbacks.setChatLog([]);
      try {
        await callRpc('chat.clear_history', {});
      } catch (_) {}
      renderTranscriptLog(dialog.querySelector('.chat-transcript-box'), []);
      syncSendState();
      return;
    }
    if (cmdLower === '/vision' || cmdLower.startsWith('/vision ')) {
      const visionPrompt = text.length > 7 ? text.slice(8).trim() : undefined;
      const snapRes = await callbacks.sensory.captureScreenAndSend(comp.id, visionPrompt || undefined);
      if (snapRes?.cancelled) return;
      const replyText = snapRes?.ok
        ? snapRes.reply || 'Captured desktop vision frame.'
        : `Vision capture failed: ${snapRes?.reason || 'Desktop capture permission or display source unavailable.'}`;
      const transcript = callbacks.getChatLog();
      transcript.push(
        { role: 'you', text },
        { role: snapRes?.ok ? snapRes.characterName || comp.shell_id : 'system', text: replyText }
      );
      if (transcript.length > 10) transcript.splice(0, transcript.length - 10);
      callbacks.setChatLog(transcript);
      renderTranscriptLog(dialog.querySelector('.chat-transcript-box'), transcript);
      if (replyText) {
        callbacks.onPaintSpeechAndMaybeStream(replyText, false);
      }
      syncSendState();
      return;
    }
    if (cmdLower === '/cheer') {
      await callbacks.onContextCommand('Cheer');
      syncSendState();
      return;
    }
    if (cmdLower === '/snooze') {
      await callbacks.onSetSnooze(true);
      syncSendState();
      return;
    }
    if (cmdLower === '/wake') {
      await callbacks.onSetSnooze(false);
      syncSendState();
      return;
    }
    if (cmdLower === '/hover') {
      await callbacks.onToggleHoverModal();
      syncSendState();
      return;
    }
    if (cmdLower === '/dnd' || cmdLower === '/mute') {
      await callbacks.onToggleDnd();
      syncSendState();
      return;
    }
    if (cmdLower === '/pin') {
      await callbacks.onContextCommand('pin');
      syncSendState();
      return;
    }
    if (cmdLower === '/size') {
      await callbacks.onCycleScale();
      syncSendState();
      return;
    }
    if (cmdLower === '/theme') {
      await callbacks.onContextCommand('cycle_theme');
      syncSendState();
      return;
    }
    if (cmdLower === '/light') {
      await callbacks.onContextCommand('toggle_lighting');
      syncSendState();
      return;
    }
    if (cmdLower === '/signature') {
      const liveSig = getCharacterSignatureAction(comp.shell_id);
      await callbacks.onContextCommand(liveSig.isGear5Morph ? 'gear_5_transform' : 'signature_emote');
      syncSendState();
      return;
    }
    if (cmdLower === '/center') {
      await callbacks.onContextCommand('center');
      syncSendState();
      return;
    }
    if (cmdLower === '/meat' || cmdLower === '/coin' || cmdLower === '/cake') {
      const itemType = cmdLower === '/cake' ? 'treat' : cmdLower.slice(1);
      await callbacks.onDropForageItem(itemType);
      syncSendState();
      return;
    }
    if (cmdLower === '/zen') {
      await callRpc('settings.update_cascade', {
        tier: comp.id === 1 ? 'main_shell' : 'other_shell',
        main_shell_id: comp.shell_id,
        companion_id: comp.shell_id,
        speech_cadence: 'Zen',
      });
      showToast(`Zen cadence enabled for ${comp.shell_id}`);
      syncSendState();
      return;
    }

    const effectiveMessage = text || `[Attached: ${attList.join(', ')}]`;
    callbacks.setPendingAttachments([]);
    renderAttachChips();

    callbacks.onBeginThinking();
    sendBtn.classList.add('state-stop', 'is-busy', 'is-ready');
    sendBtn.innerHTML = icon('stop', 13);

    let res = null;
    try {
      res = await callRpc('ai.chat', {
        companion_id: comp.id,
        message: effectiveMessage,
        model_override: callbacks.getModelOverride() || undefined,
      });
    } finally {
      callbacks.onEndThinking();
    }

    const replyText = res?.reply || '';
    const transcript = callbacks.getChatLog();
    transcript.push(
      { role: 'you', text: effectiveMessage },
      { role: res?.character_name || comp.shell_id, text: replyText }
    );
    if (transcript.length > 10) transcript.splice(0, transcript.length - 10);
    callbacks.setChatLog(transcript);
    renderTranscriptLog(dialog.querySelector('.chat-transcript-box'), transcript);

    if (replyText.split(/\s+/).length > 1) {
      callbacks.onPaintSpeechAndMaybeStream(replyText, true);
    } else {
      if (replyText) {
        callbacks.onPaintSingleWordReply(replyText);
      }
      sendBtn.classList.remove('state-stop', 'is-busy');
      sendBtn.innerHTML = icon('arrowUp', 15);
      syncSendState();
    }
  };

  sendBtn.addEventListener('click', (/** @type {any} */ e) => {
    e.stopPropagation();
    sendChat();
  });
  inp.addEventListener('keydown', (/** @type {any} */ e) => {
    if (e.key === 'Escape') {
      if (acPopup.style.display !== 'none') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        acPopup.style.display = 'none';
        acPopup.classList.remove('is-visible');
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      sendChat();
    }
  });

  return dialog;
}

/**
 * Synchronizes L5 whisper talk composer draft hydration, visibility, and 2D spatial layout.
 *
 * @param {any} node
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {{
 *   chatOpenNow: boolean,
 *   chromeLayout: any,
 *   px: number,
 *   py: number,
 *   effectiveSpeech: string,
 *   hasExistingLog: boolean,
 * }} ctx
 */
export function syncTalkComposerFrame(node, comp, ctx) {
  if (ctx.chatOpenNow && typeof comp.draft_text === 'string') {
    const chatInp = node.chatDialog.querySelector('.chat-talk-input');
    if (chatInp && !node.chatDialog.classList.contains('is-focused') && chatInp.value !== comp.draft_text) {
      chatInp.value = comp.draft_text;
    }
  }

  node.chatDialog.classList.toggle('is-visible', ctx.chatOpenNow);
  node.chatDialog.style.display = ctx.chatOpenNow ? 'flex' : 'none';
  if (ctx.chatOpenNow && ctx.chromeLayout?.talk) {
    node.chatDialog.classList.add('is-positioned');
    node.chatDialog.classList.toggle('placed-above', String(ctx.chromeLayout.talk.placement || '').startsWith('above'));
    node.chatDialog.style.left = `${Math.round(ctx.chromeLayout.talk.left - ctx.px)}px`;
    node.chatDialog.style.top = `${Math.round(ctx.chromeLayout.talk.top - ctx.py)}px`;
    node.chatDialog.style.bottom = 'auto';
    if (ctx.effectiveSpeech) {
      const box = node.chatDialog.querySelector('.chat-transcript-box');
      if (box && !ctx.hasExistingLog && box.dataset.firstLine !== ctx.effectiveSpeech) {
        box.dataset.firstLine = ctx.effectiveSpeech;
        renderTranscriptLog(box, [{ role: 'them', text: ctx.effectiveSpeech }]);
      }
    }
  }
}
