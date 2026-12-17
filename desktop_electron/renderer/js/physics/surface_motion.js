'use strict';

// Coordinates are in overlay points. Strides and contact points are fractions
// of the square actor frame, measured on both ShellLoom exports.
const SurfaceMotion = (() => {
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const smooth = (t) => t * t * (3 - 2 * t);
  const library = typeof ShellLibrary !== 'undefined' ? ShellLibrary :
    (typeof require === 'function' ? require('../shell_library.js') : null);
  const isYor = (p) => /^yor_(?:plugsuit(?:_hd)?|thorn_dress_hd)$/.test(p.assetDir);
  const value = (v, d, lo, hi) => (Number.isFinite(+v) ? clamp(Math.round(+v), lo, hi) : d);
  function settings(p, s = {}) {
    p.walkSteps = value(s.yor_walk_steps, p.walkSteps ?? 6, 2, 16);
    p.runSteps = value(s.yor_run_steps, p.runSteps ?? 6, 2, 16);
    if (s.window_sensing_enabled !== undefined) p.windowSensing = Boolean(s.window_sensing_enabled);
    p.perchSeconds = value(s.window_perch_seconds, p.perchSeconds ?? 12, 4, 40);
  }
  function speed(p, mode) {
    // 12 contacts sampled at ~12.8 / 256 px for walking. The running sole
    // advances 28 / 320 per cel, with 16 cels in 670 ms (500 ms for a dash).
    const ratio = mode === 'walk' ? 0.6 : 1.4 / (mode === 'dash' ? 0.5 : 0.67);
    return p.width * ratio * clamp(p.paceFactor, 0, 3);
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
    const delta = Math.min(speed(p, stride.mode) * dt, p.qaHoldMode ? Infinity : stride.remaining * p.width);
    const dir = p.isFacingRight ? 1 : -1;
    p.x = clamp(p.x + dir * delta, p.leftWallX, p.rightWallX);
    if (!p.qaHoldMode) stride.remaining -= delta / p.width;
    const wall = dir > 0 ? p.x >= p.rightWallX : p.x <= p.leftWallX;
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
  function target(p, w, panel = null, sideHint = null, seat = null) {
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
    // The palms in both Pastoral ledge drawings meet the sill at 76%.
    const hang = r.y - (monitor?.localWorkArea.y ?? visibleTop) < (p.assetDir === 'ruby_pastoral_hd' ? 0.76 : 0.59) * h;
    const clips = p.shell?.capabilities?.clips || library?.record(p.shell)?.files;
    const rig = library?.record(p.shell)?.rig;
    const overhead = rig || clips?.ceiling || clips?.grab_ceiling || clips?.climb_ceiling;
    if (hang && (panel || !overhead || !p.ceilingWalkEnabled)) return null;
    const y = hang ? r.y - 0.06 * h : r.y - (isYor(p) ? 0.59 : 0.76) * h;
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
        if (blocked(p, w, mid, r.y, width * 0.31, h * 0.34)) continue;
        const t = {
          x: mid - width * 0.5,
          y,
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
    const duration = clamp(0.32 + Math.hypot(dx, dy) / Math.max(410, p.width * 5), 0.36, 1.65);
    phase(p, r.useEdge ? 'catch' : 'leap', 'jump', duration);
  }
  function begin(p, choice, preferClimb = true, placed = false) {
    if (!choice || p.windowSensing === false || p.isDragging || p.isPinned || p.isSnoozed) return false;
    const { win, panel, goal } = choice;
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
    p.surfaceRoute = { id: win.hwnd, win, panel, goal, useEdge: preferClimb && goal.climb && p.y > goal.y + 0.45 * p.height };
    if (placed) {
      perch(p);
      return true;
    }
    const gap = (p.surfaceRoute.useEdge ? goal.handX : goal.x) - p.x;
    if (Math.abs(gap) > p.width * 1.1 && Math.abs(p.y - p.floorY) < 4) {
      p.isFacingRight = gap > 0;
      phase(p, 'approach', Math.abs(gap) > p.width * 1.9 ? 'run' : 'walk');
    } else launch(p);
    return true;
  }
  // A gentle drop keeps its horizontal position. Throws and obscured ledges
  // retain normal gravity, and the center of a maximized window isn't a seat.
  function dropTarget(p) {
    if (p.isPinned || p.isSnoozed || p.windowSensing === false || !p.desktopWindows.length) return null;
    const cx = p.x + p.width / 2;
    const tolerance = clamp(p.height * 0.29, 12, 44);
    for (const w of p.desktopWindows) {
      if (!w.hwnd || cx < w.x || cx > w.x + w.width) continue;
      const goal = target(p, w, null, null, (cx - w.x) / w.width);
      if (!goal || Math.abs(goal.x - p.x) > tolerance || Math.abs(goal.y - p.y) > tolerance) continue;
      return { win: w, goal, panel: null };
    }
    return null;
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
    if (!win || (r.panel && (win.width !== r.win.width || win.height !== r.win.height))) return release(p, true);
    const next = target(p, win, r.panel, r.goal.side, r.goal.seat);
    if (!next || (r.useEdge && !next.climb && r.phase !== 'perch')) return release(p, true);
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
  function perch(p) {
    const r = p.surfaceRoute;
    p.activeWindowLedge = r.win;
    p.x = r.goal.x;
    p.y = r.goal.y;
    p.isFacingRight = r.goal.side === 'right';
    phase(p, 'perch', 'ledge_dangle');
  }
  function tick(p, dt) {
    const r = p.surfaceRoute;
    if (!r) return;
    const t = r.goal;
    r.t += dt;
    p.stateTimer += dt * 1000;
    const u = Math.min(1, r.t / (r.seconds || 1)),
      eased = smooth(u);
    if (r.phase === 'approach') {
      const gap = (r.useEdge ? t.handX : t.x) - p.x;
      p.isFacingRight = gap > 0;
      const advance = Math.max(p.width * 0.6, speed(p, p.state)) * dt;
      p.x += Math.sign(gap) * Math.min(advance, Math.max(0, Math.abs(gap) - p.width * 0.57));
      if (Math.abs(gap) <= p.width * 0.6 + advance) launch(p);
    } else if (r.phase === 'catch' || r.phase === 'leap') {
      const tx = r.useEdge ? t.handX : t.x,
        ty = r.useEdge ? t.grabY : t.y;
      p.x = r.x0 + (tx - r.x0) * eased;
      const arc = clamp(p.height * 0.38 + Math.abs(ty - r.y0) * 0.36, 22, p.height * 1.55);
      p.y = Math.max(Math.min(ty, p.ceilingY, r.y0), r.y0 + (ty - r.y0) * u - 4 * arc * u * (1 - u));
      // A transfer from a higher perch lands directly on the lower surface.
      // Switch to the descent drawing at the apex of the actual parabola.
      if (p.state === 'jump' && ty - r.y0 > 4 * arc * (1 - 2 * u) && u < 0.9) {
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
      const lip = t.y + (t.hang ? 0.15 : 0.54) * p.height;
      const step = p.height * 0.86 * clamp(p.paceFactor, 0.6, 1.6) * dt;
      p.y += clamp(lip - p.y, -step, step);
      if (Math.abs(p.y - lip) < 0.5) phase(p, 'mantle', 'jump', r.pullUpSeconds || 0.44);
    } else if (r.phase === 'mantle') {
      p.x = r.x0 + (t.x - r.x0) * eased;
      p.y = Math.max(Math.min(t.y, p.ceilingY), r.y0 + (t.y - r.y0) * eased - p.height * 0.16 * 4 * u * (1 - u));
      if (u === 1) perch(p);
    } else if (r.phase === 'perch') {
      if (r.lean) r.lean = Math.abs(r.lean) < 0.05 ? 0 : r.lean * Math.exp(-5 * dt);
      if (r.t >= p.perchSeconds) release(p, true);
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
    const rise = action === 'jump_very_high' ? room * 0.8 : Math.min(room * 0.85, p.height * 0.91);
    const drop = fall ? (p.y < p.floorY - 5 ? p.floorY - p.y : room * 0.77) : rise;
    p.frontFlight = {
      time: 0,
      drop,
      up: jump ? 0.42 : 0,
      // 160 ms of acceleration followed by the same 180 px/s limit as free fall.
      float: p.floatOnFall,
      down: land ? 0 : p.floatOnFall ? Math.max(0.5, drop / 180 + 0.08) : clamp(Math.sqrt((2 * drop) / (Math.max(0.3, p.gravity) * 2600)), 0.31, 0.87)
    };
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
    const from = p.y;
    if (f.time < f.up) {
      const t = clamp((f.time - 0.16) / (f.up - 0.16), 0, 1);
      p.y = p.floorY - f.drop * t * (2 - t);
    } else if (f.time < f.up + f.down) {
      if (p.state !== 'fall') p.setState('fall');
      const elapsed = f.time - f.up;
      const progress = f.float
        ? (elapsed < 0.16 ? elapsed * elapsed / 0.32 : elapsed - 0.08) / (f.down - 0.08)
        : (elapsed / f.down) ** 2;
      p.y = p.floorY - f.drop * (1 - progress);
    } else {
      if (p.state !== 'land') p.setState('land');
      p.y = p.floorY;
      if (f.time >= f.up + f.down + 0.42) {
        p.frontFlight = null;
        p.vy = 0;
        if (p.qaHoldMode && p._qaRepeatAction) p.triggerAction(p._qaRepeatAction, { qaHold: true });
        else {
          p.setState('idle');
          p.behaviorCountdown = 1550;
        }
        return;
      }
    }
    p.y = clamp(p.y, p.ceilingY, p.floorY);
    p.vy = p.state === 'land' || dt <= 0 ? 0 : (p.y - from) / (dt * 60);
    p.stateTimer += dt * 1000;
  }
  return {
    startFront,
    tickFront,
    settings,
    localWindows,
    speed,
    gait,
    choices,
    dropTarget,
    target,
    begin,
    refresh,
    release,
    tick,
    isYor
  };
})();
if (typeof module !== 'undefined') module.exports = SurfaceMotion;
