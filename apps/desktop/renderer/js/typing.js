'use strict';

// Shells with authored typing frames supply the entire action. All others
// share a little animated keyboard attached to their own seated sprite.
class ShellTyping {
  constructor(manager) {
    this.manager = manager;
    this.enabled = false;
    this.desktopActive = false;
    this.localUntil = 0;
    this.work = new Map();
    this.nextLayout = new WeakMap();
  }

  configure(enabled) {
    this.enabled = enabled === true;
    if (this.enabled) return;
    this.desktopActive = false;
    this.localUntil = 0;
    for (const [comp, task] of this.work) if (!task.manual) this.stop(comp);
  }

  activity(msg) {
    if (!this.enabled) return;
    if (msg.local) this.localUntil = performance.now() + 1550;
    else this.desktopActive = msg.active === true;
  }

  playLayout(comp, task) {
    const p = comp.physics;
    const clips = comp.shell?.capabilities?.clips;
    const prefix = p.wardrobe?.off && clips?.leotard_typing ? 'leotard_' : '';
    const layouts = ['typing', 'typing_3', 'typing_4'].map(key => prefix + key).filter(key => clips?.[key]);
    const index = (this.nextLayout.get(comp) ?? 0) % layouts.length;
    const layout = layouts[index];
    this.nextLayout.set(comp, (index + 1) % layouts.length);
    if (task.perch) p.perchTypingClip = clips[layout];
    else p.triggerAction('clip_' + layout, { soloOnly:true });
    const period = comp.shell.capabilities.motion?.durations?.[clips[layout]];
    // Always complete whole loops. No extra timers survive an interruption.
    task.rotateAt = layouts.length > 1 && period > 0
      ? performance.now() + period * Math.ceil(3500 / period) : Infinity;
    task.action = p.currentActionName;
    task.state = p.state;
  }

  start(comp, manual = true) {
    if (!comp?.physics || comp.evolution) return false;
    if (this.work.has(comp)) {
      if (manual) this.stop(comp);
      return true;
    }
    const p = comp.physics;
    const native = comp.shell?.capabilities?.clips?.typing;
    // Companions with their own typing animation can leave an autonomous floor pose, but never cut an outfit change,
    // manual performance, flight, or a coordinated scene short.
    const ambient = native && p.currentActionAutonomous && p.state === 'cheer' &&
      !p.wardrobe?.preview && !p.wardrobe?.pending && Math.abs(p.y - p.floorY) < 3 &&
      !/^(?:skirt_on|skirt_off|skirt_on_and_dance|dress_again|dress_return|outfit_change|quick_change|striptease|ruby_after_hours|remove_heels|hair_down|tie_hair)$/.test(p.currentActionName);
    const perched = native && p.surfaceRoute?.phase === 'perch' && !p.surfaceRoute.goal?.hang;
    if (p.behaviorReserved || comp._pairSession || comp._scene || p.airRide || p.isDragging || p.isSnoozed || (p.surfaceRoute && !perched) ||
        p.stackCarrier || p.frontFlight || p.isDeploymentDrop || p.qaHoldMode ||
        (!perched && !ambient && !['idle','walk','run','sit'].includes(p.state)) ||
        (!manual && ((!ambient && p.customActionHoldRemainingMs > 0) || (!native && p.isAttentiveHold)))) return false;
    // Freeze locomotion without disturbing floor and monitor boundaries.
    const task = { manual, rotateAt: Infinity, perch: perched ? p.surfaceRoute : null };
    if (native) this.playLayout(comp, task);
    else {
      p.triggerAction('sit', { soloOnly:true });
      task.state = p.state;
      task.action = p.currentActionName;
    }
    p.vx = p.vy = 0;
    if (!native && comp.mascotEl && typeof document !== 'undefined') {
      const keyboard = document.createElement('div');
      keyboard.className = 'ghost-keyboard';
      keyboard.setAttribute('aria-hidden','true');
      keyboard.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>';
      comp.mascotEl.appendChild(keyboard);
      task.keyboard = keyboard;
    }
    comp._typing = true;
    this.work.set(comp,task);
    if (!task.perch) p.customActionHoldRemainingMs = p.behaviorCountdown = 2100;
    p._emitTick?.();
    return true;
  }

  stop(comp) {
    const task = this.work.get(comp);
    if (!task) return;
    delete comp._typing;
    task.keyboard?.remove();
    this.work.delete(comp);
    const p = comp.physics;
    if (p && task.perch) {
      p.perchTypingClip = null;
      p._emitTick?.();
      return;
    }
    if (p && !p.isDragging && !p.isSnoozed && p.state === task.state && p.currentActionName === task.action) {
      p.customActionHoldRemainingMs = 0;
      p.triggerAction('Stand', { soloOnly:true });
    }
  }

  tick() {
    const auto = this.enabled && (this.desktopActive || this.localUntil > performance.now());
    if (!auto && !this.work.size) return;
    for (const [c,t] of this.work) {
      if (c.evolution) continue;
      const p = c.physics;
      if ((!t.manual && !auto) || !p || p.isDragging || p.isSnoozed || p.state !== t.state ||
          (t.perch && (p.surfaceRoute !== t.perch || t.perch.goal?.hang)) ||
          p.currentActionName !== t.action || c._scene || c._pairSession || !this.manager.companions.has(c.id)) this.stop(c);
      else {
        if (performance.now() >= t.rotateAt) this.playLayout(c, t);
        if (!t.perch) p.customActionHoldRemainingMs = p.behaviorCountdown = 2100;
      }
    }
    if (auto) for (const c of this.manager.companions.values()) {
      if (c.evolution) continue;
      if (!c.physics?.isSnoozed) globalThis.Growth?.earn(c.shell, 'typing');
      if (!this.work.has(c)) this.start(c, false);
    }
  }
}
if (typeof module !== 'undefined') module.exports = { ShellTyping };
