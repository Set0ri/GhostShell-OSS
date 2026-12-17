'use strict';

// Predict the next approach from the two walking speeds. Coordinates are in
// overlay points, with the feet as the common reference for different sizes.
class Encounters {
  constructor(manager, random = Math.random) {
    this.manager = manager;
    this.random = random;
    this.cooldown = new WeakMap();
    this.approaches = new WeakMap();
    this.nextComment = 0;
    this.clock = 0;
    this.nextScan = 0;
  }

  static free(c, manual = false) {
    const p = c?.physics;
    return p && !p.behaviorReserved && !c.evolution && !c._pairSession && !c._scene && !c._typing && !c._hiddenForCoupleVignette &&
      !p.isDragging && !p.isSnoozed && !p.isDeploymentDrop && !p.stackCarrier &&
      !p.qaHoldMode && !p.surfaceRoute && !p.frontFlight && !p.neighborArc &&
      !p._raceSpeedOverride && (manual
        ? ['walk','run','idle','sit','cheer','sleep','land'].includes(p.state)
        : !p.isAttentiveHold && !(p.customActionHoldRemainingMs > 0) && ['walk','run','idle','sit'].includes(p.state));
  }

  static speed(p) {
    if (p.isPinned || !['walk','run'].includes(p.state)) return 0;
    const stride = p.state === 'run' ? (p.currentFallbackGif==='dash.gif' ? 2.15 : 1.6) : 1;
    const sign = p.isFacingRight ? 1 : -1;
    if (typeof p.travelSpeed === 'function') return sign * p.travelSpeed();
    return sign * stride * (p.walkSpeed ?? 1.5) * 60;
  }

  static center(p) { return p.x + p.width / 2; }

  static sameFloor(a,b) {
    return Math.abs((a.y + a.height) - (b.y + b.height)) <= Math.max(5, Math.min(a.height,b.height)*.12) &&
      (a.activeMonitorId == null || b.activeMonitorId == null || a.activeMonitorId === b.activeMonitorId);
  }

  cooling(c) { return (this.cooldown.get(c) || 0) > this.clock; }

  tick(dt) {
    const m = this.manager;
    this.clock += dt;
    if (this.clock < this.nextScan || !m.proximityInteractionsEnabled || m.isZenMode ||
        m.companions.size < 2) return;
    this.nextScan = this.clock + 0.065;
    const actors = [];
    for (const c of m.companions.values()) {
      if (Encounters.free(c) && !this.cooling(c)) actors.push(c);
    }
    actors.sort((a,b) => Encounters.center(a.physics) - Encounters.center(b.physics));
    for (let i=0; i<actors.length-1; i++) {
      const left=actors[i], a=left.physics;
      if (this.cooling(left)) continue;
      for (let j=i+1; j<actors.length; j++) {
        const right=actors[j], b=right.physics;
        if (!Encounters.sameFloor(a,b) || this.cooling(right)) continue;
        const dx=Encounters.center(b)-Encounters.center(a);
        const va=Encounters.speed(a), vb=Encounters.speed(b);
        const closing=va-vb;
        // A smaller bounding box approximates the opaque body inside the sprite.
        const edge=(a.width+b.width)*.24;
        if (closing <= 1 || dx > edge + closing*.23) break;
        // Give an eligible story its opening before assigning a collision cooldown.
        if (m.stories?.check?.()) return;
        const fast=Math.abs(va)>=Math.abs(vb) ? left : right;
        const slow=fast===left ? right : left;
        const headOn=va>0 && vb<0;
        const prior=this.approaches.get(left);
        const chance=prior?.peer===right && prior.until>this.clock ? prior.chance : this.random();
        let kind='pass';
        if (chance < .42 && this.jump(fast,slow)) kind='jump';
        else if (headOn && chance < .74 && dx<=edge+closing*.08) {
          a.isFacingRight=false;
          b.isFacingRight=true;
          kind='bump';
        } else if (headOn && chance < .74) {
          this.approaches.set(left,{peer:right,chance,until:this.clock+.32});
          break;
        }
        this.approaches.delete(left);
        this.mark(fast,slow,kind);
        break;
      }
    }
  }

  jump(c,other) {
    const p=c.physics, q=other.physics;
    const dir=p.isFacingRight ? 1 : -1;
    const lift=q.height*1.15 + p.height*.26;
    const target=Encounters.center(q) + dir*(p.width+q.width)*.43 - p.width/2;
    const distance=dir*(target-p.x);
    if (distance < p.width*.42 || target < p.leftWallX || target > p.rightWallX ||
        p.y-lift < p.ceilingY || Math.abs(p.floorY-p.y)>3) return false;
    // Don't clear one neighbor just to land on a third.
    for (const peer of this.manager.companions.values()) {
      const k=peer.physics;
      if (peer!==c && peer!==other && k && Encounters.sameFloor(p,k) &&
          Math.abs(Encounters.center(k)-(target+p.width/2)) < .31*(p.width+k.width)) return false;
    }
    const seconds=Math.min(.92,Math.max(.45,distance/(Math.abs(Encounters.speed(p))*1.4)));
    if (dir*Encounters.speed(q)>0 && distance/seconds<=Math.abs(Encounters.speed(q))*1.25) return false;
    p.actionQueue=[];
    p.frontFlight=null;
    p.vx=dir*distance/seconds/60;
    p.vy=0;
    p.setState('jump');
    p.neighborArc={ start:p.x, end:target, lift, seconds, time:0, width:p.width, floor:p.floorY };
    return true;
  }

  mark(c,peer,kind) {
    const now=performance.now();
    for (const member of [c,peer]) {
      this.cooldown.set(member,this.clock+2.6);
      member.lastBanterTime=now;
    }
    const app=this.manager.overlayApp;
    if (this.clock<this.nextComment || this.random()>.28 || app?.isMuteMode?.() || app?.doNotDisturb ||
        app?.isTalkBarVisible || app?.actionDock?.isVisible || app?.speechBubble?.isVisible) return;
    const name=(peer.shell.shortName || peer.shell.name || 'friend').split(' · ')[0];
    const choices={
      pass:[`Hey, ${name}! Mind if I pass?`,`Race you to the edge, ${name}!`],
      jump:[`Coming over, ${name}!`,`Nice view up here, ${name}!`],
      bump:[`Oops! You okay, ${name}?`,`After you, ${name}.`]
    };
    const line=choices[kind][this.random()<.5 ? 0 : 1];
    app?.dispatchDialogue?.(line,true,{author:(c.shell.shortName || c.shell.name).split(' · ')[0],autonomous:true},c.id);
    this.nextComment=this.clock+22;
  }
}
if (typeof module !== 'undefined') module.exports={Encounters};
