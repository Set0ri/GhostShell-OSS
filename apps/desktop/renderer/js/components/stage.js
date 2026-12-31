/** Live shell preview, Shelldex habitat and multi-shell sandbox. */
const StageCrewView = typeof SwarmStage !== 'undefined' ? SwarmStage : require('./swarm_stage.js');
const StageHudIcons = globalThis.HudIcons || require('./hud_icons.js');
const StageLibrary = typeof ShellLibrary !== 'undefined' ? ShellLibrary : require('../shell_library.js');
const StageVariants = globalThis.ShellVariants || require('../../../../../shared/shelldex/variants.js');
const StageForms = typeof namedPackForm === 'function'
  ? { namedPackForm, packForm, packArtwork, evolutionStages, packPerformance } : require('../data.js');

class StageComponent {
  _resolveDir(rawDir) {
    const key = String(rawDir || '').trim().toLowerCase();
    if (typeof resolvePhysicalCharDir === 'function') {
      return resolvePhysicalCharDir(key);
    }
    if (typeof require !== 'undefined') {
      try {
        const mod = require('../data.js');
        if (mod && typeof mod.resolvePhysicalCharDir === 'function') {
          return mod.resolvePhysicalCharDir(key);
        }
      } catch (_) {}
    }
    return key;
  }

  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined') ? document.getElementById('stageHeroBox') : null;
    this.currentState = 'resting';
    this.states = [
      'resting',
      'walk',
      'climb',
      'crawl',
      'jump',
      'special',
      'cheer',
      'sleep'
    ];
    this.stateLabels = {
      resting: 'Resting',
      walk: 'Walking (Floor Patrol)',
      climb: 'Climbing Wall',
      crawl: 'Ceiling Crawl',
      jump: 'Balloon Float / Leap',
      special: 'Meat Feast / Signature',
      cheer: 'Cheering & High Energy',
      sleep: 'Sleeping & Lounging',
      pout_sneer: 'Haughty Pout ("My Father!")',
      potions_brew: 'Potions Cauldron (Amortentia)',
      broom_flight: 'Nimbus 2001 Flight',
      origami_crane: 'Enchanted Origami Crane',
      green_apple: 'Green Apple Toss',
      malfoy_badge: 'Potter Rosette Badge',
      golden_snitch: 'Golden Snitch Catch',
      expecto_patronum: 'Expecto Patronum (Stag)',
      firebolt_flight: 'Firebolt Racing Flight',
      hedwig_post: 'Hedwig Owl Post',
      marauders_map: "Marauder's Map (Lumos)",
      treacle_tart: 'Butterbeer & Treacle Tart',
      couple_bump: 'Stage 1: Corridor Bump',
      couple_flirt: 'Stage 2: Playful Flirt',
      couple_scarf: 'Stage 3: Sharing Scarf',
      couple_ask_ball: 'Stage 4: Yule Ball Invite',
      couple_dance: 'Stage 5: Yule Ball Waltz',
      couple_sit_together: 'Stage 6: Sitting Together',
      couple_cuddle: 'Stage 7: Cozy Cuddle',
      couple_kiss: 'Stage 8: Sweet Kiss',
      koi_spirit_summon: 'Guardian Koi Summon',
      paper_lantern: 'Chōchin Lantern Glow',
      kitsune_mask: 'Kitsune Mask Wink',
      taiyaki_treat: 'Crispy Taiyaki & Boba',
      sensu_fan_dance: 'Flame Sensu Fan Dance',
      koi_cloud_ride: 'Ember Cloud Drift',
      shamisen_riff: 'Ember Shamisen Riff (12f)',
      ramen_slurp: 'Midnight Yatai Ramen (12f)',
      omikuji_fortune: 'Daikichi Shrine Fortune (12f)',
      twin_koi_vortex: 'Yin-Yang Twin Koi Vortex (12f)',
      hanabi_sparkler: 'Summer Senkō Hanabi (12f)',
      origami_koi_flock: 'Living Origami Koi (12f)',
      kitsune_fire_tails: 'Nine-Ember Kitsune Tails (12f)',
      torii_ripple_leap: 'Koi Pond Spirit Hop (12f)',
      four_elements: 'Master of Four Elements (24f)',
      water_vortex: 'Southern Water Vortex (24f)',
      fire_daggers: 'Twin Fire Daggers (24f)',
      earth_boulder_toss: 'Earth Boulder Launch (24f)',
      air_scooter: 'Air Scooter Spin (24f)',
      sea_prune_noodles: 'Sea-Prune Noodles (24f)',
      spirit_portal: 'Spirit Portal Meditation (24f)',
      raava_avatar_spiral: 'Raava Cosmic Spiral (24f)',
      protego_shield: 'Protego Shield Charm (24f)',
      lumos_maxima: 'Lumos Maxima Beacon (24f)',
      wingardium_leviosa: 'Wingardium Leviosa Feather (24f)',
      rictusempra_charm: 'Rictusempra Dueling Jinx (24f)',
      glacius_freeze: 'Glacius Crystalline Frost (24f)',
      incendio_dragonfire: 'Incendio Dragonfire Spiral (24f)',
      slytherin_tea_sip: 'Slytherin Earl Grey Tea (24f)',
      spellbook_study: 'Enchanted Spellbook Study (24f)',
      white_ferret_bounce: 'Snowy Ferret Cuddle (24f)',
      silver_mirror_primp: 'Ornate Silver Mirror Primp (24f)',
      shield_guard: 'Aegis Shield Guard (24f)',
      halberd_thrust: 'Golden Halberd Flurry (24f)',
      royal_salute: 'Sovereign Knight Salute (24f)',
      campfire_rest: 'Hearth Campfire Rest (24f)',
      zero_g_singularity: 'Zero-G Singularity Levitate (24f)',
      overall_strap_tease: 'Overall Strap Snap & Smirk (24f)',
      blown_kiss_heart: 'Zero-G Blown Kiss Heart (24f)',
      tsundere_hmph_pout: 'Tsundere "B-Baka!" Pout (24f)',
      chalkboard_pointer_tease: 'Hologram Pointer Lecture (24f)',
      desk_lean_beckon: 'Seductive Come-Hither Beckon (24f)',
      ponytail_tie_charm: 'High Ponytail Tie & Wink (24f)',
      antigravity_leg_cross: 'Zero-G Floating Leg Cross (24f)',
      espresso_boba_sip: 'Iced Boba Late-Night Sip (24f)',
      secret_love_note: 'Shy Secret Note Reveal (24f)',
      halo_spin_overload: 'Tsundere Halo Overload (24f)',
      cyber_collar_whisper: 'Cyber Collar Come-Closer Whisper (24f)',
      a_plus_star_stamp: 'A+ Gold Star Extra Credit (24f)',
      gear_5_transform: 'Gear 5 Sun God Awakening (24f)',
      gomu_gomu_pistol: 'Gomu Gomu no Pistol (24f)',
      gomu_gomu_gatling: 'Gomu Gomu no Jet Gatling (24f)',
      conquerors_haki: "Conqueror's Haki Burst (24f)",
      straw_hat_tip: 'Straw Hat Captain Tip (24f)',
      drums_of_liberation: 'Drums of Liberation Heartbeat (24f)',
      bajrang_dawn_punch: 'Bajrang Dawn Giant Fist (24f)',
      pirate_banquet_toast: 'Pirate Banquet Kanpai Toast (24f)',
      eva_entry_plug_boarding: 'Board Evangelion Entry Plug (24f)',
      eva_unit00_launch: 'Evangelion Unit-00 Catapult Launch (24f)',
      at_field_barrier: 'Octagonal A.T. Field Barrier (24f)',
      lance_of_longinus_throw: 'Lance of Longinus Orbital Throw (24f)',
      lcl_synchro_calibration: 'LCL Neural Synchro Calibration (24f)',
      gendos_glasses_memory: "Gendo's Glasses Keepsake Memory (24f)",
      rei_warm_smile: 'Rei Warm Poka-Poka Smile (24f)',
      moonlight_zero_g_float: 'Full Moon Zero-G Float (24f)',
      blow_hex_kiss: 'Blow Glowing Hex-Kiss Heart (24f)',
      teasing_beckon_sway: 'Teasing Come-Hither Sway (24f)',
      hex_sigil_cast: 'Blaze-Orange Hexagram Sigil Cast (24f)',
      zero_g_hover_wand: 'Zero-G Hover Wand Ride (24f)',
      holo_cauldron_brew: 'Sparkling Holo-Cauldron Brew (24f)',
      cyber_cat_familiar: 'Black & Orange Cyber-Cat Familiar (24f)',
      antigravity_snap_float: 'Zero-G Finger-Snap Levitate (24f)',
      flirty_hair_flip: 'Silky Dark Hair Flip & Wink (24f)',
      android_overheat_blush: 'Android Core Overheat Blush (24f)',
      grand_arcana_ritual: 'Grand Arcana Astrolabe Ritual (24f)',
      velvet_blown_kiss: 'Velvet Blown Kiss Heart (24f)',
      come_hither_beckon: 'Sultry Come-Hither Beckon (24f)',
      crimson_skirt_tease: 'Crimson Split-Train Skirt Tease (24f)',
      golden_stiletto_twirl: 'Twin Golden Stiletto Twirl (24f)',
      tipsy_wine_swirl: 'Tipsy Ruby Wine Goblet Swirl (24f)',
      halter_strap_tease: 'Black Halter Strap Tease (24f)',
      sidelock_hair_twirl: 'Silky Sidelock Hair Twirl (24f)',
      thigh_garter_adjust: 'Golden Thigh Garter Adjust (24f)',
      flustered_shy_blush: 'Flustered Thorn Princess Blush (24f)',
      thorn_princess_stiletto_dance: 'Thorn Princess Stiletto Dance (24f)',
      shadow_blown_kiss: 'Shadow Blown Kiss Heart (24f)',
      seductive_cape_tease: 'Seductive Cloak Tease (24f)',
      come_hither_finger_curl: 'Come-Hither Finger Curl (24f)',
      over_shoulder_arch_wink: 'Over-Shoulder Arch & Wink (24f)',
      floating_leg_cross_lounge: 'Floating Shadow-Cloud Lounge (24f)',
      azarath_soul_levitate: 'Azarath Soul Levitate (24f)',
      dark_raven_familiar: 'Dark Raven Familiar Perch (24f)',
      grimoire_tease_read: 'Azarath Grimoire Tease Read (24f)',
      shadow_ribbon_beckon: 'Shadow Ribbon Beckon (24f)',
      trigon_empathetic_blush: 'Trigon Empathetic Blush (24f)',
      seductive_beckon_wink: 'Come-Closer Beckon & Wink (24f)',
      blown_thunder_kiss: 'Thunder Heart Blown Kiss (24f)',
      cat_stretch_arch: 'Feline Arch Stretch (24f)',
      ponytail_swish_charm: 'Purple Ponytail Charm (24f)',
      black_cat_morph_tease: 'Black Cat Mirage Morph (24f)',
      shunko_raijin_aura: 'Shunko Raijin Thunder Aura (24f)',
      raiju_senkei_thunder_cat: 'Raiju Senkei Thunder Cat Claws (24f)',
      shunpo_afterimage_tease: 'Utsusemi Shunpo Flash Tease (24f)',
      sakura_sake_cup_tease: 'Twilight Sakura Sake Tease (24f)',
      shihoin_crest_ritual: 'Shihoin Noble Clan Crest (24f)',
      darling_beckon_wink: 'Come Here Darling Beckon & Wink (10f)',
      honey_lollipop_kiss: 'Sweet Lollipop & Blown Heart Kiss (10f)',
      pistil_cockpit_arch: 'Pistil Cockpit Arch Stretch (10f)',
      horn_tap_hair_sway: 'Crimson Horn Tap & Sakura Hair Whip (10f)',
      jian_wings_embrace: 'One-Winged Jian Bird Mirage (12f)',
      strelizia_stampede_awakening: 'Strelizia Magma Aura Awakening (12f)',
      klaxosaur_horn_overdrive: 'Klaxosaur Princess Overdrive (12f)',
      strelizia_thruster_glide: 'Strelizia Jet-Dash Afterimage (12f)',
      honey_jar_drizzle_tease: 'Golden Honey Drizzle Lounge (12f)',
      xx_storybook_oath: 'Beast & Prince Picture Book Oath (12f)',
      monowire_whip_slash: 'Monowire Whip Slash (24f)',
      quickhack_breach_protocol: 'Quickhack Breach Protocol (24f)',
      lunar_moon_gaze: 'Take Me to the Moon Gaze (24f)',
      ice_bath_netrun: 'Deep-Dive Ice Bath Netrun (24f)',
      arasaka_ice_shatter: 'Arasaka Black-ICE Shatter (24f)',
      holo_smoke_exhale: 'Holo-Smoke Exhale (24f)',
      flirty_visor_wink: 'Flirty Netrunner Wink & Kiss (24f)',
      sandevistan_ghost_blur: 'Sandevistan Ghost Afterimage (24f)',
      moon_rover_holo: 'Lunar Rover Holo-Hop (24f)',
      edgerunner_lunar_finale: 'Edgerunner Lunar Finale (24f)',
      guren_cockpit_boarding: 'Guren SEITEN Cockpit Boarding (24f)',
      radiant_wave_surger: 'Radiant Wave Surger Claw (24f)',
      guren_seiten_wings: 'Guren SEITEN Energy Wings (24f)',
      slash_harken_anchor: 'Slash Harken Anchor Launch (24f)',
      black_knights_salute: 'Black Knights Ace Salute (24f)',
      ashford_tsundere_blush: 'Ashford Tsundere Blush (24f)',
      knife_cqc_stance: 'Combat Knife CQC Slash (24f)',
      victory_peace_wink: 'Victory Peace & Wink (24f)',
      pizza_hut_feast_box: 'Pizza Hut Extra-Cheese Box (24f)',
      cheese_kun_cuddle: 'Cheese-kun Plushie Cuddle (24f)',
      geass_contract_sigil: 'Geass Contract Crimson Sigil (24f)',
      zero_disguise_cape: 'Zero Disguise Cape Swirl (24f)',
      thought_elevator_float: 'Thought Elevator Zero-G Float (24f)',
      immortal_witch_tease: 'Immortal Witch Teasing Wink (24f)',
      akasha_sword_prayer: 'Sword of Akasha Prayer (24f)',
      empress_hair_sway: 'Empress Lime-Hair Sway (24f)',
      geass_absolute_command: 'Geass: Absolute Command (24f)',
      zero_mask_reveal: 'Zero Helmet Unmasking Reveal (24f)',
      shinkiro_cockpit_command: 'Shinkiro Cockpit Command (24f)',
      black_knights_miracle_cape: 'Black Knights Miracle Cape (24f)',
      checkmate_king_piece: 'Checkmate King Chess Piece (24f)',
      absolute_defense_shield: 'Shinkiro Absolute Defense Prism (24f)',
      theatrical_zero_laugh: 'Theatrical Zero Mastermind Laugh (24f)',
      ashford_strategist_tea: 'Ashford Strategist Earl Grey Tea (24f)',
      duo_kallen_zero_knight_oath: 'Duo: Kallen × Zero Knight Oath (24f)',
      duo_kallen_zero_tactical_sortie: 'Duo: Kallen × Zero Tactical Sortie (24f)',
      duo_cc_zero_geass_contract: 'Duo: C.C. × Zero Geass Contract (24f)',
      duo_cc_zero_pizza_banter: 'Duo: C.C. × Lelouch Pizza & Tea Banter (24f)',
      duo_kallen_cc_pizza_tussle: 'Duo: Kallen × C.C. Cheese-kun & Pizza Tussle (24f)',
      duo_kallen_cc_crimson_witch_sortie: 'Duo: Kallen × C.C. Crimson & Witch Sortie (24f)',
      trio_black_knights_command: 'Trio: Black Knights Zero Command Stage (24f)',
      trio_ashford_pizza_party: 'Trio: Ashford Pizza & Tea Hangout (24f)',
      trio_geass_miracle_finale: 'Trio: Geass Miracle Airborne Finale (24f)',
      snow_day_custom: 'Orbi: Snow Day Flurry',
      hello: 'Orbi: Friendly Wave',
      cry: 'Orbi: Raincloud Pout',
      orbi_snow_day_play: 'Orbi Twins: Snow Day Flurry',
      orbi_binary_orbit: 'Orbi Twins: Binary Orbit Dance',
      orbi_confetti_cheer: 'Orbi Twins: Confetti Sync Cheer',
      orbi_raincloud_comfort: 'Orbi Twins: Raincloud Comfort',
      orbi_sync_dash: 'Orbi Twins: Twin Turbo Dash',
      orbi_cozy_nap: 'Orbi Twins: Twin Stargaze Nap'
    };
    this.xmlActionOptions = [
      'Stand',
      'Walk',
      'Run',
      'Dash',
      'Creep',
      'Sit',
      'SitAndLookUp',
      'SitAndLookAtMouse',
      'SitAndSpinHeadAction',
      'SitWithLegsUp',
      'SitWithLegsDown',
      'SitAndDangleLegs',
      'Sprawl',
      'GrabCeiling',
      'ClimbCeiling',
      'GrabWall',
      'ClimbWall',
      'ClimbWallFast',
      'Jumping',
      'Falling',
      'Bouncing',
      'Tripping',
      'PullUpShimeji',
      'SplitIntoTwo',
      'HoldOntoWall',
      'ClimbAlongWall',
      'ClimbAlongCeiling',
      'SitWhileDanglingLegs',
      'ChaseMouse',
      'SitAndSpinHead'
    ];
    this.activeCasingId = (this.app && this.app.activeCasingId) || 'alcove';
  }

  setCasing(casingId) {
    this.activeCasingId = casingId || 'alcove';
    const stageMascot = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('stageMascot')
      : null;
    if (stageMascot) {
      const allCasingClasses = ['casing-alcove', 'casing-bubble', 'casing-monolith', 'casing-holo', 'casing-crystal'];
      if (stageMascot.classList && typeof stageMascot.classList.remove === 'function') {
        allCasingClasses.forEach(cls => stageMascot.classList.remove(cls));
        if (this.activeCasingId && this.activeCasingId !== 'adaptive') {
          stageMascot.classList.add(`casing-${this.activeCasingId}`);
        }
      }
      if (typeof stageMascot.setAttribute === 'function') {
        stageMascot.setAttribute('data-casing', (this.activeCasingId && this.activeCasingId !== 'adaptive') ? this.activeCasingId : 'adaptive');
      }

      const pedestalDisc = stageMascot.querySelector ? stageMascot.querySelector('.pedestal-disc') : null;
      const groundShadow = stageMascot.querySelector ? stageMascot.querySelector('.ground-shadow') : null;
      if (pedestalDisc) {
        pedestalDisc.className = `pedestal-disc pedestal-${this.activeCasingId}`;
      }
      if (groundShadow) {
        groundShadow.className = `ground-shadow ground-shadow-${this.activeCasingId}`;
      }
    }
  }

  updateCasing(casingId) {
    this.setCasing(casingId);
  }

  getActionHoldDurationMs(actionName, shellOverride = null) {
    const shell = shellOverride || (this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null);
    const PhysicsCls = (typeof ShimejiPhysicsEngine !== 'undefined')
      ? ShimejiPhysicsEngine
      : (typeof require !== 'undefined' ? require('../physics/shimeji_engine.js').ShimejiPhysicsEngine : null);
    if (PhysicsCls && typeof PhysicsCls.getCustomActionHoldDurationMs === 'function') {
      return PhysicsCls.getCustomActionHoldDurationMs(actionName, shell);
    }
    return 4500;
  }

  _stateLabel(state, shell = this.app?.getCurrentShell?.()) {
    if (StageLibrary.usesClassicClips(shell)) {
      if (state === 'special') return shell.assetDir === 'aria' ? 'Special' : 'Snow Day Magic';
      if (state === 'crawl') return 'Floor crawl';
      if (state === 'jump') return 'Jump';
      if (state === 'resting') return 'Idle';
      if (!this.stateLabels[state]) return state.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
    }
    if (!shell?.capabilities?.clips) return this.stateLabels[state] || state;
    const label = typeof packActionLabel === 'function' ? packActionLabel : require('../data.js').packActionLabel;
    if (state === 'special' && shell.special_action_id) return label(shell.special_action_id, shell);
    return label(state, shell);
  }

  _getCharacterCustomActions(shell) {
    if (shell && shell.capabilities && shell.capabilities.clips) {
      const names = typeof getPackActionNames === 'function' ? getPackActionNames : require('../data.js').getPackActionNames;
      return names(shell).filter(id => id !== 'idle' && id !== shell.special_action_id && !this.states.includes(id));
    }
    if (['ghostshell', 'ghostshell_ghost', 'aria'].includes(shell?.assetDir)) {
      return StageLibrary.keys(shell).filter(id => id !== 'idle' && !this.states.includes(id));
    }
    const coupleActions = [
      'couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball',
      'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'
    ];
    if (!shell) return [];
    if (
      shell.assetDir === 'rei_ayanami_24fps' ||
      shell.id === 'rei_ayanami_24fps_shimeji' ||
      shell.id === 'rei_ayanami_24fps' ||
      shell.id === 'rei_ayanami' ||
      shell.id === 'rei'
    ) {
      return [
        'eva_entry_plug_boarding', 'eva_unit00_launch', 'at_field_barrier',
        'lance_of_longinus_throw', 'lcl_synchro_calibration',
        'gendos_glasses_memory', 'rei_warm_smile', 'moonlight_zero_g_float'
      ];
    }
    if (
      shell.assetDir === 'antigravity_witch_24fps' ||
      shell.id === 'antigravity_witch_24fps_shimeji' ||
      shell.id === 'antigravity_witch_24fps' ||
      shell.id === 'antigravity_witch' ||
      shell.id === 'android_witch' ||
      shell.id === 'ag_witch'
    ) {
      return [
        'blow_hex_kiss', 'teasing_beckon_sway', 'hex_sigil_cast',
        'zero_g_hover_wand', 'holo_cauldron_brew', 'cyber_cat_familiar',
        'antigravity_snap_float', 'flirty_hair_flip', 'android_overheat_blush',
        'grand_arcana_ritual'
      ];
    }
    if (
      shell.assetDir === 'yor_forger_24fps' ||
      shell.id === 'yor_forger_24fps_shimeji' ||
      shell.id === 'yor_forger_24fps' ||
      shell.id === 'yor_forger' ||
      shell.id === 'yor' ||
      shell.id === 'thorn_princess'
    ) {
      return [
        'velvet_blown_kiss', 'come_hither_beckon', 'crimson_skirt_tease',
        'golden_stiletto_twirl', 'tipsy_wine_swirl', 'halter_strap_tease',
        'sidelock_hair_twirl', 'thigh_garter_adjust', 'flustered_shy_blush',
        'thorn_princess_stiletto_dance'
      ];
    }
    if (
      shell.assetDir === 'raven_24fps' ||
      shell.id === 'raven_24fps_shimeji' ||
      shell.id === 'raven_24fps' ||
      shell.id === 'raven' ||
      shell.id === 'dc_raven' ||
      shell.id === 'rachel_roth'
    ) {
      return [
        'shadow_blown_kiss', 'seductive_cape_tease', 'come_hither_finger_curl',
        'over_shoulder_arch_wink', 'floating_leg_cross_lounge', 'azarath_soul_levitate',
        'dark_raven_familiar', 'grimoire_tease_read', 'shadow_ribbon_beckon',
        'trigon_empathetic_blush'
      ];
    }
    if (
      shell.assetDir === 'yoruichi_24fps' ||
      shell.id === 'yoruichi_24fps_shimeji' ||
      shell.id === 'yoruichi_24fps' ||
      shell.id === 'yoruichi' ||
      shell.id === 'yoruichi_shihoin' ||
      shell.id === 'shihoin'
    ) {
      return [
        'seductive_beckon_wink', 'blown_thunder_kiss', 'cat_stretch_arch',
        'ponytail_swish_charm', 'black_cat_morph_tease', 'shunko_raijin_aura',
        'raiju_senkei_thunder_cat', 'shunpo_afterimage_tease', 'sakura_sake_cup_tease',
        'shihoin_crest_ritual'
      ];
    }
    if (
      shell.assetDir === 'zero_two_plugsuit_12fps' ||
      shell.id === 'zero_two_plugsuit_12fps_shimeji' ||
      shell.id === 'zero_two_plugsuit_12fps' ||
      shell.id === 'zero_two_plugsuit' ||
      shell.id === 'zero_two_combat_suit' ||
      shell.id === 'zero_two_suit' ||
      shell.id === 'code_002' ||
      shell.id === '002_plugsuit'
    ) {
      return [
        'darling_beckon_wink', 'honey_lollipop_kiss', 'pistil_cockpit_arch',
        'horn_tap_hair_sway', 'jian_wings_embrace', 'strelizia_stampede_awakening',
        'klaxosaur_horn_overdrive', 'strelizia_thruster_glide', 'honey_jar_drizzle_tease',
        'xx_storybook_oath'
      ];
    }
    if (
      shell.assetDir === 'lucy_24fps' ||
      shell.assetDir === 'lucy_lounge_12fps' ||
      shell.id === 'lucy_24fps_shimeji' ||
      shell.id === 'lucy_lounge_12fps_shimeji' ||
      shell.id === 'lucy_lounge_12fps' ||
      shell.id === 'lucy_12fps' ||
      shell.id === 'lucy_lounge' ||
      shell.id === 'lucy_24fps' ||
      shell.id === 'lucy' ||
      shell.id === 'lucyna' ||
      shell.id === 'edgerunner_lucy' ||
      shell.id === 'cyberpunk_lucy'
    ) {
      return [
        'monowire_whip_slash', 'quickhack_breach_protocol', 'lunar_moon_gaze',
        'ice_bath_netrun', 'arasaka_ice_shatter', 'holo_smoke_exhale',
        'flirty_visor_wink', 'sandevistan_ghost_blur', 'moon_rover_holo',
        'edgerunner_lunar_finale'
      ];
    }
    if (
      shell.assetDir === 'kallen_24fps' ||
      shell.id === 'kallen_24fps_shimeji' ||
      shell.id === 'kallen_24fps' ||
      shell.id === 'kallen_kozuki' ||
      shell.id === 'kallen_stadtfeld' ||
      shell.id === 'kallen' ||
      shell.id === 'guren'
    ) {
      return [
        'guren_cockpit_boarding', 'radiant_wave_surger', 'guren_seiten_wings',
        'slash_harken_anchor', 'black_knights_salute', 'ashford_tsundere_blush',
        'knife_cqc_stance', 'victory_peace_wink',
        'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
        'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale'
      ];
    }
    if (
      shell.assetDir === 'cc_24fps' ||
      shell.id === 'cc_24fps_shimeji' ||
      shell.id === 'cc_24fps' ||
      shell.id === 'c_c' ||
      shell.id === 'cc' ||
      shell.id === 'c.c.'
    ) {
      return [
        'pizza_hut_feast_box', 'cheese_kun_cuddle', 'geass_contract_sigil',
        'zero_disguise_cape', 'thought_elevator_float', 'immortal_witch_tease',
        'akasha_sword_prayer', 'empress_hair_sway',
        'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
        'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale'
      ];
    }
    if (
      shell.assetDir === 'zero_lelouch_24fps' ||
      shell.id === 'zero_lelouch_24fps_shimeji' ||
      shell.id === 'zero_lelouch_24fps' ||
      shell.id === 'zero_lelouch' ||
      shell.id === 'lelouch' ||
      shell.id === 'zero'
    ) {
      return [
        'geass_absolute_command', 'zero_mask_reveal', 'shinkiro_cockpit_command',
        'black_knights_miracle_cape', 'checkmate_king_piece', 'absolute_defense_shield',
        'theatrical_zero_laugh', 'ashford_strategist_tea',
        'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
        'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
        'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale'
      ];
    }
    if (
      shell.assetDir === 'luffy_24fps' ||
      shell.assetDir === 'luffy_gear5_24fps' ||
      shell.id === 'luffy_24fps_shimeji' ||
      shell.id === 'luffy_gear5_24fps_shimeji' ||
      shell.id === 'luffy_24fps' ||
      shell.id === 'luffy_gear5_24fps' ||
      shell.id === 'gear5_luffy_24fps' ||
      shell.id === 'luffy_gear5'
    ) {
      return [
        'gear_5_transform', 'gomu_gomu_pistol', 'gomu_gomu_gatling',
        'conquerors_haki', 'straw_hat_tip', 'drums_of_liberation',
        'bajrang_dawn_punch', 'pirate_banquet_toast'
      ];
    }
    if (shell.assetDir === 'antigravity_ta_24fps' || shell.id === 'antigravity_ta_24fps_shimeji') {
      return [
        'zero_g_singularity', 'overall_strap_tease', 'blown_kiss_heart',
        'tsundere_hmph_pout', 'chalkboard_pointer_tease', 'desk_lean_beckon',
        'ponytail_tie_charm', 'antigravity_leg_cross', 'espresso_boba_sip',
        'secret_love_note', 'halo_spin_overload', 'cyber_collar_whisper',
        'a_plus_star_stamp'
      ];
    }
    if (shell.assetDir === 'draco_24fps' || shell.id === 'draco_24fps_shimeji') {
      return [
        'pout_sneer', 'potions_brew', 'broom_flight',
        'origami_crane', 'green_apple', 'malfoy_badge',
        'protego_shield', 'lumos_maxima', 'wingardium_leviosa',
        'rictusempra_charm', 'glacius_freeze', 'incendio_dragonfire',
        'slytherin_tea_sip', 'spellbook_study', 'white_ferret_bounce', 'silver_mirror_primp',
        ...coupleActions
      ];
    }
    if (shell.assetDir === 'draco' || shell.id === 'draco_shimeji') {
      return [
        'pout_sneer', 'potions_brew', 'broom_flight',
        'origami_crane', 'green_apple', 'malfoy_badge',
        ...coupleActions
      ];
    }
    if (shell.assetDir === 'harry' || shell.id === 'harry_shimeji') {
      return [
        'golden_snitch', 'expecto_patronum', 'firebolt_flight',
        'hedwig_post', 'marauders_map', 'treacle_tart',
        ...coupleActions
      ];
    }
    if (shell.assetDir === 'kaori' || shell.id === 'kaori_shimeji') {
      return [
        'koi_spirit_summon', 'paper_lantern', 'kitsune_mask',
        'taiyaki_treat', 'sensu_fan_dance', 'koi_cloud_ride',
        'shamisen_riff', 'ramen_slurp', 'omikuji_fortune', 'twin_koi_vortex',
        'hanabi_sparkler', 'origami_koi_flock', 'kitsune_fire_tails', 'torii_ripple_leap'
      ];
    }
    if (shell.assetDir === 'orbi_pink' || shell.assetDir === 'orbi_navy' || shell.id === 'orbi_pink_shimeji' || shell.id === 'orbi_navy_shimeji') {
      return [
        ...StageLibrary.keys(shell).filter(id => id !== 'idle' && !this.states.includes(id)),
        'orbi_snow_day_play', 'orbi_binary_orbit', 'orbi_confetti_cheer',
        'orbi_raincloud_comfort', 'orbi_sync_dash', 'orbi_cozy_nap'
      ];
    }
    if (shell.assetDir === 'korra' || shell.id === 'korra_shimeji') {
      return [
        'four_elements', 'water_vortex', 'fire_daggers', 'earth_boulder_toss',
        'air_scooter', 'sea_prune_noodles', 'spirit_portal', 'raava_avatar_spiral'
      ];
    }
    if (shell.assetDir === 'knight' || shell.id === 'knight_shimeji' || shell.id === 'knight' || shell.id === 'retro_knight') {
      return [
        'shield_guard', 'halberd_thrust', 'royal_salute', 'campfire_rest'
      ];
    }
    return [];
  }

  _getAllCustomActions() {
    return new Set([
      'pout_sneer', 'potions_brew', 'broom_flight', 'origami_crane', 'green_apple', 'malfoy_badge',
      'protego_shield', 'lumos_maxima', 'wingardium_leviosa', 'rictusempra_charm', 'glacius_freeze',
      'incendio_dragonfire', 'slytherin_tea_sip', 'spellbook_study', 'white_ferret_bounce', 'silver_mirror_primp',
      'golden_snitch', 'expecto_patronum', 'firebolt_flight', 'hedwig_post', 'marauders_map', 'treacle_tart',
      'koi_spirit_summon', 'paper_lantern', 'kitsune_mask', 'taiyaki_treat', 'sensu_fan_dance', 'koi_cloud_ride',
      'shamisen_riff', 'ramen_slurp', 'omikuji_fortune', 'twin_koi_vortex', 'hanabi_sparkler', 'origami_koi_flock', 'kitsune_fire_tails', 'torii_ripple_leap',
      'four_elements', 'water_vortex', 'fire_daggers', 'earth_boulder_toss', 'air_scooter', 'sea_prune_noodles', 'spirit_portal', 'raava_avatar_spiral',
      'shield_guard', 'halberd_thrust', 'royal_salute', 'campfire_rest',
      'zero_g_singularity', 'overall_strap_tease', 'blown_kiss_heart', 'tsundere_hmph_pout',
      'chalkboard_pointer_tease', 'desk_lean_beckon', 'ponytail_tie_charm', 'antigravity_leg_cross',
      'espresso_boba_sip', 'secret_love_note', 'halo_spin_overload', 'cyber_collar_whisper', 'a_plus_star_stamp',
      'gear_5_transform', 'gomu_gomu_pistol', 'gomu_gomu_gatling', 'conquerors_haki',
      'straw_hat_tip', 'drums_of_liberation', 'bajrang_dawn_punch', 'pirate_banquet_toast',
      'eva_entry_plug_boarding', 'eva_unit00_launch', 'at_field_barrier', 'lance_of_longinus_throw',
      'lcl_synchro_calibration', 'gendos_glasses_memory', 'rei_warm_smile', 'moonlight_zero_g_float',
      'blow_hex_kiss', 'teasing_beckon_sway', 'hex_sigil_cast', 'zero_g_hover_wand',
      'holo_cauldron_brew', 'cyber_cat_familiar', 'antigravity_snap_float',
      'flirty_hair_flip', 'android_overheat_blush', 'grand_arcana_ritual',
      'velvet_blown_kiss', 'come_hither_beckon', 'crimson_skirt_tease', 'golden_stiletto_twirl',
      'tipsy_wine_swirl', 'halter_strap_tease', 'sidelock_hair_twirl', 'thigh_garter_adjust',
      'flustered_shy_blush', 'thorn_princess_stiletto_dance',
      'shadow_blown_kiss', 'seductive_cape_tease', 'come_hither_finger_curl', 'over_shoulder_arch_wink',
      'floating_leg_cross_lounge', 'azarath_soul_levitate', 'dark_raven_familiar', 'grimoire_tease_read',
      'shadow_ribbon_beckon', 'trigon_empathetic_blush',
      'seductive_beckon_wink', 'blown_thunder_kiss', 'cat_stretch_arch', 'ponytail_swish_charm',
      'black_cat_morph_tease', 'shunko_raijin_aura', 'raiju_senkei_thunder_cat',
      'shunpo_afterimage_tease', 'sakura_sake_cup_tease', 'shihoin_crest_ritual',
      'darling_beckon_wink', 'honey_lollipop_kiss', 'pistil_cockpit_arch', 'horn_tap_hair_sway',
      'jian_wings_embrace', 'strelizia_stampede_awakening', 'klaxosaur_horn_overdrive',
      'strelizia_thruster_glide', 'honey_jar_drizzle_tease', 'xx_storybook_oath',
      'monowire_whip_slash', 'quickhack_breach_protocol', 'lunar_moon_gaze', 'ice_bath_netrun',
      'arasaka_ice_shatter', 'holo_smoke_exhale', 'flirty_visor_wink', 'sandevistan_ghost_blur',
      'moon_rover_holo', 'edgerunner_lunar_finale',
      'guren_cockpit_boarding', 'radiant_wave_surger', 'guren_seiten_wings', 'slash_harken_anchor',
      'black_knights_salute', 'ashford_tsundere_blush', 'knife_cqc_stance', 'victory_peace_wink',
      'pizza_hut_feast_box', 'cheese_kun_cuddle', 'geass_contract_sigil', 'zero_disguise_cape',
      'thought_elevator_float', 'immortal_witch_tease', 'akasha_sword_prayer', 'empress_hair_sway',
      'geass_absolute_command', 'zero_mask_reveal', 'shinkiro_cockpit_command', 'black_knights_miracle_cape',
      'checkmate_king_piece', 'absolute_defense_shield', 'theatrical_zero_laugh', 'ashford_strategist_tea',
      'duo_kallen_zero_knight_oath', 'duo_kallen_zero_tactical_sortie',
      'duo_cc_zero_geass_contract', 'duo_cc_zero_pizza_banter',
      'duo_kallen_cc_pizza_tussle', 'duo_kallen_cc_crimson_witch_sortie',
      'trio_black_knights_command', 'trio_ashford_pizza_party', 'trio_geass_miracle_finale',
      'snow_day_custom', 'hello', 'cry',
      'orbi_snow_day_play', 'orbi_binary_orbit', 'orbi_confetti_cheer',
      'orbi_raincloud_comfort', 'orbi_sync_dash', 'orbi_cozy_nap',
      'couple_bump', 'couple_flirt', 'couple_scarf', 'couple_ask_ball', 'couple_dance', 'couple_sit_together', 'couple_cuddle', 'couple_kiss'
    ]);
  }

  _buildStateOptionsHtml(curShell) {
    const charCustomActions = this._getCharacterCustomActions(curShell);

    const standardOptions = this.states.map(st => `
      <option value="${st}" ${st === this.currentState ? 'selected' : ''}>${this._stateLabel(st, curShell)}</option>
    `).join('');

    const charCustomOptions = charCustomActions.map(act => `
      <option value="${act}" ${act === this.currentState ? 'selected' : ''}>${this._stateLabel(act, curShell)}</option>
    `).join('');

    const xmlOptions = (curShell?.capabilities?.clips ? [] : this.xmlActionOptions).map(act => `
      <option value="${act}" ${act === this.currentState ? 'selected' : ''}>${act}</option>
    `).join('');

    const customOption = (!this.states.includes(this.currentState) && !charCustomActions.includes(this.currentState) && !this.xmlActionOptions.includes(this.currentState))
      ? `<option value="${this.currentState}" selected>${this.currentState}</option>`
      : '';

    return `
      <optgroup label="Standard States">
        ${standardOptions}
      </optgroup>
      ${charCustomActions.length > 0 ? `<optgroup label="${curShell?.capabilities?.clips ? 'Pack animations' : 'Character & Couple Actions'}">${charCustomOptions}</optgroup>` : ''}
      ${xmlOptions ? `<optgroup label="Shimeji-ee XML Actions">${xmlOptions}</optgroup>` : ''}
      ${customOption}
    `;
  }

  _actionChoices(shell) {
    const items = [];
    const forms = shell?.capabilities?.motion?.forms;
    if (forms && !globalThis.Growth?.get(shell)) {
      const named = StageForms.namedPackForm(shell);
      const selected = StageForms.packForm(shell);
      const detail = named || globalThis.Growth?.eligible(shell) ? 'Form' : 'Evolution';
      for (const age of named ? Object.keys(named.labels) : StageForms.evolutionStages) {
        if (age !== 'adolescent' && !forms[age]) continue;
        items.push({
          key: 'form:' + age, form: age, detail, current: selected === age,
          label: named?.labels[age] || age[0].toUpperCase() + age.slice(1)
        });
      }
    }

    // Show the same opening and signature sequence as the card, but retain
    // the stage's special/resting IDs for desktop playback and hold timers.
    const performance = shell?.capabilities?.clips && StageForms.packPerformance(shell);
    const states = new Set([...this.states, ...this._getCharacterCustomActions(shell)]);
    const add = key => {
      if (states.delete(key)) items.push({key, label: this._stateLabel(key, shell)});
    };
    add('resting');
    if (performance) {
      add('special');
      const film = performance.opening;
      if (film && shell.capabilities.hasOpening && shell.capabilities.clips[performance.signature]) {
        items.push({key: film.key, label: film.title, film});
      }
      for (const key of performance.featured) add(key);
    }
    for (const key of states) add(key);
    // Manifest packs already enumerate their drawings. Legacy XML commands
    // have no XML player in these packs and would silently show Idle.
    if (shell?.capabilities?.clips) return items;
    for (const key of this.xmlActionOptions) {
      items.push({key, label: key.replace(/([a-z])([A-Z])/g, '$1 $2'), detail: 'XML'});
    }
    return items;
  }

  _chooseAction({key, form}) {
    const shell = this.app.getCurrentShell();
    if (!form) {
      if (key !== 'resting') globalThis.Growth?.earn(shell, 'play');
      this.setState(key);
      return;
    }
    const selected = StageForms.packForm(shell, form);
    if (shell.capabilities?.motion?.transformations && selected === form) {
      const clip = shell.capabilities.clips.theme_transform;
      if (selected === 'adolescent') this.setState('resting', { autoReturnToIdle: false });
      else this.setState('theme_transform', { actionHoldDelayMs: shell.capabilities.motion.durations[clip] });
      this.app.header?.update();
    } else if (StageForms.namedPackForm(shell)) {
      // Named outfits keep the current action, including a live desktop action.
      this.update();
      this.app.header?.update();
    } else {
      this.setState('resting', { autoReturnToIdle: false });
    }
    this.app.wardrobe?.updateGrid?.();
  }

  _isStripAvatarUrl(srcUrl) {
    return Boolean(srcUrl && String(srcUrl).includes('/sheets/') && String(srcUrl).endsWith('_strip.png'));
  }

  _is12FpsStripAvatarUrl(srcUrl, shell) {
    return this._getStripFpsForAvatarUrl(srcUrl, shell) === 12;
  }

  _getStripFpsForAvatarUrl(srcUrl, shell) {
    const normUrl = srcUrl ? String(srcUrl) : '';
    if (!this._isStripAvatarUrl(normUrl)) return 0;
    const getFpsFn = (typeof getStripFrameCount !== 'undefined')
      ? getStripFrameCount
      : (typeof require !== 'undefined' && typeof require('../data.js').getStripFrameCount === 'function'
          ? require('../data.js').getStripFrameCount
          : null);
    if (getFpsFn) {
      return getFpsFn(shell, normUrl);
    }
    return (
      normUrl.includes('/lucy_lounge_12fps/sheets/') ||
      (shell && (shell.fps === 12 || shell.assetDir === 'lucy_lounge_12fps'))
    ) ? 12 : 24;
  }

  _getSafeFallbackAvatar(shell) {
    if (shell && shell.assetDir) {
      return `${this._resolveAssetBasePath(shell)}/idle.gif`;
    }
    return (shell && shell.avatar) || '../../../assets/characters/ghostshell/preview.png';
  }

  _bindSafeMascotErrorFallback(imgEl, shell) {
    if (!imgEl) return;
    const fallbackSrc = this._getSafeFallbackAvatar(shell);
    imgEl.onerror = () => {
      imgEl.onerror = null;
      if (imgEl.classList && typeof imgEl.classList.remove === 'function') {
        imgEl.classList.remove(
          'sprite-strip-24fps', 'sprite-strip-24fps-alt',
          'sprite-strip-12fps', 'sprite-strip-12fps-alt',
          'sprite-strip-10fps', 'sprite-strip-10fps-alt',
          'sprite-strip-8fps', 'sprite-strip-8fps-alt'
        );
      }
      if (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function') {
        const ticker = window.getSharedSpriteStripTicker();
        if (ticker) ticker.releaseElement(imgEl);
      }
      this._lastMascotStripUrl = null;
      if (fallbackSrc && imgEl.src !== fallbackSrc) {
        imgEl.src = fallbackSrc;
      }
    };
  }

  // Legacy XML shells store a timed sequence of complete drawings. The
  // first pose is the initial image, not the entire preview.
  _syncPosePreview(img, src) {
    clearTimeout(this._poseTimer);
    this._poseTimer = null;
    if (!img || !/\/shime\d+\.png$/.test(src) || !this.xmlActionOptions.includes(this.currentState) ||
        globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const schema = typeof ShimejiActionSchema !== 'undefined'
      ? ShimejiActionSchema : require('../physics/shimeji_action_schema.js');
    const poses = schema.resolveActionChain(this.currentState).flatMap(step => step.poses || []);
    if (poses.length < 2) return;
    const base = src.slice(0, src.lastIndexOf('/') + 1);
    let index = 0;
    const advance = () => {
      if (!img.isConnected || img.getAttribute('src') !== base + poses[index].image) {
        this._poseTimer = null;
        return;
      }
      index = (index + 1) % poses.length;
      img.src = base + poses[index].image;
      this._poseTimer = setTimeout(advance, poses[index].duration * 1000 / 60);
    };
    this._poseTimer = setTimeout(advance, poses[0].duration * 1000 / 60);
  }

  _syncMascotStripClass(imgEl, srcUrl) {
    this._syncPosePreview(imgEl, srcUrl);
    if (!imgEl || !imgEl.classList || typeof imgEl.classList.toggle !== 'function') return;
    const normUrl = srcUrl ? String(srcUrl) : '';
    const curShell = this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null;
    const stripFps = this._getStripFpsForAvatarUrl(normUrl, curShell);
    for (const tier of [24, 12, 10, 8]) {
      const active = stripFps === tier;
      imgEl.classList.toggle(`sprite-strip-${tier}fps`, active);
      if (!active && typeof imgEl.classList.remove === 'function') {
        imgEl.classList.remove(`sprite-strip-${tier}fps-alt`);
      }
    }
    const ticker = (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function')
      ? window.getSharedSpriteStripTicker()
      : null;
    if (stripFps > 0) {
      const altCls = `sprite-strip-${stripFps}fps-alt`;
      if (this._lastMascotStripUrl && this._lastMascotStripUrl !== normUrl) {
        const curAlt = typeof imgEl.classList.contains === 'function'
          ? imgEl.classList.contains(altCls)
          : Boolean(this._mascotStripAltPhase);
        const nextAlt = !curAlt;
        this._mascotStripAltPhase = nextAlt;
        imgEl.classList.toggle(altCls, nextAlt);
      }
      this._lastMascotStripUrl = normUrl;
      if (ticker) ticker.registerElement(imgEl, { fps: stripFps });
    } else {
      this._lastMascotStripUrl = null;
      this._mascotStripAltPhase = false;
      if (ticker) ticker.releaseElement(imgEl);
    }
    this._bindSafeMascotErrorFallback(imgEl, curShell);
  }

  _getShellCardInfo(shell) {
    const card = this.app?.cardStore?.getCard?.(shell) || {
      displayName: shell?.name,
      quote: shell?.quote || 'Ready when you are!'
    };
    return { ...card, fullName: card.displayName || shell.name, displayName: StageLibrary.shortTitle(shell, card) };
  }

  _syncVariants(shell) {
    const trigger = this.container?.querySelector?.('#stageChooseVariant');
    if (!trigger) return;
    const menu = this.container.querySelector('#stageVariants');
    const list = menu.querySelector('.stage-variant-options');
    // Keep the family's catalog order, independent of filters or previews in
    // the collection. GhostShell and Ghost are also reversible counterparts.
    const family = StageVariants.key(shell.id);
    const members = (this.app.companions || []).filter(item =>
      (StageVariants.key(item.id) === family || item.id === shell.transformsTo) &&
      (item.id === shell.id || typeof isCompanionAssetAvailable !== 'function' || isCompanionAssetAvailable(item)));
    if (!members.some(item => item.id === shell.id)) members.push(shell);
    const options = StageVariants.group(members).flatMap(group => group.members).flatMap(item => {
      const current = item.id === shell.id;
      const form = StageForms.namedPackForm(item);
      if (form && !form.switchOnly) return Object.entries(form.labels).map(([age, name]) =>
        ({ item, name, age, active: current && age === form.selected }));
      const name = StageVariants.lookup(item.id)?.style || StageLibrary.shortTitle(item);
      const portraitForm = form?.switchOnly ? 'adolescent' : undefined;
      return [{ item, name, active: current, portraitForm }];
    });
    const signature = options.map(o => [o.item.id, o.age, o.active].join('/')).join('|');
    if (menu.dataset.styles === signature) return;
    menu.dataset.styles = signature;
    if (menu.matches(':popover-open')) menu.hidePopover();
    list.replaceChildren();
    trigger.disabled = options.length < 2;
    const active = options.find(o => o.active);
    trigger.title = trigger.disabled ? 'No other variations installed' : 'Change variation';
    trigger.setAttribute('aria-label', trigger.disabled ? trigger.title : 'Change variation, ' + active.name);

    menu.onbeforetoggle = event => {
      if (event.newState !== 'open' || list.childElementCount) return;
      for (const { item, name, age, active, portraitForm = age } of options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'menuitemradio');
        button.setAttribute('aria-checked', String(active));
        button.tabIndex = active ? 0 : -1;
        button.autofocus = active;
        const thumb = new Image();
        thumb.alt = '';
        thumb.src = portraitForm
          ? this._resolveAssetBasePath(item) + '/' + StageForms.packArtwork(item, 'idle.gif', portraitForm)
          : this._getAvatarForState(item, 'resting');
        button.append(thumb, name);
        if (active) button.insertAdjacentHTML('beforeend', HudIcons.renderHudIcon('check', 16));
        button.onclick = () => {
          menu.hidePopover();
          if (!active) {
            if (item.id === shell.id && age && item.capabilities?.motion?.transformations) {
              this._chooseAction({ form: age });
            } else {
              if (age) StageForms.packForm(item, age);
              this.app.selectShell(item.id);
              if (age) this.app.wardrobe?.updateGrid?.();
            }
          }
          trigger.focus({ preventScroll: true });
        };
        list.append(button);
      }
    };
  }

  _isCurrentShellDeployed(shell) {
    if (!this.app || !shell) return false;
    if (typeof this.app.isShellDeployed === 'function') {
      return Boolean(this.app.isShellDeployed(shell.id));
    }
    if (this.app.deployedShells && typeof this.app.deployedShells.has === 'function') {
      return this.app.deployedShells.has(shell.id);
    }
    return Boolean(this.app.isDeployed);
  }

  _isSoloPedestalDeparted(shell) {
    if (!this.app || !shell) return false;
    const swarmMode = Boolean(this.app.swarmMode || this.app.isSwarmActive);
    return !swarmMode && this._isCurrentShellDeployed(shell);
  }

  _ensureSwarmSandbox() {
    if (this.swarmSandbox) return this.swarmSandbox;
    const SandboxCls = (typeof StageSwarmSandbox !== 'undefined')
      ? StageSwarmSandbox
      : (typeof require !== 'undefined' ? require('../physics/stage_swarm_sandbox.js').StageSwarmSandbox : null);
    if (!SandboxCls) return null;

    this.swarmSandbox = new SandboxCls(null, {
      sizes: this.app?.shellSizes,
      nameOf: StageCrewView.nameOf,
      getShellById: (id) => {
        if (this.app && Array.isArray(this.app.companions)) {
          const hit = this.app.companions.find(c => c.id === id);
          if (hit) return hit;
        }
        if (typeof findCompanion === 'function') return findCompanion(id);
        if (typeof require !== 'undefined') {
          const dataMod = require('../data.js');
          if (dataMod && typeof dataMod.findCompanion === 'function') {
            return dataMod.findCompanion(id);
          }
        }
        return this.app ? this.app.getCurrentShell() : null;
      },
      getSpriteForState: (shell, st) => {
        if (!shell || !shell.assetDir) {
          const fallback = this._getSafeFallbackAvatar(shell);
          return { url: fallback, is24FpsStrip: false, is12FpsStrip: false };
        }
        const dir = this._resolveAssetBasePath(shell);
        const usesStrips = (typeof uses24FpsSpriteStrips !== 'undefined')
          ? uses24FpsSpriteStrips(shell.assetDir)
          : (typeof require !== 'undefined' && typeof require('../data.js').uses24FpsSpriteStrips === 'function'
            ? require('../data.js').uses24FpsSpriteStrips(shell.assetDir)
            : false);

        if (usesStrips) {
          const stripMap = {
            walk: 'walk',
            idle: 'idle',
            sit: 'sit',
            climb: 'climb',
            ceiling: 'ceiling',
            crawl: 'crawl',
            jump: 'jump',
            fall: 'fall',
            landing: 'landing',
            cheer: 'cheer'
          };
          const stripAct = stripMap[st] || 'idle';
          const src = `${dir}/sheets/${stripAct}_strip.png`;
          const stripFps = this._getStripFpsForAvatarUrl(src, shell);
          return {
            url: src,
            stripFps,
            is24FpsStrip: stripFps === 24,
            is12FpsStrip: stripFps === 12,
            is10FpsStrip: stripFps === 10,
            is8FpsStrip: stripFps === 8
          };
        }

        let src;
        if (shell.capabilities?.clips?.idle) {
          src = this._getAvatarForState(shell, st);
        } else if (st === 'fall') {
          src = `${dir}/fall.gif`;
        } else if (st === 'sit') {
          src = `${dir}/sit.gif`;
        } else if (st === 'ceiling') {
          const usesFull = (typeof usesFull24FpsGifs !== 'undefined')
            ? usesFull24FpsGifs(shell.assetDir)
            : false;
          src = usesFull ? `${dir}/ceiling.gif` : `${dir}/crawl.gif`;
        } else if (st === 'crawl') {
          src = `${dir}/crawl.gif`;
        } else if (st === 'climb') {
          src = `${dir}/climb.gif`;
        } else if (st === 'idle') {
          src = this._getAvatarForState(shell, 'resting');
        } else {
          src = this._getAvatarForState(shell, st);
        }
        const stripFps = this._getStripFpsForAvatarUrl(src, shell);
        return {
          url: src,
          stripFps,
          is24FpsStrip: stripFps === 24,
          is12FpsStrip: stripFps === 12,
          is10FpsStrip: stripFps === 10,
          is8FpsStrip: stripFps === 8
        };
      },
      onSelectShell: (shellId) => {
        if (this.app && typeof this.app.selectShell === 'function') {
          this.app.selectShell(shellId);
        }
      }
    });
    return this.swarmSandbox;
  }

  _syncSwarmStage() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const singleView = document.getElementById('stageSingleView');
    const swarmView = document.getElementById('swarmStageView');
    const isSwarm = Boolean(this.app && this.app.swarmMode);

    if (singleView && singleView.classList) {
      singleView.classList.toggle('hidden', isSwarm);
    }
    if (swarmView && swarmView.classList) {
      swarmView.classList.toggle('hidden', !isSwarm);
    }
    if (this.container && this.container.classList) {
      this.container.classList.toggle('swarm-mode-active', isSwarm);
    }

    if (isSwarm && swarmView?.querySelector) {
      const sandbox = this._ensureSwarmSandbox();
      const arena = document.getElementById('swarmArena');
      if (!sandbox || !arena) return;
      if (sandbox.container !== arena) {
        sandbox.attach(arena);
        this.swarmView = StageCrewView.mount(this, swarmView);
      }
      const ids = this.app.deployedShells.size ? [...this.app.deployedShells] : this.app.getSwarmPreview();
      sandbox.syncShells(ids);
      this.swarmView.sync(ids);
    } else {
      this.swarmSandbox?.stop();
    }

    if (this.app && this.app.header && typeof this.app.header.update === 'function') {
      this.app.header.update();
    }
  }

  _formatShortPedestalLine(rawText) {
    let s = String(rawText == null ? '' : rawText).trim();
    if (!s) return 'Standing by on your desktop.';
    s = s.replace(/^["'“”]+|["'“”]+$/g, '').trim();
    // Strip trailing emoji clusters so embedded pedestal copy stays clean & minimal
    s = s.replace(/(?:\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D])+$/gu, '').trim();
    if (s.length <= 44) return s;

    // Prefer the first punchy sentence or clause when the source quote is multi-clause
    const clauseParts = s.split(/(?<=[.!?])\s+|\s+[—–]\s+|\.\.\.\s+/);
    if (clauseParts.length > 1 && clauseParts[0].trim().length >= 10) {
      s = clauseParts[0].trim();
    }
    s = s.replace(/(?:\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D])+$/gu, '').trim();
    if (s.length <= 46) return s;

    const cut = s.slice(0, 43);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > 18 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s~-]+$/, '')}…`;
  }

  _showPedestalQuote(bubble, line, shellChanged) {
    if (!shellChanged && bubble.textContent === line) return;
    if (!shellChanged || !bubble.replaceChildren || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      bubble.textContent = line;
      return;
    }

    // Lay out the complete line once. Replacing it on selection or a reply
    // also removes its animations, so a previous shell can't finish typing.
    const letters = document.createDocumentFragment();
    const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    let start = 0;
    for (const { segment } of graphemes.segment(line)) {
      const glyph = document.createElement('span');
      const dwell = /[.!?…]/u.test(segment) ? 145 : /[,—:]/u.test(segment) ? 85 : 29;
      glyph.textContent = segment;
      glyph.style.setProperty('--start', start + 'ms');
      glyph.style.setProperty('--dwell', dwell + 'ms');
      letters.append(glyph);
      start += dwell;
    }
    bubble.replaceChildren(letters);
  }

  _syncIdentity(shell, card) {
    this.characterZoom?.select(shell.id);
    if (typeof document === 'undefined') return;
    const shellChanged = this._shownShellId !== shell.id;
    if (shellChanged || this._isSoloPedestalDeparted(shell)) this._stopGreeting?.();
    this._shownShellId = shell.id;
    this._syncVariants(shell);
    const name = document.getElementById('stageShellName');
    const quote = document.getElementById('stageDialogueBubble');
    if (name) {
      name.textContent = card.displayName;
      name.title = 'View card · ' + card.fullName;
      name.onclick = () => this.app.wardrobe.inspectCard(shell);
    }
    if (quote) this._showPedestalQuote(quote, this._formatShortPedestalLine(card.quote || shell.quote), shellChanged);

    const dex = this.app.shelldex;
    if (!this.islands || !dex?.getHabitat) return;
    const { number, island } = dex.getHabitat(shell.id);
    document.getElementById('stageDexNumber').textContent = number ? `#${number}` : 'Pack';
    const arriving = shellChanged && this.app.currentTab === 'tab-stage' && !this.app.swarmMode;
    this.islands.sync(shell.id, island, dex.state, arriving);
  }

  _animate(element, frames, duration, easing = 'cubic-bezier(.2,.75,.35,1)') {
    // Keep the sprite ticker and any CSS strip animation running independently.
    if (!element.animate) return;
    element.getAnimations().find(animation => animation.id === 'stageFeedback')?.cancel();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    element.animate(frames, { id: 'stageFeedback', duration, easing });
  }

  render() {
    const curShell = this.app.getCurrentShell();
    const cardInfo = this._getShellCardInfo(curShell);
    const isSwarm = Boolean(this.app && this.app.swarmMode);
    if (this.container && this.container.classList) {
      this.container.classList.toggle('swarm-mode-active', isSwarm);
    }
    const avatarSrc = this._getAvatarForState(curShell, this.currentState);
    const stripFps = this._getStripFpsForAvatarUrl(avatarSrc, curShell);
    const stripCls = stripFps > 0 ? ` sprite-strip-${stripFps}fps` : '';
    const safeFallbackSrc = this._getSafeFallbackAvatar(curShell);
    const optionsHtml = this._buildStateOptionsHtml(curShell);
    this._lastMascotStripUrl = stripFps > 0 ? String(avatarSrc) : null;
    this._mascotStripAltPhase = false;

    const lightingEnabled = this._isShellLightingEnabled(curShell);

    this._stopGreeting?.();
    this.islands?.destroy();
    this.characterZoom?.destroy();
    this._actionPicker?.close();
    this.container.innerHTML = `
      <div class="stage-single-view ${isSwarm ? 'hidden' : ''}" id="stageSingleView">
        <div class="stage-pedestal-footer">
          <div class="stage-caption">
            <button type="button" class="stage-shell-title" id="stageShellName" aria-live="polite" aria-haspopup="dialog"></button>
            <div class="stage-location">
              <span id="stageDexNumber"></span>
              <span id="stageIslandName"></span>
            </div>
          </div>
          <div class="stage-message">
            <div class="stage-embedded-quote" id="stageDialogueBubble"></div>
          </div>

          <div class="stage-tray" role="group" aria-label="Shell controls">
            <div class="stage-action-picker">
              <button type="button" class="state-selector-pill" id="stageStatePill"
                      aria-expanded="false" aria-haspopup="listbox" title="Choose an animation">
                <span class="state-pill-sparkle" aria-hidden="true">
                  <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" data-shell-icon="sparkles">
                    <path d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z"/>
                  </svg>
                </span>
                <span class="state-pill-label" id="stageStateLabel">${this._stateLabel(this.currentState)}</span>
                <svg class="state-pill-arrow hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="chevronDown">
                  <path fill-rule="evenodd" d="M12.53 16.28a.75.75 0 0 1-1.06 0l-7.5-7.5a.75.75 0 0 1 1.06-1.06L12 14.69l6.97-6.97a.75.75 0 1 1 1.06 1.06l-7.5 7.5Z" clip-rule="evenodd"/>
                </svg>
              </button>
              <select class="state-selector-select" id="stageStateSelect" style="display: none;">
                ${optionsHtml}
              </select>
              <div class="pack-action-menu" id="stageCustomDropdown" hidden></div>
            </div>
            <button
              class="stage-charcard-icon-btn"
              id="btnStageCharCard"
              type="button"
              title="Edit Character Card"
              aria-label="Edit Character Card"
            >
              <svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="pencil">
                <path d="M12.085 6.5l5.415 5.415l-8.793 8.792a1 1 0 0 1 -.707 .293h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 .293 -.707zm5.406 -2.698a3.828 3.828 0 0 1 1.716 6.405l-.292 .293l-5.415 -5.415l.293 -.292a3.83 3.83 0 0 1 3.698 -.991"/>
              </svg>
            </button>
            ${typeof StageIslands !== 'undefined' ? StageIslands.controls() : ''}
          </div>
          ${typeof StageIslands !== 'undefined' ? StageIslands.markup() : ''}
        </div>
        <div class="stage-middle-row">
          <button type="button" class="chevron-circle-btn" id="btnStagePrev" title="Previous Shell" aria-label="Previous Shell">
            <svg class="hud-svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="chevronLeft">
              <path fill-rule="evenodd" d="M7.72 12.53a.75.75 0 0 1 0-1.06l7.5-7.5a.75.75 0 1 1 1.06 1.06L9.31 12l6.97 6.97a.75.75 0 1 1-1.06 1.06l-7.5-7.5Z" clip-rule="evenodd"/>
            </svg>
          </button>

          <!-- The island WebPs have opaque night skies. Keep dark outlines around the lit artwork on light surfaces. -->
          <svg width="0" height="0" aria-hidden="true" style="position:absolute">
            <filter id="stageIslandMatte" color-interpolation-filters="sRGB">
              <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 12 2 0 -1" />
              <feGaussianBlur stdDeviation="2" />
              <feComponentTransfer>
                <feFuncA type="linear" slope="4" intercept="-.25" />
              </feComponentTransfer>
              <feComposite in="SourceGraphic" operator="in" />
            </filter>
          </svg>
          <div class="stage-diorama">
            <div class="stage-scenery" aria-hidden="true">
              <img class="stage-island" id="stageIsland" alt="" draggable="false" />
              <canvas id="stageIslandEffects" width="960" height="540"></canvas>
            </div>
          ${(() => { const departed = this._isSoloPedestalDeparted(curShell); return `
          <div class="stage-mascot-center ${lightingEnabled ? '' : 'lighting-disabled'}${departed ? ' is-deployed-departed' : ''}${this.activeCasingId && this.activeCasingId !== 'adaptive' ? ` casing-${this.activeCasingId}` : ''}" id="stageMascot"${this.activeCasingId ? ` data-casing="${this.activeCasingId}"` : ''}>
            <div class="ground-shadow"></div>
            <div class="pedestal-disc"></div>
            <button type="button" class="stage-interact" aria-haspopup="dialog" aria-label="View shell card"></button>
            <div class="stage-actor">
              <img class="mascot-avatar-img${stripCls}" id="stageMascotImg" src="${avatarSrc}" data-fallback-src="${safeFallbackSrc}" alt="${curShell.name}" aria-hidden="${departed ? 'true' : 'false'}" />
            </div>
          </div>`; })()}
          </div>

          <button type="button" class="chevron-circle-btn" id="btnStageNext" title="Next Shell" aria-label="Next Shell">
            <svg class="hud-svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="chevronRight">
              <path fill-rule="evenodd" d="M16.28 11.47a.75.75 0 0 1 0 1.06l-7.5 7.5a.75.75 0 0 1-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 0 1 1.06-1.06l7.5 7.5Z" clip-rule="evenodd"/>
            </svg>
          </button>
        </div>
      </div>

      ${StageCrewView.markup(isSwarm)}
    `;

    if (typeof StageIslands !== 'undefined') this.islands = StageIslands.mount(this.container);
    if (typeof CharacterZoom !== 'undefined') this.characterZoom = CharacterZoom.mount(this.container, true);
    this._syncIdentity(curShell, cardInfo);
    this._bindEvents();
    const mascotImg = (typeof document !== 'undefined') ? document.getElementById('stageMascotImg') : null;
    if (mascotImg) {
      this._bindSafeMascotErrorFallback(mascotImg, curShell);
      this._syncPosePreview(mascotImg, avatarSrc);
    }
    const stageMascot = (typeof document !== 'undefined') ? document.getElementById('stageMascot') : null;
    if (stageMascot && stageMascot.classList) {
      stageMascot.classList.toggle('lighting-disabled', !this._isShellLightingEnabled(curShell));
      stageMascot.classList.toggle('is-deployed-departed', this._isSoloPedestalDeparted(curShell));
    }

    this.applyScale(this.app ? this.app.scale : 0.50);
    this._syncSwarmStage();
  }

  _isShellLightingEnabled(shell = null) {
    const curShell = shell || (this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null);
    const shellId = curShell ? curShell.id : null;
    if (!this.app) return true;
    if (typeof this.app.isShellLightingEnabled === 'function') {
      return this.app.isShellLightingEnabled(shellId);
    }
    const overrides = this.app.shellLightingOverrides || (this.app.settings && this.app.settings.settings && this.app.settings.settings.shell_lighting_overrides) || null;
    if (shellId && overrides && typeof overrides[shellId] === 'boolean') {
      return overrides[shellId];
    }
    if (this.app.lightingEnabled !== undefined) {
      return this.app.lightingEnabled !== false;
    }
    return !this.app.settings || !this.app.settings.settings || this.app.settings.settings.lighting_enabled !== false;
  }

  _resolveAssetBasePath(shell) {
    const fn = (typeof getShellAssetBasePath !== 'undefined')
      ? getShellAssetBasePath
      : (typeof require !== 'undefined' ? require('../data.js').getShellAssetBasePath : null);
    if (typeof fn === 'function') return fn(shell);
    const physDir = this._resolveDir(shell && shell.assetDir);
    return `../../../assets/characters/${physDir}`;
  }

  _toStripUrlIfEnabled(shell, resolvedSrc) {
    if (!shell || !shell.assetDir || !resolvedSrc) return resolvedSrc;
    const isAvail = (typeof isCompanionAssetAvailable !== 'undefined')
      ? isCompanionAssetAvailable(shell)
      : (typeof require !== 'undefined' && typeof require('../data.js').isCompanionAssetAvailable === 'function'
        ? require('../data.js').isCompanionAssetAvailable(shell)
        : true);
    if (shell.isModularPack && !isAvail) return resolvedSrc;
    const usesStrips = (typeof uses24FpsSpriteStrips !== 'undefined')
      ? uses24FpsSpriteStrips(shell.assetDir)
      : (typeof require !== 'undefined' && typeof require('../data.js').uses24FpsSpriteStrips === 'function'
        ? require('../data.js').uses24FpsSpriteStrips(shell.assetDir)
        : false);
    if (!usesStrips) return resolvedSrc;
    const dir = this._resolveAssetBasePath(shell);
    if (resolvedSrc.includes('/sheets/') && resolvedSrc.endsWith('_strip.png')) {
      return resolvedSrc;
    }
    if (resolvedSrc.endsWith('/preview.png')) {
      return `${dir}/sheets/idle_strip.png`;
    }
    if (resolvedSrc.endsWith('.gif')) {
      const actName = resolvedSrc.slice(resolvedSrc.lastIndexOf('/') + 1, -4);
      return `${dir}/sheets/${actName}_strip.png`;
    }
    return resolvedSrc;
  }

  _getAvatarForState(shell, state) {
    if (!shell.assetDir) {
      return shell.avatar || '../../../assets/characters/ghostshell/preview.png';
    }

    const physDir = this._resolveDir(shell.assetDir);
    const dir = this._resolveAssetBasePath(shell);
    const isAvail = (typeof isCompanionAssetAvailable !== 'undefined')
      ? isCompanionAssetAvailable(shell)
      : (typeof require !== 'undefined' && typeof require('../data.js').isCompanionAssetAvailable === 'function'
        ? require('../data.js').isCompanionAssetAvailable(shell)
        : true);
    if (shell.isModularPack && !isAvail) {
      return `../../../assets/store_previews/${shell.storeSlug || physDir}/idle.gif`;
    }
    if (shell.capabilities && shell.capabilities.clips) {
      const resolve = typeof resolvePackClip === 'function' ? resolvePackClip : require('../data.js').resolvePackClip;
      // The picker previews the literal drawing. Physics may substitute a
      // glide for a balloon when the companion is on the desktop.
      if (state !== 'special' && Object.hasOwn(shell.capabilities.clips, state)) {
        const art = typeof packArtwork === 'function' ? packArtwork : require('../data.js').packArtwork;
        return dir + '/' + art(shell, shell.capabilities.clips[state]);
      }
      return dir + '/' + resolve(shell, state);
    }
    // The classic pilot and ghost have dedicated strips, including Falling.
    // Neither ships the generic balloon strip used by the XML fallback.
    if (physDir === 'ghostshell' || physDir === 'ghostshell_ghost') {
      const key = String(state).replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
      const file = StageLibrary.file(shell, key, true);
      if (file) return dir + '/' + file;
    }
    // Classic Toko and the Orbis have real action clips outside a pack
    // manifest. Keep Orbi's Snow Day and twin-specific mappings below.
    if (StageLibrary.usesClassicClips(shell) && (physDir === 'aria' || state !== 'special')) {
      const file = StageLibrary.file(shell, state);
      if (file) return dir + '/' + file;
    }
    if (physDir === 'cosmic_singularity' || physDir === 'custom_holo_core') {
      const stLower = String(state || '').toLowerCase();
      if (stLower.includes('walk') || stLower.includes('run') || stLower.includes('dash') || stLower.includes('jump')) {
        return `${dir}/walk.gif`;
      }
      return `${dir}/idle.gif`;
    }

    const schema = (typeof ShimejiActionSchema !== 'undefined')
      ? ShimejiActionSchema
      : (typeof require !== 'undefined' ? require('../physics/shimeji_action_schema.js') : null);

    const hasShime = (typeof hasShimeFrames !== 'undefined')
      ? hasShimeFrames(shell.assetDir)
      : (typeof require !== 'undefined' ? require('../data.js').hasShimeFrames(shell.assetDir) : false);

    const usesLocoGif = (fallbackGif) => (typeof usesLocomotionGif !== 'undefined')
      ? usesLocomotionGif(shell.assetDir, fallbackGif)
      : (typeof require !== 'undefined' ? require('../data.js').usesLocomotionGif(shell.assetDir, fallbackGif) : false);

    const usesFull24Fps = (typeof usesFull24FpsGifs !== 'undefined')
      ? usesFull24FpsGifs(shell.assetDir)
      : (typeof require !== 'undefined' && typeof require('../data.js').usesFull24FpsGifs === 'function'
        ? require('../data.js').usesFull24FpsGifs(shell.assetDir)
        : false);

    if (schema) {
      const def = schema.getActionDefinition(state);
      if (def) {
        if (usesFull24Fps && def.fallbackGif) {
          let gifFile = def.fallbackGif;
          if (state === 'ClimbCeiling' || state === 'GrabCeiling') gifFile = 'ceiling.gif';
          else if (state === 'Jumping') gifFile = 'jump.gif';
          else if (state === 'Pinched' || state === 'Resisting') gifFile = 'dragged.gif';
          else if (state === 'Falling' || state === 'Fall') gifFile = 'balloon.gif';
          return this._toStripUrlIfEnabled(shell, `${dir}/${gifFile}`);
        }
        if (def.fallbackGif && usesLocoGif(def.fallbackGif)) {
          return this._toStripUrlIfEnabled(shell, `${dir}/${def.fallbackGif}`);
        }
        if (hasShime) {
          if (def.poses && def.poses.length > 0) {
            return `${dir}/${def.poses[0].image}`;
          } else if (def.type === schema.ACTION_TYPES.SEQUENCE && typeof schema.resolveActionChain === 'function') {
            const chain = schema.resolveActionChain(state);
            if (chain && chain.length > 0 && chain[0].poses && chain[0].poses.length > 0) {
              return `${dir}/${chain[0].poses[0].image}`;
            }
          }
        }
        if (def.fallbackGif) {
          return this._toStripUrlIfEnabled(shell, `${dir}/${def.fallbackGif}`);
        }
      }
    }

    switch (state) {
      case 'walk':
      case 'walk_left':
      case 'walk_right':
        return this._toStripUrlIfEnabled(shell, `${dir}/walk.gif`);
      case 'run':
      case 'run_left':
      case 'run_right':
      case 'move_left':
      case 'move_right':
        if (usesFull24Fps || usesLocoGif('run.gif')) return this._toStripUrlIfEnabled(shell, `${dir}/run.gif`);
        return this._toStripUrlIfEnabled(shell, `${dir}/walk.gif`);
      case 'dash_left':
      case 'dash_right':
        if (usesFull24Fps) return this._toStripUrlIfEnabled(shell, `${dir}/dash.gif`);
        return this._toStripUrlIfEnabled(shell, usesLocoGif('run.gif') ? `${dir}/run.gif` : `${dir}/walk.gif`);
      case 'crawl_floor_left':
      case 'crawl_floor_right':
      case 'crawl':
        return this._toStripUrlIfEnabled(shell, `${dir}/crawl.gif`);
      case 'dash':
      case 'sit':
      case 'dragged':
      case 'landing':
      case 'peek':
      case 'blush':
      case 'star_eyes':
      case 'meat_feast':
        if (usesFull24Fps) return this._toStripUrlIfEnabled(shell, `${dir}/${state}.gif`);
        break;
      case 'land':
        if (usesFull24Fps && physDir !== 'ghostshell' && physDir !== 'ghostshell_ghost') {
          return this._toStripUrlIfEnabled(shell, `${dir}/landing.gif`);
        }
        return hasShime ? `${dir}/shime18.png` : this._toStripUrlIfEnabled(shell, `${dir}/landing.gif`);
      case 'float_down':
        if (physDir === 'ghostshell' || physDir === 'ghostshell_ghost') {
          return this._toStripUrlIfEnabled(shell, `${dir}/fall.gif`);
        }
        return this._toStripUrlIfEnabled(shell, `${dir}/balloon.gif`);
      case 'jump_very_high':
        return this._toStripUrlIfEnabled(shell, usesFull24Fps ? `${dir}/jump.gif` : `${dir}/walk.gif`);
      case 'meat':
        if (shell.assetDir === 'luffy_24fps' || shell.assetDir === 'luffy_gear5_24fps' || shell.assetDir === 'rei_ayanami_24fps' || shell.assetDir === 'antigravity_witch_24fps' || shell.assetDir === 'yor_forger_24fps' || shell.assetDir === 'yoruichi_24fps' || shell.assetDir === 'zero_two_plugsuit_12fps' || shell.assetDir === 'raven_24fps' || shell.assetDir === 'lucy_24fps' || shell.assetDir === 'lucy_lounge_12fps' || shell.assetDir === 'kallen_24fps' || shell.assetDir === 'cc_24fps' || shell.assetDir === 'zero_lelouch_24fps') {
          return this._toStripUrlIfEnabled(shell, `${dir}/meat.gif`);
        }
        if (usesFull24Fps) return this._toStripUrlIfEnabled(shell, `${dir}/meat_feast.gif`);
        break;
      case 'climb':
      case 'climb_left_wall':
      case 'climb_right_wall':
      case 'climb_down_left_wall':
      case 'climb_down_right_wall':
      case 'grab_left_wall':
      case 'grab_right_wall':
        return this._toStripUrlIfEnabled(shell, `${dir}/climb.gif`);
      case 'wall_jump_left':
      case 'wall_jump_right':
        return this._toStripUrlIfEnabled(shell, usesFull24Fps ? `${dir}/jump.gif` : `${dir}/fall.gif`);
      case 'ceiling':
      case 'ceiling_crawl_left':
      case 'ceiling_crawl_right':
      case 'hang_ceiling':
        return this._toStripUrlIfEnabled(shell, usesFull24Fps ? `${dir}/ceiling.gif` : `${dir}/crawl.gif`);
      case 'ceiling_drop':
        return this._toStripUrlIfEnabled(shell, `${dir}/fall.gif`);
      case 'jump':
        if (usesFull24Fps) return this._toStripUrlIfEnabled(shell, `${dir}/jump.gif`);
      // fall through
      case 'fall':
        return this._toStripUrlIfEnabled(shell, (physDir === 'luffy' || physDir === 'luffy_24fps' || physDir === 'luffy_gear5_24fps' || physDir === 'rei_ayanami_24fps' || physDir === 'antigravity_witch_24fps' || physDir === 'starlight_witch' || physDir === 'yor_forger_24fps' || physDir === 'yoruichi_24fps' || physDir === 'zero_two_plugsuit_12fps' || physDir === 'raven_24fps' || physDir === 'lucy_24fps' || physDir === 'lucy_lounge_12fps' || physDir === 'kallen_24fps' || physDir === 'cc_24fps' || physDir === 'zero_lelouch_24fps' || physDir === 'ignis' || physDir === 'draco' || physDir === 'draco_24fps' || physDir === 'harry' || physDir === 'kaori' || physDir === 'korra' || physDir === 'antigravity_ta_24fps' || physDir === 'cyber_ta') ? `${dir}/balloon.gif` : `${dir}/fall.gif`);
      case 'special': {
        const specialMap = {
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
          knight: 'shield_guard.gif'
        };

        const specialGif = specialMap[shell.assetDir] || 'cheer.gif';
        return this._toStripUrlIfEnabled(shell, `${dir}/${specialGif}`);
      }
      case 'cheer':
        return this._toStripUrlIfEnabled(shell, `${dir}/cheer.gif`);
      case 'sleep':
        return this._toStripUrlIfEnabled(shell, `${dir}/sleep.gif`);
      case 'resting':
      default: {
        const customActions = this._getAllCustomActions();
        if (customActions.has(state)) {
          const supported = this._getCharacterCustomActions(shell);
          if (supported.includes(state)) {
            const orbiStateFileMap = {
              orbi_snow_day_play: 'snow_day_custom.gif',
              orbi_binary_orbit: 'balloon.gif',
              orbi_confetti_cheer: 'cheer.gif',
              orbi_raincloud_comfort: 'hello.gif',
              orbi_sync_dash: 'dash.gif',
              orbi_cozy_nap: 'sleep.gif'
            };
            const file = orbiStateFileMap[state] || `${state}.gif`;
            return this._toStripUrlIfEnabled(shell, `${dir}/${file}`);
          }
        }
        if (shell && (shell.assetDir === 'ghostshell' || shell.assetDir === 'ghostshell_ghost')) {
          return this._toStripUrlIfEnabled(shell, `${dir}/idle.gif`);
        }
        return this._toStripUrlIfEnabled(shell, shell.avatar || `${dir}/idle.gif`);
      }
    }
  }

  _bindEvents() {
    const variations = this.container?.querySelector?.('#stageVariants');
    variations?.addEventListener('keydown', event => {
      const buttons = [...variations.querySelectorAll('button')];
      const index = buttons.indexOf(event.target);
      const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (next == null || !buttons.length) return;
      event.preventDefault();
      buttons[(next + buttons.length) % buttons.length].focus();
    });
    const prevBtn = document.getElementById('btnStagePrev');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        this.app.cycleShell(-1);
      });
    }

    const nextBtn = document.getElementById('btnStageNext');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.app.cycleShell(1);
      });
    }

    const stageMascot = document.getElementById('stageMascot');
    if (stageMascot) {
      stageMascot.addEventListener('click', () => {
        const curShell = this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null;
        if (!curShell) return;
        if (this._isSoloPedestalDeparted(curShell)) return;
        globalThis.Growth?.earn(curShell, 'tap');
        this.app.wardrobe.inspectCard(curShell);
      });
      stageMascot.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const curShell = this.app.getCurrentShell();
        if (curShell && this.app && this.app.contextMenu) {
          this.app.contextMenu.show(e.clientX, e.clientY, curShell);
        }
      });
    }

    const btnStageCharCard = document.getElementById('btnStageCharCard');
    if (btnStageCharCard && typeof btnStageCharCard.addEventListener === 'function') {
      btnStageCharCard.addEventListener('click', (e) => {
        e.stopPropagation();
        const cur = this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null;
        if (this.app && typeof this.app.openCharacterCard === 'function' && cur) {
          this.app.openCharacterCard(cur.id);
        } else if (this.app && this.app.wardrobe && this.app.wardrobe.dossierModal && cur) {
          this.app.wardrobe.dossierModal.show(cur);
        }
      });
    }

    const selectEl = document.getElementById('stageStateSelect');
    if (selectEl && typeof selectEl.addEventListener === 'function') {
      selectEl.addEventListener('change', (e) => {
        this.setState(e.target.value);
      });
    }

    const pill = document.getElementById('stageStatePill');
    if (pill?.parentElement) {
      this._actionPicker = bindActionPicker(pill,
        () => this._actionChoices(this.app.getCurrentShell()),
        () => this.currentState === 'idle' ? 'resting' : this.currentState,
        item => this._chooseAction(item));
    }
  }

  _clearStageGear5Timer() {
    if (this._stageGear5Timer) {
      clearTimeout(this._stageGear5Timer);
      this._stageGear5Timer = null;
    }
    if (this._stageActionHoldTimer) {
      clearTimeout(this._stageActionHoldTimer);
      this._stageActionHoldTimer = null;
    }
  }

  setState(state, options = {}) {
    const curShell = this.app.getCurrentShell();
    const customActions = this._getAllCustomActions();
    const shellCustomActions = this._getCharacterCustomActions(curShell);
    if (curShell?.special_action_id && state === curShell.special_action_id) state = 'special';
    const isStandard = this.states.includes(state) || customActions.has(state) || shellCustomActions.includes(state);
    const schema = (typeof ShimejiActionSchema !== 'undefined')
      ? ShimejiActionSchema
      : (typeof require !== 'undefined' ? require('../physics/shimeji_action_schema.js') : null);
    const isXmlAction = Boolean(schema && schema.getActionDefinition(state));
    if (!isStandard && !isXmlAction) return;

    this._clearStageGear5Timer();
    this._stopGreeting?.();
    this.currentState = state;

    const selectEl = (typeof document !== 'undefined') ? document.getElementById('stageStateSelect') : null;
    if (selectEl && selectEl.value !== state) {
      let opt = selectEl.options ? Array.from(selectEl.options).find(o => o.value === state) : null;
      if (!opt && typeof document.createElement === 'function' && typeof selectEl.appendChild === 'function') {
        opt = document.createElement('option');
        opt.value = state;
        opt.textContent = state;
        selectEl.appendChild(opt);
      }
      selectEl.value = state;
    }

    const labelEl = (typeof document !== 'undefined') ? document.getElementById('stageStateLabel') : null;
    if (labelEl) {
      labelEl.textContent = this._stateLabel(state);
    }

    this._actionPicker?.sync();

    const img = (typeof document !== 'undefined') ? document.getElementById('stageMascotImg') : null;
    if (img) {
      const nextSrc = this._getAvatarForState(curShell, this.currentState);
      img.src = nextSrc;
      this._syncMascotStripClass(img, nextSrc);
    }

    this.triggerJump();

    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.triggerAction === 'function') {
      const action = state === 'special' ? curShell.special_action_id || state : state;
      window.ghostShellApi.triggerAction(curShell.id, action);
    }

    const isDeployed = Boolean(
      this.app && (
        (typeof this.app.isShellDeployed === 'function' && this.app.isShellDeployed(curShell.id)) ||
        (this.app.deployedShells && typeof this.app.deployedShells.has === 'function' && this.app.deployedShells.has(curShell.id))
      )
    );
    const isStageGear5Transform = (
      state === 'gear_5_transform' ||
      (state === 'special' && curShell && curShell.assetDir === 'luffy_24fps')
    );
    if (!isDeployed && isStageGear5Transform && options.morphOnComplete !== false) {
      const delayMs = options.transformDelayMs !== undefined
        ? Math.max(0, Number(options.transformDelayMs) || 0)
        : 1000;
      this._stageGear5Timer = setTimeout(() => {
        this._stageGear5Timer = null;
        this.completeGear5Transform();
      }, delayMs);
      if (this._stageGear5Timer && typeof this._stageGear5Timer.unref === 'function') {
        this._stageGear5Timer.unref();
      }
    } else if (!isDeployed && options.autoReturnToIdle !== false && state !== 'resting' && state !== 'idle') {
      const PhysicsCls = (typeof ShimejiPhysicsEngine !== 'undefined')
        ? ShimejiPhysicsEngine
        : (typeof require !== 'undefined' ? require('../physics/shimeji_engine.js').ShimejiPhysicsEngine : null);
      const isSustained7200Action = Boolean(
        PhysicsCls &&
        (
          (typeof PhysicsCls.isReiShell === 'function' && PhysicsCls.isReiShell(curShell)) ||
          (typeof PhysicsCls.isAntigravityWitchShell === 'function' && PhysicsCls.isAntigravityWitchShell(curShell)) ||
          (typeof PhysicsCls.isYorForgerShell === 'function' && PhysicsCls.isYorForgerShell(curShell)) ||
          (typeof PhysicsCls.isYoruichiShell === 'function' && PhysicsCls.isYoruichiShell(curShell)) ||
          (typeof PhysicsCls.isZeroTwoPlugsuitShell === 'function' && PhysicsCls.isZeroTwoPlugsuitShell(curShell)) ||
          (typeof PhysicsCls.isRavenShell === 'function' && PhysicsCls.isRavenShell(curShell)) ||
          (typeof PhysicsCls.isLucyShell === 'function' && PhysicsCls.isLucyShell(curShell))
        ) &&
        this.getActionHoldDurationMs(state, curShell) >= 7200
      );
      const signature = state === 'special' && curShell?.special_action_id;
      const signatureMs = signature && curShell.capabilities?.motion?.durations?.[curShell.capabilities.clips[signature]];
      if (signatureMs || isSustained7200Action || options.actionHoldDelayMs !== undefined) {
        const holdDelayMs = options.actionHoldDelayMs !== undefined
          ? Math.max(0, Number(options.actionHoldDelayMs) || 0)
          : signatureMs || this.getActionHoldDurationMs(state, curShell);
        this._stageActionHoldTimer = setTimeout(() => {
          this._stageActionHoldTimer = null;
          if (this.currentState === state) {
            this.setState('resting', { autoReturnToIdle: false });
          }
        }, holdDelayMs);
        if (this._stageActionHoldTimer && typeof this._stageActionHoldTimer.unref === 'function') {
          this._stageActionHoldTimer.unref();
        }
      }
    }
  }

  completeGear5Transform(options = {}) {
    this._clearStageGear5Timer();
    const curShell = this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null;
    if (!curShell) return null;
    const resolveTarget = (typeof resolveGear5TransformTarget !== 'undefined')
      ? resolveGear5TransformTarget
      : (typeof require !== 'undefined' && typeof require('../data.js').resolveGear5TransformTarget === 'function'
        ? require('../data.js').resolveGear5TransformTarget
        : null);
    if (!resolveTarget) return null;
    const nextShell = resolveTarget(curShell, options);
    if (!nextShell) return null;
    if (this.app) {
      if (typeof this.app.selectShell === 'function') {
        this.app.selectShell(nextShell.id);
      } else if (typeof this.app.setShell === 'function') {
        this.app.setShell(nextShell);
      } else if ('currentShell' in this.app) {
        this.app.currentShell = nextShell;
      } else if ('activeShell' in this.app) {
        this.app.activeShell = nextShell;
      }
    }
    this.currentState = options.nextState || 'idle';
    this.update();
    return nextShell;
  }

  triggerJump(interact = false) {
    if (typeof document === 'undefined') return;
    const mascotImg = document.getElementById('stageMascotImg');
    if (!mascotImg) return;
    this._stopGreeting?.();
    const curShell = this.app && typeof this.app.getCurrentShell === 'function' ? this.app.getCurrentShell() : null;
    if (interact && curShell && this.app.currentTab === 'tab-stage' && !this.app.swarmMode &&
        ['resting', 'idle'].includes(this.currentState) && typeof ShellGreeting !== 'undefined') {
      this._stopGreeting = ShellGreeting.play(mascotImg.parentElement, mascotImg, curShell, 55);
    } else {
      this._animate(mascotImg, [
        { translate: '0 0', easing: 'ease-out' },
        { translate: '0 -14px', offset: 0.45, easing: 'ease-in' },
        { translate: '0 0' }
      ], 360, 'linear');
    }
    const isCyberTa = Boolean(curShell && curShell.assetDir === 'antigravity_ta_24fps');
    const isAndroidWitch = Boolean(curShell && curShell.assetDir === 'antigravity_witch_24fps');
    const isYorForger = Boolean(curShell && curShell.assetDir === 'yor_forger_24fps');
    const isYoruichi24 = Boolean(curShell && curShell.assetDir === 'yoruichi_24fps');
    const isZeroTwoPlugsuit = Boolean(curShell && curShell.assetDir === 'zero_two_plugsuit_12fps');
    const isRaven24 = Boolean(curShell && curShell.assetDir === 'raven_24fps');
    const isLucy24 = Boolean(curShell && (curShell.assetDir === 'lucy_24fps' || curShell.assetDir === 'lucy_lounge_12fps'));
    const isKallen24 = Boolean(curShell && curShell.assetDir === 'kallen_24fps');
    const isCc24 = Boolean(curShell && curShell.assetDir === 'cc_24fps');
    const isZeroLelouch24 = Boolean(curShell && curShell.assetDir === 'zero_lelouch_24fps');
    const isGear5Luffy = Boolean(curShell && curShell.assetDir === 'luffy_gear5_24fps');
    const isBaseLuffy24 = Boolean(curShell && curShell.assetDir === 'luffy_24fps');
    const isRei24 = Boolean(curShell && curShell.assetDir === 'rei_ayanami_24fps');
    const replies = isCyberTa
      ? [
        'Hands off during office hours.',
        'Focus on the lecture, star pupil.',
        'Zero-G hop—eyes forward.',
        'Sharp reflexes. A+ tonight.'
      ]
      : isYoruichi24
        ? [
          'Too slow, little kitten~',
          'Shunko lightning at the ready.',
          'Try catching the Goddess of Flash.',
          'Golden eyes right on you.'
        ]
        : isZeroTwoPlugsuit
          ? [
            'Found you, my Darling~',
            'Strelizia Pistil synchro at 100%!',
            'Save some honey pancakes for me~',
            'Hop in and fly with me, Darling!'
          ]
          : isKallen24
        ? [
          'Guren SEITEN ready for launch.',
          'Radiant Wave Surger primed.',
          'Crimson Energy Wings unfurled.',
          'Point me at our next target.'
        ]
        : isCc24
          ? [
            'That will cost you extra pizza.',
            'Careful with Cheese-kun.',
            'Contract sealed, accomplice.',
            'You are pretty entertaining.'
          ]
          : isZeroLelouch24
            ? [
              'Impeccably bold timing.',
              'Watch this checkmate unfold.',
              'Absolute Defense calculated.',
              'The king always leads first.'
            ]
            : isLucy24
        ? [
          'Watch the Monowire, choom.',
          'Practicing one-sixth lunar gravity.',
          'Breach Protocol complete.',
          'Meet you on the Moon.'
        ]
        : isRaven24
          ? [
            'Azarath Metrion Zinthos.',
            'Shadow ribbons standing by.',
            'I can sense your focus.',
            'Quiet night for dark magic.'
          ]
          : isYorForger
            ? [
              'Thorn Princess at your side.',
              'Careful—my stilettos are sharp.',
              'Working late together tonight?',
              'Your secret is safe with me.'
            ]
            : isAndroidWitch
              ? [
                'Zero-G hex locked in.',
                'Amber sigils humming softly.',
                'Neural core fully synced.',
                'Already under my spell.'
              ]
              : isRei24
                ? [
                  'Unit-00 ready to launch.',
                  'A.T. Field holding steady.',
                  'Warm when you are nearby.',
                  'Neural link synchronized.'
                ]
                : isGear5Luffy
                  ? [
                    'Hear the Drums of Liberation!',
                    'Everything bounces in Gear 5!',
                    'This is my peak!',
                    'Sun God Nika—unbound!'
                  ]
                  : isBaseLuffy24
                    ? [
                      'Shishishi! Ready for Gear 5!',
                      'Jet Pistol locked and loaded!',
                      'Set sail for the horizon!',
                      'Bring on the meat feast!'
                    ]
                    : [
                      'Ready for action.',
                      'Standing by on deck.',
                      'Full power activated.',
                      'Let us get moving.'
                    ];
    const bubble = document.getElementById('stageDialogueBubble');
    if (bubble) {
      bubble.textContent = this._formatShortPedestalLine(replies[Math.floor(Math.random() * replies.length)]);
    }
  }

  cycleState() {
    const curIdx = this.states.indexOf(this.currentState);
    const nextState = this.states[(curIdx + 1) % this.states.length];
    this.setState(nextState);
  }

  // A selection plays one existing action in the sprite's own slot. Keep it
  // local to Deploy, without invoking physics, a second gesture or overlay IPC.
  _selectionClip(shell) {
    const caps = shell.capabilities;
    // Classic Antigravity's cheer has an incomplete second drawing.
    const actions = ['wave', 'hello', 'salute', 'bow', 'cheer', 'happy', 'dance'];
    if (shell.id === 'antigravity_shimeji') actions.unshift('levitate');
    for (const action of actions) {
      const file = caps?.clips ? caps.clips[action] : StageLibrary.file(shell, action);
      if (!file || file === caps?.clips?.idle) continue;
      const art = typeof packArtwork === 'function' ? packArtwork : require('../data.js').packArtwork;
      return {
        action, src: this._resolveAssetBasePath(shell) + '/' + art(shell, file),
        duration: caps?.motion?.durations?.[file] || 1550
      };
    }
  }

  _playSelection(img, shell, idle) {
    if (this.app.currentTab !== 'tab-stage' || this.app.swarmMode || this._isSoloPedestalDeparted(shell) ||
        !['resting', 'idle'].includes(this.currentState) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const clip = this._selectionClip(shell);
    if (!clip) return;
    const label = document.getElementById('stageStateLabel');
    let timer;
    const start = () => { timer = setTimeout(finish, clip.duration); };
    const finish = () => {
      img.removeEventListener('load', start);
      img.removeEventListener('error', finish);
      clearTimeout(timer);
      this._selectionIdle = null;
      this._stopGreeting = null;
      img.src = idle;
      this._syncMascotStripClass(img, idle);
      if (label) label.textContent = this._stateLabel(this.currentState);
    };
    // Loading an uncached edition must not consume its playback time.
    this._selectionIdle = idle;
    this._stopGreeting = finish;
    img.addEventListener('load', start, { once: true });
    img.addEventListener('error', finish, { once: true });
    img.src = clip.src;
    this._syncMascotStripClass(img, clip.src);
    if (label) label.textContent = clip.action[0].toUpperCase() + clip.action.slice(1);
    return true;
  }

  update() {
    this._clearStageGear5Timer();
    const curShell = this.app.getCurrentShell();
    const selected = this._shownShellId && this._shownShellId !== curShell.id;
    const allCustomActions = this._getAllCustomActions();
    const shellCustomActions = this._getCharacterCustomActions(curShell);

    const changedAction = selected && !this.states.includes(this.currentState) && !this.xmlActionOptions.includes(this.currentState);
    if ((changedAction || allCustomActions.has(this.currentState)) && !shellCustomActions.includes(this.currentState)) {
      this.currentState = 'resting';
    }

    this._syncIdentity(curShell, this._getShellCardInfo(curShell));

    const img = (typeof document !== 'undefined') ? document.getElementById('stageMascotImg') : null;
    const nextSrc = img && this._getAvatarForState(curShell, this.currentState);
    // Appearance and tray refreshes must not replace the authored greeting
    // with the idle mid-entrance. A different form still gets its own sprite.
    if (this._selectionIdle && this._selectionIdle !== nextSrc) this._stopGreeting?.();
    const labelEl = (typeof document !== 'undefined') ? document.getElementById('stageStateLabel') : null;
    if (labelEl && !this._selectionIdle) labelEl.textContent = this._stateLabel(this.currentState);
    if (img) {
      img.alt = curShell.name;
      if (selected) img.getAnimations?.().find(a => a.id === 'stageFeedback')?.cancel();
      // Reassigning src on a layout or settings refresh restarts the GIF or
      // replaces the current XML drawing with frame one.
      const playing = !selected && StageLibrary.usesClassicClips(curShell) &&
        (img.getAttribute?.('src') === nextSrc || (this._poseTimer && this.xmlActionOptions.includes(this.currentState)));
      if (!playing && !this._selectionIdle && (!selected || !this._playSelection(img, curShell, nextSrc))) {
        img.src = nextSrc;
        this._syncMascotStripClass(img, nextSrc);
      }
    }

    const selectEl = (typeof document !== 'undefined') ? document.getElementById('stageStateSelect') : null;
    if (selectEl) {
      if ('innerHTML' in selectEl) {
        selectEl.innerHTML = this._buildStateOptionsHtml(curShell);
      }
      if (selectEl.value !== this.currentState) {
        let opt = selectEl.options ? Array.from(selectEl.options).find(o => o.value === this.currentState) : null;
        if (!opt && typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof selectEl.appendChild === 'function') {
          opt = document.createElement('option');
          opt.value = this.currentState;
          opt.textContent = this.currentState;
          selectEl.appendChild(opt);
        }
        selectEl.value = this.currentState;
      }
    }

    if (selected) this._actionPicker?.close();
    else this._actionPicker?.sync();

    const stageMascot = (typeof document !== 'undefined') ? document.getElementById('stageMascot') : null;
    if (stageMascot && stageMascot.classList) {
      stageMascot.classList.toggle('lighting-disabled', !this._isShellLightingEnabled(curShell));
      const departed = this._isSoloPedestalDeparted(curShell);
      const wasAway = stageMascot.classList.contains('is-deployed-departed');
      stageMascot.classList.toggle('is-deployed-departed', departed);
      if (!selected && wasAway && !departed && img) {
        this._animate(img, [
          { translate: '0 -8px', opacity: 0 },
          { translate: '0 0', opacity: 1 }
        ], 220);
      }
      img?.setAttribute?.('aria-hidden', String(departed));
    }

    if (this.app && this.app.header && typeof this.app.header.update === 'function') {
      this.app.header.update();
    }

    this.applyScale(this.app ? this.app.scale : 0.50);
    this._syncSwarmStage();
  }

  applyScale(scale) {
    this.scale = Math.max(0.01, Math.min(2.5, scale !== undefined ? scale : 0.58));
    if (typeof document === 'undefined') return;

    const mascotImg = document.getElementById('stageMascotImg');
    const stageMascot = document.getElementById('stageMascot');
    if (!mascotImg) return;

    // A small default desktop companion still needs a readable hero preview.
    // Honor explicit size choices, including the smallest slider setting.
    const sizes = this.app?.shellSizes;
    const previewScale = sizes?.overrides && !Object.hasOwn(sizes.overrides, this.app.currentShellId)
      ? Math.max(this.scale, sizes.defaultScale) : this.scale;
    const scaleRatio = this.scale / 0.58;
    const pixels = scale => Math.max(12, Math.min(240, Math.round(110 * (scale / 0.58))));
    const targetPx = pixels(previewScale);

    this.container?.style?.setProperty?.('--stage-layout-size', pixels(this.scale) + 'px');
    this.container?.style?.setProperty?.('--stage-sprite-size', `${targetPx}px`);
    mascotImg.style.width = `${targetPx}px`;
    mascotImg.style.height = `${targetPx}px`;

    if (stageMascot) {
      if (stageMascot.style) {
        const boxPx = Math.max(140, targetPx + 28);
        stageMascot.style.width = `${boxPx}px`;
        stageMascot.style.height = `${boxPx}px`;
      }
      if (typeof stageMascot.querySelector === 'function') {
        const discScale = Math.max(0.25, Math.min(1.5, 0.4 + 0.6 * scaleRatio));
        const groundShadow = stageMascot.querySelector('.ground-shadow');
        const pedestalDisc = stageMascot.querySelector('.pedestal-disc');
        if (groundShadow) groundShadow.style.transform = `scale(${discScale})`;
        if (pedestalDisc) pedestalDisc.style.transform = `scale(${discScale})`;
      }
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { StageComponent };
}

