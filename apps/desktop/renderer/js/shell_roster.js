// Retired IDs remain readable in old saves but never create new catalog entries.
const ShellRoster = (() => {
  const retired = new Set(['cosmic_singularity', 'custom_holo_core', 'portrait_skater',
    'live_skater', 'key_wanderer', 'spotlight_dancer']);
  const merged = 'horned_darling_shimeji';
  // Retired Yor selections converge on the original HD pack. Never match Yoruichi.
  const yor = 'yor_plugsuit_hd_shimeji';
  const archived = new Map([
    ['kaori', 'kaori_pastoral_3x_shimeji'],
    ['vesper', null],
    ['yor_plugsuit', yor], ['yor_thorn_dress_hd', yor],
    ['yor_forger_24fps', yor], ['thorn_assassin', yor],
  ]);
  function edition(id) {
    return typeof id === 'string' ? id.trim().toLowerCase()
      .replace(/^(?:builtin|(?:packs\/)?(?:installed|local_imported))\//, '').replace(/_shimeji$/, '') : id;
  }
  function isArchived(id) {
    return archived.has(edition(id));
  }
  function resolve(id) {
    if (typeof id !== 'string') return id;
    const slug = edition(id);
    if (archived.has(slug)) return archived.get(slug);
    if (slug === 'carmine_sweetheart') return merged;
    return retired.has(slug) ? null : id;
  }

  function activeId(id, available) {
    const target = resolve(id);
    return target && available && isArchived(id) && !available(target) ? null : target;
  }

  function activeIds(ids, available) {
    return [...new Set(ids.map(id => activeId(id, available)).filter(Boolean))];
  }

  // Project the saved profile into a usable selection without rewriting the
  // original ID or clobbering a newer edition's explicit settings.
  function readSettings(raw, available) {
    const cfg = { ...raw };
    if (cfg.active_shell_id) cfg.active_shell_id = activeId(cfg.active_shell_id, available) || 'ghostshell_shimeji';
    for (const key of ['deployed_shells', 'swarm_preview_ids']) {
      if (Array.isArray(cfg[key])) cfg[key] = activeIds(cfg[key], available);
    }
    for (const key of ['shell_scale_overrides', 'shell_lighting_overrides']) {
      const values = cfg[key];
      if (!values) continue;
      for (const id of Object.keys(values)) {
        const target = resolve(id);
        if (target && target !== id && cfg[key][target] == null) cfg[key] = { ...cfg[key], [target]: values[id] };
      }
    }
    return cfg;
  }
  // Original egg IDs are permanent, including on profiles made before release one.
  // Quality rankings stay independent of the starter selection.
  const starters = Object.freeze({
    lucy: 'lucy_netrunner_hd_shimeji',
    yor,
    zero: 'zero_two_mesh_hd_v2_shimeji',
  });
  // The full action sets are checked against real on-disk clips. Extras cannot mask a missing slot.
  const shared = `idle walk run jump_front fall_front landing_front jump fall landing dragged sit climb
    ledge_dangle ceiling crawl dash sleep wave cheer theme_habit theme_eat think yawn blush
    grab_wall cling climb_down pull_up ledge_sit climb_ceiling ceiling_drop wall_jump peek
    peek_over pull_window push_window resist turn_around stop trip jump_high float_down balloon
    bounce hard_landing sprint theme_interact theme_move theme_power theme_attack theme_combo
    theme_transform theme_ultimate theme_feast giggle laugh wink surprised star_eyes pout annoyed
    eye_roll hands_on_hips wake_stretch sprawl read drink check_phone daydream meditate tiptoe
    strut flip sit_crossed kneel recline lie_back toast slow_applause over_shoulder dance`.split(/\s+/);
  const profiles = {
    // The original Plugsuit HD maps its 110 action names to 59 distinct files.
    // Require all 59. Its fall_side key is the only one mapped to fall.gif.
    plugsuit_hd: `idle walk run dash jump landing flip sit dance twirl cheer special wave giggle blush kiss
    fan_peek tease over_shoulder hair_tuck beckon heart_spell star_eyes climb pull_window
    peek ceiling dragged crawl sprawl sleep read yawn think eat_popcorn drink_tea toast meat
    meat_feast meditate duel balloon awakening salute highkick gatling split_clone ready
    excited pistol dawn_punch pirouette spinslash aura liberation jump_front fall_front
    landing_front fall_side`.split(/\s+/),
    general: shared.concat(`wave_both spot_star adjust_pin whistle salute secret_signal trace_circle peek_down dust_sleeve
    check_pockets peace_sign star_trail spin hop_turn two_step shuffle shoulder_bounce arm_wave
    overhead_clap heel_tap jazz_dance alternate_idle check_badge tie_scarf toe_tap look_up
    stretch_arms sketch check_map`.split(/\s+/)),
    adult_stage: shared.concat(`hair_tuck shy_glance pendant_touch kiss beckon hush_wink ponytail_twirl lean_forward
    adjust_straps smooth_dress finger_heart heart_spell twirl pirouette hip_sway hip_shake
    rear_bounce body_roll overhead_dance thigh_sweep jazz_dance alternate_idle outfit_change
    dress_again remove_heels hair_down tie_hair lipstick mirror_check`.split(/\s+/)),
    oden: `idle walk run jump_front fall_front landing_front jump fall landing dragged sleep yawn peek
    adolescent_hatch ancient_dire_wolf_evolve ancient_dire_wolf_hatch ancient_dire_wolf_idle
    baby_dragged baby_fall baby_fall_front baby_idle baby_jump baby_jump_front baby_landing
    baby_landing_front baby_run baby_sleep baby_walk baby_yawn briar_evolve briar_hatch briar_idle
    burrow_hatch burrow_idle crescent_wolf_evolve crescent_wolf_hatch crescent_wolf_idle
    dusk_drake_evolve dusk_drake_hatch dusk_drake_idle egg_idle egg_stir evolve fjord_evolve
    fjord_hatch fjord_idle forest_keeper_evolve forest_keeper_hatch forest_keeper_idle hatch
    longstep_evolve longstep_hatch longstep_idle river_spirit_evolve river_spirit_hatch
    river_spirit_idle silvertip_evolve silvertip_hatch silvertip_idle sky_wyrm_evolve
    sky_wyrm_hatch sky_wyrm_idle whitefoot_evolve whitefoot_hatch whitefoot_idle wick_hatch
    wick_idle`.split(/\s+/),
    milk: `idle walk run jump_front fall_front landing_front jump fall landing dragged sleep yawn peek
    adolescent_hatch baby_dragged baby_fall baby_fall_front baby_idle baby_jump baby_jump_front
    baby_landing baby_landing_front baby_run baby_sleep baby_walk baby_yawn cloud_falcon_evolve
    cloud_falcon_hatch cloud_falcon_idle crackle_hatch crackle_idle dawn_phoenix_evolve
    dawn_phoenix_hatch dawn_phoenix_idle dew_hatch dew_idle egg_idle egg_stir evolve hatch
    hush_owl_evolve hush_owl_hatch hush_owl_idle mist_peacock_evolve mist_peacock_hatch
    mist_peacock_idle moon_moth_evolve moon_moth_hatch moon_moth_idle nectar_evolve nectar_hatch
    nectar_idle puddle_evolve puddle_hatch puddle_idle reed_crane_evolve reed_crane_hatch
    reed_crane_idle sun_heron_evolve sun_heron_hatch sun_heron_idle sun_lyre_evolve sun_lyre_hatch
    sun_lyre_idle wave_singer_evolve wave_singer_hatch wave_singer_idle`.split(/\s+/),
    male: shared.concat(`brush_hair_back break_gaze jawline_glance kiss_fingertips palm_invitation hush_smile neck_rub
    wall_lean forearm_flex straighten_shoulders catch_kiss rose_bow spin_stop moonwalk two_step
    shuffle shoulder_bounce chest_wave popping breakdance jazz_footwork situps pushups
    one_arm_balance knuckle_stretch hands_behind_head elbows_on_knees coin_trick offer_dance`.split(/\s+/)),
  };
  // HD editions add four distinct actions to the original 110-slot profiles.
  const hdActions = ['typing', 'typing_3', 'typing_4', 'descend'];
  profiles.general_hd = profiles.general.concat(hdActions);
  profiles.adult_stage_hd = profiles.adult_stage.concat(hdActions);
  profiles.adult_stage_transitions = profiles.adult_stage_hd.concat([
    'climb_start', 'climb_stop', 'walk_start', 'walk_stop', 'run_start', 'run_stop', 'sit_down', 'stand_up'
  ]);
  profiles.male_hd = profiles.male.concat(hdActions);
  profiles.elemental_hd = profiles.general_hd.concat(['earthbending', 'waterbending', 'firebending', 'airbending']);
  profiles.stormglass = profiles.general_hd.concat([
    'braid_tuck', 'moon_koi', 'ice_lotus', 'earth_rhythm', 'fire_fans',
    'air_scooter', 'metal_orbit', 'penguin_slide', 'spirit_tea', 'polar_aurora'
  ]);
  profiles.gear5_toon = profiles.male_hd.concat('reality_break');

  // This is an offline preset. Community discovery and installation work for
  // any ShellDex record, including ones published after this client shipped.
  const preset = typeof ShellStarters !== 'undefined' ? ShellStarters : require('./shell_editions.js');
  const byId = new Map();
  const bySlug = new Map();
  const firstRelease = Object.freeze(preset.map(spec => {
    const row = { ...spec };
    const slug = row.assetDir || row.id.replace(/_shimeji$/, '');
    if (byId.has(row.id) || bySlug.has(slug) || resolve(row.id) !== row.id) {
      throw new Error('Duplicate or retired shell edition ' + row.id);
    }
    if (row.profile !== 'classic') {
      const actions = profiles[row.profile];
      if (!Array.isArray(actions) || actions.length !== row.required || new Set(actions).size !== row.required) {
        throw new Error('Invalid action profile or count for ' + row.id + ' (' + row.profile + ')');
      }
      row.actions = Object.freeze(actions);
    }
    byId.set(row.id, row);
    bySlug.set(slug, row);
    return Object.freeze(row);
  }));
  const releaseIds = Object.freeze(firstRelease.map(row => row.id));
  const packNames = Object.freeze(Object.fromEntries(firstRelease.filter(row => row.displayNameOverride)
    .map(row => [row.id.replace(/_shimeji$/, ''), row.name])));
  function editionForPack(slug) {
    return bySlug.get(slug);
  }
  // Keep collection numbers, the card grid and the preview arrows in sync.
  // The remaining cards keep their surface's normal sort.
  const featuredIds = Object.freeze(releaseIds.slice(0, 4));
  function featuredFirst(a, b) {
    const i = featuredIds.indexOf(a.id);
    const j = featuredIds.indexOf(b.id);
    return (i < 0 ? featuredIds.length : i) - (j < 0 ? featuredIds.length : j);
  }
  function releaseMember(shell) {
    const entry = byId.get(shell?.id);
    if (!entry) {
      // Local Studio previews explicitly list their playable subset. A full
      // edition still has to supply every action in its named HD profile.
      const studio = shell?.capabilities?.studioStarter;
      if (studio && shell.packSource === 'installed') {
        const { clips, motion } = shell.capabilities;
        const expected = profiles[studio.profile];
        if (!Array.isArray(expected)) return false;
        const keys = studio.scope === 'full' ? expected : studio.actions;
        return (studio.scope === 'full' || studio.scope === 'preview') &&
          Array.isArray(keys) && keys.includes('idle') && new Set(keys).size === keys.length &&
          keys.every(key => expected.includes(key) && clips?.[key] === key + '.gif' &&
            motion?.alternates?.[key + '.gif'] === key + '.webp');
      }
      const profile = shell?.capabilities?.atelierStarter;
      if (shell?.packSource !== 'installed' || !['general','male','adult_stage'].includes(profile)) return false;
      const {clips, motion} = shell.capabilities;
      return profiles[profile + '_hd'].every(key => clips?.[key] === key + '.gif' &&
        motion?.alternates?.[key + '.gif'] === key + '.webp');
    }
    if (entry.profile === 'classic') {
      return shell.assetDir === entry.assetDir && (!entry.modular ||
        shell.packSource === 'local_imported' || shell.packSource === 'installed');
    }
    const clips = shell.capabilities?.clips;
    if (!clips) return false;
    // Only an offline edition supplied by this build can use GIFs alone.
    // Public HD downloads still require their timed WebP alternatives.
    if (entry.bundled && shell.packSource === 'bundled') {
      return entry.actions.every(action => clips[action] === action + '.gif');
    }
    if (entry.requireWebp) {
      // The pack reader only exposes timed WebPs present on disk. A fallback or
      // an alias cannot stand in for a missing drawing in either Toon form.
      const motion = shell.capabilities.motion;
      if (entry.transformations && (motion?.transformations?.length !== entry.transformations ||
          motion.transformations.some(t => !t.cue))) return false;
      if (entry.id === 'goku_shimeji' && (clips.spirit_bomb !== 'spirit_bomb.gif' ||
          motion?.alternates?.['spirit_bomb.gif'] !== 'spirit_bomb.webp')) return false;
      const form = motion?.forms?.[entry.requiredForm];
      return entry.actions.every(action => {
        const gif = action + '.gif';
        return clips[action] === gif && motion?.alternates?.[gif] === action + '.webp' &&
          (!entry.requiredForm || form?.[gif] === entry.requiredForm + '--' + action + '.webp');
      });
    }
    const files = entry.actions.map(action => clips[action]);
    return files.every(Boolean) && new Set(files).size === entry.required;
  }
  function starterSwarm(available, ranked) {
    const ready = releaseIds.filter(id => available.has(id));
    // A legacy trio remains the preview on profiles with only the old optional packs.
    const hasCollection = firstRelease.some(entry => entry.profile !== 'classic' &&
      !Object.values(starters).includes(entry.id) && available.has(entry.id));
    if (hasCollection && ready.length >= 3) return ready.slice(0, 3);
    const preferred = Object.values(starters).filter(id => available.has(id));
    return [...new Set([...preferred, ...ranked.filter(id => available.has(id) && !isArchived(id))])].slice(0, 3);
  }
  return { resolve, isArchived, activeId, activeIds, readSettings, firstRelease, releaseIds, packNames, editionForPack, releaseMember, starters, starterSwarm,
    featuredIds, featuredFirst };
})();

if (typeof module !== 'undefined') module.exports = ShellRoster;
