import { icon } from './icons.js';
import { applyLiquidTheme, getStoredLiquidTheme } from './shimeji_catalog.js';

applyLiquidTheme(getStoredLiquidTheme());

const CORE_SHELL_STRIPS = [
  {
    id: 'ghostshell',
    label: 'GhostShell Mech Pilot (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'sit', 'sleep', 'cheer', 'special'],
  },
  {
    id: 'ghostshell_ghost',
    label: 'Ghost Unbound Spirit (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'sit', 'sleep', 'cheer', 'special'],
  },
  {
    id: 'antigravity_ta_24fps',
    label: 'Antigravity TA (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'land', 'sit', 'sleep', 'cheer', 'special'],
  },
  {
    id: 'antigravity_witch_24fps',
    label: 'Antigravity Witch (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'sit', 'sleep', 'cheer', 'special'],
  },
];

const OPTIONAL_BYO_STRIPS = [
  {
    id: 'luffy_24fps',
    label: 'Monkey D. Luffy (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'sit', 'sleep', 'cheer', 'meat_feast', 'gear_5_transform'],
  },
  {
    id: 'luffy_gear5_24fps',
    label: 'Luffy Gear 5 Sun God (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'sit', 'sleep', 'cheer', 'gear_5_transform'],
  },
  {
    id: 'rei_ayanami_24fps',
    label: 'Rei Ayanami (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'fall', 'sit', 'sleep', 'cheer', 'eva_entry_plug_boarding'],
  },
  {
    id: 'draco_24fps',
    label: 'Draco Slytherin Heiress (24fps)',
    actions: ['idle', 'walk', 'run', 'jump', 'sit', 'sleep', 'cheer', 'special'],
  },
];

let SHELL_STRIPS = [...CORE_SHELL_STRIPS];

const state = {
  shellId: 'ghostshell',
  action: 'idle',
  frame: 0,
  fps: 24,
  playing: true,
  onion: true,
  floorLine: true,
  stripUrl: '',
  isAnimatedGif: false,
  timer: null,
};

const shellSel = document.getElementById('fv-shell-select');
const actionSel = document.getElementById('fv-action-select');
const mainLayer = document.getElementById('fv-main-layer');
const onionLayer = document.getElementById('fv-onion-layer');
const gifFallback = document.getElementById('fv-gif-fallback');
const floorLineEl = document.getElementById('fv-floor-line');
const floorTagEl = document.getElementById('fv-floor-tag');
const readoutEl = document.getElementById('fv-frame-readout');
const fpsBadgeEl = document.getElementById('fv-fps-badge');
const scrubberEl = document.getElementById('fv-scrubber');
const contactGrid = document.getElementById('fv-contact-grid');
const urlLabel = document.getElementById('fv-asset-url-label');
const modePill = document.getElementById('fv-mode-pill');
const playBtn = document.getElementById('fv-play-btn');
const prevBtn = document.getElementById('fv-prev-btn');
const nextBtn = document.getElementById('fv-next-btn');

prevBtn.innerHTML = icon('chevronLeft', 15);
nextBtn.innerHTML = icon('chevronRight', 15);

function syncPlayBtn() {
  playBtn.innerHTML = `${icon(state.playing ? 'pause' : 'play', 14)} ${state.playing ? 'Pause' : 'Play'}`;
}

function frameBgPos(frameIdx) {
  const pct = (frameIdx / 23) * 100;
  return `${pct.toFixed(6)}% 0%`;
}

async function resolveStripAsset(shellId, action) {
  if (window.ghostHost && typeof window.ghostHost.resolveShell === 'function') {
    try {
      const bundle = await window.ghostHost.resolveShell(shellId);
      if (bundle) {
        if (bundle.strip_sheets && bundle.strip_sheets[action]) {
          return { url: bundle.strip_sheets[action], isGif: false };
        }
        if (bundle.actions && bundle.actions[action]) {
          const u = bundle.actions[action];
          return { url: u, isGif: /\.gif(?:\?|$)/i.test(u) };
        }
        if (bundle.preview_url) {
          return { url: bundle.preview_url, isGif: /\.gif(?:\?|$)/i.test(bundle.preview_url) };
        }
      }
    } catch (_) {}
  }
  if (shellId === 'draco_24fps') {
    return { url: '../../../../assets/characters/draco/sheets/idle_strip.png', isGif: false };
  }
  return {
    url: `../../../../assets/characters/${shellId}/sheets/${action}_strip.png`,
    isGif: false,
  };
}

function renderContactSheet() {
  const cells = [];
  for (let i = 0; i < 24; i += 1) {
    const bgStyle = state.isAnimatedGif
      ? `background-image:url('${state.stripUrl}');background-size:contain;background-position:center;`
      : `background-image:url('${state.stripUrl}');background-size:2400% 100%;background-position:${frameBgPos(i)};`;
    cells.push(`
      <button class="fv-cell ${i === state.frame ? 'active' : ''}" data-frame="${i}" style="${bgStyle}" title="Jump to Frame ${i + 1}">
        <span class="fv-cell-index">#${String(i + 1).padStart(2, '0')}</span>
      </button>
    `);
  }
  contactGrid.innerHTML = cells.join('');
  contactGrid.querySelectorAll('.fv-cell').forEach((cell) => {
    cell.addEventListener('click', () => {
      state.playing = false;
      state.frame = Number(cell.dataset.frame) || 0;
      syncPlayBtn();
      paintCurrentFrame();
    });
  });
}

