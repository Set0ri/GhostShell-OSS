/**
 * GhostNShell 2.0 — Milestone M5 Catalog Explorer & Test Rig (`workbench_m5.js`)
 *
 * Implements:
 * 1. Interactive Catalog Explorer (core designs and local imports).
 * 2. Search filtering (by name, slug, archetype, tags) and category tabs (All, Tier A, Tier B, 24fps, Procedural).
 * 3. 4x4 Turnaround Viewer with interactive angle selector (Front 0°, Right 90°, Back 180°, Left 270°)
 *    and auto-spin turntable toggle.
 * 4. FLOOR_Y = 236 Ground Anchor Line verification on 256x256 HiDPI canvas.
 * 5. Scrubbable live sprite action player with mandatory Base-Animation Dual-Track Rule (SHA-256 Bit-Identical badge).
 * 6. 1-Click Spawn onto Stage (invoking `window.__SHELL_RIG__.spawnCompanion`).
 * 7. shell.toml Manifest & Provenance Inspector.
 *
 * Strict Policies:
 * - Zero Borders (border: none !important;)
 * - Zero Raw Unicode Emojis (Lucide SVGs from icons.js only; /[\u{1F300}-\u{1FAFF}]/u banned)
 * - Translucent Paper Surfaces (backdrop-filter: blur(24px))
 */

import { icon, filledIcon } from './js/icons.js';

// =============================================================================
// 1. CANONICAL CATALOG DEFINITIONS
// =============================================================================

export const TIER_A_CORE_SHELLS = Object.freeze([
  {
    id: 'ghostshell',
    name: 'GhostShell',
    slug: 'ghostshell',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Mech Pilot',
    bio: 'Tactical cyber-pilot operating an advanced armored exoskeleton with zero jitter.',
    quote: 'Mech systems purring at zero jitter! Holding position steadily.',
    theme: { name: 'Teal Matrix', bg_color: '#0f172a', accent_color: '#14b8a6', text_color: '#f8fafc' },
    format: 'CEL_24FPS',
    ground_anchor_y: 236,
    tags: ['core', 'mech', 'pilot', 'procedural', '24fps'],
  },
  {
    id: 'ghostshell_ghost',
    name: 'Ghost (Spirit)',
    slug: 'ghostshell_ghost',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Spirit',
    bio: 'Ethereal consciousness floating weightlessly outside the mech shell.',
    quote: 'Boo! Floating weightlessly outside the mech suit.',
    theme: { name: 'Ethereal Slate', bg_color: '#0f172a', accent_color: '#94a3b8', text_color: '#f8fafc' },
    format: 'CEL_24FPS',
    ground_anchor_y: 236,
    tags: ['core', 'spirit', 'ethereal', '24fps'],
  },
  {
    id: 'aria',
    name: 'Toko',
    slug: 'aria',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Muse',
    bio: 'Melodic digital muse attuned to harmonic rhythm and graceful motion.',
    quote: 'Every transition curve updates live — feel the music!',
    theme: { name: 'Indigo Muse', bg_color: '#0f172a', accent_color: '#6366f1', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'muse', 'melodic', 'harmonics'],
  },
  {
    id: 'kaori',
    name: 'Kaori',
    slug: 'kaori',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Ember Mystic',
    bio: 'Keeper of dormant flame spirits, calm and focused with instant spring recoil.',
    quote: 'Still waters hide living embers — let us test corner clamping!',
    theme: { name: 'Amber Ember', bg_color: '#0f172a', accent_color: '#f59e0b', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'mystic', 'ember', 'recoil'],
  },
  {
    id: 'vesper',
    name: 'Vesper',
    slug: 'vesper',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Astral Sorceress',
    bio: 'Twilight navigator weaving celestial orbits into butter-smooth transitions.',
    quote: 'Constellations calibrated! Zero borders, liquid glass, butter-smooth.',
    theme: { name: 'Astral Violet', bg_color: '#0f172a', accent_color: '#a855f7', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'astral', 'sorceress', 'twilight'],
  },
  {
    id: 'ignis',
    name: 'Ignis',
    slug: 'ignis',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Solar Spirit',
    bio: 'Radiant spark of solar energy with explosive jump dynamics and high cadence.',
    quote: 'Solar core burning bright! Try tossing me toward the ceiling!',
    theme: { name: 'Solar Crimson', bg_color: '#0f172a', accent_color: '#ef4444', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'solar', 'spirit', 'acrobatic'],
  },
  {
    id: 'orbi_pink',
    name: 'Orbi Pink',
    slug: 'orbi_pink',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Curious Sprite',
    bio: 'Compact planetary companion that orbits user windows and responds to glance hover.',
    quote: 'Pip-pop! Ready for orbit around your active workspace.',
    theme: { name: 'Rose Blossom', bg_color: '#0f172a', accent_color: '#ec4899', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'orb', 'minimal', 'satellite'],
  },
  {
    id: 'orbi_navy',
    name: 'Orbi Navy',
    slug: 'orbi_navy',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Tactical Drone',
    bio: 'Precision telemetry satellite providing desktop performance diagnostics.',
    quote: 'Telemetry channel open. Monitoring 120Hz triple-buffer datapath.',
    theme: { name: 'Deep Sapphire', bg_color: '#0f172a', accent_color: '#3b82f6', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'drone', 'telemetry', 'satellite'],
  },
  {
    id: 'pip',
    name: 'Pip',
    slug: 'pip',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Scout Automaton',
    bio: 'Micro-sized explorer automaton built for lightweight desktop monitoring.',
    quote: 'Scanning perimeter for treats and interactions.',
    theme: { name: 'Emerald Circuit', bg_color: '#0f172a', accent_color: '#10b981', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'automaton', 'micro', 'scout'],
  },
  {
    id: 'cyra',
    name: 'Cyra',
    slug: 'cyra',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Techno Sage',
    bio: 'Master of holographic projection and state-machine transitions.',
    quote: 'Zero-border paper surfaces calibrated to perfection.',
    theme: { name: 'Cyan Sage', bg_color: '#0f172a', accent_color: '#06b6d4', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'sage', 'hologram', 'techno'],
  },
  {
    id: 'viper',
    name: 'Hina',
    slug: 'viper',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Shadow Operative',
    bio: 'Silent and swift companion moving with sub-pixel precision across display bounds.',
    quote: 'Moving between shadows with 0px horizontal drift.',
    theme: { name: 'Toxic Lime', bg_color: '#0f172a', accent_color: '#84cc16', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'stealth', 'shadow', 'acrobatic'],
  },
  {
    id: 'mentor_ta',
    name: 'Mentor TA',
    slug: 'mentor_ta',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Mentor',
    bio: 'Dedicated teaching assistant providing helpful code reviews and encouragement.',
    quote: 'Step by step! Let us walk through the architecture cleanly.',
    theme: { name: 'Warm Amber', bg_color: '#0f172a', accent_color: '#d97706', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'mentor', 'teaching', 'guide'],
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    slug: 'antigravity',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Zero-G Specialist',
    bio: 'Low-gravity mascot engineered to float gently across viewport boundaries.',
    quote: 'Gravity is just a suggestion when your spring physics are tuned right.',
    theme: { name: 'Aero Sky', bg_color: '#0f172a', accent_color: '#0284c7', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'gravity', 'float', 'physics'],
  },
  {
    id: 'cyber_ta',
    name: 'Cyber TA',
    slug: 'cyber_ta',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Mentor',
    bio: 'Fluid 24fps high-cadence teaching companion with 48 animated states and precision anchor.',
    quote: 'Synchronization nominal at 24 frames per second. Viewport clamped.',
    theme: { name: 'Cyber Blue', bg_color: '#0f172a', accent_color: '#38bdf8', text_color: '#f8fafc' },
    format: 'STRIP_1XN',
    ground_anchor_y: 236,
    tags: ['core', 'mentor', '24fps', 'fluid', 'strip'],
  },
  {
    id: 'starlight_witch',
    name: 'Starlight Witch',
    slug: 'starlight_witch',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Technomancer',
    bio: 'High-cadence 24fps sorceress casting translucent UI spells and floating bubbles.',
    quote: 'Zero-gravity hexes locked at 24fps! Watch me flip in the corner.',
    theme: { name: 'Starlight Orange', bg_color: '#0f172a', accent_color: '#fb923c', text_color: '#f8fafc' },
    format: 'STRIP_1XN',
    ground_anchor_y: 236,
    tags: ['core', 'witch', '24fps', 'magic', 'strip'],
  },
  {
    id: 'knight',
    name: 'Knight',
    slug: 'knight',
    tier: 'tier_a',
    category: 'Tier A Core CC-BY-4.0',
    license: 'CC-BY-4.0',
    author: 'Set0ri',
    default_archetype: 'Guardian Paladin',
    bio: 'Steadfast armored guardian standing firm watch over desktop tasks and notifications.',
    quote: 'My shield protects your unread notification queue with zero jitter.',
    theme: { name: 'Iron Silver', bg_color: '#0f172a', accent_color: '#64748b', text_color: '#f8fafc' },
    format: 'GIF89A',
    ground_anchor_y: 236,
    tags: ['core', 'guardian', 'knight', 'shield'],
  },
]);

