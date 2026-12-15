/**
 * View 7 & Desktop Overlay Runtime Orchestrator (`overlay_runtime.js`)
 *
 * Orchestrates both the frameless desktop `overlay.html` window AND the inline interactive
 * stage inside Hub View 7, delegating chrome layers (L1a..L6) to focused submodules in `./overlay/`:
 * - `./overlay/speech_sanitizer.js` (`sanitizeSpeechBubbleText` + tag strippers)
 * - `./overlay/speech_and_badges.js` (L1a unread wave bubble, L1b snooze `Zzz`, L2 speech modal & beak, L3 hover pill)
 * - `./overlay/tray_chrome.js` (L4/L6 two-tone 3-button spine & outward-expanding Vision/Settings wings + `TREAT_CYCLE`)
 * - `./overlay/talk_composer.js` (L5 decoupled `308px` whisper talk composer & `@`/`/` autocomplete)
 *
 * Zero strokes everywhere; matte-velvet liquid glass `blur(48px) saturate(165%)`; zero raw emojis.
 */

import { SurfaceNavigator, SURFACE_COMMANDS } from './overlay/surface_routes.js';
import { icon, syncMediaIcon } from './icons.js';
import {
  callRpc,
  ensureShellAssets,
  getPopcornGifUrl,
  getShellBundle,
  getShellFallbackSvgDataUri,
  isShellAssetPending,
  showToast,
} from './rpc_client.js';
import {
  applyLiquidTheme,
  cycleLiquidTheme,
  getCharacterSignatureAction,
  getStoredLiquidTheme,
  isElasticGear5Shell,
  normalizeLiquidThemeId,
} from './shimeji_catalog.js';
import { updateActorVisuals } from './overlay/actor_visuals.js';
import { releaseStripImage } from './sprite_strip_stepper.js';
import {
  MultimodalSensoryController,
  TrueAiOodaController,
} from './multimodal_ooda.js';
import {
  OverlayContextMenuController,
  clampSizeScale,
  computeCompanionPixelSize,
  computeSpeechReadingTtlMs,
  createSafeViewport,
  cycleSizePreset,
  formatSizePresetLabel,
  resolveShellChromeLayout,
  triggerGear5Transform,
} from './shell_ui_wings.js';
import { sanitizeSpeechBubbleText } from './overlay/speech_sanitizer.js';
import {
  applyBadgesSpeechHoverLayout,
  createHoverGlancePillDom,
  createNotificationBubbleDom,
  createSnoozeZzzPillDom,
  createSpeechModalDom,
  paintSpeechBubbleDom,
  paintThinkingBubbleDom,
  syncHoverAndBadgeState,
} from './overlay/speech_and_badges.js';
import {
  TREAT_CYCLE,
  buildFloatingTrayDom,
  syncTrayChromeFrame,
} from './overlay/tray_chrome.js';
import {
  buildTalkComposerDom,
  renderTranscriptLog,
  syncTalkComposerFrame,
} from './overlay/talk_composer.js';

export { sanitizeSpeechBubbleText, TREAT_CYCLE };

const INTERACTIVE_SELECTOR =
  '.companion-actor, .shell-floating-tray, .shell-chat-dialog, .companion-notif-bubble, .companion-speech-cloud, .companion-snooze-pill, .companion-dossier-hover-card.is-combined-notif, .overlay-context-menu';

export class OverlayStageController {
  constructor(stageElement, options = {}) {
    this.stage = stageElement;
    // Older hosts ignore view. Keep the full contract selectable for comparison.
    this.stageView = options.fullSnapshots ? {} : { view: 'stage_v1' };
    this.isDesktopOverlayWindow = Boolean(options.isDesktopOverlayWindow);
    this.overlayActive = this.isDesktopOverlayWindow;
    if (this.isDesktopOverlayWindow && window.ghostHost?.getDesktopSurfaces) {
      this.navigator = new SurfaceNavigator(() => window.ghostHost.getDesktopSurfaces(), callRpc, () => this.getViewportSize());
    }
    this.running = false;
    this.runGeneration = 0;
    this.ownerGeneration = 0;
    this.awaitingSnapshot = false;
    this.rafTimer = null;
    this.actorNodes = new Map();
    this.itemNodes = new Map();
    this.shellMeta = new Map();
    this.popcornActiveUntil = new Map();
    this.pinnedCompanions = new Set();
    this.snoozedCompanions = new Set();
    this.snoozePendingUntil = new Map();
    this.snoozeZzzUntilLocal = new Map();
    this.zenModeCompanions = new Set();
    this.disabledShellLighting = new Set();
    this.shellLightingOverrides = new Map();
    this.localScaleOverrides = new Map();
    this.scaleRpcSeq = 0;
    this.lastSyncedThemeId = null;
    this.globalSizeScale = 0.50;
    this.hoverModalEnabled = true;
    this.doNotDisturb = false;
    this.userReplyCompanions = new Set();
    this.chatLog = new Map();
    this.talkCompactMode = new Set();
    this.talkModelByCompanion = new Map();
    this.pendingAttachments = new Map();
    this.draftDebounceTimers = new Map();
    this.thinkingCompanions = new Set();
    this.streamSessions = new Map();
    this.speechExpiryTimers = new Map();
    this.speechLastTextMap = new Map();
    this.dismissedSpeechMap = new Map();
    this.speechHoverPaused = new Set();
    this.pointerSession = null;
    this.hoveredActors = new Set();
    this.hoveredNotifBubbles = new Set();
    this.hoveredHoverPills = new Set();
    this.lastSentHoverState = new Map();
    this.hoverDwellTimers = new Map();
    this.hoverDwellReady = new Set();
    this.lastUnreadCountByCompanion = new Map();
    this.treatCycleByCompanion = new Map();
    this.lastPointerClientX = null;
    this.lastPointerClientY = null;
    this.showBbox = false;
    this.lightingEnabled = true;
    this.targetFps = 60;
    this.physicsHz = 60;
    this.physicsAccumSec = 0;
    this.hasTickedOnce = false;
    this.lastLoopPerfMs = 0;
    this.elapsedLocalSec = 0;
    this.engineWidth = 1920;
    this.engineHeight = 1040;
    this.unsubscribeOverlayState = null;
    this.unsubscribeBounds = null;
    this.dragCloseTarget = null;

    this.sensory = new MultimodalSensoryController({
      onUpdate: () => this.syncSensoryButtons(),
      onTranscriptReply: ({ companionId, transcript, reply }) => {
        const cid = Number(companionId) || 1;
        if (this.snoozedCompanions.has(cid)) return;
        this.dismissedSpeechMap.delete(cid);
        const log = this.chatLog.get(cid) || [];
        if (transcript) log.push({ role: 'you (voice)', text: transcript });
        if (reply) log.push({ role: 'companion', text: reply });
        if (log.length > 10) log.splice(0, log.length - 10);
        this.chatLog.set(cid, log);
        const node = this.actorNodes.get(cid);
        if (node) {
          const box = node.chatDialog?.querySelector('.chat-transcript-box');
          if (box) {
            this.renderTranscript(box, log);
          }
          if (reply) {
            this.paintSpeechBubble(node, cid, reply);
            if (reply.split(/\s+/).length > 1) {
              this.startSpeechStream(cid, reply);
            }
          }
        }
      },
    });
    this.ooda = new TrueAiOodaController({
      isCompanionSnoozed: (cid) => this.doNotDisturb || this.snoozedCompanions.has(Number(cid)),
      onStateChange: (st) => {
        if (typeof options.onOodaState === 'function') {
          options.onOodaState(st);
        }
      },
    });
    this.contextMenu = new OverlayContextMenuController(
      this.stage,
      (comp, cmd) => this.handleContextCommand(comp, cmd)
    );

    this._onWindowPointerTrack = (e) => {
      if (e && Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
        this.lastPointerClientX = e.clientX;
        this.lastPointerClientY = e.clientY;
      }
    };

    this._onWindowBlur = () => {
      this.clearAllHoverStates();
      this.contextMenu.close();
      this.cancelActivePointerSession();
      this.restoreClickThroughIfOutside(null, null);
    };

    this._onGlobalPointerEnd = (e) => {
      const cx = e?.clientX ?? this.lastPointerClientX;
      const cy = e?.clientY ?? this.lastPointerClientY;
      if (e?.type === 'pointercancel' || cx == null || cy == null || !this.isPointOverInteractiveDom(cx, cy)) {
        this.clearAllHoverStates();
      }
      if (this.pointerSession) {
        this.cancelActivePointerSession();
      }
      this.restoreClickThroughIfOutside(cx, cy);
    };
  }

  syncCompanionHoverRpc(compId) {
    const hovered = this.hoveredActors.has(compId) || this.hoveredHoverPills.has(compId);
    if (this.lastSentHoverState.get(compId) === hovered) return;
    this.lastSentHoverState.set(compId, hovered);
    callRpc('ui.companion_control', {
      companion_id: compId,
      command: 'set_hovered',
      hovered,
    }).catch(() => {});
  }

  clearHoverStateForCompanion(compId) {
    const t = this.hoverDwellTimers.get(compId);
    if (t) {
      clearTimeout(t);
      this.hoverDwellTimers.delete(compId);
    }
    const hadNotifHover = this.hoveredNotifBubbles.has(compId);
    this.hoveredActors.delete(compId);
    this.hoveredNotifBubbles.delete(compId);
    this.hoveredHoverPills.delete(compId);
    this.hoverDwellReady.delete(compId);
    this.syncCompanionHoverRpc(compId);
    if (hadNotifHover) {
      callRpc('ui.companion_control', {
        companion_id: compId,
        command: 'hover_notif',
        hovered: false,
      }).catch(() => {});
    }
  }

  clearAllHoverStates() {
    for (const t of this.hoverDwellTimers.values()) {
      clearTimeout(t);
    }
    this.hoverDwellTimers.clear();
    const prevNotifHovered = Array.from(this.hoveredNotifBubbles);
    const prevShellHovered = Array.from(this.lastSentHoverState.entries())
      .filter(([, v]) => Boolean(v))
      .map(([cid]) => cid);
    this.hoveredActors.clear();
    this.hoveredNotifBubbles.clear();
    this.hoveredHoverPills.clear();
    this.hoverDwellReady.clear();
    for (const cid of prevShellHovered) {
      this.syncCompanionHoverRpc(cid);
    }
    for (const cid of prevNotifHovered) {
      callRpc('ui.companion_control', {
        companion_id: cid,
        command: 'hover_notif',
        hovered: false,
      }).catch(() => {});
    }
  }

