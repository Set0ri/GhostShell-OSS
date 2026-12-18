// Deploy shares the paintings with Shelldex. A display choice never relocates
// an egg or changes the shell's saved home in the island camera.
const StageIslands = (() => {
  function catalog(habitats, prints, variants) {
    const scenes = new Map(habitats.map(island => [island.id, island]));
    const families = new Map();
    for (const [shellId, print] of prints) {
      const { art, title, floor, motion, glow } = print;
      if (!scenes.has(art)) scenes.set(art, {
        id: art, name: title, motion, accent: glow, printFloor: floor, stageFloor: 50,
        scapeUrl: '../../../shared/scenes/still-worlds/islands/' + art + '.webp',
        sky: '../../../shared/scenes/still-worlds/' + art + '.webp',
      });
      const family = variants.key(shellId);
      if (!families.has(family)) families.set(family, art);
    }

    // Distinguish variants whose family has several different paintings.
    const editions = {
      orbi_pink_3x: 'orbi_pink', orbi_navy_3x: 'orbi_navy',
      luffy_reed_hd_v2: 'elastic_captain', luffy_gear5_toon_6x: 'sun_liberator',
      luffy_gear5_reed_6x: 'steam_brawler', black_nika_4x: 'steam_bruiser',
      ruby_pastoral_hd: 'ruby_idol',
    };
    function automatic(shellId, home, state) {
      const occupant = state?.occupants?.[home.id];
      if (occupant?.kind === 'shell' && occupant.shellId === shellId) return home;
      const print = prints.get(shellId);
      const art = print?.art || editions[shellId.replace(/_shimeji$/, '')] || families.get(variants.key(shellId));
      const scene = scenes.get(art);
      if (!scene) return home;
      // Some editions share the same landscape but have different weather.
      return print ? { ...scene, name: print.title, motion: print.motion, accent: print.glow } : scene;
    }
    return { scenes, automatic };
  }

  const effectNames = {
    yggdrasil_nocturne: 'Fireflies', spirit_lagoon: 'Lanterns and ripples',
    sakura_falls: 'Waterfalls and petals', aurora_citadel: 'Aurora and snow',
    astral_library: 'Candlelight and stars', kintsugi_forge: 'Fire and lava',
    falls: 'Waterfalls', ember: 'Glowing embers', stars: 'Twinkling stars', wind: 'Breeze',
    gilt: 'Golden sparks', aurora: 'Aurora', firefly: 'Fireflies', snow: 'Snowfall',
    ash: 'Drifting ash', prism: 'Prismatic light', bubble: 'Bubbles', rain: 'Rain',
    water: 'Water ripples', storm: 'Lightning', petal: 'Falling petals', steam: 'Steam', halo: 'Halo',
  };
  const effectName = scene => effectNames[scene.sky ? scene.motion : scene.id];

  function controls() {
    return `
      <button type="button" id="stageChooseIsland" data-shell-hover="islandPicker" aria-haspopup="dialog" aria-controls="stageIslands" title="Choose island">
        ${HudIcons.renderHudIcon('island', 21)}
      </button>
      <button type="button" id="stageChooseVariant" data-shell-hover="variantPicker" aria-haspopup="menu" popovertarget="stageVariants">
        ${HudIcons.renderHudIcon('shelldex', 19)}
      </button>`;
  }

  function markup() {
    const icon = HudIcons.renderHudIcon;
    return `
      <div id="stageVariants" popover="auto" role="menu" aria-label="Variations">
        <strong>Variations</strong>
        <div class="stage-variant-options" role="none"></div>
      </div>
      <dialog id="stageIslands" aria-labelledby="stageIslandsTitle">
        <div class="island-preview">
          <div class="island-preview-art" aria-hidden="true">
            <img alt="">
            <canvas width="960" height="540"></canvas>
            <div class="island-preview-shell"></div>
          </div>
          <strong></strong>
          <span>${icon('sparkles', 15)}<span class="island-effect"></span></span>
        </div>
        <div class="island-browser">
          <div class="island-heading">
            <strong id="stageIslandsTitle">Islands</strong>
            <span class="island-count" aria-live="polite"></span>
            <button type="button" class="island-close" aria-label="Close islands">${icon('close', 14)}</button>
          </div>
          <div class="island-toolbar">
            <label>${icon('search', 16)}
              <input autofocus type="search" aria-label="Search islands or effects" placeholder="Search islands or effects">
            </label>
            <button type="button" data-island="" title="Use this shell’s home island">${icon('sparkles', 15)} Automatic</button>
          </div>
          <div class="stage-island-grid"></div>
          <p hidden>No matching islands</p>
        </div>
      </dialog>`;
  }

  function mount(root) {
    const { scenes, automatic } = catalog(SHELLDEX_ISLANDS, SHELLDEX_PRINTS, ShellVariants);
    const diorama = root.querySelector('.stage-diorama');
    const image = diorama.querySelector('#stageIsland');
    const scenery = image.parentElement;
    const label = root.querySelector('#stageIslandName');
    const trigger = root.querySelector('#stageChooseIsland');
    const picker = root.querySelector('#stageIslands');
    const search = picker.querySelector('input');
    const auto = picker.querySelector('[data-island=""]');
    const grid = picker.querySelector('.stage-island-grid');
    const preview = picker.querySelector('.island-preview');
    const painting = preview.querySelector('.island-preview-art');
    const shell = preview.querySelector('.island-preview-shell');
    const effects = StageIslandEffects.mount(diorama);
    const weather = StageIslandEffects.mount(painting);
    const view = root.querySelector('#stageSingleView');
    const mascot = root.querySelector('#stageMascot');
    const sprite = root.querySelector('#stageMascotImg');
    const message = root.querySelector('.stage-message');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let key, home, choice, current, featured, cancelEntrance;

    // Keep the last painting in front until the new artwork is ready. The
    // live stage retains its IDs, event handlers, and single weather canvas.
    function departure(changeWorld) {
      const layer = document.createElement('div');
      layer.className = 'stage-diorama stage-departure';
      layer.setAttribute('aria-hidden', 'true');
      layer.inert = true;
      layer.style.setProperty('--habitat-floor', current.stageFloor / 100);
      layer.style.transform = getComputedStyle(diorama).transform;
      if (changeWorld) {
        const art = scenery.cloneNode(false);
        const land = image.cloneNode();
        land.removeAttribute('id');
        art.append(land);
        layer.append(art);
      }
      if (!mascot.classList.contains('is-deployed-departed')) {
        const actor = sprite.cloneNode();
        actor.removeAttribute('id');
        actor.classList.remove('is-performing');
        layer.append(actor);
      }
      diorama.after(layer);
      return layer;
    }

    function enter(scene, changeWorld) {
      // A second click while decoding should dissolve from what was actually
      // visible, never flash the skipped character or stack extra paintings.
      const layer = cancelEntrance?.(true) || departure(changeWorld);
      const tracks = [];
      const cue = changeWorld ? 155 : 65;
      const line = message.querySelector('#stageDialogueBubble');
      line.style.setProperty('--quote-cue', (cue + 215) + 'ms');
      view.dataset.arrival = changeWorld ? 'world' : 'shell';
      let timeout;
      const finish = (reuse = false) => {
        clearTimeout(timeout);
        const keep = reuse && view.dataset.arrival;
        if (!keep) layer.remove();
        delete view.dataset.arrival;
        for (const track of tracks) track.cancel();
        cancelEntrance = null;
        return keep ? layer : null;
      };
      cancelEntrance = finish;
      function play() {
        if (cancelEntrance !== finish || tracks.length) return;
        clearTimeout(timeout);
        delete view.dataset.arrival;
        const run = (target, id, frames, duration, delay = 0) => {
          tracks.push(target.animate(frames, {
            id, duration, delay, fill: 'both', easing: 'cubic-bezier(.22,.72,.24,1)',
          }));
        };
        run(layer, 'stageDeparture', [{ opacity: 1 }, { opacity: 0 }], changeWorld ? 235 : 130);
        if (changeWorld) {
          run(view.querySelector('.stage-caption'), 'stageIdentity', [{ opacity: .5 }, { opacity: 1 }], 245);
          run(scenery, 'stageLandscape', [
            { opacity: .12, scale: '.94' }, { opacity: 1, scale: '1' },
          ], 510);
        }
        // Light reaches the landing before the shell resolves. Keep its
        // own gesture and the feet on the same pixels throughout.
        run(mascot, 'stageArrival', [
          { opacity: 0, filter: 'brightness(1.65) drop-shadow(0 0 8px var(--habitat-accent))' },
          { opacity: 1, filter: 'brightness(1.08) drop-shadow(0 0 4px var(--habitat-accent))', offset: .62 },
          { opacity: 1, filter: 'none' },
        ], 405, cue);
        if (!mascot.classList.contains('is-deployed-departed')) effects.respond(cue);
        run(message, 'stageSpeech', [{ opacity: 0 }, { opacity: 1 }], 170, cue + 110);
        Promise.allSettled(tracks.map(track => track.finished)).then(() => {
          if (cancelEntrance === finish) finish();
        });
      }

      // Stage.update assigns the actual greeting URL later in this same turn.
      // Bound the wait in case a pack is missing or slow to decode.
      queueMicrotask(() => {
        if (cancelEntrance !== finish) return;
        const ready = [sprite.decode(), image.decode()];
        if (changeWorld && scene.sky) {
          const skies = scene.id === 'tide' ? ['sky', 'whale'].map(part =>
            '../../../shared/scenes/still-worlds/depth/tide-' + part + '.webp') : [scene.sky];
          for (const url of skies) {
            const sky = new Image();
            sky.src = url;
            ready.push(sky.decode());
          }
        }
        timeout = setTimeout(play, 220);
        Promise.allSettled(ready).then(play);
      });
    }

    function stop() { cancelEntrance?.(); }
    reduced.addEventListener('change', stop);

    function display(arriving = false) {
      const scene = scenes.get(choice) || home;
      label.textContent = scene.name;
      trigger.setAttribute('aria-label', 'Choose Deploy island, ' + scene.name);
      const changeWorld = current?.id !== scene.id;
      const entrance = arriving && current && !reduced.matches && !document.hidden;
      if (entrance) enter(scene, changeWorld);
      else if (changeWorld || arriving) stop();
      if (!changeWorld && current.motion === scene.motion && current.accent === scene.accent) return;
      current = scene;
      root.style.setProperty('--habitat-accent', scene.accent);
      root.style.setProperty('--habitat-floor', scene.stageFloor / 100);
      scenery.classList.toggle('is-print', !!scene.sky);
      scenery.style.setProperty('--print-ground', (scene.printFloor || 0) / 100);
      scenery.style.setProperty('--print-sky', scene.sky ? 'url("' + new URL(scene.sky, document.baseURI).href + '")' : 'none');
      scenery.dataset.island = scene.id;
      image.src = scene.scapeUrl;
      if (!picker.open) effects.show(scene);
      scenery.getAnimations().forEach(animation => animation.cancel());
      if (!entrance && !reduced.matches) {
        scenery.animate([{ opacity: .35, scale: '.965' }, { opacity: 1, scale: '1' }],
          { duration: 300, easing: 'cubic-bezier(.2,.75,.35,1)' });
      }
    }

    function sync(shellId, island, state, arriving = false) {
      const next = 'ghostshell.deploy.island.' + shellId;
      if (key !== next) {
        if (picker.open) picker.close();
        key = next;
        choice = '';
        try {
          const saved = localStorage.getItem(key);
          if (scenes.has(saved)) choice = saved;
        } catch { /* Preview sessions can run without storage. */ }
      }
      home = automatic(shellId, island, state);
      display(arriving);
    }

    function previewScene(scene) {
      if (featured === scene) return;
      featured = scene;
      preview.querySelector('strong').textContent = scene.name;
      preview.querySelector('.island-effect').textContent = effectName(scene);
      painting.classList.toggle('portrait', !!scene.sky);
      painting.style.setProperty('--floor', (scene.printFloor || scene.stageFloor) + '%');
      const art = painting.querySelector('img');
      art.src = scene.sky || scene.scapeUrl;
      preview.style.setProperty('--backdrop', scene.sky ? 'none' : 'url("' + art.src + '")');
      weather.show(scene);
    }

    function buildGrid() {
      // Keep the six classic habitats together, then show each unique print once.
      const sorted = [...scenes.values()].sort((a, b) =>
        Number(!!a.sky) - Number(!!b.sky) || a.name.localeCompare(b.name));
      for (const scene of sorted) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.island = scene.id;
        button.setAttribute('aria-label', scene.name + ', ' + effectName(scene));
        const thumb = new Image();
        thumb.alt = '';
        thumb.loading = 'lazy';
        thumb.src = scene.sky || scene.scapeUrl;
        button.innerHTML = HudIcons.renderHudIcon('check', 18);
        button.append(thumb, scene.name);
        grid.append(button);
      }
    }

    function filter() {
      const query = search.value.trim().toLowerCase();
      let count = 0, first;
      for (const button of grid.children) {
        const scene = scenes.get(button.dataset.island);
        button.hidden = ![scene.name, effectName(scene), scene.motion, scene.id]
          .some(term => term?.toLowerCase().includes(query));
        if (!button.hidden) {
          first ||= button;
          count++;
        }
      }
      picker.querySelector('.island-count').textContent = count;
      picker.querySelector('p').hidden = count > 0;
      grid.scrollTop = 0;
      previewScene(query && first ? scenes.get(first.dataset.island) : current);
    }

    trigger.addEventListener('click', () => {
      if (!grid.childElementCount) buildGrid();
      auto.setAttribute('aria-pressed', String(!choice));
      for (const button of grid.children) {
        button.setAttribute('aria-pressed', String(button.dataset.island === current.id));
      }
      const sprite = root.querySelector('#stageMascotImg').cloneNode();
      sprite.removeAttribute('id');
      sprite.removeAttribute('style');
      sprite.classList.remove('is-performing');
      shell.replaceChildren(sprite);
      search.value = '';
      filter();
      picker.showModal();
      effects.show(null);
      if (choice) grid.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'center' });
    });
    picker.addEventListener('close', () => {
      if (picker.open) return;
      weather.show(null);
      effects.show(current);
      featured = null;
      shell.replaceChildren();
      trigger.focus({ preventScroll: true });
    });
    search.addEventListener('input', filter);
    function browse(event) {
      const button = event.target.closest('button[data-island]');
      if (button) previewScene(scenes.get(button.dataset.island) || home);
    }
    picker.addEventListener('focusin', browse);
    picker.addEventListener('pointerover', browse);
    picker.addEventListener('keydown', event => {
      const buttons = [auto, ...grid.querySelectorAll('button:not([hidden])')];
      if (event.target === search) {
        if (event.key === 'ArrowDown') buttons[1]?.focus();
        if (event.key === 'Enter' && search.value.trim()) buttons[1]?.click();
        return;
      }
      const index = buttons.indexOf(event.target);
      if (index < 0) return;
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const next = {
        ArrowDown: index ? index + columns : 1, ArrowUp: index - columns,
        ArrowLeft: index - 1, ArrowRight: index + 1,
        Home: 0, End: buttons.length - 1,
      }[event.key];
      if (next == null) return;
      event.preventDefault();
      buttons[Math.max(0, Math.min(next, buttons.length - 1))].focus();
    });
    picker.addEventListener('click', event => {
      if (event.target === picker || event.target.closest('.island-close')) {
        picker.close();
        return;
      }
      const button = event.target.closest('button[data-island]');
      if (!button) return;
      choice = button.dataset.island;
      try {
        if (choice) localStorage.setItem(key, choice);
        else localStorage.removeItem(key);
      } catch { /* Still display the choice for this preview. */ }
      display();
      picker.close();
    });
    return { sync, respond: effects.respond, destroy() {
      stop();
      reduced.removeEventListener('change', stop);
      effects.destroy();
      weather.destroy();
    } };
  }

  return { catalog, mount, controls, markup, effectName };
})();
if (typeof module !== 'undefined') module.exports = StageIslands;
