// Landmarks use Deploy's 960 × 540 coordinates. A portrait print exposes
// more sky and narrows the view, keeping the same scale at the landing.
const StageIslandEffects = (() => {
  const { light, spark, pulse, easeOut } =
    typeof ShellLight !== 'undefined' ? ShellLight : require('../../../../../shared/scenes/shell_light.js');
  const { sin, cos, PI } = Math;
  const tau = 2 * PI;
  const cycle = (time, duration, phase = 0) => (time / duration + phase) % 1;
  const fade = u => sin(PI * u);

  function oval(ctx, x, y, rx, ry, color, alpha, rotation = 0) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, tau);
    ctx.fill();
  }

  function ring(ctx, x, y, rx, ry, color, alpha, width = 2, start = 0, length = tau) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, start, start + length);
    ctx.stroke();
  }

  function lanterns(ctx, t, points, color = '#ffae45') {
    for (const [x, y] of points) {
      const energy = .48 + .13 * sin(t * 3 + x) + .08 * sin(t * 7.7 + y);
      light(ctx, x, y, 52, color, energy);
      light(ctx, x, y, 14, '#fffac7', energy);
    }
  }

  function fireflies(ctx, t, color, count = 13) {
    for (let i = 0; i < count; i++) {
      const x = 245 + i * 139 % 462 + 29 * sin(t * .93 + i * 3) + 10 * cos(t * 1.65 + i);
      const y = 110 + i * 83 % 206 + 25 * cos(t * .8 + i * 5) + 8 * sin(t * 2 + i);
      const a = .12 + .85 * (.5 + .5 * sin(t * (1.3 + i % 4 * .42) + i * 3)) ** 2;
      light(ctx, x, y, 20, color, a);
      oval(ctx, x, y, 2.8, 2.8, '#fffed1', a);
    }
  }

  // A blade rolls edge-on mid-flight. Nearby petals tumble faster than the
  // distant ones, but all pick up the same crosswind.
  function breeze(ctx, t, color, petals = false, sky = 0) {
    for (let i = 0; i < 13 + sky / 27; i++) {
      const u = cycle(t, 5.2 + i % 4 + sky / 50, i * .38197);
      const angle = 2.8 * t + 5 * i;
      const x = 190 + (i * 131 % 380) + u * 194 + 34 * sin(t * 1.25 + i);
      const y = 64 - sky + u * (260 + sky + i % 3 * 38) + sin(angle * .6) * 19;
      const size = 5 + i % 4;
      oval(ctx, x, y, size, size * (.12 + .4 * Math.abs(cos(angle))),
        i % 3 ? color : (petals ? '#fff1ed' : '#ffe596'), .91 * fade(u), .65 * sin(angle) + i);
    }
  }

  function ripple(ctx, x, y, radius, u, color = '#c9ffff') {
    const r = 5 + radius * u;
    ring(ctx, x, y, r, r * .26, color, .68 * fade(u), 2.4 - u, .18, 2.85);
    ring(ctx, x, y, r, r * .26, color, .39 * fade(u), 2, 3.72, 1.99);
  }

  function cascade(ctx, t, x, top, width, length, lava = false) {
    const color = lava ? '#fff593' : '#dcffff';
    const speed = lava ? 1.3 : .68;
    for (let i = 0; i < 14; i++) {
      const u = cycle(t, speed + i % 3 * .11, i * .618);
      const offset = width * ((i * .38197) % 1 - .5);
      const y = top + length * (.4 * u + .6 * u * u);
      oval(ctx, x + offset, y, 1 + .6 * (i % 3), (6 + i % 4 * 3) * fade(u),
        color, .7 * fade(u));
    }
    light(ctx, x, top, width + 15, color, .38 + .15 * sin(7 * t));
  }

  function spray(ctx, t, x, y, color) {
    for (let i = 0; i < 15; i++) {
      const u = cycle(t, .5 + i % 4 * .09, i * .382);
      const dx = (i % 2 ? 1 : -1) * (8 + u * (13 + i * 2));
      const dy = (66 + 19 * (i % 5)) * u * (1 - u);
      oval(ctx, x + dx, y - dy, 1.8, 2.6, color, .84 * fade(u));
    }
    light(ctx, x, y, 59, color, .48 + .12 * sin(t * 8));
  }

  function frost(ctx, t, sky = 0) {
    for (let i = 0; i < 35 + sky / 12; i++) {
      const u = cycle(t, 5 + i % 6 + sky / 50, i * .617);
      const size = 1.6 + i % 4 * .61;
      const x = 165 + i * 147 % 605 + 28 * cos(t + i) + 36 * u;
      oval(ctx, x, 32 - sky + (322 + sky) * u, size, size, '#ffffff', .94 * fade(u));
    }
  }

  function aurora(ctx, t, y) {
    // Bands of light follow a slow travelling wave above the ice.
    for (let i = 0; i < 52; i++) {
      const x = 300 + 7 * i;
      const a = t * .86 + i * .145;
      const h = 56 + 23 * sin(2 * a);
      const base = y + 17 * sin(a) + 9 * sin(i * .32);
      const g = ctx.createLinearGradient(0, base - h, 0, base + 12);
      g.addColorStop(0, '#9c87ff00');
      g.addColorStop(.85, '#70ffde');
      g.addColorStop(1, '#85faff00');
      ctx.fillStyle = g;
      ctx.globalAlpha = (.22 + .13 * cos(a)) * fade(i / 52);
      ctx.fillRect(x, base - h, 7, h + 12);
    }
  }

  function orbit(ctx, t, y, rx, ry, color) {
    const a = t * .84;
    for (let i = 1; i <= 14; i++) {
      ring(ctx, 480, y, rx, ry, color, .68 * (1 - i / 15), 2.5, a - i * .055, .057);
    }
    spark(ctx, 480 + rx * cos(a), y + ry * sin(a), 6, color, .98);
  }

  function embers(ctx, t, color, y) {
    for (let i = 0; i < 21; i++) {
      const u = cycle(t, 2.3 + i % 4 * .37, i * .618);
      const x = 248 + i * 173 % 459 + u * 25 + 11 * sin(4 * u + i);
      const h = y - u * (137 + i % 5 * 26);
      const alpha = fade(u) * (.77 + .21 * sin(i + t * 9));
      light(ctx, x, h, 14, color, alpha);
      oval(ctx, x, h, 1.9, 3 + i % 3, i % 3 ? color : '#fff3a2', alpha, .27 * sin(t + i));
    }
  }

  function flames(ctx, t, x, y) {
    light(ctx, x, y, 79, '#ff7624', .51 + .17 * sin(6.7 * t + x));
    for (let i = 0; i < 7; i++) {
      const u = cycle(t, .69 + .13 * (i % 3), i * .38197);
      const base = x - 24 + 8 * i;
      const h = (19 + 8 * (i % 3)) * fade(u);
      const tip = base + 7 * sin(8 * t + i);
      ctx.beginPath();
      ctx.moveTo(base - 8, y);
      ctx.quadraticCurveTo(base - 6, y - h * .65, tip, y - h);
      ctx.quadraticCurveTo(tip + 1, y - h * .33, base + 8, y);
      ctx.fillStyle = i % 2 ? '#ff8b20' : '#ffe557';
      ctx.globalAlpha = .72 * fade(u);
      ctx.fill();
    }
  }

  const habitats = {
    yggdrasil_nocturne(ctx, t) {
      lanterns(ctx, t, [[392,106], [578,95], [677,144]], '#ffda63');
      for (const x of [261, 691]) light(ctx, x, 335, 65, '#56ffea', .44 + .24 * sin(t * 1.9 + x));
      fireflies(ctx, t, '#d7ff70', 18);
    },
    spirit_lagoon(ctx, t) {
      lanterns(ctx, t, [[331,144]]);
      for (const [x, y] of [[357,303], [563,245], [652,244], [672,269]]) {
        light(ctx, x, y, 32, '#ffdf76', .5 + .26 * sin(t * 2 + x));
        ripple(ctx, x, y + 7, 42, cycle(t, 2.7, x * .02));
      }
      for (let i = 0; i < 24; i++) {
        const u = cycle(t, 1.9 + i % 3 * .7, i * .618);
        const x = (i % 2 ? 560 : 269) + i * 43 % 85 + u * 31;
        const y = (i % 2 ? 174 : 326) + i * 17 % 42;
        oval(ctx, x, y, 14 * fade(u), 1.6, '#efffff', .86 * fade(u));
      }
    },
    sakura_falls(ctx, t) {
      cascade(ctx, t, 552, 133, 41, 118);
      cascade(ctx, t, 315, 385, 37, 130);
      spray(ctx, t, 550, 253, '#aeffff');
      for (let i = 0; i < 3; i++) ripple(ctx, 548, 262, 76, cycle(t, 2.24, i / 3));
      lanterns(ctx, t, [[213,295], [348,243], [390,349], [581,349], [660,281], [731,310]]);
      breeze(ctx, t, '#ff9cce', true);
    },
    aurora_citadel(ctx, t) {
      aurora(ctx, t, 100);
      light(ctx, 480 + 84 * sin(t * .86), 339, 83, '#6dffe4', .48);
      for (const x of [367, 618]) cascade(ctx, t, x, 188, 31, 86);
      frost(ctx, t);
    },
    astral_library(ctx, t) {
      lanterns(ctx, t, [[276,280], [318,218], [416,172], [545,172], [641,218], [685,280]]);
      orbit(ctx, t, 355, 137, 65, '#ffd88d');
      stars(ctx, t, '#ddb4ff');
    },
    kintsugi_forge(ctx, t) {
      for (const [x, y, w, h] of [[366,153,12,110], [500,163,9,65], [599,129,9,99],
        [638,143,6,98], [350,411,38,70], [605,414,34,72]]) cascade(ctx, t, x, y, w, h, true);
      flames(ctx, t, 337, 115);
      flames(ctx, t + .31, 646, 111);
      flames(ctx, t, 378, 272);
      embers(ctx, t, '#ffb52e', 267);
    },
  };

  function stars(ctx, t, color) {
    for (let i = 0; i < 17; i++) {
      const u = cycle(t, 3.2 + i % 4, i * .618);
      const x = 225 + i * 139 % 514;
      const y = 81 + i * 103 % 223 - 35 * u;
      spark(ctx, x, y, (3 + i % 5) * fade(u), color, .86 * fade(u) ** 3);
    }
  }

  function bubbles(ctx, t, color) {
    for (let i = 0; i < 15; i++) {
      const u = cycle(t, 3 + i % 4, i * .618);
      const x = 249 + i * 121 % 445 + 14 * sin(i + t * 1.8);
      const y = 304 - 242 * u, r = (4 + i % 5) * (.8 + u * .36);
      ring(ctx, x, y, r, r, color, .52 * fade(u), 1.7);
      oval(ctx, x - r * .34, y - r * .46, 1.6, 1.6, '#ffffff', .94 * fade(u));
    }
  }

  function rain(ctx, t, windowOnly, sky = 0) {
    for (let i = 0; i < (windowOnly ? 17 : 48 + sky / 7); i++) {
      const u = cycle(t, (windowOnly ? 1.2 : .76 + sky / 270) + i % 4 * .14, i * .618);
      const start = 269 + i * 157 % 463;
      const x = windowOnly ? 409 + i * 37 % 138 : start - u * 41;
      const y = windowOnly ? 16 + u * 126 : 36 - sky + u * (235 + sky);
      oval(ctx, x, y, 1.25, 6 + i % 6, '#c6e8ff', .62 * fade(u), windowOnly ? 0 : .17);
      if (!windowOnly && i < 7) ripple(ctx, start - 41, 256 + i * 17 % 36, 16, u);
    }
  }

  function steam(ctx, t, color) {
    for (let i = 0; i < 12; i++) {
      const u = cycle(t, 3.2 + i % 3 * .8, i * .38197);
      const x = (i % 2 ? 262 : 691) + sin(u * 7 + i) * 22;
      light(ctx, x, 272 - 162 * u, 22 + 60 * u, i % 3 ? '#ffffff' : color, .32 * fade(u));
    }
  }

  // Keep the glints on individual metal edges, lamps, blossoms and facets.
  // Positions are in stage coordinates after centering each print's floor.
  const highlights = {
    moonwood: [[284,149], [589,356], [699,218]],
    featherfield: [[313,261], [578,330]],
    snow_blossom: [[250,140], [670,253]],
    jade_current: [[307,279], [636,261], [497,374]],
    coral_hour: [[659,348], [290,305]],
    first_blossom: [[238,175], [728,201]],
    foremast: [[255,184], [618,382]],
    sunwheel: [[319,244], [641,322]],
    brass_horizon: [[336,296], [624,244]],
    black_sun: [[250,287], [440,426], [687,365]],
    mint_summit: [[232,201], [687,261]],
    berry_frost: [[641,313], [278,296]],
    reef_song: [[687,184], [371,348]],
    manta: [[301,313], [492,365], [670,305]],
    carousel: [[284,184], [653,322]],
    lantern_canal: [[284,356], [687,330]],
    plum_orchard: [[273,166], [532,339]],
    stormglass: [[319,235], [307,313], [584,356]],
    paper_cranes: [[342,339], [607,218]],
    rose_window: [[273,201], [682,210], [480,339]],
    ice_arch: [[561,322], [641,279]],
    paper_fire: [[284,218], [630,322]],
    garnet: [[261,287], [618,365], [699,235]],
    moon_signal: [[250,166], [705,166]],
    acorn: [[267,192], [705,218]],
    storybooks: [[699,201], [324,322]],
    orrery: [[624,210], [497,348]],
    ink_bridge: [[301,227], [589,175], [653,330]],
    golden_ginkgo: [[659,305], [301,313]],
    star_cookie: [[290,348], [457,443], [641,253]],
    lily_hall: [[307,313], [670,253]],
    scales: [[232,132], [474,313]],
    iris_bridge: [[313,244], [693,305]],
    star_map: [[250,201], [509,348]],
    clover: [[330,287], [641,356]],
    azure_vortex: [[290,235], [607,356]],
    sunset_roof: [[301,210], [659,322]],
    tangerine: [[687,227], [376,270]],
    scarlet_compass: [[296,149], [682,201], [630,356]],
    lemon_terrace: [[238,235], [630,322]],
    hourglass: [[324,270], [601,322], [636,408]],
    cloud_beacon: [[572,227], [359,253]],
    lotus_ink: [[255,166], [664,184]],
    amber_palace: [[319,184], [641,184], [480,391]],
    sun_mesa: [[555,313], [290,244]],
    iris_garden: [[301,210], [636,253]],
    pearl_gate: [[284,149], [693,149]],
    opal_arcade: [[382,348], [566,382]],

    antigravity_ta_24fps: [[297,194], [659,183]],
    antigravity_witch_24fps: [[662,153], [482,315]],
    automata_blade: [[280,204]],
    bamboo_guardian: [[380,42], [620,102]],
    candy_reindeer: [[598,99], [628,159], [556,161]],
    carmine_pilot: [[228,274], [728,283]],
    chronobreak_scout: [[573,85], [431,329], [668,311]],
    cola_cyborg: [[406,157], [500,157], [580,157]],
    cozy_hoodie_chibi: [[338,94], [610,79], [678,202]],
    crimson_ace: [[309,303], [546,343]],
    cyra: [[699,204], [601,335]],
    elastic_captain: [[312,215], [574,203], [624,282]],
    elemental_champion: [[601,331]],
    emerald_empress: [[246,192], [459,346], [618,333]],
    fire: [[566,91], [365,369]],
    flame_chef: [[316,248], [671,237]],
    flash_goddess: [[267,250], [685,239]],
    flora_archaeologist: [[291,307], [577,326]],
    forest_automaton: [[284,226], [618,199]],
    ghostshell: [[302,240], [668,268], [396,342]],
    gilded_stateswoman: [[282,257], [676,287], [470,331]],
    hex_sheriff: [[248,162], [716,164], [576,89]],
    horned_darling: [[322,232], [649,296]],
    impact_brawler: [[266,283], [516,313], [681,292]],
    ink: [[273,169]],
    lavender_fist: [[342,290], [584,222]],
    limitless_sorcerer: [[351,292], [635,296]],
    loose_cannon: [[336,274], [619,324]],
    lunar: [[245,200], [672,208], [566,131]],
    lunar_lounger: [[297,246], [583,199]],
    masked_tactician: [[306,276], [579,315]],
    midnight_rose: [[303,266], [662,268]],
    moon_guardian: [[482,79], [317,295], [620,310]],
    ocean_paladin: [[311,297], [646,321]],
    orbi_navy: [[344,286], [593,315]],
    orbi_pink: [[261,194], [627,236]],
    plugsuit_pilot_zero: [[248,276], [715,276], [475,350]],
    prism_netrunner: [[302,205], [692,194], [480,296]],
    rubber_pirate: [[291,202], [315,218]],
    ruby_idol: [[479,126], [478,325], [647,284]],
    scarlet_duelist: [[274,291], [567,242]],
    serpent_duelist: [[480,310], [679,263]],
    serpent_heiress: [[476,70], [482,293]],
    shadow_mystic: [[295,265], [624,256]],
    shadow_wolf: [[394,136], [550,276]],
    skate_cadet: [[341,333], [624,334]],
    slingshot_inventor: [[380,105], [623,147], [479,374]],
    soul_bard: [[344,321], [577,316], [684,251]],
    spatial_surgeon: [[328,307], [599,308]],
    steam_brawler: [[330,220], [621,221], [670,281]],
    steam_bruiser: [[313,296], [606,297]],
    sun_liberator: [[580,305], [393,370]],
    thorn_assassin: [[277,295], [612,326]],
    tide: [[365,309], [616,284]],
    toko: [[366,114], [590,208]],
    triple_blade_wanderer: [[273,261]],
    viper: [[587,245], [322,301]],
    vocal_cyber_idol: [[340,299], [644,301]],
    void: [[394,355], [521,389]],
    weather_navigator: [[481,199], [481,360], [676,266]],
  };

  function printWeather(ctx, t, scene, sky = 0) {
    const { id, motion, accent } = scene;
    const points = highlights[id];
    if (points) {
      for (const [x, y] of points) {
        const a = pulse(cycle(t, 4.4, x * .02 + y * .13), .5, .15);
        light(ctx, x, y, 48, accent, .15 + .54 * a);
        spark(ctx, x, y, 3 + 5 * a, accent, .96 * a);
      }
    }
    switch (motion) {
      case 'falls':
        if (id === 'toko') {
          // The stream behind Mosslight spills diagonally through the trees.
          ctx.save();
          ctx.translate(575, 40);
          ctx.rotate(.4);
          cascade(ctx, t, 0, 0, 33, 171);
          ctx.restore();
          fireflies(ctx, t, '#eaff8e', 8);
        } else {
          cascade(ctx, t, 676, 293, 22, 169);
          bubbles(ctx, t, accent);
        }
        break;
      case 'ember':
        if (id === 'elemental_champion') cascade(ctx, t, 277, 288, 18, 147);
        if (id === 'fire' && sky) {
          // In the full painting the source of the embers is the crater.
          light(ctx, 563, 57, 85, '#ff8319', .42 + .12 * sin(3.1 * t));
          flames(ctx, t, 563, 57);
        } else if (id === 'crimson_ace' || id === 'fire') {
          flames(ctx, t, 282, 265);
          flames(ctx, t + .22, 668, 251);
        }
        embers(ctx, t, id === 'loose_cannon' ? '#ff56b9' : '#ffae4a', 302);
        break;
      case 'stars':
        stars(ctx, t, accent);
        orbit(ctx, t, 270, 199, 39, accent);
        break;
      case 'wind':
        breeze(ctx, t, ({
          ink: '#ae331d', viper: '#df282a', scarlet_duelist: '#ec6117',
          triple_blade_wanderer: '#667737', flame_chef: '#a6c554',
        })[id] || accent, false, sky);
        break;
      case 'gilt':
        stars(ctx, t, '#ffc36a');
        if (id === 'void') orbit(ctx, t, 143, 223, 223, '#ffcb5c');
        break;
      case 'aurora':
        aurora(ctx, t, 105);
        frost(ctx, t, sky);
        break;
      case 'firefly': fireflies(ctx, t, accent); break;
      case 'snow': frost(ctx, t, sky); break;
      case 'ash':
        for (let i = 0; i < 18; i++) {
          const u = cycle(t, 4 + i % 5, i * .38197);
          oval(ctx, 210 + i * 73 % 438 + u * 96, 330 - u * 260 + 17 * sin(t + i),
            4.5, 1.8, i % 3 ? accent : '#30283d', .79 * fade(u), t + i);
        }
        break;
      case 'prism':
        for (let i = 0; i < 3; i++) {
          const a = t * .83 + tau * i / 3;
          const color = [accent, '#92fcff', '#ffa1da'][i];
          ring(ctx, 480, 268, 242, 42, color, .69, 2.4, a, .51);
          light(ctx, 480 + 242 * cos(a + .51), 268 + 42 * sin(a + .51), 44, color, .74);
        }
        break;
      case 'bubble': bubbles(ctx, t, accent); break;
      case 'rain': rain(ctx, t, id === 'cozy_hoodie_chibi', sky); break;
      case 'water':
        for (let i = 0; i < 8; i++) {
          const u = cycle(t, 2.8 + i % 3, i * .618);
          const x = 282 + i * 109 % 365;
          const y = (id === 'weather_navigator' ? 170 : 136) + i * 29 % 57;
          oval(ctx, x + 23 * u, y, 21 * fade(u), 1.8, '#ebffff', .81 * fade(u));
        }
        if (id === 'spatial_surgeon') ripple(ctx, 480, 205, 182, cycle(t, 3));
        break;
      case 'storm': {
        const u = cycle(t, 6.7);
        const flash = pulse(u, .47, .028) + .55 * pulse(u, .53, .014);
        light(ctx, 466, 77, 201, '#edd2ff', .67 * flash);
        light(ctx, 480, 272, 141, '#de8bff', .55 * flash);
        rain(ctx, t, false, sky);
        break;
      }
      case 'petal':
        breeze(ctx, t, id === 'thorn_assassin' || id === 'midnight_rose' ? '#dc254a' : '#ff8cb4', true, sky);
        break;
      case 'steam': steam(ctx, t, accent); break;
      case 'halo':
        for (let i = 0; i < 2; i++) {
          const u = cycle(t, 4, i / 2);
          ring(ctx, 480, 267, 234 * u, 31 * u, '#80e7ff', .82 * fade(u), 3);
        }
        light(ctx, 480, 264, 120, '#4ccfff', .34 + .23 * cos(t * 3));
        break;
    }
  }

  function draw(ctx, scene, seconds, sinceTap, arriving = false) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (scene.cardFloor) {
      // The print occupies the central 60% of the stage width. Keep fixed
      // lights on the paint and lengthen only the paths through open sky.
      const sky = ctx.canvas.height * scene.cardFloor / 100 - 270;
      ctx.save();
      ctx.translate(ctx.canvas.width / 2 - 480, sky);
      printWeather(ctx, seconds, scene, sky);
      ctx.restore();
      return;
    }
    if (scene.sky) printWeather(ctx, seconds, scene);
    else habitats[scene.id]?.(ctx, seconds);

    // Gather the island's light at the landing just before the first pose,
    // then let the local weather carry it away in the same ripple as a tap.
    if (arriving && sinceTap > -.16 && sinceTap < .48) {
      const y = scene.stageFloor * 5.4;
      const crest = pulse(sinceTap, .045, .13);
      light(ctx, 480, y - 44, 124, scene.accent, crest * .72);
      ctx.save();
      ctx.translate(480, y);
      ctx.scale(1, .19);
      light(ctx, 0, 0, 180, scene.accent, crest);
      light(ctx, 0, 0, 115, '#fffef4', crest);
      ctx.restore();
      for (let i = 0; i < 6; i++) {
        const u = (sinceTap + .1 - i * .021) / .46;
        if (u <= 0 || u >= 1) continue;
        const x = 480 + (i % 2 ? -1 : 1) * (30 + 12 * i + 10 * sin(u * 4));
        spark(ctx, x, y - (62 + i * 23 % 50) * easeOut(u), 5 - i % 3, scene.accent, fade(u));
      }
    }
    if (sinceTap >= 0 && sinceTap < 1.25) {
      const u = sinceTap / 1.25;
      const reach = easeOut(u);
      const y = scene.stageFloor * 5.4;
      const color = scene.accent;
      const petals = scene.motion === 'petal' || scene.id === 'sakura_falls';
      const water = scene.motion === 'water' || scene.motion === 'bubble' ||
        scene.motion === 'falls' || scene.id === 'spirit_lagoon';
      const fire = scene.motion === 'ember' || scene.id === 'kintsugi_forge';
      ring(ctx, 480, y, 163 * reach, 33 * reach, color, .65 * fade(u), 3 - 2 * u);
      for (let i = 0; i < 10; i++) {
        const x = 480 + (i % 2 ? -1 : 1) * (31 + reach * (49 + i * 12));
        const h = y - fade(u) * (41 + i * 37 % 57) - u * 27;
        if (petals) oval(ctx, x, h, 7, 3, '#ff91bc', fade(u), 8 * u + i);
        else if (water) ring(ctx, x, h, 3 + i % 4, 3 + i % 4, '#aaffff', fade(u));
        else if (fire) {
          light(ctx, x, h, 22, '#ff761e', fade(u));
          oval(ctx, x, h, 2, 5, '#fff498', fade(u), sin(i + u * 5));
        } else spark(ctx, x, h, 3 + i % 4, color, fade(u));
      }
    }
  }

  function mount(diorama) {
    const canvas = diorama.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    // Card paintings are CSS backgrounds. Only Deploy has a separate image
    // whose load event should gate the first frame.
    const image = diorama.querySelector('img');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let scene, visible = false, frame, last, time = 0, tap = -Infinity, arriving = false;
    function tick(now) {
      frame = requestAnimationFrame(tick);
      // Cap atmospheric motion at 30 Hz, independent of the sprite ticker.
      if (last != null && now - last < 1000 / 30 - 1) return;
      if (last != null) time += Math.min(.1, (now - last) / 1000);
      last = now;
      draw(ctx, scene, time, time - tap, arriving);
    }
    function sync() {
      const play = !!(scene && ctx && visible && !document.hidden && !reduce.matches &&
        (!image || (image.complete && image.naturalWidth)));
      diorama.classList.toggle('is-live', play);
      if (play && frame == null) frame = requestAnimationFrame(tick);
      if (!play) {
        cancelAnimationFrame(frame);
        frame = last = null;
        tap = -Infinity;
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries.at(-1).intersectionRatio > 0;
      sync();
    }, { threshold: .01 });
    observer.observe(diorama);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', sync);
    image?.addEventListener('load', sync);
    return {
      show(next) {
        scene = next;
        tap = -Infinity;
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        sync();
      },
      respond(delayMs = 0) {
        arriving = delayMs > 0;
        if (frame != null) tap = time + delayMs / 1000;
      },
      destroy() {
        scene = null;
        observer.disconnect();
        document.removeEventListener('visibilitychange', sync);
        reduce.removeEventListener('change', sync);
        image?.removeEventListener('load', sync);
        sync();
      },
    };
  }
  return { mount, draw };
})();
if (typeof module !== 'undefined') module.exports = StageIslandEffects;
