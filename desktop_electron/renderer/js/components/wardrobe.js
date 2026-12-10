/**
 * GhostShell 2.0 — "Choose your shell(s)" Wardrobe Component
 *
 * Implements:
 *  - Header: `"Choose your shell(s)"` + shell count badge on left; ONLY the `Swarm` switch on right
 *    (strictly zero `Straw Hats` / `All-Stars` preset buttons).
 *  - Single-line compact toolbar: `[ Search... ] + [ Auto-fitting Category Pills ] + [ Single-Icon Sort ]`
 *    where `#btnShellSort` is ONE single vector icon button switching states & directions on click:
 *      `popular_desc` -> `popular_asc` -> `newest_desc` -> `newest_asc` -> `az_asc` -> `az_desc`
 *  - Shell cards (`.pastel-shell-card`):
 *      - Static character sprite at rest (`.card-static-img` / frozen first-frame canvas for GIFs)
 *      - Unobstructed `idle` animation on `:hover` (`.card-hover-idle-img`)
 *      - Crisp `● Deployed` emerald status pill top-left when deployed
 *      - Hover-reveal `✎` Character Card button top-right
 *      - Non-blocking centered `Deploy` / `Recall` pill docked beneath the shell's feet on `:hover`
 *      - Minimal stats footer: `shortName` on left + `[⬇ SVG] 28.9K · 2w ago` on right
 */

const _WardrobeDossierClass = (typeof DossierModalComponent !== 'undefined')
  ? DossierModalComponent
  : (typeof require !== 'undefined' ? require('./dossier_modal.js').DossierModalComponent : null);

const WardrobeDataModule = (typeof ALL_COMPANIONS !== 'undefined' && typeof PASTEL_CARD_THEMES !== 'undefined')
  ? {
      ALL_COMPANIONS,
      PASTEL_CARD_THEMES,
      isCompanionAssetAvailable: typeof isCompanionAssetAvailable === 'function' ? isCompanionAssetAvailable : null,
      getAvailableCompanions: typeof getAvailableCompanions === 'function' ? getAvailableCompanions : null,
      setAvailableAssetDirs: typeof setAvailableAssetDirs === 'function' ? setAvailableAssetDirs : null,
      getShellAssetBasePath: typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : null,
      getShellFeedMeta: typeof getShellFeedMeta === 'function' ? getShellFeedMeta : null,
      getStaticRestSpriteInfo: typeof getStaticRestSpriteInfo === 'function' ? getStaticRestSpriteInfo : null,
      getHoverIdleSpriteInfo: typeof getHoverIdleSpriteInfo === 'function' ? getHoverIdleSpriteInfo : null
    }
  : (typeof require !== 'undefined' ? require('../data.js') : { ALL_COMPANIONS: [], PASTEL_CARD_THEMES: {} });

const PINNED_IDS = ['ghostshell_shimeji', 'ghostshell_ghost_shimeji'];
const rawComps = WardrobeDataModule.ALL_COMPANIONS || WardrobeDataModule.COMPANIONS || [];
const pinned = rawComps.filter(s => PINNED_IDS.includes(s.id));
const unpinned = rawComps.filter(s => !PINNED_IDS.includes(s.id));
const WARDROBE_COMPANIONS = [...pinned, ...unpinned];
const WARDROBE_PASTEL_THEMES = WardrobeDataModule.PASTEL_CARD_THEMES || {};

const CASING_VARIANTS = [
  {
    id: 'alcove',
    label: 'Sanctuary Alcove',
    className: 'casing-alcove',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4zm2 0v16h12V4H6zm2 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1zm0 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1zm0 4a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1z"/></svg>`
  },
  {
    id: 'bubble',
    label: 'Liquid-Pearl Bubble',
    className: 'casing-bubble',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`
  },
  {
    id: 'monolith',
    label: 'Levitation Monolith',
    className: 'casing-monolith',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 3h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm-3 17h16a1 1 0 1 0 0-2H4a1 1 0 1 0 0 2z"/></svg>`
  },
  {
    id: 'holo',
    label: 'Holo-Chamber',
    className: 'casing-holo',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7l9-5zm0 2.2L5 8.1v7.8l7 3.9 7-3.9V8.1L12 4.2zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/></svg>`
  },
  {
    id: 'crystal',
    label: 'Crystal Prism',
    className: 'casing-crystal',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l8 7-8 13L4 9l8-7zm0 3.2L6.6 9 12 18.5 17.4 9 12 5.2z"/></svg>`
  }
];

const CATEGORY_FILTERS = [
  { id: 'All', label: 'All' },
  { id: 'Straw Hat Pirates', label: 'Pirates' },
  { id: 'Anime Legends', label: 'Anime' },
  { id: 'Mascots & Cyber', label: 'Cyber' },
  { id: 'Chibi & Idol', label: 'Chibi' },
  { id: 'Procedural Vector', label: 'Vector' }
];

