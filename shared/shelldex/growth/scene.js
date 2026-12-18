'use strict';
// Visual playback only. The native app commits progress before presenting this
// scene. Replays, interruptions, changing audio and skipping cannot grant XP.
(async () => {
  const [slug, raw, mode] = location.hash.slice(1).split('/');
  const spec = MobileGrowth.shells[slug];
  const index = Number(raw);
  const hatch = mode === 'hatch';
  if (!spec || !Number.isInteger(index) || !MobileGrowth.stages[index] || (!hatch && !index)) return;
  const scene = SHELLDEX_HATCH.scenes.find(s => s.id === spec.scene);
  const $ = s => document.querySelector(s);
  const canvas = $('canvas'), ctx = canvas.getContext('2d'), audio = $('audio');
  const clip = i => slug + '/' + MobileGrowth.stages[i].form + '/idle.gif';
  document.body.style.setProperty('--sky', 'url("../../still-worlds/' + spec.art + '.webp")');
  document.body.style.setProperty('--tint', scene.color);
  const stage = MobileGrowth.stages[index];
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const before = $('#before'), after = $('#after'), birth = $('#birth');
  const { smooth } = ShellLight;
  let started = false, settled = false, reacting = false;
  const greet = () => {
    if (!settled || reacting || reduced) return;
    reacting = true;
    after.src = hatch ? slug + '/yawn.gif' : slug + '/' + stage.form + '/wave.webp';
    setTimeout(() => { after.src = clip(index); reacting = false; }, hatch ? 2600 : 2000);
  };
  after.onclick = greet;
  after.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') greet(); };
  before.hidden = hatch;
  if (!hatch) before.src = clip(index-1);
  after.src = clip(index);
  $('#stone').innerHTML = EggArt.render(spec.egg,'egg','');
  const egg = $('#stone img');
  SHELLDEX_HATCH.prepareRoute(egg);
  const caption = (kicker,name,detail) => {
    $('small').textContent = kicker;
    $('strong').textContent = name;
    $('p').textContent = detail;
    $('#caption').style.opacity = 1;
  };
  if (hatch) caption('Hatching',spec.egg[0].toUpperCase()+spec.egg.slice(1),'');
  else caption('Level '+stage.level, spec.name, '');
  const mark = $('#mark');
  mark.src = 'icons/' + stage.form + '.svg' + (reduced ? '#still' : '');
  $('#meter').dataset.form = stage.form;
  $('#meter').hidden = hatch;
  audio.src = spec.scene + '.m4a';
  audio.loop = false;
  audio.volume = .38;
  const sound = $('#sound');
  sound.onclick = () => {
    audio.muted = !audio.muted;
    if (!audio.muted && !audio.ended) audio.play().catch(()=>{});
    sound.setAttribute('aria-pressed', String(!audio.muted));
  };
  const ready = img => img.decode?.().catch(()=>{});
  await Promise.all([ready(egg),ready(after),hatch ? null : ready(before)]);
  if (!reduced) audio.play().catch(()=>{});
  const start = performance.now();
  let done = false;
  const sky = $('#sky'), title = $('#caption');
  function draw(now) {
    const elapsed = reduced ? scene.beat + 3 : (now-start)/1000;
    const t = elapsed - scene.beat;
    if (!audio.paused) {
      if (Math.abs(audio.currentTime - elapsed) > .24 && elapsed < audio.duration) audio.currentTime = elapsed;
      audio.volume = .38 * smooth(0,.28,elapsed) * (1-smooth(hatch ? 4 : 2.66,hatch ? 4.6 : 3.15,t));
    }
    const w = innerWidth, h = innerHeight, scale = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
      canvas.width = Math.round(w*scale); canvas.height = Math.round(h*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    const unit = Math.min(w,h)/494;
    if (hatch && !done) title.style.opacity = 1-smooth(-.8, .05, t);
    if (hatch && t >= .05) sky.style.opacity = .52 + .48*smooth(.05,2.2,t);
    // The desktop nursery swaps the painted egg for a complete six-second
    // performance just before the break. Let the final landing play out.
    if (hatch && !reduced && !started && t >= -1.35) {
      started = true;
      birth.src = slug + '/hatch.gif';
      birth.hidden = false;
    }
    if (hatch && started && !settled) {
      // The PNG and full drawing use different transparent margins. Match
      // their projected bounds before moving the camera in for the landing.
      const zoom = smooth(-1.35, .18, t);
      const eggWidth = Math.min(w,h) * .495;
      const finalWidth = Math.min(w * .65, h * .38);
      birth.style.width = birth.style.height = (eggWidth + (finalWidth-eggWidth)*zoom) + 'px';
      birth.style.top = (h * (.47 - .055 * smooth(-.1,scene.land,t)) - eggWidth*.08*(1-zoom)) + 'px';
    }
    if (!settled && (reduced || t >= (hatch ? 4.6 : 0))) {
      settled = true;
      birth.hidden = true;
      after.style.visibility = 'visible';
      after.classList.add('ready');
      after.tabIndex = 0;
      after.setAttribute('role','button');
      after.setAttribute('aria-label','Greet ' + spec.name);
    }
    if (t >= (hatch && !reduced ? 3.15 : 0) && !done) {
      done = true;
      before.hidden = true;
      document.body.classList.add('revealed');
      $('#meter').hidden = true;
      caption(hatch ? 'Welcome' : stage.rarity, spec.name, hatch ? spec.greeting : 'Level ' + stage.level);
      if (hatch) {
        mark.alt = 'Welcome';
        $('small').replaceChildren(mark);
      } else $('p').prepend(mark);
    }
    if (t > 3 && !hatch) audio.pause();
    if (t >= 3) {
      ctx.clearRect(0,0,w,h);
      if (!settled || !done) requestAnimationFrame(draw);
      return;
    }
    if (hatch) {
      SHELLDEX_HATCH.paint(ctx,scene,egg,{x:w/2,y:h*.46,width:unit*256},w,h,unit,elapsed,true);
    } else {
      ctx.clearRect(0,0,w,h);
      ctx.translate(w/2,h*.415);
      ctx.scale(unit,unit);
      SHELLDEX_HATCH.paintEvolution(ctx,scene,t);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) audio.pause(); });
})();
