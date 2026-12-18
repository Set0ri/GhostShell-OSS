/**
 * GhostNShell 2.0 — Shell UI Feel & Motion Rig Orchestrator (`stage_app.js`)
 *
 * Connects:
 * - `RigFsmCoordinator` (`fsm.js`)
 * - `resolveShellChromeLayout` (`spatial_solver.js`)
 * - `RigCompanionActor` 60 FPS zero-moonwalk physics (`kinematics.js`)
 * - Modular Shell UI Views (`notification_bubble.js`, `speech_and_hover.js`,
 *   `rail_and_tray.js`, `talk_bar.js`, `context_menu.js`, `rig_inspector.js`)
 * - Live CSS Motion Token injection + Preset CRUD + SSE Hot-Reload (`api_client.js`)
 */

import {
  CHAT_FREQ_PRESETS,
  DEFAULT_MOTION_TOKENS,
  PROACTIVE_COMPANION_MESSAGES,
  SAMPLE_SPEECH_LINES,
  SAMPLE_UNREAD_SNIPPETS,
  SHELL_FPS_PRESETS,
  SHELL_SCALE_PRESETS,
  SHELL_SIZE_3_PRESETS,
} from './types.js';
import { icon } from './icons.js';
import {
  StageCollectibleManager,
  TREAT_CYCLE_ORDER,
  normalizeCollectibleType,
} from './collectibles.js';
import { RigFsmCoordinator } from './fsm.js';
import { spriteTransform } from '../../../alternate/renderer/js/sprite_orientation.js';
import { createSafeViewport, resolveShellChromeLayout } from './spatial_solver.js';
import { RigCompanionActor } from './kinematics.js';
import { CanvasSpritePlayer } from './sprite_player.js';
import {
  activatePreset,
  connectHotReloadStream,
  createPreset,
  deletePreset,
  fetchRigAssets,
  fetchRigHealth,
  listPresets,
  sendRigChat,
  updatePreset,
} from './api_client.js';
import { NotificationBubbleView } from './components/notification_bubble.js';
import { SpeechAndHoverView } from './components/speech_and_hover.js';
import { RailAndTrayView } from './components/rail_and_tray.js';
import { TalkBarView } from './components/talk_bar.js';
import { ContextMenuView } from './components/context_menu.js';
import { RigInspectorView } from './components/rig_inspector.js';

const THEMES = ['obsidian', 'google_light', 'aurora', 'sakura'];
const HOVER_MODAL_STORAGE_KEY = 'ghostnshell.shell_ui_rig.hover_modal_enabled';
const DND_STORAGE_KEY = 'ghostnshell.shell_ui_rig.do_not_disturb';
const HIDE_CHAT_BUBBLE_STORAGE_KEY = 'ghostnshell.shell_ui_rig.hide_chat_bubble';
const THEME_FRIENDLY_LABELS = Object.freeze({
  obsidian: 'Obsidian',
  google_light: 'Alabaster',
  aurora: 'Aurora',
  sakura: 'Sakura',
});
const VOICE_DEMO_UTTERANCES = Object.freeze([
  'Drop pirate meat',
  'Do a spring jump',
  'Drop a gold coin',
  'Drop sweet cake',
]);