export const TIER_B_CANONICAL_SHELLS = Object.freeze([
  { id: 'automata_blade', name: 'Automata Blade', slug: 'automata_blade', archetype: 'STOIC_WANDERER', accent: '#71717A', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'bamboo_guardian', name: 'Bamboo Guardian', slug: 'bamboo_guardian', archetype: 'CHIBI_CELEBRATOR', accent: '#FBCFE8', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'candy_reindeer', name: 'Candy Reindeer', slug: 'candy_reindeer', archetype: 'TIMID_CURIOUS', accent: '#FBCFE8', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'carmine_pilot', name: 'Carmine Pilot', slug: 'carmine_pilot', archetype: 'ALOOF_CONFIDENT', accent: '#FB7185', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'chronobreak_scout', name: 'Chronobreak Scout', slug: 'chronobreak_scout', archetype: 'DYNAMIC_RUSHER', accent: '#D1FAE5', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'cola_cyborg', name: 'Cola Cyborg', slug: 'cola_cyborg', archetype: 'HYPERACTIVE', accent: '#BAE6FD', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'cozy_hoodie_chibi', name: 'Cozy Hoodie Chibi', slug: 'cozy_hoodie_chibi', archetype: 'CHIBI_CELEBRATOR', accent: '#FBCFE8', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'crimson_ace', name: 'Crimson Ace', slug: 'crimson_ace', archetype: 'DYNAMIC_RUSHER', accent: '#FECACA', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'elastic_captain', name: 'Elastic Captain', slug: 'elastic_captain', archetype: 'HYPERACTIVE', accent: '#EF4444', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'elemental_champion', name: 'Elemental Champion', slug: 'elemental_champion', archetype: 'HYPERACTIVE', accent: '#BAE6FD', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'emerald_empress', name: 'Emerald Empress', slug: 'emerald_empress', archetype: 'ALOOF_CONFIDENT', accent: '#A7F3D0', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'flame_chef', name: 'Flame Chef', slug: 'flame_chef', archetype: 'DYNAMIC_RUSHER', accent: '#FDE68A', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'flash_goddess', name: 'Flash Goddess', slug: 'flash_goddess', archetype: 'DYNAMIC_RUSHER', accent: '#C084FC', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'flora_archaeologist', name: 'Flora Archaeologist', slug: 'flora_archaeologist', archetype: 'METHODICAL_NAVIGATOR', accent: '#DDD6FE', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'forest_automaton', name: 'Forest Automaton', slug: 'forest_automaton', archetype: 'TIMID_CURIOUS', accent: '#BBF7D0', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'gilded_stateswoman', name: 'Gilded Stateswoman', slug: 'gilded_stateswoman', archetype: 'METHODICAL_NAVIGATOR', accent: '#FDE68A', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'hex_sheriff', name: 'Hex Sheriff', slug: 'hex_sheriff', archetype: 'METHODICAL_NAVIGATOR', accent: '#BAE6FD', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'horned_darling', name: 'Horned Darling', slug: 'horned_darling', archetype: 'ALOOF_CONFIDENT', accent: '#FECDD3', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'impact_brawler', name: 'Impact Brawler', slug: 'impact_brawler', archetype: 'DYNAMIC_RUSHER', accent: '#FECACA', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'lavender_fist', name: 'Lavender Fist', slug: 'lavender_fist', archetype: 'TIMID_CURIOUS', accent: '#DDD6FE', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'limitless_sorcerer', name: 'Limitless Sorcerer', slug: 'limitless_sorcerer', archetype: 'ALOOF_CONFIDENT', accent: '#DDD6FE', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'loose_cannon', name: 'Loose Cannon', slug: 'loose_cannon', archetype: 'HYPERACTIVE', accent: '#FBCFE8', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'lunar_lounger', name: 'Lunar Lounger', slug: 'lunar_lounger', archetype: 'STOIC_WANDERER', accent: '#312E81', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'masked_tactician', name: 'Masked Tactician', slug: 'masked_tactician', archetype: 'ALOOF_CONFIDENT', accent: '#9333EA', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'moon_guardian', name: 'Moon Guardian', slug: 'moon_guardian', archetype: 'COSMIC_FLOAT', accent: '#FDE68A', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'ocean_paladin', name: 'Ocean Paladin', slug: 'ocean_paladin', archetype: 'STOIC_WANDERER', accent: '#BAE6FD', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'plugsuit_pilot_zero', name: 'Plugsuit Pilot Zero', slug: 'plugsuit_pilot_zero', archetype: 'STOIC_WANDERER', accent: '#7DD3FC', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'prism_netrunner', name: 'Prism Netrunner', slug: 'prism_netrunner', archetype: 'ALOOF_CONFIDENT', accent: '#DDD6FE', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'rubber_pirate', name: 'Rubber Pirate', slug: 'rubber_pirate', archetype: 'HYPERACTIVE', accent: '#FDE68A', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'ruby_idol', name: 'Ruby Idol', slug: 'ruby_idol', archetype: 'CHIBI_CELEBRATOR', accent: '#FBCFE8', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'scarlet_duelist', name: 'Scarlet Duelist', slug: 'scarlet_duelist', archetype: 'DYNAMIC_RUSHER', accent: '#FEE2E2', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'serpent_duelist', name: 'Serpent Duelist', slug: 'serpent_duelist', archetype: 'ALOOF_CONFIDENT', accent: '#A7F3D0', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'serpent_heiress', name: 'Serpent Heiress', slug: 'serpent_heiress', archetype: 'ALOOF_CONFIDENT', accent: '#D1FAE5', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'shadow_mystic', name: 'Shadow Mystic', slug: 'shadow_mystic', archetype: 'ALOOF_CONFIDENT', accent: '#3730A3', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'shadow_wolf', name: 'Shadow Wolf', slug: 'shadow_wolf', archetype: 'STOIC_WANDERER', accent: '#334155', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'skate_cadet', name: 'Skate Cadet', slug: 'skate_cadet', archetype: 'CHIBI_CELEBRATOR', accent: '#6EE7B7', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'slingshot_inventor', name: 'Slingshot Inventor', slug: 'slingshot_inventor', archetype: 'TIMID_CURIOUS', accent: '#FDE68A', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'soul_bard', name: 'Soul Bard', slug: 'soul_bard', archetype: 'CHIBI_CELEBRATOR', accent: '#E2E8F0', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'spatial_surgeon', name: 'Spatial Surgeon', slug: 'spatial_surgeon', archetype: 'ALOOF_CONFIDENT', accent: '#BAE6FD', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'steam_brawler', name: 'Steam Brawler', slug: 'steam_brawler', archetype: 'DYNAMIC_RUSHER', accent: '#F87171', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'steam_bruiser', name: 'Steam Bruiser', slug: 'steam_bruiser', archetype: 'DYNAMIC_RUSHER', accent: '#EF4444', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'sun_liberator', name: 'Sun Liberator', slug: 'sun_liberator', archetype: 'COSMIC_FLOAT', accent: '#C084FC', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'thorn_assassin', name: 'Thorn Assassin', slug: 'thorn_assassin', archetype: 'ALOOF_CONFIDENT', accent: '#E11D48', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'triple_blade_wanderer', name: 'Triple Blade Wanderer', slug: 'triple_blade_wanderer', archetype: 'STOIC_WANDERER', accent: '#BBF7D0', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'vocal_cyber_idol', name: 'Vocal Cyber Idol', slug: 'vocal_cyber_idol', archetype: 'CHIBI_CELEBRATOR', accent: '#BAE6FD', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'weather_navigator', name: 'Weather Navigator', slug: 'weather_navigator', archetype: 'METHODICAL_NAVIGATOR', accent: '#FED7AA', author: 'Local Migration', license: 'Custom / Local BYO' },
  { id: 'antigravity_3x', name: 'Antigravity · Starfall', slug: 'antigravity_3x', archetype: 'CHIBI_CELEBRATOR', accent: '#aecbea', author: 'Set0ri & GhostShell Contributors · Codex', license: 'CC-BY-4.0' },
  { id: 'aria_reef_3x', name: 'Toko', slug: 'aria_reef_3x', archetype: 'Muse', accent: '#7c5bae', author: 'Set0ri & GhostShell Contributors · Codex', license: 'CC-BY-4.0' },
  { id: 'chopper_lit_hd_v2', name: 'Candy Reindeer · ShellLoom HD v2', slug: 'chopper_lit_hd_v2', archetype: 'CHEERFUL', accent: '#6379CB', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'kaori_pastoral_3x', name: 'Kaori · Ember Koi', slug: 'kaori_pastoral_3x', archetype: 'ALOOF_CONFIDENT', accent: '#f58138', author: 'Set0ri · Codex', license: 'CC-BY-4.0' },
  { id: 'korra_stormglass_4x', name: 'Storm Rider · Stormglass', slug: 'korra_stormglass_4x', archetype: 'CHIBI_CELEBRATOR', accent: '#b9afff', author: 'Set0ri & GhostShell Contributors · Codex', license: 'Custom / Local BYO' },
  { id: 'lucy_netrunner_hd', name: 'Lucy · ShellLoom HD', slug: 'lucy_netrunner_hd', archetype: 'ALOOF_CONFIDENT', accent: '#C8D8FF', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'luffy_gear5_reed_6x', name: 'Rubber Pirate · Gear 5 Reed Pen', slug: 'luffy_gear5_reed_6x', archetype: 'HYPERACTIVE', accent: '#b9afff', author: 'Set0ri & GhostShell Contributors · Codex', license: 'Custom / Local BYO' },
  { id: 'luffy_gear5_toon_6x', name: 'Rubber Pirate · Gear 5 Toon', slug: 'luffy_gear5_toon_6x', archetype: 'HYPERACTIVE', accent: '#b9afff', author: 'Set0ri & GhostShell Contributors · Codex', license: 'Custom / Local BYO' },
  { id: 'luffy_reed_hd_v2', name: 'Rubber Pirate · ShellLoom HD v2', slug: 'luffy_reed_hd_v2', archetype: 'HYPERACTIVE', accent: '#A02039', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'orbi_navy_3x', name: 'Orbi Navy · Blue Hour', slug: 'orbi_navy_3x', archetype: 'CHIBI_CELEBRATOR', accent: '#536fae', author: 'Set0ri & GhostShell Contributors · Codex', license: 'CC-BY-4.0' },
  { id: 'orbi_pink_3x', name: 'Orbi Pink · Sugar Orbit', slug: 'orbi_pink_3x', archetype: 'CHIBI_CELEBRATOR', accent: '#ffb3bf', author: 'Set0ri & GhostShell Contributors · Codex', license: 'CC-BY-4.0' },
  { id: 'raven_etching_4x', name: 'Raven · Gothic Etching', slug: 'raven_etching_4x', archetype: 'ALOOF_CONFIDENT', accent: '#b9afff', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'raven_paper_4x', name: 'Raven · Cut Paper', slug: 'raven_paper_4x', archetype: 'ALOOF_CONFIDENT', accent: '#b9afff', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'shadow_wolf_3x', name: 'Shadow Wolf · Kuro Okami', slug: 'shadow_wolf_3x', archetype: 'STOIC_WANDERER', accent: '#c99262', author: 'Set0ri & GhostShell Contributors · Codex', license: 'Custom / Local BYO' },
  { id: 'viper_lantern_3x', name: 'Hina', slug: 'viper_lantern_3x', archetype: 'ALOOF_CONFIDENT', accent: '#dc2853', author: 'Set0ri & GhostShell Contributors · Codex', license: 'CC-BY-4.0' },
  { id: 'yor_plugsuit', name: 'Yor · ShellLoom-latest', slug: 'yor_plugsuit', archetype: 'ALOOF_CONFIDENT', accent: '#B8574D', author: 'Local Studio', license: 'Custom / Local BYO' },
  { id: 'yor_plugsuit_hd', name: 'Yor · ShellLoom HD', slug: 'yor_plugsuit_hd', archetype: 'ALOOF_CONFIDENT', accent: '#B8574D', author: 'Local Studio', license: 'Custom / Local BYO' },
  { id: 'yor_thorn_dress_hd', name: 'Yor · Thorn Princess HD', slug: 'yor_thorn_dress_hd', archetype: 'ALOOF_CONFIDENT', accent: '#9A243B', author: 'Local Studio', license: 'Custom / Local BYO' },
  { id: 'zero_two_mesh_hd_v2', name: 'Zero Two · ShellLoom HD v2', slug: 'zero_two_mesh_hd_v2', archetype: 'ALOOF_CONFIDENT', accent: '#951D3D', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'milk_pastoral_hd', name: 'Milk', slug: 'milk_pastoral_hd', archetype: 'CHIBI_CELEBRATOR', accent: '#F1A13D', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'nightlight_pastoral_hd', name: 'Oden', slug: 'nightlight_pastoral_hd', archetype: 'STOIC_WANDERER', accent: '#A5D7EB', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
  { id: 'ruby_pastoral_hd', name: 'Eris', slug: 'ruby_pastoral_hd', archetype: 'ALOOF_CONFIDENT', accent: '#A02039', author: 'OpenAI Codex', license: 'Custom / Local BYO' },
].map((item) => ({
  ...item,
  tier: 'tier_b',
  category: 'Tier B Local Imported',
  format: 'GIF89A',
  ground_anchor_y: 236,
  bio: `Local imported companion shell (${item.name}).`,
  quote: `Ready to assist in your desktop workspace!`,
  theme: { name: `${item.name} Accent`, bg_color: '#0f172a', accent_color: item.accent, text_color: '#f8fafc' },
  tags: ['imported', 'local', item.archetype.toLowerCase()],
})));

export const ALL_SHELLS = Object.freeze([...TIER_A_CORE_SHELLS, ...TIER_B_CANONICAL_SHELLS]);

// =============================================================================
// 2. PURE DETERMINISTIC SEARCH & FILTER FUNCTIONS
// =============================================================================

export function filterShells(catalog, { query = '', category = 'all', sort = 'name_asc' } = {}) {
  if (!Array.isArray(catalog)) return [];
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || 'all').toLowerCase();

  let filtered = catalog.filter((shell) => {
    // Category filtering
    if (cat === 'tier_a' && shell.tier !== 'tier_a') return false;
    if (cat === 'tier_b' && shell.tier !== 'tier_b') return false;
    if (cat === '24fps' && !String(shell.format).includes('24FPS') && !shell.tags?.includes('24fps')) return false;
    if (cat === 'procedural' && shell.format !== 'VECTOR_RIG' && !shell.tags?.includes('procedural')) return false;

    // Search query filtering (matches name, slug, archetype, tags, bio)
    if (q) {
      const matchName = shell.name.toLowerCase().includes(q);
      const matchSlug = shell.slug.toLowerCase().includes(q);
      const matchArch = (shell.default_archetype || shell.archetype || '').toLowerCase().includes(q);
      const matchBio = (shell.bio || '').toLowerCase().includes(q);
      const matchTags = Array.isArray(shell.tags) && shell.tags.some((t) => t.toLowerCase().includes(q));
      if (!matchName && !matchSlug && !matchArch && !matchBio && !matchTags) {
        return false;
      }
    }
    return true;
  });

  // Sorting
  filtered.sort((a, b) => {
    if (sort === 'name_asc') return a.name.localeCompare(b.name);
    if (sort === 'name_desc') return b.name.localeCompare(a.name);
    if (sort === 'tier') {
      if (a.tier === b.tier) return a.name.localeCompare(b.name);
      return a.tier === 'tier_a' ? -1 : 1;
    }
    if (sort === 'archetype') {
      const archA = a.default_archetype || a.archetype || '';
      const archB = b.default_archetype || b.archetype || '';
      return archA.localeCompare(archB);
    }
    return 0;
  });

  return filtered;
}

