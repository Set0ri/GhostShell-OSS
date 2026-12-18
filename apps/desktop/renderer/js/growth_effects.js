'use strict';

// The overlay stays click-through. The full scene plays in the hub only,
// on explicit evolution or replay from the card.
globalThis.GrowthEffects = (() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motif = id => id === 'milk_pastoral_hd_shimeji' ? 'blossom' : 'grove';
  let closeScene;
  function stop() { closeScene?.(); }

  function shine(fill, level) {
    if (reduced()) return;
    const track = fill.parentElement;
    track.classList.add('has-glint');
    if (level) track.classList.add('is-level');
    setTimeout(() => track.classList.remove('has-glint', 'is-level'), 1100);
  }

  function meter(fill, grant, p) {
    if (reduced()) return;
    const before = ShellGrowth.progress({ xp: p.total - grant.gain });
    const rollover = grant.levelUp && p.needed && !p.ready;
    const points = rollover
      ? [[0, before.percent], [.35, 100], [.51, 100], [.511, 0], [1, p.percent]]
      : [[0, before.percent], [1, p.percent]];
    shine(fill, grant.levelUp);
    fill.animate(points.map(([offset, value]) => ({
      offset, width: value + '%', easing: 'cubic-bezier(.22,.68,.3,1)'
    })), { duration: rollover ? 1100 : 540 });
  }

  function reward(toast, grant, p, bar) {
    const text = toast.querySelector(':scope > span');
    toast.dataset.motif = motif(grant.id);
    text.insertAdjacentHTML('beforeend', bar(p));
    const fill = text.querySelector('.growth-track i');
    if (reduced()) return;
    meter(fill, grant, p);

    // Motes come off the filled edge. On a level-up they fan out in an arc.
    const canvas = document.createElement('canvas');
    canvas.className = 'growth-sparks';
    toast.append(canvas);
    const wide = grant.levelUp || grant.lucky;
    const count = wide ? 28 : 7;
    const w = toast.offsetWidth + 104, h = toast.offsetHeight + 104;
    const ctx = canvas.getContext('2d');
    canvas.width = w * 2;
    canvas.height = h * 2;
    ctx.scale(2, 2);
    const start = performance.now();
    const { spark, smooth, easeOut } = ShellLight;
    const tint = motif(grant.id) === 'grove' ? '#84ffd2' : '#ffadda';
    const draw = now => {
      if (!toast.isConnected || now - start > 1800) return;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < count; i++) {
        const t = (now - start - (i % 6) * 62) / (wide ? 1240 : 790);
        if (t < 0 || t > 1) continue;
        const a = i * 2.4;
        const reach = easeOut(t) * (12 + i * 23 % 31);
        const x = wide ? w / 2 + Math.cos(a) * (w / 2 - 56 + reach) : 69 + (w - 136) * i / count;
        const y = wide ? h / 2 + Math.sin(a) * (h / 2 - 54 + reach) : h - 57 - reach;
        spark(ctx, x, y, 1 + i % 3 * .75, i % 2 ? tint : '#9ecbff', smooth(0,.19,t) * (1 - smooth(.27,1,t)));
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  // Echo the release color around the returning actor without changing its
  // transform, which belongs to the current action and surface.
  function arrive(actor) {
    if (reduced()) return;
    const ring = document.createElement('span');
    ring.className = 'growth-arrival';
    ring.style.color = motif(actor.id) === 'grove' ? '#8affd5' : '#ffabce';
    actor.mascotEl.append(ring);
    const light = ring.animate([
      { scale: .45, opacity: 0 }, { scale: .86, opacity: 1, offset: .23 }, { scale: 1.4, opacity: 0 }
    ], { duration: 820, easing: 'ease-out' });
    light.onfinish = light.oncancel = () => ring.remove();
  }

  function reveal(shell, p, app, onFinish) {
    if (!p?.index || typeof SHELLDEX_HATCH === 'undefined') return false;
    const parent = document.querySelector('#dexDetails[open], .dex-pack-detail[open]') || document.getElementById('windowFrame');
    if (!parent) return false;
    stop();
    const scene = SHELLDEX_HATCH.scenes.find(s => s.id === motif(shell.id));
    const host = document.createElement('dialog');
    host.setAttribute('aria-label', ShellGrowth.names.get(shell.id) + ' evolution');
    host.className = 'growth-reveal';
    host.dataset.motif = scene.id;
    host.style.setProperty('--scene', "url('../../../../shared/scenes/still-worlds/" + scene.art + ".webp')");
    host.style.setProperty('--shine', scene.color);
    const name = ShellGrowth.names.get(shell.id);
    const destination = ShellGrowth.stages[p.index];
    const mark = Growth.emblem(p.index);
    const caption = 'Level ' + destination.level;
    host.innerHTML = '<div class="growth-sky"></div><div class="growth-stage">' +
      '<img alt=""><img alt=""></div><canvas aria-hidden="true"></canvas>' +
      '<div role="status" class="growth-result"><span>' + p.rarity + '</span>' +
      '<strong>' + name + '</strong><div class="growth-level">' + mark + caption + '</div></div>' +
      '<div class="growth-charge">' + caption +
      '<span class="growth-track is-ready" data-target="' + destination.form +
      '"><i style="width:100%"></i></span>' + mark + '</div>' +
      '<audio preload="none"></audio>' + SHELLDEX_HATCH.soundButton +
      '<button type="button" class="growth-skip" autofocus>Skip</button>';
    const base = getShellAssetBasePath(shell);
    const motion = shell.capabilities.motion;
    const images = host.querySelectorAll('.growth-stage img');
    for (const [i, img] of images.entries()) {
      const form = ShellGrowth.stages[p.index - 1 + i].form;
      img.src = base + '/' + (motion.forms[form]?.['idle.gif'] || motion.alternates?.['idle.gif'] || shell.capabilities.clips.idle);
    }
    // A native modal keeps keyboard and pointer focus out of the underlying
    // workspace, including when another dialog is already open.
    document.body.append(host);
    host.showModal();
    const canvas = host.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const button = host.querySelector('.growth-skip');
    const pref = matchMedia('(prefers-reduced-motion: reduce)');
    const quiet = () => app.doNotDisturb || app.settings?.settings?.zen_sanctuary_mode ||
      /MUTE|SILENT/i.test(app.settings?.settings?.mute_level || '');
    const music = SHELLDEX_HATCH.soundtrack(host, quiet);
    const audio = host.querySelector('audio');
    let frame, timer;
    const end = () => {
      if (closeScene !== end) return;
      closeScene = null;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      music.stop();
      document.removeEventListener('keydown', escape, true);
      document.removeEventListener('visibilitychange', visibility);
      pref.removeEventListener('change', end);
      parent.removeEventListener('close', end);
      host.close();
      host.remove();
      onFinish?.();
    };
    const escape = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); }
    };
    const visibility = () => { if (document.hidden) end(); };
    closeScene = end;
    button.addEventListener('click', end);
    host.addEventListener('cancel', end);
    document.addEventListener('keydown', escape, true);
    document.addEventListener('visibilitychange', visibility);
    pref.addEventListener('change', end);
    parent.addEventListener('close', end);
    if (pref.matches || !ctx) {
      host.classList.add('is-revealed', 'is-quiet');
      host.style.opacity = 1;
      host.querySelector('#btnHatchSound').hidden = true;
      button.textContent = 'Done';
      timer = setTimeout(end, 2400);
      return true;
    }
    audio.volume = 0;
    music.play(scene);
    const start = performance.now();
    const beat = scene.beat;
    const { smooth } = ShellLight;
    const draw = now => {
      const elapsed = music.time((now - start) / 1000);
      const t = elapsed - beat;
      if (!host.isConnected || t > 3.15) return end();
      const w = host.clientWidth, h = host.clientHeight;
      const scale = Math.min(2, devicePixelRatio);
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
      }
      const fade = smooth(0, .28, elapsed) * (1 - smooth(2.66, 3.15, t));
      music.sync();
      audio.volume = .38 * fade;
      host.style.opacity = onFinish ? 1 - smooth(2.66, 3.15, t) : fade;
      host.classList.toggle('is-revealed', t >= 0);
      if (t >= 0 && button.textContent !== 'Done') button.textContent = 'Done';
      const unit = Math.min(w, h) / 634;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h * .415);
      ctx.scale(unit, unit);
      SHELLDEX_HATCH.paintEvolution(ctx, scene, t);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return true;
  }
  return { meter, reward, reveal, arrive, stop };
})();
