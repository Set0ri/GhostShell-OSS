/**
 * Interaction motion for Electron windows.
 * Animate in SVG user units inside the existing viewBox, leaving the outer
 * SVG, button, layout transforms and hit test bounds alone.
 */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const priority = { entrance: 0, hover: 1, focus: 1, press: 2, live: 3 };
  const playing = new Map();
  const revealed = new WeakSet();
  const pilotDuration = 350;
  const pilotApex = .28;
  const pilotLanding = .8;
  const deployPresses = new Map();
  const deployKey = button => button.id || button.dataset.actionShellId || button;
  const glyph = 'svg[data-shell-icon]';
  const unavailable = ':disabled, [aria-disabled="true"], [inert]';
  const control = 'button, a[href], summary, label, .shell-hover-pill, [role="button"], ' +
    '[role="option"], [role="menuitem"], [role="tab"], [role="switch"], [data-shell-control]';
  const svgNS = 'http://www.w3.org/2000/svg';
  const ink = 'currentColor';
  const middle = '12px 12px';
  const still = 'none';
  const move = (x, y) => 'translate(' + x + 'px,' + y + 'px)';
  const turn = degrees => 'rotate(' + degrees + 'deg)';
  const zoom = (x, y = x) => 'scale(' + x + ',' + y + ')';

  // The three icon libraries use different names for the same actions.
  const aliases = {
    shells: 'logo', trayTalk: 'chat', trayVision: 'eye', vision: 'eye', trayControls: 'settings',
    traySparkles: 'signature', trayTreat: 'treat', trayCenter: 'center', trayPlay: 'play',
    trayPin: 'pin', trayScale: 'size', scale: 'size', trayClimb: 'climb', trayMoon: 'snooze',
    trayGauge: 'gauge', trayBolt: 'zap', traySun: 'light', trayTheme: 'theme',
    trayMeat: 'meat', trayCoin: 'coin', trayCake: 'cake', snack: 'cake',
    trayDismiss: 'dismiss', trayMic: 'mic', trayCamera: 'camera', trayAttach: 'photo',
    trayScreen: 'monitor', trayVideo: 'video', trayScan: 'visionScan', trayClose: 'xCircle',
    panelLeftOpen: 'sidebarExpand', panelLeftClose: 'sidebarCollapse', penLine: 'pencil',
    atSign: 'atSymbol', grid: 'dashboard', terminal: 'commandLine', maximize2: 'expand',
    flask: 'labs', crosshair: 'center', palette: 'theme', power: 'recall', award: 'trophy'
  };

  function shape(parent, tag, attrs = {}) {
    const node = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent.append(node);
    return node;
  }

  // These gestures hold their final pose. Each icon uses one duration so
  // all of its parts can run back together, even halfway through a hover.
  function holdHover(svg, key, press = false, elapsed = 0) {
    const button = svg.closest(control) || svg.parentElement;
    if (!button) return;
    const previous = playing.get(svg);
    if (previous) return previous.enter(press);

    const [first, second] = svg.children;
    const d = first.getAttribute('d');
    const tracks = [];
    const extras = [];
    let duration = 420;
    function add(tag, attrs) {
      const node = shape(svg, tag, attrs);
      extras.push(node);
      return node;
    }
    function play(node, frames) {
      tracks.push(node.animate(frames, { duration, fill: 'both' }));
    }
    function pose(node, transforms, origin = middle) {
      play(node, { transform: transforms, transformOrigin: origin, easing: 'cubic-bezier(.35,0,.24,1)' });
    }
    function cutouts(paths) {
      play(first, { d: paths.map(path => 'path("' + path + '")'), easing: 'ease-in-out' });
    }

    switch (key) {
      case 'deploy':
      case 'emptyShell': {
        duration = pilotDuration;
        if (key === 'deploy') {
          // Lift the full-size ghost into the rail pilot's position at the
          // top of its arc. Both controls then use the same drop and settle.
          const artwork = window.HudIcons.HUD_ICON_PATHS;
          const layer = add('g', { 'pointer-events': 'none' });
          layer.innerHTML = artwork.emptyShell;
          const recalled = svg.dataset.shellIcon === 'recall';
          if (recalled) layer.firstElementChild.outerHTML = artwork.deploy;
          const ghost = recalled ? layer.firstElementChild : first;
          const shell = recalled ? first : layer.firstElementChild;
          const lifted = move(0, -16) + zoom(.4);
          play(ghost, {
            transformOrigin: [middle, middle], transform: [still, lifted, lifted, lifted],
            opacity: [1, 1, 0, 0], offset: [0, .27, pilotApex, 1], easing: ['ease-in-out', 'linear', 'linear']
          });
          play(shell, [
            { transform: move(0, 6), opacity: 0 },
            { transform: still, opacity: 1, offset: .32 },
            { transform: still, opacity: 1 }
          ]);
        }
        play(svg.querySelector('.shell-pilot'), [
          { transform: move(0, -10), opacity: 0 },
          ...(key === 'deploy' ? [{ transform: move(0, -7), opacity: 0, offset: .27 }] : []),
          { transform: move(0, -7), opacity: 1, offset: pilotApex, easing: 'cubic-bezier(.32,0,.36,1)' },
          { transform: move(0, .8), opacity: 1, offset: pilotLanding, easing: 'ease-out' },
          { transform: move(0, 0), opacity: 1 }
        ]);
        break;
      }
      case 'variantPicker': {
        // Turn the top card over, swapping the cutout only when it's edge-on.
        duration = 500;
        const face = second.firstElementChild;
        const front = face.getAttribute('d');
        const reverse = front.slice(0, front.indexOf('Z') + 1) +
          'M14 6.2Q14.9 11.2 19.6 12.5Q14.9 13.8 14 18.8Q13.1 13.8 8.4 12.5Q13.1 11.2 14 6.2Z';
        const edge = .44;
        play(face, { d: [front, front, reverse, reverse].map(path => 'path("' + path + '")'),
          offset: [0, edge, edge, 1] });
        play(second, {
          transformOrigin: '14px 12.5px',
          transform: [still, move(.5, -1) + turn(-5) + zoom(.85, 1.04),
            move(1, -2) + turn(-8) + zoom(.1, 1.1), move(.8, -1.7) + turn(-2) + zoom(1.07),
            move(.6, -1) + turn(-5)],
          offset: [0, .2, edge, .77, 1],
          easing: ['ease-in', 'ease-in', 'ease-out', 'ease-in-out']
        });
        pose(first, [still, move(-.6, 1) + turn(-6), move(-.3, .5) + turn(-3)]);
        break;
      }
      case 'islandPicker': {
        // The palm catches the breeze as the island lifts off its shadow.
        duration = 560;
        const [sun, palm, rock] = svg.children;
        const shadow = add('ellipse', { cx: 12, cy: 24.5, rx: 6, ry: 1.2, opacity: .28 });
        pose(shadow, [zoom(0), zoom(1), zoom(.84)], '12px 24.5px');
        const lift = [still, move(0, -1.6), move(0, -2.6), move(0, -2)];
        pose(rock, lift);
        pose(palm, [still, lift[1] + turn(-15), lift[2] + turn(2), lift[3] + turn(-7)], '11px 14px');
        pose(sun, [still, move(1, -1.4), move(1.4, -2) + zoom(1.08)], '18.4px 5.2px');
        const rays = add('path', { d: 'M0 -6V-4M0 4V6M-5.2 -3L-3.46 -2M3.46 2L5.2 3M-5.2 3L-3.46 2M3.46 -2L5.2 -3',
          stroke: ink, 'stroke-linecap': 'round', 'stroke-width': 1.35 });
        pose(rays, [move(18.4, 5.2) + zoom(0), move(19.4, 3.8) + zoom(0),
          move(19.8, 3.2) + turn(22) + zoom(1.1), move(19.8, 3.2) + turn(30)], '0 0');
        break;
      }
      case 'shelldex': {
        // Fan the cards from the bottom edge. A foil glint catches the corner.
        pose(first, [still, move(-.8, .8) + turn(-17), move(-.5, .5) + turn(-14)], '12px 19px');
        pose(second, [still, move(1, -2.5) + turn(10), move(1, -2) + turn(8)], '14px 19px');
        const glint = add('path', { d: 'M0 -4Q.5 -.5 3.6 0Q.5 .5 0 4Q-.5 .5 -3.6 0Q-.5 -.5 0 -4Z' });
        pose(glint, [move(18, 3) + zoom(0), move(21, 0) + zoom(.4),
          move(23, -1.5) + zoom(1.15), move(23, -1.5) + zoom(.85)], '0 0');
        break;
      }
      case 'chat': {
        // The outer typing dots become eyes. The middle one opens into a smile.
        const bubble = d.slice(0, d.indexOf('ZM') + 1);
        const eye = (x, y) => 'M' + x + ' ' + y + 'a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 1 0 0-2.3Z';
        const dot = 'M10.85 11.15Q10.85 10 12 10Q13.15 10 13.15 11.15Q13.15 12.3 12 12.3Q10.85 12.3 10.85 11.15Z';
        const face = (y, mouth) => bubble + eye(8.3, y) + eye(15.7, y) + mouth;
        cutouts([face(10, dot), face(7.1, dot), face(7.8,
          'M8.6 12.7Q8.9 11.6 10 12.5Q12 14.5 14 12.5Q15.1 11.6 15.4 12.7Q12 18.2 8.6 12.7Z')]);
        pose(first, [still, zoom(1.04, .95), move(0, -.7) + turn(-4)]);
        break;
      }
      case 'labs': {
        // Slosh the actual liquid line and lift the two bubbles off the neck.
        duration = 540;
        // The last two subpaths are the loose bubbles, animated separately.
        const flask = d.split('Z').slice(0, 4).join('Z') + 'Z';
        const wave = (line, left, right) => flask.replace('M8.2 13Q10.7 11.3 13 13Q14.5 14 16 13.4', line)
          .replace('M8.6 16.5', 'M8.6 ' + left).replace('M13.2 16.5', 'M13.2 ' + right);
        cutouts([flask, wave('M9 11.8Q11.5 14.5 13 13Q14 12 15.5 12.6', 15.4, 16),
          wave('M7.7 14Q10 12.7 13 14Q15 15 16.7 14.4', 16.8, 17),
          wave('M7.5 14.3Q10 15.8 13 14.5Q15 13.2 16.6 14.2', 17.2, 16.5)]);
        pose(first, [still, turn(-8), turn(5), turn(-3)], '12px 18px');
        const big = add('circle', { cx: 19.3, cy: 7.2, r: 1.6 });
        const small = add('circle', { cx: 5.1, cy: 8.5, r: 1 });
        pose(big, [still, move(1, -3), move(-1, -7), move(-3, -10)], '19.3px 7.2px');
        pose(small, [still, move(-.8, -2), move(0, -6), move(2, -9)], '5.1px 8.5px');
        const fizz = add('circle', { cx: 11, cy: 0, r: 1.2 });
        pose(fizz, [zoom(0), zoom(0), move(0, -1) + zoom(1.3), move(-1, -4.5)], '11px 0');
        break;
      }
      case 'atelier': {
        // Fill each well in sequence, then tuck a brush into the thumb notch.
        duration = 520;
        const wells = [[6, 11.4, 'rose'], [9, 7, 'amber'], [14.2, 6.4, 'emerald'], [18, 10.4, 'cyan']];
        wells.forEach(([cx, cy, color], i) => {
          const paint = add('circle', { cx, cy, r: 2, fill: 'var(--paint-' + color + ')' });
          play(paint, { transform: [zoom(0), zoom(0), zoom(1.15), zoom(1), zoom(1)], transformOrigin: cx + 'px ' + cy + 'px',
            offset: [0, .05 + i * .13, .28 + i * .13, .43 + i * .13, 1] });
        });
        const brush = add('path', { d: 'M18.2 18.7L21.1 16C24 13.3 26.5 13 24.5 15.7L20 20.4ZM19.1 21.3Q18 24 14 23Q15.5 22 15.8 20.6Q16.2 19.3 17.3 19.6Z' });
        pose(brush, [move(5, -4) + zoom(0), move(4, -3) + zoom(.2), move(-.5, .4) + zoom(1.08), still], '20px 19px');
        break;
      }
      case 'settings': {
        // The small gear engages at the upper right and turns in opposition.
        const pinion = add('path', { d, 'fill-rule': 'evenodd' });
        const drive = move(-2.25, 2.25) + zoom(.8);
        const mesh = move(6.25, -6.25) + zoom(.55);
        pose(first, [still, drive, drive + turn(52), drive + turn(45)]);
        pose(pinion, [move(6, -6) + zoom(0), mesh + turn(22.5), mesh + turn(-29.5), mesh + turn(-22.5)]);
        break;
      }
      case 'user': {
        const heart = add('path', { d: 'M20 9C18 7 15.5 5.5 15.5 3.4C15.5 1 18 .4 20 2.5C22 .4 24.5 1 24.5 3.4C24.5 5.5 22 7 20 9Z' });
        pose(first, [still, move(-2, 0) + turn(-7), move(-1.4, 0) + turn(-4)]);
        pose(heart, [move(-3, 5) + zoom(0), zoom(1.14), zoom(.92)], '20px 5px');
        break;
      }
      case 'sidebarExpand':
      case 'sidebarCollapse': {
        duration = 310;
        const opening = key === 'sidebarExpand';
        const slide = width => d.replace('h-9v14h9', 'h-' + width + 'v14h' + width);
        cutouts([d, slide(opening ? 6 : 12.25), slide(opening ? 6.7 : 11.5)]);
        break;
      }
      default: return;
    }

    const lead = tracks[0];
    function enter(pressed = false) {
      press ||= pressed;
      // A click after a long hover repeats just the landing, without
      // flashing the full-size ghost back over the shell.
      const landAgain = pressed && lead.currentTime >= duration * pilotLanding;
      if (lead.playbackRate > 0 && !landAgain) return;
      for (const track of tracks) {
        if (landAgain) track.currentTime = duration * pilotApex;
        track.playbackRate = 1;
        if (track.currentTime < duration) track.play();
      }
    }
    function leave() {
      if (press && lead.playState !== 'finished') return;
      // play() at zero with a negative rate would jump to the final pose.
      if (!lead.currentTime) return stop();
      for (const track of tracks) {
        track.playbackRate = key === 'emptyShell' || key === 'deploy' ? -.8 : -1.45;
        track.play();
      }
    }
    function stop() {
      if (playing.get(svg)?.stop !== stop) return;
      button.removeEventListener('pointerleave', leave);
      for (const track of tracks) track.cancel();
      for (const extra of extras) extra.remove();
      playing.delete(svg);
    }
    if (elapsed) for (const track of tracks) track.currentTime = elapsed;
    lead.onfinish = () => {
      if (lead.playbackRate < 0 && lead.currentTime === 0) stop();
      else if (press && lead.playState === 'finished' &&
               (svg.dataset.shellIcon === 'recall' || !button.matches(':hover'))) stop();
    };
    button.addEventListener('pointerleave', leave);
    playing.set(svg, { reason: 'hover', enter, stop, lead });
  }

  function perform(svg, reason, stagger = 0) {
    if (reduced.matches || !svg.firstElementChild || !svg.animate ||
        svg.closest(unavailable)) return;
    const name = svg.dataset.shellIcon;
    const live = reason === 'live';
    const key = live ? svg.closest('[data-shell-live]').dataset.shellLive : aliases[name] || name;
    if (key === 'deploy' && svg.closest('.shell-deploy') && window.HudIcons?.HUD_ICON_PATHS) {
      if (reason === 'hover' || reason === 'press') holdHover(svg, key, reason === 'press');
      return;
    }
    const hover = svg.closest('[data-shell-hover]')?.dataset.shellHover;
    if (hover || key === 'emptyShell' || svg.closest('#bottomNavBar button')) {
      if (reason === 'hover') holdHover(svg, hover || key);
      return;
    }
    const hoverOnly = key === 'eye' || key === 'eyeOff';
    if (hoverOnly && reason !== 'hover') return;
    const previous = playing.get(svg);
    // An actual press takes precedence over an entrance or hover. Never
    // replay a press for the synthetic click following a pointer event.
    if (previous && priority[previous.reason] >= priority[reason]) return;
    previous?.stop();
    revealed.add(svg);
    const hoverTarget = hoverOnly ? svg.closest(control) || svg.parentElement : null;
    const animations = [];

    const original = Array.from(svg.childNodes);
    const art = shape(svg, 'g');
    art.append(...original);
    const fx = shape(svg, 'g', { 'pointer-events': 'none', stroke: 'none', fill: ink });
    const parts = Array.from(art.children);
    const first = parts[0];
    const d = first.getAttribute('d') || '';
    const lineIcon = svg.getAttribute('fill') === 'none';

    function animate(node, frames, duration, delay = 0) {
      // Ease each beat independently, so the last chat dot gets the same
      // airtime as the first one and quick blinks don't feel sluggish.
      const animation = node.animate({ ...frames, easing: 'cubic-bezier(.38,0,.32,1)' },
        { duration, delay: delay + stagger, fill: 'both', iterations: live ? Infinity : 1 });
      animations.push(animation);
    }
    function pose(node, transforms, duration = 550, origin = middle, delay = 0) {
      animate(node, { transform: transforms, transformOrigin: [origin, origin] }, duration, delay);
    }
    function gesture(...transforms) {
      pose(art, [still, ...transforms, still]);
    }
    // Interpolate the actual compound path. Its holes remain transparent even
    // over translucent panels, gradients, and the desktop behind the window.
    function morph(paths, duration = 600) {
      animate(first, { d: paths.map(path => 'path("' + path + '")') }, duration);
    }
    function glint(x, y, delay = 0, radius = 3, color = ink) {
      const star = shape(fx, 'path', { fill: color, d: 'M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1Z' });
      animate(star, {
        transform: [0, 1, .65, 0].map((k, i) => move(x, y) + turn(35 * i) + zoom(k * radius)),
        opacity: [0, 1, 1, 0]
      }, 420, delay);
    }
    function ripple(x, y, radius, delay = 0) {
      const ring = shape(fx, 'circle', { cx: x, cy: y, r: radius, fill: 'none', stroke: ink, 'stroke-width': 1.45 });
      animate(ring, { transformOrigin: x + 'px ' + y + 'px', transform: [zoom(.2), zoom(1)],
        opacity: [0, .95, .55, 0] }, 480, delay);
    }
    function trace(path, delay = 0, duration = 480, width = 1.65) {
      const trail = shape(fx, 'path', { d: path, stroke: ink, fill: 'none', 'stroke-width': width,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': '1 1' });
      animate(trail, { strokeDashoffset: [1, 0, 0, -1], opacity: [0, 1, 1, 0] }, duration, delay);
    }
    function dot(x, y, dx, dy, delay, color = ink, r = 1.35) {
      const bead = shape(fx, 'circle', { cx: x, cy: y, r, fill: color });
      animate(bead, { transform: [still, move(dx, dy), move(dx * 1.3, dy * .65)],
        opacity: [0, 1, 0] }, 440, delay);
    }
    function wave(x, y, height, delay) {
      const band = shape(fx, 'rect', { x: x - .8, y: y - height / 2, width: 1.6, height, rx: .8 });
      animate(band, { transformOrigin: x + 'px ' + y + 'px',
        transform: [zoom(1, .1), still, zoom(1, .45), zoom(1, .85), zoom(1, .1)],
        opacity: [0, 1, 1, .85, 0] }, live ? 1100 : 490, delay);
    }
    function fly(dx, dy) {
      animate(art, {
        transform: [still, move(-dx * .18, -dy * .18), move(dx, dy), move(-dx, -dy), still],
        opacity: [1, 1, 0, 0, 1], offset: [0, .2, .48, .5, 1]
      }, 620);
    }
    function splitAt(marker) {
      const cut = d.indexOf(marker);
      if (cut <= 0) return null;
      const top = first.cloneNode(false);
      top.setAttribute('d', d.slice(0, cut));
      art.prepend(top);
      first.setAttribute('d', d.slice(cut));
      return top;
    }
    function settle() {
      // Cancelling the previous tracks also settles their finished promises.
      // That completion must never remove the replacement performance.
      if (playing.get(svg)?.stop !== settle) return;
      playing.delete(svg);
      hoverTarget?.removeEventListener('pointerleave', settle);
      clearTimeout(expiry);
      for (const animation of animations) animation.cancel();
      if (d && first.getAttribute('d') !== d) first.setAttribute('d', d);
      if (art.parentNode === svg) art.replaceWith(...original);
      fx.remove();
    }
    // A hidden or detached control can stop receiving animation frames.
    const expiry = live ? null : setTimeout(settle, 1200 + stagger);
    playing.set(svg, { reason, stop: settle });
    hoverTarget?.addEventListener('pointerleave', settle);
    try {
      switch (key) {
        case 'listening':
          [2, 5, 19, 22].forEach((x, i) => wave(x, 9, i === 1 || i === 2 ? 7 : 4, i * 85));
          break;
        case 'sharing':
          trace('M5 4L12 1.5L19 4', 0, 1550, 1.5);
          break;
        case 'recording': {
          const light = shape(fx, 'circle', { cx: 19, cy: 4, r: 2.5, fill: '#ff656e' });
          animate(light, { opacity: [1, .42, 1] }, 1150);
          break;
        }
        case 'chat': {
          if (d.includes('M8.3 10a')) {
            // Desktop 2 stores the second and third dots relative to the
            // preceding dot. Give them independent origins for interpolation.
            const base = d.replace('Zm3.7 0a', 'ZM12 10a').replace('Zm3.7 0a', 'ZM15.7 10a');
            const dots = ['M8.3 10a', 'M12 10a', 'M15.7 10a'];
            const speech = dots.map(token => base.replace(token, token.replace(' 10a', ' 7.2a')));
            morph([base, ...speech, base], 675);
          } else if (d.includes('M8.25 10.875')) {
            morph([d, d.replace('M8.25 10.875', 'M8.25 8'), d.replace('M10.875 12', 'M10.875 9')
              .replace('m4.875-1.125', 'm4.875 1.875'), d.replace('m4.875-1.125', 'm4.875-4'), d], 675);
          }
          gesture(zoom(1.06, .94), zoom(.98, 1.07), zoom(1.03, .99));
          break;
        }
        case 'eye': {
          // Close into a smiling arc. The pupil stays centered throughout.
          const duration = 420;
          if (lineIcon && parts[1]) {
            const open = 'M2 12C5.4 3.5 18.6 3.5 22 12C18.6 20.5 5.4 20.5 2 12Z';
            const closed = 'M4 14C8 9 16 9 20 14C16 9 8 9 4 14Z';
            morph([open, closed, open], duration);
            pose(parts[1], [still, move(0, -1.75) + zoom(.85, 0), still], duration);
          } else if (d.includes('Zm0 10.8')) {
            // Match the filled eye's path commands, shrinking both iris cutouts into the lid.
            const closed = 'M12 9C8.2 9 5 10.6 3 13a1.4 1.4 0 0 0 2.1 1.85C7.1 12.8 9.2 11.8 12 11.8' +
              's4.9 1 6.9 3.05a1.4 1.4 0 0 0 2.1-1.85C19 10.6 15.8 9 12 9Z' +
              'm0 1.4a3 0 0 1 1 0 0 3 0 0 0 1 0 0Zm0 0a1.6 0 0 1 0 0 0 1.6 0 0 0 0 0 0Z';
            morph([d, closed, d], duration);
          }
          glint(19.5, 5, 65, 3.4, '#ffb66e');
          break;
        }
        case 'settings':
          // Two teeth forward with a little mechanical backlash.
          pose(art, [turn(0), turn(-9), turn(48), turn(43), turn(94), turn(90)], 635);
          break;
        case 'visionScan': {
          const beam = shape(fx, 'path', { d: 'M3 5H21', stroke: ink, 'stroke-width': 1.7, 'stroke-linecap': 'round' });
          animate(beam, { transform: [still, move(0, 7), move(0, 14)], opacity: [0, 1, 0] }, 525);
          gesture(zoom(.84), zoom(1.04));
          glint(12, 12, 170, 6.2);
          break;
        }
        case 'mic': {
          const capsule = splitAt('M6.25 10.75') || first;
          pose(capsule, [still, move(0, -1.7), move(0, .7), move(0, -1), still], 570);
          [2, 5, 19, 22].forEach((x, i) => wave(x, 9, i === 1 || i === 2 ? 6 : 3.6, i % 2 * 95));
          break;
        }
        case 'camera':
          gesture(zoom(1.06), zoom(.88), zoom(1.04));
          if (d.includes('Zm0-1.8a2')) {
            morph([2, 2.5, .12, 2.3, 2].map(r => d.slice(0, d.indexOf('Zm0-1.8a2') + 1)
              + 'M12 ' + (13.3 + r) + 'a' + r + ' ' + r + ' 0 1 0 0 ' + (-2 * r)
              + 'a' + r + ' ' + r + ' 0 1 0 0 ' + (2 * r) + 'Z'));
          } else if (parts[1]) pose(parts[1], [still, zoom(.1), still], 410, '12px 13px');
          glint(18, 5, 110, 4);
          break;
        case 'island':
          pose(art, [still, move(0, -1.1), move(0, .4), still], 560);
          if (parts[1]) pose(parts[1], [still, turn(-10), turn(5), still], 600, '10px 14px');
          pose(first, [still, zoom(1.28), still], 440, '18.4px 5.2px', 80);
          break;
        case 'photo':
          if (d.includes('Zm3.1 6.1')) morph([0, 1.6, -1.1, 0].map(y =>
            d.replace('Zm3.1 6.1', 'Zm3.1 ' + (6.1 + y)).replace('Zm8.95 7.9', 'Zm8.95 ' + (7.9 - y))));
          gesture(turn(-10), turn(5));
          glint(18, 5, 155);
          break;
        case 'monitor':
          if (d.includes('Zm8.04 4.22')) morph([0, 1.25, -2.4, .4, 0].map(y =>
            d.replace('Zm8.04 4.22', 'Zm8.04 ' + (4.22 + y))));
          else gesture(zoom(1, .68), zoom(1, 1.08));
          trace('M8 3L12 1L16 3', 165);
          break;
        case 'video':
          pose(art, [still, turn(-10), turn(6), turn(-3), still], 580, '9px 12px');
          trace('M18 4Q22 5 23 9', 20);
          trace('M18 20Q22 19 23 15', 120);
          break;
        case 'signature':
          pose(art, [zoom(1), zoom(.67) + turn(-15), zoom(1.1) + turn(12), still], 635);
          glint(4, 5, 60, 3.6);
          glint(19, 4, 200, 3.5);
          glint(5, 19, 270);
          break;
        case 'pin':
          pose(art, [still, move(1, -3) + turn(16), move(0, 1.2), move(0, -.6), still], 550, '12px 20px');
          trace('M9 20L5 18M15 20L19 18', 145, 360);
          break;
        case 'moonStar':
        case 'moon':
          pose(art, [still, turn(-24), turn(9), still], 710);
          glint(16, 7, 55, 4);
          glint(20, 11, 215, 2.5);
          break;
        case 'snooze':
          pose(art, [still, turn(-19), turn(6), still], 735, '12px 16px');
          trace('M15 7h4l-4 4h4', 0);
          trace('M18 2h4l-4 4h4', 165);
          break;
        case 'size':
          pose(art, [still, zoom(.7), zoom(1.1), zoom(.95), still], 570, '4px 20px');
          trace('M16 3h5v5M8 21H3v-5', 100);
          break;
        case 'light':
        case 'sun':
          pose(art, [still, zoom(.75) + turn(-11), zoom(1.04) + turn(48), turn(45)], 580);
          ripple(12, 12, 11, 90);
          break;
        case 'atelier':
        case 'theme':
          gesture(turn(-16), turn(10), turn(-4));
          dot(7, 10, -3, -5, 0, '#fa7c83', 2.1);
          dot(11, 7, 0, -5, 90, '#ffbe45', 2.1);
          dot(16, 9, 4, -5, 180, '#40c9be', 2.1);
          break;
        case 'meat':
          pose(art, [still, turn(-14), turn(12), turn(-5), still], 585);
          trace('M9 7Q7 5 9 3', 0, 485, 1.3);
          trace('M14 6Q12 4 14 2', 115, 485, 1.3);
          break;
        case 'coin':
          pose(art, [zoom(1), zoom(.15, 1), zoom(-1, 1), zoom(.15, 1), zoom(1)], 720);
          glint(18, 5, 320, 3.5);
          break;
        case 'cake':
          pose(first, [still, move(0, -2.7), move(0, .8), move(0, -.6), still], 520);
          if (parts[1]) pose(parts[1], [still, zoom(1.09, .87), zoom(.95, 1.08), still], 480, '12px 20px', 90);
          break;
        case 'center':
          gesture(zoom(.83) + turn(-25), zoom(1.04) + turn(5));
          ripple(12, 12, 11);
          ripple(12, 12, 7, 120);
          break;
        case 'dismiss':
        case 'trash': {
          const lid = splitAt('M6.1 8.5') || first;
          pose(lid, [still, turn(-17), turn(3), turn(-5), still], 560, '6px 6px');
          pose(art, [still, zoom(1.09, .9), still], 320, '12px 20px', 205);
          break;
        }
        case 'plus':
          pose(art, [still, turn(-11), turn(97) + zoom(1.08), turn(90)], 455);
          break;
        case 'send':
          fly(10, lineIcon ? -10 : 0);
          trace(lineIcon ? 'M3 20L10 13' : 'M1 12H12', 80);
          break;
        case 'arrowUp':
          fly(0, -13);
          trace('M7 21v-6M17 18v-6', 90, 420, 1.25);
          break;
        case 'reply':
          pose(art, [still, move(2, 0) + turn(10), move(-3, -1) + turn(-8), still], 495);
          break;
        case 'paperclip':
          pose(art, [still, turn(18), turn(-16), turn(6), still], 620, '16px 7px');
          trace('M3 19q4 5 9 1', 60);
          break;
        case 'atSymbol':
          pose(art, [still, turn(-32), turn(15), still], 580);
          trace('M13 22A10 10 0 0 1 6 4', 80);
          break;
        case 'slash':
          gesture(turn(20) + zoom(.8), turn(-10));
          trace('M4 19L18 3', 100);
          break;
        case 'commandLine':
          gesture(zoom(1, .65), zoom(1, 1.05));
          trace('M5 22h9', 125, 400, 2);
          break;
        case 'stop':
          gesture(zoom(1.09), zoom(.73), zoom(1.02));
          trace('M4 8V4h4M16 20h4v-4', 40);
          break;
        case 'play':
          gesture(move(-2, 0) + zoom(.85, 1.04), move(2, 0) + zoom(1.02, .92));
          trace('M2 9v6', 45);
          break;
        case 'pause':
          parts.forEach((item, i) => pose(item, [still, move(i ? 2 : -2, 0), still], 440));
          break;
        case 'close':
          pose(art, [turn(0), turn(-12) + zoom(.82), turn(94), turn(90)], 425);
          break;
        case 'xCircle':
          gesture(turn(20), turn(-6));
          ripple(12, 12, 11, 85);
          break;
        case 'minus':
          pose(art, [still, move(0, 4) + zoom(.6, 1), move(0, -1), still], 440);
          break;
        case 'maximize':
        case 'expand':
          gesture(zoom(.55), zoom(1.08));
          trace('M9 9L3 3M15 15l6 6', 45);
          break;
        case 'restore':
        case 'collapse':
          gesture(zoom(1.08), zoom(.72), zoom(1.03));
          trace('M2 2L9 9M22 22L15 15', 25);
          break;
        case 'arrowLeft':
        case 'arrowRight':
        case 'chevronUp':
        case 'chevronDown':
        case 'chevronLeft':
        case 'chevronRight': {
          const dx = key.endsWith('Left') ? -1 : key.endsWith('Right') ? 1 : 0;
          const dy = key.endsWith('Up') ? -1 : key.endsWith('Down') ? 1 : 0;
          pose(art, [still, move(-dx, -dy), move(3.2 * dx, 3.2 * dy), still], 445);
          if (key.startsWith('arrow')) trace('M' + (12 - 9 * dx) + ' 12h' + (6 * dx));
          break;
        }
        case 'sidebarExpand':
        case 'sidebarCollapse': {
          const opening = key === 'sidebarExpand';
          pose(art, [still, zoom(opening ? 1.08 : .7, 1), still], 450, '3px 12px');
          trace(opening ? 'M8 12h9' : 'M17 12H8');
          break;
        }
        case 'check':
        case 'checkCircle':
          animate(art, { opacity: [1, .3, .2, 1] }, 500);
          trace('M5 12l4.5 4.5L19 7', 0, 545, 2.2);
          if (key === 'checkCircle') ripple(12, 12, 11, 95);
          break;
        case 'search':
          pose(art, [still, move(-1, 1), move(1, -1) + zoom(1.12), move(1, 1), still], 620, '10px 10px');
          trace('M6 11Q6 7 10 6', 120, 390, 1.25);
          break;
        case 'pencil':
          gesture(move(-2, -1) + turn(-7), move(1, 0), move(3, -2) + turn(10));
          trace('M4 21q2-3 5-1t6-1', 80);
          break;
        case 'copy':
          parts.forEach((item, i) => pose(item, [still, move(i ? -1 : 2, i ? -2 : 1), still], 475, middle, 45 * i));
          glint(19, 5, 100, 2.6);
          break;
        case 'refresh':
          pose(art, [turn(0), turn(-20), turn(190), turn(180)], 640);
          break;
        case 'reverseFacing':
          pose(art, [zoom(1), zoom(-1, 1), zoom(-1, 1), zoom(1)], 650);
          break;
        case 'hoverChatBubble':
          gesture(move(0, -2) + turn(-7), move(0, 1) + zoom(1.07, .9));
          break;
        case 'chatUnread':
          pose(first, [still, turn(-8), turn(5), still], 480);
          ripple(18, 6, 5);
          break;
        case 'messageCircle':
          [8, 12, 16].forEach((x, i) => dot(x, 13, 0, -3, i * 85, ink, 1.15));
          break;
        case 'messageSquareReply':
          pose(art, [still, move(0, -2), still], 465);
          trace('M18 16Q10 12 6 16l4 1', 100);
          break;
        case 'bell':
          pose(art, [still, turn(-22), turn(19), turn(-14), turn(8), still], 685, '12px 4px');
          if (parts[1]) pose(parts[1], [still, move(2, 0), move(-2, 0), still], 510, middle, 55);
          break;
        case 'bellOff':
          pose(art, [still, turn(-13), turn(5), still], 455, '12px 4px');
          trace('M3 3L21 21', 80, 455, 2.3);
          break;
        case 'eyeOff':
          glint(19.5, 5, 0, 3.4, '#ffb66e');
          break;
        case 'shieldOff':
          gesture(move(0, 2) + zoom(.84), move(0, -1));
          trace('M3 3L21 21', 60, 510, 2.3);
          break;
        case 'volumeX':
          pose(first, [still, move(-2, 0) + zoom(.8, 1), still], 450);
          trace('M16 9l6 6M16 15l6-6', 60, 405);
          break;
        case 'shield':
        case 'shieldCheck':
          pose(art, [still, move(0, -2), move(0, 1), still], 475);
          trace(key === 'shield' ? 'M5 6v5q0 6 7 9' : 'M7 12l3 3 6-7', 95);
          break;
        case 'deploy':
          gesture(move(0, 2) + zoom(1.05, .86), move(0, -2));
          trace('M4 17l8 4 8-4', 100);
          break;
        case 'layers':
          parts.forEach((item, i) => pose(item, [still, move(0, i - 2.1), move(0, 1), still], 450, middle, 75 * i));
          break;
        case 'rocket':
          fly(7, -8);
          trace('M8 16L2 22M11 20l-2 2', 65);
          break;
        case 'edgeSit':
        case 'recall':
          pose(art, [still, move(0, -1), move(0, 1.5), still], 420);
          break;
        case 'user':
        case 'users':
          pose(art, [still, turn(9), turn(-3), still], 500, '12px 20px');
          if (parts[1]) pose(parts[1], [still, move(0, -2), still], 400, middle, 110);
          else glint(18.6, 6, 150, 2.8);
          break;
        case 'sliders':
          if (parts.length >= 9) {
            parts.slice(-3).forEach((item, i) => pose(item, [still, move(0, i === 1 ? 5 : -5), still], 475, middle, i * 75));
          } else {
            gesture(zoom(.87, 1), zoom(1.04, 1));
            trace('M3 3h10M21 21H11', 35);
          }
          break;
        case 'labs':
          pose(art, [still, turn(-12), turn(10), turn(-5), still], 650, '12px 18px');
          dot(10, 9, -3, -6, 35);
          dot(14, 8, 4, -5, 175);
          break;
        case 'contrast':
          pose(art, [zoom(1), zoom(.05, 1), zoom(-1, 1), zoom(.05, 1), zoom(1)], 740);
          break;
        case 'ghost':
          animate(art, { transform: [still, move(2, -2), move(-2, -1), still], opacity: [1, .36, .78, 1] }, 640);
          break;
        case 'dashboard':
          if (parts.length > 1) parts.forEach((item, i) => pose(item, [still, move(0, -2.5), still], 365, middle, 58 * i));
          else pose(art, [still, zoom(.8) + turn(-10), turn(93), turn(90)], 550);
          break;
        case 'download':
        case 'upload': {
          const dir = key === 'download' ? 1 : -1;
          gesture(move(0, -2 * dir), move(0, 2 * dir) + zoom(1.08, .89));
          trace(dir > 0 ? 'M4 22h16' : 'M4 2h16', 80);
          break;
        }
        case 'sortNewDesc':
        case 'sortNewAsc':
        case 'sortAzAsc':
        case 'sortAzDesc':
        case 'sortPopDesc':
        case 'sortPopAsc':
        case 'arrowUpDown': {
          const dir = key.endsWith('Asc') ? -1 : 1;
          const shift = key.startsWith('sortAz') ? 4 : 2;
          parts.forEach((item, i) => pose(item, [still, move(0, dir * (i ? -shift : shift)), still], 445, middle, i * 65));
          if (key.startsWith('sortNew')) trace(dir > 0 ? 'M9 7v5l3 1' : 'M9 7v5l-3 1');
          break;
        }
        case 'speaker':
          gesture(zoom(.86, 1), zoom(1.04, 1));
          trace('M17 6Q22 12 17 18', 50);
          trace('M20 4Q26 12 20 20', 150);
          break;
        case 'waveform':
        case 'radio':
          [4, 8, 12, 16, 20].forEach((x, i) => wave(x, 12, 15 - Math.abs(2 - i) * 4, i * 52));
          animate(art, { opacity: [1, .18, .22, 1] }, 710);
          if (key === 'radio') ripple(12, 12, 11, 115);
          break;
        case 'activity':
          gesture(zoom(.93), zoom(1.06), zoom(.96), zoom(1.03));
          trace('M2 14h5l3-8 4 12 3-7 2 3h3', 30, 635);
          break;
        case 'status':
          gesture(zoom(.68), zoom(1.05));
          ripple(12, 12, 11, 80);
          break;
        case 'gauge':
          pose(art, [still, turn(-23), turn(28), turn(-5), still], 630, '12px 14px');
          trace('M3 12A9 9 0 0 1 21 12', 90);
          break;
        case 'zap':
          gesture(move(-1, 2) + turn(-8), move(1, -2), move(-1, 1));
          trace('M18 3l-3 7h4l-5 9', 0, 330);
          glint(6, 18, 155, 3.4);
          break;
        case 'sparkles':
          pose(art, [still, zoom(.65) + turn(-15), turn(12) + zoom(1.07), still], 525);
          glint(18, 5, 65);
          glint(5, 18, 170);
          break;
        case 'wand':
          gesture(turn(-17), turn(14));
          glint(6, 6, 0, 4);
          glint(18, 17, 165, 4);
          break;
        case 'wind':
          parts.forEach((item, i) => pose(item, [still, move(-2, 0), move(3, 0), still], 475, middle, 65 * i));
          trace('M2 14H13q6 0 5 5', 90);
          break;
        case 'feather':
          pose(art, [still, move(2, -1) + turn(16), move(-2, -2) + turn(-9), still], 680);
          trace('M2 17q9 2 16-6', 90);
          break;
        case 'treat':
          gesture(turn(13) + move(0, -2), turn(-9), turn(4));
          glint(18, 4, 120);
          break;
        case 'popcorn':
          pose(art, [still, zoom(1.06, .88), move(0, -1.5) + turn(-5), still], 570, '12px 20px');
          dot(8, 9, -3, -6, 75);
          dot(15, 8, 3, -6, 180);
          break;
        case 'climb':
          pose(art, [still, move(-1, -1), move(1, -2.1), move(-1, -3), still], 590);
          break;
        case 'cpu':
          gesture(zoom(.81), zoom(1.05));
          trace('M2 5H8V2M22 19h-6v3', 45);
          trace('M19 2V8h3M5 22v-6H2', 165);
          break;
        case 'shelldex':
          if (parts.length === 2) {
            pose(parts[0], [still, turn(-9), turn(1), still], 550, '12px 18px');
            pose(parts[1], [still, turn(6), turn(-1), still], 550, '14px 14px');
          } else {
            pose(art, [still, zoom(.6, 1), zoom(1.06, 1), still], 550);
          }
          glint(17, 6, 175);
          break;
        case 'globe':
          pose(art, [still, turn(-13), turn(11), still], 680);
          trace('M2 14C4 21 25 7 21 6', 25, 650);
          glint(18, 5, 155, 3);
          break;
        case 'film':
          pose(art, [still, move(-2, 0), move(1, 0), still], 480);
          trace('M3 3h14M17 21H3', 70);
          break;
        case 'trophy':
          gesture(zoom(.94, .88), move(0, -2));
          glint(4, 6, 105);
          glint(20, 7, 205);
          break;
        case 'bookOpen':
          pose(parts[1] || first, [still, zoom(.12, 1), zoom(1.1, 1), still], 575);
          break;
        case 'fileText':
          pose(art, [still, zoom(.69, 1), still], 535, '5px 12px');
          trace('M8 12h8M8 16h6', 85);
          break;
        case 'bubbles':
        case 'heart':
          gesture(zoom(.88), zoom(1.1), zoom(.93), zoom(1.06));
          if (key === 'bubbles') ripple(16, 7, 5);
          break;
        case 'egg':
        case 'backpack':
          pose(art, [still, turn(-15), turn(10), turn(-6), still], 575, '12px 21px');
          if (key === 'egg') glint(15, 5, 210);
          break;
        case 'compass':
          pose(parts[1] || first, [turn(0), turn(100), turn(-22), turn(8), turn(0)], 735);
          break;
        case 'smartphone':
          gesture(turn(-8), turn(8), turn(-5), turn(4));
          break;
        case 'keyboard':
          gesture(zoom(1, .82), zoom(1, 1.03));
          trace('M6 16h12', 95);
          break;
        case 'battery':
          trace('M6 12H16', 0, 640, 5);
          break;
        case 'wifi':
          parts.forEach((item, i) => animate(item, { opacity: [1, .16, 1] }, 360, (parts.length - i) * 82));
          break;
        case 'coins':
          gesture(move(1, -1) + turn(-9), move(-1, 1) + turn(5));
          glint(17, 7, 85);
          break;
        case 'utensils':
          parts.forEach((item, i) => pose(item, [still, turn(i ? 9 : -12), still], 465, '12px 21px'));
          break;
        case 'helpCircle':
          gesture(turn(18), turn(-5));
          ripple(12, 17, 4, 130);
          break;
        case 'info':
          gesture(turn(-14), turn(8));
          dot(12, 8, 0, -6, 130);
          break;
        case 'alcove':
          gesture(zoom(1.09, .88), zoom(.93, 1.04));
          break;
        case 'monolith':
          pose(art, [still, zoom(.75, 1.04), zoom(1.07, .9), still], 520, '12px 21px');
          break;
        case 'holo':
          gesture(zoom(.75) + turn(30), turn(60));
          ripple(12, 12, 11, 70);
          break;
        case 'crystal':
          gesture(move(0, -2) + zoom(.7, 1.05), zoom(1.04, .92));
          trace('M6 15L15 5', 110);
          break;
        case 'star':
          gesture(turn(-12), turn(9));
          glint(7, 6, 0, 3.5);
          glint(16, 10, 160, 3);
          break;
        case 'gemini':
          gesture(zoom(.7, 1.05), zoom(1.07, .86));
          glint(19, 5, 125, 3.5, '#85b6ff');
          break;
        case 'claude':
          pose(art, [turn(0), turn(-12) + zoom(.8), turn(360 / 7)], 565);
          break;
        case 'openrouter':
          gesture(move(-2, 0) + zoom(.86, 1), move(1, 0));
          trace('M5 12L14 3M5 12l9 9', 100);
          break;
        case 'chatgpt':
          pose(art, [turn(0), turn(42) + zoom(.78), turn(65), turn(60)], 620);
          break;
        case 'logo':
          pose(art, [still, turn(-8), turn(6), turn(-2), still], 625, '50% 80%');
          break;
      }
    } finally {
      // Cancel also releases finished effects so frequent re-renders never
      // accumulate animation objects or leave a transformed glyph behind.
      Promise.allSettled(animations.map(a => a.finished)).then(settle);
    }
  }

  function playControl(el, reason) {
    for (const svg of el.querySelectorAll(glyph)) {
      if (svg.closest(control) === el) perform(svg, reason);
    }
  }

  // Non-button glyphs (badges, headings, empty states) also play on first
  // appearance. Wait for lazy panels and scrolled content to become visible.
  // Coalesce identical updates in frequently rebuilt status rows and trays.
  const lastSeen = new Map();
  const visibility = new IntersectionObserver(entries => {
    let index = 0;
    const now = performance.now();
    for (const entry of entries) {
      const svg = entry.target;
      if (!svg.isConnected) continue;
      if (svg.closest('[data-shell-live]')) {
        if (entry.isIntersecting) perform(svg, 'live');
        else playing.get(svg)?.stop();
        continue;
      }
      if (!entry.isIntersecting) continue;
      visibility.unobserve(svg);
      if (reduced.matches || revealed.has(svg) || svg.closest(unavailable)) continue;
      const anchor = svg.closest('[id]');
      const key = (anchor?.id || '') + '/' + svg.dataset.shellIcon;
      const last = lastSeen.get(key);
      lastSeen.set(key, now);
      if (last !== undefined && last !== now && now - last < 1400) continue;
      perform(svg, 'entrance', (index++ % 7) * 38);
    }
    for (const [key, time] of lastSeen) if (now - time >= 1400) lastSeen.delete(key);
  }, { threshold: .15 });

  function watch(node) {
    if (deployPresses.size && node.isConnected && node.dataset.shellIcon === 'recall' && !playing.has(node)) {
      const button = node.closest('.shell-deploy');
      const start = button && deployPresses.get(deployKey(button));
      if (start != null && !reduced.matches && !node.closest(unavailable)) {
        const elapsed = performance.now() - start;
        if (elapsed < pilotDuration) {
          revealed.add(node);
          holdHover(node, 'deploy', true, elapsed);
        }
      }
    }
    if (node.isConnected && (!revealed.has(node) || node.closest('[data-shell-live]'))) visibility.observe(node);
    else if (!node.isConnected) {
      visibility.unobserve(node);
      playing.get(node)?.stop();
    }
  }
  function scan(node) {
    if (node instanceof SVGSVGElement && node.matches(glyph)) watch(node);
    else if (node instanceof HTMLElement && node.childElementCount) node.querySelectorAll(glyph).forEach(watch);
  }
  const changes = new MutationObserver(records => {
    for (const record of records) {
      // The effects themselves only add or remove children inside an SVG.
      if (record.target instanceof SVGElement) continue;
      if (record.type === 'attributes') {
        const el = record.target;
        if (el.getAttribute(record.attributeName) === record.oldValue) continue;
        for (const svg of el.querySelectorAll(glyph)) {
          playing.get(svg)?.stop();
          visibility.unobserve(svg);
          watch(svg);
        }
        continue;
      }
      record.removedNodes.forEach(scan);
      record.addedNodes.forEach(scan);
    }
  });
  changes.observe(document.documentElement, {
    childList: true, subtree: true, attributeOldValue: true,
    attributeFilter: ['data-shell-live', 'disabled', 'aria-disabled', 'inert']
  });
  scan(document.documentElement);

  function trigger(event) {
    if (reduced.matches || !(event.target instanceof Element)) return;
    if (event.type === 'pointerenter' && event.pointerType === 'touch') return;
    if (event.type === 'pointerdown' && event.button !== 0) return;
    if (event.type === 'focusin' && !event.target.matches(':focus-visible')) return;
    const reason = event.type === 'pointerenter' ? 'hover' : event.type === 'focusin' ? 'focus' : 'press';
    const el = event.type === 'pointerenter'
      ? (event.target.matches(control) ? event.target : null)
      : event.target.closest(control);
    if (!el) {
      // Some decorative SVGs have pointer-events:none. Listen on their
      // immediate label as well, without giving the label button semantics.
      if (event.target instanceof SVGElement) {
        const svg = event.target.closest(glyph);
        if (svg && !svg.closest(control)) perform(svg, reason);
      } else if (event.target.childElementCount && !event.target.closest(control)) {
        for (const svg of event.target.querySelectorAll(':scope > ' + glyph)) perform(svg, reason);
      }
      return;
    }
    playControl(el, reason);
    // A successful deployment replaces the SVG (or the whole collection
    // tile) immediately. Keep the animation clock, never delay the action.
    if (event.type !== 'click') return;
    if (el.matches('.shell-deploy')) {
      const svg = el.querySelector('svg[data-shell-icon="deploy"]');
      const lead = playing.get(svg)?.lead;
      if (lead) {
        const key = deployKey(el);
        const start = performance.now() - (lead.currentTime || 0);
        deployPresses.set(key, start);
        setTimeout(() => {
          if (deployPresses.get(key) === start) deployPresses.delete(key);
        }, pilotDuration);
      }
      return;
    }
    // The dock rebuilds the selected tile synchronously when its state changes.
    // A touch or keyboard click has no subsequent mouse-enter on the new tile.
    if (el.id && el.querySelector('svg[data-shell-icon]')) {
      requestAnimationFrame(() => {
        if (el.isConnected) return;
        const next = document.getElementById(el.id);
        if (next?.matches(control)) playControl(next, 'press');
      });
    }
  }
  for (const type of ['pointerenter', 'pointerdown', 'focusin', 'click']) {
    document.addEventListener(type, trigger, { capture: true, passive: true });
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) for (const track of playing.values()) track.stop();
    else document.querySelectorAll('[data-shell-live] ' + glyph).forEach(svg => {
      visibility.unobserve(svg);
      watch(svg);
    });
  });
})();
