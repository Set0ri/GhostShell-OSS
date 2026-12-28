'use strict';

// This runs in the actual Electron renderer. No test-only API in the animation code.
async function checkIconMotion({ check, settle }) {
  const { HUD_ICON_PATHS, FILLED_TRAY_PATHS, renderHudIcon, renderFilledTrayIcon } = window.HudIcons;
  check(HUD_ICON_PATHS.recall === HUD_ICON_PATHS.emptyShell.split('<path class="shell-pilot"')[0],
    'Recall uses the standard shell without the pilot');
  const icons = [
    ...Object.keys(HUD_ICON_PATHS).map(name => renderHudIcon(name)),
    ...Object.keys(FILLED_TRAY_PATHS).filter(n => !['notifBubbleFill', 'snoozeZzzWave'].includes(n))
      .map(name => renderFilledTrayIcon(name))
  ];
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:999999;pointer-events:auto';
  host.innerHTML = icons.map(svg => '<button style="width:36px;height:36px">' + svg + '</button>').join('');
  const action = host.querySelector('[data-shell-icon="deploy"]').closest('button');
  action.className = 'shell-deploy';
  document.body.append(host);
  const before = host.innerHTML;
  const buttons = [...host.children];
  const hover = button => button.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  const animations = node => node.getAnimations({ subtree: true }).filter(a => a.effect.target instanceof SVGElement);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rects = buttons.map(button => button.getBoundingClientRect());
  for (const button of buttons) hover(button);
  if (reduced) {
    action.click();
    check(!animations(host).length && host.innerHTML === before, 'reduced motion leaves SVGs untouched');
    host.remove();
    return;
  }
  for (const [index, button] of buttons.entries()) {
    const svg = button.querySelector('svg');
    const name = svg.dataset.shellIcon;
    const tracks = animations(button);
    check(tracks.length, 'no motion for ' + name);
    const after = button.getBoundingClientRect();
    check(JSON.stringify(rects[index]) === JSON.stringify(after), 'button shifted for ' + name);
    for (const a of tracks) {
      a.pause();
      a.currentTime = a.effect.getTiming().duration * .25;
    }
    hover(button);
    check(animations(button).length === tracks.length, 'stacked animations for ' + name);
    if (button === action) {
      const nav = host.querySelector('[data-shell-icon="emptyShell"]');
      const pilot = svg.querySelector('.shell-pilot');
      check(pilot && pilot.getAttribute('d') === nav.querySelector('.shell-pilot').getAttribute('d') &&
        pilot.previousElementSibling.getAttribute('d') === nav.firstElementChild.getAttribute('d'),
        'Deploy uses the navigation shell and pilot');
      const ghost = svg.firstElementChild;
      const center = el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
      check(Math.abs(center(ghost) - center(svg)) < .1, 'the ghost lifts straight up');
      tracks.forEach(a => { a.currentTime = a.effect.getTiming().duration; });
      check(getComputedStyle(ghost).opacity === '0' && getComputedStyle(pilot).opacity === '1',
        'the ghost sits in the shell while hovering');
    }
    if (name === 'recall') {
      const shell = svg.querySelector('path');
      check(!svg.querySelector('.shell-pilot') && tracks.some(a => a.effect.target.contains(shell)),
        'Recall keeps the shell empty on hover');
      const start = shell.getBoundingClientRect().top;
      tracks.forEach(a => { a.currentTime = a.effect.getTiming().duration * 2 / 3; });
      check(shell.getBoundingClientRect().top > start, 'Recall settles the whole shell');
    }
    if (name === 'trayTalk' || name === 'trayVision') {
      const path = svg.querySelector('path');
      const sample = getComputedStyle(path).d;
      tracks.forEach(a => { a.currentTime = 0; });
      check(sample !== getComputedStyle(path).d, 'SVG cutouts must move for ' + name);
      if (name === 'trayTalk') {
        // Only the raised dot's original location should be filled in.
        const dots = [8.3, 12, 15.7].map(x => {
          const point = svg.createSVGPoint();
          point.x = x;
          point.y = 11.15;
          return point;
        });
        for (let beat = 0; beat < dots.length; beat++) {
          tracks.forEach(a => { a.currentTime = a.effect.getTiming().duration * (beat + 1) / 4; });
          check(dots.every((dot, n) => path.isPointInFill(dot) === (n === beat)),
            'the three chat dots must move independently, beat ' + beat);
        }
      }
    }
  }
  const navDeploy = host.querySelector('[data-shell-icon="emptyShell"]').closest('button');
  navDeploy.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  action.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  const tracks = animations(host);
  tracks.forEach(a => a.finish());
  await Promise.allSettled(tracks.map(a => a.finished));
  await new Promise(requestAnimationFrame);
  check(host.innerHTML === before && !animations(host).length, 'all SVGs return to the original markup');
  action.onclick = () => { action.innerHTML = window.HudIcons.renderDeployLabel(true); };
  action.click();
  await Promise.resolve();
  check(action.querySelector('[data-shell-icon="recall"] .shell-pilot') && animations(action).length,
    'the landing continues when a quick click immediately replaces Deploy with Recall');
  await settle(() => !animations(action).length);
  check(!action.querySelector('.shell-pilot') && action.querySelector('svg').children.length === 1,
    'the landing leaves only the empty Recall shell');
  action.innerHTML = window.HudIcons.renderDeployLabel(false);
  hover(action);
  animations(action).forEach(a => a.finish());
  action.click();
  await Promise.resolve();
  check(action.querySelector('.shell-pilot') && animations(action).some(a => a.playState === 'running'),
    'a click after a settled hover replays the landing');
  const btn = buttons[0];
  btn.disabled = true;
  hover(btn);
  check(!animations(btn).length, 'disabled control');
  btn.disabled = false;
  btn.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
  check(!animations(btn).length, 'touch hover does not trigger prematurely');
  btn.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
  check(animations(btn).length > 0, 'touch activation');
  const chat = host.querySelector('[data-shell-icon="chat"]').closest('button');
  chat.click();
  check(animations(chat).length > 0, 'keyboard or assistive click activation');
  const oldButton = buttons[2];
  oldButton.id = 'replacedMotionTarget';
  oldButton.onclick = () => {
    const replacement = document.createElement('button');
    replacement.id = oldButton.id;
    replacement.innerHTML = renderFilledTrayIcon('trayPin');
    oldButton.replaceWith(replacement);
  };
  oldButton.click();
  await new Promise(requestAnimationFrame);
  check(animations(host.children[2]).length > 0, 'motion survives a tile re-render');
  host.remove();
}

