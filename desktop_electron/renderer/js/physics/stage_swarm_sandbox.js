/**
 * GhostShell 2.0 — Responsive Live Swarm Stage Sandbox (`StageSwarmSandbox`)
 *
 * Renders all deployed shells inside an elevated Liquid-Glass sanctuary stage on the
 * `Deploy` workspace when `Swarm` mode is toggled ON.
 *
 * Autonomous physical behaviors:
 *  - `walk`: Floor strolling with accurate native-left sprite orientation flips
 *  - `idle`: Calm standing breather
 *  - `chill`: Relaxed sitting/lounging (`sit_strip.png` / `sit.gif`)
 *  - `climb`: Scaling the left and right walls of the stage
 *  - `hang`: Traversing along the top ceiling (`ceiling_strip.png` / `crawl.gif`)
 *  - `fall`: Parabolic drop from ceiling or spawn-in sky-drop to floor with soft landing hop
 *  - `cheer`: Interactive celebration emote on click or swarm cheer trigger
 *  - Dynamic floor-projected elliptical contact shadow per actor + elastic pass-by hops
 */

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

    this.actors = new Map(); // shellId -> actor state
    this.rafId = null;
    this.lastTickMs = 0;
    this.isRunning = false;
    this.bounds = { width: 680, height: 224 };
  }

  attach(container) {
    if (this.container !== container) {
      // Detach old DOM nodes cleanly so they re-mount into the fresh container
      for (const actor of this.actors.values()) {
        if (actor.el && actor.el.parentNode) {
          actor.el.parentNode.removeChild(actor.el);
        }
        if (actor.shadowEl && actor.shadowEl.parentNode) {
          actor.shadowEl.parentNode.removeChild(actor.shadowEl);
        }
        actor.el = null;
        actor.flipEl = null;
        actor.imgEl = null;
        actor.tagEl = null;
        actor.shadowEl = null;
        actor.lastSpriteKey = '';
      }
    }
    this.container = container;
    this._measureBounds();
    this._syncDomActors();
  }

  _measureBounds() {
    if (this.container && typeof this.container.getBoundingClientRect === 'function') {
      const rect = this.container.getBoundingClientRect();
      if (rect && rect.width > 120 && rect.height > 100) {
        this.bounds.width = rect.width;
        this.bounds.height = rect.height;
      }
    }
  }

  _getFloorY() {
    return Math.max(108, this.bounds.height - 20);
  }

  /**
   * Synchronize active shell IDs in the Swarm Stage without resetting existing actors.
   * @param {Array<string>|Set<string>} shellIds
   */
  syncShells(shellIds) {
    const incoming = Array.isArray(shellIds) ? shellIds : Array.from(shellIds || []);
    const nextSet = new Set(incoming);
    const hadLiveActors = this.actors.size > 0 && this.isRunning;

    // Remove recalled actors and their floor shadows
    for (const [id, actor] of this.actors.entries()) {
      if (!nextSet.has(id)) {
        if (actor.el && actor.el.parentNode) {
          actor.el.parentNode.removeChild(actor.el);
        }
        if (actor.shadowEl && actor.shadowEl.parentNode) {
          actor.shadowEl.parentNode.removeChild(actor.shadowEl);
        }
        this.actors.delete(id);
      }
    }

    this._measureBounds();
    const padX = 58;
    const floorY = this._getFloorY();
    const usableW = Math.max(120, this.bounds.width - padX * 2);

    // Add newly deployed actors with natural, grounded initial states (or live sky-drop if added mid-session)
    incoming.forEach((id, idx) => {
      if (this.actors.has(id)) return;
      const shell = this.getShellById(id) || { id, name: id, shortName: id, assetDir: 'luffy' };
      const slotRatio = incoming.length > 1 ? idx / (incoming.length - 1) : 0.5;
      const seed = (idx * 97 + id.length * 31) % 100;
      const groundedModes = ['walk', 'idle', 'walk', 'chill'];
      const mode = hadLiveActors ? 'fall' : groundedModes[idx % groundedModes.length];

      const x = Math.max(46, Math.min(this.bounds.width - 46, padX + slotRatio * usableW));
      const y = mode === 'fall' ? 34 : floorY;
      const vx = (idx % 2 === 0 ? 1 : -1) * (38 + (seed % 20));
      const vy = mode === 'fall' ? 28 : 0;

      const actor = {
        id,
        shell,
        state: mode,
        x,
        y,
        vx,
        vy,
        facing: vx >= 0 ? 1 : -1,
        wallSide: null,
        stateTimerMs: 2600 + (seed * 28),
        collisionCooldownMs: 0,
        hopOffset: 0,
        stripAltPhase: false,
        el: null,
        flipEl: null,
        imgEl: null,
        tagEl: null,
        shadowEl: null,
        lastSpriteKey: ''
      };
      this.actors.set(id, actor);
    });

    this._syncDomActors();
  }

  triggerSwarmCheer() {
    let idx = 0;
    for (const actor of this.actors.values()) {
      if (actor.state !== 'fall') {
        actor.y = this._getFloorY();
        actor.vy = 0;
        actor.hopOffset = 10 + (idx % 3) * 2;
        actor.state = 'cheer';
        actor.stateTimerMs = 1900 + (idx * 180);
        this._renderActorDom(actor);
      }
      idx++;
    }
  }

  triggerSwarmDrop() {
    let idx = 0;
    for (const actor of this.actors.values()) {
      actor.y = 26 + (idx % 3) * 14;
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
    const mapped = stateMap[actor.state] || 'idle';
    if (typeof this.getSpriteForState === 'function') {
      return this.getSpriteForState(actor.shell, mapped);
    }
    const dir = (actor.shell && actor.shell.assetDir) || 'luffy';
    const dataMod = (typeof window === 'undefined' && typeof require === 'function') ? require('../data.js') : null;
    const getBaseFn = (typeof window !== 'undefined' && typeof window.getShellAssetBasePath === 'function')
      ? window.getShellAssetBasePath
      : (dataMod && typeof dataMod.getShellAssetBasePath === 'function' ? dataMod.getShellAssetBasePath : null);
    const basePath = getBaseFn ? getBaseFn(actor.shell || dir) : `../../assets/characters/${dir}`;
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

  _syncDomActors() {
    if (!this.container || typeof document === 'undefined' || !document.createElement) return;
    for (const actor of this.actors.values()) {
      if (!actor.el) {
        const shadow = document.createElement('div');
        shadow.className = 'swarm-actor-shadow';
        shadow.setAttribute('aria-hidden', 'true');

        const wrap = document.createElement('div');
        wrap.className = 'swarm-stage-actor';
        wrap.setAttribute('data-swarm-actor-id', actor.id);

        const flip = document.createElement('div');
        flip.className = 'swarm-actor-flip';

        const img = document.createElement('img');
        img.className = 'swarm-actor-sprite swarm-stage-actor-img';
        img.alt = actor.shell.shortName || actor.shell.name || actor.id;
        img.draggable = false;

        const cleanTagLabel = actor.shell && actor.shell.id === 'lucy_lounge_12fps_shimeji'
          ? 'Lucy Lounge'
          : String(actor.shell.shortName || actor.shell.name || actor.id)
              .replace(/\s+\d+f(?:ps)?$/i, '')
              .trim();

        const tag = document.createElement('span');
        tag.className = 'swarm-stage-actor-tag';
        tag.textContent = cleanTagLabel || actor.id;

        flip.appendChild(img);
        wrap.appendChild(flip);
        wrap.appendChild(tag);
        wrap.addEventListener('click', (e) => {
          e.stopPropagation();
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
    const sprite = this._resolveActorSprite(actor);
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
          const basePath = getBaseFn ? getBaseFn(actor.shell || dir) : `../../assets/characters/${dir}`;
          actor.imgEl.src = `${basePath}/idle.gif`;
        }
      };
    }

    // GhostShell sprites & 24fps sheets natively face LEFT:
    // Moving right (facing > 0) flips horizontally (`scaleX(-1)`); moving left (`facing < 0`) stays native (`scaleX(1)`).
    // Ceiling strips (`ceiling_strip.png` / `crawl.gif`) are already drawn clinging to the ceiling (`scaleY = 1`).
    const scaleX = actor.facing > 0 ? -1 : 1;
    const floorY = this._getFloorY();
    const drawY = actor.y - actor.hopOffset;

    actor.el.style.transform = `translate3d(${Math.round(actor.x - 38)}px, ${Math.round(drawY - 72)}px, 0)`;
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
      actor.shadowEl.style.transform = `translate3d(${Math.round(actor.x - 24)}px, ${Math.round(floorY - 6)}px, 0) scale(${shadowScale})`;
      actor.shadowEl.style.opacity = shadowOpacity;
    }

    actor.el.setAttribute('data-actor-state', actor.state);
    if (actor.tagEl) {
      const prettyName = (actor.shell.shortName || actor.shell.name || actor.id).replace(/\s*\(24fps\)|\s*24f$/i, '');
      actor.tagEl.textContent = `${prettyName} · ${STATE_LABELS[actor.state] || actor.state}`;
    }
  }

  /**
   * Advance physics & state machine by `dtMs` milliseconds (deterministic for unit tests).
   * @param {number} dtMs
   */
  step(dtMs = 16.67) {
    const dt = Math.min(0.06, Math.max(0.001, dtMs / 1000));
    this._measureBounds();

    const leftWallX = 38;
    const rightWallX = Math.max(100, this.bounds.width - 38);
    const ceilingY = 74;
    const floorY = this._getFloorY();

    const list = Array.from(this.actors.values());

    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      a.stateTimerMs -= dtMs;
      if (a.collisionCooldownMs > 0) a.collisionCooldownMs = Math.max(0, a.collisionCooldownMs - dtMs);
      if (a.hopOffset > 0) a.hopOffset = Math.max(0, a.hopOffset - 68 * dt);

      if (a.state === 'walk') {
        a.x += a.vx * dt;
        a.y = floorY;
        a.facing = a.vx >= 0 ? 1 : -1;

        if (a.x <= leftWallX) {
          a.x = leftWallX;
          if ((i + Math.floor(Math.abs(a.vx))) % 4 === 0) {
            a.state = 'climb';
            a.wallSide = 'left';
            a.vy = -34;
            a.facing = -1; // face left wall
            a.stateTimerMs = 2400;
          } else {
            a.vx = Math.abs(a.vx);
            a.facing = 1;
          }
        } else if (a.x >= rightWallX) {
          a.x = rightWallX;
          if ((i + Math.floor(Math.abs(a.vx))) % 4 === 2) {
            a.state = 'climb';
            a.wallSide = 'right';
            a.vy = -34;
            a.facing = 1; // face right wall
            a.stateTimerMs = 2400;
          } else {
            a.vx = -Math.abs(a.vx);
            a.facing = -1;
          }
        }

        if (a.stateTimerMs <= 0) {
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
        } else if (a.y >= floorY || a.stateTimerMs <= 0) {
          a.y = floorY;
          a.state = 'walk';
          a.vx = a.wallSide === 'left' ? 40 : -40;
          a.facing = a.vx >= 0 ? 1 : -1;
          a.stateTimerMs = 2800;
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
    const minDist = 56;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.state === 'climb' || b.state === 'climb' || a.state === 'fall' || b.state === 'fall') continue;
        if (Math.abs(a.y - b.y) > 26) continue;

        const dx = b.x - a.x;
        const absDx = Math.abs(dx);
        if (absDx < minDist) {
          const dir = dx >= 0 ? 1 : -1;
          const overlap = (minDist - absDx) * 0.5 + 1;
          a.x = Math.max(leftWallX, Math.min(rightWallX, a.x - dir * overlap));
          b.x = Math.max(leftWallX, Math.min(rightWallX, b.x + dir * overlap));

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
    for (const actor of this.actors.values()) {
      if (actor.el && actor.el.parentNode) {
        actor.el.parentNode.removeChild(actor.el);
      }
      if (actor.shadowEl && actor.shadowEl.parentNode) {
        actor.shadowEl.parentNode.removeChild(actor.shadowEl);
      }
    }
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
