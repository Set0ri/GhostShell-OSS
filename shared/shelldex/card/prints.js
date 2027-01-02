// Still Worlds uses the shell ID, never the title, display order or sprite folder.
// Scene keys also name both files in shared/scenes/still-worlds/.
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

  // Each edition has its own painted card, alpha island and clean sky.
  // The floor is the landing line in all three registered 2:3 textures.
  const landscapes = [
    ['nightlight_pastoral_hd', 'moonwood', 'The Forest Keeper', 'Legendary', 'firefly', 50, '#bceaff'],
    ['milk_pastoral_hd', 'featherfield', 'The First Feather', 'Legendary', 'petal', 49, '#ffe2bc'],
    ['nezuko_snow_blossom_3x', 'snow_blossom', 'Snow Blossoms', 'Epic', 'snow', 50, '#ffccd8'],
    ['kaajal', 'jade_current', 'Jade Current', 'Rare', 'water', 49, '#b1edbc'],
    ['mother', 'coral_hour', 'Coral Hour', 'Rare', 'water', 49, '#ffcbab'],
    ['zero_two_mesh_hd_v2', 'first_blossom', 'First Blossom', 'Legendary', 'petal', 50, '#ffe2ec'],
    ['luffy_reed_hd_v2', 'foremast', 'Windward', 'Epic', 'wind', 49, '#dbf8ff'],
    ['luffy_gear5_toon_6x', 'sunwheel', 'Laughing Sun', 'Mythic', 'gilt', 48, '#ffe493'],
    ['luffy_gear5_reed_6x', 'brass_horizon', 'Full Steam', 'Epic', 'steam', 50, '#ffcf94'],
    ['black_nika_4x', 'black_sun', 'Black Sun', 'Mythic', 'ember', 45, '#ffab90'],
    ['chopper_lit_hd_v2', 'mint_summit', 'Peppermint Pass', 'Rare', 'snow', 45, '#adfff7'],
    ['chopper', 'berry_frost', 'Winter Cap', 'Rare', 'snow', 46, '#ffdfdd'],
    ['aria_reef_3x', 'reef_song', 'Anemone Bay', 'Rare', 'bubble', 51, '#99f5ff'],
    ['orbi_navy_3x', 'manta', 'Midnight Current', 'Epic', 'stars', 52, '#b9edff'],
    ['orbi_pink_3x', 'carousel', 'Carousel Waltz', 'Rare', 'prism', 50, '#ffbfdd'],
    ['viper_lantern_3x', 'lantern_canal', 'Lantern Drift', 'Epic', 'ember', 46, '#ffb78c'],
    ['kaori_pastoral_3x', 'plum_orchard', 'Plum Harvest', 'Mythic', 'wind', 46, '#fbe8b1'],
    ['korra_stormglass_4x', 'stormglass', 'Stormglass', 'Legendary', 'storm', 46, '#92f8ff'],
    ['raven_paper_4x', 'paper_cranes', 'Folded Sky', 'Epic', 'wind', 48, '#ebcaff'],
    ['raven_etching_4x', 'rose_window', 'Violet Vespers', 'Mythic', 'ash', 47, '#e5b1ff'],
    ['shadow_wolf_3x', 'ice_arch', 'Frost Hollow', 'Epic', 'snow', 48, '#c4f5ff'],
    ['ignis_papercraft_3x', 'paper_fire', 'Festival Flame', 'Epic', 'ember', 45, '#ffcb87'],
    ['ruby_pastoral_hd', 'garnet', 'Ruby Masquerade', 'Rare', 'gilt', 45, '#ffc3da'],
    ['lucy_netrunner_hd', 'moon_signal', 'Moon Signal', 'Legendary', 'stars', 45, '#c0ecff'],
    ['mote_24fps', 'acorn', 'Acorn Hollow', 'Rare', 'firefly', 49, '#cefc9c'],
    ['brio_24fps', 'storybooks', 'Between Pages', 'Epic', 'gilt', 50, '#ffdf8a'],
    ['olo_24fps', 'orrery', 'Pocket Planets', 'Rare', 'prism', 49, '#a4f9ff'],
    ['brio_lantern_ink', 'ink_bridge', 'The Lampkeeper', 'Epic', 'wind', 46, '#ffd1ad'],
    ['mote_ginkgo', 'golden_ginkgo', 'Ginkgo Grove', 'Epic', 'wind', 44, '#ffe88c'],
    ['kirby_painted', 'star_cookie', 'Sugar Starlight', 'Rare', 'stars', 44, '#ffbfdf'],
    ['cc_paper_lily_3x', 'lily_hall', 'Lily Conservatory', 'Legendary', 'petal', 50, '#bdffbb'],
    ['makima_24fps', 'scales', 'The Last Verdict', 'Legendary', 'ember', 51, '#ffba8e'],
    ['reze_paper_violet_3x', 'iris_bridge', 'Violet Fuse', 'Epic', 'prism', 51, '#e6bcff'],
    ['starlight_witch_paper_3x', 'star_map', 'Celestial Atlas', 'Legendary', 'stars', 45, '#ffde92'],
    ['cyber_ta_v12b_3x', 'clover', 'Clover Circuit', 'Rare', 'prism', 45, '#afffdd'],
    ['gojo_infinity_3x', 'azure_vortex', 'Beyond the Veil', 'Mythic', 'halo', 46, '#afe7ff'],
    ['yoruichi_sunset_arc_3x', 'sunset_roof', 'Thunder at Dusk', 'Epic', 'storm', 50, '#ffc7d8'],
    ['nami_east_blue_3x', 'tangerine', 'Tangerine Coast', 'Rare', 'water', 51, '#ffde89'],
    ['nami_scarlet_3x', 'scarlet_compass', 'The Scarlet Compass', 'Epic', 'storm', 50, '#ffb6a3'],
    ['nami_sunwash_3x', 'lemon_terrace', 'Citron Terrace', 'Rare', 'wind', 50, '#fff1a6'],
    ['ekko_firelight_3x', 'hourglass', 'Borrowed Seconds', 'Legendary', 'firefly', 50, '#97ffce'],
    ['antigravity_3x', 'cloud_beacon', 'Cloud Beacon', 'Rare', 'wind', 50, '#b9fbff'],
    ['boa_hancock_ink_pond', 'lotus_ink', 'Serpent Pond', 'Epic', 'water', 52, '#ffbca4'],
    ['boa_hancock_amber_dream', 'amber_palace', 'Amber Palace', 'Legendary', 'gilt', 51, '#ffe3a1'],
    ['goku', 'sun_mesa', 'Sunbreak Mesa', 'Legendary', 'halo', 50, '#ffe787'],
    ['ino_yamanaka', 'iris_garden', 'Iris Garden', 'Epic', 'petal', 46, '#e9ccff'],
    ['ino_apricot_silk', 'apricot_terrace', 'Apricot Terrace', 'Epic', 'petal', 46, '#ffcb98'],
    ['ino_apricot_bloom', 'lantern_cove', 'Lantern Cove', 'Epic', 'petal', 46, '#ffd19a'],
    ['hinata_plum_blossom', 'plum_moon', 'Plum Moon', 'Epic', 'petal', 46, '#ffbed4'],
    ['hinata_24fps', 'pearl_gate', 'Pearl Gate', 'Rare', 'water', 48, '#e2d3ff'],
    ['yor_thorn_dress_hd', 'opal_arcade', 'Opal Arcade', 'Epic', 'prism', 47, '#9effe3'],
  ];
  const details = {
    hinata_plum_blossom: { name: 'Hinata · Plum Blossom', affinity: 'Bloom', nature: 'Calm', peak: 'Dusk', story: 'Every evening she practices beneath the plum tree. Today she caught three falling petals in one hand.' },
    ino_apricot_bloom: { name: 'Ino · Apricot Bloom', affinity: 'Bloom', nature: 'Confident', peak: 'Sunset', story: 'On the walk home, she tucks an iris behind her ear. A turn of her head sends petals spinning.' },
    ino_apricot_silk: { name: 'Ino · Apricot Silk', affinity: 'Bloom', nature: 'Confident', peak: 'Sunrise', story: 'She ties her braid before opening the flower shop. One iris always stays by the door.' },
    nightlight_pastoral_hd: { name: "Oden", affinity: "Grove", nature: "Watchful", peak: "Dusk", story: "The three blue marks on his brow shone through the shell before his eyes opened." },
    milk_pastoral_hd: { name: "Milk", affinity: "Bloom", nature: "Sleepy", peak: "Sunrise", story: "The day she hatched, she stayed in the bottom half of her shell for one more nap." },
    nezuko_snow_blossom_3x: { name: "Nezuko", affinity: "Bloom", nature: "Protective", peak: "Midnight", story: "The first snowflake lands on her bow. A pink spark drifts up to meet the next one." },
    kaajal: { name: "Kaajal", affinity: "Earth", nature: "Steady", peak: "Dawn", story: "Four stones circle her wrist. She listens for the one that hums." },
    mother: { name: "Mother", affinity: "Sun", nature: "Warm", peak: "Sunset", story: "She saves the last dance of the evening for you." },
    zero_two_mesh_hd_v2: { name: "Zero Two", affinity: "Bloom", nature: "Playful", peak: "Sunrise", story: "She catches the first falling petal and follows the rest." },
    lucy_netrunner_hd: { name: "Lucy", icon: "moonStar", affinity: "Stars", nature: "Curious", peak: "Midnight", story: "The city goes quiet when she looks up at the moon." },
    black_nika_4x: { name: 'Black Nika' },
  };
  for (const [slug, art, title, rarity, motion, floor, glow] of landscapes) {
    catalog.set(slug + '_shimeji', { ...details[slug], art, title, rarity, motion, floor, glow, planes: ['sky', 'vista'] });
  }

  // This optional studio pack uses its own HD poses on the rose terrace.
  catalog.set('yor_plugsuit_hd_shimeji', {
    art: 'midnight_rose', name: 'Yor Plugsuit', title: 'Midnight Rose', rarity: 'Masterpiece',
    affinity: 'Rose', nature: 'Reserved', peak: 'Midnight', motion: 'petal', floor: 54,
    glow: '#ffe0aa', story: 'She saved the last rose of the evening for you.',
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
    edition.planes ??= dioramas[edition.art];
  }
  return catalog;
})();

if (typeof module !== 'undefined') module.exports = SHELLDEX_PRINTS;
