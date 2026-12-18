/**
 * GhostNShell 2.0 — Custom 8-Edge Frameless Window Resizer (`window_resizer.js`)
 *
 * Provides pure, deterministic bounds math (`computeResizedBounds`) clamping frameless
 * window resizing to `800 x 520` minimum while anchoring the opposite edge on north/west
 * drags, plus pointer-captured DOM handle wiring (`initWindowResizer`).
 */

export const MIN_WINDOW_WIDTH = 800;
export const MIN_WINDOW_HEIGHT = 520;

export const RESIZE_EDGES = Object.freeze([
  'n',
  's',
  'e',
  'w',
  'ne',
  'nw',
  'se',
  'sw',
]);

/**
 * Computes clamped window bounds for a frameless 8-edge resize drag.
 *
 * @param {{ x: number, y: number, width: number, height: number }} startBounds
 * @param {string} edge One of `'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'`
 * @param {number} dx Pointer screen delta X in DIP pixels
 * @param {number} dy Pointer screen delta Y in DIP pixels
 * @param {number} [minWidth=800]
 * @param {number} [minHeight=520]
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function computeResizedBounds(
  startBounds,
  edge,
  dx,
  dy,
  minWidth = MIN_WINDOW_WIDTH,
  minHeight = MIN_WINDOW_HEIGHT
) {
  const sb = startBounds || { x: 0, y: 0, width: 1360, height: 900 };
  const startX = Number(sb.x) || 0;
  const startY = Number(sb.y) || 0;
  const startW = Math.max(minWidth, Number(sb.width) || 1360);
  const startH = Math.max(minHeight, Number(sb.height) || 900);
  const deltaX = Number(dx) || 0;
  const deltaY = Number(dy) || 0;
  const dir = String(edge || '').toLowerCase();

  let nextX = startX;
  let nextY = startY;
  let nextW = startW;
  let nextH = startH;

  if (dir.includes('e')) {
    nextW = Math.max(minWidth, Math.round(startW + deltaX));
  } else if (dir.includes('w')) {
    const rightAnchor = startX + startW;
    nextW = Math.max(minWidth, Math.round(startW - deltaX));
    nextX = rightAnchor - nextW;
  }

  if (dir.includes('s')) {
    nextH = Math.max(minHeight, Math.round(startH + deltaY));
  } else if (dir.includes('n')) {
    const bottomAnchor = startY + startH;
    nextH = Math.max(minHeight, Math.round(startH - deltaY));
    nextY = bottomAnchor - nextH;
  }

  return {
    x: Math.round(nextX),
    y: Math.round(nextY),
    width: Math.round(nextW),
    height: Math.round(nextH),
  };
}

/**
 * Injects 8 invisible frameless resize handles into `mountEl` and binds pointer drags
 * to `hostApi.getWindowBounds` / `hostApi.setWindowBounds`. Automatically disables
 * resize handles while maximized.
 */
export function initWindowResizer(mountEl, hostApi = typeof window !== 'undefined' ? window.ghostHost : null) {
  if (!mountEl || typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return () => {};
  }

  const createdHandles = [];
  let activeSession = null;
  let isMaximized = false;
  let unsubMax = null;

  const syncMaximizedClass = (maxFlag) => {
    isMaximized = Boolean(maxFlag);
    if (mountEl.classList) {
      mountEl.classList.toggle('is-maximized', isMaximized);
    }
  };

  if (hostApi && typeof hostApi.isWindowMaximized === 'function') {
    Promise.resolve(hostApi.isWindowMaximized())
      .then((flag) => syncMaximizedClass(flag))
      .catch(() => {});
  }
  if (hostApi && typeof hostApi.onWindowMaximized === 'function') {
    unsubMax = hostApi.onWindowMaximized((payload) => {
      syncMaximizedClass(payload?.maximized ?? payload);
    });
  }

  const endSession = () => {
    activeSession = null;
  };

  const onWindowMove = (e) => {
    if (!activeSession || !hostApi || typeof hostApi.setWindowBounds !== 'function') return;
    const curX = Number.isFinite(e.screenX) ? e.screenX : (Number(e.clientX) || 0);
    const curY = Number.isFinite(e.screenY) ? e.screenY : (Number(e.clientY) || 0);
    const nextBounds = computeResizedBounds(
      activeSession.startBounds,
      activeSession.edge,
      curX - activeSession.startScreenX,
      curY - activeSession.startScreenY,
      MIN_WINDOW_WIDTH,
      MIN_WINDOW_HEIGHT
    );
    hostApi.setWindowBounds(nextBounds);
  };

  for (const edge of RESIZE_EDGES) {
    const existing = mountEl.querySelector ? mountEl.querySelector(`.window-resize-handle[data-resize-edge="${edge}"]`) : null;
    const handle = existing || document.createElement('div');
    handle.className = 'window-resize-handle';
    if (handle.dataset) {
      handle.dataset.resizeEdge = edge;
    }
    if (typeof handle.setAttribute === 'function') {
      handle.setAttribute('data-resize-edge', edge);
    }

    if (typeof handle.addEventListener === 'function') {
      handle.addEventListener('pointerdown', async (e) => {
        if (isMaximized || !hostApi || typeof hostApi.getWindowBounds !== 'function') return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();

        if (typeof hostApi.isWindowMaximized === 'function') {
          try {
            if (await hostApi.isWindowMaximized()) {
              syncMaximizedClass(true);
              return;
            }
          } catch (_) {}
        }

        const startScreenX = Number.isFinite(e.screenX) ? e.screenX : (Number(e.clientX) || 0);
        const startScreenY = Number.isFinite(e.screenY) ? e.screenY : (Number(e.clientY) || 0);
        try {
          const startBounds = await hostApi.getWindowBounds();
          if (!startBounds) return;
          activeSession = {
            edge,
            startBounds,
            startScreenX,
            startScreenY,
          };
          if (typeof handle.setPointerCapture === 'function' && e.pointerId != null) {
            try { handle.setPointerCapture(e.pointerId); } catch (_) {}
          }
        } catch (_) {}
      });
    }

    if (!existing && typeof mountEl.appendChild === 'function') {
      mountEl.appendChild(handle);
    }
    createdHandles.push(handle);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', endSession);
    window.addEventListener('pointercancel', endSession);
    window.addEventListener('blur', endSession);
  }

  return () => {
    endSession();
    if (typeof unsubMax === 'function') unsubMax();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', endSession);
      window.removeEventListener('pointercancel', endSession);
      window.removeEventListener('blur', endSession);
    }
    for (const h of createdHandles) {
      if (h && typeof h.remove === 'function') h.remove();
    }
  };
}
