/**
 * GhostNShell 2.0 — Interactive Stage Collectibles & Foraging Physics (`collectibles.js`)
 *
 * Spawns rich vector-illustrated desktop treats & treasures (zero raw Unicode emojis, zero borders):
 * - `meat`: Glazed Pirate Meat on the Bone
 * - `coin`: Gleaming Gold Berry / Galleon Coin
 * - `cake`: Strawberry Shortcake Slice
 *
 * Physics & Companion Foraging:
 * - Drops from above with gravity, horizontal drift, and 2–3 damped floor bounces inside `SafeViewport`
 * - Awake, unpinned companions automatically spot nearby collectibles, sprint toward them, and feast/claim!
 */

export const TREAT_CYCLE_ORDER = Object.freeze(['meat', 'coin', 'cake']);

export const COLLECTIBLE_DEFS = Object.freeze({
  meat: {
    type: 'meat',
    label: 'Pirate Meat',
    tipLabel: 'Drop Meat',
    trayIcon: 'trayMeat',
    accent: '#ef4444',
    actionPose: 'eat_popcorn',
    reactionLines: [
      '*chomps into juicy Pirate Meat!* Best snack on the desktop!',
      '*feasts happily on roast meat!* Energy restored!',
    ],
    svg: `<svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g>
        <circle cx="5.2" cy="14.2" r="2.3" fill="#F8FAFC"/>
        <circle cx="5.2" cy="18.8" r="2.3" fill="#E2E8F0"/>
        <rect x="5" y="14.6" width="5" height="3.8" rx="1" fill="#F1F5F9"/>
        <circle cx="26.8" cy="14.2" r="2.3" fill="#F8FAFC"/>
        <circle cx="26.8" cy="18.8" r="2.3" fill="#E2E8F0"/>
        <rect x="22" y="14.6" width="5" height="3.8" rx="1" fill="#F1F5F9"/>
        <rect x="8.5" y="9.2" width="15" height="14.6" rx="6.6" fill="#B91C1C"/>
        <rect x="8.5" y="9.2" width="15" height="12.8" rx="6.2" fill="#DC2626"/>
        <path d="M12 12.4C14.4 11.3 17.6 11.3 20 12.4" stroke="#FCA5A5" stroke-width="1.8" stroke-linecap="round"/>
      </g>
    </svg>`,
  },
  coin: {
    type: 'coin',
    label: 'Gold Coin',
    tipLabel: 'Drop Gold Coin',
    trayIcon: 'trayCoin',
    accent: '#f59e0b',
    actionPose: 'cheer',
    reactionLines: [
      '*snags the gleaming Gold Coin!* Shiny!',
      '*pockets a Gold Coin!* Treasure secured!',
    ],
    svg: `<svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="11.5" fill="#D97706"/>
      <circle cx="16" cy="15.3" r="11" fill="#FBBF24"/>
      <circle cx="16" cy="15.3" r="8.2" fill="#F59E0B"/>
      <path d="M16 9.8L17.5 13.5L21.2 15L17.5 16.5L16 20.2L14.5 16.5L10.8 15L14.5 13.5L16 9.8Z" fill="#FEF3C7"/>
    </svg>`,
  },
  cake: {
    type: 'cake',
    label: 'Sweet Cake',
    tipLabel: 'Drop Cake',
    trayIcon: 'trayCake',
    accent: '#ec4899',
    actionPose: 'cheer',
    reactionLines: [
      '*savors the Strawberry Shortcake!* Smooth as butter!',
      '*happy sugar rush!* That cake hit the spot!',
    ],
    svg: `<svg width="29" height="29" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M7 14.5L16.5 8.5L25 14.5V23.2C25 24.2 24.2 25 23.2 25H8.8C7.8 25 7 24.2 7 23.2V14.5Z" fill="#FDE68A"/>
      <rect x="7" y="18.2" width="18" height="2.4" fill="#F9A8D4"/>
      <path d="M7 14.2C7 12.6 8.3 11.4 9.8 11.4H22.2C23.7 11.4 25 12.6 25 14.2C25 15.6 23.9 16.5 22.7 16.5C21.6 16.5 21 15.6 19.8 15.6C18.6 15.6 18 16.5 16 16.5C14 16.5 13.4 15.6 12.2 15.6C11 15.6 10.4 16.5 9.3 16.5C8.1 16.5 7 15.6 7 14.2Z" fill="#FFFBEB"/>
      <circle cx="16" cy="8.8" r="2.8" fill="#F43F5E"/>
      <path d="M16 5.2C16.8 5.2 17.6 5.8 17.8 6.4" stroke="#34D399" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`,
  },
});

