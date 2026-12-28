const WardrobeVariants = globalThis.ShellVariants || require('../../../../../shared/shelldex/variants.js');
const WardrobeLibrary = typeof ShellLibrary !== 'undefined' ? ShellLibrary
  : (typeof require === 'function' ? require('../shell_library.js') : null);

/**
 * GhostShell 2.0 — "Choose your shell(s)" Wardrobe Component
 *
 * Implements:
 *  - Header: `"Choose your shell(s)"` + shell count badge on left; ONLY the `Swarm` switch on right
 *    (strictly zero `Straw Hats` / `All-Stars` preset buttons).
 *  - Collection toolbar with search, categories, casing, sort and preview size
 *    where `#btnShellSort` is ONE single vector icon button switching states & directions on click:
 *      `quality_desc` -> `popular_desc` -> `popular_asc` -> `newest_desc` -> `newest_asc` -> `az_asc` -> `az_desc`
 *  - Shell cards (`.pastel-shell-card`):
 *      - Static character sprite at rest (`.card-static-img` / frozen first-frame canvas for GIFs)
 *      - Unobstructed `idle` animation on `:hover` (`.card-hover-idle-img`)
 *      - Green ghost in its shell at the top right of deployed cards
 *      - Hover-reveal `✎` Character Card button top-right
 *      - Non-blocking centered `Deploy` / `Recall` pill docked beneath the shell's feet on `:hover`
 *      - Portrait picker beside the name, downloads and shell info in the footer
 */

const WardrobeIcons = typeof window !== 'undefined' && window.HudIcons
  ? window.HudIcons : require('./hud_icons.js');

const _WardrobeDossierClass = (typeof DossierModalComponent !== 'undefined')
  ? DossierModalComponent
  : (typeof require !== 'undefined' ? require('./dossier_modal.js').DossierModalComponent : null);

const WardrobeDataModule = (typeof ALL_COMPANIONS !== 'undefined' && typeof PASTEL_CARD_THEMES !== 'undefined')
  ? {
      ALL_COMPANIONS,
      namedPackForm: typeof namedPackForm === 'function' ? namedPackForm : null,
      packForm: typeof packForm === 'function' ? packForm : null,
      packArtwork: typeof packArtwork === 'function' ? packArtwork : null,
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

const WardrobeRoster = typeof ShellRoster !== 'undefined' ? ShellRoster :
  (typeof require === 'function' ? require('../shell_roster.js') : null);
const PINNED_IDS = WardrobeRoster?.featuredIds || [];
const rawComps = WardrobeDataModule.ALL_COMPANIONS || WardrobeDataModule.COMPANIONS || [];
const pinned = rawComps.filter(s => PINNED_IDS.includes(s.id)).sort(WardrobeRoster?.featuredFirst);
const unpinned = rawComps.filter(s => !PINNED_IDS.includes(s.id));
const WARDROBE_COMPANIONS = [...pinned, ...unpinned];
const WARDROBE_PASTEL_THEMES = WardrobeDataModule.PASTEL_CARD_THEMES || {};

const CASING_VARIANTS = [
  {
    id: 'alcove',
    label: 'Sanctuary Alcove',
    className: 'casing-alcove',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="alcove"><path d="M4 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4zm2 0v16h12V4H6zm2 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1zm0 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1zm0 4a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1z"/></svg>`
  },
  {
    id: 'bubble',
    label: 'Liquid-Pearl Bubble',
    className: 'casing-bubble',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="bubbles"><circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`
  },
  {
    id: 'monolith',
    label: 'Levitation Monolith',
    className: 'casing-monolith',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="monolith"><path d="M7 3h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm-3 17h16a1 1 0 1 0 0-2H4a1 1 0 1 0 0 2z"/></svg>`
  },
  {
    id: 'holo',
    label: 'Holo-Chamber',
    className: 'casing-holo',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="holo"><path d="M12 2l9 5v10l-9 5-9-5V7l9-5zm0 2.2L5 8.1v7.8l7 3.9 7-3.9V8.1L12 4.2zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/></svg>`
  },
  {
    id: 'crystal',
    label: 'Crystal Prism',
    className: 'casing-crystal',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="crystal"><path d="M12 2l8 7-8 13L4 9l8-7zm0 3.2L6.6 9 12 18.5 17.4 9 12 5.2z"/></svg>`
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

const PREVIEW_SIZE_KEY = 'ghostshell.collection.previewSize';
const PREVIEW_SIZES = [
  { id: 'compact', label: 'Compact previews', columns: 3 },
  { id: 'large', label: 'Large previews', columns: 2 }
];

function previewGridIcon(columns) {
  const step = 18 / columns;
  const cells = Array.from({ length: columns * columns }, (_, i) =>
    `<rect x="${1 + (i % columns) * step}" y="${1 + Math.floor(i / columns) * step}" width="${step - 2}" height="${step - 2}" rx="1.2"/>`);
  return `<svg class="hud-svg-icon" width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">${cells.join('')}</svg>`;
}

// Shared by the Deploy collection and the optional ShellDex catalog.
// Slots contain renderer-owned markup. Remote labels must be escaped by the caller.
const CollectionPrint = typeof ShellPrintView !== 'undefined' ? ShellPrintView : require('./shell_print.js');
const COLLECTION_INFO_ICON = CollectionPrint.infoIcon;
const drawCollectionFrame = CollectionPrint.drawCollectionFrame;

// A named outfit gets its own portrait, but the roster, deployment and card
// navigation still have just one entry for the underlying shell.
function collectionStyles(group) {
  const members = group.members.flatMap(shell => {
    const id = shell.id;
    const outfit = WardrobeDataModule.namedPackForm?.(shell);
    if (!outfit || outfit.switchOnly) return [{ id, shell }];
    return Object.entries(outfit.labels).map(([form, label]) =>
      ({ id, shell, form, label, selected: form === outfit.selected }));
  });
  const current = members.find(item => item.shell === group.current && (!item.form || item.selected));
  return { members, current };
}

function describeCollectionStyle(item) {
  const edition = WardrobeVariants.lookup(item.id);
  if (!item.form) return edition;
  // Packs with named transformations need no separate style catalog entry.
  const name = edition?.name || item.shell.shortName || item.shell.name || item.id;
  return { ...edition, name, style: item.label };
}

function stylePortraitSource(shell, form) {
  // Keep the edition recognizable even when its active form changes.
  if (!form && WardrobeDataModule.namedPackForm?.(shell)?.switchOnly) form = 'adolescent';
  if (!form) return WardrobeDataModule.getStaticRestSpriteInfo(shell).url;
  const idle = WardrobeDataModule.packArtwork(shell, 'idle.gif', form);
  return WardrobeDataModule.getShellAssetBasePath(shell) + '/' + idle;
}

function drawCollectionStyle({ shell, form }, canvas) {
  drawStylePortrait(shell, canvas, stylePortraitSource(shell, form));
}

function selectCollectionOutfit(app, { shell, form }) {
  if (!form || WardrobeDataModule.packForm(shell) === form) return false;
  WardrobeDataModule.packForm(shell, form);
  if (app?.currentShellId === shell.id) {
    app.stage?.update();
    app.header?.update();
  }
  return true;
}

// Freeze a single drawing, including GIFs, so the picker never plays a second
// idle loop. Measure the ink rather than assuming every pack has equal margins.
function drawStylePortrait(shell, canvas, source = stylePortraitSource(shell)) {
  canvas.style.setProperty('--shell-aura-color', resolveShellSignatureAura(shell));
  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  if (source.startsWith('https:')) img.crossOrigin = 'anonymous';
  const ctx = canvas.getContext('2d');
  const side = canvas.width;
  img.onload = () => {
    const w = img.naturalWidth, h = img.naturalHeight;
    ctx.drawImage(img, 0, 0, side, side);
    const pixels = ctx.getImageData(0, 0, side, side).data;
    let top = side, bottom = 0, left = side, right = 0;
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        if (pixels[(y*side+x)*4+3] < 64) continue;
        top = Math.min(top,y);
        bottom = y;
        left = Math.min(left,x);
        right = Math.max(right,x);
      }
    }
    if (bottom <= top) return;
    const height = (bottom-top+1)*h/side;
    const width = (right-left+1)*w/side;
    const crop = width > height*.95 ? height : Math.max(height*.39, Math.min(width*.72, height*.52));
    const center = (left+right+1)*w/(side*2);
    ctx.clearRect(0, 0, side, side);
    ctx.drawImage(img, center-crop/2, top*h/side, crop, crop, 0, 0, side, side);
  };
  img.onerror = () => {
    ctx.fillStyle = '#35405c';
    ctx.font = `bold ${side/2}px system-ui`;
    ctx.textAlign = 'center';
    const label = shell.style || WardrobeVariants.lookup(shell.id)?.style || shell.shortName || shell.name || '?';
    ctx.fillText(label[0], side/2, side*.68);
  };
  img.src = source;
}