function paintCurrentFrame() {
  readoutEl.textContent = `Frame ${String(state.frame + 1).padStart(2, '0')} / 24`;
  scrubberEl.value = String(state.frame);
  fpsBadgeEl.textContent = `${state.fps} FPS`;
  floorLineEl.style.display = state.floorLine ? 'block' : 'none';
  floorTagEl.style.display = state.floorLine ? 'inline-block' : 'none';

  if (state.isAnimatedGif) {
    mainLayer.style.display = 'none';
    onionLayer.style.display = 'none';
    gifFallback.style.display = 'block';
    if (gifFallback.src !== state.stripUrl) gifFallback.src = state.stripUrl;
  } else {
    gifFallback.style.display = 'none';
    mainLayer.style.display = 'block';
    mainLayer.style.backgroundImage = `url('${state.stripUrl}')`;
    mainLayer.style.backgroundPosition = frameBgPos(state.frame);

    if (state.onion) {
      const prevIdx = (state.frame + 23) % 24;
      onionLayer.style.display = 'block';
      onionLayer.style.backgroundImage = `url('${state.stripUrl}')`;
      onionLayer.style.backgroundPosition = frameBgPos(prevIdx);
    } else {
      onionLayer.style.display = 'none';
    }
  }

  contactGrid.querySelectorAll('.fv-cell').forEach((c) => {
    c.classList.toggle('active', Number(c.dataset.frame) === state.frame);
  });
}

function restartLoop() {
  if (state.timer) clearInterval(state.timer);
  state.timer = setInterval(() => {
    if (!state.playing) return;
    state.frame = (state.frame + 1) % 24;
    paintCurrentFrame();
  }, Math.max(16, Math.round(1000 / state.fps)));
}

async function loadSelection() {
  const resolved = await resolveStripAsset(state.shellId, state.action);
  state.stripUrl = resolved.url;
  state.isAnimatedGif = resolved.isGif;
  state.frame = 0;
  modePill.textContent = resolved.isGif ? 'CEL_GIF_24FPS' : 'STRIP_24FPS (6144x256)';
  urlLabel.textContent = `${state.shellId} :: ${state.action} (${resolved.url.split('/').slice(-2).join('/')})`;
  renderContactSheet();
  paintCurrentFrame();
}

function populateActions() {
  const entry = SHELL_STRIPS.find((s) => s.id === state.shellId) || SHELL_STRIPS[0];
  if (!entry.actions.includes(state.action)) {
    state.action = entry.actions[0];
  }
  actionSel.innerHTML = entry.actions
    .map((a) => `<option value="${a}" ${a === state.action ? 'selected' : ''}>${a}_strip.png</option>`)
    .join('');
}

function populateShellSelect() {
  shellSel.innerHTML = SHELL_STRIPS
    .map((s) => `<option value="${s.id}" ${s.id === state.shellId ? 'selected' : ''}>${s.label}</option>`)
    .join('');
}

async function discoverByoStrips() {
  if (!window.ghostHost || typeof window.ghostHost.resolveShell !== 'function') return;
  let added = false;
  for (const opt of OPTIONAL_BYO_STRIPS) {
    try {
      const bundle = await window.ghostHost.resolveShell(opt.id);
      if (bundle && bundle.has_local_assets && !SHELL_STRIPS.some((s) => s.id === opt.id)) {
        SHELL_STRIPS.push(opt);
        added = true;
      }
    } catch (_) {}
  }
  if (added) populateShellSelect();
}

populateShellSelect();
populateActions();
syncPlayBtn();
discoverByoStrips();

shellSel.addEventListener('change', async (e) => {
  state.shellId = e.target.value;
  populateActions();
  await loadSelection();
});

actionSel.addEventListener('change', async (e) => {
  state.action = e.target.value;
  await loadSelection();
});

playBtn.addEventListener('click', () => {
  state.playing = !state.playing;
  syncPlayBtn();
});

prevBtn.addEventListener('click', () => {
  state.playing = false;
  state.frame = (state.frame + 23) % 24;
  syncPlayBtn();
  paintCurrentFrame();
});

nextBtn.addEventListener('click', () => {
  state.playing = false;
  state.frame = (state.frame + 1) % 24;
  syncPlayBtn();
  paintCurrentFrame();
});

scrubberEl.addEventListener('input', (e) => {
  state.playing = false;
  state.frame = Number(e.target.value) || 0;
  syncPlayBtn();
  paintCurrentFrame();
});

document.querySelectorAll('[data-fps]').forEach((chip) => {
  chip.addEventListener('click', () => {
    state.fps = Number(chip.dataset.fps) || 24;
    document.querySelectorAll('[data-fps]').forEach((c) => c.classList.toggle('active', c === chip));
    paintCurrentFrame();
    restartLoop();
  });
});

document.getElementById('fv-onion-chk').addEventListener('change', (e) => {
  state.onion = e.target.checked;
  paintCurrentFrame();
});

document.getElementById('fv-floor-chk').addEventListener('change', (e) => {
  state.floorLine = e.target.checked;
  paintCurrentFrame();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    prevBtn.click();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    nextBtn.click();
  } else if (e.key === ' ') {
    e.preventDefault();
    playBtn.click();
  }
});

loadSelection();
restartLoop();
