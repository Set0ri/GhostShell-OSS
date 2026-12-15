'use strict';

// Per-window projection of the host's saved totals. A previously chosen form
// seeds its matching milestone once, without rewriting the manual selection.
globalThis.Growth = (() => {
  const { names, stages, rewards, eligible, progress } = ShellGrowth;
  const entries = new Map();
  const seeded = new Set();
  const pending = new Map();
  let enabled = false;

  function configure(settings) {
    enabled = settings.evolution_enabled !== false;
    entries.clear();
    seeded.clear();
    pending.clear();
    for (const [id, entry] of Object.entries(settings.shell_growth || {})) {
      if (names.has(id)) entries.set(id, progress(entry));
    }
  }

  function get(shell) {
    if (!enabled || !eligible(shell)) return null;
    if (!entries.has(shell.id)) {
      let saved;
      try { saved = localStorage.getItem('ghostshell.form.' + shell.assetDir); } catch (_) {}
      entries.set(shell.id, progress(null, saved));
      seeded.add(shell.id);
    }
    return entries.get(shell.id);
  }

  function earn(shell, kind) {
    const p = get(shell);
    if (!p?.needed) return;
    // Sample continuing typing locally. Only the host may grant XP.
    const key = shell.id + ':' + kind;
    const now = performance.now();
    if ((pending.get(key) ?? 0) > now) return;
    pending.set(key, now + (kind === 'typing' ? 5000 : 1500));
    window.ghostShellApi?.shellActivity?.({ id: shell.id, kind, savedForm: p.form });
  }

  function bar(p) {
    return '<span class="growth-track" aria-hidden="true"><i style="width:' + p.percent + '%"></i></span>';
  }
  const amount = p => p.needed ? p.earned + ' / ' + p.needed + ' XP' : 'Max level';
  const summary = p => 'Level ' + p.level + ' · ' + p.name + ' · ' + amount(p);
  function hover(shell) {
    const p = get(shell);
    return p ? '<span class="growth-hover" aria-label="' + summary(p) + '">Lv ' + p.level + bar(p) + '</span>' : '';
  }
  function badge(shell) {
    const p = get(shell);
    if (!p) return '';
    const title = names.get(shell.id) + ' · ' + summary(p) + ' · View lineage';
    return '<button type="button" class="growth-badge" data-progress="' + shell.id +
      '" title="' + title + '" aria-label="' + title + '"><b>Lv ' + p.level + '</b>' + bar(p) + '</button>';
  }
  function face(shell) {
    const p = get(shell);
    return p ? '<span class="growth-front" data-progress="' + shell.id + '"><span>Lv ' + p.level +
      ' · ' + p.name + '</span>' + bar(p) + '<span>' + amount(p) + '</span></span>' : '';
  }

  // Each portrait is the first frame of that age's actual idle artwork.
  // Reuse a still so five independent WebP loops never play in the card.
  const portraits = new Map();
  function paintLineage(container, shell) {
    for (const canvas of container.querySelectorAll('canvas[data-age]')) {
      const age = canvas.dataset.age;
      const file = shell.capabilities.motion.forms[age]?.['idle.gif'] || shell.capabilities.clips.idle;
      const url = getShellAssetBasePath(shell) + '/' + file;
      if (!portraits.has(url)) {
        const image = new Image();
        image.src = url;
        portraits.set(url, image.decode().then(() => {
          const still = document.createElement('canvas');
          still.width = still.height = 140;
          const size = Math.max(image.naturalWidth, image.naturalHeight);
          const w = 140 * image.naturalWidth / size, h = 140 * image.naturalHeight / size;
          still.getContext('2d').drawImage(image, (140 - w) / 2, (140 - h) / 2, w, h);
          return still;
        }).catch(() => { portraits.delete(url); }));
      }
      portraits.get(url).then(still => {
        if (still && canvas.isConnected) canvas.getContext('2d').drawImage(still, 0, 0);
      });
    }
  }

  function lineage(shell) {
    const p = get(shell);
    if (!p) return '';
    const path = stages.map((s, i) => {
      const state = i === p.index ? 'current' : i < p.index ? 'past' : 'future';
      const label = i > p.index ? 'Locked form' : s.name + ' · Level ' + s.level + ' · ' + s.rarity;
      return '<li data-age-state="' + state + '" title="' + label + '" aria-label="' + label + '"' +
        (i === p.index ? ' aria-current="step"' : '') + '><canvas data-age="' + s.form +
        '" width="140" height="140"></canvas></li>';
    }).join('');
    const next = p.next ? 'Next evolution at Lv ' + p.next.level : 'Lineage complete';
    return '<section class="growth-lineage" data-progress="' + shell.id + '" data-age="' + p.index + '">' +
      '<strong>Lv ' + p.level + ' · ' + p.name + '</strong>' +
      '<div class="growth-amount" title="' + p.total + ' XP total">' + bar(p) + '<span>' + amount(p) + '</span></div>' +
      '<ol aria-label="Evolution lineage" style="--reached:' + (100 * p.index / (stages.length - 1)) + '%">' + path + '</ol>' +
      '<div class="growth-next">' + next + '</div></section>';
  }

  function feedback(grant, actor) {
    const p = entries.get(grant.id);
    const host = actor?.mascotEl || document.querySelector('#dexDetails[open]') || document.getElementById('windowFrame');
    if (!host) return;
    const previous = host.querySelector('.growth-toast');
    if (previous?.classList.contains('is-level') && !grant.levelUp) return;
    previous?.remove();
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.className = 'growth-toast' + (grant.levelUp ? ' is-level' : '') + (actor ? ' on-shell' : '');
    const who = actor && !grant.levelUp ? '' : names.get(grant.id) + ' · ';
    const gained = '+' + grant.gain + ' XP';
    toast.innerHTML = HudIcons.renderHudIcon(grant.levelUp ? 'sparkles' : 'zap', grant.levelUp ? 18 : 13) +
      '<span>' + who + (grant.levelUp ? 'Level ' + p.level : gained + (grant.lucky ? ' · Lucky!' : '')) +
      (grant.levelUp ? '<small>' + (grant.evolved ? gained + ' · ' + p.name + ' · ' + p.rarity : gained + ' · ' + p.name) + '</small>' : '') + '</span>';
    host.append(toast);
    GrowthEffects.reward(toast, grant, p, bar, actor);
    if (actor) {
      // Lay out against the final position, including the wing opened by a tap.
      const place = () => {
        if (!toast.isConnected) return;
        const anchor = host.getBoundingClientRect();
        const wing = actor.isFocused && document.querySelector('#actionDockWing.visible')?.getBoundingClientRect();
        const half = toast.offsetWidth / 2;
        const x = anchor.left + anchor.width / 2;
        const left = Math.max(8, Math.min(x - half, innerWidth - 8 - half * 2));
        toast.style.marginLeft = left + half - x + 'px';
        const nearWing = wing && wing.left <= left + half * 2 && wing.right >= left;
        const gap = nearWing ? Math.max(36, anchor.top - wing.top + 12) : 36;
        const below = anchor.top < toast.offsetHeight + gap + 12;
        toast.classList.toggle('below', below);
        toast.style.setProperty('--toast-gap', (below && nearWing ? Math.max(36, wing.bottom - anchor.bottom + 12) : gap) + 'px');
      };
      place();
      requestAnimationFrame(place);
    }
    setTimeout(() => toast.remove(), grant.levelUp ? 2900 : 1500);
  }

  function refreshActor(actor) {
    actor?._updateHoverCardContent();
    actor?.physics?._emitTick?.();
  }

  function toggle(app, value) {
    if (enabled === value) return;
    enabled = value;
    pending.clear();
    globalThis.GrowthEffects?.stop();
    // A manual form may have changed while evolution was paused.
    for (const id of seeded) entries.delete(id);
    seeded.clear();
    document.querySelectorAll('.growth-toast').forEach(el => el.remove());
    if (app.companionManager) {
      for (const actor of app.companionManager.companions.values()) {
        if (eligible(actor.shell)) refreshActor(actor);
      }
      return;
    }
    if (app.shelldex?.activeCategory === 'Evolving') app.shelldex.activeCategory = 'All';
    app.wardrobe?.render();
    app.stage?.update();
    app.shelldex?.update();
  }

  function accept({ grant }) {
    if (!grant || !names.has(grant.id)) return false;
    entries.set(grant.id, progress(grant.entry));
    seeded.delete(grant.id);
    const now = performance.now();
    for (const [kind, { seconds }] of Object.entries(rewards)) {
      if (grant.entry.times?.[kind] === grant.entry.last && grant.entry.last != null)
        pending.set(grant.id + ':' + kind, now + seconds * 1000);
    }
    return enabled;
  }
  function overlay(app, msg) {
    if (!accept(msg)) return;
    const actor = app.companionManager.companions.get(msg.grant.id);
    if (!actor || !get(actor.shell)) return;
    refreshActor(actor);
    const fill = actor.hoverCard?.querySelector('.growth-track i');
    if (fill) GrowthEffects.meter(fill, msg.grant, get(actor.shell));
    if (msg.feedback && !(app.isMuteMode?.() ?? app.isMuted) && !actor.physics?.isSnoozed &&
        !app.companionManager.isZenMode) feedback(msg.grant, actor);
  }
  function dashboard(app, msg) {
    if (!accept(msg)) return;
    const { id, evolved } = msg.grant;
    const shell = app.companions.find(s => s.id === id);
    if (!get(shell)) return;
    if (evolved) {
      app.wardrobe?.updateGrid();
      if (app.currentShellId === id) app.stage?.update();
      if (app.currentTab === 'tab-shelldex') app.shelldex?.refreshGrowth(shell);
      const hero = document.querySelector('#charCardScrollStack [data-progress="' + id + '"]');
      if (hero) {
        document.querySelector('.charcard-hero-sprite').src = getHoverIdleSpriteInfo(shell).url;
        document.querySelector('#charCardScrollStack .charcard-series-pill').textContent = 'Evolving · ' + get(shell).rarity;
      }
    }
    for (const el of document.querySelectorAll('[data-progress="' + id + '"]')) {
      if (el.classList.contains('growth-lineage')) {
        const parent = el.parentElement;
        el.outerHTML = lineage(shell);
        paintLineage(parent, shell);
      } else el.outerHTML = el.classList.contains('growth-badge') ? badge(shell) : face(shell);
    }
    for (const fill of document.querySelectorAll('[data-progress="' + id + '"] .growth-track i')) {
      if (fill.getClientRects().length) GrowthEffects.meter(fill, msg.grant, get(shell));
    }
    if (!msg.feedback || app.doNotDisturb || app.settings?.settings?.zen_sanctuary_mode) return;
    if (evolved && ['tab-stage', 'tab-shelldex', 'tab-charcard'].includes(app.currentTab) &&
        !document.querySelector(':focus:is(input,textarea,[contenteditable])') &&
        GrowthEffects.reveal(shell, get(shell), app, msg.grant)) return;
    feedback(msg.grant);
  }
  return { configure, eligible, get, earn, toggle, hover, badge, face, lineage, paintLineage, dashboard, overlay };
})();
