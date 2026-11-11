/**
 * GhostShell Multi-Monitor Virtual Desktop & Per-Display Surface Topology Solver
 *
 * Enables seamless single, dual, and triple+ monitor desktop companion physics across:
 *  - Mixed monitor resolutions (e.g. 2560x1440 primary + 1920x1080 secondary)
 *  - Negative virtual coordinates (secondary monitor positioned left of or above primary)
 *  - Staggered vertical monitor alignments (e.g. secondary offset by +180px or +360px)
 *  - Mixed per-monitor DPI scale factors & independent per-monitor taskbar `workArea` insets
 *  - Cross-monitor drag-and-drop and walking transitions that fall cleanly to the exact
 *    `workArea` bottom of whichever monitor the companion occupies.
 */

const SEAM_TOLERANCE_PX = 28;

/**
 * Builds a normalized virtual-desktop union and overlay-local monitor table from Electron Display[]
 * (or fallback window dimensions when running in a single-viewport environment).
 *
 * @param {Array<object>} displays - Electron `screen.getAllDisplays()` descriptors
 * @param {number|string|null} [primaryDisplayId=null] - Electron `screen.getPrimaryDisplay().id`
 * @returns {{
 *   virtualBounds: { x: number, y: number, width: number, height: number },
 *   primaryMonitorId: number|string,
 *   monitors: Array<{
 *     id: number|string,
 *     isPrimary: boolean,
 *     scaleFactor: number,
 *     bounds: { x: number, y: number, width: number, height: number },
 *     workArea: { x: number, y: number, width: number, height: number },
 *     localBounds: { x: number, y: number, width: number, height: number },
 *     localWorkArea: { x: number, y: number, width: number, height: number },
 *     bottomTaskbarInset: number,
 *     topTaskbarInset: number,
 *     leftTaskbarInset: number,
 *     rightTaskbarInset: number
 *   }>
 * }}
 */
function computeVirtualDesktopTopology(displays, primaryDisplayId = null) {
  const validDisplays = Array.isArray(displays)
    ? displays.filter(d => d && d.bounds && Number(d.bounds.width) > 0 && Number(d.bounds.height) > 0)
    : [];

  if (validDisplays.length === 0) {
    const fallbackW = (typeof window !== 'undefined' && Number(window.innerWidth) > 0) ? window.innerWidth : 1920;
    const fallbackH = (typeof window !== 'undefined' && Number(window.innerHeight) > 0) ? window.innerHeight : 1080;
    const b = { x: 0, y: 0, width: fallbackW, height: fallbackH };
    return {
      virtualBounds: { ...b },
      primaryMonitorId: 'primary-fallback',
      monitors: [
        {
          id: 'primary-fallback',
          isPrimary: true,
          scaleFactor: 1,
          bounds: { ...b },
          workArea: { ...b },
          localBounds: { ...b },
          localWorkArea: { ...b },
          bottomTaskbarInset: 0,
          topTaskbarInset: 0,
          leftTaskbarInset: 0,
          rightTaskbarInset: 0
        }
      ]
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < validDisplays.length; i++) {
    const b = validDisplays[i].bounds;
    const bx = Math.round(Number(b.x) || 0);
    const by = Math.round(Number(b.y) || 0);
    const bw = Math.max(1, Math.round(Number(b.width) || 1920));
    const bh = Math.max(1, Math.round(Number(b.height) || 1080));
    if (bx < minX) minX = bx;
    if (by < minY) minY = by;
    if (bx + bw > maxX) maxX = bx + bw;
    if (by + bh > maxY) maxY = by + bh;
  }

  const virtualBounds = {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY)
  };

  // Determine primary display: explicit id match -> display at (0, 0) -> first display
  let resolvedPrimaryId = primaryDisplayId;
  if (resolvedPrimaryId === null || resolvedPrimaryId === undefined) {
    const originDisplay = validDisplays.find(
      d => Boolean(d.isPrimary) || (Math.round(Number(d.bounds.x) || 0) === 0 && Math.round(Number(d.bounds.y) || 0) === 0)
    );
    resolvedPrimaryId = originDisplay
      ? (originDisplay.id !== undefined ? originDisplay.id : 'display-0')
      : (validDisplays[0].id !== undefined ? validDisplays[0].id : 'display-0');
  }

  const monitors = validDisplays.map((d, idx) => {
    const id = d.id !== undefined ? d.id : `display-${idx}`;
    const bx = Math.round(Number(d.bounds.x) || 0);
    const by = Math.round(Number(d.bounds.y) || 0);
    const bw = Math.max(1, Math.round(Number(d.bounds.width) || 1920));
    const bh = Math.max(1, Math.round(Number(d.bounds.height) || 1080));

    const rawWa = d.workArea || d.bounds;
    const wx = Math.round(Number(rawWa.x !== undefined ? rawWa.x : bx) || 0);
    const wy = Math.round(Number(rawWa.y !== undefined ? rawWa.y : by) || 0);
    const ww = Math.max(1, Math.round(Number(rawWa.width !== undefined ? rawWa.width : bw) || bw));
    const wh = Math.max(1, Math.round(Number(rawWa.height !== undefined ? rawWa.height : bh) || bh));

    const bounds = { x: bx, y: by, width: bw, height: bh };
    const workArea = { x: wx, y: wy, width: ww, height: wh };
    const localBounds = {
      x: bx - minX,
      y: by - minY,
      width: bw,
      height: bh
    };
    const localWorkArea = {
      x: wx - minX,
      y: wy - minY,
      width: ww,
      height: wh
    };

    const bottomTaskbarInset = Math.max(0, (by + bh) - (wy + wh));
    const topTaskbarInset = Math.max(0, wy - by);
    const leftTaskbarInset = Math.max(0, wx - bx);
    const rightTaskbarInset = Math.max(0, (bx + bw) - (wx + ww));

    const isPrimary = Boolean(d.isPrimary) || id === resolvedPrimaryId;

    return {
      id,
      isPrimary,
      scaleFactor: Number(d.scaleFactor) > 0 ? Number(d.scaleFactor) : 1,
      bounds,
      workArea,
      localBounds,
      localWorkArea,
      bottomTaskbarInset,
      topTaskbarInset,
      leftTaskbarInset,
      rightTaskbarInset
    };
  });

  if (!monitors.some(m => m.isPrimary) && monitors.length > 0) {
    monitors[0].isPrimary = true;
    resolvedPrimaryId = monitors[0].id;
  }

  return {
    virtualBounds,
    primaryMonitorId: resolvedPrimaryId,
    monitors
  };
}

