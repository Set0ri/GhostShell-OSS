/**
 * View 3: Conversational Terminal (`chat_terminal.js`)
 *
 * Full-screen multi-turn Liquid-Glass Chat Hub synchronized with `chat.get_history`,
 * `ai.chat`, and `chat.clear_history`:
 * - Word-by-word `35ms` streaming replies + red Stop button (`state-stop`) to abort mid-stream
 * - Per-message hover `&times;` dismiss button
 * - 5 Quick-Prompt Starter Chips
 * - Attachment preview strip + `+` Multimodal Flyout (File, 8s WebM Clip, Live Share, Snapshot)
 * - Live `@companion` & `/vision, /cheer, /snooze, /zen, /clear` autocomplete popup
 * - 5-Model Picker + 4-Bar Animated Voice Mic Dictation
 */

import { icon, syncMediaIcon } from '../icons.js';
import {
  callRpc,
  ensureShellAssets,
  escapeHtml,
  getShellFallbackSvgDataUri,
  getShellSpriteUrl,
  showToast,
} from '../rpc_client.js';
import { MultimodalSensoryController } from '../multimodal_ooda.js';
import {
  applyAutocompleteToken,
  filterAutocompleteSuggestions,
} from '../shell_ui_wings.js';

const QUICK_PROMPTS = [
  { label: 'Inspect my screen (/vision)', prompt: '/vision' },
  { label: 'Cheer me on! (/cheer)', prompt: '/cheer' },
  { label: 'Plan my next coding sprint', prompt: 'Help me break my current coding task into 3 crisp milestones.' },
  { label: 'Share your signature lore', prompt: 'Tell me about your origins, favorite things, and signature style.' },
  { label: 'Enter calm Zen focus (/zen)', prompt: '/zen' },
];

const termState = {
  targetShellId: 'elastic_captain',
  selectedModel: 'Default',
  messages: [],
  attachments: [],
  hydratedOnce: false,
  activeStream: null,
};

let sharedSensory = null;

function getTerminalSensory(onUpdate, onTranscriptReply) {
  if (!sharedSensory) {
    sharedSensory = new MultimodalSensoryController({ onUpdate, onTranscriptReply });
    window.addEventListener('pagehide', () => sharedSensory.cancelCaptures());
  } else {
    sharedSensory.onUpdate = onUpdate;
    sharedSensory.onTranscriptReply = onTranscriptReply;
  }
  return sharedSensory;
}

function stopActiveStream() {
  if (termState.activeStream) {
    clearInterval(termState.activeStream.timer);
    termState.activeStream = null;
  }
}

export function setChatTerminalTargetShell(shellId) {
  if (shellId && typeof shellId === 'string') {
    if (shellId !== termState.targetShellId) sharedSensory?.cancelCaptures();
    termState.targetShellId = shellId;
  }
}

