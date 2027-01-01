'use strict';

const $ = selector => document.querySelector(selector);
const {send} = window.crewMenu;
const icon = (key, size = 16) => HudIcons.renderHudIcon(key, size);
const search = $('input');
let state;

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function portrait(item) {
  const img = element('img');
  img.alt = '';
  img.draggable = false;
  img.loading = 'lazy';
  img.onerror = () => { img.onerror = null; img.src = '../assets/ghostshell.png'; };
  img.src = item.image || '../assets/ghostshell.png';
  return img;
}

function row(item, deploy = false) {
  const root = element('div', '', 'row');
  const primary = element('button', '', 'primary');
  primary.dataset.id = item.id;
  primary.disabled = !deploy && !item.ready;
  primary.title = primary.ariaLabel = (deploy ? 'Deploy ' : 'Open controls for ') + item.name;
  primary.onclick = () => deploy ? send('deploy', [item.id]) : send('controls', item.id);
  primary.append(portrait(item), element('span', item.name, 'name'));
  if (primary.disabled) primary.append(element('small', 'Arriving…'));
  else primary.insertAdjacentHTML('beforeend', icon(deploy ? 'plus' : 'sliders', 17));
  root.append(primary);
  if (!deploy) {
    const recall = element('button', 'Recall', 'recall');
    recall.dataset.id = item.id;
    recall.insertAdjacentHTML('afterbegin', icon('emptyShell', 17));
    recall.title = recall.ariaLabel = 'Recall ' + item.name;
    recall.onclick = () => send('recall', item.id);
    root.append(recall);
  }
  return root;
}

function listChoices() {
  const query = search.value.trim().toLocaleLowerCase();
  const found = state.available.filter(c => c.name.toLocaleLowerCase().includes(query));
  const choices = $('#choices');
  choices.replaceChildren(...found.map(c => row(c, true)));
  choices.scrollTop = 0;
  if (!found.length) choices.append(element('p', query ? 'No matches. Try another name.' : 'Everyone is deployed.'));
}
search.oninput = listChoices;

function picker(open, query = '') {
  $('#home').hidden = open;
  $('#picker').hidden = !open;
  if (open) {
    search.value = query;
    listChoices();
    search.focus();
  } else {
    $('[data-action=picker]').focus();
  }
}

for (const node of document.querySelectorAll('[data-icon]')) {
  node.insertAdjacentHTML('afterbegin', icon(node.dataset.icon, node.dataset.action === 'settings' ? 18 : 16));
}
for (const node of document.querySelectorAll('[data-action]')) {
  node.onclick = () => {
    const action = node.dataset.action;
    if (action === 'picker' || action === 'back') picker(action === 'picker');
    else send(action);
  };
}

window.crewMenu.subscribe((next, reset) => {
  const focus = document.activeElement;
  const {crew, available, starters, hidden} = state = next;
  const status = $('#status');
  status.textContent = crew.length ? crew.length + (hidden ? ' hidden' : ' on desktop') : 'Ready to deploy';
  status.classList.toggle('active', !!crew.length && !hidden);
  $('[data-action=picker]').hidden = !available.length;
  $('#notice').textContent = state.notice || '';
  const list = $('#crew');
  const offset = reset ? 0 : list.scrollTop;
  list.replaceChildren(...(crew.length ? crew : available.slice(0, 3)).map(c => row(c, !crew.length)));
  list.scrollTop = offset;
  $('#bulk').hidden = !crew.length;
  const visibility = $('#visibility');
  visibility.classList.toggle('restore', hidden);
  visibility.innerHTML = icon(hidden ? 'eye' : 'moon') + (hidden ? 'Show crew' : 'Hide crew');
  visibility.title = hidden ? 'Bring everyone back' : 'Temporarily hide companions without recalling them';
  visibility.onclick = () => send('visibility', !hidden);
  $('#recallAll').hidden = crew.length < 2;
  $('#recallAll').onclick = () => send('recall-all', crew.map(c => c.id));
  const group = $('#starters');
  group.hidden = !!crew.length || starters.length < 2;
  group.textContent = 'Deploy starter crew · ' + starters.length;
  group.title = available.filter(c => starters.includes(c.id)).map(c => c.name).join(', ');
  group.onclick = () => send('deploy', starters);
  if (reset) {
    focus.blur();
    $('#picker').hidden = true;
    $('#home').hidden = false;
    $('#choices').replaceChildren();
    search.value = '';
    window.scrollTo(0, 0);
    send('size', $('main').offsetHeight);
  } else {
    if (!$('#picker').hidden) listChoices();
    if (focus.dataset.id) {
      const same = [...document.querySelectorAll('button[data-id]')].find(b =>
        b.dataset.id === focus.dataset.id && b.className === focus.className && b.offsetHeight);
      (same || (crew.length ? $('#visibility') : $('[data-action=picker]'))).focus({preventScroll:true});
    }
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    if ($('#picker').hidden) send('close');
    else picker(false);
  } else if (event.target === search && event.key === 'Enter') {
    $('#choices .primary')?.click();
  } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const nodes = [...document.querySelectorAll('button:enabled, input')].filter(n => n.offsetHeight);
    const index = Math.max(event.key === 'ArrowDown' ? -1 : 0, nodes.indexOf(document.activeElement));
    nodes[(index + (event.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length].focus();
  } else if ($('#picker').hidden && state?.available.length && !event.isComposing &&
      !event.metaKey && !event.altKey && !event.ctrlKey && event.key.length === 1 && event.key.trim()) {
    event.preventDefault();
    picker(true, event.key);
  }
});
new ResizeObserver(() => { if (state) send('size', $('main').offsetHeight); }).observe($('main'));
