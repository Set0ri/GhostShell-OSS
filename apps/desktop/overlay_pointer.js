'use strict';

// A transparent macOS panel can miss forwarded moves, especially when it
// opens under a stationary pointer or spans a different Space. Reconcile
// against the system cursor without synthesizing input or taking focus.
function watchOverlayPointer(win, screen) {
  let timer, bounds, last;
  let ready = false;
  const measure = () => { bounds = win.getContentBounds(); };

  function sample() {
    if (win.isDestroyed() || win.webContents.isDestroyed()) return stop();
    const point = screen.getCursorScreenPoint();
    const x = point.x - bounds.x, y = point.y - bounds.y;
    const inside = x >= 0 && y >= 0 && x < bounds.width && y < bounds.height;
    if (!inside && !last) return;

    // Only one exit crosses displays. A moving shell can also meet a
    // resting cursor, so occasionally recheck even if it hasn't moved.
    const now = Date.now();
    if (last && last.x === x && last.y === y && now - last.time < 160) return;
    last = inside ? { x, y, time: now } : null;
    win.webContents.send('overlay-message', {
      type: 'overlay-pointer', x: inside ? x : -1, y: inside ? y : -1
    });
  }

  function start() {
    if (!ready || timer || !win.isVisible()) return;
    measure();
    timer = setInterval(sample, 32);
    sample();
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    last = null;
  }

  win.on('move', measure);
  win.on('resize', measure);
  win.on('hide', stop);
  win.on('closed', stop);
  win.on('show', start);
  win.webContents.on('did-start-loading', () => {
    ready = false;
    stop();
  });
  win.webContents.on('did-finish-load', () => {
    ready = true;
    start();
  });
}

module.exports = { watchOverlayPointer };
