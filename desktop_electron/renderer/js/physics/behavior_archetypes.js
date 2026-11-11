/**
 * GhostShell Shimeji Behavior Archetype & Personality System
 * 
 * Solves swarm behavioral homogeneity: when 4-5 companions are deployed,
 * gives each companion a distinct movement style, walking cadence, dwell time,
 * wall-climb probability, resting affinity, and unique action affinities.
 */

const BEHAVIOR_ARCHETYPES = {
  // 1. Hyperactive Adventurer (Luffy, Franky, Pip)
  HYPERACTIVE: {
    id: 'HYPERACTIVE',
    name: 'Hyperactive Adventurer',
    description: 'High kinetic energy, bursts of dashing, frequent jumps, and short dwell times.',
    walkSpeedFactor: 1.25,        // Fast, energetic walk (~3.0 px/frame)
    climbSpeedFactor: 1.15,
    gravityFactor: 1.0,
    dwellTimeRange: [1800, 3800], // Restless, rarely sits still
    wallClimbChance: 0.45,        // 45% climb, 55% bounce/turn around
    ceilingCrawlChance: 0.50,
    jumpChance: 0.22,
    dashChance: 0.22,
    cheerChance: 0.18,
    sitChance: 0.08,
    napChance: 0.03,
    midWalkTurnChance: 0.08,
    quirk: 'zoomies',
    preferredXmlActions: ['Run', 'Dash', 'Jumping', 'Bouncing', 'Tripping', 'SitAndSpinHead']
  },

  // 2. Stoic Wanderer (Zoro, Jinbe)
  STOIC_WANDERER: {
    id: 'STOIC_WANDERER',
    name: 'Stoic Wanderer',
    description: 'Deliberate heavy steps, high napping and sitting affinity, prone to getting lost.',
    walkSpeedFactor: 0.85,        // Heavy, relaxed pace (~2.0 px/frame)
    climbSpeedFactor: 0.70,
    gravityFactor: 1.05,
    dwellTimeRange: [5500, 12000],// Enjoys long quiet breaks
    wallClimbChance: 0.15,        // Rarely climbs walls, prefers floor
    ceilingCrawlChance: 0.10,
    jumpChance: 0.03,             // Almost never jumps
    dashChance: 0.04,
    cheerChance: 0.05,
    sitChance: 0.42,              // High sitting affinity
    napChance: 0.26,              // High snooze / lounging probability
    midWalkTurnChance: 0.28,      // "Gets lost" - pauses and changes direction mid-screen
    quirk: 'lost_wanderer',
    preferredXmlActions: ['Sit', 'SitWithLegsDown', 'SitAndLookUp', 'Sprawl', 'Stand']
  },

  // 3. Timid & Curious (Chopper, Usopp, Hinata, Roz)
  TIMID_CURIOUS: {
    id: 'TIMID_CURIOUS',
    name: 'Timid & Curious',
    description: 'Light inquisitive steps, high wall peeking, startled jumps and trips.',
    walkSpeedFactor: 0.95,        // Gentle, cautious steps (~2.3 px/frame)
    climbSpeedFactor: 1.10,
    gravityFactor: 0.95,
    dwellTimeRange: [2500, 5500],
    wallClimbChance: 0.70,        // Loves climbing walls to peek or hide
    ceilingCrawlChance: 0.35,
    jumpChance: 0.20,             // Startled hops
    dashChance: 0.08,
    cheerChance: 0.12,
    sitChance: 0.25,
    napChance: 0.08,
    midWalkTurnChance: 0.14,
    quirk: 'curious_hop',
    preferredXmlActions: ['Tripping', 'Bouncing', 'SitAndLookAtMouse', 'SitWithLegsUp', 'GrabWall']
  },

  // 4. Zero-G Cosmic Float (Antigravity, Sora)
  COSMIC_FLOAT: {
    id: 'COSMIC_FLOAT',
    name: 'Cosmic Float',
    description: 'Low-gravity buoyancy, orbital floating, high ceiling and aerial suspension.',
    walkSpeedFactor: 0.75,        // Serene buoyant drift (~1.8 px/frame)
    climbSpeedFactor: 0.80,
    gravityFactor: 0.40,          // Distinct zero-g physics!
    dwellTimeRange: [4000, 9000],
    wallClimbChance: 0.50,
    ceilingCrawlChance: 0.85,     // Loves ceiling crawl and suspended hovering
    jumpChance: 0.32,             // Floats upward into balloon/leap
    dashChance: 0.02,
    cheerChance: 0.12,
    sitChance: 0.15,
    napChance: 0.10,
    midWalkTurnChance: 0.16,
    quirk: 'zero_g_drift',
    preferredXmlActions: ['GrabCeiling', 'ClimbCeiling', 'SitWhileDanglingLegs', 'SitAndLookUp']
  },

  // 5. Aloof Confident (Gojo, Zero Two, Viper)
  ALOOF_CONFIDENT: {
    id: 'ALOOF_CONFIDENT',
    name: 'Aloof & Confident',
    description: 'Brisk stylish stride, ceiling lounging, gazes at cursor and rapid spins.',
    walkSpeedFactor: 1.10,        // Smooth brisk stride (~2.6 px/frame)
    climbSpeedFactor: 1.20,
    gravityFactor: 0.90,
    dwellTimeRange: [3200, 7000],
    wallClimbChance: 0.40,
    ceilingCrawlChance: 0.65,
    jumpChance: 0.15,
    dashChance: 0.20,
    cheerChance: 0.08,
    sitChance: 0.30,
    napChance: 0.08,
    midWalkTurnChance: 0.10,
    quirk: 'teleport_dash',
    preferredXmlActions: ['SitAndLookAtMouse', 'SitAndSpinHeadAction', 'GrabCeiling', 'Dash']
  },

  // 6. Chibi & Bouncy Celebrator (Toko, Jennie, Lisa, Brook)
  CHIBI_CELEBRATOR: {
    id: 'CHIBI_CELEBRATOR',
    name: 'Chibi Celebrator',
    description: 'Playful bouncy skip, cheerful celebrations, high morale and dangly sitting.',
    walkSpeedFactor: 1.05,        // Bouncy skip (~2.5 px/frame)
    climbSpeedFactor: 1.05,
    gravityFactor: 0.95,
    dwellTimeRange: [2200, 5000],
    wallClimbChance: 0.55,
    ceilingCrawlChance: 0.45,
    jumpChance: 0.22,
    dashChance: 0.12,
    cheerChance: 0.38,            // Highest cheer frequency!
    sitChance: 0.15,
    napChance: 0.04,
    midWalkTurnChance: 0.10,
    quirk: 'victory_cheer',
    preferredXmlActions: ['Cheer', 'SitAndDangleLegs', 'Bouncing', 'SitAndSpinHead']
  },

  // 7. Methodical Navigator (Nami, Robin, Cyra)
  METHODICAL_NAVIGATOR: {
    id: 'METHODICAL_NAVIGATOR',
    name: 'Methodical Navigator',
    description: 'Measured floor patrolling, observant pauses, turns at borders instead of climbing.',
    walkSpeedFactor: 0.95,        // Steady measured floor patrol (~2.3 px/frame)
    climbSpeedFactor: 0.85,
    gravityFactor: 1.0,
    dwellTimeRange: [3500, 6500],
    wallClimbChance: 0.20,        // Prefers walking floor, turns around at borders
    ceilingCrawlChance: 0.15,
    jumpChance: 0.08,
    dashChance: 0.10,
    cheerChance: 0.10,
    sitChance: 0.32,
    napChance: 0.08,
    midWalkTurnChance: 0.14,
    quirk: 'patrol_scan',
    preferredXmlActions: ['Stand', 'Sit', 'SitAndLookUp', 'SitWithLegsDown']
  },

  // 8. Dynamic Rusher (Sanji, Knight)
  DYNAMIC_RUSHER: {
    id: 'DYNAMIC_RUSHER',
    name: 'Dynamic Rusher',
    description: 'Purposeful fast sprints, dynamic spins, athletic jumps and chivalrous strides.',
    walkSpeedFactor: 1.20,        // Fast purposeful stride (~2.9 px/frame)
    climbSpeedFactor: 1.10,
    gravityFactor: 1.0,
    dwellTimeRange: [2000, 4500],
    wallClimbChance: 0.35,
    ceilingCrawlChance: 0.30,
    jumpChance: 0.16,
    dashChance: 0.26,             // Burst rushes
    cheerChance: 0.14,
    sitChance: 0.18,
    napChance: 0.05,
    midWalkTurnChance: 0.10,
    quirk: 'chivalrous_rush',
    preferredXmlActions: ['Dash', 'Run', 'SitAndSpinHead', 'Jumping']
  },

  // 9. Scholar & Code Mentor (Hot TA)
  SCHOLAR_MENTOR: {
    id: 'SCHOLAR_MENTOR',
    name: 'Scholar & Code Mentor',
    description: 'Chic intellectual cadence, thoughtful pauses, observant reviews, and proud celebratory reviews.',
    walkSpeedFactor: 1.0,         // Clean rhythmic stride (~2.4 px/frame)
    climbSpeedFactor: 0.95,
    gravityFactor: 1.0,
    dwellTimeRange: [3000, 6500],
    wallClimbChance: 0.25,
    ceilingCrawlChance: 0.15,
    jumpChance: 0.12,
    dashChance: 0.12,
    cheerChance: 0.22,
    sitChance: 0.35,              // Often sits to review code on tablet
    napChance: 0.06,
    midWalkTurnChance: 0.10,
    quirk: 'code_review_scan',
    preferredXmlActions: ['Sit', 'Stand', 'Dash', 'Cheer', 'CodeReview', 'SitAndLookAtMouse']
  }
};

