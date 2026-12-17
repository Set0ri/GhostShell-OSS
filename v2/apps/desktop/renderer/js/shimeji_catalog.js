/**
 * GhostNShell 2.0 — Liquid-Glass Themes, 50-Shell Pastel Palettes, 24fps Strip Metadata,
 * 35/37-Action Shimeji XML Bench & Procedural Vector Rig (`shimeji_catalog.js`)
 */

import { drawKeyframes } from './rig_keyframes.js';

export const LIQUID_THEMES = [
  { id: 'google_light', label: 'Alabaster Light', swatch: '#1a73e8' },
  { id: 'obsidian', label: 'Obsidian', swatch: '#818cf8' },
  { id: 'aurora', label: 'Aurora', swatch: '#2dd4bf' },
  { id: 'sakura', label: 'Sakura', swatch: '#fb7185' },
  { id: 'solaris', label: 'Solaris', swatch: '#fbbf24' },
  { id: 'cyber', label: 'Cyber', swatch: '#22d3ee' },
  { id: 'catppuccin', label: 'Catppuccin', swatch: '#cba6f7' },
  { id: 'dark_glass', label: 'Dark Glass', swatch: '#38bdf8' },
  { id: 'porcelain', label: 'Porcelain', swatch: '#185abc' },
  { id: 'catppuccin_dusk', label: 'Catppuccin Dusk', swatch: '#cbb6ff' },
];

const THEME_ALIASES = Object.freeze({
  google_light: 'google_light',
  googlelight: 'google_light',
  alabaster: 'google_light',
  light: 'google_light',
  google_dark: 'obsidian',
  googledark: 'obsidian',
  neon: 'cyber',
  neon_cosmos: 'cyber',
  neoncosmos: 'cyber',
  catppuccin: 'catppuccin',
  dark_glass: 'dark_glass',
  darkglass: 'dark_glass',
});

const THEME_STORAGE_KEY = 'ghostnshell_v2_liquid_theme';

export function normalizeLiquidThemeId(themeId) {
  const raw = String(themeId || 'google_light').trim().toLowerCase();
  const mapped = THEME_ALIASES[raw] || raw;
  return LIQUID_THEMES.some((t) => t.id === mapped) ? mapped : 'google_light';
}

export function getStoredLiquidTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) {
      return normalizeLiquidThemeId(saved);
    }
  } catch (_) {}
  return 'dark_glass';
}

export function applyLiquidTheme(themeId) {
  const targetId = normalizeLiquidThemeId(themeId);
  const valid = LIQUID_THEMES.find((t) => t.id === targetId) || LIQUID_THEMES[0];
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-theme', valid.id);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, valid.id);
  } catch (_) {}
  return valid;
}

export function cycleLiquidTheme(currentId) {
  const norm = normalizeLiquidThemeId(currentId);
  const idx = LIQUID_THEMES.findIndex((t) => t.id === norm);
  const next = LIQUID_THEMES[(idx + 1) % LIQUID_THEMES.length];
  return applyLiquidTheme(next.id);
}

/**
 * Flagship 24fps Cinema Shells using lossless horizontal PNG strip stepping (`sheets/<action>_strip.png`).
 */
export const FULL_24FPS_STRIP_SHELLS = new Set([
  'antigravity_ta_24fps',
  'antigravity_witch_24fps',
  'draco_24fps',
  'cyber_ta',
  'starlight_witch',
  'serpent_duelist',
  'elastic_captain',
  'sun_liberator',
  'shadow_mystic',
  'plugsuit_pilot_zero',
  'thorn_assassin',
  'prism_netrunner',
  'flash_goddess',
  'ghostshell',
  'ghostshell_ghost',
  'luffy_24fps',
  'luffy_gear5_24fps',
  'raven_24fps',
  'rei_ayanami_24fps',
  'yor_forger_24fps',
  'lucy_24fps',
  'yoruichi_24fps',
  'kallen_24fps',
  'cc_24fps',
  'zero_lelouch_24fps',
]);

export function is24FpsStripShell(shellId) {
  const norm = String(shellId || '').trim().toLowerCase().replace(/_shimeji$/, '');
  return FULL_24FPS_STRIP_SHELLS.has(norm);
}

export function isStrip24FpsUrl(url, shellId = '') {
  if (!url) return false;
  const s = String(url);
  if (/\/sheets\/[a-z0-9_-]+_strip\.png(?:\?|$)/i.test(s)) return true;
  if (/_24fps_strip\.png(?:\?|$)/i.test(s)) return true;
  if (is24FpsStripShell(shellId) && /_strip\.png(?:\?|$)/i.test(s)) return true;
  return false;
}

export function isElasticGear5Shell(shellId) {
  const norm = String(shellId || '').toLowerCase();
  return (
    norm.includes('luffy')
    || norm.includes('elastic_captain')
    || norm.includes('rubber_pirate')
    || norm.includes('sun_liberator')
    || norm.includes('gear5')
  );
}

