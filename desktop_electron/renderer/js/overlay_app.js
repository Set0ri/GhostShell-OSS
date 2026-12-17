const TypingController = typeof ShellTyping !== 'undefined' ? ShellTyping : require('./typing.js').ShellTyping;
const StoryController = typeof ShellStories !== 'undefined' ? ShellStories : require('./relationships.js').ShellStories;
const StoryClips = typeof ShellStoryClips !== 'undefined' ? ShellStoryClips : require('./story_clips.js');
const NeighborController = typeof Encounters !== 'undefined' ? Encounters : require('./encounters.js').Encounters;
const OverlaySizes = typeof ShellSizes !== 'undefined' ? ShellSizes : require('./shell_sizes.js').ShellSizes;
const OverlayPairs = typeof PairPlay !== 'undefined' ? PairPlay
  : (typeof require === 'function' ? require('./pair_play.js') : null);
const OverlayLibrary = typeof ShellLibrary !== 'undefined' ? ShellLibrary
  : (typeof require === 'function' ? require('./shell_library.js') : null);

/**
 * Overlay Application Orchestrator for GhostShell Electron
 * Coordinates Multi-Companion Swarm Kinematics, Action Dock Wing, Speech Bubble, and Talk Bar.
 * 1:1 Parity with Android AvatarSprite.kt, MascotHeadBadge.kt, and ShellUiRenderer.kt
 */

const PhysicsEngine = (typeof ShimejiPhysicsEngine !== 'undefined')
  ? ShimejiPhysicsEngine
  : (typeof require !== 'undefined' ? require('./physics/shimeji_engine.js').ShimejiPhysicsEngine : null);

const PhysicsState = (typeof ShimejiState !== 'undefined')
  ? ShimejiState
  : (typeof require !== 'undefined' ? require('./physics/shimeji_engine.js').ShimejiState : null);

const DisplayTopologyLib = (typeof DisplayTopology !== 'undefined')
  ? DisplayTopology
  : (typeof require !== 'undefined' ? (() => { try { return require('./physics/display_topology.js'); } catch (_) { return null; } })() : null);

const getSharedSpriteStripTickerFunc = (typeof getSharedSpriteStripTicker !== 'undefined')
  ? getSharedSpriteStripTicker
  : ((typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function')
      ? window.getSharedSpriteStripTicker
      : (typeof require !== 'undefined' ? (() => { try { return require('./core/sprite_strip_ticker.js').getSharedSpriteStripTicker; } catch (_) { return null; } })() : null));

const CompanionsData = (typeof ALL_COMPANIONS !== 'undefined')
  ? ALL_COMPANIONS
  : ((typeof require !== 'undefined' && require('./data.js').ALL_COMPANIONS) || (typeof COMPANIONS !== 'undefined' ? COMPANIONS : (typeof require !== 'undefined' ? require('./data.js').COMPANIONS : [])));

const overlayRoster = typeof ShellRoster !== 'undefined' ? ShellRoster : require('./shell_roster.js');
// Historical capture/playback can still request an exact built-in ID. Never
// append these records to the shared catalog or alias one character to another.
const archivedBuiltins = (typeof EXTENDED_COMPANIONS !== 'undefined'
  ? EXTENDED_COMPANIONS : require('./data.js').EXTENDED_COMPANIONS)
  .filter(shell => overlayRoster.isArchived(shell.id));

const ThemesData = (typeof THEMES !== 'undefined')
  ? THEMES
  : (typeof require !== 'undefined' ? require('./data.js').THEMES : {});

const hasShimeFramesFunc = (typeof hasShimeFrames !== 'undefined')
  ? hasShimeFrames
  : (typeof require !== 'undefined' ? require('./data.js').hasShimeFrames : () => false);

const usesLocomotionGifFunc = (typeof usesLocomotionGif !== 'undefined')
  ? usesLocomotionGif
  : (typeof require !== 'undefined' ? (require('./data.js').usesLocomotionGif || (() => false)) : () => false);

const usesFull24FpsGifsFunc = (typeof usesFull24FpsGifs !== 'undefined')
  ? usesFull24FpsGifs
  : (typeof require !== 'undefined' ? (require('./data.js').usesFull24FpsGifs || (() => false)) : () => false);

const uses24FpsSpriteStripsFunc = (typeof uses24FpsSpriteStrips !== 'undefined')
  ? uses24FpsSpriteStrips
  : (typeof require !== 'undefined' ? (require('./data.js').uses24FpsSpriteStrips || (() => false)) : () => false);
const resolvePhysicalCharDirFunc = (typeof resolvePhysicalCharDir !== 'undefined')
  ? resolvePhysicalCharDir
  : (typeof require !== 'undefined' ? (require('./data.js').resolvePhysicalCharDir || ((d) => d)) : ((d) => d));

const getShellAssetBasePathFunc = (typeof getShellAssetBasePath !== 'undefined')
  ? getShellAssetBasePath
  : (typeof require !== 'undefined'
    ? (require('./data.js').getShellAssetBasePath || ((s) => `../../assets/characters/${(typeof s === 'object' ? s.assetDir : s) || 'ghostshell'}`))
    : ((s) => `../../assets/characters/${(typeof s === 'object' ? s.assetDir : s) || 'ghostshell'}`));

const registerModularShellCatalogFunc = (typeof registerModularShellCatalog !== 'undefined')
  ? registerModularShellCatalog
  : (typeof require !== 'undefined' ? (require('./data.js').registerModularShellCatalog || (() => 0)) : (() => 0));

const applyShellCatalogFunc = (typeof applyShellCatalog !== 'undefined')
  ? applyShellCatalog
  : (typeof require !== 'undefined' ? require('./data.js').applyShellCatalog : null);

const PackCapabilitiesMap = (typeof PACK_CAPABILITIES !== 'undefined')
  ? PACK_CAPABILITIES
  : (typeof require !== 'undefined' ? (require('./data.js').PACK_CAPABILITIES || new Map()) : new Map());

const setAvailableAssetDirsFunc = (typeof setAvailableAssetDirs !== 'undefined')
  ? setAvailableAssetDirs
  : (typeof require !== 'undefined' ? (require('./data.js').setAvailableAssetDirs || (() => false)) : (() => false));

const uses12FpsSpriteStripsFunc = (typeof uses12FpsSpriteStrips !== 'undefined')
  ? uses12FpsSpriteStrips
  : (typeof require !== 'undefined' ? (require('./data.js').uses12FpsSpriteStrips || (() => false)) : () => false);

const getStripFrameCountFunc = (typeof getStripFrameCount !== 'undefined')
  ? getStripFrameCount
  : (typeof require !== 'undefined' ? (require('./data.js').getStripFrameCount || null) : null);

const getSpriteFacingScaleXFunc = (typeof getSpriteFacingScaleX !== 'undefined')
  ? getSpriteFacingScaleX
  : (typeof require !== 'undefined'
    ? (require('./data.js').getSpriteFacingScaleX || ((_dir, _st, facingRight, isMulti) => (!isMulti && facingRight ? -1 : 1)))
    : ((_dir, _st, facingRight, isMulti) => (!isMulti && facingRight ? -1 : 1)));

const resolveGear5TransformTargetFunc = (typeof resolveGear5TransformTarget !== 'undefined')
  ? resolveGear5TransformTarget
  : (typeof require !== 'undefined' ? (require('./data.js').resolveGear5TransformTarget || (() => null)) : () => null);

const getShellHeadTopRatioFunc = (typeof getShellHeadTopRatio !== 'undefined')
  ? getShellHeadTopRatio
  : (typeof require !== 'undefined' ? (require('./data.js').getShellHeadTopRatio || (() => 0.22)) : () => 0.22);

const _fallbackNotifBubbleScale = (px) => Math.max(0.86, Math.min(1.44, Number(Math.pow(Math.max(18, Number(px) || 60) / 60, 0.38).toFixed(3))));
const _fallbackUiChromeScale = (px) => Math.max(0.92, Math.min(1.24, Number(Math.pow(Math.max(18, Number(px) || 60) / 60, 0.24).toFixed(3))));

const getNotifBubbleScaleFunc = (typeof getNotifBubbleScale !== 'undefined')
  ? getNotifBubbleScale
  : (typeof require !== 'undefined' ? (require('./data.js').getNotifBubbleScale || _fallbackNotifBubbleScale) : _fallbackNotifBubbleScale);

const getUiChromeScaleFunc = (typeof getUiChromeScale !== 'undefined')
  ? getUiChromeScale
  : (typeof require !== 'undefined' ? (require('./data.js').getUiChromeScale || _fallbackUiChromeScale) : _fallbackUiChromeScale);

const MAX_UNREAD_PER_SHELL_CONST = (typeof MAX_UNREAD_PER_SHELL !== 'undefined')
  ? MAX_UNREAD_PER_SHELL
  : (typeof require !== 'undefined' ? (require('./data.js').MAX_UNREAD_PER_SHELL || 2) : 2);

const _fallbackComputeIgnoredCooldownMs = (ignoredCount, baseCadenceMs = 25000) => {
  const n = Math.max(0, Math.floor(Number(ignoredCount) || 0));
  const base = Math.max(5000, Number(baseCadenceMs) || 25000);
  if (n <= 0) return 0;
  if (n === 1) return Math.max(15000, Math.round(base * 1.2));
  if (n === 2) return Math.max(300000, Math.round(base * 12));
  if (n === 3) return Math.max(900000, Math.round(base * 36));
  return Math.max(1800000, Math.round(base * 72));
};

const computeIgnoredShellCooldownMsFunc = (typeof computeIgnoredShellCooldownMs !== 'undefined')
  ? computeIgnoredShellCooldownMs
  : (typeof require !== 'undefined' ? (require('./data.js').computeIgnoredShellCooldownMs || _fallbackComputeIgnoredCooldownMs) : _fallbackComputeIgnoredCooldownMs);

// Canvas only sees the first frame of an animated <img>. Include the rest
// of a local GIF's poses once, with bounded work for large imported clips.
async function includeGifFrames(src, ctx, dw, dh) {
  if (typeof ImageDecoder === 'undefined' || !/^file:.*\.gif$/i.test(src)) return;
  let decoder;
  try {
    const response = await fetch(src);
    if (!response.ok || Number(response.headers.get('Content-Length')) > 16 * 1024 * 1024) return;
    decoder = new ImageDecoder({ type: 'image/gif', data: await response.arrayBuffer() });
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack.frameCount;
    const { width, height } = ctx.canvas;
    for (let i = 1; i < Math.min(count, 120); i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      try {
        ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
      } finally {
        image.close();
      }
    }
  } catch {
    // Keep the already drawn first frame if the extra frames are unavailable.
  } finally {
    decoder?.close();
  }
}

// Composite poses in the same square as the rendered sprite so the controls
// stay still through the animation, even when a hand or foot extends outward.
async function measureSpriteBounds(img) {
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || !h || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const size = 256;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext?.('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const src = img.currentSrc || img.src;
  const strip = /_strip\.png$/i.test(src) && w > h;
  const frames = strip ? Math.round(w / h) : 1;
  const frameW = w / frames;
  const scale = size / Math.max(frameW, h);
  const dw = frameW * scale;
  const dh = h * scale;
  for (let i = 0; i < frames; i++) {
    ctx.drawImage(img, i * frameW, 0, frameW, h, (size - dw) / 2, (size - dh) / 2, dw, dh);
  }
  await includeGifFrames(src, ctx, dw, dh);
  const { data } = ctx.getImageData(0, 0, size, size);
  let left = size, top = size, right = 0, bottom = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] <= 16) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = y + 1;
    }
  }
  if (!right) return null;
  return { left: left / size, right: right / size, top: top / size, bottom: bottom / size };
}

const OverlayContextMenuClass = (typeof OverlayContextMenu !== 'undefined')
  ? OverlayContextMenu
  : (typeof require !== 'undefined' ? require('./components/overlay_context_menu.js').OverlayContextMenu : null);

const SpeechBubbleClass = (typeof SpeechBubbleComponent !== 'undefined')
  ? SpeechBubbleComponent
  : (typeof require !== 'undefined' ? require('./components/speech_bubble.js').SpeechBubbleComponent : null);

const ActionDockClass = (typeof ActionDockWingComponent !== 'undefined')
  ? ActionDockWingComponent
  : (typeof require !== 'undefined' ? require('./components/action_dock.js').ActionDockWingComponent : null);

const TalkBarClass = (typeof OverlayTalkBarComponent !== 'undefined')
  ? OverlayTalkBarComponent
  : (typeof require !== 'undefined' ? require('./components/talk_bar.js').OverlayTalkBarComponent : null);

const HudIconsLib = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./components/hud_icons.js') : null);

function _appHudIcon(name, size = 14, extraClass = '', strokeWidth = 2.0) {
  if (HudIconsLib && typeof HudIconsLib.renderHudIcon === 'function') {
    return HudIconsLib.renderHudIcon(name, size, extraClass, strokeWidth);
  }
  return `<svg class="hud-svg-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

const _EMOJI_STRIP_RE = /(?:\p{Extended_Pictographic}|\uFE0F|\u200D|[\u2600-\u27BF])/gu;

function _stripEmojis(str) {
  if (!str) return '';
  return String(str)
    .replace(_EMOJI_STRIP_RE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

const NOTIF_INITIAL_SHOW_MS = 5200;
const NOTIF_REMINDER_SHOW_MS = 3800;
const NOTIF_HOVER_HOLD_MS = 3200;
const NOTIF_PROGRESSIVE_REST_MS = Object.freeze([12000, 20000, 33000, 45000]);
const HOVER_DWELL_MS = 140;
const HOVER_BRIDGE_MS = 140;
const SNOOZE_ZZZ_WAVE_MS = 4800;

function computeUnaddressedSnoozeMs(backoffK = 0) {
  const k = Math.max(0, Math.floor(Number(backoffK) || 0));
  return Math.min(300000, Math.round(5000 * Math.pow(2, k)));
}

const TrueAiEngineClass = (typeof TrueAiEngine !== 'undefined')
  ? TrueAiEngine
  : (typeof require !== 'undefined' ? require('./ai/true_ai_engine.js').TrueAiEngine : null);

const CompanionLightingLib = (typeof window !== 'undefined' && window.CompanionLighting)
  ? window.CompanionLighting
  : (typeof require !== 'undefined' ? require('./lighting/companion_lighting.js') : null);

const ItemSpawnerClass = (typeof ItemSpawner !== 'undefined')
  ? ItemSpawner
  : (typeof require !== 'undefined' ? require('./items/item_spawner.js').ItemSpawner : null);

const HeartbeatClockModule = (typeof window !== 'undefined' && window.HeartbeatClockLib)
  ? window.HeartbeatClockLib
  : (typeof HeartbeatClock !== 'undefined'
    ? { HeartbeatClock, HeartbeatStratum: (typeof HeartbeatStratum !== 'undefined' ? HeartbeatStratum : null) }
    : (typeof require !== 'undefined' ? require('./core/heartbeat_clock.js') : null));

const ConsciousnessModule = (typeof window !== 'undefined' && window.ConsciousnessStreamLib)
  ? window.ConsciousnessStreamLib
  : (typeof WorldBlackboard !== 'undefined'
    ? { WorldBlackboard, ShellConsciousness: (typeof ShellConsciousness !== 'undefined' ? ShellConsciousness : null) }
    : (typeof require !== 'undefined' ? require('./core/consciousness_stream.js') : null));

const ResourceGovernorModule = (typeof window !== 'undefined' && window.ResourceGovernorLib)
  ? window.ResourceGovernorLib
  : (typeof ResourcePriorityGovernor !== 'undefined'
    ? { ResourcePriorityGovernor }
    : (typeof require !== 'undefined' ? require('./core/resource_governor.js') : null));

const PermissionGateModule = (typeof window !== 'undefined' && window.PermissionGateLib)
  ? window.PermissionGateLib
  : (typeof PermissionGate !== 'undefined'
    ? { PermissionGate, PermissionState: (typeof PermissionState !== 'undefined' ? PermissionState : null) }
    : (typeof require !== 'undefined' ? require('./sensory/permission_gate.js') : null));

const SensoryModalityModule = (typeof window !== 'undefined' && window.SensoryModalityLib)
  ? window.SensoryModalityLib
  : (typeof SensoryModalityRegistry !== 'undefined'
    ? { SensoryModalityRegistry }
    : (typeof require !== 'undefined' ? require('./sensory/sensory_modality_registry.js') : null));

const WorldAiDirectorModule = (typeof window !== 'undefined' && window.WorldAiDirectorLib)
  ? window.WorldAiDirectorLib
  : (typeof WorldAiDirector !== 'undefined'
    ? { WorldAiDirector, WorldPhase: (typeof WorldPhase !== 'undefined' ? WorldPhase : null), SwarmRole: (typeof SwarmRole !== 'undefined' ? SwarmRole : null) }
    : (typeof require !== 'undefined' ? require('./world/world_ai_director.js') : null));

const OverlayCharacterCardStoreClass = (typeof CharacterCardStore !== 'undefined')
  ? CharacterCardStore
  : (typeof require !== 'undefined' ? (() => { try { return require('./core/character_card_store.js').CharacterCardStore; } catch (_) { return null; } })() : null);

/** Characters shipping a dedicated landing.gif (its squash is baked in, so runtime squash is dampened). */
const LANDING_GIF_ASSET_DIRS = new Set(['luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'rei_ayanami_24fps', 'antigravity_witch_24fps', 'starlight_witch', 'yor_forger_24fps', 'yoruichi_24fps', 'zero_two_plugsuit_12fps', 'raven_24fps', 'lucy_24fps', 'lucy_lounge_12fps', 'kallen_24fps', 'cc_24fps', 'zero_lelouch_24fps', 'orbi_pink', 'orbi_navy', 'hot_ta', 'mentor_ta', 'antigravity_ta_24fps', 'cyber_ta', 'ekko', 'jinx', 'vesper', 'ignis', 'draco', 'draco_24fps', 'harry', 'kaori', 'korra', 'knight']);

/**
 * Represents a single autonomous desktop companion instance
 */
class CompanionInstance {
  constructor(shell, manager, options = {}) {
    this.shell = shell;
    this.id = shell.id;
    this.manager = manager;
    this.isFocused = false;
    this.unreadDialogue = '';
    this.unreadCount = 0;
    this.unreadMessages = [];
    this.notifCycleIdx = 0;
    this.notifVisiblePhase = true;
    this._notifCadenceTimer = null;
    this._notifSnoozeTimer = null;
    this._notifBumpTimer = null;
    this.backoffK = 0;
    this.snoozeUntilMs = 0;
    this.ignoredAutonomousCount = 0;
    this.nextAutonomousAllowedAtMs = 0;
    this._hoverDwellTimer = null;
    this._hoverBridgeTimer = null;
    this.isBubbleCollapsed = true;
    this.options = options || {};
    this.lastBanterTime = -99999;
    this.scale = options.scale !== undefined
      ? options.scale
      : (this.manager && this.manager.overlayApp && this.manager.overlayApp.currentScale !== undefined ? this.manager.overlayApp.currentScale : 0.50);

    const baseSize = 120;
    this.scaledW = Math.max(8, Math.round(baseSize * this.scale));
    this.scaledH = Math.max(8, Math.round(baseSize * this.scale));

    const appCfg = (this.manager && this.manager.overlayApp) ? this.manager.overlayApp : null;

    // Kinematic Physics Engine with Behavior Archetypes
    const useSharedHeartbeat = options.useExternalHeartbeat !== undefined
      ? Boolean(options.useExternalHeartbeat)
      : Boolean(appCfg && appCfg.heartbeatClock);

    this.physics = new PhysicsEngine({
      characterId: this.shell ? this.shell.id : options.characterId,
      shell: this.shell,
      scale: this.scale,
      width: this.scaledW,
      height: this.scaledH,
      fps: options.fps || (appCfg && appCfg.currentFps ? appCfg.currentFps : 24),
      useExternalHeartbeat: useSharedHeartbeat,
      gravity: options.gravity !== undefined ? options.gravity : (appCfg && appCfg.currentGravity !== undefined ? appCfg.currentGravity : 0.85),
      friction: options.friction !== undefined ? options.friction : (appCfg && appCfg.currentFriction !== undefined ? appCfg.currentFriction : 0.90),
      bounceFactor: options.bounceFactor !== undefined ? options.bounceFactor : (appCfg && appCfg.currentBounceFactor !== undefined ? appCfg.currentBounceFactor : 0.40),
      wallClimbEnabled: options.wallClimbEnabled !== undefined ? options.wallClimbEnabled : (appCfg && appCfg.wallClimbEnabled !== undefined ? appCfg.wallClimbEnabled : true),
      ceilingWalkEnabled: options.ceilingWalkEnabled !== undefined ? options.ceilingWalkEnabled : (appCfg && appCfg.ceilingWalkEnabled !== undefined ? appCfg.ceilingWalkEnabled : true),
      ...appCfg?.travelSettings,
      paceFactor: (options.paceFactor !== undefined)
        ? options.paceFactor
        : (appCfg && appCfg.currentPaceFactor !== undefined ? appCfg.currentPaceFactor : 1.0),
      cadenceMode: (options.cadenceMode !== undefined)
        ? options.cadenceMode
        : (appCfg && appCfg.currentCadence !== undefined ? appCfg.currentCadence : 'Bal'),
      isZenMode: Boolean(this.manager && this.manager.isZenMode),
      floorOffset: (options.floorOffset !== undefined)
        ? options.floorOffset
        : ((this.manager && this.manager.currentFloorOffset !== undefined) ? this.manager.currentFloorOffset : 0),
      displayTopology: (options.displayTopology !== undefined)
        ? options.displayTopology
        : ((this.manager && this.manager.displayTopology) ? this.manager.displayTopology : (appCfg ? appCfg.displayTopology : null)),
      taskbarAutoHide: (options.taskbarAutoHide !== undefined)
        ? Boolean(options.taskbarAutoHide)
        : Boolean((this.manager && this.manager.taskbarAutoHide) || (appCfg && appCfg.taskbarAutoHide)),
      x: options.x,
      y: options.y,
      isDeploymentDrop: Boolean(options.isDeploymentDrop),
      initialState: options.initialState
    });
    this._dockOnTouchdown = false;
    if (appCfg && appCfg.isDocked) {
      if (options.isDeploymentDrop) {
        this._dockOnTouchdown = true;
      } else {
        this.physics.isPinned = true;
      }
    }

    // Internal/External Consciousness Stream (Drives, Affect, Episodic Memory & Boltzmann Sampling)
    this.consciousness = (ConsciousnessModule && ConsciousnessModule.ShellConsciousness)
      ? new ConsciousnessModule.ShellConsciousness(this.id, {
        archetypeId: (this.physics && this.physics.archetype) ? this.physics.archetype.id : 'ENERGETIC',
        worldBlackboard: appCfg ? appCfg.worldBlackboard : null
      })
      : null;
    if (this.consciousness && this.physics && typeof this.physics.attachConsciousness === 'function') {
      this.physics.attachConsciousness(this.consciousness);
    }

    this.lightingEnabled = (options.lightingEnabled !== undefined)
      ? Boolean(options.lightingEnabled)
      : ((this.manager && this.manager.lightingEnabled !== undefined)
        ? Boolean(this.manager.lightingEnabled)
        : (appCfg && appCfg.lightingEnabled !== undefined ? Boolean(appCfg.lightingEnabled) : true));

    this.mascotEl = null;
    this.spriteImg = null;
    this._boundsBySrc = new Map();
    this.spriteBounds = null;
    this.spriteMirrored = false;
    this.headBadge = null;
    this.snoozePill = null;
    this._snoozePillTimer = null;
    this.isBadgeHovered = false;
    this.isMascotHovered = false;
    this.isHoverCardHovered = false;
    this.headCrownOffsetPx = 0;
    this.notifScale = 1.0;
    this.uiChromeScale = 1.0;

    if (typeof document !== 'undefined') {
      this._buildDOM();
      this._bindEvents();
      this.applyScale(this.scale);
    } else {
      this._syncHeadCrownOffset();
    }
    this._bindPhysics();
  }

  getHeadTopRatio() {
    return this.spriteBounds?.top ?? getShellHeadTopRatioFunc(this.shell);
  }

  getVisibleBounds(x, y, width = this.scaledW, height = this.scaledH) {
    const bounds = this.spriteBounds;
    if (!bounds) return { left: x, right: x + width, top: y, bottom: y + height, centerX: x + width / 2 };
    const left = x + Math.round(width * (this.spriteMirrored ? 1 - bounds.right : bounds.left));
    const right = x + Math.round(width * (this.spriteMirrored ? 1 - bounds.left : bounds.right));
    return {
      left, right, centerX: (left + right) / 2,
      top: y + Math.round(height * bounds.top),
      bottom: y + Math.round(height * bounds.bottom)
    };
  }

  getHeadCrownOffsetPx(height = this.scaledH) {
    return Math.max(0, Math.round(height * this.getHeadTopRatio()));
  }

  getNotifScale() {
    const h = Number(this.scaledH) || Math.max(18, Math.round(120 * (Number(this.scale) || 0.5)));
    return getNotifBubbleScaleFunc(h);
  }

  getUiChromeScale() {
    const h = Number(this.scaledH) || Math.max(18, Math.round(120 * (Number(this.scale) || 0.5)));
    return getUiChromeScaleFunc(h);
  }

  _syncCrownCeilingFlip(y = this.physics.y, x = this.physics.x) {
    const area = this.physics.activeMonitorWorkArea;
    const top = area?.y ?? 0;
    const rise = Math.max(30, 26 * this.uiChromeScale + 5, 24.5 * this.notifScale + 4.5);
    const shiftDown = y + this.headCrownOffsetPx - rise < top + 6;
    if (this._lastCrownShiftDown !== shiftDown) {
      this._lastCrownShiftDown = shiftDown;
      for (const el of [this.headBadge, this.hoverCard, this.snoozePill]) {
        el?.classList?.toggle?.('shift-down', shiftDown);
      }
    }

    // CSS knows each pill's actual width, including the changing unread count.
    const style = this.mascotEl?.style;
    if (style?.setProperty) {
      const center = x + this._crownCenterX;
      const minX = area?.x ?? 0;
      const maxX = minX + (area?.width ?? this.physics.windowWidth);
      style.setProperty('--crown-room-left', `${center - minX}px`);
      style.setProperty('--crown-room-right', `${maxX - center}px`);
    }
  }

  _syncHeadCrownOffset() {
    this.headCrownOffsetPx = this.getHeadCrownOffsetPx();
    this.notifScale = this.getNotifScale();
    this.uiChromeScale = this.getUiChromeScale();
    const { centerX, bottom } = this.getVisibleBounds(0, 0);
    this._crownCenterX = centerX;
    this.mascotEl?.style.setProperty?.('--shell-center-x', `${centerX}px`);
    this.mascotEl?.style.setProperty?.('--shell-feet-y', `${bottom}px`);
    const cssVal = `${this.headCrownOffsetPx}px`;
    const notifScaleVal = this.notifScale.toFixed(3);
    const uiScaleVal = this.uiChromeScale.toFixed(3);
    for (const el of [this.mascotEl, this.headBadge, this.hoverCard, this.snoozePill]) {
      if (el && el.style) {
        if (typeof el.style.setProperty === 'function') {
          el.style.setProperty('--head-crown-y', cssVal);
          el.style.setProperty('--notif-scale-live', notifScaleVal);
          el.style.setProperty('--ui-scale-live', uiScaleVal);
        }
        el.style['--head-crown-y'] = cssVal;
        el.style['--notif-scale-live'] = notifScaleVal;
        el.style['--ui-scale-live'] = uiScaleVal;
      }
    }
    this._lastCrownShiftDown = undefined;
    this._syncCrownCeilingFlip();
  }

  async _onSpriteLoaded() {
    const src = this.spriteImg.currentSrc || this.spriteImg.src;
    if (!this._boundsBySrc.has(src)) {
      // Unreadable images retain the catalog crown and frame edges.
      this._boundsBySrc.set(src, measureSpriteBounds(this.spriteImg).catch(() => null));
    }
    const pending = this._boundsBySrc.get(src);
    const bounds = await pending;
    if (this.spriteImg.src !== src || this._boundsBySrc.get(src) !== pending) return;
    this.spriteBounds = bounds;
    this._syncHeadCrownOffset();
    if (this.isFocused) {
      this.manager.updateAttachedUI(this.physics.x, this.physics.y, this.physics.isDragging);
    }
  }

  applyScale(scale) {
    this.scale = Math.max(0.01, Math.min(2.5, scale));
    const baseSize = 120;
    this.scaledW = Math.max(8, Math.round(baseSize * this.scale));
    this.scaledH = Math.max(8, Math.round(baseSize * this.scale));
    if (this.mascotEl) {
      this.mascotEl.style.width = `${this.scaledW}px`;
      this.mascotEl.style.height = `${this.scaledH}px`;
    }
    if (this.spriteImg) {
      this.spriteImg.style.width = `${this.scaledW}px`;
      this.spriteImg.style.height = `${this.scaledH}px`;
      this.spriteImg.style.maxWidth = `${this.scaledW}px`;
      this.spriteImg.style.maxHeight = `${this.scaledH}px`;
    }
    const p = this.physics;
    if (p) {
      const onFloor = Math.abs(p.y - p.floorY) < 1;
      const atRightWall = Math.abs(p.x - p.rightWallX) < 1;
      const windowWidth = globalThis.window?.innerWidth || p.windowWidth;
      const windowHeight = globalThis.window?.innerHeight || p.windowHeight;
      const area = p.activeMonitorWorkArea;
      // Keep growth near a seam from moving the frame center onto the next monitor.
      if (area && !p.isDragging && this.scaledW > p.width) {
        p.x = Math.min(p.x, area.x + area.width - this.scaledW - 10);
        p.y = Math.min(p.y, p.floorY + p.height - this.scaledH);
      }
      p.scale = this.scale;
      p.width = this.scaledW;
      p.height = this.scaledH;
      p.setBoundaries({
        windowWidth, windowHeight,
        floorOffset: this.manager?.currentFloorOffset ?? p.floorOffset,
        rightWallX: Math.max(p.leftWallX, windowWidth - p.width - 10)
      });
      if (!p.isDragging) {
        p.x = atRightWall ? p.rightWallX : Math.max(p.leftWallX, Math.min(p.x, p.rightWallX));
        p.y = onFloor ? p.floorY : Math.min(p.y, p.floorY);
      }
      if (p.surfaceRoute) p.setTravelSettings({});
      if (this.mascotEl) {
        this.mascotEl.style.left = `${Math.round(p.x)}px`;
        this.mascotEl.style.top = `${Math.round(p.y)}px`;
      }
      if (this.lightRig?.lastTickArgs) {
        this.lightRig.update({
          ...this.lightRig.lastTickArgs, x: p.x, y: p.y, floorY: p.floorY,
          size: p.width, now: performance.now()
        });
      }
    }
    this._syncHeadCrownOffset();
    if (this.isFocused && this.manager && this.physics) {
      this.manager.updateAttachedUI(this.physics.x, this.physics.y, Boolean(this.physics.isDragging));
    }
  }

  setFloorOffset(offset, immediate = false, taskbarAutoHide = undefined) {
    if (this.physics && typeof this.physics.setFloorOffset === 'function') {
      this.physics.setFloorOffset(offset, immediate, taskbarAutoHide);
    }
  }

  setDesktopWindows(windows) {
    if (this.physics && typeof this.physics.setDesktopWindows === 'function') {
      this.physics.setDesktopWindows(windows);
    }
  }

  _buildDOM() {
    const container = document.getElementById('mascotsContainer') || document.getElementById('overlayRoot');
    if (!container) return;

    this.mascotEl = document.createElement('div');
    this.mascotEl.className = 'shimeji-mascot-container';
    this.mascotEl.id = `mascot_${this.id}`;
    this.mascotEl.setAttribute('data-shell-id', this.id);
    if (this.physics) {
      this.mascotEl.style.left = `${Math.round(this.physics.x)}px`;
      this.mascotEl.style.top = `${Math.round(this.physics.y)}px`;
    }

    // L1a Standalone 28x27px Filled SVG Notification Bubble (zero outer pill, zero preview text)
    this.headBadge = document.createElement('div');
    this.headBadge.className = 'shimeji-head-badge shell-notif-bubble';
    this.headBadge.id = `badge_${this.id}`;
    this.headBadge.title = `Read message from ${this.shell.shortName || this.shell.name}`;
    this.headBadge.setAttribute('aria-label', `Read message from ${this.shell.shortName || this.shell.name}`);
    const notifSvg = (HudIconsLib && typeof HudIconsLib.renderNotifBubbleSvg === 'function')
      ? HudIconsLib.renderNotifBubbleSvg(`notifGrad_${this.id}`)
      : `<svg class="notif-bubble-svg" width="28" height="27" viewBox="0 0 28 27" fill="none" aria-hidden="true"><circle cx="14" cy="12" r="11" fill="currentColor"/></svg>`;
    this.headBadge.innerHTML = `
      <span class="notif-svg-stage">
        ${notifSvg}
      </span>
      <span class="notif-green-dot" aria-hidden="true"><span class="notif-count">1</span></span>
    `;

    // L3 Minimal 24px Hover Pill & Unified 26px Combined Hover-Notification Pill
    this.hoverCard = document.createElement('div');
    this.hoverCard.className = 'shimeji-hover-card shell-hover-pill';
    this.hoverCard.id = `hover_card_${this.id}`;
    this._updateHoverCardContent();

    // L1b Borderless 3-Glyph Floating SVG Zzz Wave (4800ms on Snooze entry -> fades to total silence)
    this.snoozePill = document.createElement('div');
    this.snoozePill.className = 'shimeji-snooze-pill shell-snooze-pill';
    this.snoozePill.id = `snooze_${this.id}`;
    this.snoozePill.style.display = 'none';
    const snoozeSvg = (HudIconsLib && typeof HudIconsLib.renderSnoozeZzzSvg === 'function')
      ? HudIconsLib.renderSnoozeZzzSvg()
      : `<svg class="snooze-zzz-svg" width="34" height="30" viewBox="0 0 34 30" fill="none" aria-hidden="true"><path class="zzz-glyph zzz-1" d="M4 21h6l-6 6h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    this.snoozePill.innerHTML = snoozeSvg;

    // Sprite image
    this.spriteImg = document.createElement('img');
    this.spriteImg.className = 'shimeji-sprite-img';
    this.spriteImg.id = `sprite_${this.id}`;
    this.spriteImg.style.transition = 'none';
    const initialSpriteSrc = this._getSpriteForState(this.physics.state);
    this.spriteImg.src = initialSpriteSrc;
    this._syncStripClass(initialSpriteSrc);
    this.spriteImg.alt = this.shell.name;
    this.spriteImg.onerror = () => {
      // Safe character-isolated fallback: Always fall back to THIS character's own idle GIF or avatar, NEVER Luffy!
      if (this.spriteImg && this.spriteImg.classList && typeof this.spriteImg.classList.remove === 'function') {
        this.spriteImg.classList.remove(
          'sprite-strip-24fps', 'sprite-strip-24fps-alt',
          'sprite-strip-12fps', 'sprite-strip-12fps-alt',
          'sprite-strip-10fps', 'sprite-strip-10fps-alt',
          'sprite-strip-8fps', 'sprite-strip-8fps-alt'
        );
      }
      const ticker = (typeof getSharedSpriteStripTickerFunc === 'function') ? getSharedSpriteStripTickerFunc() : null;
      if (ticker && typeof ticker.releaseElement === 'function') {
        ticker.releaseElement(this.spriteImg);
      }
      this._lastStripUrl = null;
      const physDir = this._physAssetDir();
      const dir = physDir ? this._baseAssetDir() : '';
      const idleFallback = dir ? `${dir}/idle.gif` : '';
      const avatarFallback = this.shell.avatar || '';

      if (idleFallback && !this.spriteImg.src.endsWith('/idle.gif')) {
        this.spriteImg.src = idleFallback;
      } else if (avatarFallback && !this.spriteImg.src.endsWith(avatarFallback)) {
        this.spriteImg.src = avatarFallback;
      }
    };

    this.mascotEl.appendChild(this.headBadge);
    this.mascotEl.appendChild(this.hoverCard);
    this.mascotEl.appendChild(this.snoozePill);
    this.mascotEl.appendChild(this.spriteImg);
    this.rig = OverlayLibrary?.record(this.shell)?.rig;
    if (this.rig && typeof drawShellRig === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      canvas.className = 'shimeji-sprite-img';
      canvas.setAttribute('aria-label', this.shell.name);
      this.rigCtx = canvas.getContext('2d');
      if (this.rigCtx) {
        this.mascotEl.appendChild(canvas);
        this.spriteImg.style.display = 'none';
        this._paintRig();
      }
    }
    container.appendChild(this.mascotEl);
    this._syncHeadCrownOffset();
    this.spriteImg.onload = () => this._onSpriteLoaded();

    // Living light: floor contact shadow (in the shared layer) + signature aura/motes (in mascot)
    this.lightRig = CompanionLightingLib
      ? new CompanionLightingLib.CompanionLightRig({
        mascotEl: this.mascotEl,
        spriteImg: this.spriteImg,
        layerEl: container,
        assetDir: this.shell.assetDir,
        hasBakedLanding: LANDING_GIF_ASSET_DIRS.has(this.shell.assetDir),
        enabled: this.lightingEnabled
      })
      : null;
  }

  getMood() {
    if (this.physics && this.physics.isSnoozed) return 'Sleepy';
    if (this.physics && this.physics.isZenMode) return 'Serene';
    if (this.physics && this.physics.state === PhysicsState.MEAT_FEAST) return 'Feasting';
    if (this.coupleRelationshipMood) return _stripEmojis(this.coupleRelationshipMood);
    if (this.physics && this.physics.state === PhysicsState.CHEER) return 'Ecstatic';
    if (this.physics && (this.physics.state === PhysicsState.CLIMBING_WALL || this.physics.state === PhysicsState.CEILING_CRAWL)) return 'Adventurous';
    if (this.physics && this.physics.state === PhysicsState.BALLOON) return 'Floating';
    if (this.physics && this.physics.isPinned) return 'Anchored';

    const archId = (this.physics && this.physics.archetype) ? this.physics.archetype.id : '';
    switch (archId) {
      case 'HYPERACTIVE': return 'Energetic';
      case 'STOIC_WANDERER': return 'Contemplative';
      case 'TIMID_CURIOUS': return 'Curious';
      case 'COSMIC_FLOAT': return 'Weightless';
      case 'ALOOF_CONFIDENT': return 'Cool & Confident';
      case 'CHIBI_CELEBRATOR': return 'Cheerful';
      case 'METHODICAL_NAVIGATOR': return 'Observant';
      case 'DYNAMIC_RUSHER': return 'Fired Up';
      default: return 'Peaceful';
    }
  }

  getConsciousnessMood() {
    if (this.consciousness && typeof this.consciousness.getMoodDescriptor === 'function') {
      return _stripEmojis(this.consciousness.getMoodDescriptor());
    }
    return this.getMood();
  }

  _formatHoverPersonaName(rawName) {
    const cleaned = _stripEmojis(rawName || 'Shell')
      .replace(/\s*\(.*?\)\s*/g, ' ')
      .replace(/\b\d+f(?:ps)?\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned || _stripEmojis(rawName || 'Shell');
  }

  _updateHoverCardContent() {
    if (!this.hoverCard) return;
    const shortName = this._formatHoverPersonaName(this.shell.shortName || this.shell.name || 'Shell');
    const isAppMuted = Boolean(
      (this.manager && this.manager.overlayApp && (typeof this.manager.overlayApp.isMuteMode === 'function' ? this.manager.overlayApp.isMuteMode() : this.manager.overlayApp.isMuted)) ||
      (this.options && (this.options.isMuted || (typeof this.options.isMuteMode === 'function' && this.options.isMuteMode())))
    );
    const isBubbleHidden = Boolean(
      (this.manager && this.manager.overlayApp && typeof this.manager.overlayApp.isChatBubbleHidden === 'function' && this.manager.overlayApp.isChatBubbleHidden()) ||
      (this.options && (this.options.hideChatBubble || this.options.chatDisplayMode === 'hide chat bubble'))
    );
    const hasUnread = Boolean(!isAppMuted && !isBubbleHidden && this.unreadCount > 0 && this.isBubbleCollapsed);

    if (this.hoverCard.classList && typeof this.hoverCard.classList.toggle === 'function') {
      this.hoverCard.classList.toggle('is-combined-notif', hasUnread);
    }

    const meter = globalThis.Growth?.hover(this.shell) || '';
    // Keep the ready button mounted through status ticks and pointer presses.
    const status = [shortName, hasUnread, this.unreadCount, meter, this.physics?.isPinned,
      this.physics?.state, this.physics?.isZenMode].join('|');
    if (this._hoverStatus === status && this.hoverCard.innerHTML) return;
    this._hoverStatus = status;
    if (hasUnread) {
      const countLabel = this.unreadCount > 9 ? '9+' : String(this.unreadCount);
      const talkSvg = (HudIconsLib && typeof HudIconsLib.renderFilledTrayIcon === 'function')
        ? HudIconsLib.renderFilledTrayIcon('trayTalk', 12, 'hover-notif-svg hover-notif-icon')
        : _appHudIcon('trayTalk', 12, 'hover-notif-svg hover-notif-icon', 0);
      this.hoverCard.innerHTML = `<span class="hover-name hover-card-name">${shortName}</span>${meter}<span class="hover-notif-group">${talkSvg}<span class="hover-notif-badge hover-notif-count">${countLabel}</span></span>`;
      return;
    }

    let activeStateLabel = '';
    if (this.physics) {
      if (this.physics.isPinned) activeStateLabel = 'Pinned';
      else if (this.physics.state === PhysicsState.CLIMBING_WALL) activeStateLabel = 'Climbing';
      else if (this.physics.state === PhysicsState.CEILING_CRAWL) activeStateLabel = 'Ceiling';
      else if (this.physics.isZenMode) activeStateLabel = 'Zen';
    }
    const metaHtml = activeStateLabel
      ? `<span class="hover-meta"><span class="hover-sep hover-card-sep" aria-hidden="true"></span><span class="hover-state-text hover-card-mood">${activeStateLabel}</span></span>`
      : '';
    this.hoverCard.innerHTML = `<span class="hover-status-dot hover-card-dot"></span><span class="hover-name hover-card-name">${shortName}</span>${metaHtml}${meter}`;
  }

  _updateStatusIndicators(state = null) {
    const curState = state || (this.physics ? this.physics.state : 'IDLE');
    if (this.statusDot) {
      let stateClass = 'active';
      if (this.physics && this.physics.isSnoozed) stateClass = 'snooze';
      else if (this.physics && this.physics.isPinned) stateClass = 'pinned';
      else if (this.physics && this.physics.isZenMode) stateClass = 'zen';
      else if (curState === PhysicsState.MEAT_FEAST || curState === PhysicsState.CHEER) stateClass = 'special';

      this.statusDot.className = `shimeji-status-dot ${stateClass}`;
      this.statusDot.title = `${this.shell.shortName || this.shell.name} • ${curState}`;
    }
    const isCardVisible = this.hoverCard && this.hoverCard.classList && (
      typeof this.hoverCard.classList.contains === 'function'
        ? this.hoverCard.classList.contains('visible')
        : (this.hoverCard.classList.classes ? Boolean(this.hoverCard.classList.classes['visible']) : false)
    );
    if (isCardVisible) {
      this._updateHoverCardContent();
    }
  }

  _physAssetDir() {
    return this.shell && this.shell.assetDir ? resolvePhysicalCharDirFunc(this.shell.assetDir) : '';
  }

  _baseAssetDir(physOverride) {
    const dir = physOverride || this._physAssetDir() || (this.shell && this.shell.assetDir) || 'ghostshell';
    return getShellAssetBasePathFunc({ ...(this.shell || {}), assetDir: dir });
  }

  _toStripUrlIfEnabled(srcUrl) {
    const physDir = this._physAssetDir();
    if (!physDir || !uses24FpsSpriteStripsFunc(physDir) || !srcUrl) {
      return srcUrl;
    }
    const s = String(srcUrl);
    if (s.includes('/sheets/') && s.endsWith('_strip.png')) {
      return s;
    }
    if (s.endsWith('.gif')) {
      const actName = s.slice(s.lastIndexOf('/') + 1, -4);
      const base = s.slice(0, s.lastIndexOf('/'));
      if (OverlayLibrary?.record(this.shell)) {
        const existing = OverlayLibrary.file(this.shell, actName, true);
        return existing ? base + '/' + existing : srcUrl;
      }
      return `${base}/sheets/${actName}_strip.png`;
    }
    return s;
  }

  _syncStripClass(srcUrl) {
    if (!this.spriteImg || !this.spriteImg.classList) return;
    const normUrl = srcUrl ? String(srcUrl) : '';
    const isStrip = Boolean(normUrl && normUrl.includes('/sheets/') && normUrl.endsWith('_strip.png'));
    const stripFps = isStrip
      ? (getStripFrameCountFunc
          ? getStripFrameCountFunc(this.shell, normUrl)
          : ((uses12FpsSpriteStripsFunc(this.shell && this.shell.assetDir) || normUrl.includes('/lucy_lounge_12fps/sheets/') || (this.shell && this.shell.fps === 12)) ? 12 : 24))
      : 0;

    const setCls = (cls, on) => {
      if (typeof this.spriteImg.classList.toggle === 'function') {
        this.spriteImg.classList.toggle(cls, on);
      } else if (on && typeof this.spriteImg.classList.add === 'function') {
        this.spriteImg.classList.add(cls);
      } else if (!on && typeof this.spriteImg.classList.remove === 'function') {
        this.spriteImg.classList.remove(cls);
      }
    };

    for (const tier of [24, 12, 10, 8]) {
      const active = stripFps === tier;
      setCls(`sprite-strip-${tier}fps`, active);
      if (!active) setCls(`sprite-strip-${tier}fps-alt`, false);
    }

    const ticker = (typeof getSharedSpriteStripTickerFunc === 'function') ? getSharedSpriteStripTickerFunc() : null;
    if (isStrip && stripFps > 0) {
      const altCls = `sprite-strip-${stripFps}fps-alt`;
      if (this._lastStripUrl !== undefined && this._lastStripUrl !== null && this._lastStripUrl !== normUrl) {
        const curAlt = typeof this.spriteImg.classList.contains === 'function'
          ? this.spriteImg.classList.contains(altCls)
          : Boolean(this._stripAltPhase);
        const nextAlt = !curAlt;
        this._stripAltPhase = nextAlt;
        setCls(altCls, nextAlt);
      }
      this._lastStripUrl = normUrl;
      if (ticker && typeof ticker.registerElement === 'function') {
        ticker.registerElement(this.spriteImg, { fps: stripFps });
      }
    } else {
      this._lastStripUrl = null;
      this._stripAltPhase = false;
      if (ticker && typeof ticker.releaseElement === 'function') {
        ticker.releaseElement(this.spriteImg);
      }
    }
  }

  _paintRig() {
    const ctx = this.rigCtx;
    if (!ctx) return;
    const key = OverlayLibrary.rigAction(this.physics);
    const now = performance.now();
    if (this._rigAction !== key) {
      this._rigAction = key;
      this._rigSince = now;
    }
    ctx.canvas.style.transform = this.spriteImg.style.transform;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    const drawn = drawShellRig(ctx, this.rig, key, (now - this._rigSince) / 1000, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
    if (!drawn) {
      ctx.canvas.remove();
      this.rigCtx = null;
      this.spriteImg.style.display = '';
    }
  }

  _usesIndexedPose() {
    if (!OverlayLibrary?.record(this.shell)) return false;
    const p = this.physics;
    return OverlayLibrary.record(this.shell).rig || this.shell.isModularPack || p?.surfaceRoute ||
      (p?.state === PhysicsState.CHEER && OverlayLibrary.file(this.shell, p.currentActionName));
  }

  _getSpriteForState(state) {
    const physDir = this._physAssetDir();
    if (!physDir) {
      return this.shell.avatar || '';
    }

    const dir = this._baseAssetDir(physDir);

    if (!this.shell.capabilities?.clips && this._usesIndexedPose() &&
        (state !== PhysicsState.MEAT_FEAST || OverlayLibrary.record(this.shell).rig)) {
      const source = OverlayLibrary.fromState(this.shell, state, this.physics, uses24FpsSpriteStripsFunc(physDir));
      if (source) return dir + '/' + source;
    }

    if (this.shell.capabilities && this.shell.capabilities.clips) {
      const resolve = typeof resolvePackClip === 'function' ? resolvePackClip : require('./data.js').resolvePackClip;
      return dir + '/' + resolve(this.shell, state, this.physics);
    }

    // Curated strip-pipeline walk/run GIFs override shime pose stepping (e.g. Jinx, Nami, Law, Zoro)
    const runGifName = (this.physics && this.physics.currentFallbackGif === 'dash.gif') ? 'dash.gif' : 'run.gif';
    const effectiveLocoGif = (state === PhysicsState.WALK)
      ? 'walk.gif'
      : (state === PhysicsState.RUN
        ? runGifName
        : (state === PhysicsState.FLOOR_CRAWL
          ? 'crawl.gif'
          : ((state !== PhysicsState.MEAT_FEAST && state !== PhysicsState.BALLOON && state !== PhysicsState.LAND && this.physics) ? this.physics.currentFallbackGif : null)));
    if (usesLocomotionGifFunc(physDir, effectiveLocoGif)) {
      return this._toStripUrlIfEnabled(`${dir}/${effectiveLocoGif}`);
    }

    // Discrete multi-pose frame indexing for Shimeji characters with 48 frames
    const caps = (this.shell && this.shell.capabilities) || (PackCapabilitiesMap && PackCapabilitiesMap.get(physDir)) || null;
    const hasClimb = Boolean(caps && caps.hasClimbGif) || ['ghostshell', 'ghostshell_ghost', 'aria', 'brook', 'franky', 'hinata', 'jinbe', 'law', 'menhera', 'nami', 'nezuko', 'robin', 'sanji', 'usopp', 'zoro', 'luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'rei_ayanami_24fps', 'antigravity_witch_24fps', 'starlight_witch', 'yor_forger_24fps', 'yoruichi_24fps', 'zero_two_plugsuit_12fps', 'raven_24fps', 'lucy_24fps', 'lucy_lounge_12fps', 'kallen_24fps', 'cc_24fps', 'zero_lelouch_24fps', 'chopper', 'antigravity', 'orbi_pink', 'orbi_navy', 'antigravity_ta_24fps', 'cyber_ta', 'ekko', 'jinx', 'vesper', 'ignis', 'draco', 'draco_24fps', 'harry', 'kaori', 'korra'].includes(physDir) || ['antigravity_witch_24fps', 'antigravity_ta_24fps'].includes(this.shell.assetDir);
    const hasCrawl = Boolean(caps && caps.hasCrawlGif) || ['ghostshell', 'ghostshell_ghost', 'aria', 'brook', 'franky', 'hinata', 'jinbe', 'law', 'menhera', 'nami', 'nezuko', 'robin', 'sanji', 'usopp', 'zoro', 'luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'rei_ayanami_24fps', 'antigravity_witch_24fps', 'starlight_witch', 'yor_forger_24fps', 'yoruichi_24fps', 'zero_two_plugsuit_12fps', 'raven_24fps', 'lucy_24fps', 'lucy_lounge_12fps', 'kallen_24fps', 'cc_24fps', 'zero_lelouch_24fps', 'chopper', 'antigravity', 'orbi_pink', 'orbi_navy', 'antigravity_ta_24fps', 'cyber_ta', 'ekko', 'jinx', 'vesper', 'ignis', 'draco', 'draco_24fps', 'harry', 'kaori', 'korra'].includes(physDir) || ['antigravity_witch_24fps', 'antigravity_ta_24fps'].includes(this.shell.assetDir);
    const hasSleep = Boolean(caps && caps.hasSleepGif) || ['ghostshell', 'ghostshell_ghost', 'aria', 'brook', 'franky', 'hinata', 'jinbe', 'law', 'menhera', 'nami', 'nezuko', 'robin', 'sanji', 'usopp', 'zoro', 'luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'rei_ayanami_24fps', 'antigravity_witch_24fps', 'starlight_witch', 'yor_forger_24fps', 'yoruichi_24fps', 'zero_two_plugsuit_12fps', 'raven_24fps', 'lucy_24fps', 'lucy_lounge_12fps', 'kallen_24fps', 'cc_24fps', 'zero_lelouch_24fps', 'chopper', 'antigravity', 'orbi_pink', 'orbi_navy', 'antigravity_ta_24fps', 'cyber_ta', 'ekko', 'jinx', 'vesper', 'ignis', 'draco', 'draco_24fps', 'harry', 'kaori', 'korra'].includes(physDir) || ['antigravity_witch_24fps', 'antigravity_ta_24fps'].includes(this.shell.assetDir);
    const hasBalloon = Boolean(caps && caps.hasBalloonGif) || ['luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'rei_ayanami_24fps', 'antigravity_witch_24fps', 'starlight_witch', 'yor_forger_24fps', 'yoruichi_24fps', 'zero_two_plugsuit_12fps', 'raven_24fps', 'lucy_24fps', 'lucy_lounge_12fps', 'kallen_24fps', 'cc_24fps', 'zero_lelouch_24fps', 'antigravity', 'law', 'nezuko', 'orbi_pink', 'orbi_navy', 'antigravity_ta_24fps', 'cyber_ta', 'ekko', 'jinx', 'vesper', 'ignis', 'draco', 'draco_24fps', 'harry', 'kaori', 'korra'].includes(physDir) || ['antigravity_witch_24fps', 'antigravity_ta_24fps'].includes(this.shell.assetDir);
    const hasLanding = Boolean(caps && caps.hasLandingGif) || LANDING_GIF_ASSET_DIRS.has(physDir);
    const isFull24Fps = usesFull24FpsGifsFunc(physDir) || usesFull24FpsGifsFunc(this.shell.assetDir);
    const luffyBalloonFall = physDir.startsWith('luffy') || (this.physics && this.physics.currentFallbackGif === 'balloon.gif');
    const usesBalloonOrLandingGif = (
      state === PhysicsState.BALLOON ||
      (state === PhysicsState.LAND && hasLanding) ||
      (state === PhysicsState.FALL && hasBalloon && luffyBalloonFall && (!this.physics || this.physics.currentFallbackGif !== 'fall.gif'))
    );
    if (!isFull24Fps && state !== PhysicsState.MEAT_FEAST && !usesBalloonOrLandingGif && hasShimeFramesFunc(this.shell.assetDir) && this.physics && this.physics.currentPoseFrame) {
      return `${dir}/${this.physics.currentPoseFrame}`;
    }

    if (isFull24Fps && (state === 'dragged' || (PhysicsState && state === PhysicsState.DRAGGED) || (this.physics && this.physics.isDragging))) {
      return this._toStripUrlIfEnabled(`${dir}/dragged.gif`);
    }

    switch (state) {
      case PhysicsState.WALK:
        return this._toStripUrlIfEnabled(`${dir}/walk.gif`);
      case PhysicsState.RUN: {
        const runGif = (this.physics && this.physics.currentFallbackGif === 'dash.gif') ? 'dash.gif' : 'run.gif';
        return this._toStripUrlIfEnabled(`${dir}/${runGif}`);
      }
      case PhysicsState.FLOOR_CRAWL: {
        const hasShimeFn = typeof hasShimeFramesFunc === 'function' ? hasShimeFramesFunc : (typeof hasShimeFrames === 'function' ? hasShimeFrames : null);
        return this._toStripUrlIfEnabled((isFull24Fps || hasCrawl) ? `${dir}/crawl.gif` : ((hasShimeFn && hasShimeFn(physDir)) ? `${dir}/shime20.png` : `${dir}/walk.gif`));
      }
      case PhysicsState.CLIMBING_WALL:
        return this._toStripUrlIfEnabled(hasClimb ? `${dir}/climb.gif` : `${dir}/walk.gif`);
      case PhysicsState.CEILING_CRAWL:
        if (isFull24Fps) return this._toStripUrlIfEnabled(`${dir}/ceiling.gif`);
        return this._toStripUrlIfEnabled(hasCrawl ? `${dir}/crawl.gif` : `${dir}/walk.gif`);
      case PhysicsState.BALLOON:
        return this._toStripUrlIfEnabled(hasBalloon ? `${dir}/balloon.gif` : `${dir}/fall.gif`);
      case PhysicsState.FALL: {
        const useBalloonInFall = hasBalloon && (physDir.startsWith('luffy') || (this.physics && this.physics.currentFallbackGif === 'balloon.gif')) && (!this.physics || this.physics.currentFallbackGif !== 'fall.gif');
        return this._toStripUrlIfEnabled(useBalloonInFall ? `${dir}/balloon.gif` : `${dir}/fall.gif`);
      }
      case PhysicsState.JUMP:
        if (isFull24Fps) return this._toStripUrlIfEnabled(`${dir}/jump.gif`);
        return physDir === 'antigravity' ? `${dir}/levitate.gif` : `${dir}/walk.gif`;
      case 'special':
      case PhysicsState.MEAT_FEAST: {
        const specialMap = {
          ghostshell: 'special.gif',
          ghostshell_ghost: 'special.gif',
          luffy: 'meat.gif',
          luffy_24fps: 'gear_5_transform.gif',
          luffy_gear5_24fps: 'bajrang_dawn_punch.gif',
          rei_ayanami_24fps: 'eva_entry_plug_boarding.gif',
          antigravity_witch_24fps: 'zero_g_hover_wand.gif',
          yor_forger_24fps: 'thorn_princess_stiletto_dance.gif',
          yoruichi_24fps: 'shunko_raijin_aura.gif',
          zero_two_plugsuit_12fps: 'strelizia_stampede_awakening.gif',
          raven_24fps: 'azarath_soul_levitate.gif',
          lucy_24fps: 'lunar_moon_gaze.gif',
          lucy_lounge_12fps: 'lunar_moon_gaze.gif',
          kallen_24fps: 'guren_cockpit_boarding.gif',
          cc_24fps: 'cheese_kun_cuddle.gif',
          zero_lelouch_24fps: 'geass_absolute_command.gif',
          gojo: 'hollow_purple.gif',
          antigravity: 'levitate.gif',
          zoro: 'santoryu.gif',
          nami: 'clima_tact.gif',
          sanji: 'diable_jambe.gif',
          chopper: 'cotton_candy.gif',
          robin: 'bloom_clutch.gif',
          usopp: 'kuro_kabuto.gif',
          franky: 'super_pose.gif',
          brook: 'soul_concert.gif',
          jinbe: 'fishman_karate.gif',
          hinata: 'twin_lion_fists.gif',
          zerotwo: 'honey_toast.gif',
          sora: 'keyblade.gif',
          pip: 'bounce.gif',
          roz: 'turntable.gif',
          viper: 'missile_lock.gif',
          cyra: 'hologram_scan.gif',
          jennie: 'solo_pose.gif',
          lisa: 'thai_roti.gif',
          menhera: 'heart_hug.gif',
          law: 'room_shambles.gif',
          nezuko: 'exploding_blood.gif',
          mel: 'golden_aegis.gif',
          caitlyn: 'hextech_snipe.gif',
          jinx: 'super_mega_death_rocket.gif',
          vi: 'atlas_shockwave.gif',
          orbi_pink: 'snow_day_custom.gif',
          orbi_navy: 'snow_day_custom.gif',
          hot_ta: 'code_review.gif',
          antigravity_ta_24fps: 'zero_g_singularity.gif',
          ekko: 'special.gif',
          vesper: 'astral_nova.gif',
          ignis: 'solar_flare.gif',
          draco: 'serpensortia.gif',
          draco_24fps: 'serpensortia.gif',
          harry: 'expelliarmus.gif',
          kaori: 'koi_blaze.gif',
          korra: 'avatar_state.gif',
          knight: 'shield_guard.gif',
          // Modular OSS pack slugs mapped to verified special GIFs
          rubber_pirate: 'meat.gif',
          triple_blade_wanderer: 'santoryu.gif',
          weather_navigator: 'clima_tact.gif',
          flame_chef: 'diable_jambe.gif',
          candy_reindeer: 'cotton_candy.gif',
          flora_archaeologist: 'bloom_clutch.gif',
          cola_cyborg: 'super_pose.gif',
          soul_bard: 'soul_concert.gif',
          ocean_paladin: 'fishman_karate.gif',
          slingshot_inventor: 'kuro_kabuto.gif',
          spatial_surgeon: 'room_shambles.gif',
          limitless_sorcerer: 'hollow_purple.gif',
          horned_darling: 'honey_toast.gif',
          carmine_sweetheart: 'honey_toast.gif',
          lavender_fist: 'twin_lion_fists.gif',
          key_wanderer: 'keyblade.gif',
          forest_automaton: 'turntable.gif',
          ruby_idol: 'solo_pose.gif',
          spotlight_dancer: 'thai_roti.gif',
          cozy_hoodie_chibi: 'heart_hug.gif',
          bamboo_guardian: 'exploding_blood.gif',
          gilded_stateswoman: 'golden_aegis.gif',
          hex_sheriff: 'hextech_snipe.gif',
          loose_cannon: 'super_mega_death_rocket.gif',
          impact_brawler: 'atlas_shockwave.gif',
          chronobreak_scout: 'special.gif',
          serpent_heiress: 'serpensortia.gif',
          serpent_duelist: 'serpensortia.gif',
          scarlet_duelist: 'expelliarmus.gif',
          elemental_champion: 'avatar_state.gif',
          elastic_captain: 'gear_5_transform.gif',
          sun_liberator: 'bajrang_dawn_punch.gif',
          plugsuit_pilot_zero: 'eva_entry_plug_boarding.gif',
          thorn_assassin: 'thorn_princess_stiletto_dance.gif',
          shadow_mystic: 'azarath_soul_levitate.gif',
          prism_netrunner: 'lunar_moon_gaze.gif',
          lunar_lounger: 'lunar_moon_gaze.gif',
          crimson_ace: 'guren_cockpit_boarding.gif',
          emerald_empress: 'cheese_kun_cuddle.gif',
          masked_tactician: 'geass_absolute_command.gif',
          flash_goddess: 'shunko_raijin_aura.gif',
          carmine_pilot: 'strelizia_stampede_awakening.gif',
          automata_blade: 'special.gif',
          moon_guardian: 'special.gif',
          shadow_wolf: 'special.gif',
          steam_brawler: 'special.gif',
          steam_bruiser: 'special.gif',
          vocal_cyber_idol: 'special.gif',
          skate_cadet: 'cheer.gif',
          live_skater: 'soda_chug.gif',
          portrait_skater: 'wink_peace.gif'
        };
        if (
          (this.shell.assetDir === 'rei_ayanami_24fps' || this.shell.assetDir === 'antigravity_witch_24fps' || this.shell.assetDir === 'yor_forger_24fps' || this.shell.assetDir === 'yoruichi_24fps' || this.shell.assetDir === 'zero_two_plugsuit_12fps' || this.shell.assetDir === 'raven_24fps' || this.shell.assetDir === 'lucy_24fps' || this.shell.assetDir === 'lucy_lounge_12fps' || this.shell.assetDir === 'kallen_24fps' || this.shell.assetDir === 'cc_24fps' || this.shell.assetDir === 'zero_lelouch_24fps' || this.shell.assetDir === 'plugsuit_pilot_zero' || this.shell.assetDir === 'thorn_assassin' || this.shell.assetDir === 'flash_goddess' || this.shell.assetDir === 'carmine_pilot' || this.shell.assetDir === 'shadow_mystic' || this.shell.assetDir === 'prism_netrunner' || this.shell.assetDir === 'lunar_lounger' || this.shell.assetDir === 'crimson_ace' || this.shell.assetDir === 'emerald_empress' || this.shell.assetDir === 'masked_tactician') &&
          this.physics &&
          (this.physics.currentFallbackGif === 'meat_feast.gif' || this.physics.currentFallbackGif === 'meat.gif')
        ) {
          return this._toStripUrlIfEnabled(`${dir}/${this.physics.currentFallbackGif}`);
        }
        const specialGif = specialMap[this.shell.assetDir] || specialMap[physDir] || 'cheer.gif';
        return this._toStripUrlIfEnabled(`${dir}/${specialGif}`);
      }
      case PhysicsState.CHEER:
        if (this.physics && this.physics.currentFallbackGif && this.physics.currentFallbackGif !== 'cheer.gif') {
          return this._toStripUrlIfEnabled(`${dir}/${this.physics.currentFallbackGif}`);
        }
        return this._toStripUrlIfEnabled(`${dir}/cheer.gif`);
      case PhysicsState.SITTING:
        return this._toStripUrlIfEnabled(`${dir}/sit.gif`);
      case PhysicsState.LEDGE_DANGLE: {
        const hasShimeFn = typeof hasShimeFramesFunc === 'function' ? hasShimeFramesFunc : (typeof hasShimeFrames === 'function' ? hasShimeFrames : null);
        if (!isFull24Fps && hasShimeFn && hasShimeFn(physDir)) {
          return `${dir}/shime11.png`;
        }
        return this._toStripUrlIfEnabled(`${dir}/sit.gif`);
      }
      case PhysicsState.SLEEPING:
        return this._toStripUrlIfEnabled(hasSleep ? `${dir}/sleep.gif` : `${dir}/sit.gif`);
      case PhysicsState.LAND:
        return this._toStripUrlIfEnabled(hasLanding
          ? `${dir}/landing.gif`
          : (physDir === 'ghostshell' ? `${dir}/shime18.png` : `${dir}/idle.gif`));
      case PhysicsState.IDLE:
      default:
        return this._toStripUrlIfEnabled(`${dir}/idle.gif`);
    }
  }

  _updatePerchGuide() {
    const p = this.physics;
    const target = p.isDragging && !this.manager?.overlayApp?.isOverDragCloseTarget && p.dragLanding?.().target;
    if (!target) {
      if (this._perchGuide) this._perchGuide.hidden = true;
      return;
    }
    if (!this._perchGuide) {
      const parent = this.mascotEl?.parentElement;
      if (!parent) return;
      this._perchGuide = document.createElement('div');
      this._perchGuide.className = 'window-perch-guide';
      this._perchGuide.setAttribute('aria-hidden', 'true');
      parent.appendChild(this._perchGuide);
    }
    const { goal, win } = target;
    const guide = this._perchGuide;
    const width = Math.min(win.width, Math.max(84, p.width * 1.4));
    guide.style.width = width + 'px';
    guide.style.left = Math.max(win.x, Math.min(win.x + win.width - width, goal.x + (p.width - width) / 2)) + 'px';
    guide.style.top = Math.max(0, win.topLedgeY - 2) + 'px';
    guide.hidden = false;
  }

  _bindPhysics() {
    this.physics.on('tick', (data) => {
      if (data.isDragging || (this._perchGuide && !this._perchGuide.hidden)) this._updatePerchGuide();
      if (this.consciousness && typeof this.consciousness.updateLocation === 'function') {
        this.consciousness.updateLocation({
          x: data.x,
          y: data.y,
          vx: this.physics.vx || 0,
          vy: this.physics.vy || 0,
          state: data.state,
          floorY: this.physics.floorY
        });
      }
      if (this.mascotEl && this.mascotEl.style) {
        this.mascotEl.style.left = `${data.x}px`;
        // Ruby's keycaps sit at 95% of the frame. Her resting hands meet a
        // window ledge at 76%. Keep that contact without changing the route.
        const typingOffset = this.physics.perchTypingClip && data.state === 'ledge_dangle' ? 0.19 * this.physics.height : 0;
        this.mascotEl.style.top = `${data.y - typingOffset}px`;
        this._syncCrownCeilingFlip(data.y, data.x);

        // Multi-pose frame animation loops with discrete frame indexing
        if (this.spriteImg && this.shell.assetDir) {
          const isFalling = (data.state === PhysicsState.FALL || data.state === PhysicsState.BALLOON || (data.actionName && data.actionName.includes('Fall')) || data.actionName === 'Tripping' || data.actionName === 'Thrown');
          if (this.shell.capabilities?.clips || this._usesIndexedPose()) {
            const clip = this._getSpriteForState(data.state);
            if (this.spriteImg.getAttribute?.('src') !== clip) {
              this.spriteImg.src = clip;
              this._syncStripClass(clip);
            }
          } else if (data.state === PhysicsState.MEAT_FEAST) {
            const expectedSpecial = this._getSpriteForState(PhysicsState.MEAT_FEAST);
            const expectedFilename = expectedSpecial.split('/').pop();
            if (!this.spriteImg.src.endsWith(expectedFilename)) {
              this.spriteImg.src = expectedSpecial;
              this._syncStripClass(expectedSpecial);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          } else if ((this.shell.assetDir === 'luffy' || this.shell.assetDir === 'luffy_24fps' || this.shell.assetDir === 'luffy_gear5_24fps' || this.shell.assetDir === 'rei_ayanami_24fps' || this.shell.assetDir === 'antigravity_witch_24fps' || this.shell.assetDir === 'yor_forger_24fps' || this.shell.assetDir === 'yoruichi_24fps' || this.shell.assetDir === 'zero_two_plugsuit_12fps' || this.shell.assetDir === 'raven_24fps' || this.shell.assetDir === 'lucy_24fps' || this.shell.assetDir === 'lucy_lounge_12fps' || this.shell.assetDir === 'kallen_24fps' || this.shell.assetDir === 'cc_24fps' || this.shell.assetDir === 'zero_lelouch_24fps' || this.shell.assetDir === 'orbi_pink' || this.shell.assetDir === 'orbi_navy' || this.shell.assetDir === 'ignis' || this.shell.assetDir === 'draco' || this.shell.assetDir === 'draco_24fps' || this.shell.assetDir === 'harry' || this.shell.assetDir === 'kaori' || this.shell.assetDir === 'korra' || this.shell.assetDir === 'antigravity_ta_24fps' || (this.shell.capabilities && this.shell.capabilities.hasBalloonGif) || (PackCapabilitiesMap && PackCapabilitiesMap.get(this._physAssetDir()) && PackCapabilitiesMap.get(this._physAssetDir()).hasBalloonGif)) && (data.state === PhysicsState.BALLOON || data.fallbackGif === 'balloon.gif')) {
            const balloonSrc = this._toStripUrlIfEnabled(`${this._baseAssetDir(this.shell.assetDir)}/balloon.gif`);
            const balloonFile = balloonSrc.split('/').pop();
            if (!this.spriteImg.src.endsWith(balloonFile)) {
              this.spriteImg.src = balloonSrc;
              this._syncStripClass(balloonSrc);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          } else if (data.state === PhysicsState.LAND) {
            const physDir = this._physAssetDir();
            const baseDir = this._baseAssetDir(physDir);
            const caps = (this.shell && this.shell.capabilities) || (PackCapabilitiesMap && PackCapabilitiesMap.get(physDir)) || null;
            const hasLanding = Boolean(caps && caps.hasLandingGif) || LANDING_GIF_ASSET_DIRS.has(physDir);
            const fallbackLand = physDir === 'ghostshell'
              ? `${baseDir}/shime18.png`
              : `${baseDir}/idle.gif`;
            const landSrc = this._toStripUrlIfEnabled(hasLanding
              ? `${baseDir}/landing.gif`
              : fallbackLand);
            if (!this.spriteImg.src.endsWith(landSrc.split('/').pop())) {
              this.spriteImg.src = landSrc;
              this._syncStripClass(landSrc);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          } else if (usesLocomotionGifFunc(this.shell.assetDir, data.fallbackGif) || (data.state === PhysicsState.WALK && usesLocomotionGifFunc(this.shell.assetDir, 'walk.gif')) || (data.state === PhysicsState.RUN && usesLocomotionGifFunc(this.shell.assetDir, 'run.gif')) || (data.state === PhysicsState.FLOOR_CRAWL && usesLocomotionGifFunc(this.shell.assetDir, 'crawl.gif'))) {
            // Curated strip-pipeline walk/run/crawl/dash GIF or 24fps strip; only swap src on change so animation stays uninterrupted
            const physDir = this._physAssetDir();
            const locoGif = (data.state === PhysicsState.WALK)
              ? 'walk.gif'
              : ((data.state === PhysicsState.RUN)
                ? (data.fallbackGif === 'dash.gif' ? 'dash.gif' : 'run.gif')
                : ((data.state === PhysicsState.FLOOR_CRAWL) ? 'crawl.gif' : data.fallbackGif));
            const locoSrc = this._toStripUrlIfEnabled(`${this._baseAssetDir(physDir)}/${locoGif}`);
            const locoFile = locoSrc.split('/').pop();
            if (!this.spriteImg.src.endsWith(`/${locoFile}`)) {
              this.spriteImg.src = locoSrc;
              this._syncStripClass(locoSrc);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          } else if (usesFull24FpsGifsFunc(this._physAssetDir())) {
            const physDir = this._physAssetDir();
            const baseDir = this._baseAssetDir(physDir);
            const customGif = (!data.isDragging && data.fallbackGif && !['idle.gif', 'walk.gif', 'run.gif', 'sit.gif', 'sleep.gif', 'climb.gif', 'crawl.gif', 'ceiling.gif', 'jump.gif', 'fall.gif', 'balloon.gif', 'landing.gif'].includes(data.fallbackGif) && data.state === PhysicsState.CHEER)
              ? this._toStripUrlIfEnabled(`${baseDir}/${data.fallbackGif}`)
              : null;
            const expectedGif = data.isDragging
              ? this._toStripUrlIfEnabled(`${baseDir}/dragged.gif`)
              : (customGif || this._getSpriteForState(data.state));
            const expectedFilename = expectedGif.split('/').pop();
            if (!this.spriteImg.src.endsWith(`/${expectedFilename}`)) {
              this.spriteImg.src = expectedGif;
              this._syncStripClass(expectedGif);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          } else if (hasShimeFramesFunc(this.shell.assetDir) && data.poseFrame) {
            const frameSrc = `${this._baseAssetDir(this.shell.assetDir)}/${data.poseFrame}`;
            const curFrameAttr = (typeof this.spriteImg.getAttribute === 'function') ? this.spriteImg.getAttribute('data-current-frame') : null;
            if (curFrameAttr !== data.poseFrame) {
              if (typeof this.spriteImg.setAttribute === 'function') {
                this.spriteImg.setAttribute('data-current-frame', data.poseFrame);
              }
              this.spriteImg.src = frameSrc;
              this._syncStripClass(frameSrc);
            }
          } else if (data.state === PhysicsState.CHEER || data.state === PhysicsState.SLEEPING || (data.state === PhysicsState.RUN && data.fallbackGif === 'dash.gif')) {
            const expectedGif = this._getSpriteForState(data.state);
            const expectedFilename = expectedGif.split('/').pop();
            if (!this.spriteImg.src.endsWith(expectedFilename)) {
              this.spriteImg.src = expectedGif;
              this._syncStripClass(expectedGif);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          } else if (isFalling) {
            const fallSrc = this._toStripUrlIfEnabled(`${this._baseAssetDir(this.shell.assetDir)}/fall.gif`);
            const fallFile = fallSrc.split('/').pop();
            if (!this.spriteImg.src.endsWith(fallFile)) {
              this.spriteImg.src = fallSrc;
              this._syncStripClass(fallSrc);
              if (typeof this.spriteImg.removeAttribute === 'function') {
                this.spriteImg.removeAttribute('data-current-frame');
              }
            }
          }
        }

        // Living light: floor shadow + aura follow the physics; returns squash/stretch for the sprite
        const squash = this.lightRig
          ? this.lightRig.update({
            x: data.x,
            y: data.y,
            floorY: this.physics.floorY,
            size: this.scaledW,
            state: data.state,
            vy: this.physics.vy || 0,
            isDragging: Boolean(data.isDragging),
            isSnoozed: Boolean(this.physics && this.physics.isSnoozed),
            now: (typeof performance !== 'undefined') ? performance.now() : Date.now()
          })
          : null;

        // Luffy Walk-Left Sprite Orientation Fix (System 3):
        // In AvatarSprite.kt line 246, sprite GIF assets face LEFT natively!
        // When walking left (!isFacingRight): scaleX(1) (native left-facing)
        // When walking right (isFacingRight): scaleX(-1) (flipped to face right)
        // Wall climbing: left wall (!isFacingRight) -> scaleX(1), right wall (isFacingRight) -> scaleX(-1)
        // Applied directly to spriteImg so head badges and snooze pills remain upright!
        const isMultiCharVignette = Boolean(
          data.fallbackGif && /^(couple_|duo_|trio_)/.test(String(data.fallbackGif))
        );
        if (this.spriteImg) {
          const physDir = this._physAssetDir();
          const frontView = this.physics.frontAir || /_front\.gif$/.test(data.fallbackGif || '') ||
            (physDir === 'ruby_pastoral_hd' && (data.isDragging || data.state === PhysicsState.BALLOON));
          const scaleX = frontView ? 1 : getSpriteFacingScaleXFunc(physDir, data.state, data.isFacingRight, isMultiCharVignette);
          if (this.spriteMirrored !== (scaleX < 0)) {
            this.spriteMirrored = scaleX < 0;
            this._syncHeadCrownOffset();
          }
          this.spriteImg.style.transform = CompanionLightingLib
            ? CompanionLightingLib.spriteTransform(scaleX, squash)
            : `scaleX(${scaleX})`;
          this._paintRig();
        }

        // Restore companion visibility if a combined couple_*/duo_*/trio_* vignette has ended
        if (this._hiddenForCoupleVignette && !isMultiCharVignette) {
          this._hiddenForCoupleVignette = false;
          if (typeof this._postVignetteOffsetX === 'number' && this.physics) {
            const minX = this.physics.leftWallX || 10;
            const maxX = this.physics.rightWallX || 1800;
            this.physics.x = Math.max(minX, Math.min(maxX, this.physics.x + this._postVignetteOffsetX));
            this._postVignetteOffsetX = null;
            this.mascotEl.style.left = `${Math.round(this.physics.x)}px`;
          }
          this.mascotEl.style.opacity = '';
          this.mascotEl.style.pointerEvents = '';
        }

        // Keep parent container upright except gentle ledge dangle sway
        const isDangling = Boolean(PhysicsState && data.state === PhysicsState.LEDGE_DANGLE);
        if (this.mascotEl.classList) {
          if (typeof this.mascotEl.classList.toggle === 'function') {
            this.mascotEl.classList.toggle('is-ledge-dangling', isDangling);
          } else if (isDangling && typeof this.mascotEl.classList.add === 'function') {
            this.mascotEl.classList.add('is-ledge-dangling');
          } else if (!isDangling && typeof this.mascotEl.classList.remove === 'function') {
            this.mascotEl.classList.remove('is-ledge-dangling');
          }
        }
        this.mascotEl.style.transform = isDangling ? '' : 'none';
        const route = this.physics?.surfaceRoute;
        if (route || this.mascotEl.style.rotate || this.mascotEl.style.transformOrigin) {
          const lean = isDangling ? route?.lean : 0;
          this.mascotEl.style.rotate = lean ? lean.toFixed(2) + 'deg' : '';
          this.mascotEl.style.transformOrigin = isDangling && route
            ? '50% ' + (route.goal.hang ? '6%' : '76%') : '';
        }
      }

      // Update attached floating UI (Action Dock Wing, Talk Bar, Speech Bubble) for focused companion
      if (this.isFocused && this.manager) {
        this.manager.updateAttachedUI(data.x, data.y, Boolean(data.isDragging));
      }

      // Broadcast throttled live telemetry to dashboard if focused (every 180ms)
      const now = performance.now();
      if (
        this.isFocused &&
        this.manager &&
        this.manager.overlayApp &&
        typeof this.manager.overlayApp.notifyDashboard === 'function' &&
        (!this._lastTelemTime || now - this._lastTelemTime > 180)
      ) {
        this._lastTelemTime = now;
        this.manager.overlayApp.notifyDashboard({
          type: 'telemetry',
          shellId: this.id,
          x: data.x,
          y: data.y,
          state: data.state,
          fps: this.physics.fps
        });
      }
    });

    if (typeof this.physics.on === 'function') {
      this.physics.on('unpinned', () => {
        if (this.isFocused && this.manager && this.manager.actionDock) {
          this.manager.actionDock.isPinned = false;
          if (typeof this.manager.actionDock.render === 'function') {
            this.manager.actionDock.render();
          }
        }
        this._updateStatusIndicators();
        this._updateHoverCardContent();
      });
    }

    this.physics.on('stateChange', (newState, oldState) => {
      if (
        this._dockOnTouchdown &&
        this.physics.y >= this.physics.floorY - 2 &&
        newState !== PhysicsState.BALLOON &&
        newState !== PhysicsState.FALL &&
        newState !== PhysicsState.LAND
      ) {
        this._dockOnTouchdown = false;
        this.physics.isPinned = true;
      }
      if (this.consciousness && typeof this.consciousness.feed === 'function') {
        if (newState === PhysicsState.MEAT_FEAST) {
          this.consciousness.feed({ type: 'STATE_FEAST', origin: 'INTERNAL', summary: `Transitioned to ${newState}`, metadata: { from: oldState, to: newState }, salience: 0.75, valenceDelta: 0.22, arousalDelta: 0.14 });
        } else if (newState === PhysicsState.CHEER) {
          this.consciousness.feed({ type: 'STATE_CHEER', origin: 'INTERNAL', summary: `Transitioned to ${newState}`, metadata: { from: oldState, to: newState }, salience: 0.55, valenceDelta: 0.14, arousalDelta: 0.10 });
        } else if (newState === PhysicsState.SLEEPING) {
          this.consciousness.feed({ type: 'STATE_SLEEP', origin: 'INTERNAL', summary: `Transitioned to ${newState}`, metadata: { from: oldState, to: newState }, salience: 0.35, arousalDelta: -0.25 });
        }
      }
      const curFallback = (this.physics && this.physics.currentFallbackGif) ? String(this.physics.currentFallbackGif) : '';
      if (this._hiddenForCoupleVignette && !/^(couple_|duo_|trio_)/.test(curFallback)) {
        this._hiddenForCoupleVignette = false;
        if (typeof this._postVignetteOffsetX === 'number' && this.physics) {
          const minX = this.physics.leftWallX || 10;
          const maxX = this.physics.rightWallX || 1800;
          this.physics.x = Math.max(minX, Math.min(maxX, this.physics.x + this._postVignetteOffsetX));
          this._postVignetteOffsetX = null;
          if (this.mascotEl) {
            this.mascotEl.style.left = `${Math.round(this.physics.x)}px`;
          }
        }
        if (this.mascotEl) {
          this.mascotEl.style.opacity = '';
          this.mascotEl.style.pointerEvents = '';
        }
      }
      if (this.spriteImg) {
        if (typeof this.spriteImg.removeAttribute === 'function') {
          this.spriteImg.removeAttribute('data-current-frame');
        }
        const nextSrc = this._getSpriteForState(newState);
        this.spriteImg.src = nextSrc;
        this._syncStripClass(nextSrc);
      }

      if (this.snoozePill) {
        const isSleepState = (newState === 'sleep' || (typeof PhysicsState !== 'undefined' && PhysicsState && newState === PhysicsState.SLEEPING));
        if (isSleepState) {
          if (!this._snoozePillTimer) {
            this.showSnoozePill(SNOOZE_ZZZ_WAVE_MS);
          }
        } else {
          this.hideSnoozePill(true);
        }
      }

      this._updateStatusIndicators(newState);
      this._updateHoverCardContent();

      if (this.physics && this.physics.isSnoozed) {
        return;
      }

      const isDragTransitionAction = Boolean(
        this.physics && (
          this.physics.isDragging ||
          ['Pinched', 'Resisting', 'Dragged', 'FallWithIe', 'Thrown'].includes(this.physics.currentActionName)
        )
      );

      if (this.isFocused && !isDragTransitionAction) {
        if (newState === PhysicsState.MEAT_FEAST) {
          let feastQuote;
          if (this.shell.assetDir === 'luffy') {
            feastQuote = "MEAT! So delicious! Shishishi!";
          } else if (this.shell.assetDir === 'ignis') {
            feastQuote = "SOLAR FLARE!! My blazing spirit will light up your entire workspace!";
          } else if (this.shell.assetDir === 'korra') {
            feastQuote = "AVATAR STATE!! All four elements surging at 24 frames of cosmic power!";
          } else if (this.shell.assetDir === 'draco_24fps') {
            feastQuote = "SERPENSORTIA & PROTEGO MAXIMA!! 24-frame Slytherin magic gleaming in pure emerald-silver!";
          } else if (this.shell.assetDir === 'knight') {
            feastQuote = "AEGIS SHIELD & HEARTH FEAST!! Royal silver steel recharged at 24fps!";
          } else if (this.shell.assetDir === 'antigravity_ta_24fps') {
            feastQuote = "ZERO-G SINGULARITY!! 24fps Cyberpunk gravity override—eyes on your TA, b-baka!";
          } else if (this.shell.assetDir === 'luffy_24fps') {
            feastQuote = "GEAR 5 AWAKENING!! Doom-dut-da-da... Drums of Liberation at 24fps!!";
          } else if (this.shell.assetDir === 'luffy_gear5_24fps') {
            feastQuote = "BAJRANG DAWN PUNCH!! Sun God Nika's colossal Haki fist at 24fps—THIS IS MY PEAK!!";
          } else if (this.shell.assetDir === 'rei_ayanami_24fps') {
            feastQuote = "ENTRY PLUG INSERTED!! LCL ionization clear—Evangelion Unit-00 synchronized at 24fps!";
          } else if (this.shell.assetDir === 'antigravity_witch_24fps') {
            feastQuote = "ZERO-G HOVER WAND!! Hop into orbit with your Android Witch—gravity's off tonight, cutie~";
          } else if (this.shell.assetDir === 'yor_forger_24fps') {
            feastQuote = "THORN PRINCESS STILETTO DANCE!! May I have the honor of taking your breath away at 24fps, darling~?";
          } else if (this.shell.assetDir === 'yoruichi_24fps') {
            feastQuote = "SHUNKO RAIJIN AURA!! Golden-violet lightning at 24fps—try keeping your eyes on the Goddess of Flash, cutie~";
          } else if (this.shell.assetDir === 'zero_two_plugsuit_12fps') {
            feastQuote = "STRELIZIA MAGMA AWAKENING!! Hop into the cockpit with me, my Darling—let's tear through the sky together!";
          } else if (this.shell.assetDir === 'raven_24fps') {
            feastQuote = "AZARATH METRION ZINTHOS!! Soul-Self unleashed at 24fps—care to step closer into my shadows, cutie~?";
          } else if (this.shell.assetDir === 'lucy_24fps') {
            feastQuote = "TAKE ME TO THE MOON!! Full Moon over Night City at 24fps—let's zero-G drift together, choom~";
          } else if (this.shell.assetDir === 'lucy_lounge_12fps') {
            feastQuote = "NIGHT CITY LOUNGE & FULL MOON!! Cooling down in my ice-bath halter fit at 12fps—come chill with me, choom~";
          } else if (this.shell.assetDir === 'kallen_24fps') {
            feastQuote = "GUREN SEITEN EIGHT ELEMENTS, LAUNCH!! Crimson Energy Wings & Radiant Wave Surger at 24fps!!";
          } else if (this.shell.assetDir === 'cc_24fps') {
            feastQuote = "CHEESE-KUN & EXTRA-CHEESE PIZZA HUT FEAST!! Fulfilling our Geass contract at 24fps, accomplice~";
          } else if (this.shell.assetDir === 'zero_lelouch_24fps') {
            feastQuote = "LELOUCH VI BRITANNIA COMMANDS YOU!! Crimson Geass sigil unleashed at 24fps—ALL HAIL ZERO!!";
          } else {
            feastQuote = `${this.shell.shortName || this.shell.name} activated ${this.shell.special_action_name || 'signature power'}!`;
          }
          const cleanFeast = _stripEmojis(feastQuote);
          if (this.manager && this.manager.overlayApp && typeof this.manager.overlayApp.dispatchDialogue === 'function') {
            this.manager.overlayApp.dispatchDialogue(cleanFeast, true, { author: this.shell.shortName || this.shell.name, autonomous: true }, this.id);
          } else if (this.manager && this.manager.speechBubble) {
            this.manager.speechBubble.show(cleanFeast, true);
          }
        } else if (newState === PhysicsState.CHEER) {
          const isCustomSoloOrCouple = Boolean(this.physics && this.physics.currentFallbackGif && this.physics.currentFallbackGif !== 'cheer.gif');
          if (!isCustomSoloOrCouple) {
            const cheerQuote = (this.shell && this.shell.assetDir === 'antigravity_ta_24fps')
              ? "A+ execution, star pupil! Don't let it go to your head, b-baka~"
              : ((this.shell && this.shell.assetDir === 'yoruichi_24fps')
                ? "Purr~ flash-step level execution, darling! Keep charming me like that and we're sharing sake tonight~"
                : ((this.shell && this.shell.assetDir === 'zero_two_plugsuit_12fps')
                  ? "Hehe~ look at you shine, my Darling! Keep piloting like that and I'll share my honey pancakes with you~"
                  : ((this.shell && this.shell.assetDir === 'kallen_24fps')
                ? "Victory for the Black Knights! Nobody stops the Crimson Lotus when you're commanding!"
                : ((this.shell && this.shell.assetDir === 'cc_24fps')
                  ? "Splendid move, accomplice~ Cheese-kun and I approve! Time to celebrate with hot pizza~"
                  : ((this.shell && this.shell.assetDir === 'zero_lelouch_24fps')
                    ? "Checkmate! Every variable aligned exactly with Zero's grand strategy!"
                    : ((this.shell && (this.shell.assetDir === 'lucy_24fps' || this.shell.assetDir === 'lucy_lounge_12fps'))
                ? "Preem execution, choom! Cleanest quickhack in Night City—let's celebrate on the Moon~"
                : ((this.shell && this.shell.assetDir === 'raven_24fps')
                  ? "Mmm~ not bad at all, cutie. Keep impressing me and I might reward you under my cloak~"
                  : ((this.shell && this.shell.assetDir === 'yor_forger_24fps')
                    ? "Ara~ magnificent work, darling! You deserve a glass of ruby wine and a kiss~"
                    : ((this.shell && this.shell.assetDir === 'antigravity_witch_24fps')
                      ? "Mmm, look at you go~ keep charming me with clean code and I'll cast a lucky hex!"
                      : ((this.shell && this.shell.assetDir === 'rei_ayanami_24fps')
                        ? "...Mission accomplished. I feel warm seeing your progress."
                        : ((this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
                          ? "AHYAHYAHYA!! Pure freedom in Gear 5—nothing can stop us!!"
                          : ((this.shell && this.shell.assetDir === 'luffy_24fps')
                            ? "SHISHISHI!! Pirate King energy at 24fps—bring out the meat!!"
                            : "Wahoo! Keep conquering today!"))))))))))));
            const cleanCheer = _stripEmojis(cheerQuote);
            if (this.manager && this.manager.overlayApp && typeof this.manager.overlayApp.dispatchDialogue === 'function') {
              this.manager.overlayApp.dispatchDialogue(cleanCheer, true, { author: this.shell.shortName || this.shell.name, autonomous: true }, this.id);
            } else if (this.manager && this.manager.speechBubble) {
              this.manager.speechBubble.show(cleanCheer, true);
            }
          }
        }
      }
    });

    this.manager?.overlayApp?.physicalDirector?.attach(this);
    this.physics.onAutonomousSoloAction = (actionName) => {
      if (this.physics && this.physics.isSnoozed) return;
      if (this.manager && typeof this.manager.handleCompanionAction === 'function') {
        this.manager.handleCompanionAction(this, actionName, { autonomous: true });
        return;
      }
      const quote = _stripEmojis(this.getSoloActionQuote(actionName));
      if (quote && this.manager && this.manager.overlayApp && typeof this.manager.overlayApp.dispatchDialogue === 'function') {
        this.manager.overlayApp.dispatchDialogue(quote, true, { author: this.shell.shortName || this.shell.name, autonomous: true }, this.id);
      }
    };
  }

  triggerAction(actionName, options = {}) {
    if (this.manager && typeof this.manager.handleCompanionAction === 'function') {
      return this.manager.handleCompanionAction(this, actionName, options);
    }
    return this.physics ? this.physics.triggerAction(actionName, options) : null;
  }

  getSoloActionQuote(actionName) {
    const isDracoAndHarryActive = Boolean(
      this.manager &&
      ((typeof this.manager.hasDracoAndHarry === 'function' && this.manager.hasDracoAndHarry()) ||
        (this.manager.companions &&
          (this.manager.companions.has('draco_shimeji') || this.manager.companions.has('draco_24fps_shimeji')) &&
          this.manager.companions.has('harry_shimeji')))
    );
    switch (actionName) {
      case 'pout_sneer':
        return isDracoAndHarryActive
          ? "Don't look at me like that, Potter! I'm not pouting—it's a dignified Slytherin expression!"
          : "My father will hear about this desktop clutter! Hmph!";
      case 'potions_brew':
        return isDracoAndHarryActive
          ? "Why does my Amortentia potion smell like treacle tart, broomstick polish, and... Potter?!"
          : "Simmering a flawless cauldron of Amortentia... fresh parchment and spearmint.";
      case 'broom_flight':
        return isDracoAndHarryActive
          ? "Try to catch me on my Nimbus 2001 if you can, Scarhead!"
          : "Soaring on my Nimbus 2001! Nobody outflies Slytherin's Seeker!";
      case 'origami_crane':
        return isDracoAndHarryActive
          ? "Sending a charmed silver origami crane over to Harry's side of the screen... (Don't drop it, Potter!)"
          : "Charming an enchanted silver origami crane to glide across the screen...";
      case 'green_apple':
        return isDracoAndHarryActive
          ? "Tossing a crisp green apple... Want half, Harry?"
          : "Crisp green apple break. Even a Slytherin princess needs a snack!";
      case 'malfoy_badge':
        return isDracoAndHarryActive
          ? "See this badge, Potter? ...Fine, I enchanted it to say 'Potter's Favorite Slytherin'!"
          : "Polishing my glowing Slytherin rosette badge!";
      case 'protego_shield':
        return isDracoAndHarryActive
          ? "Protego! Raising a shimmering hexagonal shield over both of us—stay behind me if you blink, Potter!"
          : "Protego! Impenetrable crystalline-emerald Slytherin shield charm at 24fps!";
      case 'lumos_maxima':
        return isDracoAndHarryActive
          ? "Lumos Maxima! Lighting the dark corridor so Harry doesn't trip over his own shoelaces~"
          : "Lumos Maxima! Blazing white-gold starlight illuminating your workspace!";
      case 'wingardium_leviosa':
        return isDracoAndHarryActive
          ? "Swish and flick—watch closely, Potter, THAT is how you levitate a swan feather with grace!"
          : "Wingardium Leviosa! Effortless swish-and-flick swan feather levitation!";
      case 'rictusempra_charm':
        return isDracoAndHarryActive
          ? "Rictusempra! Dueling Club rematch, Scarhead—bet I can make you laugh first!"
          : "Rictusempra! Silver-magenta Dueling Club jinx spiraling straight off my hawthorn wand!";
      case 'glacius_freeze':
        return isDracoAndHarryActive
          ? "Glacius! Frost-crystal snowflakes swirling... good thing Harry's Gryffindor scarf is warm~"
          : "Glacius! Crystalline ice-blue frost prism blooming across the air!";
      case 'incendio_dragonfire':
        return isDracoAndHarryActive
          ? "Incendio! Swirling dragonfire embers—bright enough to rival Gryffindor gold, right Harry?"
          : "Incendio! Commanding a regal spiral of amber-amethyst dragonfire!";
      case 'slytherin_tea_sip':
        return isDracoAndHarryActive
          ? "Sipping hot Earl Grey from silver porcelain... I poured a second cup for you, Harry~"
          : "Delicately sipping steaming Earl Grey tea—pure Slytherin refinement.";
      case 'spellbook_study':
        return isDracoAndHarryActive
          ? "Inscribing glowing runes in my spellbook... Stop peeking over my shoulder, Potter! (Actually, stay close~)"
          : "Floating leather spellbook and snowy quill inscribing glowing emerald runes!";
      case 'white_ferret_bounce':
        return isDracoAndHarryActive
          ? "Don't say a SINGLE word about bouncing ferrets, Potter—he's adorable and super fluffy!"
          : "Cuddling the softest snowy-white magical ferret... nobody tell Slytherin common room!";
      case 'silver_mirror_primp':
        return isDracoAndHarryActive
          ? "Checking my platinum hair and emerald ribbon in my silver mirror... oh, Harry caught me winking!"
          : "Smoothing my platinum hair in an ornate silver hand-mirror—flawless as always!";
      case 'golden_snitch':
        return isDracoAndHarryActive
          ? "Caught the Golden Snitch! Look, Draco—it's fluttering right toward you!"
          : "Caught the Golden Snitch right at the taskbar edge! 150 points to Gryffindor!";
      case 'expecto_patronum':
        return isDracoAndHarryActive
          ? "Expecto Patronum! Sending my silver stag Patronus to keep Draco company~"
          : "Expecto Patronum! Silver stag guarding your workspace!";
      case 'firebolt_flight':
        return isDracoAndHarryActive
          ? "Flying loops around Draco on my Firebolt—come fly with me, Malfoy!"
          : "Banking hard on the Firebolt! Best broom in the wizarding world!";
      case 'hedwig_post':
        return isDracoAndHarryActive
          ? "Hedwig's carrying a secret note over to Draco... hope it makes her smile!"
          : "Hedwig just delivered a fresh parchment scroll! Good girl, Hedwig!";
      case 'marauders_map':
        return isDracoAndHarryActive
          ? "Checking the Marauder's Map... Draco's footsteps are heading right toward mine!"
          : "I solemnly swear that I am up to no good... Lumos!";
      case 'treacle_tart':
        return isDracoAndHarryActive
          ? "Saved an extra warm Butterbeer and treacle tart just for Draco!"
          : "Warm Butterbeer and a slice of treacle tart—nothing better!";
      case 'koi_spirit_summon':
        return "Swim upstream through the twilight, my guardian Ember Koi!";
      case 'paper_lantern':
        return "Warm chochin lantern light to guide your focus tonight~";
      case 'kitsune_mask':
        return "Festival Kitsune mask on... catch my wink if you can!";
      case 'taiyaki_treat':
        return "Crispy hot custard taiyaki and brown-sugar boba—night market perfection!";
      case 'sensu_fan_dance':
        return "Unfolding my flame sensu fan—watch the golden embers dance!";
      case 'koi_cloud_ride':
        return "Drifting across the dusk sky on a swirling ember-violet cloud!";
      case 'shamisen_riff':
        return "Strumming a blazing three-string shamisen riff through the Tokyo night!";
      case 'ramen_slurp':
        return "Fuu~ fuu~ Hot tonkotsu yatai ramen at midnight hits different!";
      case 'omikuji_fortune':
        return "Shook the shrine box and drew DAIKICHI—Supreme Blessing for your day!";
      case 'twin_koi_vortex':
        return "Solar Ember and Twilight Violet—dance in harmony, Twin Guardian Koi!";
      case 'hanabi_sparkler':
        return "Crackling summer senko hanabi sparklers... make a wish before the ember drops!";
      case 'origami_koi_flock':
        return "A breath of warm shrine flame, and folded washi paper Koi swim through the air!";
      case 'kitsune_fire_tails':
        return "Channeling blazing shrine fox-fire—five spectral Kitsune tails aglow!";
      case 'torii_ripple_leap':
        return "Hopping across sacred golden Koi-pond spirit ripples! Karan-koron!";
      case 'four_elements':
        return "Water, Earth, Fire, Air—all four elements bending in harmony!";
      case 'water_vortex':
        return "Rising on a Southern Water Tribe hydro-spout vortex!";
      case 'fire_daggers':
        return "Twin blazing firebending daggers—pro-bending ring ready!";
      case 'earth_boulder_toss':
        return "Stomping up Republic City earth boulders—heads up!";
      case 'air_scooter':
        return "Tenzin taught me well—riding an Air Scooter across your taskbar!";
      case 'sea_prune_noodles':
        return "Slurping hot Narook's Seaweed Noodlery sea-prune noodles! Best in Republic City!";
      case 'spirit_portal':
        return "Meditating before the golden-cyan Republic City Spirit Portal...";
      case 'raava_avatar_spiral':
        return "Raava's light spirit and all four elements spiraling in full Avatar State!";
      case 'shield_guard':
        return "Aegis Shield raised! Neither lag nor chaos shall breach this desktop realm!";
      case 'halberd_thrust':
        return "En garde! Gleaming golden halberd thrusting at crisp 24fps precision!";
      case 'royal_salute':
        return "By sovereign oath and silver steel, I stand watch over your workspace!";
      case 'campfire_rest':
        return "Kindled a cozy hearth bonfire—rest your eyes by the golden embers for a moment!";
      case 'zero_g_singularity':
        return "Zero-G Singularity engaged! Try keeping your feet on the ground when your Cyber TA overrides gravity~";
      case 'overall_strap_tease':
        return "Snaps overall strap* Eyes on the compiler, not on my sports bra—though I caught you staring, b-baka!";
      case 'blown_kiss_heart':
        return "Mmmwah~ Catch this zero-G neon heart before I deduct points for blushing!";
      case 'tsundere_hmph_pout':
        return "H-hmph! I only stayed for late-night Night City office hours because your code needed me, b-baka!";
      case 'chalkboard_pointer_tease':
        return "Pay attention! This holographic architecture diagram IS on the exam—and I grade strictly~";
      case 'desk_lean_beckon':
        return "Come a little closer to the screen... Sensei has a secret optimization tip just for you~";
      case 'ponytail_tie_charm':
        return "Tying up my jet-black ponytail means we're entering serious 24fps crunch mode—keep up, cutie!";
      case 'antigravity_leg_cross':
        return "Lounging in zero-G cargo overalls while your tests pass... effortless perfection, wouldn't you say?";
      case 'espresso_boba_sip':
        return "Messy bun up, iced espresso boba in hand—late-night debugging hits different with you~";
      case 'secret_love_note':
        return "W-wait, that holographic note is just your grading rubric! Don't read the PS at the bottom!!";
      case 'halo_spin_overload':
        return "A-ah!! Stop complimenting your TA out of nowhere—you're overloading my zero-G halo!!";
      case 'cyber_collar_whisper':
        return "Psst... lean in. Your code's looking dangerously clean tonight, star pupil~";
      case 'a_plus_star_stamp':
        return "Stamped with an A+ gold star! ...Don't let it go to your head, you still owe me office hours!";
      case 'gear_5_transform':
        return (this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
          ? "AHYAHYAHYA!! Sun God Nika power surging—cooling back down to Straw Hat form in a heartbeat!"
          : "Doom-dut-da-da!! Can you hear my heartbeat?! GEAR 5 AWAKENING — THIS IS MY PEAK!!";
      case 'gomu_gomu_pistol':
        return (this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
          ? "GOMU GOMU NO DAWN PISTOL!! Rubbery white-cloud snap at 24fps!!"
          : "GOMU GOMU NO... PISTOL!! Stretching right across your screen at 24fps!!";
      case 'gomu_gomu_gatling':
        return (this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
          ? "GOMU GOMU NO DAWN GATLING!! Hundreds of white-flame Haki fists!!"
          : "GOMU GOMU NO JET GATLING!! 24fps high-speed punch barrage!!";
      case 'conquerors_haki':
        return (this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
          ? "SUPREME KING'S HAKI!! Crimson-black lightning and Joyboy clouds shaking the whole sky!!"
          : "CONQUEROR'S HAKI!! Step aside, bugs—I'm gonna be King of the Pirates!!";
      case 'straw_hat_tip':
        return (this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
          ? "Shishishi! Even in Gear 5, Shanks' straw hat stays safe with me!"
          : "Shishishi! Leave the tough battles to your captain!";
      case 'drums_of_liberation':
        return "DOOM-DUT-DA-DA!! Hear the Drums of Liberation?! Everybody dance and laugh!!";
      case 'bajrang_dawn_punch':
        return (this.shell && this.shell.assetDir === 'luffy_gear5_24fps')
          ? "GOMU GOMU NO... BAJRANG DAWN PUNCH!! Island-sized Haki fist crashing through at 24fps!!"
          : "GEAR 3 + HAKI GIANT DAWN FIST!! Smashing every obstacle in one blow!!";
      case 'pirate_banquet_toast':
        return "KANPAI!! Giant bone-in meat and pirate mugs raised—greatest crew in the seas!!";
      case 'eva_entry_plug_boarding':
        return "Boarding Evangelion Unit-00's Entry Plug... LCL ionization clear, neural synchro at 24fps.";
      case 'eva_unit00_launch':
        return "EVANGELION UNIT-00, CATAPULT LAUNCH!! Umbilical power nominal—I will protect your workspace!";
      case 'at_field_barrier':
        return "DEPLOYING A.T. FIELD!! Concentric octagonal barrier holding steady against all intrusions!";
      case 'lance_of_longinus_throw':
        return "LANCE OF LONGINUS — ORBITAL THROW!! Piercing every obstacle cleanly at 24fps!";
      case 'lcl_synchro_calibration':
        return "Calibrating A10 neural clips... LCL amber harmonics synchronized to 99.8%.";
      case 'gendos_glasses_memory':
        return "...Holding these glasses close. A quiet memory I don't want to forget.";
      case 'rei_warm_smile':
        return "...Just smile? Like this... I feel warm when you're here.";
      case 'moonlight_zero_g_float':
        return "Drifting serenely beneath the full moon... zero-G calm across your screen.";
      case 'blow_hex_kiss':
        return "Mmmwah~ Catch this zero-G hex heart, cutie—careful, it's enchanted to keep your eyes on me!";
      case 'teasing_beckon_sway':
        return "Come a little closer to the glass~ your Android Witch has a secret spell just for you...";
      case 'hex_sigil_cast':
        return "Spinning an amber hex-sigil around your workspace—zero bugs allowed inside my circle!";
      case 'zero_g_hover_wand':
        return "Lounging side-saddle on my zero-G hover wand~ want a lift into orbit, handsome?";
      case 'holo_cauldron_brew':
        return "Simmering liquid starlight in my cyber-cauldron... one sip and your code runs twice as smooth~";
      case 'cyber_cat_familiar':
        return "Say hi to my little black-and-orange android familiar~ he purrs whenever your tests pass!";
      case 'antigravity_snap_float':
        return "Snap!* Gravity disengaged—floating weightless right beside your cursor at 24fps~";
      case 'flirty_hair_flip':
        return "Flips dark waves over shoulder* No witch hat needed when my hair already has you spellbound~";
      case 'android_overheat_blush':
        return "H-hey!! Stop teasing me back like that—my neural core is hitting thermal overload!!";
      case 'grand_arcana_ritual':
        return "GRAND ARCANA RITUAL!! Full golden astrolabe illuminated—blessing your entire architecture at 24fps!";
      case 'velvet_blown_kiss':
        return "Mmmwah~ Catch this crimson-rose kiss before it melts right into your screen, darling~";
      case 'come_hither_beckon':
        return "Come a little closer~ Yor has a quiet late-night secret just between the two of us...";
      case 'crimson_skirt_tease':
        return "Ara~ admiring the crimson lining of my black dress? Keep your eyes steady, darling~";
      case 'golden_stiletto_twirl':
        return "Shh~ Twin golden stilettos gleaming... don't worry, tonight they only guard your workspace~";
      case 'tipsy_wine_swirl':
        return "Mmm~ one more sip of ruby-red wine and I might get a little too bold with you, ehehe~";
      case 'halter_strap_tease':
        return "Hooks finger under black halter strap* Is it getting warm in here, or are you just staring at me~?";
      case 'sidelock_hair_twirl':
        return "Twirls silky sidelock* Tell me honestly... do you like me better in this black dress~?";
      case 'thigh_garter_adjust':
        return "Adjusting my golden thigh garter before the next mission... eyes up here, darling~";
      case 'flustered_shy_blush':
        return "A-ah!! You can't whisper sweet things like that out of nowhere—my heart isn't ready!!";
      case 'thorn_princess_stiletto_dance':
        return "THORN PRINCESS STILETTO DANCE!! Swirling crimson rose petals and golden thorns at 24fps—all for you~";
      case 'shadow_blown_kiss':
        return "Mmmwah~ Catch that dark-violet soul kiss before it melts right into your chest, cutie~";
      case 'seductive_cape_tease':
        return "Parts indigo cloak with a slow smirk* Like what you see under the shadows, or are you too shy to look~?";
      case 'come_hither_finger_curl':
        return "Curls one finger slowly* Come a little closer... I promise my shadows don't bite—unless you ask nicely~";
      case 'over_shoulder_arch_wink':
        return "Glances back over shoulder with a teasing wink* Eyes on your code, darling... though I don't mind you staring~";
      case 'floating_leg_cross_lounge':
        return "Reclining on my dark-energy cloud while you work... care to join me in zero-G, cutie~?";
      case 'azarath_soul_levitate':
        return "AZARATH METRION ZINTHOS... Levitating in dark amethyst light—my soul-self is all yours tonight~";
      case 'dark_raven_familiar':
        return "Strokes glowing four-eyed shadow raven* Careful—my little familiar knows every teasing thought on your mind~";
      case 'grimoire_tease_read':
        return "Peeks over ancient Azarath spellbook* Found a very naughty charm in chapter seven... want me to test it on you~?";
      case 'shadow_ribbon_beckon':
        return "Velvet shadow ribbons coiling around your cursor... no escaping my orbit tonight, darling~";
      case 'trigon_empathetic_blush':
        return "W-wait—stop thinking such intense things about me!! Being an empath is so unfair when you're this cute!";
      case 'seductive_beckon_wink':
        return "Curls one finger with a sultry golden-eyed wink* Come a little closer, kitten... I promise I only bite gently~";
      case 'blown_thunder_kiss':
        return "Blows a crackling violet-gold lightning heart right at you* Catch that spark before it melts your focus, darling~";
      case 'cat_stretch_arch':
        return "Arches toned back in a slow feline stretch* Mmm~ staring that openly? You really can't resist a cat stretch, huh~?";
      case 'ponytail_swish_charm':
        return "Tosses long purple ponytail over shoulder with a teasing smirk* Eyes up here—or were you admiring the Shihoin silhouette~?";
      case 'black_cat_morph_tease':
        return "Poof of violet smoke—glossy black cat switching back with a wink!* Surprised, sweetheart? You can pet me in either form~";
      case 'shunko_raijin_aura':
        return "SHUNKO: RAIJIN!! Golden-violet Kido lightning surging across my shoulders—care to feel the static up close~?";
      case 'raiju_senkei_thunder_cat':
        return "SHUNKO: RAIJU SENKEI!! Twin lightning ears and crackling claws—this kitty plays VERY rough at 24fps~";
      case 'shunpo_afterimage_tease':
        return "Shunpo Utsusemi! Left three violet afterimages around your cursor—guess which Yoruichi is whispering in your ear~";
      case 'sakura_sake_cup_tease':
        return "Swirls warm sake in a sakura saucer* Pour one more cup for the Goddess of Flash, darling—the night's still young~";
      case 'shihoin_crest_ritual':
        return "Golden Shihoin Clan crest illuminating behind me... 22nd Head of the Shihoin House claims you as her favorite tonight~";
      case 'darling_beckon_wink':
        return "Curls one crimson-gloved finger with a sky-blue wink* Come closer, my Darling... you promised you'd fly with me~";
      case 'honey_lollipop_kiss':
        return "Pulls a glossy cherry lollipop from her lips and blows a crimson heart* Sweet enough for you, Darling~?";
      case 'pistil_cockpit_arch':
        return "Arches her crimson Pistil combat suit in a slow cockpit stretch* Mmm~ eyes on the controls, Darling—or on me~?";
      case 'horn_tap_hair_sway':
        return "Taps one crimson Klaxosaur horn and whips her sakura-pink hair* Do my horns scare you, Darling... or make your heart race~?";
      case 'jian_wings_embrace':
        return "Two halves of the One-Winged Jian Bird! Lean on my wing, Darling, and we can fly anywhere in the sky~";
      case 'strelizia_stampede_awakening':
        return "STRELIZIA MAGMA AWAKENING!! Crimson-gold Franxx lance online—hold onto my grips tight, Darling!!";
      case 'klaxosaur_horn_overdrive':
        return "KLAXOSAUR OVERDRIVE!! Horns blazing luminous cyan-and-scarlet—nothing can tear me away from my Darling!!";
      case 'strelizia_thruster_glide':
        return "Strelizia jet-boost engaged! Catch my sakura-crimson afterimage if you can, Darling~!";
      case 'honey_jar_drizzle_tease':
        return "Drizzles golden honey over warm pancakes* Say 'aaah', Darling—everything tastes sweeter when I feed you~";
      case 'xx_storybook_oath':
        return "Opens The Beast and the Prince picture book* Even if I have horns... you'll stay my Darling forever, right~?";
      case 'monowire_whip_slash':
        return "MONOWIRE DEPLOYED!! Thermal nano-wire figure-eight sweep—no Arasaka ICE is getting near your rig, choom!";
      case 'quickhack_breach_protocol':
        return "BREACH PROTOCOL: 1C 55 BD E9... Daemons uploaded cleanly! Your firewall's preem tonight~";
      case 'lunar_moon_gaze':
        return "Reaching up toward the Full Moon... promise me we'll walk the Sea of Tranquility together one day, choom~";
      case 'ice_bath_netrun':
        return "Deep-dive netrun initialized... optics glowing crimson while I map the Old Net beside you~";
      case 'arasaka_ice_shatter':
        return "BLACK-ICE SHATTERED!! Crushed that corpo firewall into crimson shards with one snap~";
      case 'holo_smoke_exhale':
        return "Exhales shimmering pastel neon smoke rings* Rooftop breeze feels nicer when you're working right here, cutie~";
      case 'flirty_visor_wink':
        return "Winks crimson-lined eye and blows a neon holo-kiss* Don't flatline on me now, choom—I like having you around~";
      case 'sandevistan_ghost_blur':
        return "Chromatic ghost-trails engaged! Catch me at 24fps across your screen if you can~";
      case 'moon_rover_holo':
        return "One-sixth lunar gravity simulation active! Look at that low-G bounce—Copernicus Crater, here we come~";
      case 'edgerunner_lunar_finale':
        return "I REALLY WANT TO STAY AT YOUR HOUSE... Golden lunar light and Monowire ribbons—all for you tonight~";
      case 'guren_cockpit_boarding':
        return "Guren SEITEN Eight Elements, motorcycle cockpit locked in! Stand back—launching at 24fps!!";
      case 'radiant_wave_surger':
        return "RADIANT WAVE SURGER!! Extending Guren's crimson right claw—crushing every obstacle in one surge!!";
      case 'guren_seiten_wings':
        return "Unfurling all eight crimson-rose SEITEN Energy Wings! Nothing in the sky can catch the Crimson Lotus!!";
      case 'slash_harken_anchor':
        return "SLASH HARKEN, FIRE!! High-speed tungsten wire anchor locked onto the target!";
      case 'black_knights_salute':
        return "Captain of the Black Knights Zero Squad—reporting for frontline duty beside you!";
      case 'ashford_tsundere_blush':
        return "H-hey!! Stop staring at my pilot plugsuit like that—we're in the middle of a mission!!";
      case 'knife_cqc_stance':
        return "Don't underestimate me outside a Knightmare—my CQC knife work is undefeated!";
      case 'victory_peace_wink':
        return "Mission cleared without a scratch! Hehe~ told you the Black Knights' Ace wouldn't let you down!";
      case 'pizza_hut_feast_box':
        return "Steaming extra-cheese Pizza Hut box opened! Don't even think about stealing the last slice, accomplice~";
      case 'cheese_kun_cuddle':
        return "Hugs Cheese-kun cheek-to-cheek* Cheese-kun says your code is looking surprisingly neat tonight, accomplice~";
      case 'geass_contract_sigil':
        return "If you have the strength to live... then seal our Geass contract and claim the power of kings!";
      case 'zero_disguise_cape':
        return "Swirls Zero's cape playfully* Need your immortal decoy to stand in as Zero again, accomplice~?";
      case 'thought_elevator_float':
        return "Drifting weightlessly through C's World and the Thought Elevator... centuries feel lighter with you here.";
      case 'immortal_witch_tease':
        return "Leans in with a teasing golden-eyed wink* Careful, accomplice... witches don't grant wishes for free~";
      case 'akasha_sword_prayer':
        return "Golden motes rising across the Sword of Akasha... may your architecture endure cleanly through time.";
      case 'empress_hair_sway':
        return "Tosses long lime-green hair over shoulder* Admiring your immortal witch, or waiting for your next order~?";
      case 'geass_absolute_command':
        return "LELOUCH VI BRITANNIA COMMANDS YOU: Obey Zero's grand architecture without fail!!";
      case 'zero_mask_reveal':
        return "Lifts Zero's winged helmet slowly* Beneath the mask of miracles... stands Lelouch vi Britannia!";
      case 'shinkiro_cockpit_command':
        return "Shinkiro prism keyboard engaged! Calculating Absolute Defense trajectories across the entire battlefield!";
      case 'black_knights_miracle_cape':
        return "Sweeps black-and-crimson cape* Hear me, Black Knights—where there is Zero, miracles become certainty!";
      case 'checkmate_king_piece':
        return "If the king does not lead, how can he expect his subordinates to follow? Checkmate.";
      case 'absolute_defense_shield':
        return "SHINKIRO PHASE-TRANSITION PRISM!! Impenetrable hexagonal barrier deployed at 24fps!";
      case 'theatrical_zero_laugh':
        return "HAHAHA!! Every single dependency moved right onto the square I predicted—magnificent!!";
      case 'ashford_strategist_tea':
        return "Sips steaming Earl Grey tea* Even a revolution requires a composed afternoon tea break at Ashford.";
      case 'duo_kallen_zero_knight_oath':
        return "Zero: \"Stand with me, Kallen—for a gentler world!\" · Kallen: \"Yes, Zero! As your Q-1 Ace, my Guren is yours to command!\"";
      case 'duo_kallen_zero_tactical_sortie':
        return "Lelouch: \"Absolute Defense Shield—advance now, Kallen!\" · Kallen: \"Radiant Wave Surger at maximum output—breaking through!!\"";
      case 'duo_cc_zero_geass_contract':
        return "C.C.: \"Remember the terms of our Geass contract, accomplice~\" · Lelouch: \"Until the very end, C.C.—the power of kings is ours!\"";
      case 'duo_cc_zero_pizza_banter':
        return "C.C.: \"Pass another extra-cheese slice to Cheese-kun and me~\" · Lelouch: \"Must you use my Student Council tea budget on Pizza Hut again?!\"";
      case 'duo_kallen_cc_pizza_tussle':
        return "C.C.: \"Cheese-kun says you're blushing in that plugsuit, Kallen~\" · Kallen: \"S-shut up, C.C.! Stop waving pizza in front of me before sortie!\"";
      case 'duo_kallen_cc_crimson_witch_sortie':
        return "Kallen: \"Guren SEITEN Energy Wings synchronized!\" · C.C.: \"C's World resonance locked—clear the skies, Crimson Lotus!\"";
      case 'trio_black_knights_command':
        return "Zero: \"Black Knights—move out!\" · Kallen: \"Q-1 Guren leading the vanguard!\" · C.C.: \"Try not to bore me, my accomplices~\"";
      case 'trio_ashford_pizza_party':
        return "C.C.: \"Unlimited Pizza Hut party!\" · Lelouch: \"At least let me enjoy my Earl Grey in peace...\" · Kallen: \"Save a yakisoba bun for me too!\"";
      case 'trio_geass_miracle_finale':
        return "Zero, Kallen & C.C.: \"BEHOLD THE MIRACLE OF GEASS—CHECKMATE AT 24 FRAMES PER SECOND!!\"";
      case 'snow_day_custom':
      case 'orbi_snow_day_play':
        return "Snow Day Flurry! Orbi Pink & Orbi Navy are catching crystal snowflakes side-by-side.";
      case 'orbi_binary_orbit':
        return "Binary Orbit Dance! Gravity-free twin rings looping across the desktop.";
      case 'orbi_confetti_cheer':
        return "Confetti Sync Cheer! Orbi Pink & Orbi Navy celebrate your progress together.";
      case 'orbi_raincloud_comfort':
        return "Raincloud Comfort! No gloomy cloud lasts long with your twin right beside you.";
      case 'orbi_sync_dash':
        return "Twin Turbo Dash! Full orbital velocity across the taskbar together.";
      case 'orbi_cozy_nap':
        return "Twin Stargaze Nap... Recharging planetary batteries peacefully side-by-side.";
      case 'hello':
        return "Pip-pop! Orbi sends a cheerful orbital wave your way.";
      case 'cry':
        return "Sniff... tiny raincloud overhead—headpats or a fellow Orbi will clear it right up.";
      case 'special':
      case 'meat_feast':
        if (this.shell.assetDir === 'ignis') {
          return "SOLAR FLARE!! Blazing ember spirit at full power!";
        }
        if (this.shell.assetDir === 'knight') {
          return "AEGIS SHIELD BARRIER!! Impenetrable royal azure dome deployed!";
        }
        if (this.shell.assetDir === 'antigravity_ta_24fps') {
          return "ZERO-G SINGULARITY!! 24fps Cyberpunk gravity override—eyes on your TA!";
        }
        if (this.shell.assetDir === 'luffy_24fps') {
          return "GEAR 5 AWAKENING!! Drums of Liberation beating at 24fps!!";
        }
        if (this.shell.assetDir === 'luffy_gear5_24fps') {
          return "BAJRANG DAWN PUNCH!! Sun God Nika's ultimate 24fps finisher!!";
        }
        if (this.shell.assetDir === 'rei_ayanami_24fps') {
          return "ENTRY PLUG INSERTED!! Evangelion Unit-00 neural synchro engaged at 24fps!";
        }
        if (this.shell.assetDir === 'antigravity_witch_24fps') {
          return "ZERO-G HOVER WAND!! Your Android Witch is overriding gravity at 24fps~";
        }
        if (this.shell.assetDir === 'yor_forger_24fps') {
          return "THORN PRINCESS STILETTO DANCE!! Crimson rose storm and twin golden thorns at 24fps~";
        }
        if (this.shell.assetDir === 'yoruichi_24fps') {
          return "SHUNKO RAIJIN AURA!! Golden-violet lightning blazing at 24fps—eyes on the Goddess of Flash, cutie~";
        }
        if (this.shell.assetDir === 'zero_two_plugsuit_12fps') {
          return "STRELIZIA MAGMA AWAKENING!! Crimson Pistil synchro at 100%—let's soar together, my Darling!!";
        }
        if (this.shell.assetDir === 'raven_24fps') {
          return "AZARATH METRION ZINTHOS!! Dark soul-self levitation at 24fps—surrender to my shadows, cutie~";
        }
        if (this.shell.assetDir === 'lucy_24fps') {
          return "TAKE ME TO THE MOON!! Full Moon and Monowire ribbons shining at 24fps—stay with me tonight, choom~";
        }
        if (this.shell.assetDir === 'lucy_lounge_12fps') {
          return "NIGHT CITY LOUNGE DREAM!! Full Moon and neon Monowire at Studio Trigger 12fps—stay with me tonight, choom~";
        }
        if (this.shell.assetDir === 'kallen_24fps') {
          return "GUREN SEITEN EIGHT ELEMENTS!! Crimson Energy Wings and Radiant Wave Surger at 24fps!!";
        }
        if (this.shell.assetDir === 'cc_24fps') {
          return "CHEESE-KUN & EXTRA-CHEESE PIZZA FEAST!! Our Geass contract shines at 24fps, accomplice~";
        }
        if (this.shell.assetDir === 'zero_lelouch_24fps') {
          return "LELOUCH VI BRITANNIA COMMANDS YOU!! Crimson Geass sigil blazing at 24fps—ALL HAIL ZERO!!";
        }
        return null;
      default:
        return null;
    }
  }

  wakeFromSnooze() {
    if (this.consciousness && typeof this.consciousness.feed === 'function') {
      this.consciousness.feed({
        type: 'USER_WAKE',
        origin: 'EXTERNAL',
        modality: 'touch',
        summary: 'User woke companion from snooze',
        salience: 0.78,
        valenceDelta: 0.16,
        arousalDelta: 0.22,
        drivesDelta: { energy: 0.2, socialDrive: -0.15 }
      });
    }
    this.setSnoozed(false);
    this.hideSnoozePill(true);
    if (this.physics && !this.physics.isPinned) {
      this.physics.setState((typeof PhysicsState !== 'undefined' && PhysicsState) ? PhysicsState.WALK : 'walk');
    }
    const app = this.manager ? this.manager.overlayApp : null;
    if (app && app.actionDock) {
      app.actionDock.isSnoozed = false;
      if (app.actionDock.isVisible) {
        app.actionDock.render();
      }
    }
    if (this.manager) {
      this.manager.focusCompanion(this.id, true);
    }
    // Canonical Silent Wake: zero "Yawn... Good morning!" speech bubble and zero tray/modal opening!
  }

  handleShellClick(e = null) {
    this.hideHoverCard();
    if (this.manager && typeof this.manager.hideAllHoverCards === 'function') {
      this.manager.hideAllHoverCards();
    }
    if (e && this.headBadge && this.headBadge !== this.mascotEl && (e.target === this.headBadge || (typeof this.headBadge.contains === 'function' && this.headBadge.contains(e.target)))) {
      return false;
    }
    if (e && this.hoverCard && this.hoverCard !== this.mascotEl && (e.target === this.hoverCard || (typeof this.hoverCard.contains === 'function' && this.hoverCard.contains(e.target)))) {
      return false;
    }
    if (e && this.snoozePill && this.snoozePill !== this.mascotEl && (e.target === this.snoozePill || (typeof this.snoozePill.contains === 'function' && this.snoozePill.contains(e.target)))) {
      return false;
    }
    if (this._wasDragged) {
      this._wasDragged = false;
      this.syncAttentiveHold();
      return false;
    }

    const app = this.manager ? this.manager.overlayApp : null;
    globalThis.Growth?.earn(this.shell, 'tap');
    if (app && app.worldBlackboard && typeof app.worldBlackboard.recordUserActivity === 'function') {
      app.worldBlackboard.recordUserActivity('tap');
    }
    if (this.consciousness && typeof this.consciousness.feed === 'function') {
      this.consciousness.feed({
        type: 'USER_TAP',
        origin: 'EXTERNAL',
        modality: 'touch',
        summary: 'User tapped companion shell',
        salience: 0.65,
        valenceDelta: 0.12,
        arousalDelta: 0.08,
        drivesDelta: { socialDrive: -0.12, playfulness: 0.08 }
      });
    }

    // 1. Canonical 1-Click Silent Wake when explicitly snoozed (zero speech bubble, zero tray opening!)
    if (this.physics && this.physics.isSnoozed) {
      this.wakeFromSnooze();
      this.syncAttentiveHold();
      return false;
    }

    // Immediately halt horizontal locomotion & item foraging pursuit on shell click!
    if (this.physics && typeof this.physics.haltLocomotionForAttention === 'function') {
      this.physics.haltLocomotionForAttention();
    }

    // 2. If autonomously napping (SLEEPING state without explicit user snooze), gently wake to IDLE
    const isAutonomouslySleeping = Boolean(
      this.physics && (
        this.physics.state === 'sleep' ||
        (typeof PhysicsState !== 'undefined' && PhysicsState && this.physics.state === PhysicsState.SLEEPING)
      )
    );
    if (isAutonomouslySleeping) {
      this.hideSnoozePill(true);
      this.physics.setState((typeof PhysicsState !== 'undefined' && PhysicsState) ? PhysicsState.IDLE : 'idle');
    }

    // 3. Delegate to canonical Shell UI Rig click state machine (Scenario 1 Variant B, Scenario 2 Flow 1, or Pure Idle)
    if (app && typeof app.toggleActionDock === 'function') {
      const opened = app.toggleActionDock(this.id, { fromShellClick: true });
      this.syncAttentiveHold();
      return opened;
    }
    if (this.manager) {
      this.manager.focusCompanion(this.id, true);
    }
    this.syncAttentiveHold();
    return false;
  }

  isAttentiveHoldActive() {
    if (!this.physics || this.physics.isSnoozed || this.physics.isDragging) {
      return false;
    }
    if (this.isMascotHovered || this.isBadgeHovered || this.isHoverCardHovered || this._isPointerDown) {
      return true;
    }
    if (this.isFocused && this.manager && this.manager.overlayApp) {
      const app = this.manager.overlayApp;
      const isDockVis = Boolean(app.actionDock && app.actionDock.isVisible);
      const isTalkVis = Boolean(app.isTalkBarVisible || (app.talkBar && app.talkBar.isVisible));
      const isMenuVis = Boolean(app.contextMenu && (app.contextMenu.isOpen || app.contextMenu.isVisible));
      const isInteractiveBubble = Boolean(
        app.speechBubble &&
        app.speechBubble.isVisible &&
        (app.speechBubble.isHovered || app.speechBubble.isChatOpen || app.speechBubble.isWingOpen)
      );
      if (isDockVis || isTalkVis || isMenuVis || isInteractiveBubble) {
        return true;
      }
    }
    return false;
  }

  syncAttentiveHold() {
    if (this._scene || !this.physics || typeof this.physics.setAttentiveHold !== 'function') return;
    this.physics.setAttentiveHold(this.isAttentiveHoldActive());
  }

  _clearHoverTimers() {
    if (this._hoverDwellTimer) {
      clearTimeout(this._hoverDwellTimer);
      this._hoverDwellTimer = null;
    }
    if (this._hoverBridgeTimer) {
      clearTimeout(this._hoverBridgeTimer);
      this._hoverBridgeTimer = null;
    }
  }

  _scheduleHoverBridgeHide() {
    if (this._hoverDwellTimer) {
      clearTimeout(this._hoverDwellTimer);
      this._hoverDwellTimer = null;
    }
    if (this._hoverBridgeTimer) {
      clearTimeout(this._hoverBridgeTimer);
    }
    this._hoverBridgeTimer = setTimeout(() => {
      this._hoverBridgeTimer = null;
      this.hideHoverCard();
    }, HOVER_BRIDGE_MS);
    if (this._hoverBridgeTimer && typeof this._hoverBridgeTimer.unref === 'function') {
      this._hoverBridgeTimer.unref();
    }
  }

  _bindEvents() {
    if (!this.mascotEl) return;

    this.mascotEl.addEventListener('mousedown', (e) => {
      if (e && typeof e.button === 'number' && e.button !== 0) return;
      if (this.headBadge && this.headBadge !== this.mascotEl && (e.target === this.headBadge || (typeof this.headBadge.contains === 'function' && this.headBadge.contains(e.target)))) return;
      if (this.hoverCard && this.hoverCard !== this.mascotEl && (e.target === this.hoverCard || (typeof this.hoverCard.contains === 'function' && this.hoverCard.contains(e.target)))) return;
      if (this.snoozePill && this.snoozePill !== this.mascotEl && (e.target === this.snoozePill || (typeof this.snoozePill.contains === 'function' && this.snoozePill.contains(e.target)))) return;
      this._clearHoverTimers();
      this.hideHoverCard();
      if (this.manager && typeof this.manager.hideAllHoverCards === 'function') {
        this.manager.hideAllHoverCards();
      }
      this._isPointerDown = true;
      this._dragStartPos = { x: e.clientX, y: e.clientY };
      this._wasDragged = false;
      this._handledTapOnMouseUp = false;
      if (this.physics && !this.physics.isSnoozed && typeof this.physics.haltLocomotionForAttention === 'function') {
        this.physics.haltLocomotionForAttention();
      }
      this.syncAttentiveHold();
    });

    this.mascotEl.addEventListener('click', (e) => {
      if (this._handledTapOnMouseUp) {
        this._handledTapOnMouseUp = false;
        return;
      }
      this.handleShellClick(e);
    });

    // L1a Standalone SVG Notification Bubble events (+3.2s hover hold & click -> standalone L2 Message)
    if (this.headBadge) {
      this.headBadge.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (this.physics && typeof this.physics.haltLocomotionForAttention === 'function') {
          this.physics.haltLocomotionForAttention();
        }
        this.onBadgeClick();
        this.syncAttentiveHold();
      });

      if (this.headBadge !== this.mascotEl) {
        this.headBadge.addEventListener('mouseenter', (e) => {
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          this.isBadgeHovered = true;
          this.syncAttentiveHold();
          this._holdNotifOnHover(true);
          if (this._hoverBridgeTimer) {
            clearTimeout(this._hoverBridgeTimer);
            this._hoverBridgeTimer = null;
          }
          const app = this.manager ? this.manager.overlayApp : null;
          if (!app || app.hoverModalEnabled !== false) {
            if (this.canShowHoverCard()) {
              this.showHoverCard();
            }
          }
        });

        this.headBadge.addEventListener('mousemove', (e) => {
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          this.isBadgeHovered = true;
          this.syncAttentiveHold();
        });

        this.headBadge.addEventListener('mouseleave', () => {
          this.isBadgeHovered = false;
          this.syncAttentiveHold();
          this._holdNotifOnHover(false);
          this._scheduleHoverBridgeHide();
        });
      }
    }

    // L3 Minimal / Combined Hover-Notification Pill events (140ms bridge + click -> standalone L2 Message)
    if (this.hoverCard && this.hoverCard !== this.mascotEl && typeof this.hoverCard.addEventListener === 'function') {
      this.hoverCard.addEventListener('mouseenter', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.isHoverCardHovered = true;
        this.syncAttentiveHold();
        if (this._hoverBridgeTimer) {
          clearTimeout(this._hoverBridgeTimer);
          this._hoverBridgeTimer = null;
        }
        if (this.unreadCount > 0) {
          this._holdNotifOnHover(true);
        }
      });

      this.hoverCard.addEventListener('mouseleave', () => {
        this.isHoverCardHovered = false;
        this.syncAttentiveHold();
        if (this.unreadCount > 0) {
          this._holdNotifOnHover(false);
        }
        this._scheduleHoverBridgeHide();
      });

      this.hoverCard.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (e?.target?.closest?.('.growth-evolve')) {
          this._clearHoverTimers();
          globalThis.Growth?.request(this.id);
          return;
        }
        this._clearHoverTimers();
        this.isHoverCardHovered = false;
        this.hideHoverCard();
        if (this.physics && typeof this.physics.haltLocomotionForAttention === 'function') {
          this.physics.haltLocomotionForAttention();
        }
        if (this.unreadCount > 0) {
          this.onBadgeClick();
        } else {
          this.handleShellClick(null);
        }
        this.syncAttentiveHold();
      });
    }

    if (this.snoozePill && this.snoozePill !== this.mascotEl && typeof this.snoozePill.addEventListener === 'function') {
      this.snoozePill.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.wakeFromSnooze();
      });
      this.snoozePill.addEventListener('mouseenter', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        this.hideHoverCard();
      });
    }

    this.mascotEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._isPointerDown = false;
      this._wasDragged = false;
      this._clearHoverTimers();
      this.hideHoverCard();
      if (this.manager && typeof this.manager.hideAllHoverCards === 'function') {
        this.manager.hideAllHoverCards();
      }
      if (this.physics.isDragging) {
        this.physics.endDrag();
      }
      if (this.physics && typeof this.physics.haltLocomotionForAttention === 'function') {
        this.physics.haltLocomotionForAttention();
      }
      this.manager.focusCompanion(this.id);
      if (this.manager.overlayApp && this.manager.overlayApp.contextMenu) {
        this.manager.overlayApp.contextMenu.show(e.clientX, e.clientY, this);
      }
      this.syncAttentiveHold();
    });

    this.mascotEl.addEventListener('mouseenter', () => this.setMascotHovered(true));
    this.mascotEl.addEventListener('mousemove', () => this.setMascotHovered(true));
    this.mascotEl.addEventListener('mouseleave', () => this.setMascotHovered(false));
  }

  // Native enter/move and the panel's hit test share a single dwell timer.
  // Recheck eligibility when a greeting closes with the pointer still here.
  setMascotHovered(inside) {
    if (this.isMascotHovered !== inside) {
      this.isMascotHovered = inside;
      this.syncAttentiveHold();
    }
    if (!inside) {
      this._scheduleHoverBridgeHide();
      return;
    }
    if (this._hoverBridgeTimer) {
      clearTimeout(this._hoverBridgeTimer);
      this._hoverBridgeTimer = null;
    }
    if (this._isPointerDown || !this.canShowHoverCard()) {
      this._clearHoverTimers();
      this.hideHoverCard();
      return;
    }
    if (this._hoverDwellTimer || this.isHoverCardVisible()) return;
    this._hoverDwellTimer = setTimeout(() => {
      this._hoverDwellTimer = null;
      // If the pointer landed directly on the star, keep its hit target still.
      if (this.isHoverCardHovered && this.hoverCard?.querySelector?.('.growth-evolve')) return;
      if (this.isMascotHovered && !this._isPointerDown) this.showHoverCard();
    }, HOVER_DWELL_MS);
    this._hoverDwellTimer?.unref?.();
  }

  isHoverCardVisible() {
    if (!this.hoverCard || !this.hoverCard.classList) return false;
    return typeof this.hoverCard.classList.contains === 'function'
      ? this.hoverCard.classList.contains('visible')
      : Boolean(this.hoverCard.classList.classes && this.hoverCard.classList.classes['visible']);
  }

  canShowHoverCard() {
    if (this.physics && this.physics.isDragging) return false;
    if (this.physics && (this.physics.isSnoozed || this.physics.state === 'sleep' || (PhysicsState && this.physics.state === PhysicsState.SLEEPING))) {
      return false;
    }

    const isElVis = (el) => {
      if (!el) return false;
      if (el.classList && typeof el.classList.contains === 'function' && el.classList.contains('visible')) return true;
      if (el.style && el.style.display && el.style.display !== 'none') return true;
      return false;
    };

    const isDomIdVis = (id) => {
      if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return false;
      const el = document.getElementById(id);
      return isElVis(el);
    };

    if (isElVis(this.snoozePill)) return false;

    const app = this.manager ? this.manager.overlayApp : null;
    if (app) {
      if (app.hoverModalEnabled === false) return false;

      const isDockVis = Boolean(
        (app.actionDock && (app.actionDock.isVisible || isElVis(app.actionDock.element))) ||
        isDomIdVis('actionDockWing')
      );
      if (isDockVis) return false;

      const isTalkVis = Boolean(
        app.isTalkBarVisible ||
        (app.talkBar && app.talkBar.isVisible) ||
        isDomIdVis('overlayTalkBar')
      );
      if (isTalkVis) return false;

      const isBubbleVis = Boolean(
        (app.speechBubble && (app.speechBubble.isVisible || app.speechBubble.isHovered)) ||
        isDomIdVis('shimejiSpeechBubble')
      );
      if (isBubbleVis) return false;

      const isContextMenuVis = Boolean(
        (app.contextMenu && (app.contextMenu.isOpen || app.contextMenu.isVisible)) ||
        isDomIdVis('overlayContextMenu')
      );
      if (isContextMenuVis) return false;

      const isDragCloseVis = Boolean(
        app.isOverDragCloseTarget ||
        isElVis(app.dragCloseTargetEl) ||
        isDomIdVis('dragCloseTarget')
      );
      if (isDragCloseVis) return false;

      if (app.currentActiveOverlayComponent && app.currentActiveOverlayComponent !== 'none') {
        return false;
      }
    }

    if (this.manager && this.manager.companions) {
      for (const comp of this.manager.companions.values()) {
        if (comp !== this && comp.physics && comp.physics.isDragging) {
          return false;
        }
      }
    }

    return true;
  }

  showHoverCard() {
    if (!this.canShowHoverCard()) {
      this.hideHoverCard();
      return false;
    }
    this._updateHoverCardContent();
    if (this.hoverCard && this.hoverCard.classList && typeof this.hoverCard.classList.add === 'function') {
      this.hoverCard.classList.add('visible');
    }
    // When unreadCount > 0 and Combined Pill (.is-combined-notif) is visible, hide standalone L1a SVG bubble
    if (this.unreadCount > 0 && this.headBadge && this.headBadge.classList && typeof this.headBadge.classList.remove === 'function') {
      this.headBadge.classList.remove('visible');
    }
    return true;
  }

  hideHoverCard() {
    const wasVisible = this.isHoverCardVisible();
    if (this.hoverCard && this.hoverCard.classList && typeof this.hoverCard.classList.remove === 'function') {
      this.hoverCard.classList.remove('visible');
    }
    if (wasVisible && this.unreadCount > 0) {
      this.updateBadgeVisibility();
    }
  }

  _isHoveringNotificationBubble(e) {
    if (this.isBadgeHovered) return true;
    if (!this.headBadge || this.headBadge === this.mascotEl) return false;
    const isBadgeShown = this.headBadge.classList && typeof this.headBadge.classList.contains === 'function'
      ? this.headBadge.classList.contains('visible')
      : (this.headBadge.style && this.headBadge.style.display !== 'none');
    if (!isBadgeShown) return false;

    if (e && e.target && (e.target === this.headBadge || (typeof this.headBadge.contains === 'function' && this.headBadge.contains(e.target)))) {
      return true;
    }
    if (typeof this.headBadge.matches === 'function' && this.headBadge.matches(':hover')) {
      return true;
    }
    return false;
  }

  _clearNotifTimers() {
    if (this._notifCadenceTimer) {
      clearTimeout(this._notifCadenceTimer);
      this._notifCadenceTimer = null;
    }
    if (this._notifSnoozeTimer) {
      clearTimeout(this._notifSnoozeTimer);
      this._notifSnoozeTimer = null;
    }
    if (this._notifBumpTimer) {
      clearTimeout(this._notifBumpTimer);
      this._notifBumpTimer = null;
    }
  }

  _scheduleNotifPhase(showDurationMs = NOTIF_INITIAL_SHOW_MS) {
    if (this._notifCadenceTimer) {
      clearTimeout(this._notifCadenceTimer);
      this._notifCadenceTimer = null;
    }
    if (this.unreadCount <= 0) return;

    this.notifVisiblePhase = true;
    this.updateBadgeVisibility();

    this._notifCadenceTimer = setTimeout(() => {
      this._notifCadenceTimer = null;
      if (this.unreadCount <= 0) return;
      if (this.isBadgeHovered || this.isHoverCardVisible()) {
        // Hold while hovered; mouseleave will extend by +3.2s
        return;
      }
      this.notifVisiblePhase = false;
      this.updateBadgeVisibility();

      const restMs = NOTIF_PROGRESSIVE_REST_MS[Math.min(this.notifCycleIdx, NOTIF_PROGRESSIVE_REST_MS.length - 1)];
      this.notifCycleIdx += 1;
      this._notifCadenceTimer = setTimeout(() => {
        this._notifCadenceTimer = null;
        if (this.unreadCount <= 0) return;
        this._scheduleNotifPhase(NOTIF_REMINDER_SHOW_MS);
      }, restMs);
      if (this._notifCadenceTimer && typeof this._notifCadenceTimer.unref === 'function') {
        this._notifCadenceTimer.unref();
      }
    }, showDurationMs);
    if (this._notifCadenceTimer && typeof this._notifCadenceTimer.unref === 'function') {
      this._notifCadenceTimer.unref();
    }
  }

  _holdNotifOnHover(isHovering) {
    if (this.unreadCount <= 0) return;
    if (isHovering) {
      if (this._notifCadenceTimer) {
        clearTimeout(this._notifCadenceTimer);
        this._notifCadenceTimer = null;
      }
      this.notifVisiblePhase = true;
    } else if (Date.now() >= this.snoozeUntilMs) {
      this._scheduleNotifPhase(NOTIF_HOVER_HOLD_MS);
    }
  }

  applyExponentialUnaddressedSnooze() {
    if (this.unreadCount <= 0 || !this.isBubbleCollapsed) return 0;
    const delayMs = computeUnaddressedSnoozeMs(this.backoffK);
    this.backoffK += 1;
    this.snoozeUntilMs = Date.now() + delayMs;
    this.notifVisiblePhase = false;
    if (this._notifCadenceTimer) {
      clearTimeout(this._notifCadenceTimer);
      this._notifCadenceTimer = null;
    }
    if (this._notifSnoozeTimer) {
      clearTimeout(this._notifSnoozeTimer);
    }
    this._notifSnoozeTimer = setTimeout(() => {
      this._notifSnoozeTimer = null;
      this.snoozeUntilMs = 0;
      if (this.unreadCount > 0 && this.isBubbleCollapsed) {
        this._scheduleNotifPhase(NOTIF_REMINDER_SHOW_MS);
      }
    }, delayMs);
    if (this._notifSnoozeTimer && typeof this._notifSnoozeTimer.unref === 'function') {
      this._notifSnoozeTimer.unref();
    }
    this.updateBadgeVisibility();
    return delayMs;
  }

  canAcceptAutonomousDialogue(nowMs = Date.now()) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    return !(this.nextAutonomousAllowedAtMs > 0 && t < this.nextAutonomousAllowedAtMs);
  }

  recordAutonomousDialogueSent(nowMs = Date.now(), baseCadenceMs = 25000) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    this.ignoredAutonomousCount = Math.max(0, Number(this.ignoredAutonomousCount) || 0) + 1;
    const cooldownMs = computeIgnoredShellCooldownMsFunc(this.ignoredAutonomousCount, baseCadenceMs);
    this.nextAutonomousAllowedAtMs = t + cooldownMs;
    const app = this.manager ? this.manager.overlayApp : null;
    if (app && app.trueAiEngine && app.trueAiEngine.isRunning && this.ignoredAutonomousCount >= 2 && typeof app.trueAiEngine._armLoopTimer === 'function') {
      app.trueAiEngine._armLoopTimer();
    }
    return cooldownMs;
  }

  resetIgnoredAutonomousBackoff() {
    const hadIgnoredBackoff = (this.ignoredAutonomousCount || 0) >= 2;
    this.ignoredAutonomousCount = 0;
    this.nextAutonomousAllowedAtMs = 0;
    const app = this.manager ? this.manager.overlayApp : null;
    if (app && app.worldAiDirector && typeof app.worldAiDirector.acknowledgeShellSpeech === 'function') {
      app.worldAiDirector.acknowledgeShellSpeech(this.id);
    }
    if (hadIgnoredBackoff && app && app.trueAiEngine && app.trueAiEngine.isRunning && typeof app.trueAiEngine._armLoopTimer === 'function') {
      app.trueAiEngine._armLoopTimer();
    }
  }

  acknowledgeUnread(options = {}) {
    const latestMsg = this.unreadDialogue || (this.unreadMessages.length > 0 ? this.unreadMessages[this.unreadMessages.length - 1] : '');
    this._clearNotifTimers();
    this.unreadCount = 0;
    this.unreadMessages = [];
    this.unreadDialogue = '';
    this.notifCycleIdx = 0;
    this.notifVisiblePhase = true;
    this.backoffK = 0;
    this.snoozeUntilMs = 0;
    if (!options || options.resetIgnoredBackoff !== false) {
      this.resetIgnoredAutonomousBackoff();
    }
    this._syncBadgeCountDom();
    if (this.isFocused && this.manager && this.manager.overlayApp && this.manager.overlayApp.actionDock) {
      if (typeof this.manager.overlayApp.actionDock.setUnreadCount === 'function') {
        this.manager.overlayApp.actionDock.setUnreadCount(0);
      }
    }
    this._updateHoverCardContent();
    return latestMsg;
  }

  _syncBadgeCountDom() {
    if (!this.headBadge || typeof this.headBadge.querySelector !== 'function') return;
    const dotEl = this.headBadge.querySelector('.notif-green-dot');
    const countEl = this.headBadge.querySelector('.notif-count');
    const c = Math.max(0, Number(this.unreadCount) || 0);
    if (countEl) {
      countEl.textContent = c > 9 ? '9+' : String(Math.max(1, c));
    }
    if (dotEl && dotEl.classList && typeof dotEl.classList.toggle === 'function') {
      dotEl.classList.toggle('is-nine-plus', c > 9);
    }
  }

  isBadgeVisible() {
    const isAppMuted = Boolean(
      (this.manager && this.manager.overlayApp && (typeof this.manager.overlayApp.isMuteMode === 'function' ? this.manager.overlayApp.isMuteMode() : this.manager.overlayApp.isMuted)) ||
      (this.options && (this.options.isMuted || (typeof this.options.isMuteMode === 'function' && this.options.isMuteMode())))
    );
    if (isAppMuted) return false;

    const isBubbleHidden = Boolean(
      (this.manager && this.manager.overlayApp && typeof this.manager.overlayApp.isChatBubbleHidden === 'function' && this.manager.overlayApp.isChatBubbleHidden()) ||
      (this.options && (this.options.hideChatBubble || this.options.chatDisplayMode === 'hide chat bubble'))
    );
    if (isBubbleHidden) return false;

    const currentMode = (this.manager && this.manager.overlayApp && this.manager.overlayApp.chatDisplayMode)
      || (this.options && this.options.chatDisplayMode)
      || 'show chat notification bubble';
    if (currentMode !== 'show chat notification bubble') return false;

    const isSnoozed = Boolean(this.physics && (this.physics.isSnoozed || this.physics.state === (PhysicsState ? PhysicsState.SLEEPING : 'sleep')));
    const isSnoozePillVisible = Boolean(this.snoozePill && (
      (this.snoozePill.classList && typeof this.snoozePill.classList.contains === 'function' && this.snoozePill.classList.contains('visible')) ||
      (this.snoozePill.style && this.snoozePill.style.display !== 'none' && this.snoozePill.style.display !== '')
    ));
    if (isSnoozed || isSnoozePillVisible) return false;

    if (!this.notifVisiblePhase || (this.snoozeUntilMs > 0 && Date.now() < this.snoozeUntilMs)) {
      return false;
    }

    // Hide standalone L1a while Unified Combined Hover-Notification Pill (.is-combined-notif) is actively shown
    if (this.isHoverCardVisible()) {
      return false;
    }

    const isDockVisible = Boolean(this.manager && this.manager.overlayApp && this.manager.overlayApp.actionDock && this.manager.overlayApp.actionDock.isVisible);
    const isTalkBarVisible = Boolean(this.manager && this.manager.overlayApp && (this.manager.overlayApp.isTalkBarVisible || (this.manager.overlayApp.talkBar && this.manager.overlayApp.talkBar.isVisible)));
    const isBubbleVisible = Boolean(this.manager && this.manager.overlayApp && this.manager.overlayApp.speechBubble && this.manager.overlayApp.speechBubble.isVisible);
    const hasUnread = Boolean(this.unreadCount > 0 || (this.unreadDialogue && this.unreadDialogue.trim()));
    return this.isBubbleCollapsed && hasUnread && !isDockVisible && !isTalkBarVisible && !isBubbleVisible;
  }

  updateBadgeVisibility() {
    if (!this.headBadge) return;
    const isAppMuted = Boolean(
      (this.manager && this.manager.overlayApp && (typeof this.manager.overlayApp.isMuteMode === 'function' ? this.manager.overlayApp.isMuteMode() : this.manager.overlayApp.isMuted)) ||
      (this.options && (this.options.isMuted || (typeof this.options.isMuteMode === 'function' && this.options.isMuteMode())))
    );
    if (this.mascotEl && this.mascotEl.classList && typeof this.mascotEl.classList.toggle === 'function') {
      this.mascotEl.classList.toggle('is-muted', isAppMuted);
    }
    const shouldShow = this.isBadgeVisible();
    if (shouldShow) {
      if (this.headBadge.classList && typeof this.headBadge.classList.add === 'function') {
        this.headBadge.classList.add('visible');
      }
    } else {
      if (this.headBadge.classList && typeof this.headBadge.classList.remove === 'function') {
        this.headBadge.classList.remove('visible');
      }
      this.isBadgeHovered = false;
    }
    this._updateStatusIndicators();
  }

  setUnreadDialogue(text, options = {}) {
    const isAppMuted = Boolean(
      (this.manager && this.manager.overlayApp && (typeof this.manager.overlayApp.isMuteMode === 'function' ? this.manager.overlayApp.isMuteMode() : this.manager.overlayApp.isMuted)) ||
      (this.options && (this.options.isMuted || (typeof this.options.isMuteMode === 'function' && this.options.isMuteMode())))
    );
    const isBubbleHidden = Boolean(
      (this.manager && this.manager.overlayApp && typeof this.manager.overlayApp.isChatBubbleHidden === 'function' && this.manager.overlayApp.isChatBubbleHidden()) ||
      (this.options && (this.options.hideChatBubble || this.options.chatDisplayMode === 'hide chat bubble'))
    );
    if (isAppMuted || isBubbleHidden) {
      this.acknowledgeUnread({ resetIgnoredBackoff: false });
      this.isBubbleCollapsed = isBubbleHidden ? true : false;
      this.updateBadgeVisibility();
      return;
    }
    // Total silence during Snooze: suppress incoming notifications completely
    if (this.physics && this.physics.isSnoozed) {
      return;
    }

    const cleanText = _stripEmojis(text || '');
    if (!cleanText) {
      this.acknowledgeUnread({ resetIgnoredBackoff: false });
      this.updateBadgeVisibility();
      return;
    }

    const maxStack = (options && options.allowStackOverflow) ? 99 : MAX_UNREAD_PER_SHELL_CONST;
    const wasAlreadyAtCap = (this.unreadCount || 0) >= maxStack;

    this.unreadDialogue = cleanText;
    while (this.unreadMessages.length >= maxStack) {
      this.unreadMessages.shift();
    }
    this.unreadMessages.push(cleanText);
    this.unreadCount = Math.min(maxStack, Math.max(1, (this.unreadCount || 0) + 1));
    this.isBubbleCollapsed = true;
    if (!wasAlreadyAtCap) {
      this.notifCycleIdx = 0;
    }

    this._syncBadgeCountDom();

    if (!wasAlreadyAtCap && this.headBadge && this.headBadge.classList && typeof this.headBadge.classList.add === 'function') {
      this.headBadge.classList.add('is-bumping');
      if (this._notifBumpTimer) clearTimeout(this._notifBumpTimer);
      this._notifBumpTimer = setTimeout(() => {
        this._notifBumpTimer = null;
        if (this.headBadge && this.headBadge.classList && typeof this.headBadge.classList.remove === 'function') {
          this.headBadge.classList.remove('is-bumping');
        }
      }, 620);
      if (this._notifBumpTimer && typeof this._notifBumpTimer.unref === 'function') {
        this._notifBumpTimer.unref();
      }
    }

    if (this.isFocused && this.manager && this.manager.overlayApp && this.manager.overlayApp.actionDock) {
      if (typeof this.manager.overlayApp.actionDock.setUnreadCount === 'function') {
        this.manager.overlayApp.actionDock.setUnreadCount(this.unreadCount);
      }
    }

    this._updateHoverCardContent();

    if (this.snoozeUntilMs > 0 && Date.now() < this.snoozeUntilMs) {
      this.notifVisiblePhase = false;
      this.updateBadgeVisibility();
    } else if (!wasAlreadyAtCap || this.notifVisiblePhase) {
      this._scheduleNotifPhase(NOTIF_INITIAL_SHOW_MS);
    } else {
      this.updateBadgeVisibility();
    }
  }

  onBubbleShown(options = {}) {
    this.isBubbleCollapsed = false;
    this.acknowledgeUnread({ resetIgnoredBackoff: !options || options.userInitiated !== false });
    this.updateBadgeVisibility();
  }

  onBubbleDismissed() {
    this.isBubbleCollapsed = true;
    this.updateBadgeVisibility();
  }

  onBadgeClick() {
    this.hideSnoozePill(true);
    this.hideHoverCard();
    if (this.physics && this.physics.isSnoozed) {
      this.physics.isSnoozed = false;
      this.physics.setState(PhysicsState ? PhysicsState.IDLE : 'idle');
    }
    if (this.manager) {
      this.manager.focusCompanion(this.id, true);
    }
    const rawMsg = this.acknowledgeUnread();
    const textToDisplay = _stripEmojis(rawMsg || (this.shell && this.shell.quote) || 'Hello!');
    this.isBubbleCollapsed = false;
    this.updateBadgeVisibility();

    const app = this.manager ? this.manager.overlayApp : null;
    if (app) {
      // Message-First Default: open standalone L2 Message with chatOpen = false!
      if (app.actionDock && app.actionDock.isVisible) {
        app.actionDock.hide();
      }
      if (app.isTalkBarVisible) {
        app.isTalkBarVisible = false;
        if (app.talkBar) app.talkBar.hide();
      }
      if (app.speechBubble) {
        app.speechBubble.setChatPaired?.(false);
        app.speechBubble.setWingOpen?.(false);
        app.speechBubble.show(textToDisplay, true, {
          author: _stripEmojis(this.shell.shortName || this.shell.name),
          forceOpenBubble: true,
          chatPaired: false,
          wingOpen: false,
          zIndex: 2400
        });
      }
      if (this.physics) {
        app.updateAttachedUI(this.physics.x, this.physics.y, Boolean(this.physics.isDragging));
      }
    } else if (this.manager && this.manager.speechBubble) {
      this.manager.speechBubble.show(textToDisplay, true, {
        author: _stripEmojis(this.shell.shortName || this.shell.name),
        forceOpenBubble: true,
        zIndex: 2400
      });
    }
  }

  setFocus(focused) {
    this.isFocused = focused;
    if (this.mascotEl) {
      this.mascotEl.classList.toggle('focused', focused);
    }
  }

  center() {
    if (this.physics && typeof this.physics.triggerAction === 'function') {
      this.physics.triggerAction('center');
    }
  }

  setPinned(pinned) {
    if (this.physics) {
      const wasPinned = this.physics.isPinned;
      this.physics.isPinned = Boolean(pinned);
      if (this.physics.isPinned) {
        this.physics.vx = 0;
        this.physics.vy = 0;
        this.physics.setState(PhysicsState.IDLE);
      } else if (wasPinned) {
        this.physics.resumeAfterUnpin?.();
      }
    }
    if (this.consciousness && typeof this.consciousness.feed === 'function') {
      this.consciousness.feed({
        type: Boolean(pinned) ? 'SHELL_PINNED' : 'SHELL_UNPINNED',
        origin: 'INTERNAL',
        summary: Boolean(pinned) ? 'Anchored in place' : 'Roaming unlocked',
        salience: 0.45,
        arousalDelta: Boolean(pinned) ? -0.1 : 0.08
      });
    }
  }

  showSnoozePill(durationMs = SNOOZE_ZZZ_WAVE_MS) {
    if (!this.snoozePill) return;
    if (this._snoozePillTimer) {
      clearTimeout(this._snoozePillTimer);
      this._snoozePillTimer = null;
    }

    this.hideHoverCard();
    if (this.headBadge) {
      if (this.headBadge.classList && typeof this.headBadge.classList.remove === 'function') {
        this.headBadge.classList.remove('visible');
      }
      this.isBadgeHovered = false;
      this.isMascotHovered = false;
      this.isHoverCardHovered = false;
    }
    this.syncAttentiveHold();

    this.snoozePill.style.display = 'inline-flex';
    if (this.snoozePill.classList && typeof this.snoozePill.classList.add === 'function') {
      this.snoozePill.classList.add('visible');
    }
    this._snoozePillTimer = setTimeout(() => {
      this._snoozePillTimer = null;
      this.hideSnoozePill(false);
    }, durationMs);
    if (this._snoozePillTimer && typeof this._snoozePillTimer.unref === 'function') {
      this._snoozePillTimer.unref();
    }
  }

  hideSnoozePill(immediate = false) {
    if (this._snoozePillTimer) {
      clearTimeout(this._snoozePillTimer);
      this._snoozePillTimer = null;
    }
    if (!this.snoozePill) return;
    if (immediate) {
      if (this.snoozePill.classList && typeof this.snoozePill.classList.remove === 'function') {
        this.snoozePill.classList.remove('visible');
      }
      this.snoozePill.style.display = 'none';
      this.updateBadgeVisibility();
    } else {
      if (this.snoozePill.classList && typeof this.snoozePill.classList.remove === 'function') {
        this.snoozePill.classList.remove('visible');
      }
      this._snoozePillTimer = setTimeout(() => {
        if (this.snoozePill && (!this.snoozePill.classList || !this.snoozePill.classList.contains('visible'))) {
          this.snoozePill.style.display = 'none';
        }
        this._snoozePillTimer = null;
        this.updateBadgeVisibility();
      }, 360);
      if (this._snoozePillTimer && typeof this._snoozePillTimer.unref === 'function') {
        this._snoozePillTimer.unref();
      }
    }
  }

  setSnoozed(snoozed) {
    const isSnoozing = Boolean(snoozed);
    const app = this.manager ? this.manager.overlayApp : null;

    if (isSnoozing) {
      // Entering Snooze: close all open UI, clear unread & speech, drop unpinned climbers to floor, dim light pool, show 4.8s Zzz wave
      this._clearHoverTimers();
      this.acknowledgeUnread();
      this.hideHoverCard();
      if (app && typeof app.closeAllChromeToIdle === 'function' && (!this.manager || this.manager.activeCompanionId === this.id)) {
        app.closeAllChromeToIdle({ skipBackoff: true });
      }
      if (this.physics) {
        if (!this.physics.isPinned && (
          this.physics.state === (PhysicsState ? PhysicsState.CLIMBING_WALL : 'climb_wall') ||
          this.physics.state === (PhysicsState ? PhysicsState.CEILING_CRAWL : 'ceiling_crawl') ||
          this.physics.y < this.physics.floorY
        )) {
          this.physics.y = this.physics.floorY;
          this.physics.vx = 0;
          this.physics.vy = 0;
          if (this.mascotEl) {
            this.mascotEl.style.top = `${Math.round(this.physics.y)}px`;
          }
        }
        this.physics.vx = 0;
        this.physics.vy = 0;
        this.physics.isSnoozed = true;
        this.physics.setState(PhysicsState ? PhysicsState.SLEEPING : 'sleep');
      }
      if (this.mascotEl && this.mascotEl.classList && typeof this.mascotEl.classList.add === 'function') {
        this.mascotEl.classList.add('is-snoozed');
      }
      if (this.lightRig && this.physics) {
        this.lightRig.update({
          x: this.physics.x,
          y: this.physics.y,
          floorY: this.physics.floorY,
          size: this.scaledW,
          state: this.physics.state,
          vy: 0,
          isDragging: false,
          isSnoozed: true
        });
      }
      this.showSnoozePill(SNOOZE_ZZZ_WAVE_MS);
    } else {
      if (this.physics) {
        this.physics.isSnoozed = false;
        this.physics.setState(PhysicsState ? PhysicsState.IDLE : 'idle');
      }
      if (this.mascotEl && this.mascotEl.classList && typeof this.mascotEl.classList.remove === 'function') {
        this.mascotEl.classList.remove('is-snoozed');
      }
      this.hideSnoozePill(true);
      if (this.lightRig && this.physics) {
        this.lightRig.update({
          x: this.physics.x,
          y: this.physics.y,
          floorY: this.physics.floorY,
          size: this.scaledW,
          state: this.physics.state,
          vy: 0,
          isDragging: false,
          isSnoozed: false
        });
      }
      this.updateBadgeVisibility();
    }
    this._updateStatusIndicators();
    if (this.manager && typeof this.manager.onCompanionStateChanged === 'function') {
      this.manager.onCompanionStateChanged(this);
    }
  }

  setCadence(cadence) {
    if (this.physics && typeof this.physics.setCadence === 'function') {
      this.physics.setCadence(cadence);
    }
  }

  setZenMode(zen) {
    if (this.physics && typeof this.physics.setZenMode === 'function') {
      this.physics.setZenMode(zen);
    }
  }

  setPace(factor) {
    if (this.physics && typeof this.physics.setPace === 'function') {
      this.physics.setPace(factor);
    }
  }

  setLightingEnabled(enabled) {
    this.lightingEnabled = Boolean(enabled);
    if (this.lightRig && typeof this.lightRig.setEnabled === 'function') {
      this.lightRig.setEnabled(this.lightingEnabled);
    }
    if (this.mascotEl && this.mascotEl.classList && typeof this.mascotEl.classList.toggle === 'function') {
      this.mascotEl.classList.toggle('lighting-disabled', !this.lightingEnabled);
    }
  }

  start() {
    this.physics.start();
  }

  stop() {
    this.physics.stop();
  }

  morphToShell(nextShell, options = {}) {
    if (!nextShell || !nextShell.id) return false;
    if (this._gear5TransformTimer) {
      clearTimeout(this._gear5TransformTimer);
      this._gear5TransformTimer = null;
    }
    this.shell = nextShell;
    this.spriteBounds = null;
    this._boundsBySrc.clear();
    this.id = (options && options.preserveInstanceId) ? this.id : nextShell.id;

    if (this.physics) {
      this.physics.shell = nextShell;
      this.physics.shellId = nextShell.id;
      this.physics.characterId = nextShell.id;
      this.physics.assetDir = nextShell.assetDir;
      try {
        const archLib = (typeof BehaviorArchetypes !== 'undefined')
          ? BehaviorArchetypes
          : (typeof require !== 'undefined' ? require('./physics/behavior_archetypes.js') : null);
        if (archLib && typeof archLib.getArchetypeForShell === 'function') {
          const nextArch = archLib.getArchetypeForShell(nextShell.id);
          if (nextArch) this.physics.archetype = nextArch;
        }
      } catch (e) {}
    }

    if (this.mascotEl) {
      this.mascotEl.id = `mascot_${this.id}`;
      if (typeof this.mascotEl.setAttribute === 'function') {
        this.mascotEl.setAttribute('data-shell-id', nextShell.id);
      }
    }
    if (this.headBadge) {
      this.headBadge.id = `badge_${this.id}`;
      this.headBadge.title = `Click to chat with ${nextShell.shortName || nextShell.name}`;
    }
    if (this.hoverCard) {
      this.hoverCard.id = `hover_card_${this.id}`;
    }
    if (this.snoozePill) {
      this.snoozePill.id = `snooze_${this.id}`;
    }
    if (this.spriteImg) {
      this.spriteImg.id = `sprite_${this.id}`;
      this.spriteImg.alt = nextShell.name;
    }
    this._syncHeadCrownOffset();

    if (this.lightRig && typeof this.lightRig.destroy === 'function') {
      this.lightRig.destroy();
      this.lightRig = null;
    }
    const container = (this.mascotEl && this.mascotEl.parentNode)
      || (typeof document !== 'undefined' ? (document.getElementById('mascotsContainer') || document.getElementById('overlayRoot')) : null);
    if (CompanionLightingLib && container && this.mascotEl && this.spriteImg) {
      this.lightRig = new CompanionLightingLib.CompanionLightRig({
        mascotEl: this.mascotEl,
        spriteImg: this.spriteImg,
        layerEl: container,
        assetDir: nextShell.assetDir,
        hasBakedLanding: LANDING_GIF_ASSET_DIRS.has(nextShell.assetDir),
        enabled: this.lightingEnabled
      });
    }

    if (this.physics && !options.preserveState) {
      this.physics.currentFallbackGif = null;
      this.physics.triggerAction(options.postAction || 'idle', { soloOnly: true, internalSync: true });
    }
    if (this.spriteImg) {
      const nextSrc = this._getSpriteForState(this.physics ? this.physics.state : (PhysicsState ? PhysicsState.IDLE : 'idle'));
      this._lastStripUrl = null;
      this.spriteImg.src = nextSrc;
      this._syncStripClass(nextSrc);
    }
    this._updateHoverCardContent();
    this._updateStatusIndicators();
    return true;
  }

  destroy() {
    clearTimeout(this._ledgeTimer);
    this._perchGuide?.remove();
    this._clearHoverTimers();
    this._clearNotifTimers();
    this._boundsBySrc.clear();
    if (this.spriteImg) {
      this.spriteImg.onload = null;
      const ticker = (typeof getSharedSpriteStripTickerFunc === 'function') ? getSharedSpriteStripTickerFunc() : null;
      if (ticker && typeof ticker.releaseElement === 'function') {
        ticker.releaseElement(this.spriteImg);
      }
    }
    if (this._snoozePillTimer) {
      clearTimeout(this._snoozePillTimer);
      this._snoozePillTimer = null;
    }
    if (this._gear5TransformTimer) {
      clearTimeout(this._gear5TransformTimer);
      this._gear5TransformTimer = null;
    }
    this.stop();
    if (this.lightRig) {
      this.lightRig.destroy();
      this.lightRig = null;
    }
    if (this.mascotEl && this.mascotEl.parentNode) {
      this.mascotEl.parentNode.removeChild(this.mascotEl);
    }
  }
}

/**
 * Coordinates multi-shell swarm deployment and proximity interaction
 */
class MultiCompanionManager {
  constructor(overlayApp) {
    this.overlayApp = overlayApp;
    this.companions = new Map(); // shellId -> CompanionInstance
    this.pendingDeployments = new Map();
    this.catalogRefresh = null;
    this.activeCompanionId = null;
    this.proximityInterval = null;
    this.typing = new TypingController(this);
    this.isZenMode = false;
    this.lightingEnabled = true;
    this.shellLightingOverrides = {};
    this.activeInteraction = null;
    this.currentFloorOffset = 0;
    this.displayTopology = null;
    this.taskbarAutoHide = false;
    this.dracoHarrySyncEnabled = true;
    this.wallJumpAcrobaticsEnabled = true;
    this.proximityInteractionsEnabled = true;
    this.encounters = new NeighborController(this);
    this.stories = new StoryController(this, StoryClips);
    this._isCoTriggering = false;
    this._groupTimers = new Set();
    this._greetingTimers = new Set();
    this._hasDeliveredFirstDeployIntro = false;
  }

  _trackGreetingTimer(fn, delayMs) {
    const id = setTimeout(() => {
      if (this._greetingTimers) this._greetingTimers.delete(id);
      if (typeof fn === 'function') fn();
    }, delayMs);
    if (id && typeof id.unref === 'function') {
      id.unref();
    }
    if (this._greetingTimers) {
      this._greetingTimers.add(id);
    }
    return id;
  }

  _buildFirstDeployIntroMessage(shell) {
    const fallbackName = _stripEmojis((shell && (shell.name || shell.shortName)) || 'GhostShell') || 'GhostShell';
    const shortName = _stripEmojis((shell && (shell.shortName || shell.name)) || fallbackName) || fallbackName;
    let rawQuote = _stripEmojis((shell && shell.quote) || '');
    if (this.overlayApp && this.overlayApp.cardStore && typeof this.overlayApp.cardStore.getCard === 'function' && shell && shell.id) {
      try {
        const card = this.overlayApp.cardStore.getCard(shell.id);
        const cardLine = _stripEmojis((card && (card.greeting || card.quote)) || '');
        if (cardLine) rawQuote = cardLine;
      } catch (_) {}
    }
    if (!rawQuote) {
      return `Hi, I'm ${fallbackName}! Click me anytime to chat or look at your screen together.`;
    }
    if (rawQuote.length < 28) {
      const cleaned = rawQuote.replace(/[.!?]+$/, '');
      return `Hi, I'm ${fallbackName}! ${cleaned}. Click me anytime to chat or share your screen.`;
    }
    const lowerQ = rawQuote.toLowerCase();
    const mentionsSelf = lowerQ.includes(shortName.toLowerCase())
      || lowerQ.includes(fallbackName.toLowerCase())
      || lowerQ.includes('ghost & shell');
    return mentionsSelf ? rawQuote : `Hi, I'm ${fallbackName}! ${rawQuote}`;
  }

  _trackGroupTimer(fn, delayMs) {
    const id = setTimeout(() => {
      if (this._groupTimers) this._groupTimers.delete(id);
      if (typeof fn === 'function') fn();
    }, delayMs);
    if (id && typeof id.unref === 'function') {
      id.unref();
    }
    if (this._groupTimers) {
      this._groupTimers.add(id);
    }
    return id;
  }

  isShellLightingEnabled(shellId) {
    if (shellId && this.shellLightingOverrides && typeof this.shellLightingOverrides[shellId] === 'boolean') {
      return this.shellLightingOverrides[shellId];
    }
    if (this.overlayApp && this.overlayApp.shellLightingOverrides && shellId && typeof this.overlayApp.shellLightingOverrides[shellId] === 'boolean') {
      return this.overlayApp.shellLightingOverrides[shellId];
    }
    return (this.overlayApp && this.overlayApp.lightingEnabled !== undefined)
      ? Boolean(this.overlayApp.lightingEnabled)
      : Boolean(this.lightingEnabled);
  }

  setLightingEnabled(enabled, options = {}) {
    this.lightingEnabled = Boolean(enabled);
    if (options.resetOverrides !== false) {
      this.shellLightingOverrides = {};
    }
    this.companions.forEach(comp => {
      if (typeof comp.setLightingEnabled === 'function') {
        comp.setLightingEnabled(this.isShellLightingEnabled(comp.id));
      }
    });
  }

  setShellLightingEnabled(shellId, enabled) {
    if (!shellId) return this.lightingEnabled;
    const isLit = Boolean(enabled);
    if (!this.shellLightingOverrides || typeof this.shellLightingOverrides !== 'object') {
      this.shellLightingOverrides = {};
    }
    this.shellLightingOverrides[shellId] = isLit;
    const comp = this.companions.get(shellId);
    if (comp && typeof comp.setLightingEnabled === 'function') {
      comp.setLightingEnabled(isLit);
    }
    return isLit;
  }

  setDisplayTopology(topology, options = {}) {
    this.displayTopology = (topology && Array.isArray(topology.monitors) && topology.monitors.length > 0)
      ? topology
      : null;
    if (options.taskbarAutoHide !== undefined) {
      this.taskbarAutoHide = Boolean(options.taskbarAutoHide);
    }
    this.companions.forEach(comp => {
      if (comp && comp.physics && typeof comp.physics.setDisplayTopology === 'function') {
        comp.physics.setDisplayTopology(this.displayTopology, { taskbarAutoHide: this.taskbarAutoHide });
        if (comp.mascotEl && comp.mascotEl.style) {
          comp.mascotEl.style.left = `${Math.round(comp.physics.x)}px`;
          comp.mascotEl.style.top = `${Math.round(comp.physics.y)}px`;
        }
      }
    });
  }

  setFloorOffset(offset, immediate = false, taskbarAutoHide = undefined) {
    this.currentFloorOffset = Math.max(0, Number(offset) || 0);
    if (taskbarAutoHide !== undefined) {
      this.taskbarAutoHide = Boolean(taskbarAutoHide);
    }
    this.companions.forEach(comp => {
      if (typeof comp.setFloorOffset === 'function') {
        comp.setFloorOffset(this.currentFloorOffset, immediate, this.taskbarAutoHide);
      }
    });
  }

  setDesktopWindows(windows) {
    const enabled = this.overlayApp?.windowSensingEnabled !== false && !this.overlayApp?.permissionGate?.privacyShieldPaused;
    const own = this.overlayApp?.physicalDirector?.panels?.win;
    this.latestDesktopWindows = enabled && Array.isArray(windows) ?
      (own && !windows.some(w=>w.hwnd===own.hwnd) ? [own,...windows] : windows) : [];
    this.companions.forEach(comp => {
      if (typeof comp.setDesktopWindows === 'function') {
        comp.setDesktopWindows(this.latestDesktopWindows);
        if (comp.physics?.isDragging) comp._updatePerchGuide?.();
      }
    });
  }

  setZenMode(enabled) {
    this.isZenMode = Boolean(enabled);
    globalThis.document?.body?.classList?.toggle?.('zen-growth', this.isZenMode);
    if (this.overlayApp) {
      this.overlayApp.currentPaceFactor = this.isZenMode ? 0.20 : 1.0;
      if (this.overlayApp.actionDock) {
        this.overlayApp.actionDock.isZenMode = this.isZenMode;
        this.overlayApp.actionDock.render();
      }
    }
    this.companions.forEach(comp => {
      if (comp.physics && typeof comp.physics.setZenMode === 'function') {
        comp.physics.setZenMode(this.isZenMode);
      }
    });
    if (
      this.isZenMode &&
      this.overlayApp &&
      this.overlayApp.speechBubble &&
      !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) &&
      !this.overlayApp.isTalkBarVisible
    ) {
      this.overlayApp.speechBubble.show('Zen Sanctuary Mode active: Ultra-slow chill pace and peaceful contemplation.', false);
    }
  }

  get speechBubble() {
    return this.overlayApp ? this.overlayApp.speechBubble : null;
  }

  get actionDock() {
    return this.overlayApp ? this.overlayApp.actionDock : null;
  }

  get talkBar() {
    return this.overlayApp ? this.overlayApp.talkBar : null;
  }

  updateAttachedUI(mascotX, mascotY, isDragging = false) {
    if (this.overlayApp && typeof this.overlayApp.updateAttachedUI === 'function') {
      this.overlayApp.updateAttachedUI(mascotX, mascotY, isDragging);
    }
  }

  toggleActionDock(shellId, options = {}) {
    if (this.overlayApp && typeof this.overlayApp.toggleActionDock === 'function') {
      return this.overlayApp.toggleActionDock(shellId, options);
    }
    return false;
  }

  updateAllBadges() {
    this.companions.forEach(comp => {
      if (typeof comp.updateBadgeVisibility === 'function') {
        comp.updateBadgeVisibility();
      }
    });
  }

  hideAllBadges() {
    this.companions.forEach(comp => {
      if (comp.headBadge) {
        comp.headBadge.classList.remove('visible');
      }
    });
  }

  hideAllHoverCards() {
    this.companions.forEach(comp => {
      if (typeof comp.hideHoverCard === 'function') {
        comp.hideHoverCard();
      }
    });
  }

  init() {
    if (this.overlayApp && this.overlayApp.heartbeatClock) {
      this.overlayApp.heartbeatClock.start();
    } else {
      this.startProximityLoop();
    }
  }

  _resolveCanonicalShellId(shellId) {
    if (!shellId) return shellId;
    if (overlayRoster.isArchived(shellId)) {
      return overlayRoster.activeId(shellId, id => CompanionsData.some(s => s.id === id && s.packSource === 'installed'))
        || archivedBuiltins.find(s => s.id === shellId)?.id || null;
    }
    const normalizedId = String(shellId).toLowerCase().trim();
    if (CompanionsData.some(shell => shell.id === normalizedId)) return normalizedId;
    if (['yor', 'yor plugsuit', 'starlight witch'].includes(normalizedId)) {
      const find = typeof findCompanion === 'function' ? findCompanion : require('./data.js').findCompanion;
      return find(normalizedId)?.id || null;
    }
    const aliasMap = {
      aria_shimeji: 'toko_shimeji', // Historical ID for Toko Classic's aria pack.
      menhera: 'menhera_chan',
      retro_knight: 'knight_shimeji',
      knight: 'knight_shimeji',
      antigravity_ta_24fps: 'antigravity_ta_24fps_shimeji',
      draco_24fps: 'draco_24fps_shimeji',
      luffy_24fps: 'luffy_24fps_shimeji',
      luffy_gear5_24fps: 'luffy_gear5_24fps_shimeji',
      gear5_luffy_24fps: 'luffy_gear5_24fps_shimeji',
      luffy_gear5: 'luffy_gear5_24fps_shimeji',
      rei_ayanami_24fps: 'rei_ayanami_24fps_shimeji',
      rei_ayanami: 'rei_ayanami_24fps_shimeji',
      rei: 'rei_ayanami_24fps_shimeji',
      antigravity_witch_24fps: 'antigravity_witch_24fps_shimeji',
      antigravity_witch: 'antigravity_witch_24fps_shimeji',
      android_witch: 'antigravity_witch_24fps_shimeji',
      ag_witch: 'antigravity_witch_24fps_shimeji',
      yor_forger_24fps: 'yor_forger_24fps_shimeji',
      yor_forger: 'yor_forger_24fps_shimeji',
      yor: 'yor_forger_24fps_shimeji',
      thorn_princess: 'yor_forger_24fps_shimeji',
      yoruichi_24fps: 'yoruichi_24fps_shimeji',
      yoruichi: 'yoruichi_24fps_shimeji',
      yoruichi_shihoin: 'yoruichi_24fps_shimeji',
      shihoin: 'yoruichi_24fps_shimeji',
      zero_two_plugsuit_12fps: 'zero_two_plugsuit_12fps_shimeji',
      zero_two_plugsuit: 'zero_two_plugsuit_12fps_shimeji',
      zero_two_combat_suit: 'zero_two_plugsuit_12fps_shimeji',
      zero_two_suit: 'zero_two_plugsuit_12fps_shimeji',
      code_002: 'zero_two_plugsuit_12fps_shimeji',
      '002_plugsuit': 'zero_two_plugsuit_12fps_shimeji',
      raven_24fps: 'raven_24fps_shimeji',
      raven: 'raven_24fps_shimeji',
      dc_raven: 'raven_24fps_shimeji',
      rachel_roth: 'raven_24fps_shimeji',
      lucy_24fps: 'lucy_24fps_shimeji',
      lucy: 'lucy_24fps_shimeji',
      lucyna: 'lucy_24fps_shimeji',
      edgerunner_lucy: 'lucy_24fps_shimeji',
      cyberpunk_lucy: 'lucy_24fps_shimeji',
      lucy_lounge_12fps: 'lucy_lounge_12fps_shimeji',
      lucy_12fps: 'lucy_lounge_12fps_shimeji',
      lucy_12fps_shimeji: 'lucy_lounge_12fps_shimeji',
      lucy_lounge: 'lucy_lounge_12fps_shimeji',
      kallen_24fps: 'kallen_24fps_shimeji',
      kallen_kozuki: 'kallen_24fps_shimeji',
      kallen_stadtfeld: 'kallen_24fps_shimeji',
      kallen: 'kallen_24fps_shimeji',
      guren: 'kallen_24fps_shimeji',
      cc_24fps: 'cc_24fps_shimeji',
      c_c: 'cc_24fps_shimeji',
      cc: 'cc_24fps_shimeji',
      'c.c.': 'cc_24fps_shimeji',
      zero_lelouch_24fps: 'zero_lelouch_24fps_shimeji',
      zero_lelouch: 'zero_lelouch_24fps_shimeji',
      lelouch: 'zero_lelouch_24fps_shimeji',
      zero: 'zero_lelouch_24fps_shimeji'
    };
    const lookupId = aliasMap[normalizedId] || normalizedId;
    const matchedShell = CompanionsData.find(s =>
      s.id === shellId ||
      s.id.toLowerCase() === lookupId ||
      s.id.toLowerCase() === normalizedId ||
      s.id.toLowerCase() === `${lookupId}_shimeji` ||
      (s.shortName && s.shortName.toLowerCase() === normalizedId) ||
      (s.assetDir && s.assetDir.toLowerCase() === normalizedId)
    );
    return matchedShell ? matchedShell.id : shellId;
  }

  _resolveDeployedKey(shellId) {
    if (!shellId) return null;
    if (this.companions.has(shellId)) return shellId;
    const canonicalId = this._resolveCanonicalShellId(shellId);
    if (!canonicalId) return null;
    if (this.companions.has(canonicalId)) return canonicalId;
    const lookupLower = String(canonicalId).toLowerCase();
    for (const [k, c] of this.companions.entries()) {
      if (!c || !c.shell) continue;
      if (
        k.toLowerCase() === lookupLower ||
        c.shell.id.toLowerCase() === lookupLower ||
        c.shell.id.toLowerCase() === `${lookupLower}_shimeji`
      ) {
        return k;
      }
    }
    return null;
  }

  async refreshShellCatalog() {
    if (typeof globalThis.window?.ghostShellApi?.listShellModules !== 'function') return;
    try {
      applyShellCatalogFunc(await window.ghostShellApi.listShellModules());
    } catch (error) {
      console.warn('[GhostShell Overlay] Could not refresh shell catalog', error);
    }
  }

  _deploymentShell(shellId) {
    const canonicalLookupId = this._resolveCanonicalShellId(shellId);
    if (!canonicalLookupId) return null;
    return CompanionsData.find(s => s.id === canonicalLookupId)
      || archivedBuiltins.find(s => s.id === canonicalLookupId);
  }

  // Packs can be installed while the overlay stays open. Share one registry read
  // across a swarm and retry only requests that are still active when it returns.
  _queueMissingShell(shellId, initialCoords) {
    if (typeof globalThis.window?.ghostShellApi?.listShellModules !== 'function') return;
    if (this.pendingDeployments.has(shellId) && !initialCoords) return;
    this.pendingDeployments.set(shellId, initialCoords);
    if (this.catalogRefresh) return;
    this.catalogRefresh = this.refreshShellCatalog().then(() => {
      this.catalogRefresh = null;
      for (const [id, coords] of this.pendingDeployments) {
        this.pendingDeployments.delete(id);
        if (this._deploymentShell(id)) {
          this.deployCompanion(id, coords);
        } else {
          console.warn('[GhostShell Overlay] Cannot deploy missing shell', id);
          window.ghostShellApi.recallShell?.(id)?.catch(error => {
            console.warn('[GhostShell Overlay] Could not clear deployment', id, error);
          });
        }
      }
    });
  }

  deployCompanion(shellId, initialCoords = null) {
    if (!shellId) return null;
    const existingKey = this._resolveDeployedKey(shellId);
    if (existingKey) {
      this.focusCompanion(existingKey);
      return this.companions.get(existingKey);
    }

    const shell = this._deploymentShell(shellId);
    if (!shell) {
      this._queueMissingShell(shellId, initialCoords);
      return null;
    }
    this.pendingDeployments.delete(shellId);
    const canonicalId = shell.id;
    const count = this.companions.size;

    // Stagger spawn coordinates across primary monitor floor so companions don't collide or spawn across monitor seams
    let primaryWorkArea = null;
    if (this.displayTopology && Array.isArray(this.displayTopology.monitors) && this.displayTopology.monitors.length > 0) {
      const prim = this.displayTopology.monitors.find(m => m.isPrimary) || this.displayTopology.monitors[0];
      primaryWorkArea = (prim && (prim.localWorkArea || prim.localBounds)) || null;
    }
    const baseLeft = primaryWorkArea ? primaryWorkArea.x : 0;
    const baseSpan = primaryWorkArea
      ? Math.max(300, primaryWorkArea.width - 300)
      : Math.max(300, (typeof window !== 'undefined' ? window.innerWidth - 300 : 1600));
    const baseTop = primaryWorkArea ? primaryWorkArea.y : 0;

    let spawnX = baseLeft + 200 + ((count * 220) % baseSpan);
    let spawnY = baseTop - 80;
    let isDeploymentDrop = true;

    if (initialCoords) {
      if (initialCoords.x !== undefined) spawnX = initialCoords.x;
      if (initialCoords.y !== undefined) {
        spawnY = initialCoords.y;
        isDeploymentDrop = Boolean(initialCoords.dropFromTop);
      } else {
        spawnY = baseTop - 80;
        isDeploymentDrop = true;
      }
    }

    const isLuffy = (
      shell.assetDir === 'luffy' || shell.id === 'luffy' || shell.id === 'luffy_shimeji' ||
      shell.assetDir === 'luffy_24fps' || shell.id === 'luffy_24fps' || shell.id === 'luffy_24fps_shimeji' ||
      shell.assetDir === 'luffy_gear5_24fps' || shell.id === 'luffy_gear5_24fps' || shell.id === 'luffy_gear5_24fps_shimeji' ||
      shell.assetDir === 'rei_ayanami_24fps' || shell.id === 'rei_ayanami_24fps' || shell.id === 'rei_ayanami_24fps_shimeji' ||
      shell.assetDir === 'antigravity_witch_24fps' || shell.id === 'antigravity_witch_24fps' || shell.id === 'antigravity_witch_24fps_shimeji' ||
      shell.assetDir === 'yor_forger_24fps' || shell.id === 'yor_forger_24fps' || shell.id === 'yor_forger_24fps_shimeji' ||
      shell.assetDir === 'yoruichi_24fps' || shell.id === 'yoruichi_24fps' || shell.id === 'yoruichi_24fps_shimeji' ||
      shell.assetDir === 'zero_two_plugsuit_12fps' || shell.id === 'zero_two_plugsuit_12fps' || shell.id === 'zero_two_plugsuit_12fps_shimeji' ||
      shell.assetDir === 'raven_24fps' || shell.id === 'raven_24fps' || shell.id === 'raven_24fps_shimeji' ||
      shell.assetDir === 'lucy_24fps' || shell.id === 'lucy_24fps' || shell.id === 'lucy_24fps_shimeji' ||
      shell.assetDir === 'lucy_lounge_12fps' || shell.id === 'lucy_lounge_12fps' || shell.id === 'lucy_lounge_12fps_shimeji' ||
      shell.assetDir === 'kallen_24fps' || shell.id === 'kallen_24fps' || shell.id === 'kallen_24fps_shimeji' ||
      shell.assetDir === 'cc_24fps' || shell.id === 'cc_24fps' || shell.id === 'cc_24fps_shimeji' ||
      shell.assetDir === 'zero_lelouch_24fps' || shell.id === 'zero_lelouch_24fps' || shell.id === 'zero_lelouch_24fps_shimeji' ||
      shell.assetDir === 'ignis' || shell.id === 'ignis' || shell.id === 'ignis_shimeji' ||
      shell.assetDir === 'draco' || shell.id === 'draco' || shell.id === 'draco_shimeji' ||
      shell.assetDir === 'draco_24fps' || shell.id === 'draco_24fps' || shell.id === 'draco_24fps_shimeji' ||
      shell.assetDir === 'harry' || shell.id === 'harry' || shell.id === 'harry_shimeji' ||
      shell.assetDir === 'kaori' || shell.id === 'kaori' || shell.id === 'kaori_shimeji' ||
      shell.assetDir === 'korra' || shell.id === 'korra' || shell.id === 'korra_shimeji' ||
      shell.assetDir === 'knight' || shell.id === 'knight' || shell.id === 'knight_shimeji' || shell.id === 'retro_knight' ||
      shell.assetDir === 'antigravity_ta_24fps' || shell.id === 'antigravity_ta_24fps' || shell.id === 'antigravity_ta_24fps_shimeji'
    );
    const initialDropState = isDeploymentDrop
      ? (isLuffy ? PhysicsState.BALLOON : PhysicsState.FALL)
      : (initialCoords && initialCoords.state ? initialCoords.state : PhysicsState.IDLE);

    const companion = new CompanionInstance(shell, this, {
      x: spawnX,
      y: spawnY,
      fps: (this.overlayApp && this.overlayApp.currentFps) ? this.overlayApp.currentFps : 24,
      scale: this.overlayApp?.shellSizes?.get(shell.id) ?? this.overlayApp?.currentScale ?? 0.50,
      paceFactor: (this.overlayApp && this.overlayApp.currentPaceFactor !== undefined) ? this.overlayApp.currentPaceFactor : 1.0,
      floorOffset: this.currentFloorOffset,
      isDeploymentDrop: isDeploymentDrop,
      initialState: initialDropState,
      chatDisplayMode: (this.overlayApp && this.overlayApp.chatDisplayMode) ? this.overlayApp.chatDisplayMode : 'show chat notification bubble',
      lightingEnabled: (initialCoords && initialCoords.lightingEnabled !== undefined)
        ? Boolean(initialCoords.lightingEnabled)
        : this.isShellLightingEnabled(canonicalId)
    });

    this.companions.set(canonicalId, companion);
    // The tracker can publish before the first companion finishes loading.
    if (this.latestDesktopWindows?.length) companion.setDesktopWindows(this.latestDesktopWindows);
    if (this.overlayApp && this.overlayApp.heartbeatClock && !this.overlayApp.heartbeatClock.isRunning) {
      this.overlayApp.heartbeatClock.start();
    }
    companion.start();

    if (this.overlayApp && this.overlayApp.worldBlackboard && typeof this.overlayApp.worldBlackboard.emitEvent === 'function') {
      this.overlayApp.worldBlackboard.emitEvent('SHELL_DEPLOYED', {
        shellId: canonicalId,
        swarmSize: this.companions.size
      });
    }
    if (companion.consciousness && typeof companion.consciousness.feed === 'function') {
      companion.consciousness.feed({
        type: 'SHELL_DEPLOYED',
        origin: 'WORLD',
        summary: `Deployed onto desktop (${this.companions.size} active)`,
        salience: 0.8,
        valenceDelta: 0.2,
        arousalDelta: 0.15,
        drivesDelta: { curiosity: 0.18, playfulness: 0.14 }
      });
    }

    this.focusCompanion(canonicalId);

    if (this.overlayApp.speechBubble && !initialCoords?.skipGreeting) {
      const isFirstShellFirstDeploy = count === 0 && !this._hasDeliveredFirstDeployIntro;
      if (isFirstShellFirstDeploy) {
        this._hasDeliveredFirstDeployIntro = true;
      }
      const showGreeting = () => {
        if (this.activeCompanionId === canonicalId) {
          const c = this.companions.get(canonicalId);
          if (!c || (c.physics && (c.physics.isSnoozed || c.physics.state === 'sleep'))) return;
          const cleanGreeting = isFirstShellFirstDeploy
            ? this._buildFirstDeployIntroMessage(shell)
            : _stripEmojis(shell.quote || '');
          if (!cleanGreeting) return;
          const trayOpen = Boolean(
            (this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) ||
            this.overlayApp.isTalkBarVisible ||
            (this.overlayApp.talkBar && this.overlayApp.talkBar.isVisible)
          );
          if (this.overlayApp && typeof this.overlayApp.dispatchDialogue === 'function') {
            this.overlayApp.dispatchDialogue(cleanGreeting, true, {
              author: _stripEmojis(shell.shortName || shell.name),
              autonomous: true,
              forceOpenBubble: Boolean(isFirstShellFirstDeploy && !trayOpen),
              isFirstDeployIntro: Boolean(isFirstShellFirstDeploy)
            }, canonicalId);
          } else if (!trayOpen) {
            this.overlayApp.speechBubble.show(cleanGreeting, true, { author: _stripEmojis(shell.shortName || shell.name) });
          }
        }
      };

      if (isDeploymentDrop) {
        // Wait until companion completes sky descent and sticks the landing on the floor
        let greeted = false;
        const onLand = (newState) => {
          if (!greeted && (newState === PhysicsState.LAND || newState === PhysicsState.IDLE)) {
            greeted = true;
            this._trackGreetingTimer(showGreeting, 300);
          }
        };
        companion.physics.on('stateChange', onLand);
        this._trackGreetingTimer(() => {
          if (!greeted) {
            greeted = true;
            showGreeting();
          }
        }, 8000);
      } else {
        this._trackGreetingTimer(showGreeting, 500);
      }
    }

    return companion;
  }

  recallCompanion(shellId) {
    this.pendingDeployments.delete(shellId);
    const targetKey = this._resolveDeployedKey(shellId);
    if (!targetKey) return;
    const comp = this.companions.get(targetKey);
    if (!comp) return;

    if (comp._scene) this.stories.finish(false);
    if (comp._typing) this.typing.stop(comp);
    if (comp._pairSession) OverlayPairs.finish(comp._pairSession);
    comp.destroy();
    this.companions.delete(targetKey);
    if (this.overlayApp && this.overlayApp.worldBlackboard && typeof this.overlayApp.worldBlackboard.emitEvent === 'function') {
      this.overlayApp.worldBlackboard.emitEvent('SHELL_RECALLED', {
        shellId: targetKey,
        swarmSize: this.companions.size
      });
    }

    const hasCodeGeassPairLeft = this.getActiveCodeGeassCompanions().length >= 2;
    const hasOrbiPairLeft = typeof this.hasOrbiPair === 'function' ? this.hasOrbiPair() : false;
    if (!this.hasDracoAndHarry() && !hasCodeGeassPairLeft && !hasOrbiPairLeft) {
      this.dracoHarryRelationshipMood = null;
      this.codeGeassRelationshipMood = null;
      this.orbiRelationshipMood = null;
    }
    this.companions.forEach(rem => {
      if (!rem) return;
      if (!this.hasDracoAndHarry() && !hasCodeGeassPairLeft && !hasOrbiPairLeft && rem.coupleRelationshipMood) {
        rem.coupleRelationshipMood = null;
        if (typeof rem._updateHoverCardContent === 'function') rem._updateHoverCardContent();
      }
      if (rem._hiddenForCoupleVignette) {
        rem._hiddenForCoupleVignette = false;
        rem._postVignetteOffsetX = null;
        if (rem.mascotEl) {
          rem.mascotEl.style.opacity = '';
          rem.mascotEl.style.pointerEvents = '';
        }
      }
      if (rem.physics && comp.physics && rem.physics.stackCarrier === comp.physics && typeof rem.physics.detachFromStack === 'function') {
        rem.physics.detachFromStack(false);
      }
    });

    // If recalled was active, focus another remaining companion
    if (this.activeCompanionId === targetKey || this.activeCompanionId === shellId) {
      const remaining = Array.from(this.companions.keys());
      if (remaining.length > 0) {
        this.focusCompanion(remaining[0]);
      } else {
        this.overlayApp?.resetCompanionSession?.();
        this.activeCompanionId = null;
        if (this.overlayApp && typeof this.overlayApp.hideActionDock === 'function') {
          this.overlayApp.hideActionDock();
        } else if (this.overlayApp && this.overlayApp.speechBubble) {
          this.overlayApp.speechBubble.hide();
        }
      }
    }
  }

  syncDeployedShells(shellIds) {
    const normalizedTargets = (shellIds || []).map(id => this._resolveCanonicalShellId(id));
    const targetSet = new Set(normalizedTargets);
    for (const id of this.pendingDeployments.keys()) {
      if (!targetSet.has(id)) this.pendingDeployments.delete(id);
    }
    // Remove ones not in targetSet
    for (const id of Array.from(this.companions.keys())) {
      if (!targetSet.has(id)) {
        this.recallCompanion(id);
      }
    }
    // Add missing ones
    for (const id of targetSet) {
      if (!this._resolveDeployedKey(id)) {
        this.deployCompanion(id);
      }
    }
  }

  focusCompanion(shellId, notifyDashboard = true) {
    const targetKey = this._resolveDeployedKey(shellId);
    if (!targetKey) return;
    if (this.activeCompanionId && this.activeCompanionId !== targetKey) {
      this.overlayApp?.resetCompanionSession?.();
    }
    this.activeCompanionId = targetKey;

    this.companions.forEach((comp, id) => {
      comp.setFocus(id === targetKey);
      if (typeof comp.syncAttentiveHold === 'function') {
        comp.syncAttentiveHold();
      }
    });

    const activeComp = this.companions.get(targetKey);
    if (activeComp && this.overlayApp?.shellSizes) this.overlayApp.currentScale = activeComp.scale;
    if (activeComp && this.overlayApp.talkBar) {
      this.overlayApp.talkBar.setCharacterName(activeComp.shell.shortName || activeComp.shell.name);
    }
    if (activeComp && this.overlayApp.actionDock) {
      this.overlayApp.actionDock.isPinned = activeComp.physics.isPinned;
      this.overlayApp.actionDock.isSnoozed = activeComp.physics.isSnoozed;
      this.overlayApp.actionDock.isZenMode = Boolean(this.isZenMode);
      this.overlayApp.actionDock.isLightingEnabled = Boolean(
        this.overlayApp && typeof this.overlayApp.isShellLightingEnabled === 'function'
          ? this.overlayApp.isShellLightingEnabled(targetKey)
          : this.lightingEnabled
      );
      this.overlayApp.actionDock.mood = activeComp.getMood ? activeComp.getMood() : null;
      this.overlayApp.actionDock.consciousnessMood = activeComp.getConsciousnessMood ? activeComp.getConsciousnessMood() : null;
      this.overlayApp.actionDock.worldPhase = (this.overlayApp.worldAiDirector && this.overlayApp.worldAiDirector.currentPhase)
        ? this.overlayApp.worldAiDirector.currentPhase
        : null;
      this.overlayApp.actionDock.archetype = (activeComp.physics && activeComp.physics.archetype) ? activeComp.physics.archetype.name : (activeComp.shell.category || 'Embodied AI');
      this.overlayApp.actionDock.kinematicState = activeComp.physics ? activeComp.physics.state : 'IDLE';
      if (typeof this.overlayApp.actionDock.setUnreadCount === 'function') {
        this.overlayApp.actionDock.setUnreadCount(activeComp.unreadCount || 0);
      }
      if (typeof this.overlayApp.actionDock.setScale === 'function' && this.overlayApp.currentScale !== undefined) {
        this.overlayApp.actionDock.setScale(this.overlayApp.currentScale);
      }
      if (typeof this.overlayApp.actionDock.setActiveShell === 'function') {
        this.overlayApp.actionDock.setActiveShell(activeComp.shell);
      } else {
        this.overlayApp.actionDock.render();
      }
    }

    // Immediately snap/glide attached UI to newly focused companion
    if (activeComp && activeComp.physics) {
      this.updateAttachedUI(activeComp.physics.x, activeComp.physics.y, Boolean(activeComp.physics.isDragging));
    }

    if (notifyDashboard && this.overlayApp && typeof this.overlayApp.notifyDashboard === 'function') {
      this.overlayApp.notifyDashboard({ type: 'switch-shell', shellId });
    }
  }

  getActiveCompanion() {
    if (this.activeCompanionId && this.companions.has(this.activeCompanionId)) {
      return this.companions.get(this.activeCompanionId);
    }
    const first = this.companions.values().next();
    return first.done ? null : first.value;
  }

  getDeployedIds() {
    return Array.from(this.companions.keys());
  }

  getAllCompanions() {
    return Array.from(this.companions.values());
  }

  getHarryCompanion() {
    if (this.companions.has('harry_shimeji')) {
      return this.companions.get('harry_shimeji');
    }
    if (this.companions.has('harry')) {
      return this.companions.get('harry');
    }
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (normId.includes('harry') || shellId.includes('harry') || assetDir === 'harry') {
        return comp;
      }
    }
    return null;
  }

  getDracoCompanion() {
    if (this.companions.has('draco_24fps_shimeji')) {
      return this.companions.get('draco_24fps_shimeji');
    }
    if (this.companions.has('draco_24fps')) {
      return this.companions.get('draco_24fps');
    }
    if (this.companions.has('draco_shimeji')) {
      return this.companions.get('draco_shimeji');
    }
    if (this.companions.has('draco')) {
      return this.companions.get('draco');
    }
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (normId.includes('draco') || shellId.includes('draco') || assetDir === 'draco' || assetDir === 'draco_24fps') {
        return comp;
      }
    }
    return null;
  }

  hasDracoAndHarry() {
    if (this.companions.has('harry_shimeji') && (this.companions.has('draco_shimeji') || this.companions.has('draco_24fps_shimeji'))) {
      return true;
    }
    return Boolean(this.getHarryCompanion() && this.getDracoCompanion());
  }

  getKallenCompanion() {
    if (this.companions.has('kallen_24fps_shimeji')) return this.companions.get('kallen_24fps_shimeji');
    if (this.companions.has('kallen_24fps')) return this.companions.get('kallen_24fps');
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (assetDir === 'kallen_24fps' || normId.includes('kallen') || shellId.includes('kallen')) {
        return comp;
      }
    }
    return null;
  }

  getCcCompanion() {
    if (this.companions.has('cc_24fps_shimeji')) return this.companions.get('cc_24fps_shimeji');
    if (this.companions.has('cc_24fps')) return this.companions.get('cc_24fps');
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (
        assetDir === 'cc_24fps' ||
        normId === 'cc_24fps_shimeji' ||
        normId === 'cc_24fps' ||
        normId === 'cc' ||
        normId === 'c.c.' ||
        shellId === 'cc_24fps_shimeji'
      ) {
        return comp;
      }
    }
    return null;
  }

  getZeroLelouchCompanion() {
    if (this.companions.has('zero_lelouch_24fps_shimeji')) return this.companions.get('zero_lelouch_24fps_shimeji');
    if (this.companions.has('zero_lelouch_24fps')) return this.companions.get('zero_lelouch_24fps');
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (
        assetDir === 'zero_lelouch_24fps' ||
        normId.includes('zero_lelouch') ||
        shellId.includes('zero_lelouch') ||
        normId === 'lelouch' ||
        normId === 'zero'
      ) {
        return comp;
      }
    }
    return null;
  }

  getActiveCodeGeassCompanions() {
    return [this.getKallenCompanion(), this.getCcCompanion(), this.getZeroLelouchCompanion()].filter(Boolean);
  }

  hasAllThreeCodeGeass() {
    return Boolean(this.getKallenCompanion() && this.getCcCompanion() && this.getZeroLelouchCompanion());
  }

  getOrbiPinkCompanion() {
    if (this.companions.has('orbi_pink_shimeji')) return this.companions.get('orbi_pink_shimeji');
    if (this.companions.has('orbi_pink')) return this.companions.get('orbi_pink');
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (assetDir === 'orbi_pink' || normId.includes('orbi_pink') || shellId.includes('orbi_pink')) {
        return comp;
      }
    }
    return null;
  }

  getOrbiNavyCompanion() {
    if (this.companions.has('orbi_navy_shimeji')) return this.companions.get('orbi_navy_shimeji');
    if (this.companions.has('orbi_navy')) return this.companions.get('orbi_navy');
    for (const [id, comp] of this.companions.entries()) {
      if (!comp) continue;
      const normId = (id || '').toLowerCase();
      const shellId = (comp.shell && comp.shell.id ? comp.shell.id : '').toLowerCase();
      const assetDir = (comp.shell && comp.shell.assetDir ? comp.shell.assetDir : '').toLowerCase();
      if (assetDir === 'orbi_navy' || normId.includes('orbi_navy') || shellId.includes('orbi_navy')) {
        return comp;
      }
    }
    return null;
  }

  getActiveOrbiCompanions() {
    const out = [];
    for (const comp of this.companions.values()) {
      if (!comp || !comp.shell) continue;
      if (PhysicsEngine && typeof PhysicsEngine.isOrbiShell === 'function') {
        if (PhysicsEngine.isOrbiShell(comp.shell)) out.push(comp);
      } else {
        const dir = (comp.shell.assetDir || '').toLowerCase();
        const id = (comp.shell.id || comp.id || '').toLowerCase();
        if (dir === 'orbi_pink' || dir === 'orbi_navy' || id.includes('orbi_')) out.push(comp);
      }
    }
    return out;
  }

  hasOrbiPair() {
    return this.getActiveOrbiCompanions().length >= 2;
  }

  getDuelBanter(actionName, isCasterHarry) {
    const act = (actionName || '').toLowerCase().trim();
    switch (act) {
      case 'expelliarmus':
        return 'Harry: "Expelliarmus! Disarming spell!" · Draco: "Serpensortia! Summoning a sleek silver serpent!"';
      case 'serpensortia':
        return 'Draco: "Serpensortia! Strike swift, my emerald serpent!" · Harry: "Expelliarmus! Not on my watch, Malfoy!"';
      case 'firebolt_flight':
        return 'Harry: "Banking hard on the Firebolt! Try to keep up, Draco!" · Draco: "My Nimbus 2001 has twice your finesse, Potter!"';
      case 'broom_flight':
        return 'Draco: "Nobody outflies Slytherin\'s star Seeker! Catch me if you can!" · Harry: "Challenge accepted, Malfoy! Firebolt full throttle!"';
      case 'hedwig_post':
        return 'Harry: "Hedwig, deliver this secret Gryffindor note to Draco!" · Draco: "An enchanted silver crane gliding right back to you, Harry."';
      case 'origami_crane':
        return 'Draco: "Sending a charmed silver origami crane over to Potter..." · Harry: "Hedwig intercepted it with a smile and a reply!"';
      case 'treacle_tart':
        return 'Harry: "Fresh warm treacle tart from the Great Hall banquet!" · Draco: "Crisp green apple slice for you... perfect balance, Potter."';
      case 'green_apple':
        return 'Draco: "Crisp Slytherin green apple. Want half, Harry?" · Harry: "Only if you take a bite of my treacle tart first!"';
      case 'golden_snitch':
        return 'Harry: "Caught the Golden Snitch fluttering right towards you, Draco!" · Draco: "Polishing my glowing rosette badge... \'Potter\'s Favorite Slytherin\'!"';
      case 'malfoy_badge':
        return 'Draco: "Flashing my enchanted Slytherin rosette badge!" · Harry: "The Golden Snitch just landed right on your shoulder, Draco!"';
      case 'expecto_patronum':
        return 'Harry: "Expecto Patronum! Silver stag leaping forth to protect you!" · Draco: "Simmering Amortentia... smelling like treacle tart and Harry!"';
      case 'potions_brew':
        return 'Draco: "Simmering a flawless cauldron of Amortentia potion... spearmint and parchment!" · Harry: "Expecto Patronum! Shining silver light illuminating the room!"';
      case 'marauders_map':
        return 'Harry: "I solemnly swear I am up to no good—there you are on the map, Malfoy!" · Draco: "Stop tracking me, Potter! I\'m not pouting—it\'s a dignified sneer!"';
      case 'pout_sneer':
        return 'Draco: "My father will hear about this! Hmph—don\'t look at me like that, Potter!" · Harry: "Mischief Managed! You\'re cute when you pout, Malfoy."';
      case 'protego_shield':
        return 'Draco: "Protego! Shimmering 24fps emerald-ice barrier—try breaking through THAT, Potter!" · Harry: "Expelliarmus! Whoa, our spell sparks turned into hearts!"';
      case 'lumos_maxima':
        return 'Draco: "Lumos Maxima! Lighting up the dark corridor for us, Scarhead!" · Harry: "Lumos on the Marauder\'s Map—every secret passage is clear with you beside me!"';
      case 'wingardium_leviosa':
        return 'Draco: "Wingardium Leviosa! Watch this swan feather soar, Potter!" · Harry: "My Golden Snitch is dancing loops right around your feather, Draco!"';
      case 'rictusempra_charm':
        return 'Draco: "Rictusempra! Second-year Dueling Club rematch, Potter!" · Harry: "Expelliarmus! Hey—no fair making me laugh mid-duel, Malfoy!"';
      case 'glacius_freeze':
        return 'Draco: "Glacius! Crystalline winter snowflakes swirling across the floor!" · Harry: "Expecto Patronum! Warm silver stag light to keep you cozy in the frost!"';
      case 'incendio_dragonfire':
        return 'Draco: "Incendio! Behold swirling Slytherin dragonfire!" · Harry: "Banking my Firebolt right through the warm golden rings—brilliant cast, Draco!"';
      case 'slytherin_tea_sip':
        return 'Draco: "Steaming Earl Grey in silver porcelain... care to join me, Harry?" · Harry: "Bringing warm Butterbeer and treacle tart for our afternoon tea date!"';
      case 'spellbook_study':
        return 'Draco: "Inscribing glowing Charms runes into my floating spellbook!" · Harry: "Checking the Marauder\'s Map so Filch doesn\'t interrupt our library study session!"';
      case 'white_ferret_bounce':
        return 'Draco: "Snuggling this fluffy snowy ferret—don\'t tease me, Potter!" · Harry: "Hedwig wants to say hello to your little ferret too—so cute!"';
      case 'silver_mirror_primp':
        return 'Draco: "Smoothing my platinum hair in my silver hand-mirror~" · Harry: "Even the Golden Snitch stopped mid-air to admire you, Draco!"';
      default:
        return null;
    }
  }

  _resolveGear5Target(shellOrId, options = {}) {
    if (typeof resolveGear5TransformTargetFunc === 'function') {
      const resolved = resolveGear5TransformTargetFunc(shellOrId, options);
      if (resolved) return resolved;
    }
    const toggleBack = options.toggleBack !== false;
    const rawId = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId && (shellOrId.id || shellOrId.assetDir)) || '';
    const norm = String(rawId).toLowerCase().trim();
    if (norm === 'luffy_24fps_shimeji' || norm === 'luffy_24fps') {
      return CompanionsData.find(s => s.id === 'luffy_gear5_24fps_shimeji') || null;
    }
    if (norm === 'luffy_gear5_24fps_shimeji' || norm === 'luffy_gear5_24fps' || norm === 'gear5_luffy_24fps' || norm === 'luffy_gear5') {
      const targetId = toggleBack ? 'luffy_24fps_shimeji' : 'luffy_gear5_24fps_shimeji';
      return CompanionsData.find(s => s.id === targetId) || null;
    }
    return null;
  }

  transformLuffyGear5(compOrId = null, options = {}) {
    let comp = null;
    if (compOrId && typeof compOrId === 'object' && compOrId.shell) {
      comp = compOrId;
    } else if (typeof compOrId === 'string' && compOrId.trim()) {
      const q = compOrId.toLowerCase().trim();
      comp = this.companions.get(compOrId) || null;
      if (!comp) {
        for (const candidate of this.companions.values()) {
          if (!candidate || !candidate.shell) continue;
          if (
            candidate.id.toLowerCase() === q ||
            candidate.shell.id.toLowerCase() === q ||
            (candidate.shell.assetDir && candidate.shell.assetDir.toLowerCase() === q)
          ) {
            comp = candidate;
            break;
          }
        }
      }
    } else {
      comp = this.getActiveCompanion();
    }
    if (!comp || !comp.shell || typeof comp.morphToShell !== 'function') return null;

    const nextShell = this._resolveGear5Target(comp.shell, options);
    if (!nextShell || nextShell.id === comp.shell.id) return comp;

    let oldKey = null;
    for (const [k, v] of this.companions.entries()) {
      if (v === comp) {
        oldKey = k;
        break;
      }
    }
    const prevShellId = comp.shell.id;
    const wasActive = (this.activeCompanionId === oldKey || this.activeCompanionId === prevShellId);

    let newKey = oldKey;
    const existingAtTarget = this.companions.get(nextShell.id);
    const hasTargetCollision = Boolean(existingAtTarget && existingAtTarget !== comp);
    let rekeyed = false;
    if (oldKey && !hasTargetCollision) {
      if (oldKey !== nextShell.id) {
        this.companions.delete(oldKey);
        this.companions.set(nextShell.id, comp);
        rekeyed = true;
        if (this.shellLightingOverrides && typeof this.shellLightingOverrides[oldKey] === 'boolean' && this.shellLightingOverrides[nextShell.id] === undefined) {
          this.shellLightingOverrides[nextShell.id] = this.shellLightingOverrides[oldKey];
        }
      }
      newKey = nextShell.id;
    }

    const morphOptions = hasTargetCollision ? { ...options, preserveInstanceId: true } : options;
    comp.morphToShell(nextShell, morphOptions);
    if (this.overlayApp?.shellSizes) {
      comp.applyScale(this.overlayApp.shellSizes.get(comp.id));
      if (wasActive) this.overlayApp.refreshScaleUI();
    }

    if (rekeyed && options.notifyDashboard !== false && this.overlayApp && typeof this.overlayApp.notifyDashboard === 'function') {
      this.overlayApp.notifyDashboard({
        type: 'shell-transformed',
        fromShellId: prevShellId,
        toShellId: nextShell.id,
        wasActive
      });
    }

    if (wasActive && newKey) {
      if (hasTargetCollision) {
        this.activeCompanionId = newKey;
        if (options.notifyDashboard !== false && this.overlayApp && typeof this.overlayApp.notifyDashboard === 'function') {
          this.overlayApp.notifyDashboard({ type: 'switch-shell', shellId: nextShell.id });
        }
      } else {
        this.focusCompanion(newKey, options.notifyDashboard !== false);
      }
    }

    if (options.silent !== true && this.overlayApp) {
      const transformQuote = nextShell.id === 'luffy_gear5_24fps_shimeji'
        ? 'AHYAHYAHYA!! Hear the Drums of Liberation?! Sun God Nika—GEAR 5 AWAKENED!'
        : 'Phew—Shishishi! Back to Straw Hat form! Bring out the meat!';
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(transformQuote, true, { author: nextShell.shortName || nextShell.name }, newKey || comp.id);
      } else if (this.overlayApp.speechBubble) {
        this.overlayApp.speechBubble.show(transformQuote, true, { author: nextShell.shortName || nextShell.name });
      }
    }
    return comp;
  }

  _clearGear5TransformTimer(comp) {
    if (comp && comp._gear5TransformTimer) {
      clearTimeout(comp._gear5TransformTimer);
      comp._gear5TransformTimer = null;
    }
  }

  _scheduleGear5AutoMorph(comp, normAction, options = {}) {
    this._clearGear5TransformTimer(comp);
    const isTransformAction = (
      normAction === 'gear_5_transform' ||
      (normAction === 'special' && comp && comp.shell && comp.shell.assetDir === 'luffy_24fps')
    );
    if (!comp || !comp.shell || !isTransformAction || options.morphOnComplete === false) return;
    const morphTarget = this._resolveGear5Target(comp.shell, options);
    if (!morphTarget || morphTarget.id === comp.shell.id) return;

    const delayMs = options.transformDelayMs !== undefined
      ? Math.max(0, Number(options.transformDelayMs) || 0)
      : 1000;
    comp._gear5TransformTimer = setTimeout(() => {
      comp._gear5TransformTimer = null;
      if (!this.companions || !Array.from(this.companions.values()).includes(comp)) return;
      if (comp.physics && (comp.physics.isDragging || comp.physics.isSnoozed)) return;
      this.transformLuffyGear5(comp, {
        toggleBack: options.toggleBack !== false,
        postAction: options.postAction || 'idle',
        notifyDashboard: options.notifyDashboard,
        silent: options.silent
      });
    }, delayMs);
    if (comp._gear5TransformTimer && typeof comp._gear5TransformTimer.unref === 'function') {
      comp._gear5TransformTimer.unref();
    }
  }

  getActionHoldDurationMs(compOrShellId, actionName) {
    let targetShell = compOrShellId;
    if (compOrShellId && typeof compOrShellId === 'object' && compOrShellId.physics && typeof compOrShellId.physics.getActionHoldDurationMs === 'function') {
      return compOrShellId.physics.getActionHoldDurationMs(actionName);
    }
    if (typeof compOrShellId === 'string') {
      const deployedKey = this._resolveDeployedKey(compOrShellId);
      const deployed = deployedKey ? this.companions.get(deployedKey) : null;
      if (deployed && deployed.physics && typeof deployed.physics.getActionHoldDurationMs === 'function') {
        return deployed.physics.getActionHoldDurationMs(actionName);
      }
      targetShell = this._resolveCanonicalShellId(compOrShellId);
    }
    if (typeof ShimejiPhysicsEngine !== 'undefined' && typeof ShimejiPhysicsEngine.getCustomActionHoldDurationMs === 'function') {
      return ShimejiPhysicsEngine.getCustomActionHoldDurationMs(actionName, targetShell);
    }
    return 4500;
  }

  handleCompanionAction(comp, actionName, options = {}) {
    if (!comp || !comp.physics) return;
    const normAction = (actionName || '').toLowerCase().trim();

    if (normAction.startsWith('story_')) return !options.autonomous && this.stories.play(comp, normAction.slice(6));
    if (comp._scene) {
      if (options.autonomous) return false;
      this.stories.finish(false);
    }
    if (normAction === 'typing' || normAction === 'type_on_keyboard') return this.typing.start(comp);
    if (comp._typing) {
      if (options.autonomous) return false;
      this.typing.stop(comp);
    }
    if (comp._pairSession) OverlayPairs.finish(comp._pairSession);
    if (OverlayLibrary?.record(comp.shell) && OverlayPairs?.pairAction(normAction)) {
      const peers = this.pairPartners(comp);
      const peer = peers.find(c => (!options.partnerId || c.id === options.partnerId) &&
        this.pairOptions(comp, c).some(item => item.id === normAction));
      return peer ? this.playPair(comp, peer, normAction) : false;
    }
    if (this._isCoTriggering || options.soloOnly || options.internalSync) {
      comp.physics.triggerAction(actionName, options);
      this._scheduleGear5AutoMorph(comp, normAction, options);
      return;
    }

    const harryComp = this.getHarryCompanion();
    const dracoComp = this.getDracoCompanion();
    const bothActive = Boolean(harryComp && dracoComp && this.dracoHarrySyncEnabled !== false);
    const isTargetHarryOrDraco = (comp === harryComp || comp === dracoComp);

    const coupleStages = [
      'couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball',
      'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'
    ];
    const coupleStageIdx = coupleStages.indexOf(normAction);

    // 1. Co-triggered Couple Stages
    if (bothActive && isTargetHarryOrDraco && coupleStageIdx !== -1) {
      this._isCoTriggering = true;
      try {
        const dracoUses24Fps = Boolean(dracoComp.shell && usesFull24FpsGifsFunc(dracoComp.shell.assetDir));
        const primary = (dracoUses24Fps || comp === dracoComp) ? dracoComp : harryComp;
        const secondary = (primary === dracoComp) ? harryComp : dracoComp;
        return this._triggerDracoHarryCoupleStage(primary, secondary, coupleStageIdx);
      } finally {
        this._isCoTriggering = false;
      }
    }

    // 1b. Co-triggered Code Geass Trio & Pairwise Duo Stages
    const kallenComp = this.getKallenCompanion();
    const ccComp = this.getCcCompanion();
    const zeroComp = this.getZeroLelouchCompanion();
    const isTargetCodeGeass = (comp === kallenComp || comp === ccComp || comp === zeroComp);

    if (isTargetCodeGeass && this.codeGeassSyncEnabled !== false) {
      if (normAction.startsWith('trio_') && this.hasAllThreeCodeGeass()) {
        this._isCoTriggering = true;
        try {
          return this._triggerCodeGeassTrioStage(normAction);
        } finally {
          this._isCoTriggering = false;
        }
      }
      if (normAction.startsWith('duo_')) {
        let partnerComp = null;
        if (normAction.startsWith('duo_kallen_zero_')) {
          partnerComp = (comp === kallenComp) ? zeroComp : (comp === zeroComp ? kallenComp : null);
        } else if (normAction.startsWith('duo_cc_zero_')) {
          partnerComp = (comp === ccComp) ? zeroComp : (comp === zeroComp ? ccComp : null);
        } else if (normAction.startsWith('duo_kallen_cc_')) {
          partnerComp = (comp === kallenComp) ? ccComp : (comp === ccComp ? kallenComp : null);
        }
        if (partnerComp) {
          this._isCoTriggering = true;
          try {
            return this._triggerCodeGeassDuoStage(comp, partnerComp, normAction);
          } finally {
            this._isCoTriggering = false;
          }
        }
      }
    }

    // 1c. Co-triggered Orbi Twins Group Interactions (`orbi_pink` & `orbi_navy`)
    const isTargetOrbi = (PhysicsEngine && typeof PhysicsEngine.isOrbiShell === 'function')
      ? PhysicsEngine.isOrbiShell(comp.shell || comp.id)
      : Boolean(comp.shell && (comp.shell.assetDir === 'orbi_pink' || comp.shell.assetDir === 'orbi_navy'));
    if (isTargetOrbi && this.orbiSyncEnabled !== false && normAction.startsWith('orbi_') && this.hasOrbiPair()) {
      const orbiTwins = this.getActiveOrbiCompanions();
      const partnerOrbi = orbiTwins.find(c => c !== comp) || null;
      if (partnerOrbi) {
        this._isCoTriggering = true;
        try {
          return this._triggerOrbiGroupStage(comp, partnerOrbi, normAction);
        } finally {
          this._isCoTriggering = false;
        }
      }
    }

    // 2. Co-triggered Duels & Signature Actions
    const duelPairs = {
      'expelliarmus': 'serpensortia',
      'firebolt_flight': 'broom_flight',
      'hedwig_post': 'origami_crane',
      'treacle_tart': 'green_apple',
      'golden_snitch': 'malfoy_badge',
      'expecto_patronum': 'potions_brew',
      'marauders_map': 'pout_sneer',

      'serpensortia': 'expelliarmus',
      'broom_flight': 'firebolt_flight',
      'origami_crane': 'hedwig_post',
      'green_apple': 'treacle_tart',
      'malfoy_badge': 'golden_snitch',
      'potions_brew': 'expecto_patronum',
      'pout_sneer': 'marauders_map',

      'protego_shield': 'expelliarmus',
      'lumos_maxima': 'marauders_map',
      'wingardium_leviosa': 'golden_snitch',
      'rictusempra_charm': 'expelliarmus',
      'glacius_freeze': 'expecto_patronum',
      'incendio_dragonfire': 'firebolt_flight',
      'slytherin_tea_sip': 'treacle_tart',
      'spellbook_study': 'marauders_map',
      'white_ferret_bounce': 'hedwig_post',
      'silver_mirror_primp': 'golden_snitch'
    };

    if (bothActive && isTargetHarryOrDraco && duelPairs[normAction]) {
      this._isCoTriggering = true;
      try {
        comp.physics.triggerAction(actionName, options);

        const isCasterHarry = (comp === harryComp);
        const partner = isCasterHarry ? dracoComp : harryComp;
        const counterAction = duelPairs[normAction];

        // Orient companions towards each other: caster faces partner, partner faces caster
        comp.physics.isFacingRight = (comp.physics.x < partner.physics.x);
        partner.physics.isFacingRight = (partner.physics.x < comp.physics.x);

        // Partner executes counter action
        partner.physics.triggerAction(counterAction, { internalSync: true, soloOnly: true });

        // Dispatch duel dialogue banter
        const duelBanter = this.getDuelBanter(normAction, isCasterHarry);
        if (duelBanter && this.overlayApp) {
          if (typeof this.overlayApp.dispatchDialogue === 'function') {
            this.overlayApp.dispatchDialogue(duelBanter, true, { author: isCasterHarry ? 'Harry & Draco' : 'Draco & Harry' }, comp.id);
          } else if (this.overlayApp.speechBubble) {
            this.focusCompanion(comp.id);
            this.overlayApp.speechBubble.show(duelBanter, true);
          }
          if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
            const midX = Math.round((comp.physics.x + partner.physics.x) / 2) + 60;
            const midY = Math.min(comp.physics.y, partner.physics.y);
            this.overlayApp.speechBubble.updatePosition(midX, midY);
          }
        }
        return;
      } finally {
        this._isCoTriggering = false;
      }
    }

    // Default action execution
    comp.physics.triggerAction(actionName, options);
    this._scheduleGear5AutoMorph(comp, normAction, options);

    if (options.autonomous) {
      const quote = (typeof comp.getSoloActionQuote === 'function') ? comp.getSoloActionQuote(actionName) : null;
      if (quote && this.overlayApp && typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(quote, true, { author: comp.shell.shortName || comp.shell.name, autonomous: true }, comp.id);
      }
    }
  }

  startProximityLoop() {
    if (this.proximityInterval) clearInterval(this.proximityInterval);
    // Check every 600ms for companion proximity interaction and item foraging
    this.proximityInterval = setInterval(() => {
      this.checkProximityInteraction();
      this.checkItemForaging();
    }, 600);
  }

  checkProximityInteraction() {
    if (!this.proximityInteractionsEnabled || this.companions.size < 2 || this.stories.session) return;
    const body = this.overlayApp?.physicalDirector;
    if(body?.enabled && (body.parties.size || body.typing || body.focused))return;
    if (this.stories.check()) return;
    if(body?.enabled)return;

    const list = Array.from(this.companions.values());
    const now = performance.now();

    // All-3 Code Geass Group Trio proximity check (when Kallen, C.C., and Zero/Lelouch converge within 220px)
    if (!this.isZenMode && this.codeGeassSyncEnabled !== false && this.hasAllThreeCodeGeass()) {
      const kComp = this.getKallenCompanion();
      const cComp = this.getCcCompanion();
      const zComp = this.getZeroLelouchCompanion();
      const cgTrio = [kComp, cComp, zComp];
      const allFree = cgTrio.every(c =>
        c && c.physics &&
        !c.physics.isDragging &&
        !c.physics.isSnoozed &&
        !c.physics.isDeploymentDrop &&
        c.physics.state !== 'balloon' &&
        c.physics.state !== 'fall' &&
        (c.physics.customActionHoldRemainingMs || 0) <= 0
      );
      if (allFree) {
        const xs = cgTrio.map(c => c.physics.x);
        const ys = cgTrio.map(c => c.physics.y);
        const spanX = Math.max(...xs) - Math.min(...xs);
        const spanY = Math.max(...ys) - Math.min(...ys);
        const trioCooldownReady = (
          !this._lastCodeGeassTrioTime ||
          (now - this._lastCodeGeassTrioTime > 12000 &&
            cgTrio.every(c => c.lastBanterTime <= 0 || (now - c.lastBanterTime > 10000)))
        );
        if (spanX < 220 && spanY < 90 && trioCooldownReady) {
          this._lastCodeGeassTrioTime = now;
          cgTrio.forEach(c => { c.lastBanterTime = now; });
          this._triggerCodeGeassTrioStage();
          return;
        }
      }
    }

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const c1 = list[i];
        const c2 = list[j];

        if (!NeighborController.free(c1) || !NeighborController.free(c2) ||
            this.encounters.cooling(c1) || this.encounters.cooling(c2) ||
            c1.physics.isPinned || c2.physics.isPinned ||
            !NeighborController.sameFloor(c1.physics, c2.physics)) continue;
        // Moving pairs are handled at the faster steering cadence.
        if (NeighborController.speed(c1.physics) || NeighborController.speed(c2.physics)) continue;
        const dx = NeighborController.center(c2.physics) - NeighborController.center(c1.physics);
        const dist = Math.abs(dx);
        const size = (c1.physics.width + c2.physics.width) / 2;
        const facing = c1.physics.isFacingRight === (dx > 0) && c2.physics.isFacingRight !== (dx > 0);
        if (dist < Math.max(70, size * 1.83)) {
          // Cooldown 10 seconds per pair (or initial banter on first encounter)
          if ((now - c1.lastBanterTime > 10000 && now - c2.lastBanterTime > 10000) || c1.lastBanterTime <= 0 || c2.lastBanterTime <= 0) {
            c1.lastBanterTime = now;
            c2.lastBanterTime = now;

            if (dist < size * .84 && facing && !this.isZenMode) {
              c1.physics.isFacingRight = dx < 0;
              c2.physics.isFacingRight = dx > 0;
              // Show collision banter without overriding anti-crowding leap or reversed direction
              let line = '';
              const id1 = c1.shell.id;
              const id2 = c2.shell.id;
              const pair = [id1, id2].sort().join('+');

              if (pair.includes('luffy') && pair.includes('zoro')) {
                line = `Luffy: "Zoro! The Grand Line is this way!" · Zoro: "I'm not lost, idiot!"`;
              } else if (pair.includes('luffy') && pair.includes('sanji')) {
                line = `Luffy: "SANJI! MEAT!" · Sanji: "Stop shouting, Captain! Dinner is almost ready!"`;
              } else if (pair.includes('draco') && pair.includes('harry')) {
                line = `Draco: "Watch your step, Potter! Slytherin owns this taskbar!" · Harry: "In your dreams, Malfoy! Expelliarmus!"`;
              } else if (pair.includes('orbi_pink') && pair.includes('orbi_navy')) {
                line = `Orbi Pink: "Whoa—orbital path intersection!" · Orbi Navy: "Trajectory corrected! High five, twin!"`;
              } else if (pair.includes('antigravity')) {
                line = `Antigravity: "Gravitational anomaly detected! Swarm orbit synchronized."`;
              } else if (pair.includes('chopper')) {
                line = `Chopper: "Wah! Don't scare me! ...Wait, are you doing okay?"`;
              } else if (pair.includes('gojo')) {
                line = `Gojo: "You almost touched Infinity! Keep up the brilliant work!"`;
              } else {
                const banterLines = [
                  `${c1.shell.shortName} and ${c2.shell.shortName} bumped into each other! High five!`,
                  `Teamwork power! ${c1.shell.shortName} & ${c2.shell.shortName} are cheering for you!`,
                  `Swarm energy rising! Keep conquering your workspace!`
                ];
                line = banterLines[Math.floor(Math.random() * banterLines.length)];
              }

              if (this.overlayApp) {
                if (typeof this.overlayApp.dispatchDialogue === 'function') {
                  this.overlayApp.dispatchDialogue(line, true, { author: c1.shell.shortName || c1.shell.name, autonomous: true }, c1.id);
                } else if (this.overlayApp.speechBubble && !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible) {
                  this.focusCompanion(c1.id);
                  this.overlayApp.speechBubble.show(line, true);
                }
                if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
                  const midX = (NeighborController.center(c1.physics) + NeighborController.center(c2.physics)) / 2;
                  const midY = Math.min(c1.physics.y, c2.physics.y);
                  this.overlayApp.speechBubble.updatePosition(midX, midY);
                }
              }
            } else if (this.isZenMode) {
              this._triggerJointChillInteraction(c1, c2);
            } else {
              const dComp = this.getDracoCompanion();
              const hComp = this.getHarryCompanion();
              const isSyncedDracoHarryPair = Boolean(
                this.dracoHarrySyncEnabled !== false &&
                dComp && hComp &&
                ((c1 === dComp && c2 === hComp) || (c1 === hComp && c2 === dComp))
              );
              const cgSet = new Set(this.getActiveCodeGeassCompanions());
              const isSyncedCodeGeassPair = Boolean(
                this.codeGeassSyncEnabled !== false &&
                cgSet.has(c1) && cgSet.has(c2) && c1 !== c2
              );
              const isOrbiC1 = PhysicsEngine && typeof PhysicsEngine.isOrbiShell === 'function'
                ? PhysicsEngine.isOrbiShell(c1.shell || c1.id)
                : Boolean(c1.shell && (c1.shell.assetDir === 'orbi_pink' || c1.shell.assetDir === 'orbi_navy'));
              const isOrbiC2 = PhysicsEngine && typeof PhysicsEngine.isOrbiShell === 'function'
                ? PhysicsEngine.isOrbiShell(c2.shell || c2.id)
                : Boolean(c2.shell && (c2.shell.assetDir === 'orbi_pink' || c2.shell.assetDir === 'orbi_navy'));
              const isSyncedOrbiPair = Boolean(this.orbiSyncEnabled !== false && isOrbiC1 && isOrbiC2 && c1 !== c2);
              const roll = Math.random();
              if (isSyncedDracoHarryPair && roll < 0.65) {
                this._triggerDracoHarryCoupleStage(c1, c2);
              } else if (isSyncedCodeGeassPair && roll < 0.70) {
                this._triggerCodeGeassDuoStage(c1, c2);
              } else if (isSyncedOrbiPair && roll < 0.72) {
                this._triggerOrbiGroupStage(c1, c2);
              } else if (roll < 0.18) {
                this._triggerStackInteraction(c1, c2);
              } else if (roll < 0.36) {
                this._triggerLeapfrogInteraction(c1, c2);
              } else if (roll < 0.54) {
                this._triggerRaceInteraction(c1, c2);
              } else if (roll < 0.70) {
                this._triggerThrowInteraction(c1, c2);
              } else if (roll < 0.85) {
                this._triggerJointChillInteraction(c1, c2);
              } else {
                this._triggerMultiChatInteraction(c1, c2);
              }
            }
          }
        }
      }
    }
  }

  _triggerDracoHarryCoupleStage(c1, c2, stageOverride = null) {
    const stages = [
      {
        action: 'couple_bump',
        stage: 1,
        mood: 'Flustered Rivals',
        title: 'Stage 1: Corridor Collision',
        line: 'Draco: "Watch where you\'re going, Potter!" · Harry: "Whoa—sorry, Malfoy! Are you alright?"'
      },
      {
        action: 'couple_flirt',
        stage: 2,
        mood: 'Playful Teasing',
        title: 'Stage 2: Playful Flirting',
        line: 'Draco: "Still staring at me, Potter?" · Harry: "Maybe I am, Malfoy~"'
      },
      {
        action: 'couple_scarf',
        stage: 3,
        mood: 'Warming Up',
        title: 'Stage 3: Sharing a Warm Scarf',
        line: 'Harry: "Here, take my Gryffindor scarf—it\'s freezing." · Draco: "Hmph... it\'s actually really warm. Thank you, Harry."'
      },
      {
        action: 'couple_ask_ball',
        stage: 4,
        mood: 'Yule Ball Date',
        title: 'Stage 4: Asking to the Yule Ball',
        line: 'Harry: "Draco... would you go to the Yule Ball with me?" · Draco: "I thought you\'d never ask, Potter! Yes!"'
      },
      {
        action: 'couple_dance',
        stage: 5,
        mood: 'Waltzing Together',
        title: 'Stage 5: Yule Ball Waltz',
        line: 'Draco & Harry waltz and twirl across the Yule Ball floor in shimmering silver-emerald and crimson-gold!'
      },
      {
        action: 'couple_sit_together',
        stage: 6,
        mood: 'Sweet Confidants',
        title: 'Stage 6: Sitting Down Together',
        line: 'Sitting shoulder-to-shoulder by the Black Lake, laughing and sharing stories together.'
      },
      {
        action: 'couple_cuddle',
        stage: 7,
        mood: 'Smitten & Cozy',
        title: 'Stage 7: Cozy Cuddle',
        line: 'Draco rests her head peacefully on Harry\'s shoulder while he wraps his arm around her.'
      },
      {
        action: 'couple_kiss',
        stage: 8,
        mood: 'Head Over Heels',
        title: 'Stage 8: Sweet Kiss',
        line: 'Under a blooming halo of floating hearts, Draco and Harry lean in for a sweet kiss!'
      }
    ];

    if (typeof this._dracoHarryCoupleStageIdx === 'number' && this._dracoHarryCoupleStageIdx !== this._lastSyncedCoupleIdx) {
      this.dracoHarryStageIndex = this._dracoHarryCoupleStageIdx;
    }
    if (this.dracoHarryStageIndex === undefined) {
      this.dracoHarryStageIndex = 0;
    }
    const idx = (stageOverride !== null && stageOverride >= 0 && stageOverride < stages.length)
      ? stageOverride
      : (this.dracoHarryStageIndex % stages.length);
    const chosen = stages[idx];
    this.dracoHarryStageIndex = (idx + 1) % stages.length;
    this._dracoHarryCoupleStageIdx = this.dracoHarryStageIndex;
    this._lastSyncedCoupleIdx = this.dracoHarryStageIndex;
    this.activeInteraction = `COUPLE_STAGE_${chosen.stage}`;
    this.dracoHarryRelationshipMood = chosen.mood;
    c1.coupleRelationshipMood = chosen.mood;
    c2.coupleRelationshipMood = chosen.mood;

    // Prefer 24fps Draco as the visible combined couple vignette if she was passed as c2
    const c1Is24Fps = Boolean(c1.shell && usesFull24FpsGifsFunc(c1.shell.assetDir));
    const c2Is24Fps = Boolean(c2.shell && usesFull24FpsGifsFunc(c2.shell.assetDir));
    const visComp = (!c1Is24Fps && c2Is24Fps) ? c2 : c1;
    const hidComp = (visComp === c1) ? c2 : c1;

    // Keep combined Draco+Harry vignette unflipped at their meeting midpoint and hide secondary duplicate
    const meetX = Math.round((c1.physics.x + c2.physics.x) / 2);
    c1.physics.x = meetX;
    c2.physics.x = meetX;
    if (c1.physics.floorY !== undefined) {
      c1.physics.y = c1.physics.floorY;
      c1.physics.vy = 0;
    }
    if (c2.physics.floorY !== undefined) {
      c2.physics.y = c2.physics.floorY;
      c2.physics.vy = 0;
    }
    c1.physics.isFacingRight = false;
    c2.physics.isFacingRight = false;
    c1.physics.triggerAction(chosen.action, { soloOnly: true });
    c2.physics.triggerAction(chosen.action, { soloOnly: true });
    c1.physics.behaviorCountdown = 8000;
    c2.physics.behaviorCountdown = 8000;
    visComp._hiddenForCoupleVignette = false;
    if (visComp.mascotEl) {
      visComp.mascotEl.style.opacity = '';
      visComp.mascotEl.style.pointerEvents = '';
    }
    hidComp._hiddenForCoupleVignette = true;
    if (hidComp.mascotEl) {
      hidComp.mascotEl.style.opacity = '0';
      hidComp.mascotEl.style.pointerEvents = 'none';
    }
    if (typeof c1._updateHoverCardContent === 'function') c1._updateHoverCardContent();
    if (typeof c2._updateHoverCardContent === 'function') c2._updateHoverCardContent();
    if (this.overlayApp && this.overlayApp.actionDock && (c1.isFocused || c2.isFocused)) {
      this.overlayApp.actionDock.mood = chosen.mood;
      this.overlayApp.actionDock.render();
    }

    if (this.overlayApp) {
      const isAutonomousVignette = (stageOverride === null);
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(chosen.line, true, { author: `${chosen.title} • ${chosen.mood}`, autonomous: isAutonomousVignette }, visComp.id);
      } else if (this.overlayApp.speechBubble && (!isAutonomousVignette || (!(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible))) {
        this.focusCompanion(visComp.id);
        this.overlayApp.speechBubble.show(chosen.line, true);
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        const midX = meetX + 60;
        const midY = Math.min(c1.physics.y, c2.physics.y);
        this.overlayApp.speechBubble.updatePosition(midX, midY);
      }
    }
    return chosen;
  }

  _identifyCodeGeassRole(comp) {
    if (!comp || !comp.shell) return null;
    const dir = (comp.shell.assetDir || '').toLowerCase();
    const id = (comp.shell.id || comp.id || '').toLowerCase();
    if (dir === 'kallen_24fps' || id.includes('kallen')) return 'kallen';
    if (dir === 'cc_24fps' || id === 'cc_24fps_shimeji' || id === 'cc_24fps' || id === 'cc' || id === 'c.c.') return 'cc';
    if (dir === 'zero_lelouch_24fps' || id.includes('zero_lelouch') || id === 'lelouch' || id === 'zero') return 'zero';
    return null;
  }

  _triggerCodeGeassDuoStage(c1, c2, actionOverride = null) {
    const r1 = this._identifyCodeGeassRole(c1);
    const r2 = this._identifyCodeGeassRole(c2);
    if (!r1 || !r2 || r1 === r2) return null;

    const pairKey = [r1, r2].sort().join('+');
    const pairCatalog = {
      'kallen+zero': [
        {
          action: 'duo_kallen_zero_knight_oath',
          mood: 'Black Knights Oath',
          title: 'Zero & Q-1 Knight Oath',
          line: 'Zero: "Stand with me, Kallen—for a gentler world!" · Kallen: "Yes, Zero! As your Q-1 Ace, my Guren is yours to command!"'
        },
        {
          action: 'duo_kallen_zero_tactical_sortie',
          mood: 'Tactical Checkmate',
          title: 'Shinkiro x Guren Sortie',
          line: 'Lelouch: "Shinkiro prism locked—strike now, Kallen!" · Kallen: "Radiant Wave Surger at maximum output—crushing their line!!"'
        }
      ],
      'cc+zero': [
        {
          action: 'duo_cc_zero_geass_contract',
          mood: 'Eternal Accomplice',
          title: 'Geass Contract Pact',
          line: 'C.C.: "Remember the terms of our Geass contract, accomplice~" · Lelouch: "Until the very end, C.C.—the power of kings is ours!"'
        },
        {
          action: 'duo_cc_zero_pizza_banter',
          mood: 'Pizza & Tea Banter',
          title: 'Ashford Pizza & Tea Break',
          line: 'C.C.: "Cheese-kun demands another extra-cheese slice~" · Lelouch: "Must you drain my Student Council tea budget on Pizza Hut again?!"'
        }
      ],
      'cc+kallen': [
        {
          action: 'duo_kallen_cc_pizza_tussle',
          mood: 'Accomplice Teasing',
          title: 'Cheese-kun & Pizza Tussle',
          line: 'C.C.: "Cheese-kun says you\'re blushing in that plugsuit, Kallen~" · Kallen: "S-shut up, C.C.! Stop waving pizza before sortie!"'
        },
        {
          action: 'duo_kallen_cc_crimson_witch_sortie',
          mood: 'Crimson & Witch Sky',
          title: 'SEITEN x C\'s World Sortie',
          line: 'Kallen: "Guren SEITEN Energy Wings synchronized!" · C.C.: "C\'s World resonance locked—rule the skies, Crimson Lotus!"'
        }
      ]
    };

    const stages = pairCatalog[pairKey];
    if (!stages || stages.length === 0) return null;

    if (!this._codeGeassPairIndices) this._codeGeassPairIndices = {};
    if (this._codeGeassPairIndices[pairKey] === undefined) this._codeGeassPairIndices[pairKey] = 0;

    let chosen = null;
    if (actionOverride) {
      const normOver = String(actionOverride).toLowerCase().trim();
      chosen = stages.find(s => s.action === normOver) || null;
    }
    if (!chosen) {
      const idx = this._codeGeassPairIndices[pairKey] % stages.length;
      chosen = stages[idx];
      this._codeGeassPairIndices[pairKey] = (idx + 1) % stages.length;
    }

    this.activeInteraction = `CODE_GEASS_DUO_${chosen.action.toUpperCase()}`;
    this.codeGeassRelationshipMood = chosen.mood;
    c1.coupleRelationshipMood = chosen.mood;
    c2.coupleRelationshipMood = chosen.mood;

    // Prefer Zero/Lelouch as host when present, otherwise C.C. or c1
    const visComp = (r1 === 'zero') ? c1 : ((r2 === 'zero') ? c2 : c1);
    const hidComp = (visComp === c1) ? c2 : c1;

    const meetX = Math.round((c1.physics.x + c2.physics.x) / 2);
    [c1, c2].forEach(c => {
      c.physics.x = meetX;
      if (c.physics.floorY !== undefined) {
        c.physics.y = c.physics.floorY;
        c.physics.vy = 0;
      }
      c.physics.isFacingRight = false;
      c.physics.triggerAction(chosen.action, { soloOnly: true });
    });

    visComp._hiddenForCoupleVignette = false;
    visComp._postVignetteOffsetX = null;
    if (visComp.mascotEl) {
      visComp.mascotEl.style.opacity = '';
      visComp.mascotEl.style.pointerEvents = '';
    }
    hidComp._hiddenForCoupleVignette = true;
    hidComp._postVignetteOffsetX = 56;
    if (hidComp.mascotEl) {
      hidComp.mascotEl.style.opacity = '0';
      hidComp.mascotEl.style.pointerEvents = 'none';
    }

    if (typeof c1._updateHoverCardContent === 'function') c1._updateHoverCardContent();
    if (typeof c2._updateHoverCardContent === 'function') c2._updateHoverCardContent();
    if (this.overlayApp && this.overlayApp.actionDock && (c1.isFocused || c2.isFocused)) {
      this.overlayApp.actionDock.mood = chosen.mood;
      this.overlayApp.actionDock.render();
    }

    if (this.overlayApp) {
      const isAutonomousVignette = (actionOverride === null);
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(chosen.line, true, { author: `${chosen.title} • ${chosen.mood}`, autonomous: isAutonomousVignette }, visComp.id);
      } else if (this.overlayApp.speechBubble && (!isAutonomousVignette || (!(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible))) {
        this.focusCompanion(visComp.id);
        this.overlayApp.speechBubble.show(chosen.line, true);
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        this.overlayApp.speechBubble.updatePosition(meetX + 60, Math.min(c1.physics.y, c2.physics.y));
      }
    }
    return chosen;
  }

  _triggerCodeGeassTrioStage(actionOverride = null) {
    const kallenComp = this.getKallenCompanion();
    const ccComp = this.getCcCompanion();
    const zeroComp = this.getZeroLelouchCompanion();
    if (!kallenComp || !ccComp || !zeroComp) return null;

    const trioStages = [
      {
        action: 'trio_black_knights_command',
        mood: 'Black Knights Command',
        title: 'Trio Stage 1: Black Knights V-Formation',
        line: 'Zero: "Black Knights—move out!" · Kallen: "Q-1 Guren leading the vanguard!" · C.C.: "Try not to bore me, my accomplices~"'
      },
      {
        action: 'trio_ashford_pizza_party',
        mood: 'Ashford Pizza Party',
        title: 'Trio Stage 2: Student Council Pizza & Tea',
        line: 'C.C.: "Unlimited Pizza Hut party!" · Lelouch: "At least let me enjoy my Earl Grey..." · Kallen: "Save a yakisoba bun for me too!"'
      },
      {
        action: 'trio_geass_miracle_finale',
        mood: 'Geass Miracle Finale',
        title: 'Trio Stage 3: Airborne Miracle Finale',
        line: 'Zero, Kallen & C.C.: "BEHOLD THE MIRACLE OF GEASS—CHECKMATE AT 24 FRAMES PER SECOND!!"'
      }
    ];

    if (this.codeGeassTrioStageIndex === undefined) {
      this.codeGeassTrioStageIndex = 0;
    }

    let chosen = null;
    if (actionOverride) {
      const normOver = String(actionOverride).toLowerCase().trim();
      chosen = trioStages.find(s => s.action === normOver) || null;
    }
    if (!chosen) {
      const idx = this.codeGeassTrioStageIndex % trioStages.length;
      chosen = trioStages[idx];
      this.codeGeassTrioStageIndex = (idx + 1) % trioStages.length;
    }

    this.activeInteraction = `CODE_GEASS_TRIO_${chosen.action.toUpperCase()}`;
    this.codeGeassRelationshipMood = chosen.mood;

    const trioList = [kallenComp, zeroComp, ccComp];
    const meetX = Math.round((kallenComp.physics.x + zeroComp.physics.x + ccComp.physics.x) / 3);

    trioList.forEach(c => {
      c.coupleRelationshipMood = chosen.mood;
      c.physics.x = meetX;
      if (c.physics.floorY !== undefined) {
        c.physics.y = c.physics.floorY;
        c.physics.vy = 0;
      }
      c.physics.isFacingRight = false;
      c.physics.triggerAction(chosen.action, { soloOnly: true });
    });

    // Zero/Lelouch hosts the 3-character composite frame; Kallen (-62px) and C.C. (+62px) unhide cleanly side-by-side afterwards
    zeroComp._hiddenForCoupleVignette = false;
    zeroComp._postVignetteOffsetX = null;
    if (zeroComp.mascotEl) {
      zeroComp.mascotEl.style.opacity = '';
      zeroComp.mascotEl.style.pointerEvents = '';
    }
    [
      [kallenComp, -62],
      [ccComp, 62]
    ].forEach(([partner, offset]) => {
      partner._hiddenForCoupleVignette = true;
      partner._postVignetteOffsetX = offset;
      if (partner.mascotEl) {
        partner.mascotEl.style.opacity = '0';
        partner.mascotEl.style.pointerEvents = 'none';
      }
    });

    trioList.forEach(c => {
      if (typeof c._updateHoverCardContent === 'function') c._updateHoverCardContent();
    });
    if (this.overlayApp && this.overlayApp.actionDock && trioList.some(c => c.isFocused)) {
      this.overlayApp.actionDock.mood = chosen.mood;
      this.overlayApp.actionDock.render();
    }

    if (this.overlayApp) {
      const isAutonomousVignette = (actionOverride === null);
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(chosen.line, true, { author: `${chosen.title} • ${chosen.mood}`, autonomous: isAutonomousVignette }, zeroComp.id);
      } else if (this.overlayApp.speechBubble && (!isAutonomousVignette || (!(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible))) {
        this.focusCompanion(zeroComp.id);
        this.overlayApp.speechBubble.show(chosen.line, true);
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        this.overlayApp.speechBubble.updatePosition(meetX + 60, Math.min(...trioList.map(c => c.physics.y)));
      }
    }
    return chosen;
  }

  _triggerOrbiGroupStage(c1, c2, actionOverride = null) {
    if (!c1 || !c2 || !c1.physics || !c2.physics) return null;

    const stages = [
      {
        action: 'orbi_snow_day_play',
        mood: 'Snow Day Twins',
        title: 'Snow Day Flurry',
        line: 'Orbi Pink: "Catching digital snowflakes with you!" · Orbi Navy: "Snow telemetry calibrated—flurry mode active!"'
      },
      {
        action: 'orbi_binary_orbit',
        mood: 'Binary Orbit',
        title: 'Binary Orbit Dance',
        line: 'Orbi Pink & Orbi Navy: "Launching synchronous binary orbit—two satellites in zero-G harmony!"'
      },
      {
        action: 'orbi_confetti_cheer',
        mood: 'Confetti Duo',
        title: 'Confetti Sync Cheer',
        line: 'Orbi Pink: "Pip-pop confetti blast for a great workspace streak!" · Orbi Navy: "Productivity metrics: peak morale!"'
      },
      {
        action: 'orbi_raincloud_comfort',
        mood: 'Sweet Comfort',
        title: 'Raincloud Comfort',
        line: 'Orbi Pink: "Tiny drizzle overhead..." · Orbi Navy: "Right beside you, twin—waving that cloud away!"'
      },
      {
        action: 'orbi_sync_dash',
        mood: 'Twin Zoomies',
        title: 'Twin Turbo Dash',
        line: 'Orbi Pink & Orbi Navy: "Twin orbital thrusters engaged—zooming across the taskbar side-by-side!"'
      },
      {
        action: 'orbi_cozy_nap',
        mood: 'Cozy Orbit',
        title: 'Twin Stargaze Nap',
        line: 'Orbi Pink & Orbi Navy: "Nestling together for a synchronized planetary power nap..."'
      }
    ];

    if (this.orbiStageIndex === undefined) {
      this.orbiStageIndex = 0;
    }

    let chosen = null;
    if (actionOverride) {
      const normOver = String(actionOverride).toLowerCase().trim();
      chosen = stages.find(s => s.action === normOver) || null;
    }
    if (!chosen) {
      const idx = this.orbiStageIndex % stages.length;
      chosen = stages[idx];
      this.orbiStageIndex = (idx + 1) % stages.length;
    }

    this.activeInteraction = `ORBI_${chosen.action.toUpperCase()}`;
    this.orbiRelationshipMood = chosen.mood;

    // Identify left/right partner cleanly so both Orbis stay visible side-by-side
    const isC1Pink = Boolean(c1.shell && (c1.shell.assetDir === 'orbi_pink' || (c1.shell.id || '').includes('orbi_pink')));
    const leftOrbi = isC1Pink ? c1 : c2;
    const rightOrbi = (leftOrbi === c1) ? c2 : c1;
    const midX = Math.round((leftOrbi.physics.x + rightOrbi.physics.x) / 2);

    [leftOrbi, rightOrbi].forEach(c => {
      c._hiddenForCoupleVignette = false;
      c._postVignetteOffsetX = null;
      c.coupleRelationshipMood = chosen.mood;
      if (c.mascotEl) {
        c.mascotEl.style.opacity = '';
        c.mascotEl.style.pointerEvents = '';
      }
    });

    if (chosen.action === 'orbi_binary_orbit') {
      leftOrbi.physics.x = midX - 42;
      rightOrbi.physics.x = midX + 42;
      leftOrbi.physics.isFacingRight = true;
      rightOrbi.physics.isFacingRight = false;
      leftOrbi.physics.triggerAction('orbi_binary_orbit', { soloOnly: true, vx: 3.2, vy: -9 });
      rightOrbi.physics.triggerAction('orbi_binary_orbit', { soloOnly: true, vx: -3.2, vy: -9 });
    } else if (chosen.action === 'orbi_sync_dash') {
      const screenMid = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth / 2 : 900;
      const dashRight = midX < screenMid;
      leftOrbi.physics.x = midX - 27;
      rightOrbi.physics.x = midX + 27;
      leftOrbi.physics.isFacingRight = dashRight;
      rightOrbi.physics.isFacingRight = dashRight;
      const dashVx = dashRight ? 7.4 : -7.4;
      leftOrbi.physics.triggerAction('orbi_sync_dash', { soloOnly: true, vx: dashVx });
      rightOrbi.physics.triggerAction('orbi_sync_dash', { soloOnly: true, vx: dashVx });
    } else if (chosen.action === 'orbi_raincloud_comfort') {
      if (this.orbiComfortFlip === undefined) this.orbiComfortFlip = false;
      const sadOrbi = this.orbiComfortFlip ? rightOrbi : leftOrbi;
      const helperOrbi = (sadOrbi === leftOrbi) ? rightOrbi : leftOrbi;
      this.orbiComfortFlip = !this.orbiComfortFlip;

      leftOrbi.physics.x = midX - 29;
      rightOrbi.physics.x = midX + 29;
      leftOrbi.physics.isFacingRight = true;
      rightOrbi.physics.isFacingRight = false;
      [leftOrbi, rightOrbi].forEach(c => {
        if (c.physics.floorY !== undefined) {
          c.physics.y = c.physics.floorY;
          c.physics.vy = 0;
        }
      });
      sadOrbi.physics.triggerAction('orbi_raincloud_comfort', { soloOnly: true, orbiGif: 'cry.gif' });
      helperOrbi.physics.triggerAction('orbi_raincloud_comfort', { soloOnly: true, orbiGif: 'hello.gif' });
    } else {
      const gap = (chosen.action === 'orbi_snow_day_play') ? 34 : 29;
      leftOrbi.physics.x = midX - gap;
      rightOrbi.physics.x = midX + gap;
      leftOrbi.physics.isFacingRight = true;
      rightOrbi.physics.isFacingRight = false;
      [leftOrbi, rightOrbi].forEach(c => {
        if (c.physics.floorY !== undefined) {
          c.physics.y = c.physics.floorY;
          c.physics.vy = 0;
        }
        c.physics.triggerAction(chosen.action, { soloOnly: true });
        if (chosen.action === 'orbi_confetti_cheer') {
          c.physics.vy = -5.5;
        }
      });
    }

    [leftOrbi, rightOrbi].forEach(c => {
      if (typeof c._updateHoverCardContent === 'function') c._updateHoverCardContent();
    });
    if (this.overlayApp && this.overlayApp.actionDock && (leftOrbi.isFocused || rightOrbi.isFocused)) {
      this.overlayApp.actionDock.mood = chosen.mood;
      this.overlayApp.actionDock.render();
    }

    if (this.overlayApp) {
      const isAutonomousVignette = (actionOverride === null);
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(chosen.line, true, { author: `${chosen.title} • ${chosen.mood}`, autonomous: isAutonomousVignette }, leftOrbi.id);
      } else if (this.overlayApp.speechBubble && (!isAutonomousVignette || (!(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible))) {
        this.focusCompanion(leftOrbi.id);
        this.overlayApp.speechBubble.show(chosen.line, true);
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        this.overlayApp.speechBubble.updatePosition(midX + 60, Math.min(leftOrbi.physics.y, rightOrbi.physics.y));
      }
    }
    return chosen;
  }

  _triggerJointChillInteraction(c1, c2) {
    this.activeInteraction = 'JOINT_CHILL';
    c1.physics.isFacingRight = c1.physics.x <= c2.physics.x;
    c2.physics.isFacingRight = c2.physics.x < c1.physics.x;

    c1.physics.triggerAction('SitAndDangleLegs');
    c2.physics.triggerAction('SitWithLegsDown');
    c1.physics.behaviorCountdown = 35000;
    c2.physics.behaviorCountdown = 35000;

    if (this.overlayApp) {
      const line = `${c1.shell.shortName || c1.shell.name} and ${c2.shell.shortName || c2.shell.name} are sitting side-by-side, dangling their feet in peaceful serenity.`;
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(line, true, { author: c1.shell.shortName || c1.shell.name, autonomous: true }, c1.id);
      } else if (this.overlayApp.speechBubble && !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible) {
        this.focusCompanion(c1.id);
        this.overlayApp.speechBubble.show(line, true);
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        const midX = (NeighborController.center(c1.physics) + NeighborController.center(c2.physics)) / 2;
        const midY = Math.min(c1.physics.y, c2.physics.y);
        this.overlayApp.speechBubble.updatePosition(midX, midY);
      }
    }
  }

  _triggerThrowInteraction(c1, c2) {
    this.activeInteraction = 'THROW';
    const throwRight = c1.physics.x <= c2.physics.x;
    c1.physics.isFacingRight = throwRight;
    c1.physics.triggerAction('cheer');

    const vx = throwRight ? 12 : -12;
    const vy = -14;
    c2.physics.launchThrown(vx, vy);

    let banter = `Wheee! ${c1.shell.shortName || c1.shell.name} tossed ${c2.shell.shortName || c2.shell.name} across the screen!`;
    const pair = [c1.shell.id, c2.shell.id].sort().join('+');
    if (pair.includes('luffy') && pair.includes('zoro')) {
      banter = `Luffy: "Gomu Gomu no... LAUNCH!" · Zoro: "DAMN IT LUFFY! Watch where you're throwing me!"`;
    } else if (pair.includes('draco') && pair.includes('harry')) {
      banter = `Draco: "Serpensortia!" · Harry: "Expelliarmus! Hold on to your broomstick, Malfoy!"`;
    } else if (pair.includes('orbi_pink') && pair.includes('orbi_navy')) {
      banter = `Orbi Pink: "Slingshot maneuver!!" · Orbi Navy: "Wee—entering high-altitude apogee!"`;
    } else if (pair.includes('antigravity')) {
      banter = `Antigravity: "Orbital gravity sling activated! Zero-G launch!"`;
    }

    if (this.overlayApp) {
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(banter, true, { author: c1.shell.shortName || c1.shell.name, autonomous: true }, c1.id);
      } else if (this.overlayApp.speechBubble && !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible) {
        this.focusCompanion(c1.id);
        this.overlayApp.speechBubble.show(banter, true);
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        const midX = (NeighborController.center(c1.physics) + NeighborController.center(c2.physics)) / 2;
        const midY = Math.min(c1.physics.y, c2.physics.y);
        this.overlayApp.speechBubble.updatePosition(midX, midY);
      }
    }
  }

  _collectGroupParticipants(c1, c2, maxCount = 4, radiusPx = 320) {
    const out = [];
    if (c1 && c1.physics) out.push(c1);
    if (c2 && c2.physics && c2 !== c1) out.push(c2);
    if (out.length === 0 || out.length >= maxCount || !this.companions) return out;
    const midX = out.reduce((acc, c) => acc + c.physics.x, 0) / out.length;
    const extras = [];
    for (const c of this.companions.values()) {
      if (!c || !c.physics || out.includes(c)) continue;
      if (c.physics.isDragging || c.physics.isSnoozed || c.physics.isPinned || c.physics.stackCarrier) continue;
      if ((c.physics.customActionHoldRemainingMs || 0) > 0) continue;
      const dist = Math.abs(c.physics.x - midX);
      if (dist <= radiusPx) {
        extras.push({ c, dist });
      }
    }
    extras.sort((a, b) => a.dist - b.dist);
    for (const item of extras) {
      if (out.length >= maxCount) break;
      out.push(item.c);
    }
    return out;
  }

  _emitGroupDialogue(line, anchorComp, x, y) {
    if (!this.overlayApp || !line) return;
    const author = (anchorComp && anchorComp.shell)
      ? (anchorComp.shell.shortName || anchorComp.shell.name)
      : 'Swarm';
    if (typeof this.overlayApp.dispatchDialogue === 'function') {
      this.overlayApp.dispatchDialogue(line, true, { author, autonomous: true }, anchorComp ? anchorComp.id : null);
    } else if (this.overlayApp.speechBubble && !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible) {
      if (anchorComp) this.focusCompanion(anchorComp.id);
      this.overlayApp.speechBubble.show(line, true);
    }
    if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
      this.overlayApp.speechBubble.updatePosition(x, y);
    }
  }

  _triggerStackInteraction(c1, c2, explicitParticipants = null, party = null) {
    const participants = (Array.isArray(explicitParticipants) && explicitParticipants.length >= 2)
      ? explicitParticipants.filter(c => c && c.physics).slice(0, 4)
      : this._collectGroupParticipants(c1, c2, 4, 280);
    if (participants.length < 2) return null;

    this.activeInteraction = 'STACK';
    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    const base = participants[0];
    const screenMid = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth / 2 : 900;
    const walkRight = base.physics.x < screenMid;

    participants.forEach(c => {
      if (typeof c.physics.detachFromStack === 'function') c.physics.detachFromStack(false);
      c.lastBanterTime = now;
    });

    if (base.physics.floorY !== undefined) {
      base.physics.y = base.physics.floorY;
    }
    base.physics.vy = 0;
    base.physics.isFacingRight = walkRight;
    base.physics.triggerAction('Walk');
    base.physics.behaviorCountdown = 6200;
    if (base.mascotEl && base.mascotEl.style) {
      base.mascotEl.style.zIndex = '100';
    }

    for (let i = 1; i < participants.length; i++) {
      const below = participants[i - 1];
      const rider = participants[i];
      const isTop = (i === participants.length - 1);
      if (typeof rider.physics.attachToStackCarrier === 'function') {
        rider.physics.attachToStackCarrier(below.physics, i, 5200, isTop);
      }
      if (rider.mascotEl && rider.mascotEl.style) {
        rider.mascotEl.style.zIndex = String(100 + i);
      }
    }

    const names = participants.map(c => (c.shell && (c.shell.shortName || c.shell.name)) || c.id).join(', ');
    const line = `Companion Tower! ${names} stacked ${participants.length} high on the taskbar!`;
    if(!party)this._emitGroupDialogue(line, participants[participants.length - 1], base.physics.x + 60, Math.min(...participants.map(c => c.physics.y)));
    return participants;
  }

  _triggerLeapfrogInteraction(c1, c2, explicitParticipants = null, party = null) {
    const participants = (Array.isArray(explicitParticipants) && explicitParticipants.length >= 2)
      ? explicitParticipants.filter(c => c && c.physics).slice(0, 4)
      : this._collectGroupParticipants(c1, c2, 4, 280);
    if (participants.length < 2) return null;

    this.activeInteraction = 'LEAPFROG';
    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    const midX = participants.reduce((acc, c) => acc + c.physics.x, 0) / participants.length;
    const screenMid = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth / 2 : 900;
    let dir = midX < screenMid ? 1 : -1;

    participants.sort((a, b) => a.physics.x - b.physics.x);
    if (dir < 0) participants.reverse();

    const spacing = 78;
    const startX = Math.max(40, Math.min((typeof window !== 'undefined' && window.innerWidth ? window.innerWidth - 260 : 1400), Math.round(midX - dir * ((participants.length - 1) * spacing * 0.5))));
    participants.forEach((c, idx) => {
      if (typeof c.physics.detachFromStack === 'function') c.physics.detachFromStack(false);
      c.lastBanterTime = now;
      if(!party)c.physics.x = Math.max(c.physics.leftWallX || 10, Math.min(c.physics.rightWallX || 1800, Math.round(startX + dir * idx * spacing)));
      if (c.physics.floorY !== undefined) {
        c.physics.y = c.physics.floorY;
      }
      c.physics.vx = 0;
      c.physics.vy = 0;
      c.physics.isFacingRight = (dir > 0);
      c.physics.behaviorCountdown = 4600;
    });

    const runHop = (hopIdx) => {
      if(party?.done)return;
      const alive = participants.every(c =>
        this.companions &&
        Array.from(this.companions.values()).includes(c) &&
        c.physics && !c.physics.isDragging && !c.physics.isSnoozed
      );
      if (!alive) return;

      const sorted = participants.slice().sort((a, b) => dir > 0 ? (a.physics.x - b.physics.x) : (b.physics.x - a.physics.x));
      const front = sorted[sorted.length - 1];
      const leftWall = front.physics.leftWallX || 10;
      const rightWall = front.physics.rightWallX || 1800;
      if ((dir > 0 && front.physics.x >= rightWall - 170) || (dir < 0 && front.physics.x <= leftWall + 170)) {
        dir = -dir;
      }
      const orderByDir = participants.slice().sort((a, b) => dir > 0 ? (a.physics.x - b.physics.x) : (b.physics.x - a.physics.x));
      const leaper = orderByDir[0];

      for (const c of orderByDir) {
        c.physics.isFacingRight = (dir > 0);
        if (c === leaper) {
          c.physics.triggerAction('jump',{autonomous:!!party});
          c.physics.vx = dir * 6.8;
          c.physics.vy = -12.5;
          c.physics.currentActionName = 'LeapfrogVault';
          c.physics.currentFallbackGif = 'jump.gif';
          c.physics.behaviorCountdown = 2600;
        } else {
          if (c.physics.floorY !== undefined) c.physics.y = c.physics.floorY;
          c.physics.vx = 0;
          c.physics.vy = 0;
          c.physics.triggerAction('Sit',{autonomous:!!party});
          c.physics.behaviorCountdown = 2600;
        }
      }

      if (!party && hopIdx === 0) {
        const names = participants.map(c => (c.shell && (c.shell.shortName || c.shell.name)) || c.id).join(' & ');
        this._emitGroupDialogue(`Leapfrog! ${names} are vaulting across the taskbar!`, leaper, midX + 60, leaper.physics.y);
      }
    };

    runHop(0);
    this._trackGroupTimer(() => runHop(1), 1050);
    this._trackGroupTimer(() => runHop(2), 2100);
    this._trackGroupTimer(() => {
      const alive = participants.every(c => this.companions && Array.from(this.companions.values()).includes(c) && c.physics && !c.physics.isSnoozed && !c.physics.isDragging);
      if (!alive) return;
      if(party?.done)return;
      participants.forEach(c => c.physics.triggerAction('cheer',{autonomous:!!party}));
      if(!party)this._emitGroupDialogue('Leapfrog relay complete! High five, team!', participants[0], participants[0].physics.x + 60, participants[0].physics.y);
    }, 3150);

    return participants;
  }

  _triggerRaceInteraction(c1, c2, explicitParticipants = null) {
    const runners = (Array.isArray(explicitParticipants) && explicitParticipants.length >= 2)
      ? explicitParticipants.filter(c => c && c.physics).slice(0, 4)
      : [c1, c2].filter(c => c && c.physics);
    if (runners.length < 2) return null;

    this.activeInteraction = 'RACE';
    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    const avgX = runners.reduce((acc, c) => acc + c.physics.x, 0) / runners.length;
    const isRight = avgX < (typeof window !== 'undefined' ? window.innerWidth / 2 : 900);
    const dir = isRight ? 1 : -1;

    runners.forEach((c, idx) => {
      if (typeof c.physics.detachFromStack === 'function') c.physics.detachFromStack(false);
      c.lastBanterTime = now;
      if (c.physics.floorY !== undefined) {
        c.physics.y = c.physics.floorY;
        c.physics.vy = 0;
      }
      c.physics.isFacingRight = isRight;
      const raceSpd = 6.4 + ((idx % 4) === 0 ? 0.9 : ((idx % 4) * 0.25)) + Math.random() * 0.6;
      c.physics.triggerAction('Dash', { preserveRaceSpeed: true });
      c.physics._raceSpeedOverride = raceSpd;
      c.physics.vx = dir * raceSpd;
    });

    const names = runners.map(c => (c.shell && (c.shell.shortName || c.shell.name)) || c.id).join(' vs ');
    const line = `SPRINT RACE! ${names}! Ready... GO!`;
    this._emitGroupDialogue(line, runners[0], avgX + 60, Math.min(...runners.map(c => c.physics.y)));

    this._trackGroupTimer(() => {
      const activeRunners = runners.filter(c =>
        this.companions &&
        Array.from(this.companions.values()).includes(c) &&
        c.physics && !c.physics.isDragging && !c.physics.isSnoozed
      );
      if (activeRunners.length < 2) return;
      const ranked = activeRunners.slice().sort((a, b) => {
        const progDiff = (b.physics.x - a.physics.x) * dir;
        if (Math.abs(progDiff) > 4) return progDiff;
        return Math.abs(b.physics.vx) - Math.abs(a.physics.vx);
      });
      const winner = ranked[0];
      ranked.forEach((c, idx) => {
        c.physics._raceSpeedOverride = 0;
        if (idx === 0) {
          c.physics.triggerAction('cheer');
        } else {
          c.physics.triggerAction('Sit');
        }
      });
      const winLine = `${winner.shell.shortName || winner.shell.name} wins the sprint race! High five!`;
      this._emitGroupDialogue(winLine, winner, winner.physics.x + 60, winner.physics.y);
    }, 2500);
    return runners;
  }

  pairPartners(comp) { return OverlayPairs?.partners(this, comp) || []; }
  pairOptions(comp, peer) { return peer ? OverlayPairs.options(comp.shell, peer.shell, this) : []; }
  playPair(comp, peer, id) { return OverlayPairs.start(this, comp, peer, id); }

  triggerGroupBehavior(behaviorId, primaryComp = null) {
    const norm = String(behaviorId || '').toLowerCase().trim();
    const anchor = primaryComp || this.getActiveCompanion();
    const pool = [];
    if (anchor && anchor.physics && !anchor.physics.isDragging && !anchor.physics.isSnoozed) {
      pool.push(anchor);
    }
    if (this.companions) {
      for (const c of this.companions.values()) {
        if (!c || !c.physics || pool.includes(c)) continue;
        if (c.physics.isDragging || c.physics.isSnoozed) continue;
        pool.push(c);
        if (pool.length >= 4) break;
      }
    }
    if (pool.length < 2) {
      this._emitGroupDialogue(
        'Deploy 2 or more companions to play Stacking, Races, or Leapfrog!',
        anchor,
        anchor && anchor.physics ? anchor.physics.x + 60 : 500,
        anchor && anchor.physics ? anchor.physics.y : 400
      );
      return null;
    }

    if (norm === 'group_stack' || norm === 'stack') {
      return this._triggerStackInteraction(pool[0], pool[1], pool);
    }
    if (norm === 'group_race' || norm === 'race') {
      return this._triggerRaceInteraction(pool[0], pool[1], pool);
    }
    if (norm === 'group_leapfrog' || norm === 'leapfrog') {
      return this._triggerLeapfrogInteraction(pool[0], pool[1], pool);
    }
    if (norm === 'group_toss' || norm === 'toss') {
      return this._triggerThrowInteraction(pool[0], pool[1]);
    }
    if (norm === 'group_chill' || norm === 'chill') {
      return this._triggerJointChillInteraction(pool[0], pool[1]);
    }
    return this._triggerStackInteraction(pool[0], pool[1], pool);
  }

  _triggerMultiChatInteraction(c1, c2) {
    this.activeInteraction = 'MULTI_CHAT';
    c1.physics.isFacingRight = c1.physics.x < c2.physics.x;
    c2.physics.isFacingRight = c2.physics.x < c1.physics.x;

    let line1 = `${c1.shell.shortName || c1.shell.name}: "Hey ${c2.shell.shortName || c2.shell.name}! How is your coding session going?"`;
    let line2 = `${c2.shell.shortName || c2.shell.name}: "Super smooth! The workspace is looking gorgeous!"`;

    const pair = [c1.shell.id, c2.shell.id].sort().join('+');
    if (pair.includes('luffy') && pair.includes('zoro')) {
      line1 = `Luffy: "Zoro! I smell an adventure on the right screen edge!"`;
      line2 = `Zoro: "That's just the Windows desktop, Luffy. Don't get lost."`;
    } else if (pair.includes('luffy') && pair.includes('sanji')) {
      line1 = `Luffy: "SANJI! MEAT! When is dinner ready?!"`;
      line2 = `Sanji: "In five minutes! Keep your hands off the keyboard, idiot!"`;
    } else if (pair.includes('draco') && pair.includes('harry')) {
      line1 = `Draco: "Honestly, Potter, how did you even compile that without a syntax error?"`;
      line2 = `Harry: "Keep talking, Malfoy—I'm still beating you to the Golden Snitch!"`;
    } else if (pair.includes('orbi_pink') && pair.includes('orbi_navy')) {
      line1 = `Orbi Pink: "Telemetry link steady, Navy! Ready for another orbital loop?"`;
      line2 = `Orbi Navy: "Signal 100%, Pink—monitoring the taskbar together."`;
    } else if (pair.includes('antigravity')) {
      line1 = `Antigravity: "Orbital gravity trajectory stable. Swarm synchronized."`;
      line2 = `${c2.shell.shortName || c2.shell.name}: "Feels like we're floating among the cosmos!"`;
    }

    if (this.overlayApp) {
      if (typeof this.overlayApp.dispatchDialogue === 'function') {
        this.overlayApp.dispatchDialogue(line1, true, { author: c1.shell.shortName || c1.shell.name, zIndex: 1010, autonomous: true }, c1.id);
      } else if (this.overlayApp.speechBubble && !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible) {
        this.focusCompanion(c1.id);
        this.overlayApp.speechBubble.show(line1, true, { author: c1.shell.shortName || c1.shell.name, zIndex: 1010 });
      }
      if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
        const midX = (NeighborController.center(c1.physics) + NeighborController.center(c2.physics)) / 2;
        const midY = Math.min(c1.physics.y, c2.physics.y);
        this.overlayApp.speechBubble.updatePosition(midX, midY, false, { zIndex: 1010 });
      }

      const replyTimer = setTimeout(() => {
        if (this.overlayApp) {
          if (typeof this.overlayApp.dispatchDialogue === 'function') {
            this.overlayApp.dispatchDialogue(line2, true, { author: c2.shell.shortName || c2.shell.name, zIndex: 1020, offsetX: 20, autonomous: true }, c2.id);
          } else if (this.overlayApp.speechBubble && !(this.overlayApp.actionDock && this.overlayApp.actionDock.isVisible) && !this.overlayApp.isTalkBarVisible) {
            this.focusCompanion(c2.id);
            this.overlayApp.speechBubble.show(line2, true, { author: c2.shell.shortName || c2.shell.name, zIndex: 1020, offsetX: 20 });
          }
          if (this.overlayApp.speechBubble && this.overlayApp.speechBubble.isVisible) {
            const midX = (NeighborController.center(c1.physics) + NeighborController.center(c2.physics)) / 2;
            const midY = Math.min(c1.physics.y, c2.physics.y);
            this.overlayApp.speechBubble.updatePosition(midX, midY, false, { zIndex: 1020, offsetX: 20 });
          }
        }
      }, 2400);
      if (replyTimer && typeof replyTimer.unref === 'function') {
        replyTimer.unref();
      }
    }
  }

  setFps(fps) {
    this.companions.forEach(comp => comp.physics.setFps(fps));
    if (this.overlayApp && this.overlayApp.heartbeatClock && typeof this.overlayApp.heartbeatClock.setStratumHz === 'function') {
      this.overlayApp.heartbeatClock.setStratumHz('KINEMATICS', fps);
    }
  }

  setScale(scale) {
    this.companions.forEach(comp => comp.applyScale(this.overlayApp?.shellSizes?.get(comp.id) ?? scale));
  }

  setPaceFactor(pace) {
    this.companions.forEach(comp => {
      if (comp.physics && typeof comp.physics.setPaceFactor === 'function') {
        comp.physics.setPaceFactor(pace);
      }
    });
  }

  setCadence(cadence) {
    this.companions.forEach(comp => {
      if (typeof comp.setCadence === 'function') {
        comp.setCadence(cadence);
      }
    });
  }

  applyPhysicsSettings(settings = {}) {
    this.companions.forEach(comp => {
      if (!comp || !comp.physics) return;
      const p = comp.physics;
      const archGrav = (p.archetype && p.archetype.gravityFactor) ? p.archetype.gravityFactor : 1.0;
      if (settings.gravity !== undefined) {
        p.gravity = Math.max(0.05, Number(settings.gravity) || 0.85) * archGrav;
      }
      if (settings.bounce_factor !== undefined) {
        p.bounceFactor = Math.max(0, Math.min(1.0, Number(settings.bounce_factor)));
      }
      if (settings.friction !== undefined) {
        p.groundFriction = Math.max(0.1, Math.min(1.0, Number(settings.friction)));
      }
      if (settings.wall_climb_enabled !== undefined) {
        p.wallClimbEnabled = Boolean(settings.wall_climb_enabled);
        if (!p.wallClimbEnabled && p.state === PhysicsState.CLIMBING_WALL) {
          const isLuffy = (typeof p._usesBalloonDrop === 'function' && p._usesBalloonDrop()) || (
            p.assetDir === 'luffy' || p.shellId === 'luffy' || p.shellId === 'luffy_shimeji' ||
            p.assetDir === 'ignis' || p.shellId === 'ignis' || p.shellId === 'ignis_shimeji' ||
            p.assetDir === 'draco' || p.shellId === 'draco' || p.shellId === 'draco_shimeji' ||
            p.assetDir === 'draco_24fps' || p.shellId === 'draco_24fps' || p.shellId === 'draco_24fps_shimeji' ||
            p.assetDir === 'harry' || p.shellId === 'harry' || p.shellId === 'harry_shimeji' ||
            p.assetDir === 'kaori' || p.shellId === 'kaori' || p.shellId === 'kaori_shimeji' ||
            p.assetDir === 'korra' || p.shellId === 'korra' || p.shellId === 'korra_shimeji' ||
            p.assetDir === 'knight' || p.shellId === 'knight' || p.shellId === 'knight_shimeji' || p.shellId === 'retro_knight'
          );
          p.currentFallbackGif = isLuffy ? 'balloon.gif' : 'fall.gif';
          p.setState(isLuffy ? PhysicsState.BALLOON : PhysicsState.FALL);
        }
      }
      if (settings.ceiling_walk_enabled !== undefined) {
        p.ceilingWalkEnabled = Boolean(settings.ceiling_walk_enabled);
        if (!p.ceilingWalkEnabled && p.state === PhysicsState.CEILING_CRAWL) {
          const isLuffy = (typeof p._usesBalloonDrop === 'function' && p._usesBalloonDrop()) || (
            p.assetDir === 'luffy' || p.shellId === 'luffy' || p.shellId === 'luffy_shimeji' ||
            p.assetDir === 'ignis' || p.shellId === 'ignis' || p.shellId === 'ignis_shimeji' ||
            p.assetDir === 'draco' || p.shellId === 'draco' || p.shellId === 'draco_shimeji' ||
            p.assetDir === 'draco_24fps' || p.shellId === 'draco_24fps' || p.shellId === 'draco_24fps_shimeji' ||
            p.assetDir === 'harry' || p.shellId === 'harry' || p.shellId === 'harry_shimeji' ||
            p.assetDir === 'kaori' || p.shellId === 'kaori' || p.shellId === 'kaori_shimeji' ||
            p.assetDir === 'korra' || p.shellId === 'korra' || p.shellId === 'korra_shimeji' ||
            p.assetDir === 'knight' || p.shellId === 'knight' || p.shellId === 'knight_shimeji' || p.shellId === 'retro_knight'
          );
          p.currentFallbackGif = isLuffy ? 'balloon.gif' : 'fall.gif';
          p.setState(isLuffy ? PhysicsState.BALLOON : PhysicsState.FALL);
        }
      }
      if (settings.wall_jump_acrobatics_enabled !== undefined) {
        p.wallJumpAcrobaticsEnabled = Boolean(settings.wall_jump_acrobatics_enabled);
      }
      if (settings.is_docked !== undefined) {
        const wasPinned = p.isPinned;
        p.isPinned = Boolean(settings.is_docked);
        if (wasPinned && !p.isPinned) p.resumeAfterUnpin?.();
        if (p.isPinned && p.surfaceRoute) p.setState(PhysicsState.IDLE);
      }
      p.setTravelSettings?.(settings);
    });
    if (settings.draco_harry_sync_enabled !== undefined) {
      this.dracoHarrySyncEnabled = Boolean(settings.draco_harry_sync_enabled);
    }
    if (settings.wall_jump_acrobatics_enabled !== undefined) {
      this.wallJumpAcrobaticsEnabled = Boolean(settings.wall_jump_acrobatics_enabled);
    }
    this.stories.configure(settings);
    if (settings.type_along !== undefined) this.typing.configure(settings.type_along);
    if (settings.proximity_interactions_enabled !== undefined) {
      this.proximityInteractionsEnabled = Boolean(settings.proximity_interactions_enabled);
    }
    if (settings.lighting_enabled !== undefined) {
      this.setLightingEnabled(settings.lighting_enabled);
    }
  }

  checkItemForaging(itemsList = null) {
    if (!this.overlayApp || this.overlayApp.physicalDirector?.settings.physical_behavior==='still') return;
    const items = itemsList || (this.overlayApp.itemSpawner ? this.overlayApp.itemSpawner.getActiveItems() : []);
    if (!items || items.length === 0) return;

    const companions = Array.from(this.companions.values()).filter(c =>
      c.physics && !c._scene && !c._pairSession && !c._typing &&
      !c.physics.surfaceRoute && !c.physics.behaviorReserved &&
      !c.physics.isPinned &&
      !c.physics.isSnoozed &&
      !c.physics.isAttentiveHold &&
      !(typeof c.isAttentiveHoldActive === 'function' && c.isAttentiveHoldActive()) &&
      !c.physics.isDeploymentDrop &&
      !(c.physics.customActionHoldRemainingMs > 0) &&
      c.physics.state !== 'sleep' &&
      c.physics.state !== 'balloon' &&
      c.physics.state !== 'fall' &&
      c.physics.state !== 'ball' &&
      c.physics.state !== 'thrown' &&
      !c.physics.isDragging
    );
    if (companions.length === 0) return;

    for (const item of items) {
      if (item.state === 'claimed' || item.state === 'expired') continue;

      // Check arrival at item (within 45px)
      const converged = [];
      for (const comp of companions) {
        if (comp.physics.customActionHoldRemainingMs > 0) continue;
        const dx = Math.abs(comp.physics.x - item.x);
        const dy = Math.abs(comp.physics.y - item.y);
        if (dx <= 48 && dy <= 72) {
          converged.push(comp);
        }
      }

      // 1. Contested scuffle if 2 or more shells arrive simultaneously
      if (converged.length >= 2) {
        this.resolveContestedScuffle(item, converged);
        continue;
      }

      // 2. Uncontested claim if single shell arrives
      if (converged.length === 1) {
        this.resolveUncontestedClaim(item, converged[0]);
        continue;
      }

      // 3. Sprint / race toward active item (World AI arbitrates roles when 3+ companions are active)
      const director = (this.overlayApp && this.overlayApp.worldAiDirector) ? this.overlayApp.worldAiDirector : null;
      const roleMap = (director && companions.length >= 3 && typeof director.arbitrateItemForaging === 'function')
        ? director.arbitrateItemForaging(item, companions)
        : null;

      for (const comp of companions) {
        if (comp.physics.customActionHoldRemainingMs > 0) continue;
        const dx = item.x - comp.physics.x;
        const dist = Math.abs(dx);
        const assignedRole = roleMap ? roleMap.get(comp.id) : null;
        if (assignedRole === 'SPECTATOR') {
          comp.physics.isFacingRight = (dx > 0);
          continue;
        }
        if (dist <= 1600) {
          comp.physics.isFacingRight = (dx > 0);
          const pace = comp.physics.paceFactor || 1.0;
          const sprintSpeed = Math.min(6.5, 4.2 * pace);
          comp.physics.vx = (dx > 0 ? 1 : -1) * sprintSpeed;

          if (comp.physics.state === (PhysicsState ? PhysicsState.IDLE : 'idle') ||
              comp.physics.state === (PhysicsState ? PhysicsState.WALK : 'walk')) {
            comp.physics.setState(PhysicsState ? PhysicsState.RUN : 'run');
          }

          if (dist > 220 && Math.random() < 0.08 && comp.physics.y >= comp.physics.floorY - 10) {
            comp.physics.triggerAction('jump');
          }
        }
      }
    }
  }

  resolveContestedScuffle(item, contenders) {
    if (!item || item.state === 'claimed') return;

    // Trigger visual clash starburst effect at collision point
    if (this.overlayApp && typeof this.overlayApp.triggerScuffleEffect === 'function') {
      this.overlayApp.triggerScuffleEffect(item.x, item.y);
    }

    // Determine winner & runner-up with slight archetype weighting
    contenders.sort((a, b) => {
      const aBonus = (a.physics.archetype && a.physics.archetype.id === 'HYPERACTIVE') ? 0.35 : 0;
      const bBonus = (b.physics.archetype && b.physics.archetype.id === 'HYPERACTIVE') ? 0.35 : 0;
      return (Math.random() + bBonus) - (Math.random() + aBonus);
    });

    const winner = contenders[0];
    const runnerUp = contenders[1];

    winner.physics.vy = -3.5;
    runnerUp.physics.vy = -2.5;
    runnerUp.physics.vx = (runnerUp.physics.x > winner.physics.x) ? 3.5 : -3.5;

    if (this.overlayApp && this.overlayApp.itemSpawner) {
      this.overlayApp.itemSpawner.claimItem(item.id, winner.id);
    }

    // Winner celebratory feast / cheer
    if (item.type === 'meat' || winner.shell.assetDir === 'luffy') {
      winner.physics.triggerAction('meat_feast');
      if (winner.physics.customActionHoldRemainingMs > 0) {
        winner.physics.vy = 0;
      }
    } else {
      winner.physics.triggerAction('cheer');
    }

    // Runner-up reaction: defeat / pout
    runnerUp.physics.triggerAction('sit');

    // Rivalry banter (zero raw emojis, zero raw SVG markup)
    let clashBanter = '';
    const pair = [winner.shell.id, runnerUp.shell.id].sort().join('+');
    if (pair.includes('luffy') && pair.includes('zoro')) {
      clashBanter = (winner.shell.id.includes('luffy'))
        ? 'Luffy: "SHISHISHI! The meat is MINE, Zoro!" · Zoro: "Damn rubber captain... always first to food!"'
        : 'Zoro: "Too slow, Luffy! Three-sword style snag!" · Luffy: "NOOO! Zoro give it back!! Meat!!"';
    } else if (pair.includes('draco') && pair.includes('harry')) {
      clashBanter = (winner.shell.id.includes('harry'))
        ? 'Harry: "Accio! Faster than a Golden Snitch, Malfoy!" · Draco: "You cheat, Potter! My father will hear of this!"'
        : 'Draco: "Flick and swish! Slytherin claims the prize, Scarhead!" · Harry: "Nice reflexes, Draco... I\'ll get the next one!"';
    } else if (pair.includes('jinx') && pair.includes('vi')) {
      clashBanter = 'Jinx: "Haha! You snooze you lose, fat hands!" · Vi: "Watch it, powder-keg!"';
    } else {
      clashBanter = `${winner.shell.shortName || winner.shell.name} won the scuffle against ${runnerUp.shell.shortName || runnerUp.shell.name} and claimed the ${item.name}!`;
    }

    if (this.overlayApp && typeof this.overlayApp.dispatchDialogue === 'function') {
      this.overlayApp.dispatchDialogue(clashBanter, true, { author: winner.shell.shortName || winner.shell.name, autonomous: true }, winner.id);
    }

    // Update persistent stats
    if (this.overlayApp && typeof this.overlayApp.recordItemClaim === 'function') {
      this.overlayApp.recordItemClaim(winner.id, item.type, runnerUp.id);
    }
  }

  resolveUncontestedClaim(item, claimant) {
    if (!item || item.state === 'claimed') return;

    if (this.overlayApp && this.overlayApp.itemSpawner) {
      this.overlayApp.itemSpawner.claimItem(item.id, claimant.id);
    }

    if (item.type === 'meat' || claimant.shell.assetDir === 'luffy') {
      claimant.physics.triggerAction('meat_feast');
    } else {
      claimant.physics.triggerAction('cheer');
    }

    const claimText = `${claimant.shell.shortName || claimant.shell.name} claimed the ${item.name}!`;
    if (this.overlayApp && typeof this.overlayApp.dispatchDialogue === 'function') {
      this.overlayApp.dispatchDialogue(claimText, false, { author: claimant.shell.shortName || claimant.shell.name, autonomous: true }, claimant.id);
    }

    if (this.overlayApp && typeof this.overlayApp.recordItemClaim === 'function') {
      this.overlayApp.recordItemClaim(claimant.id, item.type, null);
    }
  }

  triggerActionAll(action) {
    this.companions.forEach(comp => comp.physics.triggerAction(action));
  }

  destroy() {
    if (this._greetingTimers && this._greetingTimers.size > 0) {
      this._greetingTimers.forEach(t => clearTimeout(t));
      this._greetingTimers.clear();
    }
    if (this._groupTimers && this._groupTimers.size > 0) {
      this._groupTimers.forEach(t => clearTimeout(t));
      this._groupTimers.clear();
    }
    if (this.proximityInterval) {
      clearInterval(this.proximityInterval);
      this.proximityInterval = null;
    }
    if (this.overlayApp) {
      if (this.overlayApp.heartbeatClock && typeof this.overlayApp.heartbeatClock.stop === 'function') {
        this.overlayApp.heartbeatClock.stop();
      }
      if (this.overlayApp.sensoryRegistry && typeof this.overlayApp.sensoryRegistry.destroy === 'function') {
        this.overlayApp.sensoryRegistry.destroy();
      }
      if (this.overlayApp.itemSpawner) {
        if (typeof this.overlayApp.itemSpawner.stopAutoSpawns === 'function') {
          this.overlayApp.itemSpawner.stopAutoSpawns();
        }
        if (typeof this.overlayApp.itemSpawner.stopSimulation === 'function') {
          this.overlayApp.itemSpawner.stopSimulation();
        }
      }
    }
    this.companions.forEach(comp => comp.destroy());
    this.pendingDeployments.clear();
    this.companions.clear();
  }
}

/**
 * Main OverlayApp orchestrator
 */
class OverlayApp {
  constructor() {
    this.currentShellId = 'ghostshell_shimeji';
    this.currentTheme = 'GOOGLE_LIGHT';
    this.currentFps = 24;
    this.shellSizes = new OverlaySizes();
    this.currentScale = this.shellSizes.defaultScale;
    this.currentPaceFactor = 1.0;
    this.currentGravity = 0.85;
    this.currentBounceFactor = 0.40;
    this.currentFriction = 0.90;
    this.wallClimbEnabled = true;
    this.ceilingWalkEnabled = true;
    this.windowSensingEnabled = true;
    this.autoWindowVisits = true;
    this.lightingEnabled = true;
    this.shellLightingOverrides = {};
    this.isDocked = false;
    this.currentCadence = 'Bal';
    this.muteLevel = 'BALANCED';
    this.isMuted = false;
    this.isTalkBarVisible = false;
    this.chatDisplayMode = 'show chat notification bubble';
    this.hideChatBubble = false;
    this.hoverModalEnabled = true;
    this.doNotDisturb = false;
    this.isLiveShareActive = false;
    this.isClipRecording = false;
    this._chatRequest = null;
    this._visionRequest = null;
    this._liveSession = null;
    this.currentFloorOffset = 0;
    this.displayTopology = null;
    this.taskbarAutoHide = false;
    this._lastCursorTrackTime = 0;
    this._lastCursorVelocity = { vx: 0, vy: 0 };
    this._lastProximityCheckAtMs = 0;

    // 0. Initialize 1.0 Core Consciousness Blackboard, Resource Governor, Permissions, Sensory Modalities & Heartbeat Clock
    this.worldBlackboard = (ConsciousnessModule && ConsciousnessModule.WorldBlackboard)
      ? new ConsciousnessModule.WorldBlackboard({ eventCapacity: 256 })
      : null;

    this.resourceGovernor = (ResourceGovernorModule && ResourceGovernorModule.ResourcePriorityGovernor)
      ? new ResourceGovernorModule.ResourcePriorityGovernor({ profileId: 'CLEAN' })
      : null;

    this.permissionGate = (PermissionGateModule && PermissionGateModule.PermissionGate)
      ? new PermissionGateModule.PermissionGate()
      : null;

    this.sensoryRegistry = (SensoryModalityModule && SensoryModalityModule.SensoryModalityRegistry)
      ? new SensoryModalityModule.SensoryModalityRegistry({
        permissionGate: this.permissionGate,
        governor: this.resourceGovernor,
        worldBlackboard: this.worldBlackboard,
        captureScreenFn: async (opts) => {
          if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.captureScreenThumbnail === 'function') {
            const res = await window.ghostShellApi.captureScreenThumbnail(opts);
            if (res && typeof res === 'object') {
              if (res.success === false && res.errorCode) {
                const capErr = new Error(res.error || `Capture blocked (${res.errorCode})`);
                capErr.code = res.errorCode;
                throw capErr;
              }
              return typeof res.data === 'string' ? res.data : null;
            }
            return typeof res === 'string' ? res : null;
          }
          return null;
        }
      })
      : null;

    this.heartbeatClock = (HeartbeatClockModule && HeartbeatClockModule.HeartbeatClock)
      ? new HeartbeatClockModule.HeartbeatClock({ kinematicsHz: this.currentFps })
      : null;

    // 1. Initialize Multi-Companion Coordinator
    this.companionManager = new MultiCompanionManager(this);
    if (typeof window !== 'undefined') window.addEventListener?.('input', e => {
      if (e.isTrusted && e.inputType && e.target?.type !== 'password') {
        if (e.inputType === 'insertText') globalThis.Growth?.earn(this.companionManager.getActiveCompanion()?.shell, 'typing');
        if (this.physicalDirector) this.physicalDirector.typeUntil=this.physicalDirector.now+1.6;
        this.companionManager.typing.activity({local:true});
      }
    });

    this.worldAiDirector = (WorldAiDirectorModule && WorldAiDirectorModule.WorldAiDirector)
      ? new WorldAiDirectorModule.WorldAiDirector({
        worldBlackboard: this.worldBlackboard,
        governor: this.resourceGovernor,
        heartbeatClock: this.heartbeatClock,
        baseSpawnIntervalMs: 3600000,
        spawnJitterRatio: 0.25,
        maxConcurrentItems: 1,
        deferInitialSpawn: true
      })
      : null;

    this.cardStore = OverlayCharacterCardStoreClass
      ? new OverlayCharacterCardStoreClass(this)
      : null;

    // 2. Initialize Components
    this.speechBubble = SpeechBubbleClass ? new SpeechBubbleClass({
      container: (typeof document !== 'undefined') ? document.getElementById('speechBubbleContainer') : null,
      zIndex: 2400,
      onShow: () => {
        const preserveDock = Boolean(this.speechBubble && this.speechBubble.isWingOpen);
        const preserveTalk = Boolean(this.speechBubble && this.speechBubble.isChatOpen);
        this.arbitrateVisibility('speechBubble', {
          preserveActionDock: preserveDock,
          preserveTalkBar: preserveTalk
        });
        if (typeof this.setPassThrough === 'function') {
          this.setPassThrough(false);
        }
        const active = this.companionManager.getActiveCompanion();
        if (active) active.onBubbleShown();
        if (this.actionDock && typeof this.actionDock.setUnreadCount === 'function') {
          this.actionDock.setUnreadCount(0);
        } else if (this.actionDock && typeof this.actionDock.setUnreadState === 'function') {
          this.actionDock.setUnreadState(false);
        }
      },
      onDismiss: () => {
        if (this.talkBar?.replyContext) this.talkBar.setReplyContext(null);
        if (this.speechBubble) {
          this.speechBubble.isChatOpen = false;
          this.speechBubble.isWingOpen = false;
          this.speechBubble.isVariantB = false;
        }
        const active = this.companionManager.getActiveCompanion();
        if (active) active.onBubbleDismissed();
        this.arbitrateVisibility('none');
        if (active && active.physics) {
          this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
        }
      },
      onReply: (ctx) => {
        if (this.actionDock && this.actionDock.isVisible) {
          this.actionDock.hide();
        }
        if (this.speechBubble) {
          this.speechBubble.setWingOpen?.(false);
          this.speechBubble.setChatPaired?.(true);
        }
        this.showTalkBar(true, { keepSpeechBubble: true });
        if (this.talkBar && typeof this.talkBar.setReplyContext === 'function') {
          this.talkBar.setReplyContext(ctx);
        }
        const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
        if (active && active.physics) {
          this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
        }
      },
      onQuickReply: (promptText) => {
        this.handleUserWhisper(promptText, false);
      },
      onLayoutRequest: () => {
        const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
        if (active && active.physics) {
          this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
        }
      }
    }) : null;

    this.actionDock = ActionDockClass ? new ActionDockClass({
      container: (typeof document !== 'undefined') ? document.getElementById('actionDockContainer') : null,
      isExpanded: false,
      isVisible: false,
      isRightWing: false,
      scale: this.currentScale,
      themeMode: this.currentTheme,
      fpsIdx: 2, // 90 FPS
      onAction: (action) => this.handleQuickAction(action),
      onVisionAction: (vAct) => this.handleVisionTileAction(vAct),
      onScalePresetChange: (targetScale) => this.applyScalePreset(targetScale),
      onFpsChange: (fps) => {
        this.currentFps = fps;
        this.companionManager.setFps(fps);
      },
      onCadenceChange: (cadence) => this.handleCadenceChange(cadence),
      onPaceChange: (pace) => this.handlePaceChange(pace),
      onDismiss: () => this.dismissActiveShell(),
      onToggleChat: () => {
        const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
        if (active && active.unreadCount > 0) {
          active.onBadgeClick();
          return;
        }
        if (this.actionDock) {
          this.actionDock.hide();
        }
        const pairExistingBubble = Boolean(this.speechBubble && this.speechBubble.isVisible);
        if (pairExistingBubble && this.speechBubble) {
          this.speechBubble.setWingOpen?.(false);
          this.speechBubble.setChatPaired?.(true);
        }
        this.showTalkBar(true, { keepSpeechBubble: pairExistingBubble });
      },
      onVisionScan: () => this.triggerVisionScan(),
      onOpenSettings: () => this.notifyDashboard({ type: 'open-tab', tab: 'tab-settings' }),
      onToggleTrueAi: () => this.toggleTrueAiMode(),
      onToggleTrueAiAdaptive: (enabled) => this.setTrueAiAdaptiveMode(enabled),
      onSetTrueAiCadence: (seconds) => this.setTrueAiCadence(seconds),
      onSpawnItem: (type) => this.spawnItem(type),
      onExpandChange: (_, mode) => {
        if (mode !== 'vision' && this.isClipRecording) this._cancelVisionRequest();
        const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
        if (active && active.physics) {
          this.updateAttachedUI(active.physics.x, active.physics.y, active.physics.isDragging);
        }
      },
      onVisibilityChange: (visible) => {
        if (visible) {
          this.arbitrateVisibility('actionDock', {
            preserveSpeechBubble: Boolean(this.speechBubble && this.speechBubble.isWingOpen)
          });
        } else {
          if (this.isClipRecording) this._cancelVisionRequest();
          if (this.speechBubble && this.speechBubble.isWingOpen) {
            this.speechBubble.setWingOpen?.(false);
            this.speechBubble.isVariantB = false;
          }
          this.arbitrateVisibility('none');
        }
      }
    }) : null;

    this.talkBar = TalkBarClass ? new TalkBarClass({
      container: (typeof document !== 'undefined') ? document.getElementById('talkBarContainer') : null,
      characterName: 'Luffy',
      cadence: this.currentCadence,
      onCadenceChange: (cadence) => this.handleCadenceChange(cadence),
      onSendMessage: (text, vision, attachment) => this.handleUserWhisper(text, vision, attachment),
      onStopGeneration: () => this.stopGeneration(),
      onSlashCommand: (rawCmd) => this.handleSlashCommand(rawCmd),
      onDismiss: () => this.closeAllChromeToIdle(),
      onHeightChange: () => {
        const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
        if (active && active.physics) {
          this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
        }
      },
      onVisionToggle: (attached) => {
        if (attached && this.permissionGate && this.permissionGate.privacyShieldPaused) {
          if (this.talkBar) {
            this.talkBar.clearAttachment();
            this.talkBar.render();
          }
          if (this.speechBubble) {
            this.speechBubble.show('Privacy Shutter is active — screen perception paused.', true, { author: 'Privacy Gate' });
          }
          return;
        }
        if (attached && this.speechBubble && !this.isTalkBarVisible) {
          this.speechBubble.show('Screen Vision perception linked. Workspace context active.', true);
        }
      },
      onExpandChange: () => {
        const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
        if (active && active.physics) {
          this.updateAttachedUI(active.physics.x, active.physics.y, active.physics.isDragging);
        }
      },
      onVisibilityChange: (visible) => {
        if (visible) {
          this.arbitrateVisibility('talkBar', {
            preserveSpeechBubble: Boolean(this.speechBubble && this.speechBubble.isChatOpen)
          });
        } else {
          if (this.speechBubble && this.speechBubble.isChatOpen) {
            this.speechBubble.setChatPaired?.(false);
          }
          if ((!this.actionDock || !this.actionDock.isVisible) && (!this.speechBubble || !this.speechBubble.isVisible)) {
            this.arbitrateVisibility('none');
          } else {
            this.arbitrateVisibility('none');
          }
        }
      }
    }) : null;

    this.contextMenu = OverlayContextMenuClass ? new OverlayContextMenuClass(this) : null;
    this.dragCloseTargetEl = (typeof document !== 'undefined') ? document.getElementById('dragCloseTarget') : null;
    this.isOverDragCloseTarget = false;

    // 3. Initialize Autonomous True AI Mode Engine (OODA Loop & Budget Circuit Breakers)
    this.trueAiEngine = TrueAiEngineClass ? new TrueAiEngineClass(this, {
      cadenceSeconds: 10,
      maxRequestsPerHour: 20,
      maxTokensPerDay: 200000
    }) : null;

    // 4. Initialize Persistent Stats & Desktop Item Spawner
    this.itemStats = {
      global: {
        coinsCollected: 0,
        meatCollected: 0,
        foodCollected: 0,
        totalItems: 0,
        totalFights: 0
      },
      by_shell: {}
    };

    this.itemSpawner = ItemSpawnerClass ? new ItemSpawnerClass(this, {
      container: (typeof document !== 'undefined') ? (document.getElementById('itemsContainer') || document.getElementById('overlayRoot') || document.body) : null,
      onItemLanded: (item) => {
        if (this.companionManager) {
          this.companionManager.checkItemForaging([item]);
        }
      },
      isAutoSpawnEnabled: true,
      spawnIntervalSec: 3600,
      spawnerMode: this.worldAiDirector ? 'WORLD_AI' : 'FIXED_INTERVAL',
      useExternalHeartbeat: Boolean(this.heartbeatClock),
      lightingEnabled: this.lightingEnabled
    }) : null;

    this._registerHeartbeatStrata();
  }

  _registerHeartbeatStrata() {
    if (!this.heartbeatClock) return;
    const Stratum = (HeartbeatClockModule && HeartbeatClockModule.HeartbeatStratum) || {
      KINEMATICS: 'KINEMATICS',
      SENSORY_SPATIAL: 'SENSORY_SPATIAL',
      CONSCIOUSNESS: 'CONSCIOUSNESS',
      WORLD_DIRECTOR: 'WORLD_DIRECTOR'
    };

    // Stratum 0: KINEMATICS (Clean 24 Hz default, 12 Hz dormant)
    this.heartbeatClock.subscribe(Stratum.KINEMATICS, 'companions_kinematics', (tick) => {
      if (!this.companionManager || !this.companionManager.companions) return;
      const dtSec = (tick && typeof tick === 'object') ? tick.dtSec : tick;
      this.physicalDirector?.tick(dtSec);
      this.companionManager.stories?.tick(dtSec);
      this.companionManager.typing?.tick();
      if (!this.resourceGovernor || this.resourceGovernor.isChannelActive('swarm_choreography')) {
        const director = this.physicalDirector;
        if (!director?.enabled || (!director.focused && !director.typing && director.settings.social_encounters !== 'off'
            && director.settings.physical_behavior !== 'still')) this.companionManager.encounters?.tick(dtSec);
      }
      if (OverlayPairs && this.companionManager.companions.values) OverlayPairs.tick(this.companionManager, dtSec);
      this.companionManager.companions.forEach((comp) => {
        if (comp && !comp._scene && comp.physics && comp.physics.isRunning && comp.physics.isExternallyDriven) {
          comp.physics.tick(dtSec);
        }
      });
    }, { priority: 100 });

    this.heartbeatClock.subscribe(Stratum.KINEMATICS, 'item_spawner_kinematics', () => {
      if (this.itemSpawner && this.itemSpawner.items && this.itemSpawner.items.size > 0) {
        this.itemSpawner.tick();
      }
    }, { priority: 85 });

    // Stratum 1: SENSORY_SPATIAL (4 Hz spatial blackboard, proximity & foraging)
    this.heartbeatClock.subscribe(Stratum.SENSORY_SPATIAL, 'spatial_blackboard_sync', (tick, fallbackNowMs) => {
      const nowMs = (tick && typeof tick === 'object' && tick.nowMs !== undefined)
        ? tick.nowMs
        : (fallbackNowMs !== undefined ? fallbackNowMs : performance.now());
      if (this.physicalDirector?.enabled) this.physicalDirector.observe?.();
      else this._maybeVisitWindow(nowMs);
      if (this.worldBlackboard && typeof this.worldBlackboard.updateSpatial === 'function') {
        const winW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1920;
        const winH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1080;
        const shellPositions = [];
        if (this.companionManager && this.companionManager.companions) {
          this.companionManager.companions.forEach((c) => {
            if (c && c.physics) {
              shellPositions.push({ id: c.id, x: Math.round(c.physics.x), y: Math.round(c.physics.y), state: c.physics.state });
            }
          });
        }
        this.worldBlackboard.updateSpatial({
          cursorX: this._lastPointerPos ? this._lastPointerPos.x : null,
          cursorY: this._lastPointerPos ? this._lastPointerPos.y : null,
          cursorVx: this._lastCursorVelocity ? this._lastCursorVelocity.vx : 0,
          cursorVy: this._lastCursorVelocity ? this._lastCursorVelocity.vy : 0,
          screenWidth: winW,
          screenHeight: winH,
          floorY: winH - 120 - (this.currentFloorOffset || 0),
          companions: shellPositions
        });
      }

      if (this.companionManager) {
        const allowSwarm = !this.resourceGovernor || this.resourceGovernor.isChannelActive('swarm_choreography');
        if (allowSwarm && this.physicalDirector?.settings.social_encounters !== 'off' &&
            this.physicalDirector?.settings.physical_behavior !== 'still' && (!this._lastProximityCheckAtMs || (nowMs - this._lastProximityCheckAtMs >= 500))) {
          this._lastProximityCheckAtMs = nowMs;
          this.companionManager.checkProximityInteraction();
        }
        if(this.physicalDirector?.settings.physical_behavior!=='still')this.companionManager.checkItemForaging();
      }
    }, { priority: 90 });

    // Stratum 2: CONSCIOUSNESS (1 Hz drive homeostasis & Resource Governor pressure monitor)
    this.heartbeatClock.subscribe(Stratum.CONSCIOUSNESS, 'consciousness_homeostasis', (tick) => {
      const dtSec = (tick && typeof tick === 'object' && typeof tick.dtSec === 'number') ? tick.dtSec : (typeof tick === 'number' ? tick : 1.0);
      const isDormant = Boolean(this.heartbeatClock && this.heartbeatClock.isDormant);
      if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach((comp) => {
          if (comp && comp.consciousness && typeof comp.consciousness.integrateHomeostasis === 'function') {
            comp.consciousness.integrateHomeostasis(dtSec, {
              isDormant,
              isZenMode: Boolean(this.companionManager.isZenMode),
              isSnoozed: Boolean(comp.physics && comp.physics.isSnoozed),
              swarmSize: this.companionManager.companions.size
            });
          }
        });
      }

      if (this.resourceGovernor && this.heartbeatClock) {
        const telem = this.heartbeatClock.getTelemetry();
        const kinP95 = (telem && telem.strata && telem.strata.KINEMATICS) ? telem.strata.KINEMATICS.p95CostMs : 0;
        const aiTelem = this.trueAiEngine ? this.trueAiEngine.getTelemetry() : null;
        this.resourceGovernor.evaluatePressure({
          frameOverheadMs: kinP95,
          cpuPct: 0,
          requestsThisHour: aiTelem ? (aiTelem.requestsThisHour || 0) : 0
        });
      }
    }, { priority: 80 });

    // Stratum 3: WORLD_DIRECTOR (0.2 Hz macro habitat phase, clean resource drops & telemetry broadcast)
    this.heartbeatClock.subscribe(Stratum.WORLD_DIRECTOR, 'world_ai_director_tick', (tick, fallbackNowMs) => {
      const nowMs = (tick && typeof tick === 'object' && tick.nowMs !== undefined)
        ? tick.nowMs
        : (fallbackNowMs !== undefined ? fallbackNowMs : performance.now());
      if (this.worldAiDirector && (!this.resourceGovernor || this.resourceGovernor.isChannelActive('world_ai'))) {
        const companions = this.companionManager ? Array.from(this.companionManager.companions.values()) : [];
        const activeItems = (this.itemSpawner && typeof this.itemSpawner.getActiveItems === 'function')
          ? this.itemSpawner.getActiveItems()
          : [];
        const avoidRects = [];
        if (this.lastAttachedDockCoords && this.actionDock && this.actionDock.isVisible) {
          avoidRects.push(this.lastAttachedDockCoords);
        }
        if (this.lastAttachedTalkBarCoords && this.isTalkBarVisible) {
          avoidRects.push(this.lastAttachedTalkBarCoords);
        }
        this.worldAiDirector.tick({
          nowMs,
          companions,
          activeItems,
          avoidRects,
          autoSpawnEnabled: Boolean(this.itemSpawner && this.itemSpawner.isAutoSpawnEnabled),
          onSpawnItem: (type, x, y) => this.spawnItem(type, x, y)
        });
      }
    }, { priority: 75 });
  }

  getEngineTelemetry() {
    const activeComp = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    return {
      fps: this.currentFps,
      heartbeat: (this.heartbeatClock && typeof this.heartbeatClock.getTelemetry === 'function')
        ? this.heartbeatClock.getTelemetry()
        : null,
      governor: (this.resourceGovernor && typeof this.resourceGovernor.getSnapshot === 'function')
        ? this.resourceGovernor.getSnapshot()
        : null,
      modalities: (this.sensoryRegistry && typeof this.sensoryRegistry.listModalities === 'function')
        ? this.sensoryRegistry.listModalities()
        : [],
      permissions: (this.permissionGate && typeof this.permissionGate.getSnapshot === 'function')
        ? this.permissionGate.getSnapshot()
        : null,
      worldAi: (this.worldAiDirector && typeof this.worldAiDirector.getSnapshot === 'function')
        ? this.worldAiDirector.getSnapshot()
        : null,
      behavior: this.physicalDirector?.snapshot(activeComp) ?? null,
      consciousness: (activeComp && activeComp.consciousness && typeof activeComp.consciousness.getSnapshot === 'function')
        ? activeComp.consciousness.getSnapshot()
        : null
    };
  }

  // Backwards compatibility getter for test assertions
  get physics() {
    const comp = this.companionManager.getActiveCompanion();
    return comp ? comp.physics : null;
  }

  /**
   * Spawns an interactive desktop item (Coin, Meat, Food)
   */
  spawnItem(itemType, x = null, y = null, options = {}) {
    if (!this.itemSpawner) return null;
    const item = this.itemSpawner.spawnItem(itemType, x, y, options);
    // Alert companions immediately to race toward spawned item
    if (this.companionManager && item) {
      this.companionManager.checkItemForaging([item]);
    }
    return item;
  }

  /**
   * Returns per-shell foraging and scuffle record
   */
  getShellStats(shellId) {
    if (!shellId) return null;
    const byShell = (this.itemStats && this.itemStats.by_shell) || {};
    return byShell[shellId] || {
      coinsCollected: 0,
      meatCollected: 0,
      foodCollected: 0,
      totalItems: 0,
      fightsWon: 0,
      fightsLost: 0,
      winRate: 0.0
    };
  }

  /**
   * Records item claim and updates persistent stats schema
   */
  recordItemClaim(winnerId, itemType, loserId = null) {
    if (!this.itemStats) {
      this.itemStats = {
        global: { coinsCollected: 0, meatCollected: 0, foodCollected: 0, totalItems: 0, totalFights: 0 },
        by_shell: {}
      };
    }
    if (!this.itemStats.global) {
      this.itemStats.global = { coinsCollected: 0, meatCollected: 0, foodCollected: 0, totalItems: 0, totalFights: 0 };
    }
    if (!this.itemStats.by_shell) {
      this.itemStats.by_shell = {};
    }

    const normType = ItemSpawnerClass ? ItemSpawnerClass.normalizeItemType(itemType) : itemType;

    // 1. Update Global Stats
    this.itemStats.global.totalItems = (this.itemStats.global.totalItems || 0) + 1;
    if (normType === 'coin') {
      this.itemStats.global.coinsCollected = (this.itemStats.global.coinsCollected || 0) + 1;
    } else if (normType === 'meat') {
      this.itemStats.global.meatCollected = (this.itemStats.global.meatCollected || 0) + 1;
    } else if (normType === 'food') {
      this.itemStats.global.foodCollected = (this.itemStats.global.foodCollected || 0) + 1;
    }

    if (loserId) {
      this.itemStats.global.totalFights = (this.itemStats.global.totalFights || 0) + 1;
    }

    // 2. Update Winner Stats
    if (winnerId) {
      globalThis.Growth?.earn(this.companionManager?.companions?.get(winnerId)?.shell, 'find');
      if (!this.itemStats.by_shell[winnerId]) {
        this.itemStats.by_shell[winnerId] = {
          coinsCollected: 0,
          meatCollected: 0,
          foodCollected: 0,
          totalItems: 0,
          fightsWon: 0,
          fightsLost: 0,
          winRate: 0.0
        };
      }
      const ws = this.itemStats.by_shell[winnerId];
      ws.totalItems = (ws.totalItems || 0) + 1;
      if (normType === 'coin') ws.coinsCollected = (ws.coinsCollected || 0) + 1;
      else if (normType === 'meat') ws.meatCollected = (ws.meatCollected || 0) + 1;
      else if (normType === 'food') ws.foodCollected = (ws.foodCollected || 0) + 1;

      if (loserId) {
        ws.fightsWon = (ws.fightsWon || 0) + 1;
      }
      const totalWfights = (ws.fightsWon || 0) + (ws.fightsLost || 0);
      ws.winRate = totalWfights > 0 ? (ws.fightsWon / totalWfights) : 0.0;
    }

    // 3. Update Loser Stats
    if (loserId) {
      if (!this.itemStats.by_shell[loserId]) {
        this.itemStats.by_shell[loserId] = {
          coinsCollected: 0,
          meatCollected: 0,
          foodCollected: 0,
          totalItems: 0,
          fightsWon: 0,
          fightsLost: 0,
          winRate: 0.0
        };
      }
      const ls = this.itemStats.by_shell[loserId];
      ls.fightsLost = (ls.fightsLost || 0) + 1;
      const totalLfights = (ls.fightsWon || 0) + (ls.fightsLost || 0);
      ls.winRate = totalLfights > 0 ? (ls.fightsWon / totalLfights) : 0.0;
    }

    // 4. Emit World Blackboard & Consciousness Events
    if (this.worldBlackboard && typeof this.worldBlackboard.emitEvent === 'function') {
      this.worldBlackboard.emitEvent('ITEM_CLAIMED', { winnerId, itemType: normType, loserId, contested: Boolean(loserId) });
    }
    if (this.companionManager && this.companionManager.companions) {
      const winComp = winnerId ? this.companionManager.companions.get(winnerId) : null;
      if (winComp && winComp.consciousness && typeof winComp.consciousness.feed === 'function') {
        winComp.consciousness.feed({
          type: 'ITEM_CLAIMED',
          origin: 'WORLD',
          summary: `Claimed ${normType}`,
          metadata: { itemType: normType, contested: Boolean(loserId) },
          salience: 0.85,
          valenceDelta: 0.25,
          arousalDelta: 0.12,
          drivesDelta: { appetite: -0.35, energy: 0.12, playfulness: 0.1 }
        });
      }
      const loseComp = loserId ? this.companionManager.companions.get(loserId) : null;
      if (loseComp && loseComp.consciousness && typeof loseComp.consciousness.feed === 'function') {
        loseComp.consciousness.feed({
          type: 'SCUFFLE_LOST',
          origin: 'WORLD',
          summary: `Lost scuffle for ${normType}`,
          metadata: { itemType: normType, winnerId },
          salience: 0.65,
          valenceDelta: -0.1,
          arousalDelta: 0.15,
          drivesDelta: { curiosity: 0.1, playfulness: 0.08 }
        });
      }
    }

    // 5. Save and Broadcast Stats
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ item_stats: this.itemStats });
      }
      if (typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({ type: 'item-stats-updated', item_stats: this.itemStats });
      }
    }
  }

  /**
   * Spawns animated clash particles & starburst effect during multi-shell scuffle
   */
  triggerScuffleEffect(x, y) {
    if (typeof document === 'undefined') return;
    const root = document.getElementById('overlayRoot') || document.body;
    if (!root) return;

    const effectEl = document.createElement('div');
    effectEl.className = `scuffle-clash-effect${this.lightingEnabled ? '' : ' lighting-disabled'}`;
    if (effectEl.classList && typeof effectEl.classList.toggle === 'function') {
      effectEl.classList.add('scuffle-clash-effect');
      effectEl.classList.toggle('lighting-disabled', !this.lightingEnabled);
    }
    effectEl.style.left = `${Math.round(x)}px`;
    effectEl.style.top = `${Math.round(y)}px`;

    effectEl.innerHTML = `
      <div class="scuffle-clash-star">${_appHudIcon('sparkles', 20, 'scuffle-svg-icon')}</div>
      <div class="scuffle-clash-dust" style="--tx: 28px; --ty: -20px;"></div>
      <div class="scuffle-clash-dust" style="--tx: -28px; --ty: -22px;"></div>
      <div class="scuffle-clash-dust" style="--tx: 12px; --ty: -36px;"></div>
      <div class="scuffle-clash-dust" style="--tx: -14px; --ty: 18px;"></div>
    `;

    root.appendChild(effectEl);
    const scuffleCleanup = setTimeout(() => {
      if (effectEl.parentNode) {
        effectEl.parentNode.removeChild(effectEl);
      }
    }, 850);
    if (scuffleCleanup && typeof scuffleCleanup.unref === 'function') {
      scuffleCleanup.unref();
    }
  }

  setDisplayTopology(topology) {
    this.displayTopology = (topology && Array.isArray(topology.monitors) && topology.monitors.length > 0)
      ? topology
      : null;
    if (this.companionManager && typeof this.companionManager.setDisplayTopology === 'function') {
      this.companionManager.setDisplayTopology(this.displayTopology, { taskbarAutoHide: this.taskbarAutoHide });
    }
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (active && active.physics) {
      this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
    }
  }

  getMonitorViewportBounds(mascotX, mascotY, mascotWidth, mascotHeight, options = {}) {
    const fallbackW = options.windowWidth || (typeof window !== 'undefined' ? window.innerWidth : 1920);
    const fallbackH = options.windowHeight || (typeof window !== 'undefined' ? window.innerHeight : 1080);
    if (
      options.windowWidth === undefined &&
      options.windowHeight === undefined &&
      this.displayTopology &&
      DisplayTopologyLib &&
      typeof DisplayTopologyLib.resolveMonitorForCompanion === 'function'
    ) {
      const mon = DisplayTopologyLib.resolveMonitorForCompanion(
        this.displayTopology,
        mascotX,
        mascotY,
        mascotWidth,
        mascotHeight
      );
      const wa = (mon && (mon.localWorkArea || mon.localBounds)) || null;
      if (wa && wa.width > 0 && wa.height > 0) {
        return {
          minX: wa.x,
          minY: wa.y,
          maxX: wa.x + wa.width,
          maxY: wa.y + wa.height,
          width: wa.width,
          height: wa.height
        };
      }
    }
    return {
      minX: 0,
      minY: 0,
      maxX: fallbackW,
      maxY: fallbackH,
      width: fallbackW,
      height: fallbackH
    };
  }

  // Resolve the monitor from the physics frame, then attach controls to its visible pixels.
  _attachmentBounds(x, y, options = {}) {
    const active = this.companionManager?.getActiveCompanion();
    const size = Math.max(8, Math.round(120 * this.currentScale));
    const width = options.mascotWidth || active?.physics?.width || size;
    const height = options.mascotHeight || active?.physics?.height || size;
    const vp = this.getMonitorViewportBounds(x, y, width, height, options);
    const bounds = active?.getVisibleBounds?.(x, y, width, height)
      ?? { left: x, right: x + width, top: y, bottom: y + height, centerX: x + width / 2 };
    const crown = options.headCrownOffsetPx ?? active?.getHeadCrownOffsetPx?.(height) ?? 0;
    return { ...bounds, crownY: y + Number(crown), vp };
  }

  calculateAttachedDockPosition(mascotX, mascotY, options = {}) {
    const { left, right, top, bottom, centerX, vp } = options.anchor || this._attachmentBounds(mascotX, mascotY, options);
    const gap = options.gap !== undefined ? options.gap : 10;

    const dockEl = options.dockEl || ((typeof document !== 'undefined') ? document.getElementById('actionDockWing') : null);
    const expandedMode = options.expandedMode !== undefined
      ? options.expandedMode
      : (options.isExpanded !== undefined
        ? (options.isExpanded ? 'controls' : null)
        : (this.actionDock ? this.actionDock.expandedMode : null));

    let dockWidth = options.dockWidth;
    if (!dockWidth) {
      if (expandedMode === 'vision') {
        dockWidth = 132;
      } else if (expandedMode === 'controls') {
        dockWidth = 172;
      } else if (dockEl && dockEl.offsetWidth > 0 && options.isExpanded === undefined && options.expandedMode === undefined) {
        dockWidth = dockEl.offsetWidth;
      } else {
        dockWidth = 46;
      }
    }

    const dockHeight = options.dockHeight || 126;

    const maxDrawerW = options.dockWidth ? dockWidth : Math.max(dockWidth, 172);
    const canFitLeftFull = (left - maxDrawerW - gap >= vp.minX + 12);
    const canFitLeft = (left - dockWidth - gap >= vp.minX + 12);
    const canFitRight = right + gap + dockWidth <= vp.maxX - 12;
    const dockTop = Math.max(vp.minY + 12, Math.min(vp.maxY - 12, bottom) - dockHeight);

    let rightBlocked = false;
    let leftBlocked = false;
    if (options.avoidSwarmOverlap !== false && this.companionManager && this.companionManager.companions && this.companionManager.companions.size > 1) {
      const activeId = this.companionManager.activeCompanionId;
      const rightX1 = right + gap;
      const rightX2 = rightX1 + dockWidth;
      const leftX1 = left - dockWidth - gap;
      const leftX2 = left - gap;
      for (const [id, comp] of this.companionManager.companions.entries()) {
        if (id === activeId || !comp.physics) continue;
        const { x, y, width, height } = comp.physics;
        const other = comp.getVisibleBounds(x, y, width, height);
        if (other.bottom < dockTop || other.top > dockTop + dockHeight) continue;
        if (other.right >= rightX1 - 20 && other.left <= rightX2 + 20) rightBlocked = true;
        if (other.right >= leftX1 - 20 && other.left <= leftX2 + 20) leftBlocked = true;
      }
    }

    let dockX;
    let isRightWing = false;
    let isVerticalDock = false;

    if (canFitLeftFull && !leftBlocked) {
      dockX = left - dockWidth - gap;
      isRightWing = false;
    } else if (canFitRight && !rightBlocked) {
      dockX = right + gap;
      isRightWing = true;
    } else if (canFitLeft && !leftBlocked) {
      dockX = left - dockWidth - gap;
      isRightWing = false;
    } else if (canFitRight && !canFitLeft) {
      dockX = right + gap;
      isRightWing = true;
    } else if (!canFitRight && canFitLeft) {
      dockX = left - dockWidth - gap;
      isRightWing = false;
    } else {
      isVerticalDock = true;
      isRightWing = false;
      dockX = centerX - (dockWidth / 2);
    }

    let dockY = dockTop;
    if (isVerticalDock) {
      if (top - vp.minY > vp.maxY - bottom) {
        dockY = top - dockHeight - gap;
      } else {
        dockY = bottom + gap;
      }
    }

    dockX = Math.max(vp.minX + 12, Math.min(vp.maxX - dockWidth - 12, dockX));
    dockY = Math.max(vp.minY + 12, Math.min(vp.maxY - dockHeight - 12, dockY));
    const tipSide = dockY < vp.minY + 44 ? 'bottom' : 'top';

    return { x: dockX, y: dockY, width: dockWidth, height: dockHeight, isRightWing, isVerticalDock, tipSide };
  }

  /**
   * 1:1 Parity with Canonical Shell UI Rig spatial_solver.js & Android OverlayTalkPanel.kt
   * Calculates dynamic vertical attachment of L5 Antigravity-style Talk Bar (288px width, 7px snug gap above crown).
   */
  calculateAttachedTalkBarPosition(mascotX, mascotY, options = {}) {
    const { left, right, centerX, crownY, bottom, vp } = options.anchor || this._attachmentBounds(mascotX, mascotY, options);
    const snugGap = options.gap !== undefined ? options.gap : 7;
    const margin = 12;

    const talkBarEl = options.talkBarEl || ((typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null);
    const rawWidth = options.talkBarWidth || 288;
    const talkBarWidth = Math.min(rawWidth, Math.max(200, vp.width - margin * 2));
    const talkDims = (this.talkBar && typeof this.talkBar.getDimensions === 'function') ? this.talkBar.getDimensions() : { w: 288, h: 78 };
    const talkBarHeight = options.talkBarHeight || ((talkBarEl && talkBarEl.offsetHeight > 0) ? talkBarEl.offsetHeight : talkDims.h);

    let talkBarX = Math.round(centerX - talkBarWidth / 2);
    talkBarX = Math.max(vp.minX + margin, Math.min(vp.maxX - talkBarWidth - margin, talkBarX));

    const isPaired = Boolean(
      this.speechBubble &&
      this.speechBubble.isVisible &&
      this.speechBubble.isChatOpen &&
      options.avoidSpeechBubble !== false
    );

    const speechHeight = isPaired ? (this.speechBubble.getDimensions().h || 54) + 7 : 0;
    const stackHeight = speechHeight + talkBarHeight;
    const above = crownY - snugGap - stackHeight;
    const below = bottom + snugGap;
    const minY = vp.minY + margin;
    const maxY = vp.maxY - margin - stackHeight;
    const isBelow = above < minY && below <= maxY;
    let stackY = isBelow ? below : above;
    if (above < minY && below > maxY) {
      // A large companion on a short display may only have room at its side.
      if (left - snugGap - talkBarWidth >= vp.minX + margin) {
        talkBarX = left - snugGap - talkBarWidth;
      } else if (right + snugGap + talkBarWidth <= vp.maxX - margin) {
        talkBarX = right + snugGap;
      }
      stackY = (crownY + bottom - stackHeight) / 2;
    }
    const talkBarY = Math.round(Math.max(minY, Math.min(maxY, stackY)) + speechHeight);

    return { x: talkBarX, y: talkBarY, width: talkBarWidth, height: talkBarHeight, isBelow };
  }

  /**
   * 1:1 Parity with Canonical Shell UI Rig spatial_solver.js:
   * Solves L2 Speech Bubble across Standalone, Paired Chat (.is-chat-paired), and Scenario 1 Variant B (side-by-side with 3-Button Wing).
   */
  calculateAttachedSpeechBubblePosition(mascotX, mascotY, dockPos, talkBarPos, options = {}) {
    const { left, right, centerX: shellCenterX, crownY, bottom, vp } = options.anchor || this._attachmentBounds(mascotX, mascotY, options);
    const margin = 12;

    const dims = (this.speechBubble && typeof this.speechBubble.getDimensions === 'function')
      ? this.speechBubble.getDimensions()
      : { w: 220, h: 54 };

    const isTalkOpen = options.isTalkOpen !== undefined
      ? Boolean(options.isTalkOpen)
      : Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible) || (this.speechBubble && this.speechBubble.isChatOpen));

    const isDockOpen = options.isDockOpen !== undefined
      ? Boolean(options.isDockOpen)
      : Boolean(this.actionDock && this.actionDock.isVisible);

    // 1. Paired Chat (.is-chat-paired): 1:1 width (288px) directly 7px above L5 Talk Bar
    if (isTalkOpen && talkBarPos) {
      const w = talkBarPos.width || 288;
      const h = dims.h || 54;
      const x = talkBarPos.x;
      const y = Math.max(vp.minY + margin, Math.round(talkBarPos.y - h - 7));
      const tailOffset = Math.max(18, Math.min(w - 18, Math.round(shellCenterX - x)));
      return { x, y, w, h, flippedBelow: false, isVariantB: false, isChatPaired: true, tailOffset };
    }

    // 2. Scenario 1 — Variant B: Side-by-Side Snug Head Anchor (11px above visible crown, >= 18px lateral clearance from wing)
    if (isDockOpen && dockPos) {
      const w = dims.w || 220;
      const h = dims.h || 54;
      const clearance = 18;
      const headClearance = 11;
      let y = Math.round(crownY - h - headClearance);
      let flippedBelow = false;
      if (y < vp.minY + margin) {
        y = Math.round(bottom + 12);
        flippedBelow = true;
      }

      let x;
      let needsVerticalStack = false;
      if (!dockPos.isRightWing) {
        // Wing is on LEFT of shell -> glide L2 to the RIGHT of wing with >= 18px clearance
        const minLeft = Math.max(dockPos.x + dockPos.width + clearance, left - 2);
        if (minLeft + w <= vp.maxX - margin) {
          x = Math.round(minLeft);
        } else {
          needsVerticalStack = true;
        }
      } else {
        // Wing is on RIGHT of shell -> glide L2 to the LEFT of wing with >= 18px clearance
        const maxLeft = Math.min(dockPos.x - clearance - w, right + 2 - w);
        if (maxLeft >= vp.minX + margin) {
          x = Math.round(maxLeft);
        } else {
          needsVerticalStack = true;
        }
      }

      if (needsVerticalStack) {
        const clusterTop = Math.min(crownY, dockPos.y);
        const clusterBottom = Math.max(bottom, dockPos.y + dockPos.height);
        x = Math.max(vp.minX + margin, Math.min(vp.maxX - w - margin, Math.round(shellCenterX - w * 0.5)));
        if (clusterTop - h - clearance >= vp.minY + margin) {
          y = Math.round(clusterTop - h - clearance);
          flippedBelow = false;
        } else {
          y = Math.min(vp.maxY - h - margin, Math.round(clusterBottom + clearance));
          flippedBelow = true;
        }
      }

      y = Math.max(vp.minY + margin, Math.min(vp.maxY - h - margin, y));
      const tailOffset = Math.max(18, Math.min(w - 18, Math.round(shellCenterX - x)));
      return { x, y, w, h, flippedBelow, isVariantB: true, isChatPaired: false, tailOffset };
    }

    // 3. Standalone L2 Message: 11px above visible crown (8px beak + 3px breathing gap) centered on shell
    const w = dims.w || 220;
    const h = dims.h || 54;
    const x = Math.max(vp.minX + margin, Math.min(vp.maxX - w - margin, Math.round(shellCenterX - w * 0.5)));
    let y = Math.round(crownY - h - 11);
    let flippedBelow = false;
    if (y < vp.minY + margin) {
      const belowY = Math.round(bottom + 12);
      if (belowY + h <= vp.maxY - margin) {
        y = belowY;
        flippedBelow = true;
      } else {
        y = vp.minY + margin;
      }
    }
    const tailOffset = Math.max(18, Math.min(w - 18, Math.round(shellCenterX - x)));
    return { x, y, w, h, flippedBelow, isVariantB: false, isChatPaired: false, tailOffset };
  }

  /**
   * Updates all attached UI coordinates synchronously alongside physics tick or drag.
   */
  updateAttachedUI(mascotX, mascotY, isDragging = false) {
    const anchor = this._attachmentBounds(mascotX, mascotY);
    const dockPos = this.calculateAttachedDockPosition(mascotX, mascotY, { anchor });
    this.lastAttachedDockCoords = {
      x: dockPos.x,
      y: dockPos.y,
      width: dockPos.width,
      height: dockPos.height,
      isRightWing: dockPos.isRightWing,
      isDragging: Boolean(isDragging)
    };

    if (this.actionDock && typeof this.actionDock.setPosition === 'function') {
      this.actionDock.setPosition(dockPos.x, dockPos.y, isDragging, dockPos.isRightWing, dockPos.tipSide || 'top');
    } else if (typeof document !== 'undefined') {
      const dockEl = document.getElementById('actionDockWing');
      if (dockEl) {
        dockEl.classList.toggle('dragging', Boolean(isDragging));
        dockEl.classList.toggle('right-wing', Boolean(dockPos.isRightWing));
        dockEl.classList.toggle('left-wing', !dockPos.isRightWing);
        dockEl.style.left = `${Math.round(dockPos.x)}px`;
        dockEl.style.top = `${Math.round(dockPos.y)}px`;
      }
    }

    const talkBarPos = this.calculateAttachedTalkBarPosition(mascotX, mascotY, { anchor });
    this.lastAttachedTalkBarCoords = {
      x: talkBarPos.x,
      y: talkBarPos.y,
      width: talkBarPos.width,
      height: talkBarPos.height,
      isBelow: talkBarPos.isBelow,
      isDragging: Boolean(isDragging)
    };

    const talkBarEl = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
    if (this.talkBar && typeof this.talkBar.setPosition === 'function') {
      this.talkBar.setPosition(talkBarPos.x, talkBarPos.y, isDragging);
    } else if (talkBarEl) {
      talkBarEl.classList.toggle('dragging', Boolean(isDragging));
      talkBarEl.style.left = `${Math.round(talkBarPos.x)}px`;
      talkBarEl.style.top = `${Math.round(talkBarPos.y)}px`;
    }

    if (this.speechBubble) {
      this.speechBubble.lastX = anchor.centerX;
      this.speechBubble.lastY = anchor.crownY;

      if (this.speechBubble.isVisible && typeof this.speechBubble.applySpatialLayout === 'function') {
        const speechPos = this.calculateAttachedSpeechBubblePosition(mascotX, mascotY, dockPos, talkBarPos, { anchor });
        this.lastAttachedSpeechCoords = speechPos;
        this.speechBubble.applySpatialLayout(speechPos, Boolean(isDragging));
      } else if (typeof this.speechBubble.updatePosition === 'function') {
        this.speechBubble.updatePosition(anchor.centerX, anchor.crownY, Boolean(isDragging));
      }
    }
  }

  isShellLightingEnabled(shellId) {
    if (shellId && this.shellLightingOverrides && typeof this.shellLightingOverrides[shellId] === 'boolean') {
      return this.shellLightingOverrides[shellId];
    }
    return Boolean(this.lightingEnabled);
  }

  setShellLightingEnabled(shellId, enabled, options = {}) {
    if (!shellId) return this.lightingEnabled;
    const isLit = Boolean(enabled);
    if (!this.shellLightingOverrides || typeof this.shellLightingOverrides !== 'object') {
      this.shellLightingOverrides = {};
    }
    this.shellLightingOverrides[shellId] = isLit;
    if (this.companionManager) {
      if (typeof this.companionManager.setShellLightingEnabled === 'function') {
        this.companionManager.setShellLightingEnabled(shellId, isLit);
      } else if (this.companionManager.companions) {
        const comp = this.companionManager.companions.get(shellId);
        if (comp && typeof comp.setLightingEnabled === 'function') {
          comp.setLightingEnabled(isLit);
        }
      }
      const active = typeof this.companionManager.getActiveCompanion === 'function'
        ? this.companionManager.getActiveCompanion()
        : null;
      if (this.actionDock && active && (active.id === shellId || (active.shell && active.shell.id === shellId))) {
        this.actionDock.isLightingEnabled = isLit;
        if (typeof this.actionDock.setLightingEnabled === 'function') {
          this.actionDock.setLightingEnabled(isLit);
        } else {
          this.actionDock.render();
        }
      }
    }
    if (options.persist !== false && typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({
          shell_lighting_overrides: { ...this.shellLightingOverrides }
        });
      }
      if (options.notifyDashboard !== false && typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({
          type: 'shell-lighting-updated',
          shellId,
          enabled: isLit,
          shell_lighting_overrides: { ...this.shellLightingOverrides }
        });
      }
    }
    return isLit;
  }

  toggleShellLighting(shellId) {
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    const targetId = shellId || (active ? active.id : this.currentShellId);
    const comp = (this.companionManager && this.companionManager.companions)
      ? this.companionManager.companions.get(targetId)
      : null;
    const currentLit = (comp && comp.lightingEnabled !== undefined)
      ? Boolean(comp.lightingEnabled)
      : this.isShellLightingEnabled(targetId);
    return this.setShellLightingEnabled(targetId, !currentLit);
  }

  setLightingEnabled(enabled, options = {}) {
    this.lightingEnabled = Boolean(enabled);
    const resetOverrides = options.resetOverrides !== false;
    if (resetOverrides) {
      this.shellLightingOverrides = {};
    }
    if (this.companionManager && typeof this.companionManager.setLightingEnabled === 'function') {
      this.companionManager.setLightingEnabled(this.lightingEnabled, { resetOverrides });
    }
    if (this.itemSpawner && typeof this.itemSpawner.setLightingEnabled === 'function') {
      this.itemSpawner.setLightingEnabled(this.lightingEnabled);
    }
    if (this.actionDock) {
      this.actionDock.isLightingEnabled = this.lightingEnabled;
      if (typeof this.actionDock.setLightingEnabled === 'function') {
        this.actionDock.setLightingEnabled(this.lightingEnabled);
      } else {
        this.actionDock.render();
      }
    }
  }

  toggleLighting() {
    const next = !this.lightingEnabled;
    this.setLightingEnabled(next, { resetOverrides: true });
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ lighting_enabled: next, shell_lighting_overrides: {} });
      }
      if (typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({ type: 'lighting-updated', lighting_enabled: next, reset_overrides: true });
      }
    }
    return next;
  }

  applyPhysicsSettings(settings = {}) {
    if (!settings) return;
    this.physicalDirector?.configure(settings);
    if (this.trueAiEngine && settings.hourly_api_cap) this.trueAiEngine.maxRequestsPerHour = Math.min(120,Math.max(1,Number(settings.hourly_api_cap)||20));
    if (this.trueAiEngine && settings.heartbeat_cooldown_sec) this.trueAiEngine.minimumInterval = Math.max(30,Number(settings.heartbeat_cooldown_sec)||45);

    if (settings.window_sensing_enabled !== undefined) {
      this.windowSensingEnabled = Boolean(settings.window_sensing_enabled);
      if (!this.windowSensingEnabled) this._clearWindowMotion();
    }
    if (settings.auto_window_visits !== undefined) {
      this.autoWindowVisits = Boolean(settings.auto_window_visits);
      if (!this.autoWindowVisits) {
        this.companionManager?.companions?.forEach(c => {
          if (c.physics?.surfaceRoute?.automatic) c.physics.stopSurfaceVisit();
        });
      }
    }
    this.travelSettings ||= {};
    for (const key of ['yor_walk_steps', 'yor_run_steps', 'window_perch_seconds', 'window_sensing_enabled']) {
      if (settings[key] !== undefined) this.travelSettings[key] = settings[key];
    }
    if (settings.gravity !== undefined) this.currentGravity = Math.max(0.05, Number(settings.gravity) || 0.85);
    if (settings.bounce_factor !== undefined) this.currentBounceFactor = Math.max(0, Math.min(1.0, Number(settings.bounce_factor)));
    if (settings.friction !== undefined) this.currentFriction = Math.max(0.1, Math.min(1.0, Number(settings.friction)));
    if (settings.wall_climb_enabled !== undefined) this.wallClimbEnabled = Boolean(settings.wall_climb_enabled);
    if (settings.ceiling_walk_enabled !== undefined) this.ceilingWalkEnabled = Boolean(settings.ceiling_walk_enabled);
    if (settings.is_docked !== undefined) this.isDocked = Boolean(settings.is_docked);
    if (settings.draco_harry_sync_enabled !== undefined) this.dracoHarrySyncEnabled = Boolean(settings.draco_harry_sync_enabled);
    if (settings.wall_jump_acrobatics_enabled !== undefined) this.wallJumpAcrobaticsEnabled = Boolean(settings.wall_jump_acrobatics_enabled);
    if (settings.proximity_interactions_enabled !== undefined) this.proximityInteractionsEnabled = Boolean(settings.proximity_interactions_enabled);
    if (settings.lighting_enabled !== undefined) {
      this.setLightingEnabled(settings.lighting_enabled, {
        resetOverrides: settings.shell_lighting_overrides === undefined
      });
    }
    if (settings.shell_lighting_overrides && typeof settings.shell_lighting_overrides === 'object') {
      this.shellLightingOverrides = { ...settings.shell_lighting_overrides };
      if (this.companionManager) {
        this.companionManager.shellLightingOverrides = { ...this.shellLightingOverrides };
        this.companionManager.companions.forEach(comp => {
          if (typeof comp.setLightingEnabled === 'function') {
            comp.setLightingEnabled(this.isShellLightingEnabled(comp.id));
          }
        });
      }
    }
    if (this.companionManager && typeof this.companionManager.applyPhysicsSettings === 'function') {
      this.companionManager.applyPhysicsSettings(settings);
    }
  }

  async init() {
    // Load persisted settings and modular pack registry
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.getAvailableCharacters === 'function') {
        try {
          const avail = await window.ghostShellApi.getAvailableCharacters();
          const availDirs = Array.isArray(avail) ? avail : (avail && Array.isArray(avail.available) ? avail.available : null);
          if (availDirs) {
            setAvailableAssetDirsFunc(availDirs);
          }
        } catch (_) {}
      }
      await this.companionManager.refreshShellCatalog();
      try {
        if (typeof PhysicalBehavior !== 'undefined' && window.ghostShellApi.physicalPolicy) {
          const spec = await window.ghostShellApi.physicalPolicy().catch(() => null);
          if (spec?.version === 1) this.physicalDirector = new PhysicalBehavior.Director(this, spec);
        }
        const cfg = await window.ghostShellApi.getSettings();
        if (cfg) {
          globalThis.Growth?.configure(cfg);
          if (cfg.active_shell_id) this.currentShellId = cfg.active_shell_id;
          if (cfg.theme) this.currentTheme = cfg.theme;
          if (cfg.fps) {
            this.currentFps = cfg.fps;
            this.companionManager.setFps(cfg.fps);
            this.actionDock.setFps(cfg.fps);
          }
          if (cfg.governor_profile && this.resourceGovernor && typeof this.resourceGovernor.applyProfile === 'function') {
            this.resourceGovernor.applyProfile(cfg.governor_profile);
          }
          if (cfg.governor_config && this.resourceGovernor && typeof this.resourceGovernor.hydrate === 'function') {
            this.resourceGovernor.hydrate(cfg.governor_config);
          }
          if (cfg.sensory_permissions_config && this.permissionGate && typeof this.permissionGate.hydrate === 'function') {
            this.permissionGate.hydrate(cfg.sensory_permissions_config);
          }
          if (this.cardStore && typeof this.cardStore.hydrateFromSettings === 'function') {
            this.cardStore.hydrateFromSettings(cfg);
          }
          if (cfg.item_stats) {
            this.itemStats = cfg.item_stats;
          }
          this.shellSizes = new OverlaySizes(cfg.scale, cfg.shell_scale_overrides);
          this.setScale(this.shellSizes.defaultScale);
          if (cfg.pace_factor !== undefined) {
            this.setPaceFactor(cfg.pace_factor);
          }
          if (cfg.chat_display_mode) {
            this.setChatDisplayMode(cfg.chat_display_mode);
          }
          if (cfg.hide_chat_bubble !== undefined || cfg.bubble_style === 'HIDDEN') {
            this.setHideChatBubble(Boolean(cfg.hide_chat_bubble || cfg.bubble_style === 'HIDDEN' || cfg.chat_display_mode === 'hide chat bubble'), { persist: false, notifyDashboard: false });
          }
          if (cfg.hover_modal_enabled !== undefined) {
            this.setHoverModalEnabled(cfg.hover_modal_enabled, { persist: false, notifyDashboard: false });
          }
          if (cfg.do_not_disturb !== undefined) {
            this.setDoNotDisturb(cfg.do_not_disturb, { persist: false, notifyDashboard: false });
          }
          this.applyPhysicsSettings(cfg);
          if (cfg.auto_item_spawns_enabled !== undefined && this.itemSpawner) {
            this.itemSpawner.setAutoSpawnEnabled(Boolean(cfg.auto_item_spawns_enabled));
          }
          if (cfg.item_spawn_interval_sec !== undefined) {
            const intervalSec = Number(cfg.item_spawn_interval_sec);
            if (Number.isFinite(intervalSec) && intervalSec > 0) {
              if (this.itemSpawner) {
                this.itemSpawner.setSpawnInterval(intervalSec);
              }
              if (this.worldAiDirector && typeof this.worldAiDirector.setBaseSpawnIntervalMs === 'function') {
                this.worldAiDirector.setBaseSpawnIntervalMs(intervalSec * 1000);
              }
            }
          }
          if (cfg.mute_level !== undefined) {
            this.setMuteLevel(cfg.mute_level);
          } else if (cfg.speech_cadence) {
            this.handleCadenceChange(cfg.speech_cadence);
          }
        }
      } catch (err) {
        console.warn('Error loading settings in overlay:', err);
      }
    }

    this.applyTheme(this.currentTheme);

    // Hydrate multi-monitor virtual desktop topology before initial spawn & UI calculations
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.getDisplayTopology === 'function') {
      try {
        const topo = await window.ghostShellApi.getDisplayTopology();
        if (topo && Array.isArray(topo.monitors) && topo.monitors.length > 0) {
          this.setDisplayTopology(topo);
        }
      } catch (err) {
        console.warn('Error loading display topology in overlay:', err);
      }
    }

    // Pre-calculate initial attached UI coordinates so initial DOM render doesn't mount at (0, 0)
    const initSize = Math.max(8, Math.round(120 * (Number(this.currentScale) || 0.50)));
    let primaryWa = null;
    if (this.displayTopology && Array.isArray(this.displayTopology.monitors) && this.displayTopology.monitors.length > 0) {
      const prim = this.displayTopology.monitors.find(m => m.isPrimary) || this.displayTopology.monitors[0];
      primaryWa = (prim && (prim.localWorkArea || prim.localBounds)) || null;
    }
    const initSpawnX = primaryWa ? (primaryWa.x + 200) : 200;
    const initSpawnY = primaryWa
      ? (primaryWa.y + primaryWa.height - initSize)
      : ((typeof window !== 'undefined') ? (window.innerHeight - initSize - this.currentFloorOffset) : 800);
    const initDockPos = this.calculateAttachedDockPosition(initSpawnX, initSpawnY);
    const initTalkPos = this.calculateAttachedTalkBarPosition(initSpawnX, initSpawnY);
    if (this.actionDock) {
      this.actionDock.setPosition(initDockPos.x, initDockPos.y, false, initDockPos.isRightWing, initDockPos.tipSide || 'top');
    }
    if (this.talkBar) {
      this.talkBar.setPosition(initTalkPos.x, initTalkPos.y, false);
    }
    if (this.speechBubble) {
      this.speechBubble.updatePosition(initSpawnX + (initSize * 0.5), initSpawnY, false);
    }

    // Initial render of components with pre-computed coordinates
    if (this.actionDock) this.actionDock.render();
    if (this.talkBar) this.talkBar.render();

    // Start Multi-Companion Manager
    this.companionManager.init();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', () => {
        if (this.companionManager && this.companionManager.companions) {
          this.companionManager.companions.forEach(comp => {
            if (comp.physics && typeof comp.physics.setBoundaries === 'function') {
              comp.physics.setBoundaries({
                windowWidth: window.innerWidth,
                windowHeight: window.innerHeight,
                floorOffset: this.currentFloorOffset,
                rightWallX: window.innerWidth - comp.scaledW - 10
              });
            }
          });
        }
      });
    }

    // Deploy initial active shell only if present in deployed shells list from main process
    let initialDeployed = [];
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.getDeployedShells === 'function') {
      try {
        const list = await window.ghostShellApi.getDeployedShells();
        if (Array.isArray(list)) {
          initialDeployed = list;
        }
      } catch (e) {
        // use default empty list
      }
    }

    initialDeployed.forEach(id => this.companionManager.deployCompanion(id));

    this._bindWindowDragListeners();
    this._bindMousePassThrough();

    // Listen to cross-window commands
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.onOverlayMessage === 'function') {
      window.ghostShellApi.onOverlayMessage((msg) => {
        this.handleDashboardMessage(msg);
      });
      // Close the gap between reading the initial list and installing the listener.
      window.ghostShellApi.overlayReady?.();
    }

    console.log('[GhostShell Overlay] Shimeji Multi-Companion Overlay initialized successfully.');
  }

  _bindWindowDragListeners() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

    // Empty stage click closes open chrome cleanly to Pure Ambient Idle (preserving TalkBar draftText)
    window.addEventListener('mousedown', (e) => {
      if (!e) return;
      if (typeof e.button === 'number' && e.button !== 0) return;
      const selector = this._getCombinedInteractiveSelector();
      if (e.target && typeof e.target.closest === 'function' && e.target.closest(selector)) {
        return;
      }
      if (typeof e.clientX === 'number' && typeof e.clientY === 'number' && this.isInteractiveElementAtPoint(e.clientX, e.clientY)) {
        return;
      }
      const isDockVisible = Boolean(this.actionDock && this.actionDock.isVisible);
      const isTalkVisible = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
      const isBubbleVisible = Boolean(this.speechBubble && this.speechBubble.isVisible);
      if (isDockVisible || isTalkVisible || isBubbleVisible) {
        this.closeAllChromeToIdle();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        const now = Date.now();
        if (this._lastPointerPos && this._lastCursorTrackTime > 0) {
          const dt = Math.max(16, now - this._lastCursorTrackTime);
          this._lastCursorVelocity = {
            vx: (e.clientX - this._lastPointerPos.x) / (dt / 1000),
            vy: (e.clientY - this._lastPointerPos.y) / (dt / 1000)
          };
        }
        if (now - this._lastCursorTrackTime > 250) {
          this._lastCursorTrackTime = now;
          if (this.worldBlackboard && typeof this.worldBlackboard.recordUserActivity === 'function') {
            this.worldBlackboard.recordUserActivity('pointer');
          }
        }
        if (this.physicalDirector) this.physicalDirector.inputAt=this.physicalDirector.now;
        this._lastPointerPos = { x: e.clientX, y: e.clientY };
      }
      let isAnyDragging = false;
      this.companionManager.companions.forEach(comp => {
        if (comp._isPointerDown && !comp.physics.isDragging && comp._dragStartPos) {
          if (Math.hypot(e.clientX - comp._dragStartPos.x, e.clientY - comp._dragStartPos.y) > 12) {
            comp._wasDragged = true;
            if (comp._gear5TransformTimer) {
              clearTimeout(comp._gear5TransformTimer);
              comp._gear5TransformTimer = null;
            }
            // Dragging a snoozed shell wakes it silently before pickup
            if (comp.physics && comp.physics.isSnoozed && typeof comp.wakeFromSnooze === 'function') {
              comp.wakeFromSnooze();
            }
            // Tuck any open modals cleanly during physical flight (preserving draftText without backoff penalty)
            this.closeAllChromeToIdle({ skipBackoff: true });
            this.companionManager.focusCompanion(comp.id);
            comp.physics.startDrag(e.clientX, e.clientY);
            if (typeof comp.syncAttentiveHold === 'function') {
              comp.syncAttentiveHold();
            }
            if (comp.consciousness && typeof comp.consciousness.feed === 'function') {
              comp.consciousness.feed({
                type: 'USER_DRAG_START',
                origin: 'EXTERNAL',
                modality: 'touch',
                summary: 'User picked up companion',
                salience: 0.75,
                arousalDelta: 0.18,
                drivesDelta: { socialDrive: -0.1, playfulness: 0.14 }
              });
            }
            this.companionManager.updateAttachedUI(comp.physics.x, comp.physics.y, true);
            if (typeof this.showDragCloseTarget === 'function') {
              this.showDragCloseTarget();
            }
          }
        }
        if (comp.physics.isDragging) {
          isAnyDragging = true;
          if (comp._dragStartPos && Math.hypot(e.clientX - comp._dragStartPos.x, e.clientY - comp._dragStartPos.y) > 12) {
            comp._wasDragged = true;
          }
          comp.physics.dragTo(e.clientX, e.clientY);
        }
      });
      if (isAnyDragging && typeof this.checkDragCloseCollision === 'function') {
        this.checkDragCloseCollision(e.clientX, e.clientY);
      }
    });

    window.addEventListener('mouseup', (e) => {
      let hadActiveDrag = false;
      const shouldDismissOverTarget = Boolean(this.isOverDragCloseTarget);
      this.companionManager.companions.forEach(comp => {
        if (comp.physics.isDragging) {
          hadActiveDrag = true;
          comp._isPointerDown = false;
          comp.physics.endDrag();
          if (!shouldDismissOverTarget && comp._wasDragged && window.ghostShellApi?.platform === 'darwin' &&
              (e.clientX < 0 || e.clientY < 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) {
            window.ghostShellApi.dropOnDisplay?.(comp.id);
          }
          if (comp.physics.surfaceRoute) this._followWindow(comp);
          if (typeof comp.syncAttentiveHold === 'function') {
            comp.syncAttentiveHold();
          }
          if (comp.consciousness && typeof comp.consciousness.feed === 'function') {
            const speed = Math.hypot(comp.physics.vx || 0, comp.physics.vy || 0);
            comp.consciousness.feed({
              type: speed > 8 ? 'USER_FLING' : 'USER_DRAG_RELEASE',
              origin: 'EXTERNAL',
              modality: 'touch',
              summary: speed > 8 ? 'Playful aerial fling across desktop' : 'Placed gently on screen',
              salience: speed > 8 ? 0.82 : 0.55,
              valenceDelta: 0.1,
              arousalDelta: speed > 8 ? 0.25 : 0.04,
              drivesDelta: { playfulness: speed > 8 ? 0.18 : 0.05 }
            });
          }
          if (shouldDismissOverTarget) {
            // Companion dropped directly into Drag to Close target!
            this.companionManager.recallCompanion(comp.id);
            if (typeof window !== 'undefined' && window.ghostShellApi) {
              window.ghostShellApi.recallShell(comp.id);
            }
          } else if (comp.isFocused) {
            this.companionManager.updateAttachedUI(comp.physics.x, comp.physics.y, false);
          }
        } else if (comp._isPointerDown) {
          comp._isPointerDown = false;
          const isPrimaryButton = !e || typeof e.button !== 'number' || e.button === 0;
          if (!comp._wasDragged && isPrimaryButton && typeof comp.handleShellClick === 'function') {
            comp._handledTapOnMouseUp = true;
            const clearGuard = setTimeout(() => {
              comp._handledTapOnMouseUp = false;
            }, 0);
            if (clearGuard && typeof clearGuard.unref === 'function') {
              clearGuard.unref();
            }
            comp.handleShellClick(e);
          }
          if (typeof comp.syncAttentiveHold === 'function') {
            comp.syncAttentiveHold();
          }
        }
      });
      const isCloseTargetVisible = Boolean(
        this.dragCloseTargetEl &&
        this.dragCloseTargetEl.classList &&
        typeof this.dragCloseTargetEl.classList.contains === 'function' &&
        this.dragCloseTargetEl.classList.contains('visible')
      );
      if ((hadActiveDrag || isCloseTargetVisible) && typeof this.hideDragCloseTarget === 'function') {
        this.hideDragCloseTarget();
      }
    });

    window.addEventListener('blur', () => {
      if (!this.companionManager || !this.companionManager.companions) return;
      this.companionManager.companions.forEach(comp => {
        if (!comp.physics || !comp.physics.isDragging) {
          comp._isPointerDown = false;
        }
        if (typeof comp.syncAttentiveHold === 'function') {
          comp.syncAttentiveHold();
        }
      });
    });

    window.addEventListener('keydown', (e) => {
      if (!e || e.key !== 'Escape') return;
      if (this.contextMenu && this.contextMenu.isOpen) return;
      const isDockVisible = Boolean(this.actionDock && this.actionDock.isVisible);
      const isTalkVisible = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
      const isBubbleVisible = Boolean(this.speechBubble && this.speechBubble.isVisible);
      if (isDockVisible || isTalkVisible || isBubbleVisible) {
        this.closeAllChromeToIdle();
      }
    });
  }

  _getCombinedInteractiveSelector() {
    if (!this._combinedInteractiveSelector) {
      const interactiveSelectors = [
        '.shimeji-mascot-container',
        '.shimeji-snooze-pill',
        '.shell-snooze-pill',
        '.shimeji-head-badge',
        '.shell-notif-bubble',
        '.shimeji-status-dot',
        '.shimeji-hover-card',
        '.shell-hover-pill',
        '.action-dock-wing',
        '.shell-wing-surface',
        '#actionDockWing',
        '.overlay-talk-bar',
        '.shell-talk-bar',
        '#overlayTalkBar',
        '#shimejiSpeechBubble',
        '.shimeji-speech-bubble',
        '.shell-speech-cloud',
        '#overlayContextMenu',
        '.shimeji-context-menu',
        '.shell-context-menu',
        '#dragCloseTarget',
        '.drag-close-target',
        '.spawned-item',
        '.shared-story-art',
        '.scuffle-clash-effect'
      ];
      const combinedInteractiveSelector = interactiveSelectors.join(', ');
      this._combinedInteractiveSelector = combinedInteractiveSelector;
    }
    return this._combinedInteractiveSelector;
  }

  setPassThrough(ignore, force = false) {
    const nextIgnore = Boolean(ignore);
    if (!force && this._currentPassThroughState === nextIgnore) return;
    this._currentPassThroughState = nextIgnore;
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.setIgnoreMouseEvents === 'function') {
      if (nextIgnore) {
        window.ghostShellApi.setIgnoreMouseEvents(true, { forward: true });
      } else {
        window.ghostShellApi.setIgnoreMouseEvents(false, { forward: true });
      }
    }
  }

  isInteractiveElementAtPoint(clientX, clientY) {
    if (typeof document === 'undefined' || typeof clientX !== 'number' || typeof clientY !== 'number') {
      return false;
    }
    const e = { clientX, clientY };
    const combinedInteractiveSelector = this._getCombinedInteractiveSelector();

    // Fast-path O(1) hit-test via elementFromPoint
    if (typeof document.elementFromPoint === 'function') {
      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      if (hitEl && typeof hitEl.closest === 'function') {
        const match = hitEl.closest(combinedInteractiveSelector);
        if (match && (!match.classList || !match.classList.contains('hidden')) && (!match.style || match.style.display !== 'none')) {
          return true;
        }
      }
    }

    // Single combined selector fallback for moving/pointer-events-none boundaries
    if (typeof document.querySelectorAll === 'function') {
      const els = document.querySelectorAll(combinedInteractiveSelector);
      for (const el of els) {
        if (el.classList && el.classList.contains('hidden')) continue;
        if (el.style && el.style.display === 'none') continue;
        if (el.offsetParent !== null || el.offsetWidth > 0 || el.offsetHeight > 0) {
          const rect = el.getBoundingClientRect();
          if (
            e.clientX >= rect.left && e.clientX <= rect.right &&
            e.clientY >= rect.top && e.clientY <= rect.bottom
          ) {
            return true;
          }
        }
      }
    }

    return false;
  }

  restorePassThroughAfterMenuClose() {
    if (this.contextMenu && this.contextMenu.isOpen) {
      this.setPassThrough(false, true);
      return;
    }
    if (this.isAnyDragging()) {
      this.setPassThrough(false, true);
      return;
    }
    if (this._lastPointerPos && this.isInteractiveElementAtPoint(this._lastPointerPos.x, this._lastPointerPos.y)) {
      this.setPassThrough(false, true);
      return;
    }
    this.setPassThrough(true, true);
  }

  ownsPointer() {
    if (this.contextMenu?.isOpen) return true;
    // On a small shell, mouseout can precede the move that starts a drag.
    // Keep receiving input from the initial press through its release.
    for (const actor of this.companionManager.companions.values()) {
      if (actor._isPointerDown || actor.physics?.isDragging) return true;
    }
    return false;
  }

  reconcileOverlayPointer(x, y) {
    if (this.ownsPointer()) return;
    const hit = document.elementFromPoint(x, y);
    const target = hit?.closest(this._getCombinedInteractiveSelector());
    this.setPassThrough(!target || target.classList.contains('hidden'));
    const mascot = hit?.closest('.shimeji-mascot-container');
    for (const actor of this.companionManager.companions.values()) {
      const inside = mascot === actor.mascotEl;
      if (inside || actor.isMascotHovered) actor.setMascotHovered(inside);
    }
  }

  _bindMousePassThrough() {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;

    const combinedInteractiveSelector = this._getCombinedInteractiveSelector();

    document.addEventListener('mouseover', (e) => {
      if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        if (this.physicalDirector) this.physicalDirector.inputAt=this.physicalDirector.now;
        this._lastPointerPos = { x: e.clientX, y: e.clientY };
      }
      if (e.target && typeof e.target.closest === 'function') {
        const match = e.target.closest(combinedInteractiveSelector);
        if (match && (!match.classList || !match.classList.contains('hidden')) && (!match.style || match.style.display !== 'none')) {
          this.setPassThrough(false);
        }
      }
    });

    document.addEventListener('mouseout', (e) => {
      const isLeavingInteractive = e.target && typeof e.target.closest === 'function' && e.target.closest(combinedInteractiveSelector);
      if (isLeavingInteractive) {
        const enteringInteractive = e.relatedTarget && typeof e.relatedTarget.closest === 'function' && e.relatedTarget.closest(combinedInteractiveSelector);
        if (!enteringInteractive && !this.ownsPointer()) this.setPassThrough(true);
      }
    });

    // Real-time tracking of forwarded mousemove for dynamically moving attached elements
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('mousemove', (e) => {
      if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        const now = Date.now();
        if (this._lastPointerPos && this._lastCursorTrackTime > 0) {
          const dt = Math.max(16, now - this._lastCursorTrackTime);
          this._lastCursorVelocity = {
            vx: (e.clientX - this._lastPointerPos.x) / (dt / 1000),
            vy: (e.clientY - this._lastPointerPos.y) / (dt / 1000)
          };
        }
        if (now - this._lastCursorTrackTime > 250) {
          this._lastCursorTrackTime = now;
          if (this.worldBlackboard && typeof this.worldBlackboard.recordUserActivity === 'function') {
            this.worldBlackboard.recordUserActivity('pointer');
          }
        }
        if (this.physicalDirector) this.physicalDirector.inputAt=this.physicalDirector.now;
        this._lastPointerPos = { x: e.clientX, y: e.clientY };
      }
      if (this.ownsPointer()) {
        this.setPassThrough(false);
        return;
      }

      const isOver = this.isInteractiveElementAtPoint(e.clientX, e.clientY);
      this.setPassThrough(!isOver);
      });
    }
  }

  handleQuickAction(action) {
    if (action === 'drop_coin' || action === 'drop_meat' || action === 'drop_food' || action === 'drop_cake') {
      const itemMap = { drop_coin: 'coin', drop_meat: 'meat', drop_food: 'cake', drop_cake: 'cake' };
      this.spawnItem(itemMap[action] || 'meat');
      return;
    }

    if (action === 'theme') {
      this.cycleOverlayTheme();
      return;
    }

    if (action === 'lighting') {
      // The dock follows the focused shell when the user has customized lighting.
      if (Object.keys(this.shellLightingOverrides || {}).length) this.toggleShellLighting();
      else this.toggleLighting();
      return;
    }

    if (action === 'hover_modal') {
      this.setHoverModalEnabled(!this.hoverModalEnabled);
      return;
    }

    if (action === 'dnd' || action === 'do_not_disturb') {
      this.setDoNotDisturb(!this.doNotDisturb);
      return;
    }

    if (action === 'zen' || action === 'chill') {
      const nextZen = !this.companionManager.isZenMode;
      this.companionManager.setZenMode(nextZen);
      if (this.actionDock) {
        this.actionDock.isZenMode = nextZen;
        this.actionDock.paceIdx = nextZen ? 0 : 2;
        this.actionDock.render();
      }
      return;
    }

    const activeComp = this.companionManager.getActiveCompanion();
    if (!activeComp) return;

    if (action === 'snooze' || action === 'sleep') {
      this.toggleCompanionSnooze(activeComp);
      return;
    }

    if (action === 'pin') {
      this.toggleCompanionPin(activeComp);
      return;
    }

    if (action === 'center') {
      activeComp.center();
      if (activeComp.physics) {
        this.updateAttachedUI(activeComp.physics.x, activeComp.physics.y, false);
      }
      if (this.actionDock && this.actionDock.isVisible) {
        this.actionDock.render();
      }
      return;
    }

    if (action === 'signature') {
      this.triggerSignatureReaction(activeComp);
      return;
    }

    if (this.companionManager && typeof this.companionManager.handleCompanionAction === 'function') {
      this.companionManager.handleCompanionAction(activeComp, action);
    } else if (activeComp.physics) {
      activeComp.physics.triggerAction(action);
    }
  }

  isMuteMode() {
    if (this.doNotDisturb) return true;
    if (this.isMuted) return true;
    if (typeof this.currentCadence === 'string') {
      const c = this.currentCadence.toLowerCase();
      if (c === 'mute' || c.includes('silent')) return true;
    }
    if (typeof this.muteLevel === 'string') {
      const m = this.muteLevel.toUpperCase();
      if (m === 'MUTE' || m === 'MUTE_ALL' || m.includes('SILENT')) return true;
    }
    return false;
  }

  setMuteLevel(level) {
    this.muteLevel = level || 'BALANCED';
    const isMuted = typeof level === 'string' && (
      level.toUpperCase() === 'MUTE' ||
      level.toUpperCase() === 'MUTE_ALL' ||
      level.toLowerCase() === 'mute' ||
      level.toLowerCase().includes('silent')
    );
    this.isMuted = isMuted;
    if (isMuted) {
      this.currentCadence = 'Mute';
      if (this.speechBubble && this.speechBubble.isVisible) {
        this.speechBubble.hide();
      }
      this.currentActiveOverlayComponent = 'none';
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.add('is-muted');
      }
      if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach(comp => {
          if (typeof comp.acknowledgeUnread === 'function') {
            comp.acknowledgeUnread();
          } else {
            comp.unreadDialogue = '';
            comp.unreadCount = 0;
          }
          comp.isBubbleCollapsed = false;
          comp.updateBadgeVisibility();
        });
      }
    } else {
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.remove('is-muted');
      }
      const upper = typeof level === 'string' ? level.toUpperCase() : '';
      if (upper === 'ACTIVE' || upper === 'TALK_OFTEN') this.currentCadence = 'Active';
      else if (upper === 'RELAXED' || upper === 'TALK_RARE') this.currentCadence = 'Chill';
      else this.currentCadence = 'Bal';
    }
    if (this.actionDock && typeof this.actionDock.setCadence === 'function') {
      this.actionDock.setCadence(this.currentCadence);
    }
    if (this.talkBar && typeof this.talkBar.setCadence === 'function') {
      this.talkBar.setCadence(this.currentCadence);
    }
    if (!this.physicalDirector?.enabled && this.companionManager && typeof this.companionManager.setCadence === 'function') {
      this.companionManager.setCadence(this.currentCadence);
    }
  }

  handleCadenceChange(cadence) {
    this.currentCadence = cadence;
    if (this.actionDock && typeof this.actionDock.setCadence === 'function') {
      this.actionDock.setCadence(cadence);
    }
    if (this.talkBar && typeof this.talkBar.setCadence === 'function') {
      this.talkBar.setCadence(cadence);
    }
    if (!this.physicalDirector?.enabled && this.companionManager && typeof this.companionManager.setCadence === 'function') {
      this.companionManager.setCadence(cadence);
    }
    const isMute = typeof cadence === 'string' && (
      cadence.toLowerCase() === 'mute' ||
      cadence.toLowerCase().includes('silent')
    );
    if (isMute) {
      this.isMuted = true;
      this.muteLevel = 'MUTE';
      if (this.speechBubble && this.speechBubble.isVisible) {
        this.speechBubble.hide();
      }
      this.currentActiveOverlayComponent = 'none';
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.add('is-muted');
      }
      if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach(comp => {
          if (typeof comp.acknowledgeUnread === 'function') {
            comp.acknowledgeUnread();
          } else {
            comp.unreadDialogue = '';
            comp.unreadCount = 0;
          }
          comp.isBubbleCollapsed = false;
          comp.updateBadgeVisibility();
        });
      }
    } else {
      this.isMuted = false;
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.remove('is-muted');
      }
      const low = typeof cadence === 'string' ? cadence.toLowerCase() : '';
      if (low === 'active') this.muteLevel = 'ACTIVE';
      else if (low === 'chill' || low === 'relaxed') this.muteLevel = 'RELAXED';
      else this.muteLevel = 'BALANCED';
      if (this.speechBubble && (!this.actionDock || !this.actionDock.isVisible) && !this.isTalkBarVisible) {
        this.speechBubble.show(`Speech Cadence tuned to ${cadence} mode.`, false);
      }
    }
    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ mute_level: this.muteLevel, speech_cadence: this.currentCadence });
      }
      if (typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({ type: 'cadence-updated', cadence, mute_level: this.muteLevel });
      }
    }
  }

  arbitrateVisibility(activeComponent, opts = {}) {
    if (this._isArbitrating) return;
    this._isArbitrating = true;
    try {
      this.currentActiveOverlayComponent = activeComponent;
      if (activeComponent !== 'none') {
        if (this.companionManager && typeof this.companionManager.hideAllHoverCards === 'function') {
          this.companionManager.hideAllHoverCards();
        }
      }
      if (activeComponent === 'actionDock') {
        // Button tray is shown -> Talk Bar and Head badges MUST BE HIDDEN;
        // L2 Speech Bubble coexists ONLY in Scenario 1 — Variant B (preserveSpeechBubble / isWingOpen).
        if (this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible)) {
          this.isTalkBarVisible = false;
          if (this.talkBar) this.talkBar.hide();
          const bar = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
          if (bar) bar.style.display = 'none';
        }
        const keepBubble = Boolean(opts.preserveSpeechBubble || (this.speechBubble && this.speechBubble.isWingOpen));
        if (!keepBubble && this.speechBubble && this.speechBubble.isVisible) {
          this.speechBubble.hide();
        } else if (keepBubble && this.speechBubble && this.speechBubble.isVisible) {
          this.speechBubble.setChatPaired?.(false);
          this.speechBubble.setWingOpen?.(true);
        }
        if (this.companionManager && typeof this.companionManager.hideAllBadges === 'function') {
          this.companionManager.hideAllBadges();
        }
      } else if (activeComponent === 'talkBar') {
        // L5 Talk Bar is shown -> Button tray and Head badges MUST BE HIDDEN;
        // L2 Speech Bubble coexists ONLY when paired via Reply (.is-chat-paired).
        if (this.actionDock && this.actionDock.isVisible) {
          this.actionDock.hide();
        }
        const keepBubble = Boolean(opts.preserveSpeechBubble || (this.speechBubble && this.speechBubble.isChatOpen));
        if (!keepBubble && this.speechBubble && this.speechBubble.isVisible) {
          this.speechBubble.hide();
        } else if (keepBubble && this.speechBubble && this.speechBubble.isVisible) {
          this.speechBubble.setWingOpen?.(false);
          this.speechBubble.setChatPaired?.(true);
        }
        if (this.companionManager && typeof this.companionManager.hideAllBadges === 'function') {
          this.companionManager.hideAllBadges();
        }
      } else if (activeComponent === 'speechBubble') {
        const keepDock = Boolean(opts.preserveActionDock || (this.speechBubble && this.speechBubble.isWingOpen));
        const keepTalk = Boolean(opts.preserveTalkBar || (this.speechBubble && this.speechBubble.isChatOpen));
        if (!keepDock && this.actionDock && this.actionDock.isVisible) {
          this.actionDock.hide();
        }
        if (!keepTalk && (this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible))) {
          this.isTalkBarVisible = false;
          if (this.talkBar) this.talkBar.hide();
          const bar = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
          if (bar) bar.style.display = 'none';
        }
        if (this.companionManager && typeof this.companionManager.hideAllBadges === 'function') {
          this.companionManager.hideAllBadges();
        }
      } else {
        const isDockVis = Boolean(this.actionDock && this.actionDock.isVisible);
        const isTalkVis = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
        const isBubbleVis = Boolean(this.speechBubble && this.speechBubble.isVisible);
        if (!isDockVis && !isTalkVis && !isBubbleVis) {
          this.currentActiveOverlayComponent = 'none';
          if (this.companionManager && typeof this.companionManager.updateAllBadges === 'function') {
            this.companionManager.updateAllBadges();
          }
        } else {
          if (this.companionManager && typeof this.companionManager.hideAllHoverCards === 'function') {
            this.companionManager.hideAllHoverCards();
          }
          if (isDockVis) this.currentActiveOverlayComponent = 'actionDock';
          else if (isTalkVis) this.currentActiveOverlayComponent = 'talkBar';
          else if (isBubbleVis) this.currentActiveOverlayComponent = 'speechBubble';
          if (this.companionManager && typeof this.companionManager.hideAllBadges === 'function') {
            this.companionManager.hideAllBadges();
          }
        }
      }
    } finally {
      this._isArbitrating = false;
      if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach(comp => {
          if (typeof comp.syncAttentiveHold === 'function') {
            comp.syncAttentiveHold();
          }
        });
      }
    }
  }

  /**
   * Closes all interactive chrome cleanly to Pure Ambient Idle (preserving TalkBar draftText).
   * Applies exponential unaddressed snooze T_k = min(300s, 5s * 2^k) if dismissed while unreadCount > 0.
   */
  closeAllChromeToIdle(options = {}) {
    const hadOpenTrayOrTalk = Boolean(
      (this.actionDock && this.actionDock.isVisible) ||
      this.isTalkBarVisible ||
      (this.talkBar && this.talkBar.isVisible)
    );

    if (this.actionDock && this.actionDock.isVisible) {
      this.actionDock.hide();
    }
    if (this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible)) {
      this.isTalkBarVisible = false;
      if (this.talkBar) this.talkBar.hide();
      const bar = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
      if (bar) bar.style.display = 'none';
    }
    if (this.speechBubble) {
      this.speechBubble.isChatOpen = false;
      this.speechBubble.isWingOpen = false;
      this.speechBubble.isVariantB = false;
      if (this.speechBubble.isVisible) {
        this.speechBubble.hide();
      }
    }

    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (
      hadOpenTrayOrTalk &&
      !options.skipBackoff &&
      active &&
      active.unreadCount > 0 &&
      typeof active.applyExponentialUnaddressedSnooze === 'function'
    ) {
      active.applyExponentialUnaddressedSnooze();
    }

    this.arbitrateVisibility('none');
  }

  showTalkBar(expand = true, options = {}) {
    if (this.companionManager && typeof this.companionManager.hideAllHoverCards === 'function') {
      this.companionManager.hideAllHoverCards();
    }
    const keepBubble = Boolean(options.keepSpeechBubble && this.speechBubble && this.speechBubble.isVisible);
    if (this.speechBubble) {
      this.speechBubble.setWingOpen?.(false);
      this.speechBubble.setChatPaired?.(keepBubble);
    }
    this.isTalkBarVisible = true;
    this.arbitrateVisibility('talkBar', { preserveSpeechBubble: keepBubble });
    if (this.talkBar) {
      const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
      if (active && active.shell && typeof this.talkBar.setCharacterName === 'function') {
        this.talkBar.setCharacterName(active.shell.shortName || active.shell.name);
      }
      this.talkBar.show();
      if (expand) this.talkBar.expand();
      else this.talkBar.collapse();
    }
    const bar = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
    if (bar) bar.style.display = 'flex';
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (active && active.physics) {
      this.updateAttachedUI(active.physics.x, active.physics.y, active.physics.isDragging);
    }
    if (typeof this.setPassThrough === 'function') {
      this.setPassThrough(false);
    }
    if (expand && this.talkBar && typeof this.talkBar.focusInput === 'function') {
      this.talkBar.focusInput();
    } else if (expand && typeof document !== 'undefined') {
      const input = document.getElementById('talkInput');
      if (input && typeof input.focus === 'function') input.focus();
    }
  }

  hideTalkBar() {
    this.isTalkBarVisible = false;
    if (this.speechBubble && this.speechBubble.isChatOpen) {
      this.speechBubble.setChatPaired?.(false);
    }
    if (this.talkBar) {
      this.talkBar.hide();
    }
    const bar = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
    if (bar) bar.style.display = 'none';
    this.arbitrateVisibility('none');
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (active && active.physics) {
      this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
    }
  }

  toggleTalkBar(forceExpand = null) {
    if (this.isTalkBarVisible) {
      this.closeAllChromeToIdle();
    } else {
      const pairExisting = Boolean(this.speechBubble && this.speechBubble.isVisible);
      this.showTalkBar(forceExpand !== null ? forceExpand : true, { keepSpeechBubble: pairExisting });
    }
    return this.isTalkBarVisible;
  }

  openTalkComposer() {
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (active && typeof active.resetIgnoredAutonomousBackoff === 'function') {
      active.resetIgnoredAutonomousBackoff();
    }
    if (active && active.unreadCount > 0 && (!this.speechBubble || !this.speechBubble.isVisible)) {
      const msg = active.acknowledgeUnread();
      active.isBubbleCollapsed = false;
      active.updateBadgeVisibility();
      if (this.speechBubble && msg) {
        this.speechBubble.show(msg, false, {
          author: _stripEmojis(active.shell.shortName || active.shell.name),
          chatPaired: true,
          wingOpen: false,
          zIndex: 2400
        });
      }
    }
    const pairExisting = Boolean(this.speechBubble && this.speechBubble.isVisible);
    this.showTalkBar(true, { keepSpeechBubble: pairExisting });
  }

  /**
   * Canonical Shell UI Rig Click State Machine (1:1 with fsm.js):
   *  - Swarm Focus Switch: clicking a different companion focuses it and opens 3-Button Tray attached to it.
   *  - Scenario 2 — Flow 1 (1-Click Mode Switch): clicking Shell while L5 Talk Bar is open closes BOTH talkBar
   *    (preserving unsent draftText) and speechBubble, and immediately opens the 3-Button Tray in 1 click!
   *  - Close-to-Idle: clicking Shell while 3-Button Tray is open (including Variant B) closes everything to Pure Ambient Idle.
   *  - Scenario 1 — Variant B (Side-by-Side Snug Head Anchor): clicking Shell while standalone L2 Message is open
   *    keeps L2 open, opens 3-Button Tray on preferred left-wing, and glides L2 to the opposite (right) side!
   */
  toggleActionDock(shellId = null, options = {}) {
    if (!this.actionDock) return false;

    const rawTargetId = shellId || (this.companionManager ? this.companionManager.activeCompanionId : this.currentShellId);
    const targetId = (this.companionManager && typeof this.companionManager._resolveDeployedKey === 'function')
      ? (this.companionManager._resolveDeployedKey(rawTargetId) || rawTargetId)
      : rawTargetId;
    const currentFocusedId = this.companionManager ? this.companionManager.activeCompanionId : null;

    const isDockVisible = Boolean(this.actionDock && this.actionDock.isVisible);
    const isTalkVisible = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
    const isBubbleVisible = Boolean(this.speechBubble && this.speechBubble.isVisible);

    // Swarm Switch: user clicked a DIFFERENT companion in the swarm
    if ((isDockVisible || isTalkVisible || isBubbleVisible) && targetId && currentFocusedId && currentFocusedId !== targetId) {
      this.closeAllChromeToIdle({ skipBackoff: true });
      if (this.companionManager) {
        this.companionManager.focusCompanion(targetId);
      }
      const comp = this.companionManager ? this.companionManager.companions.get(targetId) : null;
      if (comp && comp.physics) {
        this.updateAttachedUI(comp.physics.x, comp.physics.y, false);
      }
      this.showActionDock(false);
      return true;
    }

    // 1. If 3-Button Tray is already open (including Variant B coexistence) -> Close everything to Pure Ambient Idle!
    if (isDockVisible) {
      this.closeAllChromeToIdle();
      return false;
    }

    // 2. Scenario 2 — Flow 1 (1-Click Mode Switch):
    //    Clicking Shell while L5 Talk Bar is open (with or without paired L2 Message) closes BOTH talkBar
    //    (preserving draftText) and speechBubble, and immediately opens the 3-Button Tray in 1 click!
    if (isTalkVisible) {
      this.isTalkBarVisible = false;
      if (this.talkBar) {
        this.talkBar.hide();
      }
      const bar = (typeof document !== 'undefined') ? document.getElementById('overlayTalkBar') : null;
      if (bar) bar.style.display = 'none';
      if (this.speechBubble) {
        this.speechBubble.isChatOpen = false;
        this.speechBubble.isWingOpen = false;
        this.speechBubble.isVariantB = false;
        if (this.speechBubble.isVisible) {
          this.speechBubble.hide();
        }
      }
      if (targetId && this.companionManager) {
        this.companionManager.focusCompanion(targetId);
      }
      this.showActionDock(false);
      return true;
    }

    // 3. Scenario 1 — Variant B (Side-by-Side Snug Head Anchor):
    //    Clicking Shell while standalone L2 Message is open keeps L2 open and opens 3-Button Tray alongside it!
    if (isBubbleVisible) {
      if (targetId && this.companionManager) {
        this.companionManager.focusCompanion(targetId);
      }
      if (this.speechBubble) {
        this.speechBubble.setChatPaired?.(false);
        this.speechBubble.setWingOpen?.(true);
      }
      this.showActionDock(false, { preserveSpeechBubble: true });
      return true;
    }

    // 4. Idle -> Open 3-Button Tray (spine rail collapsed by default)
    if (targetId && this.companionManager) {
      this.companionManager.focusCompanion(targetId);
    }
    const comp = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (comp && comp.physics) {
      this.updateAttachedUI(comp.physics.x, comp.physics.y, false);
    }
    this.showActionDock(false);
    return true;
  }

  showActionDock(expand = false, options = {}) {
    if (!this.actionDock) return;
    if (this.companionManager && typeof this.companionManager.hideAllHoverCards === 'function') {
      this.companionManager.hideAllHoverCards();
    }
    if (this.contextMenu && this.contextMenu.isOpen && typeof this.contextMenu.hide === 'function') {
      this.contextMenu.hide();
    }
    const preserveBubble = Boolean(options.preserveSpeechBubble && this.speechBubble && this.speechBubble.isVisible);
    if (preserveBubble && this.speechBubble) {
      this.speechBubble.setChatPaired?.(false);
      this.speechBubble.setWingOpen?.(true);
    }
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (active) {
      const dockUnread = this.isMuteMode() ? 0 : (active.unreadCount || 0);
      if (typeof this.actionDock.setUnreadCount === 'function') {
        this.actionDock.setUnreadCount(dockUnread);
      } else if (typeof this.actionDock.setUnreadState === 'function') {
        this.actionDock.setUnreadState(Boolean(dockUnread > 0));
      }
      this.actionDock.isPinned = Boolean(active.physics && active.physics.isPinned);
      this.actionDock.isSnoozed = Boolean(active.physics && active.physics.isSnoozed);
      this.actionDock.isLightingEnabled = this.isShellLightingEnabled(active.id);
    }
    if (typeof this.actionDock.setScale === 'function') {
      this.actionDock.setScale(this.currentScale);
    }
    this.actionDock.themeMode = this.currentTheme;
    this.actionDock.isVisible = true;
    const mode = (expand === 'vision' || expand === 'controls') ? expand : (expand ? 'controls' : null);
    this.actionDock.expandedMode = mode;
    this.actionDock.isExpanded = Boolean(mode);
    this.arbitrateVisibility('actionDock', { preserveSpeechBubble: preserveBubble });
    this.actionDock.show(mode);
    if (active && active.physics) {
      this.updateAttachedUI(active.physics.x, active.physics.y, Boolean(active.physics.isDragging));
    }
    if (typeof this.setPassThrough === 'function') {
      this.setPassThrough(false);
    }
  }

  hideActionDock(options = {}) {
    if (!this.actionDock) return;
    this.closeAllChromeToIdle(options);
  }

  handlePaceChange(pace) {
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (!active || !active.physics) return;
    active.setPace(pace);
    if (Number(pace) <= 0.25) {
      active.setZenMode(true);
    } else if (active.physics.isZenMode) {
      active.setZenMode(false);
      active.setPace(pace);
    }
    if (this.actionDock) {
      this.actionDock.setPace(pace);
    }
  }

  setHoverModalEnabled(enabled, options = {}) {
    this.hoverModalEnabled = Boolean(enabled);
    if (!this.hoverModalEnabled && this.companionManager && typeof this.companionManager.hideAllHoverCards === 'function') {
      this.companionManager.hideAllHoverCards();
    }
    if (this.companionManager && typeof this.companionManager.updateAllBadges === 'function') {
      this.companionManager.updateAllBadges();
    }
    if (options.persist !== false && typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ hover_modal_enabled: this.hoverModalEnabled });
      }
      if (options.notifyDashboard !== false && typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({
          type: 'hover-modal-updated',
          enabled: this.hoverModalEnabled
        });
      }
    }
    return this.hoverModalEnabled;
  }

  setDoNotDisturb(enabled, options = {}) {
    this.doNotDisturb = Boolean(enabled);
    if (this.doNotDisturb) {
      const isTalkOpen = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
      if (this.speechBubble && this.speechBubble.isVisible && !isTalkOpen) {
        this.speechBubble.hide();
      }
      if (!isTalkOpen && !(this.actionDock && this.actionDock.isVisible)) {
        this.currentActiveOverlayComponent = 'none';
      }
      if (this.actionDock) {
        if (typeof this.actionDock.setUnreadCount === 'function') {
          this.actionDock.setUnreadCount(0);
        } else if (typeof this.actionDock.setUnreadState === 'function') {
          this.actionDock.setUnreadState(false);
        }
      }
      if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach(comp => {
          if (typeof comp.acknowledgeUnread === 'function') {
            comp.acknowledgeUnread();
          } else {
            comp.unreadDialogue = '';
            comp.unreadCount = 0;
          }
          comp.isBubbleCollapsed = false;
          comp.updateBadgeVisibility();
          if (comp.hoverCardVisible && typeof comp.renderHoverCard === 'function') {
            comp.renderHoverCard();
          }
        });
      }
    } else if (this.companionManager && typeof this.companionManager.updateAllBadges === 'function') {
      this.companionManager.updateAllBadges();
    }
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('is-dnd', this.doNotDisturb);
    }
    if (options.persist !== false && typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ do_not_disturb: this.doNotDisturb });
      }
      if (options.notifyDashboard !== false && typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({
          type: 'dnd-updated',
          enabled: this.doNotDisturb
        });
      }
    }
    return this.doNotDisturb;
  }

  applyScalePreset(targetScale, companion = this.companionManager.getActiveCompanion()) {
    const id = companion?.id || companion?.shell?.id;
    if (!id) return this.currentScale;
    const patch = { [id]: OverlaySizes.clamp(targetScale) };
    this.applyShellSizes(patch);
    globalThis.window?.ghostShellApi?.saveSettings?.({ shell_scale_overrides: patch });
    return patch[id];
  }

  applyShellSizes(patch) {
    this.shellSizes.merge(patch);
    const manager = this.companionManager;
    const active = manager.getActiveCompanion();
    for (const id of Object.keys(patch || {})) {
      const comp = manager.companions.get(id);
      if (!comp) continue;
      const scale = this.shellSizes.get(id);
      if (comp === active) this.beginResize();
      if (comp.scale !== scale) comp.applyScale(scale);
      if (comp === active) this.refreshScaleUI();
    }
  }

  toggleCompanionSnooze(comp = null) {
    const target = comp || (this.companionManager ? this.companionManager.getActiveCompanion() : null);
    if (!target) return false;
    const currentlySnoozed = Boolean(target.physics && target.physics.isSnoozed);
    if (currentlySnoozed) {
      this.wakeCompanionSilently(target);
      return false;
    }
    // Entering Snooze closes all open UI cleanly without unaddressed backoff, clears unread, drops unpinned climbers, and shows 4.8s Zzz wave!
    this.closeAllChromeToIdle({ skipBackoff: true });
    if (this.contextMenu && this.contextMenu.isOpen && typeof this.contextMenu.hide === 'function') {
      this.contextMenu.hide();
    }
    this.resetCompanionSession();
    target.setSnoozed(true);
    if (this.actionDock) {
      this.actionDock.isSnoozed = true;
    }
    return true;
  }

  wakeCompanionSilently(comp = null) {
    const target = comp || (this.companionManager ? this.companionManager.getActiveCompanion() : null);
    if (!target) return false;
    if (typeof target.wakeFromSnooze === 'function') {
      target.wakeFromSnooze();
    } else {
      target.setSnoozed(false);
    }
    return true;
  }

  toggleCompanionPin(comp = null) {
    const target = comp || (this.companionManager ? this.companionManager.getActiveCompanion() : null);
    if (!target) return false;
    const nextPin = !(target.physics && target.physics.isPinned);
    target.setPinned(nextPin);
    if (this.actionDock) {
      this.actionDock.isPinned = nextPin;
      if (this.actionDock.isVisible) {
        this.actionDock.render();
      }
    }
    return nextPin;
  }

  triggerSignatureReaction(comp = null) {
    const target = comp || (this.companionManager ? this.companionManager.getActiveCompanion() : null);
    if (!target) return;
    const sigAction = target.shell?.special_action_id || 'special';
    if (this.companionManager && typeof this.companionManager.handleCompanionAction === 'function') {
      this.companionManager.handleCompanionAction(target, sigAction);
    } else if (target.physics) {
      target.physics.triggerAction(sigAction);
    }
  }

  cycleOverlayTheme() {
    this.cycleTheme();
  }

  async _captureVisionFrame(modalityId = 'screenshot') {
    if (this.sensoryRegistry && typeof this.sensoryRegistry.capture === 'function') {
      const percept = await this.sensoryRegistry.capture(modalityId, { userInitiated: true });
      const dataUrl = (percept && (percept.dataUrl || percept.previewDataUrl || (percept.payload && percept.payload.dataUrl))) || null;
      return dataUrl;
    }
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.captureScreenThumbnail === 'function') {
      const cap = await window.ghostShellApi.captureScreenThumbnail({
        modalityId,
        maxWidth: modalityId === 'video' ? 512 : 1024,
        maxHeight: modalityId === 'video' ? 288 : 576,
        quality: 72,
        userInitiated: true
      });
      if (cap && cap.success === false && cap.errorCode) {
        const capErr = new Error(cap.error || `Screen capture blocked (${cap.errorCode}).`);
        capErr.code = cap.errorCode;
        throw capErr;
      }
      if (cap && cap.success && typeof cap.data === 'string') {
        if (Array.isArray(cap.windows) && cap.windows.length > 0) {
          this.latestDesktopWindows = cap.windows;
          if (this.companionManager && typeof this.companionManager.setDesktopWindows === 'function') {
            this.companionManager.setDesktopWindows(cap.windows);
          }
        }
        return cap.data;
      }
      if (typeof cap === 'string') return cap;
    }
    return null;
  }

  _syncVisionTiles() {
    this.isLiveShareActive = Boolean(this._liveSession);
    this.isClipRecording = this._visionRequest?.type === 'clip';
    if (!this.actionDock) return;
    this.actionDock.isLiveShareActive = this.isLiveShareActive;
    this.actionDock.shareStarted = Boolean(this._liveSession?.started);
    this.actionDock.isClipRecording = this.isClipRecording;
    this.actionDock.clipStarted = Boolean(this._visionRequest?.started);
    if (this.actionDock.isVisible) this.actionDock.render();
  }

  _cancelVisionRequest() {
    const request = this._visionRequest;
    if (!request) return;
    this._visionRequest = null;
    request.controller.abort();
    this._syncVisionTiles();
  }

  stopLiveShare() {
    const session = this._liveSession;
    if (this._startingShare) {
      this._startingShare = null;
      window.ghostShellApi?.perceptionSession?.({start:false});
    }
    if (!session) return;
    this._liveSession = null;
    this.physicalDirector?.forgetObservation();
    window.ghostShellApi?.perceptionSession?.({start:false});
    if (!session.wasEnabled) this.sensoryRegistry.setModalityEnabled('liveshare', false);
    this._syncVisionTiles();
    if (session.startedEngine && this.trueAiEngine.isRunning) this.trueAiEngine.stop('Live Share stopped');
  }

  _checkVisionPermissions() {
    if (this.permissionGate?.privacyShieldPaused) this._clearWindowMotion();
    const allowed = id => this.permissionGate.evaluateAccess(id, { userInitiated: true }).allowed;
    if (!allowed('liveshare')) this.stopLiveShare();
    if (this._chatRequest?.modality && !allowed(this._chatRequest.modality)) this.stopGeneration();
    if (this._visionRequest && !allowed(this.isClipRecording ? 'video' : 'screenshot')) this._cancelVisionRequest();
    const attachment = this.talkBar?.attachment;
    if ((attachment?.screen && !allowed('screenshot')) || (attachment?.videoClipFrames && !allowed('video'))) {
      this.talkBar.clearAttachment();
      if (this.talkBar.isVisible) this.talkBar.render();
    }
  }

  async handleVisionTileAction(vAct) {
    const act = String(vAct || '').toLowerCase();
    const active = this.companionManager?.getActiveCompanion();
    if (!active) return;
    const author = _stripEmojis(active.shell?.shortName || active.shell?.name || 'Vision');
    const openComposer = () => {
      this.actionDock?.hide();
      this.showTalkBar(true, { keepSpeechBubble: Boolean(this.speechBubble?.isVisible) });
    };

    if (act === 'live') {
      if (this._liveSession || this._startingShare) return this.stopLiveShare();
      const access = this.permissionGate?.evaluateAccess('liveshare', { userInitiated: true });
      if (!access?.allowed || !this.trueAiEngine || !this.sensoryRegistry) {
        this.actionDock?.hide();
        this.speechBubble?.show(access?.message || 'Live Share is unavailable.', true, { author });
        return;
      }
      // Keep consent local to this session. Never change saved permissions or start
      // a second capture loop alongside the AI engine's existing observation loop.
      if(window.ghostShellApi?.perceptionSession){
        const request = this._startingShare = {};
        const granted = await window.ghostShellApi.perceptionSession({start:true}).catch(() => false);
        if (this._startingShare !== request) return;
        this._startingShare = null;
        if (!granted) return;
        if (active !== this.companionManager?.getActiveCompanion() || this.permissionGate.privacyShieldPaused) {
          window.ghostShellApi.perceptionSession({start:false});
          return;
        }
      } else if (!window.confirm('Share screen snapshots with your companion’s AI until you turn off Live Share or switch companions?')) return;
      this.trueAiEngine.recordUserActivity();
      this._liveSession = {
        startedEngine: !this.trueAiEngine.isRunning,
        wasEnabled: Boolean(this.resourceGovernor?.getChannel('liveshare')?.enabled)
      };
      this.sensoryRegistry.setModalityEnabled('liveshare', true);
      this._syncVisionTiles();
      if (this._liveSession.startedEngine) this.trueAiEngine.start();
      else this.trueAiEngine.executeOodaCycle();
      return;
    }

    const cancelClip = act === 'clip' && this.isClipRecording;
    this._cancelVisionRequest();
    if (cancelClip) return;
    if (act === 'scan') {
      this.actionDock?.hide();
      return this.triggerVisionScan();
    }
    if (act === 'voice' || act === 'attach') {
      openComposer();
      if (act === 'attach') this.talkBar.openFilePicker();
      else if (!this.talkBar.isListening) return this.talkBar.toggleVoiceListening();
      return;
    }
    if (act !== 'snap' && act !== 'clip') return;

    const clip = act === 'clip';
    if (!clip) this.actionDock?.hide();
    const request = this._visionRequest = { type: act, controller: new AbortController() };
    this._syncVisionTiles();
    try {
      if (clip) {
        const recording = await this.sensoryRegistry.recordChatClip(8000, request.controller.signal, () => {
          if (this._visionRequest !== request) return;
          request.started = true;
          this._syncVisionTiles();
        });
        if (this._visionRequest !== request) return;
        this._cancelVisionRequest();
        openComposer();
        this.talkBar.attachFile('8s Clip · 4 frames', true, { videoClipFrames: recording.frames.map(f => f.dataUrl) });
      } else {
        const frame = await this._captureVisionFrame('screenshot');
        if (this._visionRequest !== request) return;
        if (!frame) throw new Error('Screen capture failed. Check screen recording access and try again.');
        openComposer();
        this.talkBar.attachFile('Screen Snap', true, { screen: true, screenshotBase64: frame });
      }
    } catch (err) {
      if (this._visionRequest !== request) return;
      this.actionDock?.hide();
      this.speechBubble?.show(err.message || 'Screen capture blocked.', true, { author });
    } finally {
      if (this._visionRequest === request) this._cancelVisionRequest();
    }
  }

  handleSlashCommand(rawCmd) {
    const raw = String(rawCmd || '').trim();
    if (!raw.startsWith('/')) return false;
    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = (parts[1] || '').toLowerCase();
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;

    switch (cmd) {
      case '/meat':
        this.spawnItem('meat');
        return true;
      case '/coin':
        this.spawnItem('coin');
        return true;
      case '/cake':
      case '/food':
        this.spawnItem('cake');
        return true;
      case '/size': {
        if (arg === '75' || arg === '75%') {
          this.applyScalePreset(0.375);
        } else if (arg === '145' || arg === '145%') {
          this.applyScalePreset(0.725);
        } else if (arg === '100' || arg === '100%') {
          this.applyScalePreset(0.50);
        } else {
          // Cycle 75% -> 100% -> 145%
          const cur = Number(this.currentScale) || 0.50;
          if (Math.abs(cur - 0.375) < 0.03) this.applyScalePreset(0.50);
          else if (Math.abs(cur - 0.50) < 0.03) this.applyScalePreset(0.725);
          else this.applyScalePreset(0.375);
        }
        return true;
      }
      case '/dnd':
      case '/mute': {
        const nextDnd = (arg === 'off' || arg === '0' || arg === 'false' || arg === 'unmute')
          ? false
          : ((arg === 'on' || arg === '1' || arg === 'true' || arg === 'mute') ? true : !this.doNotDisturb);
        this.setDoNotDisturb(nextDnd);
        return true;
      }
      case '/hover':
        this.setHoverModalEnabled(arg === 'on' || (arg !== 'off' && !this.hoverModalEnabled));
        return true;
      case '/snooze':
      case '/sleep':
        if (active && !(active.physics && active.physics.isSnoozed)) {
          this.toggleCompanionSnooze(active);
        }
        return true;
      case '/wake':
        if (active) {
          this.wakeCompanionSilently(active);
        }
        return true;
      case '/pin':
        if (active) {
          this.toggleCompanionPin(active);
        }
        return true;
      case '/theme':
        this.cycleOverlayTheme();
        return true;
      case '/light':
        this.handleQuickAction('lighting');
        return true;
      case '/signature':
        this.triggerSignatureReaction(active);
        return true;
      case '/center':
        if (active) {
          active.center();
          if (active.physics) {
            this.updateAttachedUI(active.physics.x, active.physics.y, false);
          }
        }
        return true;
      case '/stack':
      case '/tower':
        if (this.companionManager && typeof this.companionManager.triggerGroupBehavior === 'function') {
          this.companionManager.triggerGroupBehavior('group_stack', active);
        }
        return true;
      case '/race':
      case '/sprint':
        if (this.companionManager && typeof this.companionManager.triggerGroupBehavior === 'function') {
          this.companionManager.triggerGroupBehavior('group_race', active);
        }
        return true;
      case '/leapfrog':
        if (this.companionManager && typeof this.companionManager.triggerGroupBehavior === 'function') {
          this.companionManager.triggerGroupBehavior('group_leapfrog', active);
        }
        return true;
      case '/clear':
        if (this.speechBubble && this.speechBubble.isVisible) {
          this.speechBubble.hide();
        }
        return true;
      default:
        return false;
    }
  }

  _clearWindowMotion() {
    this._scanTicket = (this._scanTicket || 0) + 1;
    this.latestDesktopWindows = [];
    this.companionManager?.setDesktopWindows?.([]);
    this._nextWindowVisit = this._nextPastoralVisit = null;
  }

  _maybeVisitWindow(now) {
    const manager = this.companionManager;
    if (!this.autoWindowVisits || !this.windowSensingEnabled || this.permissionGate?.privacyShieldPaused ||
        this.isMuteMode() || manager?.isZenMode ||
        this.talkBar?.isVisible || this.actionDock?.isVisible || this.contextMenu?.isOpen || this.speechBubble?.isVisible ||
        !manager?.latestDesktopWindows?.length) return;
    // One visitor at a time. Use the existing spatial heartbeat and cached
    // bounds, with a quiet interval after deployment and each visit.
    this._nextWindowVisit ??= now + 18000;
    this._nextPastoralVisit ??= now + 10000;
    const regularDue = now >= this._nextWindowVisit;
    const pastoralDue = now >= this._nextPastoralVisit;
    if (!regularDue && !pastoralDue) return;
    if (regularDue) this._nextWindowVisit = now + 3000;
    if (pastoralDue) this._nextPastoralVisit = now + 3000;
    const companions = [...manager.companions.values()];
    if (companions.some(c => c.physics?.surfaceRoute)) return;
    const eligible = companions.filter(c => {
      const p = c.physics;
      const pastoral = p?.assetDir === 'ruby_pastoral_hd' && p.shell?.capabilities?.clips?.ledge_dangle;
      if (pastoral ? !pastoralDue : !regularDue) return false;
      return (p?.state === 'idle' || (pastoral && p.state === 'sit')) &&
        Math.abs(p.y - p.floorY) < 3 && p.paceFactor > 0 &&
        !c.isAttentiveHoldActive?.() && !c._scene && !c._typing && !c._pairSession && !p.isAttentiveHold && !p.isPinned && !p.isDragging &&
        !p.isSnoozed && !p.isZenMode && !p.frontFlight && !p.qaHoldMode && !(p.customActionHoldRemainingMs > 0) &&
        !p.stackCarrier && !p._raceSpeedOverride && !p.actionQueue?.length;
    });
    // Ruby gets extra seated visits without taking another shell's turn.
    eligible.sort((a,b) => Number(a.id === this._lastWindowVisitor) - Number(b.id === this._lastWindowVisitor));
    for (const visitor of eligible) {
      const p = visitor.physics;
      const pastoral = p.assetDir === 'ruby_pastoral_hd' && p.shell?.capabilities?.clips?.ledge_dangle;
      if (!p.visitWindow?.(true, Boolean(pastoral))) continue;
      p.surfaceRoute.automatic = true;
      this._lastWindowVisitor = visitor.id;
      this._followWindow(visitor);
      if (pastoral) this._nextPastoralVisit = now + (p.perchSeconds ?? 12) * 1000 + 18000 + Math.random() * 12000;
      else this._nextWindowVisit = now + 75000 + Math.random() * 45000;
      break;
    }
  }

  async visitWindow(companion, preferClimb) {
    const p = companion?.physics;
    const api = globalThis.window?.ghostShellApi;
    const tell = text => this.speechBubble?.show(text, true, { author: companion?.shell?.shortName, chatPaired: false });
    if (!p) return;
    if (this.permissionGate?.privacyShieldPaused) return tell('Window sensing is paused by the Privacy Shutter.');
    if (!this.windowSensingEnabled) return tell('Turn on Window sensing in Settings → General.');
    if (p.isPinned || p.isSnoozed || p.isDragging) return tell('Unpin, wake or release me first.');
    const ticket = this._scanTicket = (this._scanTicket || 0) + 1;
    const state = p.state;
    try {
      const info = await api.getDesktopWindows();
      if (ticket !== this._scanTicket || !this.windowSensingEnabled || this.permissionGate?.privacyShieldPaused ||
          this.companionManager.companions.get(companion.id) !== companion || p.state !== state) return;
      if (!Array.isArray(info?.windows)) return tell('Window positions are unavailable.');
      this.companionManager.setDesktopWindows(info.windows);
      if (!p.visitWindow(preferClimb)) return tell('I need a clear edge. Try moving a window down a little.');
      this._followWindow(companion);
    } catch (_) {
      if (ticket === this._scanTicket) tell('Window positions are unavailable.');
    }
  }

  _followWindow(companion) {
    const api = globalThis.window?.ghostShellApi;
    // The Windows taskbar tracker already streams updates every 400 ms.
    if (api?.platform === 'darwin' && companion.physics?.surfaceRoute?.id!==-100) this._trackScannedWindow(companion, api);
  }

  async triggerVisionScan() {
    const active = this.companionManager?.getActiveCompanion();
    const p = active?.physics;
    const api = typeof window !== 'undefined' && window.ghostShellApi;
    const author = active?.shell?.shortName || 'Visual Scan';
    const tell = message => {
      this.speechBubble?.setChatPaired?.(false);
      this.speechBubble?.setWingOpen?.(false);
      this.speechBubble?.show(message, true, { author, chatPaired: false });
    };
    if (!p) return tell('Deploy a companion first.');
    if (!this.windowSensingEnabled) return tell('Turn on Window sensing in Settings → General.');
    if (this.permissionGate?.privacyShieldPaused) return tell('Privacy Shutter is on. Visual Scan is paused.');
    if (p.isPinned || p.isDragging || p.isSnoozed) return tell('Unpin, release or wake me before scanning.');
    this.updateAttachedUI(p.x, p.y, false);
    tell('Looking for a clear window edge…');
    const ticket = this._scanTicket = (this._scanTicket || 0) + 1;
    const stillCurrent = () => ticket === this._scanTicket &&
      active === this.companionManager?.getActiveCompanion() && !this.permissionGate?.privacyShieldPaused;
    try {
      // Let the dock clear before looking for edges. The main process returns
      // rectangles only and enforces the same consent rules as screen capture.
      await new Promise(resolve => setTimeout(resolve, 160));
      if (!stillCurrent()) return;
      const result = await api.captureScreenThumbnail({
        surfaceScan: true, userInitiated: true, maxWidth: 1440, maxHeight: 1000
      });
      if (!stillCurrent()) return;
      if (!result?.success) return tell(result?.error || 'Visual Scan could not read the desktop.');
      const wins = result.windows || [];
      this.latestDesktopWindows = wins;
      this.companionManager.setDesktopWindows(wins);
      const key = String(result.panelWindowId || wins[0]?.hwnd || '');
      const last = active._lastSurfaceScan;
      const next = last?.key === key && Date.now()-last.time < 45000 ? last.index+1 : 0;
      const visit = p.visitSurface(result.panels || [], result.panelWindowId, next);
      if (!visit) return tell('No clear ledge here. Try moving a window down or making me smaller.');
      active._lastSurfaceScan = {key, index: next % visit.count, time: Date.now()};
      const where = visit.panel ? 'the panel' : 'the window';
      const motion = visit.climb ? 'Climbing' : 'Jumping to';
      const extra = result.boundsOnly
        ? ' Window edges only. Screen Recording access enables panel detection.'
        : visit.count > 1 ? ' Scan again for another edge.' : '';
      tell(motion + ' ' + where + '.' + extra);
      this._followWindow(active);
      return visit;
    } catch (_) {
      if (stillCurrent()) tell('Visual Scan failed. Try again with a window in view.');
    }
  }

  _trackScannedWindow(active, api) {
    // Refresh bounds during a visit, never take another screenshot. Serialize
    // requests so a slow window query cannot overtake the next one.
    clearTimeout(active._ledgeTimer);
    const p = active.physics;
    const route = p.surfaceRoute;
    const current = () => route && route === p.surfaceRoute &&
      this.companionManager?.companions?.get(active.id) === active;
    const follow = async () => {
      if (!current()) return;
      if (!this.windowSensingEnabled || this.permissionGate?.privacyShieldPaused) {
        p.stopSurfaceVisit();
        return;
      }
      try {
        const info = await api.getDesktopWindows();
        if (current() && Array.isArray(info?.windows)) {
          this.latestDesktopWindows = info.windows;
          this.companionManager.setDesktopWindows(info.windows);
        }
      } catch (_) { /* The regular tracker can also supply the next update. */ }
      if (current()) active._ledgeTimer = setTimeout(follow, 320);
    };
    if (api.getDesktopWindows) active._ledgeTimer = setTimeout(follow, 320);
  }

  resetCompanionSession() {
    this.stopGeneration();
    this.stopLiveShare();
    this._cancelVisionRequest();
    this._scanTicket = (this._scanTicket || 0) + 1;
    this.talkBar?.stopListening();
    this.talkBar?.clearAttachment();
    this.talkBar?.setReplyContext(null);
  }

  stopGeneration() {
    const request = this._chatRequest;
    if (!request) return;
    this._chatRequest = null;
    if (request.sent) globalThis.window?.ghostShellApi?.cancelChatMessage?.(request.id)?.catch?.(console.warn);
    this.talkBar?.setBusy(false);
    if (this.speechBubble?.isThinking) this.speechBubble.hide();
  }

  async handleUserWhisper(text, visionAttached, attachment = {}) {
    this.stopGeneration();
    const request = this._chatRequest = {
      id: globalThis.crypto.randomUUID(), sent: false,
      modality: attachment.videoClipFrames ? 'video' : attachment.screen ? 'screenshot' : null
    };
    const curComp = this.companionManager.getActiveCompanion();
    if (curComp && typeof curComp.resetIgnoredAutonomousBackoff === 'function') {
      curComp.resetIgnoredAutonomousBackoff();
    }
    const name = _stripEmojis(curComp ? (curComp.shell.shortName || curComp.shell.name) : 'Companion');
    const id = curComp ? curComp.shell.id : 'ghostshell_shimeji';
    if (text?.trim()) globalThis.Growth?.earn(curComp?.shell, 'chat');

    if (this.worldBlackboard) {
      if (typeof this.worldBlackboard.recordUserActivity === 'function') {
        this.worldBlackboard.recordUserActivity('chat');
      }
      if (typeof this.worldBlackboard.emitEvent === 'function') {
        this.worldBlackboard.emitEvent('USER_CHAT', { shellId: id, hasVision: Boolean(visionAttached) });
      }
    }
    if (curComp && curComp.consciousness && typeof curComp.consciousness.feed === 'function') {
      curComp.consciousness.feed({
        type: 'USER_WHISPER',
        origin: 'EXTERNAL',
        modality: 'chat',
        summary: `User whispered: ${String(text || '').slice(0, 120)}`,
        metadata: { visionAttached: Boolean(visionAttached) },
        salience: 0.9,
        valenceDelta: 0.2,
        arousalDelta: 0.15,
        drivesDelta: { socialDrive: -0.25, curiosity: 0.12, playfulness: 0.1 }
      });
    }

    const keepChatPaired = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
    if (this.speechBubble) {
      this.speechBubble.setWingOpen?.(false);
      this.speechBubble.setChatPaired?.(keepChatPaired);
      this.speechBubble.showThinking({ author: name, zIndex: 2400 });
    }
    if (this.talkBar && typeof this.talkBar.setBusy === 'function') {
      this.talkBar.setBusy(true);
    }

    let reply;

    const consciousnessContext = (curComp && curComp.consciousness && typeof curComp.consciousness.samplePromptContext === 'function')
      ? curComp.consciousness.samplePromptContext()
      : '';
    const personaBlock = (this.cardStore && typeof this.cardStore.buildPromptPersonaBlock === 'function')
      ? this.cardStore.buildPromptPersonaBlock(curComp ? curComp.shell : id)
      : '';
    const selectedModel = this.talkBar?.models?.[this.talkBar.modelIdx];
    let { screenshotBase64 = null, videoClipFrames = null, fileText = null } = attachment;
    try {
      if (visionAttached && !screenshotBase64 && !videoClipFrames) {
        screenshotBase64 = await this._captureVisionFrame('screenshot');
        if (request !== this._chatRequest) return;
        if (!screenshotBase64) throw new Error('Screen capture failed. Check your screen recording permissions.');
      }
      const api = globalThis.window?.ghostShellApi;
      if (!api) throw new Error('Chat is unavailable.');
      request.sent = true;
      const result = api.sendMultimodalChatMessage
        ? await api.sendMultimodalChatMessage({
          requestId: request.id, shellId: id, text, model: selectedModel,
          consciousnessContext, personaBlock, screenshotBase64, videoClipFrames, fileText, replyTo: attachment.replyTo
        })
        : await api.sendChatMessage(id, text, selectedModel);
      if (request !== this._chatRequest) return;
      if (!result?.text) throw new Error(result?.error || 'Could not send the message. Please try again.');
      reply = result.text;
    } catch (err) {
      if (request !== this._chatRequest) return;
      this.speechBubble?.show(err.message || 'Could not send the message.', true, { author: name, chatPaired: keepChatPaired });
      return;
    } finally {
      if (request === this._chatRequest) {
        this._chatRequest = null;
        this.talkBar?.setBusy(false);
      }
    }

    const cleanReply = _stripEmojis(reply) || reply;
    const stillPaired = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));

    if (this.speechBubble) {
      this.speechBubble.show(cleanReply, true, {
        author: name,
        promptContext: text,
        chatPaired: stillPaired,
        wingOpen: false,
        zIndex: 2400
      });
    }
    if (curComp) {
      curComp.physics.triggerAction('jump');
      curComp.onBubbleShown();
      if (curComp.physics) {
        this.updateAttachedUI(curComp.physics.x, curComp.physics.y, Boolean(curComp.physics.isDragging));
      }
    }
  }

  dismissActiveShell() {
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (!active) return;
    const activeId = active.id;
    this.closeAllChromeToIdle({ skipBackoff: true });
    if (this.companionManager && typeof this.companionManager.recallCompanion === 'function') {
      this.companionManager.recallCompanion(activeId);
    }
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.recallShell === 'function') {
      window.ghostShellApi.recallShell(activeId);
    }
  }

  cycleTheme() {
    const themeOrder = Object.keys(ThemesData);
    const curIdx = themeOrder.indexOf(this.currentTheme);
    const nextTheme = themeOrder[(curIdx + 1) % themeOrder.length];
    this.setTheme(nextTheme);
  }

  setTheme(themeName) {
    this.applyTheme(themeName);

    if (typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({ theme: themeName });
      }
      if (typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({ type: 'theme-changed', theme: themeName });
      }
    }
  }

  applyTheme(themeName) {
    this.currentTheme = themeName;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', themeName);
    }
    if (this.actionDock) {
      this.actionDock.themeMode = themeName;
      if (this.actionDock.isVisible) {
        this.actionDock.render();
      }
    }
  }

  handleDashboardMessage(msg) {
    if (!msg) return;
    if (msg.type === 'overlay-pointer') {
      this.reconcileOverlayPointer(msg.x, msg.y);
      return;
    }
    if (msg.type === 'shell-evolution-ended') {
      globalThis.Growth?.resume(this, msg);
      return;
    }
    if (msg.type === 'shell-growth') {
      // The hover pill owns desktop progress. Keep the separate reward toast in the hub.
      globalThis.Growth?.overlay(this, { grant: msg.grant, feedback: false });
      return;
    }
    if (msg.type === 'deploy-shell') {
      if (msg.localPack) registerModularShellCatalogFunc([msg.localPack]);
      this.companionManager.deployCompanion(msg.shellId);
    } else if (msg.type === 'recall-shell') {
      this.companionManager.recallCompanion(msg.shellId);
    } else if (msg.type === 'sync-deployed-shells') {
      if (Array.isArray(msg.deployedShells)) {
        this.companionManager.syncDeployedShells(msg.deployedShells);
        for (const [id, point] of Object.entries(msg.drops || {})) {
          const p = this.companionManager.companions.get(id)?.physics;
          if (!p) continue;
          p.x = Math.max(p.leftWallX, Math.min(p.rightWallX, point.x - p.width / 2));
          p.y = Math.max(p.ceilingY, Math.min(p.floorY, point.y - p.height / 2));
          p.isDeploymentDrop = false;
          p.vx = p.vy = 0;
          p.setState(PhysicsState.FALL);
          p._emitTick();
        }
      }
    } else if (msg.type === 'switch-shell') {
      this.currentShellId = msg.shellId;
      if (this.companionManager.companions.has(msg.shellId)) {
        this.companionManager.focusCompanion(msg.shellId, false);
        const comp = this.companionManager.getActiveCompanion();
        if (comp) {
          this.dispatchDialogue(`Switched to ${_stripEmojis(comp.shell.name)}! ${_stripEmojis(comp.shell.quote)}`, true, { author: _stripEmojis(comp.shell.shortName || comp.shell.name) }, comp.id);
        }
      }
    } else if (msg.type === 'theme-changed') {
      this.applyTheme(msg.theme);
    } else if (msg.type === 'hover-modal-updated' && msg.enabled !== undefined) {
      this.setHoverModalEnabled(msg.enabled, { persist: false, notifyDashboard: false });
    } else if (msg.type === 'dnd-updated' && msg.enabled !== undefined) {
      this.setDoNotDisturb(msg.enabled, { persist: false, notifyDashboard: false });
    } else if (msg.type === 'lighting-updated' && msg.lighting_enabled !== undefined) {
      this.setLightingEnabled(msg.lighting_enabled, { resetOverrides: msg.reset_overrides !== false });
    } else if (msg.type === 'shell-lighting-updated' && msg.shellId) {
      if (msg.shell_lighting_overrides && typeof msg.shell_lighting_overrides === 'object') {
        this.shellLightingOverrides = { ...msg.shell_lighting_overrides };
        if (this.companionManager) {
          this.companionManager.shellLightingOverrides = { ...this.shellLightingOverrides };
        }
      }
      if (msg.enabled !== undefined) {
        this.setShellLightingEnabled(msg.shellId, msg.enabled, { persist: false, notifyDashboard: false });
      } else if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach(comp => {
          if (typeof comp.setLightingEnabled === 'function') {
            comp.setLightingEnabled(this.isShellLightingEnabled(comp.id));
          }
        });
      }
    } else if (msg.type === 'zen-mode-updated') {
      this.companionManager.setZenMode(msg.zenMode);
    } else if (msg.type === 'action') {
      const targetComp = (msg.shellId && this.companionManager.companions.has(msg.shellId))
        ? this.companionManager.companions.get(msg.shellId)
        : this.companionManager.getActiveCompanion();
      if (targetComp) {
        const opts = msg.options || {};
        if (opts.endPackPreview && (targetComp.shell?.id !== msg.shellId || !targetComp.physics?._qaRepeatAction?.startsWith('clip_'))) return;
        if (typeof this.companionManager.handleCompanionAction === 'function') {
          this.companionManager.handleCompanionAction(targetComp, msg.action, opts);
        } else {
          targetComp.physics.triggerAction(msg.action, opts);
        }
      }
    } else if (msg.type === 'typing-activity') {
      if (this.physicalDirector) this.physicalDirector.keyActive = msg.active === true;
      this.companionManager.typing?.activity(msg);
    } else if (msg.type === 'shell-sizes') {
      this.applyShellSizes(msg.patch);
    } else if (msg.type === 'scale-updated' && msg.scale !== undefined) {
      this.setScale(msg.scale, { persist: false, notifyDashboard: false });
    } else if (msg.type === 'settings-updated' && msg.settings) {
      if (msg.settings.evolution_enabled !== undefined) globalThis.Growth?.toggle(this, msg.settings.evolution_enabled);
      if (msg.settings.shell_scale_overrides) this.applyShellSizes(msg.settings.shell_scale_overrides);
      if (msg.settings.scale !== undefined) {
        this.setScale(msg.settings.scale, { persist: false, notifyDashboard: false });
      }
      if (msg.settings.fps) {
        this.currentFps = msg.settings.fps;
        this.companionManager.setFps(msg.settings.fps);
        if (this.actionDock) this.actionDock.setFps(msg.settings.fps);
      }
      if (msg.settings.pace_factor !== undefined) {
        this.setPaceFactor(msg.settings.pace_factor);
      }
      if (msg.settings.zen_sanctuary_mode !== undefined) {
        this.companionManager.setZenMode(msg.settings.zen_sanctuary_mode);
      }
      if (msg.settings.chat_display_mode !== undefined) {
        this.setChatDisplayMode(msg.settings.chat_display_mode);
      }
      if (msg.settings.hide_chat_bubble !== undefined || msg.settings.bubble_style === 'HIDDEN') {
        this.setHideChatBubble(Boolean(msg.settings.hide_chat_bubble || msg.settings.bubble_style === 'HIDDEN' || msg.settings.chat_display_mode === 'hide chat bubble'), { persist: false, notifyDashboard: false });
      }
      if (msg.settings.hover_modal_enabled !== undefined) {
        this.setHoverModalEnabled(msg.settings.hover_modal_enabled, { persist: false, notifyDashboard: false });
      }
      if (msg.settings.do_not_disturb !== undefined) {
        this.setDoNotDisturb(msg.settings.do_not_disturb, { persist: false, notifyDashboard: false });
      }
      this.applyPhysicsSettings(msg.settings);
      if (msg.settings.auto_item_spawns_enabled !== undefined && this.itemSpawner) {
        const wasEnabled = Boolean(this.itemSpawner.isAutoSpawnEnabled);
        const nextEnabled = Boolean(msg.settings.auto_item_spawns_enabled);
        this.itemSpawner.setAutoSpawnEnabled(nextEnabled);
        if (!wasEnabled && nextEnabled && this.worldAiDirector && typeof this.worldAiDirector.resetSpawnSchedule === 'function') {
          this.worldAiDirector.resetSpawnSchedule();
        }
      }
      if (msg.settings.item_spawn_interval_sec !== undefined) {
        if (this.itemSpawner) {
          this.itemSpawner.setSpawnInterval(msg.settings.item_spawn_interval_sec);
        }
        if (this.worldAiDirector && typeof this.worldAiDirector.setBaseSpawnIntervalMs === 'function') {
          const sec = Number(msg.settings.item_spawn_interval_sec);
          if (Number.isFinite(sec) && sec > 0) {
            this.worldAiDirector.setBaseSpawnIntervalMs(sec * 1000);
          }
        }
      }
      if (msg.settings.item_stats !== undefined) {
        this.itemStats = msg.settings.item_stats;
      }
      if (msg.settings.mute_level !== undefined) {
        this.setMuteLevel(msg.settings.mute_level);
      } else if (msg.settings.speech_cadence) {
        this.handleCadenceChange(msg.settings.speech_cadence);
      }
      if (this.cardStore && typeof this.cardStore.hydrateFromSettings === 'function') {
        this.cardStore.hydrateFromSettings(msg.settings);
      }
      if (msg.settings.governor_profile && this.resourceGovernor && typeof this.resourceGovernor.applyProfile === 'function') {
        this.resourceGovernor.applyProfile(msg.settings.governor_profile);
      }
      if (msg.settings.governor_config && this.resourceGovernor && typeof this.resourceGovernor.hydrate === 'function') {
        this.resourceGovernor.hydrate(msg.settings.governor_config);
      }
      if (msg.settings.sensory_permissions_config && this.permissionGate && typeof this.permissionGate.hydrate === 'function') {
        this.permissionGate.hydrate(msg.settings.sensory_permissions_config);
        this._checkVisionPermissions();
      }
    } else if (msg.type === 'vision-scan') {
      this.triggerVisionScan();
    } else if (msg.type === 'sensory-permissions-updated' && msg.config) {
      if (this.permissionGate && typeof this.permissionGate.hydrate === 'function') {
        this.permissionGate.hydrate(msg.config);
        this._checkVisionPermissions();
      }
    } else if (msg.type === 'shell-module-installed') {
      applyShellCatalogFunc(msg);
    } else if (msg.type === 'user-chat-event') {
      if (this.worldBlackboard) {
        if (typeof this.worldBlackboard.recordUserActivity === 'function') {
          this.worldBlackboard.recordUserActivity('chat');
        }
        if (typeof this.worldBlackboard.emitEvent === 'function') {
          this.worldBlackboard.emitEvent('USER_CHAT', {
            shellId: msg.shellId || this.currentShellId,
            hasVision: Boolean(msg.hasVision),
            hasVideoClip: Boolean(msg.hasVideoClip)
          });
        }
      }
      const targetComp = (msg.shellId && this.companionManager.companions.has(msg.shellId))
        ? this.companionManager.companions.get(msg.shellId)
        : this.companionManager.getActiveCompanion();
      if (targetComp && targetComp.consciousness && typeof targetComp.consciousness.feed === 'function') {
        targetComp.consciousness.feed({
          type: 'USER_CHAT',
          origin: 'EXTERNAL',
          modality: msg.hasVideoClip ? 'video' : (msg.hasVision ? 'screenshot' : 'chat'),
          summary: `Dashboard chat: ${String(msg.text || '').slice(0, 120)}`,
          salience: 0.88,
          valenceDelta: 0.2,
          arousalDelta: 0.14,
          drivesDelta: { socialDrive: -0.25, curiosity: 0.12 }
        });
      }
    } else if (msg.type === 'spawn-item' || msg.type === 'drop-item') {
      const type = msg.itemType || msg.item || 'coin';
      this.spawnItem(type, msg.x, msg.y);
    } else if (msg.type === 'mute-level-updated' || msg.type === 'set-mute-level') {
      if (msg.mute_level !== undefined || msg.muteLevel !== undefined || msg.level !== undefined) {
        this.setMuteLevel(msg.mute_level || msg.muteLevel || msg.level);
      }
    } else if (msg.type === 'chat-display-mode-updated' && msg.mode) {
      this.setChatDisplayMode(msg.mode);
    } else if (msg.type === 'hide-chat-bubble-updated' && msg.enabled !== undefined) {
      this.setHideChatBubble(msg.enabled, { persist: false, notifyDashboard: false });
    } else if (msg.type === 'companion-dialogue' || msg.type === 'thought') {
      this.dispatchDialogue(msg.text, msg.stream !== false, msg.options, msg.shellId);
    } else if (msg.type === 'pace-updated' && msg.pace !== undefined) {
      this.setPaceFactor(msg.pace);
    } else if (msg.type === 'toggle-dock') {
      this.toggleActionDock(msg.shellId);
    } else if (msg.type === 'show-dock') {
      this.showActionDock();
    } else if (msg.type === 'hide-dock') {
      this.hideActionDock();
    } else if (msg.type === 'toggle-true-ai') {
      this.toggleTrueAiMode();
    } else if (msg.type === 'set-true-ai-cadence' && msg.seconds) {
      this.setTrueAiCadence(msg.seconds);
    } else if (msg.type === 'cadence-updated' || msg.type === 'set-cadence') {
      if (msg.cadence) {
        this.handleCadenceChange(msg.cadence);
      }
    } else if (msg.type === 'taskbar-update' && msg.taskbar) {
      this.handleTaskbarUpdate(msg.taskbar);
      if (Array.isArray(msg.taskbar.windows)) {
        this.latestDesktopWindows = msg.taskbar.windows;
        if (this.companionManager && typeof this.companionManager.setDesktopWindows === 'function') {
          this.companionManager.setDesktopWindows(msg.taskbar.windows);
        }
      }
    } else if (msg.type === 'desktop-windows-updated') {
      const nextWins = Array.isArray(msg.windows) ? msg.windows : [];
      this.latestDesktopWindows = nextWins;
      if (this.companionManager && typeof this.companionManager.setDesktopWindows === 'function') {
        this.companionManager.setDesktopWindows(nextWins);
      }
    } else if (msg.type === 'display-topology-updated' && msg.topology) {
      this.setDisplayTopology(msg.topology);
    } else if (msg.type === 'display-metrics-updated') {
      if (msg.topology) {
        this.setDisplayTopology(msg.topology);
      }
      if (msg.floorOffset !== undefined) {
        this.handleTaskbarUpdate({ floorOffset: msg.floorOffset });
      }
    } else if (msg.type === 'governor-profile-updated' && msg.profileId) {
      if (this.resourceGovernor && typeof this.resourceGovernor.applyProfile === 'function') {
        const applied = this.resourceGovernor.applyProfile(msg.profileId);
        if (applied && applied.targetFps) {
          this.currentFps = applied.targetFps;
          this.companionManager.setFps(applied.targetFps);
          if (this.actionDock) this.actionDock.setFps(applied.targetFps);
        }
      }
    } else if (msg.type === 'governor-channel-updated' && msg.channelId) {
      if (this.resourceGovernor) {
        if (msg.enabled !== undefined && typeof this.resourceGovernor.setChannelEnabled === 'function') {
          if (!msg.enabled && msg.channelId === 'liveshare') this.stopLiveShare();
          if (!msg.enabled && msg.channelId === 'video' && this.isClipRecording) this._cancelVisionRequest();
          this.resourceGovernor.setChannelEnabled(msg.channelId, msg.enabled);
        }
        if (msg.priority !== undefined && typeof this.resourceGovernor.setChannelPriority === 'function') {
          this.resourceGovernor.setChannelPriority(msg.channelId, msg.priority);
        }
      }
    } else if (msg.type === 'sensory-permission-updated' && msg.modalityId && msg.state) {
      if (this.permissionGate && typeof this.permissionGate.setPermission === 'function') {
        this.permissionGate.setPermission(msg.modalityId, msg.state);
        this._checkVisionPermissions();
      }
    } else if (msg.type === 'privacy-shield-updated' && msg.paused !== undefined) {
      if (this.permissionGate && typeof this.permissionGate.setPrivacyShield === 'function') {
        this.permissionGate.setPrivacyShield(msg.paused);
        this._checkVisionPermissions();
      }
    } else if (msg.type === 'request-engine-telemetry') {
      this.notifyDashboard({
        type: 'engine-telemetry',
        telemetry: this.getEngineTelemetry()
      });
    }
  }

  handleOverlayMessage(msg) {
    return this.handleDashboardMessage(msg);
  }

  handleTaskbarUpdate(taskbarInfo) {
    if (!taskbarInfo) return;
    const offset = taskbarInfo.floorOffset !== undefined ? taskbarInfo.floorOffset : 0;
    this.currentFloorOffset = offset;
    if (taskbarInfo.autoHide !== undefined) {
      this.taskbarAutoHide = Boolean(taskbarInfo.autoHide);
    }
    if (this.companionManager && typeof this.companionManager.setFloorOffset === 'function') {
      this.companionManager.setFloorOffset(offset, false, this.taskbarAutoHide);
    }
    const active = this.companionManager ? this.companionManager.getActiveCompanion() : null;
    if (active && active.physics) {
      this.updateAttachedUI(active.physics.x, active.physics.y, active.physics.isDragging);
    }
  }

  isChatBubbleHidden() {
    return Boolean(
      this.hideChatBubble ||
      this.chatDisplayMode === 'hide chat bubble' ||
      this.chatDisplayMode === 'hidden' ||
      this.chatDisplayMode === 'HIDDEN'
    );
  }

  setHideChatBubble(enabled, options = {}) {
    const nextHidden = Boolean(enabled);
    if (nextHidden) {
      this.setChatDisplayMode('hide chat bubble');
    } else if (this.isChatBubbleHidden()) {
      this.setChatDisplayMode('show chat notification bubble');
    } else {
      this.hideChatBubble = false;
    }
    if (options.persist !== false && typeof window !== 'undefined' && window.ghostShellApi) {
      if (typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings({
          hide_chat_bubble: nextHidden,
          chat_display_mode: this.chatDisplayMode,
          bubble_style: nextHidden ? 'HIDDEN' : (this.chatDisplayMode === 'show chat message' ? 'FLOATING_BALLOON' : 'COMPACT_BADGE')
        });
      }
      if (options.notifyDashboard !== false && typeof window.ghostShellApi.notifyDashboard === 'function') {
        window.ghostShellApi.notifyDashboard({
          type: 'hide-chat-bubble-updated',
          enabled: nextHidden
        });
      }
    }
    return this.isChatBubbleHidden();
  }

  setChatDisplayMode(mode) {
    const raw = typeof mode === 'string' ? mode.trim() : '';
    const isHiddenMode = raw === 'hide chat bubble' || raw === 'hidden' || raw === 'HIDDEN' || raw === 'HideChatBubble';
    this.chatDisplayMode = isHiddenMode ? 'hide chat bubble' : (raw || 'show chat notification bubble');
    this.hideChatBubble = isHiddenMode;

    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('is-chat-bubble-hidden', isHiddenMode);
    }

    if (isHiddenMode) {
      const isTalkOpen = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
      if (this.speechBubble && this.speechBubble.isVisible && !isTalkOpen) {
        this.speechBubble.hide();
      }
      if (!isTalkOpen && !(this.actionDock && this.actionDock.isVisible)) {
        this.currentActiveOverlayComponent = 'none';
      }
      if (this.actionDock && typeof this.actionDock.setUnreadCount === 'function') {
        this.actionDock.setUnreadCount(0);
      }
      if (this.companionManager && this.companionManager.companions) {
        this.companionManager.companions.forEach(comp => {
          if (comp.options) {
            comp.options.chatDisplayMode = 'hide chat bubble';
            comp.options.hideChatBubble = true;
          }
          if (typeof comp.acknowledgeUnread === 'function') {
            comp.acknowledgeUnread({ resetIgnoredBackoff: false });
          } else {
            comp.unreadCount = 0;
            comp.unreadDialogue = '';
          }
          comp.isBubbleCollapsed = true;
          comp.updateBadgeVisibility();
          if (typeof comp._updateHoverCardContent === 'function') {
            comp._updateHoverCardContent();
          }
        });
      }
      return;
    }

    if (this.chatDisplayMode === 'show chat notification bubble') {
      if (this.speechBubble && this.speechBubble.isVisible) {
        this.speechBubble.hide();
      }
      this.currentActiveOverlayComponent = 'none';
    }
    if (this.companionManager && this.companionManager.companions) {
      this.companionManager.companions.forEach(comp => {
        if (comp.options) {
          comp.options.chatDisplayMode = this.chatDisplayMode;
          comp.options.hideChatBubble = false;
        }
        if (this.chatDisplayMode === 'show chat message') {
          if ((comp.unreadCount > 0 || comp.unreadDialogue) && comp.isBubbleCollapsed) {
            const txt = typeof comp.acknowledgeUnread === 'function' ? comp.acknowledgeUnread() : comp.unreadDialogue;
            comp.unreadDialogue = '';
            comp.isBubbleCollapsed = false;
            comp.updateBadgeVisibility();
            if (!this.isMuteMode() && txt && this.speechBubble && (comp.isFocused || this.companionManager.companions.size === 1 || comp.id === this.companionManager.activeCompanionId)) {
              this.arbitrateVisibility('speechBubble');
              if (this.actionDock && this.actionDock.isVisible) {
                this.actionDock.hide();
              }
              this.speechBubble.setChatPaired?.(false);
              this.speechBubble.setWingOpen?.(false);
              this.speechBubble.show(_stripEmojis(txt), true, {
                author: _stripEmojis(comp.shell.shortName || comp.shell.name),
                forceOpenBubble: true,
                chatPaired: false
              });
            }
          } else {
            comp.updateBadgeVisibility();
          }
        } else {
          comp.updateBadgeVisibility();
        }
      });
    }
    if (this.chatDisplayMode === 'show chat notification bubble') {
      this.arbitrateVisibility('none');
      if (this.companionManager && typeof this.companionManager.updateAllBadges === 'function') {
        this.companionManager.updateAllBadges();
      }
    }
  }

  dispatchDialogue(text, stream = true, options = {}, shellId = null) {
    if (this.isMuteMode() && !(options && options.force)) {
      return;
    }
    let targetComp = null;
    if (shellId && this.companionManager) {
      targetComp = this.companionManager.companions.get(shellId) || null;
      if (!targetComp && typeof this.companionManager._resolveDeployedKey === 'function') {
        const resolvedKey = this.companionManager._resolveDeployedKey(shellId);
        if (resolvedKey) targetComp = this.companionManager.companions.get(resolvedKey) || null;
      }
    } else if (this.companionManager) {
      targetComp = this.companionManager.getActiveCompanion();
    }
    if (!targetComp) return;

    // Total silence during Snooze: suppress all autonomous/incoming dialogue & notifications while sleeping!
    if (targetComp.physics && targetComp.physics.isSnoozed) {
      return;
    }

    const cleanText = _stripEmojis(text || '');
    if (!cleanText) return false;

    const isAutonomous = Boolean(options && options.autonomous);
    const isTalkOpenNow = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));

    // Completely Hide Chat Bubble mode: suppress all overhead notification & unprompted speech bubbles unless Talk Bar is actively open
    if (this.isChatBubbleHidden() && !(options && options.force) && !(isTalkOpenNow && !isAutonomous)) {
      targetComp.updateBadgeVisibility();
      return false;
    }

    const nowMs = (options && Number.isFinite(options.nowMs)) ? options.nowMs : Date.now();
    if (isAutonomous && !(options && options.force)) {
      if (typeof targetComp.canAcceptAutonomousDialogue === 'function' && !targetComp.canAcceptAutonomousDialogue(nowMs)) {
        return false;
      }
      if (typeof targetComp.recordAutonomousDialogueSent === 'function') {
        targetComp.recordAutonomousDialogueSent(nowMs);
      }
    } else if (!isAutonomous && typeof targetComp.resetIgnoredAutonomousBackoff === 'function') {
      targetComp.resetIgnoredAutonomousBackoff();
    }

    const isInteractiveTrayOpen = Boolean(
      (this.actionDock && this.actionDock.isVisible) ||
      this.isTalkBarVisible ||
      (this.talkBar && this.talkBar.isVisible)
    );

    // Interactivity guard: background/autonomous banter or delayed greetings must NEVER close an open Action Dock or Talk Bar
    if (isAutonomous && isInteractiveTrayOpen && !(options && options.forceOpenBubble)) {
      if (typeof targetComp.setUnreadDialogue === 'function') {
        targetComp.setUnreadDialogue(cleanText);
      }
      if (this.actionDock && typeof this.actionDock.setUnreadCount === 'function') {
        this.actionDock.setUnreadCount(targetComp.unreadCount || 1);
      } else if (this.actionDock && typeof this.actionDock.setUnreadState === 'function') {
        this.actionDock.setUnreadState(true);
      }
      return true;
    }

    if (this.chatDisplayMode === 'show chat notification bubble' && !(options && options.forceOpenBubble)) {
      targetComp.setUnreadDialogue(cleanText);
      targetComp.updateBadgeVisibility();
    } else {
      this.companionManager.focusCompanion(targetComp.id, false);
      const pairWithTalk = Boolean(this.isTalkBarVisible || (this.talkBar && this.talkBar.isVisible));
      if (!pairWithTalk && this.actionDock && this.actionDock.isVisible) {
        this.actionDock.hide();
      }
      if (this.speechBubble) {
        this.speechBubble.setWingOpen?.(false);
        this.speechBubble.setChatPaired?.(pairWithTalk);
        this.arbitrateVisibility('speechBubble', { preserveTalkBar: pairWithTalk });
        this.speechBubble.show(cleanText, stream, Object.assign({
          author: _stripEmojis(targetComp.shell.shortName || targetComp.shell.name),
          chatPaired: pairWithTalk,
          wingOpen: false,
          zIndex: 2400
        }, options));
      }
      targetComp.onBubbleShown({ userInitiated: !isAutonomous });
      if (targetComp.physics) {
        this.updateAttachedUI(targetComp.physics.x, targetComp.physics.y, Boolean(targetComp.physics.isDragging));
      }
    }
    return true;
  }

  // Drag to Close Target methods (1:1 with user directive)
  _positionDragCloseTargetForPoint(clientX, clientY) {
    const el = this.dragCloseTargetEl || (typeof document !== 'undefined' ? document.getElementById('dragCloseTarget') : null);
    if (!el || !el.style) return;
    if (
      this.displayTopology &&
      Array.isArray(this.displayTopology.monitors) &&
      this.displayTopology.monitors.length > 1 &&
      DisplayTopologyLib &&
      typeof DisplayTopologyLib.resolveMonitorForCompanion === 'function'
    ) {
      const px = Number.isFinite(clientX) ? clientX : (this._lastPointerPos ? this._lastPointerPos.x : 400);
      const py = Number.isFinite(clientY) ? clientY : (this._lastPointerPos ? this._lastPointerPos.y : 400);
      const mon = DisplayTopologyLib.resolveMonitorForCompanion(this.displayTopology, px - 30, py - 30, 60, 60);
      const wa = (mon && (mon.localWorkArea || mon.localBounds)) || null;
      if (wa && wa.width > 0 && wa.height > 0) {
        el.style.left = `${Math.round(wa.x + (wa.width / 2))}px`;
        el.style.top = `${Math.round(wa.y + wa.height - 84)}px`;
        el.style.bottom = 'auto';
        return;
      }
    }
    el.style.left = '';
    el.style.top = '';
    el.style.bottom = '';
  }

  showDragCloseTarget() {
    if (this.companionManager && typeof this.companionManager.hideAllHoverCards === 'function') {
      this.companionManager.hideAllHoverCards();
    }
    const el = this.dragCloseTargetEl || (typeof document !== 'undefined' ? document.getElementById('dragCloseTarget') : null);
    if (!el) return;
    this.dragCloseTargetEl = el;
    if (this._lastPointerPos) {
      this._positionDragCloseTargetForPoint(this._lastPointerPos.x, this._lastPointerPos.y);
    }
    el.style.display = 'flex';
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => {
        if (!this.isAnyDragging()) return;
        el.classList.add('visible');
        el.classList.toggle('drag-over', Boolean(this.isOverDragCloseTarget));
      });
    } else {
      el.classList.add('visible');
      el.classList.remove('drag-over');
    }
  }

  hideDragCloseTarget() {
    const el = this.dragCloseTargetEl || (typeof document !== 'undefined' ? document.getElementById('dragCloseTarget') : null);
    if (!el) return;
    el.classList.remove('visible');
    el.classList.remove('drag-over');
    this.isOverDragCloseTarget = false;
    const hideTimer = setTimeout(() => {
      if (!this.isAnyDragging()) {
        el.style.display = 'none';
      }
    }, 250);
    if (hideTimer && typeof hideTimer.unref === 'function') {
      hideTimer.unref();
    }
  }

  checkDragCloseCollision(clientX, clientY) {
    const el = this.dragCloseTargetEl || (typeof document !== 'undefined' ? document.getElementById('dragCloseTarget') : null);
    if (!el) return false;
    this._positionDragCloseTargetForPoint(clientX, clientY);
    const rect = (typeof el.getBoundingClientRect === 'function') ? el.getBoundingClientRect() : { left: 800, right: 1000, top: 900, bottom: 960 };
    // Generous hit zone with 24px padding around target
    const hit = (
      clientX >= rect.left - 24 &&
      clientX <= rect.right + 24 &&
      clientY >= rect.top - 24 &&
      clientY <= rect.bottom + 24
    );
    this.isOverDragCloseTarget = hit;
    if (el.classList && typeof el.classList.toggle === 'function') {
      el.classList.toggle('drag-over', hit);
    }
    return hit;
  }

  isAnyDragging() {
    if (!this.companionManager || !this.companionManager.companions) return false;
    return Array.from(this.companionManager.companions.values()).some(c => c.physics && c.physics.isDragging);
  }

  // True AI Mode Methods
  toggleTrueAiMode() {
    if (!this.trueAiEngine) return false;
    const active = this.trueAiEngine.toggle();
    if (this.actionDock) {
      this.actionDock.isTrueAiActive = active;
      if (typeof this.actionDock.setTrueAiTelemetry === 'function') {
        this.actionDock.setTrueAiTelemetry(this.trueAiEngine.getTelemetry());
      } else {
        this.actionDock.render();
      }
    }
    if (active) {
      if (this.permissionGate && typeof this.permissionGate.getPermission === 'function') {
        const curShotPerm = this.permissionGate.getPermission('screenshot');
        if (curShotPerm === 'UNASKED' || curShotPerm === 'IMPLICIT_USER_INTENT') {
          this.permissionGate.setPermission('screenshot', 'SESSION_ONLY');
        }
      }
      const eff = this.trueAiEngine.getEffectiveCadence();
      this.dispatchDialogue(`True AI Mode activated. Observing screen at adaptive ${eff}s cadence to assist you.`, true, { author: 'True AI', autonomous: true });
    } else {
      this.dispatchDialogue('True AI Mode paused. Standing by in manual mode.', true, { author: 'True AI', autonomous: true });
    }
    return active;
  }

  setTrueAiCadence(seconds) {
    if (this.trueAiEngine) {
      this.trueAiEngine.setCadence(seconds);
      if (this.actionDock && typeof this.actionDock.setTrueAiTelemetry === 'function') {
        this.actionDock.setTrueAiTelemetry(this.trueAiEngine.getTelemetry());
      }
    }
  }

  setTrueAiAdaptiveMode(enabled) {
    if (this.trueAiEngine) {
      this.trueAiEngine.setAdaptiveMode(enabled);
      if (this.actionDock && typeof this.actionDock.setTrueAiTelemetry === 'function') {
        this.actionDock.setTrueAiTelemetry(this.trueAiEngine.getTelemetry());
      }
    }
  }

  getTrueAiTelemetry() {
    if (this.trueAiEngine) {
      return this.trueAiEngine.getTelemetry();
    }
    return null;
  }

  setPaceFactor(pace) {
    this.currentPaceFactor = Math.max(0.1, Math.min(3.0, Number(pace) || 1.0));
    this.companionManager.setPaceFactor(this.currentPaceFactor);
  }

  setScale(scale, options = {}) {
    // Legacy untargeted updates affect only shells using the default.
    const ratio = this.shellSizes.defaultScale = OverlaySizes.clamp(scale);
    this.beginResize();
    this.companionManager.setScale(ratio);
    this.refreshScaleUI();
    const api = globalThis.window?.ghostShellApi;
    if (options.persist && api) {
      api.saveSettings?.({ scale: ratio });
      if (options.notifyDashboard) api.notifyDashboard?.({ type: 'scale-updated', scale: ratio });
    }
    return ratio;
  }

  beginResize() {
    // Keep the controls in lockstep with the sprite while the slider moves.
    const root = typeof document !== 'undefined' && document.getElementById('overlayRoot');
    if (root?.classList && typeof requestAnimationFrame === 'function') {
      root.classList.add('resizing');
      cancelAnimationFrame(this._resizeFrame);
      this._resizeFrame = requestAnimationFrame(() => {
        this._resizeFrame = requestAnimationFrame(() => root.classList.remove('resizing'));
      });
    }
  }

  refreshScaleUI() {
    const active = this.companionManager.getActiveCompanion();
    this.currentScale = active?.scale ?? this.shellSizes.defaultScale;
    this.actionDock?.setScale?.(this.currentScale);
    if (active && active.physics) {
      this.updateAttachedUI(active.physics.x, active.physics.y, active.physics.isDragging);
    }
  }

  notifyDashboard(data) {
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyDashboard === 'function') {
      window.ghostShellApi.notifyDashboard(data);
    }
  }
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('DOMContentLoaded', () => {
    window.ghostShellOverlay = new OverlayApp();
    window.ghostShellOverlay.init();
  });
}

if (typeof module !== 'undefined') {
  module.exports = {
    OverlayApp,
    MultiCompanionManager,
    CompanionInstance,
    OverlayContextMenu: OverlayContextMenuClass,
    NOTIF_INITIAL_SHOW_MS,
    NOTIF_REMINDER_SHOW_MS,
    NOTIF_HOVER_HOLD_MS,
    NOTIF_PROGRESSIVE_REST_MS,
    NOTIF_REST_SCHEDULE_MS: NOTIF_PROGRESSIVE_REST_MS,
    SNOOZE_ZZZ_WAVE_MS,
    computeUnaddressedSnoozeMs
  };
}
