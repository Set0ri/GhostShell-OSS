// Pair actions are optional. A joint sprite belongs only to the depicted partners.
const PairPlay = (() => {
  const lib = typeof ShellLibrary !== 'undefined' ? ShellLibrary : require('./shell_library.js');
  const motion = typeof GhostMotion !== 'undefined' ? GhostMotion : require('../../target/kinematics.js');
  const play = typeof CompanionPlay !== 'undefined' ? CompanionPlay : require('./companion_play');
  const pairAction = id => motion.group({ kind: 'pairAction', id });
  function actor(shell, p = {}) {
    const record = lib.record(shell);
    return { name: lib.id(shell), roles: Object.keys(record?.files || {}).filter(key => record.files[key]),
      x: p.x, width: p.width, left: p.leftWallX, right: p.rightWallX };
  }
  const permissions = manager => ({
    couples: manager.dracoHarrySyncEnabled !== false, scenes: manager.codeGeassSyncEnabled !== false
  });
  function options(a, b, manager = {}) {
    if (!a || !b || a === b || !lib.record(a) || !lib.record(b)) return [];
    return motion.group({ kind: 'options', actors: [actor(a),actor(b)], ...permissions(manager) }) || [];
  }

  const free = (c, anchor) => !play.blocked(c, anchor);
  function partners(manager, anchor) {
    if (!free(anchor, anchor) || !manager?.companions) return [];
    const members = [anchor, ...Array.from(manager.companions.values()).filter(c => c !== anchor && c.shell !== anchor.shell)];
    const actors = members.map(c => ({name:lib.record(c.shell) ? lib.id(c.shell) : '', x:c.physics?.x, busy:!free(c, anchor)}));
    return (motion.group({kind:'partners', actors}) || []).map(i => members[i]);
  }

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
    const { duration, keys, right } = s.beats[s.index];
    s.duration = duration;
    s.members.forEach((c, i) => {
      const p = c.physics;
      const key = keys[i];
      p.triggerAction('clip_' + key, { soloOnly: true, qaHold: false });
      p.isFacingRight = right[i];
      p.y = p.floorY;
      p.customActionHoldRemainingMs = p.behaviorCountdown = duration * 1000 + 500;
      s.keys[i] = key;
      s.generations[i] = p.actionGeneration;
    });
  }

  function finish(s) {
    if (!s || s.members[0]._pairSession !== s) return;
    s.prop?.remove();
    s.members.forEach((c, i) => {
      const p = c.physics;
      if (c._pairSession !== s) return;
      delete c._pairSession;
      if (c.mascotEl && s.joint && i === 1) {
        c.mascotEl.style.opacity = s.opacity;
        c.mascotEl.style.pointerEvents = s.pointerEvents;
      }
      if (p.actionGeneration === s.generations[i] && !p.isDragging && p.currentActionName === s.keys[i] && p.state === 'cheer') {
        if (s.joint) p.x = clamp(p, p.x + (i - 0.5) * s.width);
        p.triggerAction('Stand', { qaHold: false });
      }
    });
    if (s.manager.activeInteraction === s.id) s.manager.activeInteraction = null;
  }

  function start(manager, anchor, peer, id) {
    if (!manager?.companions || ![...manager.companions.values()].includes(anchor) ||
        !partners(manager, anchor).includes(peer)) return false;
    const members = [anchor, peer].sort((a,b) => a.physics.x - b.physics.x);
    const plan = motion.group({ kind: 'pair', actors: members.map(c => actor(c.shell,c.physics)),
      id, ...permissions(manager) });
    if (!plan) return false;
    const s = { manager, members, id, generations: [], forms: members.map(play.form), keys: [], index: 0, elapsed: 0, ...plan };
    members.forEach((c, i) => {
      c._pairSession = s;
      c.physics.x = s.origin[i];
    });
    if (s.joint && members[1].mascotEl) {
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
      if (s.automatic && (!body?.enabled || !play.automaticAllowed(manager))) {
        finish(s);
        continue;
      }
      if (s.members.some((m,i) => manager.companions.get(m.id) !== m || m._pairSession !== s ||
          m.physics.actionGeneration !== s.generations[i] || play.form(m) !== s.forms[i] ||
          m.physics.surfaceRoute || m._typing || m.physics.isDragging || m.physics.isSnoozed ||
          m.physics.isPinned || m.physics.state !== 'cheer' || m.physics.currentActionName !== s.keys[i])) {
        finish(s);
        continue;
      }
      s.elapsed += dt;
      if (!s.joint && s.index === 1) {
        const [a,b] = s.members;
        const dx = motion.pair_delta(s.motion, s.heading, s.elapsed / s.duration, s.width,
          a.physics.leftWallX - s.origin[0], b.physics.rightWallX - s.origin[1]);
        for (const [i,m] of s.members.entries()) m.physics.x = clamp(m.physics, s.origin[i] + dx);
      }
      moveProp(s);
      if (s.elapsed >= s.duration) {
        s.elapsed -= s.duration;
        if (++s.index === s.beats.length) {
          finish(s);
          s.onComplete?.();
        }
        else frame(s);
      }
    }
  }
  return { options, partners, pairAction, start, tick, finish };
})();
if (typeof module !== 'undefined') module.exports = PairPlay;
