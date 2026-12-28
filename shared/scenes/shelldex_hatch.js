// The camera, egg, light, and companion share the timeline of a local stereo score.
const SHELLDEX_HATCH = (() => {
  // beat is seconds from the track start to the break. All cues below,
  // including the landing and knocks, are relative to that instant.
  const scenes = [
    { id: 'grove', name: 'Firefly Grove', art: 'ghostshell', color: '#8affd5', accent: '#ffed98', beat: 3.90, land: .94, jump: 64, drift: 8, draw: grove },
    { id: 'tide', name: 'Rising Tide', art: 'tide', color: '#80deff', accent: '#ccfff8', beat: 3.72, land: 1.13, jump: 96, drift: -28, draw: tide },
    { id: 'blossom', name: 'First Blossom', art: 'orbi_pink', color: '#ffabce', accent: '#ffe2b4', beat: 4.16, land: 1.04, jump: 65, drift: 53, draw: blossom },
    { id: 'stars', name: 'Starfall', art: 'lunar', color: '#c6aeff', accent: '#bbf6ff', beat: 4.34, land: 1.24, jump: 89, drift: -44, draw: stars },
    { id: 'sun', name: 'Solar Eclipse', art: 'fire', color: '#ffa45b', accent: '#fff3ac', beat: 4.55, land: 1.05, jump: 74, drift: 0, draw: sun },
  ];
  const roseScene = {
    id: 'rose', name: 'Midnight Rose', art: 'midnight_rose', color: '#f36281', accent: '#ffdb94',
    beat: 4.58, land: 1.21, jump: 68, drift: 28, draw: rose,
  };
  const art = typeof EggArt !== 'undefined' ? EggArt : require('./egg_art.js');
  const knocks = [
    { at: -2.46, force: .58, side: -1, bend: 110, duration: 1.13, seams: [6, 5] },
    { at: -1.58, force: .81, side: 1, bend: -136, duration: 1.04, seams: [2, 1] },
    { at: -1.31, force: .57, side: -1, bend: -98, duration: .85, seams: [7, 0] },
    { at: -.78, force: 1, side: 1, bend: 93, duration: .78, seams: [3, 4] },
  ];

  const tau = 2 * Math.PI;
  const { sin, cos, pow } = Math;
  const { clamp, easeOut, smooth, pulse, light, spark } =
    typeof ShellLight !== 'undefined' ? ShellLight : require('./shell_light.js');
  const mix = (a, b, f) => a + (b - a) * f;

  function ring(ctx, x, y, rx, ry, color, alpha, width = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, tau);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.globalAlpha = clamp(alpha);
    ctx.stroke();
  }

  // A tapered ribbon, with a brighter core at the travelling end.
  function trail(ctx, point, color, alpha, width = 2, count = 36) {
    if (alpha <= 0) return;
    let [x, y] = point(0);
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 1; i <= count; i++) {
      const f = i / count;
      const [nx, ny] = point(f);
      ctx.globalAlpha = clamp(alpha * f);
      ctx.lineWidth = width * f;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      x = nx;
      y = ny;
    }
  }

  // One visitor spirals in. The second answers across the heart.
  function grove(ctx, scene, t, charge) {
    const progress = smooth(knocks[0].at, -.4, t);
    const scatter = easeOut(t / 1.65);
    for (const side of [-1, 1]) {
      function path(f) {
        const a = Math.PI * (1 - f);
        const size = 10.5 + 4 * scatter + .31 * pulse(t, -.77, .18);
        return [
          side * 16 * pow(sin(a), 3) * size,
          -(13 * cos(a) - 5 * cos(2*a) - 2 * cos(3*a) - cos(4*a) + 3) * size,
        ];
      }
      const approach = f => {
        const past = t - .46 * (1 - f);
        if (past >= knocks[0].at) return path(smooth(knocks[0].at, -.4, past));
        const a = 1 - smooth(-3.75, knocks[0].at, past);
        return [side * (260 * sin(a * 4.45) * a), 147 * cos(a * 4.91)];
      };
      const [x, y] = approach(1);
      const intensity = smooth(-3.55, -2.94, t) * (1 - smooth(-.64, -.33, t));
      trail(ctx, approach, scene.accent, .84 * intensity);
      spark(ctx, x, y, 5, scene.accent, intensity);
      for (let i = 0; i < 48; i++) {
        const f = (i + .5) / 48;
        const [px, py] = path(f);
        const drift = scatter * 180 + 36 * (1 - charge);
        const alpha = smooth(f - .09, f, progress) * (1 - smooth(.22, 2.35, t)) * sin(f * Math.PI) ** .55;
        spark(ctx, px + drift * sin(6.2 * i + t * side),
          py + drift * cos(i * 57) - 155 * Math.max(0, t), 1.3 + 1.1 * sin(i * 88),
          i % 3 ? scene.accent : scene.color, alpha * (.72 + .28 * sin(i + t * 4)));
      }
    }
  }

  // The first drop touches the crown on the first knock. A pair of jets
  // lifts out of the pool, then breaks into ballistic beads at release.
  function tide(ctx, scene, t, charge) {
    const drop = clamp((t + 3.19) / .73);
    if (drop < 1) {
      const y = mix(-348, -78, drop * drop);
      trail(ctx, f => [0, y - (1 - f) * 73 * drop], scene.accent, drop, 3);
      ring(ctx, 0, y, 6, 8, scene.color, drop);
      spark(ctx, 0, y - 3, 5, scene.accent, drop);
    }
    const fade = smooth(-3.23, -2.49, t) * (1 - smooth(.48, 1.65, t));
    ctx.save();
    ctx.scale(1, .135);
    light(ctx, 0, 738, 275, scene.color, fade * .6);
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const f = ((t + 4) * .54 + i / 5) % 1;
      const radius = 38 + f * (225 + charge * 98);
      ring(ctx, 0, 101, radius, radius * .14, scene.color, fade * sin(Math.PI * f) * .67, 1.85 - f);
    }
    for (const side of [-1, 1]) {
      const jet = f => {
        const a = charge * f;
        return [side * (245 - 180 * a + 42 * sin(a * 4.34 + t)), 97 - 242 * sin(2.12 * a)];
      };
      const time = Math.max(t, 0);
      trail(ctx, jet, scene.color, charge * .68 * (1 - smooth(-.14, .17, t)), 3);
      for (let i = 0; i < 38; i++) {
        const [baseX, baseY] = jet(i / 37);
        const x = baseX + side * (16 * sin(i + t) + time * (i % 9) * 47 + 24 * sin(i * 12));
        const y = baseY + 22 * cos(i * 7.7) * charge - (190 + i % 5 * 70) * time + 566 * time * time;
        const r = 1.5 + i * 23 % 9;
        const opacity = fade * (.29 + .5 * charge) * (1 - smooth(.22, 1.27, t));
        ring(ctx, x, y, r, r, scene.color, opacity * .76);
        spark(ctx, x - .46 * r, y - .62 * r, .36 * r, scene.accent, opacity);
      }
    }
  }

  // Silk filaments catch up to the petals and trace a five-lobed blossom.
  function blossom(ctx, scene, t, charge) {
    const open = easeOut(t * 1.54);
    const turn = (1 - charge) * 4.2 + open * 1.36;
    const fade = smooth(-3.46, -2.34, t) * (1 - smooth(.21, 1, t));
    const radius = a => 151 - 34 * cos(5 * a) + (1 - charge) * 146 + open * 145;
    for (let i = 0; i < 5; i++) {
      const curl = f => {
        const a = (i + f) * tau / 5 - Math.PI / 10;
        const r = radius(a);
        return [cos(a + turn) * r, sin(a + turn) * r];
      };
      trail(ctx, curl, scene.accent, fade * .81, 1.65);
      spark(ctx, ...curl(1), 5, scene.color, fade);
    }
    for (let i = 0; i < 88; i++) {
      const a = i * 2.4;
      const r = radius(a) + (1 - charge) * (i * 53 % 244 - 66) + open * (i * 173 % 315 - 109);
      const y = sin(a + turn) * r + pow(Math.max(t, 0), 2) * 92;
      ctx.save();
      ctx.translate(cos(a + turn) * r, y);
      ctx.rotate(a + turn + .65 + t * (1 + i % 3));
      const size = .35 + i % 7 * .15 + open * (i % 6 ? .1 : 1.24);
      ctx.scale(size, size * (.13 + Math.abs(cos(t * 3 + i))));
      ctx.fillStyle = i % 2 ? scene.color : '#ffebe1';
      ctx.globalAlpha = smooth(-3.71, -2.32, t) * (.49 + .45 * charge) * (1 - smooth(.4, 2.53, t));
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.bezierCurveTo(-2, -7, 10, -8, 9, -2);
      ctx.lineTo(6, 0);
      ctx.bezierCurveTo(12, 5, 3, 10, -10, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.quadraticCurveTo(0, -1.5, 7, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  // A filigree rose opens in three rings. Each petal leaves on its own
  // trajectory, with the furthest layer nearly edge-on to the camera.
  function rose(ctx, scene, t, charge) {
    const unfurl = easeOut(t / 1.65);
    const fade = smooth(-3.78, -2, t) * (1 - smooth(.05, .72, t));
    const angle = .42 * (1 - charge) - unfurl * .74;
    for (let row = 0; row < 3; row++) {
      const count = 5 + row * 3;
      const r = 124 + 36 * row + 68 * (1 - charge) + 230 * unfurl;
      for (let j = 0; j < count; j++) {
        ctx.save();
        ctx.rotate(tau * (j + .42 * row) / count + angle);
        ctx.globalAlpha = fade * (.73 - row * .16);
        ctx.strokeStyle = row === 0 ? scene.accent : scene.color;
        ctx.lineWidth = 1.16;
        ctx.beginPath();
        ctx.moveTo(-.44 * r, -.56 * r);
        ctx.bezierCurveTo(-.21 * r, -1.08 * r, .15 * r, -1.09 * r, .47 * r, -.69 * r);
        ctx.stroke();
        spark(ctx, .02 * r, -.957 * r, 2.3 + .8 * row, scene.accent, fade * .85);
        ctx.restore();
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 51; i++) {
      const a = i * 2.4 + angle + t * (.18 + .03 * (i % 6));
      const r = 128 + i * 53 % 262 - 42 * charge + unfurl * (i * 51 % 155);
      const fall = Math.max(t, 0);
      ctx.save();
      ctx.translate(cos(a) * r + sin(fall * 4 + i) * 13, sin(a) * r * .78 + fall * fall * (40 + i % 8 * 8));
      ctx.rotate(a + t * (i % 5 + 1));
      const size = .42 + i % 6 * .14 + (i % 7 ? 0 : .8 * unfurl);
      ctx.scale(size, size * (.12 + Math.abs(cos(i + t * 3))));
      ctx.globalAlpha = smooth(-3.5, -1.6, t) * (1 - smooth(1.2, 2.58, t)) * .92;
      const g = ctx.createLinearGradient(-9, 0, 8, 4);
      g.addColorStop(0, '#ffb38d');
      g.addColorStop(.35, '#e63159');
      g.addColorStop(1, '#640522');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.bezierCurveTo(-8, -12, 9, -8, 11, 3);
      ctx.quadraticCurveTo(1, 9, -9, -2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // The eight glass notes pin a constellation to the sky. After the pause
  // the very same points streak diagonally across the opening sky.
  function stars(ctx, scene, t, charge) {
    const notes = [-3.29, -2.91, -2.54, -2.26, -1.95, -1.59, -1.27, -1.06];
    const point = i => {
      const a = i * tau / 8 - Math.PI / 2 + (charge - 1) * .93;
      const r = (i % 2 ? 109 : 207) + easeOut(t) * 126;
      return [cos(a) * r, sin(a) * r * .96];
    };
    for (let i = 0; i < notes.length; i++) {
      const [x, y] = point(i);
      const [nx, ny] = point(i + 1);
      const birth = notes[i];
      const f = smooth(birth, notes[i + 1] || -.58, t);
      const fade = smooth(birth - .12, birth, t) * (1 - smooth(.06, .46, t));
      ctx.strokeStyle = scene.accent;
      ctx.globalAlpha = fade * .7;
      ctx.lineWidth = 1.24;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(mix(x, nx, f), mix(y, ny, f));
      ctx.stroke();
      ring(ctx, x, y, 24 * f, 24 * f, scene.color, fade * (1 - f));
      spark(ctx, x, y, 4 + 8 * pulse(t, birth, .12), scene.color, fade);
    }
    for (let i = 0; i < 13; i++) {
      const f = (t - i * .089) / .84;
      if (f <= 0 || f >= 1) continue;
      const [x, y] = point(i);
      const track = p => {
        const a = clamp(f - .41 + p * .41);
        return [x - a * a * 688, y + a * a * 385 - 210 * sin(a * 2.5)];
      };
      trail(ctx, track, scene.accent, sin(f * Math.PI), 2.8);
      spark(ctx, ...track(1), 6, scene.accent, sin(f * Math.PI));
    }
  }

  function sun(ctx, scene, t, charge) {
    const open = easeOut(t);
    const r = 102 + 46 * charge + open * 194;
    const fade = (1 - smooth(.07, 1.24, t)) * smooth(-3.79, -2.55, t);
    const totality = smooth(-1.81, -.36, t);
    light(ctx, 0, 0, r * 2.5, scene.color, fade * .73);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#ffcf7b';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.fill();
    ctx.fillStyle = '#110914';
    ctx.beginPath();
    ctx.arc(-.96 * r * (1 - totality), 0, r, 0, tau);
    ctx.fill();
    ring(ctx, 0, 0, r, r, scene.accent, fade, 2);
    for (let i = 0; i < 240; i++) {
      const a = i * tau / 240 + t * .033;
      const flicker = .55 + .43 * sin(i * 93.83 + t * 2);
      const len = r + 6 + flicker * (i % 12 === 0 ? 127 : 21) * charge;
      ctx.globalAlpha = fade * (.29 + .45 * flicker);
      ctx.strokeStyle = scene.color;
      ctx.lineWidth = i % 12 ? 1.05 : .85;
      ctx.beginPath();
      ctx.moveTo(cos(a) * r, sin(a) * r);
      ctx.lineTo(cos(a) * len, sin(a) * len);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    const a = -.16 - charge * 1.41;
    light(ctx, cos(a) * r, sin(a) * r, 92, scene.color, fade);
    spark(ctx, cos(a) * r, sin(a) * r, 14, scene.accent, fade);
  }

  // The fracture paths share edges. Each pair encloses a real piece of the
  // original 256px egg, which has its visual center at (128, 141).
  let fracture, eggOutline;
  function makeFracture() {
    const seams = art.cuts.map(points => {
      const path = new Path2D();
      for (const [x, y] of points) path.lineTo(x, y);
      return { path, points };
    });
    const shards = seams.map(({ path, points }, i) => {
      const clip = new Path2D(path);
      const next = seams[(i + 1) % seams.length];
      for (const [x, y] of next.points.slice().reverse()) clip.lineTo(x, y);
      clip.closePath();
      const [x, y] = points.at(-1);
      const [nx, ny] = next.points.at(-1);
      return { clip, angle: Math.atan2(y + ny, x + nx) };
    });
    return { seams, shards };
  }

  // Let the prelude pick up the card's glint and follow its painted contour.
  // Measure each path once, outside the frame loop.
  const routes = new Map();
  function prepareRoute(egg) {
    const key = egg.parentElement.dataset.stone;
    if (routes.has(key)) return;
    const line = egg.parentElement.querySelector('.egg-inlay');
    routes.set(key, { path: new Path2D(line.getAttribute('d')), length: line.getTotalLength() });
  }

  function illuminate(ctx, key, t) {
    if (t > -3.57 && t < -2.12) {
      const { path, length } = routes.get(key);
      const progress = smooth(-3.57, -2.12, t);
      ctx.save();
      ctx.globalAlpha = sin(progress * Math.PI);
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#fffde7';
      ctx.shadowColor = '#ffe282';
      ctx.shadowBlur = 7;
      ctx.setLineDash([length * .14, length * 1.1]);
      ctx.lineDashOffset = length * (.14 - 1.14 * progress);
      ctx.stroke(path);
      ctx.restore();
    }
  }

  // Follow the four knocks in the score. The head reaches the shell on
  // the knock, then the rest of the strand drains into the same spot.
  function drawCurrent(ctx, scene, dt, { side, bend, duration, force }) {
    const head = 1 + dt / duration;
    const tail = .53;
    if (head <= 0 || head >= 1 + tail) return;
    const strength = smooth(0, .24, head) * (1 - smooth(1, 1 + tail, head)) * force;
    const point = (f, offset = 0) => {
      const r = mix(1 - head + tail, Math.max(0, 1 - head), f);
      const x = side * (50 + 510 * r + 30 * sin(6 * r));
      const y = bend * (.18 + sin(r * 6.6) - .6 * r) + offset * sin(r * 9) * sin(f * Math.PI);
      return [x, y];
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    trail(ctx, f => point(f, 29), scene.color, .46 * strength, 1.35);
    trail(ctx, f => point(f, -17), scene.accent, .29 * strength, 1.1);
    trail(ctx, point, scene.color, .12 * strength, 10);
    trail(ctx, point, scene.accent, .9 * strength, 2);
    for (let j = 0; j < 9; j++) {
      const f = 1 - j / 10;
      const [x, y] = point(f, 24 * sin(j * 23));
      spark(ctx, x, y, j ? 1 + j % 3 : 5, scene.accent, strength * f);
    }
    const [x, y] = point(1);
    light(ctx, x, y, 72 + 54 * pulse(dt, 0, .12), scene.color, .82 * strength);
    ctx.restore();
  }

  function drawSeams(ctx, scene, seams, t, pressure, release) {
    // Dim the enamel during the silence so even a pale egg reads in silhouette.
    ctx.globalAlpha = .37 * pressure * (1 - release);
    ctx.fillStyle = '#110b20';
    ctx.fillRect(-56, -72, 112, 142);
    let heat = .52 * pulse(t, -.54, .102) + release;
    // Carry the light from the rim to the shared root of the two new cracks.
    for (const { at, side, bend, force } of knocks) {
      const dt = t - at;
      heat += force * pulse(dt, .074, .115) * smooth(0, .055, dt);
      if (dt < -.06 || dt >= .15) continue;
      const f = smooth(0, .15, dt);
      light(ctx, mix(50 * side, -6, f), mix(.18 * bend, 6, f), 43, '#fffdec',
        force * smooth(-.06, 0, dt) * (1 - f));
    }
    light(ctx, -6, 6, 104, scene.accent, heat * .65);
    ctx.strokeStyle = '#fffde4';
    ctx.lineJoin = 'round';
    ctx.shadowColor = scene.accent;
    ctx.shadowBlur = 7;
    ctx.globalAlpha = clamp(.45 + .4 * pressure + .5 * heat);
    ctx.lineWidth = .9 + .45 * pressure + 1.6 * heat;
    for (const knock of knocks) {
      knock.seams.forEach((index, branch) => {
        const start = knock.at + .065 + branch * .07;
        if (t <= start) return;
        ctx.setLineDash([smooth(start, start + .19, t) * 98, 200]);
        ctx.stroke(seams[index].path);
      });
    }
    light(ctx, -6, 6, 17 + heat * 30, '#fffde4', .2 * pressure + heat);
  }

  // The impact travels away from the contact point, then damps out. Small
  // secondary hits open the fault lines before the pieces separate.
  function drawEgg(ctx, egg, scene, t, size, release) {
    if (t > 1.27 || !egg.naturalWidth) return;
    const key = egg.parentElement.dataset.stone;
    const { seams, shards } = fracture ??= makeFracture();
    let kick = 0, rock = 0;
    for (const knock of knocks) {
      const dt = t - knock.at;
      if (t < 0) drawCurrent(ctx, scene, dt, knock);
      if (dt < 0) continue;
      const force = knock.force * Math.exp(-dt * 6.2);
      kick += force * sin(dt * 20);
      rock += knock.side * force * sin(dt * 27);
    }
    // Move closer through the double knock, then hold the intact shell
    // in the quiet of the score. Give the framing back to the break at zero.
    const close = smooth(knocks[0].at, -.46, t) * (1 - release);
    const pressure = smooth(-.72, -.38, t);
    const held = pressure * (1 - release);
    kick *= 1 - held;
    rock *= 1 - held;
    const scale = size * (1 + .065 * kick - .083 * pressure) * (1 + .22 * close);
    ctx.save();
    ctx.translate(0, -18 * kick + 8 * pressure);
    ctx.scale(scale, scale);
    ctx.rotate(.033 * sin(t * 4.3) * (1 - pressure) + rock * (.21 - .11 * close));
    ctx.globalAlpha = 1;
    if (t < -.12) ctx.drawImage(egg, ...art.frame);
    else {
      // The crown opens a fraction earlier. Each fragment spins around
      // its own centre, then accelerates downwards through the light.
      const open = smooth(-.12, 0, t);
      light(ctx, 0, 0, 124, scene.accent, open);
      for (let i = 0; i < shards.length; i++) {
        const { clip, angle } = shards[i];
        const dt = Math.max(0, t - .036 * sin(angle) - (i % 4) * .017);
        const speed = 256 + (i * 83 % 198);
        const turn = (i % 2 ? 1 : -1) * (1.9 + .37 * i);
        const distance = 34 + open * (i % 3 + 2) + dt * speed;
        ctx.save();
        ctx.translate(cos(angle) * distance, sin(angle) * distance - 189 * dt + 533 * dt * dt);
        ctx.rotate(dt * turn);
        ctx.scale(cos(turn * dt * 1.6), 1);
        ctx.translate(-cos(angle) * 34, -sin(angle) * 34);
        ctx.clip(clip);
        ctx.globalAlpha = 1 - smooth(.09, .79 + i * .043, dt);
        ctx.drawImage(egg, ...art.frame);
        ctx.restore();
      }
    }
    if (t < 0) {
      eggOutline ??= new Path2D('M0-71C-26-71-55-20-55 13C-55 45-33 69 0 69S55 45 55 13C55-20 26-71 0-71Z');
      ctx.clip(eggOutline);
      illuminate(ctx, key, t);
      drawSeams(ctx, scene, seams, t, pressure, release);
    }
    ctx.restore();
  }

  function breakLight(ctx, scene, t) {
    if (t < -.12 || t > 1.29) return;
    const flare = smooth(-.12, .065, t) * (1 - smooth(.07, .8, t));
    const burst = easeOut(t / 1.1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 72; i++) {
      const a = i * 2.4;
      const r = 26 + (i * 39 % 264 + 116) * burst;
      ctx.globalAlpha = flare * .36 * (1 - burst);
      ctx.fillStyle = i % 2 ? scene.accent : scene.color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cos(a - .026) * r, sin(a - .026) * r);
      ctx.lineTo(cos(a + .026) * r, sin(a + .026) * r);
      ctx.fill();
      spark(ctx, cos(a) * r, sin(a) * r, 2 + (i % 5), scene.accent, flare * .79);
    }
    light(ctx, 0, 0, 138 + 390 * burst, scene.color, flare);
    light(ctx, 0, 0, 112 + 92 * burst, '#fffadb', flare);
    ctx.scale(1, .023);
    light(ctx, 0, 0, 680, '#fffad8', flare);
    ctx.restore();
  }

  // The little landing is answered by two travelling waves on the island.
  function landing(ctx, scene, t) {
    const time = t - scene.land;
    if (time < 0 || time > 1.26) return;
    ctx.save();
    ctx.translate(0, 61);
    ctx.globalCompositeOperation = 'lighter';
    for (const delay of [0, .138]) {
      const f = clamp((time - delay) / .94);
      const r = 12 + easeOut(f) * 134;
      ring(ctx, 0, 0, r, r * .176, scene.accent, (1 - f) * sin(f * Math.PI) * 1.43, 2.1 - f);
    }
    // Light individual grains along the ripple as it passes them. Starting
    // every spark at the feet would burn two bright holes into the floor.
    light(ctx, 0, 0, 88, scene.color, .58 * pulse(time, .06, .095));
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4;
      const delay = (i * 17 % 29) * .009;
      const f = (time - delay) / (.46 + i % 6 * .108);
      if (f <= 0 || f >= 1) continue;
      const r = 12 + 134 * easeOut(delay / .94) + (i * 41 % 64 + 9) * easeOut(f);
      const x = cos(a) * r;
      const y = sin(a) * r * .176 - (i * 29 % 86 + 20) * 4 * f * (1 - f);
      const alpha = smooth(0, .08, f) * (1 - smooth(.17, .93, f));
      spark(ctx, x, y, 1.35 + .45 * (i % 5), i % 3 ? scene.accent : scene.color, alpha);
    }
    ctx.restore();
  }

  function paint(ctx, scene, egg, source, width, height, unit, elapsed, hasShellClip) {
    const t = elapsed - scene.beat;
    const entrance = smooth(0, 1.12, elapsed);
    const charge = smooth(.72, scene.beat - .34, elapsed);
    const still = smooth(-.52, -.26, t) * (1 - smooth(-.08, .12, t));
    const release = smooth(-.135, 0, t);
    const gather = smooth(-1.2, -.35, t) * (1 - release);
    const hush = still * (1 - release);
    const lift = smooth(.04, scene.land, t);
    const x = mix(source.x, width / 2, entrance);
    const y = mix(source.y, height * mix(.47, .34, lift), entrance);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);

    const haze = entrance * (1 - .93 * still);
    const push = 1 + charge * .123 - easeOut(t / .79) * .123;
    light(ctx, 0, 0, 272 + 76 * charge, scene.color, haze * (.23 + .13 * charge));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (t < 2.6) {
      ctx.save();
      ctx.scale(push, push);
      scene.draw(ctx, scene, t, charge);
      ctx.restore();
    }
    // Pull the loose particles across the scene in an arc on the last knock.
    for (let i = 0; i < 78; i++) {
      const a = i * 2.4 + gather * .82 + Math.min(t, 0) * (.14 + i % 5 * .07);
      const radius = 119 + (i * 83 % 552) * (1 - charge * .85 + 1.2 * easeOut(t / 1.52));
      const r = mix(radius, 24, gather);
      const dy = sin(a) * r * .74;
      const fade = 1 - smooth(.55, 1.85, t) * (.46 + .54 * smooth(94, 181, dy));
      const alpha = (.5 + .44 * sin(i * 18 + elapsed * 2)) * haze * fade;
      spark(ctx, cos(a) * r, dy, 1 + i % 5 * .35, scene.accent, alpha);
    }
    ctx.restore();
    ctx.save();
    if (hush) {
      ctx.fillStyle = '#030511';
      ctx.globalAlpha = .74 * hush;
      ctx.fillRect(-x / unit, -y / unit, width / unit, height / unit);
    }
    ctx.translate(0, -31 * sin(entrance * Math.PI) + (1 - charge) * sin(elapsed * 4) * 4);
    if (!hasShellClip || t < -1.35) {
      drawEgg(ctx, egg, scene, t, mix(source.width / (unit * 256), push, entrance), release);
    }
    ctx.restore();
    breakLight(ctx, scene, t);
    landing(ctx, scene, t);
    ctx.restore();
  }

  // The score keeps its place while muted. An explicit greeting has its
  // own short answer so it never seeks or restarts the full score.
  const soundButton = `<button type="button" id="btnHatchSound" aria-label="Hatch sound">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none"
            stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" data-shell-icon="speaker">
            <path d="M3 9h4l5-4v14l-5-4H3Z"/>
            <path class="hatch-on" d="M16 9a4.5 4.5 0 0 1 0 6M19 6a8.5 8.5 0 0 1 0 12"/>
            <path class="hatch-off" d="m16 10 5 5m0-5-5 5"/>
          </svg>
        </button>`;

  function soundtrack(dialog, quiet) {
    const audio = dialog.querySelector('audio');
    const reply = document.createElement('audio');
    reply.preload = 'none';
    reply.className = 'hatch-reply';
    dialog.append(reply);
    const button = dialog.querySelector('#btnHatchSound');
    const key = 'ghostshell_hatch_muted';
    let muted = false;
    let latency = 0;
    try { muted = localStorage.getItem(key) === '1'; } catch { /* private session */ }

    function sync() {
      const locked = quiet();
      if (button.disabled === locked && button.getAttribute('aria-pressed') === String(!muted && !locked)) return;
      audio.muted = reply.muted = locked || muted;
      button.disabled = locked;
      button.setAttribute('aria-pressed', String(!audio.muted));
      button.title = locked ? 'Silenced by your quiet settings' : audio.muted ? 'Turn on hatch sound' : 'Mute hatch sound';
    }
    button.addEventListener('click', () => {
      muted = !muted;
      try { localStorage.setItem(key, muted ? '1' : '0'); } catch { /* in-memory preference */ }
      sync();
    });

    return {
      sync,
      greet(shell) {
        sync();
        if (reply.muted || button.hidden) return;
        reply.src = `assets/shelldex/hatch/hello-${shell.assetDir}.ogg`;
        reply.play().catch(() => { /* The visual greeting works independently. */ });
      },
      play(scene) {
        reply.pause();
        latency = 0;
        sync();
        button.hidden = false;
        audio.src = `assets/shelldex/hatch/${scene.id}.ogg`;
        audio.play().catch(error => {
          // A fast replay or Skip can interrupt a pending play().
          if (error.name !== 'AbortError') button.hidden = true;
        });
      },
      time(seconds) {
        // Absorb decoder startup time during the initial camera move.
        // Keep the picture moving even when playback is unavailable.
        if (seconds < 1.12 && audio.currentTime > 0 && !audio.paused) {
          latency = Math.min(.35, seconds - audio.currentTime);
        }
        const position = seconds - latency * smooth(.08, 1.12, seconds);
        if (!audio.paused && !audio.seeking && audio.readyState >= 2 && position - audio.currentTime > .25) {
          audio.currentTime = position;
        }
        return position;
      },
      stop() { audio.pause(); reply.pause(); },
    };
  }

  function open(dialog, egg, shell, opening, motion, dismiss, quiet, recipe, replayAnchor) {
    const yor = shell.id === 'yor_plugsuit_hd_shimeji' || shell.id === 'yor_thorn_dress_hd_shimeji';
    const program = yor ? [...scenes, roseScene] : scenes.map(scene =>
      scene.id === recipe?.scene && recipe.islandArt
        ? { ...scene, art: recipe.islandArt, name: recipe.sceneName || scene.name }
        : scene);
    const find = selector => dialog.querySelector(selector);
    const canvas = find('canvas');
    const ctx = canvas.getContext('2d');
    const night = find('.hatch-night');
    const sky = find('.hatch-sky');
    const horizon = find('.hatch-horizon');
    const music = soundtrack(dialog, quiet);
    const island = find('.hatch-island');
    const friend = find('.hatch-friend');
    const sprite = find('.hatch-idle');
    const restUrl = sprite.getAttribute('src');
    const growing = replayAnchor ? { form: 'baby' } : globalThis.Growth?.get(shell);
    const nursery = ['nightbud', 'snowdrop'].includes(dialog.dataset.egg) &&
      shell.capabilities?.clips?.hatch && shell.capabilities?.clips?.evolve;
    // A growing shell settles at its saved age. Manual forms retain their original hatch.
    let currentClip, take = 0, settleTimer;
    function performClip(key) {
      if (currentClip === key) return;
      currentClip = key;
      clearTimeout(settleTimer);
      if (key === 'idle') {
        sprite.src = restUrl;
        return;
      }
      const gif = shell.capabilities.clips[key];
      if (!gif) return;
      const file = shell.capabilities.motion?.forms?.[growing?.form]?.[gif] ||
        shell.capabilities.motion?.alternates?.[gif] || gif;
      sprite.src = restUrl.slice(0, restUrl.lastIndexOf('/') + 1) + file + '?take=' + (++take);
      if (key !== 'hatch') {
        settleTimer = setTimeout(() => performClip('idle'), shell.capabilities.motion?.durations?.[gif] || 6000);
      }
    }
    const greet = find('#btnHatchGreet');
    const flip = find('.hatch-flip');
    const shadow = find('.hatch-shadow');
    let actor;
    let repeatAt = null;
    const skip = find('#btnRevealSkip');
    const result = find('.hatch-result');
    const replays = find('.hatch-replays');
    const print = find('.hatch-print');
    const portrait = print.querySelector('.dex-card-sprite-box');
    print.style.setProperty('--scene', print.querySelector('.dex-print').style.getPropertyValue('--scene'));
    // Reuse the performing sprite. A second idle here would restart the GIF
    // and cover the greeting that lands on the card.
    portrait.replaceChildren();
    const done = find('#btnRevealContinue');
    if (egg && ctx) prepareRoute(egg);
    const rect = (replayAnchor || egg?.closest('.egg-stone') || egg)?.getBoundingClientRect();
    let scene, origin, width, height, unit, start, frame;
    let elapsed = 0;

    function resize() {
      width = dialog.clientWidth;
      height = dialog.clientHeight;
      unit = Math.min(height / 780, width / 740, 1.25);
      const dpr = Math.min(window.devicePixelRatio, 2, 2400 / Math.max(width, height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      dialog.style.setProperty('--unit', unit + 'px');
    }

    // Sample the fixed viewport, never a moving sprite edge. CSS settles
    // the three depths after the last event without keeping the score alive.
    let lookFrame = 0;
    let lookX = 0, lookY = 0;
    function resetLook() {
      cancelAnimationFrame(lookFrame);
      lookFrame = 0;
      dialog.style.removeProperty('--look-x');
      dialog.style.removeProperty('--look-y');
    }
    dialog.addEventListener('pointermove', event => {
      if (greet.disabled || event.pointerType === 'touch' || dialog.classList.contains('is-instant')) return;
      lookX = (event.clientX - width * .5) / (295 * unit);
      lookY = (event.clientY - height * .34) / (215 * unit);
      if (lookFrame) return;
      lookFrame = requestAnimationFrame(() => {
        lookFrame = 0;
        const weight = 1 - smooth(.8, 1.46, Math.hypot(lookX, lookY));
        dialog.style.setProperty('--look-x', (lookX * weight).toFixed(3));
        dialog.style.setProperty('--look-y', (lookY * weight).toFixed(3));
      });
    });
    dialog.addEventListener('pointerleave', resetLook);
    dialog.addEventListener('pointercancel', resetLook);

    function showResult() {
      if (!result.inert) return;
      // Match the moving character before the frame appears. Measure once,
      // while the print is laid out but still hidden and centered.
      if (!dialog.classList.contains('is-instant')) {
        const from = friend.getBoundingClientRect();
        const to = portrait.getBoundingClientRect();
        const card = print.getBoundingClientRect();
        const scale = from.width / to.width;
        const center = card.top + card.height / 2;
        const y = from.top + from.height / 2 - center - (to.top + to.height / 2 - center) * scale;
        print.style.setProperty('--arrival-y', y + 'px');
        print.style.setProperty('--arrival-scale', scale);
      }
      result.inert = false;
      portrait.append(friend);
      dialog.classList.add('has-card');
      dialog.setAttribute('aria-labelledby', 'hatchName');
      skip.hidden = true;
      done.focus({ preventScroll: true });
    }

    function draw(now = performance.now(), repaint = true) {
      const t = elapsed - scene.beat;
      const floating = shell.id === 'antigravity_shimeji';
      const spring = shell.id === 'orbi_pink_shimeji';
      const flight = clamp((t - .075) / (scene.land - .075));
      const sinceLanding = t - scene.land;
      const arrive = smooth(.13, 1, flight);
      const reveal = smooth(.04, scene.land + .37, t);
      night.style.opacity = origin ? smooth(0, .68, elapsed) : 1;
      sky.style.opacity = .18 * smooth(.28, 1.62, elapsed) * (1 - smooth(-1.05, -.38, t)) + reveal * .78;
      sky.style.transform = `scale(${1.15 - .15 * arrive})`;
      horizon.style.opacity = smooth(.4, scene.land + .4, t);
      const travel = easeOut((t - .12) / 3.78);
      const glide = scene.id === 'tide' ? -134 * travel : 0;
      horizon.style.transform = `translate(${glide * unit}px, ${(1 - travel) * 54 * unit}px)`;
      // Let the face clear the backlight before the island rises into focus.
      island.style.opacity = smooth(.24, .94, flight);
      island.style.transform = `translateY(${(116 * (1 - arrive) + 4 * pulse(sinceLanding, .06, .08)) * unit}px) scale(${.84 + .16 * arrive})`;
      if (repaint && ctx && egg) paint(ctx, scene, egg, origin || { x: width / 2, y: height * .47, width: 132 * unit },
        width, height, unit, elapsed, nursery);

      if (nursery) {
        const instant = dialog.classList.contains('is-instant');
        const emerged = t >= 3.15;
        const nurseryLift = smooth(-.1, scene.land, t);
        friend.style.opacity = t < -1.35 ? 0 : 1;
        friend.style.transform = emerged ? 'none' :
          `translateY(${.13 * height * (1 - nurseryLift)}px) scale(${1.08 + .24 * Math.sin(Math.PI * nurseryLift)})`;
        shadow.style.opacity = smooth(.3, 1, nurseryLift);
        if (instant) performClip('idle');
        else if (!emerged && t >= -1.35) performClip('hatch');
        else if (emerged && result.inert) performClip(growing ? 'idle' : 'evolve');
        greet.disabled = !!motion?.matches || (!instant && t < 4.76);
        if (emerged) showResult();
        return;
      }

      const recognition = actor?.recognition ?? .46;
      const greeting = repeatAt == null ? sinceLanding - recognition : (now - repeatAt) / 1000;
      const path = 4 * flight * (1 - flight);
      const arc = floating ? path * (1 + .32 * (1 - path)) : yor ? path * .75 : path;
      const drift = scene.id === 'blossom' ? sin(tau * flight) * Math.sqrt(path) : path;
      // Move the performer from the opening to the island. From contact
      // onwards the action frames alone control the pose and the footwork.
      const rise = .13 * height * pow(1 - flight, 3) - scene.jump * arc * unit;
      const scale = .3 + .7 * easeOut(flight * 1.78);
      friend.style.opacity = smooth(.08, .27, t);
      friend.style.transform = flight < 1
        ? `translate(${scene.drift * drift * unit}px, ${rise}px) scale(${scale})` : 'none';
      // Orbi has its own contact shadow painted into the landing frames.
      shadow.style.opacity = spring ? 0 : smooth(.35, 1, flight);

      // Resolve the backlit outline into the real pose at the apex.
      const lit = smooth(.13, .52, flight);
      const rim = 1 - smooth(.4, .86, flight);
      friend.style.filter = rim > 0
        ? `brightness(${.13 + .87 * lit}) drop-shadow(0 0 12px rgb(255 250 228 / ${.85 * rim}))` : '';
      if (t <= .07 || greeting >= ShellGreeting.duration) actor?.reset();
      else if (greeting < 0) actor?.enter(flight, sinceLanding, scene.id);
      else actor?.greet(greeting, repeatAt != null);
      // Keep keyboard focus on the character while a requested greeting plays.
      greet.disabled = !!motion?.matches || (repeatAt == null && greeting < ShellGreeting.duration);
      // Hold the greeting on the island before bringing the card forward.
      if (greeting >= .6) showResult();
    }

    function tick(now) {
      if (!dialog.isConnected || !dialog.open) return music.stop();
      music.sync();
      const end = scene.beat + 4.9;
      const running = elapsed < end;
      if (running) elapsed = Math.min(end, Math.max(elapsed, music.time((now - start) / 1000)));
      draw(now, running);
      if (elapsed < end || (repeatAt != null && now - repeatAt < ShellGreeting.duration * 1000)) frame = requestAnimationFrame(tick);
    }

    function finish() {
      resetLook();
      cancelAnimationFrame(frame);
      music.stop();
      repeatAt = null;
      dialog.classList.add('is-instant');
      elapsed = scene.beat + 4.9;
      draw();
    }

    // Keep the button stationary and let CSS reverse an in-flight turn.
    function turn(back) {
      flip.setAttribute('aria-pressed', String(back));
      flip.setAttribute('aria-label', back ? 'Show card front' : 'Show card back');
    }
    flip.addEventListener('click', () => turn(flip.getAttribute('aria-pressed') !== 'true'));

    function play(i, first = false) {
      resetLook();
      if (nursery) performClip('idle');
      cancelAnimationFrame(frame);
      repeatAt = null;
      dialog.classList.remove('has-card');
      result.inert = true;
      turn(false);
      dialog.insertBefore(friend, find('audio'));
      actor?.reset();
      scene = program[i];
      origin = first && rect?.width ? {
        x: rect.left + rect.width * .5, y: rect.top + rect.height * .55, width: rect.width,
      } : null;
      dialog.dataset.scene = scene.id;
      const skyFile = scene.art === 'orbi_pink' ? scene.art : 'depth/' + scene.art + '-sky';
      dialog.style.setProperty('--hatch-light', scene.color);
      dialog.style.setProperty('--hatch-art', `url('../../../../shared/scenes/still-worlds/${skyFile}.webp')`);
      island.style.backgroundImage = `url('../../../shared/scenes/still-worlds/islands/${scene.art}.webp')`;
      replays.querySelectorAll('button').forEach((button, pos) => {
        button.setAttribute('aria-pressed', String(i === pos));
      });
      if (motion?.matches || !ctx || !egg) return finish();
      actor ??= ShellGreeting.prepare(find('.hatch-idle'), shell, { entrance: true });
      music.play(scene);
      dialog.classList.remove('is-instant');
      dialog.removeAttribute('aria-labelledby');
      skip.hidden = false;
      skip.focus({ preventScroll: true });
      elapsed = 0;
      start = performance.now();
      draw();
      frame = requestAnimationFrame(tick);
    }

    replays.textContent = 'Replay';
    program.forEach(({ name, art }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = name;
      button.setAttribute('aria-label', 'Replay ' + name);
      button.style.setProperty('--preview', `url('../../../../shared/scenes/still-worlds/${art}.webp')`);
      button.addEventListener('click', () => play(i));
      replays.append(button);
    });
    greet.addEventListener('click', () => {
      if (greet.disabled || motion?.matches) return;
      turn(false);
      if (nursery) return performClip('yawn');
      if (repeatAt != null && performance.now() - repeatAt < ShellGreeting.duration * 1000) return;
      cancelAnimationFrame(frame);
      repeatAt = performance.now();
      music.greet(shell);
      frame = requestAnimationFrame(tick);
    });
    skip.addEventListener('click', finish);
    dialog.addEventListener('cancel', e => {
      e.preventDefault();
      if (result.inert) finish();
      else dismiss();
    });
    dialog.showModal();
    resize();
    play(Math.max(0, program.findIndex(scene => scene.id === opening)), true);
    const observer = new ResizeObserver(() => {
      if (width !== dialog.clientWidth || height !== dialog.clientHeight) {
        resize();
        draw();
      }
    });
    observer.observe(dialog);
    const hide = () => { if (document.hidden) finish(); };
    document.addEventListener('visibilitychange', hide);
    // A queued switch back to full motion can arrive after play() has started.
    const reduce = () => { if (motion.matches) finish(); };
    motion?.addEventListener('change', reduce);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(lookFrame);
      observer.disconnect();
      clearTimeout(settleTimer);
      actor?.dispose();
      music.stop();
      document.removeEventListener('visibilitychange', hide);
      motion?.removeEventListener('change', reduce);
      dialog.close();
    };
  }

  // The dialog is already closed. Reuse its painted scenery and live idle
  // above the mask so the return never waits for another frame to decode.
  function carry(dialog, from, arrival, host, duration) {
    const to = arrival.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const sky = document.createElement('div');
    sky.className = 'hatch-scene hatch-exit';
    sky.setAttribute('aria-hidden', 'true');
    sky.dataset.scene = dialog.dataset.scene;
    sky.dataset.egg = dialog.dataset.egg;
    sky.style.cssText = dialog.style.cssText;
    sky.append(...dialog.querySelectorAll('.hatch-night, .hatch-sky, .hatch-horizon, .hatch-island, :scope > canvas'));
    const caption = dialog.querySelector('.hatch-caption');
    caption.inert = true;
    caption.querySelector('.hatch-actions').remove();
    sky.append(caption);
    const sprite = dialog.querySelector('.hatch-idle');
    sprite.className = 'hatch-return';
    sprite.style.cssText = `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px`;
    host.append(sky, sprite);
    caption.animate({ opacity: [1, 0], translate: ['0 0', '0 7px'] }, { duration: 160, fill: 'forwards' });
    const flight = sprite.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})`, easing: 'cubic-bezier(.32,0,.28,1)' },
      { transform: 'translateY(3px) scale(1,.96)', offset: .77 },
      { transform: 'translateY(-2px)', offset: .88 },
      { transform: 'none' },
    ], { duration });
    const hide = arrival.animate({ opacity: [0, 0] }, { duration });
    flight.onfinish = flight.oncancel = () => sprite.remove();
    return { sky, flight, hide };
  }

  function returnToIsland(dialog, from, arrival) {
    const move = carry(dialog, from, arrival, document.body, 600);
    if (!move) return;
    const fade = move.sky.animate({ opacity: [1, 0] }, { duration: 375, easing: 'ease-in-out' });
    fade.onfinish = fade.oncancel = () => move.sky.remove();
  }

  // Close the frame around the world. The foreground has a shorter trip
  // than the actor, so it settles just before the character touches down.
  const collectDuration = 740;
  function collect(dialog, from, arrival, host, card) {
    const move = carry(dialog, from, arrival, host, collectDuration);
    if (!move) return;
    const { sky, flight, hide } = move;
    host.classList.add('is-collecting');
    const island = sky.querySelector('.hatch-island');
    const start = island.getBoundingClientRect();
    const end = host.querySelector('.dex-land').getBoundingClientRect();
    const easing = 'cubic-bezier(.32,0,.22,1)';
    island.style.transformOrigin = '0 0';
    island.animate([
      { transform: 'none' },
      { transform: `translate(${end.left - start.left}px, ${end.top - start.top}px) scale(${end.width / start.width})` },
    ], { duration: 485, easing, fill: 'forwards' });
    const inset = [card.top, innerWidth - card.right, innerHeight - card.bottom, card.left].join('px ');
    sky.animate([
      { clipPath: 'inset(0 round 0px)' },
      { clipPath: `inset(${inset}px round 20px)` },
    ], { duration: 510, easing, fill: 'forwards' });
    // Keep the original island opaque until the two silhouettes coincide.
    sky.animate({ opacity: [1, 0] }, { delay: 422, duration: 228, fill: 'forwards' });

    // Navigation, a flip or closing the dialog can interrupt the flight.
    flight.onfinish = flight.oncancel = () => {
      host.classList.remove('is-collecting');
      flight.effect.target.remove();
      sky.remove();
      hide.cancel();
    };
    return flight;
  }

  // Evolution shares the hatch motifs and release cue. The existing shell
  // occupies the center instead of an egg, with no cracks or hatch replay.
  function paintEvolution(ctx, source, time) {
    const scene = { ...source, accent: source.id === 'grove' ? '#9ceaff' : '#c5baff' };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const charge = smooth(-2.5, -.2, time);
    scene.draw(ctx, scene, time, charge);
    const gather = smooth(-1.42, -.06, time);
    for (let i = 0; i < 54; i++) {
      const a = i * 2.4 + time * .18 + gather;
      const r = (112 + i * 71 % 180) * (1 - .91 * gather + 1.43 * easeOut(time / 1.5));
      spark(ctx, cos(a) * r, sin(a) * r * .78, 1 + i % 4,
        scene.accent, (.53 + .35 * sin(12 * i + time * 5)) * (1 - smooth(.43, 2.1, time)));
    }
    breakLight(ctx, scene, time);
    ctx.translate(0, 27);
    landing(ctx, scene, time + scene.land - .23);
    ctx.restore();
  }
  return { scenes, open, returnToIsland, collect, collectDuration, paint, prepareRoute, paintEvolution, soundtrack, soundButton };
})();
if (typeof module !== 'undefined') module.exports = SHELLDEX_HATCH;
