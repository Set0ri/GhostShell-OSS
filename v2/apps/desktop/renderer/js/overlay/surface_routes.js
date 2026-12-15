import { computeCompanionPixelSize } from '../shell_ui_wings.js';

export const SURFACE_COMMANDS = new Set([
  'climb_window_left', 'climb_window_right', 'jump_to_window_ledge', 'jump_components',
]);

// The native anchor is bottom-center. Put the hips on the ledge with the
// feet below it. Approach the *outside* of each window, facing inwards.
export function landing(r, command, size, view) {
  const component = command === 'jump_components';
  if (r.kind !== (component ? 'component' : 'window')) return null;
  const { left, right, top, bottom, id } = r;
  if (![left, right, top, bottom].every(Number.isFinite) || right - left < size * 0.7) return null;
  const y = Math.round(top + size * 0.23);
  if (y < size || y > view.height - 6) return null;
  let x = (left + right) / 2;
  let edge = null;
  if (command.startsWith('climb_')) {
    const side = command.endsWith('left') ? -1 : 1;
    if (!(side < 0 ? r.leftOpen : r.rightOpen)) return null;
    const wall = side < 0 ? left : right;
    const edgeX = wall + side * size * 0.22;
    const edgeY = Math.min(view.height, bottom - 4);
    if (edgeX < size / 2 || edgeX > view.width - size / 2 || edgeY < y + size / 2) return null;
    edge = [edgeX, edgeY];
    x = wall - side * Math.min(size * 0.47, (right - left) / 2);
  } else if (!r.centerOpen) return null;
  if (x < size / 2 || x > view.width - size / 2) return null;
  return { id, x, y, edge, clearance: size };
}

export function planRoute(rects, command, comp, view) {
  const size = computeCompanionPixelSize(comp.size_scale);
  const candidates = rects.map(r => landing(r, command, size, view)).filter(Boolean);
  if (command !== 'jump_components') return candidates.slice(0, 1);
  // Prefer short ascending jumps, then a lateral step. Skip nested duplicates.
  const route = [];
  let current = comp;
  while (route.length < 5) {
    let best = null;
    let score = Infinity;
    for (const p of candidates) {
      if (p.id === comp.surface_id || route.some(q => Math.hypot(q.x-p.x, q.y-p.y) < size * 0.5)) continue;
      const dx = Math.abs(current.x - p.x);
      const dy = current.y - p.y;
      if (dx > 490 || dy > 340 || dy < -155) continue;
      const cost = Math.hypot(dx, dy) + (dy < 12 ? 140 : 0);
      if (cost < score) { best = p; score = cost; }
    }
    if (!best) break;
    route.push(best);
    current = best;
  }
  return route;
}

export class SurfaceNavigator {
  constructor(scan, rpc, viewport) {
    this.scan = scan;
    this.rpc = rpc;
    this.viewport = viewport;
    this.active = new Map();
    this.nextScan = 0;
  }

  cancel(id) { this.active.delete(id); }

  async start(comp, command) {
    const id = comp.id;
    if (comp.is_pinned || comp.is_snoozed) return 'Wake or unpin this shell first.';
    const session = { command };
    this.active.set(id, session);
    const rects = await this.scan().catch(() => []);
    if (this.active.get(id) !== session) return;
    const points = planRoute(rects, command, comp, this.viewport());
    if (!points.length) {
      this.cancel(id);
      return command === 'jump_components'
        ? 'No reachable elements. Show the Hub or share a visible Chrome tab.'
        : 'No clear ledge. Move a window away from the top and side of the screen.';
    }
    const res = await this.rpc('ui.companion_control', { companion_id: id, command: 'navigate_surface', points });
    if (!res?.ok) { this.cancel(id); return 'This shell cannot move to that ledge.'; }
    session.ids = points.map(p => p.id);
  }

  // A single scan serves the entire swarm. Never block the frame loop on OS calls.
  observe(companions, now) {
    if (!this.active.size || this.pending || now < this.nextScan) return;
    const tracked = [];
    for (const [id, session] of this.active) {
      if (!session.ids) continue;
      const c = companions.find(c => c.id === id);
      if (!c?.surface_id) { this.cancel(id); continue; }
      tracked.push([c, session]);
    }
    if (!tracked.length) return;
    this.nextScan = now + 300;
    this.pending = this.scan().then(rects => Promise.all(tracked.map(([comp, session]) => {
      if (this.active.get(comp.id) !== session) return;
      const points = rects.filter(r => session.ids.includes(r.id))
        .map(r => landing(r, session.command, computeCompanionPixelSize(comp.size_scale), this.viewport())).filter(Boolean);
      return this.rpc('ui.companion_control', { companion_id: comp.id, command: 'refresh_surface', points });
    }))).catch(() => {}).finally(() => { this.pending = null; });
  }
}