// Default balanced fallback archetype
const DEFAULT_ARCHETYPE = {
  id: 'BALANCED',
  name: 'Balanced Companion',
  description: 'Standard balanced Shimeji-ee autonomous behavior distribution.',
  walkSpeedFactor: 1.0,
  climbSpeedFactor: 1.0,
  gravityFactor: 1.0,
  dwellTimeRange: [3000, 8000],
  wallClimbChance: 0.45,
  ceilingCrawlChance: 0.40,
  jumpChance: 0.10,
  dashChance: 0.10,
  cheerChance: 0.12,
  sitChance: 0.25,
  napChance: 0.08,
  midWalkTurnChance: 0.12,
  quirk: 'standard',
  preferredXmlActions: ['Stand', 'Walk', 'Sit', 'Cheer']
};

const ZEN_SANCTUARY_CONFIG = {
  id: 'ZEN_SANCTUARY',
  name: 'Zen Sanctuary Mode',
  description: 'Ultra-slow pace, quiet serene contemplation, and peaceful foot dangling.',
  walkSpeedFactor: 0.20,
  dwellTimeRange: [20000, 60000],
  wallClimbChance: 0.05,
  ceilingCrawlChance: 0.10,
  jumpChance: 0.00,
  dashChance: 0.00,
  cheerChance: 0.05,
  sitChance: 0.65,
  dangleChance: 0.40,
  napChance: 0.15,
  preferredXmlActions: ['SitAndDangleLegs', 'SitWithLegsDown', 'Sit', 'Sprawl', 'SitAndLookUp']
};

