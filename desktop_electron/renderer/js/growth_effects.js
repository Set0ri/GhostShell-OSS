'use strict';

// The overlay stays click-through. The full scene plays in the hub only,
// automatically on a new age or on demand from that age's card.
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
    const widths = grant.levelUp ? [before.percent, 100, 100, 0, p.percent] : [before.percent, p.percent];
    shine(fill, grant.levelUp);
    fill.animate(widths.map(width => ({width: width + '%'})), {
      duration: grant.levelUp ? 1050 : 570, easing: 'cubic-bezier(.22,.68,.3,1)'
    });
  }

  function reward(toast, grant, p, bar, actor) {
    const text = toast.querySelector(':scope > span');
    toast.dataset.motif = motif(grant.id);
    text.insertAdjacentHTML('beforeend', bar(p));
    const fill = text.querySelector('.growth-track i');
    if (grant.evolved && actor) {
      const icon = new Image();
      icon.alt = '';
      icon.src = getHoverIdleSpriteInfo(actor.shell).url;
      icon.className = 'growth-unlocked';
      toast.prepend(icon);
    }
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
        spark(ctx, x, y, 1 + i % 3 * .75, i % 2 ? tint : '#ffcf75', smooth(0,.19,t) * (1 - smooth(.27,1,t)));
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  function reveal(shell, p, app, grant) {
    if (!p?.index || reduced() || document.hidden || typeof SHELLDEX_HATCH === 'undefined') return false;
    const parent = document.querySelector('#dexDetails[open]') || document.getElementById('windowFrame');
    if (!parent) return false;
    stop();
    const scene = SHELLDEX_HATCH.scenes.find(s => s.id === motif(shell.id));
    const host = document.createElement('div');
    host.className = 'growth-reveal';
    host.dataset.motif = scene.id;
    host.style.setProperty('--scene', "url('../assets/shelldex/still-worlds/" + scene.art + ".webp')");
    host.style.setProperty('--shine', scene.color);
    const name = ShellGrowth.names.get(shell.id);
    const caption = p.name + ' · Level ' + p.level;
    host.innerHTML = '<div class="growth-sky"></div><div class="growth-stage">' +
      '<img alt=""><img alt=""></div><canvas aria-hidden="true"></canvas>' +
      '<div role="status" class="growth-result"><span>' + p.rarity + '</span>' +
      '<strong>' + name + '</strong>' + caption + '</div>' +
      '<button type="button" class="growth-skip">Skip</button>';
    const base = getShellAssetBasePath(shell);
    const motion = shell.capabilities.motion;
    const images = host.querySelectorAll('img');
    for (const [i, img] of images.entries()) {
      const form = ShellGrowth.stages[p.index - 1 + i].form;
      img.src = base + '/' + (motion.forms[form]?.['idle.gif'] || motion.alternates?.['idle.gif'] || shell.capabilities.clips.idle);
    }
    if (grant) {
      const charge = document.createElement('div');
      charge.className = 'growth-charge';
      charge.innerHTML = '+' + grant.gain + ' XP<span class="growth-track"><i></i></span>';
      host.append(charge);
      const before = ShellGrowth.progress({ xp: p.total - grant.gain });
      const line = charge.querySelector('i');
      line.animate([{width: before.percent + '%'}, {width: '100%'}], { duration: 850, fill: 'both' });
      shine(line, true);
    }
    parent.append(host);
    const canvas = host.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const button = host.querySelector('button');
    const pref = matchMedia('(prefers-reduced-motion: reduce)');
    const escape = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); }
    };
    let frame, audio;
    closeScene = () => {
      cancelAnimationFrame(frame);
      audio?.pause();
      document.removeEventListener('keydown', escape, true);
      document.removeEventListener('visibilitychange', stop);
      pref.removeEventListener('change', stop);
      parent.removeEventListener('close', stop);
      host.remove();
      closeScene = null;
    };
    button.addEventListener('click', stop);
    document.addEventListener('keydown', escape, true);
    document.addEventListener('visibilitychange', stop);
    pref.addEventListener('change', stop);
    parent.addEventListener('close', stop);
    let muted = true;
    try { muted = localStorage.getItem('ghostshell_hatch_muted') === '1'; } catch (_) {}
    const quiet = () => muted || app.doNotDisturb || app.settings?.settings?.zen_sanctuary_mode ||
      /MUTE|SILENT/i.test(app.settings?.settings?.mute_level || '');
    // Sound is reserved for explicit replay. Use the same score and mute setting as hatching.
    if (!grant && !quiet()) {
      audio = new Audio('assets/shelldex/hatch/' + scene.id + '.ogg');
      audio.volume = .38;
      audio.currentTime = scene.beat - 2.5;
      audio.play().catch(() => {});
    }
    const start = performance.now();
    const beat = grant ? 1.55 : 2.5;
    const { smooth } = ShellLight;
    const draw = now => {
      const elapsed = (now - start) / 1000;
      const t = elapsed - beat;
      if (!host.isConnected || t > 3.15) return stop();
      const w = host.clientWidth, h = host.clientHeight;
      const scale = Math.min(2, devicePixelRatio);
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
      }
      const fade = smooth(0, .28, elapsed) * (1 - smooth(2.66, 3.15, t));
      if (audio) audio.volume = quiet() ? 0 : .38 * fade;
      host.style.opacity = fade;
      host.classList.toggle('is-revealed', t >= 0);
      if (t >= 0 && button.textContent !== 'Done') button.textContent = 'Done';
      const unit = Math.min(w, h) / 634;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h * .415);
      ctx.scale(unit, unit);
      SHELLDEX_HATCH.paintEvolution(ctx, scene, t < 0 ? t * 2.5 / beat : t);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return true;
  }
  return { meter, reward, reveal, stop };
})();