export function getCharacterSignatureAction(shellId) {
  const norm = String(shellId || '').trim().toLowerCase().replace(/_shimeji$/, '');
  if (norm === 'ghostshell') {
    return { actionId: 'eject_ghost', label: 'Eject Spirit', key: 'E', isGear5Morph: true, targetShellId: 'ghostshell_ghost' };
  }
  if (norm === 'ghostshell_ghost') {
    return { actionId: 'deploy_into_shell', label: 'Deploy Into Mech!', key: 'E', isGear5Morph: true, targetShellId: 'ghostshell' };
  }

  if (norm === 'luffy_24fps' || norm === 'elastic_captain' || norm === 'rubber_pirate') {
    const targetShellId = norm === 'luffy_24fps' ? 'luffy_gear5_24fps' : 'sun_liberator';
    return { actionId: 'gear_5_transform', label: 'Gear 5 Sun God!', key: 'G', isGear5Morph: true, targetShellId };
  }
  if (norm === 'luffy_gear5_24fps' || norm === 'sun_liberator') {
    const targetShellId = norm === 'luffy_gear5_24fps' ? 'luffy_24fps' : 'elastic_captain';
    return { actionId: 'gear_5_transform', label: 'Revert to Base Form', key: 'G', isGear5Morph: true, targetShellId };
  }
  if (norm === 'rei_ayanami_24fps' || norm === 'plugsuit_pilot_zero') {
    return { actionId: 'eva_entry_plug_boarding', label: 'Entry Plug Boarding', key: 'E', isGear5Morph: false };
  }
  if (norm === 'yor_forger_24fps' || norm === 'yor_forger' || norm === 'yor' || norm === 'thorn_princess') {
    return { actionId: 'thorn_princess_stiletto_dance', label: 'Thorn Princess Dance', key: 'Y', isGear5Morph: false };
  }
  if (norm === 'lucy_24fps' || norm === 'lucy' || norm === 'lucyna' || norm === 'edgerunner_lucy' || norm === 'cyberpunk_lucy') {
    return { actionId: 'lunar_moon_gaze', label: 'Take Me to the Moon', key: 'L', isGear5Morph: false };
  }
  if (norm === 'yoruichi_24fps' || norm === 'yoruichi' || norm === 'yoruichi_shihoin' || norm === 'shihoin') {
    return { actionId: 'shunko_raijin_aura', label: 'Shunko Raijin Aura', key: 'Y', isGear5Morph: false };
  }
  if (norm === 'zero_two_plugsuit_12fps' || norm === 'zero_two_plugsuit' || norm === 'zero_two_combat_suit' || norm === 'zero_two_suit' || norm === 'code_002' || norm === '002_plugsuit') {
    return { actionId: 'strelizia_stampede_awakening', label: 'Strelizia Magma Awakening', key: '0', isGear5Morph: false };
  }
  if (norm === 'kallen_24fps' || norm === 'kallen_kozuki' || norm === 'kallen_stadtfeld' || norm === 'kallen' || norm === 'guren') {
    return { actionId: 'guren_cockpit_boarding', label: 'Board Guren SEITEN', key: 'K', isGear5Morph: false };
  }
  if (norm === 'cc_24fps' || norm === 'c_c' || norm === 'cc' || norm === 'c.c.') {
    return { actionId: 'cheese_kun_cuddle', label: 'Cheese-kun Cuddle', key: 'C', isGear5Morph: false };
  }
  if (norm === 'zero_lelouch_24fps' || norm === 'zero_lelouch' || norm === 'lelouch' || norm === 'zero') {
    return { actionId: 'geass_absolute_command', label: 'Geass: Absolute Command', key: 'Z', isGear5Morph: false };
  }
  if (norm === 'draco' || norm === 'draco_24fps' || norm === 'harry') {
    return { actionId: 'wand_duel', label: 'Wand Spell Clash', key: 'E', isGear5Morph: false };
  }
  return { actionId: 'special', label: 'Signature Emote', key: 'E', isGear5Morph: false };
}

/**
 * Curated fallback Pastel & Accent Hex Palettes for all 50 canonical shells.
 * Honored alongside `shell.pastel_bg_hex` and `shell.accent_hex` from `ShellManifest`.
 */