// Read the frozen drawing once. Share its foot line with the whole hover
// loop, including the vertical padding from object-fit: contain.
function alignBaseIdle(canvas) {
  const stage = canvas.parentElement;
  if (stage.querySelector('.card-landscape')) return;
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const side = Math.max(width, height);
  for (let i = pixels.length - 1; i >= 0; i -= 4) {
    if (pixels[i] < 64) continue;
    const bottom = Math.floor(i / (4 * width)) + 1;
    const inset = (side - height) / 2 + height - bottom;
    stage.style.setProperty('--idle-inset', (100 * inset / side) + '%');
    break;
  }
}

function collectionSizeButtons(current, id, grid) {
  return `<div id="${id}" role="group" aria-label="Shell preview size">
    ${PREVIEW_SIZES.map(size => `
      <button type="button" data-size="${size.id}" aria-controls="${grid}"
        aria-pressed="${current === size.id}" title="${size.label}" aria-label="${size.label}">
        ${previewGridIcon(size.columns)}
      </button>
    `).join('')}
  </div>`;
}

function collectionCard({id, aura, classes = '', title, badge = '', art, action, footer}) {
  // Use the same local, edition-specific painting for Deploy and Browse.
  const print = typeof SHELLDEX_PRINTS !== 'undefined' && SHELLDEX_PRINTS.get(id);
  const landscape = print
    ? `<span class="card-landscape" aria-hidden="true" style="--floor: ${print.floor}%; background-image: url('${CollectionPrint.artUrl(print.art)}')"></span>`
    : '';
  return `
    <div class="pastel-shell-card ${classes}" data-shell-id="${id}" style="--shell-aura-color: ${aura};">
      <div class="card-top-bar card-top-badges">${title}${badge}</div>
      <div class="card-sprite-stage">
        <div class="card-avatar-circle">
          ${landscape}
          <span class="card-stage-glow" aria-hidden="true"></span>
          <span class="card-floor-shadow" aria-hidden="true"></span>
          ${art}
        </div>
        <div class="card-hover-cta-slot">${action}</div>
      </div>
      <div class="card-footer-meta">${footer}</div>
    </div>`;
}

