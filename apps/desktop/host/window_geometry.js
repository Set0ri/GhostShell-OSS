'use strict';

// Windows supplies DWM frame rectangles in physical pixels. Electron positions
// the overlay in desktop points, which can have a different scale on each display.
function desktopWindows(windows, screen) {
  return windows.map(win => {
    if (!win.physicalBounds) return win;
    const { physicalBounds, ...rest } = win;
    const rect = screen.screenToDipRect(null, physicalBounds);
    return { ...rest, ...rect, topLedgeY: rect.y, leftEdgeX: rect.x, rightEdgeX: rect.x + rect.width };
  });
}

// The motion channel has no need for window names, application IDs or pixels.
function motionBounds(windows) {
  return windows.map(({ hwnd, x, y, width, height, topLedgeY, isForeground, zIndex }) =>
    ({ hwnd, x, y, width, height, topLedgeY, isForeground, zIndex }));
}

module.exports = { desktopWindows, motionBounds };
