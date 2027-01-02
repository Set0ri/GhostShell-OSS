// Display groups only. A member always retains its own save ID, pack and actions.
// Run node scripts/sync-shell-variants.cjs after changing the catalog.
(function (root) {
  'use strict';
  const families = {
    'Ino Yamanaka': {
      ino_apricot_bloom: ['Apricot Bloom', 'sun'], ino_apricot_silk: ['Apricot Silk', 'flower'],
      ino_yamanaka: ['Violet', 'flower']
    },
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
    Brio: { brio_lantern_ink: ['Lantern Ink', 'pen'], brio_24fps: ['Classic', 'pixel'] },
    Mote: { mote_24fps: ['Classic', 'pixel'], mote_ginkgo: ['Ginkgo', 'flower'] },
    'Orbi Navy': { orbi_navy_3x: ['Blue Hour', 'moon'], orbi_navy: ['Classic', 'moon'] },
    'Orbi Pink': { orbi_pink_3x: ['Sugar Orbit', 'flower'], orbi_pink: ['Classic', 'flower'] },
    Raven: {
      raven_etching_4x: ['Raven', 'moon'], raven_paper_4x: ['Paper Craft', 'paper'],
      shadow_mystic: ['Shadow Mystic', 'star'], raven_24fps: ['Classic', 'pixel']
    },
    'Yor Plugsuit': { yor_plugsuit_hd: ['Plugsuit', 'bolt'] },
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
    Hinata: {
      hinata_plum_blossom: ['Plum Blossom', 'flower'], lavender_fist: ['Lavender Fist', 'flower'],
      hinata: ['Classic', 'pixel'], hinata_24fps: ['Hyuga', 'moon']
    },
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

  // Every edition stays in the header. Long trays scroll independently of the collection.
  function portraits({ members, current }, describe = item => lookup(item.id)) {
    if (members.length < 2 || !current) return '';
    // An incomplete style tray must not prevent the shell or its neighbors from rendering.
    const entries = members.map(item => describe(item));
    const name = entries[members.indexOf(current)]?.name || current.shell?.shortName || current.shell?.name;
    if (typeof name !== 'string' || !name.trim() ||
        entries.some(entry => typeof entry?.style !== 'string' || !entry.style.trim())) return '';
    const attr = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const label = attr(name);
    const buttons = members.map((item, index) => {
      const style = attr(entries[index].style);
      return `<button type="button" class="portrait-choice" data-index="${index}"
        title="${style}" aria-label="${label} · ${style}" aria-pressed="${item === current}"
        tabindex="${item === current ? 0 : -1}">
        <canvas width="64" height="64" aria-hidden="true"></canvas>
        ${item === current ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>' : ''}
      </button>`;
    });
    return `<div class="portrait-picker${members.length > 2 ? ' has-more' : ''}" role="group" aria-label="Styles for ${label}">${buttons.join('')}</div>`;
  }

  function bindPortraits(bar, group, select, artwork, {vertical = false} = {}) {
    const {members, current} = group;
    const index = members.indexOf(current);
    const buttons = bar.querySelectorAll('.portrait-choice');
    for (const [i, button] of buttons.entries()) {
      artwork(members[i], button.querySelector('canvas'));
      button.addEventListener('click', event => {
        if (i !== index) select(i, event.detail === 0);
      });
    }
    bar.addEventListener('click', e => e.stopPropagation());
    bar.addEventListener('keydown', e => {
      const steps = vertical ? {ArrowUp:index-1, ArrowDown:index+1} : {ArrowLeft:index-1, ArrowRight:index+1};
      const target = { ...steps, Home:0, End:members.length-1 }[e.key];
      if (target === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      const i = (target + members.length) % members.length;
      if (i !== index) select(i, true);
    });
    // Cards can still be in a template when bound. Only scroll the tray, never the grid.
    requestAnimationFrame(() => {
      if (!bar.isConnected) return;
      const active = buttons[index];
      if (vertical && bar.scrollHeight > bar.clientHeight) {
        bar.scrollTop = active.offsetTop - (bar.clientHeight - active.offsetHeight) / 2;
      } else if (!vertical && bar.scrollWidth > bar.clientWidth) {
        bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
      }
    });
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
      remember(next.id);
      onPreview(next, keyboard, (i+1)%n === members.indexOf(next) ? 1 : -1);
    }
    const picker = card.querySelector('.portrait-picker');
    if (picker) bindPortraits(picker, group, choose, artwork, {
      vertical: card.classList.contains('style-stack')
    });
    let origin;
    card.addEventListener('dragstart', e => e.preventDefault());
    card.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('.portrait-picker, button:not(.dex-specimen-card), a, input')) return;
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
      if (picker?.contains(e.target) && picker.scrollWidth > picker.clientWidth) return;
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
    if (keyboard) card.querySelector('.portrait-choice[aria-pressed=true]')?.focus({preventScroll:true});
    const art = card.querySelector('.card-avatar-circle, .dex-print, .shell-sprite-stage');
    if (art?.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      art.animate([{opacity:.4,translate:direction*10+'px 0'},{opacity:1,translate:'none'}],
        {duration:185,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
  }
  const api = { catalog, lookup, key, keywords, group, portraits, bindPortraits, remember, bind, reveal };
  if (typeof module !== 'undefined') module.exports = api;
  root.ShellVariants = api;
})(globalThis);
