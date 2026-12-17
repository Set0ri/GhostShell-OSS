// Pair actions are optional. A joint sprite belongs only to the depicted partners.
const PairPlay = (() => {
  const lib = typeof ShellLibrary !== 'undefined' ? ShellLibrary : require('./shell_library.js');
  const common = {
    duo_pizza: 'Share pizza', duo_knight_oath: 'Knight’s oath', duo_sortie: 'Team sortie'
  };
  const couples = {
    couple_bump: 'Meet cute', couple_flirt: 'Flirt', couple_scarf: 'Share a scarf',
    couple_ask_ball: 'Invite to the ball', couple_dance: 'Dance together',
    couple_sit_together: 'Sit together', couple_cuddle: 'Cuddle', couple_kiss: 'Kiss'
  };
  const scenes = {
    'crimson_ace+masked_tactician': {
      duo_knight_oath: 'duo_kallen_zero_knight_oath', duo_sortie: 'duo_kallen_zero_tactical_sortie'
    },
    'emerald_empress+masked_tactician': { duo_pizza: 'duo_cc_zero_pizza_banter' },
    'crimson_ace+emerald_empress': {
      duo_pizza: 'duo_kallen_cc_pizza_tussle', duo_sortie: 'duo_kallen_cc_crimson_witch_sortie'
    }
  };
  const matched = new Set(['scarlet_duelist+serpent_duelist', 'scarlet_duelist+serpent_heiress']);
  const keyFor = (a, b) => [lib.id(a), lib.id(b)].sort().join('+');
  const pairAction = id => Object.hasOwn(common, id) || Object.hasOwn(couples, id);
  function options(a, b, manager = {}) {
    if (!a || !b || a === b || !lib.record(a) || !lib.record(b)) return [];
    const pair = keyFor(a, b);
    const choices = { ...common };
    if (matched.has(pair) && manager.dracoHarrySyncEnabled !== false) {
      for (const key of Object.keys(couples)) {
        if (lib.file(a, key) && lib.file(b, key)) choices[key] = couples[key];
      }
    }
    // These two have individual poses and no combined artwork.
    if (pair === 'hex_sheriff+impact_brawler') {
      choices.couple_sit_together = couples.couple_sit_together;
      choices.couple_dance = couples.couple_dance;
    }
    return Object.entries(choices).map(([id, label]) => {
      const candidate = id.startsWith('couple_') ? id : manager.codeGeassSyncEnabled === false ? null : scenes[pair]?.[id];
      const joint = lib.file(a, candidate) && lib.file(b, candidate) ? candidate : null;
      return { id, label, joint };
    });
  }

  const free = c => c?.physics && !c.physics.isDragging && !c.physics.isSnoozed &&
    !c.physics.isPinned && !c.physics.isDeploymentDrop && !c.physics.surfaceRoute &&
    !c.physics.frontFlight && !c._scene && !c._typing && !c._hiddenForCoupleVignette && !c._pairSession;
  function partners(manager, anchor) {
    if (!free(anchor) || !manager?.companions) return [];
    return [...manager.companions.values()].filter(c => c !== anchor && free(c) &&
      options(anchor.shell, c.shell, manager).length > 0)
      .sort((a,b) => Math.abs(a.physics.x - anchor.physics.x) - Math.abs(b.physics.x - anchor.physics.x));
  }

  const poses = {
    ready: ['ready', 'salute', 'wave', 'cheer', 'idle'],
    food: ['pizza_hut_feast_box', 'sit', 'cheer', 'idle'],
    seat: ['sit', 'idle'], salute: ['salute', 'black_knights_salute', 'glory_to_mankind_salute', 'kneel', 'sit', 'idle'],
    joy: ['cheer', 'wave', 'blush', 'idle'], launch: ['dash', 'run', 'walk', 'idle'],
    spin: ['dance', 'twirl', 'cheer', 'walk', 'idle']
  };
  // Each entry is a duration in seconds and one pose per participant.
  const beats = {
    duo_pizza: [[0.65, 'ready', 'seat'], [1.65, 'food', 'food'], [0.8, 'joy', 'joy']],
    duo_knight_oath: [[0.65, 'ready', 'ready'], [1.4, 'salute', 'salute'], [0.8, 'joy', 'joy']],
    duo_sortie: [[0.55, 'ready', 'ready'], [1.35, 'launch', 'launch'], [0.7, 'joy', 'joy']],
    couple_sit_together: [[0.7, 'joy', 'joy'], [3, 'seat', 'seat']],
    couple_dance: [[0.6, 'ready', 'ready'], [2.4, 'spin', 'spin'], [0.8, 'joy', 'joy']]
  };
  const clamp = (p, x) => Math.max(p.leftWallX, Math.min(p.rightWallX, x));
  // A shared prop keeps the action legible on shells with just idle and walk.
  const props = {
    duo_pizza: '<path fill="#ffd775" stroke="#633722" d="M3 6Q16-2 29 6L16 30Z"/><path d="M4 6Q16 0 28 6" stroke="#c47534" fill="none" stroke-width="4" stroke-linecap="round"/><g fill="#bd4237"><circle cx="11" cy="10" r="3"/><circle cx="21" cy="10" r="3"/><circle cx="16" cy="19" r="3"/></g>',
    duo_knight_oath: '<path fill="#5799d2" stroke="#ffdc77" stroke-width="2" d="M16 2L28 6V15Q26 25 16 30Q6 25 4 15V6Z"/><path fill="#fff2b6" d="M16 6L19 13L25 15L19 17L16 24L13 17L7 15L13 13Z"/>',
    duo_sortie: '<path fill="#6de2f4" d="M1 5L15 16L1 27L6 16Z"/><path fill="#ffd66c" d="M13 3L31 16L13 29L20 16Z"/>'
  };
  function attachProp(s) {
    if (s.joint || typeof document === 'undefined' || !document.body?.appendChild) return;
    const el = document.createElement('div');
    el.className = 'pair-prop';
    el.setAttribute('aria-hidden','true');
    el.style.width = Math.max(23, Math.min(60, s.width * 0.29)) + 'px';
    const shape = props[s.id] || '<path fill="#f77996" stroke="#fff" d="M16 29C-14 9 9-4 16 8C23-4 46 9 16 29Z"/>';
    el.innerHTML = '<svg viewBox="0 0 32 32">' + shape + '</svg>';
    document.body.appendChild(el);
    s.prop = el;
    moveProp(s);
  }

  function moveProp(s) {
    if (!s.prop) return;
    const u = Math.min(1, s.elapsed / s.duration);
    const [a,b] = s.members.map(c => c.physics);
    const arc = Math.sin(Math.PI * u);
    const share = s.id === 'duo_pizza' && s.index === 1;
    const t = share ? 0.5 - 0.32 * Math.cos(Math.PI * u) : 0.5;
    const x = (1-t) * (a.x + a.width/2) + t * (b.x + b.width/2);
    const y = Math.min(a.y, b.y) + s.width * (share ? 0.4 - 0.31 * arc : 0.12 - 0.06 * arc);
    const flip = s.id === 'duo_sortie' && s.heading < 0 ? -1 : 1;
    s.prop.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scaleX(' + flip + ')';
  }

  function frame(s) {
    const [duration, ...names] = s.beats[s.index];
    s.duration = duration;
    s.members.forEach((c, i) => {
      const p = c.physics;
      const key = s.joint || lib.pick(c.shell, ...poses[names[i]]);
      p.triggerAction('clip_' + key, { soloOnly: true, qaHold: false });
      p.isFacingRight = s.id === 'duo_sortie' && s.index === 1 ? s.heading > 0 : i === 0;
      p.y = p.floorY;
      p.customActionHoldRemainingMs = p.behaviorCountdown = duration * 1000 + 500;
      s.keys[i] = key;
    });
  }

  function finish(s) {
    if (!s || s.members[0]._pairSession !== s) return;
    s.prop?.remove();
    s.members.forEach((c, i) => {
      const p = c.physics;
      delete c._pairSession;
      if (c.mascotEl && s.joint && i === 1) {
        c.mascotEl.style.opacity = s.opacity;
        c.mascotEl.style.pointerEvents = s.pointerEvents;
      }
      if (!p.isDragging && p.currentActionName === s.keys[i] && p.state === 'cheer') {
        if (s.joint) p.x = clamp(p, p.x + (i - 0.5) * s.width);
        p.triggerAction('Stand', { qaHold: false });
      }
    });
    if (s.manager.activeInteraction === s.id) s.manager.activeInteraction = null;
  }

  function start(manager, anchor, peer, id) {
    if (!manager?.companions || ![...manager.companions.values()].includes(anchor) ||
        !partners(manager, anchor).includes(peer)) return false;
    const choice = options(anchor.shell, peer.shell, manager).find(x => x.id === id);
    if (!choice) return false;
    const members = [anchor, peer].sort((a,b) => a.physics.x - b.physics.x);
    const [a,b] = members.map(c => c.physics);
    const width = (a.width + b.width) / 2;
    const mid = (a.x + b.x) / 2;
    const direction = mid < (a.leftWallX + a.rightWallX) / 2 ? 1 : -1;
    const s = { manager, members, id, width, keys: [], joint: choice.joint, index: 0,
      beats: choice.joint ? [[4]] : beats[id], heading: direction, elapsed: 0 };
    const space = choice.joint ? 0 : width * (id === 'couple_sit_together' ? 0.27 : 0.45);
    const center = Math.max(a.leftWallX + space, Math.min(b.rightWallX - space, mid));
    s.origin = members.map((c, i) => {
      c._pairSession = s;
      c.physics.x = clamp(c.physics, center + (i ? space : -space));
      return c.physics.x;
    });
    if (choice.joint && members[1].mascotEl) {
      const style = members[1].mascotEl.style;
      s.opacity = style.opacity;
      s.pointerEvents = style.pointerEvents;
      style.opacity = '0';
      style.pointerEvents = 'none';
    }
    manager.activeInteraction = id;
    frame(s);
    attachProp(s);
    return true;
  }

  function tick(manager, dt) {
    for (const c of manager.companions.values()) {
      const s = c._pairSession;
      if (!s || c !== s.members[0]) continue;
      const body=manager.overlayApp?.physicalDirector;
      if (s.automatic && (!body?.enabled || body.focused || body.typing || body.settings.social_encounters==='off' ||
          body.settings.physical_behavior==='still' || !manager.proximityInteractionsEnabled)) {
        finish(s);
        continue;
      }
      if (s.members.some((m,i) => m.physics.isDragging || m.physics.isSnoozed ||
          m.physics.isPinned || m.physics.state !== 'cheer' || m.physics.currentActionName !== s.keys[i])) {
        finish(s);
        continue;
      }
      s.elapsed += dt;
      if (!s.joint && s.index === 1) {
        const u = Math.min(1, s.elapsed / s.duration);
        const sortie = s.id === 'duo_sortie';
        const dance = s.id === 'couple_dance';
        const motion = sortie ? s.heading * 1.9 * u : dance ? 0.26 * Math.sin(4 * Math.PI * u) : 0;
        for (const [i,m] of s.members.entries()) {
          const left = s.members[0].physics.leftWallX - s.origin[0];
          const right = s.members[1].physics.rightWallX - s.origin[1];
          m.physics.x = clamp(m.physics, s.origin[i] + Math.max(left, Math.min(right, s.width * motion)));
        }
      }
      moveProp(s);
      if (s.elapsed >= s.duration) {
        s.elapsed -= s.duration;
        if (++s.index === s.beats.length) finish(s);
        else frame(s);
      }
    }
  }
  return { options, partners, pairAction, start, tick, finish };
})();
if (typeof module !== 'undefined') module.exports = PairPlay;
