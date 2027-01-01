/**
 * GhostShell 2.0 — Responsive Live Swarm Stage Sandbox (`StageSwarmSandbox`)
 *
 * Renders all deployed shells inside an elevated Liquid-Glass sanctuary stage on the
 * `Deploy` workspace when `Swarm` mode is toggled ON.
 *
 * Autonomous physical behaviors:
 *  - `walk`: Floor strolling with pack-specific sprite orientation
 *  - `idle`: Calm standing breather
 *  - `chill`: Relaxed sitting/lounging (`sit_strip.png` / `sit.gif`)
 *  - `climb`: Scaling the left and right walls of the stage
 *  - `hang`: Traversing along the top ceiling (`ceiling_strip.png` / `crawl.gif`)
 *  - `fall`: Parabolic drop from ceiling or spawn-in sky-drop to floor with soft landing hop
 *  - `cheer`: Interactive celebration emote on click or swarm cheer trigger
 *  - Dynamic floor-projected elliptical contact shadow per actor + elastic pass-by hops
 */

const SwarmSizes = typeof ShellSizes !== 'undefined' ? ShellSizes : require('../shell_sizes.js').ShellSizes;
// Round silhouettes fill more of the frame. Keep the preview readable even
// when the user has enlarged one of these companions on the desktop.
const COMPACT_SWARM_SHELLS = new Set(['ghostshell', 'nightlight_pastoral_hd', 'milk_pastoral_hd']);
const SWARM_STAGE_STATES = Object.freeze(['walk', 'idle', 'chill', 'climb', 'hang', 'fall', 'cheer']);

const STATE_LABELS = Object.freeze({
  walk: 'Strolling',
  idle: 'Standing',
  chill: 'Lounging',
  climb: 'Climbing',
  hang: 'Ceiling',
  fall: 'Sky Drop',
  cheer: 'Cheering'
});

class StageSwarmSandbox {
  /**
   * @param {HTMLElement|null} container
   * @param {object} options
   */
  constructor(container = null, options = {}) {
    this.container = container;
    this.getShellById = options.getShellById || ((id) => {
      if (typeof window !== 'undefined' && typeof window.findCompanion === 'function') {
        return window.findCompanion(id);
      }
      return { id, name: id, shortName: id, assetDir: 'luffy', avatar: 'idle.gif' };
    });
    this.getSpriteForState = options.getSpriteForState || null;
    this.onSelectShell = options.onSelectShell || null;
    this.nameOf = options.nameOf || (shell => shell.shortName || shell.name || shell.id);

    this.actors = new Map(); // shellId -> actor state
    this.rafId = null;
    this.lastTickMs = 0;
    this.isRunning = false;
    this.bounds = { width: 680, height: 224 };
    this.size = 120;
    this.sizes = options.sizes ?? new SwarmSizes();
    if (container) this.attach(container);
  }

  _detachActor(actor) {
    if (actor.imgEl) {
      actor.imgEl.onerror = null;
      globalThis.window?.getSharedSpriteStripTicker?.()?.releaseElement(actor.imgEl);
    }
    actor.el?.parentNode?.removeChild(actor.el);
    actor.shadowEl?.parentNode?.removeChild(actor.shadowEl);
    actor.el = actor.flipEl = actor.imgEl = actor.tagEl = actor.shadowEl = null;
    actor.lastSpriteKey = '';
    actor.labelState = null;
    actor.dragging = false;
  }