const SORT_STATES = [
  {
    id: 'quality_desc',
    label: 'Best overall · Actions and animation',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="star"><path d="M12 1.8 15.1 8l6.9 1-5 4.9 1.2 6.9L12 17.5l-6.2 3.3L7 13.9 2 9l6.9-1z"/></svg>`
  },
  {
    id: 'popular_desc',
    label: 'Most Downloaded ↓',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sortPopDesc"><path fill-rule="evenodd" d="M2.25 4.5A.75.75 0 0 1 3 3.75h14.25a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Zm0 4.5A.75.75 0 0 1 3 8.25h9.75a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 9Zm15-.75A.75.75 0 0 1 18 9v10.19l2.47-2.47a.75.75 0 1 1 1.06 1.06l-3.75 3.75a.75.75 0 0 1-1.06 0l-3.75-3.75a.75.75 0 1 1 1.06-1.06l2.47 2.47V9a.75.75 0 0 1 .75-.75Zm-15 5.25a.75.75 0 0 1 .75-.75h9.75a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'popular_asc',
    label: 'Least Downloaded ↑',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sortPopAsc"><path fill-rule="evenodd" d="M2.25 4.5A.75.75 0 0 1 3 3.75h14.25a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Zm14.47 3.97a.75.75 0 0 1 1.06 0l3.75 3.75a.75.75 0 1 1-1.06 1.06L18 10.81V21a.75.75 0 0 1-1.5 0V10.81l-2.47 2.47a.75.75 0 1 1-1.06-1.06l3.75-3.75ZM2.25 9A.75.75 0 0 1 3 8.25h9.75a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 9Zm0 4.5a.75.75 0 0 1 .75-.75h5.25a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'newest_desc',
    label: 'Newest Added ↓',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sortNewDesc"><path fill-rule="evenodd" d="M9 5a7 7 0 1 0 0 14A7 7 0 0 0 9 5Zm.75 3.25a.75.75 0 0 0-1.5 0v3.85c0 .25.125.484.334.624l2.25 1.5a.75.75 0 1 0 .832-1.248L9.75 11.7V8.25Z" clip-rule="evenodd"/><path fill-rule="evenodd" d="M19.5 6a.75.75 0 0 1 .75.75v8.69l1.47-1.47a.75.75 0 1 1 1.06 1.06l-2.75 2.75a.75.75 0 0 1-1.06 0l-2.75-2.75a.75.75 0 1 1 1.06-1.06l1.47 1.47V6.75A.75.75 0 0 1 19.5 6Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'newest_asc',
    label: 'Oldest Added ↑',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sortNewAsc"><path fill-rule="evenodd" d="M9 5a7 7 0 1 0 0 14A7 7 0 0 0 9 5Zm.75 3.25a.75.75 0 0 0-1.5 0v3.85c0 .25.125.484.334.624l2.25 1.5a.75.75 0 1 0 .832-1.248L9.75 11.7V8.25Z" clip-rule="evenodd"/><path fill-rule="evenodd" d="M19.5 18a.75.75 0 0 1-.75-.75V8.56l-1.47 1.47a.75.75 0 0 1-1.06-1.06l2.75-2.75a.75.75 0 0 1 1.06 0l2.75 2.75a.75.75 0 0 1-1.06 1.06l-1.47-1.47v8.69a.75.75 0 0 1-.75.75Z" clip-rule="evenodd"/></svg>`
  },
  {
    id: 'az_asc',
    label: 'Name A → Z',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sortAzAsc"><path d="M9.5 4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/><path d="M9.5 13a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/><path d="M17 5a1 1 0 0 1 1 1v9.584l1.293 -1.291a1 1 0 0 1 1.32 -.083l.094 .083a1 1 0 0 1 0 1.414l-3 3a1 1 0 0 1 -.112 .097l-.11 .071l-.114 .054l-.105 .035l-.149 .03l-.117 .006l-.075 -.003l-.126 -.017l-.111 -.03l-.111 -.044l-.098 -.052l-.096 -.067l-.09 -.08l-3 -3a1 1 0 0 1 1.414 -1.414l1.293 1.293v-9.586a1 1 0 0 1 1 -1"/></svg>`
  },
  {
    id: 'az_desc',
    label: 'Name Z → A',
    svg: `<svg class="hud-svg-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sortAzDesc"><path d="M16.852 5.011l.058 -.007l.09 -.004l.075 .003l.126 .017l.111 .03l.111 .044l.098 .052l.104 .074l.082 .073l3 3a1 1 0 1 1 -1.414 1.414l-1.293 -1.292v9.585a1 1 0 0 1 -2 0v-9.585l-1.293 1.292a1 1 0 0 1 -1.32 .083l-.094 -.083a1 1 0 0 1 0 -1.414l3 -3q .053 -.054 .112 -.097l.11 -.071l.114 -.054l.105 -.035z"/><path d="M9.5 4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/><path d="M9.5 13a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5z"/></svg>`
  }
];

const DOWNLOAD_ICON_SVG = `<svg class="stat-dl-icon hud-svg-icon" width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="download"><path fill-rule="evenodd" d="M12 2.25a.75.75 0 0 1 .75.75v11.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V3a.75.75 0 0 1 .75-.75Zm-9 13.5a.75.75 0 0 1 .75.75v2.25a1.5 1.5 0 0 0 1.5 1.5h13.5a1.5 1.5 0 0 0 1.5-1.5V16.5a.75.75 0 0 1 1.5 0v2.25a3 3 0 0 1-3 3H5.25a3 3 0 0 1-3-3V16.5a.75.75 0 0 1 .75-.75Z" clip-rule="evenodd"/></svg>`;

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
  orbi_pink_3x_shimeji: '#F492A9',
  orbi_navy_3x_shimeji: '#527BD0',
  aria_reef_3x_shimeji: '#26B4AB',
  viper_lantern_3x_shimeji: '#E77786',
  ignis_papercraft_3x_shimeji: '#F17736',
  kaori_pastoral_3x_shimeji: '#E8AA49',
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
  if (shell.id === 'orbi_navy_shimeji' || shell.id === 'orbi_pink_shimeji') {
    const classic = WardrobeRoster?.firstRelease?.find(row => row.id === shell.id);
    if (classic) return classic.name;
  }
  if (shell.id === 'lucy_lounge_12fps_shimeji') return 'Lucy Lounge';
  if (shell.id === 'lucy_24fps_shimeji') return 'Lucy';
  if (shell.id === 'antigravity_witch_24fps_shimeji') return 'Starlight Witch';
  const rawShort = String(shell.shortName || shell.name || 'GhostShell').trim();
  const fpsMatch = rawShort.match(/^(.+?)\s+(\d+f(?:ps)?)$/i);
  if (!fpsMatch) return rawShort;
  const baseName = fpsMatch[1].trim();
  const hasClassicSibling = Array.isArray(allShells) && allShells.some(
    other => other && other.id !== shell.id && String(other.shortName || '').trim().toLowerCase() === baseName.toLowerCase()
  );
  return hasClassicSibling ? `${baseName} · HD` : baseName;
}

