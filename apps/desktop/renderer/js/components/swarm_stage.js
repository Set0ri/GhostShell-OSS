// UI for the stage. Only the crew editor's explicit desktop action can change
// live membership. Stage motion and scenery are always local to the preview.
const SwarmStage = (() => {
  const icon = (key, size = 15) => globalThis.HudIcons?.renderHudIcon(key, size) || '';
  const scenes = [
    { id: 'dusk', title: 'Dusk', icon: 'sun' },
    { id: 'night', title: 'Moonrise', icon: 'moonStar' },
    { id: 'dawn', title: 'Dawn', icon: 'sun' }
  ];
  function nameOf(shell) {
    if (shell.id === 'lucy_lounge_12fps_shimeji') return 'Lucy Lounge';
    const name = String(shell.shortName || shell.name || shell.id)
      .replace(/_shimeji$/, '').replaceAll('_', ' ').replace(/\s+\d+f(?:ps)?$/i, '').trim();
    if (name !== name.toLowerCase()) return name;
    return name.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bHd\b/g, 'HD').replace(/\bV(\d+)\b/g, 'v$1');
  }

  function markup(active) {
    return `<div class="swarm-stage-view ${active ? '' : 'hidden'}" id="swarmStageView" data-scene="dusk">
      <div class="swarm-stage-topbar">
        <div class="swarm-stage-title-group">
          <h2 class="swarm-stage-title">Swarm preview</h2>
          <span class="swarm-stage-badge" id="swarmStageCountBadge" role="status"></span>
        </div>
        <div class="swarm-stage-hover-tools" role="group" aria-label="Stage controls">
          <button id="btnSwarmScene" title="Change scenery" type="button"></button>
          <button id="btnSwarmGather" type="button" title="Gather everyone in the center">${icon('center')}<span>Gather</span></button>
          <button id="btnSwarmDrop" type="button" title="Drop the crew from the sky">${icon('download')}<span>Sky drop</span></button>
          <button id="btnSwarmCheer" type="button" title="Cheer together">${icon('sparkles')}<span>Cheer</span></button>
          <button id="btnSwarmPause" type="button"></button>
        </div>
      </div>
      <div class="swarm-arena" id="swarmArena" role="group" aria-label="Companions on stage"></div>
      <div class="swarm-stage-footer">
        <div data-strip="swarm" data-label="crew">
          <div class="swarm-lineup panel-strip-list" role="group" aria-label="Focus a companion"></div>
        </div>
        <span class="swarm-drag-tip">Drag to an edge to climb</span>
        <button type="button" id="btnSwarmEdit" aria-haspopup="dialog">${icon('pencil', 14)} Edit crew</button>
      </div>
      <dialog id="swarmPicker" aria-labelledby="swarmPickerTitle">
        <form method="dialog">
          <header>
            <h2 id="swarmPickerTitle">Edit crew</h2>
            <button value="cancel" aria-label="Close crew editor" type="submit">${icon('xCircle', 19)}</button>
          </header>
          <p id="swarmEditHint"></p>
          <label class="swarm-filter">
            ${icon('search', 15)}
            <input type="search" autofocus id="swarmSearch" placeholder="Search by name or series" aria-label="Search companions"/>
          </label>
          <div class="swarm-pick-tools">
            <span id="swarmPickCount" role="status"></span>
            <button type="button" id="swarmUseStarters">Starter crew</button>
            <button type="button" id="swarmClear">Clear</button>
          </div>
          <div class="swarm-pick-grid"></div>
          <div class="swarm-pick-empty" hidden role="status">No matching companions.</div>
          <footer>
            <button value="cancel" type="submit">Cancel</button>
            <button type="button" id="swarmApply"></button>
          </footer>
        </form>
      </dialog>
    </div>`;
  }

  function person(shell, stage) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.crewId = shell.id;
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.draggable = false;
    image.src = shell.avatar || stage._getSafeFallbackAvatar(shell);
    image.onerror = () => {
      image.onerror = null;
      image.src = stage._getSafeFallbackAvatar(shell);
    };
    const name = document.createElement('span');
    name.textContent = nameOf(shell);
    button.title = name.textContent;
    button.append(image, name);
    return button;
  }

  function editor(stage, view, refresh) {
    const app = stage.app;
    const dialog = view.querySelector('#swarmPicker');
    const search = dialog.querySelector('input');
    const grid = dialog.querySelector('.swarm-pick-grid');
    const hint = dialog.querySelector('#swarmEditHint');
    const apply = dialog.querySelector('#swarmApply');
    const count = dialog.querySelector('#swarmPickCount');
    const selected = new Set();
    let original;
    const setSelection = ids => {
      selected.clear();
      for (const id of ids) selected.add(id);
      for (const button of grid.children) {
        button.setAttribute('aria-pressed', String(selected.has(button.dataset.crewId)));
      }
      count.textContent = selected.size + ' selected';
      apply.disabled = !selected.size;
    };
    const filter = () => {
      const words = search.value.trim().toLowerCase().split(/\s+/);
      let matches = 0;
      for (const button of grid.children) {
        button.hidden = !words.every(word => button.dataset.keywords.includes(word));
        if (!button.hidden) matches++;
      }
      grid.hidden = !matches;
      dialog.querySelector('.swarm-pick-empty').hidden = !!matches;
      grid.scrollTop = 0;
    };
    view.querySelector('#btnSwarmEdit').addEventListener('click', () => {
      original = new Set(app.deployedShells);
      const ids = original.size ? [...original] : app.getSwarmPreview();
      const available = new Map(app.availableSwarmShells().map(shell => [shell.id, shell]));
      const buttons = [...new Set([...ids, ...available.keys()])].map(id => {
        const shell = available.get(id) || stage.swarmSandbox.getShellById(id) || { id };
        const button = person(shell, stage);
        button.dataset.keywords = [button.title, shell.name, shell.shortName, shell.category, shell.series, id].join(' ').toLowerCase();
        button.insertAdjacentHTML('beforeend', icon('check', 15));
        return button;
      });
      grid.replaceChildren(...buttons);
      search.value = '';
      filter();
      setSelection(ids);
      hint.textContent = original.size
        ? 'Updating deploys new companions and recalls anyone you deselect.'
        : 'Choose companions to preview. Use Deploy Crew when you’re ready.';
      apply.textContent = original.size ? 'Update desktop' : 'Preview crew';
      dialog.showModal();
      refresh();
    });
    dialog.addEventListener('close', () => {
      grid.replaceChildren();
      refresh();
    });
    search.addEventListener('input', filter);
    search.addEventListener('keydown', event => {
      if (event.key === 'Escape' && search.value) {
        event.preventDefault();
        search.value = '';
        filter();
      }
      if (event.key === 'Enter') event.preventDefault();
    });
    dialog.querySelector('#swarmUseStarters').onclick = () => {
      search.value = '';
      filter();
      setSelection(app.getStarterSwarm());
    };
    dialog.querySelector('#swarmClear').onclick = () => setSelection([]);
    grid.addEventListener('click', event => {
      const button = event.target.closest('[data-crew-id]');
      if (!button) return;
      const id = button.dataset.crewId;
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      setSelection([...selected]);
    });
    apply.onclick = async () => {
      if (apply.disabled) return;
      if (original.size !== app.deployedShells.size || [...original].some(id => !app.deployedShells.has(id))) {
        hint.textContent = 'Your desktop crew changed. Reopen the editor to see the latest lineup.';
        return;
      }
      const next = [...selected];
      dialog.close();
      await app.applySwarmCrew(next);
    };
  }

  function mount(stage, view) {
    const app = stage.app;
    const arena = view.querySelector('#swarmArena');
    arena.insertAdjacentHTML('afterbegin', swarmLandscape());
    const sandbox = stage.swarmSandbox;
    const lineup = view.querySelector('.swarm-lineup');
    const sceneButton = view.querySelector('#btnSwarmScene');
    const pause = view.querySelector('#btnSwarmPause');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    stage.swarmPaused ??= reduce.matches;
    const showScene = index => {
      const scene = scenes[index];
      view.dataset.scene = scene.id;
      sceneButton.innerHTML = icon(scene.icon) + ' <span>' + scene.title + '</span>';
      sceneButton.title = 'Change scenery · ' + scene.title;
      sceneButton.setAttribute('aria-label', sceneButton.title);
    };
    showScene(Math.max(0, scenes.findIndex(scene => scene.id === app.swarmScene)));
    sceneButton.onclick = () => {
      const i = scenes.findIndex(scene => scene.id === view.dataset.scene);
      showScene((i + 1) % scenes.length);
      app.swarmScene = view.dataset.scene;
      app.saveSetting('swarm_scene', app.swarmScene);
    };
    const refresh = () => {
      const paused = stage.swarmPaused || view.querySelector('dialog').open;
      view.classList.toggle('is-paused', !!paused);
      pause.title = stage.swarmPaused ? 'Resume stage motion' : 'Pause stage motion';
      pause.setAttribute('aria-label', pause.title);
      pause.innerHTML = icon(stage.swarmPaused ? 'play' : 'pause');
      if (app.swarmMode && app.currentTab === 'tab-stage' && !paused) sandbox.start();
      else sandbox.stop();
    };
    pause.onclick = () => {
      stage.swarmPaused = !stage.swarmPaused;
      refresh();
    };
    const action = (id, run) => {
      view.querySelector(id).onclick = () => {
        if (stage.swarmPaused) {
          stage.swarmPaused = false;
          refresh();
        }
        run();
      };
    };
    action('#btnSwarmGather', () => sandbox.gather());
    action('#btnSwarmDrop', () => sandbox.triggerSwarmDrop());
    action('#btnSwarmCheer', () => sandbox.triggerSwarmCheer());
    arena.addEventListener('pointermove', event => {
      if (reduce.matches || stage.swarmPaused || event.buttons) return;
      const bounds = arena.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      arena.style.setProperty('--drift', (x * 16).toFixed(1) + 'px');
    });
    arena.onpointerleave = () => arena.style.removeProperty('--drift');
    lineup.addEventListener('click', event => {
      const btn = event.target.closest('[data-crew-id]');
      if (btn) sandbox.actors.get(btn.dataset.crewId)?.el.click();
    });
    bindPanelStrips(view);
    let focusedId;
    editor(stage, view, refresh);
    let lineupKey;
    return {
      sync(ids) {
        const key = JSON.stringify(ids);
        if (key !== lineupKey) {
          lineupKey = key;
          lineup.replaceChildren(...ids.map(id => person(sandbox.actors.get(id).shell, stage)));
        }
        const deployed = app.deployedShells.size > 0;
        const badge = view.querySelector('#swarmStageCountBadge');
        badge.textContent = deployed ? 'Preview controls' : ids.length + ' in preview';
        badge.classList.toggle('is-live', deployed);
        for (const button of lineup.children) {
          const id = button.dataset.crewId;
          const selected = app.currentShellId === id;
          button.setAttribute('aria-pressed', String(selected));
          button.classList.toggle('active', selected);
          sandbox.actors.get(id).el.classList.toggle('is-focused', selected);
        }
        view.querySelector('[data-strip]').updateEdges();
        if (focusedId !== app.currentShellId) {
          focusedId = app.currentShellId;
          revealStripItem(lineup.querySelector('.active'));
        }
        refresh();
      }
    };
  }
  function distinctNames(shells) {
    const counts = new Map();
    for (const c of shells) counts.set(nameOf(c),(counts.get(nameOf(c)) || 0)+1);
    const names = new Map();
    for (const c of shells) {
      const short = nameOf(c);
      const title = counts.get(short)>1 ? c.name || short : short;
      const unique = counts.get(short)===1 || !shells.some(other=>other.id!==c.id && (other.name || nameOf(other))===title);
      names.set(c.id,unique ? title : title+' · '+c.id.replace(/_shimeji$/,''));
    }
    return names;
  }

  return { markup, mount, nameOf, distinctNames };
})();

if (typeof module !== 'undefined') module.exports = SwarmStage;
