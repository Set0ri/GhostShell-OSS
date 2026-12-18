// Still Worlds uses the shell ID, never the title, display order or sprite folder.
// Scene keys also name both files in assets/shelldex/still-worlds/.
const SHELLDEX_PRINTS = (() => {
  const featured = [
    {
      id: 'antigravity_shimeji', art: 'tide', rarity: 'Rare', icon: 'wind', floor: 53,
      title: 'Whale Crossing', affinity: 'Sky', nature: 'Playful', peak: 'Sunrise',
      story: 'She keeps a pocketful of clouds for the long trip home.',
      motion: 'falls', glow: '#a0f0fe',
    },
    {
      id: 'ignis_shimeji', art: 'fire', rarity: 'Epic', icon: 'zap', floor: 54,
      title: 'The First Flame', affinity: 'Fire', nature: 'Bold', peak: 'Noon',
      story: 'The mountain sneezes. Ignis sneezes back.',
      motion: 'ember', glow: '#ffbf85',
    },
    {
      id: 'vesper_shimeji', art: 'lunar', rarity: 'Legendary', icon: 'moonStar', floor: 53.4,
      title: 'The Moon Garden', affinity: 'Stars', nature: 'Curious', peak: 'Dusk',
      story: 'Vesper planted a star here once. Every spring, the wisteria glows.',
      motion: 'stars', glow: '#e4daff',
    },
    {
      id: 'kaori_shimeji', art: 'ink', rarity: 'Mythic', floor: 54.4,
      title: 'Wind in the Pines', affinity: 'Wind', nature: 'Patient', peak: 'Dawn',
      story: 'She knows which way the wind will turn before the pine does.',
      motion: 'wind', glow: '#b43214',
    },
    {
      id: 'ghostshell_ghost_shimeji', art: 'void', rarity: 'Masterpiece', floor: 55.4,
      title: 'The Golden Seam', affinity: 'Light', nature: 'Gentle', peak: 'Midnight',
      story: 'Every night, Ghost mends one more crack in the dark.',
      motion: 'gilt', glow: '#ebce91',
    },
  ];
  const catalog = new Map(featured.map((entry, slot) => [entry.id, { ...entry, slot }]));

  // Art, title, finish, ambient effect, landing height (%), reflected light.
  const scenes = [
    ['toko', 'Mosslight', 'Rare', 'falls', 53, '#98ffe3'],
    ['viper', 'Crimson Passage', 'Epic', 'wind', 53, '#ffb4a2'],
    ['cyra', 'Polar Signal', 'Legendary', 'aurora', 54, '#84fff4'],
    ['ghostshell', 'First Light', 'Mythic', 'firefly', 55, '#b7ffe0'],
    ['orbi_pink', 'Rose Snow', 'Rare', 'snow', 50, '#ffd5da'],
    ['orbi_navy', 'Blue Hour', 'Epic', 'snow', 54, '#bae6ff'],
    ['antigravity_ta_24fps', 'Sky Station', 'Rare', 'wind', 53, '#ddfaff'],
    ['antigravity_witch_24fps', 'The Wandering Star', 'Epic', 'stars', 49, '#ffd299'],
    ['automata_blade', 'Pale Ruin', 'Mythic', 'ash', 54, '#faf2d7'],
    ['bamboo_guardian', 'Bamboo Veil', 'Epic', 'firefly', 56, '#fff09e'],
    ['candy_reindeer', 'Sugar Summit', 'Rare', 'snow', 51, '#ffc6de'],
    ['carmine_pilot', 'Last Approach', 'Epic', 'ember', 53, '#ffc583'],
    ['chronobreak_scout', 'Borrowed Time', 'Legendary', 'prism', 50, '#f4db9a'],
    ['cola_cyborg', 'Soda Works', 'Rare', 'bubble', 51, '#bbfff9'],
    ['cozy_hoodie_chibi', 'Window Seat', 'Rare', 'rain', 53, '#ffd4a7'],
    ['crimson_ace', 'Phoenix Wake', 'Legendary', 'ember', 53, '#ffce7d'],
    ['elastic_captain', 'Following Wind', 'Epic', 'water', 52, '#caf6ff'],
    ['elemental_champion', 'The Confluence', 'Legendary', 'ember', 52, '#c6eeff'],
    ['emerald_empress', 'Imperial Jade', 'Mythic', 'gilt', 53, '#f5dc93'],
    ['flame_chef', 'Table for One', 'Rare', 'wind', 53, '#ffebb6'],
    ['flash_goddess', 'Stormflash', 'Epic', 'storm', 54, '#ebbeff'],
    ['flora_archaeologist', 'Secret Archive', 'Legendary', 'petal', 51, '#ffdcb8'],
    ['forest_automaton', 'Seed of Iron', 'Rare', 'firefly', 54, '#cff791'],
    ['gilded_stateswoman', 'The Gilded Hall', 'Legendary', 'gilt', 53, '#ffe6ac'],
    ['hex_sheriff', 'Violet District', 'Rare', 'rain', 54, '#e6c6ff'],
    ['horned_darling', 'Wild Rose', 'Epic', 'petal', 53, '#ffccef'],
    ['impact_brawler', 'Pressure Drop', 'Rare', 'steam', 54, '#ffc986'],
    ['lavender_fist', 'Quiet Palm', 'Rare', 'petal', 51, '#e6c5ff'],
    ['limitless_sorcerer', 'Infinite Blue', 'Mythic', 'halo', 54, '#b6d4ff'],
    ['loose_cannon', 'Paint Riot', 'Epic', 'ember', 54, '#ffaee2'],
    ['lunar_lounger', 'Earthrise', 'Legendary', 'stars', 54, '#cddcfa'],
    ['masked_tactician', 'Endgame', 'Epic', 'ash', 53, '#fec8dd'],
    ['moon_guardian', 'Moonlit Promise', 'Legendary', 'stars', 54, '#fce3c1'],
    ['ocean_paladin', 'Cathedral of Tides', 'Epic', 'bubble', 51, '#a3f1f9'],
    ['plugsuit_pilot_zero', 'Zero Dock', 'Rare', 'prism', 54, '#feeabe'],
    ['prism_netrunner', 'Light Circuit', 'Epic', 'prism', 54, '#bcedff'],
    ['rubber_pirate', 'Treasure Cove', 'Rare', 'water', 54, '#ffeba2'],
    ['ruby_idol', 'Encore', 'Rare', 'prism', 51, '#ffc2d9'],
    ['scarlet_duelist', 'Autumn Hall', 'Epic', 'wind', 53, '#ffc696'],
    ['serpent_duelist', 'Silver Coil', 'Rare', 'firefly', 54, '#a7f4e0'],
    ['serpent_heiress', 'Malachite', 'Legendary', 'gilt', 54, '#ffe7a7'],
    ['shadow_mystic', 'The Black Veil', 'Mythic', 'ash', 56, '#d6b2ff'],
    ['shadow_wolf', 'Silent Tracks', 'Epic', 'snow', 53, '#cce6ff'],
    ['skate_cadet', 'Roller Rush', 'Rare', 'wind', 52, '#a4f3ff'],
    ['slingshot_inventor', 'Workshop Aloft', 'Rare', 'wind', 49, '#ffd9a0'],
    ['soul_bard', 'Nocturne', 'Legendary', 'stars', 51, '#dce3ff'],
    ['spatial_surgeon', 'Blue Meridian', 'Epic', 'water', 54, '#a2f7ff'],
    ['steam_brawler', 'Boiler Sky', 'Epic', 'steam', 53, '#ffd489'],
    ['steam_bruiser', 'Spring Tide', 'Rare', 'steam', 52, '#ffd0a5'],
    ['sun_liberator', 'Daybreak', 'Mythic', 'gilt', 55, '#fff0b7'],
    ['thorn_assassin', 'Black Dahlia', 'Epic', 'petal', 54, '#ffa69d'],
    ['triple_blade_wanderer', 'Three Summits', 'Legendary', 'wind', 56, '#b3f7cd'],
    ['vocal_cyber_idol', 'Soundwave', 'Epic', 'prism', 53, '#92faf5'],
    ['weather_navigator', 'Weather Glass', 'Rare', 'water', 51, '#fdebb2'],
  ];
  for (const [art, title, rarity, motion, floor, glow] of scenes) {
    catalog.set(art + '_shimeji', { art, title, rarity, motion, floor, glow });
  }

  catalog.set('mother_shimeji', {
    art: 'toko', name: 'Mother', title: 'Coral Hour', rarity: 'Rare', floor: 53,
    affinity: 'Sun', nature: 'Warm', peak: 'Sunset', motion: 'falls',
    glow: '#ffb397', story: 'She saves the last dance of the evening for you.',
  });
  catalog.set('kaajal_shimeji', {
    art: 'ink', name: 'Kaajal', title: 'Jade Current', rarity: 'Rare', floor: 53,
    affinity: 'Earth', nature: 'Steady', peak: 'Dawn', motion: 'wind',
    glow: '#b1edbc', story: 'Four stones circle her wrist. She listens for the one that hums.',
  });

  // Match Chopper's landing point and falling snow across editions.
  const summit = catalog.get('candy_reindeer_shimeji');
  catalog.set('chopper_lit_hd_v2_shimeji', { ...summit });
  catalog.set('chopper_shimeji', { ...summit });
  catalog.set('nezuko_snow_blossom_3x_shimeji', {
    ...summit, name: 'Nezuko', title: 'Snow Blossoms', rarity: 'Epic',
    affinity: 'Bloom', nature: 'Protective', peak: 'Midnight',
    story: 'The first snowflake lands on her bow. A pink spark drifts up to meet the next one.',
  });

  // This optional studio pack uses its own HD poses on the rose terrace.
  catalog.set('yor_plugsuit_hd_shimeji', {
    art: 'midnight_rose', name: 'Yor', title: 'Midnight Rose', rarity: 'Masterpiece',
    affinity: 'Rose', nature: 'Reserved', peak: 'Midnight', motion: 'petal', floor: 54,
    glow: '#ffe0aa', story: 'She saved the last rose of the evening for you.',
  });

  // The unlock and collection use exactly the same print for each starter.
  catalog.set('yor_thorn_dress_hd_shimeji', { ...catalog.get('yor_plugsuit_hd_shimeji'), title:'Thorn Princess' });
  catalog.set('lucy_netrunner_hd_shimeji', {
    name:'Lucy', art:'lunar', title:'Moon Signal', rarity:'Legendary', icon:'moonStar',
    affinity:'Stars', nature:'Curious', peak:'Midnight', motion:'stars', floor:53.4,
    glow:'#e4daff', story:'The city goes quiet when she looks up at the moon.',
  });
  catalog.set('zero_two_mesh_hd_v2_shimeji', {
    name:'Zero Two', art:'orbi_pink', title:'First Blossom', rarity:'Legendary',
    affinity:'Bloom', nature:'Playful', peak:'Sunrise', motion:'petal', floor:54,
    glow:'#ffe2ec', story:'She catches the first falling petal and follows the rest.',
  });

  catalog.set('nightlight_pastoral_hd_shimeji', {
    name: 'Oden', art: 'ghostshell', title: 'The Forest Keeper', rarity: 'Legendary',
    affinity: 'Grove', nature: 'Watchful', peak: 'Dusk', motion: 'wind', floor: 54,
    glow: '#bceaff', story: 'The three blue marks on his brow shone through the shell before his eyes opened.',
  });
  catalog.set('milk_pastoral_hd_shimeji', {
    name: 'Milk', art: 'orbi_pink', title: 'The First Feather', rarity: 'Legendary',
    affinity: 'Bloom', nature: 'Sleepy', peak: 'Sunrise', motion: 'petal', floor: 54,
    glow: '#ffe2bc', story: 'The day she hatched, she stayed in the bottom half of her shell for one more nap.',
  });

  // Additional planes on the open card. Sky and plinth replace the original
  // background and island. The sun and ring are clipped from the original print.
  const dioramas = {
    lunar: ['sky', 'moon', 'plinth', 'colonnade', 'wisteria'],
    tide: ['sky', 'whale', 'mist'],
    fire: ['sky', 'arc'],
    ink: ['sky', 'sun'],
    void: ['ring'],
    toko: ['sky', 'leaves'],
    ghostshell: ['sky'],
    midnight_rose: ['sky'],
  };
  for (const edition of catalog.values()) {
    edition.planes = dioramas[edition.art];
  }
  return catalog;
})();

if (typeof module !== 'undefined') module.exports = SHELLDEX_PRINTS;