const SORT_STATES = [
  {
    id: 'popular_desc',
    label: 'Most Downloaded ↓',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M2.25 4.5A.75.75 0 0 1 3 3.75h14.25a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Zm0 4.5A.75.75 0 0 1 3 8.25h9.75a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 9Zm15-.75A.75.75 0 0 1 18 9v10.19l2.47-2.47a.75.75 0 1 1 1.06 1.06l-3.75 3.75a.75.75 0 0 1-1.06 0l-3.75-3.75a.75.75 0 1 1 1.06-1.06l2.47 2.47V9a.75.75 0 0 1 .75-.75Zm-15 5.25a.75.75 0 0 1 .75-.75h9.75a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'popular_asc',
    label: 'Least Downloaded ↑',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M2.25 4.5A.75.75 0 0 1 3 3.75h14.25a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Zm14.47 3.97a.75.75 0 0 1 1.06 0l3.75 3.75a.75.75 0 1 1-1.06 1.06L18 10.81V21a.75.75 0 0 1-1.5 0V10.81l-2.47 2.47a.75.75 0 1 1-1.06-1.06l3.75-3.75ZM2.25 9A.75.75 0 0 1 3 8.25h9.75a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 9Zm0 4.5a.75.75 0 0 1 .75-.75h5.25a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'newest_desc',
    label: 'Newest Added ↓',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M9 5a7 7 0 1 0 0 14A7 7 0 0 0 9 5Zm.75 3.25a.75.75 0 0 0-1.5 0v3.85c0 .25.125.484.334.624l2.25 1.5a.75.75 0 1 0 .832-1.248L9.75 11.7V8.25Z" clip-rule="evenodd"/><path fill-rule="evenodd" d="M19.5 6a.75.75 0 0 1 .75.75v8.69l1.47-1.47a.75.75 0 1 1 1.06 1.06l-2.75 2.75a.75.75 0 0 1-1.06 0l-2.75-2.75a.75.75 0 1 1 1.06-1.06l1.47 1.47V6.75A.75.75 0 0 1 19.5 6Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'newest_asc',
    label: 'Oldest Added ↑',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M9 5a7 7 0 1 0 0 14A7 7 0 0 0 9 5Zm.75 3.25a.75.75 0 0 0-1.5 0v3.85c0 .25.125.484.334.624l2.25 1.5a.75.75 0 1 0 .832-1.248L9.75 11.7V8.25Z" clip-rule="evenodd"/><path fill-rule="evenodd" d="M19.5 18a.75.75 0 0 1-.75-.75V8.56l-1.47 1.47a.75.75 0 0 1-1.06-1.06l2.75-2.75a.75.75 0 0 1 1.06 0l2.75 2.75a.75.75 0 0 1-1.06 1.06l-1.47-1.47v8.69a.75.75 0 0 1-.75.75Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'az_asc',
    label: 'Name A → Z',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.5 4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/><path d="M9.5 13a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/><path d="M17 5a1 1 0 0 1 1 1v9.584l1.293 -1.291a1 1 0 0 1 1.32 -.083l.094 .083a1 1 0 0 1 0 1.414l-3 3a1 1 0 0 1 -.112 .097l-.11 .071l-.114 .054l-.105 .035l-.149 .03l-.117 .006l-.075 -.003l-.126 -.017l-.111 -.03l-.111 -.044l-.098 -.052l-.096 -.067l-.09 -.08l-3 -3a1 1 0 0 1 1.414 -1.414l1.293 1.293v-9.586a1 1 0 0 1 1 -1"/></svg>`
  },
  {
    id: 'az_desc',
    label: 'Name Z → A',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.852 5.011l.058 -.007l.09 -.004l.075 .003l.126 .017l.111 .03l.111 .044l.098 .052l.104 .074l.082 .073l3 3a1 1 0 1 1 -1.414 1.414l-1.293 -1.292v9.585a1 1 0 0 1 -2 0v-9.585l-1.293 1.292a1 1 0 0 1 -1.32 .083l-.094 -.083a1 1 0 0 1 0 -1.414l3 -3q .053 -.054 .112 -.097l.11 -.071l.114 -.054l.105 -.035z"/><path d="M9.5 4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/><path d="M9.5 13a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/></svg>`
  }
];

const DOWNLOAD_ICON_SVG = `<svg class="stat-dl-icon hud-svg-icon" width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.25a.75.75 0 0 1 .75.75v11.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V3a.75.75 0 0 1 .75-.75Zm-9 13.5a.75.75 0 0 1 .75.75v2.25a1.5 1.5 0 0 0 1.5 1.5h13.5a1.5 1.5 0 0 0 1.5-1.5V16.5a.75.75 0 0 1 1.5 0v2.25a3 3 0 0 1-3 3H5.25a3 3 0 0 1-3-3V16.5a.75.75 0 0 1 .75-.75Z" clip-rule="evenodd"/></svg>`;
const DEPLOY_ROCKET_ICON_SVG = `<svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M9.315 7.584C12.195 3.883 16.695 1.5 21.75 1.5a.75.75 0 0 1 .75.75c0 5.056-2.383 9.555-6.084 12.436A6.75 6.75 0 0 1 9.75 22.5a.75.75 0 0 1-.75-.75v-4.131A15.838 15.838 0 0 1 6.382 15H2.25a.75.75 0 0 1-.75-.75 6.75 6.75 0 0 1 7.815-6.666ZM15 6.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z" clip-rule="evenodd"/><path d="M5.26 17.242a.75.75 0 1 0-.897-1.203 5.243 5.243 0 0 0-2.05 5.022.75.75 0 0 0 .625.627 5.243 5.243 0 0 0 5.022-2.051.75.75 0 1 0-1.202-.897 3.744 3.744 0 0 1-3.008 1.51c0-1.23.592-2.323 1.51-3.008Z"/></svg>`;

