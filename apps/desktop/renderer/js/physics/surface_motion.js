'use strict';

// Coordinates are in overlay points. Strides and contact points are fractions
// of the square actor frame, measured on both ShellLoom exports.
const SurfaceMotion = (() => {
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  // Read the Rust result buffer before dispatching any state changes.
  const motion = typeof require === 'function' ? require('../../../target/kinematics.js') : GhostMotion;
  const modeId = mode => mode === 'walk' ? 0 : mode === 'dash' ? 2 : 1;
  const library = typeof ShellLibrary !== 'undefined' ? ShellLibrary :
    (typeof require === 'function' ? require('../shell_library.js') : null);
  const isYor = (p) => /^yor_(?:plugsuit(?:_hd)?|thorn_dress_hd)$/.test(p.assetDir);
  // Fraction of the full rendered square above the ledge, including padding.
  // Measure the supported body, palms or haunches across the loop. Keep one
  // line per seated clip so swinging feet and tails never move the actor.
  const seatLines = new Map(Object.entries({
    // Growth stages and switchable forms with their own drawings.
    nightlight_pastoral_hd: { adolescent: .713, baby: .745, adult: .727, ancient: .608, legendary: .679 },
    milk_pastoral_hd: { adolescent: .805, baby: .813, adult: .7, ancient: .757, legendary: .596 },
    luffy_gear5_toon_6x: { adolescent: .6, legendary: .65 },
    cc_paper_lily_3x: { adolescent: .564, legendary: .582 },

    // Starters and their editions.
    ghostshell: .82, ghostshell_ghost: .778, luffy_reed_hd_v2: .76, chopper_lit_hd_v2: .76,
    ruby_pastoral_hd: .76, orbi_navy_3x: .788, orbi_pink_3x: .788, orbi_navy: .802, orbi_pink: .802,
    aria_reef_3x: .663, aria: .854, viper_lantern_3x: .668, kaori_pastoral_3x: .7,
    raven_paper_4x: .594, zero_two_mesh_hd_v2: .76, rubber_pirate: .91, korra_stormglass_4x: .616,
    shadow_wolf_3x: .752, luffy_gear5_reed_6x: .62, ignis_papercraft_3x: .696, raven_etching_4x: .579,
    black_nika_4x: .65, mote_24fps: .877, brio_24fps: .801, olo_24fps: .867, makima_24fps: .635,
    reze_paper_violet_3x: .592, starlight_witch_paper_3x: .589, cyber_ta_v12b_3x: .605,
    gojo_infinity_3x: .633, yoruichi_sunset_arc_3x: .696, nami_east_blue_3x: .57, nami_scarlet_3x: .68,
    nami_sunwash_3x: .676, ekko_firelight_3x: .655, nezuko_snow_blossom_3x: .79, kaajal: .595,
    boa_hancock_ink_pond: .596, boa_hancock_amber_dream: .616, mother: .596, brio_lantern_ink: .679,
    mote_ginkgo: .69, kirby_painted: .748, yor_plugsuit_hd: .59, goku: .604, ino_yamanaka: .602,
    ino_apricot_silk: .545, ino_apricot_bloom: .589, hinata_24fps: .602, hinata_plum_blossom: .59,

    // Bundled and optional catalog editions.
    antigravity: .83, cyber_ta: .76, cyra: .941, ignis: .899, kaori: .9, starlight_witch: .72,
    vesper: .895, viper: .944, antigravity_3x: .725, lucy_netrunner_hd: .637, automata_blade: .659,
    bamboo_guardian: .886, candy_reindeer: .927, carmine_pilot: .705, chronobreak_scout: .898,
    cozy_hoodie_chibi: .767, crimson_ace: .754, elastic_captain: .905, elemental_champion: .897,
    emerald_empress: .718, flash_goddess: .735, forest_automaton: .944, gilded_stateswoman: .914,
    hex_sheriff: .908, horned_darling: .933, impact_brawler: .9, lavender_fist: .82,
    limitless_sorcerer: .934, loose_cannon: .98, lunar_lounger: .614, masked_tactician: .912,
    moon_guardian: .698, plugsuit_pilot_zero: .745, prism_netrunner: .9, ruby_idol: .853,
    scarlet_duelist: .902, serpent_duelist: .9, serpent_heiress: .9, shadow_mystic: .674,
    shadow_wolf: .88, skate_cadet: .938, spatial_surgeon: .897, steam_brawler: .646,
    steam_bruiser: .646, sun_liberator: .898, triple_blade_wanderer: .905, vocal_cyber_idol: .79
  }));
  function seatHeight(p) {
    const line = seatLines.get(p.assetDir) ?? seatLines.get(library?.id(p.shell || p.assetDir))
      ?? library?.legacyEdgeSeat(p.shell)?.contact;
    if (typeof line === 'object') {
      const form = typeof packForm === 'function' ? packForm :
        (typeof require === 'function' ? require('../data.js').packForm : null);
      const selected = form?.(p.shell);
      return line[selected] ?? line.adolescent;
    }
    return line ?? (isYor(p) ? .59 : .76);
  }
  const value = (v, d, lo, hi) => (Number.isFinite(+v) ? clamp(Math.round(+v), lo, hi) : d);
  function settings(p, s = {}) {
    p.walkSteps = value(s.yor_walk_steps, p.walkSteps ?? 6, 2, 16);
    p.runSteps = value(s.yor_run_steps, p.runSteps ?? 6, 2, 16);
    if (s.window_sensing_enabled !== undefined) p.windowSensing = Boolean(s.window_sensing_enabled);
    p.perchSeconds = value(s.window_perch_seconds, p.perchSeconds ?? 12, 4, 40);
  }
  function speed(p, mode) {
    return motion.stride_speed(p.width, modeId(mode), p.paceFactor);
  }
  function gait(p, dt) {
    if (!isYor(p) || p._raceSpeedOverride > 0 || !['walk', 'run'].includes(p.state)) return false;
    if (!p._stride) {
      const mode = p.state === 'walk' ? 'walk' : p.currentFallbackGif === 'dash.gif' ? 'dash' : 'run';
      const distance =
        mode === 'walk' ? p.walkSteps * 0.3 : (mode === 'dash' ? Math.min(4, p.runSteps) : p.runSteps) * 0.7;
      p._stride = { mode, remaining: distance };
    }
    const stride = p._stride;
    const dir = p.isFacingRight ? 1 : -1;
    motion.stride(p.x, p.isFacingRight, speed(p, stride.mode), dt, p.leftWallX, p.rightWallX,
      p.width, stride.remaining, p.qaHoldMode);
    p.x = motion.frame[0];
    stride.remaining = motion.frame[1];
    const wall = motion.frame[4] !== 0;
    if (wall && p.qaHoldMode) p.isFacingRight = !p.isFacingRight;
    if (!p.qaHoldMode && (wall || stride.remaining < 1e-6 || !p.paceFactor)) {
      p.vx = 0;
      if (wall && p.wallClimbEnabled && Math.random() < (p.archetype?.wallClimbChance ?? 0.2)) {
        p._climbWallSide = dir > 0 ? 'right' : 'left';
        p.setState('climb');
      } else {
        if (wall) p.isFacingRight = !p.isFacingRight;
        p.setState('idle');
        p.behaviorCountdown = 1600 / Math.max(0.25, p.paceFactor);
      }
    }
    return true;
  }

  function localWindows(p, raw) {
    if (p.windowSensing === false) return [];
    const origin = p.displayTopology?.virtualBounds || { x: 0, y: 0 };
    return (Array.isArray(raw) ? raw : [])
      .filter(
        (w) => w && [w.x, w.y, w.width, w.height].every(Number.isFinite) && w.width >= 160 && w.height >= 100
      )
      .slice(0, 12)
      .map((w, i) => ({
        hwnd: Number(w.hwnd) || 0,
        title: String(w.title || 'Desktop Window'),
        isForeground: !!w.isForeground,
        x: w.x - origin.x,
        y: w.y - origin.y,
        width: w.width,
        height: w.height,
        topLedgeY: (w.topLedgeY ?? w.y) - origin.y,
        zIndex: Number(w.zIndex ?? i)
      }))
      .filter((w) => w.x < p.windowWidth && w.y < p.windowHeight && w.x + w.width > 0 && w.y + w.height > 0);
  }
  function bounds(p, win, panel) {
    if (!panel)
      return { x: win.x, y: win.topLedgeY, width: win.width, height: win.height, left: true, right: true };
    return { ...panel, x: win.x + panel.x, y: win.y + panel.y };
  }
  function blocked(p, w, x, y, halfW, halfH) {
    return p.desktopWindows.some(
      (v) =>
        v.hwnd !== w.hwnd &&
        v.zIndex < w.zIndex &&
        v.x < x + halfW &&
        v.x + v.width > x - halfW &&
        v.y < y + halfH &&
        v.y + v.height > y - halfH
    );
  }
  // Find a visible segment on the top edge. Avoid landing behind overlapping windows.
  function target(p, w, panel = null, sideHint = null, seat = null, forceHang = false) {
    const r = bounds(p, w, panel),
      h = p.height,
      width = p.width;
    if (![r.x, r.y, r.width, r.height].every(Number.isFinite) || r.width < width * 0.62) return null;
    const left = p.leftWallX,
      right = p.rightWallX + width;
    // The roaming ceiling includes a 20 pt safety gutter. A maximized
    // titlebar starts at the actual display edge, above that gutter.
    const monitor = p.displayTopology?.monitors?.find((m) => m.id === p.activeMonitorId);
    const visibleTop = monitor?.localBounds.y ?? 0;
    if (r.y < visibleTop || r.y > p.floorY + 0.48 * h || r.x + r.width < left || r.x > right) return null;
    // Reserve the same headroom we use to place the seated sprite.
    const seatLine = seatHeight(p);
    const hang = forceHang || r.y - (monitor?.localWorkArea.y ?? visibleTop) < seatLine * h;
    const clips = p.shell?.capabilities?.clips || library?.record(p.shell)?.files;
    const rig = library?.record(p.shell)?.rig;
    const grip = hang ? library?.edgeGrip(p.shell, p.wardrobe?.off, forceHang) : null;
    if (hang && ((!forceHang && panel) || !grip || !p.ceilingWalkEnabled)) return null;
    if (grip?.sling) grip.seatLine = seatLine;
    const contact = hang ? grip.contact : seatLine;
    const y = r.y - contact * h;
    if (hang && y > p.floorY) return null;
    const lo = Math.max(left + width * 0.5, r.x + width * 0.31),
      hi = Math.min(right - width * 0.5, r.x + r.width - width * 0.31);
    if (hi < lo) return null;
    const nearLeft = Math.abs(p.x + width / 2 - r.x) <= Math.abs(p.x + width / 2 - r.x - r.width);
    const first = sideHint || (nearLeft ? 'left' : 'right');
    const sides = [first, first === 'left' ? 'right' : 'left'];
    let direct = null;
    for (const side of sides) {
      const onLeft = side === 'left';
      const edge = r.x + (onLeft ? 0 : r.width);
      // At large avatar sizes the outside margin can be narrower than the body.
      // Grip the inside face instead, keeping the hands on the same vertical edge.
      const outside = onLeft ? edge - left > width * 0.6 : right - edge > width * 0.6;
      const faceRight = onLeft === outside;
      const handX = edge - (faceRight ? 0.95 : 0.05) * width;
      // A maximized window sits at the physical monitor rim, outside the
      // roaming gutter. Reject sides that are actually on another display.
      const screenLeft = monitor?.localBounds.x ?? 0;
      const screenRight = screenLeft + (monitor?.localBounds.width ?? p.windowWidth);
      const enoughSpace = (outside || r.width > width * 0.7) && edge >= screenLeft && edge <= screenRight &&
        handX >= screenLeft - width * 0.35 && handX <= screenRight - width * 0.65;
      const depth = Math.min(r.height * 0.8, Math.max(h * 1.65, r.height * 0.62));
      const grabY = Math.min(p.floorY - 0.17 * h, r.y + depth - 0.11 * h);
      const canClimb =
        p.wallClimbEnabled &&
        (!clips || rig || Boolean(clips.climb || clips.climb_wall || clips.grab_wall)) &&
        r[side] &&
        enoughSpace &&
        grabY > y + 0.46 * h &&
        !blocked(p, w, edge, (r.y + grabY) / 2, width * 0.22, Math.abs(grabY - r.y) / 2);
      const values =
        seat != null ? [r.x + seat * r.width] : [edge + (onLeft ? 1 : -1) * width * 0.54, (lo + hi) / 2, lo, hi];
      for (const candidate of values) {
        const mid = clamp(candidate, lo, hi);
        // Test the visible body above the seat as well as the feet below.
        if (blocked(p, w, mid, y + .48 * h, width * .31, h * .44)) continue;
        const t = {
          x: mid - width * 0.5,
          y,
          contact,
          grip,
          hang,
          side,
          faceRight,
          handX,
          grabY,
          seat: (mid - r.x) / r.width,
          climb: canClimb && Math.abs(edge - mid) < width * 1.25
        };
        if (t.climb) return t;
        if (!direct) direct = t;
      }
      if (seat != null) break;
    }
    return direct;
  }
  function choices(p, panels = [], panelWindowId = null) {
    const results = [];
    const wins = p.desktopWindows
      .slice()
      .sort((a, b) => Number(b.isForeground) - Number(a.isForeground) || a.zIndex - b.zIndex);
    for (const w of wins) {
      if (!w.hwnd) continue;
      const top = target(p, w);
      if (top) results.push({ win: w, panel: null, goal: top });
      if (w.hwnd === panelWindowId) {
        for (const panel of panels) {
          const t = target(p, w, panel);
          if (t) results.push({ win: w, panel, goal: t });
        }
      }
    }
    return results;
  }
  function pose(p, state) {
    p.setState(state);
    p.currentActionDef = null;
    p.currentPoseFrame = null;
    if (state === 'ledge_dangle') {
      p.currentActionName = 'WindowLedgeDangle';
      p.currentFallbackGif = p.surfaceRoute.goal.hang ? 'ceiling.gif' : 'sit.gif';
    }
  }
  function phase(p, name, state, seconds = 0) {
    const r = p.surfaceRoute;
    Object.assign(r, { expected: state, phase: name, t: 0, seconds, x0: p.x, y0: p.y });
    pose(p, state);
  }
  function launch(p) {
    const r = p.surfaceRoute,
      t = r.goal;
    const dx = (r.useEdge ? t.handX : t.x) - p.x,
      dy = (r.useEdge ? t.grabY : t.y) - p.y;
    p.isFacingRight = dx > 0;
    const duration = motion.launch_time(dx, dy, p.width);
    phase(p, r.useEdge ? 'catch' : 'leap', 'jump', duration);
  }
  function begin(p, choice, preferClimb = true, placed = false) {
    if (!choice || p.windowSensing === false || p.isDragging || p.isPinned || p.isSnoozed) return false;
    p.groupPlay?.cancel?.('surface visit');
    p.cancelRide?.();
    const { win, panel, goal, seatOnly = false, manualHang = false } = choice;
    if (seatOnly || manualHang) {
      p.interruptPlan?.(manualHang ? 'hang from an edge' : 'sit on an edge');
      p.groupPlay = null;
      p._raceSpeedOverride = 0;
    }
    p.frontFlight = null;
    p.detachFromStack?.(false);
    p.setQaHoldMode(false);
    p.customActionHoldRemainingMs = 0;
    p.actionQueue = [];
    p.currentPoseFrame = null;
    p._activeClimbWindow = null;
    p.activeWindowLedge = null;
    p._pendingLedgeTarget = null;
    p.vx = p.vy = 0;
    p.surfaceRoute = { id: win.hwnd, win, panel, goal, seatOnly, placed, live: !!choice.live,
      manualHang, direction: 0,
      useEdge: preferClimb && goal.climb && p.paceFactor > 0 && p.y > goal.y + 0.45 * p.height };
    if (placed) {
      perch(p);
      return true;
    }
    const gap = (p.surfaceRoute.useEdge ? goal.handX : goal.x) - p.x;
    if (p.paceFactor > 0 && Math.abs(gap) > p.width * 1.1 && Math.abs(p.y - p.floorY) < 4) {
      p.isFacingRight = gap > 0;
      phase(p, 'approach', Math.abs(gap) > p.width * 1.9 ? 'run' : 'walk');
    } else launch(p);
    return true;
  }
  // Both sources use window-relative points. Scan results can be shared
  // across drags until the next scan, a reflow or the end of the scan cycle.
  function panelSnapshot(p, id, items, lifetime) {
    const win = p.desktopWindows.find(w => w.hwnd === id);
    if (!win || !Array.isArray(items) || !items.length || p.windowSensing === false) return null;
    const valid = items.filter(b => b && [b.x, b.y, b.width, b.height].every(Number.isFinite) &&
      b.x >= 0 && b.y >= 0 && b.width > 0 && b.height >= 0 && b.x + b.width <= win.width && b.y < win.height);
    return valid.length ? { id, width: win.width, height: win.height, items: valid.slice(0, 64),
      until: performance.now() + lifetime } : null;
  }
  function currentPanels(p, snapshot) {
    if (!snapshot || snapshot.until < performance.now()) return false;
    const w = p.desktopWindows.find(w => w.hwnd === snapshot.id);
    return !!w && w.width === snapshot.width && w.height === snapshot.height && foreground(p, w);
  }
  function foreground(p, win) {
    // With the overlay itself focused there may be no foreground app window.
    return win.isForeground || !p.desktopWindows.some(other => other.isForeground);
  }
  // The guide and the release must agree. Accept either the pointer on
  // the edge or the sprite resting on it, even at the largest desktop size.
  function dropTarget(p) {
    if (p.isPinned || p.isSnoozed || p.windowSensing === false || !p.desktopWindows.length) return null;
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    const tolerance = clamp(p.height * 0.29, 12, 44);
    let best = null, distance = Infinity;
    function consider(win, panel = null, live = false) {
      const edge = bounds(p, win, panel);
      if (cx < edge.x || cx > edge.x + edge.width) return;
      const goal = target(p, win, panel, null, (cx - edge.x) / edge.width);
      if (!goal || Math.abs(goal.x - p.x) > tolerance) return;
      const pointerGap = Math.abs(cy - edge.y);
      let gap = Math.abs(goal.y - p.y);
      if (!goal.hang) gap = Math.min(gap, pointerGap, Math.abs(p.y + p.height - edge.y));
      else if (p.shell?.capabilities?.motion?.overheadGrip) gap = Math.min(gap, pointerGap);
      if (gap > tolerance) return;
      const score = (goal.hang ? p.height : 0) + gap + pointerGap * .1;
      if (score >= distance) return;
      distance = score;
      best = { win, panel, goal, edge, live, seatOnly: !goal.hang };
    }
    for (const w of p.desktopWindows) {
      if (!w.hwnd) continue;
      consider(w);
      for (const snapshot of [p.componentPanels, p.scannedPanels]) {
        if (snapshot?.id !== w.hwnd || !currentPanels(p, snapshot)) continue;
        for (const panel of snapshot.items) consider(w, panel, snapshot === p.componentPanels);
      }
    }
    return best;
  }

  function release(p, fall = false) {
    if (!p.surfaceRoute) return;
    p.surfaceRoute = null;
    p.activeWindowLedge = null;
    p._climbWallSide = null;
    if (fall && !p.isDragging) {
      p.vx = 0;
      p.vy = 1.2;
      if (p.shell?.capabilities?.clips?.descend && p.floorY - p.y > p.height) p.beginDescent();
      else p.setState(p.y < p.floorY - 2 ? 'fall' : 'idle');
      p.behaviorCountdown = 1500;
    }
  }
  function refresh(p) {
    const r = p.surfaceRoute;
    if (!r) return;
    const win = p.desktopWindows.find((w) => w.hwnd === r.id);
    // Internal dividers are sampled once. A resize can completely reflow them.
    if (!win || (r.panel && (win.width !== r.win.width || win.height !== r.win.height ||
        !foreground(p, win)))) return release(p, true);
    const next = target(p, win, r.panel, r.goal.side, r.goal.seat, r.manualHang);
    if (!next || (r.seatOnly && next.hang) || (r.useEdge && !next.climb && r.phase !== 'perch')) return release(p, true);
    r.win = win;
    if (r.phase === 'perch') {
      // Briefly lean against horizontal window motion, keeping the contact
      // point fixed. Decay in seconds so all frame rate profiles agree.
      r.lean = clamp((r.lean || 0) - (next.x - r.goal.x) * 9 / p.width, -7, 7);
      p.activeWindowLedge = win;
      p.x = next.x;
      p.y = next.y;
      p.currentFallbackGif = next.hang ? 'ceiling.gif' : 'sit.gif';
    }
    r.goal = next;
  }
  // Preserve the exact contact when switching from sitting to hanging.
  // Otherwise start near the middle so either direction is available.
  function hang(p) {
    const r = p.surfaceRoute;
    if (r?.phase === 'perch') {
      const goal = target(p, r.win, r.panel, r.goal.side, r.goal.seat, true);
      return !!goal && begin(p, { ...r, goal, seatOnly: false, manualHang: true }, false, true);
    }
    const wins = p.desktopWindows.slice().sort((a, b) =>
      Number(b.isForeground) - Number(a.isForeground) || a.zIndex - b.zIndex);
    for (const win of wins) {
      if (!win.hwnd) continue;
      const goal = target(p, win, null, null, .5, true) || target(p, win, null, null, null, true);
      if (goal) return begin(p, { win, panel: null, goal, manualHang: true }, false);
    }
    return false;
  }

  function steer(p, direction) {
    const r = p.surfaceRoute;
    if (!r?.goal.hang || ![-1, 0, 1].includes(direction) || p.isPinned || p.isDragging ||
        p.isSnoozed || !p.ceilingWalkEnabled || p.windowSensing === false) return false;
    p.interruptPlan?.('move along an edge');
    r.automatic = false;
    r.manualHang = true;
    r.direction = direction;
    if (direction) p.isFacingRight = direction > 0;
    return true;
  }

  function traverse(p, r, dt) {
    if (!p.ceilingWalkEnabled || p.windowSensing === false) return release(p, true);
    if (!r.direction || p.isAttentiveHold) return;
    const edge = bounds(p, r.win, r.panel);
    const stride = p.shell?.capabilities?.motion?.overheadGrip ? 156 / 804 : .55;
    const x = p.x + r.direction * p.width * stride * dt;
    // Store the new window-relative contact, so the next bounds update
    // cannot snap the shell back to the spot where it first grabbed on.
    const seat = (x + p.width / 2 - edge.x) / edge.width;
    const next = target(p, r.win, r.panel, r.goal.side, seat, true);
    if (!next) {
      r.direction = 0;
      return;
    }
    r.goal = next;
    p.x = next.x;
    p.y = next.y;
    if (Math.abs(p.x - x) > 1e-6) r.direction = 0;
  }

  function perch(p) {
    const r = p.surfaceRoute;
    p.activeWindowLedge = r.win;
    p.x = r.goal.x;
    p.y = r.goal.y;
    p.isFacingRight = r.direction ? r.direction > 0 : r.goal.side === 'right';
    phase(p, 'perch', 'ledge_dangle');
  }
  function tick(p, dt) {
    const r = p.surfaceRoute;
    if (!r) return;
    const t = r.goal;
    r.t += dt;
    p.stateTimer += dt * 1000;
    const u = Math.min(1, r.t / (r.seconds || 1));
    if (r.phase === 'approach') {
      const gap = (r.useEdge ? t.handX : t.x) - p.x;
      p.isFacingRight = gap > 0;
      motion.approach(p.x, gap, p.width, speed(p, p.state), dt);
      p.x = motion.frame[0];
      if (motion.frame[4]) launch(p);
    } else if (r.phase === 'catch' || r.phase === 'leap') {
      const tx = r.useEdge ? t.handX : t.x,
        ty = r.useEdge ? t.grabY : t.y;
      motion.transfer(r.x0, r.y0, tx, ty, u, p.height, p.ceilingY, false);
      p.x = motion.frame[0];
      p.y = motion.frame[1];
      if (p.state === 'jump' && motion.frame[4]) {
        r.expected = 'fall';
        pose(p, 'fall');
      }
      if (u === 1) {
        if (!r.useEdge) return perch(p);
        p.isFacingRight = t.faceRight;
        phase(p, 'climb', 'climb');
      }
    } else if (r.phase === 'climb') {
      p.x = t.handX;
      p.isFacingRight = t.faceRight;
      // A push or pull maintains hand contact at the grab point for the clip.
      if (r.gesture && r.contactSeconds && r.t < r.contactSeconds) return;
      motion.climb(p.y, t.y, t.hang, p.height, p.paceFactor, dt);
      p.y = motion.frame[1];
      if (motion.frame[4]) phase(p, 'mantle', 'jump', r.pullUpSeconds || 0.44);
    } else if (r.phase === 'mantle') {
      motion.transfer(r.x0, r.y0, t.x, t.y, u, p.height, p.ceilingY, true);
      p.x = motion.frame[0];
      p.y = motion.frame[1];
      if (u === 1) perch(p);
    } else if (r.phase === 'perch') {
      if (r.lean) r.lean = Math.abs(r.lean) < 0.05 ? 0 : r.lean * Math.exp(-5 * dt);
      if (t.hang) traverse(p, r, dt);
      if (!r.manualHang && !(r.placed && r.seatOnly) && r.t >= p.perchSeconds) release(p, true);
    }
  }
  // The first four drawings gather weight on the floor. Launch only once
  // the feet extend and keep the contact drawing pinned through recovery.
  function startFront(p, action) {
    const map = p.shell?.capabilities?.clips;
    if (!map?.jump_front || !map.fall_front || !map.landing_front) return false;
    const standing = !['walk', 'run', 'climb', 'crawl'].includes(p.state);
    const jump = action === 'jump_front' || (standing && ['jump', 'Jumping', 'jump_very_high'].includes(action));
    const fall = action === 'fall_front' || (standing && ['fall', 'Falling', 'Fall'].includes(action));
    const land = ['landing_front', 'land', 'landing', 'Landing'].includes(action);
    if (!jump && !fall && !land) return false;
    const room = Math.max(0, p.floorY - p.ceilingY);
    const mode = land ? 3 : fall ? 2 : action === 'jump_very_high' ? 1 : 0;
    motion.front_start(room, p.height, p.gravity, p.floorY - p.y, mode, p.floatOnFall);
    const [drop, down] = motion.frame;
    p.frontFlight = { time: 0, drop, up: jump ? 0.42 : 0, float: p.floatOnFall, down };
    p.actionQueue = [];
    p.currentActionDef = null;
    p.currentPoseFrame = null;
    p.vx = p.vy = 0;
    p.y = fall ? p.floorY - drop : p.floorY;
    p.setState(jump ? 'jump' : fall ? 'fall' : 'land');
    return true;
  }
  function tickFront(p, dt) {
    const f = p.frontFlight;
    f.time += dt;
    motion.front(f.time, f.up, f.down, f.drop, f.float, p.floorY, p.ceilingY, p.y, dt);
    const [, y, , vy, phase] = motion.frame;
    if (phase === 1 && p.state !== 'fall') p.setState('fall');
    if (phase >= 2 && p.state !== 'land') p.setState('land');
    p.y = y;
    p.vy = vy;
    if (phase === 3) {
      p.frontFlight = null;
      if (p.qaHoldMode && p._qaRepeatAction) p.triggerAction(p._qaRepeatAction, { qaHold: true });
      else {
        p.setState('idle');
        p.behaviorCountdown = 1550;
      }
      return;
    }
    p.stateTimer += dt * 1000;
  }
  return {
    motion,
    modeId,
    startFront,
    tickFront,
    settings,
    localWindows,
    speed,
    gait,
    choices,
    panelSnapshot,
    currentPanels,
    dropTarget,
    seatHeight,
    target,
    hang,
    steer,
    begin,
    refresh,
    release,
    tick,
    isYor
  };
})();
if (typeof module !== 'undefined') module.exports = SurfaceMotion;