async function checkIconEntrances({ check, settle }) {
  const host = document.createElement('div');
  host.id = 'motionStatuses';
  host.style.cssText = 'position:fixed;top:20px;left:20px;z-index:999999';
  const icon = window.HudIcons.renderHudIcon;
  host.innerHTML = '<span>' + icon('activity') + '</span><button disabled>' + icon('play') +
    '</button><section hidden>' + icon('globe') + '</section><span>' + icon('vision') + icon('eye') + '</span>';
  document.body.append(host);
  const [status, disabled, panel, eyes] = host.children;
  const tracks = el => el.getAnimations({ subtree: true }).filter(a => a.effect.target instanceof SVGElement);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    check(!tracks(host).length, 'no automatic motion when reduced');
    for (const button of document.querySelectorAll('#bottomNavBar button, #stageChooseIsland, #stageChooseVariant')) {
      button.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
      check(!tracks(button).length, 'reduced motion leaves navigation and picker icons still');
    }
  } else {
    await settle(() => tracks(status).length);
    check(!tracks(panel).length && !tracks(disabled).length, 'skip hidden and disabled glyphs');
    check(!tracks(eyes).length, 'passive vision and eye icons stay still on reveal');
    tracks(status).forEach(a => a.finish());
    await settle(() => !tracks(status).length);
    status.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    check(tracks(status).length, 'passive status glyph replays on hover');
    panel.hidden = false;
    await settle(() => tracks(panel).length);
    const badge = document.createElement('span');
    badge.innerHTML = icon('bell');
    host.append(badge);
    await settle(() => tracks(badge).length);
    badge.remove();
    await settle(() => !badge.querySelector('g'));
  }
  host.remove();
}