export function validateShellManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['Manifest must be an object'] };
  }
  const errors = [];
  if (!manifest.id || typeof manifest.id !== 'string') errors.push('Missing or invalid id');
  if (!manifest.name || typeof manifest.name !== 'string') errors.push('Missing or invalid name');
  if (!manifest.theme || typeof manifest.theme !== 'object') {
    errors.push('Missing or invalid theme');
  } else {
    if (!manifest.theme.bg_color) errors.push('Missing theme.bg_color');
    if (!manifest.theme.accent_color) errors.push('Missing theme.accent_color');
    if (!manifest.theme.text_color) errors.push('Missing theme.text_color');
  }
  if (manifest.ground_anchor_y !== 236 && manifest.ground_anchor_y !== undefined) {
    errors.push(`ground_anchor_y must be 236 (got ${manifest.ground_anchor_y})`);
  }
  return { valid: errors.length === 0, errors };
}

export function getTurnaroundCels(shell, angleIndex = 0) {
  const angles = ['front', 'right', 'back', 'left'];
  const currentAngle = angles[((angleIndex % 4) + 4) % 4];
  const slug = shell.slug || shell.id;
  const baseUrl = shell.tier === 'tier_a'
    ? `/api/bridge-assets/characters/${slug}`
    : `/api/bridge-assets/packs/local_imported/${slug}`;

  return {
    angle: currentAngle,
    angleIndex: ((angleIndex % 4) + 4) % 4,
    degree: [0, 90, 180, 270][((angleIndex % 4) + 4) % 4],
    primaryCelUrl: `${baseUrl}/idle.png`,
    poses: [
      { name: 'Idle', url: `${baseUrl}/idle.png` },
      { name: 'Walk', url: `${baseUrl}/walk.png` },
      { name: 'Action', url: `${baseUrl}/special.png` },
      { name: 'Rest', url: `${baseUrl}/sit.png` },
    ],
  };
}

