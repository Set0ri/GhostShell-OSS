// Companion performances. Frame numbers refer to the local GIFs and sprite strips.
// The reveal runs off the score, so a frame drop should skip a pose, never
// delay a landing. Keep just the frames in use for the lifetime of this view.
const ShellGreeting = (() => {
  const duration = 1.85;
  const range = (count, step = 1) => Array.from({ length: count }, (_, i) => i * step);
  const cheer = (count, repeats = 1) => ({
    greeting: { cheer: range(count) },
    greet: (show, time) => show('cheer', Math.min(.999, time / 1.24) * repeats % 1),
  });
  const orbi = {
    greeting: { hello: [0, 3, 5, 7, 8, 9, 10, 11, 12, 13, 15, 17, 20, 23, 27, 31, 36, 40, 43, 46, 49, 52, 58, 63] },
    greet: (show, time) => show('hello', time / 1.55),
  };
  // Each pack owns its frame counts. A four-pose landing cannot be decoded
  // with the ten-pose indices of the other Yor outfit.
  function hdArrival(jump, fall, landing, wave, reply, count) {
    return {
      recognition: 1.35,
      entrance: {jump_front: range(jump), fall_front: range(fall), landing_front: range(landing)},
      greeting: {wave: range(wave)},
      reply: {name:reply, frames:range(count)},
      enter(show, flight, land) {
        if (land < 0) {
          if (flight < .45) show('jump_front',flight/.45);
          else show('fall_front',(flight-.45)/.55);
        } else if (land < .47) show('landing_front',land/.47);
        else show('wave',(land-.47)/.88);
      },
      greet: (show,time) => show('wave',time/1.55),
    };
  }
  const roles = {
    lucy_netrunner_hd_shimeji: hdArrival(10,12,10,18,'salute',18),
    yor_thorn_dress_hd_shimeji: hdArrival(4,4,4,4,'fan_peek',4),
    zero_two_mesh_hd_v2_shimeji: hdArrival(4,6,4,13,'finger_heart',8),
    orbi_navy_shimeji: orbi,
    ignis_shimeji: cheer(6),
    kaori_shimeji: cheer(6),
    vesper_shimeji: cheer(6),
    viper_shimeji: cheer(2, 2),
    cyra_shimeji: cheer(2, 2),
    toko_shimeji: cheer(4, 2),
    antigravity_ta_24fps_shimeji: cheer(24),
    antigravity_witch_24fps_shimeji: cheer(24),
    ghostshell_shimeji: {
      recognition: 1.54,
      reply: { name: 'cheer', frames: range(15) },
      entrance: { jump: range(11), fall: range(12), sit_and_spin_head: 'strip', tripping: 'strip' },
      greeting: { wave: range(24) },
      enter(show, flight, land, scene) {
        // Two eggs hatch GhostShell. One looks around, the other takes a tumble.
        if (land < 0) {
          if (flight < .46) show('jump', flight / .46);
          else show('fall', (flight - .46) / .54);
        } else if (land < .18) show('cheer', land / .72);
        else if (scene === 'sun') show('tripping', (land - .18) / 1.36);
        else if (land < 1.2) show('sit_and_spin_head', (land - .18) / 1.02);
        else show('cheer', .4 + .6 * (land - 1.2) / .34);
      },
      greet: (show, time) => show('wave', time / 1.24),
    },
    yor_plugsuit_hd_shimeji: {
      recognition: 1.68,
      reply: { name: 'fan_peek', frames: range(18, 2) },
      entrance: {
        jump_front: [4, 5, 6, 7, 8, 9], fall_front: range(12),
        landing_front: range(10), hair_tuck: range(21, 2),
      },
      greeting: { special: range(24, 2) },
      enter(show, flight, land) {
        if (land < 0) {
          if (flight < .45) show('jump_front', flight / .45);
          else show('fall_front', (flight - .45) / .55);
        } else if (land < .42) show('landing_front', land / .42);
        else show('hair_tuck', (land - .42) / 1.26);
      },
      greet: (show, time) => show('special', time / 1.55),
    },
    antigravity_shimeji: {
      recognition: 1.1,
      reply: { name: 'levitate', frames: range(5) },
      entrance: { fall: [0, 1, 2] },
      // Frame 1 of this pack's cheer is missing a section of hair.
      greeting: { dragged: [0, 1], cheer: [0] },
      enter(show, flight, land) {
        // The fall strip has three distinct poses: flight, splat and push-up.
        if (land < 0) {
          if (flight < .42) show('dragged', 1);
          else show('fall', 0);
        } else if (land < .29) show('fall', .5);
        else if (land < .78) show('fall', 1);
        else show('dragged', 0);
      },
      greet(show, time) {
        if (time < .28) show('dragged', 1);
        else if (time < 1.08) show('cheer', 0);
        else show('dragged', (1.48 - time) / .4);
      },
    },
    orbi_pink_shimeji: {
      ...orbi,
      recognition: 1.66,
      reply: { name: 'snow_day_custom', frames: range(32, 3) },
      entrance: {
        // The spin and confetti are drawn into the jump. Start land on the
        // impact frame, skipping its empty lead-in and second descent.
        jump: range(20).map(i => i + 10),
        land: [4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 17, 18, 19, 21, 23, 25, 27, 28, 30, 32, 33, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54],
      },
      enter: (show, flight, land) => land < 0
        ? show('jump', flight, true)
        : show('land', land / 1.66),
    },
  };

  // A small, personal answer to the second pair of notes. Keep the
  // silhouette clear, even when replaying a greeting in another world.
  function answer(ctx, shell, time, compact) {
    const { smooth, easeOut, pulse, light, spark } = ShellLight;
    const { sin, cos } = Math;
    const tau = 2 * Math.PI;
    const unit = 192 / (shell.id === 'orbi_pink_shimeji' ? 194 : 164);
    const lift = easeOut((time - .43) / 1.5);
    const alpha = smooth(.18, .49, time) * (1 - smooth(1.01, duration, time));
    const beat = pulse(time, .45, .112) + .72 * pulse(time, .61, .11);
    ctx.save();
    ctx.translate(192, 192);
    ctx.scale(unit, unit);
    ctx.globalCompositeOperation = 'lighter';
    if (shell.id === 'yor_plugsuit_hd_shimeji' || shell.id === 'yor_thorn_dress_hd_shimeji') {
      // A few drifting flecks of gold pick up the opening of the rose.
      for (let i = 0; i < 8; i++) {
        const f = (time - .49 - .046 * i) / .92;
        if (f <= 0 || f >= 1) continue;
        const side = i % 2 ? 1 : -1;
        const x = side * (19 + (36 + i * 4) * easeOut(f));
        const y = -61 + 83 * f * f - (14 + i) * sin(Math.PI * f);
        spark(ctx, x, y, 2 + i % 3, '#ffe4a1', sin(f * Math.PI));
      }
    } else if (shell.id === 'orbi_pink_shimeji') {
      // Orbi offers a single flake. It unfolds, turns and floats away.
      ctx.translate(64 + 28 * lift + 7 * sin(lift * tau), -8 - 84 * lift);
      ctx.rotate(.88 * lift);
      const radius = ((compact ? 18 : 13) + 3 * beat) * smooth(.18, .53, time);
      light(ctx, 0, 0, 38, '#adf7ff', .82 * alpha);
      ctx.strokeStyle = '#ecfcff';
      ctx.lineWidth = compact ? 3.4 : 1.65;
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(tau / 6);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, radius);
        ctx.moveTo(-radius * .27, radius * .84);
        ctx.lineTo(0, radius * .59);
        ctx.lineTo(radius * .27, radius * .84);
      }
      ctx.stroke();
      spark(ctx, -18, 13, 2.7, '#ffefff', alpha);
    } else if (shell.id === 'antigravity_shimeji') {
      // Three stars pick up the tilt of her halo, then drift apart.
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 1.05 + lift * .63 - .37;
        const r = 91 + 27 * lift;
        const rise = smooth(.19 + i * .09, .51 + i * .09, time);
        const size = (i === 1 ? 8 : 5) * rise + 1.5 * beat;
        spark(ctx, sin(a) * r, -cos(a) * r, size * (compact ? 1.42 : 1), '#ffe7a2', alpha);
      }
    } else {
      // A tiny echo of the fireflies' heart, lifting from the waving hand.
      ctx.translate(-72 - 23 * lift, -34 - 72 * lift);
      ctx.rotate(-.19 + .32 * lift);
      const size = smooth(.18, .47, time) * ((compact ? 1.12 : .78) + .34 * beat);
      light(ctx, 0, 0, 34, '#ffc189', .88 * alpha);
      ctx.scale(size, size);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fff1ab';
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.bezierCurveTo(-24, -4, -9, -17, 0, -7);
      ctx.bezierCurveTo(9, -17, 24, -4, 0, 11);
      ctx.fill();
      spark(ctx, -15, -13, 3.1, '#ffefaa', alpha);
    }
    ctx.restore();
  }

  function prepare(image, shell, { entrance = false, reply = false } = {}) {
    const role = roles[shell.id];
    if (!role) return;
    const controller = new AbortController();
    const { signal } = controller;
    const clips = {};
    const canvas = document.createElement('canvas');
    canvas.className = 'shell-pose';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let last, cropped, gift;
    // Don't hold an entire sequence of 512px RGBA surfaces for a 90px card.
    const maxSize = entrance ? (shell.id === 'orbi_pink_shimeji' ? 320 : 384) : 192;
    const scaled = new OffscreenCanvas(maxSize, maxSize);
    const resize = scaled.getContext('2d');
    function fit(frame) {
      if (!resize || frame.displayWidth <= maxSize || frame.displayWidth !== frame.displayHeight) return frame;
      try {
        resize.clearRect(0, 0, maxSize, maxSize);
        resize.drawImage(frame, 0, 0, maxSize, maxSize);
        return scaled.transferToImageBitmap();
      } finally {
        frame.close();
      }
    }

    async function load(name, indices) {
      const strip = indices === 'strip';
      const path = strip ? `sheets/${name}_strip.png` : `${name}.gif`;
      const response = await fetch(`${getShellAssetBasePath(shell)}/${path}`, { signal });
      const frames = [];
      let source;
      try {
        if (strip) {
          // GhostShell's reactions are horizontal strips of square cels.
          source = await createImageBitmap(await response.blob());
          const size = source.height;
          for (let x = 0; x + size <= source.width; x += size) {
            if (signal.aborted) return;
            frames.push(await createImageBitmap(source, x, 0, size, size));
          }
        } else {
          source = new ImageDecoder({ data: await response.arrayBuffer(), type: 'image/gif' });
          for (const frameIndex of indices) {
            if (signal.aborted) return;
            const frame = await source.decode({ frameIndex });
            frames.push(fit(frame.image));
          }
        }
        if (frames.length && !signal.aborted) clips[name] = frames;
      } finally {
        source?.close();
        if (!clips[name]) frames.forEach(frame => frame.close());
      }
    }
    const poses = { ...(entrance && role.entrance), ...role.greeting };
    if ((entrance || reply) && role.reply) poses[role.reply.name] = role.reply.frames;
    for (const [name, indices] of Object.entries(poses)) {
      if (!window.ImageDecoder) break;
      load(name, indices).catch(() => {
        // A missing clip or unsupported codec leaves the original idle visible.
      });
    }

    function show(name, progress, airborne = false) {
      // The card and pedestal have their own anchored contact shadows.
      const crop = airborne || (!entrance && (name === 'hello' || name === 'snow_day_custom'));
      const frames = clips[name];
      if (!frames) return clearPose();
      const i = Math.floor(Math.min(1, Math.max(0, progress)) * frames.length);
      const pose = frames[Math.min(i, frames.length - 1)];
      if (pose === last && crop === cropped) return;
      if (canvas.dataset.clip !== name) canvas.dataset.clip = name;
      cropped = crop;
      last = pose;
      const width = pose.displayWidth ?? pose.width;
      const height = pose.displayHeight ?? pose.height;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(pose, 0, 0);
      // Orbi's airborne frames include a floor shadow that belongs on the island.
      if (crop) ctx.clearRect(0, canvas.height * .89, canvas.width, canvas.height);
      if (!canvas.isConnected) {
        image.after(canvas);
        image.classList.add('is-performing');
      }
    }

    function clearPose() {
      if (!last) return;
      last = null;
      canvas.remove();
      image.classList.remove('is-performing');
    }

    function reset() {
      clearPose();
      gift?.canvas.remove();
    }

    function greet(time, responding = reply) {
      if (time >= 1.55) clearPose();
      else if (responding && role.reply && clips[role.reply.name]) show(role.reply.name, time / 1.55);
      else role.greet(show, time);
      // Only the starters carry a souvenir from the hatch. Its small
      // transparent layer follows the character without repainting the world.
      if (!role.enter || time <= .18 || time >= duration) return;
      if (!gift) {
        const layer = document.createElement('canvas');
        layer.className = 'shell-gift';
        layer.setAttribute('aria-hidden', 'true');
        layer.width = layer.height = 384;
        gift = layer.getContext('2d');
        if (!gift) return;
      }
      if (!gift.canvas.isConnected) image.parentElement.append(gift.canvas);
      gift.clearRect(0, 0, 384, 384);
      answer(gift, shell, time, !entrance);
    }

    return {
      recognition: role.recognition ?? .46,
      enter: (flight, land, scene) => {
        gift?.canvas.remove();
        role.enter?.(show, flight, land, scene);
      },
      greet,
      reset,
      dispose() {
        reset();
        controller.abort();
        Object.values(clips).flat().forEach(frame => frame.close());
      },
    };
  }

  // Cards and the pedestal play just the greeting. Never swap the idle's
  // src or interrupt its sprite ticker, including during rapid navigation.
  function liftCardActor(box, shell, delay) {
    const style = SHELLDEX_PRINTS.get(shell.id)?.motion;
    const floats = ['halo', 'falls', 'stars', 'gilt', 'aurora'].includes(style);
    const quick = ['ember', 'snow'].includes(style);
    // Offset, lift as a percentage of character height, lean in degrees.
    // Take a breath before lifting. The second gesture resolves on the smile.
    const steps = floats
      ? [[0, 0, 0], [.1, 2, 2], [.48, -15, -5], [.81, -3, 2], [1, 0, 0]]
      : quick
        ? [[0, 0, 0], [.16, 3, -3], [.45, -12, 6], [.72, 1, 0], [.84, -2, -1], [1, 0, 0]]
        : [[0, 0, 0], [.13, 2, 2], [.36, -6, -4], [.58, 0, -2], [.74, -1, 1], [1, 0, 0]];
    return box.animate(steps.map(([offset, y, roll]) => ({
      offset, transform: `translateY(${y}%) rotate(${roll}deg)`, easing: 'ease-in-out',
    })), { duration: floats ? 1470 : quick ? 1080 : 1200, delay, composite: 'add' });
  }

  function play(box, image, shell, delay = 0, reply = false) {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !image) return;
    // Starter gestures already include body movement in the original frames.
    const lift = roles[shell.id]?.enter ? null : liftCardActor(box, shell, delay);
    const actor = prepare(image, shell, { reply });
    if (!actor) return () => lift?.cancel();
    const pane = box.closest('.tab-pane');
    const start = performance.now() + delay;
    let frame;
    function stop() {
      lift?.cancel();
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame = 0;
      actor.dispose();
    }
    function tick(now) {
      const time = (now - start) / 1000;
      const hidden = document.hidden || (pane && !pane.classList.contains('active'));
      if (time >= duration || motion.matches || !image.isConnected || hidden) return stop();
      if (time >= 0) actor.greet(time);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return stop;
  }

  return { prepare, play, duration };
})();