  attach(container) {
    this.observer?.disconnect();
    if (this.container !== container) {
      for (const actor of this.actors.values()) this._detachActor(actor);
    }
    this.container = container;
    this._measureBounds();
    this._syncDomActors();
    // Keep the floor, walls and hit targets aligned even when motion is paused.
    if (container && typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        if (this._measureBounds()) this._syncDomActors();
      });
      this.observer.observe(container);
    }
  }

  _measureBounds() {
    const rect = this.container?.getBoundingClientRect?.();
    if (!rect || rect.width < 120 || rect.height < 100) return false;
    const width = this.container.clientWidth || rect.width;
    const height = this.container.clientHeight || rect.height;
    if (width === this.bounds.width && height === this.bounds.height) return false;
    this._layout(width, height);
    return true;
  }

  _getFloorY(actor) {
    return this.bounds.height * .88 - (actor?.lane || 0) * this.size * .72;
  }

  _ceilingY(actor) {
    return Math.ceil((actor?.size ?? this.size) * .94) + 2;
  }

  refreshSizes() {
    this._layout(this.bounds.width, this.bounds.height);
    this._syncDomActors();
  }

  _layout(width, height) {
    const count = this.actors.size;
    const rows = Math.max(1, Math.ceil(count / Math.floor(width / 52)));
    const cols = Math.ceil(count / rows);
    const size = Math.max(1, Math.floor(Math.min(128, height * .4, width / (cols * .84 + .5),
      (height * .86 - 4) / (1 + (rows - 1) * .72))));
    const oldWidth = this.bounds.width;
    const oldHeight = this.bounds.height;
    const oldSize = this.size;
    this.size = size;
    this.bounds = { width, height };
    let index = 0;
    for (const actor of this.actors.values()) {
      const oldFloor = oldHeight * .88 - (actor.lane || 0) * oldSize * .72;
      const oldBody = actor.size ?? oldSize;
      // Keep the lane grid stable. Each body fits its slot and stays easy to grab.
      const relative = this.sizes.get(actor.id) / this.sizes.defaultScale;
      const slug = actor.id.replace(/_shimeji$/, '');
      const limit = COMPACT_SWARM_SHELLS.has(slug) ? .75 : 1;
      actor.size = Math.min(size, Math.max(24, Math.round(size * Math.min(relative, limit))));
      const lane = Math.floor(index / cols);
      const laneCount = Math.min(cols, count - lane * cols);
      const spacing = Math.min(width * .225, size * 1.8, (width - size) / Math.max(1, laneCount - 1));
      actor.lane = lane;
      const floor = this._getFloorY(actor);
      if (actor.x == null) {
        actor.x = width / 2 + (index % cols - (laneCount - 1) / 2) * spacing;
        actor.y = actor.state === 'fall' ? Math.min(34, floor) : floor;
      } else {
        // Preserve progress across the walkable area and the full climb.
        const ratio = (actor.x - oldBody / 2) / (oldWidth - oldBody);
        actor.x = actor.size / 2 + Math.max(0, Math.min(1, ratio)) * (width - actor.size);
        const elevation = (oldFloor - actor.y) / Math.max(1, oldFloor - Math.ceil(.94 * oldBody) - 2);
        actor.y = floor - Math.max(0, Math.min(1, elevation)) * (floor - this._ceilingY(actor));
      }
      index++;
    }
    if ([...this.actors.values()].some(a => a.targetX != null)) this.gather();
  }

  syncShells(shellIds) {
    const incoming = new Set(shellIds);
    const hadLiveActors = this.actors.size > 0 && this.isRunning;
    let changed = false;
    for (const [id, actor] of this.actors) {
      if (!incoming.has(id)) {
        this._detachActor(actor);
        this.actors.delete(id);
        changed = true;
      }
    }

    this._measureBounds();
    for (const id of incoming) {
      if (this.actors.has(id)) continue;
      changed = true;
      const shell = this.getShellById(id) || { id, name: id, shortName: id, assetDir: 'luffy' };
      const idx = this.actors.size;
      const seed = (idx * 97 + id.length * 31) % 100;
      const state = hadLiveActors ? 'fall' : ['walk', 'idle', 'walk', 'chill'][idx % 4];
      const vx = (idx % 2 === 0 ? 1 : -1) * (38 + (seed % 20));
      this.actors.set(id, {
        id, shell, state, vx, vy: state === 'fall' ? 28 : 0,
        facing: vx >= 0 ? 1 : -1,
        stateTimerMs: 2600 + (seed * 28),
        collisionCooldownMs: 0,
        hopOffset: 0
      });
    }
    if (changed) {
      // Editing a paused preview should immediately produce a readable lineup.
      // During live motion only the newcomers drop in.
      if (!this.isRunning) {
        for (const actor of this.actors.values()) {
          if (actor.x == null) continue;
          actor.x = actor.targetX = null;
          actor.hopOffset = 0;
          actor.state = 'idle';
          actor.stateTimerMs = 1800;
        }
      }
      this._layout(this.bounds.width, this.bounds.height);
    }
    this._syncDomActors();
  }

  gather() {
    const lanes = new Map();
    for (const actor of this.actors.values()) {
      if (actor.dragging) continue;
      if (!lanes.has(actor.lane)) lanes.set(actor.lane, []);
      lanes.get(actor.lane).push(actor);
    }
    for (const lane of lanes.values()) {
      const spacing = Math.min(this.size * 1.08, (this.bounds.width - this.size) / Math.max(1, lane.length - 1));
      lane.sort((a, b) => a.x - b.x).forEach((actor, i) => {
        actor.targetX = this.bounds.width / 2 + (i - (lane.length - 1) / 2) * spacing;
        if (actor.y < this._getFloorY(actor)) {
          actor.state = 'fall';
          actor.vy = 0;
        }
      });
    }
  }

  triggerSwarmCheer() {
    let idx = 0;
    for (const actor of this.actors.values()) {
      if (actor.dragging) continue;
      actor.targetX = null;
      if (actor.state !== 'fall') {
        actor.y = this._getFloorY(actor);
        actor.vy = 0;
        actor.hopOffset = 10 + (idx % 3) * 2;
        actor.state = 'cheer';
        actor.stateTimerMs = 1900 + (idx % 5) * 180;
        this._renderActorDom(actor);
      }
      idx++;
    }
  }

  triggerSwarmDrop() {
    let idx = 0;
    for (const actor of this.actors.values()) {
      if (actor.dragging) continue;
      actor.targetX = null;
      actor.y = Math.min(this._getFloorY(actor), 26 + (idx % 3) * 14);
      actor.vy = 18 + (idx % 3) * 10;
      actor.hopOffset = 0;
      actor.state = 'fall';
      actor.stateTimerMs = 2400;
      this._renderActorDom(actor);
      idx++;
    }
  }

  _resolveActorSprite(actor) {
    const stateMap = {
      walk: 'walk',
      idle: 'idle',
      chill: 'sit',
      climb: 'climb',
      hang: 'ceiling',
      fall: 'fall',
      cheer: 'cheer'
    };
    const mapped = actor.dragging && actor.shell.capabilities?.clips?.dragged
      ? 'dragged' : stateMap[actor.state] || 'idle';
    if (typeof this.getSpriteForState === 'function') {
      return this.getSpriteForState(actor.shell, mapped);
    }
    const dir = (actor.shell && actor.shell.assetDir) || 'luffy';
    const dataMod = (typeof window === 'undefined' && typeof require === 'function') ? require('../data.js') : null;
    const getBaseFn = (typeof window !== 'undefined' && typeof window.getShellAssetBasePath === 'function')
      ? window.getShellAssetBasePath
      : (dataMod && typeof dataMod.getShellAssetBasePath === 'function' ? dataMod.getShellAssetBasePath : null);
    const basePath = getBaseFn ? getBaseFn(actor.shell || dir) : `../../../assets/characters/${dir}`;
    const is24Fn = (typeof window !== 'undefined' && typeof window.uses24FpsSpriteStrips === 'function')
      ? window.uses24FpsSpriteStrips
      : (dataMod && typeof dataMod.uses24FpsSpriteStrips === 'function' ? dataMod.uses24FpsSpriteStrips : null);
    const is12Fn = (typeof window !== 'undefined' && typeof window.uses12FpsSpriteStrips === 'function')
      ? window.uses12FpsSpriteStrips
      : (dataMod && typeof dataMod.uses12FpsSpriteStrips === 'function' ? dataMod.uses12FpsSpriteStrips : null);
    const getFpsFn = (typeof window !== 'undefined' && typeof window.getStripFrameCount === 'function')
      ? window.getStripFrameCount
      : (dataMod && typeof dataMod.getStripFrameCount === 'function' ? dataMod.getStripFrameCount : null);

    const is24 = Boolean(is24Fn && is24Fn(dir));
    const is12 = Boolean(is12Fn && is12Fn(dir));
    if (is24 || is12) {
      const stripFps = getFpsFn ? getFpsFn(actor.shell || dir, mapped) : (is12 ? 12 : 24);
      return {
        url: `${basePath}/sheets/${mapped}_strip.png`,
        stripFps,
        is24FpsStrip: stripFps === 24,
        is12FpsStrip: stripFps === 12,
        is10FpsStrip: stripFps === 10,
        is8FpsStrip: stripFps === 8
      };
    }
    const gifMap = {
      walk: 'walk.gif',
      idle: 'idle.gif',
      sit: 'sit.gif',
      climb: 'climb.gif',
      ceiling: 'crawl.gif',
      fall: 'fall.gif',
      cheer: 'cheer.gif'
    };
    return {
      url: `${basePath}/${gifMap[mapped] || 'idle.gif'}`,
      stripFps: 0,
      is24FpsStrip: false,
      is12FpsStrip: false,
      is10FpsStrip: false,
      is8FpsStrip: false
    };
  }

  _startClimb(actor, side) {
    actor.state = 'climb';
    actor.wallSide = side;
    actor.facing = side === 'left' ? -1 : 1;
    actor.x = side === 'left' ? actor.size / 2 : this.bounds.width - actor.size / 2;
    actor.vy = -Math.max(42, (this._getFloorY(actor) - this._ceilingY(actor)) / 2);
  }

  _bindDrag(actor, wrap) {
    let grab;
    wrap.addEventListener('pointerdown', e => {
      if (e.button !== 0 || grab) return;
      actor.suppressClick = false;
      grab = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: actor.x, startY: actor.y };
      if (e.isTrusted) wrap.setPointerCapture(e.pointerId);
    });
    wrap.addEventListener('pointermove', e => {
      if (!grab || e.pointerId !== grab.id) return;
      const dx = e.clientX - grab.x;
      const dy = e.clientY - grab.y;
      if (!actor.dragging && Math.hypot(dx, dy) < 4) return;
      actor.dragging = actor.suppressClick = true;
      actor.targetX = null;
      actor.hopOffset = 0;
      actor.state = 'fall';
      const edge = actor.size / 2;
      actor.x = Math.max(edge, Math.min(this.bounds.width - edge, grab.startX + dx));
      actor.y = Math.max(this._ceilingY(actor), Math.min(this._getFloorY(actor), grab.startY + dy));
      this._renderActorDom(actor);
    });
    const release = e => {
      if (!grab || e.pointerId !== grab.id) return;
      grab = null;
      if (!actor.dragging) return;
      actor.dragging = false;
      actor.vy = 0;
      const margin = actor.size / 2 + 8;
      if (actor.x <= margin) this._startClimb(actor, 'left');
      else if (actor.x >= this.bounds.width - margin) this._startClimb(actor, 'right');
      this._renderActorDom(actor);
    };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) wrap.addEventListener(event, release);
  }

  _syncDomActors() {
    if (!this.container || typeof document === 'undefined' || !document.createElement) return;
    for (const actor of this.actors.values()) {
      if (!actor.el) {
        const shadow = document.createElement('div');
        shadow.className = 'swarm-actor-shadow';
        shadow.setAttribute('aria-hidden', 'true');

        const wrap = document.createElement('button');
        wrap.type = 'button';
        wrap.className = 'swarm-stage-actor';
        wrap.setAttribute('data-swarm-actor-id', actor.id);

        const flip = document.createElement('span');
        flip.className = 'swarm-actor-flip';

        const img = document.createElement('img');
        img.className = 'swarm-actor-sprite swarm-stage-actor-img';
        img.alt = actor.shell.shortName || actor.shell.name || actor.id;
        img.draggable = false;

        actor.name = this.nameOf(actor.shell);
        wrap.setAttribute('aria-label', 'Focus ' + actor.name);
        this._bindDrag(actor, wrap);
        const tag = document.createElement('span');
        tag.className = 'swarm-stage-actor-tag';
        tag.textContent = actor.name;

        flip.appendChild(img);
        wrap.appendChild(flip);
        wrap.appendChild(tag);
        wrap.addEventListener('click', (e) => {
          e.stopPropagation();
          if (e.detail && actor.suppressClick) return;
          actor.targetX = null;
          actor.hopOffset = 10;
          if (actor.state === 'walk' || actor.state === 'idle' || actor.state === 'chill') {
            actor.state = 'cheer';
            actor.stateTimerMs = 1500;
            this._renderActorDom(actor);
          }
          if (typeof this.onSelectShell === 'function') {
            this.onSelectShell(actor.id);
          }
        });

        this.container.appendChild(shadow);
        this.container.appendChild(wrap);
        actor.shadowEl = shadow;
        actor.el = wrap;
        actor.flipEl = flip;
        actor.imgEl = img;
        actor.tagEl = tag;
      }
      this._renderActorDom(actor);
    }
  }

  _renderActorDom(actor) {
    if (!actor.el || !actor.imgEl) return;
    const spriteState = actor.dragging ? 'dragged' : actor.state;
    if (actor.spriteState !== spriteState || !actor.sprite) {
      actor.sprite = this._resolveActorSprite(actor);
      actor.spriteState = spriteState;
    }
    const sprite = actor.sprite;
    const spriteKey = `${sprite.url}|${sprite.stripFps || (sprite.is12FpsStrip ? 12 : (sprite.is24FpsStrip ? 24 : 0))}`;
    if (actor.lastSpriteKey !== spriteKey) {
      const hadPrevStrip = Boolean(actor.lastSpriteKey);
      actor.lastSpriteKey = spriteKey;
      actor.imgEl.src = sprite.url;
      if (actor.imgEl.classList) {
        actor.imgEl.classList.remove(
          'sprite-strip-24fps',
          'sprite-strip-24fps-alt',
          'sprite-strip-12fps',
          'sprite-strip-12fps-alt',
          'sprite-strip-10fps',
          'sprite-strip-10fps-alt',
          'sprite-strip-8fps',
          'sprite-strip-8fps-alt'
        );
        const fpsTier = sprite.is24FpsStrip ? 24 : (sprite.is12FpsStrip ? 12 : (sprite.is10FpsStrip ? 10 : (sprite.is8FpsStrip ? 8 : 0)));
        const ticker = (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function')
          ? window.getSharedSpriteStripTicker()
          : null;
        if (fpsTier > 0) {
          actor.imgEl.classList.add(`sprite-strip-${fpsTier}fps`);
          if (hadPrevStrip) {
            actor.stripAltPhase = !actor.stripAltPhase;
            if (actor.stripAltPhase) actor.imgEl.classList.add(`sprite-strip-${fpsTier}fps-alt`);
          }
          if (ticker) ticker.registerElement(actor.imgEl, { fps: fpsTier });
        } else if (ticker) {
          ticker.releaseElement(actor.imgEl);
        }
      }
      actor.imgEl.onerror = () => {
        actor.imgEl.onerror = null;
        const dir = (actor.shell && actor.shell.assetDir) || 'luffy';
        if (actor.imgEl && actor.imgEl.classList) {
          actor.imgEl.classList.remove(
            'sprite-strip-24fps',
            'sprite-strip-24fps-alt',
            'sprite-strip-12fps',
            'sprite-strip-12fps-alt',
            'sprite-strip-10fps',
            'sprite-strip-10fps-alt',
            'sprite-strip-8fps',
            'sprite-strip-8fps-alt'
          );
        }
        if (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function') {
          const ticker = window.getSharedSpriteStripTicker();
          if (ticker && actor.imgEl) ticker.releaseElement(actor.imgEl);
        }
        if (actor.imgEl) {
          const dataMod = (typeof window === 'undefined' && typeof require === 'function') ? require('../data.js') : null;
          const getBaseFn = (typeof window !== 'undefined' && typeof window.getShellAssetBasePath === 'function')
            ? window.getShellAssetBasePath
            : (dataMod && typeof dataMod.getShellAssetBasePath === 'function' ? dataMod.getShellAssetBasePath : null);
          const basePath = getBaseFn ? getBaseFn(actor.shell || dir) : `../../../assets/characters/${dir}`;
          actor.imgEl.src = actor.shell.avatar || `${basePath}/idle.gif`;
        }
      };
    }

    // Use the same native facing as Labs and the desktop overlay.
    const facingScale = typeof window !== 'undefined' ? window.getSpriteFacingScaleX
      : typeof require === 'function' ? require('../data.js').getSpriteFacingScaleX : null;
    const scaleX = facingScale ? facingScale(actor.shell?.assetDir, actor.state, actor.facing > 0)
      : (actor.facing > 0 ? -1 : 1);
    const floorY = this._getFloorY(actor);
    const drawY = actor.y - actor.hopOffset;

    const size = actor.size ?? this.size;
    const x = Math.round(actor.x - size / 2);
    const top = Math.round(drawY - size * .94);
    actor.el.style.width = actor.el.style.height = size + 'px';
    actor.el.style.transform = `translate3d(${x}px, ${top}px, 0)`;
    if (actor.flipEl) {
      actor.flipEl.style.transform = `scaleX(${scaleX})`;
    } else {
      actor.imgEl.style.transform = `scaleX(${scaleX})`;
    }

    if (actor.shadowEl) {
      const heightAboveFloor = Math.max(0, floorY - drawY);
      const normElev = Math.min(1, heightAboveFloor / 140);
      const shadowScale = (1 - normElev * 0.55).toFixed(2);
      const shadowOpacity = (0.34 * (1 - normElev * 0.72)).toFixed(2);
      actor.shadowEl.style.width = Math.round(size * .7) + 'px';
      actor.shadowEl.style.transform = `translate3d(${Math.round(actor.x - size * .35)}px, ${Math.round(floorY - 6)}px, 0) scale(${shadowScale})`;
      actor.shadowEl.style.opacity = shadowOpacity;
    }

    if (actor.labelState !== spriteState) {
      actor.el.setAttribute('data-actor-state', spriteState);
      actor.labelState = spriteState;
    }
    if (actor.tagEl) {
      const inset = Math.min(90, this.bounds.width / 2);
      const tagX = Math.max(inset, Math.min(this.bounds.width - inset, actor.x));
      actor.el.style.setProperty?.('--tag-x', Math.round(tagX - x) + 'px');
      actor.el.classList.toggle('tag-below', top < 29);
      const label = actor.name + ' · ' + (actor.dragging ? 'Dragging' : STATE_LABELS[actor.state]);
      if (actor.tagEl.textContent !== label) actor.tagEl.textContent = label;
    }
  }

  /**
   * Advance physics & state machine by `dtMs` milliseconds (deterministic for unit tests).
   * @param {number} dtMs
   */
  step(dtMs = 16.67) {
    const dt = Math.min(0.06, Math.max(0.001, dtMs / 1000));
    if (!this.observer) this._measureBounds();

    const list = Array.from(this.actors.values());

    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dragging) continue;
      const leftWallX = a.size / 2;
      const rightWallX = this.bounds.width - leftWallX;
      const ceilingY = this._ceilingY(a);
      const floorY = this._getFloorY(a);
      a.stateTimerMs -= dtMs;
      if (a.collisionCooldownMs > 0) a.collisionCooldownMs = Math.max(0, a.collisionCooldownMs - dtMs);
      if (a.hopOffset > 0) a.hopOffset = Math.max(0, a.hopOffset - 68 * dt);

      if (a.targetX != null && a.state !== 'fall') {
        const delta = a.targetX - a.x;
        const distance = Math.max(140, this.bounds.width * .48) * dt;
        if (Math.abs(delta) <= distance) {
          a.x = a.targetX;
          a.targetX = null;
          a.state = 'idle';
          a.stateTimerMs = 3200;
          a.facing = a.x > this.bounds.width / 2 ? -1 : 1;
          a.hopOffset = 9;
        } else {
          a.facing = Math.sign(delta);
          a.x += a.facing * distance;
          a.state = 'walk';
        }
      } else if (a.state === 'walk') {
        a.x += a.vx * dt;
        a.y = floorY;
        a.facing = a.vx >= 0 ? 1 : -1;

        if (a.x <= leftWallX) {
          a.x = leftWallX;
          if ((i + Math.floor(Math.abs(a.vx))) % 4 === 0) {
            this._startClimb(a, 'left');
          } else {
            a.vx = Math.abs(a.vx);
            a.facing = 1;
          }
        } else if (a.x >= rightWallX) {
          a.x = rightWallX;
          if ((i + Math.floor(Math.abs(a.vx))) % 4 === 2) {
            this._startClimb(a, 'right');
          } else {
            a.vx = -Math.abs(a.vx);
            a.facing = -1;
          }
        }

        if (a.state === 'walk' && a.stateTimerMs <= 0) {
          a.state = (i % 2 === 0) ? 'idle' : 'chill';
          a.stateTimerMs = 2400 + (i * 430) % 1800;
        }
      } else if (a.state === 'idle' || a.state === 'chill' || a.state === 'cheer') {
        a.y = floorY;
        if (a.stateTimerMs <= 0) {
          a.state = 'walk';
          const dir = a.facing >= 0 ? 1 : -1;
          a.vx = dir * (40 + ((i * 13) % 18));
          a.stateTimerMs = 3200 + (i * 530) % 2200;
        }
      } else if (a.state === 'climb') {
        a.x = a.wallSide === 'left' ? leftWallX : rightWallX;
        a.facing = a.wallSide === 'left' ? -1 : 1;
        a.y += a.vy * dt;

        if (a.y <= ceilingY) {
          a.y = ceilingY;
          a.state = 'hang';
          a.vx = a.wallSide === 'left' ? 32 : -32;
          a.facing = a.vx >= 0 ? 1 : -1;
          a.stateTimerMs = 2400;
        }
      } else if (a.state === 'hang') {
        a.y = ceilingY;
        a.x += a.vx * dt;
        a.facing = a.vx >= 0 ? 1 : -1;

        if (a.x <= leftWallX + 14) {
          a.x = leftWallX + 14;
          a.vx = Math.abs(a.vx);
        } else if (a.x >= rightWallX - 14) {
          a.x = rightWallX - 14;
          a.vx = -Math.abs(a.vx);
        }

        if (a.stateTimerMs <= 0) {
          a.state = 'fall';
          a.vy = 20;
          a.stateTimerMs = 2000;
        }
      } else if (a.state === 'fall') {
        a.vy += 340 * dt;
        a.y += a.vy * dt;
        if (a.y >= floorY) {
          a.y = floorY;
          a.vy = 0;
          a.hopOffset = 7;
          a.state = 'idle';
          a.stateTimerMs = 1600;
        }
      }
    }

    // Gentle elastic shell-to-shell spacing & friendly greet hop on floor/ceiling
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.lane !== b.lane || a.dragging || b.dragging || a.targetX != null || b.targetX != null) continue;
        if (a.state === 'climb' || b.state === 'climb' || a.state === 'fall' || b.state === 'fall') continue;
        if (Math.abs(a.y - b.y) > 26) continue;

        const dx = b.x - a.x;
        const absDx = Math.abs(dx);
        const minDist = (a.size + b.size) * .5 * .73;
        if (absDx < minDist) {
          const dir = dx >= 0 ? 1 : -1;
          const overlap = (minDist - absDx) * 0.5 + 1;
          a.x = Math.max(a.size / 2, Math.min(this.bounds.width - a.size / 2, a.x - dir * overlap));
          b.x = Math.max(b.size / 2, Math.min(this.bounds.width - b.size / 2, b.x + dir * overlap));

          if (a.collisionCooldownMs <= 0 && b.collisionCooldownMs <= 0) {
            const speedA = Math.max(36, Math.abs(a.vx || 40));
            const speedB = Math.max(36, Math.abs(b.vx || 40));
            a.vx = -dir * speedA;
            b.vx = dir * speedB;
            a.facing = a.vx >= 0 ? 1 : -1;
            b.facing = b.vx >= 0 ? 1 : -1;
            if (a.state === 'idle' || a.state === 'chill') {
              a.state = 'walk';
              a.stateTimerMs = 2000;
            }
            if (b.state === 'idle' || b.state === 'chill') {
              b.state = 'walk';
              b.stateTimerMs = 2000;
            }
            a.hopOffset = 6;
            b.hopOffset = 6;
            a.collisionCooldownMs = 520;
            b.collisionCooldownMs = 520;
          }
        }
      }
    }

    for (let i = 0; i < list.length; i++) {
      this._renderActorDom(list[i]);
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTickMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const loop = (now) => {
      if (!this.isRunning) return;
      const dt = Math.min(48, Math.max(8, now - this.lastTickMs));
      this.lastTickMs = now;
      this.step(dt);
      if (typeof requestAnimationFrame === 'function') {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(loop);
    }
  }

  stop() {
    this.isRunning = false;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    this.observer?.disconnect();
    for (const actor of this.actors.values()) this._detachActor(actor);
    this.actors.clear();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { StageSwarmSandbox, SWARM_STAGE_STATES };
}

if (typeof window !== 'undefined') {
  window.StageSwarmSandbox = StageSwarmSandbox;
  window.SWARM_STAGE_STATES = SWARM_STAGE_STATES;
}