// Character to Archetype Mapping (All 24 Registered Companions)
const SHELL_ARCHETYPE_MAP = {
  luffy_shimeji: 'HYPERACTIVE',
  toko_shimeji: 'CHIBI_CELEBRATOR',
  zoro_shimeji: 'STOIC_WANDERER',
  nami_shimeji: 'METHODICAL_NAVIGATOR',
  usopp_shimeji: 'TIMID_CURIOUS',
  sanji_shimeji: 'DYNAMIC_RUSHER',
  chopper_shimeji: 'TIMID_CURIOUS',
  robin_shimeji: 'METHODICAL_NAVIGATOR',
  franky_shimeji: 'HYPERACTIVE',
  brook_shimeji: 'CHIBI_CELEBRATOR',
  jinbe_shimeji: 'STOIC_WANDERER',
  antigravity_ta_24fps_shimeji: 'COSMIC_FLOAT',
  antigravity_ta_24fps: 'COSMIC_FLOAT',
  luffy_24fps_shimeji: 'HYPERACTIVE',
  luffy_24fps: 'HYPERACTIVE',
  luffy_gear5_24fps_shimeji: 'COSMIC_FLOAT',
  luffy_gear5_24fps: 'COSMIC_FLOAT',
  gear5_luffy_24fps: 'COSMIC_FLOAT',
  luffy_gear5: 'COSMIC_FLOAT',
  rei_ayanami_24fps_shimeji: 'COSMIC_FLOAT',
  rei_ayanami_24fps: 'COSMIC_FLOAT',
  rei_ayanami: 'COSMIC_FLOAT',
  rei: 'COSMIC_FLOAT',
  antigravity_witch_24fps_shimeji: 'COSMIC_FLOAT',
  antigravity_witch_24fps: 'COSMIC_FLOAT',
  antigravity_witch: 'COSMIC_FLOAT',
  android_witch: 'COSMIC_FLOAT',
  ag_witch: 'COSMIC_FLOAT',
  yor_forger_24fps_shimeji: 'ALOOF_CONFIDENT',
  yor_forger_24fps: 'ALOOF_CONFIDENT',
  yor_forger: 'ALOOF_CONFIDENT',
  yor: 'ALOOF_CONFIDENT',
  thorn_princess: 'ALOOF_CONFIDENT',
  raven_24fps_shimeji: 'COSMIC_FLOAT',
  raven_24fps: 'COSMIC_FLOAT',
  raven: 'COSMIC_FLOAT',
  dc_raven: 'COSMIC_FLOAT',
  rachel_roth: 'COSMIC_FLOAT',
  lucy_24fps_shimeji: 'COSMIC_FLOAT',
  lucy_24fps: 'COSMIC_FLOAT',
  lucy_lounge_12fps_shimeji: 'COSMIC_FLOAT',
  lucy_lounge_12fps: 'COSMIC_FLOAT',
  lucy_12fps_shimeji: 'COSMIC_FLOAT',
  lucy_12fps: 'COSMIC_FLOAT',
  lucy_lounge: 'COSMIC_FLOAT',
  lucy: 'COSMIC_FLOAT',
  lucyna: 'COSMIC_FLOAT',
  edgerunner_lucy: 'COSMIC_FLOAT',
  cyberpunk_lucy: 'COSMIC_FLOAT',
  kallen_24fps_shimeji: 'DYNAMIC_RUSHER',
  kallen_24fps: 'DYNAMIC_RUSHER',
  kallen_kozuki: 'DYNAMIC_RUSHER',
  kallen_stadtfeld: 'DYNAMIC_RUSHER',
  kallen: 'DYNAMIC_RUSHER',
  guren: 'DYNAMIC_RUSHER',
  cc_24fps_shimeji: 'COSMIC_FLOAT',
  cc_24fps: 'COSMIC_FLOAT',
  c_c: 'COSMIC_FLOAT',
  cc: 'COSMIC_FLOAT',
  'c.c.': 'COSMIC_FLOAT',
  zero_lelouch_24fps_shimeji: 'ALOOF_CONFIDENT',
  zero_lelouch_24fps: 'ALOOF_CONFIDENT',
  zero_lelouch: 'ALOOF_CONFIDENT',
  lelouch: 'ALOOF_CONFIDENT',
  zero: 'ALOOF_CONFIDENT',
  yoruichi_24fps_shimeji: 'ALOOF_CONFIDENT',
  yoruichi_24fps: 'ALOOF_CONFIDENT',
  yoruichi: 'ALOOF_CONFIDENT',
  yoruichi_shihoin: 'ALOOF_CONFIDENT',
  shihoin: 'ALOOF_CONFIDENT',
  zero_two_plugsuit_12fps_shimeji: 'ALOOF_CONFIDENT',
  zero_two_plugsuit_12fps: 'ALOOF_CONFIDENT',
  zero_two_plugsuit: 'ALOOF_CONFIDENT',
  zero_two_combat_suit: 'ALOOF_CONFIDENT',
  zero_two_suit: 'ALOOF_CONFIDENT',
  code_002: 'ALOOF_CONFIDENT',
  '002_plugsuit': 'ALOOF_CONFIDENT',
  antigravity_shimeji: 'COSMIC_FLOAT',
  gojo_shimeji: 'ALOOF_CONFIDENT',
  zero_two_shimeji: 'ALOOF_CONFIDENT',
  jennie_shimeji: 'CHIBI_CELEBRATOR',
  lisa_shimeji: 'CHIBI_CELEBRATOR',
  knight_shimeji: 'DYNAMIC_RUSHER',
  knight: 'DYNAMIC_RUSHER',
  retro_knight: 'DYNAMIC_RUSHER',
  sora_shimeji: 'COSMIC_FLOAT',
  pip_shimeji: 'HYPERACTIVE',
  roz_shimeji: 'TIMID_CURIOUS',
  viper_shimeji: 'ALOOF_CONFIDENT',
  cyra_shimeji: 'METHODICAL_NAVIGATOR',
  hinata_shimeji: 'TIMID_CURIOUS',
  menhera_chan: 'CHIBI_CELEBRATOR',
  menhera: 'CHIBI_CELEBRATOR',
  hot_ta_shimeji: 'SCHOLAR_MENTOR',
  hot_ta: 'SCHOLAR_MENTOR',
  ekko_shimeji: 'DYNAMIC_SPEEDSTER',
  ekko: 'DYNAMIC_SPEEDSTER',
  jinx_shimeji: 'HYPERACTIVE',
  jinx: 'HYPERACTIVE',
  vesper_shimeji: 'COSMIC_FLOAT',
  vesper: 'COSMIC_FLOAT',
  ignis_shimeji: 'HYPERACTIVE',
  ignis: 'HYPERACTIVE',
  draco_shimeji: 'ALOOF_CONFIDENT',
  draco: 'ALOOF_CONFIDENT',
  draco_24fps_shimeji: 'ALOOF_CONFIDENT',
  draco_24fps: 'ALOOF_CONFIDENT',
  harry_shimeji: 'DYNAMIC_RUSHER',
  harry: 'DYNAMIC_RUSHER',
  kaori_shimeji: 'ALOOF_CONFIDENT',
  kaori: 'ALOOF_CONFIDENT',
  korra_shimeji: 'HYPERACTIVE',
  korra: 'HYPERACTIVE'
};