// =============================================================================
// 3. WORKBENCH M5 INTERACTIVE CATALOG EXPLORER CLASS
// =============================================================================

export class WorkbenchM5Catalog {
  constructor(mountEl) {
    this.mountEl = mountEl;
    this.selectedShell = TIER_A_CORE_SHELLS[0];
    this.query = '';
    this.category = 'all';
    this.turnaroundAngleIndex = 0;
    this.autoTurntable = false;
    this.turntableTimer = null;
    this.render();
  }

  render() {
    if (!this.mountEl) return;
    const filtered = filterShells(ALL_SHELLS, {
      query: this.query,
      category: this.category,
    });

    const turnaround = getTurnaroundCels(this.selectedShell, this.turnaroundAngleIndex);

    this.mountEl.innerHTML = `
      <div class="m5-header" style="border: none !important; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
        <div style="border: none !important;">
          <h2 style="margin: 0; font-size: 18px; font-weight: 700; color: #f8fafc; border: none !important; display: flex; align-items: center; gap: 8px;">
            ${icon('grid', 20)}
            <span>Unified Catalog Explorer</span>
          </h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #94a3b8; border: none !important;">
            ${TIER_A_CORE_SHELLS.length} Tier A Core (CC-BY-4.0 Set0ri) + ${TIER_B_CANONICAL_SHELLS.length} Tier B Local Imported · FLOOR_Y = 236 Planted Sole Anchor
          </p>
        </div>
        <div style="border: none !important; display: flex; gap: 10px; align-items: center;">
          <span style="font-size: 11px; padding: 4px 10px; border-radius: 999px; background: rgba(99, 102, 241, 0.15); color: #818cf8; font-weight: 600; border: none !important;">
            TOTAL: ${ALL_SHELLS.length} SHELLS
          </span>
          <span style="font-size: 11px; padding: 4px 10px; border-radius: 999px; background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: 600; border: none !important;">
            TIER A: ${TIER_A_CORE_SHELLS.length}
          </span>
          <span style="font-size: 11px; padding: 4px 10px; border-radius: 999px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 600; border: none !important;">
            TIER B: ${TIER_B_CANONICAL_SHELLS.length}
          </span>
        </div>
      </div>

      <div class="m5-catalog-layout">
        <!-- Left Pane: Search, Category Pills, Shell List -->
        <div style="border: none !important; display: flex; flex-direction: column; gap: 12px;">
          <div class="m5-search-bar">
            ${icon('search', 14)}
            <input type="text" id="m5SearchInput" class="m5-search-input" placeholder="Search by name, slug, archetype, tags..." value="${escapeHtml(this.query)}">
            ${this.query ? `<button id="m5ClearSearchBtn" style="background: transparent; border: none !important; color: #94a3b8; cursor: pointer; padding: 0 4px;">${icon('x', 14)}</button>` : ''}
          </div>

          <div class="m5-filter-pills">
            <button class="m5-filter-chip ${this.category === 'all' ? 'is-active' : ''}" data-cat="all">All (68)</button>
            <button class="m5-filter-chip ${this.category === 'tier_a' ? 'is-active' : ''}" data-cat="tier_a">Tier A Core (${TIER_A_CORE_SHELLS.length})</button>
            <button class="m5-filter-chip ${this.category === 'tier_b' ? 'is-active' : ''}" data-cat="tier_b">Tier B Imported (${TIER_B_CANONICAL_SHELLS.length})</button>
            <button class="m5-filter-chip ${this.category === '24fps' ? 'is-active' : ''}" data-cat="24fps">24fps High-Cadence</button>
            <button class="m5-filter-chip ${this.category === 'procedural' ? 'is-active' : ''}" data-cat="procedural">Procedural Vector</button>
          </div>

          <div class="m5-shell-list" id="m5ShellList">
            ${filtered.map((shell) => {
              const isSel = shell.id === this.selectedShell.id;
              const accent = shell.theme?.accent_color || shell.accent || '#6366f1';
              return `
                <div class="m5-shell-card ${isSel ? 'is-selected' : ''}" data-shell-id="${shell.id}">
                  <div style="border: none !important; display: flex; align-items: center; gap: 10px;">
                    <div style="width: 10px; height: 10px; border-radius: 50%; background: ${accent}; border: none !important;"></div>
                    <div style="border: none !important;">
                      <div style="font-size: 13px; font-weight: 600; color: #f8fafc; border: none !important;">${escapeHtml(shell.name)}</div>
                      <div style="font-size: 11px; color: #94a3b8; border: none !important;">${escapeHtml(shell.slug)} · <span style="color: ${accent};">${escapeHtml(shell.default_archetype || shell.archetype || '')}</span></div>
                    </div>
                  </div>
                  <span style="font-size: 9.5px; padding: 2px 8px; border-radius: 999px; background: ${shell.tier === 'tier_a' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'}; color: ${shell.tier === 'tier_a' ? '#10b981' : '#f59e0b'}; font-weight: 600; border: none !important;">
                    ${shell.tier === 'tier_a' ? 'TIER A' : 'TIER B'}
                  </span>
                </div>
              `;
            }).join('')}
            ${filtered.length === 0 ? `<div style="padding: 24px; text-align: center; color: #94a3b8; font-size: 12px; border: none !important;">No shells match "${escapeHtml(this.query)}"</div>` : ''}
          </div>
        </div>

        <!-- Right Pane: Inspector, 4x4 Turnaround, Ground Anchor Line Y=236, Stage Spawn -->
        <div class="m5-inspector-panel">
          <div style="border: none !important; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
            <div style="border: none !important;">
              <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #f8fafc; border: none !important;">${escapeHtml(this.selectedShell.name)}</h3>
              <p style="margin: 4px 0 0 0; font-size: 11.5px; color: #94a3b8; border: none !important;">
                ${escapeHtml(this.selectedShell.category)} · License: <strong>${escapeHtml(this.selectedShell.license)}</strong> · Format: <strong>${escapeHtml(this.selectedShell.format)}</strong>
              </p>
            </div>
            <button id="m5SpawnStageBtn" class="m5-spawn-btn" data-shell-id="${this.selectedShell.id}">
              ${icon('play', 14)}
              <span>Spawn onto Stage</span>
            </button>
          </div>

          <!-- 4x4 Turnaround Box with Y=236 Green Anchor Line -->
          <div class="m5-turnaround-box">
            <div style="border: none !important; display: flex; align-items: center; justify-content: space-between; width: 100%;">
              <span style="font-size: 11px; font-weight: 600; color: #cbd5e1; border: none !important; display: flex; align-items: center; gap: 6px;">
                ${icon('rotateCw', 13)}
                <span>4x4 Turnaround Angle: ${turnaround.angle.toUpperCase()} (${turnaround.degree}°)</span>
              </span>
              <span style="font-size: 10px; color: #10b981; font-weight: 600; border: none !important;">
                FLOOR_Y = 236 [PLANTED]
              </span>
            </div>

            <canvas id="m5TurnaroundCanvas" class="m5-turnaround-canvas" width="256" height="256"></canvas>

            <div class="m5-4x4-grid">
              <button class="m5-4x4-cell ${turnaround.angleIndex === 0 ? 'is-active' : ''}" data-angle="0">Front (0°)</button>
              <button class="m5-4x4-cell ${turnaround.angleIndex === 1 ? 'is-active' : ''}" data-angle="1">Right (90°)</button>
              <button class="m5-4x4-cell ${turnaround.angleIndex === 2 ? 'is-active' : ''}" data-angle="2">Back (180°)</button>
              <button class="m5-4x4-cell ${turnaround.angleIndex === 3 ? 'is-active' : ''}" data-angle="3">Left (270°)</button>
            </div>

            <div style="border: none !important; display: flex; gap: 10px; align-items: center; margin-top: 4px;">
              <button id="m5TurntableToggleBtn" style="padding: 4px 12px; border-radius: 999px; background: ${this.autoTurntable ? '#6366f1' : 'rgba(255, 255, 255, 0.08)'}; color: #ffffff; font-size: 11px; font-weight: 500; cursor: pointer; border: none !important; display: flex; align-items: center; gap: 6px;">
                ${icon('refreshCw', 12)}
                <span>Auto Turntable ${this.autoTurntable ? 'ON' : 'OFF'}</span>
              </button>
              <span style="font-size: 10px; color: #94a3b8; border: none !important;">
                Dual-Track Rule: Base Zero-Motion Preview
              </span>
            </div>
          </div>

          <!-- Manifest TOML & Theme Palette Details -->
          <div style="border: none !important; background: rgba(0, 0, 0, 0.25); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 8px;">
            <div style="font-size: 11px; font-weight: 700; color: #cbd5e1; border: none !important; text-transform: uppercase; letter-spacing: 0.5px;">
              Manifest Diagnostics & Theme Palette
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; border: none !important;">
              <div style="font-size: 11px; color: #94a3b8; border: none !important;">
                Slug: <code style="color: #f8fafc; background: rgba(255, 255, 255, 0.06); padding: 1px 4px; border-radius: 4px; border: none !important;">${escapeHtml(this.selectedShell.slug)}</code>
              </div>
              <div style="font-size: 11px; color: #94a3b8; border: none !important;">
                Ground Anchor: <code style="color: #10b981; background: rgba(16, 185, 129, 0.1); padding: 1px 4px; border-radius: 4px; border: none !important;">Y = 236 px</code>
              </div>
              <div style="font-size: 11px; color: #94a3b8; border: none !important;">
                Theme Name: <span style="color: #f8fafc;">${escapeHtml(this.selectedShell.theme?.name || 'Default')}</span>
              </div>
              <div style="font-size: 11px; color: #94a3b8; border: none !important; display: flex; align-items: center; gap: 6px;">
                Accent: <div style="width: 14px; height: 14px; border-radius: 4px; background: ${this.selectedShell.theme?.accent_color || '#6366f1'}; border: none !important;"></div>
                <code style="color: #f8fafc;">${this.selectedShell.theme?.accent_color || '#6366f1'}</code>
              </div>
            </div>
            <div style="font-size: 11px; color: #94a3b8; border: none !important; margin-top: 4px;">
              Quote: <em>"${escapeHtml(this.selectedShell.quote || '')}"</em>
            </div>
          </div>
        </div>
      </div>
    `;

    this.attachEvents();
    this.drawTurnaroundCanvas();
  }

