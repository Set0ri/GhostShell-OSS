// The order here is also the order of the quick-cycle button.
const ThemePicker = (() => {
  const icons = typeof HudIcons !== 'undefined' ? HudIcons : require('./hud_icons.js');
  const icon = (name, size) => icons.renderHudIcon(name, size);
  const themes = [
    {
      id: 'GOOGLE_LIGHT', label: 'Frost Light', sky: '#a6ceff', horizon: '#fcfcff',
      scene: `<circle class="theme-sun" cx="42" cy="13" r="7" fill="#fff"/>
        <path fill="#b0baf6" d="M0 24 14 12 22 18 29 10 45 24 57 15 64 20V36H0Z"/>
        <path fill="white" d="m21 19 8-9 9 8-8-3-1 2-2-1Z"/>
        <path fill="#7886ef" d="M0 27 14 20 27 26 43 19 64 27V36H0Z"/>
        <path fill="#e1edff" d="M0 25Q14 23 32 28T64 24V36H0Z"/>
        <path fill="#5260cb" d="M0 28Q17 37 42 29T64 28V36H0Z"/>`
    },
    {
      id: 'GOOGLE_DARK', label: 'Midnight Dark', sky: '#191e53', horizon: '#7889eb',
      scene: `<path class="theme-moon" fill="#fff9da" d="M42 5a7 7 0 1 0 9 9 8 8 0 0 1-9-9Z"/>
        <path stroke="#fff" stroke-linecap="round" d="M9 7h.5M25 11h.5M55 8h.5M31 5h.5M19 16h.5"/>
        <path fill="#424799" d="M0 23 14 16 26 24 36 19 46 23 54 16 64 20V36H0Z"/>
        <path fill="#202656" d="M0 19Q19 29 32 26T64 22V36H0Z"/>
        <path fill="#101831" d="M0 28 7 27 5 27 9 17 13 27 11 27 14 31 20 31 23 24 26 32 45 32 49 25 52 28 58 15 62 24 60 24 64 30V36H0Z"/>`
    },
    {
      id: 'NEON', label: 'Cyber Neon', sky: '#19164b', horizon: '#a839d0',
      scene: `<circle cx="32" cy="16" r="10" fill="#ff77ac"/>
        <path stroke="#9b3aa7" d="M21 14H43M21 17H43M21 20H43"/>
        <path fill="#13182d" d="M0 13H7V8h5v11h6v-3h4v6h22V12h4v5h5V7h6v11h5v18H0Z"/>
        <path fill="#06ecff" d="M0 21.5H64v1H0ZM6 22V14H2v-1h5v9ZM53 18V7h6v1h-5v10Z"/>
        <path class="theme-grid" stroke="#01d6ff" stroke-width=".75" d="M0 26H64M0 32H64M28 22 9 36M36 22 55 36M32 22V36"/>`
    },
    {
      id: 'CATPPUCCIN', label: 'Catppuccin', sky: '#56497a', horizon: '#f5c2e7',
      scene: `<circle cx="27" cy="16" r="8" fill="#fbd6dd"/>
        <path class="theme-cloud" fill="#d6b8fc" d="M-8 19Q2 11 8 19a9 9 0 0 1 17 2q10-4 15 3a9 9 0 0 1 17-5q7-6 15 1V36H-8Z"/>
        <path fill="#8370ae" d="M0 25Q15 30 31 24T64 25V36H0Z"/>
        <path fill="#322c50" d="M0 26Q14 23 29 30T64 26V36H0Z"/>
        <path fill="#fff8dd" d="m44 4 1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM10 6l.8 2.2L13 9l-2.2.8L10 12l-.8-2.2L7 9l2.2-.8Z"/>`
    },
    {
      id: 'DARK_GLASS', label: 'Dark Glass', sky: '#0b192f', horizon: '#156595',
      scene: `<path fill="#2679ab" d="M-4 36 17 8 43 36Z"/>
        <path fill="#0b2448" d="M0 14 27 36H0ZM21 36 45 2 64 29V36Z"/>
        <path fill="#38bdf8" opacity=".65" d="M6 36 45 2 30 36Z"/>
        <path class="theme-facet" fill="#9eeeff" opacity=".52" d="M19 36 45 2 38 31 63 12 53 36Z"/>
        <path fill="#102c50" d="M28 36 64 17V36Z"/>
        <path fill="#84dfff" d="M13 30 45 2 38 31 43 5ZM41 29 64 16v2Z"/>`
    },
    {
      id: 'PORCELAIN', label: 'Porcelain', sky: '#e3efff', horizon: '#ffffff',
      scene: `<circle class="theme-sun" cx="44" cy="12" r="7" fill="#ffce65"/>
        <path fill="#fff" d="M4 12q1-4 6-3 5-8 11 0 5-1 6 3Z"/>
        <path fill="#afcefa" d="M0 22Q11 12 26 20T64 14V36H0Z"/>
        <path fill="#6597dc" d="M0 17Q18 19 38 31L64 36H0Z"/>
        <path fill="#8dc9ae" d="M0 36Q36 18 64 22V36Z"/>
        <path fill="#fff" d="M14 36Q29 26 50 23 31 28 27 36Z"/>
        <path stroke="#62555a" stroke-width="1.5" d="M54 27V16"/>
        <ellipse cx="54" cy="17" rx="4" ry="6" fill="#ec8273"/>`
    },
    {
      id: 'CATPPUCCIN_DUSK', label: 'Catppuccin Dusk', sky: '#1b1a2d', horizon: '#9984ca',
      scene: `<circle class="theme-moon" cx="21" cy="15" r="8" fill="#ffc0cb"/>
        <path stroke="#fff3dc" stroke-linecap="round" d="M7 11h.5M14 4h.5M33 8h.5M52 4h.5M57 13h.5"/>
        <path fill="#bca7eb" d="M0 23 17 16 28 22 43 11 64 23V36H0Z"/>
        <path fill="#544775" d="M0 16 22 24 34 19 40 20 55 14 64 20V36H0Z"/>
        <path fill="#24243b" d="M0 20 16 25H42L64 17V36H0Z"/>
        <path stroke="#dab5ed" stroke-linecap="round" d="M14 26h15m-11 3h7m-11 3h5"/>
        <path stroke="#94e2d5" stroke-linecap="round" d="M36 27h6m-14 4h9"/>`
    }
  ];

  function nextTheme(id) {
    return themes[(themes.findIndex(theme => theme.id === id) + 1) % themes.length];
  }

  function preview(theme) {
    const gradient = 'themeSky-' + theme.id;
    return `<svg class="theme-preview" viewBox="0 0 64 36" aria-hidden="true">
      <defs><linearGradient id="${gradient}" x2="0" y2="1">
        <stop stop-color="${theme.sky}"/><stop offset="1" stop-color="${theme.horizon}"/>
      </linearGradient></defs>
      <path fill="url(#${gradient})" d="M0 0H64V36H0Z"/>
      ${theme.scene}
    </svg>`;
  }

  function markup() {
    return `<div class="theme-dropdown-anchor" id="themePicker">
      <button id="btnTrayAppearance" type="button" aria-haspopup="dialog"
        aria-controls="themePopover" aria-expanded="false" aria-keyshortcuts="ArrowDown"
        aria-description="Click to cycle themes. Hover, right-click or press Down Arrow to choose one.">${icon('theme', 19)}</button>
      <button id="btnThemeMenu" type="button" aria-label="Choose theme" aria-haspopup="dialog"
        aria-expanded="false" aria-controls="themePopover">${icon('chevronDown', 13)}</button>
      <div class="theme-popover hidden" id="themePopover" role="dialog" aria-label="Appearance">
        <div class="theme-heading">
          <h2 id="themeHeading">Themes</h2>
          <button id="btnCycleTheme" type="button" aria-label="Cycle themes">Click ${icon('theme', 15)} to cycle</button>
        </div>
        <div class="appearance-theme-list" role="group" aria-labelledby="themeHeading">
          ${themes.map(t => `<button class="theme-popover-item" data-theme-option="${t.id}" type="button">
            ${preview(t)}<span>${t.label}</span>
            <span class="theme-popover-check">${icon('check', 15)}</span>
          </button>`).join('')}
        </div>
        <label class="appearance-row" for="lightingToggleBtn">
          ${icon('sun', 17)} Ambient Light
          <input type="checkbox" class="styled-checkbox" role="switch" id="lightingToggleBtn"
            aria-description="Default glow and shadow for companions without a custom light setting."/>
        </label>
        <button class="appearance-row" id="btnIntroDemoTop" type="button">
          ${icon('play', 15)} Quick tour ${icon('chevronRight', 14)}
        </button>
      </div>
    </div>`;
  }

  function bind(app, anchor) {
    const cycle = anchor.querySelector('#btnTrayAppearance');
    const toggle = anchor.querySelector('#btnThemeMenu');
    const menu = anchor.querySelector('#themePopover');
    const lighting = anchor.querySelector('#lightingToggleBtn');
    const options = [...menu.querySelectorAll('[data-theme-option]')];
    const listeners = new AbortController();
    const { signal } = listeners;
    let timer;
    let pinned = false;

    function update() {
      const theme = themes.find(t => t.id === app.currentTheme) || themes.find(t => t.id === 'CATPPUCCIN_DUSK');
      cycle.setAttribute('aria-label', theme.label + ' theme. Switch to ' + nextTheme(theme.id).label);
      lighting.checked = app.lightingEnabled !== false;
      for (const option of options) {
        const active = option.dataset.themeOption === theme.id;
        option.setAttribute('aria-pressed', String(active));
        option.tabIndex = active ? 0 : -1;
      }
    }

    function setOpen(open, explicit = false) {
      clearTimeout(timer);
      pinned = open && explicit;
      if (menu.classList.contains('hidden') === !open) return;
      menu.classList.toggle('hidden', !open);
      toggle.setAttribute('aria-expanded', String(open));
      cycle.setAttribute('aria-expanded', String(open));
    }
    function openFromKeyboard() {
      setOpen(true, true);
      menu.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    }
    function close() {
      setOpen(false);
    }

    // Returning directly from a dismissed option can enter the button again
    // without ever leaving its parent. Track the buttons themselves as well.
    const hover = e => {
      if (e.pointerType === 'touch') return;
      clearTimeout(timer);
      if (menu.classList.contains('hidden')) timer = setTimeout(() => setOpen(true), 180);
    };
    cycle.addEventListener('pointerenter', hover);
    toggle.addEventListener('pointerenter', hover);
    anchor.addEventListener('pointerenter', () => clearTimeout(timer));
    anchor.addEventListener('pointerleave', () => {
      clearTimeout(timer);
      if (!pinned && !menu.querySelector(':focus-visible')) timer = setTimeout(close, 240);
    });
    cycle.addEventListener('click', () => app.cycleTheme());
    cycle.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(true, true);
    });
    menu.querySelector('#btnCycleTheme').addEventListener('click', () => app.cycleTheme());
    toggle.addEventListener('click', e => {
      if (pinned) close();
      else if (e.detail === 0) openFromKeyboard();
      else setOpen(true, true);
    });
    anchor.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const i = options.indexOf(e.target);
      if (i >= 0) {
        const index = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: options.length - 1 }[e.key];
        if (index === undefined) return;
        e.preventDefault();
        options[(index + options.length) % options.length].focus();
      } else if ((e.target === cycle || e.target === toggle) && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        openFromKeyboard();
      }
    });
    for (const option of options) {
      option.addEventListener('click', () => {
        if (option.dataset.themeOption !== app.currentTheme) app.setTheme(option.dataset.themeOption);
        close();
        cycle.focus({ preventScroll: true });
      });
    }
    lighting.addEventListener('change', () => app.setLightingEnabled(lighting.checked, { resetOverrides: false }));
    menu.querySelector('#btnIntroDemoTop').addEventListener('click', () => {
      close();
      cycle.focus({ preventScroll: true });
      app.tutorialModal.show();
    });

    const dismissOutside = e => {
      if (!anchor.contains(e.target)) close();
    };
    document.addEventListener('pointerdown', dismissOutside, { capture: true, signal });
    document.addEventListener('focusin', dismissOutside, { signal });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      clearTimeout(timer);
      if (menu.classList.contains('hidden')) return;
      e.preventDefault();
      e.stopPropagation();
      close();
      if (anchor.contains(e.target)) cycle.focus({ preventScroll: true });
    }, { capture: true, signal });
    window.addEventListener('blur', close, { signal });
    update();
    return {
      update,
      destroy() {
        clearTimeout(timer);
        listeners.abort();
      }
    };
  }
  return { markup, bind, nextTheme, themes };
})();

if (typeof module !== 'undefined') module.exports = ThemePicker;