/**
 * Resolves the active monitor for a companion (or point) in overlay-local coordinates.
 *
 * Resolution order:
 *  1. Monitor whose `localBounds` contains `(cx, cy)`
 *  2. Monitor whose horizontal column `[localBounds.x, localBounds.x + localBounds.width]`
 *     contains `cx` (crucial when dragging horizontally from a taller 1440p monitor into
 *     the column of a shorter 1080p monitor so gravity drops onto the 1080p monitor's floor!)
 *  3. Nearest monitor by Euclidean distance to `localBounds`
 *
 * @param {object} topology
 * @param {number} x - Overlay-local left X (or point X when width=0)
 * @param {number} y - Overlay-local top Y (or point Y when height=0)
 * @param {number} [width=0]
 * @param {number} [height=0]
 * @returns {object|null}
 */
function resolveMonitorForCompanion(topology, x, y, width = 0, height = 0) {
  if (!topology || !Array.isArray(topology.monitors) || topology.monitors.length === 0) {
    return null;
  }
  const monitors = topology.monitors;
  if (monitors.length === 1) {
    return monitors[0];
  }

  const w = Math.max(0, Number(width) || 0);
  const h = Math.max(0, Number(height) || 0);
  const cx = (Number(x) || 0) + w * 0.5;
  const cy = (Number(y) || 0) + h * 0.5;

  // 1. Exact containment inside monitor localBounds
  for (let i = 0; i < monitors.length; i++) {
    const lb = monitors[i].localBounds;
    if (cx >= lb.x && cx <= lb.x + lb.width && cy >= lb.y && cy <= lb.y + lb.height) {
      return monitors[i];
    }
  }

  // 2. Horizontal column containment (picks vertically closest monitor in that X column)
  let bestColMon = null;
  let bestColDistY = Infinity;
  for (let i = 0; i < monitors.length; i++) {
    const lb = monitors[i].localBounds;
    if (cx >= lb.x && cx <= lb.x + lb.width) {
      const clampedY = Math.max(lb.y, Math.min(lb.y + lb.height, cy));
      const dy = Math.abs(cy - clampedY);
      if (dy < bestColDistY) {
        bestColDistY = dy;
        bestColMon = monitors[i];
      }
    }
  }
  if (bestColMon) {
    return bestColMon;
  }

  // 3. Nearest monitor by 2D Euclidean distance
  let nearestMon = monitors[0];
  let nearestDistSq = Infinity;
  for (let i = 0; i < monitors.length; i++) {
    const lb = monitors[i].localBounds;
    const clampedX = Math.max(lb.x, Math.min(lb.x + lb.width, cx));
    const clampedY = Math.max(lb.y, Math.min(lb.y + lb.height, cy));
    const dx = cx - clampedX;
    const dy = cy - clampedY;
    const distSq = dx * dx + dy * dy;
    if (distSq < nearestDistSq) {
      nearestDistSq = distSq;
      nearestMon = monitors[i];
    }
  }
  return nearestMon;
}

/**
 * Checks whether two monitors share vertical overlap so a companion can traverse horizontally between them.
 */
function _monitorsOverlapVertically(monA, monB) {
  const aTop = monA.localBounds.y;
  const aBot = monA.localBounds.y + monA.localBounds.height;
  const bTop = monB.localBounds.y;
  const bBot = monB.localBounds.y + monB.localBounds.height;
  return Math.min(aBot, bBot) - Math.max(aTop, bTop) >= 48;
}

