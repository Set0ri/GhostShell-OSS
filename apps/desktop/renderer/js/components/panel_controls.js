// Shared by the Settings, Labs and Swarm panes. Bind to fresh controls after each render.
const PreviewScenes = {
  choices: [['coast', 'Seaside promenade'], ['roofs', 'Moonlit rooftop'], ['grid', 'Studio grid']],
  resolve(value, theme) {
    if (this.choices.some(([id]) => id === value)) return value;
    return theme === 'GOOGLE_LIGHT' || theme === 'PORCELAIN' ? 'coast' : 'roofs';
  }
};
if (typeof module !== 'undefined') module.exports = { PreviewScenes };

function paintPanelRange(input) {
  const min = Number(input.min || 0);
  const span = Number(input.max || 100) - min;
  const percent = span > 0 ? 100 * (input.valueAsNumber - min) / span : 0;
  input.style.setProperty('--range-fill', percent + '%');
  const group = input.closest('.slider-group');
  if (!group) return;
  const presets = { pacePreset: 100, tempPreset: 100, intervalPreset: 1, partnerScalePreset: 1 };
  group.querySelectorAll('.settings-preset-pills-row button').forEach(button => {
    const key = Object.keys(presets).find(attr => attr in button.dataset);
    if (!key) return;
    const active = Math.round(Number(button.dataset[key]) * presets[key]) === input.valueAsNumber;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

// Only keep choices, never old DOM nodes, when a pane is rebuilt.
const panelStrips = new WeakMap();

function revealStripItem(item) {
  const list = item?.closest?.('.panel-strip-list');
  if (!list || !list.clientWidth) return;
  const { left, right } = item.getBoundingClientRect();
  const bounds = list.getBoundingClientRect();
  if (left < bounds.left) list.scrollLeft += left - bounds.left - 3;
  else if (right > bounds.right) list.scrollLeft += right - bounds.right + 3;
}

function bindPanelStrips(panel) {
  const previous = panelStrips.get(panel);
  previous?.observer.disconnect();
  const choices = previous?.choices || new Map();
  const observer = new ResizeObserver(entries => {
    for (const { target } of entries) target.closest('[data-strip]')?.updateEdges();
  });
  panelStrips.set(panel, { choices, observer });

  panel.querySelectorAll('[data-strip]').forEach(group => {
    const key = group.dataset.strip;
    const list = group.querySelector('.panel-strip-list');
    const toggle = group.querySelector('.panel-strip-toggle');
    const count = group.querySelector('.panel-strip-count');
    const search = group.querySelector('input[type=search]');
    const choice = choices.get(key) || { open: !group.hasAttribute('data-closed'), query: '', left: null };
    choices.set(key, choice);
    const viewport = document.createElement('div');
    viewport.className = 'panel-strip-viewport';
    list.before(viewport);
    viewport.append(list);
    if (!list.id) list.id = 'strip-' + key;
    toggle?.setAttribute('aria-controls', list.id);

    const scrollButton = (direction, name, icon) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'strip-step';
      button.title = name + ' in ' + group.dataset.label;
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-controls', list.id);
      button.innerHTML = window.HudIcons.renderHudIcon(icon, 15);
      button.addEventListener('click', () => {
        list.scrollBy({
          left: direction * list.clientWidth * .8,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
        });
      });
      return button;
    };
    const prev = scrollButton(-1, 'Scroll left', 'chevronLeft');
    const next = scrollButton(1, 'Scroll right', 'chevronRight');
    viewport.prepend(prev);
    viewport.append(next);
    prev.hidden = next.hidden = true;

    // Test overflow against the full row, before reserving space for arrows.
    let lastWidth = 0;
    group.updateEdges = () => {
      if (!list.clientWidth) return;
      const width = viewport.clientWidth;
      const fits = list.scrollWidth <= viewport.clientWidth + 1;
      prev.hidden = next.hidden = fits;
      if (list.dataset.restore) {
        delete list.dataset.restore;
        if (choice.left !== null) list.scrollLeft = choice.left;
        else revealStripItem(list.querySelector('.active:not([hidden])'));
      } else if (lastWidth && width !== lastWidth) {
        // Sidebar transitions and window resizes can clip the current choice.
        revealStripItem(list.querySelector(':focus, .active:not([hidden])'));
      }
      lastWidth = width;
      prev.disabled = list.scrollLeft <= 1;
      next.disabled = list.scrollLeft + list.clientWidth >= list.scrollWidth - 1;
    };
    // Showing the arrows resizes the list itself. Observe the fixed outer
    // width so that a breakpoint change cannot trigger a resize loop.
    observer.observe(viewport);
    list.addEventListener('scroll', () => {
      if (!group.dataset.filter && list.clientWidth) choice.left = list.scrollLeft;
      group.updateEdges();
    });
    list.addEventListener('focusin', event => revealStripItem(event.target));
    list.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const buttons = [...list.querySelectorAll('button:enabled')].filter(b => b.offsetWidth);
      const i = buttons.indexOf(event.target);
      if (i < 0) return;
      const target = { Home: 0, End: buttons.length - 1, ArrowLeft: i - 1, ArrowRight: i + 1 }[event.key];
      if (!buttons[target]) return;
      event.preventDefault();
      buttons[target].focus({ preventScroll: true });
      revealStripItem(buttons[target]);
    });
    list.addEventListener('wheel', event => {
      if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
      if (next.hidden || (event.deltaY > 0 ? next.disabled : prev.disabled)) return;
      event.preventDefault();
      list.scrollLeft += event.deltaY * (event.deltaMode ? 24 : 1);
    }, { passive: false });

    // Always-visible lineups only need scrolling and keyboard navigation.
    if (!toggle) return;
    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      viewport.hidden = !open;
      if (open) group.updateEdges();
    }
    toggle.addEventListener('click', () => {
      if (!group.dataset.filter) choice.open = viewport.hidden;
      setOpen(viewport.hidden);
    });
    group.filterStrip = (query, matches) => {
      const changed = group.dataset.filter !== query;
      group.dataset.filter = query;
      count.textContent = matches;
      if (changed) {
        if (query) delete list.dataset.restore;
        else list.dataset.restore = 'true';
        list.scrollLeft = 0;
        setOpen(!!query || choice.open);
      }
      group.updateEdges();
    };
    if (search) {
      const empty = group.querySelector('.strip-empty');
      const filter = () => {
        choice.query = search.value;
        const query = search.value.trim().toLowerCase();
        const words = query.split(/\s+/);
        let matches = 0;
        for (const item of list.children) {
          const text = (item.dataset.keywords || item.textContent).toLowerCase();
          item.hidden = !words.every(word => text.includes(word));
          if (!item.hidden) matches++;
        }
        group.filterStrip(query, matches);
        empty.hidden = !!matches;
      };
      search.value = choice.query;
      search.addEventListener('input', filter);
      search.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !search.value) return;
        event.preventDefault();
        search.value = '';
        filter();
      });
      filter();
    } else group.filterStrip('', list.childElementCount);
  });
}

function bindPanelControls(panel) {
  bindPanelStrips(panel);
  panel.querySelectorAll('input.styled-range').forEach(input => {
    paintPanelRange(input);
    input.addEventListener('input', () => paintPanelRange(input));
  });

  panel.querySelectorAll('.settings-category-pills-row, .labs-category-filter-bar, .labs-qa-group-tabs').forEach(row => {
    const buttons = Array.from(row.querySelectorAll('button'));
    row.addEventListener('keydown', event => {
      const index = buttons.indexOf(event.target);
      if (index < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
      const last = buttons.length - 1;
      const target = {
        ArrowLeft: index === 0 ? last : index - 1,
        ArrowRight: index === last ? 0 : index + 1,
        Home: 0, End: last
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      buttons[target].focus({ preventScroll: true });
      buttons[target].click();
      const bounds = row.getBoundingClientRect();
      const button = buttons[target].getBoundingClientRect();
      if (button.left < bounds.left) row.scrollLeft += button.left - bounds.left;
      if (button.right > bounds.right) row.scrollLeft += button.right - bounds.right;
    });
  });
}