  getViewportSize() {
    if (this.isDesktopOverlayWindow) {
      return {
        width: (typeof window !== 'undefined' && Number(window.innerWidth)) || this.engineWidth || 1920,
        height: (typeof window !== 'undefined' && Number(window.innerHeight)) || this.engineHeight || 1040,
      };
    }
    const r = this.stage?.getBoundingClientRect ? this.stage.getBoundingClientRect() : null;
    return {
      width: Math.max(320, Number(r?.width) || 900),
      height: Math.max(240, Number(r?.height) || 420),
    };
  }

  ensureDragCloseTarget() {
    if (this.dragCloseTarget || !this.stage || typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return this.dragCloseTarget;
    }
    const el = document.createElement('div');
    el.id = 'dragCloseTarget';
    el.className = 'drag-close-target';
    el.setAttribute('aria-label', 'Drop companion here to dismiss');
    el.innerHTML = `${icon('trash', 18)}`;
    this.stage.appendChild(el);
    this.dragCloseTarget = el;
    return el;
  }

  isPointOverDismissZone(clientX, clientY) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
    const vp = this.getViewportSize();
    const targetX = vp.width * 0.5;
    const targetY = vp.height - 44;
    return Math.abs(clientX - targetX) <= 108 && Math.abs(clientY - targetY) <= 52;
  }

  updateDragCloseVisual(visible, armed = false) {
    const el = this.ensureDragCloseTarget();
    if (!el) return;
    el.classList.toggle('visible', Boolean(visible));
    el.classList.toggle('is-visible', Boolean(visible));
    el.classList.toggle('armed', Boolean(visible && armed));
    el.classList.toggle('is-armed', Boolean(visible && armed));
  }

  isPointOverInteractiveDom(clientX, clientY) {
    if (typeof document === 'undefined' || typeof document.elementFromPoint !== 'function' || clientX == null || clientY == null) {
      return false;
    }
    const el = document.elementFromPoint(clientX, clientY);
    if (!el || !el.closest) return false;
    return Boolean(el.closest(INTERACTIVE_SELECTOR));
  }

  updateClickThroughState(isOverInteractive) {
    if (!this.isDesktopOverlayWindow || !window.ghostHost?.setOverlayClickThrough) {
      return;
    }
    window.ghostHost.setOverlayClickThrough(!isOverInteractive);
  }

  restoreClickThroughIfOutside(clientX, clientY) {
    if (!this.isDesktopOverlayWindow || !window.ghostHost?.setOverlayClickThrough) {
      return;
    }
    if (this.pointerSession || this.contextMenu.isOpen()) {
      return;
    }
    if (clientX != null && clientY != null) {
      if (this.isPointOverInteractiveDom(clientX, clientY)) {
        window.ghostHost.setOverlayClickThrough(false);
      } else {
        this.clearAllHoverStates();
        window.ghostHost.setOverlayClickThrough(true);
      }
      return;
    }
    if (this.hoveredActors.size === 0 && this.hoveredNotifBubbles.size === 0 && this.hoveredHoverPills.size === 0) {
      window.ghostHost.setOverlayClickThrough(true);
    }
  }

  cancelActivePointerSession() {
    if (!this.pointerSession) return;
    const { id } = this.pointerSession;
    this.pointerSession = null;
    this.updateDragCloseVisual(false, false);
    const node = this.actorNodes.get(id);
    if (node) node.root.classList.remove('dragging', 'is-dragging');
    callRpc('ui.pointer_up', { companion_id: id, vx: 0, vy: 0 }).catch(() => {});
  }

  scheduleSpeechReadingExpiry(compId, text, isPairedOrPinned = false) {
    const prev = this.speechExpiryTimers.get(compId);
    if (prev) {
      clearTimeout(prev);
      this.speechExpiryTimers.delete(compId);
    }
    if (isPairedOrPinned) return;
    const ttlMs = computeSpeechReadingTtlMs(text);
    const timer = setTimeout(() => {
      this.speechExpiryTimers.delete(compId);
      const node = this.actorNodes.get(compId);
      if (!node) return;
      if (
        this.speechHoverPaused.has(compId) ||
        this.streamSessions.has(compId) ||
        node.comp?.chat_open ||
        node.comp?.button_tray_open
      ) {
        this.scheduleSpeechReadingExpiry(compId, text, false);
        return;
      }
      const curText = node.speechTextSpan?.textContent || '';
      if (curText) {
        this.dismissedSpeechMap.set(compId, curText);
      }
      node.speech.classList.remove('is-visible');
      node.speech.style.display = 'none';
      callRpc('ui.companion_control', {
        companion_id: compId,
        command: 'close_message',
      }).catch(() => {});
    }, ttlMs);
    if (timer && typeof timer.unref === 'function') {
      timer.unref();
    }
    this.speechExpiryTimers.set(compId, timer);
  }

  startSpeechStream(compId, fullText) {
    this.stopSpeechStream(compId, false);
    this.thinkingCompanions.delete(compId);
    const clean = sanitizeSpeechBubbleText(fullText);
    if (!clean) {
      const node = this.actorNodes.get(compId);
      if (node) {
        node.speech.classList.remove('is-visible', 'is-thinking');
        node.speech.style.display = 'none';
      }
      return;
    }
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
      const node = this.actorNodes.get(compId);
      if (node) {
        this.paintSpeechBubble(node, compId, clean);
      }
      return;
    }
    const session = {
      words,
      index: 1,
      partial: words[0],
      fullText: clean,
      timer: null,
    };
    session.timer = setInterval(() => {
      if (this.speechHoverPaused.has(compId)) return;
      session.index += 1;
      session.partial = session.words.slice(0, session.index).join(' ');
      const node = this.actorNodes.get(compId);
      if (node) {
        this.paintSpeechBubble(node, compId, session.partial);
        const stopBtn = node.chatDialog.querySelector('.chat-send-btn');
        if (stopBtn && session.index >= session.words.length) {
          stopBtn.classList.remove('state-stop', 'is-busy');
          stopBtn.innerHTML = icon('arrowUp', 15);
        }
      }
      if (session.index >= session.words.length) {
        this.stopSpeechStream(compId, true);
        const latestNode = this.actorNodes.get(compId);
        this.scheduleSpeechReadingExpiry(compId, clean, Boolean(latestNode?.comp?.chat_open));
      }
    }, 35);
    if (session.timer && typeof session.timer.unref === 'function') {
      session.timer.unref();
    }
    this.streamSessions.set(compId, session);
  }

  stopSpeechStream(compId, keepFinal = false) {
    const existing = this.streamSessions.get(compId);
    if (existing) {
      clearInterval(existing.timer);
      this.streamSessions.delete(compId);
      const node = this.actorNodes.get(compId);
      if (node) {
        const sendBtn = node.chatDialog.querySelector('.chat-send-btn');
        if (sendBtn) {
          sendBtn.classList.remove('state-stop', 'is-busy');
          sendBtn.innerHTML = icon('arrowUp', 15);
        }
        if (!keepFinal) {
          this.paintSpeechBubble(node, compId, existing.partial);
        }
      }
    }
  }

  paintThinkingBubble(node, compId) {
    const isSnoozed = this.snoozedCompanions.has(compId) || Boolean(node.comp?.is_snoozed);
    paintThinkingBubbleDom(node, isSnoozed);
  }

  paintSpeechBubble(node, compId, text) {
    const isSnoozed = this.snoozedCompanions.has(compId) || Boolean(node.comp?.is_snoozed);
    const clean = paintSpeechBubbleDom(node, text, isSnoozed);
    if (clean && this.speechLastTextMap.get(compId) !== clean && !this.streamSessions.has(compId)) {
      this.speechLastTextMap.set(compId, clean);
      this.scheduleSpeechReadingExpiry(compId, clean, Boolean(node.comp?.chat_open));
    }
  }

  isShellLightingActive(shellId, compLightingEnabled) {
    if (shellId && this.shellLightingOverrides.has(shellId)) {
      return Boolean(this.shellLightingOverrides.get(shellId));
    }
    if (typeof compLightingEnabled === 'boolean') {
      return compLightingEnabled;
    }
    if (shellId && this.disabledShellLighting.has(shellId)) {
      return false;
    }
    return Boolean(this.lightingEnabled);
  }

  async cycleCompanionPresetScale(comp) {
    const liveNode = this.actorNodes.get(comp.id);
    const curScale =
      this.localScaleOverrides.get(comp.id)?.ratio ??
      liveNode?.comp?.size_scale ??
      comp.size_scale ??
      this.globalSizeScale ??
      0.50;
    const nextPreset = cycleSizePreset(curScale);
    const ratio = nextPreset.ratio;
    const token = (this.scaleRpcSeq += 1);
    this.localScaleOverrides.set(comp.id, { ratio, token });
    comp.size_scale = ratio;
    if (liveNode?.comp) {
      liveNode.comp.size_scale = ratio;
    }
    try {
      await callRpc('ui.companion_control', {
        companion_id: comp.id,
        command: 'set_size',
        scale: ratio,
        persist_per_shell: comp.id !== 1,
      });
      comp.size_scale = ratio;
      if (liveNode?.comp) {
        liveNode.comp.size_scale = ratio;
      }
    } catch (_) {
    } finally {
      if (this.localScaleOverrides.get(comp.id)?.token === token) {
        this.localScaleOverrides.delete(comp.id);
      }
    }
    showToast(nextPreset.toastLabel || `Size: ${formatSizePresetLabel(ratio)}`);
    return nextPreset;
  }

  async toggleHoverModalSetting() {
    this.hoverModalEnabled = !this.hoverModalEnabled;
    if (!this.hoverModalEnabled) {
      this.clearAllHoverStates();
    }
    try {
      await callRpc('settings.update_cascade', {
        tier: 'system',
        hover_modal_enabled: this.hoverModalEnabled,
      });
    } catch (_) {}
    showToast(`On-Hover Shell Modal: ${this.hoverModalEnabled ? 'ON' : 'OFF'}`);
    return this.hoverModalEnabled;
  }

  muteOverlayNotificationState() {
    this.userReplyCompanions.clear();
    this.lastUnreadCountByCompanion.clear();
    this.hoveredNotifBubbles.clear();
    for (const cid of Array.from(this.streamSessions.keys())) {
      this.stopSpeechStream(cid, false);
    }
    for (const [cid, exp] of this.speechExpiryTimers.entries()) {
      clearTimeout(exp);
      this.speechExpiryTimers.delete(cid);
    }
    for (const [cid, node] of this.actorNodes.entries()) {
      this.thinkingCompanions.delete(cid);
      node.speech?.classList.remove('is-visible', 'is-thinking');
      if (node.speech) node.speech.style.display = 'none';
      node.bubble?.classList.remove('is-visible', 'is-bumping');
      if (node.bubble) node.bubble.style.display = 'none';
      node.dossierHover?.classList.remove('is-combined-notif');
      const hoverNotifGroupEl = node.dossierHover?.querySelector('.hover-notif-group');
      if (hoverNotifGroupEl) {
        hoverNotifGroupEl.setAttribute('hidden', '');
        hoverNotifGroupEl.style.display = 'none';
      }
      const railNotifDot = node.tray?.querySelector('.rail-notif-green-dot');
      if (railNotifDot) railNotifDot.classList.remove('is-visible');
    }
  }

  async setDoNotDisturbSetting(enabled, announce = true) {
    this.doNotDisturb = Boolean(enabled);
    if (this.doNotDisturb) {
      this.muteOverlayNotificationState();
    }
    try {
      await callRpc('settings.update_cascade', {
        tier: 'system',
        do_not_disturb: this.doNotDisturb,
      });
    } catch (_) {}
    if (announce) {
      showToast(`Do Not Disturb: ${this.doNotDisturb ? 'ON (bubbles & messages muted)' : 'OFF'}`);
    }
    return this.doNotDisturb;
  }

  async toggleDoNotDisturbSetting() {
    return this.setDoNotDisturbSetting(!this.doNotDisturb, true);
  }

  async setCompanionSnooze(comp, sleeping) {
    if (sleeping) {
      this.snoozedCompanions.add(comp.id);
      this.snoozeZzzUntilLocal.set(comp.id, Date.now() + 4800);
      this.thinkingCompanions.delete(comp.id);
      this.stopSpeechStream(comp.id, false);
      const exp = this.speechExpiryTimers.get(comp.id);
      if (exp) {
        clearTimeout(exp);
        this.speechExpiryTimers.delete(comp.id);
      }
      const node = this.actorNodes.get(comp.id);
      if (node) {
        node.speech.classList.remove('is-visible', 'is-thinking');
        node.speech.style.display = 'none';
        node.bubble.classList.remove('is-visible');
        node.bubble.style.display = 'none';
        node.chatDialog.classList.remove('is-visible');
        node.chatDialog.style.display = 'none';
        node.tray.classList.remove('is-visible', 'is-expanded');
        node.tray.classList.add('collapsed', 'is-collapsed');
        node.tray.dataset.mode = 'rail';
        const mainArea = node.tray.querySelector('.dock-main-area');
        if (mainArea) mainArea.style.display = 'none';
        node.tray.style.display = 'none';
      }
      this.snoozePendingUntil.set(comp.id, Date.now() + 350);
      await callRpc('ui.companion_control', {
        companion_id: comp.id,
        command: 'snooze',
        snoozed: true,
        sleeping: true,
        enabled: true,
      });
      showToast(`${comp.shell_id} snoozing peacefully`);
    } else {
      this.snoozedCompanions.delete(comp.id);
      this.pinnedCompanions.delete(comp.id);
      this.snoozeZzzUntilLocal.delete(comp.id);
      this.snoozePendingUntil.set(comp.id, Date.now() + 350);
      await callRpc('ui.companion_control', {
        companion_id: comp.id,
        command: 'wake',
        snoozed: false,
        sleeping: false,
        enabled: false,
      });
      showToast(`${comp.shell_id} woke up!`);
    }
  }

  async handleContextCommand(comp, cmd) {
    if (!comp) return;
    if (this.navigator && SURFACE_COMMANDS.has(cmd)) {
      const message = await this.navigator.start(comp, cmd);
      if (message) showToast(message);
      return;
    }
    if (['Walk', 'Jump', 'ClimbWall', 'center', 'snooze', 'pin', 'Cheer'].includes(cmd)) this.navigator?.cancel(comp.id);
    if (cmd === 'gear_5_transform') {
      const r = await triggerGear5Transform(comp.id, comp.shell_id, callRpc);
      if (r?.transformed_to) {
        comp.shell_id = r.transformed_to;
      }
      const label = r?.transformed_to === 'ghostshell'
        ? 'GhostShell: Deployed Into Mech Chassis!'
        : r?.transformed_to === 'ghostshell_ghost'
        ? 'GhostShell: Unbound Spirit Ejected!'
        : `Gear 5 Morph -> ${r?.transformed_to || 'complete'}`;
      showToast(label);
    } else if (cmd === 'signature_emote') {
      const sig = getCharacterSignatureAction(comp.shell_id);
      if (sig.isGear5Morph) {
        const r = await triggerGear5Transform(comp.id, comp.shell_id, callRpc);
        if (r?.transformed_to) {
          comp.shell_id = r.transformed_to;
        }
        const label = r?.transformed_to === 'ghostshell'
          ? 'GhostShell: Deployed Into Mech Chassis!'
          : r?.transformed_to === 'ghostshell_ghost'
          ? 'GhostShell: Unbound Spirit Ejected!'
          : `Gear 5 Morph -> ${r?.transformed_to || 'complete'}`;
        showToast(label);
      } else {
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'set_action',
          action: sig.actionId,
          duration_secs: 4.5,
        });
      }
    } else if (cmd === 'meat_feast') {
      const isLuffy = isElasticGear5Shell(comp.shell_id);
      if (!isLuffy) {
        this.popcornActiveUntil.set(comp.id, Date.now() + 4500);
      }
      await callRpc('ui.companion_control', {
        companion_id: comp.id,
        command: 'set_action',
        action: isLuffy ? 'meat_feast' : 'eat_popcorn',
        duration_secs: 4.5,
      });
    } else if (cmd === 'Cheer' || cmd === 'Walk' || cmd === 'ClimbWall' || cmd === 'Jump') {
      await callRpc('ui.companion_control', {
        companion_id: comp.id,
        command: 'set_action',
        action: cmd,
        duration_secs: 5.0,
      });
    } else if (cmd === 'center') {
      await callRpc('ui.companion_control', { companion_id: comp.id, command: 'center' });
    } else if (cmd === 'drop_coin' || cmd === 'drop_meat' || cmd === 'drop_treat') {
      const itemType = cmd.replace('drop_', '');
      await this.dropForageItem(comp, itemType);
    } else if (cmd === 'snooze') {
      const sleeping = !this.snoozedCompanions.has(comp.id) && !comp.is_snoozed;
      await this.setCompanionSnooze(comp, sleeping);
    } else if (cmd === 'wake') {
      await this.setCompanionSnooze(comp, false);
    } else if (cmd === 'pin') {
      const nextPin = !this.pinnedCompanions.has(comp.id) && !comp.is_pinned;
      if (nextPin) this.pinnedCompanions.add(comp.id);
      else this.pinnedCompanions.delete(comp.id);
      comp.is_pinned = nextPin;
      await callRpc('ui.companion_control', { companion_id: comp.id, command: 'pin', pinned: nextPin });
    } else if (cmd === 'toggle_lighting') {
      const curOn = this.isShellLightingActive(comp.shell_id, comp.lighting_enabled);
      const nextEnabled = !curOn;
      this.shellLightingOverrides.set(comp.shell_id, nextEnabled);
      if (!nextEnabled) this.disabledShellLighting.add(comp.shell_id);
      else this.disabledShellLighting.delete(comp.shell_id);
      comp.lighting_enabled = nextEnabled;
      try {
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'toggle_lighting',
          enabled: nextEnabled,
        });
      } catch (_) {}
      showToast(`Living Light ${nextEnabled ? 'enabled' : 'muted'} for ${comp.shell_id}`);
    } else if (cmd === 'toggle_hover_modal') {
      await this.toggleHoverModalSetting();
    } else if (cmd === 'toggle_dnd') {
      await this.toggleDoNotDisturbSetting();
    } else if (cmd === 'cycle_size') {
      await this.cycleCompanionPresetScale(comp);
    } else if (cmd === 'cycle_theme') {
      const next = cycleLiquidTheme(getStoredLiquidTheme());
      this.lastSyncedThemeId = next.id;
      await callRpc('theme.set', { theme: next.id }).catch(() => {});
      showToast(`Liquid-Glass Theme: ${next.label}`);
    } else if (cmd === 'open_talk') {
      this.talkCompactMode.delete(comp.id);
      await callRpc('ui.companion_control', { companion_id: comp.id, command: 'open_reply', open: true });
      const node = this.actorNodes.get(comp.id);
      if (node) {
        node.chatDialog.style.display = 'flex';
        node.chatDialog.classList.add('is-visible');
        node.chatDialog.querySelector('.chat-talk-input')?.focus?.();
      }
    } else if (cmd === 'vision_scan') {
      await this.sensory.captureScreenAndSend(comp.id);
    } else if (cmd === 'open_settings_wing') {
      await callRpc('ui.companion_control', {
        companion_id: comp.id,
        command: 'set_expanded_mode',
        mode: 'settings',
      });
    } else if (cmd === 'open_hub') {
      if (window.ghostHost?.focusHub) {
        await window.ghostHost.focusHub('wardrobe');
      }
    } else if (cmd === 'dismiss') {
      await this.dismissCompanion(comp.id, comp.shell_id);
    }
    this.restoreClickThroughIfOutside(this.lastPointerClientX, this.lastPointerClientY);
  }

  async dropForageItem(comp, itemType = 'meat') {
    const x = Math.round((comp?.x || 480) + (Math.random() * 120 - 60));
    const y = Math.max(80, Math.round((comp?.y || 360) - 140));
    try {
      await callRpc('engine.spawn_item', { item_type: itemType, x, y });
    } catch (_) {
      await callRpc('swarm.drop_item', { item_type: itemType, x, y });
    }
    showToast(`Dropped ${itemType} onto desktop stage`);
  }

  async dismissCompanion(compId, shellLabel = 'companion') {
    try {
      await callRpc('engine.despawn_companion', { companion_id: compId });
    } catch (_) {
      try {
        await callRpc('ui.companion_control', { companion_id: compId, command: 'dismiss' });
      } catch (_2) {}
    }
    showToast(`Dismissed ${shellLabel}`);
  }

  async start() {
    if (this.running) return;
    this.running = true;
    const run = ++this.runGeneration;
    const current = () => this.running && this.runGeneration === run;
    this.resetStepClock();
    this.ensureDragCloseTarget();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pointermove', this._onWindowPointerTrack, { passive: true });
      window.addEventListener('pointerdown', this._onWindowPointerTrack, { passive: true });
      window.addEventListener('blur', this._onWindowBlur);
      window.addEventListener('pointerup', this._onGlobalPointerEnd);
      window.addEventListener('pointercancel', this._onGlobalPointerEnd);
    }

    if (window.ghostHost) {
      const subscribe = window.ghostHost.onOverlayState || window.ghostHost.onOverlayStatus;
      const read = window.ghostHost.getOverlayState || window.ghostHost.getHalInfo;
      let notified = false;
      const apply = state => {
        if (current()) this.setOverlayActive(Boolean(state?.overlayActive ?? state?.active ?? state?.visible));
      };
      if (typeof subscribe === 'function') {
        this.unsubscribeOverlayState = subscribe.call(window.ghostHost, state => {
          notified = true;
          apply(state);
        });
      }
      if (typeof read === 'function') {
        try {
          const initial = await read.call(window.ghostHost);
          if (!notified) apply(initial);
        } catch (_) {}
        if (!current()) return;
      }
    }

    if (window.ghostHost) {
      const subscribeBoundsFn = window.ghostHost.onWorkAreaChanged || window.ghostHost.onTaskbarFloor;
      if (typeof subscribeBoundsFn === 'function') {
        this.unsubscribeBounds = subscribeBoundsFn.call(window.ghostHost, (payload) => {
          const bounds = payload?.workArea || payload;
          if (bounds?.width) this.engineWidth = Number(bounds.width);
          if (bounds?.height) this.engineHeight = Number(bounds.height);
        });
      }
    }

    try {
      const [status, catalogRes] = await Promise.all([
        callRpc('engine.status', {}),
        callRpc('catalog.list_shells', {}),
      ]);
      if (!current()) return;
      this.engineWidth = Number(status?.width || 1920);
      this.engineHeight = Number(status?.height || 1040);
      for (const s of catalogRes?.shells || []) {
        this.shellMeta.set(s.id, s);
      }
    } catch (_) {}

    if (!current()) return;
    if (this.isDesktopOverlayWindow && window.ghostHost?.setOverlayClickThrough) {
      window.ghostHost.setOverlayClickThrough(true);
    }

    this.loop();
  }

  stop() {
    this.running = false;
    this.runGeneration++;
    this.ooda.setEnabled(false);
    this.contextMenu.destroy();
    this.clearAllHoverStates();
    for (const cid of Array.from(this.streamSessions.keys())) {
      this.stopSpeechStream(cid, false);
    }
    for (const t of this.speechExpiryTimers.values()) {
      clearTimeout(t);
    }
    this.speechExpiryTimers.clear();
    for (const dt of this.draftDebounceTimers.values()) {
      clearTimeout(dt);
    }
    this.draftDebounceTimers.clear();
    this.sensory.cancelCaptures();
    if (this.rafTimer) {
      clearTimeout(this.rafTimer);
      this.rafTimer = null;
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointermove', this._onWindowPointerTrack);
      window.removeEventListener('pointerdown', this._onWindowPointerTrack);
      window.removeEventListener('blur', this._onWindowBlur);
      window.removeEventListener('pointerup', this._onGlobalPointerEnd);
      window.removeEventListener('pointercancel', this._onGlobalPointerEnd);
    }
    if (typeof this.unsubscribeOverlayState === 'function') {
      this.unsubscribeOverlayState();
      this.unsubscribeOverlayState = null;
    }
    if (typeof this.unsubscribeBounds === 'function') {
      this.unsubscribeBounds();
      this.unsubscribeBounds = null;
    }
  }

  isObserverMode() {
    return !this.isDesktopOverlayWindow && this.overlayActive;
  }

  toWorldCoords(clientX, clientY) {
    if (this.isDesktopOverlayWindow) {
      return { worldX: clientX, worldY: clientY };
    }
    const stageRect = this.stage.getBoundingClientRect();
    const w = Math.max(1, stageRect.width || 900);
    const h = Math.max(1, stageRect.height || 400);
    const worldX = ((clientX - stageRect.left) / w) * this.engineWidth;
    const worldY = ((clientY - stageRect.top) / h) * this.engineHeight;
    return { worldX, worldY };
  }

  setOverlayActive(active) {
    if (this.overlayActive === active) return;
    this.overlayActive = active;
    this.ownerGeneration = (this.ownerGeneration || 0) + 1;
    this.resetStepClock();
    if (this.isDesktopOverlayWindow && !active) {
      this.ooda.setEnabled(false);
      this.sensory.cancelCaptures();
    }
  }

  resetStepClock() {
    this.physicsAccumSec = 0;
    this.lastLoopPerfMs = performance.now();
    this.hasTickedOnce = false;
  }

  async loop() {
    if (!this.running) return;
    const run = this.runGeneration;
    const owner = this.ownerGeneration;
    const active = this.overlayActive;
    const currentRun = () => this.running && run === this.runGeneration;
    const current = () => currentRun() && owner === this.ownerGeneration && active === this.overlayActive;
    const hidden = this.isDesktopOverlayWindow && !active;
    try {
      if (hidden) return;
      const now = performance.now();
      const dt = Math.max(0.004, Math.min(0.1, (now - this.lastLoopPerfMs) / 1000));
      this.lastLoopPerfMs = now;
      this.elapsedLocalSec += dt;

      const step = 1 / Math.max(15, Math.min(240, this.physicsHz || 60));
      const observe = this.isObserverMode() || this.awaitingSnapshot;
      this.physicsAccumSec = observe ? 0 : Math.min(this.physicsAccumSec + dt, step * 4);
      const count = observe ? 0 : Math.max(this.hasTickedOnce ? 0 : 1, Math.floor(this.physicsAccumSec / step));
      let frame;
      if (!count) {
        frame = await callRpc('engine.get_snapshots', this.stageView);
        if (!current()) return;
        if (this.awaitingSnapshot) {
          this.awaitingSnapshot = false;
          this.resetStepClock();
          showToast('Reconnected to the simulation. Some activity may have been missed.');
        }
      } else {
        const hooks = [];
        for (let i = 0; i < count; i++) {
          if (!current()) return;
          try {
            frame = await callRpc('engine.tick', { ...this.stageView, dt_seconds: step, stage_loop: true });
          } catch {
            // The host may have committed. Never replay the accumulated time.
            if (current()) {
              this.awaitingSnapshot = true;
              this.resetStepClock();
            }
            return;
          }
          if (!current()) return;
          if (!frame || frame.stage_gap) {
            this.resetStepClock();
            if (!frame) return;
            showToast('Simulation resynced. Some activity may have been missed.');
            break;
          }
          if (frame.hooks?.length) hooks.push(...frame.hooks);
          this.physicsAccumSec = Math.max(0, this.physicsAccumSec - step);
          this.hasTickedOnce = true;
        }
        if (hooks.length) frame = { ...frame, hooks };
      }
      if (current()) await this.renderFrame(frame);
    } catch {
      // An observer read or paint can fail independently of the simulation.
      if (current()) this.resetStepClock();
    } finally {
      if (currentRun()) {
        if (!current()) this.resetStepClock();
        const delay = hidden ? 250 : Math.max(8, Math.round(1000 / (this.targetFps || 60)));
        this.rafTimer = setTimeout(() => this.loop(), delay);
      }
    }
  }

  async renderFrame(frame) {
    if (!frame) return;
    if (typeof frame.bounding_boxes_enabled === 'boolean') {
      this.showBbox = frame.bounding_boxes_enabled;
    }
    if (typeof frame.lighting_enabled === 'boolean') {
      this.lightingEnabled = frame.lighting_enabled;
    }
    if (typeof frame.hover_modal_enabled === 'boolean') {
      this.hoverModalEnabled = frame.hover_modal_enabled;
    }
    if (typeof frame.do_not_disturb === 'boolean') {
      const prevDnd = this.doNotDisturb;
      this.doNotDisturb = frame.do_not_disturb;
      if (!prevDnd && this.doNotDisturb) {
        this.ooda?.cancelObservation();
        this.muteOverlayNotificationState();
      }
    }
    if (Number(frame.target_fps) > 0) {
      this.targetFps = Math.max(15, Math.min(144, Number(frame.target_fps)));
    }
    if (Number(frame.physics_hz) > 0) {
      this.physicsHz = Math.max(15, Math.min(240, Number(frame.physics_hz)));
    }
    if (Number(frame.primary_size_scale) > 0) {
      this.globalSizeScale = clampSizeScale(frame.primary_size_scale);
    }
    if (typeof frame.theme === 'string' && frame.theme.trim()) {
      const normTheme = normalizeLiquidThemeId(frame.theme);
      if (this.lastSyncedThemeId !== normTheme) {
        this.lastSyncedThemeId = normTheme;
        applyLiquidTheme(normTheme);
      }
    }
    if (frame.per_shell_lighting_overrides && typeof frame.per_shell_lighting_overrides === 'object') {
      this.shellLightingOverrides.clear();
      this.disabledShellLighting.clear();
      for (const [sid, enabled] of Object.entries(frame.per_shell_lighting_overrides)) {
        if (typeof enabled === 'boolean') {
          this.shellLightingOverrides.set(sid, enabled);
          if (enabled === false) {
            this.disabledShellLighting.add(sid);
          }
        }
      }
    }

    const companions = frame.companions || [];
    this.navigator?.observe(companions, performance.now());
    const awakePrimary = companions.find(c => !c.is_snoozed);
    this.ooda?.setTargetCompanion(awakePrimary?.id ?? awakePrimary?.companion_id ?? 0);
    // Reconcile the scene now. The next frame picks up newly resolved bundles.
    const missing = companions.filter(c => !getShellBundle(c.shell_id) && !isShellAssetPending(c.shell_id));
    if (missing.length) void ensureShellAssets(missing.map(c => c.shell_id)).catch(() => {});

    const stageRect = this.isDesktopOverlayWindow ? null : this.stage?.getBoundingClientRect?.();
    const viewport = stageRect ? {
      width: Math.max(320, stageRect.width || 900),
      height: Math.max(240, stageRect.height || 420),
    } : this.getViewportSize();
    const scaleX = this.isDesktopOverlayWindow ? 1 : (stageRect?.width || 900) / this.engineWidth;
    const scaleY = this.isDesktopOverlayWindow ? 1 : (stageRect?.height || 400) / this.engineHeight;
    const animSec = Number(frame.elapsed_seconds) || this.elapsedLocalSec;
    const safeViewport = createSafeViewport(viewport);
    const pendingLayout = [];
    const actorRectsById = new Map();
    for (const rawComp of companions) {
      const cid = rawComp.id ?? rawComp.companion_id;
      actorRectsById.set(cid, this.actorRect(rawComp, scaleX, scaleY, viewport));
    }

    for (const rawComp of companions) {
      const cid = rawComp.id ?? rawComp.companion_id;
      const comp = rawComp.id != null ? rawComp : { ...rawComp, id: cid };
      let node = this.actorNodes.get(cid);
      if (!node) {
        node = this.createActorNode(comp);
        this.actorNodes.set(cid, node);
        this.stage.appendChild(node.root);
      }
      const prevShellId = node.shellId;
      const activeScaleOverride = this.localScaleOverrides.get(cid);
      Object.assign(node.comp, comp);
      if (activeScaleOverride) {
        node.comp.size_scale = activeScaleOverride.ratio;
      }
      if (prevShellId !== comp.shell_id) {
        this.sensory.cancelCaptures(cid);
        if (cid === this.ooda.targetCompanionId) this.ooda.cancelObservation();
        node.shellId = comp.shell_id;
        node.sprite.alt = comp.shell_id;
        node.sprite.dataset.srcKey = '';
        const liveName = this.shortNameOf(comp.shell_id);
        const wingTitle = node.tray.querySelector('.wing-header-title');
        if (wingTitle) {
          const nameEl = wingTitle.querySelector?.('.wing-title-name');
          const idEl = wingTitle.querySelector?.('.wing-title-id');
          if (nameEl && idEl) {
            nameEl.textContent = liveName;
            idEl.textContent = `#${comp.id} ${comp.shell_id}`;
          }
          wingTitle.textContent = `${liveName} #${comp.id} ${comp.shell_id}`;
        }
        const chatInp = node.chatDialog.querySelector('.chat-talk-input');
        if (chatInp) chatInp.placeholder = `Ask ${liveName} anything or type /...`;
        const sigBtn = node.tray.querySelector('[data-act="signature"]');
        if (sigBtn) {
          const liveSig = getCharacterSignatureAction(comp.shell_id);
          sigBtn.setAttribute('data-tip', liveSig.label || 'Signature');
          sigBtn.setAttribute('aria-label', liveSig.label || 'Signature');
        }
      }
      const chrome = this.prepareActor(node, node.comp, animSec, actorRectsById.get(cid));
      if (chrome) pendingLayout.push(chrome);
    }

    // Read all dimensions together. Interleaving offsetWidth with writes
    // forces a synchronous layout for every talking companion.
    for (const chrome of pendingLayout) {
      chrome.layout = this.measureChrome(chrome, actorRectsById, safeViewport);
    }
    for (const chrome of pendingLayout) this.placeChrome(chrome);

    for (const [id, node] of this.actorNodes.entries()) {
      if (!actorRectsById.has(id)) {
        this.sensory.cancelCaptures(id);
        this.clearHoverStateForCompanion(id);
        this.stopSpeechStream(id, false);
        const exp = this.speechExpiryTimers.get(id);
        if (exp) {
          clearTimeout(exp);
          this.speechExpiryTimers.delete(id);
        }
        releaseStripImage(node.sprite);
        node.root.remove();
        this.actorNodes.delete(id);
      }
    }

    const seenItems = new Set();
    for (const item of frame.items || []) {
      const iid = item.id ?? item.item_id;
      seenItems.add(iid);
      let el = this.itemNodes.get(iid);
      if (!el) {
        el = document.createElement('div');
        el.className = 'forage-item-token';
        this.itemNodes.set(iid, el);
        this.stage.appendChild(el);
      }
      const iconName = item.item_type === 'coin' ? 'coins' : item.item_type === 'meat' ? 'utensils' : 'popcorn';
      if (el.dataset.iconType !== iconName) {
        el.dataset.iconType = iconName;
        el.innerHTML = icon(iconName, 17);
      }
      el.style.left = `${Math.round(item.x * scaleX - 18)}px`;
      el.style.top = `${Math.round(item.y * scaleY - 18)}px`;
    }
    for (const [iid, el] of this.itemNodes.entries()) {
      if (!seenItems.has(iid)) {
        el.remove();
        this.itemNodes.delete(iid);
      }
    }
  }

  createActorNode(initialComp) {
    const comp = { ...initialComp };
    const root = document.createElement('div');
    root.className = 'companion-actor';
    root.dataset.companionId = String(comp.id);

    const hitHalo = document.createElement('div');
    hitHalo.className = 'companion-hit-halo';

    const floorPool = document.createElement('div');
    floorPool.className = 'companion-floor-pool';

    const aura = document.createElement('div');
    aura.className = 'companion-aura';

    const shadowPenumbra = document.createElement('div');
    shadowPenumbra.className = 'companion-shadow-penumbra';

    const shadow = document.createElement('div');
    shadow.className = 'companion-contact-shadow';

    const motes = document.createElement('div');
    motes.className = 'shimeji-motes';
    motes.innerHTML = '<span class="shimeji-mote"></span><span class="shimeji-mote"></span><span class="shimeji-mote"></span>';

    const sprite = document.createElement('img');
    sprite.className = 'companion-sprite';
    sprite.alt = comp.shell_id;
    sprite.addEventListener('error', () => {
      sprite.dataset.isFallback = 'true';
      sprite.classList.remove('sprite-strip-24fps', 'sprite-strip-24fps-alt', 'strip-24fps');
      sprite.style.backgroundImage = 'none';
      const fb = getShellFallbackSvgDataUri(comp.shell_id);
      if (sprite.src !== fb) {
        sprite.src = fb;
      }
    });

    const rigCanvas = document.createElement('canvas');
    rigCanvas.className = 'companion-rig-canvas';
    rigCanvas.width = 112;
    rigCanvas.height = 112;
    rigCanvas.style.display = 'none';

    const propOverlay = document.createElement('div');
    propOverlay.className = 'companion-prop-overlay';
    propOverlay.style.display = 'none';
    propOverlay.innerHTML = `<img src="${getPopcornGifUrl()}" alt="popcorn" style="width:26px;height:26px;object-fit:contain;" />`;
    const propImg = propOverlay.querySelector?.('img');
    if (propImg && typeof propImg.addEventListener === 'function') {
      propImg.addEventListener('error', () => {
        propImg.style.display = 'none';
      });
    }

    const bbox = document.createElement('div');
    bbox.className = 'bbox-debug-rect';
    bbox.style.display = 'none';

    const foveatedWrap = document.createElement('div');
    foveatedWrap.style.display = 'none';
    foveatedWrap.innerHTML = `
      <div class="foveated-ring-debug tier-contact"></div>
      <div class="foveated-ring-debug tier-near"></div>
      <div class="foveated-ring-debug tier-social"></div>
      <div class="foveated-ring-debug tier-peripheral"></div>
    `;

    const chatDialog = this.buildChatDialog(comp);
    const tray = this.buildFloatingTray(comp);

    const { bubble, bubbleDotEl, bubbleCountEl } = createNotificationBubbleDom(comp, {
      onHoverChange: (hovered) => {
        if (hovered) this.hoveredNotifBubbles.add(comp.id);
        else this.hoveredNotifBubbles.delete(comp.id);
      },
      onClearDismissedSpeech: () => {
        this.dismissedSpeechMap.delete(comp.id);
      },
    });

    const snoozePill = createSnoozeZzzPillDom(comp, async () => {
      await this.setCompanionSnooze(comp, false);
    });

    const { speech, speechTextSpan, speechBeakEl } = createSpeechModalDom(comp, {
      onHoverPauseChange: (paused) => {
        if (paused) this.speechHoverPaused.add(comp.id);
        else this.speechHoverPaused.delete(comp.id);
      },
      onOpenReply: async () => {
        this.talkCompactMode.delete(comp.id);
        comp.chat_open = true;
        comp.message_modal_open = true;
        comp.button_tray_open = false;
        comp.expanded_mode = null;
        const exp = this.speechExpiryTimers.get(comp.id);
        if (exp) {
          clearTimeout(exp);
          this.speechExpiryTimers.delete(comp.id);
        }
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'open_reply',
          open: true,
        });
        chatDialog.style.display = 'flex';
        chatDialog.classList.add('is-visible');
        chatDialog.querySelector('.chat-talk-input')?.focus?.();
      },
      onDismissMessage: async (e, currentText) => {
        this.dismissedSpeechMap.set(comp.id, currentText || '');
        this.thinkingCompanions.delete(comp.id);
        this.stopSpeechStream(comp.id, false);
        const exp = this.speechExpiryTimers.get(comp.id);
        if (exp) {
          clearTimeout(exp);
          this.speechExpiryTimers.delete(comp.id);
        }
        comp.message_modal_open = false;
        comp.chat_open = false;
        speech.classList.remove('is-visible', 'is-thinking');
        speech.style.display = 'none';
        chatDialog.classList.remove('is-visible');
        chatDialog.style.display = 'none';
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'close_message',
        });
        this.restoreClickThroughIfOutside(e?.clientX ?? this.lastPointerClientX, e?.clientY ?? this.lastPointerClientY);
      },
    });

    const dossierHover = createHoverGlancePillDom(comp, this.shortNameOf(comp.shell_id), {
      onPillHoverChange: (hovered) => {
        if (hovered) this.hoveredHoverPills.add(comp.id);
        else this.hoveredHoverPills.delete(comp.id);
        this.syncCompanionHoverRpc(comp.id);
      },
      onClearDismissedSpeech: () => {
        this.dismissedSpeechMap.delete(comp.id);
      },
    });

    [
      hitHalo,
      foveatedWrap,
      floorPool,
      aura,
      shadowPenumbra,
      shadow,
      motes,
      sprite,
      rigCanvas,
      propOverlay,
      bbox,
      bubble,
      snoozePill,
      speech,
      dossierHover,
      chatDialog,
      tray,
    ].forEach((child) => root.appendChild(child));

    root.addEventListener('pointerenter', (e) => {
      this.hoveredActors.add(comp.id);
      if (e?.pointerType !== 'touch') {
        this.syncCompanionHoverRpc(comp.id);
      }
      this.contextMenu.setFocusedCompanion(comp);
      if (this.isDesktopOverlayWindow && window.ghostHost?.setOverlayClickThrough) {
        window.ghostHost.setOverlayClickThrough(false);
      }
      if (e?.pointerType !== 'touch' && !this.hoverDwellReady.has(comp.id) && !this.hoverDwellTimers.has(comp.id)) {
        const dt = setTimeout(() => {
          this.hoverDwellTimers.delete(comp.id);
          if (this.hoveredActors.has(comp.id)) {
            this.hoverDwellReady.add(comp.id);
          }
        }, 140);
        if (dt && typeof dt.unref === 'function') dt.unref();
        this.hoverDwellTimers.set(comp.id, dt);
      }
    });

    root.addEventListener('pointerleave', (e) => {
      const dt = this.hoverDwellTimers.get(comp.id);
      if (dt) {
        clearTimeout(dt);
        this.hoverDwellTimers.delete(comp.id);
      }
      this.hoveredActors.delete(comp.id);
      if (!this.hoveredHoverPills.has(comp.id)) {
        this.hoverDwellReady.delete(comp.id);
      }
      this.syncCompanionHoverRpc(comp.id);
      this.restoreClickThroughIfOutside(e.clientX, e.clientY);
    });

    root.addEventListener('contextmenu', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (this.isDesktopOverlayWindow && window.ghostHost?.setOverlayClickThrough) {
        window.ghostHost.setOverlayClickThrough(false);
      }
      this.contextMenu.open(comp, e.clientX, e.clientY, this.getViewportSize(), {
        surfaceActions: Boolean(this.navigator),
        hoverModalEnabled: this.hoverModalEnabled,
        doNotDisturb: this.doNotDisturb,
      });
    });

    // < 5.0px Click vs >= 5.0px Physical Grab/Drag State Machine
    root.addEventListener('pointerdown', async (e) => {
      if (e.button === 2) return;
      if (
        e.target &&
        e.target.closest &&
        (e.target.closest('.shell-floating-tray') ||
          e.target.closest('.shell-chat-dialog') ||
          e.target.closest('.companion-notif-bubble') ||
          e.target.closest('.companion-snooze-pill') ||
          e.target.closest('.companion-speech-cloud') ||
          e.target.closest('.companion-dossier-hover-card.is-combined-notif'))
      ) {
        return;
      }
      this.contextMenu.setFocusedCompanion(comp);
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof root.setPointerCapture === 'function' && e.pointerId != null) {
        try { root.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const isPinnedNow = Boolean(comp.is_pinned || this.pinnedCompanions.has(comp.id));
      const now = performance.now();
      this.pointerSession = {
        id: comp.id,
        shellId: comp.shell_id,
        pinned: isPinnedNow,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: now,
        dragConfirmed: false,
        velSamples: [],
      };
      if (!isPinnedNow) {
        root.classList.add('dragging', 'is-dragging');
      }
      await callRpc('ui.pointer_down', { companion_id: comp.id, x: e.clientX, y: e.clientY });
    });

    root.addEventListener('pointermove', async (e) => {
      if (!this.pointerSession || this.pointerSession.id !== comp.id) return;
      const now = performance.now();
      const dt = Math.max(0.008, (now - this.pointerSession.lastT) / 1000);
      const instVx = (e.clientX - this.pointerSession.lastX) / dt;
      const instVy = (e.clientY - this.pointerSession.lastY) / dt;
      const totalDist = Math.hypot(e.clientX - this.pointerSession.startX, e.clientY - this.pointerSession.startY);
      if (totalDist >= 5.0) {
        this.pointerSession.dragConfirmed = true;
        if (!this.pointerSession.pinned) {
          this.updateDragCloseVisual(true, this.isPointOverDismissZone(e.clientX, e.clientY));
        }
      }
      this.pointerSession.velSamples.push({ vx: instVx, vy: instVy, t: now });
      if (this.pointerSession.velSamples.length > 6) {
        this.pointerSession.velSamples.shift();
      }
      this.pointerSession.lastX = e.clientX;
      this.pointerSession.lastY = e.clientY;
      this.pointerSession.lastT = now;

      if (this.pointerSession.pinned) {
        await callRpc('ui.pointer_move', {
          companion_id: comp.id,
          x: e.clientX,
          y: e.clientY,
        });
        return;
      }

      const { worldX, worldY } = this.toWorldCoords(e.clientX, e.clientY);
      await callRpc('ui.pointer_move', {
        companion_id: comp.id,
        x: e.clientX,
        y: e.clientY,
        world_x: worldX,
        world_y: worldY,
      });
    });

    const finalizePointerRelease = async (e, isCancel = false) => {
      if (!this.pointerSession || this.pointerSession.id !== comp.id) return;
      const wasDrag = this.pointerSession.dragConfirmed;
      const wasPinned = this.pointerSession.pinned;
      const samples = this.pointerSession.velSamples.filter((s) => performance.now() - s.t < 140);
      let flingVx = 0;
      let flingVy = 0;
      if (!isCancel && !wasPinned && samples.length > 0) {
        flingVx = samples.reduce((sum, s) => sum + s.vx, 0) / samples.length;
        flingVy = samples.reduce((sum, s) => sum + s.vy, 0) / samples.length;
      }
      this.pointerSession = null;
      this.updateDragCloseVisual(false, false);
      root.classList.remove('dragging', 'is-dragging');
      if (typeof root.hasPointerCapture === 'function' && e?.pointerId != null) {
        try {
          if (root.hasPointerCapture(e.pointerId)) {
            root.releasePointerCapture(e.pointerId);
          }
        } catch (_) {}
      }
      const cx = e?.clientX ?? null;
      const cy = e?.clientY ?? null;
      if (isCancel || cx == null || cy == null || !this.isPointOverInteractiveDom(cx, cy)) {
        this.clearHoverStateForCompanion(comp.id);
      }

      if (!isCancel && wasDrag && !wasPinned && this.isPointOverDismissZone(cx, cy)) {
        await callRpc('ui.pointer_up', { companion_id: comp.id, vx: 0, vy: 0 });
        await this.dismissCompanion(comp.id, comp.shell_id);
        this.restoreClickThroughIfOutside(cx, cy);
        return;
      }

      const upRes = await callRpc('ui.pointer_up', {
        companion_id: comp.id,
        vx: wasPinned ? 0 : Math.max(-1400, Math.min(1400, flingVx * 0.48)),
        vy: wasPinned ? 0 : Math.max(-1400, Math.min(1400, flingVy * 0.48)),
      });
      if (upRes?.event === 'CompanionWoken') {
        this.snoozedCompanions.delete(comp.id);
        this.pinnedCompanions.delete(comp.id);
        this.snoozeZzzUntilLocal.delete(comp.id);
      }
      this.restoreClickThroughIfOutside(cx, cy);
    };

    root.addEventListener('pointerup', (e) => finalizePointerRelease(e, false));
    root.addEventListener('pointercancel', (e) => finalizePointerRelease(e, true));

    return {
      comp,
      shellId: comp.shell_id,
      root,
      hitHalo,
      floorPool,
      aura,
      shadowPenumbra,
      shadow,
      motes,
      sprite,
      rigCanvas,
      propOverlay,
      bbox,
      foveatedWrap,
      bubble,
      bubbleDotEl,
      bubbleCountEl,
      snoozePill,
      speech,
      speechTextSpan,
      speechBeakEl,
      dossierHover,
      chatDialog,
      tray,
    };
  }

  /** Friendly short name for UI copy, e.g. "Lucy 24f" -> "Lucy". */
  shortNameOf(shellId) {
    const raw = this.shellMeta?.get?.(shellId)?.name || String(shellId || 'Companion');
    const cleaned = raw
      .replace(/\s*\(.*?\)\s*/g, ' ')
      .replace(/\b\d+f(?:ps)?\b/gi, '')
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned || String(shellId || 'Companion');
  }

  /** Renders internal transcript history into screen-reader log buffer. */
  renderTranscript(box, transcript) {
    renderTranscriptLog(box, transcript);
  }

  buildChatDialog(comp) {
    return buildTalkComposerDom(comp, this.shortNameOf(comp.shell_id), {
      getPendingAttachments: () => this.pendingAttachments.get(comp.id) || [],
      setPendingAttachments: (list) => {
        this.pendingAttachments.set(comp.id, list);
      },
      isBusyOrStreaming: () => this.streamSessions.has(comp.id) || this.thinkingCompanions.has(comp.id),
      isStreaming: () => this.streamSessions.has(comp.id),
      stopStream: () => {
        this.stopSpeechStream(comp.id, false);
      },
      persistDraftDebounced: (val) => {
        const prev = this.draftDebounceTimers.get(comp.id);
        if (prev) clearTimeout(prev);
        const timer = setTimeout(() => {
          this.draftDebounceTimers.delete(comp.id);
          callRpc('ui.companion_control', {
            companion_id: comp.id,
            command: 'set_draft',
            text: String(val || ''),
          }).catch(() => {});
        }, 120);
        if (timer && typeof timer.unref === 'function') timer.unref();
        this.draftDebounceTimers.set(comp.id, timer);
      },
      clearCompactMode: () => {
        this.talkCompactMode.delete(comp.id);
      },
      onCollapseClose: async (e, draftText) => {
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'set_draft',
          text: draftText,
        }).catch(() => {});
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'close_chat',
          open: false,
        });
        this.restoreClickThroughIfOutside(e?.clientX ?? this.lastPointerClientX, e?.clientY ?? this.lastPointerClientY);
      },
      setModelOverride: (modelId) => {
        this.talkModelByCompanion.set(comp.id, modelId);
      },
      getModelOverride: () => this.talkModelByCompanion.get(comp.id),
      getShellCatalogList: () => Array.from(this.shellMeta.values()),
      clearDismissedSpeech: () => {
        this.dismissedSpeechMap.delete(comp.id);
      },
      getChatLog: () => this.chatLog.get(comp.id) || [],
      setChatLog: (log) => {
        this.chatLog.set(comp.id, log);
      },
      sensory: this.sensory,
      onPaintSpeechAndMaybeStream: (replyText, markUserReply) => {
        if (markUserReply && replyText) {
          this.userReplyCompanions.add(comp.id);
        }
        const node = this.actorNodes.get(comp.id);
        if (node && replyText) {
          this.paintSpeechBubble(node, comp.id, replyText);
        }
        if (replyText.split(/\s+/).length > 1) {
          this.startSpeechStream(comp.id, replyText);
        }
      },
      onBeginThinking: () => {
        this.thinkingCompanions.add(comp.id);
        const node = this.actorNodes.get(comp.id);
        if (node) {
          this.paintThinkingBubble(node, comp.id);
        }
      },
      onEndThinking: () => {
        this.thinkingCompanions.delete(comp.id);
      },
      onPaintSingleWordReply: (replyText) => {
        this.userReplyCompanions.add(comp.id);
        const node = this.actorNodes.get(comp.id);
        if (node) {
          this.paintSpeechBubble(node, comp.id, replyText);
        }
      },
      onContextCommand: async (cmd) => {
        await this.handleContextCommand(comp, cmd);
      },
      onSetSnooze: async (sleeping) => {
        await this.setCompanionSnooze(comp, sleeping);
      },
      onToggleHoverModal: () => this.toggleHoverModalSetting(),
      onToggleDnd: () => this.toggleDoNotDisturbSetting(),
      onCycleScale: () => this.cycleCompanionPresetScale(comp),
      onDropForageItem: (itemType) => this.dropForageItem(comp, itemType),
    });
  }

  buildFloatingTray(comp) {
    return buildFloatingTrayDom(comp, this.shortNameOf(comp.shell_id), {
      getEffectiveScale: () =>
        this.localScaleOverrides.get(comp.id)?.ratio ??
        comp.size_scale ??
        this.globalSizeScale ??
        0.50,
      getTreatCycleIndex: () => this.treatCycleByCompanion.get(comp.id) || 0,
      setTreatCycleIndex: (idx) => {
        this.treatCycleByCompanion.set(comp.id, idx);
      },
      isPinned: () => Boolean(this.pinnedCompanions.has(comp.id) || comp.is_pinned),
      setPinned: (nextPin) => {
        if (nextPin) this.pinnedCompanions.add(comp.id);
        else this.pinnedCompanions.delete(comp.id);
      },
      isSnoozed: () => Boolean(this.snoozedCompanions.has(comp.id) || comp.is_snoozed),
      onSnoozeToggle: async (sleeping, e) => {
        await this.setCompanionSnooze(comp, sleeping);
        this.restoreClickThroughIfOutside(e?.clientX ?? this.lastPointerClientX, e?.clientY ?? this.lastPointerClientY);
      },
      onCycleScale: () => this.cycleCompanionPresetScale(comp),
      onThemeSynced: (themeId) => {
        this.lastSyncedThemeId = themeId;
      },
      onToggleLighting: async () => {
        await this.handleContextCommand(comp, 'toggle_lighting');
        return this.isShellLightingActive(comp.shell_id, comp.lighting_enabled);
      },
      onDropForageItem: (itemType) => this.dropForageItem(comp, itemType),
      onOpenTalkFromRail: async () => {
        this.talkCompactMode.delete(comp.id);
        if ((comp.unread_count || 0) > 0) {
          await callRpc('ui.bubble_click', { companion_id: comp.id }).catch(() => {});
          comp.unread_count = 0;
        }
        comp.button_tray_open = false;
        comp.expanded_mode = null;
        comp.chat_open = true;
        comp.message_modal_open = true;
        const dialog = this.actorNodes.get(comp.id)?.chatDialog;
        if (dialog) {
          dialog.style.display = 'flex';
          dialog.classList.add('is-visible');
          dialog.querySelector('.chat-talk-input')?.focus?.();
        }
        await callRpc('ui.companion_control', {
          companion_id: comp.id,
          command: 'open_reply',
          open: true,
        });
      },
      onDismiss: () => this.dismissCompanion(comp.id, comp.shell_id),
      onContextAction: (cmd) => this.handleContextCommand(comp, cmd),
      sensory: this.sensory,
      onSyncSensoryButtons: () => this.syncSensoryButtons(),
    });
  }

  syncSensoryButtons() {
    for (const node of this.actorNodes.values()) {
      const listening = this.sensory.micCapturing;
      const sharing = Boolean(this.sensory.liveShareActive || this.sensory.liveShareStream);
      const micBtn = node.tray.querySelector('[data-act="mic"]');
      if (micBtn) {
        micBtn.classList.toggle('active', listening);
        micBtn.classList.toggle('is-active', listening);
      }
      const talkMicBtn = node.chatDialog.querySelector('.talk-mic-btn');
      if (talkMicBtn) talkMicBtn.classList.toggle('is-listening', listening);
      syncMediaIcon(micBtn, 'listening', listening);
      syncMediaIcon(talkMicBtn, 'listening', listening);
      const clipBtn = node.tray.querySelector('[data-act="record"]');
      if (clipBtn) {
        const recording = this.sensory.clipCapturing;
        syncMediaIcon(clipBtn, 'recording', recording);
        clipBtn.classList.toggle('is-active', recording);
        clipBtn.setAttribute('data-tip', recording ? 'Cancel recording' : '8s Clip');
        clipBtn.setAttribute('aria-label', recording ? 'Cancel recording' : 'Record 8s Clip');
      }
      const voiceBadge = node.chatDialog.querySelector('.talk-protected-badge');
      if (voiceBadge) voiceBadge.style.display = listening ? 'inline-flex' : 'none';
      const shareBtn = node.tray.querySelector('[data-act="screenshare"]');
      if (shareBtn) {
        syncMediaIcon(shareBtn, 'sharing', this.sensory.liveShareActive);
        shareBtn.classList.toggle('active', sharing);
        shareBtn.classList.toggle('is-active', sharing);
      }
    }
  }

  actorRect(comp, scaleX, scaleY, viewport) {
    const override = this.localScaleOverrides.get(comp.id ?? comp.companion_id);
    const effScale = override?.ratio ?? comp.size_scale ?? this.globalSizeScale ?? 0.50;
    const actorPx = computeCompanionPixelSize(effScale);
    // The physics anchor is the bottom center. Attach the visible edge of
    // the scaled sprite to its surface, including before the first resize.
    const onWall = !comp.surface_id && !comp.is_dragging && Number(comp.locomotion_state) === 6;
    const onCeiling = !comp.is_dragging && Number(comp.locomotion_state) === 7;
    let left = Math.round(comp.x * scaleX - actorPx * 0.5);
    if (onWall) left = comp.facing_left ? 0 : viewport.width - actorPx;
    if (onCeiling) left = Math.max(0, Math.min(viewport.width - actorPx, left));
    const top = onCeiling ? 0 : Math.max(0, Math.round(comp.y * scaleY - actorPx));
    const bottom = top + actorPx;
    const shadowOffset = comp.surface_id && Number(comp.locomotion_state) === 8 ? -Math.round(actorPx * 0.23) : Number.isFinite(comp.contact_shadow_y)
      ? Math.max(0, Math.round(comp.contact_shadow_y * scaleY) - bottom) : 0;
    return { left, top, right: left + actorPx, bottom, actorPx, effScale, shadowOffset };
  }

  // Single-actor previews use the same steps as a complete stage, synchronously.
  updateActorNode(node, comp, scaleX = 1, scaleY = 1, animSec = 0, selfRect,
    neighborRects = [], viewport = { width: 1920, height: 1040 }) {
    const rect = selfRect ?? this.actorRect(comp, scaleX, scaleY, viewport);
    const chrome = this.prepareActor(node, comp, animSec, rect);
    if (!chrome) return;
    chrome.layout = this.measureChrome(chrome, neighborRects, createSafeViewport(viewport));
    this.placeChrome(chrome);
  }

  prepareActor(node, comp, animSec, rect) {
    const shellLightAllowed = this.isShellLightingActive(comp.shell_id, comp.lighting_enabled);
    const popcornActive = Date.now() < (this.popcornActiveUntil.get(comp.id) || 0);
    updateActorVisuals(node, comp, rect, animSec, shellLightAllowed, this.showBbox, popcornActive);
    const isPinnedNow = Boolean(comp.is_pinned || this.pinnedCompanions.has(comp.id));
    const isSleepingNow = Number(comp.locomotion_state) === 9 || Boolean(comp.is_snoozed);
    if (Date.now() >= (this.snoozePendingUntil.get(comp.id) || 0)) {
      if (isSleepingNow) this.snoozedCompanions.add(comp.id);
      else this.snoozedCompanions.delete(comp.id);
    }
    const effectiveSnoozed = this.snoozedCompanions.has(comp.id) || Boolean(comp.is_snoozed);
    const hideChatBubble = Boolean(comp.chat_bubble_hidden);
    const activeStream = this.streamSessions.get(comp.id);
    const rawSpeech = activeStream ? activeStream.partial : (comp.speech ?? comp.active_speech);
    const isHoveredReady =
      this.hoverDwellReady.has(comp.id) ||
      this.hoveredNotifBubbles.has(comp.id) ||
      this.hoveredHoverPills.has(comp.id);

    // Once the closed state has been applied, moving an actor needs no
    // panel queries, DOM measurements or spatial solve. Always reconcile
    // the first frame after a visibility change.
    const quiet = !comp.button_tray_open && !comp.chat_open && !comp.unread_count
      && !effectiveSnoozed && !isHoveredReady && !rawSpeech && !activeStream
      && !this.thinkingCompanions.has(comp.id) && !this.userReplyCompanions.has(comp.id)
      && !this.sensory.micListening && !this.sensory.liveShareActive && !this.sensory.liveShareStream;
    const unchanged = node.quiet && node.lastPinned === isPinnedNow
      && node.lastLight === shellLightAllowed && node.lastShell === comp.shell_id
      && node.lastSnoozeK === comp.snooze_k;
    node.quiet = quiet;
    if (quiet && unchanged && node.speech.style.display === 'none' && node.tray.dataset.mode === 'rail') return;
    node.lastPinned = isPinnedNow;
    node.lastLight = shellLightAllowed;
    node.lastShell = comp.shell_id;
    node.lastSnoozeK = comp.snooze_k;
    const lightDockBtn = node.tray.querySelector('[data-dock="lighting"]');
    if (lightDockBtn) {
      lightDockBtn.classList.toggle('active', shellLightAllowed);
      lightDockBtn.classList.toggle('is-active', shellLightAllowed);
    }
    const pinDockBtn = node.tray.querySelector('[data-dock="pin"]');
    if (pinDockBtn) {
      pinDockBtn.classList.toggle('active', isPinnedNow);
      pinDockBtn.classList.toggle('is-active', isPinnedNow);
    }

    const snoozeBtn = node.tray.querySelector('[data-dock="snooze"]');
    if (snoozeBtn) {
      snoozeBtn.classList.toggle('active', effectiveSnoozed);
      snoozeBtn.classList.toggle('is-active', effectiveSnoozed);
    }

    const sanitizedRawSpeech = sanitizeSpeechBubbleText(rawSpeech);
    if (!sanitizedRawSpeech) {
      this.userReplyCompanions.delete(comp.id);
    }
    const allowSpeechInDnd = Boolean(
      (!this.doNotDisturb && !hideChatBubble) || comp.chat_open || activeStream || this.userReplyCompanions.has(comp.id)
    );
    const effectiveSpeech = effectiveSnoozed || !allowSpeechInDnd ? '' : sanitizedRawSpeech;
    const isThinking = !effectiveSnoozed && this.thinkingCompanions.has(comp.id);
    const isDismissedSame = Boolean(effectiveSpeech && this.dismissedSpeechMap.get(comp.id) === effectiveSpeech);
    const showSpeechModal = !effectiveSnoozed && (
      isThinking ||
      (Boolean(effectiveSpeech) && !isDismissedSame)
    );

    if (isThinking) {
      this.paintThinkingBubble(node, comp.id);
    } else if (showSpeechModal) {
      this.paintSpeechBubble(node, comp.id, effectiveSpeech);
    } else {
      node.speech.classList.remove('is-visible', 'is-thinking');
      node.speech.style.display = 'none';
    }
    node.speech.classList.toggle('is-chat-paired', Boolean(comp.chat_open && !effectiveSnoozed));
    node.speech.classList.toggle('is-wing-coexisting', Boolean(comp.button_tray_open && !comp.chat_open && !effectiveSnoozed));

    const badgeState = syncHoverAndBadgeState(node, comp, {
      displayName: this.shortNameOf(comp.shell_id),
      effectiveSnoozed,
      doNotDisturb: this.doNotDisturb,
      hideChatBubble,
      hoverModalEnabled: this.hoverModalEnabled,
      showSpeechModal,
      hasPointerSession: Boolean(this.pointerSession),
      contextMenuOpen: this.contextMenu.isOpen(),
      isHoveredReady,
      micListening: Boolean(this.sensory.micListening),
      liveSharing: Boolean(this.sensory.liveShareActive || this.sensory.liveShareStream),
      isPinnedNow,
      prevUnreadCount: this.lastUnreadCountByCompanion.get(comp.id) || 0,
      snoozeZzzUntilMs: this.snoozeZzzUntilLocal.get(comp.id) || 0,
    });
    this.lastUnreadCountByCompanion.set(comp.id, badgeState.unreadCount);

    const chatOpenNow = !effectiveSnoozed && Boolean(comp.chat_open);
    const trayOpenNow = !effectiveSnoozed && Boolean(comp.button_tray_open);

    // Pre-sync expanded mode before measuring wing width for spatial layout solver
    const preSnapMode =
      comp.expanded_mode === 'vision' || comp.expanded_mode === 'settings'
        ? comp.expanded_mode
        : (comp.expanded_panel_open && node.tray.dataset.mode === 'vision'
          ? 'vision'
          : (comp.expanded_panel_open ? 'settings' : null));
    const preCurTrayMode = node.tray.dataset.mode === 'rail' ? null : node.tray.dataset.mode;
    if (comp.button_tray_open && preSnapMode !== preCurTrayMode && typeof node.tray._applyExpandedMode === 'function') {
      node.tray._applyExpandedMode(preSnapMode);
    } else if (!comp.button_tray_open && preCurTrayMode !== null && typeof node.tray._applyExpandedMode === 'function') {
      node.tray._applyExpandedMode(null);
    }

    return { node, comp, rect, chatOpenNow, trayOpenNow, isThinking, showSpeechModal,
      badgeState, effectiveSpeech, effectiveSnoozed };
  }

  measureChrome(chrome, actorRects, safeViewport) {
    const { node, comp, rect: mascotRect, chatOpenNow, trayOpenNow, isThinking, showSpeechModal, badgeState } = chrome;
    const neighborRects = [];
    if (trayOpenNow || chatOpenNow) {
      for (const rect of actorRects.values()) {
        if (rect !== mascotRect) neighborRects.push(rect);
      }
    }
    const activeMode = node.tray.dataset.mode;
    const wingWidth = activeMode === 'vision' ? 132 : activeMode === 'settings' ? 172 : 46;
    const wingSize = trayOpenNow
      ? { width: node.tray.offsetWidth || wingWidth, height: node.tray.offsetHeight || 126 }
      : null;
    const talkSize = chatOpenNow
      ? {
          width: node.chatDialog.offsetWidth || 308,
          height: node.chatDialog.offsetHeight || (this.talkCompactMode.has(comp.id) ? 44 : 76),
        }
      : null;
    const speechSize = showSpeechModal
      ? {
          width: node.speech.offsetWidth || (chatOpenNow ? 308 : 228),
          height: node.speech.offsetHeight || (isThinking ? 38 : 54),
        }
      : null;
    const hoverSize = badgeState.canShowHoverPill
      ? {
          width: node.dossierHover.offsetWidth || (badgeState.isCombinedNotif ? 148 : 112),
          height: badgeState.isCombinedNotif ? 26 : 24,
        }
      : null;

    const rawShellKey = String(comp.shell_id || comp.asset_dir || comp.id || '').trim().toLowerCase().replace(/_shimeji$/, '');
    const spriteHeadRatio = (typeof window !== 'undefined' && typeof window.getShellHeadTopRatio === 'function')
      ? window.getShellHeadTopRatio(rawShellKey)
      : (/_24fps$/.test(rawShellKey) ? 0.24 : 0.18);
    const headTopRatio = Math.max(0.08, Math.min(0.55, 0.08 + 0.92 * spriteHeadRatio));

    return resolveShellChromeLayout({
      mascotRect,
      safeViewport,
      neighborRects,
      wingSize,
      talkSize,
      speechSize,
      hoverSize,
      headTopRatio,
    });

  }

  placeChrome(chrome) {
    const { node, comp, rect, chatOpenNow, trayOpenNow, showSpeechModal, badgeState,
      effectiveSpeech, effectiveSnoozed, layout: chromeLayout } = chrome;
    const { left: px, top: py } = rect;
    applyBadgesSpeechHoverLayout(node, chromeLayout, {
      px,
      py,
      canShowHoverPill: badgeState.canShowHoverPill,
      showSpeechModal,
      chatOpenNow,
    });

    syncTalkComposerFrame(node, comp, {
      chatOpenNow,
      chromeLayout,
      px,
      py,
      effectiveSpeech,
      hasExistingLog: this.chatLog.has(comp.id),
    });

    syncTrayChromeFrame(node, comp, {
      effectiveSnoozed,
      unreadCount: badgeState.unreadCount,
      chromeLayout,
      px,
      py,
      trayOpenNow,
      chatOpenNow,
    });

    const nowPanelOpen = Boolean(chatOpenNow || trayOpenNow || showSpeechModal);
    if (node.wasPanelOpen && !nowPanelOpen) {
      this.restoreClickThroughIfOutside(this.lastPointerClientX, this.lastPointerClientY);
    }
    node.wasPanelOpen = nowPanelOpen;
  }
}