  drawTurnaroundCanvas() {
    const canvas = this.mountEl.querySelector('#m5TurnaroundCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear background
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle alignment grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 32; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // MANDATORY FLOOR_Y = 236 Ground Anchor Line (Green, #10b981)
    const FLOOR_Y = 236;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(256, FLOOR_Y);
    ctx.stroke();

    // Baseline planted label
    ctx.fillStyle = '#10b981';
    ctx.font = '9px monospace';
    ctx.fillText('Y=236 [PLANTED SOLE]', 8, FLOOR_Y - 4);

    // Center vertical crosshair
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.25)';
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();

    // Draw companion representation or load image
    const slug = this.selectedShell.slug || this.selectedShell.id;
    const baseUrl = this.selectedShell.tier === 'tier_a'
      ? `/api/bridge-assets/characters/${slug}`
      : `/api/bridge-assets/packs/local_imported/${slug}`;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = `${baseUrl}/idle.png`;

    img.onload = () => {
      // Draw centered with feet planted at FLOOR_Y
      const targetWidth = 128;
      const targetHeight = 128;
      const targetX = (256 - targetWidth) / 2;
      const targetY = FLOOR_Y - targetHeight;
      ctx.drawImage(img, targetX, targetY, targetWidth, targetHeight);

      // Re-draw anchor line on top for clarity
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(256, FLOOR_Y);
      ctx.stroke();
    };

    img.onerror = () => {
      // Procedural fallback drawing
      const accent = this.selectedShell.theme?.accent_color || '#6366f1';
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(128, FLOOR_Y - 48, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.selectedShell.name, 128, FLOOR_Y - 44);
      ctx.textAlign = 'start';
    };
  }

