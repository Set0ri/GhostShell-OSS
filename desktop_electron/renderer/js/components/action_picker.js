'use strict';

// The hero and card supply their own actions. Build the list on demand so a
// shell change never leaves old choices behind or loads a preview on hover.
let actionListSerial = 0;
function bindActionPicker(trigger, getItems, currentKey, select) {
  const icon = globalThis.HudIcons.renderHudIcon;
  const root = trigger.parentElement;
  const panel = root.querySelector('.pack-action-menu');
  const id = 'action-options-' + ++actionListSerial;
  panel.innerHTML = `
    <div class="pack-action-filter">
      ${icon('search', 15)}
      <input type="text" role="combobox" aria-label="Find an action" aria-controls="${id}"
             aria-expanded="true" aria-autocomplete="list" autocomplete="off" placeholder="Search actions">
      <button type="button" data-collapse-action tabindex="-1" aria-label="Close actions">${icon('chevronDown', 13)}</button>
    </div>
    <div role="listbox" aria-label="Actions" id="${id}"></div>
    <div role="status" hidden>No matching actions</div>`;
  const filter = panel.querySelector('input');
  const list = panel.querySelector('[role="listbox"]');
  const empty = panel.querySelector('[role="status"]');
  const check = document.createElement('span');
  check.innerHTML = icon('check', 15);
  trigger.setAttribute('aria-controls', id);
  let options, matches, cursor;

  function option(item, i) {
    const {key, label, detail, film} = item;
    const row = document.createElement('div');
    row.setAttribute('role', 'option');
    row.id = id + '-' + i;
    row.dataset.action = key;
    row.textContent = label;
    if (detail) {
      const note = document.createElement('small');
      note.textContent = detail;
      row.append(note);
    }
    if (item.current) {
      row.setAttribute('aria-current', 'true');
      row.insertAdjacentHTML('beforeend', icon('check', 15));
    }
    if (film) {
      row.setAttribute('aria-haspopup', 'dialog');
      row.setAttribute('aria-label', label + ', film');
      row.insertAdjacentHTML('beforeend', icon('play', 13));
    }
    row.onpointermove = event => {
      if (event.pointerType === 'mouse' && matches[cursor] !== row) point(matches.indexOf(row), false);
    };
    row.onclick = () => {
      close(true);
      if (film) openPackFilm(film);
      else select(item);
    };
    return row;
  }
  function point(at, scroll = true) {
    cursor = Math.min(matches.length - 1, Math.max(0, at));
    const row = matches[cursor];
    list.querySelector('.active')?.classList.remove('active');
    if (!row) return filter.removeAttribute('aria-activedescendant');
    filter.setAttribute('aria-activedescendant', row.id);
    row.classList.add('active');
    if (scroll) row.scrollIntoView({block:'nearest'});
  }
  function search(start = 0) {
    const query = filter.value.toLowerCase().trim();
    matches = options.filter(row => {
      row.hidden = !row.textContent.toLowerCase().includes(query) && !row.dataset.action.toLowerCase().includes(query);
      return !row.hidden;
    });
    empty.hidden = matches.length > 0;
    point(start);
  }
  // A timed hero action can finish while the user is searching. Only move
  // the check, keeping their query, highlight and scroll position intact.
  function sync() {
    if (panel.hidden) return;
    const key = currentKey();
    const selected = options.findIndex(row => row.dataset.action === key);
    options.forEach((row, i) => row.setAttribute('aria-selected', String(i === selected)));
    if (selected < 0) check.remove();
    else options[selected].append(check);
    return selected;
  }
  function outside(event) {
    if (root.contains(event.target)) return;
    // Dismissing over the illustration shouldn't also flip the card.
    if (event.target.closest('.pack-meta') && !event.target.closest('.pack-info,button')) {
      if (event.type === 'focusin') return;
      event.stopPropagation();
    }
    close(false);
  }
  function close(restore = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', outside, true);
    document.removeEventListener('focusin', outside);
    if (restore) trigger.focus({preventScroll:true});
  }
  function open() {
    options = getItems().map(option);
    list.replaceChildren(...options);
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    filter.value = '';
    filter.focus({preventScroll:true});
    search(sync());
    document.addEventListener('click', outside, true);
    document.addEventListener('focusin', outside);
  }
  trigger.onclick = () => panel.hidden ? open() : close(true);
  trigger.onkeydown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      open();
    }
  };
  filter.oninput = () => search();
  panel.querySelector('[data-collapse-action]').onclick = () => close(true);
  panel.onwheel = event => event.stopPropagation();
  panel.onmousedown = event => { if (event.target !== filter) event.preventDefault(); };
  panel.onkeydown = event => {
    event.stopPropagation();
    if (event.isComposing) return;
    switch (event.key) {
      case 'ArrowDown': point(cursor + 1); break;
      case 'ArrowUp': point(cursor - 1); break;
      case 'Home': point(0); break;
      case 'End': point(matches.length - 1); break;
      case 'Enter': matches[cursor]?.click(); break;
      case 'Escape': close(true); break;
      case 'Tab': close(true); return;
      default: return;
    }
    event.preventDefault();
  };
  return {open, close, sync};
}