const PASTEL_PALETTES_BY_ID = Object.freeze({
  ghostshell: { pastel: '#e6f9f4', accent: '#37b396' },
  ghostshell_ghost: { pastel: '#f0fdfa', accent: '#7ce8d2' },
  luffy: { pastel: '#fff1f2', accent: '#ef4444' },
  luffy_24fps: { pastel: '#ffe4e6', accent: '#dc2626' },
  luffy_gear5_24fps: { pastel: '#f5f3ff', accent: '#a855f7' },
  rei_ayanami_24fps: { pastel: '#eff6ff', accent: '#38bdf8' },
  antigravity: { pastel: '#eef2ff', accent: '#6366f1' },
  antigravity_ta_24fps: { pastel: '#e0e7ff', accent: '#4f46e5' },
  draco: { pastel: '#ecfdf5', accent: '#10b981' },
  draco_24fps: { pastel: '#d1fae5', accent: '#059669' },
  harry: { pastel: '#fef2f2', accent: '#b91c1c' },
  zoro: { pastel: '#ecfdf5', accent: '#16a34a' },
  rubber_pirate: { pastel: '#fff1f2', accent: '#ef4444' },
  elastic_captain: { pastel: '#ffe4e6', accent: '#dc2626' },
  sun_liberator: { pastel: '#f5f3ff', accent: '#a855f7' },
  plugsuit_pilot_zero: { pastel: '#eff6ff', accent: '#38bdf8' },
  cyber_ta: { pastel: '#e0e7ff', accent: '#4f46e5' },
  starlight_witch: { pastel: '#eef2ff', accent: '#6366f1' },
  serpent_heiress: { pastel: '#ecfdf5', accent: '#10b981' },
  serpent_duelist: { pastel: '#d1fae5', accent: '#059669' },
  crimson_mage: { pastel: '#fef2f2', accent: '#b91c1c' },
  triple_blade_wanderer: { pastel: '#ecfdf5', accent: '#16a34a' },
  nami: { pastel: '#fff7ed', accent: '#f97316' },
  usopp: { pastel: '#fefce8', accent: '#ca8a04' },
  sanji: { pastel: '#fef9c3', accent: '#eab308' },
  chopper: { pastel: '#fdf2f8', accent: '#ec4899' },
  robin: { pastel: '#f3e8ff', accent: '#9333ea' },
  franky: { pastel: '#ecfeff', accent: '#06b6d4' },
  brook: { pastel: '#f1f5f9', accent: '#64748b' },
  jinbe: { pastel: '#e0f2fe', accent: '#0284c7' },
  law: { pastel: '#fef9c3', accent: '#d97706' },
  aria: { pastel: '#fdf4ff', accent: '#d946ef' },
  jinx: { pastel: '#ecfeff', accent: '#06b6d4' },
  vi: { pastel: '#ffe4e6', accent: '#e11d48' },
  caitlyn: { pastel: '#eef2ff', accent: '#4f46e5' },
  ekko: { pastel: '#ecfdf5', accent: '#14b8a6' },
  mel: { pastel: '#fef3c7', accent: '#d97706' },
  vesper: { pastel: '#ede9fe', accent: '#7c3aed' },
  ignis: { pastel: '#ffedd5', accent: '#ea580c' },
  gojo: { pastel: '#e0f2fe', accent: '#0ea5e9' },
  nezuko: { pastel: '#fce7f3', accent: '#db2777' },
  zerotwo: { pastel: '#ffe4e6', accent: '#f43f5e' },
  hinata: { pastel: '#f3e8ff', accent: '#8b5cf6' },
  kaori: { pastel: '#fef3c7', accent: '#f59e0b' },
  korra: { pastel: '#e0f2fe', accent: '#0284c7' },
  knight: { pastel: '#f1f5f9', accent: '#dc2626' },
  cosmic_singularity: { pastel: '#f3e8ff', accent: '#a855f7' },
  custom_holo_core: { pastel: '#ccfbf1', accent: '#0d9488' },
  yor_forger_24fps: { pastel: '#fff1f2', accent: '#e11d48' },
  lucy_24fps: { pastel: '#faf5ff', accent: '#ec4899' },
  yoruichi_24fps: { pastel: '#f5f3ff', accent: '#8b5cf6' },
  zero_two_plugsuit_12fps: { pastel: '#fff1f2', accent: '#e11d48' },
  lavender_fist: { pastel: '#f3e8ff', accent: '#8b5cf6' },
  orbi_pink: { pastel: '#fdf2f8', accent: '#ec4899' },
  orbi_navy: { pastel: '#e0e7ff', accent: '#4f46e5' },
  pip: { pastel: '#ecfdf5', accent: '#10b981' },
  cyra: { pastel: '#ecfeff', accent: '#06b6d4' },
  viper: { pastel: '#f0fdf4', accent: '#16a34a' },
  mentor_ta: { pastel: '#fef3c7', accent: '#d97706' },
});