async function checkIconBehaviors({ check, settle }) {
  const host = document.createElement('div');
  host.id = 'motionInteraction';
  host.style.cssText = 'position:fixed;top:20px;left:20px;z-index:999999';
  host.innerHTML = ['trayVision', 'trayMic', 'trayScreen', 'trayVideo'].map(name =>
    '<button>' + window.HudIcons.renderFilledTrayIcon(name) + '</button>').join('');
  document.body.append(host);
  const [eye, ...media] = host.children;
  const svg = eye.querySelector('svg');
  const tracks = el => el.getAnimations({ subtree: true }).filter(a => a.effect.target instanceof SVGElement);
  const original = svg.innerHTML;
  await settle(() => tracks(media[0]).length);
  const island = document.querySelector('#stageChooseIsland svg');
  const variant = document.querySelector('#stageChooseVariant svg');
  const hoverIcons = [...document.querySelectorAll('#bottomNavBar button svg[data-shell-icon]'), island, variant];
  const resting = hoverIcons.map(icon => icon.innerHTML);
  const pointAt = (icon, type, pointerType = 'mouse') =>
    icon.closest('button').dispatchEvent(new PointerEvent(type, { pointerType }));
  const pilot = document.querySelector('#bottomNavBar .shell-pilot');
  check(getComputedStyle(pilot).opacity === '0', 'Deploy starts empty');
  const face = variant.lastElementChild.firstElementChild;
  const front = getComputedStyle(face).d;
  for (const icon of hoverIcons) {
    const name = icon.dataset.shellIcon;
    pointAt(icon, 'pointerenter', 'touch');
    check(!tracks(icon).length, name + ' stays still on reveal and touch');
    pointAt(icon, 'pointerenter');
    check(tracks(icon).length, name + ' responds to button hover');
    tracks(icon).forEach(track => track.finish());
  }
  await new Promise(requestAnimationFrame);
  check(getComputedStyle(pilot).opacity === '1', 'the ghost stays in the shell while hovered');
  check(getComputedStyle(face).d !== front, 'the variation card reveals its reverse side');
  check(island.querySelector('ellipse') && getComputedStyle(island.firstElementChild).transform !== 'none',
    'the island lifts off its shadow and the sun rises');
  for (const icon of hoverIcons) {
    const name = icon.dataset.shellIcon;
    const held = tracks(icon);
    check(held.length && held.every(a => a.playState === 'finished'), name + ' holds its pose');
    pointAt(icon, 'pointerleave');
    check(held.every(a => a.playbackRate < 0), name + ' reverses on leave');
    held.forEach(a => { a.currentTime = a.effect.getTiming().duration / 2; });
    const height = pilot.getBoundingClientRect().top;
    pointAt(icon, 'pointerenter');
    check(tracks(icon).length === held.length && held.every(a => tracks(icon).includes(a) && a.playbackRate > 0),
      name + ' reverses in place without stacking animations');
    if (icon.contains(pilot)) check(Math.abs(pilot.getBoundingClientRect().top - height) < .1, 'the pilot does not jump');
    pointAt(icon, 'pointerleave');
  }
  await settle(() => hoverIcons.every(icon => !tracks(icon).length));
  check(hoverIcons.every((icon, i) => icon.innerHTML === resting[i]), 'leaving removes temporary hover artwork');
  check(getComputedStyle(face).d === front, 'the variation card returns to the ghost');
  check(getComputedStyle(pilot).opacity === '0', 'leaving restores the empty shell');
  check(!tracks(eye).length && svg.innerHTML === original, 'revealing the tray leaves Vision still');
  eye.focus();
  if (!document.hasFocus()) eye.dispatchEvent(new FocusEvent('focusin'));
  eye.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
  eye.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }));
  eye.click();
  check(!tracks(eye).length && svg.innerHTML === original, 'focus, touch and click do not blink');

  const enter = () => eye.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  enter();
  const hover = tracks(eye);
  check(hover.length && hover.every(a => a.effect.getTiming().iterations === 1), 'one blink per hover');
  const path = svg.querySelector('path');
  hover.forEach(a => { a.pause(); a.currentTime = a.effect.getTiming().duration / 4; });
  const point = svg.createSVGPoint();
  point.y = 11;
  const filled = x => {
    point.x = x;
    return path.isPointInFill(point);
  };
  check([1, 2, 3, 4, 5].every(dx => filled(12 - dx) === filled(12 + dx)), 'pupil never darts sideways');
  hover.forEach(a => { a.currentTime = a.effect.getTiming().duration / 2; });
  const lid = path.getBBox();
  check(lid.height < 8 && Math.abs(lid.x + lid.width / 2 - 12) < .1, 'eye closes into a centered arc');
  eye.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse' }));
  eye.click();
  check(hover.every(a => tracks(eye).includes(a)), 'press does not restart the blink');
  eye.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  check(!tracks(eye).length && svg.innerHTML === original, 'leaving restores the resting eye immediately');
  enter();
  check(tracks(eye).length, 'a new hover can blink again');
  tracks(eye).forEach(a => a.finish());
  await settle(() => !tracks(eye).length && svg.innerHTML === original);
  // Exercise the renderer's live indicator with the attributes supplied by capture controls.
  function syncMediaIcon(button, activity, active) {
    button.setAttribute(activity === 'recording' ? 'aria-busy' : 'aria-pressed', String(active));
    if (active) button.dataset.shellLive = activity;
    else delete button.dataset.shellLive;
  }
  const activities = ['listening', 'sharing', 'recording'];
  const live = button => tracks(button).filter(a => a.effect.getTiming().iterations === Infinity);
  media.forEach((button, i) => syncMediaIcon(button, activities[i], true));
  await settle(() => media.every(button => live(button).length));
  check(live(media[0]).length === 4 && media[1].querySelector('[stroke-dasharray]') &&
    media[2].querySelector('circle'), 'distinct live wave, share trace and recording light');
  const waves = live(media[0]);
  syncMediaIcon(media[0], 'listening', true);
  media[0].click();
  await new Promise(requestAnimationFrame);
  check(waves.every(a => a.playState === 'running'), 'state refresh does not restart the waves');
  media[0].disabled = true;
  media[1].style.display = 'none';
  media[2].inert = true;
  await settle(() => !media.some(button => tracks(button).length));
  media[0].disabled = false;
  media[1].style.display = '';
  media[2].inert = false;
  await settle(() => media.every(button => live(button).length));
  media.forEach((button, i) => syncMediaIcon(button, activities[i], false));
  await settle(() => media.every(button => !tracks(button).length && !button.querySelector('g')));
  check(media[0].ariaPressed === 'false' && media[1].ariaPressed === 'false' && media[2].ariaBusy === 'false',
    'accessible states track capture');
  host.remove();
}