/**
 * Normalizes a user/slash item query into `'meat' | 'coin' | 'cake'`.
 * @param {string} raw
 * @returns {'meat' | 'coin' | 'cake'}
 */
export function normalizeCollectibleType(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (/\b(cake|sweet|shortcake|tart)\b/.test(s) || s.includes('cake')) return 'cake';
  if (/\b(coin|gold|berry|berries)\b/.test(s) || s.includes('coin')) return 'coin';
  return 'meat';
}

export class StageCollectibleManager {
  /**
   * @param {HTMLElement} stageEl
   * @param {(claim: { item: any, winnerId: number }) => void} onClaimed
   */
  constructor(stageEl, onClaimed) {
    this.stageEl = stageEl;
    this.onClaimed = onClaimed;
    /** @type {Map<number, any>} */
    this.items = new Map();
    this.nextId = 1;
  }

  /**
   * Spawns a collectible near `originX` within `safeVp` so the companion can sprint over and claim it.
   * @param {'meat' | 'coin' | 'cake'} rawType
   * @param {import('./types.js').SafeViewport} safeVp
   * @param {number} [originX]
   * @param {boolean} [lightingEnabled=true]
   */
  spawn(rawType, safeVp, originX = 480, lightingEnabled = true) {
    const type = normalizeCollectibleType(rawType);
    const def = COLLECTIBLE_DEFS[type];
    const id = this.nextId++;

    const minX = safeVp.safeLeft + 36;
    const maxX = Math.max(minX + 20, safeVp.safeRight - 36);
    // Pick a playful landing spot 95..175px away from the companion so you watch them dash to get it!
    const preferRight = originX < (minX + maxX) * 0.52;
    const offset = (preferRight ? 1 : -1) * (105 + Math.random() * 65);
    const x = Math.max(minX, Math.min(maxX, Math.round(originX + offset)));
    const startY = Math.max(safeVp.safeTop + 28, safeVp.safeBottom - 165);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'stage-collectible-item';
    el.dataset.itemType = type;
    el.title = `${def.label} — click to bounce`;
    el.setAttribute('aria-label', def.label);
    el.style.setProperty('--item-accent', def.accent);
    el.classList.toggle('no-glow', !lightingEnabled);
    el.innerHTML = `
      <span class="collectible-shadow"></span>
      <span class="collectible-glyph">${def.svg}</span>
    `;

    const item = {
      id,
      type,
      def,
      x,
      y: startY,
      vx: (preferRight ? 1 : -1) * (24 + Math.random() * 22),
      vy: -140,
      bounces: 0,
      spawnedAtMs: Date.now(),
      claimed: false,
      el,
    };

    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      item.vy = -290;
      item.vx = (Math.random() - 0.5) * 90;
    });

    this.stageEl.appendChild(el);
    this.items.set(id, item);
    return item;
  }

  /**
   * Steps collectible physics and drives awake, unpinned companions to forage nearby items.
   * @param {number} dtSec
   * @param {import('./types.js').SafeViewport} safeVp
   * @param {Iterable<[number, { actor: any, fsm: any }]>} actorsWithFsm
   * @param {number} nowMs
   */
  step(dtSec, safeVp, actorsWithFsm, nowMs) {
    if (this.items.size === 0) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dtSec));
    const floorY = safeVp.safeBottom;
    const minX = safeVp.safeLeft + 24;
    const maxX = Math.max(minX, safeVp.safeRight - 24);

    const actorList = Array.from(actorsWithFsm);

    for (const [itemId, item] of this.items.entries()) {
      if (nowMs - item.spawnedAtMs > 22_000) {
        this.removeItem(itemId);
        continue;
      }

      // Gravity & damped floor bounce
      item.vy += 1180 * safeDt;
      item.x += item.vx * safeDt;
      item.y += item.vy * safeDt;

      if (item.x <= minX) {
        item.x = minX;
        item.vx = Math.abs(item.vx) * 0.6;
      } else if (item.x >= maxX) {
        item.x = maxX;
        item.vx = -Math.abs(item.vx) * 0.6;
      }

      if (item.y >= floorY) {
        item.y = floorY;
        if (Math.abs(item.vy) > 65 && item.bounces < 3) {
          item.vy = -Math.abs(item.vy) * 0.44;
          item.vx *= 0.78;
          item.bounces += 1;
        } else {
          item.vy = 0;
          item.vx *= 0.88;
        }
      }

      item.el.style.transform = `translate3d(${(item.x - 16).toFixed(1)}px, ${(item.y - 30).toFixed(1)}px, 0)`;

      // Check if any companion claims it
      for (const [compId, { actor, fsm }] of actorList) {
        if (actor.isSnoozed || fsm.isDragging) continue;
        const dx = item.x - actor.x;
        const dy = item.y - actor.y;
        if (Math.hypot(dx, dy) <= Math.max(28, actor.getPixelSize() * 0.46)) {
          item.claimed = true;
          this.claimItem(itemId, compId);
          break;
        }
      }
    }

    // Guide awake, unpinned floor companions to sprint toward the nearest unclaimed collectible,
    // strictly respecting Attentive Hold (hover / pointer-down / open Shell UI chrome)!
    if (this.items.size > 0) {
      for (const [, { actor, fsm }] of actorList) {
        if (fsm.isAttentiveHoldActive()) {
          if (actor.isForaging) {
            actor.isForaging = false;
            actor.vx = 0;
            if (actor.activePose === 'run' || actor.activePose === 'walk') {
              actor.activePose = 'idle';
            }
          }
          continue;
        }
        const busyAction =
          actor.explicitAction &&
          actor.explicitAction !== 'walk' &&
          actor.explicitAction !== 'run' &&
          nowMs < (actor.explicitActionUntilMs || 0);
        if (
          actor.isPinned ||
          actor.isSnoozed ||
          fsm.isDragging ||
          actor.surfaceMode !== 'floor' ||
          busyAction
        ) {
          continue;
        }
        let nearest = null;
        let bestDist = Infinity;
        for (const item of this.items.values()) {
          const d = Math.abs(item.x - actor.x);
          if (d < bestDist) {
            bestDist = d;
            nearest = item;
          }
        }
        if (nearest && bestDist > 12) {
          const dir = nearest.x < actor.x ? -1 : 1;
          actor.setFacingLeftSmooth(dir < 0, nowMs, true);
          actor.vx = dir * 138;
          actor.activePose = 'run';
          actor.isForaging = true;
        } else if (actor.isForaging) {
          actor.isForaging = false;
          actor.vx = 0;
          actor.activePose = 'idle';
        }
      }
    } else {
      for (const [, { actor }] of actorList) {
        if (actor.isForaging) {
          actor.isForaging = false;
          if (!actor.isSnoozed && actor.surfaceMode === 'floor') {
            actor.vx = 0;
            if (actor.activePose === 'run') actor.activePose = 'idle';
          }
        }
      }
    }
  }

  claimItem(itemId, winnerId) {
    const item = this.items.get(itemId);
    if (!item) return;
    this.items.delete(itemId);
    item.el.classList.add('is-claimed');
    setTimeout(() => item.el.remove(), 220);
    this.onClaimed?.({ item, winnerId });
  }

  removeItem(itemId) {
    const item = this.items.get(itemId);
    if (!item) return;
    this.items.delete(itemId);
    item.el.remove();
  }

  clearAll() {
    for (const itemId of Array.from(this.items.keys())) {
      this.removeItem(itemId);
    }
  }
}
