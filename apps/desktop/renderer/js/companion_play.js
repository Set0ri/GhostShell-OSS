'use strict';

// Ownership and interruption rules shared by races, stacks, leapfrog and encounters.
const CompanionPlay = (() => {
  const name = c => c.shell?.shortName || c.shell?.name || c.id;
  const form = c => c?.shell?.capabilities?.motion?.forms
    ? (typeof packForm === 'function' ? packForm : require('./data').packForm)(c.shell) : null;

  function sameFloor(a, b) {
    const feet = p => (p.floorY ?? p.y ?? 0) + (p.height || 0);
    return (a.activeMonitorId == null || b.activeMonitorId == null || a.activeMonitorId === b.activeMonitorId)
      && Math.abs(feet(a) - feet(b)) < 8;
  }

  function blocked(c, anchor, replacing = null) {
    const p = c?.physics;
    if (!p) return 'Recalled';
    if (p.isDragging) return 'Being moved';
    if (p.airRide) return 'On an air ride';
    if (p.isPinned) return 'Pinned';
    if (p.isSnoozed || p.state === 'sleep') return 'Asleep';
    if (c._typing) return 'Typing';
    if (p.surfaceRoute || p.state === 'ledge_dangle') return 'On a ledge';
    if (c._scene || c._pairSession || c._hiddenForCoupleVignette) return 'In a scene';
    if (p.isDeploymentDrop || p.neighborArc || p.frontFlight) return 'In the air';
    if (c.evolution || p.isWardrobeBusy || p.wardrobe?.pending || p.performingForm) return 'Changing form';
    if (anchor && anchor !== c && !sameFloor(anchor.physics, p)) return 'On another floor or display';
    if (p.isAttentiveHold && anchor !== c) return 'Busy with you';
    if (replacing && p.groupPlay === replacing) return '';
    if (p.behaviorReserved || p.groupPlay || p._raceSpeedOverride || p.stackCarrier) return 'Already playing';
    if (p.qaHoldMode || p.actionQueue?.length || p.customActionHoldRemainingMs > 0) return 'Performing';
    if (p.state && !['idle', 'walk', 'run', 'land'].includes(p.state)) return p.state === 'sit' ? 'Seated' : 'Busy';
    return '';
  }

  function automaticAllowed(manager, social = true) {
    const body = manager.overlayApp?.physicalDirector;
    return (!social || (manager.proximityInteractionsEnabled !== false &&
        body?.settings?.social_encounters !== 'off')) && !manager.isZenMode &&
      !manager.overlayApp?.doNotDisturb && !body?.focused && !body?.typing &&
      body?.settings?.physical_behavior !== 'still';
  }

  function reserve(manager, kind, members, automatic = false) {
    const identities = members.map(c => ({
      c, p: c.physics, shell: c.shell, form: form(c), layer: c.mascotEl?.style?.zIndex ?? ''
    }));
    const timers = new Set();
    const session = {
      members, kind, automatic, done: false,
      current() {
        if (session.done) return false;
        const intact = (!automatic || automaticAllowed(manager)) &&
          identities.every(({c, p, shell, form: selected}) =>
            manager.companions.get(c.id) === c && c.physics === p && c.shell === shell &&
            form(c) === selected && p.groupPlay === session && !p.airRide && !p.isDragging && !p.isPinned &&
            !p.isSnoozed && !p.surfaceRoute && !c._typing && !c._scene && !c._pairSession &&
            !c.evolution && sameFloor(members[0].physics, p));
        if (!intact) session.cancel('interrupted');
        return intact;
      },
      schedule(fn, ms) {
        const id = manager._trackGroupTimer(() => {
          timers.delete(id);
          if (session.current()) fn();
        }, ms);
        timers.add(id);
      },
      cancel(reason = 'stopped') {
        if (session.done) return;
        session.done = true;
        manager.playSessions.delete(session);
        for (const id of timers) {
          clearTimeout(id);
          manager._groupTimers?.delete(id);
        }
        for (const {c, p, layer} of identities) {
          if (p.groupPlay !== session) continue;
          p.groupPlay = null;
          p.behaviorReserved = false;
          p._raceSpeedOverride = 0;
          if (kind === 'stack' && c.mascotEl?.style) c.mascotEl.style.zIndex = layer;
          if (p.stackCarrier) {
            p.detachFromStack(reason !== 'new game');
            if (reason === 'new game') p.y = p.floorY;
          }
          if (!p.airRide && !p.isDragging && !p.isPinned && !p.isSnoozed && !p.surfaceRoute &&
              !c._typing && !c._scene && !c._pairSession && c.physics === p) {
            if (reason === 'new game' && kind === 'leapfrog' && ['jump','fall'].includes(p.state)) {
              p.y = p.floorY;
              p.vx = p.vy = 0;
              p.setState('idle');
            }
            if (p.customActionHoldRemainingMs > 0) p._completeCustomActionHoldToIdle();
            else if (['walk', 'run', 'sit', 'cheer'].includes(p.state)) {
              p.vx = 0;
              p.setState('idle');
            }
            p.behaviorCountdown = 1200;
          }
          c.lastPlay = { kind, outcome: reason, partner: members.find(m => m !== c)?.id };
        }
        if (manager.activeInteraction === kind.toUpperCase()) manager.activeInteraction = null;
        session.onEnd?.(reason);
      }
    };
    manager.playSessions ??= new Set();
    manager.playSessions.add(session);
    for (const {p} of identities) {
      p.interruptPlan?.('play');
      p.groupPlay = session;
      p.behaviorReserved = true;
    }
    return session;
  }

  function tick(manager) {
    for (const session of manager.playSessions || []) session.current();
  }

  return {name, form, blocked, sameFloor, automaticAllowed, reserve, tick};
})();
if (typeof module !== 'undefined') module.exports = CompanionPlay;