function checkDockMotion({ check, byId }) {
  const dock = byId('dockPrimaryBar');
  const names = ['trayTalk', 'trayVision', 'trayControls'];
  check(dock.querySelectorAll('button').length === names.length, 'all three rail controls rendered');
  for (const [index, button] of [...dock.querySelectorAll('button')].entries()) {
    const svg = button.querySelector('svg');
    check(svg.dataset.shellIcon === names[index], 'rail uses the expected icon');
    button.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    const animations = svg.getAnimations({ subtree: true });
    check(animations.length > 0, 'real dock animation ' + names[index]);
    for (const track of animations) track.pause();
  }
  // Keep one live indicator running across the OS motion preference change.
  dock.querySelector('button').dataset.shellLive = 'listening';
  const zzz = [...document.querySelectorAll('.snooze-zzz-svg .zzz-glyph')].slice(0, 3);
  check(zzz.length === 3 && zzz.every(path => getComputedStyle(path).stroke !== 'none'),
    'snooze glyphs have visible strokes');
  check(new Set(zzz.map(path => getComputedStyle(path).animationDelay)).size === 3, 'snooze glyphs stagger');
}

async function checkDockMotionStopped({ check, byId, settle }) {
  const dock = byId('dockPrimaryBar');
  await settle(() => !dock.querySelector('svg[data-shell-icon] > g'));
  check([...dock.querySelectorAll('svg[data-shell-icon]')].every(svg => !svg.getAnimations({ subtree: true }).length),
    'switching to reduced motion restores the dock');
  delete dock.querySelector('button').dataset.shellLive;
}

module.exports = { checkIconMotion, checkIconEntrances, checkIconBehaviors, checkDockMotion, checkDockMotionStopped };