/**
 * Computes per-monitor floor, ceiling, and connected multi-monitor horizontal wall bounds
 * for a companion at `(x, y)` of size `(width, height)`.
 *
 * Prevents double-subtracting taskbar thickness:
 *  - Every monitor's `localWorkArea` already excludes its docked taskbar (`bottomTaskbarInset`).
 *  - `options.floorOffset` (from `taskbar_tracker.py`) is applied additively ONLY when
 *    `options.taskbarAutoHide === true` on the primary monitor, or via `Math.max(bottomTaskbarInset, floorOffset)`
 *    on the primary monitor so standard taskbars are never subtracted twice.
 *
 * @param {object} topology
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @param {object} [options={}]
 * @returns {{
 *   monitor: object,
 *   floorY: number,
 *   ceilingY: number,
 *   leftWallX: number,
 *   rightWallX: number,
 *   monitorLeftWallX: number,
 *   monitorRightWallX: number,
 *   workArea: { x: number, y: number, width: number, height: number }
 * }|null}
 */
function computeSurfaceBoundsForCompanion(topology, x, y, width, height, options = {}) {
  const mon = resolveMonitorForCompanion(topology, x, y, width, height);
  if (!mon) return null;

  const w = Math.max(8, Number(width) || 120);
  const h = Math.max(8, Number(height) || 120);
  const lb = mon.localBounds;
  const wa = mon.localWorkArea;

  const rawFloorOffset = Math.max(0, Number(options.floorOffset) || 0);
  const isAutoHide = Boolean(options.taskbarAutoHide);

  let effectiveBottomInset = mon.bottomTaskbarInset;
  if (mon.isPrimary && rawFloorOffset > 0) {
    effectiveBottomInset = isAutoHide
      ? (mon.bottomTaskbarInset + rawFloorOffset)
      : Math.max(mon.bottomTaskbarInset, rawFloorOffset);
  }

  const floorY = (lb.y + lb.height) - effectiveBottomInset - h;
  const ceilingY = wa.y + 20;

  // Walk outward across horizontally adjacent monitors so companions can walk/jump/drag freely across screen seams
  const monitors = topology.monitors;
  let minConnectedWorkX = wa.x;
  let maxConnectedWorkRight = wa.x + wa.width;

  if (monitors.length > 1) {
    // Expand leftward chain
    let curLeftMon = mon;
    const visitedLeft = new Set([mon.id]);
    let expandedLeft = true;
    while (expandedLeft) {
      expandedLeft = false;
      for (let i = 0; i < monitors.length; i++) {
        const cand = monitors[i];
        if (visitedLeft.has(cand.id)) continue;
        const candRight = cand.localBounds.x + cand.localBounds.width;
        if (
          Math.abs(candRight - curLeftMon.localBounds.x) <= SEAM_TOLERANCE_PX &&
          _monitorsOverlapVertically(curLeftMon, cand)
        ) {
          visitedLeft.add(cand.id);
          curLeftMon = cand;
          minConnectedWorkX = Math.min(minConnectedWorkX, cand.localWorkArea.x);
          expandedLeft = true;
          break;
        }
      }
    }

    // Expand rightward chain
    let curRightMon = mon;
    const visitedRight = new Set([mon.id]);
    let expandedRight = true;
    while (expandedRight) {
      expandedRight = false;
      for (let i = 0; i < monitors.length; i++) {
        const cand = monitors[i];
        if (visitedRight.has(cand.id)) continue;
        const curRightEdge = curRightMon.localBounds.x + curRightMon.localBounds.width;
        if (
          Math.abs(cand.localBounds.x - curRightEdge) <= SEAM_TOLERANCE_PX &&
          _monitorsOverlapVertically(curRightMon, cand)
        ) {
          visitedRight.add(cand.id);
          curRightMon = cand;
          maxConnectedWorkRight = Math.max(
            maxConnectedWorkRight,
            cand.localWorkArea.x + cand.localWorkArea.width
          );
          expandedRight = true;
          break;
        }
      }
    }
  }

  const leftWallX = minConnectedWorkX + 10;
  const rightWallX = Math.max(leftWallX, maxConnectedWorkRight - w - 10);
  const monitorLeftWallX = wa.x + 10;
  const monitorRightWallX = Math.max(monitorLeftWallX, wa.x + wa.width - w - 10);

  return {
    monitor: mon,
    floorY,
    ceilingY,
    leftWallX,
    rightWallX,
    monitorLeftWallX,
    monitorRightWallX,
    workArea: {
      x: wa.x,
      y: wa.y,
      width: wa.width,
      height: Math.max(1, (lb.y + lb.height - effectiveBottomInset) - wa.y)
    }
  };
}

if (typeof window !== 'undefined') {
  window.DisplayTopology = {
    computeVirtualDesktopTopology,
    resolveMonitorForCompanion,
    computeSurfaceBoundsForCompanion
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    computeVirtualDesktopTopology,
    resolveMonitorForCompanion,
    computeSurfaceBoundsForCompanion
  };
}
