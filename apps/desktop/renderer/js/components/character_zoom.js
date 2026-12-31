'use strict';

// Zoom is local to the preview. Never resize the island, change the saved
// companion scale, or replace a playing clip to get a closer look.
const CharacterZoom = (() => {
  function limit(width, feet, size, anchor, inset) {
    if (!(width > 0 && feet > 0 && size > 0)) return 1;
    return Math.max(1, Math.min(3.5, (feet - inset) / (size * anchor), .94 * width / size));
  }

  function mount(root, hero = false) {
    const scene = root.querySelector(hero ? '.stage-middle-row' : '.dex-zoom');
    const controls = root.querySelector(hero ? '.stage-tray' : '.pack-card-controls');
    if (!scene || !controls) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'character-zoom';
    button.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="10.4" cy="10.4" r="6.85"/>
      <path d="m15.6 15.6 5.1 5.1M7.55 10.4h5.7"/><path class="zoom-plus" d="M10.4 7.55v5.7"/></svg>`;
    if (hero) controls.append(button);
    else controls.querySelector('nav').before(button);
    const events = new AbortController();
    const {signal} = events;
    let value = 0, side = 0, actor, pinch = 0, timer, shellId;
    const resize = new ResizeObserver(paint);
    function paint() {
      if (!actor || !actor.isConnected) return;
      let max;
      if (hero) {
        const size = actor.offsetHeight * parseFloat(getComputedStyle(root).getPropertyValue('--sprite-scale'));
        const feet = actor.getBoundingClientRect().bottom - scene.getBoundingClientRect().top;
        max = limit(scene.clientWidth, feet, size, 1, Math.max(24, scene.clientHeight * .13));
      } else {
        // offsetTop is the printed ground line, before the -92% translation.
        // It stays stable throughout the flip, tilt and floating animations.
        max = limit(scene.clientWidth, actor.offsetTop, actor.offsetWidth, .92,
          scene.clientWidth * (side === 1 ? .17 : .08));
      }
      const factor = 1 + value * (max - 1);
      scene.style.setProperty('--character-zoom', String(factor));
      const label = value ? 'Reset character zoom' : 'Zoom in on character';
      button.setAttribute('aria-label', label);
      button.title = label + (value ? ` · ${Math.round(factor * 100)}%` : ' · Scroll or pinch');
    }
    function set(next, direct = false) {
      value = next < .001 ? 0 : Math.min(1, next);
      button.classList.toggle('is-zoomed', value > 0);
      clearTimeout(timer);
      scene.classList.toggle('zoom-tracking', direct);
      if (direct) timer = setTimeout(() => scene.classList.remove('zoom-tracking'), 160);
      paint();
    }
    function show(face, reset) {
      pinch = 0;
      side = face;
      resize.disconnect();
      actor = side === 2 ? null : scene.querySelector(hero ? '.stage-actor'
        : side === 1 ? '.pack-stage .dex-card-sprite-box' : '.dex-detail-face .dex-card-sprite-box');
      button.hidden = !actor;
      if (reset) value = 0;
      if (!actor) return;
      resize.observe(scene);
      resize.observe(actor);
      set(value);
    }
    function available() {
      return actor?.isConnected && !actor.closest('.is-deployed-departed');
    }
    button.onclick = () => { if (available()) set(value ? 0 : 1); };
    root.addEventListener('keydown', event => {
      if (!available() || event.ctrlKey || event.metaKey || event.altKey ||
          ![button, scene].some(el => el === event.target || el.contains(event.target)) ||
          event.target.closest('input,select,textarea,[contenteditable],.pack-info,.pack-actions')) return;
      if (!['+', '=', '-', '0'].includes(event.key)) return;
      event.preventDefault();
      set(event.key === '0' ? 0 : value + (event.key === '-' ? -.2 : .2));
    }, {signal});
    scene.addEventListener('wheel', event => {
      if (!available() || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (side === 1 && !event.target.closest('.pack-stage')) return;
      // Keep normal scrolling in the collection and over the rest of the hero.
      if (hero && !event.ctrlKey && !event.target.closest('#stageMascot')) return;
      event.preventDefault();
      event.stopPropagation();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1);
      set(value - Math.sign(delta) * Math.min(.25, Math.abs(delta) * (event.ctrlKey ? .015 : .0025)), true);
    }, {passive:false, signal});
    // One finger still taps the character or turns the card. Take over only
    // when two contacts originate on the same preview.
    const distance = ([a,b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    scene.addEventListener('touchstart', e => {
      if (!available() || e.touches.length !== 2 || ![...e.touches].every(touch => scene.contains(touch.target)) ||
          (side === 1 && !e.target.closest('.pack-stage'))) return;
      if (e.cancelable) e.preventDefault();
      pinch = distance(e.touches);
    }, {passive:false, signal});
    scene.addEventListener('touchmove', e => {
      if (!pinch || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const next = distance(e.touches);
      if (next > 0) set(value + Math.log2(next / pinch), true);
      pinch = next;
    }, {passive:false, signal});
    for (const type of ['touchend', 'touchcancel']) scene.addEventListener(type, () => { pinch = 0; }, {signal});
    if (!hero) root.addEventListener('close', () => {
      if (root.open) return;
      resize.disconnect();
      actor = null;
      pinch = 0;
    }, {signal});
    return {
      show,
      select(id) {
        if (id === shellId) return;
        shellId = id;
        show(0, true);
      },
      destroy() { clearTimeout(timer); events.abort(); resize.disconnect(); button.remove(); }
    };
  }
  return {mount};
})();