function hexToRgba(hex, alpha = 0.22) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(129, 140, 248, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function softPastelFromAccentHex(accentHex) {
  const clean = String(accentHex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#eff6ff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mix = (c) => Math.min(255, Math.round(255 * 0.86 + c * 0.14)).toString(16).padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

export function resolveShellPastelPalette(shell) {
  const id = String(shell?.id || '').toLowerCase();
  const preset = PASTEL_PALETTES_BY_ID[id];
  const rawAccent =
    shell?.accent_hex ||
    shell?.theme?.accent_hex ||
    shell?.theme?.accent_color ||
    preset?.accent ||
    '#6366f1';
  const accentHex = /^#[0-9a-fA-F]{6}$/.test(rawAccent || '') ? rawAccent : '#6366f1';
  const rawPastel =
    shell?.pastel_bg_hex ||
    shell?.theme?.pastel_bg_hex ||
    (shell?.theme?.bg_color && /^#[eEfFdDcC]/.test(shell.theme.bg_color) ? shell.theme.bg_color : null) ||
    preset?.pastel ||
    softPastelFromAccentHex(accentHex);
  const pastelBgHex = /^#[0-9a-fA-F]{6}$/.test(rawPastel || '') ? rawPastel : softPastelFromAccentHex(accentHex);
  return {
    pastelBgHex,
    accentHex,
    pastelRgba: hexToRgba(pastelBgHex, 0.9),
    softAccentRgba: hexToRgba(accentHex, 0.2),
    borderGlowRgba: hexToRgba(accentHex, 0.32),
  };
}

export const SLASH_COMMANDS = Object.freeze([
  { cmd: '/vision', label: 'Screen Vision Scan', desc: 'Capture desktop workspace & ask companion for insight' },
  { cmd: '/dnd', label: 'Do Not Disturb', desc: 'Toggle notification bubble & messages off or on' },
  { cmd: '/hover', label: 'Toggle Hover Modal', desc: 'Toggle shell on-hover status modal on or off' },
  { cmd: '/snooze', label: 'Snooze Sleep', desc: 'Enter peaceful Zzz sleep (mutes UI & alerts)' },
  { cmd: '/wake', label: 'Wake Companion', desc: 'Wake sleeping companion to calm patrol' },
  { cmd: '/pin', label: 'Pin / Unpin Spot', desc: 'Pin or unpin companion at current spot' },
  { cmd: '/size', label: 'Cycle Size Preset', desc: 'Cycle 3 canonical size presets (75% / 100% / 145%)' },
  { cmd: '/theme', label: 'Switch Theme', desc: 'Cycle matte-velvet liquid glass theme preset' },
  { cmd: '/light', label: 'Toggle Living Light', desc: 'Toggle Living Light floor aura for this shell' },
  { cmd: '/signature', label: 'Signature Move', desc: 'Trigger signature move or suit morph' },
  { cmd: '/center', label: 'Recall to Center', desc: 'Recall companion to center floor' },
  { cmd: '/meat', label: 'Drop Pirate Meat', desc: 'Drop juicy Pirate Meat to forage' },
  { cmd: '/coin', label: 'Drop Gold Coin', desc: 'Drop a gleaming Gold Coin' },
  { cmd: '/cake', label: 'Drop Cake Treat', desc: 'Drop Strawberry Shortcake treat' },
  { cmd: '/cheer', label: 'Cheer & Celebrate', desc: 'Trigger joyful celebration emote & encouragement' },
  { cmd: '/zen', label: 'Zen Sanctuary Mode', desc: 'Calm low-distraction cadence & gentle pacing' },
  { cmd: '/clear', label: 'Clear Chat History', desc: 'Clear active chat bubble & conversation transcript' },
]);

export const TALK_SLASH_COMMANDS = SLASH_COMMANDS;

export const SWARM_PRESETS = Object.freeze([
  {
    id: 'mech_spirit_duo',
    label: 'Ghost & Pilot Duo',
    desc: 'GhostShell + Ghost Unbound Spirit',
    shells: ['ghostshell', 'ghostshell_ghost'],
  },
  {
    id: 'core_vanguard_six',
    label: 'Core Vanguard (6)',
    desc: 'GhostShell + Vesper, Kaori, Ignis, Pip & Cyra',
    shells: ['ghostshell', 'vesper', 'kaori', 'ignis', 'pip', 'cyra'],
  },
  {
    id: 'cyber_sensei_trio',
    label: 'Cyber Sensei Trio',
    desc: 'Antigravity TA + Astral Witch + Hina',
    shells: ['antigravity_ta_24fps', 'antigravity_witch_24fps', 'viper'],
  },
  {
    id: 'starlight_flame',
    label: 'Starlight & Flame',
    desc: 'Vesper + Ignis + Orbi Pink',
    shells: ['vesper', 'ignis', 'orbi_pink'],
  },
]);

/**
 * Canonical 35-Action Shimeji Action Bench mapped to classic `shime1..48.png` pose sequences,
 * sprite keys, and `ActionVisualHook` Living Light impulses.
 */
export const SHIMEJI_35_ACTIONS = [
  { id: 'Stand', label: 'Stand', spriteKey: 'idle', shimeFrames: [1], shadowScale: 1.0, auraBoost: 0.0 },
  { id: 'Walk', label: 'Walk', spriteKey: 'walk', shimeFrames: [1, 2, 1, 3], shadowScale: 1.0, auraBoost: 0.08 },
  { id: 'Run', label: 'Run', spriteKey: 'run', shimeFrames: [2, 3, 20, 21], shadowScale: 0.94, auraBoost: 0.18 },
  { id: 'Dash', label: 'Dash', spriteKey: 'dash', shimeFrames: [20, 21, 3], shadowScale: 0.86, auraBoost: 0.34 },
  { id: 'Jump', label: 'Jump', spriteKey: 'jump', shimeFrames: [22], shadowScale: 0.62, auraBoost: 0.25 },
  { id: 'Fall', label: 'Fall', spriteKey: 'fall', shimeFrames: [4, 7], shadowScale: 0.56, auraBoost: 0.2 },
  { id: 'Bounce', label: 'Bounce', spriteKey: 'jump', shimeFrames: [18, 19, 1], shadowScale: 1.15, auraBoost: 0.22 },
  { id: 'Trip', label: 'Trip', spriteKey: 'crawl', shimeFrames: [18, 19, 20], shadowScale: 1.18, auraBoost: 0.12 },
  { id: 'ClimbWall', label: 'Climb Wall', spriteKey: 'climb', shimeFrames: [12, 13, 14], shadowScale: 0.5, auraBoost: 0.16 },
  { id: 'GrabWall', label: 'Grab Wall', spriteKey: 'climb', shimeFrames: [12, 13], shadowScale: 0.5, auraBoost: 0.1 },
  { id: 'CeilingCrawl', label: 'Ceiling Crawl', spriteKey: 'ceiling', shimeFrames: [23, 24, 25], shadowScale: 0.38, auraBoost: 0.2 },
  { id: 'CeilingHang', label: 'Ceiling Hang', spriteKey: 'ceiling', shimeFrames: [23, 25], shadowScale: 0.36, auraBoost: 0.14 },
  { id: 'Sit', label: 'Sit', spriteKey: 'sit', shimeFrames: [11], shadowScale: 1.12, auraBoost: 0.05 },
  { id: 'SitDangleLegs', label: 'Dangle Legs', spriteKey: 'sit', shimeFrames: [15, 16, 17], shadowScale: 1.08, auraBoost: 0.08 },
  { id: 'SitLookUp', label: 'Look Up', spriteKey: 'sit', shimeFrames: [11, 26], shadowScale: 1.1, auraBoost: 0.1 },
  { id: 'Sprawl', label: 'Sprawl', spriteKey: 'sleep', shimeFrames: [21, 20], shadowScale: 1.26, auraBoost: 0.02 },
  { id: 'Sleep', label: 'Sleep', spriteKey: 'sleep', shimeFrames: [27, 28, 29], shadowScale: 1.24, auraBoost: 0.0 },
  { id: 'Yawn', label: 'Yawn', spriteKey: 'sit', shimeFrames: [26, 27], shadowScale: 1.12, auraBoost: 0.05 },
  { id: 'Wave', label: 'Wave', spriteKey: 'cheer', shimeFrames: [1, 30, 31], shadowScale: 1.0, auraBoost: 0.22 },
  { id: 'Cheer', label: 'Cheer', spriteKey: 'cheer', shimeFrames: [30, 31, 32, 33], shadowScale: 0.92, auraBoost: 0.42 },
  { id: 'Dance', label: 'Dance', spriteKey: 'cheer', shimeFrames: [32, 33, 34, 35], shadowScale: 0.95, auraBoost: 0.48 },
  { id: 'Spin', label: 'Spin', spriteKey: 'dash', shimeFrames: [34, 35, 36, 37], shadowScale: 0.88, auraBoost: 0.38 },
  { id: 'Flip', label: 'Acrobatic Flip', spriteKey: 'jump', shimeFrames: [22, 36, 18, 1], shadowScale: 0.68, auraBoost: 0.44 },
  { id: 'Meditate', label: 'Meditate', spriteKey: 'sit', shimeFrames: [11, 38], shadowScale: 0.84, auraBoost: 0.56 },
  { id: 'Read', label: 'Read', spriteKey: 'sit', shimeFrames: [11, 15, 16], shadowScale: 1.1, auraBoost: 0.12 },
  { id: 'eat_popcorn', label: 'Eat Popcorn', spriteKey: 'eat_popcorn', shimeFrames: [11, 15, 16, 17], shadowScale: 1.08, auraBoost: 0.36 },
  { id: 'DrinkTea', label: 'Drink Tea', spriteKey: 'sit', shimeFrames: [11, 28, 29], shadowScale: 1.1, auraBoost: 0.16 },
  { id: 'CastSpell', label: 'Cast Spell', spriteKey: 'duel', shimeFrames: [38, 39, 40, 41], shadowScale: 0.94, auraBoost: 0.72 },
  { id: 'wand_duel', label: 'Wand Duel', spriteKey: 'duel', shimeFrames: [39, 40, 41, 42], shadowScale: 0.92, auraBoost: 0.84 },
  { id: 'foraging_dash', label: 'Forage Dash', spriteKey: 'dash', shimeFrames: [20, 21, 34], shadowScale: 0.86, auraBoost: 0.52 },
  { id: 'SplitClone', label: 'Split Pose', spriteKey: 'cheer', shimeFrames: [42, 43, 44, 45], shadowScale: 1.16, auraBoost: 0.64 },
  { id: 'PullWindow', label: 'Pull Edge', spriteKey: 'climb', shimeFrames: [8, 9, 10], shadowScale: 1.04, auraBoost: 0.26 },
  { id: 'PeekEdge', label: 'Peek Edge', spriteKey: 'climb', shimeFrames: [12, 30], shadowScale: 0.76, auraBoost: 0.18 },
  { id: 'Blush', label: 'Blush', spriteKey: 'couple', shimeFrames: [30, 46], shadowScale: 1.02, auraBoost: 0.54 },
  { id: 'PoseVictory', label: 'Victory Pose', spriteKey: 'cheer', shimeFrames: [46, 47, 48], shadowScale: 0.96, auraBoost: 0.6 },
];

/**
 * Full 37-Action Searchable XML + Character Signature Test Bench (`lab_studio.js`).
 */
export const SHIMEJI_37_BENCH_ACTIONS = [
  ...SHIMEJI_35_ACTIONS,
  { id: 'gear_5_transform', label: 'Gear 5 Transform', spriteKey: 'gear_5_transform', shimeFrames: [46, 47, 48], shadowScale: 0.9, auraBoost: 0.95 },
  { id: 'eva_entry_plug_boarding', label: 'Entry Plug Boarding', spriteKey: 'eva_entry_plug_boarding', shimeFrames: [38, 39, 40], shadowScale: 0.92, auraBoost: 0.82 },
];

const ACTION_LOOKUP = new Map();
for (const entry of SHIMEJI_37_BENCH_ACTIONS) {
  ACTION_LOOKUP.set(entry.id.toLowerCase(), entry);
}

/**
 * Maps locomotion_state enum index + active_action string to canonical sprite key,
 * Shimeji frame loop, and Living Light visual hook parameters.
 */
export function resolveActionDescriptor(locomotionState, activeAction, isDragging) {
  if (isDragging) {
    return {
      key: 'dragged',
      shimeFrames: [5, 6, 7, 8, 9, 10],
      shadowScale: 0.55,
      auraBoost: 0.35,
      auraColor: 'rgba(45, 212, 191, 0.48)',
      isPopcorn: false,
    };
  }

  const rawAct = String(activeAction || '').trim();
  const lowerAct = rawAct.toLowerCase();

  if (lowerAct) {
    if (lowerAct === 'gear_5_transform' || lowerAct.includes('gear5') || lowerAct.includes('gear_5')) {
      return {
        key: 'gear_5_transform',
        shimeFrames: [46, 47, 48],
        shadowScale: 0.88,
        auraBoost: 0.96,
        auraColor: 'rgba(216, 180, 254, 0.72)',
        isPopcorn: false,
      };
    }
    if (lowerAct === 'eva_entry_plug_boarding' || lowerAct.includes('entry_plug')) {
      return {
        key: 'eva_entry_plug_boarding',
        shimeFrames: [38, 39, 40],
        shadowScale: 0.92,
        auraBoost: 0.82,
        auraColor: 'rgba(56, 189, 248, 0.62)',
        isPopcorn: false,
      };
    }
    if (lowerAct === 'meat_feast' || lowerAct.includes('meat')) {
      return {
        key: 'forage',
        stripKey: 'meat_feast',
        shimeFrames: [15, 16, 17],
        shadowScale: 1.06,
        auraBoost: 0.44,
        auraColor: 'rgba(251, 191, 36, 0.52)',
        isPopcorn: false,
      };
    }
    if (ACTION_LOOKUP.has(lowerAct)) {
      const def = ACTION_LOOKUP.get(lowerAct);
      return {
        key: def.spriteKey,
        shimeFrames: def.shimeFrames,
        shadowScale: def.shadowScale,
        auraBoost: def.auraBoost,
        auraColor: lowerAct.includes('duel') || lowerAct.includes('spell')
          ? 'rgba(52, 211, 153, 0.54)'
          : lowerAct.includes('blush') || lowerAct.includes('couple')
            ? 'rgba(251, 113, 133, 0.52)'
            : null,
        isPopcorn: lowerAct === 'eat_popcorn',
      };
    }
    if (lowerAct.includes('popcorn')) {
      return {
        key: 'eat_popcorn',
        shimeFrames: [11, 15, 16, 17],
        shadowScale: 1.08,
        auraBoost: 0.36,
        auraColor: 'rgba(251, 191, 36, 0.45)',
        isPopcorn: true,
      };
    }
    if (lowerAct.includes('duel') || lowerAct.includes('expelliarmus') || lowerAct.includes('sectumsempra') || lowerAct.includes('protego') || lowerAct.includes('stupefy') || lowerAct.includes('serpensortia')) {
      return {
        key: 'duel',
        shimeFrames: [39, 40, 41, 42],
        shadowScale: 0.9,
        auraBoost: 0.85,
        auraColor: 'rgba(52, 211, 153, 0.56)',
        isPopcorn: false,
      };
    }
    if (lowerAct.includes('couple') || lowerAct.includes('romance') || lowerAct.includes('embrace') || lowerAct.includes('truce') || lowerAct.includes('banter') || lowerAct.includes('glance')) {
      return {
        key: 'couple',
        shimeFrames: [30, 31, 46],
        shadowScale: 1.02,
        auraBoost: 0.58,
        auraColor: 'rgba(251, 113, 133, 0.52)',
        isPopcorn: false,
      };
    }
    if (lowerAct.includes('forag') || lowerAct.includes('dash')) {
      return {
        key: 'dash',
        shimeFrames: [20, 21, 3],
        shadowScale: 0.85,
        auraBoost: 0.45,
        auraColor: 'rgba(251, 191, 36, 0.46)',
        isPopcorn: false,
      };
    }
    if (lowerAct === 'special') {
      return {
        key: 'special',
        shimeFrames: [46, 47, 48],
        shadowScale: 0.94,
        auraBoost: 0.65,
        auraColor: 'rgba(129, 140, 248, 0.54)',
        isPopcorn: false,
      };
    }
  }

  // Canonical LocomotionState ordinal mapping synced 1:1 with ghostnshell-core (0..16)
  // 0 Idle, 1 Walk, 2 Run, 3 Jump, 4 Fall, 5 Land, 6 ClimbingWall, 7 CeilingCrawl,
  // 8 Sitting, 9 Sleeping, 10 Balloon, 11 MeatFeast, 12 Cheer, 13 DuelCasting,
  // 14 CoupleConverge, 15 ForagingDash, 16 FloorCrawl
  switch (Number(locomotionState) || 0) {
    case 1:
      return { key: 'walk', shimeFrames: [1, 2, 1, 3], shadowScale: 1.0, auraBoost: 0.08, auraColor: null, isPopcorn: false };
    case 2:
      return { key: 'run', shimeFrames: [2, 3, 20, 21], shadowScale: 0.92, auraBoost: 0.18, auraColor: null, isPopcorn: false };
    case 3:
      return { key: 'jump', shimeFrames: [22], shadowScale: 0.62, auraBoost: 0.24, auraColor: null, isPopcorn: false };
    case 4:
      return { key: 'fall', shimeFrames: [4], shadowScale: 0.54, auraBoost: 0.18, auraColor: null, isPopcorn: false };
    case 5:
      return { key: 'land', shimeFrames: [18, 19], shadowScale: 1.10, auraBoost: 0.08, auraColor: null, isPopcorn: false };
    case 6:
      return { key: 'climb', shimeFrames: [12, 13, 14], shadowScale: 0.50, auraBoost: 0.14, auraColor: null, isPopcorn: false };
    case 7:
      return { key: 'ceiling', shimeFrames: [23, 24, 25], shadowScale: 0.38, auraBoost: 0.18, auraColor: null, isPopcorn: false };
    case 8:
      return { key: 'sit', shimeFrames: [11, 15, 16, 17], shadowScale: 1.12, auraBoost: 0.04, auraColor: null, isPopcorn: false };
    case 9:
      return { key: 'sleep', shimeFrames: [27, 28, 29], shadowScale: 1.24, auraBoost: 0.0, auraColor: null, isPopcorn: false };
    case 10:
      return { key: 'balloon', shimeFrames: [4, 5, 6], shadowScale: 0.45, auraBoost: 0.16, auraColor: null, isPopcorn: false };
    case 11:
      return { key: 'meat_feast', shimeFrames: [42, 43, 44], shadowScale: 1.06, auraBoost: 0.35, auraColor: null, isPopcorn: false };
    case 12:
      return { key: 'cheer', shimeFrames: [42, 43, 44], shadowScale: 0.98, auraBoost: 0.42, auraColor: null, isPopcorn: false };
    case 13:
      return { key: 'duel', shimeFrames: [34, 35, 36], shadowScale: 0.96, auraBoost: 0.55, auraColor: null, isPopcorn: false };
    case 14:
      return { key: 'walk', shimeFrames: [1, 2, 1, 3], shadowScale: 1.0, auraBoost: 0.22, auraColor: null, isPopcorn: false };
    case 15:
      return { key: 'dash', shimeFrames: [20, 21, 3], shadowScale: 0.85, auraBoost: 0.34, auraColor: null, isPopcorn: false };
    case 16:
      return { key: 'floor_crawl', shimeFrames: [20, 21], shadowScale: 1.16, auraBoost: 0.10, auraColor: null, isPopcorn: false };
    default:
      return { key: 'idle', shimeFrames: [1], shadowScale: 1.0, auraBoost: 0.04, auraColor: null, isPopcorn: false };
  }
}

export const LOCOMOTION_STATE = Object.freeze({
  IDLE: 0,
  WALK: 1,
  RUN: 2,
  JUMP: 3,
  FALL: 4,
  LAND: 5,
  CLIMBING_WALL: 6,
  CEILING_CRAWL: 7,
  SITTING: 8,
  SLEEPING: 9,
  BALLOON: 10,
  MEAT_FEAST: 11,
  CHEER: 12,
  DUEL_CASTING: 13,
  COUPLE_CONVERGE: 14,
  FORAGING_DASH: 15,
  FLOOR_CRAWL: 16,
});

/**
 * Procedural Vector Rig `<canvas>` renderer for `cosmic_singularity`, `custom_holo_core`,
 * `vector_knight`, or any custom Studio shell compiled with the `VECTOR_RIG` pipeline.
 */
export function renderProceduralVectorRig(canvas, shellId, actionKey, elapsedSec, facingLeft = false, rigManifest = null) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width || 112;
  const h = canvas.height || 112;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  if (facingLeft) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }

  const lowerId = String(shellId || '').toLowerCase();
  const speedMult = actionKey === 'run' || actionKey === 'dash' || actionKey === 'duel' ? 2.4 : actionKey === 'walk' ? 1.5 : 0.9;
  const t = elapsedSec * speedMult * Math.PI * 2;
  const bob = actionKey === 'sleep' ? 2 : Math.sin(t) * (actionKey === 'jump' ? 8 : 4);
  const swing = actionKey === 'walk' || actionKey === 'run' || actionKey === 'dash' || actionKey === 'duel'
    ? Math.sin(t * 1.5) * 11
    : Math.sin(t * 0.5) * 3;
  const cx = w * 0.5;
  const cy = h * 0.52 + bob;

  if (lowerId.includes('knight')) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.fillStyle = '#dc2626';
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 10);
    ctx.lineTo(cx - 26 - swing * 0.35, cy + 28);
    ctx.lineTo(cx - 4, cy + 24);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 16);
    ctx.lineTo(cx - 9 + swing * 0.8, cy + 36);
    ctx.moveTo(cx + 7, cy + 16);
    ctx.lineTo(cx + 9 - swing * 0.8, cy + 36);
    ctx.stroke();

    ctx.fillStyle = '#943b8' === '' ? '#94a3b8' : '#94a3b8';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(cx - 13, cy - 12, 26, 28, 6) : ctx.rect(cx - 13, cy - 12, 26, 28);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 30, 9, Math.PI * 0.8, Math.PI * 2.1);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 11.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    const visorH = actionKey === 'sleep' ? 1.4 : 3.4;
    ctx.fillRect(cx - 2, cy - 24, 10, visorH);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3.2;
    const lanceTilt = actionKey === 'duel' || actionKey === 'dash' ? -0.15 : -0.65 + swing * 0.02;
    ctx.save();
    ctx.translate(cx + 12, cy - 2);
    ctx.rotate(lanceTilt);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(30, -14);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cx - 14, cy + 2 - swing * 0.2, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (rigManifest?.keyframes && drawKeyframes(ctx, rigManifest, actionKey, elapsedSec, w, h)) {
    ctx.restore();
    return;
  }

  if (rigManifest && Array.isArray(rigManifest.bones) && rigManifest.bones.length > 0) {
    const scale = Math.min(w, h) / Math.max(64, Number(rigManifest.canvas_size?.[0] || rigManifest.canvas_size || 128));
    ctx.save();
    ctx.translate(w * 0.5, h * 0.82 + bob * 0.5);
    ctx.scale(scale, scale);
    const worldTransforms = new Map();
    for (const bone of rigManifest.bones) {
      const parentTf = bone.parent && worldTransforms.get(bone.parent)
        ? worldTransforms.get(bone.parent)
        : { x: 0, y: 0, rot: 0 };
      const nameLower = String(bone.name || '').toLowerCase();
      const angle = bone.base_angle_deg == null ? bone.rest_rotation_deg || 0
        : bone.base_angle_deg + (bone.parent ? 0 : 90);
      let animRot = Number(angle) * (Math.PI / 180);
      if (nameLower.includes('leg_l') || nameLower.includes('arm_r')) animRot += swing * 0.035;
      else if (nameLower.includes('leg_r') || nameLower.includes('arm_l')) animRot -= swing * 0.035;
      const bx = parentTf.x + Number(bone.pivot?.[0] || 0);
      const by = parentTf.y + Number(bone.pivot?.[1] || 0);
      const totalRot = parentTf.rot + animRot;
      const len = Number(bone.length || 16);
      const ex = bx + Math.sin(totalRot) * len;
      const ey = by - Math.cos(totalRot) * len;
      worldTransforms.set(bone.name, { x: ex, y: ey, rot: totalRot });

      const rgba = Array.isArray(bone.color_rgba) ? bone.color_rgba : [129, 140, 248, 255];
      ctx.strokeStyle = `rgba(${rgba[0] ?? 129}, ${rgba[1] ?? 140}, ${rgba[2] ?? 248}, ${(rgba[3] ?? 255) / 255})`;
      ctx.lineWidth = Math.max(3, Number(bone.thickness || 6));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  const isCosmic = lowerId.includes('cosmic');
  const primary = isCosmic ? '#c084fc' : '#2dd4bf';
  const secondary = isCosmic ? '#38bdf8' : '#818cf8';
  const coreFill = isCosmic ? '#09051a' : '#0f172a';

  for (let i = 0; i < 2; i += 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i === 0 ? 1 : -1) * (elapsedSec * 1.4 + i * 0.9));
    ctx.scale(1, 0.42 + i * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, 34 - i * 5, 0, Math.PI * 2);
    ctx.strokeStyle = i === 0 ? primary : secondary;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.78;
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.arc(cx - 22, cy + 16 + swing * 0.5, 5.5, 0, Math.PI * 2);
  ctx.arc(cx + 22, cy + 16 - swing * 0.5, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = primary;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 20);
  ctx.lineTo(cx - 10 + swing, cy + 36);
  ctx.moveTo(cx + 8, cy + 20);
  ctx.lineTo(cx + 10 - swing, cy + 36);
  ctx.stroke();

  const grad = ctx.createRadialGradient(cx - 5, cy - 6, 3, cx, cy, 22);
  grad.addColorStop(0, primary);
  grad.addColorStop(0.55, coreFill);
  grad.addColorStop(1, secondary);
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  const eyeH = actionKey === 'sleep' ? 1.6 : 5.5;
  ctx.fillRect(cx - 8, cy - 4, 4.2, eyeH);
  ctx.fillRect(cx + 4, cy - 4, 4.2, eyeH);

  ctx.restore();
}
