'use strict';

// The artist's camera changes between some whole-character clips. Keep one
// uniform correction per physical clip, independent of facing, FPS and zoom.
// Keys use the on-disk form prefix. A missing measurement always means 100%.
const ClipScale = (() => {
  // The measurements are stored as percent → physical clip names.
  const ClipScaleData = {
    "antigravity": {"94": "sit"},
    "aria_reef_3x": {"80": "sit_crossed typing", "81": "theme_feast", "82": "meditate", "83": "sit", "86": "daydream ledge_dangle", "87": "tiptoe", "90": "sleep", "104": "ledge_sit"},
    "automata_blade": {"72": "crawl", "75": "sleep", "90": "pod_hangglide_drift"},
    "bamboo_guardian": {"85": "exploding_blood"},
    "black_nika_4x": {"94": "sleep typing typing_3 typing_4", "95": "sit", "101": "ledge_dangle", "102": "walk", "106": "ledge_sit", "111": "landing", "114": "moonwalk", "119": "pushups", "122": "hard_landing"},
    "boa_hancock_amber_dream": {"70": "meditate", "77": "sit_crossed", "79": "sit", "87": "sleep", "89": "ledge_sit"},
    "boa_hancock_ink_pond": {"72": "meditate", "76": "read", "78": "daydream", "80": "sit_crossed", "84": "sit", "85": "sleep", "89": "ledge_sit", "90": "sprint theme_feast"},
    "brio_24fps": {"85": "lie_back", "88": "typing_3", "91": "ledge_sit sit", "95": "typing typing_4", "96": "ledge_dangle", "99": "sit_crossed"},
    "carmine_pilot": {"72": "sleep", "73": "crawl", "95": "sit"},
    "cc_paper_lily_3x": {"66": "legendary--wake_stretch", "70": "legendary--sit_crossed", "72": "legendary--sprawl", "79": "legendary--sleep", "86": "sit_crossed wake_stretch", "87": "meditate sleep", "88": "legendary--ledge_sit", "89": "legendary--recline", "90": "landing_front", "92": "legendary--read", "95": "ledge_sit legendary--sit", "118": "trip", "126": "stop", "132": "dash sprint"},
    "chopper_lit_hd_v2": {"110": "sit", "111": "sleep", "112": "pushups", "113": "recline", "114": "sit_crossed", "118": "read", "119": "ledge_dangle ledge_sit meditate", "120": "lie_back", "122": "crawl elbows_on_knees kneel situps"},
    "chronobreak_scout": {"104": "sit"},
    "cola_cyborg": {"86": "super_pose"},
    "cozy_hoodie_chibi": {"75": "boba_tea sparkler", "77": "potato_chips", "80": "bell_ding", "81": "snooze", "82": "bed_blanket", "83": "nodding_enthusiastic", "87": "head_shake_no", "89": "popcorn_cinema", "107": "heart_hug", "112": "phone_relax"},
    "crimson_ace": {"72": "guren_cockpit_boarding", "85": "knife_cqc_stance"},
    "cyber_ta_v12b_3x": {"68": "meditate", "69": "sit_crossed", "74": "sit", "84": "wake_stretch", "86": "sleep sprint", "94": "ledge_sit", "162": "wall_jump", "188": "bounce jump jump_front jump_high"},
    "cyra": {"83": "hologram_scan sit"},
    "ekko_firelight_3x": {"65": "sit", "68": "meditate recline sit_crossed", "69": "typing", "74": "kneel sleep", "75": "sprawl", "76": "lie_back", "79": "typing_4", "80": "elbows_on_knees", "81": "wake_stretch", "85": "ledge_sit", "88": "dash"},
    "elastic_captain": {"111": "sit"},
    "elemental_champion": {"104": "sit"},
    "emerald_empress": {"72": "akasha_sword_prayer"},
    "flash_goddess": {"89": "sleep", "108": "sit"},
    "flora_archaeologist": {"83": "sit", "84": "crawl landing"},
    "forest_automaton": {"119": "run"},
    "ghostshell_ghost": {"80": "sit", "112": "crawl"},
    "gilded_stateswoman": {"84": "golden_aegis"},
    "gojo_infinity_3x": {"65": "sit sit_crossed", "67": "meditate", "68": "recline sprawl", "72": "elbows_on_knees", "74": "sleep", "75": "wake_stretch", "77": "kneel", "81": "ledge_sit", "83": "lie_back", "88": "situps", "102": "run"},
    "goku": {"74": "elbows_on_knees meditate typing typing_3 typing_4", "75": "theme_feast", "78": "sit", "79": "lie_back", "82": "crawl situps", "91": "sit_crossed", "93": "ledge_dangle", "95": "run", "96": "ledge_sit", "98": "sleep"},
    "hinata_24fps": {"73": "meditate", "86": "resist", "88": "sit", "89": "ledge_sit", "91": "ledge_dangle run sit_crossed", "92": "remove_heels", "93": "stop", "105": "sprint", "136": "walk", "161": "crawl"},
    "horned_darling": {"115": "run"},
    "ignis": {"103": "sit", "114": "meat", "117": "crawl dash"},
    "ignis_papercraft_3x": {"83": "sprint", "85": "typing_3", "91": "ledge_sit", "95": "sit sit_crossed", "96": "sleep", "98": "typing typing_4"},
    "ino_apricot_bloom": {"69": "read sit_crossed", "70": "daydream meditate", "79": "remove_heels", "83": "sleep", "86": "sit", "87": "recline", "93": "ledge_sit", "116": "sprint", "121": "run"},
    "ino_apricot_silk": {"83": "sleep", "86": "sit", "88": "recline sit_crossed", "92": "typing", "109": "ledge_sit"},
    "ino_yamanaka": {"68": "typing typing_3 typing_4", "73": "theme_feast", "74": "meditate", "81": "crawl", "83": "remove_heels", "85": "tie_hair", "86": "recline sit", "87": "ledge_dangle", "89": "ledge_sit", "91": "sit_crossed", "94": "sprint"},
    "kaajal": {"69": "sit_crossed sprawl", "72": "sit", "73": "daydream", "74": "meditate", "77": "lie_back", "80": "kneel", "83": "wake_stretch", "88": "sleep", "91": "ledge_sit"},
    "kaori": {"83": "kitsune_fire_tails", "106": "sit"},
    "kaori_pastoral_3x": {"85": "typing_3", "99": "typing", "113": "ledge_sit"},
    "kirby_painted": {"110": "resist", "111": "crawl", "112": "dust_sleeve theme_interact trace_circle", "113": "star_trail"},
    "korra_stormglass_4x": {"74": "typing", "86": "sit_crossed theme_feast", "90": "sit", "93": "ledge_sit sleep"},
    "lavender_fist": {"110": "crawl"},
    "limitless_sorcerer": {"85": "hollow_purple", "86": "cheer", "89": "sit"},
    "lucy_netrunner_hd": {"69": "typing typing_3", "80": "ice_bath_netrun", "84": "sleep", "85": "sprawl", "109": "sit"},
    "luffy_gear5_reed_6x": {"69": "sit_crossed", "71": "daydream", "73": "typing", "74": "meditate sit theme_feast theme_interact", "75": "elbows_on_knees recline", "76": "kneel", "78": "lie_back typing_3", "79": "sprawl", "86": "sleep", "89": "ledge_sit read", "90": "drink typing_4", "91": "theme_eat"},
    "luffy_gear5_toon_6x": {"69": "sit_crossed", "75": "meditate", "76": "sit", "78": "daydream theme_feast", "79": "recline", "81": "kneel lie_back", "85": "sprawl", "88": "sleep", "90": "trip", "92": "ledge_sit", "94": "legendary--sleep legendary--typing legendary--typing_3 legendary--typing_4", "95": "legendary--sit", "101": "legendary--ledge_dangle", "102": "legendary--walk", "106": "legendary--ledge_sit", "111": "legendary--landing", "114": "legendary--moonwalk", "119": "legendary--pushups", "122": "legendary--hard_landing"},
    "luffy_reed_hd_v2": {"78": "elbows_on_knees", "81": "recline", "83": "gear_4_tankman", "85": "sit", "97": "sleep", "107": "sit_crossed", "133": "ledge_dangle ledge_sit"},
    "lunar_lounger": {"81": "crawl", "82": "sleep", "87": "arasaka_ice_shatter", "93": "sit"},
    "makima_24fps": {"69": "sit_crossed", "71": "sleep", "72": "sit", "81": "recline", "83": "crawl", "85": "read", "89": "pendant_touch", "90": "ledge_sit"},
    "masked_tactician": {"72": "shinkiro_cockpit_command", "77": "black_knights_miracle_cape"},
    "milk_pastoral_hd": {"83": "adult--lie_back adult--read adult--recline adult--wake_stretch", "84": "adult--check_phone adult--drink adult--pull_window adult--resist adult--toast", "85": "adult--sprawl adult--stop adult--stretch_arms legendary--drink legendary--lie_back legendary--read legendary--recline legendary--toast legendary--wake_stretch", "86": "adult--theme_eat legendary--theme_feast", "87": "adult--slow_applause legendary--theme_eat stop", "88": "adult--peek_down adult--sleep adult--theme_habit legendary--theme_habit", "89": "adult--hard_landing adult--landing adult--secret_signal adult--theme_feast adult--theme_interact crawl legendary--dance legendary--pull_window legendary--resist legendary--two_step", "90": "adult--trip baby--sit", "93": "adult--sit adult--sit_crossed", "94": "sit", "95": "ancient--sit ancient--sit_crossed baby--sit_crossed baby--typing baby--typing_3 baby--typing_4 ledge_sit legendary--sit_crossed", "96": "ancient--ledge_sit", "97": "legendary--sit", "98": "baby--ledge_sit legendary--ledge_sit", "99": "adult--ledge_sit"},
    "mother": {"71": "sit sleep", "72": "sit_crossed", "73": "meditate", "76": "lie_back", "82": "crawl kneel", "83": "recline", "86": "sprawl wake_stretch", "90": "ledge_sit"},
    "nami_east_blue_3x": {"63": "sit", "65": "sit_crossed", "66": "sprawl", "70": "recline", "71": "kneel", "72": "meditate", "73": "lie_back sleep", "79": "wake_stretch", "91": "ledge_sit", "98": "walk", "106": "run sprint"},
    "nami_scarlet_3x": {"58": "sit_crossed", "60": "sit", "61": "meditate typing typing_3 typing_4", "63": "recline", "67": "kneel", "69": "lie_back", "71": "ledge_sit wake_stretch", "74": "sleep", "76": "remove_heels", "81": "crawl", "83": "alternate_idle hard_landing", "84": "lean_forward theme_eat theme_interact", "86": "giggle landing", "87": "star_eyes", "88": "smooth_dress wave", "89": "hands_on_hips theme_feast yawn", "90": "dash ledge_dangle sprint", "92": "drink", "95": "run"},
    "nami_sunwash_3x": {"67": "sit_crossed", "69": "sit", "71": "kneel", "73": "meditate", "78": "sleep", "82": "ledge_sit sprawl", "83": "lie_back wake_stretch", "89": "remove_heels", "106": "dash run"},
    "nezuko_snow_blossom_3x": {"92": "sleep", "94": "ledge_dangle", "103": "ledge_sit"},
    "nightlight_pastoral_hd": {"89": "check_phone", "90": "baby--sit sketch", "91": "baby--ledge_sit sit", "93": "adult--ledge_sit sleep", "94": "typing typing_3 typing_4", "95": "sit_crossed", "96": "baby--ledge_dangle", "98": "ancient--ledge_sit legendary--ledge_sit", "99": "baby--sit_crossed"},
    "olo_24fps": {"78": "star_eyes", "79": "sit", "82": "theme_feast trip typing typing_3 typing_4", "83": "annoyed resist", "84": "arm_wave check_map check_phone check_pockets crawl dust_sleeve ledge_sit peace_sign pull_window recline sprawl turn_around", "85": "giggle hands_on_hips heel_tap over_shoulder push_window read shoulder_bounce sit_crossed stop wink", "86": "adjust_pin blush look_up salute shuffle", "87": "jazz_dance kneel pout theme_eat wave_both whistle", "88": "cheer daydream landing lie_back stretch_arms trace_circle", "89": "check_badge drink eye_roll laugh spin strut toast toe_tap", "90": "tie_scarf", "91": "sleep", "94": "ledge_dangle"},
    "orbi_navy_3x": {"114": "trip", "118": "crawl", "121": "theme_interact"},
    "orbi_pink_3x": {"114": "trip", "118": "crawl", "121": "theme_interact"},
    "plugsuit_pilot_zero": {"72": "eva_entry_plug_boarding lcl_synchro_calibration"},
    "prism_netrunner": {"72": "sleep", "87": "quickhack_breach_protocol sit"},
    "raven_etching_4x": {"77": "typing typing_3", "85": "kneel meditate", "88": "daydream typing_4", "90": "stop", "92": "remove_heels", "94": "sit", "108": "lie_back"},
    "raven_paper_4x": {"86": "meditate", "88": "daydream stop typing typing_3", "90": "typing_4", "94": "ledge_sit sit_crossed", "96": "sit"},
    "reze_paper_violet_3x": {"61": "sprawl", "64": "recline", "69": "sit_crossed", "72": "sleep", "74": "crawl", "86": "read", "88": "ledge_sit"},
    "rubber_pirate": {"72": "meat_feast"},
    "ruby_idol": {"88": "solo_pose", "89": "cheer", "97": "sit"},
    "ruby_pastoral_hd": {"84": "sprawl", "91": "sit", "94": "sleep", "109": "typing typing_3 typing_4", "111": "crimson_crossing", "112": "sit_crossed", "125": "false_start leotard_ledge_dangle", "144": "ledge_dangle ledge_sit"},
    "scarlet_duelist": {"115": "meat meat_feast", "117": "sit", "120": "crawl", "122": "dash sleep"},
    "serpent_duelist": {"115": "sit", "122": "crawl dash sleep"},
    "serpent_heiress": {"115": "sit", "122": "crawl dash sleep"},
    "shadow_mystic": {"75": "floating_leg_cross_lounge", "84": "sleep"},
    "shadow_wolf": {"116": "landing"},
    "shadow_wolf_3x": {"87": "blush typing_3", "88": "check_map dust_sleeve peace_sign sketch typing_4", "89": "check_phone check_pockets drink eye_roll read star_eyes", "90": "yawn", "92": "sleep typing", "95": "ledge_sit", "97": "sit", "98": "sit_crossed", "110": "crawl dash sprint"},
    "starlight_witch_paper_3x": {"63": "sleep", "68": "sit_crossed", "69": "sit", "79": "recline", "83": "meditate", "92": "ledge_sit"},
    "steam_brawler": {"73": "sleep", "78": "crawl", "86": "cheer"},
    "steam_bruiser": {"73": "sleep", "78": "crawl", "86": "cheer"},
    "triple_blade_wanderer": {"76": "santoryu", "77": "crawl", "89": "run"},
    "viper": {"83": "sit", "87": "missile_lock"},
    "viper_lantern_3x": {"75": "typing_3", "88": "typing", "90": "sit sit_crossed", "99": "sleep", "110": "ledge_sit"},
    "vocal_cyber_idol": {"81": "sleep", "89": "crawl"},
    "weather_navigator": {"86": "landing", "89": "crawl"},
    "yor_plugsuit_hd": {"87": "sprawl", "104": "run", "105": "sit"},
    "yoruichi_sunset_arc_3x": {"64": "sit sit_crossed", "68": "sleep", "70": "kneel sprawl", "72": "meditate", "77": "ledge_sit", "80": "recline remove_heels", "83": "theme_eat", "88": "pants_run", "90": "pants_landing_front", "91": "typing_3", "106": "resist", "118": "sprint", "126": "run"},
    "zero_two_mesh_hd_v2": {"68": "typing_3", "80": "sit typing", "84": "recline", "101": "sleep", "102": "sit_crossed", "128": "ledge_sit", "132": "ledge_dangle"},
  };
  const byShell = new Map();
  for (const [slug, groups] of Object.entries(ClipScaleData)) {
    const clips = new Map();
    for (const [percent, actions] of Object.entries(groups)) {
      for (const key of actions.split(' ')) clips.set(key, Number(percent) / 100);
    }
    byShell.set(slug, clips);
  }
  function resolve(url, contact) {
    if (typeof url !== 'string' || /^(?:data|blob|https?):/i.test(url)) return null;
    const parts = url.split(/[?#]/, 1)[0].match(/(?:^|\/)([\w-]+)\/(?:sheets\/)?([\w-]+)\.(?:webp|gif|png)$/i);
    if (!parts) return null;
    const [, slug, file] = parts;
    const key = file.replace(/_strip$/, '');
    const scale = byShell.get(slug)?.get(key);
    if (!scale) return null;
    // Keep ground contact on the original foot line. A running window
    // perch or ride supplies its own hip, hand or deck contact instead.
    const action = key.split('--').pop();
    // This pack draws jumps in the upper half of its frame.
    const halfFrame = slug === 'cyber_ta_v12b_3x' && /^(?:jump|jump_front|jump_high|wall_jump|bounce)$/.test(action);
    const anchor = Number.isFinite(contact) ? contact : halfFrame ? 0 :
      /^(?:jump|fall|float|flip|bounce|wall_jump|balloon|dragged|descend|climb|cling|grab_wall)/.test(action) ? .5 :
      /^ceiling/.test(action) ? .06 : .935;
    return {scale, anchor};
  }
  const applied = new WeakMap();
  function apply(img, src, contact) {
    const value = resolve(src, contact);
    const style = img.style;
    if (value) {
      if (!applied.has(img)) applied.set(img, {scale: style.scale, transformOrigin: style.transformOrigin});
      style.scale = String(value.scale);
      style.transformOrigin = '50% ' + (value.anchor * 100) + '%';
    } else if (applied.has(img)) {
      Object.assign(style, applied.get(img));
      applied.delete(img);
    }
    return value;
  }
  function bounds(rect, value) {
    if (!rect || !value) return rect;
    const {scale, anchor} = value;
    return {
      left: .5 + (rect.left - .5) * scale, right: .5 + (rect.right - .5) * scale,
      top: anchor + (rect.top - anchor) * scale, bottom: anchor + (rect.bottom - anchor) * scale
    };
  }
  // Apply on decode rather than on a state request. This also covers a
  // fallback to idle, where a previous correction must be cleared.
  if (typeof document !== 'undefined') document.addEventListener?.('load', event => {
    const img = event.target;
    if (img.matches?.('#stageMascotImg, .swarm-stage-actor-img, .labs-qa-actor-img')) {
      apply(img, img.currentSrc || img.src);
    }
  }, true);
  return {resolve, apply, bounds};
})();
if (typeof module !== 'undefined') module.exports = ClipScale;
