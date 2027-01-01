const MotionLibrary = typeof ShellLibrary !== 'undefined' ? ShellLibrary
  : (typeof require === 'function' ? require('../shell_library.js') : null);

/**
 * Shimeji Kinematic Physics & Autonomous Behavior Engine
 * 1:1 match with Android AvatarSprite.kt, ShimejiPhysicsEngine.py, and ShimejiBehaviorEngine.py
 * Fully integrated with Shimeji-ee actions.xml and behaviors.xml schema.
 */

const Travel = (typeof require !== 'undefined') ? require('./surface_motion.js') : SurfaceMotion;
const Motion = Travel.motion;
const Rides = typeof require === 'function' ? require('./air_ride.js') : AirRide;

const WardrobeController = typeof require === 'function'
  ? require('./ruby_wardrobe.js') : (typeof RubyWardrobe !== 'undefined' ? RubyWardrobe : null);

const ActionSchema = (typeof require !== 'undefined')
  ? require('./shimeji_action_schema.js')
  : (typeof window !== 'undefined' && window.ShimejiActionSchema ? window.ShimejiActionSchema : null);

const BehaviorArchetypes = (typeof require !== 'undefined')
  ? require('./behavior_archetypes.js')
  : (typeof window !== 'undefined' && window.BehaviorArchetypes ? window.BehaviorArchetypes : null);

const DisplayTopology = (typeof require !== 'undefined')
  ? require('./display_topology.js')
  : (typeof window !== 'undefined' && window.DisplayTopology ? window.DisplayTopology : null);

const ShimejiState = {
  IDLE: 'idle',
  WALK: 'walk',
  RUN: 'run',
  FLOOR_CRAWL: 'floor_crawl',
  JUMP: 'jump',
  FALL: 'fall',
  LAND: 'land',
  CLIMBING_WALL: 'climb',
  CEILING_CRAWL: 'crawl',
  SITTING: 'sit',
  SLEEPING: 'sleep',
  BALLOON: 'balloon',
  LEDGE_DANGLE: 'ledge_dangle',
  MEAT_FEAST: 'meat_feast',
  CHEER: 'cheer'
};

const REI_SUSTAINED_EVANGELION_ACTIONS = new Set([
  'eva_entry_plug_boarding',
  'eva_unit00_launch',
  'lcl_synchro_calibration',
  'at_field_barrier',
  'lance_of_longinus_throw',
  'special',
  'meat_feast'
]);

const REI_SUSTAINED_ACTION_HOLD_MS = 7200;
const ANTIGRAVITY_WITCH_SUSTAINED_ACTIONS = new Set([
  'hex_sigil_cast',
  'zero_g_hover_wand',
  'holo_cauldron_brew',
  'cyber_cat_familiar',
  'antigravity_snap_float',
  'grand_arcana_ritual',
  'special',
  'meat_feast'
]);
const ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS = 7200;
const YOR_FORGER_SUSTAINED_ACTIONS = new Set([
  'crimson_skirt_tease',
  'golden_stiletto_twirl',
  'tipsy_wine_swirl',
  'thigh_garter_adjust',
  'thorn_princess_stiletto_dance',
  'special',
  'meat_feast'
]);
const YOR_FORGER_SUSTAINED_ACTION_HOLD_MS = 7200;
const LUCY_SUSTAINED_ACTIONS = new Set([
  'monowire_whip_slash',
  'quickhack_breach_protocol',
  'lunar_moon_gaze',
  'ice_bath_netrun',
  'arasaka_ice_shatter',
  'sandevistan_ghost_blur',
  'moon_rover_holo',
  'edgerunner_lunar_finale',
  'special',
  'meat_feast'
]);
const LUCY_SUSTAINED_ACTION_HOLD_MS = 7200;
const RAVEN_SUSTAINED_ACTIONS = new Set([
  'floating_leg_cross_lounge',
  'azarath_soul_levitate',
  'dark_raven_familiar',
  'grimoire_tease_read',
  'shadow_ribbon_beckon',
  'special',
  'meat_feast'
]);
const RAVEN_SUSTAINED_ACTION_HOLD_MS = 7200;
const YORUICHI_SUSTAINED_ACTIONS = new Set([
  'black_cat_morph_tease',
  'shunko_raijin_aura',
  'raiju_senkei_thunder_cat',
  'shunpo_afterimage_tease',
  'sakura_sake_cup_tease',
  'shihoin_crest_ritual',
  'special',
  'meat_feast'
]);
const YORUICHI_SUSTAINED_ACTION_HOLD_MS = 7200;
const ZERO_TWO_PLUGSUIT_SUSTAINED_ACTIONS = new Set([
  'jian_wings_embrace',
  'strelizia_stampede_awakening',
  'klaxosaur_horn_overdrive',
  'strelizia_thruster_glide',
  'honey_jar_drizzle_tease',
  'xx_storybook_oath',
  'special',
  'meat_feast'
]);
const ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS = 7200;
const KALLEN_SUSTAINED_ACTIONS = new Set([
  'guren_cockpit_boarding',
  'radiant_wave_surger',
  'guren_seiten_wings',
  'slash_harken_anchor',
  'duo_kallen_zero_knight_oath',
  'duo_kallen_zero_tactical_sortie',
  'duo_kallen_cc_pizza_tussle',
  'duo_kallen_cc_crimson_witch_sortie',
  'trio_black_knights_command',
  'trio_ashford_pizza_party',
  'trio_geass_miracle_finale',
  'special',
  'meat_feast'
]);
const CC_SUSTAINED_ACTIONS = new Set([
  'pizza_hut_feast_box',
  'cheese_kun_cuddle',
  'geass_contract_sigil',
  'zero_disguise_cape',
  'thought_elevator_float',
  'duo_cc_zero_geass_contract',
  'duo_cc_zero_pizza_banter',
  'duo_kallen_cc_pizza_tussle',
  'duo_kallen_cc_crimson_witch_sortie',
  'trio_black_knights_command',
  'trio_ashford_pizza_party',
  'trio_geass_miracle_finale',
  'special',
  'meat_feast'
]);
const ZERO_LELOUCH_SUSTAINED_ACTIONS = new Set([
  'geass_absolute_command',
  'zero_mask_reveal',
  'shinkiro_cockpit_command',
  'black_knights_miracle_cape',
  'checkmate_king_piece',
  'duo_kallen_zero_knight_oath',
  'duo_kallen_zero_tactical_sortie',
  'duo_cc_zero_geass_contract',
  'duo_cc_zero_pizza_banter',
  'trio_black_knights_command',
  'trio_ashford_pizza_party',
  'trio_geass_miracle_finale',
  'special',
  'meat_feast'
]);
const CODE_GEASS_SUSTAINED_ACTION_HOLD_MS = 7200;
const DEFAULT_CUSTOM_ACTION_HOLD_MS = 4500;

// These still use world physics. Other declared clips can use the existing timed pose state.
const PACK_MOVEMENT = new Set([
  'walk_left', 'walk_right', 'run_left', 'run_right',
  'idle', 'stand', 'resting', 'sit', 'sleep', 'walk', 'run', 'dash', 'fall',
  'jump', 'climb', 'ceiling', 'crawl', 'landing', 'land', 'balloon', 'cheer',
  // Timed pack aliases for the held and falling drawings are still physics actions.
  'pinched', 'thrown'
]);

// Follow one direct bridge, or two linked through the shared standing pose.
// This is a visual clock only. It never queues physics actions or timers.
class PackPlayback {
  constructor(motion) {
    this.motion = motion;
    this.route = [];
    this.target = null;
    this.elapsed = 0;
    this.idleFile = null;
  }

  select(file, physics) {
    if (file !== this.target) {
      const { poses, bridges } = this.motion;
      const previous = this.target;
      const elapsed = this.elapsed;
      const from = poses[previous]?.[1];
      const to = poses[file]?.[0];
      const cut = this.motion.cuts?.[this.target + '>' + file];
      const interrupted = this.route.length > 0;
      this.target = file;
      this.route = [];
      this.elapsed = 0;
      this.idleFile = null;
      if (from && to && from !== to && !cut && !physics.qaHoldMode) {
        const direct = bridges[from + '>' + to];
        const out = bridges[from + '>stand'];
        const into = bridges['stand>' + to];
        if (direct) this.route = [direct];
        else if (out && into && !interrupted && !physics.isDragging) this.route = [out, into];
      }
      const first = this.route[0];
      if (!interrupted && first?.phases) {
        const period = this.motion.durations[previous];
        const at = elapsed % period;
        let nearest = Math.min(at, period - at);
        for (const phase of first.phases) {
          if (phase.source !== previous) continue;
          const delta = Math.abs(phase.at - at);
          const gap = Math.min(delta, period - delta);
          if (gap < nearest) {
            nearest = gap;
            this.route[0] = phase;
          }
        }
      }
      if (physics.customActionHoldRemainingMs > 0) {
        for (const step of this.route) physics.customActionHoldRemainingMs += step.ms;
      }
    }
    if (this.route.length) return this.route[0].file;
    const variants = this.motion.idleVariants;
    // Keep fallback clips, explicit previews and action holds deterministic.
    if (!variants || file !== variants[0] || physics.state !== ShimejiState.IDLE ||
        physics.qaHoldMode || physics.isDragging || physics.customActionHoldRemainingMs > 0) {
      this.idleFile = null;
      return file;
    }
    if (!this.idleFile || this.elapsed + 0.001 >= this.motion.durations[this.idleFile]) {
      this.idleFile = variants[Math.floor(Math.random() * variants.length)];
      this.elapsed = 0;
    }
    return this.idleFile;
  }

  advance(ms) {
    if (!this.route.length && !this.idleFile && !this.motion.phaseAware) return;
    this.elapsed += ms;
    while (this.route.length && this.elapsed + 0.001 >= this.route[0].ms) {
      this.elapsed -= this.route.shift().ms;
    }
  }
}

