// December 14, 2026 review of 69 shells. Entries retain published tie order.
// IDs are catalog IDs, never the transient spawned or base shell ID.
const review = [
  ['crimson_ace', 1, 42.2, 52.9],
  ['emerald_empress', 2, 43.2, 51.0],
  ['plugsuit_pilot_zero', 3, 38.2, 55.0],
  ['masked_tactician', 4, 41.2, 51.1],
  ['flash_goddess', 5, 38.4, 53.0],
  ['sun_liberator', 6, 40.0, 50.4],
  ['starlight_witch', 7, 38.2, 51.9],
  ['yor_plugsuit_hd', 7, 37.4, 52.7],
  ['cyber_ta', 9, 39.2, 50.6],
  ['elastic_captain', 10, 38.2, 50.9],
  ['yor_plugsuit', 10, 37.4, 51.7],
  ['lucy_netrunner_hd', 12, 37.4, 51.2],
  ['elemental_champion', 13, 41.5, 46.3],
  ['prism_netrunner', 14, 37.2, 50.0],
  ['thorn_assassin', 15, 37.4, 49.3],
  ['shadow_mystic', 16, 37.2, 48.8],
  ['lunar_lounger', 17, 40.2, 43.4],
  ['shadow_wolf', 18, 40.5, 42.4],
  ['ghostshell', 19, 36.4, 46.3],
  ['serpent_duelist', 20, 40.7, 41.9],
  ['carmine_pilot', 21, 37.6, 44.5],
  ['automata_blade', 22, 38.4, 43.6],
  ['steam_brawler', 23, 34.0, 46.4],
  ['steam_bruiser', 23, 34.0, 46.4],
  ['serpent_heiress', 25, 40.2, 39.8],
  ['kaori', 26, 39.2, 40.5],
  ['vocal_cyber_idol', 27, 32.0, 47.2],
  ['scarlet_duelist', 28, 40.2, 37.5],
  ['ignis', 29, 35.9, 39.1],
  ['vesper', 30, 34.4, 39.9],
  ['ghostshell_ghost', 31, 33.4, 40.1],
  ['gilded_stateswoman', 32, 27.4, 38.3],
  ['chronobreak_scout', 33, 27.2, 38.0],
  ['spatial_surgeon', 34, 29.5, 35.4],
  ['bamboo_guardian', 35, 29.5, 35.2],
  ['hex_sheriff', 36, 27.4, 36.6],
  ['cozy_hoodie_chibi', 37, 28.2, 35.2],
  ['impact_brawler', 38, 26.4, 36.2],
  ['orbi_navy', 39, 23.5, 39.0],
  ['orbi_pink', 39, 23.5, 39.0],
  ['loose_cannon', 41, 23.8, 35.8],
  ['cola_cyborg', 42, 25.2, 32.9],
  ['soul_bard', 43, 22.4, 35.0],
  ['antigravity', 44, 24.6, 32.3],
  ['ocean_paladin', 45, 23.2, 31.7],
  ['lavender_fist', 46, 23.2, 31.5],
  ['weather_navigator', 47, 24.2, 29.7],
  ['slingshot_inventor', 48, 23.2, 29.3],
  ['viper', 49, 16.6, 35.8],
  ['candy_reindeer', 50, 25.0, 27.3],
  ['cyra', 51, 16.6, 35.2],
  ['forest_automaton', 52, 16.6, 35.1],
  ['moon_guardian', 53, 13.8, 37.8],
  ['aria', 54, 25.9, 25.4],
  ['triple_blade_wanderer', 55, 21.6, 28.0],
  ['limitless_sorcerer', 56, 15.6, 33.7],
  ['ruby_idol', 57, 16.6, 32.3],
  ['flora_archaeologist', 58, 20.4, 27.3],
  ['horned_darling', 58, 16.6, 31.1],
  ['skate_cadet', 58, 17.6, 30.1],
  ['flame_chef', 62, 21.2, 26.1],
  ['rubber_pirate', 64, 22.0, 22.8],
];
const ratings = new Map(review.map(([id, rank, actions, animation], index) =>
  [id, { rank, actions, animation, total: Math.round((actions + animation) * 10) / 10, index }]));

export const rating = shell => ratings.get(shell.id);

export function byQuality(catalog, descending = true) {
  return catalog.slice().sort((a, b) => {
    const x = rating(a);
    const y = rating(b);
    if (!x || !y) return x ? -1 : y ? 1 : String(a.name || a.id).localeCompare(String(b.name || b.id));
    return (descending ? y.total - x.total : x.total - y.total) || x.index - y.index;
  });
}