// Feed dates are relative display values. Only use recorded pack credits here.
function shellInfoRows(shell) {
  const caps = shell.capabilities || {};
  const credits = { ...shell.generation, ...caps.generation };
  const field = value => typeof value === 'string' ? value.trim().slice(0, 120) : '';
  const author = field(caps.packAuthor) || field(shell.author);
  const created = field(credits.generated_on);
  const date = created || field(caps.packDate) || field(shell.date);
  const migration = author === 'Local Migration';
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().startsWith(date);
  const actualDate = validDate && (created || (!migration && !(author === 'Community Creator' && date === '2026-01-01')));
  const credit = field(credits.generated_by);
  const knownAuthor = !migration && !['Community Creator', 'Local Studio'].includes(author) && author;
  const tool = field(credits.image_tool);
  const model = field(credits.image_model);
  const rows = [
    [created ? 'Generated' : 'Pack date', actualDate ? date : 'Unknown'],
    [credit || !knownAuthor ? 'Generated by' : 'Pack author', credit || knownAuthor || 'Unknown'],
    ['Pipeline', field(credits.animation_pipeline) || 'Unknown'],
    ['Frame model', model || 'Unknown']
  ];
  const growth = globalThis.Growth?.get(shell);
  if (growth) rows.unshift(['Evolving', growth.name + ' · Lv ' + growth.level], ['Experience', growth.total + ' XP · ' + growth.rarity]);
  const score = WardrobeLibrary?.score(shell);
  if (score) {
    rows.push(['Overall rank', '#' + score.rank + ' · ' + score.total + '/100']);
    rows.push(['Actions', score.actions + '/45'], ['Animation', score.animation + '/55']);
  }
  const available = WardrobeLibrary?.keys(shell) || [];
  if (available.length) {
    const slots = new Set(available.map(k => WardrobeLibrary.describe(k).slot).filter(Boolean));
    rows.push(['HD slots', slots.size + '/110 · ' + available.length + ' clips']);
  }
  if (tool && tool !== model) rows.push(['Image tool', tool]);
  if (caps.clips) rows.push(['Animations', new Set(Object.values(caps.clips)).size + ' GIFs']);
  else if (caps.hasIdleStrip) rows.push(['Format', 'Sprite strips']);
  else if (caps.hasShime1) rows.push(['Format', 'Shimeji frames']);
  return rows;
}

class WardrobeComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('wardrobeSection')
      : null;
    this.activeCategory = 'All';
    this.searchQuery = '';
    this.sortIndex = 0; // default: quality_desc
    this.previewSize = 'compact';
    try {
      if (globalThis.localStorage?.getItem(PREVIEW_SIZE_KEY) === 'large') this.previewSize = 'large';
    } catch { /* Storage is optional for the collection. */ }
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
    this._closeInfo?.();
    const isSwarmMode = Boolean(this.app && this.app.swarmMode);
    const sortMeta = this.currentSort;
    const casingMeta = this.currentCasing;
    const available = this._getAllCompanions();
    const hasStarters = available.some(shell => WardrobeRoster?.releaseMember?.(shell));
    const categories = hasStarters
      ? [{id: 'Starters', label: 'Starters'}, ...CATEGORY_FILTERS.filter(cat =>
          cat.id !== 'Procedural Vector' || available.some(item => item.category === cat.id && item.packSource))]
      : [...CATEGORY_FILTERS];
    if (available.some(s => globalThis.Growth?.get(s))) {
      categories.splice(hasStarters ? 2 : 1, 0, { id: 'Evolving', label: 'Evolving' });
    }
    // A fresh offline library has starters even before the first pack is installed.
    // Keep returning users' saved selections visible when they are outside the preset.
    if (!this.initialFilterSet && hasStarters && (!this.app?.currentShellId ||
        available.some(s => s.id === this.app.currentShellId && WardrobeRoster.releaseMember(s)))) {
      this.activeCategory = 'Starters';
    }
    this.initialFilterSet = true;
    this.categories = categories.map(cat => cat.id);
    if (!this.categories.includes(this.activeCategory)) this.activeCategory = 'All';

    this.container.innerHTML = `
      <div class="wardrobe-header">
        <div class="wardrobe-title-row">
          <span class="wardrobe-title">Shell collection</span>
          <span class="wardrobe-count-badge" id="shellTotalBadge" aria-live="polite">${WardrobeVariants.group(this.getFilteredCompanions()).length}</span>
        </div>

        <div class="wardrobe-header-actions">
          <button
            class="hud-pill-button shelldex-open-pill"
            id="btnOpenShelldex"
            type="button"
            title="Open Shelldex · Pokédex &amp; Onboarding Island"
            aria-label="Open Shelldex"
          >
            ${WardrobeIcons.renderHudIcon('shelldex', 16)}
            <span>Shelldex</span>
          </button>

          <button
            class="hud-pill-button build-studio-open-pill"
            id="btnOpenBuildStudio"
            type="button"
            title="Design & Animate Your Own Custom Shell"
            aria-label="Open Custom Shell Build Studio"
          >
            <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="sparkles">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
              <path d="M5 3v4"/>
              <path d="M3 5h4"/>
            </svg>
            <span>Build shell</span>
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

      <div class="wardrobe-unified-sheet" id="wardrobeUnifiedSheet" data-preview-size="${this.previewSize}">
        <div class="wardrobe-controls single-line-toolbar">
          <div data-shell-control class="wardrobe-search-wrap">
            <svg class="wardrobe-search-icon hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="search">
              <path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5ZM2.25 10.5a8.25 8.25 0 1 1 14.59 5.28l4.69 4.69a.75.75 0 1 1-1.06 1.06l-4.69-4.69A8.25 8.25 0 0 1 2.25 10.5Z" clip-rule="evenodd"/>
            </svg>
            <input
              type="text"
              class="search-input-box compact-search"
              id="wardrobeSearch"
              placeholder="Search shells" aria-label="Search shells"
              value="${this.searchQuery.replace(/"/g, '&quot;')}"
            />
          </div>

          <div class="category-chips compact-single-row" id="categoryChips">
            ${categories.map(cat => `
              <button
                class="category-chip ${cat.id === this.activeCategory ? 'active' : ''}"
                data-cat="${cat.id}" aria-pressed="${cat.id === this.activeCategory}"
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

          ${collectionSizeButtons(this.previewSize, 'collectionPreviewSize', 'wardrobeGrid')}
        </div>

        <div class="wardrobe-grid${(this.activeCasingId && this.activeCasingId !== 'adaptive' && !(this.app && this.app.activeCasingId === 'adaptive')) ? ` ${casingMeta.className}` : ''}" id="wardrobeGrid"${this.activeCasingId ? ` data-casing="${(this.app && this.app.activeCasingId === 'adaptive') ? 'adaptive' : casingMeta.id}"` : ''}></div>
      </div>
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
          chips.querySelectorAll('.category-chip').forEach(c => {
            c.classList.toggle('active', c === chip);
            c.setAttribute('aria-pressed', String(c === chip));
          });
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

    const sizes = document.getElementById('collectionPreviewSize')?.querySelectorAll?.('button');
    sizes?.forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.size === this.previewSize) return;
        this._closeInfo?.();
        // Resize the existing cards in place, including frozen frames and hover animations.
        this.previewSize = button.dataset.size;
        const sheet = document.getElementById('wardrobeUnifiedSheet');
        sheet.dataset.previewSize = this.previewSize;
        sheet.querySelectorAll('img[data-large-src]').forEach(img => {
          img.src = this.previewSize === 'large' ? img.dataset.largeSrc : img.dataset.compactSrc;
        });
        sizes.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
        try { globalThis.localStorage?.setItem(PREVIEW_SIZE_KEY, this.previewSize); } catch { /* Session only. */ }
      });
    });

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
    const getMeta = WardrobeDataModule.getShellFeedMeta;
    const copy = list.slice();
    copy.sort((a, b) => {
      if (mode === 'quality_desc' && WardrobeLibrary) {
        return WardrobeRoster?.featuredFirst(a, b) || WardrobeLibrary.compare(a, b);
      }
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
          const canvas = img.parentElement ? img.parentElement.querySelector('canvas.card-static-canvas') : null;
          if (drawCollectionFrame(img, canvas)) {
            canvas.classList.add('ready');
            img.classList.add('frozen-hidden');
            if (canvas.classList.contains('base-idle')) alignBaseIdle(canvas);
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
    const visible = raw.filter(s => s && !WardrobeRoster?.isArchived(s.id));
    const pinnedItems = visible.filter(s => PINNED_IDS.includes(s.id)).sort(WardrobeRoster?.featuredFirst);
    const unpinnedItems = visible.filter(s => !PINNED_IDS.includes(s.id));
    return [...pinnedItems, ...unpinnedItems];
  }

  updateDownloadCounts(packs) {
    // Reuse the verified counters from Browse without changing local pack data.
    const counts = new Map(packs.map(pack => [pack.slug, pack.downloads]));
    let changed = false;
    for (const shell of this._getAllCompanions()) {
      if (!counts.has(shell.storeSlug)) continue;
      const count = counts.get(shell.storeSlug);
      if (shell.catalogDownloads === count) continue;
      shell.catalogDownloads = count;
      changed = true;
    }
    if (changed) this.updateGrid();
  }

  _matchesCategoryFilter(shellCat, filterCat) {
    if (filterCat === 'All') return true;
    const cat = String(shellCat || '').trim();
    if (cat === filterCat) return true;
    const aliases = {
      'Straw Hat Pirates': ['Straw Hat Pirates', 'Adventures'],
      'Anime Legends': ['Anime Legends', 'Magic & Academy', 'Legends & Knights', 'Cosmic & Mythic', 'Fantasy'],
      'Mascots & Cyber': ['Mascots & Cyber', 'Tech & City', 'Cyber & SciFi', 'Mecha & Pilots', 'Tech & Brawlers', 'Tech & Tactical', 'Arcane & Piltover', 'Arcane'],
      'Chibi & Idol': ['Chibi & Idol', 'Chibi & Mascots'],
      'Procedural Vector': ['Procedural Vector']
    };
    return Array.isArray(aliases[filterCat]) && aliases[filterCat].includes(cat);
  }

  getBrowsableCompanions(baseAll = this._getAllCompanions()) {
    const isLiveBrowserWindow = Boolean(
      this.filterAvailableOnly ||
      (typeof window !== 'undefined' && window.location && (window.location.protocol === 'file:' || window.location.protocol === 'http:') && !window.__TEST_MODE__)
    );
    const isAvailFn = WardrobeDataModule.isCompanionAssetAvailable || ((typeof isCompanionAssetAvailable === 'function') ? isCompanionAssetAvailable : null);
    return (isLiveBrowserWindow && isAvailFn)
      ? baseAll.filter(s => isAvailFn(s) || (!this.app?.productionLibrary && s.isModularPack) || (this.app && (s.id === this.app.currentShellId || (typeof this.app.isShellDeployed === 'function' && this.app.isShellDeployed(s.id)))))
      : baseAll;
  }

  getFilteredCompanions() {
    const baseAll = this._getAllCompanions();
    const activeBasePool = this.getBrowsableCompanions(baseAll);
    const isAvailFn = WardrobeDataModule.isCompanionAssetAvailable;
    // Shell names can put a variant after a separator, e.g. Kaori · Ember Koi.
    const terms = this.searchQuery.toLowerCase().split(/[\s·]+/).filter(Boolean);
    const filtered = activeBasePool.filter(shell => {
      if (this.activeCategory === 'Evolving') {
        if (!globalThis.Growth?.get(shell)) return false;
      } else if (this.activeCategory === 'Starters') {
        if (!WardrobeRoster?.releaseMember?.(shell) || (isAvailFn && !isAvailFn(shell))) return false;
      } else if (!this._matchesCategoryFilter(shell.category, this.activeCategory)) return false;
      if (!terms.length) return true;
      const text = [shell.name, shell.shortName, WardrobeVariants.keywords(shell.id), formatCleanShellTitle(shell, baseAll), shell.category, WardrobeDataModule.namedPackForm?.(shell)?.keywords, globalThis.Growth?.get(shell) ? 'Evolving' : ''].join(' ').toLowerCase();
      // Initials such as C.C. should match with or without punctuation.
      const compact = text.replaceAll('.', '');
      return terms.every(term => text.includes(term) || compact.includes(term));
    });

    if (this.activeCategory === 'Starters' && this.currentSort.id === 'quality_desc') {
      // Group the two Raven cards without changing saved IDs or release slots.
      const rank = shell => {
        const index = WardrobeRoster.releaseIds.indexOf(shell.id);
        return index < 0 ? WardrobeRoster.releaseIds.length : index;
      };
      filtered.sort((a,b) => rank(a) - rank(b));
      const paper = filtered.findIndex(s => s.id === 'raven_paper_4x_shimeji');
      const raven = filtered.findIndex(s => s.id === 'raven_etching_4x_shimeji');
      if (paper >= 0 && raven > paper) filtered.splice(paper, 0, ...filtered.splice(raven, 1));
      return filtered;
    }
    const sorted = this._sortCompanions(filtered);
    if (terms.length === 1 && terms[0] === 'yor') {
      const thorn = sorted.findIndex(s => s.id === WardrobeRoster?.starters.yor && s.packSource === 'installed');
      if (thorn > 0) sorted.unshift(sorted.splice(thorn, 1)[0]);
    }
    return sorted;
  }

  updateSelection() {
    // Selections from outside the collection should reveal the exact edition.
    const activeId = this.app.currentShellId;
    WardrobeVariants.remember(activeId);
    this._revealStyle?.(activeId);
    const cards = this.container?.querySelectorAll('.pastel-shell-card');
    if (!cards) return;
    cards.forEach(card => {
      const active = card.dataset.shellId === this.app.currentShellId;
      if (active === card.classList.contains('active-card')) return;
      card.classList.toggle('active-card', active);
      card.querySelector('.card-shell-name').setAttribute('aria-pressed', String(active));
    });
  }

  inspectCard(shell) {
    this._inspectCard(shell, this._cardGroups || []);
  }

  _inspectCard(shell, groups, side = 0) {
    this._closeInfo?.();
    // A collection preview can differ from the hero, or a filter can hide it.
    const roster = groups.map(group =>
      group.members?.some(item => item.id === shell.id) ? shell : group.current);
    if (!roster.includes(shell)) roster.unshift(shell);
    this.app.openShellCard(shell, roster, side);
  }

  _showInfo(button, shell) {
    if (this._infoButton === button) {
      clearTimeout(this._infoTimer);
      return;
    }
    this._closeInfo?.();
    const panel = document.createElement('div');
    panel.id = 'shellCredits';
    panel.setAttribute('popover', 'manual');
    panel.setAttribute('role', 'tooltip');
    const title = document.createElement('strong');
    title.textContent = shell.name || shell.shortName;
    const details = document.createElement('dl');
    for (const [label, value] of shellInfoRows(shell)) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      details.append(term, detail);
    }
    panel.append(title, details);
    document.body.append(panel);
    panel.showPopover();
    this._infoButton = button;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-describedby', panel.id);
    const position = () => {
      const rect = button.getBoundingClientRect();
      const card = button.closest('.pastel-shell-card').getBoundingClientRect();
      const maxLeft = innerWidth - panel.offsetWidth - 10;
      const maxTop = innerHeight - panel.offsetHeight - 10;
      let top = rect.bottom - panel.offsetHeight;
      let left = card.right + 8;
      if (left > maxLeft) left = card.left - panel.offsetWidth - 8;
      if (left < 10) {
        left = rect.left + (rect.width - panel.offsetWidth) / 2;
        top = rect.top - panel.offsetHeight - 6;
        if (top < 10) top = rect.bottom + 6;
      }
      panel.style.left = Math.max(10, Math.min(left, maxLeft)) + 'px';
      panel.style.top = Math.max(10, Math.min(top, maxTop)) + 'px';
    };
    position();

    const events = new AbortController();
    const options = { signal: events.signal, capture: true };
    const close = this._closeInfo = () => {
      clearTimeout(this._infoTimer);
      events.abort();
      panel.remove();
      button.setAttribute('aria-expanded', 'false');
      button.removeAttribute('aria-describedby');
      this._infoButton = this._closeInfo = null;
      this._infoPinned = false;
    };
    const leave = () => {
      clearTimeout(this._infoTimer);
      if (!this._infoPinned && document.activeElement !== button) {
        this._infoTimer = setTimeout(close, 160);
      }
    };
    button.addEventListener('pointerleave', leave, options);
    button.addEventListener('blur', close, options);
    panel.addEventListener('pointerenter', () => clearTimeout(this._infoTimer), options);
    panel.addEventListener('pointerleave', leave, options);
    document.addEventListener('pointerdown', e => {
      if (!panel.contains(e.target) && !button.contains(e.target)) close();
    }, options);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    }, options);
    document.addEventListener('scroll', e => {
      if (e.target === panel) return;
      const rect = button.getBoundingClientRect();
      if (document.activeElement === button && rect.bottom > 0 && rect.top < innerHeight) position();
      else close();
    }, options);
    window.addEventListener('resize', close, options);
  }

  // The grid is rebuilt for XP, filters and overlay acknowledgements. Keep the
  // same animation clock across rebuilds, and skip already deployed shells on load.
  _syncDeploymentTimes() {
    const previous = this._deploymentTimes;
    const now = document.timeline?.currentTime;
    const animate = previous && now != null && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this._deploymentTimes = new Map();
    for (const id of this.app?.deployedShells || []) {
      this._deploymentTimes.set(id, animate ? previous.get(id) ?? now : -Infinity);
    }
  }

  _pulseDeployment(card, id) {
    const start = this._deploymentTimes.get(id);
    const duration = 1270, delay = 150;
    if (!Number.isFinite(start) || document.timeline.currentTime - start >= duration + delay) return;
    card.querySelectorAll('.deployed-wave').forEach((wave, i) => {
      const pulse = wave.animate({
        opacity: [1, .22, 1, .94, .23, 1],
        transform: ['scale(1)', 'scale(.88)', 'scale(1)', 'scale(1)', 'scale(.88)', 'scale(1)']
      }, { duration, delay: i * delay });
      pulse.startTime = start;
    });
  }

  updateGrid() {
    this._closeInfo?.();
    if (typeof document === 'undefined' || !document.getElementById) return;
    const grid = document.getElementById('wardrobeGrid');
    if (!grid) return;

    this._syncDeploymentTimes();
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

    const groups = WardrobeVariants.group(this.getFilteredCompanions(), this.app?.currentShellId,
      s => this.app?.isShellDeployed?.(s.id), s => WardrobeDataModule.isCompanionAssetAvailable?.(s));
    this._cardGroups = groups;
    const sorted = groups.map(group => group.current);
    this._revealStyle = null;
    const totalBadge = document.getElementById('shellTotalBadge');
    if (totalBadge) totalBadge.textContent = String(sorted.length);

    if (!sorted.length) {
      grid.innerHTML = `
        <div class="collection-empty">
          <span role="status">No shells match these filters.</span>
          <button class="hud-pill-button" type="button">Clear filters</button>
        </div>`;
      grid.querySelector('button').addEventListener('click', () => {
        const search = document.getElementById('wardrobeSearch');
        search.value = this.searchQuery = '';
        document.querySelector('#categoryChips [data-cat="All"]').click();
        search.focus();
      });
      return;
    }

    const focused = document.activeElement;
    const focusedCard = focused?.closest?.('.pastel-shell-card');
    const focusId = focusedCard?.dataset.shellId;
    const focusClass = focused?.classList.contains('card-deploy-btn') ? '.card-deploy-btn'
      : focused?.closest?.('.portrait-picker') ? '.portrait-choice[aria-pressed=true]'
      : focused?.classList.contains('card-info-btn') ? '.card-info-btn'
      : focused?.classList.contains('card-edit-btn') ? '.card-edit-btn' : '.card-shell-name';

    const getRest = WardrobeDataModule.getStaticRestSpriteInfo || ((s) => ({
      url: s.avatar || `../../../assets/characters/${s.assetDir || 'ghostshell'}/idle.gif`,
      needsCanvasFreeze: false
    }));
    const getIdle = WardrobeDataModule.getHoverIdleSpriteInfo || ((s) => ({
      url: `../../../assets/characters/${s.assetDir || 'ghostshell'}/idle.gif`,
      is24FpsStrip: false,
      is12FpsStrip: false
    }));
    const isAvailFn = (WardrobeDataModule && typeof WardrobeDataModule.isCompanionAssetAvailable === 'function')
      ? WardrobeDataModule.isCompanionAssetAvailable
      : (typeof window !== 'undefined' && typeof window.isCompanionAssetAvailable === 'function'
        ? window.isCompanionAssetAvailable
        : null);

    const trays = new Map();
    const renderCard = group => {
      const shell = group.current;
      const isActive = Boolean(this.app && shell.id === this.app.currentShellId);
      const isCardDeployed = Boolean(
        this.app && typeof this.app.isShellDeployed === 'function' && this.app.isShellDeployed(shell.id)
      );
      const isInstalled = isAvailFn ? Boolean(isAvailFn(shell)) : true;
      const isDownloading = Boolean(this.app && this.app.installingShells && this.app.installingShells.has(shell.id));
      const isShellLit = !this.app || typeof this.app.isShellLightingEnabled !== 'function'
        ? true
        : this.app.isShellLightingEnabled(shell.id);

      const meta = WardrobeDataModule.getShellFeedMeta(shell);
      const downloadTitle = shell.catalogDownloads == null
        ? '0 recorded downloads · No public counter'
        : meta.downloadsExact + (meta.downloadsNum === 1 ? ' download' : ' downloads');
      // Transformations are actions on one shell. Keep its collection card on
      // the base idle without writing to the live player's saved form.
      const baseIdle = isInstalled && shell.capabilities?.motion?.transformations?.length
        ? stylePortraitSource(shell, 'adolescent') : null;
      const restSprite = baseIdle ? { url: baseIdle, needsCanvasFreeze: true } : getRest(shell);
      // Some older shells have a small shime1 frame and a sharper idle portrait
      // alongside it. Only use a preview explicitly listed for this same folder.
      const largePortrait = restSprite.url?.endsWith('/shime1.png') &&
        shell.avatar === restSprite.url.replace(/shime1\.png$/, 'preview.png');
      const idleSprite = baseIdle ? restSprite : getIdle(shell);
      const stripCls = idleSprite.is24FpsStrip
        ? 'sprite-strip-24fps'
        : (idleSprite.is12FpsStrip
            ? 'sprite-strip-12fps'
            : (idleSprite.is10FpsStrip
                ? 'sprite-strip-10fps'
                : (idleSprite.is8FpsStrip ? 'sprite-strip-8fps' : '')));

      const variant = WardrobeVariants.lookup(shell.id);
      const styles = collectionStyles(group);
      trays.set(group, styles);
      const portraits = WardrobeVariants.portraits(styles, describeCollectionStyle);
      const cardTitleName = WardrobeLibrary.shortTitle(shell, this.app?.cardStore?.getCard?.(shell));
      const signatureAura = resolveShellSignatureAura(shell, isShellLit);
      const getBaseFn = WardrobeDataModule.getShellAssetBasePath || (typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : null);
      const fallbackPreviewUrl = (isInstalled && getBaseFn)
        ? `${getBaseFn(shell)}/idle.gif`
        : (shell.isModularPack
          ? `../../../assets/store_previews/${shell.storeSlug || shell.assetDir}/idle.gif`
          : `../../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`);

      return collectionCard({
        id: shell.id, aura: signatureAura,
        classes: `${isActive ? 'active-card' : ''} ${isCardDeployed ? 'is-deployed-card' : ''}${isInstalled ? '' : ' is-uninstalled-pack'}${isShellLit ? '' : ' shell-lighting-off'}`,
        title: `<button type="button" class="card-shell-name" title="${variant ? WardrobeVariants.keywords(shell.id) : shell.name}" aria-pressed="${isActive}">
              <span>${cardTitleName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>
            </button>
            ${globalThis.Growth?.badge(shell) || ''}`,
        badge: (isCardDeployed
              ? `<span class="card-deployed-pill" role="img" aria-label="Deployed" title="Deployed">${WardrobeIcons.DEPLOYED_MARK_SVG}</span>`
              : '') + portraits,
        art: `${restSprite.needsCanvasFreeze ? `<canvas class="card-static-canvas${baseIdle ? ' base-idle' : ''}" aria-hidden="true"></canvas>` : ''}
              <img
                class="card-avatar-img card-static-img"
                src="${largePortrait && this.previewSize === 'large' ? shell.avatar : restSprite.url}"
                ${largePortrait ? `data-large-src="${shell.avatar}" data-compact-src="${restSprite.url}"` : ''}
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
              />`,
        action: `<button
                class="card-deploy-btn shell-deploy ${isCardDeployed ? 'deployed' : ''}${!isInstalled ? ' download-pack-btn' : ''}"
                data-action-shell-id="${shell.id}"
                aria-label="${isCardDeployed ? 'Recall' : isInstalled ? 'Deploy' : 'Download'} ${shell.shortName}"
                type="button"
                ${isDownloading ? 'disabled' : ''}
              >
                ${WardrobeIcons.renderDeployLabel(isCardDeployed, {
                  download: !isInstalled, label: isDownloading ? 'Downloading…' : undefined
                })}
              </button>`,
        footer: `<span class="card-shell-stat" role="img" title="${downloadTitle}" aria-label="${downloadTitle}">
              ${DOWNLOAD_ICON_SVG}<span>${meta.downloadsCompact}</span>
            </span>
            ${!isInstalled ? `<span class="card-pack-pill" title="Downloadable modular pack">${isDownloading ? 'Installing' : 'Pack'}</span>` : ''}
            <button class="card-info-btn" type="button" aria-label="Shell information" aria-expanded="false">
              ${COLLECTION_INFO_ICON}
            </button>
            <button
              class="card-edit-btn"
              data-edit-shell-id="${shell.id}"
              type="button"
              title="Edit ${shell.shortName} Character Card"
              aria-label="Edit ${shell.shortName} Character Card"
            >
              <svg class="hud-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="pencil">
                <path d="M12.085 6.5l5.415 5.415l-8.793 8.792a1 1 0 0 1 -.707 .293h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 .293 -.707zm5.406 -2.698a3.828 3.828 0 0 1 1.716 6.405l-.292 .293l-5.415 -5.415l.293 -.292a3.83 3.83 0 0 1 3.698 -.991"/>
              </svg>
            </button>`
      });
    };
    const visible = new Map();
    const bindCards = (grid, entries) => {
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

      // Browsing does not change the active companion.
      grid.querySelectorAll('.pastel-shell-card').forEach((card, index) => {
        const info = card.querySelector?.('.card-info-btn');
        const group = entries[index];
        const shell = group.current;
        this._pulseDeployment(card, shell.id);
        const styles = trays.get(group);
        if (styles.members.length > 1) {
          const change = (next, keyboard, direction, outfitChanged = false) => {
            if (group.current === next && !outfitChanged) return;
            this._closeInfo?.();
            group.current = next;
            const template = document.createElement('template');
            template.innerHTML = renderCard(group);
            const fresh = template.content.firstElementChild;
            bindCards(template.content, [group]);
            card.replaceWith(fresh);
            WardrobeVariants.reveal(fresh, keyboard, direction);
          };
          visible.set(WardrobeVariants.key(shell.id), { group, change });
          WardrobeVariants.bind(card, styles, (item, keyboard, direction) => {
            change(item.shell, keyboard, direction, selectCollectionOutfit(this.app, item));
          }, drawCollectionStyle);
        }
        if (info && shell) {
          info.setAttribute('aria-label', 'About ' + shell.name);
          info.addEventListener('pointerenter', e => {
            if (e.pointerType !== 'touch') this._showInfo(info, shell);
          });
          info.addEventListener('focus', () => this._showInfo(info, shell));
          info.addEventListener('click', e => {
            e.stopPropagation();
            this._inspectCard(shell, groups, 1);
          });
          info.addEventListener('dblclick', e => e.stopPropagation());
        }
        if (focusId && card.dataset.shellId === focusId) {
          card.querySelector(focusClass)?.focus({ preventScroll: true });
        }
        card.addEventListener('click', (e) => {
          if (e.target.closest('.growth-badge [data-evolve]')) return globalThis.Growth.request(shell.id);
          if (e.target.closest('.growth-badge')) return this.app.shelldex.openLineage(shell.id);
          if (e.target.closest('.card-deploy-btn') || e.target.closest('.card-edit-btn')) return;
          this._inspectCard(shell, groups);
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
    };
    grid.innerHTML = groups.map(renderCard).join('');
    bindCards(grid, groups);
    this._revealStyle = (id, outfitChanged = false) => {
      const slot = visible.get(WardrobeVariants.key(id));
      const match = slot?.group.members.find(item => item.id === id);
      if (match) slot.change(match, false, 1, outfitChanged);
    };
  }
}

if (typeof module !== 'undefined') {
  module.exports = {
    WardrobeComponent, shellInfoRows, CASING_VARIANTS, SORT_STATES, CATEGORY_FILTERS, DOWNLOAD_ICON_SVG,
    formatCleanShellTitle, resolveShellSignatureAura, collectionStyles, describeCollectionStyle, selectCollectionOutfit
  };
}
window.WardrobeComponent = WardrobeComponent;
