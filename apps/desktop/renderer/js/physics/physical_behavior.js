'use strict';

// One policy per overlay, one clock per swarm. Physics owns contacts and clip timing.
// Plans contain semantic choices, never filenames supplied by the model.
const PhysicalBehavior = (() => {
  const library = typeof ShellLibrary !== 'undefined' ? ShellLibrary : require('../shell_library.js');
  const play = typeof CompanionPlay !== 'undefined' ? CompanionPlay : require('../companion_play');
  const travel = typeof SurfaceMotion !== 'undefined' ? SurfaceMotion : require('./surface_motion.js');
  const profiles = {
    HYPERACTIVE: 'active',
    DYNAMIC_RUSHER: 'active',
    CHIBI_CELEBRATOR: 'active',
    STOIC_WANDERER: 'chill',
    TIMID_CURIOUS: 'chill',
    COSMIC_FLOAT: 'chill'
  };
  const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const walk = new Set(['walk', 'run']);
  const movement = new Set(['walk', 'run', 'jump', 'climb', 'pull_up', 'ledge_dangle']);
  const floor = ['idle', 'walk', 'run', 'sit', 'cheer', 'sleep', 'land'];
  const keyOf = (file) => file.replace(/\.gif$/i, '');
  // A one-shot transformation finishes in the selected form. Let it settle
  // before moving. Only a challenge calls for an attack.
  function transformationSequence(cue) {
    const beats = ['theme_transform', 'idle'];
    if (cue === 'focus') return beats;
    beats.push('theme_move');
    if (cue === 'challenge') beats.push('theme_attack');
    return [...beats, 'idle'];
  }
  function repertoire(shell) {
    const caps = shell?.capabilities,
      motion = caps?.motion;
    const selected = motion?.forms &&
      (typeof packForm === 'function' ? packForm : require('../data').packForm)(shell);
    const form = motion?.forms?.[selected];
    const files = caps?.clips || library.record(shell)?.files || {};
    const seat = library.edgeSeatKey(shell);
    // Named transformations can use the base seat, just as packArtwork does.
    // Growth stages still need their own artwork.
    const sharedSeat = form && motion.transformations?.some(t => t.id === selected) && files[seat];
    const roles = new Map(),
      seen = new Map();
    for (const [alias, file] of Object.entries(files)) {
      if (typeof file !== 'string' || (form && !form[file] && file !== sharedSeat)) continue;
      const name = keyOf(file);
      if (!seen.has(file) || alias === name) seen.set(file, alias);
    }
    for (const [file, key] of seen) {
      const name = keyOf(file),
        desc = library.describe(name);
      // The planner calls a seated perch ledge_dangle. Some packs use
      // that filename for a hang and supply the seated pose as ledge_sit.
      if (desc.family === 'ledge_sit' || desc.family === 'ledge_dangle' ||
          (seat && file === 'sheets/' + seat + '_strip.png')) {
        if (files[seat] === file) roles.set('ledge_dangle', [seat]);
        continue;
      }
      // A fallback mapping such as jump -> walk.gif cannot advertise a jump.
      if (desc.playback !== 'auto' && !movement.has(desc.family)) continue;
      if (movement.has(key) && desc.family !== key) continue;
      if (movement.has(desc.family) && !files[desc.family] && key !== name) continue;
      const list = roles.get(desc.family) || [];
      list.push(key);
      roles.set(desc.family, list);
    }
    return { roles, files, form, motion, has: (id) => roles.has(id) };
  }

  class Director {
    constructor(app, spec, rng = Math.random, planner = globalThis.window?.ghostShellApi?.physicalPlan) {
      this.planner = planner;
      this.app = app;
      this.spec = spec;
      this.rng = rng;
      this.now = 0;
      this.actors = new WeakMap();
      this.settings = {};
      this.nextVisit = 15;
      this.nextGroup = 20;
      this.majorAfter = 90;
      this.parties = new Set();
      this.panels = null;
      this.inputAt = -Infinity;
    }
    get manager() {
      return this.app.companionManager;
    }
    get enabled() {
      return this.settings.physical_engine !== false;
    }
    configure(settings) {
      for (const k of [
        'physical_engine',
        'physical_behavior',
        'window_exploration',
        'social_encounters',
        'visual_comments',
        'auto_quiet_typing',
        'allow_window_nudges',
        'auto_window_visits',
        'window_sensing_enabled'
      ]) {
        if (settings[k] !== undefined) this.settings[k] = settings[k];
      }
      if (
        !this.enabled ||
        this.settings.social_encounters === 'off' ||
        this.settings.physical_behavior === 'still'
      ) {
        for (const party of this.parties) this.release(party, 'settings');
        if (this.manager.stories?.session?.automatic) this.manager.stories.finish(false);
      }
      for (const c of this.manager.companions.values()) {
        this.attach(c);
        const actor = this.actors.get(c);
        if (!actor) continue;
        actor.pending = null;
        if (!this.enabled || this.settings.physical_behavior === 'still') {
          this.cancel(c, 'settings');
          if (
            c.physics.currentActionAutonomous &&
            c.physics.customActionHoldRemainingMs > 0 &&
            !c.physics.wardrobe?.off
          )
            c.physics._completeCustomActionHoldToIdle();
          if (c.physics.surfaceRoute?.automatic) c.physics.stopSurfaceVisit();
          if (c.physics.currentActionAutonomous && ['walk', 'run'].includes(c.physics.state))
            c.physics.setState('idle');
        }
        if (
          this.settings.window_exploration === 'edges' &&
          c.physics.surfaceRoute?.automatic &&
          c.physics.surfaceRoute.panel
        )
          c.physics.stopSurfaceVisit();
      }
    }
    attach(c) {
      const p = c.physics;
      if (!p) return;
      if (!this.actors.has(c)) this.actors.set(c, { ready: {}, recent: [], attention: 0, repeat: 0 });
      if (!this.enabled) {
        p.physicalDecision = null;
        p.interruptPlan = null;
        p.setCadence?.(this.app.currentCadence || 'Bal');
        return;
      }
      p.physicalDecision = () => this.decide(c);
      p.interruptPlan = (reason) => this.cancel(c, reason);
      if (this.enabled && p.cadenceMode !== 'Bal') {
        const pace = this.app.currentPaceFactor || 1;
        p.cadenceMode = 'Bal';
        p.setPace(pace);
      }
    }
    cancel(c, reason) {
      const a = this.actors.get(c);
      if (!a) return;
      a.transformCue = null;
      if (c.physics.performingForm) {
        c.physics.performingForm = null;
        c.physics.continuePerformance = null;
        if (reason === 'quiet' && c.physics.currentActionAutonomous && c.physics.customActionHoldRemainingMs > 0)
          c.physics._completeCustomActionHoldToIdle();
      }
      a.pending = null;
      if (a.party) this.release(a.party, reason);
      if (a.plan) {
        a.interrupted = reason === 'finished' ? null : reason;
        a.plan = null;
      }
    }
    release(party, reason) {
      if (party.done) return;
      party.done = true;
      party.session?.cancel(reason);
      this.parties.delete(party);
      for (const c of party.members) {
        const a = this.actors.get(c),
          p = c.physics;
        if (a.party !== party) continue;
        a.party = null;
        if (reason === 'finished') party.learn?.(c);
        c.lastPlay = {kind:party.mode, partner:party.members.find(m => m !== c)?.id, outcome:reason};
        p.behaviorReserved = false;
        if (p.stackCarrier) p.detachFromStack(true);
        if (c.mascotEl?.style && party.layers) c.mascotEl.style.zIndex = party.layers.get(c);
        if (a.plan?.id === 'social') this.cancel(c, reason);
        if (!party.session && p.currentActionAutonomous && !p.isDragging && !p.isPinned && !p.isSnoozed && !p.surfaceRoute) {
          p.customActionHoldRemainingMs = 0;
          if (floor.includes(p.state)) p.setState('idle');
          p.behaviorCountdown = 1800;
        }
      }
    }
    get focused() {
      return (
        this.app.doNotDisturb ||
        this.manager.isZenMode ||
        this.app.isTalkBarVisible ||
        ['CALM_FOCUS', 'RESTFUL_SLUMBER'].includes(this.app.worldAiDirector?.phase)
      );
    }
    get typing() {
      return this.keyActive || this.now < (this.typeUntil || 0);
    }
    get canSpeak() {
      return (
        !this.focused &&
        !this.app.isMuteMode?.() &&
        !(this.typing && this.settings.auto_quiet_typing !== false)
      );
    }
    forgetObservation() {
      this.panels = null;
      for (const c of this.manager.companions.values()) {
        c.physics.setComponentSurfaces?.(null);
        const a = this.actors.get(c);
        if (a) {
          a.hint = null;
          a.transformCue = null;
        }
        if (c.physics.surfaceRoute?.automatic && c.physics.surfaceRoute.panel) c.physics.stopSurfaceVisit();
      }
    }
    hint(c, decision) {
      const a = this.actors.get(c);
      if (a) a.transformCue = null;
      if (!a || !Number.isFinite(decision.confidence) || decision.confidence < 0.6 || decision.confidence > 1)
        return;
      const id = {
        quiet: 'rest',
        observe: 'habit',
        explore: 'explore',
        friendly: 'social',
        rest: 'rest',
        read: 'rest',
        sit: 'rest',
        cheer: 'social',
        walk: 'explore',
        think: 'habit'
      }[decision.intent || decision.companion_action];
      if (typeof id === 'string') a.hint = { id, until: this.now + 60 };
      if (a.plan?.id === 'transform' && id === 'rest') this.cancel(c, 'quiet');
      if (c.shell?.capabilities?.motion?.transformations && this.enabled && this.settings.physical_behavior !== 'still' &&
          !this.typing && !this.focused && !c.physics.isZenMode && this.available(c) && !this.form(c)) {
        // Restrict observations to a semantic cue. Never trust a model's file
        // name or schedule an action after the context has gone quiet.
        const cue = { gaming: 'challenge', cheer: 'celebrate', friendly: 'celebrate',
          think: 'focus', coding: 'focus', explore: 'explore', walk: 'explore' };
        const key = decision.intent || (['gaming', 'coding'].includes(decision.activity_class)
          ? decision.activity_class : decision.companion_action);
        a.transformCue = decision.confidence >= 0.75 && Object.hasOwn(cue, key)
          ? { id: cue[key], until: this.now + 20 } : null;
      }
    }
    tick(dt) {
      this.now += dt;
      if (!this.enabled) return;
      for (const party of this.parties) {
        const lost =
          !play.automaticAllowed(this.manager) ||
          this.typing || this.focused ||
          party.members.some(
            (c) =>
              this.manager.companions.get(c.id) !== c ||
              c.physics.isDragging ||
              c.physics.isPinned ||
              c.physics.isSnoozed ||
              c._typing ||
              c._scene ||
              c._pairSession
          );
        if (lost || this.now >= party.end) this.release(party, lost ? 'partner unavailable' : 'finished');
        else if (party.follow) this.follow(party);
      }
      for (const c of this.manager.companions.values()) {
        const a = this.actors.get(c),
          p = c.physics;
        if (!a) {
          this.attach(c);
          continue;
        }
        if (a.pending && !this.available(c)) this.cancel(c, 'input');
        const plan = a.plan;
        if (!plan) continue;
        if (plan.id === 'transform' && (this.typing || this.focused || p.isZenMode)) {
          this.cancel(c, 'quiet');
          continue;
        }
        if (plan.shell && (plan.shell !== c.shell || plan.form !== this.form(c))) {
          this.cancel(c, 'form changed');
          if (p.surfaceRoute?.automatic) p.stopSurfaceVisit();
          continue;
        }
        if (
          p.isDragging ||
          p.isSnoozed ||
          p.isPinned ||
          c._typing ||
          c._scene ||
          c._pairSession ||
          p.isAttentiveHold ||
          p.qaHoldMode
        ) {
          this.cancel(c, 'input');
          continue;
        }
        if (plan.id === 'perch') {
          if (!p.surfaceRoute) {
            a.plan = null;
            continue;
          }
          this.perch(c, plan);
          continue;
        }
        if (plan.id === 'curious' && walk.has(plan.step)) {
          const cursor = this.app._lastPointerPos;
          if (
            !cursor ||
            Math.abs(cursor.x - plan.target) > p.width ||
            this.typing ||
            Math.abs(cursor.x - p.x - p.width / 2) < p.width * 1.45 ||
            cursor.x > p.x + p.width / 2 !== p.isFacingRight
          ) {
            plan.step = 'stop';
            p.setState('idle');
            p.behaviorCountdown = 200;
            if (this.typing || !cursor || Math.abs(cursor.x - plan.target) > p.width)
              this.cancel(c, 'cursor moved');
          }
        }
      }
    }
    form(c) {
      const motion = c.shell?.capabilities?.motion;
      return (
        motion?.forms &&
        motion.forms[(typeof packForm === 'function' ? packForm : require('../data').packForm)(c.shell)]
      );
    }
    available(c) {
      const p = c.physics;
      return (
        !c._typing &&
        !c._scene &&
        !c._pairSession &&
        !c.evolution &&
        !c._hiddenForCoupleVignette &&
        !p.isPinned &&
        !p.isSnoozed &&
        !p.isAttentiveHold &&
        !p.isDragging &&
        !p.isDeploymentDrop &&
        !p.frontFlight &&
        !p.airRide &&
        !p.surfaceRoute &&
        !p.stackCarrier &&
        !p.neighborArc &&
        !p.qaHoldMode &&
        !p._raceSpeedOverride &&
        !p.wardrobe?.pending &&
        !p.behaviorReserved &&
        !p.actionQueue?.length &&
        !(p.customActionHoldRemainingMs > 0) &&
        floor.includes(p.state) &&
        Math.abs(p.y - p.floorY) < 4
      );
    }
    groupActor(c) {
      const p = c.physics;
      return {
        x: p.x, y: p.floorY + p.height, width: p.width, left: p.leftWallX, right: p.rightWallX,
        surface: p.activeMonitorId, roles: [...repertoire(c.shell).roles.keys()],
        energy: c.consciousness?.drives?.energy, drive: c.consciousness?.drives?.socialDrive
      };
    }
    peers(c) {
      if (!this.enabled || this.settings.physical_behavior === 'still' || play.blocked(c) ||
          this.manager.stories?.session || this.focused || this.typing ||
          this.settings.social_encounters === 'off' || !this.manager.proximityInteractionsEnabled ||
          this.now < this.nextGroup || this.app.resourceGovernor?.isChannelActive('swarm_choreography') === false) return [];
      const candidates = [c];
      for (const other of this.manager.companions.values()) {
        const a = this.actors.get(other), p = other.physics;
        if (other !== c && a && !play.blocked(other) && !p.wardrobe?.off && (p.currentActionAutonomous || p.state === 'idle') &&
            !a.pending && !a.plan?.queue?.length && this.available(other) &&
            (a.ready.social || 0) <= this.now) candidates.push(other);
      }
      if (candidates.length < 2) return [];
      const actors = candidates.map(m => ({...this.groupActor(m), recentPartner:this.actors.get(c)?.lastPartner === m.id}));
      const ids = travel.motion.group({ kind: 'peers', actors, tolerance: 8 });
      return ids?.map(i => candidates[i]) || [];
    }
    follow(party) {
      const { lead, tail, right } = party.follow;
      const mode = travel.motion.follow_pace(lead.x, tail.x, right, lead.width, lead.leftWallX, lead.rightWallX);
      if (mode < 0 || lead.isFacingRight !== right || !walk.has(lead.state)) {
        this.release(party, 'finished');
        return;
      }
      const pace = ['idle', 'walk', 'run'][mode];
      if (tail.state !== pace) {
        tail.setState(pace);
        tail.isFacingRight = right;
      }
    }
    invite(c, peers) {
      if (!peers.length || !play.automaticAllowed(this.manager) || !this.enabled ||
          this.settings.physical_behavior === 'still' || this.settings.social_encounters === 'off') return false;
      const candidates = [c, ...peers];
      if (candidates.some(m => this.manager.companions.get(m.id) !== m || play.blocked(m))) return false;
      const lead = this.actors.get(c);
      const rep = repertoire(c.shell);
      const actors = candidates.map((m, i) => {
        const actor = this.groupActor(m);
        if (!i) return actor;
        actor.recentPartner = lead.lastPartner === m.id;
        const other = repertoire(m.shell);
        actor.duets = (this.manager.pairOptions?.(c, m) || [])
          .filter(({joint,id}) => joint && id.startsWith('duo_') &&
            [rep, other].every(r => r.files[joint] && (!r.form || r.form[r.files[joint]]))).map(o => o.id);
        return actor;
      });
      const input = {kind:'social', actors, tolerance:8, major:this.now > this.majorAfter,
        races:true, lastMajor:lead.lastMajor, frequent:this.settings.social_encounters === 'frequent',
        draws:Array.from({length:6}, () => this.rng())};
      const plan = travel.motion.group(input);
      if (!plan) return false;
      const members = plan.members.map(i => candidates[i]);
      // Admission spends time immediately. Only a finished activity teaches
      // future choices, including an authored duet with its own clock.
      const learn = m => {
        const a = this.actors.get(m);
        if (!a || this.manager.companions.get(m.id)!==m) return;
        a.lastPartner = members.find(other => other !== m)?.id;
        if (plan.major) a.lastMajor = plan.mode;
        a.recent = [plan.id || plan.mode, ...a.recent].slice(0,3);
      };
      const admit = () => {
        this.nextGroup = this.now + plan.cooldown;
        if (plan.major) this.majorAfter = this.now + this.spec.majorEncounterSeconds;
        for (const m of members) {
          const a = this.actors.get(m);
          a.ready.social = this.nextGroup;
          a.interrupted = null;
        }
      };
      if (plan.mode === 'duet') {
        if (!this.manager.playPair(c, members[1], plan.id)) return false;
        c._pairSession.automatic = true;
        c._pairSession.onComplete = () => members.forEach(learn);
        admit();
        return true;
      }
      const party = {members, learn, mode:plan.mode, end:this.now + plan.duration};
      if (plan.major) {
        const start = {stack:'_triggerStackInteraction', race:'_triggerRaceInteraction',
          leapfrog:'_triggerLeapfrogInteraction'}[plan.mode];
        if (!this.manager[start]?.(c, members[1], members, party)) return false;
      } else if (plan.mode === 'follow') {
        const lead = candidates[plan.leader];
        party.follow = { lead: lead.physics, tail: members.find(m => m !== lead).physics, right: plan.right };
      }
      members.forEach((m, i) => {
        const p = m.physics, a = this.actors.get(m);
        let step;
        if (party.follow) {
          p.isFacingRight = party.follow.right;
          p.setState('walk');
          step = party.follow.lead === p ? 'lead' : 'follow';
        } else if (!plan.major) {
          const cue = plan.roles[i];
          p.isFacingRight = cue.right;
          step = repertoire(m.shell).roles.get(cue.role)?.[0];
          if (step) p.triggerAction('clip_' + step, { autonomous: true });
        } else step = p.stackCarrier ? 'stack' : p.currentActionName;
        a.plan = { id: 'social', step, queue: [] };
        p.currentActionAutonomous = true;
        p.behaviorCountdown = 7000;
        p.behaviorReserved = true;
        a.party = party;
      });
      this.parties.add(party);
      admit();
      return true;
    }
    async observe(immediate = false) {
      if (this.reading || (!immediate && this.nextRead > this.now)) return;
      this.nextRead = this.now + 0.5;
      const api = globalThis.window?.ghostShellApi;
      if (!api?.componentSurfaces) return;
      this.reading = true;
      try {
        const placement = () => [...this.manager.companions.values()].some(c =>
          c.physics?.isDragging || c.physics?.surfaceRoute?.live || c.physics?.surfaceRoute?.placed && c.physics.surfaceRoute.id === -100);
        const manual = placement();
        const active = () =>
          this.app.windowSensingEnabled &&
          this.settings.window_exploration !== 'edges' &&
          !this.app.permissionGate?.privacyShieldPaused &&
          (manual || (this.enabled && this.app.autoWindowVisits &&
            this.settings.physical_behavior !== 'still' && !this.typing && !this.focused));
        const fresh = active() ? await api.componentSurfaces(manual).catch(() => null) : null;
        if (manual !== placement()) return;
        this.panels = active() && fresh?.items?.length ? { ...fresh, until: this.now + 1.2 } : null;
        const wins = this.manager.latestDesktopWindows || [],
          own = this.panels?.win;
        if (own || wins.some((w) => w.hwnd === -100)) {
          const external = wins.filter((w) => w.hwnd !== -100);
          this.manager.setDesktopWindows(own ? [own, ...external] : external);
        }
        for (const c of this.manager.companions.values()) {
          c.physics?.setComponentSurfaces?.(this.panels);
          if (c.physics?.isDragging) c._updatePerchGuide?.();
        }
      } finally {
        this.reading = false;
      }
    }
    routes(p, rep) {
      if (
        !this.app.autoWindowVisits ||
        !this.app.windowSensingEnabled ||
        this.app.permissionGate?.privacyShieldPaused ||
        this.now < this.nextVisit ||
        !p.desktopWindows?.length ||
        !rep.has('jump') ||
        !rep.has('walk') ||
        this.app.actionDock?.isVisible ||
        this.app.contextMenu?.isOpen ||
        [...this.manager.companions.values()].some((c) => c.physics.surfaceRoute)
      )
        return [];
      const interior =
        this.now - this.inputAt > (this.settings.window_exploration === 'adventurous' ? 3 : 9) &&
        this.settings.window_exploration !== 'edges' &&
        !this.typing &&
        !this.focused &&
        this.panels?.until > this.now;
      const cursor = this.app._lastPointerPos;
      return travel
        .choices(p, interior ? this.panels.items : [], interior ? this.panels.id : null)
        .filter(
          (r) =>
            (r.win.hwnd !== -100 || (interior && r.panel)) &&
            (r.goal.hang ? Boolean(rep.files.ceiling) : rep.has('ledge_dangle') || rep.has('sit')) &&
            (!cursor ||
              Math.abs(cursor.x - r.goal.x - p.width / 2) > p.width * 1.4 ||
              Math.abs(cursor.y - r.goal.y) > p.height * 1.7)
        );
    }
    perch(c, plan) {
      const p = c.physics,
        r = p.surfaceRoute;
      if (
        r.panel &&
        (this.typing ||
          this.focused ||
          this.now - this.inputAt < 1 ||
          !this.panels ||
          this.panels.id !== r.id ||
          this.panels.until < this.now ||
          !this.panels.items.some((b) => Math.abs(b.x - r.panel.x) < 6 && Math.abs(b.y - r.panel.y) < 6))
      )
        return p.stopSurfaceVisit();
      const contact = /^(push|pull)_window$/.test(plan.gesture);
      if (contact) {
        if (!r.useEdge || this.typing || this.focused || r.win.isForeground || r.panel || r.goal.hang) {
          plan.gesture = null;
          r.gesture = null;
          return;
        }
        if (r.phase !== 'climb') return;
        const duration = (c.shell.capabilities?.motion?.durations?.[plan.gesture + '.gif'] || 1500) / 1000;
        r.contactSeconds = duration;
        r.gesture = r.t < duration ? plan.gesture : null;
        if (!plan.touched && r.gesture && r.t >= duration * 0.5) {
          plan.touched = true;
          const sign = (r.goal.faceRight ? 1 : -1) * (r.gesture === 'push_window' ? 1 : -1);
          if (this.settings.allow_window_nudges)
            globalThis.window?.ghostShellApi
              ?.windowPlay?.({ action: 'nudge', id: r.id, sign })
              .catch(() => {});
        }
        return;
      }
      if (r.phase !== 'perch' || r.goal.hang || c._typing) return;
      if (r.panel && r.t > 1.5 && plan.hops > 0) {
        const choices = travel
          .choices(p, this.panels.items, this.panels.id)
          .filter(
            (x) =>
              x.panel &&
              x.goal.y < r.goal.y - 16 &&
              r.goal.y - x.goal.y < p.height * 2.8 &&
              Math.abs(x.goal.x - r.goal.x) < 4 * p.width
          );
        if (choices.length && travel.begin(p, pick(choices, this.rng), false)) {
          p.surfaceRoute.automatic = true;
          plan.hops--;
          this.app._followWindow(c);
          return;
        }
        plan.hops = 0;
      }
      if (!plan.gesture || r.t < 1 || this.focused || this.typing) {
        r.gesture = null;
        return;
      }
      const duration = (c.shell.capabilities?.motion?.durations?.[plan.gesture + '.gif'] || 1500) / 1000;
      r.gesture = r.t < 1 + duration ? plan.gesture : null;
    }
    tryTransformation(c, a, rep) {
      const variants = rep.motion?.transformations;
      const p = c.physics;
      if (!variants?.length || rep.form || this.typing || this.focused || p.isZenMode || p.cadenceMode === 'Mute' ||
          p.isWardrobeBusy || p.state !== 'idle' || this.now < (a.nextTransform ?? 0)) return false;
      let cue = a.transformCue?.until > this.now ? a.transformCue.id : null;
      // A short training routine can also run with screen observation off.
      if (!cue && this.now >= 90 && c.consciousness?.drives?.playfulness >= 0.8 &&
          c.consciousness?.drives?.energy >= 0.65 && this.rng() < 0.08) cue = 'challenge';
      if (!cue) return false;
      const matching = variants.filter(v => v.cue === cue);
      if (!matching.length) return false;
      const selected = pick(matching.length > 1 ? matching.filter(v => v.id !== a.lastForm) : matching, this.rng);
      a.transformCue = null;
      a.lastForm = p.performingForm = selected.id;
      a.nextTransform = this.now + 150;
      a.plan = { id: 'transform', shell: c.shell, form: rep.form, duration: rep.motion.durations[rep.files.idle] / 1000,
        queue: transformationSequence(cue) };
      // Consume consecutive action beats on the hold boundary. Going through
      // a normal idle decision here flashes the resting pose between them.
      p.continuePerformance = () => {
        const plan = a.plan;
        if (plan?.id !== 'transform' || !plan.queue.length || plan.queue[0] === 'idle' ||
            plan.shell !== c.shell || plan.form !== this.form(c) || !this.available(c) ||
            this.typing || this.focused || p.isZenMode) return false;
        return this.play(c, plan);
      };
      return this.play(c, a.plan);
    }
    decide(c) {
      const a = this.actors.get(c),
        p = c.physics;
      if (a.pending || !this.available(c)) {
        p.behaviorCountdown = 600;
        return true;
      }
      const rep = repertoire(c.shell);
      if (this.settings.physical_behavior === 'still') {
        p.setState('idle');
        p.behaviorCountdown = 2500;
        return true;
      }
      if (!rep.has('idle')) return false;
      if (a.plan?.id === 'transform' && (!a.plan.queue.length || rep.form !== a.plan.form ||
          this.typing || this.focused || p.isZenMode)) this.cancel(c, 'transformation finished');
      if (!a.plan?.queue?.length && this.tryTransformation(c, a, rep)) return true;
      if (p.wardrobe && (p.wardrobe.off || (!this.focused && !this.typing && !a.plan?.queue?.length))) {
        const action = p.wardrobe.choose(p);
        if (action) {
          a.plan = { id: 'habit', step: action, queue: [], form: rep.form };
          p.triggerAction(action, { autonomous: true });
          return true;
        }
      }
      if (a.plan?.queue?.length && a.plan.form === rep.form && !this.typing && !this.focused) {
        return this.play(c, a.plan);
      }
      a.plan = null;
      const d = c.consciousness?.drives || {},
        id = p.archetype?.id;
      const profile = p.isZenMode
        ? 'chill'
        : this.spec.profiles[this.settings.physical_behavior]
          ? this.settings.physical_behavior
          : profiles[id] || 'balanced';
      const routes = this.routes(p, rep),
        peers = this.peers(c),
        pointer = this.app._lastPointerPos;
      const quiet = Boolean(this.typing || this.focused || p.isZenMode);
      const age = this.now - this.inputAt;
      // Only submit facts needed for this decision. Keep live targets, text and pixels in the host.
      const shell = c.shell;
      const cursor = !quiet && !!pointer && age >= 0.6 && age <= 4 && Math.abs(pointer.x - p.x) >= p.width * 2;
      const input = {
        version: 1, profile, now: this.now, quiet, cursor, surfaces: !!routes.length, peers: !!peers.length,
        clips: [...rep.roles.keys()], sequences: rep.motion?.sequences || {},
        memory: { ready: { ...a.ready }, recent: a.recent },
        drives: Object.fromEntries(['energy','curiosity','socialDrive','appetite','playfulness']
          .filter(key => Number.isFinite(d[key])).map(key => [key, d[key]])),
        hint: a.hint?.until > this.now ? a.hint.id : undefined,
        draws: Array.from({ length: 4 }, () => this.rng()), trace: true
      };
      p.behaviorCountdown = 300;
      const request = Promise.resolve().then(() => this.planner(input)).then(choice => {
        if (a.pending !== request) return;
        if (!choice || a.party || this.manager.companions.get(c.id) !== c || c.shell !== shell ||
            this.form(c) !== rep.form || !this.available(c) ||
            quiet !== Boolean(this.typing || this.focused || p.isZenMode)) return;
        if (choice.family === 'curious' && pointer?.x !== this.app._lastPointerPos?.x) return;
        this.commit(c, a, rep, choice, quiet, pointer);
      }).catch(error => {
        if (a.pending !== request) return;
        a.interrupted = 'runtime unavailable';
        p.behaviorCountdown = 3000;
        console.warn('Companion runtime unavailable', error.message);
      }).finally(() => {
        if (a.pending === request) a.pending = null;
      });
      a.pending = request;
      return true;
    }
    commit(c, a, rep, choice, quiet, pointer) {
      // Re-query volatile geometry and peer eligibility after the IPC round trip.
      const p = c.physics;
      const { family, duration, sequence: seq, memory } = choice;
      const peers = family === 'social' ? this.peers(c) : [];
      const routes = family === 'perch' ? this.routes(p, rep) : [];
      if ((family === 'perch' && !routes.length) || (family === 'social' && !peers.length)) return;
      if (!seq.length || !seq.every(rep.has)) return;
      a.trace = choice.trace;
      if (family === 'social') {
        if (this.invite(c, peers)) return true;
        a.interrupted = 'invitation declined';
        p.behaviorCountdown = 900;
        return false;
      }
      const remember = () => {
        a.ready = memory.ready;
        a.recent = memory.recent;
        a.interrupted = null;
      };
      const plan = (a.plan = {
        id: family,
        shell: c.shell,
        form: rep.form,
        duration,
        queue: seq.map(k => pick(rep.roles.get(k), this.rng)),
        target: pointer?.x
      });
      if (family === 'habit' && (seq.includes('drink') || seq.includes('theme_eat')))
        c.consciousness?.feed?.({
          origin: 'INTERNAL',
          modality: 'body',
          type: 'REST_BREAK',
          drivesDelta: { appetite: -0.25 }
        });
      if (family === 'perch') {
        const seats = routes.filter((r) => !r.goal.hang);
        const targets = seats.length ? seats : routes;
        const panel = this.rng() < (this.settings.window_exploration === 'adventurous' ? 0.48 : 0.17);
        const subset = targets.filter((r) => Boolean(r.panel) === panel);
        const active = subset.filter((r) => r.win.isForeground);
        const options = active.length && this.rng() < 0.7 ? active : subset;
        const r = pick(options.length ? options : targets, this.rng);
        const climb = (seq.includes('climb') || r.goal.hang) && rep.has('climb') && r.goal.climb && p.wallClimbEnabled;
        if (travel.begin(p, r, climb)) {
          p.currentActionAutonomous = true;
          p.surfaceRoute.automatic = true;
          if (climb && rep.files.pull_up === 'pull_up.gif' && (!rep.form || rep.form['pull_up.gif']))
            p.surfaceRoute.pullUpSeconds = (rep.motion?.durations?.['pull_up.gif'] || 700) / 1000;
          plan.hops = this.spec.maxHops - 1;
          plan.queue = [];
          const gestures = this.spec.surfaceGestures.filter(
            (k) =>
              rep.files[k] === k + '.gif' &&
              (!rep.form || rep.form[k + '.gif']) &&
              (!k.endsWith('_window') || (!r.panel && !r.win.isForeground && climb))
          );
          if (!quiet && !r.panel && gestures.length && this.rng() < 0.6)
            plan.gesture = pick(gestures, this.rng);
          remember();
          this.nextVisit = a.ready.perch;
          this.app._followWindow(c);
          return true;
        }
        a.plan = null;
        p.behaviorCountdown = 1000;
        return true;
      }
      const started = this.play(c, plan);
      if (started) remember();
      return started;
    }
    play(c, plan) {
      const p = c.physics,
        key = (plan.step = plan.queue.shift());
      p.currentActionAutonomous = true;
      if (walk.has(key)) {
        const right =
          plan.id === 'curious'
            ? plan.target > p.x + p.width / 2
            : p.x - p.leftWallX < p.width
              ? true
              : p.rightWallX - p.x < p.width
                ? false
                : this.rng() < 0.72
                  ? p.isFacingRight
                  : !p.isFacingRight;
        p.isFacingRight = right;
        p.setState(key);
        p.behaviorCountdown = (plan.duration * 1000) / Math.max(0.25, p.paceFactor);
      } else if (key === 'idle') {
        p.setState('idle');
        p.behaviorCountdown = plan.duration * 1000;
      } else if (key === 'jump') {
        p.triggerAction('jump', { autonomous: true });
        p.behaviorCountdown = 1800;
      } else {
        p.triggerAction('clip_' + key, { autonomous: true });
        if (
          plan.id === 'rest' &&
          ['sit', 'read', 'sleep', 'meditate', 'daydream', 'recline', 'sit_crossed'].includes(key)
        ) {
          const period = Math.max(200, p.customActionHoldRemainingMs);
          p.customActionHoldRemainingMs = period * Math.ceil((plan.duration * 1000) / period);
        }
      }
      return true;
    }
    snapshot(c) {
      const a = this.actors.get(c),
        r = c?.physics.surfaceRoute;
      if (!a) return null;
      return {
        intent: c.physics.groupPlay?.kind || c._pairSession?.id || a.plan?.id || 'idle',
        play: c.lastPlay,
        partner: c.physics.groupPlay?.members.find(m => m !== c)?.id || a.party?.members.find(m => m !== c)?.id,
        sequence: [r?.phase || a.plan?.step, ...(a.plan?.queue || [])].filter(Boolean),
        recent: a.recent,
        candidates: a.trace,
        interrupted: a.interrupted,
        surfaces: c.physics.desktopWindows?.length || 0,
        target: r?.panel
          ? 'component'
          : r?.win?.isForeground
            ? 'active window'
            : r
              ? 'background window'
              : null,
        hint: a.hint?.until > this.now ? a.hint.id : null
      };
    }
  }
  return { Director, repertoire, transformationSequence };
})();
if (typeof module !== 'undefined') module.exports = PhysicalBehavior;