const SHELL_SIGNATURE_AURAS = {
  ghostshell_shimeji: '#2DD4BF',
  ghostshell_ghost_shimeji: '#14B8A6',
  yoruichi_24fps_shimeji: '#A855F7',
  cc_24fps_shimeji: '#84CC16',
  zero_lelouch_24fps_shimeji: '#8B5CF6',
  zero_two_plugsuit_12fps_shimeji: '#F43F5E',
  zero_two_shimeji: '#FB7185',
  luffy_shimeji: '#F59E0B',
  luffy_24fps_shimeji: '#EF4444',
  luffy_gear5_24fps_shimeji: '#A78BFA',
  zoro_shimeji: '#10B981',
  nami_shimeji: '#FB923C',
  sanji_shimeji: '#FBBF24',
  chopper_shimeji: '#F472B6',
  robin_shimeji: '#8B5CF6',
  franky_shimeji: '#38BDF8',
  brook_shimeji: '#94A3B8',
  jinbe_shimeji: '#0EA5E9',
  usopp_shimeji: '#EAB308',
  gojo_shimeji: '#6366F1',
  law_shimeji: '#0EA5E9',
  nezuko_shimeji: '#EC4899',
  rei_ayanami_24fps_shimeji: '#38BDF8',
  yor_forger_24fps_shimeji: '#E11D48',
  lucy_24fps_shimeji: '#EC4899',
  lucy_lounge_12fps_shimeji: '#F43F5E',
  raven_24fps_shimeji: '#7C3AED',
  kallen_24fps_shimeji: '#EF4444',
  draco_24fps_shimeji: '#34D399',
  draco_shimeji: '#10B981',
  harry_shimeji: '#DC2626',
  antigravity_witch_24fps_shimeji: '#F97316',
  antigravity_ta_24fps_shimeji: '#D946EF',
  antigravity_shimeji: '#818CF8',
  cyra_shimeji: '#22D3EE',
  viper_shimeji: '#EF4444',
  jinx_shimeji: '#EC4899',
  vi_shimeji: '#F43F5E',
  caitlyn_shimeji: '#38BDF8',
  ekko_shimeji: '#10B981',
  mel_shimeji: '#F59E0B',
  toko_shimeji: '#C084FC',
  hinata_shimeji: '#A78BFA',
  sora_shimeji: '#38BDF8',
  pip_shimeji: '#4ADE80',
  roz_shimeji: '#22C55E',
  jennie_shimeji: '#F472B6',
  lisa_shimeji: '#FB7185',
  knight_shimeji: '#60A5FA',
  menhera_chan: '#F472B6',
  orbi_pink_shimeji: '#F9A8D4',
  orbi_navy_shimeji: '#6366F1',
  hot_ta_shimeji: '#EC4899',
  vesper_shimeji: '#A855F7',
  ignis_shimeji: '#F97316',
  kaori_shimeji: '#8B5CF6',
  korra_shimeji: '#0EA5E9'
};

const SHELL_SIGNATURE_AURAS_BY_DIR = {
  ghostshell: '#2DD4BF',
  ghostshell_ghost: '#14B8A6',
  yoruichi_24fps: '#A855F7',
  cc_24fps: '#84CC16',
  zero_lelouch_24fps: '#8B5CF6',
  zero_two_plugsuit_12fps: '#F43F5E',
  zerotwo: '#FB7185',
  luffy: '#F59E0B',
  luffy_24fps: '#EF4444',
  luffy_gear5_24fps: '#A78BFA',
  zoro: '#10B981',
  nami: '#FB923C',
  sanji: '#FBBF24',
  chopper: '#F472B6',
  robin: '#8B5CF6',
  franky: '#38BDF8',
  brook: '#94A3B8',
  jinbe: '#0EA5E9',
  usopp: '#EAB308',
  gojo: '#6366F1',
  law: '#0EA5E9',
  nezuko: '#EC4899',
  rei_ayanami_24fps: '#38BDF8',
  yor_forger_24fps: '#E11D48',
  lucy_24fps: '#EC4899',
  lucy_lounge_12fps: '#F43F5E',
  raven_24fps: '#7C3AED',
  kallen_24fps: '#EF4444',
  draco_24fps: '#34D399',
  draco: '#10B981',
  harry: '#DC2626',
  antigravity_witch_24fps: '#F97316',
  starlight_witch: '#F97316',
  antigravity_ta_24fps: '#D946EF',
  cyber_ta: '#D946EF',
  antigravity: '#818CF8',
  cyra: '#22D3EE',
  viper: '#EF4444',
  jinx: '#EC4899',
  vi: '#F43F5E',
  caitlyn: '#38BDF8',
  ekko: '#10B981',
  mel: '#F59E0B',
  aria: '#C084FC',
  hinata: '#A78BFA',
  sora: '#38BDF8',
  pip: '#4ADE80',
  roz: '#22C55E',
  jennie: '#F472B6',
  lisa: '#FB7185',
  knight: '#60A5FA',
  menhera: '#F472B6',
  orbi_pink: '#F9A8D4',
  orbi_navy: '#6366F1',
  hot_ta: '#EC4899',
  mentor_ta: '#EC4899',
  vesper: '#A855F7',
  ignis: '#F97316',
  kaori: '#8B5CF6',
  korra: '#0EA5E9'
};

function resolveShellSignatureAura(shell, isLit = true) {
  if (!isLit) return '#64748B';
  if (!shell) return '#818CF8';
  const customAura = shell.aura || shell.auraColor;
  if (typeof customAura === 'string' && /^#[0-9a-f]{6}$/i.test(customAura.trim())) {
    return customAura.trim().toUpperCase();
  }
  const direct = SHELL_SIGNATURE_AURAS[shell.id];
  if (direct) return direct;
  const assetDirKey = shell.assetDir ? String(shell.assetDir).trim().toLowerCase() : '';
  if (assetDirKey && SHELL_SIGNATURE_AURAS_BY_DIR[assetDirKey]) {
    return SHELL_SIGNATURE_AURAS_BY_DIR[assetDirKey];
  }
  const pastel = WARDROBE_PASTEL_THEMES[shell.id] || (assetDirKey ? WARDROBE_PASTEL_THEMES[assetDirKey] : null);
  if (pastel && pastel.text) {
    const t = String(pastel.text).toUpperCase();
    if (t.includes('881337') || t.includes('991B1B') || t.includes('BE123C') || t.includes('7F1D1D') || t.includes('E11D48')) return '#F43F5E';
    if (t.includes('831843') || t.includes('9D174D') || t.includes('BE185D') || t.includes('701A75')) return '#EC4899';
    if (t.includes('581C87') || t.includes('4C1D95') || t.includes('6B21A8') || t.includes('5B21B6')) return '#A855F7';
    if (t.includes('075985') || t.includes('0369A1') || t.includes('3730A3')) return '#38BDF8';
    if (t.includes('14532D') || t.includes('065F46') || t.includes('134E48') || t.includes('115E59')) return '#10B981';
    if (t.includes('3F6212')) return '#84CC16';
    if (t.includes('78350F') || t.includes('7C2D12') || t.includes('9A3412') || t.includes('C2410C')) return '#F59E0B';
  }
  return '#818CF8';
}