function buildFallbackAvatarSvg(accent = '#6366f1', label = 'G') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
    <defs>
      <radialGradient id="g" cx="50%" cy="38%" r="58%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#1e293b" stop-opacity="0.92"/>
      </radialGradient>
    </defs>
    <path d="M34 114 C34 62, 42 26, 64 26 C86 26, 94 62, 94 114 C82 104, 74 114, 64 106 C54 114, 46 104, 34 114 Z" fill="url(#g)"/>
    <circle cx="53" cy="58" r="5" fill="#ffffff"/>
    <circle cx="75" cy="58" r="5" fill="#ffffff"/>
    <text x="64" y="90" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="700" opacity="0.8">${label.slice(0, 2).toUpperCase()}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export class ShellUiRigApp {
  constructor() {
    this.viewportFrameEl = /** @type {HTMLElement} */ (document.getElementById('rigViewportFrame'));
    this.stageEl = /** @type {HTMLElement} */ (document.getElementById('rigStageCanvas'));
    this.chromeLayerEl = /** @type {HTMLElement} */ (document.getElementById('rigChromeLayer'));
    this.debugLayerEl = /** @type {HTMLElement} */ (document.getElementById('rigDebugLayer'));
    this.dropZoneEl = /** @type {HTMLElement} */ (document.getElementById('rigDropDismissTarget'));
    this.mobileImeEl = /** @type {HTMLElement} */ (document.getElementById('rigMobileKeyboard'));
    this.toastStackEl = /** @type {HTMLElement} */ (document.getElementById('rigToastStack'));

    this.coordinator = new RigFsmCoordinator();
    /** @type {Map<number, { actor: RigCompanionActor, dom: any, streamAbort: AbortController | null, streamTimer: any, clipTimer?: number | null, popcornUntilMs: number }>} */
    this.entities = new Map();
    this.focusedCompanionId = 1;
    this.nextId = 1;

    /** @type {'desktop' | 'mobile_portrait' | 'mobile_landscape'} */
    this.viewportMode = 'desktop';
    this.imeOpen = false;
    this.debugOverlayOn = false;
    this.themeIdx = 0;

    this.tokens = { ...DEFAULT_MOTION_TOKENS };
    this.presetStore = null;
    this.assetCatalog = { featured: [], shells: {}, eat_popcorn: null };

    this.pointerDragSession = null;
    this.lastPointerClient = { x: -9999, y: -9999, active: false };
    this.unreadSnippetCursor = 0;
    this.chatFreqElapsedSec = 0;
    this.lastFrameMs = performance.now();
    this.voiceOwner = null;
    this.speechRecSession = null;
    this.voiceFallbackTimer = null;
    this.voiceDemoCursor = 0;
    this.ctxTreatCursor = 0;

    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        this.lastPointerClient.x = e.clientX;
        this.lastPointerClient.y = e.clientY;
        this.lastPointerClient.active = true;
      },
      { passive: true }
    );
    window.addEventListener('blur', () => {
      this.lastPointerClient.active = false;
    });
    document.addEventListener('mouseleave', () => {
      this.lastPointerClient.active = false;
    });

    this.collectibles = new StageCollectibleManager(this.stageEl, ({ item, winnerId }) => {
      const ent = this.entities.get(winnerId);
      if (!ent) return;
      ent.actor.triggerExplicitAction(item.def.actionPose || 'cheer', 2400, false);
      ent.actor.impulseScaleY = 1.14;
      ent.actor.impulseScaleX = 0.88;
      if (!this.tokens.doNotDisturb && !this.tokens.hideChatBubble) {
        const lines = item.def.reactionLines || [`*claims ${item.def.label}!*`];
        const line = lines[Math.floor(Math.random() * lines.length)];
        ent.dom.speechHoverView.showSpeech(line, false, false);
      }
      this.syncNow();
    });

    this.contextMenu = new ContextMenuView(this.chromeLayerEl, (compId, cmd) => {
      this.executeCompanionCommand(compId, cmd);
    });

    this.inspector = new RigInspectorView(
      /** @type {HTMLElement} */ (document.getElementById('rigTopBarMount')),
      /** @type {HTMLElement} */ (document.getElementById('rigDrawerMount')),
      this.createInspectorHandlers()
    );
  }

  async init() {
    document.documentElement.setAttribute('data-theme', THEMES[this.themeIdx]);
    this.applyMotionTokensToCss();

    const [health, assets, presets] = await Promise.all([
      fetchRigHealth(),
      fetchRigAssets(),
      listPresets(),
    ]);

    this.assetCatalog = assets;
    this.presetStore = presets;
    const activePreset =
      presets.presets.find((p) => p.id === presets.activePresetId) || presets.presets[0];
    if (activePreset?.tokens) {
      this.tokens = { ...this.tokens, ...activePreset.tokens };
      this.applyMotionTokensToCss();
    }
    try {
      const savedHoverPref = localStorage.getItem(HOVER_MODAL_STORAGE_KEY);
      if (savedHoverPref === 'false' || savedHoverPref === 'true') {
        this.tokens.hoverModalEnabled = savedHoverPref === 'true';
      }
      const savedDndPref = localStorage.getItem(DND_STORAGE_KEY);
      if (savedDndPref === 'false' || savedDndPref === 'true') {
        this.tokens.doNotDisturb = savedDndPref === 'true';
      }
      const savedHideBubblePref = localStorage.getItem(HIDE_CHAT_BUBBLE_STORAGE_KEY);
      if (savedHideBubblePref === 'false' || savedHideBubblePref === 'true') {
        this.tokens.hideChatBubble = savedHideBubblePref === 'true';
      }
    } catch (_) {}
    this.coordinator.setDoNotDisturb(Boolean(this.tokens.doNotDisturb));
    this.coordinator.setHideChatBubble(Boolean(this.tokens.hideChatBubble));

    this.inspector.setConnectionInfo({ connected: true, lanUrls: health.lanUrls || [] });
    this.inspector.populatePresets(this.presetStore);
    this.inspector.syncTokenSliders(this.tokens);

    const featured = this.assetCatalog.featured?.length
      ? this.assetCatalog.featured
      : [{ id: 'ghostshell', name: 'GhostShell', archetype: 'Mech Pilot', accent: '#14b8a6' }];

    this.inspector.populateShellList(featured, featured[0].id);
    this.spawnCompanion(featured[0], 0.42);

    this.bindStageEvents();
    connectHotReloadStream((st) => {
      this.inspector.setConnectionInfo({ connected: st.connected, lanUrls: health.lanUrls || [] });
      if (st.lastEvent) this.showToast(st.lastEvent);
    });

    requestAnimationFrame((t) => this.loop(t));
  }

  applyMotionTokensToCss() {
    const root = document.documentElement.style;
    const over = Number(this.tokens.springOvershoot) || 1.32;
    const uiSc = Math.max(0.7, Math.min(1.5, Number(this.tokens.uiScale) || 1.0));
    const notifSc = Math.max(0.6, Math.min(1.75, Number(this.tokens.notifScale) || 1.0));
    root.setProperty('--dur-enter', `${this.tokens.enterMs}ms`);
    root.setProperty('--dur-exit', `${this.tokens.exitMs}ms`);
    root.setProperty('--dur-morph', `${this.tokens.morphMs}ms`);
    root.setProperty('--stagger-step', `${this.tokens.staggerMs}ms`);
    root.setProperty('--ease-spring-live', `cubic-bezier(0.28, ${over.toFixed(2)}, 0.48, 1)`);
    root.setProperty('--glass-blur-live', `blur(${this.tokens.glassBlurPx}px) saturate(128%)`);
    root.setProperty('--surface-alpha-live', String(this.tokens.surfaceAlpha));
    root.setProperty('--ui-scale-live', uiSc.toFixed(3));
    root.setProperty('--notif-scale-live', notifSc.toFixed(3));
  }

  applyShellScaleToActors(scale) {
    const clamped = Number(Math.max(0.25, Math.min(2.2, Number(scale) || 1.0)).toFixed(2));
    this.tokens.shellScale = clamped;
    const vp = this.getSafeViewport();
    for (const { actor } of this.entities.values()) {
      actor.scale = clamped;
      const px = actor.getPixelSize();
      const half = px * 0.5;
      actor.x = Math.max(vp.safeLeft + half, Math.min(vp.safeRight - half, actor.x));
      actor.y = Math.min(vp.safeBottom, Math.max(vp.safeTop + px, actor.y));
    }
  }

  getSafeViewport() {
    const rect = this.stageEl.getBoundingClientRect();
    const isMobile = this.viewportMode !== 'desktop';
    const imeHeight = isMobile && this.imeOpen
      ? (this.viewportMode === 'mobile_landscape' ? 165 : 276)
      : 0;
    const taskbarHeight = this.viewportMode === 'desktop' ? 46 : 0;
    const stageW = rect.width || window.innerWidth;
    const rightInset =
      this.viewportMode === 'desktop' &&
      this.inspector?.drawerOpen &&
      !this.inspector?.pureStageMode &&
      stageW >= 920
        ? 364
        : 0;

    return createSafeViewport({
      width: stageW,
      height: rect.height || window.innerHeight,
      mode: this.viewportMode,
      taskbarHeight,
      imeHeight,
      rightInset,
    });
  }

  toStageCoords(clientX, clientY) {
    const rect = this.stageEl.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  /**
   * Checks whether the last known desktop cursor lies inside the companion's hit halo
   * or the active Combined Hover + Notification Pill (bridging the 7px overhead gap cleanly,
   * including when the cursor rests completely stationary after the standalone bubble morphs).
   * @param {HTMLElement} hitHaloEl
   * @param {HTMLElement} hoverEl
   */
  isClientPointInCombinedHoverZone(hitHaloEl, hoverEl) {
    if (!this.lastPointerClient.active) return false;
    const { x, y } = this.lastPointerClient;
    const rHalo = hitHaloEl.getBoundingClientRect();
    if (
      rHalo.width > 0 &&
      x >= rHalo.left - 4 &&
      x <= rHalo.right + 4 &&
      y >= rHalo.top - 5 &&
      y <= rHalo.bottom + 4
    ) {
      return true;
    }
    const rHover = hoverEl.getBoundingClientRect();
    if (
      rHover.width > 0 &&
      x >= rHover.left - 4 &&
      x <= rHover.right + 4 &&
      y >= rHover.top - 4 &&
      y <= rHover.bottom + 6
    ) {
      return true;
    }
    return false;
  }

  spawnCompanion(meta, normX = 0.45) {
    const id = this.nextId++;
    const vp = this.getSafeViewport();
    const x = Math.round(vp.safeLeft + (vp.safeRight - vp.safeLeft) * normX);
    const y = vp.safeBottom;

    const actor = new RigCompanionActor({
      id,
      shellId: meta.id,
      name: meta.name,
      archetype: meta.archetype,
      accent: meta.accent,
      x,
      y,
      scale: Number(this.tokens.shellScale) || (this.viewportMode === 'desktop' ? 1.0 : 0.86),
    });
    const fsm = this.coordinator.ensure(id);

    // Build Companion Actor DOM (`L0` + `L1a` + `L1b`)
    const rootEl = document.createElement('div');
    rootEl.className = 'companion-actor';
    rootEl.dataset.companionId = String(id);
    rootEl.style.left = '0px';
    rootEl.style.top = '0px';

    const hitHaloEl = document.createElement('div');
    hitHaloEl.className = 'companion-hit-halo';

    const floorPoolEl = document.createElement('div');
    floorPoolEl.className = 'companion-floor-pool';
    floorPoolEl.style.background = `radial-gradient(ellipse at center, ${meta.accent}55 0%, transparent 76%)`;

    const shadowEl = document.createElement('div');
    shadowEl.className = 'companion-contact-shadow';

    const spritePlayer = new CanvasSpritePlayer({ accent: meta.accent, name: meta.name });
    spritePlayer.primeBundle(
      meta.id,
      this.assetCatalog.shells?.[meta.id]?.bundle,
      meta.accent,
      meta.name
    );
    const spriteEl = spritePlayer.canvas;

    const popcornPropEl = document.createElement('div');
    popcornPropEl.className = 'companion-prop-overlay';
    const popcornUrl = this.assetCatalog.eat_popcorn?.gif_url || this.assetCatalog.eat_popcorn?.preview_url || '';
    if (popcornUrl) {
      popcornPropEl.innerHTML = `<img src="${popcornUrl}" alt="Popcorn" />`;
    } else {
      popcornPropEl.innerHTML = `<span class="prop-icon-fallback">${icon('popcorn', 20)}</span>`;
    }

    const openUnreadMessageModal = () => {
      this.focusedCompanionId = id;
      this.coordinator.enforceSingleActiveCompanion(id);
      const unreadPreview = fsm.latestUnreadPreview || 'Hey! Ready whenever you are.';
      fsm.acknowledgeUnreadToMessage();
      const ent = this.entities.get(id);
      if (ent) {
        ent.combinedHoverHoldUntilMs = 0;
        ent.wasCombinedHoverVisible = false;
      }
      speechHoverView.showSpeech(unreadPreview, false, true);
      this.syncNow();
    };

    const speechHoverView = new SpeechAndHoverView(this.chromeLayerEl, {
      onReplyExpandClick: () => {
        this.focusedCompanionId = id;
        this.coordinator.enforceSingleActiveCompanion(id);
        fsm.openTalkBar();
        if (this.viewportMode !== 'desktop') this.setImeOpen(true);
        this.syncNow();
      },
      onNotifPillClick: openUnreadMessageModal,
      onSpeechDismiss: () => {
        this.syncNow();
      },
    });

    const notifView = new NotificationBubbleView({
      onBubbleClick: openUnreadMessageModal,
      onHoverChange: (hovered, ev) => {
        const ent = this.entities.get(id);
        if (hovered) {
          if (ev && Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY)) {
            this.lastPointerClient.x = ev.clientX;
            this.lastPointerClient.y = ev.clientY;
            this.lastPointerClient.active = true;
          }
          if (ent) {
            ent.actor.onPointerHoverEnter();
            ent.hoverHoldUntilMs = Date.now() + 200;
            ent.combinedHoverHoldUntilMs = Date.now() + 180;
          }
          this.coordinator.ensure(id).setHovered(true);
        } else if (ent) {
          ent.combinedHoverHoldUntilMs = Date.now() + 140;
        }
      },
      onWakeClick: () => {
        this.wakeCompanion(id);
        this.syncNow();
      },
    });

    const railTrayView = new RailAndTrayView(this.chromeLayerEl, {
      onRailSelect: (action) => {
        this.focusedCompanionId = id;
        this.coordinator.enforceSingleActiveCompanion(id);
        const hadUnreadForTalk = action === 'talk' && fsm.unreadCount > 0;
        const pendingUnreadPreview = hadUnreadForTalk
          ? (fsm.latestUnreadPreview || 'Hey! Ready whenever you are.')
          : '';
        fsm.onRailAction(action, Date.now());
        if (hadUnreadForTalk) {
          speechHoverView.showSpeech(pendingUnreadPreview, false, true);
        }
        if (action === 'talk' && fsm.chatOpen && this.viewportMode !== 'desktop') {
          this.setImeOpen(true);
        }
        this.syncNow();
      },
      onTrayCommand: (cmd, payload) => {
        this.executeCompanionCommand(id, cmd, payload);
        this.syncNow();
      },
    });

    const talkBarView = new TalkBarView(this.chromeLayerEl, {
      onSubmitMessage: (text, attachment) => this.handleChatSubmit(id, text, attachment),
      onAbortStream: () => this.abortActiveStream(id),
      onDraftChange: (draft) => {
        fsm.draftText = draft;
      },
      onToggleCompact: (compact) => {
        fsm.talkCompact = compact;
      },
      onClose: () => {
        this.stopActiveVoiceSession(id, false);
        fsm.chatOpen = false;
        fsm.talkCompact = false;
        if (this.viewportMode !== 'desktop') {
          this.setImeOpen(false);
        }
        this.syncNow();
      },
      onToggleMic: () => {
        this.toggleVoiceRecognition(id);
      },
      onInputFocusChange: (focused) => {
        if (this.viewportMode !== 'desktop' && focused) {
          this.setImeOpen(true);
        }
      },
      getKnownCompanions: () => this.getKnownCompanionsForAutocomplete(),
    });

    rootEl.append(
      hitHaloEl,
      floorPoolEl,
      shadowEl,
      spriteEl,
      popcornPropEl,
      notifView.el,
      notifView.snoozeEl
    );
    this.stageEl.appendChild(rootEl);

    this.bindCompanionPointerHandlers(id, rootEl, hitHaloEl, speechHoverView);

    this.entities.set(id, {
      actor,
      dom: {
        rootEl,
        hitHaloEl,
        floorPoolEl,
        shadowEl,
        spriteEl,
        spritePlayer,
        popcornPropEl,
        notifView,
        speechHoverView,
        railTrayView,
        talkBarView,
      },
      streamAbort: null,
      streamTimer: null,
      popcornUntilMs: 0,
      hoverHoldUntilMs: 0,
      combinedHoverHoldUntilMs: 0,
      wasCombinedHoverVisible: false,
    });
    this.focusedCompanionId = id;
    return id;
  }

  bindCompanionPointerHandlers(id, rootEl, hitHaloEl, speechHoverView) {
    let longPressTimer = null;

    hitHaloEl.addEventListener('pointerenter', (e) => {
      const now = Date.now();
      if (e.pointerType !== 'touch') {
        const ent = this.entities.get(id);
        if (ent) {
          ent.actor.onPointerHoverEnter();
          ent.hoverHoldUntilMs = now + 180;
        }
        this.coordinator.ensure(id).setHovered(true);
      }
      speechHoverView.onActorPointerEnter(now, e.pointerType);
    });
    hitHaloEl.addEventListener('pointerleave', () => {
      const ent = this.entities.get(id);
      if (ent) {
        ent.hoverHoldUntilMs = Date.now() + 180;
      }
      speechHoverView.onActorPointerLeave();
    });

    hitHaloEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const ent = this.entities.get(id);
      if (!ent) return;
      this.focusedCompanionId = id;
      const pt = this.toStageCoords(e.clientX, e.clientY);
      this.contextMenu.open({
        companionId: id,
        name: ent.actor.name,
        totalCompanions: this.entities.size,
        stageX: pt.x,
        stageY: pt.y,
        safeViewport: this.getSafeViewport(),
        hoverModalEnabled: this.tokens.hoverModalEnabled !== false,
        doNotDisturb: Boolean(this.tokens.doNotDisturb),
        isSnoozed: ent.actor.isSnoozed,
      });
    });

    hitHaloEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;

      const ent = this.entities.get(id);
      if (!ent) return;

      e.preventDefault();
      e.stopPropagation();
      this.contextMenu.close();
      this.focusedCompanionId = id;

      const fsm = this.coordinator.ensure(id);
      const pt = this.toStageCoords(e.clientX, e.clientY);

      fsm.onPointerDown(pt.x, pt.y);
      ent.actor.haltForUserAttention(false);

      if (e.pointerType === 'touch') {
        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(() => {
          if (!fsm.isDragging) {
            fsm.pointerDownPos = null;
            this.pointerDragSession = null;
            this.contextMenu.open({
              companionId: id,
              name: ent.actor.name,
              totalCompanions: this.entities.size,
              stageX: pt.x,
              stageY: pt.y,
              safeViewport: this.getSafeViewport(),
              hoverModalEnabled: this.tokens.hoverModalEnabled !== false,
              doNotDisturb: Boolean(this.tokens.doNotDisturb),
              isSnoozed: ent.actor.isSnoozed,
            });
          }
        }, 480);
      }

      if (ent.actor.isPinned) {
        this.pointerDragSession = { id, pinnedClickOnly: true };
        return;
      }

      try {
        hitHaloEl.setPointerCapture(e.pointerId);
      } catch (_) {}

      const now = performance.now();
      this.pointerDragSession = {
        id,
        pinnedClickOnly: false,
        offsetX: ent.actor.x - pt.x,
        offsetY: ent.actor.y - pt.y,
        lastX: pt.x,
        lastY: pt.y,
        lastT: now,
        startedMs: Date.now(),
        velSamples: [],
      };
    });

    hitHaloEl.addEventListener('pointermove', (e) => {
      if (!this.pointerDragSession || this.pointerDragSession.id !== id) return;
      if (this.pointerDragSession.pinnedClickOnly) return;

      const ent = this.entities.get(id);
      if (!ent) return;
      const fsm = this.coordinator.ensure(id);
      const pt = this.toStageCoords(e.clientX, e.clientY);
      const nowMs = Date.now();
      const perfNow = performance.now();

      const res = fsm.onPointerMove(pt.x, pt.y, this.tokens.dragThresholdPx, nowMs);
      if (res.enteredDrag) {
        clearTimeout(longPressTimer);
        if (ent.actor.isSnoozed) {
          this.wakeCompanion(id, { silentToast: true });
        }
        ent.dom.speechHoverView.clearSpeech();
        ent.dom.speechHoverView.onActorPointerLeave();
        rootEl.classList.add('is-dragging');
        ent.actor.surfaceMode = 'dragged';
      }

      if (res.isDragging) {
        const dt = Math.max(0.006, (perfNow - this.pointerDragSession.lastT) / 1000);
        const vx = (pt.x - this.pointerDragSession.lastX) / dt;
        const vy = (pt.y - this.pointerDragSession.lastY) / dt;
        this.pointerDragSession.velSamples.push({ vx, vy, t: perfNow });
        if (this.pointerDragSession.velSamples.length > 6) {
          this.pointerDragSession.velSamples.shift();
        }
        this.pointerDragSession.lastX = pt.x;
        this.pointerDragSession.lastY = pt.y;
        this.pointerDragSession.lastT = perfNow;

        const vp = this.getSafeViewport();
        const halfW = ent.actor.getPixelSize() * 0.5;
        ent.actor.x = Math.max(vp.safeLeft + halfW, Math.min(vp.safeRight - halfW, pt.x + this.pointerDragSession.offsetX));
        ent.actor.y = Math.max(vp.safeTop + ent.actor.getPixelSize() * 0.65, Math.min(vp.safeBottom + 36, pt.y + this.pointerDragSession.offsetY));
        if (Math.abs(vx) > 25) {
          ent.actor.facingLeft = vx < 0;
        }

        const dragAgeMs = nowMs - this.pointerDragSession.startedMs;
        const inLowerHalf = pt.y > vp.height * 0.45;
        const showDropZone = dragAgeMs > 120 || inLowerHalf;
        const armed = this.isClientPointInDismissZone(e.clientX, e.clientY);
        this.dropZoneEl.classList.toggle('is-visible', showDropZone);
        this.dropZoneEl.classList.toggle('is-armed', showDropZone && armed);
      }
    });

    const finishPointer = (e, isCancel = false) => {
      clearTimeout(longPressTimer);
      if (!this.pointerDragSession || this.pointerDragSession.id !== id) return;
      const session = this.pointerDragSession;
      this.pointerDragSession = null;

      const ent = this.entities.get(id);
      if (!ent) return;
      const fsm = this.coordinator.ensure(id);
      rootEl.classList.remove('is-dragging');
      this.dropZoneEl.classList.remove('is-visible', 'is-armed');

      try {
        if (hitHaloEl.hasPointerCapture(e.pointerId)) {
          hitHaloEl.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}

      const wasDragging = fsm.isDragging;
      if (!wasDragging && ent.actor.isSnoozed) {
        // Clicking a sleeping companion purely wakes it into default autonomous behavior (no tray/modal opens!)
        fsm.cancelPointerSession();
        this.wakeCompanion(id);
        this.syncNow();
        return;
      }

      const pendingUnreadPreview = fsm.unreadCount > 0 ? fsm.latestUnreadPreview : '';
      const eventOut = fsm.onPointerUp(Date.now());

      if (wasDragging) {
        if (!isCancel && this.isClientPointInDismissZone(e.clientX, e.clientY)) {
          this.despawnCompanion(id, true);
          return;
        }
        const recent = session.velSamples.filter((s) => performance.now() - s.t < 140);
        let flingVx = 0;
        let flingVy = 0;
        if (!isCancel && recent.length > 0) {
          flingVx = recent.reduce((acc, s) => acc + s.vx, 0) / recent.length;
          flingVy = recent.reduce((acc, s) => acc + s.vy, 0) / recent.length;
        }
        ent.actor.vx = Math.max(-1350, Math.min(1350, flingVx * 0.48));
        ent.actor.vy = Math.max(-1350, Math.min(1350, flingVy * 0.48));
        ent.actor.surfaceMode = 'airborne';
        return;
      }

      if (
        eventOut === 'tray_opened' ||
        eventOut === 'switched_to_tray' ||
        eventOut === 'chat_opened' ||
        eventOut === 'message_opened'
      ) {
        this.coordinator.enforceSingleActiveCompanion(id);
        for (const [cid, otherEnt] of this.entities.entries()) {
          if (cid !== id && !otherEnt.streamAbort) {
            otherEnt.dom.speechHoverView.clearSpeech();
          }
        }
      }

      if (eventOut === 'switched_to_tray') {
        // Flow 1 (1-Click Mode Switch): Input + Message both close together & 3-Button Tray opens immediately
        this.stopActiveVoiceSession(id, false);
        if (ent.streamAbort) {
          this.abortActiveStream(id);
        }
        ent.dom.speechHoverView.clearSpeech();
        if (this.viewportMode !== 'desktop') {
          this.setImeOpen(false);
        }
      } else if (eventOut === 'ui_closed') {
        // Closing an open 3-Button Tray / Expanded Tray returns cleanly to pure Ambient Idle
        this.stopActiveVoiceSession(id, false);
        if (!ent.streamAbort) {
          ent.dom.speechHoverView.clearSpeech();
        }
      } else if (eventOut === 'tray_opened') {
        // Variant B: when opening the 3-Button Tray alongside a standalone Speech Message,
        // refresh its reading grace so both stay comfortably readable side-by-side!
        if (ent.dom.speechHoverView.hasActiveBubble()) {
          ent.dom.speechHoverView.extendReadingGrace(6500);
        }
      }

      if ((eventOut === 'chat_opened' || eventOut === 'message_opened') && pendingUnreadPreview) {
        ent.dom.speechHoverView.showSpeech(pendingUnreadPreview, false, true);
      }
      this.syncNow();
    };

    hitHaloEl.addEventListener('pointerup', (e) => finishPointer(e, false));
    hitHaloEl.addEventListener('pointercancel', (e) => finishPointer(e, true));
  }

  isClientPointInDismissZone(clientX, clientY) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
    const rect = this.dropZoneEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const hitRadius = Math.max(rect.width, rect.height) * 0.5 + 12;
    return Math.hypot(clientX - cx, clientY - cy) <= hitRadius;
  }

  bindStageEvents() {
    // Clicking empty stage background simulates clicking outside / into work
    this.stageEl.addEventListener('pointerdown', (e) => {
      if (e.target === this.stageEl || e.target?.classList?.contains('stage-desktop-hints')) {
        this.contextMenu.close();
        this.coordinator.blurAll(Date.now());
        for (const [cid, ent] of this.entities.entries()) {
          const sm = this.coordinator.ensure(cid);
          if ((!sm.chatOpen || sm.talkCompact) && !ent.streamAbort) {
            ent.dom.speechHoverView.clearSpeech();
          }
        }
        if (this.viewportMode !== 'desktop') {
          this.setImeOpen(false);
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (this.contextMenu.handleScopedKeyDown(e)) return;

      const tag = String(document.activeElement?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        this.contextMenu.close();
        this.coordinator.escapeAll(Date.now());
        for (const [cid, ent] of this.entities.entries()) {
          this.stopActiveVoiceSession(cid, false);
          if (!ent.streamAbort) {
            ent.dom.speechHoverView.clearSpeech();
          }
        }
        if (this.viewportMode !== 'desktop') this.setImeOpen(false);
        this.syncNow();
        return;
      }

      if (!inInput && String(e.key || '').toLowerCase() === 'h') {
        this.inspector.setPureStageMode(!this.inspector.pureStageMode);
        if (this.inspector.pureStageMode) {
          this.showToast('Pure Stage mode — press H to show Rig HUD');
        }
      }
    });
  }

  /**
   * Transitions a companion into Deep Sleep / Snooze (`Zzz` for `4.8s`, then complete UI & notification silence).
   * @param {number} id
   * @param {number} [nowMs]
   */
  enterCompanionSnooze(id, nowMs = Date.now()) {
    const ent = this.entities.get(id);
    if (!ent) return;
    const { actor, dom } = ent;
    const fsm = this.coordinator.ensure(id);

    this.stopActiveVoiceSession(id, false);
    if (ent.streamAbort) {
      this.abortActiveStream(id);
    }
    this.stopClipPreview(id);
    fsm.screenShareActive = false;
    fsm.closeAllUi(nowMs, false);
    fsm.clearUnreadNotifications();
    dom.speechHoverView.clearSpeech();
    ent.popcornUntilMs = 0;
    ent.combinedHoverHoldUntilMs = 0;
    ent.wasCombinedHoverVisible = false;
    if (this.viewportMode !== 'desktop') {
      this.setImeOpen(false);
    }

    actor.enterSnooze(nowMs);
  }

  /**
   * Wakes a sleeping companion cleanly back into default autonomous behavior with all chrome closed.
   * @param {number} id
   * @param {{ silentToast?: boolean }} [opts]
   * @returns {boolean}
   */
  wakeCompanion(id, opts = {}) {
    const ent = this.entities.get(id);
    if (!ent || !ent.actor.isSnoozed) return false;
    const nowMs = Date.now();
    const fsm = this.coordinator.ensure(id);

    ent.actor.wakeFromSnooze(nowMs);
    fsm.closeAllUi(nowMs, false);
    ent.dom.speechHoverView.clearSpeech();
    this.chatFreqElapsedSec = 0;

    if (!opts.silentToast && !this.inspector.pureStageMode) {
      this.showToast(`${ent.actor.name} woke up`);
    }
    return true;
  }

  executeCompanionCommand(id, cmd, payload = {}) {
    const ent = this.entities.get(id);
    if (!ent) return;
    const { actor, dom } = ent;
    const fsm = this.coordinator.ensure(id);
    const nowMs = Date.now();

    if (
      actor.isSnoozed &&
      cmd !== 'snooze' &&
      cmd !== 'dismiss' &&
      cmd !== 'dismiss_all' &&
      cmd !== 'toggle_dnd' &&
      cmd !== 'toggle_hover_modal' &&
      cmd !== 'cycle_theme' &&
      cmd !== 'lighting' &&
      cmd !== 'set_scale' &&
      cmd !== 'set_fps' &&
      cmd !== 'set_chat_freq'
    ) {
      this.wakeCompanion(id, { silentToast: true });
    }

    switch (cmd) {
      case 'open_talk':
        this.coordinator.enforceSingleActiveCompanion(id);
        fsm.openTalkBar();
        break;
      case 'open_controls':
        this.coordinator.enforceSingleActiveCompanion(id);
        if (fsm.chatOpen) {
          this.stopActiveVoiceSession(id, false);
          if (ent.streamAbort) this.abortActiveStream(id);
          dom.speechHoverView.clearSpeech();
          if (this.viewportMode !== 'desktop') this.setImeOpen(false);
        }
        fsm.onRailAction('controls', nowMs);
        break;
      case 'open_vision':
        this.coordinator.enforceSingleActiveCompanion(id);
        if (fsm.chatOpen) {
          this.stopActiveVoiceSession(id, false);
          if (ent.streamAbort) this.abortActiveStream(id);
          dom.speechHoverView.clearSpeech();
          if (this.viewportMode !== 'desktop') this.setImeOpen(false);
        }
        fsm.onRailAction('vision', nowMs);
        break;
      case 'toggle_dnd':
        this.setDoNotDisturb(!this.tokens.doNotDisturb, true);
        break;
      case 'toggle_hover_modal':
        this.setHoverModalEnabled(this.tokens.hoverModalEnabled === false, true);
        break;
      case 'signature': {
        actor.isSnoozed = false;
        if (actor.shellId === 'ghostshell' || actor.shellId === 'ghostshell_ghost') {
          const nextShellId = actor.shellId === 'ghostshell' ? 'ghostshell_ghost' : 'ghostshell';
          const fallbackMeta =
            nextShellId === 'ghostshell'
              ? { id: 'ghostshell', name: 'GhostShell', archetype: 'Mech Pilot', accent: '#14b8a6' }
              : { id: 'ghostshell_ghost', name: 'Ghost (Unbound)', archetype: 'Pure Spirit', accent: '#a78bfa' };
          const meta = (this.assetCatalog.featured || []).find((s) => s.id === nextShellId) || fallbackMeta;
          actor.shellId = meta.id;
          actor.name = meta.name;
          actor.archetype = meta.archetype;
          actor.accent = meta.accent;
          dom.floorPoolEl.style.background = `radial-gradient(ellipse at center, ${meta.accent}55 0%, transparent 76%)`;
          dom.spritePlayer.primeBundle(
            meta.id,
            this.assetCatalog.shells?.[meta.id]?.bundle,
            meta.accent,
            meta.name
          );
          if (this.inspector?.shellSelectEl && id === this.focusedCompanionId) {
            this.inspector.shellSelectEl.value = meta.id;
          }
          actor.vy = -230;
          actor.surfaceMode = 'airborne';
          actor.impulseScaleY = 1.18;
          actor.impulseScaleX = 0.84;
          dom.spritePlayer.triggerOneShot('special');
          actor.triggerExplicitAction('special', 4000, false);
          if (!this.tokens.doNotDisturb) {
            dom.speechHoverView.showSpeech(
              nextShellId === 'ghostshell_ghost'
                ? '*ejects from mech chassis!* Pure spirit mode!'
                : '*magnetic mech armor locks in!* Systems green!',
              false
            );
          }
          this.showToast(`Signature Morph: ${meta.name}`);
        } else {
          actor.impulseScaleY = 1.14;
          actor.impulseScaleX = 0.88;
          dom.spritePlayer.triggerOneShot('special');
          actor.triggerExplicitAction('special', 4000, false);
          if (!this.tokens.doNotDisturb) {
            dom.speechHoverView.showSpeech(`*${actor.name} unleashes signature move!*`, false);
          }
        }
        break;
      }
      case 'walk':
        actor.isPinned = false;
        actor.isSnoozed = false;
        actor.triggerExplicitAction('walk', 4800, true);
        fsm.onLocomotionTriggered(nowMs);
        break;
      case 'climb':
        actor.isPinned = false;
        actor.isSnoozed = false;
        actor.triggerExplicitAction('climb', 5200, true);
        fsm.onLocomotionTriggered(nowMs);
        break;
      case 'jump':
        actor.isPinned = false;
        actor.isSnoozed = false;
        actor.triggerExplicitAction('jump', 1200, false);
        break;
      case 'drop_treat': {
        actor.isSnoozed = false;
        const chosenType =
          payload.itemType || TREAT_CYCLE_ORDER[this.ctxTreatCursor++ % TREAT_CYCLE_ORDER.length];
        const spawned = this.collectibles.spawn(
          chosenType,
          this.getSafeViewport(),
          actor.x,
          actor.lightingEnabled
        );
        if (actor.isPinned) {
          spawned.x = actor.x;
          spawned.vx = 0;
        }
        this.showToast(`Dropped ${spawned.def.label}`);
        break;
      }
      case 'popcorn':
        ent.popcornUntilMs = nowMs + 4800;
        actor.triggerExplicitAction('cheer', 4800, false);
        if (!this.tokens.doNotDisturb) {
          dom.speechHoverView.showSpeech('*shares warm buttery popcorn*', false);
        }
        break;
      case 'pin':
        actor.isPinned = !actor.isPinned;
        this.showToast(actor.isPinned ? `${actor.name} pinned in place` : `${actor.name} unpinned`);
        break;
      case 'snooze':
        if (actor.isSnoozed) {
          this.wakeCompanion(id);
        } else {
          this.enterCompanionSnooze(id, nowMs);
        }
        break;
      case 'wake':
        this.wakeCompanion(id);
        break;
      case 'center': {
        const vp = this.getSafeViewport();
        actor.isPinned = false;
        actor.isSnoozed = false;
        actor.surfaceMode = 'floor';
        actor.x = Math.round((vp.safeLeft + vp.safeRight) * 0.5);
        actor.y = vp.safeBottom;
        fsm.onLocomotionTriggered(nowMs);
        this.showToast(`${actor.name} centered on stage`);
        break;
      }
      case 'lighting':
        actor.lightingEnabled = !actor.lightingEnabled;
        for (const item of this.collectibles.items.values()) {
          item.el.classList.toggle('no-glow', !actor.lightingEnabled);
        }
        this.showToast(actor.lightingEnabled ? 'Living Light ON' : 'Living Light OFF');
        break;
      case 'cycle_theme': {
        this.themeIdx = (this.themeIdx + 1) % THEMES.length;
        const nextTheme = THEMES[this.themeIdx];
        document.documentElement.setAttribute('data-theme', nextTheme);
        this.showToast(`Theme: ${THEME_FRIENDLY_LABELS[nextTheme] || nextTheme}`);
        break;
      }
      case 'set_scale': {
        const nextScale = Number(Math.max(0.25, Math.min(2.2, Number(payload.scale) || 1.0)).toFixed(2));
        actor.scale = nextScale;
        this.tokens.shellScale = nextScale;
        const vp = this.getSafeViewport();
        const px = actor.getPixelSize();
        const half = px * 0.5;
        actor.x = Math.max(vp.safeLeft + half, Math.min(vp.safeRight - half, actor.x));
        actor.y = Math.min(vp.safeBottom, Math.max(vp.safeTop + px, actor.y));
        this.inspector.syncTokenSliders(this.tokens);
        if (payload.presetLabel) {
          this.showToast(`Size: ${payload.presetLabel}`);
        }
        break;
      }
      case 'set_fps': {
        const fps = Math.max(1, Math.min(60, Math.round(Number(payload.fps) || 24)));
        this.tokens.shellFps = fps;
        this.inspector.syncTokenSliders(this.tokens);
        break;
      }
      case 'set_chat_freq': {
        this.setChatMessageFrequency(payload.sec, false);
        break;
      }
      case 'bench_action': {
        const act = String(payload.action || 'idle');
        if (act === 'eat_popcorn') ent.popcornUntilMs = nowMs + 4800;
        const isLoco = ['walk', 'run', 'dash', 'climb', 'ceiling', 'crawl'].includes(act);
        actor.triggerExplicitAction(act, 4500, isLoco);
        if (isLoco) fsm.onLocomotionTriggered(nowMs);
        break;
      }
      case 'toggle_mic':
        this.toggleVoiceRecognition(id);
        break;
      case 'toggle_share':
        fsm.screenShareActive = !fsm.screenShareActive;
        this.showToast(fsm.screenShareActive ? 'Screen sharing preview on' : 'Screen sharing preview off');
        break;
      case 'attach_photo':
        this.coordinator.enforceSingleActiveCompanion(id);
        fsm.openTalkBar();
        if (this.viewportMode !== 'desktop') this.setImeOpen(true);
        dom.talkBarView.fileInputEl.click();
        break;
      case 'record_clip': {
        if (fsm.clipPreviewActive) {
          this.stopClipPreview(id);
          this.showToast('Clip preview cancelled');
          break;
        }
        this.coordinator.enforceSingleActiveCompanion(id);
        fsm.clipPreviewActive = true;
        this.showToast('Previewing the 8s clip indicator. No screen is captured.');
        ent.clipTimer = setTimeout(() => {
          if (this.entities.get(id) !== ent) return;
          this.stopClipPreview(id);
          this.showToast('Clip preview complete');
          this.syncNow();
        }, 8000);
        break;
      }
      case 'snap_screen':
      case 'scan_screen': {
        this.coordinator.enforceSingleActiveCompanion(id);
        fsm.acknowledgeUnreadToMessage();
        if (cmd === 'scan_screen') {
          const vp = this.getSafeViewport();
          const curTheme = document.documentElement.getAttribute('data-theme') || 'obsidian';
          const themeLabel = THEME_FRIENDLY_LABELS[curTheme] || curTheme;
          const treatCount = this.collectibles.items.size;
          dom.speechHoverView.showSpeech(
            `Visual scan: ${vp.width}x${vp.height} ${this.viewportMode} · ${themeLabel} · ${this.entities.size} shell${this.entities.size === 1 ? '' : 's'}, ${treatCount} treat${treatCount === 1 ? '' : 's'} on floor.`,
            false,
            true
          );
        } else {
          dom.speechHoverView.showSpeech(
            'Stage snapshot preview. No screen is captured.',
            false,
            true
          );
        }
        break;
      }
      case 'dismiss':
        this.despawnCompanion(id, true);
        break;
      case 'dismiss_all':
        for (const cid of Array.from(this.entities.keys())) {
          this.despawnCompanion(cid, false);
        }
        this.ensureAtLeastOneRigCompanion();
        this.showToast('All companions recalled — fresh test shell restored');
        break;
      default:
        break;
    }
  }

  despawnCompanion(id, respawnIfLast = true) {
    const ent = this.entities.get(id);
    if (!ent) return;
    this.stopActiveVoiceSession(id);
    this.stopClipPreview(id);
    this.abortActiveStream(id);
    ent.dom.rootEl.remove();
    ent.dom.speechHoverView.destroy();
    ent.dom.railTrayView.destroy();
    ent.dom.talkBarView.destroy();
    this.entities.delete(id);
    this.coordinator.remove(id);

    if (this.entities.size > 0) {
      this.focusedCompanionId = Array.from(this.entities.keys())[0];
      this.showToast(`${ent.actor.name} dismissed`);
    } else if (respawnIfLast) {
      this.ensureAtLeastOneRigCompanion();
      this.showToast(`${ent.actor.name} dismissed — respawned so you can keep testing`);
    }
  }

  ensureAtLeastOneRigCompanion() {
    if (this.entities.size > 0) return;
    const featured = this.assetCatalog.featured || [];
    const meta = featured[0] || { id: 'ghostshell', name: 'GhostShell', archetype: 'Mech Pilot', accent: '#14b8a6' };
    this.spawnCompanion(meta, 0.48);
  }

  abortActiveStream(id) {
    const ent = this.entities.get(id);
    if (!ent) return;
    if (ent.streamAbort) {
      try { ent.streamAbort.abort(); } catch (_) {}
      ent.streamAbort = null;
    }
    if (ent.streamTimer) {
      clearInterval(ent.streamTimer);
      ent.streamTimer = null;
    }
    ent.dom.talkBarView.setBusyStreaming(false);
    ent.dom.speechHoverView.isStreamingSpeech = false;
    ent.dom.speechHoverView.isThinking = false;
  }

  getKnownCompanionsForAutocomplete() {
    const seen = new Set();
    const out = [];
    for (const e of this.entities.values()) {
      seen.add(e.actor.shellId);
      out.push({ id: e.actor.shellId, name: e.actor.name, onStage: true });
    }
    for (const f of this.assetCatalog.featured || []) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        out.push({ id: f.id, name: f.name, onStage: false });
      }
    }
    return out;
  }

  stopClipPreview(id) {
    const ent = this.entities.get(id);
    if (!ent) return;
    clearTimeout(ent.clipTimer);
    ent.clipTimer = null;
    this.coordinator.ensure(id).clipPreviewActive = false;
  }

  stopActiveVoiceSession(id, announce = false) {
    if (this.voiceOwner !== id) return;
    this.voiceOwner = null;
    if (this.voiceFallbackTimer) {
      clearTimeout(this.voiceFallbackTimer);
      this.voiceFallbackTimer = null;
    }
    if (this.speechRecSession) {
      try {
        this.speechRecSession.onstart = null;
        this.speechRecSession.onresult = null;
        this.speechRecSession.onerror = null;
        this.speechRecSession.onend = null;
        this.speechRecSession.stop();
      } catch (_) {}
      this.speechRecSession = null;
    }
    const fsm = this.coordinator.ensure(id);
    fsm.micPending = false;
    if (fsm.micActive) {
      fsm.micActive = false;
      if (announce) this.showToast('Voice Mic muted');
    }
  }

  toggleVoiceRecognition(id) {
    const ent = this.entities.get(id);
    if (!ent) return;
    const fsm = this.coordinator.ensure(id);

    if (this.voiceOwner === id) {
      this.stopActiveVoiceSession(id, true);
      this.syncNow();
      return;
    }

    if (this.voiceOwner !== null) this.stopActiveVoiceSession(this.voiceOwner);
    this.voiceOwner = id;
    this.coordinator.enforceSingleActiveCompanion(id);
    if (!fsm.chatOpen) {
      fsm.openTalkBar();
    }
    fsm.micPending = true;
    this.syncNow();

    const SpeechRec =
      /** @type {any} */ (window).SpeechRecognition ||
      /** @type {any} */ (window).webkitSpeechRecognition;

    if (!SpeechRec) {
      this.runSimulatedVoiceCommand(id);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      let latestTranscript = '';
      let handledFinal = false;

      rec.onstart = () => {
        if (this.speechRecSession !== rec) return;
        fsm.micPending = false;
        fsm.micActive = true;
        this.syncNow();
        this.showToast('Listening for a command or message');
      };
      rec.onresult = (event) => {
        if (this.speechRecSession !== rec) return;
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalText += chunk;
          else interim += chunk;
        }
        latestTranscript = (finalText || interim).trim();
        if (latestTranscript) {
          ent.dom.talkBarView.setDictatedText(latestTranscript, false);
        }
        if (finalText.trim() && !handledFinal) {
          handledFinal = true;
          this.stopActiveVoiceSession(id, false);
          this.processSpokenUtterance(id, finalText.trim());
        }
      };

      rec.onerror = (event) => {
        if (this.speechRecSession !== rec) return;
        this.stopActiveVoiceSession(id);
        this.showToast(event.error === 'not-allowed' ? 'Microphone access denied' : 'Voice input stopped');
        this.syncNow();
      };

      rec.onend = () => {
        if (this.speechRecSession !== rec) return;
        this.speechRecSession = null;
        this.stopActiveVoiceSession(id);
        if (!handledFinal && latestTranscript) this.processSpokenUtterance(id, latestTranscript);
        this.syncNow();
      };

      this.speechRecSession = rec;
      rec.start();
    } catch (_) {
      this.stopActiveVoiceSession(id);
      this.showToast('Voice input could not start');
      this.syncNow();
    }
  }

  runSimulatedVoiceCommand(id) {
    const ent = this.entities.get(id);
    if (!ent) return;
    const sample = VOICE_DEMO_UTTERANCES[this.voiceDemoCursor++ % VOICE_DEMO_UTTERANCES.length];
    this.showToast('Simulating a voice command. No microphone is used.');
    ent.dom.talkBarView.setDictatedText(`${sample}...`, false);
    this.voiceFallbackTimer = setTimeout(() => {
      this.voiceFallbackTimer = null;
      if (this.voiceOwner !== id) return;
      this.stopActiveVoiceSession(id);
      ent.dom.talkBarView.setDictatedText('', false);
      this.processSpokenUtterance(id, sample);
    }, 920);
  }

  processSpokenUtterance(id, utterance) {
    const ent = this.entities.get(id);
    if (!ent) return;
    const clean = String(utterance || '').trim();
    if (!clean) return;
    const lower = clean.toLowerCase();

    if (lower.startsWith('/')) {
      this.handleChatSubmit(id, clean, null);
      return;
    }
    if (/\b(meat|roast|drumstick)\b/.test(lower)) {
      this.handleChatSubmit(id, '/meat', null);
      return;
    }
    if (/\b(cake|sweet|shortcake|dessert)\b/.test(lower)) {
      this.handleChatSubmit(id, '/cake', null);
      return;
    }
    if (/\b(coin|gold|treasure|berry)\b/.test(lower)) {
      this.handleChatSubmit(id, '/coin', null);
      return;
    }
    if (/\b(wake)\b/.test(lower)) {
      this.handleChatSubmit(id, '/wake', null);
      return;
    }
    if (/\b(snooze|sleep|rest|nap)\b/.test(lower)) {
      this.handleChatSubmit(id, '/snooze', null);
      return;
    }
    if (/\b(pin|freeze|stay)\b/.test(lower)) {
      this.handleChatSubmit(id, '/pin', null);
      return;
    }
    if (/\b(jump|hop|bounce)\b/.test(lower)) {
      this.handleChatSubmit(id, '/jump', null);
      return;
    }
    if (/\b(climb)\b/.test(lower)) {
      this.handleChatSubmit(id, '/climb', null);
      return;
    }
    if (/\b(walk|stroll)\b/.test(lower)) {
      this.handleChatSubmit(id, '/walk', null);
      return;
    }
    if (/\b(size|smaller|bigger|larger)\b/.test(lower)) {
      this.handleChatSubmit(id, '/size', null);
      return;
    }
    if (/\b(theme|dark mode|light mode|sakura|aurora)\b/.test(lower)) {
      this.handleChatSubmit(id, '/theme', null);
      return;
    }
    if (/\b(light|glow)\b/.test(lower)) {
      this.handleChatSubmit(id, '/light', null);
      return;
    }
    if (/\b(signature|morph|suit|special)\b/.test(lower)) {
      this.handleChatSubmit(id, '/signature', null);
      return;
    }
    if (/\b(center)\b/.test(lower)) {
      this.handleChatSubmit(id, '/center', null);
      return;
    }
    if (/\b(do not disturb|dnd|mute notifications|mute messages)\b/.test(lower)) {
      const explicitOff = /\b(off|disable|unmute)\b/.test(lower);
      const explicitOn = /\b(on|enable|mute)\b/.test(lower);
      const cmd = explicitOff ? '/dnd off' : explicitOn ? '/dnd on' : '/dnd';
      this.handleChatSubmit(id, cmd, null);
      return;
    }
    if (/\b(hover modal|hover status|hover pill)\b/.test(lower)) {
      const explicitOff = /\b(off|hide|disable)\b/.test(lower);
      const explicitOn = /\b(on|show|enable)\b/.test(lower);
      const cmd = explicitOff ? '/hover off' : explicitOn ? '/hover on' : '/hover';
      this.handleChatSubmit(id, cmd, null);
      return;
    }
    ent.dom.talkBarView.setDictatedText('', false);
    this.handleChatSubmit(id, clean, null);
  }

  executeSlashCommand(id, rawText) {
    const ent = this.entities.get(id);
    if (!ent) return false;
    const trimmed = String(rawText || '').trim();
    if (!trimmed.startsWith('/')) return false;

    const parts = trimmed.split(/\s+/);
    const slash = parts[0].toLowerCase();
    const arg = (parts[1] || '').toLowerCase();
    const fsm = this.coordinator.ensure(id);

    if (!fsm.micActive && !fsm.micPending && !fsm.screenShareActive) {
      fsm.chatOpen = false;
      fsm.talkCompact = false;
      if (this.viewportMode !== 'desktop') this.setImeOpen(false);
    }

    switch (slash) {
      case '/clear':
        ent.dom.speechHoverView.clearSpeech();
        this.showToast('Cleared chat bubble');
        break;
      case '/meat':
        this.executeCompanionCommand(id, 'drop_treat', { itemType: 'meat' });
        break;
      case '/coin':
        this.executeCompanionCommand(id, 'drop_treat', { itemType: 'coin' });
        break;
      case '/cake':
        this.executeCompanionCommand(id, 'drop_treat', { itemType: 'cake' });
        break;
      case '/treat':
        this.executeCompanionCommand(id, 'drop_treat', {
          itemType: arg ? normalizeCollectibleType(arg) : undefined,
        });
        break;
      case '/snooze':
      case '/sleep':
        this.enterCompanionSnooze(id, Date.now());
        break;
      case '/wake':
        this.wakeCompanion(id);
        break;
      case '/pin':
        this.executeCompanionCommand(id, 'pin');
        break;
      case '/dnd':
      case '/mute': {
        const nextDnd =
          arg === 'off' || arg === '0' || arg === 'false' || arg === 'unmute'
            ? false
            : arg === 'on' || arg === '1' || arg === 'true' || arg === 'mute'
              ? true
              : !this.tokens.doNotDisturb;
        this.setDoNotDisturb(nextDnd, true);
        break;
      }
      case '/hover': {
        const nextOn =
          arg === 'off' || arg === '0' || arg === 'false' || arg === 'hide'
            ? false
            : arg === 'on' || arg === '1' || arg === 'true' || arg === 'show'
              ? true
              : this.tokens.hoverModalEnabled === false;
        this.setHoverModalEnabled(nextOn, true);
        break;
      }
      case '/size': {
        let targetPreset = null;
        if (arg === 's' || arg === 'small' || arg === '75') {
          targetPreset = SHELL_SIZE_3_PRESETS[0];
        } else if (arg === 'm' || arg === 'default' || arg === '100') {
          targetPreset = SHELL_SIZE_3_PRESETS[1];
        } else if (arg === 'l' || arg === 'large' || arg === '145') {
          targetPreset = SHELL_SIZE_3_PRESETS[2];
        } else {
          const cur = Number(ent.actor.scale) || 1.0;
          let idx = SHELL_SIZE_3_PRESETS.findIndex((p) => Math.abs(p.scale - cur) < 0.08);
          if (idx === -1) idx = cur < 0.88 ? 0 : cur < 1.22 ? 1 : 2;
          targetPreset = SHELL_SIZE_3_PRESETS[(idx + 1) % SHELL_SIZE_3_PRESETS.length];
        }
        this.executeCompanionCommand(id, 'set_scale', {
          scale: targetPreset.scale,
          presetLabel: targetPreset.toastLabel,
        });
        break;
      }
      case '/theme': {
        if (arg) {
          const matchIdx = THEMES.findIndex(
            (t) =>
              t.includes(arg) ||
              (THEME_FRIENDLY_LABELS[t] || '').toLowerCase().includes(arg)
          );
          if (matchIdx !== -1) {
            this.themeIdx = matchIdx;
            const picked = THEMES[matchIdx];
            document.documentElement.setAttribute('data-theme', picked);
            this.showToast(`Theme: ${THEME_FRIENDLY_LABELS[picked] || picked}`);
            break;
          }
        }
        this.executeCompanionCommand(id, 'cycle_theme');
        break;
      }
      case '/light':
      case '/lighting':
        this.executeCompanionCommand(id, 'lighting');
        break;
      case '/signature':
      case '/morph':
      case '/special':
        this.executeCompanionCommand(id, 'signature');
        break;
      case '/center':
        this.executeCompanionCommand(id, 'center');
        break;
      case '/walk':
        this.executeCompanionCommand(id, 'walk');
        break;
      case '/climb':
        this.executeCompanionCommand(id, 'climb');
        break;
      case '/jump':
        this.executeCompanionCommand(id, 'jump');
        break;
      default:
        ent.dom.speechHoverView.showSpeech(
          `Unknown command "${slash}". Try /meat, /coin, /cake, /size, /theme, /snooze, /pin, /signature, or /jump!`,
          false,
          true
        );
        break;
    }

    this.syncNow();
    return true;
  }

  async handleChatSubmit(id, text, attachment = null) {
    let targetId = id;
    let ent = this.entities.get(targetId);
    if (!ent) return;
    this.abortActiveStream(targetId);

    const rawTrimmed = String(text || '').trim();
    if (!attachment && this.executeSlashCommand(targetId, rawTrimmed)) {
      return;
    }

    // Resolve @CompanionName mentions (routes to stage companion or switches active shell)
    const mentionMatch = rawTrimmed.match(/^@([a-zA-Z0-9_.-]+)\s*(.*)$/);
    let promptBody = rawTrimmed;
    if (mentionMatch) {
      const mentionKey = mentionMatch[1].toLowerCase().replace(/[^a-z0-9]/g, '');
      promptBody = mentionMatch[2].trim() || `Hey ${mentionMatch[1]}!`;
      const onStageHit = Array.from(this.entities.entries()).find(([, e]) => {
        const cleanName = e.actor.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        return cleanName.includes(mentionKey) || e.actor.shellId.toLowerCase().replace(/[^a-z0-9]/g, '').includes(mentionKey);
      });
      if (onStageHit) {
        targetId = onStageHit[0];
        ent = onStageHit[1];
      } else {
        const rosterHit = (this.assetCatalog.featured || []).find((f) => {
          const cleanName = f.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          return cleanName.includes(mentionKey) || f.id.toLowerCase().replace(/[^a-z0-9]/g, '').includes(mentionKey);
        });
        if (rosterHit) {
          ent.actor.shellId = rosterHit.id;
          ent.actor.name = rosterHit.name;
          ent.actor.archetype = rosterHit.archetype;
          ent.actor.accent = rosterHit.accent;
          ent.dom.floorPoolEl.style.background = `radial-gradient(ellipse at center, ${rosterHit.accent}55 0%, transparent 76%)`;
          ent.dom.spritePlayer.primeBundle(
            rosterHit.id,
            this.assetCatalog.shells?.[rosterHit.id]?.bundle,
            rosterHit.accent,
            rosterHit.name
          );
          if (this.inspector?.shellSelectEl) {
            this.inspector.shellSelectEl.value = rosterHit.id;
          }
          this.showToast(`Switched to ${rosterHit.name}`);
        }
      }
    }

    const effectiveMessage = attachment
      ? `[Attached ${attachment.name} (${attachment.sizeLabel})] ${promptBody || 'Check out this file!'}`
      : promptBody;

    const fsm = this.coordinator.ensure(targetId);
    if (!fsm.micActive && !fsm.micPending && !fsm.screenShareActive) {
      fsm.chatOpen = false;
      fsm.talkCompact = false;
      if (this.viewportMode !== 'desktop') this.setImeOpen(false);
    }
    ent.dom.talkBarView.setBusyStreaming(true);
    ent.dom.speechHoverView.showThinking();
    this.syncNow();

    const ac = new AbortController();
    ent.streamAbort = ac;

    try {
      const res = await sendRigChat(
        ent.actor.shellId,
        effectiveMessage,
        this.tokens.simulatedLatencyMs,
        ac.signal
      );
      if (ac.signal.aborted) return;

      if (res.triggeredAction) {
        if (res.triggeredAction === 'eat_popcorn') {
          this.executeCompanionCommand(targetId, 'drop_treat', { itemType: 'meat' });
        } else {
          ent.actor.triggerExplicitAction(
            res.triggeredAction,
            4500,
            res.triggeredAction === 'walk' || res.triggeredAction === 'climb'
          );
        }
      }

      const replyText = attachment
        ? `Got "${attachment.name}" (${attachment.sizeLabel})! ${res.reply}`
        : String(res.reply || '');
      const words = replyText.split(/\s+/).filter(Boolean);
      let idx = 0;
      ent.streamTimer = setInterval(() => {
        idx += 1;
        const partial = words.slice(0, idx).join(' ');
        const done = idx >= words.length;

        ent.dom.speechHoverView.showSpeech(partial, !done, true);

        if (done) {
          clearInterval(ent.streamTimer);
          ent.streamTimer = null;
          ent.streamAbort = null;
          ent.dom.talkBarView.setBusyStreaming(false);
        }
        this.syncNow();
      }, 30);
    } catch (err) {
      ent.dom.talkBarView.setBusyStreaming(false);
      if (err?.name === 'AbortError') {
        ent.dom.speechHoverView.clearSpeech();
      } else {
        ent.dom.speechHoverView.showSpeech(`Error: ${err.message}`, false, true);
      }
      this.syncNow();
    }
  }

  resolveSpriteVisual(actor, animSec) {
    const shellEntry = this.assetCatalog.shells?.[actor.shellId];
    const bundle = shellEntry?.bundle;
    if (!bundle) {
      return { url: null, isStrip24Fps: false };
    }

    const pose = actor.activePose || 'idle';
    const stripSheets = bundle.strip_sheets || {};
    if (stripSheets[pose]) {
      return { url: stripSheets[pose], isStrip24Fps: true };
    }
    if (pose === 'walk' && stripSheets.walk) {
      return { url: stripSheets.walk, isStrip24Fps: true };
    }
    if (bundle.actions?.[pose]) {
      const u = bundle.actions[pose];
      return { url: u, isStrip24Fps: /_strip\.png/i.test(u) };
    }
    if (bundle.has_shime_poses && bundle.shime_frames) {
      const seq = pose === 'walk' ? [1, 2, 1, 3] : pose === 'climb' ? [12, 13, 14] : [1];
      const frameNum = seq[Math.floor(animSec * 6) % seq.length];
      const u = bundle.shime_frames[frameNum] || bundle.shime_frames['1'];
      if (u) return { url: u, isStrip24Fps: false };
    }
    const fallbackUrl = bundle.idle_url || bundle.preview_url || null;
    return {
      url: fallbackUrl,
      isStrip24Fps: Boolean(fallbackUrl && /_strip\.png/i.test(fallbackUrl)),
    };
  }

  setImeOpen(open) {
    this.imeOpen = Boolean(open);
    this.mobileImeEl.classList.toggle('is-open', this.imeOpen && this.viewportMode !== 'desktop');
    this.inspector.setImeButtonActive(this.imeOpen && this.viewportMode !== 'desktop');
  }

  /**
   * Updates autonomous incoming chat message frequency (`0` = Off, `1..120` = every N seconds).
   * @param {number} sec
   * @param {boolean} [announce=false]
   */
  setChatMessageFrequency(sec, announce = false) {
    const safeSec = Math.max(0, Math.min(120, Math.round(Number(sec) || 0)));
    this.tokens.chatFreqSec = safeSec;
    if (safeSec <= 0) {
      this.chatFreqElapsedSec = 0;
    } else if (this.chatFreqElapsedSec >= safeSec) {
      this.chatFreqElapsedSec = Math.max(0, safeSec - 0.35);
    }
    this.inspector.syncTokenSliders(this.tokens);
    if (announce) {
      this.showToast(safeSec <= 0 ? 'Auto-Messages: Off (Manual)' : `Auto-Messages: Every ${safeSec}s`);
    }
  }

  /**
   * Enables or disables the shell on-hover status & unread modal (`.shell-hover-pill`),
   * persisting immediately to `localStorage` and syncing all Inspector & Context Menu controls.
   * @param {boolean} enabled
   * @param {boolean} [announce=false]
   */
  setHoverModalEnabled(enabled, announce = false) {
    const nextOn = Boolean(enabled);
    this.tokens.hoverModalEnabled = nextOn;
    try {
      localStorage.setItem(HOVER_MODAL_STORAGE_KEY, String(nextOn));
    } catch (_) {}
    if (!nextOn) {
      for (const ent of this.entities.values()) {
        ent.combinedHoverHoldUntilMs = 0;
        ent.wasCombinedHoverVisible = false;
      }
    }
    this.inspector.syncTokenSliders(this.tokens);
    if (announce) {
      this.showToast(nextOn ? 'Shell on-hover modal: ON' : 'Shell on-hover modal: OFF');
    }
    this.syncNow();
    return nextOn;
  }

  /**
   * Enables or disables Do Not Disturb (`doNotDisturb`), turning off notification bubbles (`L1a`),
   * unread badges (`L3` / `L4`), and companion chat messages (`L2`) while keeping the companion
   * awake and active on stage.
   * @param {boolean} enabled
   * @param {boolean} [announce=false]
   */
  setDoNotDisturb(enabled, announce = false) {
    const nextOn = Boolean(enabled);
    this.tokens.doNotDisturb = nextOn;
    try {
      localStorage.setItem(DND_STORAGE_KEY, String(nextOn));
    } catch (_) {}
    this.coordinator.setDoNotDisturb(nextOn);
    if (nextOn) {
      this.chatFreqElapsedSec = 0;
      for (const [cid, ent] of this.entities.entries()) {
        this.coordinator.ensure(cid).clearUnreadNotifications();
        this.abortActiveStream(cid);
        ent.dom.speechHoverView.clearSpeech();
        ent.combinedHoverHoldUntilMs = 0;
        ent.wasCombinedHoverVisible = false;
      }
    }
    this.inspector.syncTokenSliders(this.tokens);
    if (announce) {
      this.showToast(nextOn ? 'Do Not Disturb: ON (bubbles & messages off)' : 'Do Not Disturb: OFF');
    }
    this.syncNow();
    return nextOn;
  }

  /**
   * Completely hides overhead chat notification (`L1a`) and unprompted speech (`L2`) bubbles
   * while keeping companions active on stage and still allowing explicit `L5` Talk replies.
   * @param {boolean} enabled
   * @param {boolean} [announce=false]
   */
  setHideChatBubble(enabled, announce = false) {
    const nextOn = Boolean(enabled);
    this.tokens.hideChatBubble = nextOn;
    try {
      localStorage.setItem(HIDE_CHAT_BUBBLE_STORAGE_KEY, String(nextOn));
    } catch (_) {}
    this.coordinator.setHideChatBubble(nextOn);
    if (nextOn) {
      for (const [cid, ent] of this.entities.entries()) {
        const fsm = this.coordinator.ensure(cid);
        fsm.clearUnreadNotifications();
        if (!(fsm.chatOpen && !fsm.talkCompact)) {
          this.abortActiveStream(cid);
          ent.dom.speechHoverView.clearSpeech();
        }
        ent.combinedHoverHoldUntilMs = 0;
        ent.wasCombinedHoverVisible = false;
      }
    }
    this.inspector.syncTokenSliders(this.tokens);
    if (announce) {
      this.showToast(nextOn ? 'Hide Chat Bubble: ON (completely hidden)' : 'Hide Chat Bubble: OFF');
    }
    this.syncNow();
    return nextOn;
  }

  /**
   * Delivers a proactive incoming companion message (either from the auto-frequency timer or `+1 Msg`),
   * honoring unread bubble mode, exponential snooze silence, live open-chat bubble updates,
   * Do Not Disturb (`doNotDisturb`), and complete Deep Sleep (`isSnoozed`) silence.
   * @param {any} [targetEnt]
   * @param {string} [customText]
   * @param {boolean} [manualTrigger=false]
   */
  deliverIncomingCompanionMessage(targetEnt = null, customText = '', manualTrigger = false) {
    if (this.tokens.doNotDisturb) {
      if (manualTrigger && !this.inspector.pureStageMode) {
        this.showToast('Do Not Disturb is ON — notification bubble & messages muted');
      }
      return;
    }
    if (this.tokens.hideChatBubble && !(targetEnt && this.coordinator.ensure(targetEnt.actor.id).chatOpen)) {
      if (manualTrigger && !this.inspector.pureStageMode) {
        this.showToast('Hide Chat Bubble is ON — overhead chat bubbles hidden');
      }
      return;
    }
    const nowMs = Date.now();
    let ent = targetEnt;
    if (!ent) {
      const focused = this.entities.get(this.focusedCompanionId);
      const canAccept = (e) => {
        if (!e || e.actor.isSnoozed) return false;
        if (manualTrigger) return true;
        return this.coordinator.ensure(e.actor.id).canAcceptAutonomousMessage(nowMs);
      };
      if (canAccept(focused)) {
        ent = focused;
      } else {
        ent = Array.from(this.entities.values()).find((e) => canAccept(e)) || null;
        if (!ent && manualTrigger) {
          ent =
            Array.from(this.entities.values()).find((e) => !e.actor.isSnoozed) ||
            focused ||
            Array.from(this.entities.values())[0];
        }
      }
    }
    if (!ent) return;

    // Complete Deep Sleep / Snooze silence: never push notifications or pop bubbles while sleeping
    if (ent.actor.isSnoozed) {
      if (manualTrigger && !this.inspector.pureStageMode) {
        this.showToast(`${ent.actor.name} is sleeping — notifications muted until woken`);
      }
      return;
    }

    const fsm = this.coordinator.ensure(ent.actor.id);
    if (!manualTrigger && !fsm.canAcceptAutonomousMessage(nowMs)) {
      return;
    }

    const pool =
      PROACTIVE_COMPANION_MESSAGES[ent.actor.shellId] ||
      PROACTIVE_COMPANION_MESSAGES.default ||
      SAMPLE_UNREAD_SNIPPETS;
    const snippet = customText || pool[this.unreadSnippetCursor % pool.length];
    this.unreadSnippetCursor += 1;

    if (fsm.chatOpen && !fsm.talkCompact) {
      fsm.resetIgnoredAutonomousBackoff();
      if (!ent.streamAbort) {
        ent.dom.speechHoverView.showSpeech(snippet, false, true);
        ent.actor.impulseScaleY = 1.05;
        ent.actor.impulseScaleX = 0.96;
      }
      return;
    }

    const accepted = fsm.pushIncomingNotification(snippet, {
      manualTrigger,
      nowMs,
      baseCadenceMs: Math.max(5000, Number(this.tokens.chatFrequencySec || 18) * 1000)
    });
    if (accepted === false) return;
    if (this.coordinator.autoOpenChatOnUnread && !fsm.isDragging) {
      ent.dom.speechHoverView.showSpeech(snippet, false, true);
      return;
    }

    if (fsm.isNotificationBubbleVisible(nowMs) && !ent.actor.isSnoozed && !fsm.isDragging) {
      ent.actor.impulseScaleY = 1.07;
      ent.actor.impulseScaleX = 0.94;
      if (
        Math.abs(ent.actor.vx) < 4 &&
        ent.actor.surfaceMode === 'floor' &&
        nowMs >= ent.actor.explicitActionUntilMs
      ) {
        ent.actor.triggerExplicitAction('wave', 950, false);
      }
    }
  }

  createInspectorHandlers() {
    return {
      onViewportModeChange: (mode) => {
        this.viewportMode = mode;
        this.viewportFrameEl.dataset.viewportMode = mode;
        if (mode === 'desktop') {
          this.setImeOpen(false);
        }
        const defaultSc = mode === 'desktop' ? 1.0 : 0.85;
        this.applyShellScaleToActors(defaultSc);
        this.inspector.syncTokenSliders(this.tokens);
        this.syncNow();
      },
      onCycleShellSize: () => {
        const cur = Number(this.tokens.shellScale) || 1.0;
        const idx = SHELL_SCALE_PRESETS.findIndex((s) => Math.abs(s - cur) < 0.04);
        const nextScale = SHELL_SCALE_PRESETS[(idx + 1) % SHELL_SCALE_PRESETS.length];
        this.applyShellScaleToActors(nextScale);
        this.inspector.syncTokenSliders(this.tokens);
        this.showToast(`Shell Size: ${Math.round(nextScale * 100)}%`);
        this.syncNow();
      },
      onStepShellSize: (delta) => {
        const cur = Number(this.tokens.shellScale) || 1.0;
        const nextScale = Number(Math.max(0.25, Math.min(2.2, cur + delta)).toFixed(2));
        this.applyShellScaleToActors(nextScale);
        this.inspector.syncTokenSliders(this.tokens);
        this.syncNow();
      },
      onResetSizes: () => {
        this.tokens.shellScale = 1.0;
        this.tokens.uiScale = 1.0;
        this.tokens.notifScale = 1.0;
        this.applyShellScaleToActors(1.0);
        this.applyMotionTokensToCss();
        this.inspector.syncTokenSliders(this.tokens);
        this.showToast('Sizes reset to 100% (1:1)');
        this.syncNow();
      },
      onToggleIme: () => {
        if (this.viewportMode === 'desktop') {
          this.viewportMode = 'mobile_portrait';
          this.viewportFrameEl.dataset.viewportMode = 'mobile_portrait';
          this.inspector.setViewportActivePill('mobile_portrait');
        }
        this.setImeOpen(!this.imeOpen);
        this.syncNow();
      },
      onCycleShellFps: () => {
        const cur = Math.round(Number(this.tokens.shellFps) || 24);
        const idx = SHELL_FPS_PRESETS.findIndex((f) => f === cur);
        const nextFps = SHELL_FPS_PRESETS[(idx + 1) % SHELL_FPS_PRESETS.length];
        this.tokens.shellFps = nextFps;
        this.inspector.syncTokenSliders(this.tokens);
        this.showToast(`Shell Animation: ${nextFps} FPS`);
        this.syncNow();
      },
      onCycleChatFreq: () => {
        const cur = Math.max(0, Math.round(Number(this.tokens.chatFreqSec) || 0));
        const idx = CHAT_FREQ_PRESETS.findIndex((s) => s === cur);
        const nextSec = CHAT_FREQ_PRESETS[(idx + 1) % CHAT_FREQ_PRESETS.length];
        this.setChatMessageFrequency(nextSec, true);
        this.syncNow();
      },
      onPushUnread: () => {
        this.deliverIncomingCompanionMessage(null, '', true);
        this.syncNow();
      },
      onSimulateAppBlur: () => {
        this.contextMenu.close();
        this.coordinator.blurAll(Date.now());
        this.showToast('Simulated window.blur (clicking into VS Code / Chrome)');
      },
      onCycleTheme: () => {
        this.themeIdx = (this.themeIdx + 1) % THEMES.length;
        const nextTheme = THEMES[this.themeIdx];
        document.documentElement.setAttribute('data-theme', nextTheme);
        this.showToast(`Theme: ${nextTheme}`);
      },
      onChangePrimaryShell: (shellId) => {
        const meta = (this.assetCatalog.featured || []).find((s) => s.id === shellId);
        const ent = this.entities.get(this.focusedCompanionId) || Array.from(this.entities.values())[0];
        if (!meta || !ent) return;
        ent.actor.shellId = meta.id;
        ent.actor.name = meta.name;
        ent.actor.archetype = meta.archetype;
        ent.actor.accent = meta.accent;
        ent.dom.floorPoolEl.style.background = `radial-gradient(ellipse at center, ${meta.accent}55 0%, transparent 76%)`;
        ent.dom.spritePlayer.primeBundle(
          meta.id,
          this.assetCatalog.shells?.[meta.id]?.bundle,
          meta.accent,
          meta.name
        );
        this.syncNow();
      },
      onToggleSecondCompanion: () => {
        if (this.entities.size >= 2) {
          const ids = Array.from(this.entities.keys());
          this.despawnCompanion(ids[ids.length - 1], false);
          return false;
        }
        const featured = this.assetCatalog.featured || [];
        const primary = Array.from(this.entities.values())[0]?.actor?.shellId;
        const pick = featured.find((s) => s.id !== primary) || {
          id: 'rei_ayanami_24fps',
          name: 'Rei Ayanami',
          archetype: 'Pilot',
          accent: '#38bdf8',
        };
        this.spawnCompanion(pick, 0.72);
        this.showToast(`Spawned ${pick.name} — click between both to feel chrome handoff!`);
        return true;
      },
      onScenarioTrigger: (trig) => {
        if (this.tokens.doNotDisturb) {
          this.showToast('Do Not Disturb is ON — companion messages muted');
          return;
        }
        const ent = this.entities.get(this.focusedCompanionId) || Array.from(this.entities.values())[0];
        if (!ent) return;
        if (trig === 'speech_short') ent.dom.speechHoverView.showSpeech(SAMPLE_SPEECH_LINES.short, false);
        if (trig === 'speech_med') ent.dom.speechHoverView.showSpeech(SAMPLE_SPEECH_LINES.medium, false);
        if (trig === 'speech_long') ent.dom.speechHoverView.showSpeech(SAMPLE_SPEECH_LINES.long, false);
      },
      onToggleAutonomousWalk: () => {
        let next = true;
        for (const { actor } of this.entities.values()) {
          next = !actor.autonomousWalk;
          actor.autonomousWalk = next;
        }
        return next;
      },
      onToggleDoNotDisturb: () => {
        return this.setDoNotDisturb(!this.tokens.doNotDisturb, true);
      },
      onToggleHideChatBubble: () => {
        return this.setHideChatBubble(!this.tokens.hideChatBubble, true);
      },
      onToggleHoverModal: () => {
        return this.setHoverModalEnabled(this.tokens.hoverModalEnabled === false, true);
      },
      onToggleNotifMode: () => {
        if (this.tokens.hideChatBubble) {
          this.setHideChatBubble(false, false);
          this.coordinator.setAutoOpenChatOnUnread(false);
          this.showToast('Notification Bubble mode active');
          return 'bubble';
        }
        if (!this.coordinator.autoOpenChatOnUnread) {
          this.coordinator.setAutoOpenChatOnUnread(true);
          this.showToast('Show Chat Message mode active');
          return 'message';
        }
        this.coordinator.setAutoOpenChatOnUnread(false);
        this.setHideChatBubble(true, false);
        this.showToast('Hide Chat Bubble mode active');
        return 'hidden';
      },
      onToggleDebugOverlay: () => {
        this.debugOverlayOn = !this.debugOverlayOn;
        this.debugLayerEl.style.display = this.debugOverlayOn ? 'block' : 'none';
        return this.debugOverlayOn;
      },
      onTeleportZone: (zone) => {
        const ent = this.entities.get(this.focusedCompanionId) || Array.from(this.entities.values())[0];
        if (!ent) return;
        ent.actor.teleportToZone(zone, this.getSafeViewport());
      },
      onTokenScrub: (key, val) => {
        if (key === 'chatFreqSec') {
          const safeSec = Math.max(0, Math.min(120, Math.round(Number(val) || 0)));
          this.tokens.chatFreqSec = safeSec;
          if (safeSec <= 0) this.chatFreqElapsedSec = 0;
          else if (this.chatFreqElapsedSec >= safeSec) this.chatFreqElapsedSec = Math.max(0, safeSec - 0.35);
          this.inspector.syncTopFreqPill(safeSec, Boolean(this.tokens.doNotDisturb));
          return;
        }
        if (key === 'shellScale') {
          this.applyShellScaleToActors(val);
          this.inspector.syncTokenSliders(this.tokens);
          this.syncNow();
          return;
        }
        this.tokens[key] = val;
        this.applyMotionTokensToCss();
        if (key === 'shellFps') {
          this.inspector.syncTopFpsPill(val);
        }
        if (key === 'uiScale' || key === 'notifScale') {
          this.syncNow();
        }
      },
      onPresetSelect: async (id) => {
        const res = await activatePreset(id);
        if (res?.preset?.tokens) {
          this.tokens = { ...this.tokens, ...res.preset.tokens };
          try {
            localStorage.setItem(
              HOVER_MODAL_STORAGE_KEY,
              String(this.tokens.hoverModalEnabled !== false)
            );
            localStorage.setItem(DND_STORAGE_KEY, String(Boolean(this.tokens.doNotDisturb)));
            localStorage.setItem(HIDE_CHAT_BUBBLE_STORAGE_KEY, String(Boolean(this.tokens.hideChatBubble)));
          } catch (_) {}
          this.coordinator.setDoNotDisturb(Boolean(this.tokens.doNotDisturb));
          this.coordinator.setHideChatBubble(Boolean(this.tokens.hideChatBubble));
          this.applyShellScaleToActors(this.tokens.shellScale ?? 1.0);
          this.applyMotionTokensToCss();
          this.inspector.syncTokenSliders(this.tokens);
          this.syncNow();
        }
        this.presetStore = await listPresets();
        this.inspector.populatePresets(this.presetStore);
      },
      onPresetSaveNew: async () => {
        const name = window.prompt('Name for new Shell UI Feel Preset:', `Custom Feel ${(this.presetStore?.presets?.length || 3) + 1}`);
        if (!name) return;
        try {
          const res = await createPreset(name, this.tokens);
          this.presetStore = res.store || (await listPresets());
          this.inspector.populatePresets(this.presetStore);
          this.showToast(`Saved preset "${res.preset.name}"`);
        } catch (err) {
          this.showToast(err.message || 'Could not save preset');
        }
      },
      onPresetUpdateCurrent: async () => {
        const activeId = this.presetStore?.activePresetId;
        if (!activeId) return;
        try {
          const res = await updatePreset(activeId, { tokens: this.tokens });
          this.presetStore = res.store || (await listPresets());
          this.inspector.populatePresets(this.presetStore);
          this.showToast(`Updated "${res.preset.name}"`);
        } catch (err) {
          this.showToast(err.message || 'Could not update preset');
        }
      },
      onPresetDeleteCurrent: async () => {
        const activeId = this.presetStore?.activePresetId;
        if (!activeId) return;
        try {
          const res = await deletePreset(activeId);
          this.presetStore = res.store || (await listPresets());
          const nextActive = this.presetStore.presets.find((p) => p.id === this.presetStore.activePresetId) || this.presetStore.presets[0];
          if (nextActive?.tokens) {
            this.tokens = { ...this.tokens, ...nextActive.tokens };
            try {
              localStorage.setItem(
                HOVER_MODAL_STORAGE_KEY,
                String(this.tokens.hoverModalEnabled !== false)
              );
              localStorage.setItem(DND_STORAGE_KEY, String(Boolean(this.tokens.doNotDisturb)));
            } catch (_) {}
            this.coordinator.setDoNotDisturb(Boolean(this.tokens.doNotDisturb));
            this.applyShellScaleToActors(this.tokens.shellScale ?? 1.0);
            this.applyMotionTokensToCss();
            this.inspector.syncTokenSliders(this.tokens);
            this.syncNow();
          }
          this.inspector.populatePresets(this.presetStore);
          this.showToast('Deleted custom preset');
        } catch (err) {
          this.showToast(err.message || 'Built-in presets are protected');
        }
      },
    };
  }

  syncNow() {
    this.renderFrame(performance.now(), false);
  }

  loop(perfNow) {
    this.renderFrame(perfNow, true);
    requestAnimationFrame((t) => this.loop(t));
  }

  renderFrame(perfNow, stepPhysics = true) {
    const dtSec = stepPhysics ? Math.min(0.05, Math.max(0.001, (perfNow - this.lastFrameMs) / 1000)) : 0;
    const dtMs = dtSec * 1000;
    if (stepPhysics) {
      this.lastFrameMs = perfNow;
    }
    const nowMs = Date.now();
    const animSec = perfNow / 1000;

    const safeVp = this.getSafeViewport();
    const chatFreqSec = Math.max(0, Math.round(Number(this.tokens.chatFreqSec) || 0));
    const dndOn = Boolean(this.tokens.doNotDisturb);

    if (stepPhysics) {
      let hasAwakeCompanion = false;
      for (const e of this.entities.values()) {
        if (!e.actor.isSnoozed) {
          hasAwakeCompanion = true;
          break;
        }
      }
      if (chatFreqSec > 0 && !dndOn && hasAwakeCompanion) {
        this.chatFreqElapsedSec += dtSec;
        if (this.chatFreqElapsedSec >= chatFreqSec) {
          this.chatFreqElapsedSec = 0;
          this.deliverIncomingCompanionMessage();
        }
      } else {
        this.chatFreqElapsedSec = 0;
      }
    }

    // 1. Step physics for all companions (engaging Hover Hold immediately when hovered!)
    const rectsById = new Map();
    for (const [id, ent] of this.entities.entries()) {
      const fsm = this.coordinator.ensure(id);
      const rawHover = Boolean(
        !fsm.isDragging &&
        (ent.dom.speechHoverView.isActorHovered ||
          ent.dom.speechHoverView.isHoverPillHovered ||
          ent.dom.notifView.isHovered ||
          (ent.wasCombinedHoverVisible &&
            this.isClientPointInCombinedHoverZone(ent.dom.hitHaloEl, ent.dom.speechHoverView.hoverEl)) ||
          (ent.dom.speechHoverView.isSpeechHovered && ent.dom.speechHoverView.hasActiveBubble()))
      );
      if (rawHover) {
        ent.hoverHoldUntilMs = nowMs + 180;
      }
      fsm.setHovered(rawHover || (!fsm.isDragging && nowMs < (ent.hoverHoldUntilMs || 0)));

      if (stepPhysics) {
        ent.actor.step(dtSec, safeVp, fsm.isAttentiveHoldActive(), nowMs);
      } else {
        ent.actor.y = Math.min(ent.actor.y, safeVp.safeBottom);
      }
      rectsById.set(id, ent.actor.getRect());
    }

    // 1b. Step interactive stage collectibles (Meat, Gold Coin, Cake) & companion foraging chase
    if (stepPhysics && this.collectibles.items.size > 0) {
      const actorsWithFsm = Array.from(this.entities.entries()).map(([cid, e]) => [
        cid,
        { actor: e.actor, fsm: this.coordinator.ensure(cid) },
      ]);
      this.collectibles.step(dtSec, safeVp, actorsWithFsm, nowMs);
      for (const [cid, e] of this.entities.entries()) {
        rectsById.set(cid, e.actor.getRect());
      }
    }

    // 2. Solve 2D layout & render each companion + its 8-layer chrome
    const debugBoxes = [];
    for (const [id, ent] of this.entities.entries()) {
      const { actor, dom } = ent;
      const fsm = this.coordinator.ensure(id);
      const mascotRect = rectsById.get(id);

      const suppressSpeech = Boolean(
        fsm.isDragging ||
        actor.isSnoozed ||
        (this.tokens.hideChatBubble && !(fsm.chatOpen && !fsm.talkCompact))
      );
      const hasActiveSpeech = !suppressSpeech && dom.speechHoverView.hasActiveBubble();
      const notifBubbleOn = !actor.isSnoozed && !dndOn && fsm.isNotificationBubbleVisible(nowMs) && !this.tokens.hideChatBubble && !hasActiveSpeech;
      const hoverModalOn = this.tokens.hoverModalEnabled !== false;
      const suppressHover = Boolean(
        !hoverModalOn ||
        this.viewportMode !== 'desktop' ||
        fsm.isDragging ||
        actor.isSnoozed ||
        fsm.buttonTrayOpen ||
        fsm.expandedMode !== null ||
        fsm.chatOpen ||
        this.contextMenu.isOpen()
      );

      // When the notification bubble is on, hovering the companion OR the bubble replaces
      // BOTH the standalone bubble and the standard hover pill with ONE unified combined pill!
      const directCombinedHover = Boolean(
        dom.speechHoverView.isActorHovered ||
        dom.speechHoverView.isHoverPillHovered ||
        dom.notifView.isHovered ||
        (ent.wasCombinedHoverVisible &&
          this.isClientPointInCombinedHoverZone(dom.hitHaloEl, dom.speechHoverView.hoverEl))
      );
      if (notifBubbleOn && !suppressHover && directCombinedHover) {
        ent.combinedHoverHoldUntilMs = Math.max(ent.combinedHoverHoldUntilMs || 0, nowMs + 140);
      } else if (!notifBubbleOn || suppressHover) {
        ent.combinedHoverHoldUntilMs = 0;
      }
      const combinedHoverActive = Boolean(
        notifBubbleOn &&
        !suppressHover &&
        (directCombinedHover || nowMs < (ent.combinedHoverHoldUntilMs || 0))
      );
      ent.wasCombinedHoverVisible = combinedHoverActive;

      const standaloneNotifVisible = Boolean(notifBubbleOn && !combinedHoverActive);
      const mascotHeight = Number(mascotRect.height ?? (mascotRect.bottom - mascotRect.top)) || 60;
      const shellDampedNotifScale = Math.max(0.86, Math.min(1.44, Math.pow(Math.max(18, mascotHeight) / 60, 0.38)));
      const shellDampedUiScale = Math.max(0.92, Math.min(1.24, Math.pow(Math.max(18, mascotHeight) / 60, 0.24)));
      const notifScale = Math.max(0.65, Math.min(1.65, shellDampedNotifScale * (Number(this.tokens.notifScale) || 1)));
      const liveUiScale = Math.max(0.75, Math.min(1.5, shellDampedUiScale * (Number(this.tokens.uiScale) || 1)));
      dom.rootEl.style.setProperty('--notif-scale-live', notifScale.toFixed(3));
      dom.rootEl.style.setProperty('--ui-scale-live', liveUiScale.toFixed(3));
      const notifClearancePx = standaloneNotifVisible ? Math.round(29 * notifScale + 7) : 0;

      const foragingActive = Boolean(
        this.collectibles.items.size > 0 && !actor.isPinned && !actor.isSnoozed
      );
      if (!suppressHover && (dom.speechHoverView.isActorHovered || combinedHoverActive)) {
        dom.speechHoverView.syncHoverContent({
          actor,
          fsm,
          foragingActive,
          combineWithNotif: notifBubbleOn,
        });
      }

      const wingSize = dom.railTrayView.getMeasuredSize(fsm, this.viewportMode, this.tokens.uiScale);
      const talkSize = dom.talkBarView.getMeasuredSize(fsm, this.viewportMode, this.tokens.uiScale);
      const { speechSize, hoverSize } = dom.speechHoverView.getMeasuredSizes(
        hasActiveSpeech,
        !suppressHover && (dom.speechHoverView.isActorHovered || combinedHoverActive),
        talkSize ? talkSize.width : null
      );

      // Only a talk bar or wing can collide with a neighbor in this solver.
      const neighborRects = [];
      if (wingSize || talkSize) {
        for (const [oid, rect] of rectsById) {
          if (oid !== id) neighborRects.push(rect);
        }
      }
      const solved = resolveShellChromeLayout({
        mascotRect,
        safeViewport: safeVp,
        neighborRects,
        wingSize,
        talkSize,
        speechSize,
        hoverSize,
        preferredWingSide: fsm.wingSideLock,
        headTopRatio: dom.spritePlayer.getHeadTopRatio(),
        notifClearancePx,
      });

      if (solved.wing && !fsm.wingSideLock) {
        fsm.wingSideLock = solved.wing.side;
      }

      // Apply L0 Companion Actor via GPU subpixel translate3d (zero layout rounding jitter!)
      const ft = actor.getFloatTransform();
      dom.rootEl.style.width = `${ft.size}px`;
      dom.rootEl.style.height = `${ft.size}px`;
      dom.rootEl.style.transform = `translate3d(${ft.x.toFixed(2)}px, ${ft.y.toFixed(2)}px, 0)`;

      dom.hitHaloEl.style.width = `${solved.hitHaloRect.width}px`;
      dom.hitHaloEl.style.height = `${solved.hitHaloRect.height}px`;

      const bundle = this.assetCatalog.shells?.[actor.shellId]?.bundle || null;
      dom.spritePlayer.primeBundle(actor.shellId, bundle, actor.accent, actor.name);
      dom.spritePlayer.render({
        dtSec,
        shellFps: this.tokens.shellFps,
        pose: actor.activePose || 'idle',
        bundle,
      });
      const artUrl = dom.spritePlayer.lastReadyEntry?.img?.src;
      Object.assign(dom.spriteEl.style, spriteTransform(
        bundle?.folder_name || actor.shellId, actor.activePose, artUrl, actor.facingLeft,
        actor.impulseScaleX, actor.impulseScaleY
      ));
      if (actor.explicitAction && dom.spritePlayer.consumeOneShotCompletion(actor.explicitAction)) {
        actor.explicitAction = null;
        actor.explicitActionUntilMs = 0;
      }

      dom.rootEl.classList.toggle('is-sleeping', Boolean(actor.isSnoozed));
      dom.floorPoolEl.style.display = actor.lightingEnabled ? 'block' : 'none';
      dom.popcornPropEl.classList.toggle('is-visible', !actor.isSnoozed && nowMs < ent.popcornUntilMs);

      const snoozeZzzVisible = Boolean(
        actor.isSnoozed &&
        !fsm.isDragging &&
        nowMs < (actor.snoozeZzzUntilMs || 0)
      );

      // Update L1a Above-Head Notification Chat Bubble + L1b Transient Sleep `Zzz` (visible 4.8s then disappears!)
      dom.notifView.update({
        visible: standaloneNotifVisible,
        unreadCount: fsm.unreadCount,
        latestPreview: fsm.latestUnreadPreview,
        badgeLayout: solved.badge,
        transferredToTray: !actor.isSnoozed && !dndOn && fsm.getTrayTalkBadgeCount() > 0,
        transferSide: solved.wing?.side || fsm.wingSideLock || 'right-wing',
        snoozePillVisible: snoozeZzzVisible,
      });

      // Update L2 Companion Chat Bubble + L3 Hover Pill (Unified Combined Hover + Notification Pill when notifBubbleOn)
      dom.speechHoverView.update({
        dtMs,
        nowMs,
        hoverDwellMs: this.tokens.hoverDwellMs,
        actor,
        fsm,
        foragingActive,
        combineWithNotif: notifBubbleOn,
        combinedHoverActive,
        chatOpen: fsm.chatOpen,
        wingOpen: Boolean(fsm.buttonTrayOpen || fsm.expandedMode !== null),
        suppressHover,
        suppressSpeech,
        instantHideHover: !hoverModalOn,
        layout: solved,
      });

      // Update L4 3-Button Tray <-> L6 Expanded Control Centre
      dom.railTrayView.update({
        fsm,
        actor,
        shellFps: this.tokens.shellFps,
        chatFreqSec,
        wingLayout: solved.wing,
      });

      // Update L5 Pure Antigravity Input Box
      dom.talkBarView.update({
        fsm,
        actor,
        talkLayout: solved.talk,
      });

      if (this.debugOverlayOn) {
        debugBoxes.push({ solved, mascotRect });
      }
    }

    if (this.debugOverlayOn) {
      this.paintDebugLayer(safeVp, debugBoxes);
    }

    const focusedEnt = this.entities.get(this.focusedCompanionId) || Array.from(this.entities.values())[0];
    const focusedFsm = this.coordinator.machines.get(this.focusedCompanionId) || Array.from(this.coordinator.machines.values())[0];
    this.inspector.updateLiveTelemetry({
      fsm: focusedFsm,
      actor: focusedEnt?.actor || null,
      nowMs,
      chatFreqSec,
      doNotDisturb: dndOn,
      nextMsgInSec: chatFreqSec > 0 && !dndOn ? Math.max(0, chatFreqSec - this.chatFreqElapsedSec) : null,
    });
  }

  paintDebugLayer(safeVp, entries) {
    const safeW = safeVp.safeRight - safeVp.safeLeft;
    const safeH = safeVp.safeBottom - safeVp.safeTop;
    let html = `
      <div class="dbg-safe-box" style="left:${safeVp.safeLeft}px;top:${safeVp.safeTop}px;width:${safeW}px;height:${safeH}px;">
        <span class="dbg-tag">SafeViewport [${safeVp.safeLeft}, ${safeVp.safeTop}, ${safeVp.safeRight}, ${safeVp.safeBottom}]</span>
      </div>
    `;
    for (const { solved } of entries) {
      const h = solved.hitHaloRect;
      html += `<div class="dbg-halo-box" style="left:${h.left}px;top:${h.top}px;width:${h.width}px;height:${h.height}px;"><span class="dbg-tag">Halo ${h.width}x${h.height}</span></div>`;
      if (solved.wing) {
        const w = solved.wing;
        html += `<div class="dbg-wing-box" style="left:${w.left}px;top:${w.top}px;width:${w.width}px;height:${w.height}px;"><span class="dbg-tag">${w.side}</span></div>`;
      }
      if (solved.talk) {
        const t = solved.talk;
        html += `<div class="dbg-talk-box" style="left:${t.left}px;top:${t.top}px;width:${t.width}px;height:${t.height}px;"><span class="dbg-tag">talk:${t.placement}</span></div>`;
      }
    }
    this.debugLayerEl.innerHTML = html;
  }

  showToast(message) {
    const item = document.createElement('div');
    item.className = 'rig-toast';
    item.textContent = message;
    this.toastStackEl.appendChild(item);
    requestAnimationFrame(() => item.classList.add('is-visible'));
    setTimeout(() => {
      item.classList.remove('is-visible');
      setTimeout(() => item.remove(), 220);
    }, 2200);
  }
}

if (typeof window !== 'undefined') window.addEventListener('DOMContentLoaded', () => {
  const app = new ShellUiRigApp();
  /** @type {any} */ (window).__SHELL_RIG__ = app;
  app.init();
});