export async function renderChatTerminalView(container, cleanupRef) {
  const [catalogRes, snapRes, hubRes] = await Promise.all([
    callRpc('catalog.list_shells', {}),
    callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] })),
    callRpc('ai.get_hub_state', {}).catch(() => ({ models: [] })),
  ]);

  const shells = catalogRes?.shells || [];
  const companions = snapRes?.companions || [];
  const hubModels = Array.isArray(hubRes?.models) && hubRes.models.length > 0
    ? hubRes.models
    : (Array.isArray(hubRes?.providers)
      ? hubRes.providers.flatMap((p) =>
          Array.isArray(p?.models)
            ? p.models.map((m) => ({ ...m, provider: m.provider || p.provider }))
            : [],
        )
      : []);

  if (!shells.some((s) => s.id === termState.targetShellId) && shells.length > 0) {
    termState.targetShellId = companions[0]?.shell_id || shells[0].id;
  }

  await ensureShellAssets([termState.targetShellId]);

  if (!termState.hydratedOnce) {
    termState.hydratedOnce = true;
    try {
      const hist = await callRpc('chat.get_history', { shell_id: termState.targetShellId });
      if (Array.isArray(hist?.messages) && hist.messages.length > 0) {
        termState.messages = hist.messages.map((m, idx) => ({
          id: m.id || `hist_${idx}_${Date.now()}`,
          role: m.role === 'user' || m.sender === 'you' ? 'user' : 'ai',
          author: m.author || m.character_name || (m.role === 'user' ? 'You' : termState.targetShellId),
          shellId: m.shell_id || termState.targetShellId,
          text: String(m.text ?? m.content ?? m.message ?? ''),
        }));
      }
    } catch (_) {
      // Fallback to in-memory messages when host_bridge chat.get_history is not yet active
    }
  }

  const resolveActiveCompanionId = async (shellId, fallback = 1) => {
    const found = companions.find((c) => c.shell_id === shellId);
    if (found) return found.id;
    try {
      const spawned = await callRpc('engine.spawn_companion', { shell_id: shellId });
      return spawned?.companion_id || fallback;
    } catch (_) {
      return fallback;
    }
  };

  const activeShellObj = shells.find((s) => s.id === termState.targetShellId) || { id: termState.targetShellId, name: termState.targetShellId };
  const basePickerIds = new Set(['Default', 'Generative', 'gemini-2.5-flash', 'claude-sonnet', 'Antigravity']);
  const extraModelOptions = hubModels
    .filter((m) => m && m.id && !basePickerIds.has(m.id))
    .map((m) => `<option value="${escapeHtml(m.id)}" ${termState.selectedModel === m.id ? 'selected' : ''}>${escapeHtml(m.name || m.display_name || m.id)}</option>`)
    .join('');

  container.innerHTML = `
    <div class="chat-terminal-layout">
      <section class="glass-card" style="padding:14px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:12px;">
            <img
              class="chat-msg-avatar"
              src="${escapeHtml(getShellSpriteUrl(termState.targetShellId))}"
              data-fallback-src="${escapeHtml(getShellFallbackSvgDataUri(activeShellObj.name))}"
              alt="${escapeHtml(activeShellObj.name)}"
            />
            <div>
              <h2 class="section-title" style="font-size:15.5px;margin:0;">${escapeHtml(activeShellObj.name)}</h2>
              <p class="section-desc" style="margin:2px 0 0;">Type <code>@</code> to talk to someone else, or <code>/</code> for commands like <code>/vision</code> and <code>/cheer</code>.</p>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select id="chat-target-shell" class="glass-select" style="width:220px;">
              ${shells.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === termState.targetShellId ? 'selected' : ''}>${escapeHtml(s.name)} (@${escapeHtml(s.id)})</option>`).join('')}
            </select>
            <select id="chat-model-picker" class="glass-select" style="width:196px;">
              <option value="Default" ${termState.selectedModel === 'Default' ? 'selected' : ''}>Auto model</option>
              <option value="Generative" ${termState.selectedModel === 'Generative' ? 'selected' : ''}>On-device (Gemma)</option>
              <option value="gemini-2.5-flash" ${termState.selectedModel === 'gemini-2.5-flash' ? 'selected' : ''}>Gemini 2.5 Flash</option>
              <option value="claude-sonnet" ${termState.selectedModel === 'claude-sonnet' ? 'selected' : ''}>Claude Sonnet</option>
              <option value="Antigravity" ${termState.selectedModel === 'Antigravity' ? 'selected' : ''}>Antigravity agent</option>
              ${extraModelOptions}
            </select>
            <button class="btn btn-subtle" id="btn-chat-clear" title="Clear Transcript">${icon('trash', 14)} Clear</button>
          </div>
        </div>
      </section>

      <div class="chat-prompt-chips" id="chat-quick-chips">
        ${QUICK_PROMPTS.map((q) => `<button class="preset-chip" data-quick-prompt="${escapeHtml(q.prompt)}">${icon('sparkles', 11)} ${escapeHtml(q.label)}</button>`).join('')}
      </div>

      <section class="chat-stream-card" id="chat-stream-card">
        ${termState.messages.length === 0 ? `
          <div style="margin:auto;text-align:center;color:var(--text-secondary);padding:32px 16px;">
            <img src="${escapeHtml(getShellSpriteUrl(termState.targetShellId))}" alt="" style="width:84px;height:84px;object-fit:contain;margin-bottom:10px;" data-fallback-remove="true" />
            <strong style="display:block;font-size:15px;color:var(--text-primary);margin-bottom:4px;">Say hi to ${escapeHtml(activeShellObj.name)}</strong>
            <span style="font-size:12.5px;">Try a starter above, or just type — you can also use your voice, attach images, or let them see your screen.</span>
          </div>
        ` : termState.messages.map((m) => `
          <div class="chat-msg-row ${m.role === 'user' ? 'from-user' : 'from-ai'}" data-msg-id="${escapeHtml(m.id)}">
            ${m.role === 'ai' ? `<img class="chat-msg-avatar" src="${escapeHtml(getShellSpriteUrl(m.shellId || termState.targetShellId))}" data-fallback-src="${escapeHtml(getShellFallbackSvgDataUri(m.author))}" alt="${escapeHtml(m.author)}" />` : ''}
            <div style="flex:1;min-width:0;padding-right:18px;">
              <div style="font-size:11px;font-weight:700;color:var(--text-secondary);margin-bottom:3px;">${escapeHtml(m.author)}</div>
              <div class="chat-msg-text" style="font-size:13px;line-height:1.48;white-space:pre-wrap;word-break:break-word;">${escapeHtml(m.text)}</div>
            </div>
            <button class="chat-msg-dismiss" data-dismiss-msg="${escapeHtml(m.id)}" title="Dismiss message">&times;</button>
          </div>
        `).join('')}
      </section>

      <section class="chat-input-card">
        <div class="autocomplete-popup" id="chat-autocomplete" style="display:none;"></div>

        <div class="plus-flyout-menu" id="chat-plus-flyout" style="display:none;">
          <button class="ctx-menu-item" data-term-plus="snapshot"><span>${icon('camera', 14)} One-Shot Desktop Snapshot</span></button>
          <button class="ctx-menu-item" data-term-plus="file"><span>${icon('paperclip', 14)} Attach Image or File</span></button>
          <button class="ctx-menu-item" data-term-plus="clip"><span>${icon('video', 14)} <span id="clip-action-label">Record 8s WebM Clip</span></span></button>
          <button class="ctx-menu-item" data-term-plus="share"><span>${icon('monitor', 14)} Toggle Live Screen Share</span></button>
        </div>

        <div class="attachment-chip-strip" id="chat-attach-strip" style="display:${termState.attachments.length > 0 ? 'flex' : 'none'};">
          ${termState.attachments.map((att, idx) => `
            <span class="attachment-chip">${escapeHtml(att)} <button class="tray-icon-btn" data-rm-term-att="${idx}" style="padding:0 4px;">&times;</button></span>
          `).join('')}
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <button class="btn" id="btn-chat-plus" title="Multimodal Attachments &amp; Vision">${icon('plus', 15)}</button>
          <input
            id="chat-terminal-input"
            class="glass-input"
            style="flex:1;"
            placeholder="Message @${escapeHtml(termState.targetShellId)} or type / for commands..."
          />
          <button class="btn" id="btn-chat-mic" title="Voice Dictation">
            ${icon('mic', 18)}
          </button>
          <button class="btn btn-primary btn-chat-action ${termState.activeStream ? 'state-stop' : ''}" id="btn-chat-send">
            ${termState.activeStream ? `${icon('stop', 14)} Stop` : `${icon('send', 14)} Send`}
          </button>
        </div>
      </section>
    </div>
  `;

  const streamCard = container.querySelector('#chat-stream-card');
  if (streamCard) {
    streamCard.scrollTop = streamCard.scrollHeight;
  }

  const micBtn = container.querySelector('#btn-chat-mic');
  const syncCaptureIcons = () => {
    syncMediaIcon(micBtn, 'listening', sensory.micCapturing);
    syncMediaIcon(container.querySelector('[data-term-plus="share"]'), 'sharing', sensory.liveShareActive);
    syncMediaIcon(container.querySelector('[data-term-plus="clip"]'), 'recording', sensory.clipCapturing);
    // The flyout closes on selection. Keep recording visible on its opener.
    syncMediaIcon(container.querySelector('#btn-chat-plus'), 'recording', sensory.clipCapturing);
    const label = container.querySelector('#clip-action-label');
    if (label) label.textContent = sensory.clipCapturing ? 'Cancel recording' : 'Record 8s WebM Clip';
  };
  const sensory = getTerminalSensory(
    syncCaptureIcons,
    async ({ transcript, reply }) => {
      if (transcript) {
        termState.messages.push({
          id: `usr_voice_${Date.now()}`,
          role: 'user',
          author: 'You (Voice)',
          shellId: termState.targetShellId,
          text: transcript,
        });
      }
      if (reply) {
        termState.messages.push({
          id: `ai_voice_${Date.now() + 1}`,
          role: 'ai',
          author: activeShellObj.name || termState.targetShellId,
          shellId: termState.targetShellId,
          text: reply,
        });
      }
      await renderChatTerminalView(container, cleanupRef);
    }
  );

  syncCaptureIcons();
  if (cleanupRef) {
    cleanupRef.current = () => {
      sensory.cancelCaptures();
      stopActiveStream();
    };
  }

  container.querySelector('#chat-target-shell').addEventListener('change', async (e) => {
    sensory.cancelCaptures();
    termState.targetShellId = e.target.value;
    await renderChatTerminalView(container, cleanupRef);
  });

  container.querySelector('#chat-model-picker').addEventListener('change', (e) => {
    termState.selectedModel = e.target.value;
  });

  container.querySelector('#btn-chat-clear').addEventListener('click', async () => {
    stopActiveStream();
    termState.messages = [];
    try {
      await callRpc('chat.clear_history', {});
    } catch (_) {}
    showToast('Cleared conversation transcript');
    await renderChatTerminalView(container, cleanupRef);
  });

  container.querySelectorAll('[data-dismiss-msg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const msgId = btn.getAttribute('data-dismiss-msg');
      termState.messages = termState.messages.filter((m) => String(m.id) !== String(msgId));
      try {
        await callRpc('chat.clear_history', { message_id: msgId });
      } catch (_) {}
      await renderChatTerminalView(container, cleanupRef);
    });
  });

  const inputEl = container.querySelector('#chat-terminal-input');
  const acEl = container.querySelector('#chat-autocomplete');
  const plusMenu = container.querySelector('#chat-plus-flyout');

  container.querySelector('#btn-chat-plus').addEventListener('click', () => {
    plusMenu.style.display = plusMenu.style.display === 'none' ? 'flex' : 'none';
  });

  container.querySelectorAll('[data-term-plus]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      plusMenu.style.display = 'none';
      const kind = btn.getAttribute('data-term-plus');
      if (kind === 'clip' && sensory.clipCapturing) {
        sensory.cancelScreenClip();
        return;
      }
      const cid = await resolveActiveCompanionId(termState.targetShellId, null);
      if (btn.isConnected === false) return;
      if (!cid && !(kind === 'share' && sensory.liveShareActive)) {
        showToast('Choose an available companion before sharing.');
        return;
      }
      if (kind === 'snapshot') {
        const snapOut = await sensory.captureScreenAndSend(cid);
        if (snapOut?.cancelled || btn.isConnected === false) return;
        if (snapOut?.ok) {
          termState.attachments.push('Desktop Snapshot');
          termState.messages.push({
            id: `sys_${Date.now()}`,
            role: 'ai',
            author: activeShellObj.name || termState.targetShellId,
            shellId: termState.targetShellId,
            text: snapOut.reply || 'Captured desktop vision frame.',
          });
        } else {
          termState.messages.push({
            id: `sys_${Date.now()}`,
            role: 'ai',
            author: 'System Vision',
            shellId: termState.targetShellId,
            text: `Vision capture failed: ${snapOut?.reason || 'Desktop capture permission or display source unavailable.'}`,
          });
        }
      } else if (kind === 'file') {
        const fileRes = await sensory.openFileAttachmentPicker(cid);
        if (fileRes?.cancelled || btn.isConnected === false) return;
        if (fileRes?.attached || fileRes?.ok) {
          termState.attachments.push('Attached File');
        }
      } else if (kind === 'clip') {
        const clipRes = await sensory.recordScreenClip(cid, 8000);
        if (clipRes?.cancelled || btn.isConnected === false) return;
        if (clipRes?.ok !== false) {
          termState.attachments.push('8s WebM Clip');
        }
      } else if (kind === 'share') {
        const r = await sensory.toggleLiveScreenShare(cid);
        if (r.cancelled || btn.isConnected === false) return;
        showToast(r.active ? 'Live Screen Share active' : 'Live Screen Share stopped');
      }
      await renderChatTerminalView(container, cleanupRef);
    });
  });

  container.querySelectorAll('[data-rm-term-att]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      termState.attachments.splice(Number(btn.getAttribute('data-rm-term-att')), 1);
      await renderChatTerminalView(container, cleanupRef);
    });
  });

  micBtn.addEventListener('click', async () => {
    const cid = sensory.micListening ? undefined : await resolveActiveCompanionId(termState.targetShellId, null);
    if (micBtn.isConnected === false) return;
    if (cid === null) {
      showToast('Choose an available companion before recording.');
      return;
    }
    await sensory.toggleSpeechRecognition(cid);
    syncCaptureIcons();
  });

  inputEl.addEventListener('input', () => {
    const { items } = filterAutocompleteSuggestions(inputEl.value, shells);
    if (items.length === 0) {
      acEl.style.display = 'none';
      return;
    }
    acEl.style.display = 'flex';
    acEl.innerHTML = items
      .map(
        (it) => `
        <button class="autocomplete-item" data-ac-pick="${escapeHtml(it.token)}">
          <strong>${escapeHtml(it.label)}</strong>
          <span style="font-size:11px;color:var(--text-secondary);">${escapeHtml(it.sublabel)}</span>
        </button>
      `
      )
      .join('');
    acEl.querySelectorAll('[data-ac-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        inputEl.value = applyAutocompleteToken(inputEl.value, b.getAttribute('data-ac-pick'));
        acEl.style.display = 'none';
        if (typeof inputEl.focus === 'function') inputEl.focus();
      });
    });
  });

  const submitPrompt = async (rawText) => {
    if (termState.activeStream) {
      stopActiveStream();
      showToast('Stopped active response stream');
      await renderChatTerminalView(container, cleanupRef);
      return;
    }

    let text = String(rawText ?? inputEl.value ?? '').trim();
    if (!text) return;
    inputEl.value = '';
    acEl.style.display = 'none';

    // Parse optional leading @shell_id mention routing
    let routedShellId = termState.targetShellId;
    const mentionMatch = /^@([a-zA-Z0-9_-]+)\s*(.*)$/.exec(text);
    if (mentionMatch) {
      const candidate = mentionMatch[1].toLowerCase();
      if (shells.some((s) => s.id.toLowerCase() === candidate)) {
        routedShellId = candidate;
        setChatTerminalTargetShell(candidate);
        if (mentionMatch[2].trim()) {
          text = mentionMatch[2].trim();
        }
      }
    }

    const vision = text === '/vision' || text.startsWith('/vision ');
    const compId = await resolveActiveCompanionId(routedShellId, vision ? null : 1);

    if (text === '/clear') {
      termState.messages = [];
      try { await callRpc('chat.clear_history', {}); } catch (_) {}
      await renderChatTerminalView(container, cleanupRef);
      return;
    }
    if (vision) {
      if (inputEl.isConnected === false) return;
      if (!compId) {
        showToast('Choose an available companion before sharing.');
        return;
      }
      const visionPrompt = text === '/vision' ? undefined : text.slice(8).trim();
      termState.messages.push({
        id: `usr_${Date.now()}`,
        role: 'user',
        author: 'You',
        shellId: routedShellId,
        text,
      });
      const snapOut = await sensory.captureScreenAndSend(compId, visionPrompt || undefined);
      if (snapOut?.cancelled || inputEl.isConnected === false) return;
      if (snapOut?.ok) {
        termState.messages.push({
          id: `sys_${Date.now() + 1}`,
          role: 'ai',
          author: snapOut.characterName || activeShellObj.name || routedShellId,
          shellId: routedShellId,
          text: snapOut.reply || 'Captured desktop vision frame.',
        });
      } else {
        termState.messages.push({
          id: `sys_${Date.now() + 1}`,
          role: 'ai',
          author: 'System Vision',
          shellId: routedShellId,
          text: `Vision capture failed: ${snapOut?.reason || 'Desktop capture permission or display source unavailable.'}`,
        });
      }
      await renderChatTerminalView(container, cleanupRef);
      return;
    }
    if (text === '/cheer') {
      await callRpc('ui.companion_control', {
        companion_id: compId,
        command: 'set_action',
        action: 'Cheer',
        duration_secs: 4.5,
      });
      termState.messages.push({
        id: `sys_${Date.now()}`,
        role: 'ai',
        author: routedShellId,
        shellId: routedShellId,
        text: '*cheers enthusiastically from your desktop stage!*',
      });
      await renderChatTerminalView(container, cleanupRef);
      return;
    }
    if (text === '/snooze') {
      await callRpc('ui.companion_control', {
        companion_id: compId,
        command: 'snooze',
        snoozed: true,
        sleeping: true,
      });
      termState.messages.push({
        id: `sys_${Date.now()}`,
        role: 'ai',
        author: routedShellId,
        shellId: routedShellId,
        text: 'Zzz... resting quietly until you need me.',
      });
      await renderChatTerminalView(container, cleanupRef);
      return;
    }
    if (text === '/zen') {
      await callRpc('settings.update_cascade', {
        tier: 'other_shell',
        companion_id: routedShellId,
        speech_cadence: 'Zen',
      });
      termState.messages.push({
        id: `sys_${Date.now()}`,
        role: 'ai',
        author: routedShellId,
        shellId: routedShellId,
        text: 'Switched to calm Zen cadence.',
      });
      await renderChatTerminalView(container, cleanupRef);
      return;
    }

    termState.attachments = [];
    termState.messages.push({
      id: `usr_${Date.now()}`,
      role: 'user',
      author: 'You',
      shellId: routedShellId,
      text,
    });

    const aiMsgId = `ai_${Date.now() + 1}`;
    const res = await callRpc('ai.chat', {
      companion_id: compId,
      shell_id: routedShellId,
      message: text,
      model_override: termState.selectedModel !== 'Default' ? termState.selectedModel : undefined,
    });
    const fullReply = String(res?.reply || 'Ready beside you.');
    const words = fullReply.split(/\s+/).filter(Boolean);
    const aiRecord = {
      id: aiMsgId,
      role: 'ai',
      author: res?.character_name || routedShellId,
      shellId: routedShellId,
      text: words.length > 1 ? words[0] : fullReply,
    };
    termState.messages.push(aiRecord);

    if (words.length > 1) {
      let wordIndex = 1;
      termState.activeStream = {
        id: aiMsgId,
        timer: setInterval(() => {
          wordIndex += 1;
          aiRecord.text = words.slice(0, wordIndex).join(' ');
          const rowEl = container.querySelector(`[data-msg-id="${aiMsgId}"] .chat-msg-text`);
          if (rowEl) {
            rowEl.textContent = aiRecord.text;
          }
          if (wordIndex >= words.length) {
            stopActiveStream();
            const sendBtnNow = container.querySelector('#btn-chat-send');
            if (sendBtnNow) {
              sendBtnNow.classList.remove('state-stop');
              sendBtnNow.innerHTML = `${icon('send', 14)} Send`;
            }
          }
        }, 35),
      };
      if (termState.activeStream.timer && typeof termState.activeStream.timer.unref === 'function') {
        termState.activeStream.timer.unref();
      }
    }

    await renderChatTerminalView(container, cleanupRef);
  };

  container.querySelector('#btn-chat-send').addEventListener('click', () => submitPrompt());
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitPrompt();
  });

  container.querySelectorAll('[data-quick-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => submitPrompt(chip.getAttribute('data-quick-prompt')));
  });
}