function formatCleanShellTitle(shell, allShells = WARDROBE_COMPANIONS) {
  if (!shell) return 'GhostShell';
  if (shell.id === 'lucy_lounge_12fps_shimeji') return 'Lucy Lounge';
  if (shell.id === 'lucy_24fps_shimeji') return 'Lucy';
  const rawShort = String(shell.shortName || shell.name || 'GhostShell').trim();
  const fpsMatch = rawShort.match(/^(.+?)\s+(\d+f(?:ps)?)$/i);
  if (!fpsMatch) return rawShort;
  const baseName = fpsMatch[1].trim();
  const hasClassicSibling = Array.isArray(allShells) && allShells.some(
    other => other && other.id !== shell.id && String(other.shortName || '').trim().toLowerCase() === baseName.toLowerCase()
  );
  return hasClassicSibling ? `${baseName} · HD` : baseName;
}

class WardrobeComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('wardrobeSection')
      : null;
    this.activeCategory = 'All';
    this.searchQuery = '';
    this.sortIndex = 0; // default: popular_desc
    this.activeCasingId = (this.app && this.app.activeCasingId) || 'alcove';
    this.categories = CATEGORY_FILTERS.map(c => c.id);
    this.dossierModal = (app && app.dossierModal)
      ? app.dossierModal
      : (_WardrobeDossierClass ? new _WardrobeDossierClass(app) : null);
  }

  get currentCasing() {
    return CASING_VARIANTS.find(c => c.id === this.activeCasingId) || CASING_VARIANTS[0];
  }

  cycleCasing() {
    const currentIndex = CASING_VARIANTS.findIndex(c => c.id === this.activeCasingId);
    const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % CASING_VARIANTS.length;
    this.setCasing(CASING_VARIANTS[nextIndex].id);
  }

  setCasing(casingId) {
    const casing = CASING_VARIANTS.find(c => c.id === casingId);
    this.activeCasingId = casing ? casing.id : (casingId || 'alcove');

    // 1. Update selector button in DOM
    const btnCasing = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('btnCasingSelector')
      : null;
    if (btnCasing) {
      const meta = casing || CASING_VARIANTS[0];
      btnCasing.innerHTML = meta.svg;
      if (typeof btnCasing.setAttribute === 'function') {
        btnCasing.setAttribute('title', `Casing: ${meta.label}`);
        btnCasing.setAttribute('aria-label', `Casing: ${meta.label}`);
        btnCasing.setAttribute('data-casing-id', this.activeCasingId);
      }
    }

    // 2. Apply dynamic class & attribute toggle on #wardrobeGrid
    const grid = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('wardrobeGrid')
      : null;
    if (grid) {
      if (grid.classList && typeof grid.classList.remove === 'function') {
        CASING_VARIANTS.forEach(c => grid.classList.remove(c.className));
        if (casing) {
          grid.classList.add(casing.className);
        }
      }
      if (typeof grid.setAttribute === 'function') {
        grid.setAttribute('data-casing', casing ? casing.id : (this.activeCasingId === 'adaptive' ? 'adaptive' : this.activeCasingId));
      }
    }

    // 3. Synchronize with Stage Mascot pedestal
    if (this.app && this.app.stage && typeof this.app.stage.setCasing === 'function') {
      this.app.stage.setCasing(this.activeCasingId);
    } else if (typeof document !== 'undefined' && document.getElementById) {
      const stageMascot = document.getElementById('stageMascot');
      if (stageMascot) {
        if (stageMascot.classList && typeof stageMascot.classList.remove === 'function') {
          CASING_VARIANTS.forEach(c => stageMascot.classList.remove(c.className));
          if (casing) {
            stageMascot.classList.add(casing.className);
          }
        }
        if (typeof stageMascot.setAttribute === 'function') {
          stageMascot.setAttribute('data-casing', casing ? casing.id : this.activeCasingId);
        }
      }
    }

    // 4. Persist to settings
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.saveSettings === 'function') {
      window.ghostShellApi.saveSettings({ active_casing_id: this.activeCasingId });
    } else if (this.app && typeof this.app.saveSetting === 'function') {
      this.app.saveSetting('active_casing_id', this.activeCasingId);
    }
  }

  updateCasingButton(casingId) {
    this.setCasing(casingId);
  }

  get currentSort() {
    return SORT_STATES[this.sortIndex] || SORT_STATES[0];
  }

  cycleSort() {
    this.sortIndex = (this.sortIndex + 1) % SORT_STATES.length;
    const btnSort = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('btnShellSort')
      : null;
    if (btnSort) {
      const sortMeta = this.currentSort;
      btnSort.innerHTML = sortMeta.svg;
      btnSort.setAttribute('title', `Sort: ${sortMeta.label}`);
      btnSort.setAttribute('aria-label', `Sort: ${sortMeta.label}`);
      btnSort.setAttribute('data-sort-state', sortMeta.id);
    }
    this.updateGrid();
  }

  render() {
    if (!this.container) return;
    const isSwarmMode = Boolean(this.app && this.app.swarmMode);
    const sortMeta = this.currentSort;
    const casingMeta = this.currentCasing;

    this.container.innerHTML = `
      <div class="wardrobe-header">
        <div class="wardrobe-title-row">
          <span class="wardrobe-title">Choose your shell(s)</span>
          <span class="wardrobe-count-badge" id="shellTotalBadge">${this.getFilteredCompanions().length}</span>
        </div>

        <div class="wardrobe-header-actions">
          <button
            class="hud-pill-button shelldex-open-pill"
            id="btnOpenShelldex"
            type="button"
            title="Open Shelldex · Pokédex &amp; Onboarding Island"
            aria-label="Open Shelldex"
          >
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z"/>
            </svg>
            <span>Shelldex</span>
          </button>

          <button
            class="hud-pill-button build-studio-open-pill"
            id="btnOpenBuildStudio"
            type="button"
            title="Design & Animate Your Own Custom Shell"
            aria-label="Open Custom Shell Build Studio"
          >
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
              <path d="M5 3v4"/>
              <path d="M3 5h4"/>
            </svg>
            <span>+ Build Shell</span>
          </button>

          <label class="swarm-switch-capsule" id="btnDeploySwarm" title="Enable multi-shell Swarm stage & deployment">
            <span class="swarm-switch-label">Swarm</span>
            <input
              type="checkbox"
              class="styled-checkbox"
              id="swarmModeToggle"
              ${isSwarmMode ? 'checked' : ''}
              aria-label="Enable Swarm Mode"
            />
          </label>
        </div>
      </div>

      <div class="wardrobe-controls single-line-toolbar">
        <div class="wardrobe-search-wrap">
          <svg class="wardrobe-search-icon hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5ZM2.25 10.5a8.25 8.25 0 1 1 14.59 5.28l4.69 4.69a.75.75 0 1 1-1.06 1.06l-4.69-4.69A8.25 8.25 0 0 1 2.25 10.5Z" clip-rule="evenodd"/>
          </svg>
          <input
            type="text"
            class="search-input-box compact-search"
            id="wardrobeSearch"
            placeholder="Search..."
            value="${this.searchQuery.replace(/"/g, '&quot;')}"
          />
        </div>

        <div class="category-chips compact-single-row" id="categoryChips">
          ${CATEGORY_FILTERS.map(cat => `
            <button
              class="category-chip ${cat.id === this.activeCategory ? 'active' : ''}"
              data-cat="${cat.id}"
              type="button"
              title="${cat.id}"
            >${cat.label}</button>
          `).join('')}
        </div>

        <button
          class="single-icon-sort-btn casing-selector-btn"
          id="btnCasingSelector"
          type="button"
          data-casing-id="${casingMeta.id}"
          title="Casing: ${casingMeta.label}"
          aria-label="Casing: ${casingMeta.label}"
        >
          ${casingMeta.svg}
        </button>

        <button
          class="single-icon-sort-btn"
          id="btnShellSort"
          type="button"
          data-sort-state="${sortMeta.id}"
          title="Sort: ${sortMeta.label}"
          aria-label="Sort: ${sortMeta.label}"
        >
          ${sortMeta.svg}
        </button>
      </div>

      <div class="wardrobe-grid${(this.activeCasingId && this.activeCasingId !== 'adaptive' && !(this.app && this.app.activeCasingId === 'adaptive')) ? ` ${casingMeta.className}` : ''}" id="wardrobeGrid"${this.activeCasingId ? ` data-casing="${(this.app && this.app.activeCasingId === 'adaptive') ? 'adaptive' : casingMeta.id}"` : ''}></div>
    `;

    this._bindEvents();
    this.updateGrid();
  }

  _bindEvents() {
    if (typeof document === 'undefined' || !document.getElementById) return;

    const btnOpenShelldex = document.getElementById('btnOpenShelldex');
    if (btnOpenShelldex) {
      btnOpenShelldex.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.app && typeof this.app.switchTab === 'function') {
          this.app.switchTab('tab-shelldex');
        }
      });
    }

    const btnBuildStudio = document.getElementById('btnOpenBuildStudio') || document.getElementById('btnBuildStudio');
    if (btnBuildStudio) {
      btnBuildStudio.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.app && this.app.buildStudio && typeof this.app.buildStudio.show === 'function') {
          this.app.buildStudio.show();
        } else if (this.app && this.app.buildStudio && typeof this.app.buildStudio.open === 'function') {
          this.app.buildStudio.open();
        } else if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ghostshell:open-build-studio'));
        }
      });
    }

    const swarmToggle = document.getElementById('swarmModeToggle');
    if (swarmToggle) {
      swarmToggle.addEventListener('change', (e) => {
        e.stopPropagation();
        const enabled = Boolean(e.target.checked);
        if (this.app && typeof this.app.setSwarmMode === 'function') {
          this.app.setSwarmMode(enabled);
        } else if (this.app) {
          this.app.swarmMode = enabled;
          this.app.isSwarmActive = enabled;
          if (!enabled && typeof this.app.recallSwarm === 'function') {
            this.app.recallSwarm();
          }
          this.updateGrid();
        }
      });
    }

    const searchInput = document.getElementById('wardrobeSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase();
        this.updateGrid();
      });
    }

    const chips = document.getElementById('categoryChips');
    if (chips && typeof chips.querySelectorAll === 'function') {
      chips.querySelectorAll('.category-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          this.activeCategory = chip.getAttribute('data-cat');
          chips.querySelectorAll('.category-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          this.updateGrid();
        });
      });
    }

    const btnCasing = document.getElementById('btnCasingSelector');
    if (btnCasing) {
      btnCasing.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cycleCasing();
      });
    }

    const btnSort = document.getElementById('btnShellSort');
    if (btnSort) {
      btnSort.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cycleSort();
      });
    }

    if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.getAvailableCharacters === 'function') {
      Promise.resolve(window.electronAPI.getAvailableCharacters()).then((dirs) => {
        if (WardrobeDataModule.setAvailableAssetDirs && WardrobeDataModule.setAvailableAssetDirs(dirs)) {
          this.updateGrid();
        }
      }).catch(() => {});
    }
  }

  _sortCompanions(list) {
    const mode = this.currentSort.id;
    const getMeta = WardrobeDataModule.getShellFeedMeta
      || ((s) => ({ downloadsNum: s.deployCountNum || 1200, publishedMs: s.publishedMs || 0 }));

    const copy = list.slice();
    copy.sort((a, b) => {
      // Keep GhostShell pinned first ONLY on default popular_desc with no search/filter if desired?
      // Actually pure deterministic sort is cleanest and matches user expectations when toggling sort!
      const ma = getMeta(a);
      const mb = getMeta(b);
      if (mode === 'popular_desc') {
        return (mb.downloadsNum - ma.downloadsNum) || a.name.localeCompare(b.name);
      }
      if (mode === 'popular_asc') {
        return (ma.downloadsNum - mb.downloadsNum) || a.name.localeCompare(b.name);
      }
      if (mode === 'newest_desc') {
        return (mb.publishedMs - ma.publishedMs) || (mb.downloadsNum - ma.downloadsNum);
      }
      if (mode === 'newest_asc') {
        return (ma.publishedMs - mb.publishedMs) || (mb.downloadsNum - ma.downloadsNum);
      }
      if (mode === 'az_asc') {
        return (a.shortName || a.name).localeCompare(b.shortName || b.name);
      }
      if (mode === 'az_desc') {
        return (b.shortName || b.name).localeCompare(a.shortName || a.name);
      }
      return 0;
    });
    return copy;
  }

  _freezeGifCanvasIfNeeded(gridEl) {
    if (!gridEl || typeof gridEl.querySelectorAll !== 'function' || typeof document === 'undefined') return;
    gridEl.querySelectorAll('img.card-static-img[data-needs-freeze="true"]').forEach(img => {
      const freezeOnce = () => {
        try {
          if (!img.naturalWidth || !img.naturalHeight) return;
          const canvas = img.parentElement ? img.parentElement.querySelector('canvas.card-static-canvas') : null;
          if (!canvas || typeof canvas.getContext !== 'function') return;
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            canvas.classList.add('ready');
            img.classList.add('frozen-hidden');
          }
        } catch (_) {}
      };
      if (img.complete && img.naturalWidth > 0) {
        freezeOnce();
      } else {
        img.addEventListener('load', freezeOnce, { once: true });
      }
    });
  }

  _getAllCompanions() {
    const raw = (this.app && Array.isArray(this.app.companions) && this.app.companions.length)
      ? this.app.companions
      : ((typeof window !== 'undefined' && Array.isArray(window.ALL_COMPANIONS) && window.ALL_COMPANIONS.length)
          ? window.ALL_COMPANIONS
          : (WardrobeDataModule.ALL_COMPANIONS || WardrobeDataModule.COMPANIONS || WARDROBE_COMPANIONS));
    const pinnedItems = raw.filter(s => s && PINNED_IDS.includes(s.id));
    const unpinnedItems = raw.filter(s => s && !PINNED_IDS.includes(s.id));
    return [...pinnedItems, ...unpinnedItems];
  }

  _matchesCategoryFilter(shellCat, filterCat) {
    if (filterCat === 'All') return true;
    const cat = String(shellCat || '').trim();
    if (cat === filterCat) return true;
    const aliases = {
      'Straw Hat Pirates': ['Straw Hat Pirates', 'Adventures'],
      'Anime Legends': ['Anime Legends', 'Magic & Academy', 'Legends & Knights', 'Cosmic & Mythic'],
      'Mascots & Cyber': ['Mascots & Cyber', 'Tech & City', 'Cyber & SciFi', 'Mecha & Pilots', 'Tech & Brawlers', 'Tech & Tactical', 'Arcane & Piltover', 'Arcane'],
      'Chibi & Idol': ['Chibi & Idol', 'Chibi & Mascots'],
      'Procedural Vector': ['Procedural Vector']
    };
    return Array.isArray(aliases[filterCat]) && aliases[filterCat].includes(cat);
  }

  getFilteredCompanions() {
    const isLiveBrowserWindow = Boolean(
      this.filterAvailableOnly ||
      (typeof window !== 'undefined' && window.location && (window.location.protocol === 'file:' || window.location.protocol === 'http:') && !window.__TEST_MODE__)
    );
    const isAvailFn = WardrobeDataModule.isCompanionAssetAvailable || ((typeof isCompanionAssetAvailable === 'function') ? isCompanionAssetAvailable : null);
    const baseAll = this._getAllCompanions();
    const activeBasePool = (isLiveBrowserWindow && isAvailFn)
      ? baseAll.filter(s => isAvailFn(s) || Boolean(s.isModularPack) || (this.app && (s.id === this.app.currentShellId || (typeof this.app.isShellDeployed === 'function' && this.app.isShellDeployed(s.id)))))
      : baseAll;

    const filtered = activeBasePool.filter(shell => {
      const matchesCat = this._matchesCategoryFilter(shell.category, this.activeCategory);
      const q = this.searchQuery;
      const matchesQuery = !q ||
        shell.name.toLowerCase().includes(q) ||
        shell.shortName.toLowerCase().includes(q) ||
        shell.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    return this._sortCompanions(filtered);
  }

  updateGrid() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const grid = document.getElementById('wardrobeGrid');
    if (!grid) return;

    if (grid.classList && typeof grid.classList.remove === 'function') {
      CASING_VARIANTS.forEach(c => grid.classList.remove(c.className));
      if (this.activeCasingId && this.activeCasingId !== 'adaptive') {
        const activeMeta = CASING_VARIANTS.find(c => c.id === this.activeCasingId);
        if (activeMeta) {
          grid.classList.add(activeMeta.className);
        }
      }
    }
    if (typeof grid.setAttribute === 'function') {
      if (this.activeCasingId && this.activeCasingId !== 'adaptive') {
        const activeMeta = CASING_VARIANTS.find(c => c.id === this.activeCasingId);
        grid.setAttribute('data-casing', activeMeta ? activeMeta.id : this.activeCasingId);
      } else {
        grid.setAttribute('data-casing', 'adaptive');
      }
    }

    const swarmToggle = document.getElementById('swarmModeToggle');
    if (swarmToggle && this.app) {
      swarmToggle.checked = Boolean(this.app.swarmMode);
    }

    const sorted = this.getFilteredCompanions();
    const totalBadge = document.getElementById('shellTotalBadge');
    if (totalBadge) totalBadge.textContent = String(sorted.length);

    const isDark = this.app && this.app.currentTheme === 'GOOGLE_DARK';
    const isNeon = this.app && this.app.currentTheme === 'NEON';
    const isCatppuccin = this.app && this.app.currentTheme === 'CATPPUCCIN';
    const isDarkGlass = this.app && this.app.currentTheme === 'DARK_GLASS';

    const getMeta = WardrobeDataModule.getShellFeedMeta || ((s) => ({
      downloadsCompact: s.deploy_count || '1.2K',
      downloadsExact: s.deploy_count || '1,200',
      relativeDate: '2w ago',
      exactDate: 'Oct 2026'
    }));
    const getRest = WardrobeDataModule.getStaticRestSpriteInfo || ((s) => ({
      url: s.avatar || `../../assets/characters/${s.assetDir || 'ghostshell'}/idle.gif`,
      needsCanvasFreeze: false
    }));
    const getIdle = WardrobeDataModule.getHoverIdleSpriteInfo || ((s) => ({
      url: `../../assets/characters/${s.assetDir || 'ghostshell'}/idle.gif`,
      is24FpsStrip: false,
      is12FpsStrip: false
    }));
    const isAvailFn = (WardrobeDataModule && typeof WardrobeDataModule.isCompanionAssetAvailable === 'function')
      ? WardrobeDataModule.isCompanionAssetAvailable
      : (typeof window !== 'undefined' && typeof window.isCompanionAssetAvailable === 'function'
        ? window.isCompanionAssetAvailable
        : null);

    grid.innerHTML = sorted.map(shell => {
      const isActive = Boolean(this.app && shell.id === this.app.currentShellId);
      const isCardDeployed = Boolean(
        this.app && typeof this.app.isShellDeployed === 'function' && this.app.isShellDeployed(shell.id)
      );
      const isInstalled = isAvailFn ? Boolean(isAvailFn(shell)) : true;
      const isDownloading = Boolean(this.app && this.app.installingShells && this.app.installingShells.has(shell.id));
      const isShellLit = !this.app || typeof this.app.isShellLightingEnabled !== 'function'
        ? true
        : this.app.isShellLightingEnabled(shell.id);

      const meta = getMeta(shell);
      const restSprite = getRest(shell);
      const idleSprite = getIdle(shell);
      const stripCls = idleSprite.is24FpsStrip
        ? 'sprite-strip-24fps'
        : (idleSprite.is12FpsStrip
            ? 'sprite-strip-12fps'
            : (idleSprite.is10FpsStrip
                ? 'sprite-strip-10fps'
                : (idleSprite.is8FpsStrip ? 'sprite-strip-8fps' : '')));

      const allLiveShells = this._getAllCompanions();
      const cleanDefaultTitle = formatCleanShellTitle(shell, allLiveShells);
      const cardTitleName = (this.app && this.app.cardStore && typeof this.app.cardStore.getCard === 'function')
        ? (this.app.cardStore.getCard(shell).isCustomized ? this.app.cardStore.getCard(shell).displayName : cleanDefaultTitle)
        : cleanDefaultTitle;
      const signatureAura = resolveShellSignatureAura(shell, isShellLit);
      const getBaseFn = WardrobeDataModule.getShellAssetBasePath || (typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : null);
      const fallbackPreviewUrl = (isInstalled && getBaseFn)
        ? `${getBaseFn(shell)}/idle.gif`
        : (shell.isModularPack
          ? `../../assets/store_previews/${shell.storeSlug || shell.assetDir}/idle.gif`
          : `../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`);

      return `
        <div
          class="pastel-shell-card ${isActive ? 'active-card' : ''} ${isCardDeployed ? 'is-deployed-card' : ''}${isInstalled ? '' : ' is-uninstalled-pack'}${isShellLit ? '' : ' shell-lighting-off'}"
          data-shell-id="${shell.id}"
          style="--shell-aura-color: ${signatureAura};"
        >
          <div class="card-top-bar card-top-badges">
            <span class="card-shell-name" title="${shell.name}">
              ${cardTitleName}
            </span>
            ${isCardDeployed
              ? `<span class="card-deployed-pill" title="Deployed"><span class="card-deployed-dot"></span>Deployed</span>`
              : (!isInstalled
                ? `<span class="card-pack-pill" title="Downloadable modular pack">${isDownloading ? 'Installing' : 'Pack'}</span>`
                : `<span class="card-deployed-spacer"></span>`)}
          </div>

          <div class="card-sprite-stage">
            <div class="card-avatar-circle">
              <span class="card-stage-glow" aria-hidden="true"></span>
              <span class="card-floor-shadow" aria-hidden="true"></span>
              ${restSprite.needsCanvasFreeze ? `<canvas class="card-static-canvas" aria-hidden="true"></canvas>` : ''}
              <img
                class="card-avatar-img card-static-img"
                src="${restSprite.url}"
                data-needs-freeze="${restSprite.needsCanvasFreeze ? 'true' : 'false'}"
                data-fallback-src="${fallbackPreviewUrl}"
                alt="${shell.shortName}"
              />
              <img
                class="card-avatar-img card-hover-idle-img ${stripCls}"
                src="${idleSprite.url}"
                data-fallback-src="${fallbackPreviewUrl}"
                alt=""
                aria-hidden="true"
              />
            </div>

            <div class="card-hover-cta-slot">
              <button
                class="card-deploy-btn ${isCardDeployed ? 'deployed' : ''}${!isInstalled ? ' download-pack-btn' : ''}"
                data-action-shell-id="${shell.id}"
                type="button"
                ${isDownloading ? 'disabled' : ''}
              >
                ${isCardDeployed
                  ? 'Recall'
                  : (!isInstalled
                    ? `<span style="display:inline-flex;align-items:center;gap:5px;">${DOWNLOAD_ICON_SVG}<span>${isDownloading ? 'Downloading...' : 'Download'}</span></span>`
                    : `<span style="display:inline-flex;align-items:center;gap:5px;">${DEPLOY_ROCKET_ICON_SVG}<span>Deploy</span></span>`)}
              </button>
            </div>
          </div>

          <div class="card-footer-meta">
            <span
              class="card-shell-stat"
              title="${meta.downloadsExact} downloads · Released ${meta.exactDate}"
            >
              ${DOWNLOAD_ICON_SVG}<span>${meta.downloadsCompact}</span>
            </span>
            <button
              class="card-edit-btn"
              data-edit-shell-id="${shell.id}"
              type="button"
              title="Edit ${shell.shortName} Character Card"
              aria-label="Edit ${shell.shortName} Character Card"
            >
              <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.085 6.5l5.415 5.415l-8.793 8.792a1 1 0 0 1 -.707 .293h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 .293 -.707zm5.406 -2.698a3.828 3.828 0 0 1 1.716 6.405l-.292 .293l-5.415 -5.415l.293 -.292a3.83 3.83 0 0 1 3.698 -.991"/>
              </svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    this._freezeGifCanvasIfNeeded(grid);

    if (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function') {
      const ticker = window.getSharedSpriteStripTicker();
      if (ticker && typeof grid.querySelectorAll === 'function') {
        grid.querySelectorAll('img.card-hover-idle-img').forEach(imgEl => {
          if (imgEl.classList && (
            imgEl.classList.contains('sprite-strip-24fps') ||
            imgEl.classList.contains('sprite-strip-12fps') ||
            imgEl.classList.contains('sprite-strip-10fps') ||
            imgEl.classList.contains('sprite-strip-8fps')
          )) {
            ticker.registerElement(imgEl);
          }
        });
      }
    }

    // Card click selects shell on pedestal
    grid.querySelectorAll('.pastel-shell-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-deploy-btn') || e.target.closest('.card-edit-btn')) return;
        const shellId = card.getAttribute('data-shell-id');
        if (this.app && typeof this.app.selectShell === 'function') {
          this.app.selectShell(shellId);
        }
      });

      card.addEventListener('dblclick', (e) => {
        if (e.target.closest('.card-deploy-btn') || e.target.closest('.card-edit-btn')) return;
        const shellId = card.getAttribute('data-shell-id');
        if (this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(shellId);
        } else {
          const shell = this._getAllCompanions().find(s => s.id === shellId);
          if (shell && this.dossierModal) this.dossierModal.show(shell);
        }
      });

      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const shellId = card.getAttribute('data-shell-id');
        const shell = this._getAllCompanions().find(s => s.id === shellId);
        if (shell && this.app && this.app.contextMenu) {
          this.app.contextMenu.show(e.clientX, e.clientY, shell);
        }
      });
    });

    // Centered non-blocking Deploy / Recall / Download button
    grid.querySelectorAll('.card-deploy-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shellId = btn.getAttribute('data-action-shell-id');
        const shell = this._getAllCompanions().find(s => s.id === shellId);
        if (btn.classList.contains('download-pack-btn') && this.app && typeof this.app.downloadAndInstallShell === 'function') {
          this.app.downloadAndInstallShell(shell || shellId);
          return;
        }
        if (this.app && typeof this.app.toggleShellDeployment === 'function') {
          this.app.toggleShellDeployment(shellId);
        }
      });
    });

    // Hover-reveal Character Card edit button
    grid.querySelectorAll('.card-edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shellId = btn.getAttribute('data-edit-shell-id');
        if (this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(shellId);
        } else {
          const shell = this._getAllCompanions().find(s => s.id === shellId);
          if (shell && this.dossierModal) this.dossierModal.show(shell);
        }
      });
    });
  }
}

if (typeof module !== 'undefined') {
  module.exports = { WardrobeComponent, CASING_VARIANTS, SORT_STATES, CATEGORY_FILTERS, DOWNLOAD_ICON_SVG, formatCleanShellTitle, resolveShellSignatureAura };
}
window.WardrobeComponent = WardrobeComponent;