/**
 * Resolves a character identifier (or shell object) to its behavioral archetype.
 */
function getArchetypeForShell(shellOrId) {
  if (!shellOrId) return DEFAULT_ARCHETYPE;

  let rawId = typeof shellOrId === 'string' ? shellOrId : (shellOrId.id || shellOrId.shortName || '');
  rawId = rawId.toLowerCase().trim();

  // 1. Direct map lookup
  if (SHELL_ARCHETYPE_MAP[rawId]) {
    return BEHAVIOR_ARCHETYPES[SHELL_ARCHETYPE_MAP[rawId]] || DEFAULT_ARCHETYPE;
  }

  // 2. Normalized without '_shimeji'
  const withSuffix = rawId.endsWith('_shimeji') ? rawId : `${rawId}_shimeji`;
  if (SHELL_ARCHETYPE_MAP[withSuffix]) {
    return BEHAVIOR_ARCHETYPES[SHELL_ARCHETYPE_MAP[withSuffix]] || DEFAULT_ARCHETYPE;
  }

  // 3. Name-based match (e.g. 'zoro' in 'Roronoa Zoro')
  for (const [key, archKey] of Object.entries(SHELL_ARCHETYPE_MAP)) {
    const base = key.replace('_shimeji', '');
    if (rawId.includes(base) || base.includes(rawId)) {
      return BEHAVIOR_ARCHETYPES[archKey] || DEFAULT_ARCHETYPE;
    }
  }

  return DEFAULT_ARCHETYPE;
}

