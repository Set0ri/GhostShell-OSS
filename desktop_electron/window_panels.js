'use strict';

// The only input is an in-memory desktop thumbnail. Return geometry relative to
// its owning window so moving a window doesn't require another screen capture.
function findPanelLedges(pixels, width, height, screen, win) {
  if (!win || !pixels || pixels.length < 4 * width * height || !screen?.width || !screen.height) return [];
  const sx = width / screen.width,
    sy = height / screen.height;
  const x0 = (win.x - screen.x) * sx,
    y0 = (win.y - screen.y) * sy;
  const l = Math.max(2, Math.ceil(x0 + 4 * sx));
  const r = Math.min(width - 3, Math.floor(x0 + (win.width - 4) * sx));
  const top = Math.max(3, Math.ceil(y0 + 46 * sy));
  const bottom = Math.min(height - 4, Math.floor(y0 + (win.height - 32) * sy));
  const minRun = Math.max(50, Math.round(Math.max(110, Math.min(210, win.width * 0.2)) * sx));
  if (r - l < minRun || bottom <= top) return [];
  const light = new Uint8Array(width * height);
  for (let i = 0; i < light.length; i++) {
    const k = 4 * i;
    light[i] = (pixels[k] + 2 * pixels[k + 1] + pixels[k + 2]) >> 2;
  }
  const candidates = [];
  function verticalSupport(x, y) {
    let best = 0;
    const depth = Math.min(Math.round(80 * sy), bottom - y);
    if (depth < 15) return 0;
    for (let dx = -6; dx <= 6; dx++) {
      if (x + dx < 2 || x + dx > width - 3) continue;
      let hits = 0;
      for (let i = 2; i < depth; i += 2) {
        const j = (y + i) * width + x + dx;
        if (Math.max(Math.abs(light[j - 2] - light[j + 2]), Math.abs(light[j] - light[j - 2])) >= 11) hits++;
      }
      best = Math.max(best, (2 * hits) / depth);
    }
    return best;
  }
  function sideLength(x, y) {
    // Stop the climb at the bottom corner, tolerating small gaps and rounded corners.
    let last = y;
    for (let row = y + 2; row < bottom && row - last < 14; row += 2) {
      const center = row * width + x;
      for (let dx = -4; dx <= 4; dx++) {
        if (x + dx < 2 || x + dx > width - 3) continue;
        const i = center + dx;
        if (Math.abs(light[i - 2] - light[i + 2]) >= 11) {
          last = row;
          break;
        }
      }
    }
    return last - y;
  }

  // Favor long, unbroken steps in luminance. Short text baselines and
  // unsupported horizontal strokes make poor platforms.
  for (let y = top; y <= bottom; y++) {
    let start = -1,
      last = -1,
      count = 0,
      strength = 0;
    for (let x = l; x <= r + 6; x++) {
      const i = y * width + x;
      const diff =
        x > r
          ? 0
          : Math.max(
              Math.abs(light[i - width] - light[i + width]),
              Math.abs(light[i] - light[i - 2 * width]),
              Math.abs(light[i] - light[i + 2 * width])
            );
      if (diff >= 13) {
        if (start < 0) start = x;
        last = x;
        count++;
        strength += Math.min(diff, 65);
      } else if (start >= 0 && x - last > 4) {
        const len = last - start + 1;
        if (len >= minRun && count >= len * 0.87) {
          const a = verticalSupport(start, y),
            b = verticalSupport(last, y);
          const wide = len > (r - l) * 0.64;
          if (wide || Math.max(a, b) > 0.46) {
            candidates.push({
              x: Math.round((start - x0) / sx),
              y: Math.round((y - y0) / sy),
              width: Math.round(len / sx),
              height: Math.round(Math.max(sideLength(start, y), sideLength(last, y)) / sy),
              left: a > 0.46,
              right: b > 0.46,
              score: Math.min(len / Math.max(r - l, 1), 1) + a + b + strength / count / 90
            });
          }
        }
        start = -1;
        count = 0;
        strength = 0;
      }
    }
  }
  const out = [];
  for (const c of candidates.sort((a, b) => b.score - a.score)) {
    if (out.some((p) => Math.abs(p.y - c.y) < 23 && p.x < c.x + c.width && p.x + p.width > c.x)) continue;
    const { score, ...geometry } = c;
    out.push(geometry);
    if (out.length === 10) break;
  }
  return out;
}
module.exports = { findPanelLedges };