class ShimejiPhysicsEngine {
  static isReiShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'rei_ayanami_24fps' ||
      norm === 'rei_ayanami_24fps_shimeji' ||
      norm === 'rei_ayanami' ||
      norm === 'rei'
    );
  }

  static isAntigravityWitchShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'antigravity_witch_24fps' ||
      norm === 'antigravity_witch_24fps_shimeji' ||
      norm === 'antigravity_witch' ||
      norm === 'android_witch' ||
      norm === 'ag_witch'
    );
  }

  static isYorForgerShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'yor_forger_24fps' ||
      norm === 'yor_forger_24fps_shimeji' ||
      norm === 'yor_forger' ||
      norm === 'yor' ||
      norm === 'thorn_princess'
    );
  }

  static isLucyShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'lucy_24fps' ||
      norm === 'lucy_24fps_shimeji' ||
      norm === 'lucy_lounge_12fps' ||
      norm === 'lucy_lounge_12fps_shimeji' ||
      norm === 'lucy_12fps' ||
      norm === 'lucy_12fps_shimeji' ||
      norm === 'lucy_lounge' ||
      norm === 'lucy' ||
      norm === 'lucyna' ||
      norm === 'edgerunner_lucy' ||
      norm === 'cyberpunk_lucy'
    );
  }

  static isRavenShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'raven_24fps' ||
      norm === 'raven_24fps_shimeji' ||
      norm === 'raven' ||
      norm === 'dc_raven' ||
      norm === 'rachel_roth'
    );
  }

  static isKallenShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'kallen_24fps' ||
      norm === 'kallen_24fps_shimeji' ||
      norm === 'kallen_kozuki' ||
      norm === 'kallen_stadtfeld' ||
      norm === 'kallen' ||
      norm === 'guren'
    );
  }

  static isCcShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'cc_24fps' ||
      norm === 'cc_24fps_shimeji' ||
      norm === 'c_c' ||
      norm === 'cc' ||
      norm === 'c.c.'
    );
  }

  static isZeroLelouchShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'zero_lelouch_24fps' ||
      norm === 'zero_lelouch_24fps_shimeji' ||
      norm === 'zero_lelouch' ||
      norm === 'lelouch' ||
      norm === 'zero'
    );
  }

  static isYoruichiShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'yoruichi_24fps' ||
      norm === 'yoruichi_24fps_shimeji' ||
      norm === 'yoruichi' ||
      norm === 'yoruichi_shihoin' ||
      norm === 'shihoin'
    );
  }

  static isZeroTwoPlugsuitShell(shellOrId) {
    if (!shellOrId) return false;
    const raw = typeof shellOrId === 'string'
      ? shellOrId
      : (shellOrId.id || shellOrId.assetDir || shellOrId.shellId || '');
    const norm = String(raw).trim().toLowerCase();
    return (
      norm === 'zero_two_plugsuit_12fps' ||
      norm === 'zero_two_plugsuit_12fps_shimeji' ||
      norm === 'zero_two_plugsuit' ||
      norm === 'zero_two_combat_suit' ||
      norm === 'zero_two_suit' ||
      norm === 'code_002' ||
      norm === '002_plugsuit'
    );
  }

  static isOrbiShell(shellOrId) {
    const raw = (shellOrId && typeof shellOrId === 'object')
      ? `${shellOrId.assetDir || ''} ${shellOrId.id || ''} ${shellOrId.shellId || ''}`
      : String(shellOrId || '');
    const norm = raw.trim().toLowerCase();
    return (
      norm.includes('orbi_pink') ||
      norm.includes('orbi_navy') ||
      norm === 'orbi'
    );
  }

  static getCustomActionHoldDurationMs(actionName, shellOrId = null) {
    const normAction = String(actionName || '').trim().toLowerCase();
    if (!normAction) return DEFAULT_CUSTOM_ACTION_HOLD_MS;
    if (ShimejiPhysicsEngine.isOrbiShell(shellOrId)) {
      if (normAction === 'orbi_snow_day_play' || normAction === 'orbi_cozy_nap' || normAction === 'orbi_raincloud_comfort') {
        return 4800;
      }
      if (normAction === 'orbi_confetti_cheer' || normAction === 'orbi_binary_orbit' || normAction === 'orbi_sync_dash') {
        return 3800;
      }
      // Both original Snow Day clips run for 96 frames at 40 ms.
      if (normAction === 'snow_day_custom' && MotionLibrary?.usesClassicClips(shellOrId)) return 3840;
      if (normAction === 'snow_day_custom' || normAction === 'hello' || normAction === 'cry') {
        return 3200;
      }
    }
    if (ShimejiPhysicsEngine.isReiShell(shellOrId) && REI_SUSTAINED_EVANGELION_ACTIONS.has(normAction)) {
      return REI_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isAntigravityWitchShell(shellOrId) && ANTIGRAVITY_WITCH_SUSTAINED_ACTIONS.has(normAction)) {
      return ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isYorForgerShell(shellOrId) && YOR_FORGER_SUSTAINED_ACTIONS.has(normAction)) {
      return YOR_FORGER_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isLucyShell(shellOrId) && LUCY_SUSTAINED_ACTIONS.has(normAction)) {
      return LUCY_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isRavenShell(shellOrId) && RAVEN_SUSTAINED_ACTIONS.has(normAction)) {
      return RAVEN_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isYoruichiShell(shellOrId) && YORUICHI_SUSTAINED_ACTIONS.has(normAction)) {
      return YORUICHI_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isZeroTwoPlugsuitShell(shellOrId) && ZERO_TWO_PLUGSUIT_SUSTAINED_ACTIONS.has(normAction)) {
      return ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isKallenShell(shellOrId) && KALLEN_SUSTAINED_ACTIONS.has(normAction)) {
      return CODE_GEASS_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isCcShell(shellOrId) && CC_SUSTAINED_ACTIONS.has(normAction)) {
      return CODE_GEASS_SUSTAINED_ACTION_HOLD_MS;
    }
    if (ShimejiPhysicsEngine.isZeroLelouchShell(shellOrId) && ZERO_LELOUCH_SUSTAINED_ACTIONS.has(normAction)) {
      return CODE_GEASS_SUSTAINED_ACTION_HOLD_MS;
    }
    return DEFAULT_CUSTOM_ACTION_HOLD_MS;
  }

  getActionHoldDurationMs(actionName) {
    const caps = this.shell?.capabilities;
    const duration = caps?.motion?.durations?.[caps.clips?.[actionName]];
    if (duration) return duration;
    return ShimejiPhysicsEngine.getCustomActionHoldDurationMs(
      actionName,
      this.shell || this.shellId || this.assetDir
    );
  }

  constructor(options = {}) {
    this.scale = options.scale ?? 0.5;
    this.width = options.width || 120;
    this.height = options.height || 120;
    this.floorOffset = options.floorOffset !== undefined ? options.floorOffset : 0;
    this.taskbarAutoHide = Boolean(options.taskbarAutoHide);
    this.displayTopology = options.displayTopology || null;
    this.activeMonitorId = null;
    this.activeMonitorWorkArea = null;
    this._dragStartMonitorId = null;
    this.windowHeight = options.windowHeight || (this.displayTopology && this.displayTopology.virtualBounds ? this.displayTopology.virtualBounds.height : (typeof window !== 'undefined' ? window.innerHeight : 1080));
    this.windowWidth = options.windowWidth || (this.displayTopology && this.displayTopology.virtualBounds ? this.displayTopology.virtualBounds.width : (typeof window !== 'undefined' ? window.innerWidth : 1920));
    this.floorY = options.floorY !== undefined ? options.floorY : (this.windowHeight - this.height - this.floorOffset);
    this.ceilingY = options.ceilingY !== undefined ? options.ceilingY : 20;
    this.leftWallX = options.leftWallX !== undefined ? options.leftWallX : 10;
    this.rightWallX = options.rightWallX !== undefined ? options.rightWallX : (this.windowWidth - this.width - 10);

    this.x = options.x !== undefined ? options.x : Math.round((this.rightWallX - this.leftWallX) / 2);
    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
    }
    this.y = options.y !== undefined ? options.y : this.floorY;
    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
    }

    // Behavior Archetype Resolution (resolves character-specific personality)
    this.shellId = options.characterId || options.shellId || (options.shell ? options.shell.id : null);
    this.shell = options.shell || null;
    this.assetDir = (this.shell && this.shell.assetDir) || (this.shellId && this.shellId.replace('_shimeji', '')) || null;
    this.archetype = options.archetype
      || (this.shellId && BehaviorArchetypes ? BehaviorArchetypes.getArchetypeForShell(this.shellId) : null);

    // Natural biological speed jitter (±8%) prevents multi-shell lockstep synchronization
    this.speedJitter = (options.speedJitter !== undefined)
      ? options.speedJitter
      : (this.archetype ? (0.94 + Math.random() * 0.12) : 1.0);

    const archWalk = (this.archetype && this.archetype.walkSpeedFactor) ? this.archetype.walkSpeedFactor : 1.0;
    const archClimb = (this.archetype && this.archetype.climbSpeedFactor) ? this.archetype.climbSpeedFactor : 1.0;
    const archGrav = (this.archetype && this.archetype.gravityFactor) ? this.archetype.gravityFactor : 1.0;

    this.vx = 0;
    this.vy = 0;
    this.gravity = (options.gravity || 0.85) * archGrav;
    this.groundFriction = options.friction || 0.88;
    this.bounceFactor = options.bounceFactor || 0.35;
    this.baseWalkSpeed = (options.walkSpeed || 2.4) * archWalk * this.speedJitter;
    this.baseClimbSpeed = (options.climbSpeed || 1.8) * archClimb * this.speedJitter;
    this.paceFactor = (options.paceFactor !== undefined) ? options.paceFactor : 1.0;
    this.cadenceMode = options.cadenceMode || 'Bal';
    this.isZenMode = Boolean(options.isZenMode);
    if (this.cadenceMode === 'Active') {
      this.paceFactor = 1.5;
    } else if (this.cadenceMode === 'Chill') {
      this.paceFactor = 0.35;
    } else if (this.cadenceMode === 'Mute') {
      this.paceFactor = 0;
    } else if (this.isZenMode) {
      this.paceFactor = 0.20;
    }
    this.walkSpeed = this.baseWalkSpeed * this.paceFactor;
    this.climbSpeed = this.baseClimbSpeed * this.paceFactor;

    this.wallClimbEnabled = options.wallClimbEnabled !== undefined ? options.wallClimbEnabled : true;
    this.ceilingWalkEnabled = options.ceilingWalkEnabled !== undefined ? options.ceilingWalkEnabled : true;
    this.wallJumpAcrobaticsEnabled = options.wallJumpAcrobaticsEnabled !== undefined ? options.wallJumpAcrobaticsEnabled : true;
    this.hasBalloon = options.hasBalloon;

    const isLuffy = this._usesBalloonDrop();
    this.isDeploymentDrop = Boolean(options.isDeploymentDrop);
    this.state = options.initialState || options.state || (this.isDeploymentDrop ? (isLuffy ? ShimejiState.BALLOON : ShimejiState.FALL) : ShimejiState.IDLE);
    this.isFacingRight = true;
    this._climbWallSide = null;
    this.desktopWindows = [];
    this.surfaceRoute = null;
    this.airRide = null;
    this.rideScale = 1;
    this.frontFlight = null;
    this.frontAir = this.state === ShimejiState.FALL && this._usesFrontFall();
    Travel.settings(this, options);
    this.activeWindowLedge = null;
    this._activeClimbWindow = null;
    this._pendingLedgeTarget = null;
    this.isDragging = false;
    this.isPinned = false;
    this.isSnoozed = false;
    this.isAttentiveHold = false;

    this.stateTimer = 0;
    // Initial asynchronous phase jitter desynchronizes multi-companion decision cycles
    const initialPhaseOffset = (options.initialCountdown !== undefined)
      ? options.initialCountdown
      : (this.isZenMode ? 20000 : (options.paceFactor === 0.25 ? 12000 : (1500 + Math.random() * 3500)));
    this.behaviorCountdown = initialPhaseOffset / (this.isZenMode ? 1.0 : (options.paceFactor === 0.25 ? 1.0 : this.paceFactor));
    this.customActionHoldRemainingMs = 0;
    this.lastTickTime = performance.now();

    // XML Action & Behavior Schema Execution State
    if (this.state === ShimejiState.BALLOON) {
      this.currentActionName = 'Balloon';
      this.currentFallbackGif = 'balloon.gif';
      this.vy = options.vy !== undefined ? options.vy : 1.0;
    } else if (this.state === ShimejiState.FALL) {
      this.currentActionName = 'Falling';
      this.currentFallbackGif = 'fall.gif';
      this.vy = options.vy !== undefined ? options.vy : 1.5;
    } else {
      this.currentActionName = 'Stand';
      this.currentFallbackGif = 'idle.gif';
    }
    const schemaActionLookup = (this.currentActionName === 'Balloon') ? 'Falling' : this.currentActionName;
    this.currentActionDef = ActionSchema ? ActionSchema.getActionDefinition(schemaActionLookup) : null;
    this.actionQueue = [];
    this.poseFrameIndex = 0;
    this.poseTickTimer = 0;
    this.actionDurationTicks = 0;
    this.actionMaxDurationTicks = 250;
    this.currentPoseFrame = 'shime1.png';
    this.currentAnchor = [64, 128];
    this.currentBehaviorName = (this.state === ShimejiState.BALLOON || this.state === ShimejiState.FALL) ? 'Fall' : 'StandUp';
    this._inStartActionDef = false;
    this.qaHoldMode = Boolean(options.qaHoldMode);
    this._qaRepeatAction = null;
    this._climbDirection = -1;
    this._ceilingHoldStill = false;
    this._floatToFloorMode = false;
    this._landHoldDurationMs = 350;

    // Mouse drag velocity tracking
    this.dragHistory = [];
    this.listeners = {
      tick: [],
      stateChange: [],
      action: [],
      unpinned: []
    };

    this.intervalId = null;
    this.fps = options.fps || 24;
    this.isRunning = false;
    this.useExternalHeartbeat = Boolean(options.useExternalHeartbeat);
    this.isExternallyDriven = false;
    this.consciousness = options.consciousness || null;
    this.stackCarrier = null;
    this.stackOffsetY = 0;
    this.stackTier = 0;
    this.stackRemainingMs = 0;
    this._raceSpeedOverride = 0;
  }

  attachToStackCarrier(carrierPhysics, tier = 1, durationMs = 5200, isTop = true) {
    if (!carrierPhysics || carrierPhysics === this) return false;
    this.stackCarrier = carrierPhysics;
    this.stackTier = Math.max(1, Number(tier) || 1);
    this.stackOffsetY = Motion.stack_offset(carrierPhysics.height || this.height || 60);
    this.stackRemainingMs = Math.max(1200, Number(durationMs) || 5200);
    this.actionQueue = [];
    this.currentActionDef = null;
    this.currentPoseFrame = null;
    this.currentActionName = 'StackRide';
    this.currentFallbackGif = isTop ? 'cheer.gif' : 'sit.gif';
    this.x = carrierPhysics.x;
    this.y = Math.max(this.ceilingY, carrierPhysics.y - this.stackOffsetY);
    this.vx = carrierPhysics.vx || 0;
    this.vy = 0;
    this.isFacingRight = Boolean(carrierPhysics.isFacingRight);
    this.behaviorCountdown = this.stackRemainingMs + 1000;
    this.setState(isTop ? ShimejiState.CHEER : ShimejiState.SITTING);
    return true;
  }

  detachFromStack(dismountHop = false, hopDir = 1) {
    if (!this.stackCarrier) return false;
    this.stackCarrier = null;
    this.stackOffsetY = 0;
    this.stackTier = 0;
    this.stackRemainingMs = 0;
    if (dismountHop) {
      this.actionQueue = [];
      this.currentActionDef = null;
      this.currentPoseFrame = null;
      this.vy = -7.5;
      this.vx = (hopDir >= 0 ? 1 : -1) * 2.8;
      this.isFacingRight = this.vx >= 0;
      this.currentFallbackGif = 'jump.gif';
      this.currentActionName = 'Jump';
      this.setState(ShimejiState.JUMP);
    }
    return true;
  }

  attachConsciousness(stream) {
    this.consciousness = stream || null;
    return this.consciousness;
  }

  setQaHoldMode(enabled) {
    this.qaHoldMode = Boolean(enabled);
    if (!this.qaHoldMode) {
      this._qaRepeatAction = null;
    }
    return this.qaHoldMode;
  }

  get floatOnFall() {
    return this.shell?.capabilities?.motion?.floatOnFall === true;
  }

  get wardrobe() {
    // An existing engine can be reassigned to a different shell in the overlay.
    if (this._wardrobeShell !== this.shell || this._wardrobeClips !== this.shell?.capabilities?.clips) {
      this._wardrobeShell = this.shell;
      this._wardrobeClips = this.shell?.capabilities?.clips;
      this._wardrobe = WardrobeController?.create(this.shell);
    }
    return this._wardrobe;
  }

  get isWardrobeBusy() {
    return Boolean(this.wardrobe && (this.wardrobe.off || this.wardrobe.preview ||
      this.customActionHoldRemainingMs > 0));
  }

  get rideProfile() { return Rides.profile(this.shell); }
  get canRideSeated() { return Rides.canSit(this); }

  setRideScale(scale) { Rides.resize(this, scale); }

  rideCommand(action) {
    if (!this.rideProfile || this.isPinned || this.isSnoozed || this.isDragging) return false;
    if (!this.airRide && (action === 'ride_stand' || (action === 'ride_sit' && this.canRideSeated))) {
      Travel.release(this);
    }
    return Rides.command(this, action);
  }

  cancelRide() {
    if (this.airRide) Rides.finish(this);
  }

  displayPackClip(file) {
    if (this.airRide) return this.airRide.files[this.airRide.clip] || file;
    if (this.wardrobe) file = this.wardrobe.display(file);
    const motion = this.shell?.capabilities?.motion;
    if (!motion) return file;
    if (this._playback?.motion !== motion) this._playback = new PackPlayback(motion);
    return this._playback.select(file, this);
  }

  _usesBalloonDrop() {
    if (this.floatOnFall) return true;
    return (
      this.assetDir === 'luffy' || this.shellId === 'luffy' || this.shellId === 'luffy_shimeji' ||
      this.assetDir === 'ignis' || this.shellId === 'ignis' || this.shellId === 'ignis_shimeji' ||
      this.assetDir === 'draco' || this.shellId === 'draco' || this.shellId === 'draco_shimeji' ||
      this.assetDir === 'draco_24fps' || this.shellId === 'draco_24fps' || this.shellId === 'draco_24fps_shimeji' ||
      this.assetDir === 'harry' || this.shellId === 'harry' || this.shellId === 'harry_shimeji' ||
      this.assetDir === 'kaori' || this.shellId === 'kaori' || this.shellId === 'kaori_shimeji' ||
      this.assetDir === 'korra' || this.shellId === 'korra' || this.shellId === 'korra_shimeji' ||
      this.assetDir === 'knight' || this.shellId === 'knight' || this.shellId === 'knight_shimeji' || this.shellId === 'retro_knight' ||
      this.assetDir === 'antigravity_ta_24fps' || this.shellId === 'antigravity_ta_24fps' || this.shellId === 'antigravity_ta_24fps_shimeji' ||
      this.assetDir === 'luffy_24fps' || this.shellId === 'luffy_24fps' || this.shellId === 'luffy_24fps_shimeji' ||
      this.assetDir === 'luffy_gear5_24fps' || this.shellId === 'luffy_gear5_24fps' || this.shellId === 'luffy_gear5_24fps_shimeji' ||
      this.shellId === 'gear5_luffy_24fps' || this.shellId === 'luffy_gear5' ||
      this.assetDir === 'rei_ayanami_24fps' || this.shellId === 'rei_ayanami_24fps' || this.shellId === 'rei_ayanami_24fps_shimeji' ||
      this.shellId === 'rei_ayanami' || this.shellId === 'rei' ||
      this.assetDir === 'antigravity_witch_24fps' || this.shellId === 'antigravity_witch_24fps' || this.shellId === 'antigravity_witch_24fps_shimeji' ||
      this.shellId === 'antigravity_witch' || this.shellId === 'android_witch' || this.shellId === 'ag_witch' ||
      this.assetDir === 'yor_forger_24fps' || this.shellId === 'yor_forger_24fps' || this.shellId === 'yor_forger_24fps_shimeji' ||
      this.shellId === 'yor_forger' || this.shellId === 'yor' || this.shellId === 'thorn_princess' ||
      this.assetDir === 'lucy_24fps' || this.shellId === 'lucy_24fps' || this.shellId === 'lucy_24fps_shimeji' ||
      this.assetDir === 'lucy_lounge_12fps' || this.shellId === 'lucy_lounge_12fps' || this.shellId === 'lucy_lounge_12fps_shimeji' ||
      this.shellId === 'lucy_12fps' || this.shellId === 'lucy_12fps_shimeji' || this.shellId === 'lucy_lounge' ||
      this.shellId === 'lucy' || this.shellId === 'lucyna' || this.shellId === 'edgerunner_lucy' || this.shellId === 'cyberpunk_lucy' ||
      this.assetDir === 'raven_24fps' || this.shellId === 'raven_24fps' || this.shellId === 'raven_24fps_shimeji' ||
      this.shellId === 'raven' || this.shellId === 'dc_raven' || this.shellId === 'rachel_roth' ||
      this.assetDir === 'kallen_24fps' || this.shellId === 'kallen_24fps' || this.shellId === 'kallen_24fps_shimeji' ||
      this.shellId === 'kallen_kozuki' || this.shellId === 'kallen_stadtfeld' || this.shellId === 'kallen' || this.shellId === 'guren' ||
      this.assetDir === 'cc_24fps' || this.shellId === 'cc_24fps' || this.shellId === 'cc_24fps_shimeji' ||
      this.shellId === 'c_c' || this.shellId === 'cc' || this.shellId === 'c.c.' ||
      this.assetDir === 'zero_lelouch_24fps' || this.shellId === 'zero_lelouch_24fps' || this.shellId === 'zero_lelouch_24fps_shimeji' ||
      this.shellId === 'zero_lelouch' || this.shellId === 'lelouch' || this.shellId === 'zero' ||
      this.assetDir === 'yoruichi_24fps' || this.shellId === 'yoruichi_24fps' || this.shellId === 'yoruichi_24fps_shimeji' ||
      this.shellId === 'yoruichi' || this.shellId === 'yoruichi_shihoin' || this.shellId === 'shihoin' ||
      this.assetDir === 'zero_two_plugsuit_12fps' || this.shellId === 'zero_two_plugsuit_12fps' || this.shellId === 'zero_two_plugsuit_12fps_shimeji' ||
      this.shellId === 'zero_two_plugsuit' || this.shellId === 'zero_two_combat_suit' || this.shellId === 'zero_two_suit' ||
      this.shellId === 'code_002' || this.shellId === '002_plugsuit'
    );
  }

  beginDescent() {
    this.currentActionDef = this.currentPoseFrame = this.frontFlight = null;
    this.actionQueue = [];
    this.vx = 0;
    this.vy = 0.65;
    this._floatToFloorMode = true;
    this.setState(ShimejiState.BALLOON);
    this.currentActionName = 'descend';
    this.currentFallbackGif = this.shell.capabilities.clips.descend;
    this._emitTick();
  }

  hasBalloonCapability() {
    if (this.shell?.capabilities?.clips?.descend) return true;
    if (this.hasBalloon !== undefined) return Boolean(this.hasBalloon);
    if (this.shell?.capabilities?.hasBalloonGif || MotionLibrary?.file(this.shell, 'balloon')) return true;
    const id = String(this.shellId || '').toLowerCase();
    const dir = String(this.assetDir || '').toLowerCase();
    const archId = (this.archetype && this.archetype.id) || '';
    return (
      this._usesBalloonDrop() ||
      dir === 'vesper' || id.includes('vesper') ||
      dir === 'antigravity' || id.includes('antigravity') ||
      dir === 'sora' || id.includes('sora') ||
      archId === 'COSMIC_FLOAT' ||
      Boolean(this.shell && (this.shell.hasBalloon || this.shell.balloonAsset))
    );
  }

  hasLandingGif() {
    if (this.shell?.capabilities?.hasLandingGif || MotionLibrary?.pick(this.shell, 'landing', 'land')) return true;
    const dir = String(this.assetDir || '').toLowerCase();
    const id = String(this.shellId || '').toLowerCase();
    const landingDirs = ['luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'rei_ayanami_24fps', 'antigravity_witch_24fps', 'yor_forger_24fps', 'yoruichi_24fps', 'zero_two_plugsuit_12fps', 'lucy_24fps', 'lucy_lounge_12fps', 'raven_24fps', 'kallen_24fps', 'cc_24fps', 'zero_lelouch_24fps', 'orbi_pink', 'orbi_navy', 'hot_ta', 'antigravity_ta_24fps', 'ekko', 'jinx', 'vesper', 'ignis', 'draco', 'draco_24fps', 'harry', 'kaori', 'korra', 'knight'];
    return landingDirs.some(d => dir === d || id.includes(d));
  }

  setDisplayTopology(topology, options = {}) {
    this.displayTopology = (topology && Array.isArray(topology.monitors) && topology.monitors.length > 0)
      ? topology
      : null;
    if (options.taskbarAutoHide !== undefined) {
      this.taskbarAutoHide = Boolean(options.taskbarAutoHide);
    }
    if (this.displayTopology) {
      const oldFloorY = this.floorY;
      this._refreshMonitorSurfaceBounds();
      this.x = Math.max(this.leftWallX, Math.min(this.rightWallX, this.x));
      if (!this.isDragging && !this.isPinned) {
        if (this.y > this.floorY) {
          this.y = this.floorY;
        } else if (oldFloorY !== undefined && Math.abs(this.y - oldFloorY) <= 4 && this.floorY > this.y + 8) {
          this.setState(ShimejiState.FALL);
          this.vy = Math.max(this.vy, 1.5);
        }
      }
    }
  }

  _refreshMonitorSurfaceBounds() {
    if (!this.displayTopology || !DisplayTopology || typeof DisplayTopology.computeSurfaceBoundsForCompanion !== 'function') {
      return null;
    }
    const surface = DisplayTopology.computeSurfaceBoundsForCompanion(
      this.displayTopology,
      this.x,
      this.y,
      this.width,
      this.height,
      {
        primaryTaskbarOffset: this.floorOffset,
        taskbarAutoHide: this.taskbarAutoHide
      }
    );
    if (this.displayTopology.virtualBounds) {
      this.windowWidth = this.displayTopology.virtualBounds.width;
      this.windowHeight = this.displayTopology.virtualBounds.height;
    }
    this.floorY = surface.floorY;
    this.ceilingY = surface.ceilingY;
    this.leftWallX = surface.leftWallX;
    this.rightWallX = surface.rightWallX;
    this.activeMonitorId = surface.monitor ? surface.monitor.id : null;
    this.activeMonitorWorkArea = surface.workArea || null;
    return surface;
  }

  setBoundaries(bounds) {
    if (bounds.displayTopology !== undefined) {
      this.displayTopology = bounds.displayTopology;
    }
    if (bounds.taskbarAutoHide !== undefined) {
      this.taskbarAutoHide = Boolean(bounds.taskbarAutoHide);
    }
    if (bounds.windowHeight !== undefined) this.windowHeight = bounds.windowHeight;
    if (bounds.windowWidth !== undefined) this.windowWidth = bounds.windowWidth;
    if (bounds.floorOffset !== undefined) this.floorOffset = Math.max(0, Number(bounds.floorOffset) || 0);
    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
      return;
    }
    if (bounds.floorY !== undefined) {
      this.floorY = bounds.floorY;
    } else if (bounds.windowHeight !== undefined || bounds.floorOffset !== undefined) {
      this.floorY = this.windowHeight - this.height - this.floorOffset;
    }
    if (bounds.ceilingY !== undefined) this.ceilingY = bounds.ceilingY;
    if (bounds.leftWallX !== undefined) this.leftWallX = bounds.leftWallX;
    if (bounds.rightWallX !== undefined) this.rightWallX = bounds.rightWallX;
  }

  setFloorOffset(offset, immediate = false, taskbarAutoHide = undefined) {
    this.floorOffset = Math.max(0, Number(offset) || 0);
    if (taskbarAutoHide !== undefined) {
      this.taskbarAutoHide = Boolean(taskbarAutoHide);
    }
    const oldFloorY = this.floorY;
    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
    } else {
      const boxH = this.height || this.size || 84;
      this.floorY = this.windowHeight - boxH - this.floorOffset;
    }

    if (this.isDragging || this.isPinned || this.stackCarrier || oldFloorY === undefined) {
      return;
    }
    if (
      this.state === ShimejiState.CLIMBING_WALL ||
      this.state === ShimejiState.CEILING_CRAWL ||
      this.state === ShimejiState.LEDGE_DANGLE
    ) {
      return;
    }

    const wasAtOldFloor = (
      Math.abs(this.y - oldFloorY) <= 12 &&
      (this.state === ShimejiState.IDLE ||
       this.state === ShimejiState.WALK ||
       this.state === ShimejiState.RUN ||
       this.state === ShimejiState.FLOOR_CRAWL ||
       this.state === ShimejiState.SITTING ||
       this.state === ShimejiState.SLEEPING ||
       this.state === ShimejiState.CHEER ||
       this.state === ShimejiState.LAND ||
       this.state === ShimejiState.MEAT_FEAST)
    );

    if (immediate) {
      if (this.floorY < oldFloorY) {
        if (wasAtOldFloor || this.y > this.floorY) {
          this.y = this.floorY;
          this.vy = 0;
        }
      } else if (this.floorY > oldFloorY && wasAtOldFloor) {
        this.y = this.floorY;
        this.vy = 0;
      } else if (this.y > this.floorY) {
        this.y = this.floorY;
      }
    }
  }

  setTravelSettings(settings) {
    Travel.settings(this, settings);
    if (this.windowSensing === false) this.setDesktopWindows([]);
    else this.refreshSurfaceVisit();
  }

  refreshSurfaceVisit() { Travel.refresh(this); }

  stopSurfaceVisit() { Travel.release(this, true); }

  hangFromEdge() { return Travel.hang(this); }

  moveAlongEdge(direction) { return Travel.steer(this, direction); }

  visitWindow(preferClimb = true, seatOnly = false) {
    let choices = Travel.choices(this);
    if (seatOnly || (this.wardrobe && choices.some(c => !c.goal.hang))) {
      choices = choices.filter(c => !c.goal.hang);
    }
    if (!choices.length) return false;
    // On repeated visits, transfer to another visible frame when possible.
    const current = this.surfaceRoute?.id;
    const pool = choices.length > 1 ? choices.filter(c => c.win.hwnd !== current) : choices;
    const climb = preferClimb && pool.find(c => c.goal.climb);
    return Travel.begin(this, { ...(climb || pool[0]), seatOnly }, preferClimb);
  }

  rememberScan(panels, hwnd) {
    this.scannedPanels = Travel.panelSnapshot(this, hwnd, panels, 45000);
  }

  setComponentSurfaces(snapshot) {
    this.componentPanels = Travel.panelSnapshot(this, snapshot?.id, snapshot?.items, 1200);
    const route = this.surfaceRoute;
    if (!route?.live) return;
    const match = this.componentPanels?.id === route.id && this.componentPanels.items.find(b =>
      Math.abs(b.x - route.panel.x) < 6 && Math.abs(b.y - route.panel.y) < 6);
    if (!match) return this.stopSurfaceVisit();
    route.panel = match;
    Travel.refresh(this);
  }

  visitSurface(panels = [], hwnd = null, index = 0, preferClimb = true) {
    this.rememberScan(panels, hwnd);
    const choices = Travel.choices(this, this.scannedPanels?.items || [], hwnd);
    if (!choices.length) return null;
    // Try clear seats first, preserving foreground order within each group.
    // Repeated scans can still visit overhead edges on tall windows.
    choices.sort((a, b) => Number(a.goal.hang) - Number(b.goal.hang));
    const choice = choices[index % choices.length];
    if (!Travel.begin(this, { ...choice, seatOnly: !choice.goal.hang }, preferClimb || choice.goal.hang)) return null;
    return { panel: !!choice.panel, climb: this.surfaceRoute.useEdge, hang: choice.goal.hang, count: choices.length };
  }

  setDesktopWindows(windows) {
    this.desktopWindows = Travel.localWindows(this, windows);
    if (!Travel.currentPanels(this, this.scannedPanels)) this.scannedPanels = null;
    if (!Travel.currentPanels(this, this.componentPanels)) this.componentPanels = null;
    if (this.surfaceRoute) {
      Travel.refresh(this);
      return;
    }
    if (this.state === ShimejiState.LEDGE_DANGLE && this.activeWindowLedge && this.activeWindowLedge.hwnd) {
      const updated = this.desktopWindows.find(w => w.hwnd === this.activeWindowLedge.hwnd);
      if (!updated) {
        // Perched window minimized or closed: drop gracefully down
        this.activeWindowLedge = null;
        this.vy = 1.2;
        const hasBalloon = typeof this._usesBalloonDrop === 'function' && this._usesBalloonDrop();
        this.currentFallbackGif = hasBalloon ? 'balloon.gif' : 'fall.gif';
        this.setState(hasBalloon ? ShimejiState.BALLOON : ShimejiState.FALL);
      } else {
        this.activeWindowLedge = updated;
        const ledgeY = this._computeWindowLedgeY(updated);
        this.y = Math.min(this.floorY - 12, Math.max(this.ceilingY, ledgeY));
        this.x = Math.max(updated.x + 8, Math.min(updated.x + updated.width - this.width - 8, this.x));
      }
    }
  }

  _computeWindowLedgeY(win) {
    if (!win) return this.ceilingY;
    const rawTop = Number(win.topLedgeY !== undefined ? win.topLedgeY : win.y || 0);
    return Math.max(this.ceilingY, Math.min(this.floorY - 24, rawTop - this.height * Travel.seatHeight(this)));
  }

  _pickTargetWindow(titleHint = null) {
    const wins = this.desktopWindows || [];
    if (wins.length === 0) return null;
    if (titleHint && typeof titleHint === 'string') {
      const needle = titleHint.toLowerCase().trim();
      const matched = wins.find(w => w.title.toLowerCase().includes(needle));
      if (matched) return matched;
    }
    const candidates = wins.filter(w => {
      const ly = this._computeWindowLedgeY(w);
      return ly > this.ceilingY + 18 && ly < this.floorY - 28 && w.width >= 200;
    });
    const fg = (candidates.length > 0 ? candidates : wins).find(w => w.isForeground);
    if (fg) return fg;
    const pool = candidates.length > 0 ? candidates : wins;
    return pool.slice().sort((a, b) => (b.width * b.height) - (a.width * a.height))[0] || pool[0];
  }

  _launchToLedgeTarget(targetX, targetY, kind, win = null) {
    const minX = this.leftWallX || 0;
    const maxX = Math.max(minX + 10, this.rightWallX || 1800);
    const clampedX = Math.max(minX, Math.min(maxX, Math.round(targetX)));
    const clampedY = Math.max(this.ceilingY, Math.min(this.floorY - 16, Math.round(targetY)));
    Motion.ledge(this.x, this.y, clampedX, clampedY, this.gravity || 0.45);
    this.vx = Motion.frame[2];
    this.vy = Motion.frame[3];
    if (kind === 'top_ledge' && this.shell?.capabilities?.motion?.overheadGrip) {
      // The standard ledge impulse caps out below the rim on tall screens.
      // Compensate for one 100 ms semi-implicit integration step at the apex.
      const g = Math.max(0.2, this.gravity);
      const height = Math.max(0, this.y - clampedY);
      this.vy = -(Math.sqrt(2 * g * (height + 4)) + 3 * g);
      this.vx = (clampedX - this.x) / Math.max(1, Math.sqrt(2 * height / g));
    }
    this.isFacingRight = (clampedX >= this.x);
    this._activeClimbWindow = null;
    this.activeWindowLedge = null;
    this._pendingLedgeTarget = {
      x: clampedX,
      y: clampedY,
      kind,
      window: win
    };
    this.currentActionDef = null;
    this.currentPoseFrame = null;
    this.actionQueue = [];
    this.currentActionName = kind === 'top_ledge' ? 'JumpToTopLedge' : 'JumpToWindowLedge';
    this.currentFallbackGif = null;
    this.setState(ShimejiState.JUMP);
  }

  isAtWall() {
    if (this.x <= 0 || this.x <= this.leftWallX + 2) return true;
    const rightEdge = (this.windowWidth || 1920) - this.width;
    if (this.x >= rightEdge - 2 || this.x >= this.rightWallX - 2) return true;
    return false;
  }

  getBorderCondition(options = {}) {
    if (this.y >= this.floorY - 2) return 'Floor';
    if (this.y <= 0 || this.y <= this.ceilingY + 2) return 'Ceiling';

    const rightEdge = (this.windowWidth || 1920) - this.width;
    const isLeft = (this.x <= 0 || this.x <= this.leftWallX + 2);
    const isRight = (this.x >= rightEdge - 2 || this.x >= this.rightWallX - 2);

    if (isLeft || isRight) {
      const wantsGeneral = (options === 'general' || (typeof options === 'object' && options && options.general));
      const wantsSpecific = (options === true || options === 'specific' || (typeof options === 'object' && options && options.specific));

      if (wantsGeneral) {
        return 'Wall';
      }
      if (wantsSpecific || this.x <= 0 || this.x >= rightEdge - 2) {
        return isLeft ? 'LeftWall' : 'RightWall';
      }
      // Wall boundary around leftWallX / rightWallX (not past screen edge) defaults to 'Wall' for parity tests
      return 'Wall';
    }

    return 'Air';
  }

  wallJumpOff(options = {}) {
    const isNearLeft = this.x <= (this.rightWallX - this.leftWallX) / 2;
    const jumpSpeed = options.jumpSpeed !== undefined ? options.jumpSpeed : 5.5;
    const jumpForce = options.jumpForce !== undefined ? options.jumpForce : 7.0;

    // Horizontal inward impulse: push away from wall into room
    this.vx = options.vx !== undefined ? options.vx : (isNearLeft ? jumpSpeed : -jumpSpeed);
    this.isFacingRight = (this.vx > 0);

    // Vertical impulse away from wall
    this.vy = -jumpForce;

    const useBalloon = (options.useBalloon !== undefined) ? options.useBalloon : this.hasBalloonCapability();
    if (useBalloon) {
      this.setState(ShimejiState.BALLOON);
      this.currentFallbackGif = 'balloon.gif';
      this.currentActionName = 'Balloon';
    } else {
      this.setState(ShimejiState.FALL);
      this.currentFallbackGif = 'fall.gif';
      this.currentActionName = 'Falling';
    }
    return { vx: this.vx, vy: this.vy, state: this.state };
  }

  _overheadY() {
    // Use the taskbar/menu edge, not the roaming safety gutter. Both
    // ceiling loops have 28–29 transparent rows above the loaded glove.
    return (this.activeMonitorWorkArea?.y ?? this.ceilingY) - this.height * (29 / 512);
  }

  // A loaded hand travels 156 mm across the 804 mm camera frame in
  // one second. Move the shell by the opposite amount to keep it planted.
  _tickOverhead(dt) {
    this.vx = this.vy = 0;
    const t = this.stateTimer;
    if (!this._gripCommand) {
      // Catch, traverse, rest, look back, then make a return pass.
      this._ceilingHoldStill = t < 1500 || (t >= 4750 && t < 6250);
      if (t >= 6250 && t - dt * 1000 < 6250) this.isFacingRight = !this.isFacingRight;
    }
    if (!this._ceilingHoldStill && !this._playback?.route.length) {
      this.x += (this.isFacingRight ? 1 : -1) * this.width * (156 / 804) * dt;
      if (this.x <= this.leftWallX || this.x >= this.rightWallX) {
        this.x = Math.max(this.leftWallX, Math.min(this.rightWallX, this.x));
        this.isFacingRight = this.x === this.leftWallX;
      }
    }
    if (!this.qaHoldMode && t >= (this._gripCommand ? 6000 : 9500)) this.ceilingDrop();
  }

  ceilingDrop(options = {}) {
    const isNearLeft = this.x <= (this.rightWallX - this.leftWallX) / 2;
    const jumpSpeed = options.jumpSpeed !== undefined ? options.jumpSpeed : 3.0;
    this.vx = options.vx !== undefined ? options.vx : (isNearLeft ? jumpSpeed : -jumpSpeed);
    this.vy = options.dropVy !== undefined ? options.dropVy : 0.8;
    this.isFacingRight = (this.vx >= 0);

    const useBalloon = (options.useBalloon !== undefined) ? options.useBalloon : this.hasBalloonCapability();
    if (useBalloon) {
      this.setState(ShimejiState.BALLOON);
      this.currentFallbackGif = 'balloon.gif';
      this.currentActionName = 'Balloon';
    } else {
      this.setState(ShimejiState.FALL);
      this.currentFallbackGif = 'fall.gif';
      this.currentActionName = 'Falling';
    }
    this._releasingGrip = !!this.shell?.capabilities?.motion?.overheadGrip;
    return { vx: this.vx, vy: this.vy, state: this.state };
  }

  on(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event].push(callback);
    }
  }

  _syncActionForState(newState) {
    if (this._inStartActionDef) return;
    const hasBalloon = this.hasBalloonCapability();
    const hasLanding = this.hasLandingGif();
    const isLuffy = (this.assetDir === 'luffy' || this.shellId === 'luffy' || this.shellId === 'luffy_shimeji');
    const stateToActionMap = {
      [ShimejiState.IDLE]: { action: 'Stand', gif: 'idle.gif' },
      [ShimejiState.WALK]: { action: 'Walk', gif: 'walk.gif' },
      [ShimejiState.RUN]: { action: 'Run', gif: 'run.gif' },
      [ShimejiState.FLOOR_CRAWL]: { action: 'Creep', gif: 'crawl.gif' },
      [ShimejiState.SITTING]: { action: 'Sit', gif: 'sit.gif' },
      [ShimejiState.SLEEPING]: { action: 'Sleep', gif: 'sleep.gif' },
      [ShimejiState.CLIMBING_WALL]: { action: 'ClimbWall', gif: 'climb.gif' },
      [ShimejiState.CEILING_CRAWL]: { action: 'ClimbCeiling', gif: 'crawl.gif' },
      [ShimejiState.FALL]: { action: 'Falling', gif: 'fall.gif' },
      [ShimejiState.BALLOON]: { action: 'Falling', gif: hasBalloon ? 'balloon.gif' : 'fall.gif' },
      [ShimejiState.JUMP]: { action: 'Jumping', gif: 'jump.gif' },
      [ShimejiState.LAND]: { action: 'Landing', gif: hasLanding ? 'landing.gif' : 'idle.gif' },
      [ShimejiState.CHEER]: { action: 'Cheer', gif: 'cheer.gif' },
      [ShimejiState.MEAT_FEAST]: { action: 'Cheer', gif: isLuffy ? 'meat.gif' : 'cheer.gif' }
    };
    const mapped = stateToActionMap[newState];
    if (!mapped) return;
    this.currentFallbackGif = mapped.gif;
    this.currentActionName = (newState === ShimejiState.BALLOON) ? 'Balloon' : mapped.action;
    const def = ActionSchema ? ActionSchema.getActionDefinition(mapped.action) : null;
    if (def) {
      this.currentActionDef = def;
      this.poseFrameIndex = 0;
      this.poseTickTimer = 0;
      this.actionDurationTicks = 0;
      if (def.poses && def.poses.length > 0) {
        const poseSum = def.poses.reduce((acc, p) => acc + (p.duration || 6), 0);
        this.actionMaxDurationTicks = (def.type === 'Move') ? Math.max(poseSum * 4, 60) : (def.type === 'Stay' ? 250 : poseSum);
        this.currentPoseFrame = def.poses[0].image;
        this.currentAnchor = def.poses[0].anchor || [64, 128];
      } else {
        this.actionMaxDurationTicks = 250;
      }
    } else {
      this.currentActionDef = null;
      this.currentPoseFrame = null;
      this.poseFrameIndex = 0;
      this.poseTickTimer = 0;
      this.actionDurationTicks = 0;
      this.actionMaxDurationTicks = 250;
    }
  }

  _usesFrontFall() {
    const clips = this.shell?.capabilities?.clips;
    if (!clips?.fall_front) return false;
    // Keep a front-facing default unmirrored through descent and touchdown.
    return clips.fall === clips.fall_front || (!this.surfaceRoute && Math.abs(this.vx) < 0.45);
  }

  setState(newState) {
    this._stride = null;
    if (this.surfaceRoute && this.surfaceRoute.expected !== newState) Travel.release(this);
    if (this.floatOnFall && newState === ShimejiState.BALLOON && !this.isDragging) {
      this.frontFlight = null;
      this.frontAir = this._usesFrontFall();
    } else if (!['jump', 'fall', 'land'].includes(newState)) {
      this.frontFlight = null;
      this.frontAir = false;
    } else if (this.frontFlight || newState === 'jump' || newState === 'fall') {
      this.frontAir = !!this.frontFlight || (newState === ShimejiState.FALL && this._usesFrontFall());
    }

    if (newState === ShimejiState.CEILING_CRAWL && this.shell?.capabilities?.motion?.overheadGrip) {
      this.y = this._overheadY();
      if (!this._gripCommand) this._ceilingHoldStill = true;
    }
    if (this.state === newState) {
      if (!this._inStartActionDef) {
        this._syncActionForState(newState);
      }
      return;
    }
    const oldState = this.state;
    if (oldState === ShimejiState.CEILING_CRAWL && this.shell?.capabilities?.motion?.overheadGrip) {
      this._ceilingHoldStill = false;
      this._gripCommand = null;
    }
    this._releasingGrip = false;
    this.state = newState;
    this.stateTimer = 0;
    this._syncActionForState(newState);
    this.listeners.stateChange.forEach(fn => fn(newState, oldState));
  }

  start() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = true;
    this.lastTickTime = performance.now();
    if (this.useExternalHeartbeat) {
      this.isExternallyDriven = true;
      this._emitTick();
      return;
    }
    this.isExternallyDriven = false;
    this._emitTick();
    const tickMs = Math.max(4, Math.round(1000 / this.fps));
    this.intervalId = setInterval(() => this.tick(), tickMs);
  }

  stop() {
    this.isRunning = false;
    this.isExternallyDriven = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  setFps(fps) {
    this.fps = Math.max(12, Math.min(240, Number(fps) || 24));
    if (this.intervalId && !this.useExternalHeartbeat) {
      this.start();
    }
  }

  setPaceFactor(pace) {
    this.paceFactor = Math.max(0.1, Math.min(3.0, Number(pace) !== undefined ? Number(pace) : 1.0));
    this.walkSpeed = this.baseWalkSpeed * this.paceFactor;
    this.climbSpeed = this.baseClimbSpeed * this.paceFactor;
  }

  _advanceCustomHold(dt) {
    this.customActionHoldRemainingMs -= dt * 1000;
    this.behaviorCountdown = Math.max(0, this.customActionHoldRemainingMs);
    this.wardrobe?.advance(this);
    if (this.customActionHoldRemainingMs <= 0) this._completeCustomActionHoldToIdle();
  }

  _completeCustomActionHoldToIdle() {
    // A looping Labs preview keeps playing until Loop is released or another action starts.
    if (this.qaHoldMode && (this.shell?.capabilities?.clips || MotionLibrary?.record(this.shell)) && this._qaRepeatAction?.startsWith('clip_')) {
      this.customActionHoldRemainingMs = this.getActionHoldDurationMs(this.currentActionName);
      this.behaviorCountdown = this.customActionHoldRemainingMs;
      return;
    }
    this.customActionHoldRemainingMs = 0;
    const next = this.wardrobe?.finish(this.currentActionName);
    if (next) return this.triggerAction(next.action, next.options);
    if (this.currentActionAutonomous && this.continuePerformance?.()) return;
    this.actionQueue = [];
    this.currentActionDef = null;
    this.currentPoseFrame = null;
    this.currentActionName = 'Stand';
    this.currentFallbackGif = 'idle.gif';
    this.currentBehaviorName = 'StandUp';
    this.vx = 0;
    if (this.y >= this.floorY - 2) {
      this.vy = 0;
    }
    const effPace = Math.max(0.1, this.paceFactor || 1.0);
    this.behaviorCountdown = (this.cadenceMode === 'Mute') ? 60000 : (3000 / effPace);
    this._inStartActionDef = false;
    this.setState(ShimejiState.IDLE);
    if (this.currentActionAutonomous && this.physicalDecision) this.behaviorCountdown = 80;
  }

  /**
   * Immediately halts autonomous/foraging horizontal locomotion and settles ground locomotion
   * into calm IDLE ('Stand') when the user hovers, presses, or clicks the shell.
   */
  haltLocomotionForAttention() {
    if (this.surfaceRoute || this.frontFlight || this.airRide) return;
    if (this.isDragging || this.isSnoozed) return;
    this.actionQueue = [];
    this.vx = 0;
    const isAirborneAboveFloor = (
      (this.state === ShimejiState.FALL || this.state === ShimejiState.BALLOON || this.state === ShimejiState.JUMP) &&
      this.y < this.floorY - 2
    );
    if (isAirborneAboveFloor) {
      // Stop horizontal item-jump lunge immediately; let gravity land cleanly onto floorY
      if (this.vy < 0) {
        this.vy = 0;
      }
      this._emitTick();
      return;
    }
    if (this.state === ShimejiState.CLIMBING_WALL || this.state === ShimejiState.CEILING_CRAWL) {
      this.vy = 0;
      this._emitTick();
      return;
    }
    this.vy = 0;
    if (!(this.customActionHoldRemainingMs > 0)) {
      if (
        this.state === ShimejiState.WALK ||
        this.state === ShimejiState.RUN ||
        this.state === ShimejiState.LAND ||
        this.state === ShimejiState.JUMP
      ) {
        this.y = Math.min(this.floorY, Math.max(this.ceilingY, this.y));
        this.currentActionDef = null;
        this.currentPoseFrame = null;
        this.currentActionName = 'Stand';
        this.currentFallbackGif = 'idle.gif';
        this.currentBehaviorName = 'StandUp';
        this._inStartActionDef = false;
        this.setState(ShimejiState.IDLE);
      }
    }
    this._emitTick();
  }

  setAttentiveHold(active) {
    const next = Boolean(active) && !this.isSnoozed && !this.isDragging;
    if (next && !this.isAttentiveHold) {
      this.isAttentiveHold = true;
      this.haltLocomotionForAttention();
      return;
    }
    if (this.isAttentiveHold === next) {
      if (next) {
        this.vx = 0;
      }
      return;
    }
    this.isAttentiveHold = next;
    if (!next && !this.isSnoozed && !this.isPinned && !this.isDragging && !(this.customActionHoldRemainingMs > 0)) {
      this.behaviorCountdown = Math.min(this.behaviorCountdown, 900);
    }
  }

  getActive24FpsStripAction() {
    if (this.isDragging) return 'dragged';
    if (this.state === ShimejiState.MEAT_FEAST) {
      if (this.currentFallbackGif && this.currentFallbackGif.endsWith('.gif')) {
        return this.currentFallbackGif.slice(0, -4);
      }
      return 'special';
    }
    if (this.state === ShimejiState.CHEER && this.currentFallbackGif && this.currentFallbackGif.endsWith('.gif')) {
      return this.currentFallbackGif.slice(0, -4);
    }
    switch (this.state) {
      case ShimejiState.WALK: return 'walk';
      case ShimejiState.RUN: return 'run';
      case ShimejiState.SITTING: return 'sit';
      case ShimejiState.SLEEPING: return 'sleep';
      case ShimejiState.CLIMBING_WALL: return 'climb';
      case ShimejiState.CEILING_CRAWL: return 'ceiling';
      case ShimejiState.JUMP: return 'jump';
      case ShimejiState.BALLOON: return 'balloon';
      case ShimejiState.FALL: return (this._usesBalloonDrop() && this.currentFallbackGif !== 'fall.gif') ? 'balloon' : 'fall';
      case ShimejiState.LAND: return this.hasLandingGif() ? 'landing' : 'idle';
      case ShimejiState.LEDGE_DANGLE: return 'sit';

      case ShimejiState.IDLE:
      default:
        return 'idle';
    }
  }

  setCadence(mode) {
    let normalized = 'Bal';
    if (mode) {
      const lower = String(mode).toLowerCase();
      if (lower === 'active') normalized = 'Active';
      else if (lower === 'bal' || lower === 'balanced') normalized = 'Bal';
      else if (lower === 'chill') normalized = 'Chill';
      else if (lower === 'mute') normalized = 'Mute';
    }
    this.cadenceMode = normalized;
    if (this.cadenceMode === 'Active') {
      this.setPace(1.5);
    } else if (this.cadenceMode === 'Chill') {
      this.setPace(0.35);
    } else if (this.cadenceMode === 'Mute') {
      this.paceFactor = 0;
      this.walkSpeed = 0;
      this.climbSpeed = 0;
      this.vx = 0;
      const isAirborneOrLanding = (
        this.state === ShimejiState.FALL ||
        this.state === ShimejiState.BALLOON ||
        this.state === ShimejiState.LAND
      );
      if (!isAirborneOrLanding && !(this.customActionHoldRemainingMs > 0)) {
        this.vy = 0;
        this.setState(ShimejiState.IDLE);
        this.triggerAction('Stand');
      }
    } else {
      this.cadenceMode = 'Bal';
      this.setPace(1.0);
    }
  }

  _startActionDef(def, options = {}) {
    if (!def) return;
    this.currentActionDef = def;
    this.currentActionName = def.name;
    this.poseFrameIndex = 0;
    this.poseTickTimer = 0;
    this.actionDurationTicks = 0;

    // Handle Look and Offset primitives
    if (def.name === 'Look') {
      if (options.lookRight !== undefined) {
        this.isFacingRight = Boolean(options.lookRight);
      } else {
        this.isFacingRight = !this.isFacingRight;
      }
    }
    if (def.name === 'Offset') {
      if (options.x) this.x += options.x;
      if (options.y) this.y += options.y;
    }

    if (options.duration) {
      this.actionMaxDurationTicks = options.duration;
    } else if (def.poses && def.poses.length > 0) {
      const poseSum = def.poses.reduce((acc, p) => acc + (p.duration || 6), 0);
      this.actionMaxDurationTicks = (def.type === 'Move') ? Math.max(poseSum * 4, 60) : (def.type === 'Stay' ? 250 : poseSum);
    } else {
      this.actionMaxDurationTicks = 250;
    }

    if (def.poses && def.poses.length > 0) {
      this.currentPoseFrame = def.poses[0].image;
      this.currentAnchor = def.poses[0].anchor || [64, 128];
    }
    this.currentFallbackGif = def.fallbackGif || (ActionSchema ? ActionSchema.mapActionToFallbackGif(def.name) : 'idle.gif');
    if (this._usesBalloonDrop() && (this.currentFallbackGif === 'fall.gif' || def.name === 'Falling' || def.name === 'Fall' || def.name === 'Thrown' || def.name === 'FallFromWall' || def.name === 'FallFromCeiling' || def.name === 'Tripping' || def.name === 'JumpFromLeftEdgeOfIE' || def.name === 'JumpFromRightEdgeOfIE')) {
      this.currentFallbackGif = 'balloon.gif';
    }

    // Handle surface snaps for border actions
    const isWallAction = (
      def.borderType === 'Wall' ||
      def.name.includes('ClimbWall') ||
      def.name === 'GrabWall' ||
      def.name === 'HoldOntoWall' ||
      def.name.includes('IEWall')
    );
    if (def.borderType === 'Ceiling') {
      this.y = this.ceilingY;
      this._climbWallSide = null;
    } else if (isWallAction && !this._activeClimbWindow) {
      const distLeft = Math.abs(this.x - this.leftWallX);
      const distRight = Math.abs(this.rightWallX - this.x);
      if (distLeft <= distRight) {
        this.x = this.leftWallX;
        this._climbWallSide = 'left';
        this.isFacingRight = false;
      } else {
        this.x = this.rightWallX;
        this._climbWallSide = 'right';
        this.isFacingRight = true;
      }
    } else if (def.borderType === 'Floor' && this.y > this.floorY) {
      this.y = this.floorY;
    }

    // Synchronize kinematic physics state to match the action definition
    this._inStartActionDef = true;
    try {
      if (def.name === 'Falling' || def.name === 'Fall' || def.name === 'Tripping' || def.name === 'Thrown') {
        this.setState(ShimejiState.FALL);
      } else if (def.name === 'Jumping') {
        this.vy = -11;
        this.setState(ShimejiState.JUMP);
      } else if (def.name === 'Bouncing') {
        this.vy = -5;
        this.setState(ShimejiState.JUMP);
      } else if (def.borderType === 'Ceiling' || def.name.includes('Ceiling') || def.name.includes('IEBottom')) {
        this.y = this.ceilingY;
        this.setState(ShimejiState.CEILING_CRAWL);
      } else if (def.borderType === 'Wall' || def.name.includes('ClimbWall') || def.name === 'GrabWall' || def.name === 'HoldOntoWall' || def.name.includes('IEWall')) {
        this.setState(ShimejiState.CLIMBING_WALL);
      } else if (def.name.includes('Run') || def.name.includes('Dash')) {
        this.setState(ShimejiState.RUN);
      } else if (def.name.includes('Creep') || def.name.includes('CrawlAlongWorkAreaFloor')) {
        this.y = this.floorY;
        this.setState(ShimejiState.FLOOR_CRAWL);
        this.currentFallbackGif = 'crawl.gif';
      } else if (def.type === 'Move' || def.name.includes('Walk')) {
        this.setState(ShimejiState.WALK);
      } else if (def.name.includes('Sit') || def.name.includes('Sprawl') || def.name.includes('Lie')) {
        this.setState(ShimejiState.SITTING);
      } else if (def.name.includes('Cheer') || def.name.includes('Throw') || def.name.includes('PullUp') || def.name.includes('Divide')) {
        this.setState(ShimejiState.CHEER);
      } else if (def.name === 'Pinched' || def.name === 'Resisting') {
        this.setState(ShimejiState.BALLOON);
      } else if (def.type === 'Stay' || def.name === 'Stand') {
        this.setState(ShimejiState.IDLE);
      }
    } finally {
      this._inStartActionDef = false;
    }
  }

  travelSpeed() {
    const mode = this.state === ShimejiState.RUN ? (this.currentFallbackGif === 'dash.gif' ? 'dash' : 'run') : 'walk';
    if (Travel.isYor(this)) return Travel.speed(this, mode);
    return Motion.speed(this.walkSpeed ?? 0, Travel.modeId(mode), 0) * 60;
  }

  tick(dtOverrideSec = null) {
    const now = performance.now();
    const dt = (typeof dtOverrideSec === 'number' && Number.isFinite(dtOverrideSec) && dtOverrideSec >= 0)
      ? Math.min(dtOverrideSec, 0.1)
      : Math.min((now - this.lastTickTime) / 1000, 0.1);
    this.lastTickTime = now;
    this._playback?.advance(dt * 1000);

    // Frame-rate independent kinematic step multiplier when driven by HeartbeatClock (e.g. 24 Hz Clean / 12 Hz Dormant).
    // Preserves 1.0x exact per-tick parity for unit tests calling tick() directly without HeartbeatClock.
    const stepScale = Motion.step_scale(dt,
      this.isExternallyDriven && Number.isFinite(dtOverrideSec) && dtOverrideSec > 0);

    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
    }

    if (this.isDragging) {
      this._emitTick();
      return;
    }

    if (this.airRide) {
      if (this.isPinned || this.isSnoozed || this.surfaceRoute) this.cancelRide();
      else {
        Rides.tick(this, dt);
        this._emitTick();
        return;
      }
    }
    if (this.isPinned) {
      if (!this.isSnoozed && this.customActionHoldRemainingMs > 0) {
        this._advanceCustomHold(dt);
      }
      this._emitTick();
      return;
    }

    if (this.neighborArc) {
      const arc = this.neighborArc;
      if (this.width !== arc.width || this.floorY !== arc.floor || !['jump','fall','balloon'].includes(this.state)) {
        this.neighborArc = null;
      } else {
        arc.time += dt;
        Motion.pass_frame(arc.start, arc.end, arc.floor, arc.lift, arc.time, arc.seconds);
        this.x = Motion.frame[0];
        this.y = Motion.frame[1];
        this.vy = Motion.frame[3];
        if (Motion.frame[4] >= 1) {
          this.neighborArc = null;
          this.vx = this.vy = 0;
          this.setState(ShimejiState.LAND);
        } else if (Motion.frame[4] >= .5 && this.state === 'jump') {
          this.setState(this._usesBalloonDrop() ? ShimejiState.BALLOON : ShimejiState.FALL);
        }
        this._emitTick();
        return;
      }
    }
    if (this.frontFlight) {
      Travel.tickFront(this, dt);
      this._emitTick();
      return;
    }

    if (this.surfaceRoute) {
      Travel.tick(this, dt);
      this._emitTick();
      return;
    }

    if (this.isAttentiveHold && !this.isSnoozed) {
      this.vx = 0;
      const isAirborne = (
        this.state === ShimejiState.FALL ||
        this.state === ShimejiState.BALLOON ||
        this.state === ShimejiState.JUMP
      );
      if (!isAirborne) {
        this.vy = 0;
        if (this.customActionHoldRemainingMs > 0) {
          this._advanceCustomHold(dt);
        } else if (
          this.state === ShimejiState.WALK ||
          this.state === ShimejiState.RUN ||
          this.state === ShimejiState.LAND
        ) {
          this.setState(ShimejiState.IDLE);
        }
        this._emitTick();
        return;
      }
    }

    if (this.stackCarrier) {
      if (
        this.isSnoozed ||
        this.stackCarrier.isDragging ||
        this.stackCarrier.isSnoozed ||
        this.stackRemainingMs <= 0
      ) {
        const hopDir = (this.stackTier % 2 === 0) ? 1 : -1;
        this.detachFromStack(this.stackRemainingMs <= 0, hopDir);
      } else {
        this.stateTimer += dt * 1000;
        this.stackRemainingMs -= dt * 1000;
        Motion.ride(this.stackCarrier.x, this.stackCarrier.y, this.stackOffsetY, this.stateTimer,
          this.stackTier, this.leftWallX, this.rightWallX, this.ceilingY);
        this.x = Motion.frame[0];
        this.y = Motion.frame[1];
        this.vx = this.stackCarrier.vx || 0;
        this.vy = 0;
        this.isFacingRight = Boolean(this.stackCarrier.isFacingRight);
        this._emitTick();
        return;
      }
    }

    this.stateTimer += dt * 1000;

    // These authored GIFs have their own foot contacts. Applying XML velocity
    // as well would count each stride twice and make travel depend on frame rate.
    if (Travel.gait(this, dt)) {
      this._emitTick();
      return;
    }

    // 1. Advance discrete pose frames and velocities from XML Action Definition
    const ownSurfaceTiming = this.shell?.capabilities?.motion?.overheadGrip &&
      (this.state === ShimejiState.CEILING_CRAWL || this.state === ShimejiState.LEDGE_DANGLE);
    if (!ownSurfaceTiming && this.currentActionDef && this.currentActionDef.poses && this.currentActionDef.poses.length > 0) {
      const curPose = this.currentActionDef.poses[this.poseFrameIndex];
      if (curPose) {
        this.currentPoseFrame = curPose.image;
        this.currentAnchor = curPose.anchor || [64, 128];

        // Apply pose velocity vectors if present
        if (curPose.velocity) {
          const [pvx, pvy] = curPose.velocity;
          if (pvx !== 0 && (this.state === ShimejiState.WALK || this.state === ShimejiState.RUN || this.state === ShimejiState.FLOOR_CRAWL || this.state === ShimejiState.CEILING_CRAWL)) {
            // In Shimeji XML, negative pvx corresponds to forward velocity
            this.x = Motion.travel(this.x, -pvx * 0.35 * this.paceFactor, this.isFacingRight, stepScale);
            if (this.x <= this.leftWallX) {
              if (this.qaHoldMode) {
                this.x = this.rightWallX;
              } else {
                this.x = this.leftWallX;
                if (!this.wallClimbEnabled && this.actionQueue.length === 0) {
                  this.isFacingRight = true;
                }
              }
            } else if (this.x >= this.rightWallX) {
              if (this.qaHoldMode) {
                this.x = this.leftWallX;
              } else {
                this.x = this.rightWallX;
                if (!this.wallClimbEnabled && this.actionQueue.length === 0) {
                  this.isFacingRight = false;
                }
              }
            }
          }
          if (pvy !== 0 && this.state === ShimejiState.CLIMBING_WALL) {
            if (this._climbDirection !== 0) {
              this.y = Motion.travel(this.y, (this._climbDirection > 0 ? Math.abs(pvy) : pvy) * 0.35 * this.paceFactor, true, stepScale);
              if (this.y <= this.ceilingY) this.y = this.qaHoldMode && this._climbDirection < 0 ? this.floorY : this.ceilingY;
              else if (this.y >= this.floorY) this.y = this.qaHoldMode && this._climbDirection > 0 ? Math.max(0, this.ceilingY) : this.floorY;
            }
          }
        }

        // Advance frame tick counter
        this.poseTickTimer++;
        const effPace = Math.max(0.1, this.paceFactor || 1.0);
        const poseDurationTicks = Math.max(1, Math.round((curPose.duration || 6) / effPace));
        if (this.poseTickTimer >= poseDurationTicks) {
          this.poseTickTimer = 0;
          this.poseFrameIndex = (this.poseFrameIndex + 1) % this.currentActionDef.poses.length;
        }
      }

      // Advance action duration (do not expire airborne states mid-air before floor touchdown)
      const isAirborneState = (
        this.state === ShimejiState.FALL ||
        this.state === ShimejiState.BALLOON ||
        this.state === ShimejiState.JUMP
      );
      if (!isAirborneState) {
        // GIF movement is in 60 Hz units. Expiring it once per display tick
        // would end a stride halfway through on a 120 Hz display.
        this.actionDurationTicks += this.shell?.capabilities?.motion ? stepScale : 1;
        if (this.actionDurationTicks >= this.actionMaxDurationTicks) {
          if (this.actionQueue && this.actionQueue.length > 0) {
            this._startActionDef(this.actionQueue.shift());
          } else if (this.qaHoldMode) {
            this.actionDurationTicks = 0;
          } else if (this.currentActionAutonomous && this.physicalDecision &&
              [ShimejiState.WALK,ShimejiState.RUN].includes(this.state)) {
            this.actionDurationTicks = 0;
          } else if (this.currentActionDef.type !== 'Stay') {
            this.triggerAction('Stand', {autonomous:this.currentActionAutonomous});
          }
        }
      }
    }

    // 2. State-specific kinematics & collision handling
    switch (this.state) {
      case ShimejiState.WALK:
      case ShimejiState.RUN:
        const mode = this.state === ShimejiState.RUN ? (this.currentFallbackGif === 'dash.gif' ? 2 : 1) : 0;
        const speed = Motion.speed(this.walkSpeed, mode, this._raceSpeedOverride || 0);
        this.x = Motion.travel(this.x, speed, this.isFacingRight, stepScale);
        // Mid-walk autonomous personality quirk (e.g. Zoro pauses and turns, Luffy dashes)
        if (!this.behaviorReserved && !this.physicalDecision && !this.qaHoldMode && this.archetype && Math.random() < ((this.archetype.midWalkTurnChance || 0) * 0.003)) {
          if (this.archetype.quirk === 'lost_wanderer') {
            this.isFacingRight = !this.isFacingRight;
            this.setState(ShimejiState.IDLE);
            this.behaviorCountdown = (1500 + Math.random() * 2000) / this.paceFactor;
          } else if (this.archetype.quirk === 'zoomies') {
            this.triggerAction('Dash');
          } else if (this.archetype.quirk === 'curious_hop') {
            this.triggerAction('Bouncing');
          }
        }

        if (this.x <= this.leftWallX) {
          this._raceSpeedOverride = 0;
          if (this.qaHoldMode && !this.isFacingRight) {
            this.x = this.rightWallX;
            break;
          }
          this.x = this.leftWallX;
          if (this.actionQueue && this.actionQueue.length > 0) {
            this._startActionDef(this.actionQueue.shift());
          } else {
            const climbChance = (this.archetype && this.archetype.wallClimbChance !== undefined)
              ? this.archetype.wallClimbChance
              : 1.0;
            if (!this.qaHoldMode && this.wallClimbEnabled && (Math.random() < climbChance || !this.archetype)) {
              this._climbWallSide = 'left';
              this.isFacingRight = false; // face left against the left wall
              this.setState(ShimejiState.CLIMBING_WALL);
            } else {
              this.isFacingRight = true;
              if (!this.qaHoldMode && this.archetype && Math.random() < this.archetype.sitChance) {
                this.setState(ShimejiState.SITTING);
              } else if (this.state !== ShimejiState.RUN) {
                this.setState(ShimejiState.WALK);
              }
            }
          }
        } else if (this.x >= this.rightWallX) {
          this._raceSpeedOverride = 0;
          if (this.qaHoldMode && this.isFacingRight) {
            this.x = this.leftWallX;
            break;
          }
          this.x = this.rightWallX;
          if (this.actionQueue && this.actionQueue.length > 0) {
            this._startActionDef(this.actionQueue.shift());
          } else {
            const climbChance = (this.archetype && this.archetype.wallClimbChance !== undefined)
              ? this.archetype.wallClimbChance
              : 1.0;
            if (!this.qaHoldMode && this.wallClimbEnabled && (Math.random() < climbChance || !this.archetype)) {
              this._climbWallSide = 'right';
              this.isFacingRight = true; // face right against the right wall
              this.setState(ShimejiState.CLIMBING_WALL);
            } else {
              this.isFacingRight = false;
              if (!this.qaHoldMode && this.archetype && Math.random() < this.archetype.sitChance) {
                this.setState(ShimejiState.SITTING);
              } else if (this.state !== ShimejiState.RUN) {
                this.setState(ShimejiState.WALK);
              }
            }
          }
        }
        break;

      case ShimejiState.FLOOR_CRAWL: {
        this.y = this.floorY;
        this.vy = 0;
        const crawlSpeed = Math.max(0.85, this.walkSpeed * 0.58);
        this.x = Motion.travel(this.x, crawlSpeed, this.isFacingRight, stepScale);
        if (this.x <= this.leftWallX) {
          this._raceSpeedOverride = 0;
          if (this.qaHoldMode && !this.isFacingRight) {
            this.x = this.rightWallX;
          } else {
            this.x = this.leftWallX;
            this.isFacingRight = true;
          }
        } else if (this.x >= this.rightWallX) {
          this._raceSpeedOverride = 0;
          if (this.qaHoldMode && this.isFacingRight) {
            this.x = this.leftWallX;
          } else {
            this.x = this.rightWallX;
            this.isFacingRight = false;
          }
        }
        break;
      }

      case ShimejiState.CLIMBING_WALL:
        if (this._activeClimbWindow) {
          this.isFacingRight = (this._climbWallSide === 'right');
        } else if (this.qaHoldMode) {
          if (this._climbWallSide === 'right') this.isFacingRight = true;
          else if (this._climbWallSide === 'left') this.isFacingRight = false;
        } else {
          const nearRight = Math.abs(this.rightWallX - this.x) < Math.abs(this.x - this.leftWallX);
          this._climbWallSide = nearRight ? 'right' : 'left';
          this.x = nearRight ? this.rightWallX : this.leftWallX;
          this.isFacingRight = nearRight;
        }
        if (this._climbDirection === 0) {
          this.vy = 0;
          break;
        }
        if (this._climbDirection > 0) {
          this.y = Motion.travel(this.y, this.climbSpeed, true, stepScale);
          if (this.y >= this.floorY) {
            if (this.qaHoldMode) {
              this.y = Math.max(0, this.ceilingY + 4);
            } else {
              this.y = this.floorY;
              this._climbDirection = -1;
              this.setState(ShimejiState.IDLE);
            }
          }
          break;
        }
        this.y = Motion.travel(this.y, this.climbSpeed, false, stepScale);

        // Climbing side of a desktop window -> mantle onto its top ledge
        if (this._activeClimbWindow) {
          const cw = this._activeClimbWindow;
          const mantleY = cw.topLedgeY;
          if (this.y <= mantleY) {
            this.y = mantleY;
            this.vx = 0;
            this.vy = 0;
            this.activeWindowLedge = cw.window || null;
            if (cw.window) {
              const targetX = cw.side === 'left'
                ? cw.window.x + 16
                : cw.window.x + cw.window.width - this.width - 16;
              this.x = Math.max(this.leftWallX, Math.min(this.rightWallX, targetX));
            }
            this._activeClimbWindow = null;
            this._climbWallSide = null;
            this.currentActionName = 'WindowLedgeDangle';
            this.currentFallbackGif = 'sit.gif';
            this.behaviorCountdown = 7200 / Math.max(0.25, this.paceFactor || 1);
            this.setState(ShimejiState.LEDGE_DANGLE);
            break;
          }
          break;
        }

        // Autonomous wall jump-off leap while climbing (acrobatics)
        if (!this.qaHoldMode && this.wallJumpAcrobaticsEnabled && this.stateTimer > 2000 && Math.random() < 0.015) {
          this.wallJumpOff();
          break;
        }

        if (this.y <= this.ceilingY || this.y <= 0) {
          if (this.qaHoldMode) {
            this.y = this.floorY;
            break;
          }
          this.y = Math.max(0, this.ceilingY);
          if (this.actionQueue && this.actionQueue.length > 0) {
            this._startActionDef(this.actionQueue.shift());
          } else if (this.ceilingWalkEnabled) {
            this.isFacingRight = (this.x <= this.leftWallX + 50); // face inward into room
            this.setState(ShimejiState.CEILING_CRAWL);
            this.currentFallbackGif = 'crawl.gif';
            this.currentActionName = 'ClimbCeiling';
          } else {
            this.wallJumpOff();
          }
        }
        break;

      case ShimejiState.CEILING_CRAWL: {
        if (this.shell?.capabilities?.motion?.overheadGrip) {
          this.y = this._overheadY();
          this._tickOverhead(dt);
          break;
        }
        this.y = Math.max(0, this.ceilingY);
        this.vy = 0;
        if (!this._ceilingHoldStill) {
          this.x = Motion.travel(this.x, this.walkSpeed, this.isFacingRight, stepScale);
        }
        if (this.qaHoldMode) {
          if (!this._ceilingHoldStill) {
            if (!this.isFacingRight && this.x <= this.leftWallX) {
              this.x = this.rightWallX;
            } else if (this.isFacingRight && this.x >= this.rightWallX) {
              this.x = this.leftWallX;
            } else {
              this.x = Math.max(this.leftWallX, Math.min(this.rightWallX, this.x));
            }
          }
          break;
        }
        const maxCrawlTime = (this.archetype && this.archetype.id === 'COSMIC_FLOAT') ? 10000 : 6000;
        const reachedEdge = (this.x <= this.leftWallX || this.x >= this.rightWallX);
        const crawlExpired = this.stateTimer > maxCrawlTime;
        const randomCeilingDrop = (this.stateTimer > 2500 && Math.random() < 0.012);

        if (reachedEdge || crawlExpired || randomCeilingDrop) {
          this.ceilingDrop();
        }
        break;
      }

      case ShimejiState.FALL:
      case ShimejiState.BALLOON:
      case ShimejiState.JUMP: {
        // Airborne dynamics (semi-implicit Euler in canonical 60Hz velocity units)
        const isFullFloat = Boolean(this._floatToFloorMode && this.state === ShimejiState.BALLOON);
        const floating = this.floatOnFall && this.state !== ShimejiState.JUMP;
        const flight = isFullFloat ? 1 : floating ? 2 : this.state === ShimejiState.BALLOON ? 3 : 0;
        Motion.air(this.x, this.y, this.vx, this.vy, this.gravity, stepScale,
          this._pendingLedgeTarget || this.state === ShimejiState.JUMP ? 0.5 : this.scale,
          this.ceilingY, flight, this.stateTimer);
        this.x = Motion.frame[0];
        this.y = Motion.frame[1];
        this.vx = Motion.frame[2];
        this.vy = Motion.frame[3];
        if (isFullFloat) this.isFacingRight = this.vx >= 0;

        // Ledge target interception (screen top ledge or open window top bezel)
        if (this._pendingLedgeTarget) {
          const tgt = this._pendingLedgeTarget;
          if (Motion.intercept(this.x, this.y, this.vy, this.width, this.leftWallX, this.rightWallX,
              this.ceilingY, tgt.x, tgt.y, tgt.kind === 'top_ledge')) {
            this.x = Motion.frame[0];
            this.y = Motion.frame[1];
            this.vx = 0;
            this.vy = 0;
            this.activeWindowLedge = tgt.window || null;
            this._pendingLedgeTarget = null;
            this.currentActionName = tgt.kind === 'top_ledge' ? 'TopLedgeDangle' : 'WindowLedgeDangle';
            this.currentFallbackGif = 'sit.gif';
            this.behaviorCountdown = 7500 / Math.max(0.25, this.paceFactor || 1);
            this.setState(ShimejiState.LEDGE_DANGLE);
            break;
          }
        }

        // When reaching jump apex and moving downward, transition to falling/balloon state
        if (this.state === ShimejiState.JUMP && this.vy > 1.2) {
          const isLuffy = this._usesBalloonDrop();
          this.currentFallbackGif = isLuffy ? 'balloon.gif' : 'fall.gif';
          this.setState(isLuffy ? ShimejiState.BALLOON : ShimejiState.FALL);
        }

        // Balloon deflation before touchdown (skipped when floating all the way down intentionally)
        const deflateThreshold = Math.max(this.ceilingY + 40, this.floorY - 140);
        if (!this.floatOnFall && !isFullFloat && this.state === ShimejiState.BALLOON && this.y >= deflateThreshold) {
          this.currentFallbackGif = 'fall.gif';
          this.currentActionName = 'Falling';
          this.isDeploymentDrop = false;
          this.setState(ShimejiState.FALL);
        }

        const grab = this.actionQueue?.findIndex(a => a.name === 'GrabWall' || a.name === 'HoldOntoWall') ?? -1;
        const hold = this.isAttentiveHold && !this.isSnoozed;
        Motion.impact(this.x, this.y, this.vx, this.vy, this.leftWallX, this.rightWallX,
          this.floorY, this.bounceFactor, grab !== -1, hold || this.actionQueue?.length > 0);
        this.x = Motion.frame[0];
        this.y = Motion.frame[1];
        this.vx = Motion.frame[2];
        this.vy = Motion.frame[3];
        const landed = Motion.frame[5];
        if (Motion.frame[4] && grab !== -1) {
          this._startActionDef(this.actionQueue.splice(grab, 1)[0]);
          break;
        }
        if (this.floatOnFall && !this.frontAir && Math.abs(this.vx) >= 0.45) {
          this.isFacingRight = this.vx > 0;
        }
        if (landed) {
          // Ordinary drops also finish here. Leaving this set blocks typing and social actions.
          this.isDeploymentDrop = false;
          const holdLandMs = (this.qaHoldMode || this._floatToFloorMode || this._landHoldDurationMs > 350) ? Math.max(580, this._landHoldDurationMs || 580) : 350;
          this._floatToFloorMode = false;
          if (hold) {
            this.actionQueue = [];
            this.currentFallbackGif = 'idle.gif';
            this.currentActionName = 'Stand';
            this.setState(ShimejiState.IDLE);
          } else if (this.actionQueue?.length) {
            this._startActionDef(this.actionQueue.shift());
          } else {
            this._landHoldDurationMs = holdLandMs;
            this.currentFallbackGif = this.hasLandingGif() ? 'landing.gif' : 'idle.gif';
            this.currentActionName = 'Landing';
            this.setState(ShimejiState.LAND);
          }
        }
        break;
      }

      case ShimejiState.LAND:
        if (this.stateTimer > (this.frontAir ? 420 : (this._landHoldDurationMs || 350))) {
          this._landHoldDurationMs = 350;
          if (this.qaHoldMode && this._qaRepeatAction && ['jump', 'jump_very_high', 'float_down', 'float_all_the_way_down', 'fall', 'land', 'Landing', 'landing', 'wall_jump_left', 'wall_jump_right', 'ceiling_drop', 'drop_from_ceiling', 'Bouncing'].includes(this._qaRepeatAction)) {
            const repeatAct = this._qaRepeatAction;
            this.triggerAction(repeatAct, { qaHold: true });
            break;
          }
          this.currentFallbackGif = 'idle.gif';
          this.currentActionName = 'Stand';
          this.setState(ShimejiState.IDLE);
        }
        break;

      case ShimejiState.LEDGE_DANGLE: {
        this.vx = 0;
        this.vy = 0;
        if (this.activeWindowLedge) {
          this.y = this._computeWindowLedgeY(this.activeWindowLedge);
        } else {
          this.y = this.ceilingY;
        }
        const maxDangleMs = this.qaHoldMode ? 9999999 : (6200 + 1800) / Math.max(0.3, this.paceFactor || 1);
        if (!this.qaHoldMode && this.stateTimer > maxDangleMs) {
          this.activeWindowLedge = null;
          this.vy = 1.6;
          this.vx = this.isFacingRight ? 1.8 : -1.8;
          const hasBalloon = typeof this._usesBalloonDrop === 'function' && this._usesBalloonDrop();
          this.currentFallbackGif = hasBalloon ? 'balloon.gif' : 'fall.gif';
          this.setState(hasBalloon ? ShimejiState.BALLOON : ShimejiState.FALL);
        }
        break;
      }

      case ShimejiState.IDLE:
      case ShimejiState.SITTING:
      case ShimejiState.SLEEPING:
      case ShimejiState.MEAT_FEAST:
      case ShimejiState.CHEER:
        // Friction on ground
        Motion.ground(this.x, this.vx, this.groundFriction);
        this.x = Motion.frame[0];
        this.vx = Motion.frame[2];
        break;
    }

    // Taskbar interaction: dynamic floor kinematics across all ground states
    const isGroundState = (
      this.state === ShimejiState.IDLE ||
      this.state === ShimejiState.WALK ||
      this.state === ShimejiState.RUN ||
      this.state === ShimejiState.FLOOR_CRAWL ||
      this.state === ShimejiState.SITTING ||
      this.state === ShimejiState.SLEEPING ||
      this.state === ShimejiState.MEAT_FEAST ||
      this.state === ShimejiState.CHEER ||
      this.state === ShimejiState.LAND
    );

    if (isGroundState) {
      const resting = this.state === ShimejiState.IDLE || this.state === ShimejiState.FLOOR_CRAWL;
      const canFall = !this.qaHoldMode && this.cadenceMode !== 'Mute'
        && (resting || this.state === ShimejiState.WALK || this.state === ShimejiState.RUN)
        && (!this.currentActionDef || this.currentActionDef.borderType === 'Floor');
      const settle = resting || this.state === ShimejiState.SITTING || this.state === ShimejiState.SLEEPING
        || this.state === ShimejiState.MEAT_FEAST || this.state === ShimejiState.CHEER;
      Motion.floor_step(this.y, this.floorY, canFall, settle);
      this.y = Motion.frame[1];
      if (Motion.frame[4]) {
        this.setState(ShimejiState.FALL);
        this.vy = 1;
      }
    }

    // 3. Autonomous behavior decider matching behaviors.xml border conditions
    if (!this.isSnoozed && this.customActionHoldRemainingMs > 0) {
      this._advanceCustomHold(dt);
    } else if (this.cadenceMode === 'Mute') {
      this.vx = 0;
      const isAirborneOrLanding = (
        this.state === ShimejiState.FALL ||
        this.state === ShimejiState.BALLOON ||
        this.state === ShimejiState.LAND
      );
      if (!isAirborneOrLanding) {
        this.vy = 0;
        if (this.state !== ShimejiState.IDLE && this.state !== ShimejiState.SITTING && !this.isDragging) {
          this.setState(ShimejiState.IDLE);
        }
      }
    } else if (!this.isSnoozed && !this.qaHoldMode && this.state !== ShimejiState.CLIMBING_WALL && this.state !== ShimejiState.CEILING_CRAWL && this.state !== ShimejiState.BALLOON && this.state !== ShimejiState.FALL) {
      this.behaviorCountdown -= dt * 1000;
      if (this.behaviorCountdown <= 0) {
        this._choosingBehavior = true;
        try { this._decideAutonomousBehavior(); }
        finally { this._choosingBehavior = false; }
      }
    }

    this._emitTick();
  }

  _decideAutonomousBehavior() {
    if (this.behaviorReserved || this.physicalDecision?.()) return;
    if (this.cadenceMode === 'Mute') {
      this.behaviorCountdown = 60000;
      return;
    }
    let minDwell = 3000;
    let maxDwell = 8000;
    if (this.cadenceMode === 'Active') {
      minDwell = 1200;
      maxDwell = 3500;
    } else if (this.cadenceMode === 'Chill' || this.isZenMode) {
      minDwell = 15000;
      maxDwell = 35000;
    } else if (this.cadenceMode === 'Bal') {
      minDwell = 4000;
      maxDwell = 9000;
    } else if (this.archetype && Array.isArray(this.archetype.dwellTimeRange)) {
      minDwell = this.archetype.dwellTimeRange[0];
      maxDwell = this.archetype.dwellTimeRange[1];
    }
    const dwellBase = minDwell + Math.random() * (maxDwell - minDwell);
    const effPace = Math.max(0.1, this.paceFactor);
    this.behaviorCountdown = dwellBase / effPace;

    const border = this.getBorderCondition(true);

    const wardrobeAction = border === 'Floor' && this.wardrobe?.choose(this);
    if (wardrobeAction) {
      // The overlay callback already dispatches the action through the companion manager.
      if (this.onAutonomousSoloAction) this.onAutonomousSoloAction(wardrobeAction);
      else this.triggerAction(wardrobeAction);
      return;
    }

    // Mode-specific action bias
    if (this.cadenceMode === 'Chill') {
      const chillRoll = Math.random();
      if (chillRoll < 0.60) {
        this.setState(ShimejiState.SITTING);
        this.triggerAction('Sit');
      } else if (chillRoll < 0.85) {
        this.setState(ShimejiState.IDLE);
        this.triggerAction('Stand');
      } else {
        this.isFacingRight = Math.random() > 0.5;
        this.setState(ShimejiState.WALK);
      }
      return;
    }

    if (this.cadenceMode === 'Active') {
      const activeRoll = Math.random();
      if (activeRoll < 0.40) {
        this.isFacingRight = Math.random() > 0.5;
        this.setState(ShimejiState.RUN);
        this.triggerAction('Run');
      } else if (activeRoll < 0.65) {
        this.isFacingRight = Math.random() > 0.5;
        this.setState(ShimejiState.WALK);
        this.triggerAction('Walk');
      } else if (activeRoll < 0.85) {
        this.triggerAction('jump');
      } else {
        this.setState(ShimejiState.CHEER);
        this.triggerAction('Cheer');
      }
      return;
    }

    // 0. Character-specific progressive solo actions on Floor (Draco, Harry, Ignis)
    if (border === 'Floor' && !this.isZenMode && this.cadenceMode !== 'Chill') {
      const soloActions = this.getCharacterSoloActions();
      if (soloActions.length > 0 && Math.random() < 0.28) {
        const chosenSolo = this.triggerRandomCharacterSoloAction();
        if (chosenSolo) {
          if (typeof this.onAutonomousSoloAction === 'function') {
            this.onAutonomousSoloAction(chosenSolo);
          }
          return;
        }
      }
    }

    // 0b. Stream-of-Consciousness Boltzmann Utility Sampler when attached on Floor
    if (this.consciousness && typeof this.consciousness.sampleBehavior === 'function' && border === 'Floor' && !this.isZenMode) {
      this.consciousness.updateLocation({
        x: this.x,
        y: this.y,
        vx: this.vx,
        vy: this.vy,
        borderCondition: 'floor',
        state: this.state,
        isFacingRight: this.isFacingRight,
        isPinned: this.isPinned,
        isSnoozed: this.isSnoozed
      });
      const basePool = [
        { action: 'walk', weight: 0.34 },
        { action: 'sit', weight: 0.24 },
        { action: 'idle', weight: 0.18 },
        { action: 'jump', weight: 0.10 },
        { action: 'cheer', weight: 0.08 }
      ];
      if (this.wallClimbEnabled) {
        basePool.push({ action: 'climb', weight: 0.06 });
      }
      const sampled = this.consciousness.sampleBehavior({
        borderCondition: 'floor',
        candidates: basePool
      });
      if (sampled && sampled.action) {
        if (sampled.action === 'walk') {
          const slotX = this.consciousness.swarmDirective && this.consciousness.swarmDirective.slotX;
          if (typeof slotX === 'number' && Math.abs(slotX - this.x) > 120) {
            this.isFacingRight = slotX > this.x;
          } else {
            this.isFacingRight = Math.random() > 0.5;
          }
          this.setState(ShimejiState.WALK);
          return;
        }
        if (sampled.action === 'sit') {
          this.setState(ShimejiState.SITTING);
          return;
        }
        if (sampled.action === 'idle') {
          this.setState(ShimejiState.IDLE);
          return;
        }
        if (sampled.action === 'jump') {
          this.triggerAction('jump');
          return;
        }
        if (sampled.action === 'cheer') {
          this.setState(ShimejiState.CHEER);
          return;
        }
        if (sampled.action === 'climb' && this.wallClimbEnabled) {
          this.triggerAction('climb');
          return;
        }
      }
    }

    // 1. Behavior Archetype decision if available
    if ((this.archetype || this.isZenMode) && BehaviorArchetypes && typeof BehaviorArchetypes.decideAutonomousAction === 'function') {
      const decision = BehaviorArchetypes.decideAutonomousAction(
        this.archetype,
        border,
        this.currentActionName,
        this.isZenMode,
        { wallClimbEnabled: this.wallClimbEnabled, ceilingWalkEnabled: this.ceilingWalkEnabled }
      );
      if (decision) {
        if (decision.isFacingRight !== undefined) {
          this.isFacingRight = decision.isFacingRight;
        }
        if (decision.type === 'climb') {
          if (this.wallClimbEnabled) {
            const onRight = (border === 'RightWall') || (
              border !== 'LeftWall' &&
              Math.abs(this.rightWallX - this.x) < Math.abs(this.x - this.leftWallX)
            );
            this._climbWallSide = onRight ? 'right' : 'left';
            if (!this.qaHoldMode && !this._activeClimbWindow) {
              this.x = onRight ? this.rightWallX : this.leftWallX;
            }
            this.isFacingRight = onRight;
            this.setState(ShimejiState.CLIMBING_WALL);
            this.currentFallbackGif = 'climb.gif';
            this.currentActionName = 'ClimbWall';
          } else {
            this.setState(ShimejiState.WALK);
          }
          return;
        } else if (decision.type === 'crawl') {
          if (this.ceilingWalkEnabled) {
            this.setState(ShimejiState.CEILING_CRAWL);
            this.currentFallbackGif = 'crawl.gif';
            this.currentActionName = 'ClimbCeiling';
          } else {
            this.wallJumpOff();
          }
          return;
        } else if (decision.type === 'wall_jump') {
          this.wallJumpOff();
          return;
        } else if (decision.type === 'ceiling_drop') {
          this.ceilingDrop();
          return;
        } else if (decision.type === 'jump') {
          this.triggerAction('jump');
          return;
        } else if (decision.type === 'dash') {
          this.triggerAction(decision.action || 'Dash');
          return;
        } else if (decision.type === 'cheer') {
          this.setState(ShimejiState.CHEER);
          return;
        } else if (decision.type === 'sleep') {
          this.triggerAction('sleep');
          return;
        } else if (decision.type === 'sit') {
          if (decision.action && decision.action !== 'Sit') {
            this.triggerAction(decision.action);
          } else {
            this.setState(ShimejiState.SITTING);
          }
          return;
        } else if (decision.type === 'walk') {
          this.setState(ShimejiState.WALK);
          return;
        } else if (decision.type === 'fall') {
          const hasBalloon = this.hasBalloonCapability();
          this.setState(hasBalloon ? ShimejiState.BALLOON : ShimejiState.FALL);
          this.currentFallbackGif = hasBalloon ? 'balloon.gif' : 'fall.gif';
          return;
        }
      }
    }

    if (ActionSchema && typeof ActionSchema.selectNextBehavior === 'function') {
      const schemaBorder = (border === 'LeftWall' || border === 'RightWall') ? 'Wall' : border;
      const selected = ActionSchema.selectNextBehavior(schemaBorder, this.currentBehaviorName);
      if (selected) {
        this.currentBehaviorName = selected.name;
        if (selected.name.includes('Left')) {
          this.isFacingRight = false;
        } else if (selected.name.includes('Right')) {
          this.isFacingRight = true;
        } else if (border === 'Floor' && Math.random() > 0.5) {
          this.isFacingRight = !this.isFacingRight;
        }
        this.triggerAction(selected.action || selected.name);
        return;
      }
    }

    const roll = Math.random();
    if (roll < 0.45) {
      this.isFacingRight = Math.random() > 0.5;
      this.setState(ShimejiState.WALK);
    } else if (roll < 0.70) {
      this.setState(ShimejiState.IDLE);
    } else if (roll < 0.85) {
      this.setState(ShimejiState.SITTING);
    } else if (roll < 0.95) {
      this.triggerAction('jump');
    } else {
      this.setState(ShimejiState.CHEER);
    }
  }

  _emitTick() {
    const data = {
      x: Math.round(this.x),
      y: Math.round(this.y),
      vx: this.vx,
      vy: this.vy,
      state: this.state,
      actionName: this.currentActionName,
      behaviorName: this.currentBehaviorName,
      poseFrame: this.currentPoseFrame,
      anchor: this.currentAnchor,
      fallbackGif: (this._usesBalloonDrop() && this.state === ShimejiState.BALLOON) ? 'balloon.gif' : this.currentFallbackGif,
      borderCondition: this.getBorderCondition(),
      isFacingRight: this.isFacingRight,
      isDragging: this.isDragging,
      isPinned: this.isPinned,
      isSnoozed: this.isSnoozed,
      cadenceMode: this.cadenceMode
    };
    this.listeners.tick.forEach(fn => fn(data));
  }

  startDrag(clientX, clientY) {
    Travel.release(this);
    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
      this._dragStartMonitorId = this.activeMonitorId;
    } else {
      this._dragStartMonitorId = null;
    }
    this.interruptPlan?.('drag');
    this.isDragging = true;
    this.detachFromStack(false);
    this._raceSpeedOverride = 0;
    this.customActionHoldRemainingMs = 0;
    if (this.airRide) {
      this.airRide.grab = [clientX - this.x, clientY - this.y];
      Rides.drag(this);
      this.dragHistory = [];
      this._emitTick();
      return;
    }
    this.triggerAction('Pinched');
    this.setState(ShimejiState.BALLOON);
    const held = this.shell?.capabilities?.clips?.dragged;
    if (held) {
      this.currentFallbackGif = held;
      this.currentActionName = 'dragged';
      this.customActionHoldRemainingMs = 0;
      this._emitTick();
    }
    this.dragHistory = [{ x: clientX, y: clientY, t: performance.now() }];
  }

  dragTo(clientX, clientY) {
    if (!this.isDragging) return;
    this.x = clientX - (this.airRide?.grab?.[0] ?? this.width / 2);
    this.y = clientY - (this.airRide?.grab?.[1] ?? this.height / 2);

    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
      const vb = this.displayTopology.virtualBounds;
      if (vb && vb.width > 0 && vb.height > 0) {
        this.x = Math.max(0, Math.min(vb.width - this.width, this.x));
        this.y = Math.max(-Math.round(this.height * 0.35), Math.min(vb.height - Math.round(this.height * 0.25), this.y));
      }
    }

    if (this.airRide) {
      Rides.drag(this);
      this._emitTick();
      return;
    }
    const now = performance.now();
    this.dragHistory.push({ x: clientX, y: clientY, t: now });
    if (this.dragHistory.length > 5) this.dragHistory.shift();

    this._emitTick();
  }

  dragLanding() {
    const first = this.dragHistory[0];
    const last = this.dragHistory.at(-1);
    if (!first) return { releaseVx: 0, releaseVy: 0, gentle: true, target: Travel.dropTarget(this) };
    const dx = last.x - first.x, dy = last.y - first.y, ms = last.t - first.t;
    Motion.toss(dx, dy, ms, performance.now() - last.t > 135);
    const releaseVx = Motion.frame[2], releaseVy = Motion.frame[3];
    const gentle = Boolean(Motion.frame[4]);
    // The toss impulse saturates even for an ordinary drag. Use pointer
    // speed for seated drops only, keeping flicks and overhead catches intact.
    const placing = Math.hypot(dx, dy) <= 0.65 * ms; // 650 desktop points/s
    const target = gentle || placing ? Travel.dropTarget(this) : null;
    return { releaseVx, releaseVy, gentle, target: gentle || target?.seatOnly ? target : null };
  }

  endDrag(clientX, clientY) {
    if (!this.isDragging) return;
    // Mouseup can arrive between move events. Do not add a duplicate
    // sample on a stationary release, which would discard throw history.
    const last = this.dragHistory.at(-1);
    if (Number.isFinite(clientX) && Number.isFinite(clientY) && (clientX !== last?.x || clientY !== last?.y)) {
      this.dragTo(clientX, clientY);
    }
    this.isDragging = false;

    if (this.displayTopology) {
      this._refreshMonitorSurfaceBounds();
      if (
        this.isPinned &&
        this._dragStartMonitorId !== null &&
        this.activeMonitorId !== null &&
        this._dragStartMonitorId !== this.activeMonitorId
      ) {
        this.isPinned = false;
        if (Array.isArray(this.listeners.unpinned)) {
          this.listeners.unpinned.forEach(fn => fn({ monitorId: this.activeMonitorId }));
        }
      }
      this.x = Math.max(this.leftWallX, Math.min(this.rightWallX, this.x));
      if (this.y > this.floorY) {
        this.y = this.floorY;
      }
    }
    this._dragStartMonitorId = null;

    if (this.airRide) {
      Rides.drag(this);
      this._emitTick();
      return;
    }
    const { releaseVx, releaseVy, gentle, target } = this.dragLanding();
    if (target && Travel.begin(this, target, false, true)) {
      this.isDeploymentDrop = false;
      this._emitTick();
      return;
    }
    // A gentle release at the work-area rim catches even with no window
    // underneath. Preserve throws, pinning, and explicit movement settings.
    if (gentle && this.shell?.capabilities?.motion?.overheadGrip && this.ceilingWalkEnabled &&
        !this.isPinned && !this.isSnoozed && this.y <= this._overheadY() + this.height * 0.22) {
      this.vx = this.vy = 0;
      this.actionQueue = [];
      this._gripCommand = null;
      this.isFacingRight = this.x < (this.leftWallX + this.rightWallX) / 2;
      this.setState(ShimejiState.CEILING_CRAWL);
      this._emitTick();
      return;
    }
    const clips = this.shell?.capabilities?.clips;
    // A held release on a buoyant HD shell should fall straight away, without
    // replaying the upward pickup velocity or entering the long glide action.
    const drop = gentle && this.floatOnFall && Boolean(clips?.thrown);
    if (!drop && gentle && clips?.descend && this.floorY - this.y > this.height) {
      return this.beginDescent();
    }
    this.vx = drop ? 0 : releaseVx;
    this.vy = drop ? 2.5 : releaseVy;
    if (this.floatOnFall && Math.abs(this.vx) >= 0.45) this.isFacingRight = this.vx > 0;
    this.triggerAction('Thrown');
    if (this._usesBalloonDrop()) {
      this.currentFallbackGif = 'balloon.gif';
    } else {
      this.currentFallbackGif = 'fall.gif';
    }
    this._emitTick();
  }

  resumeAfterUnpin() {
    if (this.isPinned || this.isDragging || this.isSnoozed || this.surfaceRoute ||
        this.stackCarrier || this.y >= this.floorY - 1) return;
    this.vx = 0;
    this.vy = 2.5;
    this.customActionHoldRemainingMs = 0;
    this.actionQueue = [];
    this._floatToFloorMode = false;
    this.setState(ShimejiState.FALL);
    this._emitTick();
  }

  _playPackPose(action, gif, options) {
    this.vx = 0;
    this.vy = 0;
    this.actionQueue = [];
    this.currentActionDef = null;
    this.currentPoseFrame = null;
    this.currentActionName = action;
    this.currentFallbackGif = gif;
    this.customActionHoldRemainingMs = this.getActionHoldDurationMs(action);
    this.behaviorCountdown = this.customActionHoldRemainingMs;
    const previous = this.state;
    this._inStartActionDef = true;
    try {
      this.setState(ShimejiState.CHEER);
      if (previous === this.state) {
        this.listeners.stateChange.forEach(fn => fn(this.state, previous));
      }
    } finally {
      this._inStartActionDef = false;
    }
    this.listeners.action?.forEach(fn => fn(action, options));
  }

  triggerAction(action, options = {}) {
    // Existing directional controls should follow a held window instead
    // of dropping the route and teleporting to the monitor ceiling.
    if (this.surfaceRoute?.goal.hang) {
      if (action === 'ceiling_crawl_left' || action === 'ledge_left') return this.moveAlongEdge(-1);
      if (action === 'ceiling_crawl_right' || action === 'ledge_right') return this.moveAlongEdge(1);
      if (action === 'hang_ceiling' || action === 'ledge_hold') return this.moveAlongEdge(0);
      if (action === 'ceiling_drop' || action === 'drop_from_ceiling') return this.stopSurfaceVisit();
    }
    if (this.airRide) {
      if (options?.autonomous || this._choosingBehavior) return false;
      this.cancelRide();
    }
    // A manual action (including a brief grab between beats) ends this participant's turn.
    this.actionGeneration = (this.actionGeneration || 0) + 1;
    if (this.groupPlay && this.groupPlay !== options?.groupPlay) this.groupPlay.cancel?.('new action');
    this.groupPlay = options?.groupPlay ?? null;
    if (!options?.groupPlay && !options?.autonomous && !this._choosingBehavior) this.interruptPlan?.('manual action');
    this.currentActionAutonomous = options?.autonomous === true || this._choosingBehavior === true;
    this.neighborArc = null;
    Travel.release(this);
    this.frontFlight = null;
    this._stride = null;
    if (!(options && options.preserveStack)) {
      this.detachFromStack(false);
    }
    if (!(options && options.preserveRaceSpeed)) {
      this._raceSpeedOverride = 0;
    }
    if (options && typeof options.qaHold === 'boolean') {
      this.qaHoldMode = options.qaHold;
    }
    this._qaRepeatAction = this.qaHoldMode ? action : null;
    const grip = this.shell?.capabilities?.motion?.overheadGrip;
    if (grip) {
      this._pendingLedgeTarget = null;
      if (action === 'ceiling' || action === 'HoldOntoCeiling' || action === 'GrabCeiling') action = 'hang_ceiling';
      if (['climb_ceiling', 'ceiling_crawl', 'ClimbCeiling', 'ClimbAlongCeiling'].includes(action))
        action = this.isFacingRight ? 'ceiling_crawl_right' : 'ceiling_crawl_left';
      if (action === 'ledge_sit' || action === 'SitDangleLegs')
        action = this._pickTargetWindow(options.targetWindow || options.windowTitle || null) ? 'jump_to_window_ledge' : 'dangle_legs';
      if (action === 'ceiling_drop') action = 'drop_from_ceiling';
    }
    if (this.wardrobe) action = this.wardrobe.request(action, options);
    if (MotionLibrary?.record(this.shell)) {
      this._rigRequest = MotionLibrary.record(this.shell).rig ? String(action).replace(/^clip_/, '').toLowerCase() : null;
      action = MotionLibrary.command(this.shell, action, this.isFacingRight);
    }
    if (options && options.resetArena) {
      this.x = Math.round(this.leftWallX + Math.max(0, (this.rightWallX - this.leftWallX) * 0.5));
    }
    this._climbDirection = -1;
    this._ceilingHoldStill = false;
    this._floatToFloorMode = false;
    this._landHoldDurationMs = 350;
    this.customActionHoldRemainingMs = 0;
    if (this.isSnoozed && action !== 'sleep' && action !== 'snooze' && action !== 'pin') {
      this.isSnoozed = false;
    }
    const clips = this.shell?.capabilities?.clips;
    if (clips?.descend && ['descend', 'float_down', 'float_all_the_way_down', 'balloon', 'Balloon'].includes(action)) {
      if (this.floorY - this.y < this.height) this.y = Math.max(0, this.ceilingY + 4);
      return this.beginDescent();
    }
    if (typeof action === 'string' && MotionLibrary?.record(this.shell)) {
      const preview = action.startsWith('clip_');
      const requested = (preview ? action.slice(5) : action).toLowerCase();
      // An explicit pack clip wins over another drawing with the same
      // semantic role. A form may only have artwork for that exact key.
      if (clips && this.shell.capabilities.motion && Object.hasOwn(clips, requested) &&
          (preview || (this.shell.capabilities.motion?.transformations && requested.startsWith('theme_')))) {
        return this._playPackPose(requested, clips[requested], options);
      }
      const key = requested.startsWith('theme_')
        ? MotionLibrary.keys(this.shell).find(k => MotionLibrary.role(k) === requested)
        : requested;
      const file = MotionLibrary.file(this.shell, key);
      // In-place previews are explicit. Normal movement must still run the physics engine.
      if (file && (preview || (requested.startsWith('theme_') && key) ||
          (!clips && !PACK_MOVEMENT.has(key) && !MotionLibrary.social(key) &&
           ['auto', 'manual'].includes(MotionLibrary.describe(key).playback) && action === key))) {
        return this._playPackPose(key, file, options);
      }
    }
    if (clips && typeof action === 'string') {
      if (Travel.startFront(this, action)) return;
      const preview = action.startsWith('clip_');
      const key = (preview ? action.slice(5) : action).toLowerCase();
      const gif = Object.prototype.hasOwnProperty.call(clips, key) && clips[key];
      const timed = this.shell.capabilities.motion?.durations?.[gif];
      if (gif && (preview || key === 'fall_side' || (timed && (key === 'cheer' || !PACK_MOVEMENT.has(key))) ||
          (!PACK_MOVEMENT.has(key) && gif === key + '.gif'))) {
        return this._playPackPose(key, gif, options);
      }
      if (key === 'dash') action = this.isFacingRight ? 'dash_right' : 'dash_left';
      if (key === 'ceiling') action = this.isFacingRight ? 'ceiling_crawl_right' : 'ceiling_crawl_left';
      if (key === 'crawl') action = 'crawl_floor';
      if (key === 'resting') action = 'Stand';
    }
    if ((grip || Travel.isYor(this) || this.wardrobe || MotionLibrary?.record(this.shell)) && ['climb_window', 'climb_window_left', 'climb_window_right', 'jump_to_window_ledge'].includes(action)) {
      const win = this._pickTargetWindow(options.targetWindow || options.windowTitle || null);
      const side = action.endsWith('_right') ? 'right' : action.endsWith('_left') ? 'left' : null;
      const goal = win && Travel.target(this, win, null, side);
      if (goal) {
        Travel.begin(this, {win, goal, panel: null}, action !== 'jump_to_window_ledge');
        return;
      }
      if (win) return;
    }
    this.currentActionName = action;
    let startedFromSchema = false;
    // 1. If XML Action Definition is available in ActionSchema, start it
    if (ActionSchema) {
      const schemaDef = ActionSchema.getActionDefinition(action);
      if (schemaDef) {
        startedFromSchema = true;
        if (schemaDef.type === ActionSchema.ACTION_TYPES.SEQUENCE) {
          const chain = ActionSchema.resolveActionChain(action);
          if (chain.length > 0) {
            // A buoyant throw settles directly into the regular landing state.
            this.actionQueue = this.floatOnFall && action === 'Thrown' ? [] : chain.slice(1);
            this._startActionDef(chain[0], options);
          }
        } else {
          this.actionQueue = [];
          this._startActionDef(schemaDef, options);
        }
      }
    }

    // 2. Kinematic state routing
    this._inStartActionDef = startedFromSchema;
    try {
      switch (action) {
        case 'jump_left':
        case 'jump_right':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.isFacingRight = action === 'jump_right';
          this.vx = (this.isFacingRight ? 1 : -1) * Math.max(1, this.walkSpeed);
          this.vy = -11;
          this.setState(ShimejiState.JUMP);
          this.currentFallbackGif = 'jump.gif';
          break;

        case 'jump':
        case 'Jumping':
        case 'Bouncing':
          this.y = Math.min(this.floorY, this.y > this.ceilingY + 20 ? this.y : this.floorY);
          this.vy = (action === 'Bouncing') ? -8.5 : -11;
          this.vx = Travel.isYor(this) && ['run', 'walk'].includes(this.state)
            ? (this.isFacingRight ? 1 : -1) * Math.max(1, this.walkSpeed)
            : (Math.random() - 0.5) * 6;
          this.setState(ShimejiState.JUMP);
          if (!startedFromSchema) this.currentFallbackGif = 'jump.gif';
          break;

        case 'jump_very_high': {
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          const midX = Math.round((this.leftWallX + this.rightWallX) / 2);
          if (this.x < this.leftWallX + 12 || this.x > this.rightWallX - 12) {
            this.x = midX;
          }
          this.vy = Motion.high_jump(this.floorY, this.ceilingY, this.gravity || 0.85);
          this.vx = this.isFacingRight ? 1.4 : -1.4;
          this.setState(ShimejiState.JUMP);
          this.currentFallbackGif = 'jump.gif';
          break;
        }

        case 'float_down':
        case 'float_all_the_way_down': {
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          const spanW = Math.max(40, this.rightWallX - this.leftWallX);
          const margin = Math.min(28, Math.floor(spanW / 4));
          this.x = Math.max(this.leftWallX + margin, Math.min(this.rightWallX - margin, this.x));
          this.y = Math.max(0, this.ceilingY + 4);
          this.vy = 0.65;
          this.vx = 0.8;
          this._floatToFloorMode = true;
          this.setState(ShimejiState.BALLOON);
          this.currentFallbackGif = this.hasBalloonCapability() ? 'balloon.gif' : 'fall.gif';
          break;
        }

        case 'land':
        case 'Landing':
        case 'landing':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          if (options && options.immediateLand) {
            this.y = this.floorY;
            this.vy = 0;
            this.vx = 0;
            this._landHoldDurationMs = 700;
            this.setState(ShimejiState.LAND);
            this.currentFallbackGif = this.hasLandingGif() ? 'landing.gif' : 'idle.gif';
          } else {
            this.y = Math.max(this.ceilingY + 8, this.floorY - 72);
            this.vy = 5.2;
            this.vx = 0;
            this._landHoldDurationMs = 700;
            this.setState(ShimejiState.FALL);
            this.currentFallbackGif = 'fall.gif';
          }
          break;

        case 'climb_left_wall':
          this.x = this.leftWallX;
          this.isFacingRight = false;
          this._climbDirection = -1;
          if (this.y <= this.ceilingY + 16 || this.y > this.floorY) {
            this.y = this.floorY;
          }
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.CLIMBING_WALL);
          this.currentFallbackGif = 'climb.gif';
          break;

        case 'climb_right_wall':
          this.x = this.rightWallX;
          this.isFacingRight = true;
          this._climbDirection = -1;
          if (this.y <= this.ceilingY + 16 || this.y > this.floorY) {
            this.y = this.floorY;
          }
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.CLIMBING_WALL);
          this.currentFallbackGif = 'climb.gif';
          break;

        case 'climb_down_left_wall':
          this.x = this.leftWallX;
          this.isFacingRight = false;
          this._climbDirection = 1;
          if (this.y >= this.floorY - 16) {
            this.y = Math.max(0, this.ceilingY + 8);
          }
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.CLIMBING_WALL);
          this.currentFallbackGif = 'climb.gif';
          break;

        case 'climb_down_right_wall':
          this.x = this.rightWallX;
          this.isFacingRight = true;
          this._climbDirection = 1;
          if (this.y >= this.floorY - 16) {
            this.y = Math.max(0, this.ceilingY + 8);
          }
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.CLIMBING_WALL);
          this.currentFallbackGif = 'climb.gif';
          break;

        case 'grab_left_wall':
          this.x = this.leftWallX;
          this.isFacingRight = false;
          this._climbDirection = 0;
          this.y = Math.round(this.ceilingY + (this.floorY - this.ceilingY) * 0.45);
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.CLIMBING_WALL);
          this.currentFallbackGif = 'climb.gif';
          break;

        case 'grab_right_wall':
          this.x = this.rightWallX;
          this.isFacingRight = true;
          this._climbDirection = 0;
          this.y = Math.round(this.ceilingY + (this.floorY - this.ceilingY) * 0.45);
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.CLIMBING_WALL);
          this.currentFallbackGif = 'climb.gif';
          break;

        case 'climb':
        case 'ClimbWall':
        case 'ClimbWallFast':
        case 'ClimbHalfwayAlongWall':
        case 'ClimbAlongWall':
        case 'GrabWall':
        case 'HoldOntoWall':
        case 'GrabWorkAreaBottomLeftWall':
        case 'GrabWorkAreaBottomRightWall':
        case 'WalkAndGrabBottomLeftWall':
        case 'WalkAndGrabBottomRightWall':
          // Snap to nearest wall
          const distLeft = Math.abs(this.x - this.leftWallX);
          const distRight = Math.abs(this.rightWallX - this.x);
          if (distLeft < distRight) {
            this.x = this.leftWallX;
            this.isFacingRight = false;
          } else {
            this.x = this.rightWallX;
            this.isFacingRight = true;
          }
          this.setState(ShimejiState.CLIMBING_WALL);
          if (!startedFromSchema) this.currentFallbackGif = 'climb.gif';
          break;

        case 'ceiling_crawl_left':
          if (grip) { this._gripCommand = 'move'; this.stateTimer = 0; }
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = Math.max(0, this.ceilingY);
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = false;
          this._ceilingHoldStill = false;
          this.setState(ShimejiState.CEILING_CRAWL);
          this.currentFallbackGif = 'ceiling.gif';
          break;

        case 'ceiling_crawl_right':
          if (grip) { this._gripCommand = 'move'; this.stateTimer = 0; }
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = Math.max(0, this.ceilingY);
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = true;
          this._ceilingHoldStill = false;
          this.setState(ShimejiState.CEILING_CRAWL);
          this.currentFallbackGif = 'ceiling.gif';
          break;

        case 'hang_ceiling':
          if (grip) { this._gripCommand = 'hold'; this.stateTimer = 0; }
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = Math.max(0, this.ceilingY);
          this.vy = 0;
          this.vx = 0;
          this._ceilingHoldStill = true;
          this.setState(ShimejiState.CEILING_CRAWL);
          this.currentFallbackGif = 'ceiling.gif';
          break;

        case 'crawl':
        case 'GrabCeiling':
        case 'ClimbCeiling':
        case 'HoldOntoCeiling':
        case 'ClimbAlongCeiling':
        case 'JumpFromBottomOfIE':
          this.y = this.ceilingY;
          this.isFacingRight = (this.x < (this.rightWallX - this.leftWallX) / 2);
          this.setState(ShimejiState.CEILING_CRAWL);
          if (!startedFromSchema) this.currentFallbackGif = 'ceiling.gif';
          break;

        case 'sleep':
        case 'snooze':
          this.isSnoozed = !this.isSnoozed;
          this.setState(this.isSnoozed ? ShimejiState.SLEEPING : ShimejiState.IDLE);
          if (!startedFromSchema) this.currentFallbackGif = this.isSnoozed ? 'sleep.gif' : 'idle.gif';
          break;

        case 'sit':
        case 'resting':
        case 'Sit':
        case 'SitDown':
        case 'SitAndLookUp':
        case 'SitAndLookAtMouse':
        case 'SitAndFaceMouse':
        case 'SitAndSpinHead':
        case 'SitAndSpinHeadAction':
        case 'SitWithLegsUp':
        case 'SitWithLegsDown':
        case 'SitWhileDanglingLegs':
        case 'SitAndDangleLegs':
        case 'Sprawl':
        case 'LieDown':
          this.setState(ShimejiState.SITTING);
          if (!startedFromSchema) this.currentFallbackGif = 'sit.gif';
          break;

        case 'meat_feast':
        case 'meat':
        case 'special': {
          const shellRef = this.shell || this.shellId || this.assetDir;
          const isRei = ShimejiPhysicsEngine.isReiShell(shellRef);
          const isWitch = ShimejiPhysicsEngine.isAntigravityWitchShell(shellRef);
          const isYor = ShimejiPhysicsEngine.isYorForgerShell(shellRef);
          const isRaven = ShimejiPhysicsEngine.isRavenShell(shellRef);
          const isLucy = typeof ShimejiPhysicsEngine.isLucyShell === 'function' && ShimejiPhysicsEngine.isLucyShell(shellRef);
          const isKallen = ShimejiPhysicsEngine.isKallenShell(shellRef);
          const isCc = ShimejiPhysicsEngine.isCcShell(shellRef);
          const isZero = ShimejiPhysicsEngine.isZeroLelouchShell(shellRef);
          if (isRei || isWitch || isYor || isRaven || isLucy || isKallen || isCc || isZero) {
            this.vx = 0;
            this.actionQueue = [];
            this.currentActionDef = null;
            this.currentPoseFrame = null;
            this.currentFallbackGif = (action === 'special')
              ? (isZero
                  ? 'geass_absolute_command.gif'
                  : (isCc
                      ? 'cheese_kun_cuddle.gif'
                      : (isKallen
                          ? 'guren_cockpit_boarding.gif'
                          : (isLucy
                              ? 'lunar_moon_gaze.gif'
                              : (isRaven
                                  ? 'azarath_soul_levitate.gif'
                                  : (isYor
                                      ? 'thorn_princess_stiletto_dance.gif'
                                      : (isWitch ? 'zero_g_hover_wand.gif' : 'eva_entry_plug_boarding.gif')))))))
              : `${action}.gif`;
            this.currentActionName = action;
            const holdMs = this.getActionHoldDurationMs(action);
            this.customActionHoldRemainingMs = holdMs;
            this.behaviorCountdown = holdMs;
            const prevMeatState = this.state;
            this._inStartActionDef = true;
            this.setState(ShimejiState.MEAT_FEAST);
            if (prevMeatState === ShimejiState.MEAT_FEAST) {
              this.listeners.stateChange.forEach(fn => fn(ShimejiState.MEAT_FEAST, prevMeatState));
            }
          } else {
            this.setState(ShimejiState.MEAT_FEAST);
          }
          break;
        }

        case 'Pinched':
        case 'Resisting':
        case 'Dragged':
        case 'FallWithIe':
          this.setState(ShimejiState.MEAT_FEAST);
          break;

        case 'expelliarmus':
        case 'serpensortia':
        case 'pout_sneer':
        case 'potions_brew':
        case 'broom_flight':
        case 'origami_crane':
        case 'green_apple':
        case 'malfoy_badge':
        case 'golden_snitch':
        case 'expecto_patronum':
        case 'firebolt_flight':
        case 'hedwig_post':
        case 'marauders_map':
        case 'treacle_tart':
        case 'koi_spirit_summon':
        case 'paper_lantern':
        case 'kitsune_mask':
        case 'taiyaki_treat':
        case 'sensu_fan_dance':
        case 'koi_cloud_ride':
        case 'shamisen_riff':
        case 'ramen_slurp':
        case 'omikuji_fortune':
        case 'twin_koi_vortex':
        case 'hanabi_sparkler':
        case 'origami_koi_flock':
        case 'kitsune_fire_tails':
        case 'torii_ripple_leap':
        case 'four_elements':
        case 'water_vortex':
        case 'fire_daggers':
        case 'earth_boulder_toss':
        case 'air_scooter':
        case 'sea_prune_noodles':
        case 'spirit_portal':
        case 'raava_avatar_spiral':
        case 'protego_shield':
        case 'lumos_maxima':
        case 'wingardium_leviosa':
        case 'rictusempra_charm':
        case 'glacius_freeze':
        case 'incendio_dragonfire':
        case 'slytherin_tea_sip':
        case 'spellbook_study':
        case 'white_ferret_bounce':
        case 'silver_mirror_primp':
        case 'shield_guard':
        case 'halberd_thrust':
        case 'royal_salute':
        case 'campfire_rest':
        case 'zero_g_singularity':
        case 'overall_strap_tease':
        case 'blown_kiss_heart':
        case 'tsundere_hmph_pout':
        case 'chalkboard_pointer_tease':
        case 'desk_lean_beckon':
        case 'ponytail_tie_charm':
        case 'antigravity_leg_cross':
        case 'espresso_boba_sip':
        case 'secret_love_note':
        case 'halo_spin_overload':
        case 'cyber_collar_whisper':
        case 'a_plus_star_stamp':
        case 'gear_5_transform':
        case 'gomu_gomu_pistol':
        case 'gomu_gomu_gatling':
        case 'conquerors_haki':
        case 'straw_hat_tip':
        case 'drums_of_liberation':
        case 'bajrang_dawn_punch':
        case 'pirate_banquet_toast':
        case 'eva_entry_plug_boarding':
        case 'eva_unit00_launch':
        case 'at_field_barrier':
        case 'lance_of_longinus_throw':
        case 'lcl_synchro_calibration':
        case 'gendos_glasses_memory':
        case 'rei_warm_smile':
        case 'moonlight_zero_g_float':
        case 'blow_hex_kiss':
        case 'teasing_beckon_sway':
        case 'hex_sigil_cast':
        case 'zero_g_hover_wand':
        case 'holo_cauldron_brew':
        case 'cyber_cat_familiar':
        case 'antigravity_snap_float':
        case 'flirty_hair_flip':
        case 'android_overheat_blush':
        case 'grand_arcana_ritual':
        case 'velvet_blown_kiss':
        case 'come_hither_beckon':
        case 'crimson_skirt_tease':
        case 'golden_stiletto_twirl':
        case 'tipsy_wine_swirl':
        case 'halter_strap_tease':
        case 'sidelock_hair_twirl':
        case 'thigh_garter_adjust':
        case 'flustered_shy_blush':
        case 'thorn_princess_stiletto_dance':
        case 'shadow_blown_kiss':
        case 'seductive_cape_tease':
        case 'come_hither_finger_curl':
        case 'over_shoulder_arch_wink':
        case 'floating_leg_cross_lounge':
        case 'azarath_soul_levitate':
        case 'dark_raven_familiar':
        case 'grimoire_tease_read':
        case 'shadow_ribbon_beckon':
        case 'trigon_empathetic_blush':
        case 'seductive_beckon_wink':
        case 'blown_thunder_kiss':
        case 'cat_stretch_arch':
        case 'ponytail_swish_charm':
        case 'black_cat_morph_tease':
        case 'shunko_raijin_aura':
        case 'raiju_senkei_thunder_cat':
        case 'shunpo_afterimage_tease':
        case 'sakura_sake_cup_tease':
        case 'shihoin_crest_ritual':
        case 'darling_beckon_wink':
        case 'honey_lollipop_kiss':
        case 'pistil_cockpit_arch':
        case 'horn_tap_hair_sway':
        case 'jian_wings_embrace':
        case 'strelizia_stampede_awakening':
        case 'klaxosaur_horn_overdrive':
        case 'strelizia_thruster_glide':
        case 'honey_jar_drizzle_tease':
        case 'xx_storybook_oath':
        case 'monowire_whip_slash':
        case 'quickhack_breach_protocol':
        case 'lunar_moon_gaze':
        case 'ice_bath_netrun':
        case 'arasaka_ice_shatter':
        case 'holo_smoke_exhale':
        case 'flirty_visor_wink':
        case 'sandevistan_ghost_blur':
        case 'moon_rover_holo':
        case 'edgerunner_lunar_finale':
        case 'guren_cockpit_boarding':
        case 'radiant_wave_surger':
        case 'guren_seiten_wings':
        case 'slash_harken_anchor':
        case 'black_knights_salute':
        case 'ashford_tsundere_blush':
        case 'knife_cqc_stance':
        case 'victory_peace_wink':
        case 'pizza_hut_feast_box':
        case 'cheese_kun_cuddle':
        case 'geass_contract_sigil':
        case 'zero_disguise_cape':
        case 'thought_elevator_float':
        case 'immortal_witch_tease':
        case 'akasha_sword_prayer':
        case 'empress_hair_sway':
        case 'geass_absolute_command':
        case 'zero_mask_reveal':
        case 'shinkiro_cockpit_command':
        case 'black_knights_miracle_cape':
        case 'checkmate_king_piece':
        case 'absolute_defense_shield':
        case 'theatrical_zero_laugh':
        case 'ashford_strategist_tea':
        case 'duo_kallen_zero_knight_oath':
        case 'duo_kallen_zero_tactical_sortie':
        case 'duo_cc_zero_geass_contract':
        case 'duo_cc_zero_pizza_banter':
        case 'duo_kallen_cc_pizza_tussle':
        case 'duo_kallen_cc_crimson_witch_sortie':
        case 'trio_black_knights_command':
        case 'trio_ashford_pizza_party':
        case 'trio_geass_miracle_finale':
        case 'orbi_snow_day_play':
        case 'orbi_confetti_cheer':
        case 'orbi_raincloud_comfort':
        case 'snow_day_custom':
        case 'hello':
        case 'cry':
        case 'couple_bump':
        case 'couple_flirt':
        case 'couple_scarf':
        case 'couple_ask_ball':
        case 'couple_dance':
        case 'couple_sit_together':
        case 'couple_cuddle':
        case 'couple_kiss': {
          this.vx = 0;
          this.actionQueue = [];
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          let gifFile = `${action}.gif`;
          if (action === 'orbi_snow_day_play') gifFile = 'snow_day_custom.gif';
          else if (action === 'orbi_confetti_cheer') gifFile = 'cheer.gif';
          else if (action === 'orbi_raincloud_comfort') gifFile = (options && options.orbiGif) ? options.orbiGif : 'hello.gif';
          this.currentFallbackGif = gifFile;
          this.currentActionName = action;
          const holdMs = this.getActionHoldDurationMs(action);
          this.customActionHoldRemainingMs = holdMs;
          this.behaviorCountdown = holdMs;
          const prevState = this.state;
          this._inStartActionDef = true;
          this.setState(ShimejiState.CHEER);
          if (prevState === ShimejiState.CHEER) {
            this.listeners.stateChange.forEach(fn => fn(ShimejiState.CHEER, prevState));
          }
          break;
        }

        case 'orbi_binary_orbit': {
          this.actionQueue = [];
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.currentFallbackGif = 'balloon.gif';
          this.currentActionName = 'orbi_binary_orbit';
          const holdMs = this.getActionHoldDurationMs('orbi_binary_orbit');
          this.customActionHoldRemainingMs = holdMs;
          this.behaviorCountdown = holdMs;
          this.vy = (options && options.vy !== undefined) ? options.vy : -9;
          this.vx = (options && options.vx !== undefined) ? options.vx : (this.isFacingRight ? 3.2 : -3.2);
          this._inStartActionDef = true;
          this.setState(ShimejiState.BALLOON);
          break;
        }

        case 'orbi_sync_dash': {
          this.actionQueue = [];
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.currentFallbackGif = 'dash.gif';
          this.currentActionName = 'orbi_sync_dash';
          const holdMs = this.getActionHoldDurationMs('orbi_sync_dash');
          this.customActionHoldRemainingMs = holdMs;
          this.behaviorCountdown = holdMs;
          if (this.floorY !== undefined) {
            this.y = this.floorY;
            this.vy = 0;
          }
          this.vx = (options && options.vx !== undefined) ? options.vx : (this.isFacingRight ? 7.4 : -7.4);
          this._inStartActionDef = true;
          this.setState(ShimejiState.RUN);
          break;
        }

        case 'orbi_cozy_nap': {
          this.vx = 0;
          this.vy = 0;
          this.actionQueue = [];
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.currentFallbackGif = 'sleep.gif';
          this.currentActionName = 'orbi_cozy_nap';
          const holdMs = this.getActionHoldDurationMs('orbi_cozy_nap');
          this.customActionHoldRemainingMs = holdMs;
          this.behaviorCountdown = holdMs;
          if (this.floorY !== undefined) this.y = this.floorY;
          this._inStartActionDef = true;
          this.setState(ShimejiState.SLEEPING);
          break;
        }

        case 'cheer':
        case 'ThrowIe':
        case 'RunWithIe':
        case 'PullUpShimeji':
        case 'PullUpShimeji1':
        case 'PullUpShimeji2':
        case 'PullUp':
        case 'Divide1':
        case 'SplitIntoTwo':
        case 'Divided':
          this.setState(ShimejiState.CHEER);
          if (!startedFromSchema) this.currentFallbackGif = 'cheer.gif';
          break;

        case 'walk':
        case 'Walk':
        case 'WalkWithIe':
        case 'WalkLeftAlongFloorAndSit':
        case 'WalkRightAlongFloorAndSit':
          this.setState(ShimejiState.WALK);
          if (!startedFromSchema) this.currentFallbackGif = 'walk.gif';
          break;

        case 'Creep':
        case 'CrawlAlongWorkAreaFloor':
        case 'crawl_floor':
        case 'crawl_on_floor':
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.setState(ShimejiState.FLOOR_CRAWL);
          if (!startedFromSchema) this.currentFallbackGif = 'crawl.gif';
          break;

        case 'crawl_floor_left':
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = false;
          this.setState(ShimejiState.FLOOR_CRAWL);
          this.currentFallbackGif = 'crawl.gif';
          break;

        case 'crawl_floor_right':
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = true;
          this.setState(ShimejiState.FLOOR_CRAWL);
          this.currentFallbackGif = 'crawl.gif';
          break;

        case 'run':
        case 'Run':
        case 'Dash':
        case 'RunAlongWorkAreaFloor':
        case 'WalkLeftAndSit':
        case 'WalkRightAndSit':
        case 'ChaseMouse':
          this.setState(ShimejiState.RUN);
          if (!startedFromSchema) this.currentFallbackGif = 'run.gif';
          break;

        case 'move_left':
        case 'run_left':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = false;
          this.setState(ShimejiState.RUN);
          this.currentFallbackGif = 'run.gif';
          break;

        case 'move_right':
        case 'run_right':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = true;
          this.setState(ShimejiState.RUN);
          this.currentFallbackGif = 'run.gif';
          break;

        case 'dash_left':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          this.vy = 0;
          this.isFacingRight = false;
          this.vx = -(this.walkSpeed * 2.2);
          this.setState(ShimejiState.RUN);
          this.currentFallbackGif = 'dash.gif';
          break;

        case 'dash_right':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          this.vy = 0;
          this.isFacingRight = true;
          this.vx = (this.walkSpeed * 2.2);
          this.setState(ShimejiState.RUN);
          this.currentFallbackGif = 'dash.gif';
          break;

        case 'walk_left':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = false;
          this.setState(ShimejiState.WALK);
          this.currentFallbackGif = 'walk.gif';
          break;

        case 'walk_right':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.y = this.floorY;
          this.vy = 0;
          this.vx = 0;
          this.isFacingRight = true;
          this.setState(ShimejiState.WALK);
          this.currentFallbackGif = 'walk.gif';
          break;

        case 'wall_jump_left':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.x = this.leftWallX;
          this.y = Math.round(this.ceilingY + (this.floorY - this.ceilingY) * 0.42);
          this.wallJumpOff({ ...options, vx: 6.2, jumpForce: 8.5, useBalloon: false });
          break;

        case 'wall_jump_right':
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this.x = this.rightWallX;
          this.y = Math.round(this.ceilingY + (this.floorY - this.ceilingY) * 0.42);
          this.wallJumpOff({ ...options, vx: -6.2, jumpForce: 8.5, useBalloon: false });
          break;

        case 'jump_to_top_ledge':
        case 'dangle_legs': {
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this._activeClimbWindow = null;
          this.activeWindowLedge = null;
          const tx = options.targetX !== undefined
            ? options.targetX
            : Math.max(this.leftWallX + 40, Math.min(this.rightWallX - 40, this.x));
          if (Math.abs(this.y - this.ceilingY) <= 18) {
            this.x = Math.round(tx);
            this.y = this.ceilingY;
            this.vx = 0;
            this.vy = 0;
            this.currentActionName = 'TopLedgeDangle';
            this.currentFallbackGif = 'sit.gif';
            this.setState(ShimejiState.LEDGE_DANGLE);
          } else {
            this._launchToLedgeTarget(tx, this.ceilingY, 'top_ledge', null);
          }
          break;
        }

        case 'jump_to_window_ledge': {
          const targetWin = this._pickTargetWindow(options.targetWindow || options.windowTitle || null);
          if (!targetWin) {
            this.triggerAction('jump_to_top_ledge', options);
            break;
          }
          const ledgeY = this._computeWindowLedgeY(targetWin);
          const ledgeX = options.targetX !== undefined
            ? options.targetX
            : (targetWin.x + Math.round(targetWin.width * 0.38));
          this._launchToLedgeTarget(ledgeX, ledgeY, 'window', targetWin);
          break;
        }

        case 'climb_window':
        case 'climb_window_left':
        case 'climb_window_right': {
          const targetWin = this._pickTargetWindow(options.targetWindow || options.windowTitle || null);
          if (!targetWin) {
            this.triggerAction(action === 'climb_window_right' ? 'climb_right_wall' : 'climb_left_wall', options);
            break;
          }
          this.currentActionDef = null;
          this.currentPoseFrame = null;
          this.actionQueue = [];
          this._pendingLedgeTarget = null;
          this.activeWindowLedge = null;
          const chooseRightEdge = action === 'climb_window_right' || (
            action === 'climb_window' &&
            Math.abs(this.x - (targetWin.x + targetWin.width)) < Math.abs(this.x - (targetWin.x - this.width))
          );
          const edgeX = chooseRightEdge
            ? Math.min(this.rightWallX, targetWin.x + targetWin.width - 6)
            : Math.max(this.leftWallX, targetWin.x - this.width + 6);
          const topLedgeY = this._computeWindowLedgeY(targetWin);
          const startY = Math.min(this.floorY - 12, Math.max(topLedgeY + 32, targetWin.y + Math.round(targetWin.height * 0.65)));
          this.x = Math.round(edgeX);
          this.y = Math.round(startY);
          this.vx = 0;
          this.vy = 0;
          // Climbing the left edge of a window puts the window surface to our right -> face right; right edge -> face left
          this._climbWallSide = chooseRightEdge ? 'left' : 'right';
          this.isFacingRight = !chooseRightEdge;
          this._climbDirection = -1;
          this._activeClimbWindow = {
            side: chooseRightEdge ? 'right' : 'left',
            topLedgeY,
            window: targetWin
          };
          this.currentActionName = 'ClimbWindow';
          this.currentFallbackGif = 'climb.gif';
          this.setState(ShimejiState.CLIMBING_WALL);
          break;
        }

        case 'wall_jump_off':
        case 'wall_jump':
        case 'jump_off_wall':
        case 'JumpFromWall':
          this.wallJumpOff(options);
          break;

        case 'ceiling_drop':
        case 'drop_from_ceiling':
          if (this.y >= this.floorY - 24) {
            this.y = Math.max(0, this.ceilingY + 4);
          }
          this.ceilingDrop({ ...options, useBalloon: false });
          break;

        case 'fall':
        case 'Falling':
        case 'Fall':
        case 'FallFromWall':
        case 'FallFromCeiling':
        case 'Tripping':
        case 'Thrown':
          this.setState(ShimejiState.FALL);
          if (this._usesBalloonDrop()) {
            this.currentFallbackGif = 'balloon.gif';
          } else {
            this.currentFallbackGif = 'fall.gif';
          }
          break;

        case 'balloon':
          this.setState(ShimejiState.BALLOON);
          this.currentFallbackGif = this._usesBalloonDrop() ? 'balloon.gif' : 'fall.gif';
          break;

        case 'center':
          if (this.displayTopology && DisplayTopology && typeof DisplayTopology.resolveMonitorForCompanion === 'function') {
            this._refreshMonitorSurfaceBounds();
            const mon = DisplayTopology.resolveMonitorForCompanion(this.displayTopology, this.x, this.y, this.width, this.height);
            const wa = (mon && (mon.localWorkArea || mon.localBounds)) || null;
            if (wa) {
              this.x = Math.round(wa.x + (wa.width - this.width) / 2);
              this._refreshMonitorSurfaceBounds();
            } else {
              this.x = Math.round((this.leftWallX + this.rightWallX) / 2);
            }
          } else {
            this.x = Math.round((this.rightWallX - this.leftWallX) / 2);
          }
          this.y = this.floorY;
          this.vx = 0;
          this.vy = 0;
          this.setState(ShimejiState.IDLE);
          this.currentFallbackGif = 'idle.gif';
          break;

        case 'pin':
          this.isPinned = !this.isPinned;
          this.vx = 0;
          this.vy = 0;
          if (this.isPinned) {
            this.setState(ShimejiState.IDLE);
            this.currentFallbackGif = 'idle.gif';
          } else {
            this.resumeAfterUnpin();
          }
          break;

        case 'idle':
        case 'stand':
        case 'Stand':
        case 'StandUp':
        default:
          this.vx = 0;
          if (!startedFromSchema) {
            this.setState(ShimejiState.IDLE);
            this.currentFallbackGif = 'idle.gif';
          }
          break;
      }
    } finally {
      if (!startedFromSchema) {
        this.currentActionName = action;
      }
      this._inStartActionDef = false;
      if (this.listeners && this.listeners.action) {
        this.listeners.action.forEach(fn => fn(action, options));
      }
    }
  }

  setPace(factor) {
    this.paceFactor = Math.max(0, Math.min(5.0, Number(factor) !== undefined ? Number(factor) : 0));
    this.walkSpeed = this.baseWalkSpeed * this.paceFactor;
    this.climbSpeed = this.baseClimbSpeed * this.paceFactor;
  }

  setZenMode(enabled) {
    this.isZenMode = Boolean(enabled);
    if (this.isZenMode) {
      this.setPace(0.20);
      this.triggerAction('SitAndDangleLegs');
    } else {
      this.setPace(1.0);
    }
  }

  getCharacterSoloActions() {
    const clips = this.shell?.capabilities?.clips;
    if (clips) {
      // Only floor-safe gestures should be selected autonomously.
      return ['wave', 'think', 'hair_tuck', 'salute', 'read', 'yawn', 'giggle', 'special']
        .filter(key => clips[key] === key + '.gif');
    }
    const id = String(this.shellId || '').toLowerCase();
    const dir = String(this.assetDir || '').toLowerCase();
    if (
      dir === 'rei_ayanami_24fps' ||
      id === 'rei_ayanami_24fps' ||
      id === 'rei_ayanami_24fps_shimeji' ||
      id === 'rei_ayanami' ||
      id === 'rei'
    ) {
      return [
        'eva_entry_plug_boarding',
        'eva_unit00_launch',
        'at_field_barrier',
        'lance_of_longinus_throw',
        'lcl_synchro_calibration',
        'gendos_glasses_memory',
        'rei_warm_smile',
        'moonlight_zero_g_float'
      ];
    }
    if (
      dir === 'antigravity_witch_24fps' ||
      id === 'antigravity_witch_24fps' ||
      id === 'antigravity_witch_24fps_shimeji' ||
      id === 'antigravity_witch' ||
      id === 'android_witch' ||
      id === 'ag_witch'
    ) {
      return [
        'blow_hex_kiss',
        'teasing_beckon_sway',
        'hex_sigil_cast',
        'zero_g_hover_wand',
        'holo_cauldron_brew',
        'cyber_cat_familiar',
        'antigravity_snap_float',
        'flirty_hair_flip',
        'android_overheat_blush',
        'grand_arcana_ritual'
      ];
    }
    if (
      dir === 'lucy_24fps' ||
      dir === 'lucy_lounge_12fps' ||
      id === 'lucy_24fps' ||
      id === 'lucy_24fps_shimeji' ||
      id === 'lucy_lounge_12fps' ||
      id === 'lucy_lounge_12fps_shimeji' ||
      id === 'lucy_12fps' ||
      id === 'lucy_12fps_shimeji' ||
      id === 'lucy_lounge' ||
      id === 'lucy' ||
      id === 'lucyna' ||
      id === 'edgerunner_lucy' ||
      id === 'cyberpunk_lucy'
    ) {
      return [
        'monowire_whip_slash',
        'quickhack_breach_protocol',
        'lunar_moon_gaze',
        'ice_bath_netrun',
        'arasaka_ice_shatter',
        'holo_smoke_exhale',
        'flirty_visor_wink',
        'sandevistan_ghost_blur',
        'moon_rover_holo',
        'edgerunner_lunar_finale'
      ];
    }
    if (
      dir === 'yor_forger_24fps' ||
      id === 'yor_forger_24fps' ||
      id === 'yor_forger_24fps_shimeji' ||
      id === 'yor_forger' ||
      id === 'yor' ||
      id === 'thorn_princess'
    ) {
      return [
        'velvet_blown_kiss',
        'come_hither_beckon',
        'crimson_skirt_tease',
        'golden_stiletto_twirl',
        'tipsy_wine_swirl',
        'halter_strap_tease',
        'sidelock_hair_twirl',
        'thigh_garter_adjust',
        'flustered_shy_blush',
        'thorn_princess_stiletto_dance'
      ];
    }
    if (
      dir === 'raven_24fps' ||
      id === 'raven_24fps' ||
      id === 'raven_24fps_shimeji' ||
      id === 'raven' ||
      id === 'dc_raven' ||
      id === 'rachel_roth'
    ) {
      return [
        'shadow_blown_kiss',
        'seductive_cape_tease',
        'come_hither_finger_curl',
        'over_shoulder_arch_wink',
        'floating_leg_cross_lounge',
        'azarath_soul_levitate',
        'dark_raven_familiar',
        'grimoire_tease_read',
        'shadow_ribbon_beckon',
        'trigon_empathetic_blush'
      ];
    }
    if (
      dir === 'yoruichi_24fps' ||
      id === 'yoruichi_24fps' ||
      id === 'yoruichi_24fps_shimeji' ||
      id === 'yoruichi' ||
      id === 'yoruichi_shihoin' ||
      id === 'shihoin'
    ) {
      return [
        'seductive_beckon_wink',
        'blown_thunder_kiss',
        'cat_stretch_arch',
        'ponytail_swish_charm',
        'black_cat_morph_tease',
        'shunko_raijin_aura',
        'raiju_senkei_thunder_cat',
        'shunpo_afterimage_tease',
        'sakura_sake_cup_tease',
        'shihoin_crest_ritual'
      ];
    }
    if (
      dir === 'zero_two_plugsuit_12fps' ||
      id === 'zero_two_plugsuit_12fps' ||
      id === 'zero_two_plugsuit_12fps_shimeji' ||
      id === 'zero_two_plugsuit' ||
      id === 'zero_two_combat_suit' ||
      id === 'zero_two_suit' ||
      id === 'code_002' ||
      id === '002_plugsuit'
    ) {
      return [
        'darling_beckon_wink',
        'honey_lollipop_kiss',
        'pistil_cockpit_arch',
        'horn_tap_hair_sway',
        'jian_wings_embrace',
        'strelizia_stampede_awakening',
        'klaxosaur_horn_overdrive',
        'strelizia_thruster_glide',
        'honey_jar_drizzle_tease',
        'xx_storybook_oath'
      ];
    }
    if (
      dir === 'kallen_24fps' ||
      id === 'kallen_24fps' ||
      id === 'kallen_24fps_shimeji' ||
      id === 'kallen_kozuki' ||
      id === 'kallen_stadtfeld' ||
      id === 'kallen' ||
      id === 'guren'
    ) {
      return [
        'guren_cockpit_boarding',
        'radiant_wave_surger',
        'guren_seiten_wings',
        'slash_harken_anchor',
        'black_knights_salute',
        'ashford_tsundere_blush',
        'knife_cqc_stance',
        'victory_peace_wink'
      ];
    }
    if (
      dir === 'cc_24fps' ||
      id === 'cc_24fps' ||
      id === 'cc_24fps_shimeji' ||
      id === 'c_c' ||
      id === 'cc' ||
      id === 'c.c.'
    ) {
      return [
        'pizza_hut_feast_box',
        'cheese_kun_cuddle',
        'geass_contract_sigil',
        'zero_disguise_cape',
        'thought_elevator_float',
        'immortal_witch_tease',
        'akasha_sword_prayer',
        'empress_hair_sway'
      ];
    }
    if (
      dir === 'zero_lelouch_24fps' ||
      id === 'zero_lelouch_24fps' ||
      id === 'zero_lelouch_24fps_shimeji' ||
      id === 'zero_lelouch' ||
      id === 'lelouch' ||
      id === 'zero'
    ) {
      return [
        'geass_absolute_command',
        'zero_mask_reveal',
        'shinkiro_cockpit_command',
        'black_knights_miracle_cape',
        'checkmate_king_piece',
        'absolute_defense_shield',
        'theatrical_zero_laugh',
        'ashford_strategist_tea'
      ];
    }
    if (
      dir === 'luffy_24fps' ||
      dir === 'luffy_gear5_24fps' ||
      id === 'luffy_24fps' ||
      id === 'luffy_24fps_shimeji' ||
      id.includes('luffy_gear5') ||
      id.includes('gear5_luffy')
    ) {
      return [
        'gear_5_transform',
        'gomu_gomu_pistol',
        'gomu_gomu_gatling',
        'conquerors_haki',
        'straw_hat_tip',
        'drums_of_liberation',
        'bajrang_dawn_punch',
        'pirate_banquet_toast'
      ];
    }
    if (id.includes('antigravity_ta') || dir === 'antigravity_ta_24fps') {
      return [
        'zero_g_singularity',
        'overall_strap_tease',
        'blown_kiss_heart',
        'tsundere_hmph_pout',
        'chalkboard_pointer_tease',
        'desk_lean_beckon',
        'ponytail_tie_charm',
        'antigravity_leg_cross',
        'espresso_boba_sip',
        'secret_love_note',
        'halo_spin_overload',
        'cyber_collar_whisper',
        'a_plus_star_stamp'
      ];
    }
    if (id.includes('draco_24fps') || dir === 'draco_24fps') {
      return [
        'pout_sneer',
        'potions_brew',
        'broom_flight',
        'origami_crane',
        'green_apple',
        'malfoy_badge',
        'protego_shield',
        'lumos_maxima',
        'wingardium_leviosa',
        'rictusempra_charm',
        'glacius_freeze',
        'incendio_dragonfire',
        'slytherin_tea_sip',
        'spellbook_study',
        'white_ferret_bounce',
        'silver_mirror_primp'
      ];
    }
    if (id.includes('draco') || dir === 'draco') {
      return [
        'pout_sneer',
        'potions_brew',
        'broom_flight',
        'origami_crane',
        'green_apple',
        'malfoy_badge'
      ];
    }
    if (id.includes('harry') || dir === 'harry') {
      return [
        'golden_snitch',
        'expecto_patronum',
        'firebolt_flight',
        'hedwig_post',
        'marauders_map',
        'treacle_tart'
      ];
    }
    if (id.includes('kaori') || dir === 'kaori') {
      return [
        'koi_spirit_summon',
        'paper_lantern',
        'kitsune_mask',
        'taiyaki_treat',
        'sensu_fan_dance',
        'koi_cloud_ride',
        'shamisen_riff',
        'ramen_slurp',
        'omikuji_fortune',
        'twin_koi_vortex',
        'hanabi_sparkler',
        'origami_koi_flock',
        'kitsune_fire_tails',
        'torii_ripple_leap'
      ];
    }
    if (id.includes('korra') || dir === 'korra') {
      return [
        'four_elements',
        'water_vortex',
        'fire_daggers',
        'earth_boulder_toss',
        'air_scooter',
        'sea_prune_noodles',
        'spirit_portal',
        'raava_avatar_spiral'
      ];
    }
    if (id.includes('knight') || dir === 'knight') {
      return [
        'shield_guard',
        'halberd_thrust',
        'royal_salute',
        'campfire_rest'
      ];
    }
    if (ShimejiPhysicsEngine.isOrbiShell(dir || id)) {
      return ['snow_day_custom', 'hello', 'cry'];
    }
    if (id.includes('ignis') || dir === 'ignis') {
      return ['special', 'meat_feast'];
    }
    return [];
  }

  getCharacterGroupActions() {
    const id = (this.shellId || '').toLowerCase();
    const dir = (this.assetDir || '').toLowerCase();
    if (ShimejiPhysicsEngine.isOrbiShell(dir || id)) {
      return [
        'orbi_snow_day_play',
        'orbi_binary_orbit',
        'orbi_confetti_cheer',
        'orbi_raincloud_comfort',
        'orbi_sync_dash',
        'orbi_cozy_nap'
      ];
    }
    if (
      dir === 'kallen_24fps' ||
      id === 'kallen_24fps' ||
      id === 'kallen_24fps_shimeji' ||
      id.includes('kallen') ||
      id === 'guren'
    ) {
      return [
        'duo_kallen_zero_knight_oath',
        'duo_kallen_zero_tactical_sortie',
        'duo_kallen_cc_pizza_tussle',
        'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command',
        'trio_ashford_pizza_party',
        'trio_geass_miracle_finale'
      ];
    }
    if (
      dir === 'cc_24fps' ||
      id === 'cc_24fps' ||
      id === 'cc_24fps_shimeji' ||
      id === 'c_c' ||
      id === 'cc' ||
      id === 'c.c.'
    ) {
      return [
        'duo_cc_zero_geass_contract',
        'duo_cc_zero_pizza_banter',
        'duo_kallen_cc_pizza_tussle',
        'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command',
        'trio_ashford_pizza_party',
        'trio_geass_miracle_finale'
      ];
    }
    if (
      dir === 'zero_lelouch_24fps' ||
      id === 'zero_lelouch_24fps' ||
      id === 'zero_lelouch_24fps_shimeji' ||
      id === 'zero_lelouch' ||
      id === 'lelouch' ||
      id === 'zero'
    ) {
      return [
        'duo_kallen_zero_knight_oath',
        'duo_kallen_zero_tactical_sortie',
        'duo_cc_zero_geass_contract',
        'duo_cc_zero_pizza_banter',
        'trio_black_knights_command',
        'trio_ashford_pizza_party',
        'trio_geass_miracle_finale'
      ];
    }
    if (id.includes('draco') || dir === 'draco' || dir === 'draco_24fps' || id.includes('harry') || dir === 'harry') {
      return [
        'couple_bump',
        'couple_flirt',
        'couple_scarf',
        'couple_ask_ball',
        'couple_dance',
        'couple_sit_together',
        'couple_cuddle',
        'couple_kiss'
      ];
    }
    return [];
  }

  triggerRandomCharacterSoloAction() {
    const soloActions = this.getCharacterSoloActions();
    if (!soloActions || soloActions.length === 0) return null;
    if (this._soloActionIndex === undefined) {
      this._soloActionIndex = 0;
    }
    const chosen = soloActions[this._soloActionIndex % soloActions.length];
    this._soloActionIndex = (this._soloActionIndex + 1) % soloActions.length;
    this.triggerAction(chosen);
    return chosen;
  }

  launchThrown(vx, vy) {
    this.vx = vx !== undefined ? vx : (this.isFacingRight ? 12 : -12);
    this.vy = vy !== undefined ? vy : -14;
    if (this.archetype && this.archetype.id === 'COSMIC_FLOAT') {
      this.setState(ShimejiState.BALLOON);
    } else {
      this.triggerAction('Thrown');
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = {
    ShimejiPhysicsEngine,
    ShimejiState,
    REI_SUSTAINED_EVANGELION_ACTIONS,
    REI_SUSTAINED_ACTION_HOLD_MS,
    ANTIGRAVITY_WITCH_SUSTAINED_ACTIONS,
    ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS,
    YOR_FORGER_SUSTAINED_ACTIONS,
    YOR_FORGER_SUSTAINED_ACTION_HOLD_MS,
    RAVEN_SUSTAINED_ACTIONS,
    RAVEN_SUSTAINED_ACTION_HOLD_MS,
    YORUICHI_SUSTAINED_ACTIONS,
    YORUICHI_SUSTAINED_ACTION_HOLD_MS,
    ZERO_TWO_PLUGSUIT_SUSTAINED_ACTIONS,
    ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS
  };
}

if (typeof window !== 'undefined') {
  window.ShimejiPhysicsEngine = ShimejiPhysicsEngine;
  window.ShimejiState = ShimejiState;
}

if (typeof globalThis !== 'undefined') {
  globalThis.ShimejiPhysicsEngine = ShimejiPhysicsEngine;
  globalThis.ShimejiState = ShimejiState;
}
