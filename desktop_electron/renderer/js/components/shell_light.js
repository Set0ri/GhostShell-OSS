// Shared light and timing for the hatch stage and small character gestures.
const ShellLight = (() => {
  const { pow } = Math;
  const clamp = t => Math.max(0, Math.min(1, t));
  const easeOut = t => 1 - pow(1 - clamp(t), 3);
  const smooth = (a, b, t) => {
    const f = clamp((t - a) / (b - a));
    return f * f * (3 - 2 * f);
  };
  const pulse = (t, peak, width) => Math.exp(-(((t - peak) / width) ** 2));

  function light(ctx, x, y, radius, color, alpha) {
    if (alpha <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(.32, color + '72');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.globalAlpha = clamp(alpha);
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function spark(ctx, x, y, size, color, alpha) {
    light(ctx, x, y, size * 5, color, alpha * .64);
    ctx.fillStyle = '#fffff2';
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();
    ctx.moveTo(x, y - size * 2);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size * 2);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size * 2);
    ctx.fill();
  }

  return { clamp, easeOut, smooth, pulse, light, spark };
})();
if (typeof module !== 'undefined') module.exports = ShellLight;