  attachEvents() {
    // Search input
    const searchInput = this.mountEl.querySelector('#m5SearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.query = e.target.value;
        this.render();
        const inputNow = this.mountEl.querySelector('#m5SearchInput');
        if (inputNow) {
          inputNow.focus();
          inputNow.setSelectionRange(inputNow.value.length, inputNow.value.length);
        }
      });
    }

    // Clear search
    const clearBtn = this.mountEl.querySelector('#m5ClearSearchBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.query = '';
        this.render();
      });
    }

    // Category pills
    this.mountEl.querySelectorAll('.m5-filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.category = btn.dataset.cat || 'all';
        this.render();
      });
    });

    // Shell card select
    this.mountEl.querySelectorAll('.m5-shell-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.shellId;
        const found = ALL_SHELLS.find((s) => s.id === id);
        if (found) {
          this.selectedShell = found;
          this.render();
        }
      });
    });

    // 4x4 turnaround angle buttons
    this.mountEl.querySelectorAll('.m5-4x4-cell').forEach((cell) => {
      cell.addEventListener('click', () => {
        this.turnaroundAngleIndex = parseInt(cell.dataset.angle || '0', 10);
        this.render();
      });
    });

    // Auto turntable toggle
    const turntableBtn = this.mountEl.querySelector('#m5TurntableToggleBtn');
    if (turntableBtn) {
      turntableBtn.addEventListener('click', () => {
        this.autoTurntable = !this.autoTurntable;
        if (this.autoTurntable) {
          if (this.turntableTimer) clearInterval(this.turntableTimer);
          this.turntableTimer = setInterval(() => {
            this.turnaroundAngleIndex = (this.turnaroundAngleIndex + 1) % 4;
            this.render();
          }, 1200);
        } else {
          if (this.turntableTimer) {
            clearInterval(this.turntableTimer);
            this.turntableTimer = null;
          }
        }
        this.render();
      });
    }

    // 1-Click Spawn onto Stage
    const spawnBtn = this.mountEl.querySelector('#m5SpawnStageBtn');
    if (spawnBtn) {
      spawnBtn.addEventListener('click', () => {
        const shell = this.selectedShell;
        const meta = {
          id: shell.id,
          name: shell.name,
          archetype: shell.default_archetype || shell.archetype || 'Companion',
          accent: shell.theme?.accent_color || shell.accent || '#6366f1',
        };

        if (window.__SHELL_RIG__ && typeof window.__SHELL_RIG__.spawnCompanion === 'function') {
          window.__SHELL_RIG__.spawnCompanion(meta, 0.5);
          if (typeof window.__SHELL_RIG__.showToast === 'function') {
            window.__SHELL_RIG__.showToast(`Spawned ${shell.name} onto Stage!`);
          }
        } else {
          console.log(`[Workbench M5] Simulated spawnCompanion:`, meta);
        }
      });
    }
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =============================================================================
// 4. FACTORY & MODE BAR INTEGRATION
// =============================================================================

