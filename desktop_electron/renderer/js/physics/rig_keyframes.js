// Classic-script adapter of the v2 joint renderer from 0539e1c6.
const drawShellRig = (() => {
  // The pipeline stores solved joints in canvas coordinates. Older exports
  // omitted colors, so use the original pipeline palettes for those files.
  const palettes = {
    custom_holo_core: ['#0ea5e9', '#2dd4bf', '#e0f2fe'],
    cosmic_singularity: ['#8b5cf6', '#f472b6', '#facc15'],
  };
  const cache = new WeakMap();
  const rgba = (c, fallback) => Array.isArray(c) && c.length >= 3
    ? 'rgba(' + c.slice(0, 3).join(',') + ',' + ((c[3] ?? 255) / 255) + ')' : fallback;
  const point = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);

  function compile(rig) {
    const frames = rig.keyframes;
    if (!Array.isArray(frames) || !frames.length || !Array.isArray(rig.bones)) return null;
    const [primary, accent, eye] = (Object.hasOwn(palettes, rig.rig_id) && palettes[rig.rig_id]) || ['#6366f1', '#a5b4fc', '#38bdf8'];
    const colors = { leg_l: '#475569', arm_l: accent, head: accent };
    const bones = [];
    for (const b of rig.bones) {
      const poses = frames.map(f => f?.joints?.[b.name]);
      if (!poses.every(j => point(j?.start) && point(j?.end))) return null;
      bones.push({ name: b.name, poses, radius: b.thickness || 4, color: rgba(b.color_rgba, colors[b.name] || primary) });
    }
    const size = Number(rig.canvas_size);
    if (!bones.length || !(size > 0)) return null;
    return { bones, size, eye: rgba(rig.visor_rgba, eye), count: frames.length };
  }

  const mix = (a, b, t) => a + (b - a) * t;

  function drawKeyframes(ctx, rig, action, time, width, height) {
    if (!cache.has(rig)) cache.set(rig, compile(rig));
    const model = cache.get(rig);
    if (!model) return false;
    const { bones, size, count, eye } = model;
    const u = size / 128;
    const run = action === 'run' || action === 'dash';
    const crawl = action === 'crawl' || action === 'floor_crawl';
    const moving = run || action === 'walk' || action === 'climb' || action === 'ceiling' || crawl;
    const frame = (Math.max(0, time) * (run ? 1.6 : 1) * 1000 / (rig.delay_ms || 80)) % count;
    const phase = frame * 2 * Math.PI / count;
    const index = moving ? Math.floor(frame) : 0;
    const t = moving ? frame - index : 0;
    const wave = Math.sin(phase);
    const ground = rig.ground_anchor_y ?? size;
    const book = action === 'read';
    const tea = action === 'drinktea';
    const dangle = action === 'sitdanglelegs';
    const dance = action === 'dance';
    const resting = book || tea || dangle || action === 'sit' || action === 'eat_popcorn' || action === 'meat_feast';
    const asleep = action === 'sleep';

    const scale = Math.min(width, height) / size;
    ctx.translate((width - size * scale) / 2, height - size * scale);
    ctx.scale(scale, scale);
    // The logical keyframes precede the pipeline's final baseline adjustment.
    let bottom = 0;
    for (const bone of bones) {
      if (!bone.name.startsWith('leg_')) continue;
      const a = bone.poses[index], b = bone.poses[(index + 1) % count];
      bottom = Math.max(bottom, mix(a.end[1], b.end[1], t) + bone.radius);
    }
    if (asleep || crawl) {
      ctx.translate(size / 2, ground - (crawl ? 21 : 14) * u);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-size / 2, -size * 0.64);
    } else if (bottom) {
      const lift = action === 'land' ? -7 : run ? 4 * Math.abs(wave) : 0;
      ctx.translate(0, ground - bottom - lift * u);
    }
    if (dance) {
      ctx.translate(size / 2, ground - Math.abs(wave) * 4 * u);
      ctx.rotate(0.16 * wave);
      ctx.translate(-size / 2, -ground);
    }
    ctx.lineCap = 'round';
    let hand = null;
    for (const bone of bones) {
      const a = bone.poses[index], b = bone.poses[(index + 1) % count];
      const x = mix(a.start[0], b.start[0], t), y = mix(a.start[1], b.start[1], t);
      let ex = mix(a.end[0], b.end[0], t), ey = mix(a.end[1], b.end[1], t);
      const side = bone.name.endsWith('_l') ? -1 : 1;
      if (bone.name.startsWith('arm_')) {
        if (action === 'wave' && side === 1) {
          ex = x + (19 + wave * 7) * u;
          ey = y - (16 + Math.cos(phase) * 4) * u;
        } else if (dance) {
          ex = x + side * 21 * u;
          ey = y + side * wave * 19 * u;
        } else if (book || tea) {
          const sip = tea ? (1 - Math.cos(phase / 2)) / 2 : 0;
          ex = x + (17 + 6 * side - sip * 5) * u;
          ey = y + (11 - sip * 15 + wave * 1.5) * u;
          if (side === 1) hand = [ex, ey];
        } else if (action === 'ceiling' || action === 'dragged' || action === 'balloon') {
          ex = x + side * 17 * u;
          ey = y - (16 + side * wave * 4) * u;
        } else if (action === 'climb') {
          ex = x + 18 * u;
          ey = y + (side * wave * 15 - 4) * u;
        } else if (action === 'cheer' || action === 'jump' || action === 'fall') {
          ex = x + side * (19 + wave * 3) * u;
          ey = y - (12 + wave * 6) * u;
        } else if (action === 'special' || action === 'duel' || resting) {
          ex = x + (18 + side * 4) * u;
          ey = y + (resting ? 12 : side * 8 + wave * 4) * u;
        } else if (crawl) {
          ex = x + 18 * u;
        } else if (!moving && !asleep) {
          ex += side * (11 + wave) * u;
        }
      } else if (bone.name.startsWith('leg_')) {
        if (resting || action === 'land') {
          ex = x + (resting ? 1 : side) * (16 + side * 6) * u;
          if (dangle) ex += side * wave * 6 * u;
          if (action === 'land') ey -= 7 * u;
        } else if (run || action === 'jump') {
          ex += (run ? ex - x : side * 10 * u);
        } else if (!moving && !asleep) {
          ex += side * 7 * u;
        }
      }
      if (bone.name === 'head') {
        const cx = (x + ex) / 2, cy = (y + ey) / 2;
        ctx.fillStyle = bone.color;
        ctx.beginPath();
        ctx.arc(cx, cy, bone.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eye;
        ctx.beginPath();
        ctx.ellipse(cx + 3 * u, cy - u, 6.5 * u, (asleep ? 0.8 : 2.8) * u, 0, 0, Math.PI * 2);
        if (Object.hasOwn(palettes, rig.rig_id)) {
          const ox = cx + Math.cos(phase) * 18 * u, oy = cy + (wave * 4 - 10) * u;
          ctx.moveTo(ox + 3 * u, oy);
          ctx.arc(ox, oy, 3 * u, 0, Math.PI * 2);
        }
        ctx.fill();
      } else {
        ctx.strokeStyle = bone.color;
        ctx.lineWidth = bone.radius * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        if (resting && bone.name.startsWith('leg_')) ctx.lineTo(x + (16 + side * 6) * u, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    }
    if (hand) {
      ctx.translate(hand[0], hand[1]);
      ctx.scale(u, u);
      ctx.fillStyle = '#334155';
      if (book) {
        ctx.fillRect(-18, -13, 24, 14);
        ctx.fillStyle = '#fff7db';
        ctx.fillRect(-17, -14, 10, 12);
        ctx.fillRect(-5, -14, 10, 12);
      } else {
        ctx.fillRect(-7, -8, 12, 10);
        ctx.fillStyle = eye;
        ctx.fillRect(-7, -8, 12, 2);
      }
    }
    return true;
  }
  return drawKeyframes;
})();
if (typeof module !== 'undefined') module.exports = drawShellRig;