/**
 * Calculates a desynchronized autonomous decision for the given archetype and border condition.
 * Generates distinct actions, resting durations, and direction orientations.
 */
function decideAutonomousAction(archetype, border, currentActionName, isZenMode = false, options = {}) {
  const isWall = (border === 'LeftWall' || border === 'RightWall' || border === 'Wall' || (typeof border === 'string' && border.includes('Wall')));
  const isCeiling = (border === 'Ceiling' || (typeof border === 'string' && border.includes('Ceiling')));

  // If Zen Mode is active, override with peaceful contemplative / feet dangling behaviors
  if (isZenMode) {
    const roll = Math.random();
    if (isWall) {
      const isFacingRight = (border === 'LeftWall' || (border === 'Wall' && roll < 0.5));
      if (roll < 0.60) {
        return { type: 'sit', action: 'SitAndDangleLegs', isFacingRight };
      } else {
        return { type: 'sit', action: 'SitWithLegsDown', isFacingRight };
      }
    }
    if (isCeiling) {
      return { type: 'fall', action: 'Fall' };
    }
    // Floor zen behavior distribution: 40% SitAndDangleLegs, 25% SitWithLegsDown, 15% Sit, 10% Sprawl, 10% slow stroll
    if (roll < 0.40) {
      return { type: 'sit', action: 'SitAndDangleLegs' };
    } else if (roll < 0.65) {
      return { type: 'sit', action: 'SitWithLegsDown' };
    } else if (roll < 0.80) {
      return { type: 'sit', action: 'Sit' };
    } else if (roll < 0.90) {
      return { type: 'sit', action: 'Sprawl' };
    } else {
      const isFacingRight = Math.random() > 0.5;
      return { type: 'walk', isFacingRight, action: 'Walk' };
    }
  }

  const arch = archetype || DEFAULT_ARCHETYPE;
  const roll = Math.random();

  // If on a wall border
  if (isWall) {
    const canClimb = (options && options.wallClimbEnabled !== undefined) ? options.wallClimbEnabled : true;
    if (canClimb && roll < arch.wallClimbChance) {
      return { type: 'climb', isClimb: true, action: 'ClimbWall' };
    } else {
      // Bounce / turn away and walk on the floor or sit against the wall
      const isFacingRight = (border === 'LeftWall' || (border === 'Wall' && roll < 0.5));
      if (Math.random() < arch.sitChance) {
        return { type: 'sit', isFacingRight, action: 'Sit' };
      }
      return { type: 'walk', isFacingRight, action: 'Walk' };
    }
  }

  // If on ceiling
  if (isCeiling) {
    const canCrawl = (options && options.ceilingWalkEnabled !== undefined) ? options.ceilingWalkEnabled : true;
    if (canCrawl && roll < arch.ceilingCrawlChance) {
      return { type: 'crawl', action: 'ClimbCeiling' };
    } else {
      return { type: 'fall', action: 'Fall' };
    }
  }

  // If on floor: evaluate weighted personality traits
  let cumulative = 0;

  // Jump roll
  cumulative += arch.jumpChance;
  if (roll < cumulative) {
    return { type: 'jump', action: 'jump' };
  }

  // Dash / sprint roll
  cumulative += arch.dashChance;
  if (roll < cumulative) {
    const isFacingRight = Math.random() > 0.5;
    return { type: 'dash', action: 'Dash', isFacingRight };
  }

  // Cheer / celebration roll
  cumulative += arch.cheerChance;
  if (roll < cumulative) {
    return { type: 'cheer', action: 'cheer' };
  }

  // Snooze / nap roll
  cumulative += arch.napChance;
  if (roll < cumulative) {
    return { type: 'sleep', action: 'sleep' };
  }

  // Sit / rest roll
  cumulative += arch.sitChance;
  if (roll < cumulative) {
    // Pick preferred sitting pose
    const sitActions = arch.preferredXmlActions.filter(a => a.startsWith('Sit') || a === 'Sprawl');
    const action = sitActions.length > 0 ? sitActions[Math.floor(Math.random() * sitActions.length)] : 'Sit';
    return { type: 'sit', action };
  }

  // Walk roll (remaining probability)
  const isFacingRight = Math.random() > 0.5;
  return { type: 'walk', isFacingRight };
}

if (typeof module !== 'undefined') {
  module.exports = {
    BEHAVIOR_ARCHETYPES,
    DEFAULT_ARCHETYPE,
    ZEN_SANCTUARY_CONFIG,
    SHELL_ARCHETYPE_MAP,
    getArchetypeForShell,
    decideAutonomousAction
  };
}

if (typeof window !== 'undefined') {
  window.BehaviorArchetypes = {
    BEHAVIOR_ARCHETYPES,
    DEFAULT_ARCHETYPE,
    ZEN_SANCTUARY_CONFIG,
    SHELL_ARCHETYPE_MAP,
    getArchetypeForShell,
    decideAutonomousAction
  };
}