export async function renderOverlayControlView(container, activeStageCleanupRef) {
  const status = await callRpc('engine.status', {});

  container.innerHTML = `
    <section class="glass-card" style="margin-bottom:18px;">
      <div class="section-header">
        <div>
          <h2 class="section-title">Live desktop stage</h2>
          <p class="section-desc">
            Click a companion to open the 3-button tray, click unread bubbles for messages, drag to toss them around, or right-click for quick actions.
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn" id="btn-ooda-toggle">${icon('eye', 14)} Ambient screen awareness</button>
          <button class="btn btn-primary" id="btn-push-unread">${icon('bell', 14)} Send test message</button>
          <button class="btn" id="btn-toggle-desktop-overlay">${icon('layers', 14)} Show / hide desktop overlay</button>
        </div>
      </div>

      <div class="ooda-status-strip" id="ooda-hud-strip">
        <span style="font-size:12px;">
          <strong>Screen awareness:</strong>
          <span id="ooda-status-text" style="color:var(--text-secondary);">Off &mdash; turn on to let companions notice when you switch apps or windows</span>
        </span>
        <span class="pill-badge" id="stage-sync-mode-badge">Syncing stage...</span>
      </div>

      <div class="inline-overlay-stage" id="hub-inline-stage"></div>
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:12px;font-size:12px;color:var(--text-secondary);">
        <span>On desktop: <strong>${status.companion_count}</strong> &middot; Library: <strong>${status.catalog_count} companions</strong></span>
        <span>Hover for name &middot; Click for 3-button tray &middot; Right-click for shortcuts</span>
      </div>
    </section>
  `;

  const stageEl = container.querySelector('#hub-inline-stage');
  const oodaBtn = container.querySelector('#btn-ooda-toggle');
  const oodaText = container.querySelector('#ooda-status-text');
  const syncBadge = container.querySelector('#stage-sync-mode-badge');

  const ctrl = new OverlayStageController(stageEl, {
    isDesktopOverlayWindow: false,
    onOodaState: (st) => {
      if (!oodaText || !oodaBtn) return;
      oodaBtn.classList.toggle('btn-primary', st.enabled);
      oodaBtn.innerHTML = `${icon('eye', 14)} ${st.enabled ? 'Screen awareness on' : 'Ambient screen awareness'}`;
      oodaText.textContent = st.enabled
        ? `${st.isAfkDormant ? 'Resting while away' : `Checking every ${st.intervalSecs}s`} · ${st.observationsSent} updates noticed`
        : 'Off — turn on to let companions notice when you switch apps or windows';
    },
  });
  await ctrl.start();

  const updateSyncBadge = () => {
    if (!syncBadge) return;
    if (ctrl.isObserverMode()) {
      syncBadge.textContent = 'Synced with desktop overlay';
      syncBadge.className = 'pill-badge emerald';
    } else {
      syncBadge.textContent = `Live preview (${ctrl.targetFps} FPS)`;
      syncBadge.className = 'pill-badge';
    }
  };
  updateSyncBadge();
  const badgeTimer = setInterval(updateSyncBadge, 1000);

  if (activeStageCleanupRef) {
    activeStageCleanupRef.current = () => {
      clearInterval(badgeTimer);
      ctrl.stop();
    };
  }

  oodaBtn.addEventListener('click', async () => {
    const next = !ctrl.ooda.enabled;
    const consent = window.ghostHost?.setSensoryConsent;
    if (next && consent) {
      oodaBtn.disabled = true;
      try {
        if (!await consent('observe', true)) return showToast('Screen observation cancelled.');
        if (!oodaBtn.isConnected) return consent('observe', false);
      } finally {
        oodaBtn.disabled = false;
      }
    }
    ctrl.ooda.setEnabled(next);
    showToast(next ? 'True AI OODA Loop enabled (5-60s adaptive)' : 'True AI OODA Loop paused');
  });

  container.querySelector('#btn-push-unread').addEventListener('click', async () => {
    const res = await callRpc('ui.push_message', {
      companion_id: 1,
      message: 'Hey! Just checking in from your desktop — click my notification bubble anytime to read or reply!',
    });
    showToast(`Message sent (${res.unread_count} unread)`);
  });

  container.querySelector('#btn-toggle-desktop-overlay').addEventListener('click', async () => {
    if (window.ghostHost?.toggleOverlay) {
      const r = await window.ghostHost.toggleOverlay();
      updateSyncBadge();
      showToast(`Frameless Desktop Overlay Window: ${r.visible ? 'Visible' : 'Hidden'}`);
    } else {
      showToast('Inline stage active (run via npm start in apps/desktop for transparent OS window)');
    }
  });
}
