// A ride moves the whole actor. The artwork and contact points belong to its profile.
// Distances are in sprite widths or heights. All times below are in seconds.
const AirRide = (() => {
  'use strict';
  const iris = {
    label: 'Iris carpet', icon: 'trayCarpet', sizeLabel: 'Carpet size', art: 'iris-carpet',
    designs: {'iris-carpet': 'Rose silk', 'flower-scroll': 'Flower scroll'},
    width: 1.32, depth: .22, surface: .50, edge: .60,
    speed: 1.18, bob: .033, period: 3.6, standing: .946, seated: .547,
    clips: {stand: 'idle', sit: 'ledge_sit', board: 'jump_front', land: 'landing_front'}
  };
  const profiles = {
    ino_apricot_silk: {...iris, clips: {...iris.clips, lower: 'kneel'}},
    ino_apricot_bloom: iris,
    ino_yamanaka: {...iris, standing: .94, seated: .61, tint: 'violet'}
  };
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const turn = Math.PI * 2;
  function profile(shell) {
    const slug = (shell?.storeSlug || shell?.assetDir || shell?.id)?.replace(/_shimeji$/, '');
    const skin = Object.hasOwn(profiles, slug) && profiles[slug];
    const clips = shell?.capabilities?.clips;
    return skin && clips?.[skin.clips.stand] ? skin : null;
  }
  function canSit(p) {
    const key = profile(p.shell)?.clips.sit;
    return !!key && !!p.shell.capabilities.clips[key];
  }
  function seconds(p, key, fallback) {
    const {clips, motion} = p.shell.capabilities;
    return (motion?.durations?.[clips[key]] || motion?.durations?.[key]) / 1000 || fallback;
  }
  function limits(p, r) {
    const margin = Math.min(p.width * Math.max(0, r.skin.width * p.rideScale - 1) / 2, Math.max(0, (p.rightWallX - p.leftWallX) / 2));
    const left = p.leftWallX + margin, right = Math.max(left, p.rightWallX - margin);
    const top = p.ceilingY + p.height * r.contact;
    const bottom = Math.max(top, p.floorY + p.height * Math.min(r.contact, 1 - r.skin.depth * p.rideScale));
    return {left, right, top, bottom};
  }
  function place(p, r, x, deck) {
    const b = limits(p, r);
    p.x = clamp(x, b.left, b.right);
    r.deck = clamp(deck, b.top, b.bottom);
    p.y = r.deck - r.contact * p.height;
  }
  function pose(p, r, kind) {
    const key = r.skin.clips[kind];
    r.clip = key && p.shell.capabilities.clips[key] ? key : r.skin.clips.stand;
    r.contact = kind === 'sit' ? r.skin.seated : r.skin.standing;
    r.artContact = kind === 'sit' ? r.skin.edge : r.skin.surface;
    p.setState(kind === 'sit' ? 'ledge_dangle' : kind === 'board' ? 'jump' : kind === 'land' ? 'land' : 'idle');
    p.currentFallbackGif = p.shell.capabilities.clips[r.clip];
    p.currentActionName = r.clip;
  }
  function changePosture(p, r, sit) {
    r.sit = sit;
    const lower = r.skin.clips.lower;
    // Use the approach to the lowest pose of an optional kneeling clip.
    r.lowering = sit && lower && p.shell.capabilities.clips[lower] ? seconds(p, lower, 1) * .5 : 0;
    pose(p, r, r.lowering ? 'lower' : sit ? 'sit' : 'stand');
    place(p, r, p.x, r.deck);
  }
  function alignCourse(p, r) {
    const {left, right} = limits(p, r);
    const t = clamp((p.x - left) / Math.max(1, right - left), 0, 1);
    // Invert the cosine arc so resuming anywhere on screen never snaps to a waypoint.
    r.angle = Math.acos(1 - 2 * t) * r.direction;
  }
  function resize(p, scale) {
    if (!Number.isFinite(scale)) return;
    p.rideScale = clamp(scale, .5, 1.5);
    const r = p.airRide;
    if (!r) return;
    if (r.phase === 'fly' || r.phase === 'lift') {
      place(p, r, p.x, r.deck);
      if (r.phase === 'fly') alignCourse(p, r);
    }
    p._emitTick();
  }
  function cruise(p, r, hold) {
    alignCourse(p, r);
    r.phase = 'fly';
    r.hold = hold;
    r.time = 0;
    r.base = r.deck;
    r.lean = 0;
    r.reveal = 1;
  }
  function finish(p) {
    p.airRide = null;
    p.vx = p.vy = 0;
    p.frontAir = false;
  }
  function command(p, action, skin = profile(p.shell)) {
    if (!skin || p.isDragging || p.isPinned || p.isSnoozed) return false;
    const sit = action === 'ride_sit';
    if (sit && !p.shell.capabilities.clips[skin.clips.sit]) return false;
    let r = p.airRide;
    if (!r) {
      if (!sit && action !== 'ride_stand') return false;
      p.interruptPlan?.('ride');
      p.detachFromStack?.(false);
      p.setQaHoldMode?.(false);
      p.isDeploymentDrop = false;
      p._playback = null;
      p.frontFlight = p.neighborArc = p.groupPlay = null;
      p.customActionHoldRemainingMs = p._raceSpeedOverride = p.vx = p.vy = 0;
      p.actionQueue = [];
      p.currentActionAutonomous = false;
      r = p.airRide = {skin, sit, phase:'board', time:0, hold:false,
        direction: p.x <= (p.leftWallX + p.rightWallX) / 2 ? 1 : -1,
        startY:p.y, startX:p.x, deck:p.y + skin.standing * p.height,
        lean:0, reveal:0, boarding:seconds(p, skin.clips.board, .46),
        landing:seconds(p, skin.clips.land, .42)};
      pose(p, r, 'board');
    } else if (action === 'ride_land') {
      if (r.phase === 'descend' || r.phase === 'land') return false;
      changePosture(p, r, false);
      r.phase = 'descend';
      r.time = 0;
      r.startY = p.y;
      r.seconds = clamp(Math.abs(p.floorY - p.y) / (p.height * 3.2), .65, 2.2);
      r.lean = 0;
      r.hold = false;
    } else if (action === 'ride_pause' && r.phase === 'fly') {
      cruise(p, r, !r.hold);
    } else if ((sit || action === 'ride_stand') && r.phase === 'fly') {
      changePosture(p, r, sit);
    } else return false;
    p._emitTick();
    return true;
  }
  function drag(p) {
    const r = p.airRide;
    if (r.phase !== 'fly') {
      r.sit = false;
      pose(p, r, 'stand');
    }
    place(p, r, p.x, p.y + r.contact * p.height);
    cruise(p, r, true);
    p.vx = p.vy = 0;
  }
  function tick(p, dt) {
    const r = p.airRide, {skin} = r, h = p.height;
    if (r.resizing && r.phase === 'fly') return;
    const b = limits(p, r);
    r.time += dt;
    const t = length => clamp(r.time / length, 0, 1);
    if (r.phase === 'board') {
      // The carpet sweeps under the ascending feet and catches them at the apex.
      const u = t(r.boarding), v = ease(u);
      const lift = Math.min(h * .42, Math.max(0, r.startY - p.ceilingY));
      p.x = mix(r.startX, clamp(r.startX, b.left, b.right), v);
      p.y = r.startY - lift * v - Math.min(lift * .23, h * .08) * Math.sin(u * Math.PI);
      r.reveal = ease(clamp((u - .15) / .8, 0, 1));
      r.deck = p.y + (r.contact + .30 * (1 - v)) * h;
      if (u === 1) {
        r.phase = 'lift';
        r.time = 0;
        r.from = r.deck;
        r.to = Math.min(r.from, mix(b.top, b.bottom, .50));
        pose(p, r, 'land');
      }
    } else if (r.phase === 'lift') {
      const u = t(Math.max(1.35, r.landing));
      if (r.time >= r.landing && r.clip === skin.clips.land) pose(p, r, 'stand');
      place(p, r, p.x, mix(r.from, r.to, ease(u)) + Math.sin(turn * u) * h * .045);
      if (u === 1) {
        changePosture(p, r, r.sit);
        cruise(p, r, false);
      }
    } else if (r.phase === 'fly') {
      if (r.lowering > 0) {
        r.lowering = Math.max(0, r.lowering - dt);
        if (!r.lowering) pose(p, r, 'sit');
      }
      const radius = (b.right - b.left) / 2;
      const ramp = ease(t(.65));
      const speed = skin.speed * p.width * p.paceFactor;
      if (!r.hold && !p.isAttentiveHold && radius > 0) {
        r.angle += dt * Math.min(.95, speed / radius) * ramp;
        r.direction = Math.sin(r.angle) < 0 ? -1 : 1;
        p.x = b.left + radius * (1 - Math.cos(r.angle));
      }
      const wave = turn * r.time / skin.period;
      const swell = r.hold ? 0 : .13 * (Math.sin(wave * .41 + .3) - Math.sin(.3));
      const lift = h * ramp * (skin.bob * Math.sin(wave) + swell);
      r.base = clamp(r.base, b.top, b.bottom);
      r.lean = (r.hold ? 0 : -2.4 * Math.sin(r.angle)) * ramp + .7 * Math.sin(wave);
      place(p, r, p.x, r.base + lift);
    } else if (r.phase === 'descend') {
      const u = t(r.seconds);
      p.y = mix(r.startY, p.floorY, ease(u));
      r.deck = p.y + r.contact * h;
      r.reveal = 1 - ease(clamp((u - .65) / .35, 0, 1));
      if (u === 1) {
        r.phase = 'land';
        r.time = 0;
        pose(p, r, 'land');
      }
    } else if (r.phase === 'land' && r.time >= r.landing) {
      finish(p);
      p.setState('idle');
      p.behaviorCountdown = 1400;
    }
  }
  return {profile, canSit, command, tick, drag, resize, finish};
})();
if (typeof module !== 'undefined') module.exports = AirRide;
