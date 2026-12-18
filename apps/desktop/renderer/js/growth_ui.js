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
    if (!p?.needed || p.ready) return;
    // Sample continuing typing locally. Only the host may grant XP.
    const key = shell.id + ':' + kind;
    const now = performance.now();
    if ((pending.get(key) ?? 0) > now) return;
    pending.set(key, now + (kind === 'typing' ? 5000 : 1500));
    window.ghostShellApi?.shellActivity?.({ id: shell.id, kind, savedForm: p.form });
  }

  // The action anticipates the next form. A replay instead supplies the
  // historical destination, even after the companion reaches max level.
  function emblem(index) {
    const form = stages[index].form;
    const src = `../../../shared/shelldex/growth/icons/${form}.svg`;
    // A page's reduced-motion setting may differ from the SVG image document.
    return `<picture class="evolution-art"><source media="(prefers-reduced-motion: reduce)" srcset="${src}#still">` +
      `<img class="evolution-emblem" src="${src}" alt="" draggable="false"></picture>`;
  }
  function request(id) {
    if (enabled && entries.get(id)?.ready) window.ghostShellApi?.evolveShell?.(id);
  }
  function bar(p) {
    return '<span class="growth-track' + (p.ready ? ' is-ready' : !p.percent ? ' is-empty' : '') +
      '"' + (p.ready ? ' data-target="' + p.next.form + '"' : '') +
      ' aria-hidden="true"><i style="width:' + p.percent + '%"></i></span>';
  }
  const amount = p => p.needed ? p.earned + ' / ' + p.needed + ' XP' : 'Max level';
  const summary = p => 'Level ' + p.level + (p.ready ? '' : ' · ' + amount(p));
  function evolveButton(id, p) {
    const label = 'Evolve ' + names.get(id);
    return `<button type="button" class="growth-accept" data-evolve="${id}" aria-label="${label}" title="${label}">
      ${emblem(p.index + 1)}
    </button>`;
  }
  function meter(p, { compact = false, action = '', cardName = '' } = {}) {
    const level = cardName
      ? `<strong class="growth-card-title"><span class="growth-card-name">${ShellPrintView.escapeHtml(cardName)}</span> <span>Lvl ${p.level}</span></strong>`
      : '<strong>Lv ' + p.level + '</strong>';
    if (p.ready) return '<span class="growth-amount is-full">' + level + bar(p) + action + '</span>';
    const count = compact ? (!p.needed ? 'Max' : p.earned + '/' + p.needed + ' XP') : amount(p);
    const title = compact ? '' : ' title="' + p.total + ' XP total"';
    return '<span class="growth-amount"' + title + '>' + level +
      '<span class="growth-count">' + count + '</span>' + bar(p) + '</span>';
  }
  function hover(shell) {
    const p = get(shell);
    if (p?.ready) {
      const label = 'Evolve ' + names.get(shell.id) + ' · Level ' + p.level;
      return '<button type="button" class="growth-evolve" title="' + label + '" aria-label="' + label + '">' +
        '<span class="growth-hover">Lv ' + p.level + bar(p) + '</span>' + emblem(p.index + 1) + '</button>';
    }
    return p ? '<span class="growth-hover" aria-label="' + summary(p) + '">' + meter(p) + '</span>' : '';
  }
  function badge(shell) {
    const p = get(shell);
    if (!p) return '';
    const title = names.get(shell.id) + ' · ' + summary(p) + ' · View lineage';
    return `<span class="growth-badge" data-progress="${shell.id}">
      <button type="button" class="growth-open" title="${title}" aria-label="${title}">${meter(p, { compact: true })}</button>
      ${p.ready ? evolveButton(shell.id, p) : ''}
    </span>`;
  }
  function face(shell) {
    const p = get(shell);
    return p ? '<span class="growth-front" data-progress="' + shell.id + '">' + meter(p) + '</span>' : '';
  }

  // Each portrait is the first frame of that age's actual idle artwork.
  // Reuse a still so five independent WebP loops never play in the card.
  const portraits = new Map();
  function paintLineage(container, shell, app) {
    const hatch = container.querySelector('.growth-replay');
    if (hatch) hatch.onclick = () => app.shelldex.replayHatch(shell, hatch);
    for (const button of container.querySelectorAll('button[data-replay-age]')) {
      button.onclick = () => {
        const index = Number(button.dataset.replayAge);
        const current = get(shell);
        if (!current || !stages[index] || index > current.index) return;
        if (index === 0) return app.shelldex.replayHatch(shell, button);
        GrowthEffects.reveal(shell, { ...stages[index], index }, app);
      };
    }
    const action = container.querySelector('button[data-evolve="' + shell.id + '"]');
    if (action) action.onclick = () => request(shell.id);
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

  function lineage(shell, cardName = '') {
    const p = get(shell);
    if (!p) return '';
    const egg = ShellGrowth.eggs.find(item => item.hatchShellId === shell.id);
    const origin = `<li><button type="button" class="growth-replay" title="Replay hatch" aria-label="Replay hatch">
      <img src="assets/shelldex/hatch/${egg.art}.png" alt="" draggable="false"></button></li>`;
    const path = stages.map((s, i) => {
      const state = i === p.index ? 'current' : i < p.index ? 'past' : 'future';
      const next = i === p.index + 1 && !p.ready;
      const label = i === 0 ? 'Replay hatch' : 'Replay level ' + s.level + ' evolution';
      const portrait = `<canvas data-age="${s.form}" width="140" height="140" aria-hidden="true"></canvas>`;
      const content = i <= p.index
        ? `<button type="button" data-replay-age="${i}" title="${label}" aria-label="${label}">${portrait}</button>`
        : portrait + (next ? `<span class="growth-next">Lv ${s.level}</span>` : '');
      const hint = next ? 'Next evolution at Lv ' + s.level : 'Locked form';
      return `<li data-age-state="${state}"${i === p.index ? ' aria-current="step"' : ''}
        ${i > p.index ? `title="${hint}" aria-label="${hint}"` : ''}>${content}</li>`;
    }).join('');
    return '<section class="growth-lineage" data-progress="' + shell.id + '" data-age="' + p.index +
      '" data-rarity="' + p.rarity + '" aria-label="' + summary(p) + '">' +
      meter(p, { cardName, action: p.ready ? evolveButton(shell.id, p) : '' }) +
      '<ol aria-label="Evolution lineage" style="--reached:' + (100 * (p.index + 1) / stages.length) + '%">' +
        origin + path + '</ol></section>';
  }

  function feedback(grant, actor) {
    const p = entries.get(grant.id);
    const host = actor?.mascotEl || document.querySelector('#dexDetails[open], .dex-pack-detail[open]') || document.getElementById('windowFrame');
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
      (grant.levelUp ? '<small>' + gained + '</small>' : '') + '</span>';
    host.append(toast);
    GrowthEffects.reward(toast, grant, p, bar);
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
    if (msg.grant.evolved) {
      // Keep the exact actor, action and coordinates. Only this shell leaves
      // the desktop for the reveal, without a recall or a fresh deployment.
      const physics = actor.physics;
      const pause = physics.isRunning && !actor._scene && !actor._pairSession && !physics.isDragging;
      actor.evolution = { token: msg.grant.token, pause };
      actor.hideHoverCard();
      actor.mascotEl.classList.add('is-evolving');
      actor.mascotEl.inert = true;
      if (pause) physics.stop();
      return;
    }
    refreshActor(actor);
    const fill = actor.hoverCard?.querySelector('.growth-track i');
    if (fill) GrowthEffects.meter(fill, msg.grant, get(actor.shell));
    if (msg.feedback && !(app.isMuteMode?.() ?? app.isMuted) && !actor.physics?.isSnoozed &&
        !app.companionManager.isZenMode) feedback(msg.grant, actor);
  }
  function resume(app, { id, token }) {
    const actor = app.companionManager.companions.get(id);
    if (!actor?.evolution || actor.evolution.token !== token) return;
    const { pause } = actor.evolution;
    actor.evolution = null;
    actor.mascotEl.inert = false;
    actor.mascotEl.classList.remove('is-evolving');
    if (pause) actor.physics.start();
    refreshActor(actor);
    if (!actor.physics.isSnoozed && !app.companionManager.isZenMode) GrowthEffects.arrive(actor);
  }

  function dashboard(app, msg) {
    if (!msg.grant) return;
    const { id, evolved, token } = msg.grant;
    const finish = () => window.ghostShellApi?.finishEvolution?.(token);
    if (!accept(msg)) return evolved && finish();
    const shell = app.companions.find(s => s.id === id);
    if (!get(shell)) return evolved && finish();
    if (evolved) {
      // Show over the existing tab, card or conversation. Closing the modal
      // restores focus without changing the active shell or navigating.
      if (!GrowthEffects.reveal(shell, get(shell), app, finish)) finish();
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
        el.outerHTML = lineage(shell, el.querySelector('.growth-card-name')?.textContent);
        paintLineage(parent, shell, app);
        if (evolved) parent.dispatchEvent(new Event('growth-form-change'));
      } else el.outerHTML = el.classList.contains('growth-badge') ? badge(shell) : face(shell);
    }
    if (evolved) return;
    for (const fill of document.querySelectorAll('[data-progress="' + id + '"] .growth-track i')) {
      if (fill.getClientRects().length) GrowthEffects.meter(fill, msg.grant, get(shell));
    }
    if (!msg.feedback || app.doNotDisturb || app.settings?.settings?.zen_sanctuary_mode) return;
    feedback(msg.grant);
  }
  return { get enabled() { return enabled; }, configure, eligible, get, earn, toggle, emblem, hover, badge, face, lineage, paintLineage, dashboard, overlay, request, resume };
})();