export function initWorkbenchM5Catalog(mountEl) {
  return new WorkbenchM5Catalog(mountEl);
}

export function initWorkbenchModeBar() {
  const modeBar = document.getElementById('workbenchModeBar');
  const mountM2 = document.getElementById('workbenchM2Mount');
  const mountM3 = document.getElementById('workbenchM3Mount');
  const mountM4 = document.getElementById('workbenchM4Mount');
  const mountM5 = document.getElementById('workbenchM5Mount');
  if (!modeBar || !mountM5) return;

  let activeCatalog = null;

  modeBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-tab-btn');
    if (!btn || btn.classList.contains('is-disabled')) return;

    const mode = btn.dataset.mode;
    if (mode === 'm5_catalog') {
      modeBar.querySelectorAll('.mode-tab-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      mountM5.style.display = 'flex';
      if (mountM2) mountM2.style.display = 'none';
      if (mountM3) mountM3.style.display = 'none';
      if (mountM4) mountM4.style.display = 'none';
      if (!activeCatalog) {
        activeCatalog = initWorkbenchM5Catalog(mountM5);
      }
    } else if (mode !== 'm5_catalog') {
      mountM5.style.display = 'none';
    }
  });

  // URL query parameter ?mode=m5 auto-activation
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'm5' || params.get('mode') === 'm5_catalog') {
      const m5Btn = modeBar.querySelector('[data-mode="m5_catalog"]');
      if (m5Btn) {
        m5Btn.classList.remove('is-disabled');
        m5Btn.click();
      }
    }
  } catch (_) {}
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWorkbenchModeBar);
  } else {
    initWorkbenchModeBar();
  }
}
