// A ride moves the whole actor. The artwork and contact points belong to its profile.
// Distances are in sprite widths or heights. All times below are in seconds.
const AirRide = (() => {
  'use strict';
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const turn = Math.PI * 2;
  const library = typeof ShellLibrary !== 'undefined' ? ShellLibrary : require('../shell_library.js');
  const surfaces = typeof SurfaceMotion !== 'undefined' ? SurfaceMotion : require('./surface_motion.js');
  const profiles = new Map();

  // One painting per family, including classic and store aliases. Deck and front lip
  // are measured in the cropped WebP. Foot lines are relative to each idle canvas.
  function mount(art, label, width, [pixels, height, deck, lip], feet) {
    const vehicle = {
      art, label, width, icon: 'trayCarpet',
      sizeLabel: art === 'flower-scroll' ? 'Carpet size' : 'Ride size',
      surface: deck / height, edge: lip / height, depth: width * (height - deck) / pixels,
      speed: 1.18, bob: .033, period: 3.6
    };
    for (const [id, standing] of Object.entries(feet)) {
      if (profiles.has(id)) throw new Error('Duplicate air ride for ' + id);
      profiles.set(id, {...vehicle, standing});
    }
  }

  mount('golden-nimbus', 'Golden Nimbus', 1.02, [729, 238, 55, 87], {goku: .932});
  mount('pistil-mech', 'Pistil mech', 1.06, [744, 274, 113, 133], {
    zero_two_mesh_hd_v2: .938, horned_darling: .964, carmine_pilot: .922,
    zero_two_plugsuit_12fps: .938, zerotwo: .938, zero_two: .938
  });
  mount('wish-star', 'Wish star', 1.15, [662, 274, 97, 147], {kirby_painted: .932});
  mount('flower-scroll', 'Iris carpet', 1.32, [727, 250, 110, 167], {
    ino_apricot_bloom: .948, ino_apricot_silk: .943, ino_yamanaka: .938
  });
  mount('twin-lotus', 'Twin lotus', 1.04, [740, 285, 91, 125], {
    hinata_plum_blossom: .94, hinata_24fps: .932, lavender_fist: .953, hinata: .932
  });
  mount('straw-hat', 'Straw hat', 1, [748, 270, 46, 100], {
    luffy_reed_hd_v2: .938, luffy_gear5_toon_6x: .927, luffy_gear5_reed_6x: .943,
    black_nika_4x: .927, rubber_pirate: .922, elastic_captain: .927,
    steam_brawler: .922, steam_bruiser: .922, sun_liberator: .927,
    luffy: .938, luffy_24fps: .938, luffy_gear5_24fps: .938
  });
  mount('midnight-moon', 'Midnight moon', 1.08, [692, 240, 102, 133], {nightlight_pastoral_hd: .901});
  mount('snow-plume', 'Snow plume', 1, [716, 236, 100, 128], {milk_pastoral_hd: .906});
  mount('copper-ginkgo', 'Copper ginkgo', 1.03, [676, 252, 50, 71], {mote_24fps: .932, mote_ginkgo: .922});
  mount('trail-compass', 'Trail compass', 1.04, [721, 290, 95, 117], {brio_lantern_ink: .927, brio_24fps: .932});
  mount('jade-leaf', 'Jade leaf', 1.05, [670, 249, 99, 153], {olo_24fps: .875});
  mount('cherry-basket', 'Cherry basket', 1, [745, 223, 42, 69], {ruby_pastoral_hd: .938});
  mount('phantom-skiff', 'Phantom skiff', 1.11, [602, 239, 72, 98], {ghostshell: .859});
  mount('wisp-lantern', 'Wisp lantern', 1, [643, 230, 32, 56], {ghostshell_ghost: .823});
  mount('brass-orbit', 'Brass orbit', 1.08, [643, 272, 104, 142], {orbi_navy_3x: .766, orbi_navy: .849});
  mount('sugar-orbit', 'Sugar orbit', 1.09, [643, 271, 105, 141], {orbi_pink_3x: .766, orbi_pink: .849});
  mount('reef-pearl', 'Reef pearl', 1, [695, 276, 131, 159], {aria_reef_3x: .943, aria: .922, toko: .943});
  mount('gravity-ring', 'Gravity ring', 1.05, [705, 220, 63, 99], {antigravity_3x: .943, antigravity: .964});
  mount('ember-koi', 'Ember koi', 1.08, [741, 221, 72, 84], {kaori_pastoral_3x: .943, kaori: .922});
  mount('jade-hummingbird', 'Jade hummingbird', 1.08, [736, 261, 84, 99], {viper_lantern_3x: .943, viper: .964});
  mount('solar-lotus', 'Solar lotus', 1, [711, 267, 79, 93], {ignis_papercraft_3x: .932, ignis: .922});
  mount('spirit-brush', 'Spirit brush', 1.1, [714, 261, 88, 105], {shadow_wolf_3x: .943, shadow_wolf: .922});
  mount('paper-astrolabe', 'Paper astrolabe', 1.06, [747, 224, 58, 87], {
    starlight_witch_paper_3x: .938, starlight_witch: .927
  });
  mount('clover-circuit', 'Clover circuit', 1, [744, 115, 20, 38], {cyber_ta_v12b_3x: .932, cyber_ta: .927});
  mount('antler-sled', 'Antler sled', 1.12, [605, 270, 109, 145], {
    chopper_lit_hd_v2: .938, candy_reindeer: .964, chopper: .938
  });
  mount('storm-compass', 'Storm compass', 1, [686, 225, 41, 61], {
    nami_east_blue_3x: .932, nami_scarlet_3x: .932, nami_sunwash_3x: .932,
    weather_navigator: .953, nami: .932
  });
  mount('serpent-barge', 'Serpent barge', 1.12, [670, 265, 116, 134], {
    boa_hancock_ink_pond: .932, boa_hancock_amber_dream: .932
  });
  mount('bloom-folio', 'Bloom folio', 1, [692, 216, 43, 73], {flora_archaeologist: .953, robin: .953});
  mount('three-blades', 'Three blades', 1, [692, 253, 45, 74], {triple_blade_wanderer: .964, zoro: .964});
  mount('flambe', 'Flambé', 1, [695, 228, 39, 56], {flame_chef: .953, sanji: .953});
  mount('ivory-sonata', 'Ivory sonata', 1, [662, 246, 55, 77], {soul_bard: .953, brook: .953});
  mount('polar-sub', 'Polar sub', 1, [660, 257, 78, 98], {spatial_surgeon: .919, law: .919});
  mount('pop-seed', 'Pop seed', 1, [706, 260, 83, 118], {slingshot_inventor: .958, usopp: .958});
  mount('cola-cruiser', 'Cola cruiser', 1, [652, 248, 68, 84], {cola_cyborg: .958, franky: .958});
  mount('tidal-crest', 'Tidal crest', 1, [683, 274, 104, 130], {ocean_paladin: .958, jinbe: .958});
  mount('bamboo-blossom', 'Bamboo blossom', 1, [725, 276, 106, 129], {
    nezuko_snow_blossom_3x: .938, bamboo_guardian: .922, nezuko: .938
  });
  mount('obsidian-wings', 'Obsidian wings', 1.06, [726, 213, 81, 104], {
    raven_etching_4x: .943, raven_paper_4x: .943, shadow_mystic: .927,
    raven_24fps: .943
  });
  mount('stormglass-wave', 'Stormglass wave', 1.11, [717, 190, 102, 119], {
    korra_stormglass_4x: .938, elemental_champion: .922, korra: .938
  });
  mount('paper-lily', 'Paper lily', 1, [741, 187, 52, 66], {
    cc_paper_lily_3x: .938, emerald_empress: .927, cc_24fps: .938
  });
  mount('infinity-vortex', 'Infinity vortex', 1, [735, 201, 81, 98], {
    gojo_infinity_3x: .932, limitless_sorcerer: .953, gojo: .932
  });
  mount('lightning-cat', 'Lightning cat', 1.06, [732, 209, 67, 88], {
    yoruichi_sunset_arc_3x: .932, flash_goddess: .927, yoruichi_24fps: .932
  });
  mount('time-board', 'Time board', 1.13, [727, 161, 42, 63], {
    ekko_firelight_3x: .932, chronobreak_scout: .922, ekko: .932
  });
  mount('jade-terrace', 'Jade terrace', 1, [676, 205, 38, 57], {kaajal: .932});
  mount('marigold-swing', 'Marigold swing', 1, [623, 236, 74, 88], {mother: .932});
  mount('thorn-chariot', 'Thorn chariot', 1.08, [726, 191, 53, 75], {
    yor_plugsuit_hd: .943, yor_plugsuit: .943, thorn_assassin: .943,
    yor_thorn_dress_hd: .943, yor_forger_24fps: .943
  });
  mount('lunar-prism', 'Lunar prism', 1.07, [696, 177, 32, 52], {
    lucy_netrunner_hd: .932, prism_netrunner: .927, lunar_lounger: .922,
    lucy_24fps: .932, lucy_lounge_12fps: .932
  });
  mount('chain-halo', 'Chain halo', 1, [669, 196, 32, 56], {makima_24fps: .938});
  mount('violet-eclipse', 'Violet eclipse', 1, [716, 240, 63, 77], {reze_paper_violet_3x: .932});
  mount('phoenix-mech', 'Phoenix mech', 1.11, [673, 243, 80, 107], {crimson_ace: .927, kallen_24fps: .927});
  mount('arctic-lancer', 'Arctic lancer', 1.08, [726, 283, 134, 155], {
    plugsuit_pilot_zero: .927, rei_ayanami_24fps: .927
  });
  mount('royal-gambit', 'Royal gambit', 1, [693, 258, 93, 112], {masked_tactician: .927, zero_lelouch_24fps: .927});
  mount('blade-pod', 'Blade pod', 1, [752, 179, 27, 41], {automata_blade: .922});
  mount('moss-cradle', 'Moss cradle', 1.08, [688, 241, 60, 84], {forest_automaton: .964, roz: .964});
  mount('ion-saucer', 'Ion saucer', 1, [717, 208, 35, 59], {cyra: .964});
  mount('shark-rocket', 'Shark rocket', 1.04, [689, 200, 57, 73], {loose_cannon: .927, jinx: .927});
  mount('atlas-gauntlet', 'Atlas gauntlet', 1.06, [696, 243, 80, 101], {impact_brawler: .922, vi: .922});
  mount('hex-rail', 'Hex rail', 1, [702, 197, 37, 54], {hex_sheriff: .922, caitlyn: .922});
  mount('sun-filigree', 'Sun filigree', 1, [744, 220, 32, 51], {gilded_stateswoman: .922, mel: .922});
  mount('serpent-broom', 'Serpent broom', 1.08, [731, 234, 63, 86], {
    serpent_duelist: .922, serpent_heiress: .917, draco: .922,
    draco_24fps: .922
  });
  mount('scarlet-broom', 'Scarlet broom', 1.08, [726, 223, 56, 78], {scarlet_duelist: .922, harry: .922});
  mount('ruby-stage', 'Ruby stage', 1, [639, 269, 102, 127], {ruby_idol: .953, jennie: .953});
  mount('synth-wave', 'Synth wave', 1, [747, 234, 90, 110], {vocal_cyber_idol: .922});
  mount('dream-cushion', 'Dream cushion', 1, [673, 267, 77, 98], {
    cozy_hoodie_chibi: .854, menhera: .854, menhera_chan: .854
  });
  mount('moon-ribbon', 'Moon ribbon', 1, [728, 299, 105, 131], {moon_guardian: .922});
  mount('roller-deck', 'Roller deck', 1, [734, 210, 53, 79], {skate_cadet: .964});
  mount('astral-nova', 'Astral nova', 1, [733, 236, 56, 83], {vesper: .922});
  mount('kingdom-key', 'Kingdom key', 1, [1180, 535, 236, 268], {sora: .94});
  mount('spotlight', 'Spotlight', 1, [1211, 488, 234, 273], {lisa: .94});

  // Older desktop-only companions use the conventional idle.gif without a manifest.
  // A published clip table always wins, even when it intentionally omits an action.
  const classic = {idle: 'idle.gif'};
  function filesFor(shell) {
    return shell?.capabilities?.clips || library.record(shell)?.files || classic;
  }

  function profile(shell) {
    const id = library.id(shell);
    const vehicle = profiles.get(id);
    if (!vehicle) return null;
    const files = filesFor(shell);
    if (!files.idle) return null;
    const legacy = library.legacyEdgeSeat(shell);
    const seat = legacy ? (legacy.file !== files.idle ? 'legacySeat' : null) : library.edgeSeatKey(shell);
    const sit = seat && seat !== 'idle' && (seat === 'legacySeat' || files[seat] && files[seat] !== files.idle)
      ? seat : null;
    // The Firelight idle already contains a board. Its relaxed stance has clear feet.
    const stand = id === 'ekko_firelight_3x' && files.hands_on_hips ? 'hands_on_hips' : 'idle';
    const clips = {
      stand, sit,
      board: files.jump_front ? 'jump_front' : null,
      land: files.landing_front ? 'landing_front' : null,
      lower: id === 'ino_apricot_silk' && files.kneel ? 'kneel' : null
    };
    const seated = legacy?.contact ?? surfaces.seatHeight({shell, assetDir: shell.assetDir || id});
    return {...vehicle, clips, seated, files: sit === 'legacySeat' ? {...files, legacySeat: legacy.file} : files};
  }

  function canSit(p) {
    return !!profile(p.shell)?.clips.sit;
  }

  function seconds(p, key, fallback) {
    if (!key) return fallback;
    const durations = p.shell.capabilities?.motion?.durations;
    return (durations?.[filesFor(p.shell)[key]] || durations?.[key]) / 1000 || fallback;
  }
  function limits(p, r) {
    const margin = Math.min(p.width * Math.max(0, r.skin.width * p.rideScale - 1) / 2, Math.max(0, (p.rightWallX - p.leftWallX) / 2));
    const left = p.leftWallX + margin, right = Math.max(left, p.rightWallX - margin);
    const top = p.ceilingY + p.height * r.contact;
    const bottom = Math.max(top, p.floorY + p.height * Math.min(r.contact, 1 - r.skin.depth * p.rideScale));
    return {left, right, top, bottom};
  }
  function place(p, r, x, deck) {
    const b = limits(p, r);
    p.x = clamp(x, b.left, b.right);
    r.deck = clamp(deck, b.top, b.bottom);
    p.y = r.deck - r.contact * p.height;
  }
  function pose(p, r, kind) {
    const key = r.skin.clips[kind];
    r.clip = key && r.files[key] ? key : r.skin.clips.stand;
    r.contact = kind === 'sit' ? r.skin.seated : r.skin.standing;
    r.artContact = kind === 'sit' ? r.skin.edge : r.skin.surface;
    p.setState(kind === 'sit' ? 'ledge_dangle' : kind === 'board' ? 'jump' : kind === 'land' ? 'land' : 'idle');
    p.currentFallbackGif = r.files[r.clip];
    p.currentActionName = r.clip;
  }
  function changePosture(p, r, sit) {
    r.sit = sit;
    const lower = r.skin.clips.lower;
    // Use the approach to the lowest pose of an optional kneeling clip.
    r.lowering = sit && lower && r.files[lower] ? seconds(p, lower, 1) * .5 : 0;
    pose(p, r, r.lowering ? 'lower' : sit ? 'sit' : 'stand');
    place(p, r, p.x, r.deck);
  }
  function alignCourse(p, r) {
    const {left, right} = limits(p, r);
    const t = clamp((p.x - left) / Math.max(1, right - left), 0, 1);
    // Invert the cosine arc so resuming anywhere on screen never snaps to a waypoint.
    r.angle = Math.acos(1 - 2 * t) * r.direction;
  }
  function resize(p, scale) {
    if (!Number.isFinite(scale)) return;
    p.rideScale = clamp(scale, .5, 1.5);
    const r = p.airRide;
    if (!r) return;
    if (r.phase === 'fly' || r.phase === 'lift') {
      place(p, r, p.x, r.deck);
      if (r.phase === 'fly') alignCourse(p, r);
    }
    p._emitTick();
  }
  function cruise(p, r, hold) {
    alignCourse(p, r);
    r.phase = 'fly';
    r.hold = hold;
    r.time = 0;
    r.base = r.deck;
    r.lean = 0;
    r.reveal = 1;
  }
  function finish(p) {
    p.airRide = null;
    p.vx = p.vy = 0;
    p.frontAir = false;
  }
  function command(p, action, skin = profile(p.shell)) {
    if (!skin || p.isDragging || p.isPinned || p.isSnoozed) return false;
    const sit = action === 'ride_sit';
    const files = skin.files || filesFor(p.shell);
    if (sit && !files[skin.clips.sit]) return false;
    let r = p.airRide;
    if (!r) {
      if (!sit && action !== 'ride_stand') return false;
      p.groupPlay?.cancel?.('ride');
      p.actionGeneration = (p.actionGeneration || 0) + 1;
      p.interruptPlan?.('ride');
      p.detachFromStack?.(false);
      p.setQaHoldMode?.(false);
      p.isDeploymentDrop = false;
      p._playback = null;
      p.frontFlight = p.neighborArc = p.groupPlay = null;
      p.customActionHoldRemainingMs = p._raceSpeedOverride = p.vx = p.vy = 0;
      p.actionQueue = [];
      p.currentActionAutonomous = false;
      r = p.airRide = {skin, files, sit, phase:'board', time:0, hold:false,
        direction: p.x <= (p.leftWallX + p.rightWallX) / 2 ? 1 : -1,
        startY:p.y, startX:p.x, deck:p.y + skin.standing * p.height,
        lean:0, reveal:0, boarding:seconds(p, skin.clips.board, .46),
        landing:seconds(p, skin.clips.land, .42)};
      pose(p, r, 'board');
    } else if (action === 'ride_land') {
      if (r.phase === 'descend' || r.phase === 'land') return false;
      changePosture(p, r, false);
      r.phase = 'descend';
      r.time = 0;
      r.startY = p.y;
      r.seconds = clamp(Math.abs(p.floorY - p.y) / (p.height * 3.2), .65, 2.2);
      r.lean = 0;
      r.hold = false;
    } else if (action === 'ride_pause' && r.phase === 'fly') {
      cruise(p, r, !r.hold);
    } else if ((sit || action === 'ride_stand') && r.phase === 'fly') {
      changePosture(p, r, sit);
    } else return false;
    p._emitTick();
    return true;
  }
  function drag(p) {
    const r = p.airRide;
    if (r.phase !== 'fly') {
      r.sit = false;
      pose(p, r, 'stand');
    }
    place(p, r, p.x, p.y + r.contact * p.height);
    cruise(p, r, true);
    p.vx = p.vy = 0;
  }
  function tick(p, dt) {
    const r = p.airRide, {skin} = r, h = p.height;
    if (r.resizing && r.phase === 'fly') return;
    const b = limits(p, r);
    r.time += dt;
    const t = length => clamp(r.time / length, 0, 1);
    if (r.phase === 'board') {
      // The craft sweeps under the ascending feet and catches them at the apex.
      const u = t(r.boarding), v = ease(u);
      const lift = Math.min(h * .42, Math.max(0, r.startY - p.ceilingY));
      p.x = mix(r.startX, clamp(r.startX, b.left, b.right), v);
      p.y = r.startY - lift * v - Math.min(lift * .23, h * .08) * Math.sin(u * Math.PI);
      r.reveal = ease(clamp((u - .15) / .8, 0, 1));
      r.deck = p.y + (r.contact + .30 * (1 - v)) * h;
      if (u === 1) {
        r.phase = 'lift';
        r.time = 0;
        r.from = r.deck;
        r.to = Math.min(r.from, mix(b.top, b.bottom, .50));
        pose(p, r, 'land');
      }
    } else if (r.phase === 'lift') {
      const u = t(Math.max(1.35, r.landing));
      if (r.time >= r.landing && r.clip === skin.clips.land) pose(p, r, 'stand');
      place(p, r, p.x, mix(r.from, r.to, ease(u)) + Math.sin(turn * u) * h * .045);
      if (u === 1) {
        changePosture(p, r, r.sit);
        cruise(p, r, false);
      }
    } else if (r.phase === 'fly') {
      if (r.lowering > 0) {
        r.lowering = Math.max(0, r.lowering - dt);
        if (!r.lowering) pose(p, r, 'sit');
      }
      const radius = (b.right - b.left) / 2;
      const ramp = ease(t(.65));
      const speed = skin.speed * p.width * p.paceFactor;
      if (!r.hold && !p.isAttentiveHold && radius > 0) {
        r.angle += dt * Math.min(.95, speed / radius) * ramp;
        r.direction = Math.sin(r.angle) < 0 ? -1 : 1;
        p.x = b.left + radius * (1 - Math.cos(r.angle));
      }
      const wave = turn * r.time / skin.period;
      const swell = r.hold ? 0 : .13 * (Math.sin(wave * .41 + .3) - Math.sin(.3));
      const lift = h * ramp * (skin.bob * Math.sin(wave) + swell);
      r.base = clamp(r.base, b.top, b.bottom);
      r.lean = (r.hold ? 0 : -2.4 * Math.sin(r.angle)) * ramp + .7 * Math.sin(wave);
      place(p, r, p.x, r.base + lift);
    } else if (r.phase === 'descend') {
      const u = t(r.seconds);
      p.y = mix(r.startY, p.floorY, ease(u));
      r.deck = p.y + r.contact * h;
      r.reveal = 1 - ease(clamp((u - .65) / .35, 0, 1));
      if (u === 1) {
        r.phase = 'land';
        r.time = 0;
        pose(p, r, 'land');
      }
    } else if (r.phase === 'land' && r.time >= r.landing) {
      finish(p);
      p.setState('idle');
      p.behaviorCountdown = 1400;
    }
  }
  return {profile, canSit, command, tick, drag, resize, finish};
})();
if (typeof module !== 'undefined') module.exports = AirRide;
