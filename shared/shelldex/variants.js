// Display groups only. A member always retains its own save ID, pack and actions.
// Run node scripts/sync-shell-variants.cjs after changing the catalog.
(function (root) {
  'use strict';
  const families = {
    'Boa Hancock': { boa_hancock_ink_pond: ['Ink Pond', 'pen'], boa_hancock_amber_dream: ['Amber Dream', 'sun'] },
    Nami: {
      nami_east_blue_3x: ['East Blue', 'wave'], nami_scarlet_3x: ['Scarlet', 'flower'],
      nami_sunwash_3x: ['Sunwash', 'sun'], weather_navigator: ['Weather Navigator', 'star'], nami: ['Classic', 'pixel']
    },
    Luffy: {
      luffy_reed_hd_v2: ['Reed Pen', 'pen'], luffy_gear5_toon_6x: ['Gear 5 Toon', 'star'],
      luffy_gear5_reed_6x: ['Gear 5 Reed Pen', 'pen'], black_nika_4x: ['Black Nika', 'moon'],
      rubber_pirate: ['Classic', 'pixel'], elastic_captain: ['Elastic Captain', 'wave'],
      steam_brawler: ['Steam Brawler', 'flame'], steam_bruiser: ['Steam Bruiser', 'bolt'],
      sun_liberator: ['Sun Liberator', 'sun'], luffy: ['Straw Hat', 'pixel'],
      luffy_24fps: ['Straw Hat · 24 fps', 'bolt'], luffy_gear5_24fps: ['Gear 5', 'sun']
    },
    'Orbi Navy': { orbi_navy_3x: ['Blue Hour', 'moon'], orbi_navy: ['Classic', 'moon'] },
    'Orbi Pink': { orbi_pink_3x: ['Sugar Orbit', 'flower'], orbi_pink: ['Classic', 'flower'] },
    Raven: {
      raven_etching_4x: ['Raven', 'moon'], raven_paper_4x: ['Paper Craft', 'paper'],
      shadow_mystic: ['Shadow Mystic', 'star'], raven_24fps: ['Classic', 'pixel']
    },
    Yor: {
      yor_thorn_dress_hd: ['Thorn Princess', 'flower'], yor_plugsuit_hd: ['Plugsuit', 'bolt'],
      thorn_assassin: ['Thorn Assassin', 'pen'], yor_forger_24fps: ['Classic', 'pixel']
    },
    'Zero Two': {
      zero_two_mesh_hd_v2: ['Mesh', 'star'], horned_darling: ['Horned Darling', 'flower'],
      carmine_pilot: ['Carmine Pilot', 'bolt'], zero_two: ['Classic', 'pixel'], zero_two_plugsuit_12fps: ['Plugsuit', 'pen']
    },
    Lucy: {
      lucy_netrunner_hd: ['Netrunner', 'bolt'], prism_netrunner: ['Prism', 'star'],
      lunar_lounger: ['Lunar Lounger', 'moon'], lucy_24fps: ['Classic', 'pixel'], lucy_lounge_12fps: ['Lounge', 'wave']
    },
    Chopper: { chopper_lit_hd_v2: ['Lit', 'sun'], candy_reindeer: ['Candy Reindeer', 'flower'], chopper: ['Classic', 'pixel'] },
    'C.C.': { cc_paper_lily_3x: ['Lily & Pilot', 'paper'], emerald_empress: ['Emerald Empress', 'flower'], cc_24fps: ['Classic', 'pixel'] },
    Gojo: { gojo_infinity_3x: ['Infinity', 'star'], limitless_sorcerer: ['Limitless', 'sun'], gojo: ['Classic', 'pixel'] },
    Korra: { korra_stormglass_4x: ['Stormglass', 'wave'], elemental_champion: ['Elemental Champion', 'flame'], korra: ['Classic', 'pixel'] },
    Yoruichi: { yoruichi_sunset_arc_3x: ['Sunset Arc', 'sun'], flash_goddess: ['Flash Goddess', 'bolt'], yoruichi_24fps: ['Classic', 'pixel'] },
    Ekko: { ekko_firelight_3x: ['Firelight', 'flame'], chronobreak_scout: ['Chronobreak Scout', 'bolt'], ekko: ['Classic', 'pixel'] },
    Nezuko: { nezuko_snow_blossom_3x: ['Snow Blossom', 'flower'], bamboo_guardian: ['Bamboo Guardian', 'pen'], nezuko: ['Classic', 'pixel'] },
    Draco: { serpent_duelist: ['Serpent Duelist', 'bolt'], serpent_heiress: ['Serpent Heiress', 'star'], draco: ['Classic', 'pixel'], draco_24fps: ['24 fps', 'pen'] },
    'Shadow Wolf': { shadow_wolf_3x: ['Kuro Okami', 'moon'], shadow_wolf: ['Classic', 'pixel'] },
    'Starlight Witch': { starlight_witch_paper_3x: ['Paper Astrolabe', 'paper'], starlight_witch: ['Starlight', 'star'], antigravity_witch_24fps: ['Classic', 'pixel'] },
    'Cyber TA': { cyber_ta_v12b_3x: ['Clover', 'flower'], cyber_ta: ['Cyber', 'bolt'], antigravity_ta_24fps: ['Classic', 'pixel'] },
    Hina: { viper_lantern_3x: ['Lantern Wings', 'flame'], viper: ['Classic', 'pixel'] },
    Toko: { aria_reef_3x: ['Reef', 'wave'], toko: ['Classic', 'pixel'], aria: ['Classic Pixel', 'pixel'] },
    Antigravity: { antigravity_3x: ['Starfall', 'star'], antigravity: ['Classic', 'pixel'] },
    Ignis: { ignis_papercraft_3x: ['Papercraft', 'paper'], ignis: ['Solar Ember', 'flame'] },
    Kaori: { kaori_pastoral_3x: ['Ember Koi', 'flower'], kaori: ['Classic', 'pixel'] },
    Zoro: { triple_blade_wanderer: ['Triple Blade', 'pen'], zoro: ['Classic', 'pixel'] },
    Usopp: { slingshot_inventor: ['Slingshot Inventor', 'star'], usopp: ['Classic', 'pixel'] },
    Sanji: { flame_chef: ['Flame Chef', 'flame'], sanji: ['Classic', 'pixel'] },
    Robin: { flora_archaeologist: ['Flora Archaeologist', 'flower'], robin: ['Classic', 'pixel'] },
    Franky: { cola_cyborg: ['Cola Cyborg', 'bolt'], franky: ['Classic', 'pixel'] },
    Brook: { soul_bard: ['Soul Bard', 'moon'], brook: ['Classic', 'pixel'] },
    Jinbe: { ocean_paladin: ['Ocean Paladin', 'wave'], jinbe: ['Classic', 'pixel'] },
    Hinata: { lavender_fist: ['Lavender Fist', 'flower'], hinata: ['Classic', 'pixel'] },
    Roz: { forest_automaton: ['Forest Automaton', 'flower'], roz: ['Classic', 'pixel'] },
    Law: { spatial_surgeon: ['Spatial Surgeon', 'star'], law: ['Classic', 'pixel'] },
    Menhera: { cozy_hoodie_chibi: ['Cozy Hoodie', 'flower'], menhera_chan: ['Classic', 'pixel'] },
    Mel: { gilded_stateswoman: ['Gilded', 'sun'], mel: ['Classic', 'pixel'] },
    Caitlyn: { hex_sheriff: ['Hex Sheriff', 'star'], caitlyn: ['Classic', 'pixel'] },
    Jinx: { loose_cannon: ['Loose Cannon', 'bolt'], jinx: ['Classic', 'pixel'] },
    Vi: { impact_brawler: ['Impact Brawler', 'bolt'], vi: ['Classic', 'pixel'] },
    Harry: { scarlet_duelist: ['Scarlet Duelist', 'bolt'], harry: ['Classic', 'pixel'] },
    Rei: { plugsuit_pilot_zero: ['Plugsuit', 'bolt'], rei_ayanami_24fps: ['Classic', 'pixel'] },
    Kallen: { crimson_ace: ['Crimson Ace', 'flame'], kallen_24fps: ['Classic', 'pixel'] },
    Lelouch: { masked_tactician: ['Masked Tactician', 'moon'], zero_lelouch_24fps: ['Classic', 'pixel'] },
    Jennie: { ruby_idol: ['Ruby Idol', 'star'], jennie: ['Classic', 'pixel'] }
  };
  const catalog = new Map();
  for (const [name, members] of Object.entries(families)) {
    Object.entries(members).forEach(([slug, [style, icon]], order) => {
      if (catalog.has(slug)) throw new Error('Duplicate style ' + slug);
      catalog.set(slug, { name, style, icon, order });
    });
  }
  const lookup = id => catalog.get(String(id).replace(/_shimeji$/, ''));
  const key = id => lookup(id)?.name || 'id:' + id;
  const keywords = id => {
    const entry = lookup(id);
    return entry ? entry.name + ' ' + entry.style : '';
  };
  // Per-window preview choices are deliberately independent of the live swarm.
  const choices = new Map();
  function remember(id) {
    if (lookup(id)) choices.set(key(id), id);
  }
  function group(items, active, deployed, installed) {
    const buckets = new Map();
    for (const item of items) {
      const family = key(item.id);
      if (!buckets.has(family)) buckets.set(family, []);
      buckets.get(family).push(item);
    }
    return [...buckets.values()].map(members => {
      if (members.length > 1) members.sort((a,b) => (lookup(a.id)?.order ?? 0) - (lookup(b.id)?.order ?? 0));
      const preferred = choices.get(key(members[0].id));
      const current = members.find(s => s.id === preferred) || members.find(s => s.id === active) ||
        (deployed && members.find(deployed)) || (installed && members.find(installed)) || members[0];
      return { members, current };
    });
  }

  const paths = {
    wave: 'M2 9Q5 5 9 9T16 9T22 9M2 16Q5 12 9 16T16 16T22 16',
    flower: 'M12 8C8-3 1 7 8 10C-3 11 4 22 10 16C8 27 20 23 15 15C24 21 25 8 16 11C24 3 12 0 12 8ZM12 12h.1',
    sun: 'M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    moon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
    paper: 'M2 10 22 3 15 21l-4-7-9-4Zm9 4L22 3',
    pixel: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    star: 'm12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
    pen: 'M3 21 6 9l8-5 6 6-5 8-12 3Zm0 0 8-8M14 4l2-2 6 6-2 2',
    bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
    flame: 'M12 22C2 22 3 12 8 9q0 4 3 4Q9 7 14 2q0 4 4 8c5 7-1 12-6 12Z',
    down: 'm6 9 6 6 6-6', check: 'm4 12 5 5L20 6'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + paths[name] + '"/></svg>';
  function controls({ members, current }) {
    if (members.length < 2 || !lookup(current.id)) return '';
    const entry = lookup(current.id);
    const label = entry.name + ', ' + entry.style + ', ' + (members.indexOf(current)+1) + ' of ' + members.length;
    return '<span class="shell-styles" role="group" aria-label="Styles for ' + entry.name + '">' +
      '<button type="button" class="style-cycle" aria-label="' + label + '. Next style">' +
        icon(entry.icon) + '<span>' + entry.style + '</span></button>' +
      '<button type="button" class="style-list" aria-label="Choose ' + entry.name +
        ' style" aria-expanded="false" aria-haspopup="menu">' + icon('down') + '</button></span>';
  }

  // Keep the selected portrait in the pill even for large families. The
  // comparison view stays within the same card, clear of the next row.
  function portraits({ members, current }) {
    if (members.length < 2 || !lookup(current.id)) return '';
    const {name} = lookup(current.id);
    const start = Math.max(0, members.indexOf(current) - 1);
    const buttons = members.slice(start, start+2).map((item, offset) => {
      const {style} = lookup(item.id);
      return `<button type="button" class="portrait-choice" data-index="${start+offset}"
        title="${style}" aria-label="${name} · ${style}" aria-pressed="${item === current}">
        <canvas width="64" height="64" aria-hidden="true"></canvas>
        ${item === current ? icon('check') : ''}
      </button>`;
    });
    return `<div class="portrait-picker${members.length > 2 ? ' has-more' : ''}" role="group" aria-label="Styles for ${name}">
      ${buttons.join('')}
      <button type="button" class="portrait-toggle" title="Compare styles"
        aria-label="Compare ${members.length} styles for ${name}" aria-expanded="false">
        ${members.length > 2 ? '<span>+' + (members.length-2) + '</span>' : ''}${icon('down')}
      </button>
    </div>`;
  }

  function bindPortraits(card, bar, members, index, choose, artwork) {
    const toggle = bar.querySelector('.portrait-toggle');
    const stage = card.querySelector('.card-sprite-stage') || card;
    let panel;
    const togglePanel = () => panel ? close() : open();
    for (const button of bar.querySelectorAll('.portrait-choice')) {
      const i = Number(button.dataset.index);
      artwork(members[i], button.querySelector('canvas'));
      button.addEventListener('click', event => {
        if (i === index) togglePanel();
        else choose(i, event.detail === 0);
      });
    }
    function close() {
      if (!panel) return;
      const old = panel;
      panel = null;
      old.remove();
      toggle.setAttribute('aria-expanded', 'false');
      if (dismissMenu === close) dismissMenu = null;
    }
    function open() {
      if (panel) return;
      dismissMenu?.();
      dismissMenu = close;
      panel = document.createElement('div');
      panel.className = 'portrait-comparison';
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-label', bar.getAttribute('aria-label'));
      members.forEach((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.index = i;
        button.setAttribute('aria-pressed', i === index);
        const label = document.createElement('span');
        label.textContent = button.title = lookup(item.id).style;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        artwork(item, canvas, true);
        button.append(canvas, label);
        button.addEventListener('click', e => {
          if (i !== index) return choose(i, e.detail === 0);
          close();
          toggle.focus({preventScroll:true});
        });
        panel.append(button);
      });
      panel.addEventListener('click', e => e.stopPropagation());
      stage.append(panel);
      toggle.setAttribute('aria-expanded', 'true');
      panel.children[index].focus({preventScroll:true});
      const selected = panel.children[index];
      panel.scrollTop = selected.offsetTop - (panel.clientHeight - selected.offsetHeight)/2;
    }
    bar.addEventListener('click', e => e.stopPropagation());
    toggle.addEventListener('click', togglePanel);
    card.addEventListener('focusout', e => {
      if (!bar.contains(e.relatedTarget) && !panel?.contains(e.relatedTarget)) close();
    });
    card.addEventListener('keydown', e => {
      if (!bar.contains(e.target) && !panel?.contains(e.target)) return;
      const row = panel && members.length === 2 ? 1 : 2;
      const delta = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-row, ArrowDown:row}[e.key];
      if (!delta && !(panel && e.key === 'Escape')) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        close();
        toggle.focus({preventScroll:true});
      } else if (panel) {
        const i = Number(e.target.dataset.index ?? index);
        panel.children[(i + delta + members.length) % members.length].focus();
      } else if (Math.abs(delta) === 2) open();
      else choose(index + delta, true);
    });
  }

  let dismissMenu;
  function bindMenu(bar, members, index, choose) {
    const cycle = bar.querySelector('.style-cycle');
    const trigger = bar.querySelector('.style-list');
    let menu, timer, events;
    const close = () => {
      clearTimeout(timer);
      if (!menu) return;
      // Removing a focused menu can itself cause focusout.
      const closing = menu;
      menu = null;
      events.abort();
      closing.remove();
      trigger.setAttribute('aria-expanded', 'false');
      if (dismissMenu === close) dismissMenu = null;
    };
    const open = keyboard => {
      clearTimeout(timer);
      if (!bar.isConnected) return;
      if (!menu) {
        dismissMenu?.();
        dismissMenu = close;
        events = new AbortController();
        const signal = events.signal;
        menu = document.createElement('span');
        menu.className = 'shell-style-menu';
        menu.setAttribute('popover','manual');
        menu.setAttribute('role','menu');
        menu.setAttribute('aria-label',bar.getAttribute('aria-label'));
        menu.innerHTML = members.map(({id}, j) => {
          const entry = lookup(id);
          return '<button type="button" tabindex="-1" role="menuitemradio" aria-checked="' + (j === index) +
            '" data-style-index="' + j + '">' + icon(entry.icon) + '<span>' + entry.style + '</span>' +
            (j === index ? icon('check') : '') + '</button>';
        }).join('');
        bar.append(menu);
        trigger.setAttribute('aria-expanded','true');
        menu.showPopover?.();
        const rect = bar.getBoundingClientRect();
        const above = window.innerHeight - rect.bottom;
        const down = above >= menu.offsetHeight + 16 || above >= rect.top;
        const room = Math.max(50, (down ? above : rect.top) - 16);
        menu.style.maxHeight = Math.min(room, 340) + 'px';
        let x = Math.max(8, Math.min(rect.left, innerWidth - menu.offsetWidth - 8));
        let y = down ? rect.bottom + 5 : rect.top - menu.offsetHeight - 5;
        // At the bottom of the collection an upward menu would cover the preview.
        const tile = !down && bar.closest('.pastel-shell-card');
        if (tile) {
          const bounds = tile.getBoundingClientRect();
          const left = bounds.left - menu.offsetWidth - 4;
          const right = bounds.right + 4;
          if (left >= 8 || right + menu.offsetWidth <= innerWidth - 8) {
            x = left >= 8 ? left : right;
            y = rect.bottom - menu.offsetHeight;
          }
        }
        menu.style.left = x + 'px';
        menu.style.top = y + 'px';
        // Keep the gallery still, including when a long menu opens above the trigger.
        const active = menu.children[index];
        menu.scrollTop = Math.max(0, active.offsetTop + active.offsetHeight + 5 - menu.clientHeight);
        menu.addEventListener('pointerenter', () => clearTimeout(timer));
        menu.addEventListener('wheel', e => e.stopPropagation(), {passive:true});
        menu.addEventListener('pointerdown', e => e.stopPropagation());
        menu.addEventListener('click', event => {
          event.stopPropagation();
          const item = event.target.closest('[data-style-index]');
          if (!item) return;
          const target = Number(item.dataset.styleIndex);
          close();
          if (target === index) trigger.focus({preventScroll:true});
          else choose(target, event.detail === 0);
        });
        document.addEventListener('pointerdown', e => { if (!bar.contains(e.target)) close(); }, {signal,capture:true});
        document.addEventListener('scroll', e => {
          if (e.target === document || e.target.contains?.(bar)) close();
        }, {signal,capture:true});
        document.addEventListener('keydown', e => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          e.stopPropagation();
          const focus = bar.contains(document.activeElement);
          close();
          if (focus) trigger.focus({preventScroll:true});
        }, {signal,capture:true});
        window.addEventListener('resize',close,{signal});
        window.addEventListener('blur',close,{signal});
        menu.addEventListener('toggle', e => { if (e.newState === 'closed') close(); }, {signal});
      }
      if (keyboard) menu.children[index].focus({preventScroll:true});
    };
    bar.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(timer);
      timer = setTimeout(() => open(false), 135);
    });
    bar.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(timer);
      if (!menu?.contains(document.activeElement)) timer = setTimeout(close, 190);
    });
    bar.addEventListener('focusout', e => {
      if (!bar.contains(e.relatedTarget)) close();
    });
    bar.addEventListener('dblclick', event => event.stopPropagation());
    bar.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.closest('.style-cycle')) { close(); choose(index+1,e.detail === 0); }
      else if (e.target.closest('.style-list')) {
        if (menu && (e.detail === 0 || e.pointerType === 'touch')) close();
        else open(e.detail === 0);
      }
    });
    bar.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Tab') { close(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        close();
        choose(index + (e.key === 'ArrowRight' ? 1 : -1),true);
      }
      if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      if (!menu) return open(true);
      const old = menu.contains(e.target) ? Number(e.target.dataset.styleIndex) : index;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? members.length-1 :
        (old + members.length + (e.key === 'ArrowDown' ? 1 : -1)) % members.length;
      menu.children[next].focus();
    });
    return close;
  }

  // Bind once per visible card. Vertical gestures belong to the collection.
  let wheelUntil = 0;
  function bind(card, group, onPreview, artwork) {
    const { members, current } = group;
    const n = members.length;
    if (n < 2 || !lookup(current.id) || !card?.addEventListener) return;
    const i = members.indexOf(current);
    function choose(index, keyboard = false) {
      const next = members[(index+n)%n];
      if (next === current) return;
      dismissMenu?.();
      remember(next.id);
      onPreview(next, keyboard, (i+1)%n === members.indexOf(next) ? 1 : -1);
    }
    const bar = card.querySelector('.shell-styles');
    if (bar) bindMenu(bar, members, i, choose);
    const picker = card.querySelector('.portrait-picker');
    if (picker) bindPortraits(card, picker, members, i, choose, artwork);
    let origin;
    card.addEventListener('dragstart', e => e.preventDefault());
    card.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('button:not(.dex-specimen-card), a, input')) return;
      origin = { id:e.pointerId, x:e.clientX, y:e.clientY };
    });
    card.addEventListener('pointermove', e => {
      if (origin?.id !== e.pointerId) return;
      if (!e.buttons) { origin = null; return; }
      const dx = Math.abs(e.clientX-origin.x), dy = Math.abs(e.clientY-origin.y);
      if (dy > 10 && dy > dx) origin = null;
      else if (dx > 10 && dx > dy * 1.4 && !card.hasPointerCapture(e.pointerId)) card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('pointercancel', () => { origin = null; });
    card.addEventListener('pointerup', e => {
      if (origin?.id !== e.pointerId) return;
      const dx = e.clientX-origin.x, dy = Math.abs(e.clientY-origin.y);
      origin = null;
      if (Math.abs(dx) < Math.max(26,dy*1.35)) return;
      // The synthetic click following pointerup must never open/deploy the card.
      const block = event => { event.stopImmediatePropagation(); event.preventDefault(); };
      card.addEventListener('click', block, {capture:true, once:true});
      setTimeout(() => card.removeEventListener('click',block,true), 300);
      choose(i + (dx < 0 ? 1 : -1));
    });
    let distance = 0, last = 0;
    card.addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)*1.5) return;
      e.preventDefault();
      const now = performance.now();
      if (now < wheelUntil) { wheelUntil = now+160; return; }
      if (now-last > 180) distance = 0;
      last = now;
      distance += e.deltaX * (e.deltaMode === 1 ? 16 : 1);
      if (Math.abs(distance) >= 34) {
        wheelUntil = now+260;
        choose(i + Math.sign(distance));
        distance = 0;
      }
    }, { passive: false });
  }
  function reveal(card, keyboard, direction) {
    if (keyboard) card.querySelector('.style-cycle, .portrait-choice[aria-pressed=true]')?.focus({preventScroll:true});
    const art = card.querySelector('.card-avatar-circle, .dex-print, .shell-sprite-stage');
    if (art?.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      art.animate([{opacity:.4,translate:direction*10+'px 0'},{opacity:1,translate:'none'}],
        {duration:185,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
  }
  const api = { catalog, lookup, key, keywords, group, controls, portraits, remember, bind, reveal };
  if (typeof module !== 'undefined') module.exports = api;
  root.ShellVariants = api;
})(globalThis);
